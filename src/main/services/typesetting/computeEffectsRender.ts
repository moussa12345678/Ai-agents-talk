// ═══════════════════════════════════════════════════════════════════════════
// P17-R1 (استرداد D01 بعد حادثة القرص) — computeEffectsRender
// المعالج المستخرج لقناة fx:v1 (FR-T4-014 «تكامل العرض» · قرارات D3/D6/D8):
// رندر كومة التأثيرات بمحرك الحقيقة (renderEffectsSvg ⇒ rasterizeEffects)
// فوق التنضيد الحقيقي نفسه — بدل تقريب CSS وحده في المعاينة.
//
// النمط حرفياً من computeTextLayout.ts (P16-E03 · هابط الحاضنة D05 المُبرهن
// 57/57): دالة نقية قابلة للاختبار بلا إلكترون، تبعيات مُمرَّرة
// {projects, shaper, fontRegistry}، فشل مصنّف لا Error مقذوف (NFR-T4-004)،
// والمحرك يُستهلك كخدمة عبر تواقيعه العامة (صفر تعديل typesetting).
//
// المسار: computeTextLayout (الاتحاد نفسه أ/ب — إعادة استخدام لا استنساخ)
//   ⇒ بوابة الكومة validateEffectStackV2 (رفض مصنّف)
//   ⇒ isVisuallyNeutral (تخطي — قرار F04-ح1/G10)
//   ⇒ renderEffectsSvg + rasterizeEffects (PNG خام).
//
// الفرع (أ): قراءة snapshot ذاتية بنمط computeTextLayout.ts:137-174 —
// ازدواج مقصود وموثق (قرار D3): computeTextLayout مجمّد لا يُفتح ليعيد style
// الخام (~35 سطراً مقبولة في ملف جديد مقابل كسر تجميد ملف مُبرهن)؛ نقرأ
// الكتلة لأنفسنا لكومة التأثيرات، ثم نعيد نداء computeTextLayout بالثلاثي
// للتنضيد والحشية المشتقة والصندوق الموحد — مصدر واحد للحقيقة (ADR-0008).
//
// الكاش (قرار D6): LRU على مستوى الوحدة بسقف 32 — مفتاح قياسي مستقر
// (JSON بمفاتيح مفروزة تكرارياً للطلب الخام + إصدارا fx/المحرك)، ويُخزَّن
// الرد كاملاً (Uint8Array مشتركة: structured-clone ينسخها عند حد IPC — لا
// نسخ داخل المعالج). تنبيه تصحيحي موثّق (styleForCache): تجزئة الكومة عبر
// normalizeEffectStack كانت تُفقد التمييز بين محايد/فاشل — الخام هو المفتاح.
// قيد موثق: مفتاح الفرع (أ) يحمل الثلاثي لا محتوى الكتلة — سقف 32 يحصر
// القِدم، والرندرر يعرض محايد «رندر قديم» (editor.fxPngStale) عند إعادة
// التحديد.
// ═══════════════════════════════════════════════════════════════════════════

import type {
  FxRenderRequest,
  FxRenderResponse,
  FxRenderIssue,
  TextLayoutRequest,
  TextLayoutResponse,
} from '@shared/contracts/ipc';
import type { ProjectService } from '../projects/projectService';
import type { ShapingService } from './shaping';
import type { FontRegistry } from './fontRegistry';
import { computeTextLayout } from './computeTextLayout';
import { renderEffectsSvg, rasterizeEffects } from './effects';
import {
  validateEffectStackV2,
  isVisuallyNeutral,
} from '@shared/typesetting/effectsContract';
import { ENGINE_VERSION, type TypesetStyle } from '@shared/typesetting/model';
import type { BBox } from '@shared/domain/types';
import type { TextEffectStack } from '@shared/editor/ballon';

// ─── العقد — هبط في src/shared/contracts/ipc.ts (بنمط قنوات text:* القائمة)،
// يُعاد تصديره هنا حفظاً لسطح المعالج (نمط computeTextLayout.ts:54) ───

export type { FxRenderRequest, FxRenderResponse };

/** إصدار صيغة قناة التأثيرات (قرار D8 — المفتاح الحرفي 'fx:v1') */
export const FX_VERSION = 'fx:v1';

/** تبعيات المعالج — نفس TextLayoutDeps (ipc.ts يمررها بعد ensureShaper) */
export interface FxRenderDeps {
  projects: ProjectService;
  shaper: ShapingService;
  fontRegistry: FontRegistry;
}

// ─── الكاش (قرار D6) — LRU بسقف 32 على مستوى الوحدة ───

const FX_CACHE_CAP = 32;
const fxCache = new Map<string, FxRenderResponse>();
const fxStats = { hits: 0, misses: 0 };

/** إحصاءات الكاش للاختبارات (P17-R1 · قرار D6) */
export function fxCacheStats(): { size: number; cap: number; hits: number; misses: number } {
  return { size: fxCache.size, cap: FX_CACHE_CAP, hits: fxStats.hits, misses: fxStats.misses };
}

/** JSON مستقر: مفاتيح مفروزة تكرارياً — المفتاح لا يعتمد على ترتيب بناء
 *  الكائن من طرف الرندرر (نفس الطلب بأي ترتيب خصائص = نفس المفتاح).
 *  صناديق غير-JSON (BigInt/Function/Symbol) تُطوى إلى اسم النوع حتمياً —
 *  المفتاح لا يقذف أبداً (عقد القناة). */
function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') {
    let s: string | undefined;
    try {
      s = JSON.stringify(v ?? null);
    } catch {
      s = undefined; // BigInt يقذف في JSON.stringify — نطويه حتمياً
    }
    return s === undefined ? `"${typeof v}"` : s;
  }
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  const rec = v as Record<string, unknown>;
  const keys = Object.keys(rec).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`).join(',')}}`;
}

/** النمط الخام للتجزئة — إصلاح موثّق لثغرة صيغة D6: كانت التجزئة عبر
 *  normalizeEffectStack(الكومة) تُفقد التمييز بين «محايد مشروع» و«فاشل مُصنّف»
 *  (كلاهما يُسوّي إلى null — قياس fx-render.test.ts: الكومة الفارغة المخزّنة
 *  كانت تُقدَّم لطلب effects='nope'/نوع مجهول/NaN!) وكذلك بين روابط تُرسَم
 *  مختلفة (#ABC ≠ #aabbcc نصاً · دوران 370° ≠ 10° سلسلةً). القاعدة التصحيحية:
 *  المفتاح يجب أن يحدد المخرَج حرفياً — فالرسم يستهلك الكومة الخام نفسها
 *  (renderEffectsSvg يقرأ rotationDeg/color الخام)؛ التسوية بقيت في buildCacheKey
 *  المحرك (A07) حيث تكون آمنة لأن المفتاح هناك لا يخزّن ردّاً كاملاً. */
function styleForCache(
  style: (Omit<Partial<TypesetStyle>, 'effects'> & { effects?: unknown }) | undefined,
): unknown {
  return style ?? null; // الخام كما هو — stableStringify يفرز المفاتيح
}

/** مفتاح الكاش (قرار D6 + الإصلاح الموثّق في styleForCache): الطلب القياسي
 *  الخام + الإصداران (fx والمحرك — رفع أي منهما يُبدّد المفاتيح حتماً فلا
 *  قِدم يعبر ترقية). */
function cacheKeyOf(req: FxRenderRequest): string {
  const payload =
    'blockId' in req
      ? {
          branch: 'block',
          projectId: req.projectId,
          pageId: req.pageId,
          blockId: req.blockId,
          fillColor: req.fillColor ?? null,
        }
      : {
          branch: 'free',
          text: req.text,
          style: styleForCache(req.style),
          box: req.box == null || typeof req.box !== 'object' ? null : { w: req.box.w, h: req.box.h },
          fillColor: req.fillColor ?? null,
        };
  return `${FX_VERSION}|${ENGINE_VERSION}|${stableStringify(payload)}`;
}

// ─── أدوات الرد — فشل مصنّف ومحايد، بلا رمي أبداً (NFR-T4-004) ───

/** أبعاد قماش الرندر من الصندوق: موجبة ⇒ مقرَّبة بأرضية 1 (عقد
 *  renderEffectsSvg)؛ معدومة/فاسدة ⇒ 0 (فشل مبكر بلا صندوق أصلاً). */
function dimsOf(box: BBox): { width: number; height: number } {
  return {
    width: Number.isFinite(box.w) && box.w > 0 ? Math.max(1, Math.round(box.w)) : 0,
    height: Number.isFinite(box.h) && box.h > 0 ? Math.max(1, Math.round(box.h)) : 0,
  };
}

function failed(box: BBox, issues: FxRenderIssue[]): FxRenderResponse {
  const { width, height } = dimsOf(box);
  return {
    fxVersion: FX_VERSION,
    engineVersion: ENGINE_VERSION,
    ok: false,
    neutral: false,
    png: new Uint8Array(0),
    svg: '',
    width,
    height,
    box,
    issues,
  };
}

function neutralOf(layoutResp: TextLayoutResponse): FxRenderResponse {
  const { width, height } = dimsOf(layoutResp.box);
  return {
    fxVersion: FX_VERSION,
    engineVersion: layoutResp.engineVersion,
    ok: true,
    neutral: true,
    png: new Uint8Array(0),
    svg: '', // لا رسم أصلاً — الجسر يتخطى (قرار D3)
    width,
    height,
    box: layoutResp.box,
    issues: [],
  };
}

/** ValidationIssue/EffectsValidationIssue ⇒ FxRenderIssue (الإسقاط المشترك:
 *  code+field — الرسائل العربية تبقى في مصادرها، القناة تحمل التصنيف فقط). */
function toIssue(i: { code: string; field: string }): FxRenderIssue {
  return { code: i.code, field: i.field };
}

// ─── الفرع (أ): snapshot ذاتي — ازدواج موثق لcomputeTextLayout.ts:137-174 ───

type BlockSnapshot =
  | { ok: true; effects: unknown }
  | { ok: false; issue: FxRenderIssue };

function readBlockSnapshot(
  deps: FxRenderDeps,
  req: { projectId: string; pageId: string; blockId: string },
): BlockSnapshot {
  try {
    const { db } = deps.projects.openProject(req.projectId); // PROJECT_NOT_FOUND:id (projectService.ts:104)
    try {
      const page = deps.projects.getPageById(db, req.pageId);
      if (!page) return { ok: false, issue: { code: 'PAGE_NOT_FOUND', field: 'pageId' } }; // بنمط pageGet:274 لكن مصنّفاً — عقد fx لا يقذف
      const block = deps.projects
        .getTextBlocks(db, req.pageId)
        .find((b) => b.id === req.blockId);
      if (!block) return { ok: false, issue: { code: 'BLOCK_NOT_FOUND', field: 'blockId' } };
      // كومة التأثيرات من style الكتلة نفسها (كما يقرؤها الأنبوب runtime.ts:552)
      return {
        ok: true,
        effects: (block.style as { effects?: unknown }).effects,
      };
    } finally {
      db.close();
    }
  } catch (err) {
    // openProject يرمي PROJECT_NOT_FOUND:id — نصنّفه بدل القذف (NFR-T4-004)؛
    // أي رمي آخر من طبقة القاعدة يُسقط على FX_SNAPSHOT_FAILED بصوت الرسالة.
    const msg = String((err as Error)?.message ?? err);
    const code = /^[A-Z][A-Z0-9_]+(?=:|$)/.exec(msg)?.[0] ?? 'FX_SNAPSHOT_FAILED';
    return { ok: false, issue: { code, field: 'projectId' } };
  }
}

// ─── المعالج — دالة نقية قابلة للاختبار بلا إلكترون (نمط computeTextLayout) ───

export async function computeEffectsRender(
  deps: FxRenderDeps,
  req: FxRenderRequest,
): Promise<FxRenderResponse> {
  // حارس المدخل بنمط computeTextLayout.ts:120 (P16-CP1 F03-a): الطلب غير
  // الكائني (null/سلسلة/رقم/مصفوفة عبر IPC فوضوي) رد مصنّف لا TypeError خام.
  if (req == null || typeof req !== 'object' || Array.isArray(req)) {
    return failed({ x: 0, y: 0, w: 0, h: 0 }, [{ code: 'FX_REQUEST_INVALID', field: 'request' }]);
  }

  // الكاش قبل أي عمل (قرار D6) — الطلبات غير الكائنية فوقَ رخيصة فلا تُخزَّن.
  const key = cacheKeyOf(req);
  const cached = fxCache.get(key);
  if (cached) {
    fxCache.delete(key);
    fxCache.set(key, cached); // LRU: إعادة إدراج — الأقدم استخداماً يُبعد أولاً
    fxStats.hits++;
    return cached;
  }
  fxStats.misses++;

  const res = await renderUncached(deps, req);
  fxCache.set(key, res);
  if (fxCache.size > FX_CACHE_CAP) {
    const oldest = fxCache.keys().next().value;
    if (oldest !== undefined) fxCache.delete(oldest);
  }
  return res;
}

async function renderUncached(
  deps: FxRenderDeps,
  req: FxRenderRequest,
): Promise<FxRenderResponse> {
  // ── حل الاتحاد: كومة خام + طلب تنضيد مطابق للفرع نفسه ──
  let rawStack: unknown;
  let layoutReq: TextLayoutRequest;
  if ('blockId' in req) {
    const snap = readBlockSnapshot(deps, req);
    if (!snap.ok) return failed({ x: 0, y: 0, w: 0, h: 0 }, [snap.issue]);
    rawStack = snap.effects;
    layoutReq = { projectId: req.projectId, pageId: req.pageId, blockId: req.blockId };
  } else {
    rawStack = req.style == null ? undefined : (req.style as { effects?: unknown }).effects;
    // style معدوم ≡ {} (المحرك يدمج الافتراضيات — layout.ts:899 style = {})
    layoutReq = {
      text: req.text,
      style: (req.style ?? {}) as Partial<TypesetStyle>,
      box: req.box,
    };
  }

  // ── التنضيد عبر المعالج المجمّد (قرار D3: إعادة استخدام لا استنساخ) ──
  const layoutResp = await computeTextLayout(deps, layoutReq);
  if (layoutResp.layout.kind === 'invalid') {
    // فشل مصنّف من المحرك (TEXT_NOT_STRING/BOX_NOT_FINITE/…) — إسقاط code+field
    return failed(layoutResp.box, layoutResp.layout.issues.map(toIssue));
  }
  // اختيار موثق (D3): نص فارغ/فراغات (kind:'empty') ⇒ محايد — لا غليفات
  // أصلاً فلا معنى لرسم كومة فوق فراغ؛ ok مع غليفات غير قابلة للرسم (فراغات
  // صفرية الحبر وحدها) ⇒ SVG فارغ يُنقّط حتمياً (PNG صغير ثابت — القفل يلتقطه).
  if (layoutResp.layout.kind === 'empty') {
    return neutralOf(layoutResp);
  }

  // ── بوابة الكومة (C02 §6-ج — القناة صوت الرفض الأول) ──
  // الغائب/null ⇒ محايد (غياب الكومة ليس خطأ) — قبل البوابة (وإلا لصار
  // الخطأ STACK_NOT_ARRAY على الغائب).
  if (rawStack == null) return neutralOf(layoutResp);
  const verdict = validateEffectStackV2(rawStack);
  if (!verdict.ok) {
    return failed(layoutResp.box, verdict.issues.map(toIssue));
  }
  // محايدة بصرياً (فارغة ≡ غاب بعد التسوية — قرار F04-ح1/G10): تخطٍّ كامل،
  // ok=true — الجسر لا يرسم (لا «فشل» وهمياً على كومة لا ترسم شيئاً).
  if (isVisuallyNeutral(rawStack)) return neutralOf(layoutResp);

  // ── الرسم: الخام نفسه بعد عبور البوابة (نمط computeTextLayout.ts:184 —
  // لا نمرر المُسوّى: رسم المستخدم بترتيبه، التسوية للكاش حصراً) ──
  const stack = rawStack as TextEffectStack;
  const { width, height } = dimsOf(layoutResp.box);
  try {
    const svg = await renderEffectsSvg(
      deps.shaper,
      layoutResp.layout,
      stack,
      { x0: 0, y0: 0, width, height },
      req.fillColor ?? '#111111',
    );
    const png = await rasterizeEffects(svg, width, height);
    return {
      fxVersion: FX_VERSION,
      engineVersion: layoutResp.engineVersion,
      ok: true,
      neutral: false,
      png,
      svg,
      width,
      height,
      box: layoutResp.box,
      issues: [],
    };
  } catch (err) {
    // دفاع أخير (NFR-T4-004): فشل sharp/librsvg العابر يُصنَّف لا يقذف —
    // الكاش يخزنه كما أي رد (سقف 32 يحصر أثره، وإعادة المحاولة بنص مختلف
    // تفتح مفتاحاً جديداً). الرسالة تُسقَط عمداً: العقد يحمل code+field حصراً.
    void err;
    return failed(layoutResp.box, [{ code: 'FX_RENDER_FAILED', field: 'render' }]);
  }
}
