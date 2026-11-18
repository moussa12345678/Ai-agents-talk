// EngineDispatch — P23/PL3-002: توصيل محركات Layer-2 الستة بالمسارات الحقيقية.
// كانت المحركات (textOps/maskOps/regionOps/contextEngine/inpaintPolicy/effects)
// (P12-C07: regionOps تقاعدت — الدوال المشتركة رُحِّلت إلى maskOps والتوجيه هنا inline)
// يتيمة: تُستورد من الاختبارات فقط (مسح P01-02: صفر مستورد في src). هذه الوحدة
// نقية (لا electron) — تستدعيها قنوات IPC في ipc.ts وقصدود الوكيل في zenithAgent،
// وتُختبر مباشرة هنا: التوصيل حقيقي لا شكلي.
import type { ProjectService } from '../projects/projectService';
import type { AiGateway } from '../ai/gateway';
import type { Mask, TextStyle } from '@shared/domain/types';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { MaskStroke, RegionEditOp, PageFacts, ContextWindowOptions } from '@shared/editor/ballon';
import {
  planFindReplace,
  planBatchFormat,
  exportTextsTxt,
  importTextsTxt,
  exportTextsJson,
  importTextsJson,
  type FindReplaceOptions,
  type FindReplacePlan,
  type BatchFormatPatch,
  type BatchFormatPlan,
  type TextExportEntry,
} from './textOps';
import { createMask, applyStrokes, type MaskBuffer } from './maskOps';
import { renderEffectsSvg } from '../typesetting/effects';
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
import type { TextEffectStack as EffectStack } from '@shared/editor/ballon';
import {
  estimateTokens,
  buildProofreadMessages,
  buildAlternativesReviewMessages,
  buildContextWindow,
} from '../translation/contextEngine';
import { decideInpaint, DEFAULT_INPAINT_BUDGET, type InpaintBudgetConfig } from '../ai/inpaintPolicy';
import type { InpaintTilePlan } from '@shared/editor/ballon';

function nextRevision(db: import('better-sqlite3').Database): number {
  return ((db.prepare(`SELECT COALESCE(MAX(revision), 0) r FROM history`).get() as { r: number }).r ?? 0) + 1;
}

/** نص المصدر لأحدث ترجمة مرتبطة بالمنطقة (للبحث في حقل source) */
function sourceOfRegion(db: import('better-sqlite3').Database, regionId: string | null): string {
  if (!regionId) return '';
  const row = db
    .prepare(`SELECT source_text FROM translations WHERE region_id = ? ORDER BY created_at DESC LIMIT 1`)
    .get(regionId) as { source_text?: string } | undefined;
  return row?.source_text ?? '';
}

// ---------- textOps: بحث/استبدال قابل للتراجع عبر الصفحة ----------

/** ينفذ بحث/استبدال على كتل نص الصفحة ويسجل أثر التراجع — يعيد الخطة والتنفيذ معاً */
export function applyPageFindReplace(
  projects: ProjectService,
  projectId: string,
  pageId: string,
  find: string,
  replace: string,
  opts: FindReplaceOptions,
  actor: 'user' | 'agent' = 'user',
  // STAGE 06 · PHASE 05 (FR-T6-015 · مصفوفة الممنوع مطلقاً — الأقفال،
  // W14-C/م2): استثناء اختياري لمعرّفات مناطق مقفلة — كتلها تخرج من
  // الخطة والتطبيق كلياً (المسار البشري لا يمرره؛ مسار الوكيل يمرره دائماً)
  excludeRegionIds: string[] = [],
): { plan: FindReplacePlan; applied: number } {
  const { db } = projects.openProject(projectId);
  try {
    let blocks = projects.getTextBlocks(db, pageId);
    if (excludeRegionIds.length > 0) {
      blocks = blocks.filter((b) => !b.regionId || !excludeRegionIds.includes(b.regionId));
    }
    const plan = planFindReplace(
      blocks.map((b) => ({ id: b.id, regionId: b.regionId, arabic: b.text, source: sourceOfRegion(db, b.regionId) })),
      find,
      replace,
      opts,
    );
    let applied = 0;
    for (const m of plan.matches) {
      const block = blocks.find((b) => b.id === m.blockId);
      if (!block) continue;
      projects.upsertTextBlock(db, { ...block, text: m.after });
      applied++;
    }
    if (applied > 0) {
      projects.addHistory(db, {
        projectId,
        pageId,
        kind: `${actor}:find-replace`,
        payload: { find, replace, count: applied, opts },
        inverse: { matches: plan.inverse },
        label: `بحث/استبدال (${applied} كتلة)`,
        actor,
        providerId: null,
        ts: Date.now(),
        revision: nextRevision(db),
      });
    }
    return { plan, applied };
  } finally {
    db.close();
  }
}

/** تنسيق جماعي بأمر واحد — يعيد الخطة ويطبقها ويسجل الأثر */
export function applyPageBatchFormat(
  projects: ProjectService,
  projectId: string,
  pageId: string,
  patch: BatchFormatPatch,
  actor: 'user' | 'agent' = 'user',
  // STAGE 06 · PHASE 05 (FR-T6-015 · الأقفال — مرآة applyPageFindReplace):
  // كتل المناطق المقفلة تخرج من التوحيدي كلياً عند تمرير الاستثناء
  excludeRegionIds: string[] = [],
): { plan: BatchFormatPlan; applied: number } {
  const { db } = projects.openProject(projectId);
  try {
    let blocks = projects.getTextBlocks(db, pageId);
    if (excludeRegionIds.length > 0) {
      blocks = blocks.filter((b) => !b.regionId || !excludeRegionIds.includes(b.regionId));
    }
    const plan = planBatchFormat(
      blocks.map((b) => ({ id: b.id, style: b.style as TextStyle })),
      patch,
      DEFAULT_TEXT_STYLE,
    );
    let applied = 0;
    for (const b of blocks) {
      // P14-CP2 (إصلاح [P0] B03/E07): النمط الموحّد لكل كتلة من خطتها
      // (targets[i].after — المبني من نمط الكتلة لا من DEFAULT) — كان
      // plan.after الجملة الواحدة يمحو غير المنصوص (بما فيه كومة effects).
      const t = plan.targets[applied]!;
      projects.upsertTextBlock(db, { ...b, style: t.after });
      applied++;
    }
    if (applied > 0) {
      projects.addHistory(db, {
        projectId,
        pageId,
        kind: `${actor}:batch-format`,
        payload: { patch, count: applied },
        inverse: { targets: plan.targets },
        label: `تنسيق جماعي (${applied} كتلة)`,
        actor,
        providerId: null,
        ts: Date.now(),
        revision: nextRevision(db),
      });
    }
    return { plan, applied };
  } finally {
    db.close();
  }
}

// ---------- تحرير مناطق قابل للتراجع (كان regionOps — تقاعد P12/C07؛ التنفيذ inline هنا) ----------
// planRegionEdit يعيد {payload, inverse, label} — التنفيذ هنا يطبق payload على الصف

export function applyRegionEdit(
  projects: ProjectService,
  projectId: string,
  pageId: string,
  op: RegionEditOp,
  actor: 'user' | 'agent' = 'user',
): { applied: boolean; note: string } {
  const { db } = projects.openProject(projectId);
  try {
    const regions = projects.getRegions(db, pageId);
    const target = regions.find((r) => r.id === ('regionId' in op ? op.regionId : ''));
    if (!target) return { applied: false, note: 'REGION_NOT_FOUND' };
    switch (op.kind) {
      case 'move': {
        projects.upsertRegion(db, {
          ...target,
          bbox: { ...target.bbox, x: target.bbox.x + op.dx, y: target.bbox.y + op.dy },
        });
        break;
      }
      case 'resize': {
        projects.upsertRegion(db, { ...target, bbox: { ...op.after } });
        break;
      }
      case 'associate': {
        projects.upsertRegion(db, { ...target, bubbleId: op.bubbleId } as typeof target);
        break;
      }
      default:
        // rotate/lock/group/reorder: عمليات واجهة دقيقة تُنفذ في Renderer عبر CommandStack
        return { applied: false, note: `OP_${op.kind.toUpperCase()}_RENDERER_SIDE` };
    }
    projects.addHistory(db, {
      projectId,
      pageId,
      kind: `${actor}:region-edit`,
      payload: { op },
      inverse: { op: inverseOf(op) },
      label: `تحرير منطقة (${op.kind})`,
      actor,
      providerId: null,
      ts: Date.now(),
      revision: nextRevision(db),
    });
    return { applied: true, note: 'OK' };
  } finally {
    db.close();
  }
}

function inverseOf(op: RegionEditOp): RegionEditOp {
  switch (op.kind) {
    case 'move':
      return { ...op, dx: -op.dx, dy: -op.dy };
    case 'resize':
      return { ...op, before: op.after, after: op.before };
    case 'associate':
      return { ...op, bubbleId: op.previousBubbleId, previousBubbleId: op.bubbleId };
    default:
      return op;
  }
}

// ---------- maskOps: كتابة الأقنعة (كانت قراءة فقط — PL3-078) ----------

/** يطبق ضربات فرشاة على قناع صفحة ويثبته في masks — عملية قابلة للتراجع */
export function applyMaskStrokes(
  projects: ProjectService,
  projectId: string,
  pageId: string,
  maskId: string,
  strokes: MaskStroke[],
  width: number,
  height: number,
  combine: 'replace' | 'merge' | 'subtract' = 'merge',
  actor: 'user' | 'agent' = 'user',
): { mask: Mask; paintedPx: number } {
  const { db } = projects.openProject(projectId);
  try {
    const base = createMask(width, height);
    const result = applyStrokes(base as MaskBuffer, strokes, combine);
    let paintedPx = 0;
    for (let i = 0; i < result.data.length; i++) if (result.data[i]! > 0) paintedPx++;
    const polygon = strokesToPolygonApprox(strokes);
    const mask: Mask = {
      id: maskId,
      pageId,
      layerId: null,
      regionId: null,
      kind: 'inpaint',
      polygon,
      source: actor === 'agent' ? 'ai' : 'manual',
    };
    projects.upsertMask(db, mask);
    projects.addHistory(db, {
      projectId,
      pageId,
      kind: `${actor}:mask-strokes`,
      payload: { strokes, maskId, paintedPx },
      inverse: { maskId, cleared: true },
      label: `قناع فرشاة (${strokes.length} ضربة، ${paintedPx}px)`,
      actor,
      providerId: null,
      ts: Date.now(),
      revision: nextRevision(db),
    });
    return { mask, paintedPx };
  } finally {
    db.close();
  }
}

/** تقريب مضلع القناع من الضربات — تخزين خفيف قابل للبحث */
function strokesToPolygonApprox(strokes: MaskStroke[]): number[][] {
  const poly: number[][] = [];
  for (const s of strokes) {
    if (s.polygon && s.polygon.length >= 3) {
      poly.push(...s.polygon);
      continue;
    }
    if (s.box) {
      poly.push([s.box.x, s.box.y], [s.box.x + s.box.w, s.box.y], [s.box.x + s.box.w, s.box.y + s.box.h], [s.box.x, s.box.y + s.box.h]);
      continue;
    }
    if (s.points.length === 0) continue;
    poly.push([s.points[0]!.x, s.points[0]!.y]);
    poly.push([s.points[s.points.length - 1]!.x, s.points[s.points.length - 1]!.y]);
  }
  return poly;
}

// ---------- effects: تحقق وتصيير ----------

export function validateEffects(stack: EffectStack): { ok: boolean; errors: string[]; issues: unknown[] } {
  // P14-CP4 (S24 · E04): إعادة التوجيه الكاملة للعقد — يرجع {ok, errors, issues}
  // (الشكلان الأولان محفوظان للتوافق؛ issues يعبر IPC لقناة effectsValidate في ipc.ts التي
  // تستدعي V2 مباشرة أصلاً — هذا الغلاف للـre-export engineDispatch.ts:279).
  return validateEffectStackV2(stack) as { ok: boolean; errors: string[]; issues: unknown[] };
}

export const renderEffects = renderEffectsSvg; // (shaper, layout, stack, opts, fillColor)

// ---------- contextEngine: تقدير الرموز + مطالبات التدقيق/البدائل ----------

export function estimateContextTokens(text: string): number {
  return estimateTokens(text);
}

export function proofreadPrompt(pairs: { id: string; source: string; arabic: string }[]): { messages: { role: string; content: string }[] } {
  return buildProofreadMessages(pairs);
}

export function alternativesPrompt(pairs: { id: string; arabic: string; alternatives: string[] }[]): { messages: { role: string; content: string }[] } {
  return buildAlternativesReviewMessages(pairs);
}

/** نافذة سياق حتمية (بلا AI) — للفحص والواجهة */
export function contextWindow(pages: PageFacts[], opts: ContextWindowOptions) {
  return buildContextWindow(pages, opts);
}

// ---------- inpaintPolicy: قرار الميزانية قبل أي نداء مدفوع ----------

export function decideInpaintBudget(tiles: InpaintTilePlan[], spentUsd: number, cfg: InpaintBudgetConfig = DEFAULT_INPAINT_BUDGET) {
  return decideInpaint(tiles, spentUsd, cfg);
}

// ---------- استيراد/تصدير النصوص (txt/json) عبر IPC ----------

export function exportPageTexts(projects: ProjectService, projectId: string, pageId: string, format: 'txt' | 'json'): string {
  const { db } = projects.openProject(projectId);
  try {
    const blocks = projects.getTextBlocks(db, pageId);
    const entries: TextExportEntry[] = blocks.map((b) => ({
      pageId,
      regionId: b.regionId,
      sourceText: sourceOfRegion(db, b.regionId),
      arabicText: b.text,
    }));
    return format === 'txt' ? exportTextsTxt(entries) : exportTextsJson(entries);
  } finally {
    db.close();
  }
}

export function importPageTexts(
  projects: ProjectService,
  projectId: string,
  pageId: string,
  content: string,
  format: 'txt' | 'json',
  actor: 'user' | 'agent' = 'user',
): { applied: number } {
  const entries = format === 'txt' ? importTextsTxt(content) : importTextsJson(content);
  const { db } = projects.openProject(projectId);
  try {
    let applied = 0;
    for (const e of entries) {
      if (e.pageId !== pageId) continue;
      const blocks = projects.getTextBlocks(db, pageId);
      const block = e.regionId ? blocks.find((b) => b.regionId === e.regionId) : blocks[applied];
      if (!block) continue;
      projects.upsertTextBlock(db, { ...block, text: e.arabicText });
      applied++;
    }
    if (applied > 0) {
      projects.addHistory(db, {
        projectId,
        pageId,
        kind: `${actor}:import-texts`,
        payload: { format, count: applied },
        inverse: {},
        label: `استيراد نصوص (${applied})`,
        actor,
        providerId: null,
        ts: Date.now(),
        revision: nextRevision(db),
      });
    }
    return { applied };
  } finally {
    db.close();
  }
}

// ---------- contextEngine ↔ Gateway: تدقيق سحابي بمطالبات جاهزة ----------

/** تجميع أزواج المصدر/العربية من قاعدة الصفحة */
export function collectPairs(projects: ProjectService, projectId: string, pageId: string): { id: string; source: string; arabic: string; alternatives: string[] }[] {
  const { db } = projects.openProject(projectId);
  try {
    const blocks = projects.getTextBlocks(db, pageId);
    return blocks
      .filter((b) => b.text.trim().length > 0)
      .map((b) => {
        const tr = b.regionId
          ? (db
              .prepare(`SELECT alternatives FROM translations WHERE region_id = ? ORDER BY created_at DESC LIMIT 1`)
              .get(b.regionId) as { alternatives?: string } | undefined)
          : undefined;
        let alternatives: string[] = [];
        if (tr?.alternatives) {
          try {
            alternatives = JSON.parse(tr.alternatives) as string[];
          } catch {
            alternatives = [];
          }
        }
        return { id: b.id, source: sourceOfRegion(db, b.regionId), arabic: b.text, alternatives };
      });
  } finally {
    db.close();
  }
}

/** تدقيق سحابي عبر البوابة (قدرة context) بمطالبات contextEngine الجاهزة
 *  STAGE 06 · PHASE 04 (FR-T6-003 · S6-D): signal اختياري يمر للبوابة — نداء
 *  الوكيل يُلغى في الطيران مثل نداءات الأنبوب حرفياً (المعامل الرابع اختياري
 *  كي لا تُكسر المستدعيات القائمة).
 *  STAGE 06 · PHASE 06 (FR-T6-016 · S6-O): budgetScope اختياري (المعامل
 *  الخامس) — نطاق ميزانية الفصل؛ غيابه يُبقي سلوك runId المفرد كما هو. */
export async function proofreadViaGateway(
  gateway: AiGateway,
  runId: string,
  pairs: { id: string; source: string; arabic: string }[],
  signal?: AbortSignal,
  budgetScope?: string,
): Promise<string> {
  const { messages } = proofreadPrompt(pairs);
  const result = await gateway.call(
    'context',
    { chapterTexts: [{ pageId: 'proofread', text: messages.map((m) => m.content).join('\n') }] },
    { runId, signal, budgetScope },
  );
  return result.summary;
}

/** مراجعة بدائل سحابية عبر البوابة (نفس عقد signal/budgetScope أعلاه — FR-T6-003/016) */
export async function alternativesViaGateway(
  gateway: AiGateway,
  runId: string,
  pairs: { id: string; arabic: string; alternatives: string[] }[],
  signal?: AbortSignal,
  budgetScope?: string,
): Promise<string> {
  const { messages } = alternativesPrompt(pairs);
  const result = await gateway.call(
    'context',
    { chapterTexts: [{ pageId: 'alternatives-review', text: messages.map((m) => m.content).join('\n') }] },
    { runId, signal, budgetScope },
  );
  return result.summary;
}
