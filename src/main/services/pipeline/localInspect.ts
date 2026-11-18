// ═══════════════════════════════════════════════════════════════════════════
// src/main/services/pipeline/localInspect.ts — STAGE 06 · PHASE 09 (FR-T6-007 · S6-K)
// ═══════════════════════════════════════════════════════════════════════════
// المفتش المحلي الحتمي (INSPECT بلا سحاب): فحص ما كُتب بعد التنضيد — هندسي
// (أرضية الحجم/صلاحية المضلع) + فحوص نصية بنيوية (منطقة-بلا-نص/توفو/توازن
// العزل) + إعادة فحص نطاق التركيب (مرآة بوابة 9 حرفياً بمساعداتها المصدَّرة)
// — بملاحظات منظمة باتحاد مغلق ومقاييس رقمية مسجلة.
//
// قوانين ملزمة:
//   • حتمية بالبايت: لا ساعة (Date) ولا عشوائية ولا شبكة — نفس المدخلات ⇒
//     نفس التقرير (شاهد مباشر). التوفو عبر حقن coverage (ShapingService.coverage
//     — قياس استباقي بإيجابيات كاذبة موثقة layout.ts:331-333، لذلك شدته
//     review لقرار بشري لا فعل آلي).
//   • اتحاد مغلق: LocalInspectCode هو كل ما يمكن أن يصدر — الكتالوج مجمّد
//     (LOCAL_INSPECT_CODES) وكل ما خارجه لا يُخترع (شاهد).
//   • صفر بوابة: الوحدة لا تستقبل gateway أصلاً — الاستدلال الوحيد غير
//     المتزامن هو coverage المحلي (جاسوس البوابة = 0 في التكامل).
//   • لا ازدواج مع خيوط التنضيد: أسطر التحذير النصية (قوالب مجمدة بعقود
//     الواجهة) تبقى مسؤولية خطوة التنضيد/الفحوص الصفحية القائمة؛ هذه الوحدة
//     تضيف القناة المنظمة (findings+metrics) التي تستهلكها حلقة P10.
import type { TextBlock, TextRegion } from '@shared/domain/types';
import { validatePolygon } from '@shared/typesetting/bubbleShape';
import { isolateBalance } from '@shared/domain/isolates';
import {
  parseRequestSnapshot,
  canonicalBox,
  roundedPolygon,
  sameBoxValues,
  samePolygonValues,
} from '../cleaning/composition';

export const LOCAL_INSPECT_VERSION = 'inspect:v1';

/** اتحاد ملاحظات المفتش المغلق (FR-T6-007) — الأكواد الأربعة الأولى هندسية،
 *  الأربعة التالية نصية بنيوية، والأخيرة إعادة فحص نطاق التركيب */
export type LocalInspectCode =
  | 'MINFONT_FLOOR'
  | 'SHAPE_INVALID'
  | 'REGION_NO_TEXT'
  | 'RTL_MISMATCH'
  | 'ISOLATE_IMBALANCE'
  | 'TOFU'
  | 'COMPOSITION_REGION_DRIFT';

/** الكتالوج المجمّد — شاهد الاتحاد المغلق يثبت التطابق مع النوع */
export const LOCAL_INSPECT_CODES: readonly LocalInspectCode[] = [
  'MINFONT_FLOOR',
  'SHAPE_INVALID',
  'REGION_NO_TEXT',
  'RTL_MISMATCH',
  'ISOLATE_IMBALANCE',
  'TOFU',
  'COMPOSITION_REGION_DRIFT',
] as const;

export interface InspectFinding {
  code: LocalInspectCode;
  pageId: string;
  /** معرف الهدف (كتلة/منطقة) أو null للفحوص الصفحية */
  targetId: string | null;
  severity: 'review' | 'info';
  message: string;
  /** مقاييس رقمية مسجلة — لا أرقام مدفونة في النصوص */
  metrics: Record<string, number>;
}

export interface PageInspectMetrics {
  regions: number;
  blocks: number;
  regionsWithoutText: number;
  tofuMissingCodepoints: number;
  unbalancedBlocks: number;
  findings: number;
}

export interface PageInspectReport {
  version: string;
  findings: InspectFinding[];
  metrics: PageInspectMetrics;
}

/** صف مصنوع مقبول حيّ لصفحة — يُقرأ في خطوة qc ويمرر جاهزاً (لا DB هنا) */
export interface CompositionDriftRow {
  regionId: string;
  requestRaw: string;
}

export interface LocalInspectInput {
  page: { id: string; order: number };
  blocks: TextBlock[];
  regions: TextRegion[];
  compositionAccepted: CompositionDriftRow[];
  resolveFontPath: (family: string) => string | undefined;
}

export interface LocalInspectDeps {
  coverage: (text: string, fontPath?: string) => Promise<{ covered: boolean; missingCodepoints: number[] }>;
}

/** الفحص المحلي الحتمي لصفحة واحدة — كل الفحوص أعلاه؛ لا كتابة، لا حالة جانبية */
export async function inspectPageLocally(
  input: LocalInspectInput,
  deps: LocalInspectDeps,
): Promise<PageInspectReport> {
  const findings: InspectFinding[] = [];
  const { blocks, regions, page } = input;
  const pageId = page.id;

  // (1) هندسي — أرضية الحجم: الوصول لأصغر حجم دون ملاءمة كاملة (مرآة الفحص
  // الصفحي القائم لكن بملاحظة منظمة ومقاييس بدل نص فقط)
  for (const b of blocks) {
    const region = b.regionId !== null ? regions.find((r) => r.id === b.regionId) ?? null : null;
    if (region === null) continue;
    if (typeof b.style.fontSize === 'number' && typeof b.style.minFontSize === 'number'
      && b.style.fontSize <= b.style.minFontSize) {
      findings.push({
        code: 'MINFONT_FLOOR',
        pageId,
        targetId: b.id,
        severity: 'review',
        message: `وصل النص لأصغر حجم دون ملاءمة كاملة (${String(b.text).slice(0, 10)}…)`,
        metrics: { fontSize: b.style.fontSize, minFontSize: b.style.minFontSize },
      });
    }
  }

  // (2) هندسي — صلاحية مضلع الفقاعة (مرآة شرط التنضيد :753-754: مضلع موجود
  // وفاسد ⇒ إعلان — لا توقف)
  for (const r of regions) {
    if (r.polygon === null) continue;
    const v = validatePolygon(r.polygon);
    if (v !== null && !v.ok) {
      findings.push({
        code: 'SHAPE_INVALID',
        pageId,
        targetId: r.id,
        severity: 'review',
        message: `مضلع الفقاعة غير صالح (${v.reason})`,
        metrics: { vertices: r.polygon.length },
      });
    }
  }

  // (3) نصي بنيوي — منطقة بلا نص
  const regionsWithoutText = regions.filter(
    (r) => !blocks.some((b) => b.regionId === r.id && String(b.text).trim().length > 0),
  );
  for (const r of regionsWithoutText) {
    findings.push({
      code: 'REGION_NO_TEXT',
      pageId,
      targetId: r.id,
      severity: 'review',
      message: `منطقة بلا نص (${r.id})`,
      metrics: {},
    });
  }

  // (4) نصي بنيوي — منطقة عربية باتجاه غير RTL
  for (const r of regions) {
    if (r.language === 'ar' && r.direction !== 'rtl') {
      findings.push({
        code: 'RTL_MISMATCH',
        pageId,
        targetId: r.id,
        severity: 'review',
        message: 'منطقة عربية باتجاه غير RTL',
        metrics: {},
      });
    }
  }

  // (5) نصي بنيوي — توازن عوازل الاتجاه (إعلان استشاري غير حاجب — X9a)
  let unbalancedBlocks = 0;
  for (const b of blocks) {
    const bal = isolateBalance(typeof b.text === 'string' ? b.text : '');
    if (!bal.balanced) {
      unbalancedBlocks += 1;
      findings.push({
        code: 'ISOLATE_IMBALANCE',
        pageId,
        targetId: b.id,
        severity: 'review',
        message: `عوازل اتجاه غير متوازنة (${b.id})`,
        metrics: { finalDepth: bal.finalDepth, minDepth: bal.minDepth },
      });
    }
  }

  // (6) نصي بنيوي — توفو: تغطية الخط للمحارف (قياس استباقي بإيجابيات كاذبة
  // موثقة — شدة review لقرار بشري؛ الحقيقة الأرضية gid-0 تبقى في نتائج
  // التنضيد نفسها)
  let tofuMissingCodepoints = 0;
  for (const b of blocks) {
    const text = typeof b.text === 'string' ? b.text : '';
    if (text.length === 0) continue;
    const fontPath = input.resolveFontPath(b.style.fontFamily);
    const cov = await deps.coverage(text, fontPath);
    if (cov.missingCodepoints.length > 0) {
      tofuMissingCodepoints += cov.missingCodepoints.length;
      findings.push({
        code: 'TOFU',
        pageId,
        targetId: b.id,
        severity: 'review',
        message: `محارف غير مغطاة بالخط (${cov.missingCodepoints.length}) — احتمال توفو`,
        metrics: { missing: cov.missingCodepoints.length, first: cov.missingCodepoints[0] ?? 0 },
      });
    }
  }

  // (7) إعادة فحص نطاق التركيب — مرآة حرفية لبوابة 9 (composition.ts:954-982)
  // بمساعداتها المصدَّرة نفسها: تطبيع Math.round المتماثل للصندوق والمضلع
  // ومساواة القفل — لا انحراف دلالي بين بوابة القبول والمفتش أبداً
  for (const row of input.compositionAccepted) {
    const live = regions.find((r) => r.id === row.regionId) ?? null;
    const snap = parseRequestSnapshot(row.requestRaw);
    if (live === null || snap === null) {
      findings.push({
        code: 'COMPOSITION_REGION_DRIFT',
        pageId,
        targetId: row.regionId,
        severity: 'review',
        message: live === null
          ? 'منطقة التركيب المقبول اختفت من الصفحة'
          : 'لقطة طلب التركيب غير قابلة للإعادة (لا يمكن إثبات الثبات)',
        metrics: { unprovable: 1 },
      });
      continue;
    }
    const liveBox = canonicalBox(live.bbox);
    const snapBox = snap.bbox !== null ? canonicalBox(snap.bbox) : null;
    const livePoly = roundedPolygon(live.polygon);
    const snapPoly = roundedPolygon(snap.polygon);
    const boxEqual = snapBox !== null && sameBoxValues(liveBox, snapBox);
    const polyEqual = samePolygonValues(livePoly, snapPoly);
    const lockEqual = snap.locked === live.locked;
    if (!boxEqual || !polyEqual || !lockEqual) {
      findings.push({
        code: 'COMPOSITION_REGION_DRIFT',
        pageId,
        targetId: row.regionId,
        severity: 'review',
        message: 'منطقة التركيب المقبول انحرفت عن لقطة القبول (bbox/مضلع/قفل)',
        metrics: {
          boxDrift: boxEqual ? 0 : 1,
          polyDrift: polyEqual ? 0 : 1,
          lockDrift: lockEqual ? 0 : 1,
        },
      });
    }
  }

  const metrics: PageInspectMetrics = {
    regions: regions.length,
    blocks: blocks.length,
    regionsWithoutText: regionsWithoutText.length,
    tofuMissingCodepoints,
    unbalancedBlocks,
    findings: findings.length,
  };
  return { version: LOCAL_INSPECT_VERSION, findings, metrics };
}
