// P23/PL3-105 — بطارية corpus الطباعة العربية الذهبي (إعادة بناء)
// 83 مدخلاً × 3 مستويات (bidi/تشكيل/تنضيد) — يقرأ tests/fixtures/typography-corpus/corpus.json
// ويشغّل البطارية كاملة مرتين: الحتمية شرط (ملخص النتائج متطابق حرفياً).
// المدخلات المرتبطة بعيوب: PL3-092/093/094/095/176 موسومة في الـfixture نفسه.
// PHASE 07: T1-13..18 — مدخلات قواعد UAX#9 التي أغلقها تبنّي bidi-js (S4-009)
// مع البدايات المطلقة expectStarts (S4-005).
// PHASE 12 (corpus v5 · P12-G04): T3-26..29 — هندسة padding (B03: paddingWrap/
// paddingBaseline/paddingOverflowFlag — الشريط ww/wh وخط الأساس والعلم الصادق)
// وحتمية الضبط justify مع خواتيم الفقرات بلا تمديد (justifyDeterminism —
// C01/C05/B05-D2). القيم مقيسة أرضياً (probe-G04/probe-IMPL4b).
// PHASE 13 (corpus v6 · P13-G04): T3-30..35 — هندسة inscribed (C01-ق1):
// المضلع حشية رباعية محسوبة داخل bbox (grid=4) تُمرر كpadding (inscribedDiamond/
// inscribedCloud/inscribedEllipse)، وأرضية القراءة 10 بعلم صادق
// (inscribedFloorReached — C03)، وهوية بلا مضلع (inscribedNoPolygonIdentity —
// C07 §2 مع قيد التمايز)، والانهيار الشديد الضيق عبر البوابة القائمة
// (inscribedCollapseInvalid — C07 §1.1: PADDING_EXCEEDS_BOX ⇒ invalid).
// القيم مقيسة أرضياً بمسبار P13-G04 على المحرك/الخط المودَع.

// PHASE 15 (corpus v8 · P15-B02/D06 + تتمة F06/G03): T1-19..25 + T2-31..35 + T3-43..50 —
// النص المختلط (FR-T4-011): تلاصق AN↔EN، CJK جزيرة LTR، عوازل صفرية التقدم، CJK بخط
// SC، per-run متعدد السكربتات، سياسة الأرقام الثلاث، كنشوك «»؛؟ عند الحافة، والعمودي
// المتجاهَل حتمياً (قرار C01-7). تتمة المنسق بعد F06: T3-49 الجامع للستة وT3-50 عوازل
// اللف — كلاهما multiLineWrap معاد استخدامه (صفر معالجات). القيم مقيسة أرضياً بمسبار
// P15-D06 (49/49) والتتمة F06/G03، على محرك بلا registry (سابقة T2-24): T3-43 يمرر
// fallbacks صريحة لكن بلا تسجيل فيبقى حارسه غير متحسس للتوفو (توثيق D06: 1/cps=20320).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitRuns, visualRuns } from '@main/services/typesetting/bidi';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk } from '@main/services/typesetting/layout';
import { classifyRegionShape, inscribedPadding } from '@shared/typesetting/bubbleShape';
import { validatePaddingVsBox } from '@shared/domain/validation';
import { NASKH, FONTS_DIR } from '../helpers/context';
// ══ كوربوس v7 — التأثيرات (PHASE 14 · P14-D06/G04): المحرك والعقد والوحدات النقية ══
import { renderEffectsSvg, rasterizeEffects } from '@main/services/typesetting/effects';
import { effectPadOf, effectAwareQuad } from '@shared/typesetting/effectPad';
import { validateEffectStackV2, normalizeEffectStack, isVisuallyNeutral } from '@shared/typesetting/effectsContract';
import { buildCacheKey } from '@shared/typesetting/model';
import { ExportService } from '@main/services/export/exportService';
import type { TextEffectStack } from '@shared/editor/ballon';
import { createHash } from 'node:crypto';

// ══ كوربوس v8 — النص المختلط (PHASE 15 · P15-B02/D06): المحرك المسجّل داخل معالج ══
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
// P15-G03 (تصويب معالج digitPolicy): مبرهنة الاتساق أ-2-ب (P15-F01 §1-بند1) —
// التوأم يُبنى بالتحويل الصريح للنص ثم تنضيد بلا سياسة.
import { applyDigitPolicy } from '@shared/domain/digits';

interface T1Entry {
  id: string;
  text: string;
  base: 'rtl' | 'ltr';
  expectRuns: [string, 'rtl' | 'ltr'][];
  expectStarts?: number[];
  defect?: string;
}
interface T2Entry {
  id: string;
  kind: string;
  text: string;
  text2?: string;
  half?: string;
  size: number;
  dir?: 'rtl' | 'ltr';
  features?: Record<string, number>;

  /** مسار خط مباشر للتشكيل (PHASE 15 · corpus v8 · T2-32 — CJK بخط SC:
   *  مسار نسبي من جذر المستودع، نمط dir/features حقلا مدخل اختياري). */
  fontPath?: string;
  defect?: string;
}
interface T3Entry {
  id: string;
  kind: string;
  text: string;
  box: { w: number; h: number };
  /** مضلع المنطقة القابلة للكتابة (PHASE 13 · C01 — corpus v6 · P13-G04):
   *  غيابه/null = مسار P12 كما هو (التوافق الرجعي عقد C07 §5). */
  polygon?: number[][] | null;
  /** موضع المنطقة في الصفحة (v6): مع box يكوّن bbox الاشتقاق للتصنيف. */
  region?: { x: number; y: number };
  /** حشية المستخدم المدمجة بالأقصى عند الاشتقاق (v6 — نمط bubble-fit). */
  shapePad?: { top: number; right: number; bottom: number; left: number };
  style: {
    fontSize: number;
    minFontSize: number;
    lineHeight: number;
    align: 'start' | 'center' | 'end' | 'justify';
    direction: 'rtl' | 'ltr';
    autofit: boolean;
    /** حشية الجهات الأربع (PHASE 12 · B03 — corpus v5): غيابها = الشريط هو الصندوق نفسه.
     *  في v6 (T3-30..33): الحارسة الحرفية للحشية المشتقة المُقيسة (guard). */
    padding?: { top: number; right: number; bottom: number; left: number };
    /** لون التعبئة عبر القمع (PHASE 14 · corpus v7 · T3-41 — الجراحة ج). */
    color?: string;

    /** سلسلة احتياط صريحة (PHASE 15 · corpus v8 · T3-43 — CJK بالسلسلة؛
     *  الصريح يغلب الافتراضي — عقد الغرس layout.ts:223). */
    fallbacks?: string[];
    /** سياسة نظام الأرقام (PHASE 15 · corpus v8 · T3-44..46 — الغياب ≡ preserve
     *  هندسياً؛ تُطبَّق عند التنضيد فقط — عقد A04/B01). */
    digitPolicy?: 'preserve' | 'arabic-indic' | 'western';
    /** اتجاه العمود (PHASE 15 · corpus v8 · T3-48 — قرار C01-7: متجاهَل حتمياً
     *  من الرياضيات الأفقية؛ حقل مطعَّم يمنع تسمم كاش مستقبلي — عقد FR-T4-012). */
    orientation?: 'horizontal' | 'vertical';
    /** ملف الشكل القابل للكتابة (PHASE 20 · corpus v9 · T3-51..56 — ADR-0022):
     *  بيانات نسبية للصندوق تفعّل مسار widthAtY (الفاصل السطري + المسح الهابط). */
    shapeProfile?: import('@shared/typesetting/bubbleShape').WritableShape;
  };
  /** كومة التأثيرات (PHASE 14 · corpus v7 · P14-D06): مستوى الإدخال لا style —
   *  النوع موجود أصلاً في @shared/editor/ballon — صفر تعديل src. */
  effects?: TextEffectStack;
  /** أبعاد الصفحة لقمع التصدير (T3-41). */
  page?: { w: number; h: number };
  /** قيم حارسة مقيسة (corpus v5 — P12-G04): خط الأساس الأول بلا padding مثلاً.
   *  v6 (P13-G04) تضيف حراسات inscribed الكاملة (fs/أسطر/عروض/أعلام). */
  expect?: {
    firstBaselineOffset?: number;
    fontSize?: number;
    lines?: string[];
    widths?: number[];
    heightPx?: number;
    overflow?: boolean;
    baselineY0?: number;
    lineCount?: number;
    visualOverflow?: boolean;
    emergencyBreaks?: boolean;
    collapsedPadding?: { top: number; right: number; bottom: number; left: number };
    kind?: 'invalid';
    issueCodes?: string[];
    // ══ corpus v7 (PHASE 14 · P14-D06/G04): حراسات التأثيرات المقيسة ══
    renderHeight?: number;
    svgBytes?: number;
    svgSha1?: string;
    deterministic?: boolean;
    pathCount?: number;
    filterCount?: number;
    textCount?: number;
    shadowTranslate?: string;
    paintOrder?: string;
    shadowBeforeOutline?: boolean;
    orderInvariance?: { bytesIdentical: boolean; styleHashOutlineFirst: string; styleHashShadowFirst: string };
    linearGradientCount?: number;
    gradientUnitsUserSpaceOnUseCount?: number;
    rasterWarmOrangePx?: number;
    rasterDarkRedPx?: number;
    rasterWarmOrangePxMin?: number;
    rasterDarkRedPxMin?: number;
    fillNone?: boolean;
    strokeColor?: string;
    strokeWidthPx?: number;
    solidFillLayerCount?: number;
    inkPx?: number;
    inkExpansionPx?: { left: number; right: number; top: number; bottom: number };
    inkExpansionModel?: string;
    rotateTransform?: string;
    rotatePivot?: string;
    aabb?: { inkW: number; inkH: number; wAabb: number; hAabb: number };
    rasterAabb?: { w: number; h: number };
    clippedPx?: number;
    clippedPct?: number;
    noRotationClippedPx?: number;
    svgLiteral?: string;
    geometryIdentity?: boolean;
    styleHashEmptyWired?: string;
    styleHashAbsent?: string;
    styleHashPostNormalizeUnified?: string;
    exportLayerByteIdentity?: boolean;
    exportLayerBytes?: number;
    pinNote?: string;
    alphaPx?: number;
    inkBbox?: [[number, number], [number, number]];
    changedPx?: number;
    changedPct?: number;
    outlinePx?: number;
    shadowPx?: number;
    greenPx?: number;
    styleHashWithFx?: string;
    styleHashWithoutFx?: string;
    todayLayerByteIdentity?: boolean;
    todayLayerBytes?: number;
    todayAlphaPx?: number;
    validateOk?: boolean;
    validateErrors?: string[];
    variantErrors?: Record<string, string>;
    emptySvgFormula?: string;
    // ══ corpus v9 (PHASE 20 · ADR-0022): حراسات widthAtY المقيسة ══
    fsProfile?: number;
    fsQuad?: number;
    fs?: number;
    n?: number;
    probes?: number;
  };
  defect?: string;
}
const corpus = JSON.parse(
  readFileSync(join(process.cwd(), 'tests', 'fixtures', 'typography-corpus', 'corpus.json'), 'utf8'),
) as {
  tier1Bidi: T1Entry[];
  tier2Shaping: T2Entry[];
  tier3Layout: T3Entry[];
};

/** عدّاد توكيدات — نتحقق في النهاية أنه ≥ 200 (مواصفة corpus الأصلية: 205) */
let assertionCount = 0;
function tick(n = 1): void {
  assertionCount += n;
}

async function runTier1(): Promise<Record<string, unknown>> {
  const digest: Record<string, unknown> = {};
  for (const e of corpus.tier1Bidi) {
    const runs = splitRuns(e.text, e.base);
    // 1) مطابقة البنية المتوقعة (نص + اتجاه لكل run)
    expect(runs.map((r) => [r.text, r.dir])).toEqual(e.expectRuns);
    // 1ب) البدايات المطلقة (S4-005) — عند توفرها في المدخل
    if (e.expectStarts) {
      expect(runs.map((r) => r.start)).toEqual(e.expectStarts);
      tick();
    }
    // 2) لا فقدان: اتحاد الـruns = النص الأصلي
    expect(runs.map((r) => r.text).join('')).toBe(e.text);
    // 3) الترتيب البصري: معكوس للأساس RTL
    const v = visualRuns(e.text, e.base);
    expect(v.map((r) => r.text)).toEqual(e.base === 'rtl' ? [...e.expectRuns].reverse().map((x) => x[0]) : e.expectRuns.map((x) => x[0]));
    tick(3);
    digest[e.id] = runs.map((r) => [r.text, r.dir]);
  }
  return digest;
}

async function runTier2(shaper: ShapingService): Promise<Record<string, unknown>> {
  const digest: Record<string, unknown> = {};
  const engine = new TextLayoutEngine(shaper, NASKH);
  for (const e of corpus.tier2Shaping) {
    switch (e.kind) {
      case 'basicArabic': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const r2 = await shaper.shape(e.text, { sizePx: e.size * 2, direction: 'rtl' });
        expect(r.glyphs.length).toBeGreaterThan(0);
        expect(r.width).toBeGreaterThan(0);
        expect(r2.width).toBeGreaterThan(r.width); // مقياس خطي تقريباً
        tick(3);
        digest[e.id] = { g: r.glyphs.length, w: r.width.toFixed(3) };
        break;
      }
      case 'latinLtrClusters': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        const clusters = r.glyphs.map((g) => g.cluster);
        expect(clusters).toEqual([...clusters].sort((a, b) => a - b)); // تصاعدي = LTR صحيح
        expect(r.direction).toBe('ltr');
        tick(2);
        digest[e.id] = clusters.join(',');
        break;
      }
      case 'mixedMeasureEqualsRunSum': {
        // PL3-095: المحرك يقيس المختلط بنموذج الـruns — عرض السطر = مجموع عروض
        // الـruns كل واحد مشكّل باتجاهه (لا مخزن واحد الاتجاه)
        const runs = splitRuns(e.text, e.dir ?? 'rtl');
        let sum = 0;
        for (const r of runs) sum += (await shaper.shape(r.text, { sizePx: e.size, direction: r.dir })).width;
        expect(runs.length).toBeGreaterThan(1); // فعلاً مختلط
        expect(sum).toBeGreaterThan(0);
        const laid = unwrapOk(await engine.layout(e.text, { w: 10000, h: 200 }, {
          fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: e.dir ?? 'rtl', autofit: false,
        }));
        expect(laid.lines.length).toBe(1); // صندوق عريض — سطر واحد
        expect(laid.lines[0]!.width).toBeCloseTo(sum, 1); // قياس المحرك = مجموع الـruns
        // المقطع اللاتيني داخل السطر مشكّل ltr — لا يُشكّل في مخزن RTL
        const latinSeg = laid.lines[0]!.segments.find((s) => /^[A-Za-z0-9]/.test(s.text));
        expect(latinSeg).toBeTruthy();
        expect(latinSeg!.dir).toBe('ltr');
        tick(6);
        digest[e.id] = { runs: runs.length, lineW: +laid.lines[0]!.width.toFixed(2), sum: +sum.toFixed(2) };
        break;
      }
      case 'digitsAscendingClusters': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        const clusters = r.glyphs.map((g) => g.cluster);
        expect(clusters).toEqual([...clusters].sort((a, b) => a - b));
        expect(splitRuns(e.text, 'rtl')[0]!.dir).toBe('ltr'); // الأرقام (وفواصلها) تعرض LTR (AN/EN زمامية زوجية)
        tick(2);
        digest[e.id] = clusters.join(',');
        break;
      }
      case 'spaceMonotonic': {
        const w1 = (await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' })).width;
        const w2 = (await shaper.shape(e.text2!, { sizePx: e.size, direction: 'ltr' })).width;
        expect(w2).toBeGreaterThan(w1); // مسافة إضافية = عرض أكبر
        tick(1);
        digest[e.id] = [w1.toFixed(3), w2.toFixed(3)];
        break;
      }
      case 'lamAlefLigature': {
        // S4-008 (PHASE 08): عائلة لام-ألف — زوج rlig متفكك في النسخ؛ المتصل ≠ المفرد،
        // والعرض أضيق من مجموع المفردَين (وصل حقيقي لا إلصاق)، ولا notdef إطلاقاً
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        expect(r.glyphs.every((g) => g.gid > 0)).toBe(true);
        expect(r.glyphs.length).toBeGreaterThanOrEqual(2);
        expect(r.glyphs.length).toBeLessThanOrEqual(3); // لا=2 · لأ/لإ/لآ=3 (الهمزة مكون منفصل)
        const lamAlone = await shaper.shape('ل', { sizePx: e.size, direction: 'rtl' });
        const alefAlone = await shaper.shape('ا', { sizePx: e.size, direction: 'rtl' });
        const lamGid = r.glyphs.find((g) => g.cluster === 0 && g.xAdvance > 0)!.gid;
        const alefGid = r.glyphs.filter((g) => g.xAdvance > 0 && g.cluster !== 0)[0]!.gid;
        expect(lamGid).not.toBe(lamAlone.glyphs[0]!.gid);
        expect(alefGid).not.toBe(alefAlone.glyphs[0]!.gid);
        expect(r.width).toBeLessThan(lamAlone.width + alefAlone.width);
        tick(6);
        digest[e.id] = { g: r.glyphs.length, w: +r.width.toFixed(2) };
        break;
      }
      case 'joiningForms': {
        // S4-008 (PHASE 08): كل قاعدة متصلة ≠ معزولتها — يشمل الابتدائي/الوسطي/الختامي
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const advancing = r.glyphs.filter((g) => g.xAdvance > 0);
        expect(advancing.length).toBe(e.text.length); // قاعدة متقدمة واحدة لكل محرف
        for (let i = 0; i < e.text.length; i++) {
          const alone = await shaper.shape(e.text[i]!, { sizePx: e.size, direction: 'rtl' });
          const aloneGid = (alone.glyphs.find((g) => g.xAdvance > 0) ?? alone.glyphs[0])!.gid;
          const joinedGid = advancing.find((g) => g.cluster === i)!.gid;
          expect(joinedGid).not.toBe(aloneGid); // الوصل غيّر الهوية
          tick();
        }
        digest[e.id] = { g: r.glyphs.length, w: +r.width.toFixed(2) };
        break;
      }
      case 'featureToggleMark': {
        // PHASE 09 (FR-T4-005): mark=0 يُصفّر إزاحات GPOS للعلامة — الهوية والتقدم
        // والعرض محفوظة، والعرض يظل مساوياً للقاعدة المجردة (text2)
        const on = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const off = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl', features: e.features });
        const bare = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        const mOn = on.glyphs.find((g) => g.xAdvance === 0)!;
        const mOff = off.glyphs.find((g) => g.xAdvance === 0)!;
        expect(mOn.xOffset).not.toBe(0); // GPOS فعّال افتراضياً (تحقق مسبق مضاد للفراغ)
        expect(mOn.yOffset).not.toBe(0);
        expect(mOff.gid).toBe(mOn.gid);
        expect(mOff.xAdvance).toBe(0);
        expect(mOff.xOffset).toBe(0); // الإيقاف صفّر الإزاحة تماماً
        expect(mOff.yOffset).toBe(0);
        expect(off.width).toBe(on.width);
        expect(off.width).toBe(bare.width); // العلامات بلا أثر عرضي أصلاً
        tick(8);
        digest[e.id] = { on: [mOn.xOffset, mOn.yOffset], w: off.width };
        break;
      }
      case 'featureToggleRlig': {
        // PHASE 09 (FR-T4-005): rlig=0 يفكّ زوج لام-ألف — الوصل (init/fina) يبقى
        // والعرض يتغير لكنه يظل أضيق من مجموع المفردَين
        const on = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const off = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl', features: e.features });
        const lamAlone = await shaper.shape('ل', { sizePx: e.size, direction: 'rtl' });
        const alefAlone = await shaper.shape('ا', { sizePx: e.size, direction: 'rtl' });
        expect(off.glyphs.length).toBe(on.glyphs.length); // غليفان في الحالتين
        expect(off.glyphs.every((g) => g.gid > 0)).toBe(true);
        expect(off.glyphs.map((g) => g.gid).join(',')).not.toBe(on.glyphs.map((g) => g.gid).join(','));
        // الوصل باقٍ — ليس الشكل المعزول
        const offLam = off.glyphs.filter((g) => g.cluster === 0)[0]!;
        const offAlef = off.glyphs.filter((g) => g.cluster === 1)[0]!;
        expect(offLam.gid).not.toBe(lamAlone.glyphs[0]!.gid);
        expect(offAlef.gid).not.toBe(alefAlone.glyphs[0]!.gid);
        expect(off.width).not.toBe(on.width);
        expect(off.width).toBeLessThan(lamAlone.width + alefAlone.width);
        tick(8);
        digest[e.id] = { onW: on.width, offW: off.width };
        break;
      }
      case 'featureToggleKern': {
        // PHASE 09 (FR-T4-005): kern=0 يوسّع السطر اللاتيني (أزواج حقيقية في الخطين
        // المودعين — تحقق P09-A04) — والهويات لا تتغير (الأثر في التقدمات فقط)
        const on = await shaper.shape(e.text, { sizePx: e.size, direction: e.dir ?? 'ltr' });
        const off = await shaper.shape(e.text, { sizePx: e.size, direction: e.dir ?? 'ltr', features: e.features });
        expect(off.width).toBeGreaterThan(on.width);
        expect(off.width - on.width).toBeGreaterThanOrEqual(e.size * 0.05); // هامش 5×+
        expect(off.glyphs.map((g) => g.gid)).toEqual(on.glyphs.map((g) => g.gid));
        tick(3);
        digest[e.id] = { onW: on.width, offW: off.width };
        break;
      }
      case 'fallbackTofuReported': {
        // PHASE 10 (S4-004): اليابانية غير مغطاة في الخطين — التوفو مُعلن لا صامت

        // P15/v8 (C06 §3-خطوة5 · E03 §1-ب): بعد CP2+CP3 مسار الإنتاج (محرك مسجّل)
        // ينقذ CJK — هذا الإدخال حارس مسار بلا-registry (أسماء العائلات بلا تسجيل
        // تُتخطى بصمت — مرآة font-registry.test.ts:57)؛ الإيجابية انتقلت إلى T2-32/T2-33.
        const res = unwrapOk(await engine.layout(e.text, { w: 500, h: 100 }, {
          fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
        }));
        expect(res.tofu).toBeDefined();
        expect(res.tofu!.codepoints).toEqual([0x65e5, 0x672c, 0x8a9e]); // 日 本 語
        expect(res.tofu!.count).toBe(3);
        expect(res.tofu!.fellBack).toBe(false);
        tick(4);
        digest[e.id] = { cps: res.tofu!.codepoints.join(',') };
        break;
      }
      case 'fallbackChainCovers': {
        // PHASE 10 (S4-004): Ŋ (U+014A) يفتقده النسخ ويغطيه السنس (مسبَر) — السلسلة تنقذه
        const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');
        const bare = unwrapOk(await engine.layout(e.text, { w: 300, h: 80 }, {
          fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
        }));
        expect(bare.tofu?.codepoints).toEqual([0x14a]); // توفو معلن بلا سلسلة
        const rescued = unwrapOk(await engine.layout(e.text, { w: 300, h: 80 }, {
          fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
          fallbacks: [SANS],
        }));
        expect(rescued.tofu).toBeUndefined(); // صفر gid-0 بعد الاحتياط
        expect(rescued.lines[0]!.glyphs.some((g) => g.fontPath === SANS)).toBe(true);
        expect(rescued.lines[0]!.width).toBeGreaterThan(bare.lines[0]!.width);
        tick(5);
        digest[e.id] = { rescued: true, w: +rescued.lines[0]!.width.toFixed(2) };
        break;
      }
      case 'fallbackNoFalsePositive': {
        // PHASE 10 (S4-004): ŭ يُفكّه HarfBuzz (تفكيك توافق) — لا إيجاب كاذب بعد التشكيل
        const res = unwrapOk(await engine.layout(e.text, { w: 300, h: 80 }, {
          fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
        }));
        expect(res.tofu).toBeUndefined(); // كاشف gid-0 أعمى عن cmap (الحقيقة الأرضية)
        expect(res.lines[0]!.glyphs.every((g) => g.gid !== 0)).toBe(true);
        tick(3);
        digest[e.id] = { tofu: 0 };
        break;
      }
      case 'marksZeroAdvance': {
        // S4-008 (PHASE 08): العلامات (حركات + نقاط النسخ المتحللة) صفرية التقدم،
        // تشارك عناقيد قواعدها، ولا تغير العرض إطلاقاً (نص مجرد بنفس العرض)
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const bare = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        const bases = new Set(r.glyphs.filter((g) => g.xAdvance > 0).map((g) => g.cluster));
        const zeros = r.glyphs.filter((g) => g.xAdvance === 0);
        expect(zeros.length).toBeGreaterThan(0);
        for (const z of zeros) {
          expect(bases.has(z.cluster)).toBe(true); // كل صفرية على قاعدتها
          tick();
        }
        expect(r.width).toBe(bare.width); // العلامات بلا أثر على العرض
        // رتيبة العناقيد RTL: غير متزايدة يساراً→يميناً
        const cs = r.glyphs.map((g) => g.cluster);
        expect(cs).toEqual([...cs].sort((a, b) => b - a));
        tick(3);
        digest[e.id] = { g: r.glyphs.length, w: +r.width.toFixed(2) };
        break;
      }
      case 'singleChar': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        expect(r.glyphs.length).toBeGreaterThanOrEqual(1);
        expect(r.width).toBeGreaterThan(0);
        tick(2);
        digest[e.id] = r.width.toFixed(3);
        break;
      }
      case 'longWordMonotonic': {
        const wFull = (await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' })).width;
        const wHalf = (await shaper.shape(e.half!, { sizePx: e.size, direction: 'rtl' })).width;
        expect(wFull).toBeGreaterThan(wHalf * 1.5); // ضعف الطول تقريباً
        tick(1);
        digest[e.id] = [wHalf.toFixed(3), wFull.toFixed(3)];
        break;
      }
      case 'determinism': {
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const b = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        expect(b.glyphs.map((g) => [g.gid, g.xAdvance])).toEqual(a.glyphs.map((g) => [g.gid, g.xAdvance]));
        expect(b.width).toBe(a.width);
        tick(2);
        digest[e.id] = a.glyphs.map((g) => g.gid).join(',');
        break;
      }
      case 'upperLatin': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        expect(r.width).toBeGreaterThan(0);
        expect(r.glyphs.every((g) => g.gid > 0)).toBe(true);
        tick(2);
        digest[e.id] = r.width.toFixed(3);
        break;
      }
      case 'bufferPool': {
        // PL3-176: مخزن hb.Buffer واحد يعاد استخدامه — لا تخصيص لكل تشكيل
        const before = { ...shaper.bufferStats };
        await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const after = shaper.bufferStats;
        expect(after.allocations).toBe(before.allocations); // لا تخصيص جديد
        expect(after.reuses).toBeGreaterThanOrEqual(before.reuses + 2); // إعادة استخدام فعلية
        tick(2);
        // حتمية: نسجّل الفرق لا العدادات التراكمية (تشترك عبر البطاريتين)
        digest[e.id] = { dAlloc: after.allocations - before.allocations, dReuse: after.reuses - before.reuses };
        break;
      }
      case 'zeroInkNoWidth': {
        // P11: ZWSP ذيل بلا عرض — خطأ القياس صفر
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const r2 = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        expect(r.width).toBeCloseTo(r2.width, 1);
        expect(r.glyphs.some((g) => g.xAdvance === 0)).toBe(true);
        tick(2);
        digest[e.id] = { w: +r.width.toFixed(2) };
        break;
      }
      case 'zwjJoiningKept': {
        // P11 (LB8a): ZWJ يوصل — نفس هويات الغليفات (عدا غليف ZWJ الصفري) ونفس العرض
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const b = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        expect(a.width).toBeCloseTo(b.width, 1);
        expect(a.glyphs.filter((g) => g.xAdvance !== 0).map((g) => g.gid)).toEqual(b.glyphs.map((g) => g.gid));
        tick(2);
        digest[e.id] = { w: +a.width.toFixed(2) };
        break;
      }
      case 'zwspJoiningTransparent': {
        // P11: ZWSP شفافة للوصل — العرض = نظيرتها بلا أي فاصل
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const b = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        expect(a.width).toBeCloseTo(b.width, 1);
        tick(1);
        digest[e.id] = { w: +a.width.toFixed(2) };
        break;
      }
      case 'nbspSpaceWidth': {
        // P11 (GLUE): NBSP حبر بعرض الفراغ — الغراء ليس فراغاً صفراً
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const b = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        expect(a.width).toBeCloseTo(b.width, 1);
        tick(1);
        digest[e.id] = { w: +a.width.toFixed(2) };
        break;
      }

      // ══ كوربوس v8 — النص المختلط (PHASE 15 · P15-B02/D06): تشكيل العوازل وCJK وper-run ══
      case 'isolateZeroAdvance': {
        // PHASE 15 (v8 · P15-B02/D06 · FR-T4-011): عوازل U+2066-2069 تصل HarfBuzz
        // ضمن الـruns بغليف حقيقي صفري التقدم — لا توفو ولا أثر عرضي (قياس D06:
        // w(«مرحبا⁦»)=w(«مرحبا»)=49.000 · الغليف cluster=5 gid=3 xAdvance=0).
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const bare = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        expect(r.width).toBeCloseTo(bare.width, 1); // العازل بلا أثر عرضي (±0.1)
        const iso = r.glyphs.find((g) => g.cluster === e.text.length - 1);
        expect(iso).toBeDefined(); // العازل وصل مشكّلاً (A01: ضمن الـrun لا مبتلعاً)
        expect(iso!.xAdvance).toBe(0); // صفر التقدم (المقيس)
        expect(iso!.gid).not.toBe(0); // غليف حقيقي — لا notdef/توفو
        const runs = splitRuns(e.text, 'rtl');
        expect(runs.map((x) => x.dir)).toEqual(['rtl']); // يبقى داخل run RTL واحد (توثيق D06)
        tick(5);
        digest[e.id] = { w: +r.width.toFixed(2), isoGid: iso!.gid };
        break;
      }
      case 'cjkSansNoTofu': {
        // PHASE 15 (v8 · P15-B02/D06 · FR-T4-011): CJK بخط SC المضمّن عبر fontPath
        // صريح — صفر توفو (قياس D06: gids=[9112,11679,8782,18768] كلها >0 ·
        // width=96.000 · clusters=[0,1,2,3] تصاعدية بتشكيل ltr).
        const SC = join(process.cwd(), e.fontPath!);
        const scShaper = await ShapingService.create(SC);
        const r = await scShaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        expect(r.glyphs.every((g) => g.gid > 0)).toBe(true); // لا notdef إطلاقاً
        expect(r.width).toBeGreaterThan(0);
        const clusters = r.glyphs.map((g) => g.cluster);
        expect(clusters).toEqual([...clusters].sort((a, b) => a - b)); // تصاعدية = LTR صحيح
        tick(3);
        digest[e.id] = { g: r.glyphs.length, w: +r.width.toFixed(2), gids: r.glyphs.map((g) => g.gid).join(',') };
        break;
      }
      case 'mixedMultiScriptRunFonts': {
        // PHASE 15 (v8 · P15-B02/D06 · FR-T4-011): per-run متعدد السكربتات — محرك
        // مُسجَّل داخل المعالج (الوحيد في البطارية؛ سائرها بلا registry نمط runTier2):
        // السلسلة الصريحة والافتراضية (S13) سواء (قياس D06 T2-33-أ..د: صفر توفو ·
        // غليفات 你好 fontPath=SC والعربية fontPath=NASKH · صفر تحذيرات).
        const registry = FontRegistry.create(FONTS_DIR);
        const engineReg = new TextLayoutEngine(shaper, NASKH, registry);
        const res = unwrapOk(await engineReg.layout(e.text, { w: 500, h: 100 }, {
          fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
        }));
        expect(res.tofu).toBeUndefined(); // صفر توفو بالسلسلة الافتراضية عبر التسجيل
        expect(res.fontWarnings).toBeUndefined(); // إنقاذ نظيف بلا تحذيرات
        const segs = res.lines[0]!.segments;
        expect(segs.map((s) => s.dir)).toEqual(['rtl', 'ltr', 'rtl']); // جزيرة CJK لاتينية الاتجاه
        const SC = join(FONTS_DIR, 'NotoSansSC-Regular.ttf');
        const cjk = res.lines[0]!.glyphs.filter((g) => g.fontPath === SC);
        expect(cjk.length).toBe(2); // غليفا 你好 بخط SC
        expect(res.lines[0]!.glyphs.filter((g) => g.fontPath !== SC).every((g) => g.fontPath === NASKH)).toBe(true); // العربية بالنسخ
        tick(5);
        digest[e.id] = { tofu: 0, cjkPath: SC.endsWith('NotoSansSC-Regular.ttf'), nCjk: cjk.length };
        break;
      }
      default:
        throw new Error(`unknown tier2 kind: ${e.kind}`);
    }
  }
  return digest;
}

async function runTier3(shaper: ShapingService): Promise<Record<string, unknown>> {
  const digest: Record<string, unknown> = {};
  const engine = new TextLayoutEngine(shaper, NASKH);
  for (const e of corpus.tier3Layout) {
    const layout = async () => unwrapOk(await engine.layout(e.text, e.box, e.style));
    switch (e.kind) {
      case 'shrinkToFit': {
        const r = await layout();
        expect(r.fontSize).toBeLessThanOrEqual(e.style.fontSize);
        expect(r.fontSize).toBeGreaterThanOrEqual(Math.min(e.style.minFontSize, e.style.fontSize));
        expect(r.lines.length).toBeGreaterThan(0);
        // PL3-094: بعد التقليل كل سطر داخل العرض — إلا كلمة واحدة غير قابلة للكسر
        // (لا يمكن تقسيمها) فيبقى العلم overflow صادقاً عليها
        for (const l of r.lines) {
          if (l.width > e.box.w + 0.001) {
            expect(l.segments.map((s) => s.text).join(' ').trim()).not.toContain(' '); // كلمة واحدة فقط
            expect(r.overflow).toBe(true); // لا نجاح كاذب
          }
        }
        // التقليص الفعلي حدث إذا لم يكن الحجم الأصلي يلائم
        if (r.fontSize < e.style.fontSize) expect(r.fontSize).toBeLessThan(e.style.fontSize);
        tick(5 + r.lines.length);
        digest[e.id] = { fs: r.fontSize, lines: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)), ov: r.overflow };
        break;
      }
      case 'noShrinkNeeded': {
        const r = await layout();
        expect(r.fontSize).toBe(e.style.fontSize); // يلائم من أول مرة — لا تقليل
        expect(r.overflow).toBe(false);
        tick(2);
        digest[e.id] = { fs: r.fontSize };
        break;
      }
      case 'overflowFlagged': {
        const r = await layout();
        expect(r.overflow).toBe(true); // بلا autofit والصندوق أصغر — علم الفائض صادق
        tick(1);
        digest[e.id] = { overflow: r.overflow };
        break;
      }
      case 'multiLineWrap': {
        const r = await layout();
        expect(r.lines.length).toBeGreaterThan(1); // التلف فعلي
        for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(e.box.w + 0.001);
        expect(r.lines.map((l) => l.segments.map((s) => s.text).join('')).join(' ')).toContain('كلمة');
        tick(3 + r.lines.length);
        digest[e.id] = { lines: r.lines.length };
        break;
      }
      case 'rtlSpillLeft': {
        const r = await layout();
        expect(r.overflow).toBe(true);
        // PL3-094: فائض RTL المبدوء من اليمين ينسكب يساراً — إحداثيات سلبية مسموحة
        const xs = r.lines.flatMap((l) => l.segments.map((s) => s.x));
        expect(Math.min(...xs)).toBeLessThan(0);
        tick(2);
        digest[e.id] = { minX: +Math.min(...xs).toFixed(2) };
        break;
      }
      case 'ltrEndSpillLeft': {
        const r = await layout();
        expect(r.overflow).toBe(true);
        const xs = r.lines.flatMap((l) => l.segments.map((s) => s.x));
        expect(Math.min(...xs)).toBeLessThan(0); // محاذاة end لاتيني: الفائض يساراً
        tick(2);
        digest[e.id] = { minX: +Math.min(...xs).toFixed(2) };
        break;
      }
      case 'svgClip': {
        const r = await layout();
        const svg = await layoutToSvg(shaper, r, { x0: 10, y0: 10, clip: { w: e.box.w, h: e.box.h } });
        expect(svg).toContain('<clipPath');
        expect(svg).toContain(`width="${e.box.w}"`);
        expect(svg).toContain('clip-path=');
        tick(3);
        digest[e.id] = svg.length;
        break;
      }
      case 'svgNoClipByDefault': {
        const r = await layout();
        const svg = await layoutToSvg(shaper, r, { x0: 0, y0: 0 });
        expect(svg).not.toContain('<clipPath'); // بلا clip لا قص — التوافق الخلفي
        tick(1);
        digest[e.id] = svg.length;
        break;
      }
      case 'layoutDeterminism': {
        const a = await layout();
        const b = await layout();
        const strip = (r: typeof a) => JSON.stringify({ fs: r.fontSize, lines: r.lines.map((l) => [l.width, l.fontSize, l.segments.map((s) => [s.text, s.x])]) });
        expect(strip(b)).toBe(strip(a)); // حتمية عبر التشغيلات
        tick(1);
        digest[e.id] = strip(a).length;
        break;
      }
      case 'lineHeightRespected': {
        const r = await layout();
        const expected = r.lines.length * e.style.fontSize * e.style.lineHeight;
        expect(Math.abs(r.heightPx - expected)).toBeLessThan(0.001);
        tick(1);
        digest[e.id] = { h: r.heightPx };
        break;
      }
      case 'mixedSegments': {
        const r = await layout();
        // PL3-093: السطر المختلط يعرض أكثر من مقطع باتجاهات مختلفة — لا ابتلاع للأقواس
        expect(r.lines.length).toBeGreaterThan(0);
        const segs = r.lines[0]!.segments;
        expect(segs.length).toBeGreaterThanOrEqual(2);
        expect(new Set(segs.map((s) => s.dir)).size).toBe(2);
        expect(segs.map((s) => s.text).join('')).toContain('mixed');
        tick(4);
        digest[e.id] = segs.map((s) => s.text);
        break;
      }
      case 'zwspBreakConsumed': {
        // P11: كسر ZWSP مُكرَّم — تُستهلك فلا يبقى وصل شبحي عبر الحدود
        const r = await layout();
        expect(r.lines.map((l) => l.text)).toEqual(['سلام', 'عليكم']);
        expect(r.lines.map((l) => l.logicalStart)).toEqual([0, 5]);
        tick(2);
        digest[e.id] = { lines: r.lines.length, starts: r.lines.map((l) => l.logicalStart) };
        break;
      }
      case 'nbspGlue': {
        // P11 (GLUE): لا كسر عند NBSP أبداً — ولا عند حدودها (1 و 2)
        const r = await layout();
        expect(r.lines.map((l) => l.text).join('')).toBe('٥\u00a0كجم');
        for (const l of r.lines) expect([1, 2]).not.toContain(l.logicalStart);
        tick(1 + r.lines.length);
        digest[e.id] = { lines: r.lines.length, starts: r.lines.map((l) => l.logicalStart) };
        break;
      }
      case 'spaceBreaks': {
        // P11: الفراغ العادي يكسر عنده — الزوج الضابط لغراء NBSP
        const r = await layout();
        expect(r.lines.map((l) => l.text)).toEqual(['٥', 'كجم']);
        expect(r.overflow).toBe(false);
        tick(2);
        digest[e.id] = { lines: r.lines.length };
        break;
      }
      case 'kinsokuNoLeadingPunct': {
        // P11 (كنشوك): ، لا تبدء سطراً — والأسطر النصية مثبتة
        const r = await layout();
        expect(r.lines.map((l) => l.text)).toEqual(['مرحبا يا', 'صديقي، كيف', 'حالك']);
        for (const l of r.lines) expect(l.text).not.toMatch(/^[،؛؟!»]/);
        tick(1 + r.lines.length);
        digest[e.id] = { lines: r.lines.map((l) => l.text) };
        break;
      }
      case 'emergencyGraphemeBreak': {
        // P11 (طوارئ): كسر عند حدود العناقيد بعلم صادق وملاءمة هندسية
        const r = await layout();
        expect(r.lines.map((l) => l.text)).toEqual(['ا'.repeat(8), 'ا'.repeat(7)]);
        expect(r.emergencyBreaks).toBe(true);
        expect(r.overflow).toBe(false);
        for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(e.box.w + 0.001);
        tick(4 + r.lines.length);
        digest[e.id] = { lines: r.lines.length, em: r.emergencyBreaks === true };
        break;
      }
      case 'longWordNoBreakWide': {
        // P11: الصندوق يتسع — لا كسر ولا علم
        const r = await layout();
        expect(r.lines.length).toBe(1);
        expect(r.lines[0]!.text).toBe(e.text);
        expect(r.emergencyBreaks ?? false).toBe(false);
        tick(3);
        digest[e.id] = { lines: 1, em: false };
        break;
      }
      case 'digitGroupGlue': {
        // P11 (LB25): الزمعة الرقمية ذرّة — حتى في الطوارئ (فيض صادق بلا علم)
        const r = await layout();
        expect(r.lines.length).toBe(1);
        expect(r.lines[0]!.text).toBe(e.text);
        expect(r.overflow).toBe(true);
        expect(r.emergencyBreaks ?? false).toBe(false);
        tick(4);
        digest[e.id] = { lines: 1, ov: true, em: false };
        break;
      }
      case 'mandatorySeparator': {
        // P11 (BK): U+2028 فاصل إلزامي — يُستهلك ولا يدخل نص السطر
        const r = await layout();
        expect(r.lines.map((l) => l.text)).toEqual(['سطر أول', 'سطر ثانٍ']);
        expect(r.lines.map((l) => l.logicalStart)).toEqual([0, 8]);
        tick(2);
        digest[e.id] = { lines: r.lines.length, starts: [0, 8] };
        break;
      }
      case 'multiParagraphBlank': {
        // S4-011: الفقرة الفارغة الوسطية سطر معلن
        const r = await layout();
        expect(r.lines.map((l) => l.text)).toEqual(['أ', '', 'ب']);
        expect(r.lines.map((l) => l.logicalStart)).toEqual([0, 2, 3]);
        tick(2);
        digest[e.id] = { lines: r.lines.length };
        break;
      }
      case 'hyphenBreakAfter': {
        // P11 (HY): كسر بعد الشرطة لا قبلها
        const r = await layout();
        expect(r.lines.map((l) => l.text)).toEqual(['مصر-', 'السودان ثم']);
        expect(r.lines[1]!.text.startsWith('ا')).toBe(true);
        tick(2);
        digest[e.id] = { lines: r.lines.map((l) => l.text) };
        break;
      }
      case 'paddingWrap': {
        // PHASE 12 (v5 · P12-G04/B03): الحشية تضيّق الشريط الكتابي ww وحده —
        // اللف يقع عليه لا box.w: «سلام عليكم»=81 يلائم 90 عارياً (سطر واحد)
        // لكنه يلتف على ww=90−20=70 → سطران 35+42 كلاهما يلائم (مقيس)
        const r = await layout();
        const bare = unwrapOk(await engine.layout(e.text, e.box, { ...e.style, padding: undefined }));
        expect(bare.lines.length).toBe(1); // مرساة السلوك العاري (85 ≤ 90)
        expect(r.lines.length).toBeGreaterThanOrEqual(bare.lines.length); // الرتابة: الحزام يضيّق فقط
        expect(r.lines.map((l) => l.text)).toEqual(['سلام', 'عليكم']);
        expect(r.lines.map((l) => l.width)).toEqual([35, 42]); // مقيس
        expect(r.heightPx).toBe(60); // 2×20×1.5 — heightPx بلا padding (B03 §1)
        expect(r.overflow).toBe(false); // 60 ≤ wh = 80−10
        tick(6);
        digest[e.id] = { lines: r.lines.length, h: r.heightPx, ov: r.overflow };
        break;
      }
      case 'paddingBaseline': {
        // PHASE 12 (v5 · P12-G04/B03): خط الأساس الأول يقاس داخل الصندوق الكتابي —
        // baselineY(0) = pad.top + القيمة الحارسة (firstBaselineOffset من hhea:
        // 1069/1000×20 = 21.38 — الرقم مثبّت في الـfixture نفسه عبر expect)
        const r = await layout();
        const guard = e.expect?.firstBaselineOffset;
        expect(guard).toBeDefined(); // عقد المدخل: القيمة الحارسة مذكورة
        expect(r.lines.length).toBe(1);
        expect(r.lines[0]!.baselineY).toBeCloseTo(e.style.padding!.top + guard!, 2); // 12+21.38=33.38 (مقيس)
        expect(r.overflow).toBe(false);
        tick(4);
        digest[e.id] = { b0: +r.lines[0]!.baselineY.toFixed(3) };
        break;
      }
      case 'paddingOverflowFlag': {
        // PHASE 12 (v5 · P12-G04/B03): الحشية تقلب علم الفيض الرأسي — heightPx
        // نفسه (108 = 3×36) يفيض wh=115−12=103 مع padding بينما الصندوق العاري
        // يستوعبه (108 ≤ 115) — الحشية هي القالبة لا المحرك (مقيس)
        const r = await layout();
        const pad = e.style.padding!;
        const wh = e.box.h - (pad.top + pad.bottom);
        expect(r.lines.length).toBe(3); // مقيس — لا تصغير (autofit:false)
        expect(r.overflow).toBe(true); // العلم صادق على الشريط الكتابي
        expect(r.heightPx).toBeGreaterThan(wh + 0.001); // 108 > 103 — فيض رأسي فعلي
        const bare = unwrapOk(await engine.layout(e.text, e.box, { ...e.style, padding: undefined }));
        expect(bare.overflow).toBe(false); // بلا حشية لا فيض — التمييز الحاسم
        expect(bare.heightPx).toBe(r.heightPx); // heightPx بلا padding (B03 §1)
        tick(5);
        digest[e.id] = { lines: r.lines.length, h: r.heightPx, ov: r.overflow, bareOv: bare.overflow };
        break;
      }
      case 'justifyDeterminism': {
        // PHASE 12 (v5 · P12-G04/C01·C05/B05-D2): الضبط حتمي عبر التشغيلتين —
        // وخواتيم الفقرات لا تُمسّ (CSS §6.4): السطر الوحيد خاتمة فقرته → بلا
        // تطويل U+0640 (نصاً وsegments) وبلا تحذيرات ضبط، والمحاذاة start فعلية
        const d1 = await layout();
        const d2 = await layout();
        const strip = (r: typeof d1) => JSON.stringify({
          fs: r.fontSize, ov: r.overflow, h: r.heightPx, warn: r.fontWarnings ?? [],
          lines: r.lines.map((l) => [l.text, l.width, l.baselineY, l.segments.map((s) => [s.text, s.x, s.width])]),
        });
        expect(strip(d2)).toBe(strip(d1)); // حتمية — دالة نقطة (مدخلات مجمّدة)
        expect(d1.lines.length).toBe(1);
        for (const l of d1.lines) {
          expect(l.text).not.toContain('\u0640'); // لا تطويل في نص المصدر
          expect(l.segments.every((s) => !s.text.includes('\u0640'))).toBe(true); // ولا في المشكول
        }
        const last = d1.lines[d1.lines.length - 1]!;
        expect(last.width).toBe(81); // العرض الطبيعي — الخاتمة بلا تمديد (مقيس)
        expect(d1.overflow).toBe(false); // 30 ≤ 80 · 81 ≤ 200
        expect(d1.fontWarnings).toBeUndefined(); // لا KASHIDA_JUSTIFIED_LINE ولا DEFICIT
        tick(6);
        digest[e.id] = { w: d1.lines[0]!.width, x: d1.lines[0]!.segments[0]!.x };
        break;
      }
      // ══ كوربوس v6 — inscribed (PHASE 13 · P13-G04/C01-ق1): المضلع حشية ═════
      case 'inscribedDiamond':
      case 'inscribedCloud':
      case 'inscribedEllipse': {
        // المضلع → حشية رباعية محسوبة داخل bbox (grid=4 مثبتة — حتمية مطابقة
        // لكناري D03/D06) تُمرر للمحرك كpadding: المحرك صفر تعديل (E01 57/57).
        const bb = { x: e.region!.x, y: e.region!.y, w: e.box.w, h: e.box.h };
        const shape = classifyRegionShape({ bbox: bb, polygon: e.polygon! });
        expect(shape).not.toBeNull();
        expect(shape!.kind).toBe('polygon'); // المعيّن/السحابة/القطع المضلّع تمر بالراستر العام (D04)
        const quad = inscribedPadding(shape!, bb, { userPad: e.shapePad, grid: 4 });
        const guard = e.style.padding!;
        expect(quad.left).toBeCloseTo(guard.left, 2); // 55 / 28 / 37.924 (كناري D03 حرفياً)
        expect(quad.right).toBeCloseTo(guard.right, 2); // 55 / 45.736 / 37.924
        expect(quad.top).toBeCloseTo(guard.top, 2); // 55 / 18 / 18
        expect(quad.bottom).toBeCloseTo(guard.bottom, 2); // 55 / 29.472 / 18
        const r = unwrapOk(await engine.layout(e.text, e.box, { ...e.style, padding: quad }));
        const ex = e.expect!;
        const ww = e.box.w - quad.left - quad.right;
        expect(r.fontSize).toBe(ex.fontSize!); // 20 — لا تصغير (autofit:false)
        expect(r.lines.map((l) => l.text)).toEqual(ex.lines!); // مقيس بالضبط
        expect(r.lines.map((l) => l.width)).toEqual(ex.widths!); // [81,74]/[93,108]/[84,96]
        expect(r.heightPx).toBe(ex.heightPx!); // 60 = 2×30 — heightPx بلا padding (B03 §1)
        expect(r.overflow).toBe(ex.overflow!); // 60 ≤ wh — الفيض يقاس على الشريط المشتق
        expect(r.lines[0]!.baselineY).toBeCloseTo(ex.baselineY0!, 2); // pad.top + 21.38 (الحارسة)
        for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(ww + 0.001); // كل سطر داخل الشريط
        tick(14);
        digest[e.id] = {
          quad: [quad.left, quad.right, quad.top, quad.bottom].map((v) => +v.toFixed(2)),
          fs: r.fontSize, n: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)),
          b0: +r.lines[0]!.baselineY.toFixed(2),
        };
        break;
      }
      case 'inscribedFloorReached': {
        // المقعّر L (D03-T3): quad {0,50,0,0} → ww=50 — بحث autofit [10..20]
        // يستنفد كاملاً فيثبت عند الأرضية minFontSize=10 بعلمين صادقين (C03 §7).
        const bb = { x: e.region!.x, y: e.region!.y, w: e.box.w, h: e.box.h };
        const shape = classifyRegionShape({ bbox: bb, polygon: e.polygon! });
        expect(shape).not.toBeNull();
        const quad = inscribedPadding(shape!, bb, { userPad: e.shapePad, grid: 4 });
        expect(quad.left).toBeCloseTo(e.style.padding!.left, 2); // 0
        expect(quad.right).toBeCloseTo(e.style.padding!.right, 2); // 50 → ww=50
        expect(quad.top).toBeCloseTo(e.style.padding!.top, 2); // 0
        expect(quad.bottom).toBeCloseTo(e.style.padding!.bottom, 2); // 0
        const r = unwrapOk(await engine.layout(e.text, e.box, { ...e.style, padding: quad }));
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fontSize!); // 10 بالضبط = الأرضية
        expect(r.fontSize).toBe(e.style.minFontSize); // FLOOR_REACHED الموثق (بحث مستنفد)
        expect(r.lines.length).toBe(ex.lineCount!); // 16 — أطول سطر 47 ≤ ww+ε
        expect(r.heightPx).toBe(ex.heightPx!); // 240 = 16×15 — ضعف wh فيض معلَن
        expect(r.overflow).toBe(ex.overflow!); // true — الأرضية لا تكذب ملاءمة
        expect(r.visualOverflow).toBe(ex.visualOverflow!); // true — الحبر كذلك
        expect(r.emergencyBreaks ?? false).toBe(ex.emergencyBreaks!); // false — كل كلمة تلائم 50px
        for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(e.box.w - quad.left - quad.right + 0.001);
        tick(12);
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, h: r.heightPx, ov: r.overflow, vov: r.visualOverflow === true, em: r.emergencyBreaks === true };
        break;
      }
      case 'inscribedNoPolygonIdentity': {
        // هوية C07 §2: بلا مضلع ⇒ لا اشتقاق — النمط كما ورد حرفياً (نداء P12
        // بالبت) مع قيد التمايز المزدوج ضد T3-30 (نفس النص/الصندوق): أسطر أقل
        // وstyleHash متباين (الحشية داخل البصمة — ز).
        expect(e.polygon).toBeNull();
        expect(e.style.padding).toBeUndefined(); // عارٍ — لا تصفير/لا اصطناع
        const r = unwrapOk(await engine.layout(e.text, e.box, e.style));
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fontSize!); // 20
        expect(r.lines.map((l) => l.text)).toEqual(ex.lines!); // سطر واحد (159 ≤ 220)
        expect(r.lines.map((l) => l.width)).toEqual(ex.widths!); // [159] مقيس
        expect(r.heightPx).toBe(ex.heightPx!); // 30
        expect(r.overflow).toBe(ex.overflow!); // false
        expect(r.lines[0]!.baselineY).toBeCloseTo(ex.baselineY0!, 2); // 21.38 = fbo (هوية)
        // التمايز المزدوج ضد المشتق T3-30 (نفس النص/الصندوق — إعادة اشتقاق حتمية):
        const d30 = corpus.tier3Layout.find((x) => x.id === 'T3-30')!;
        const d30bb = { x: d30.region!.x, y: d30.region!.y, w: d30.box.w, h: d30.box.h };
        const d30shape = classifyRegionShape({ bbox: d30bb, polygon: d30.polygon! });
        const d30quad = inscribedPadding(d30shape!, d30bb, { userPad: d30.shapePad, grid: 4 });
        const d30r = unwrapOk(await engine.layout(d30.text, d30.box, { ...d30.style, padding: d30quad }));
        expect(r.lines.length).toBeLessThan(d30r.lines.length); // 1 < 2 — رتابة B03 (الحزام يضيّق فقط)
        expect(r.cacheKey!.styleHash).not.toBe(d30r.cacheKey!.styleHash); // ز: الغائب ≠ المشتق
        tick(9);
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)), b0: +r.lines[0]!.baselineY.toFixed(2), mono: r.lines.length < d30r.lines.length };
        break;
      }
      case 'inscribedCollapseInvalid': {
        // ellipse-24 على bbox 8×240 (شديد الضيق — انحراف عنصر): التآكل p=4 يفني
        // القناع ⇒ انهيار C07-هـ: مجاميع رباعية = الأبعاد بالضبط ⇒ البوابة
        // القائمة PADDING_EXCEEDS_BOX تشتعل ذاتياً (kind=invalid — إعلان لا توقف).
        const bb = { x: e.region!.x, y: e.region!.y, w: e.box.w, h: e.box.h };
        const shape = classifyRegionShape({ bbox: bb, polygon: e.polygon! });
        expect(shape).not.toBeNull();
        const quad = inscribedPadding(shape!, bb, { userPad: e.shapePad, grid: 4 });
        const cp = e.expect!.collapsedPadding!;
        expect(quad.left).toBeCloseTo(cp.left, 2); // 4 = w/2 (المركزية)
        expect(quad.right).toBeCloseTo(cp.right, 2); // 4
        expect(quad.top).toBeCloseTo(cp.top, 2); // 120 = h/2
        expect(quad.bottom).toBeCloseTo(cp.bottom, 2); // 120
        expect(quad.left + quad.right).toBeGreaterThanOrEqual(e.box.w); // 8 ≥ 8 — المساواة تكفي (حدّية)
        expect(quad.top + quad.bottom).toBeGreaterThanOrEqual(e.box.h); // 240 ≥ 240
        const issues = validatePaddingVsBox(e.box, { padding: quad });
        expect(issues.map((i) => i.code)).toEqual(e.expect!.issueCodes!); // ×2 PADDING_EXCEEDS_BOX
        // نداء layout() الكامل بلا unwrapOk: invalid بنفس القضيتين (الحارس الأخير)
        const out = await engine.layout(e.text, e.box, { ...e.style, padding: quad });
        expect(out.kind).toBe('invalid');
        if (out.kind === 'invalid') {
          expect(out.issues.map((i) => i.code)).toEqual(e.expect!.issueCodes!);
        }
        tick(9);
        digest[e.id] = {
          quad: [quad.left, quad.right, quad.top, quad.bottom].map((v) => +v.toFixed(2)),
          kind: out.kind, codes: out.kind === 'invalid' ? out.issues.map((i) => i.code) : [],
        };
        break;
      }
      // ══ كوربوس v7 — التأثيرات (PHASE 14 · P14-D06/G04): المحرك الحي والعقد ══
      case 'effectsShadowOutlinePair': {
        const out7 = unwrapOk(await engine.layout(e.text, { w: e.box.w, h: e.box.h }, e.style as never));
        expect(out7.fontSize).toBe(e.expect!.fontSize!);
        expect(out7.lines.length).toBe(e.expect!.lineCount ?? 1);
        const opts7 = { width: 400, height: Math.ceil(out7.heightPx) };
        const svg1 = await renderEffectsSvg(shaper, out7, e.effects!, opts7 as never);
        const svg2 = await renderEffectsSvg(shaper, out7, e.effects!, opts7 as never);
        expect(svg2).toBe(svg1); // حتمية بالبايتات
        expect(Buffer.byteLength(svg1, 'utf8')).toBe(e.expect!.svgBytes!); // 70,922 — إعادة قفل CP0 (إزالة 0.85 = −15B)
        expect(createHash('sha1').update(svg1).digest('hex')).toBe(e.expect!.svgSha1!);
        expect((svg1.match(/<path\b/g) ?? []).length).toBe(e.expect!.pathCount!);
        expect((svg1.match(/<filter\b/g) ?? []).length).toBe(e.expect!.filterCount ?? 1);
        expect(svg1.includes('<text')).toBe(false);
        expect(svg1.includes(e.expect!.shadowTranslate as string)).toBe(true);
        expect(svg1.includes('paint-order="stroke fill"')).toBe(true);
        expect(svg1.indexOf('translate(3 4)')).toBeLessThan(svg1.indexOf('paint-order')); // الظل قبل الحد
        // ترتيب-اللامعنى: بالبايتات + بصمة موحدة بعد تسوية S18
        const rev = { ...e.effects!, effects: [...e.effects!.effects].reverse() };
        const svgRev = await renderEffectsSvg(shaper, out7, rev, opts7 as never);
        expect(svgRev).toBe(svg1);
        const baseStyle = { fontFamily: 'Noto Naskh Arabic', fontSize: 28, bold: false, italic: false, align: 'center', color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0, direction: 'rtl', autofit: true, minFontSize: 10 };
        const h1 = buildCacheKey(e.text, 'k', { ...baseStyle, effects: e.effects! } as never).styleHash;
        const h2 = buildCacheKey(e.text, 'k', { ...baseStyle, effects: rev } as never).styleHash;
        expect(h1).toBe(h2); // b643617b — توحيد الترتيب (E06/F02)
        break;
      }
      case 'effectsGradientHarakat': {
        const out7 = unwrapOk(await engine.layout(e.text, { w: e.box.w, h: e.box.h }, e.style as never));
        const svg = await renderEffectsSvg(shaper, out7, e.effects!, { width: e.box.w, height: Math.ceil(out7.heightPx) } as never);
        expect((svg.match(/<linearGradient\b/g) ?? []).length).toBe(e.expect!.linearGradientCount!);
        expect((svg.match(/gradientUnits="userSpaceOnUse"/g) ?? []).length).toBe(e.expect!.gradientUnitsUserSpaceOnUseCount!);
        expect((svg.match(/<path\b/g) ?? []).length).toBe(e.expect!.pathCount!);
        expect(svg.includes('<text')).toBe(false);
        // التنقيط: تدرج ثنائي اللون فعلي (A01 §8) — warm/dark بالحد الأدنى
        const png = await rasterizeEffects(svg, e.box.w, Math.ceil(out7.heightPx));
        const sharpMod = (await import('sharp')).default;
        const { data } = await sharpMod(Buffer.from(png)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        let warm = 0, darkred = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!, a = data[i + 3]!;
          if (a > 100) {
            if (r > 140 && r > g + 30) warm++; // نمط A01 §8 — فحصان مستقلان (if-if)
            if (r > 90 && r < 160 && g < 90 && b < 90) darkred++;
          }
        }
        expect(warm).toBeGreaterThanOrEqual(e.expect!.rasterWarmOrangePxMin ?? 4000);
        expect(darkred).toBeGreaterThanOrEqual(e.expect!.rasterDarkRedPxMin ?? 1000);
        break;
      }
      case 'effectsHollowLamAlef': {
        const out7 = unwrapOk(await engine.layout(e.text, { w: e.box.w, h: e.box.h }, e.style as never));
        const svg = await renderEffectsSvg(shaper, out7, e.effects!, { width: e.box.w, height: Math.ceil(out7.heightPx) + 40 } as never);
        expect(svg.includes('fill="none"')).toBe(e.expect!.fillNone!);
        expect(svg.includes(`stroke="${e.expect!.strokeColor}"`)).toBe(true);
        expect(svg.includes(`stroke-width="${e.expect!.strokeWidthPx}"`)).toBe(true);
        expect((svg.match(/<path\b/g) ?? []).length).toBe(e.expect!.pathCount!);
        // تصحيح الحقيقة المؤسِّسة (A04): hollow يوسّع الحبر w/2 — الحشية {2,2,2,2}
        const pad = effectPadOf(e.effects!);
        expect([pad.left, pad.right, pad.top, pad.bottom]).toEqual([2, 2, 2, 2]);
        break;
      }
      case 'effectsRotationOverflow': {
        const out7 = unwrapOk(await engine.layout(e.text, { w: e.box.w, h: e.box.h }, e.style as never));
        expect(out7.visualOverflow).toBe(e.expect!.visualOverflow ?? true);
        const svg = await renderEffectsSvg(shaper, out7, e.effects!, { width: e.box.w, height: e.box.h } as never);
        expect(svg.includes(e.expect!.rotateTransform as string)).toBe(true); // السلسلة الحرفية (A05)
        // التناظر المضاد: الشريط المدور يظل موجباً ومحصوراً (برهان C03 — هروب 0.0000)
        const quad = effectAwareQuad({ kind: 'rect', w: e.box.w, h: e.box.h }, { x: 0, y: 0, w: e.box.w, h: e.box.h }, { top: 0, right: 0, bottom: 0, left: 0 }, e.effects!);
        expect(quad.left + quad.right).toBeLessThanOrEqual(e.box.w);
        expect(quad.top + quad.bottom).toBeLessThanOrEqual(e.box.h);
        break;
      }
      case 'effectsEmptyStackIdentity': {
        // فارغ ≡ غائب (A07-2): التسوية توحد + المسار الغائب ثابت c79bc61b بالبت
        expect(normalizeEffectStack(e.effects!)).toBeNull();
        expect(normalizeEffectStack(undefined)).toBeNull();
        expect(isVisuallyNeutral(e.effects!)).toBe(true);
        const baseStyle = { fontFamily: 'Noto Naskh Arabic', fontSize: 28, bold: false, italic: false, align: 'center', color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0, direction: 'rtl', autofit: true, minFontSize: 10 };
        const hEmpty = buildCacheKey(e.text, 'k', { ...baseStyle, effects: e.effects! } as never).styleHash;
        const hAbsent = buildCacheKey(e.text, 'k', baseStyle as never).styleHash;
        expect(hEmpty).toBe(hAbsent); // فارغ ≡ غائب — الثابت الجوهري (E06/F02: انهيار 664f027f إلى بصمة واحدة بعد S18).
        // البصمة المطلقة تعتمد على حقول النمط القياسي هنا (c79bc61b كانت لنمط مسبار F02
        // بحقول مختلفة) — الثابت العابر للنمط هو التساوي أعلاه + كونها fnv1a حتمية.
        const out7 = unwrapOk(await engine.layout(e.text, { w: e.box.w, h: e.box.h }, e.style as never));
        const svg = await renderEffectsSvg(shaper, out7, e.effects!, { width: 400, height: 45 } as never);
        expect(Buffer.byteLength(svg, 'utf8')).toBe(e.expect!.svgBytes!); // صيغة 72+digits(W)+digits(H)
        expect(svg).toBe(e.expect!.svgLiteral);
        expect((svg.match(/<path\b/g) ?? []).length).toBe(0);
        break;
      }
      case 'effectsExportFunnel': {
        // دبيس قبول صف المصفوفة #13: القمع ينقّط بحبر حقيقي بعد إصلاح PL3-094
        const sharpMod = (await import('sharp')).default;
        // خلفية موحدة للصفحة (rasterizeTextLayer شفافة فوقها لاحقاً عند التركيب) —
        // القياس هنا على طبقة النص مباشرة (نمط it#1/it#2 في export-effects).
        const exporter = new ExportService(shaper, FONTS_DIR);
        const mkSpec = (fx?: TextEffectStack) => ({
          name: e.id, text: e.text,
          box: { x: e.region!.x, y: e.region!.y, w: e.box.w, h: e.box.h },
          style: { ...e.style, ...(fx ? { effects: fx } : {}) },
        });
        const control = await exporter.rasterizeTextLayer(mkSpec() as never, e.page!.w, e.page!.h);
        const { data: cd } = await sharpMod(Buffer.from(control)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        let alphaPx = 0;
        for (let i = 3; i < cd.length; i += 4) if (cd[i]! > 0) alphaPx++;
        expect(alphaPx).toBe(e.expect!.alphaPx!); // 0→2,906 — دلتا إصلاح PL3-094
        const merged = await exporter.rasterizeTextLayer(mkSpec(e.effects!) as never, e.page!.w, e.page!.h);
        expect(merged.equals(control)).toBe(false); // الكومة تعبر القمع (كانت تُرمى)
        const { data: md } = await sharpMod(Buffer.from(merged)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        let changed = 0;
        for (let i = 0; i < Math.min(cd.length, md.length); i += 4) {
          if (cd[i] !== md[i] || cd[i + 1] !== md[i + 1] || cd[i + 2] !== md[i + 2]) changed++;
        }
        expect(changed).toBe(e.expect!.changedPx!); // 5,641 — تحقق حي بالكومة الأصلية
        break;
      }
      case 'effectsValidateGate': {
        // البوابة المصنّفة (C02): رفض مصنّف بلا قذف + صيغة الفارغة
        const v = validateEffectStackV2(e.effects!);
        expect(v.ok).toBe(false);
        for (const msg of e.expect!.validateErrors ?? []) expect(v.errors.join(' ')).toContain(msg.slice(0, 24));
        expect(v.issues[0]!.code).toBe('EFFECTS_FIELD_OUT_OF_RANGE');
        // المتغيرات (G03 ق-٤): حدود الطرفين بكل حقل
        expect(validateEffectStackV2({ effects: [{ kind: 'hollow', color: '#111111', widthPx: -2 }], rotationDeg: 0, scale: 1 }).ok).toBe(false);
        expect(validateEffectStackV2({ effects: [{ kind: 'glow', color: '#ffe082', blurPx: 0 }], rotationDeg: 0, scale: 1 }).ok).toBe(false);
        expect(validateEffectStackV2({ effects: [] as never, rotationDeg: 0, scale: 0 }).ok).toBe(false);
        const out7 = unwrapOk(await engine.layout(e.text, { w: e.box.w, h: e.box.h }, e.style as never));
        const svg = await renderEffectsSvg(shaper, out7, e.effects!, { width: 100, height: 40 } as never);
        expect(Buffer.byteLength(svg, 'utf8')).toBe(e.expect!.svgBytes!); // 77 = 72+digits(100)+digits(40)
        break;
      }

      // ══ كوربوس v8 — النص المختلط (PHASE 15 · P15-B02/D06): سياسة الأرقام والكنشوك والعمودي ══
      case 'digitPolicy': {
        // PHASE 15 (v8 · P15-B02/D06 · FR-T4-011): سياسة الأرقام عند التنضيد فقط —
        // النص المخزن لا يُمس (عقد A04/B01). preserve=النظامان معاً بلا تحويل وهندسته
        // بالبت ≡ الغائب؛ arabic-indic/western يحوّلان اتجاهين (قياس D06: [164]/[131]/[135]).
        const r = await layout();
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fontSize!); // 20 — بلا تصغير
        expect(r.lines.map((l) => l.text)).toEqual(ex.lines!); // مقيس بالضبط
        expect(r.lines.map((l) => l.width)).toEqual(ex.widths!); // [164]/[131]/[135]
        expect(r.heightPx).toBe(ex.heightPx!); // 30
        expect(r.overflow).toBe(ex.overflow!); // false
        expect(r.lines[0]!.baselineY).toBeCloseTo(ex.baselineY0!, 2); // 21.38 (الحارسة hhea)
        const joined = r.lines.map((l) => l.text).join('\n');
        if (e.style.digitPolicy === 'arabic-indic') {
          expect(joined).toContain('٤٢');
          expect(joined).not.toContain('42'); // تحويل كامل لا جزئي
        } else if (e.style.digitPolicy === 'western') {
          expect(joined).toContain('42');
          expect(joined).not.toContain('٤٢');
        } else { // preserve — النظامان معاً (لا تحويل)
          expect(joined).toContain('١٢٣٫٤٥');
          expect(joined).toContain('123.45');
        }
        // الغياب ≡ preserve هندسياً (عقد A04 — قياس D06 T3-44-ج) والبصمة منزاحة
        // بالتجسيد (فخ 52cfbe4c موثق — القفل الكنوني للبصمات في CP5).
        // P15-G03 (تصويب على نص E03 — كشفه التشغيل الحي الأول): التوأم واعٍ
        // بالسياسة — layout(النص، سياسة) ≡ layout(applyDigitPolicy(النص، سياسة)،
        // بلا سياسة) بالبت (مبرهنة الاتساق المقيسة P15-F01 §1-بند1: '42'+arabic-indic
        // ≡ '٤٢' خام). بتصميم E03 الحرفي (توأم بالنص الأصلي بلا سياسة) كان الحارس
        // يحمرّ على T3-45/T3-46 (131≠135 — التحويل هو دلتا الهندسة المقصودة نفسها)؛
        // للسياسة preserve يبقى التوأم النص ذاته حرفياً (هوية الغياب — D06 T3-44-ج).
        const policy = e.style.digitPolicy ?? 'preserve';
        const twin = unwrapOk(await engine.layout(applyDigitPolicy(e.text, policy), e.box, { ...e.style, digitPolicy: undefined }));
        const geo = (x: typeof r) => JSON.stringify({ fs: x.fontSize, h: x.heightPx, ov: x.overflow, lines: x.lines.map((l) => [l.text, l.width, l.baselineY, l.segments.map((s) => [s.text, s.x, s.width])]) });
        expect(geo(twin)).toBe(geo(r)); // هوية هندسية بالبت — التحويل هو الدلتا الوحيدة
        expect(r.cacheKey!.styleHash).not.toBe(twin.cacheKey!.styleHash); // البصمة تميّز (داخل …core)
        tick(9);
        digest[e.id] = { policy, w: r.lines.map((l) => +l.width.toFixed(2)), h: r.heightPx };
        break;
      }
      case 'kinsokuArabicQuoteEdge': {
        // PHASE 15 (v8 · P15-B02/D06 · FR-T4-011): الترقيم العربي «»؛؟، عند حافة
        // اللف — لا سطر يبدأ بـ[،؛؟!»] ولا ينتهي بـ« (امتداد kinsokuNoLeadingPunct
        // T3-19 إلى المجموعة كاملة — قياس D06: 3 أسطر [89,93,45] و0 مخالفة حديّة).
        const r = await layout();
        const ex = e.expect!;
        expect(r.lines.map((l) => l.text)).toEqual(ex.lines!); // مقيس بالضبط
        expect(r.lines.map((l) => l.width)).toEqual(ex.widths!); // [89,93,45]
        expect(r.heightPx).toBe(ex.heightPx!); // 90
        expect(r.overflow).toBe(ex.overflow!); // false — 90 ≤ 120
        expect(r.emergencyBreaks ?? false).toBe(false); // كسر نظامي بلا طوارئ
        for (const l of r.lines) {
          expect(l.text).not.toMatch(/^[،؛؟!»]/); // لا بادئ محظور
          expect(l.text).not.toMatch(/«$/); // لا خاتم محظور
        }
        tick(5 + r.lines.length);
        digest[e.id] = { lines: r.lines.map((l) => l.text) };
        break;
      }
      case 'verticalMixedColumn': {
        // PHASE 15 (v8 · P15-B02/D06 · FR-T4-011 · قرار C01-7): orientation:vertical
        // يمر بلا رمي والمحرك الأفقي يتجاهله حتمياً — المخرج بالبت ≡ مثيله بلا الحقل
        // (قياس D06 T3-48-أ/ب: 60×260 ⇒ أفقي 3 أسطر [35,48,26] h=90) بينما styleHash
        // منزاح (2de2288a — نمط d8bd74bd/B03) فلا تسمم كاش مستقبلي. حارس مسار
        // FR-T4-012: الحقل مطعَّم في TypesetStyle ومستهلك صفراً.
        const r = await layout(); // بلا رمي — الحقل مقبول ومتجاهَل
        const ex = e.expect!;
        expect(r.lines.map((l) => l.text)).toEqual(ex.lines!); // ["سلام","hello","你好"] مقيس
        expect(r.lines.map((l) => l.width)).toEqual(ex.widths!); // [35,48,26]
        expect(r.heightPx).toBe(ex.heightPx!); // 90
        expect(r.overflow).toBe(ex.overflow!); // false
        const twin = unwrapOk(await engine.layout(e.text, e.box, { ...e.style, orientation: undefined }));
        const geo = (x: typeof r) => JSON.stringify({ fs: x.fontSize, h: x.heightPx, ov: x.overflow, lines: x.lines.map((l) => [l.text, l.width, l.baselineY, l.segments.map((s) => [s.text, s.x, s.width])]) });
        expect(geo(twin)).toBe(geo(r)); // هوية بالبت — العمودي متجاهَل حتمياً (D06 T3-48-ب)
        expect(r.cacheKey!.styleHash).not.toBe(twin.cacheKey!.styleHash); // منزاح (D06 T3-48-ج)
        tick(8);
        digest[e.id] = { lines: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)), h: r.heightPx };
        break;
      }
      // ══ كوربوس v9 — مسار widthAtY (P20/ADR-0022 · FR-T4-009/017): كل توقع
      // مقيس بالمسبار الحي فوق المحرك (probe/P20-A) لا مقدَّر — الزوج 51 يقفل
      // الاسترداد (البروفايل مقابل الحشية الرباعية على المضلع/القطع ذاته). ══
      case 'widthAtYEllipseRecovery': {
        const ex = e.expect!;
        const quad = inscribedPadding(
          e.style.shapeProfile!,
          { x: 0, y: 0, w: e.box.w, h: e.box.h },
          { userPad: { top: 0, right: 0, bottom: 0, left: 0 } },
        );
        // نداء المقارنة يسقط البروفايل صراحة — مسار الحشية الرباعية الصافي (عقد P13)
        const rq = unwrapOk(await engine.layout(e.text, e.box, { ...e.style, padding: quad, shapeProfile: undefined } as never));
        const r = await layout();
        expect(r.fontSize).toBe(ex.fsProfile!); // 14 — الاسترداد المقيس
        expect(rq.fontSize).toBe(ex.fsQuad!);   // 13 — عقد P13 للمقارنة
        expect(r.fontSize).toBeGreaterThan(rq.fontSize); // جوهر widthAtY: أفق مسترد
        expect(r.lines.length).toBe(ex.n!);
        expect(r.lines.map((l) => +l.width.toFixed(2))).toEqual(ex.widths!);
        expect(r.heightPx).toBe(ex.heightPx!);
        expect(r.overflow).toBe(ex.overflow!);
        expect(r.autofitProbes).toBe(ex.probes!); // ≤ AUTOFIT_MAX_PROBES=64
        tick(9);
        digest[e.id] = { fsq: rq.fontSize, fsp: r.fontSize, n: r.lines.length,
          w: r.lines.map((l) => +l.width.toFixed(2)), ov: r.overflow };
        break;
      }
      case 'widthAtYFloorHonest': {
        const r = await layout();
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fs!); // الأرضية 10 — الاستنفاد الصادق
        expect(r.lines.length).toBe(ex.n!);
        expect(r.lines.map((l) => +l.width.toFixed(2))).toEqual(ex.widths!);
        expect(r.heightPx).toBe(ex.heightPx!);
        expect(r.overflow).toBe(ex.overflow!); // true — المحاولة المنحطة تُعلي الفيض (صدق الحكم)
        expect(r.autofitProbes).toBe(ex.probes!);
        tick(6);
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, h: r.heightPx, ov: r.overflow };
        break;
      }
      case 'widthAtYPolygonIrregular': {
        const r = await layout();
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fs!);
        expect(r.lines.length).toBe(ex.n!);
        expect(r.lines.map((l) => +l.width.toFixed(2))).toEqual(ex.widths!);
        expect(r.heightPx).toBe(ex.heightPx!);
        expect(r.overflow).toBe(ex.overflow!);
        tick(6);
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, h: r.heightPx, ov: r.overflow };
        break;
      }
      case 'widthAtYNarrowBubble': {
        const r = await layout();
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fs!); // الأرضية على الفقاعة الضيقة (FR-T4-017)
        expect(r.lines.length).toBe(ex.n!);
        expect(r.lines.map((l) => +l.width.toFixed(2))).toEqual(ex.widths!);
        expect(r.heightPx).toBe(ex.heightPx!);
        expect(r.overflow).toBe(ex.overflow!);
        expect(r.autofitProbes).toBe(ex.probes!);
        tick(6);
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, h: r.heightPx, ov: r.overflow };
        break;
      }
      case 'widthAtYLegacyIdentity': {
        // كاناري الهوية: مدخلات T3-30 حرفياً بلا shapeProfile ⇒ ناتج T3-30 بالبت
        // (غياب البروفايل ≡ المسار القائم — عقد ADR-0022 §التوافقية الرجعية).
        const t30 = corpus.tier3Layout.find((x) => x.id === 'T3-30')!;
        expect(JSON.stringify([e.text, e.box, e.style, e.polygon]))
          .toBe(JSON.stringify([t30.text, t30.box, t30.style, t30.polygon]));
        const r = await layout();
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fontSize!);
        expect(r.lines.map((l) => l.text)).toEqual(ex.lines!);
        expect(r.lines.map((l) => l.width)).toEqual(ex.widths!);
        expect(r.heightPx).toBe(ex.heightPx!);
        expect(r.overflow).toBe(ex.overflow!);
        expect(+r.lines[0]!.baselineY.toFixed(2)).toBe(ex.baselineY0!);
        expect((r as { autofitProbes?: number }).autofitProbes).toBeUndefined(); // المسار القديم لا يحمله
        tick(8);
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)) };
        break;
      }
      case 'widthAtYScanProbes': {
        const r = await layout();
        const ex = e.expect!;
        expect(r.fontSize).toBe(ex.fs!);
        expect(r.lines.length).toBe(ex.n!);
        expect(r.overflow).toBe(ex.overflow!);
        expect(r.autofitProbes).toBe(ex.probes!); // 63 ≤ AUTOFIT_MAX_PROBES=64 (مدى 503)
        tick(4);
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, probes: r.autofitProbes };
        break;
      }
      default:
        throw new Error(`unknown tier3 kind: ${e.kind}`);
    }
  }
  return digest;
}

describe('P23/PL3-105: corpus الطباعة العربية الذهبي (116 مدخلاً × 3 مستويات)', () => {
  it('البطارية كاملة حتمية ×2 وعدد التوكيدات ≥ 200', async () => {
    expect(corpus.tier1Bidi.length).toBe(25); // PHASE 15 (v8 · P15-B02): +19..25 (مختلط FR-T4-011)
    expect(corpus.tier2Shaping.length).toBe(35); // P08..P11 كما سبق · PHASE 15 (v8 · P15-B02): +31..35 (مختلط FR-T4-011)
    expect(corpus.tier3Layout.length).toBe(56); // ..PHASE 15 (v8): +43..50 · PHASE 20 (v9 · ADR-0022): +51..56 (مسار widthAtY)
    expect(corpus.tier1Bidi.length + corpus.tier2Shaping.length + corpus.tier3Layout.length).toBe(116); // +P11 · +v5..v8 · +v9 (P20/ADR-0022 — widthAtY)
    tick(4);

    const shaper = await ShapingService.create(NASKH);

    const d1 = {
      t1: await runTier1(),
      t2: await runTier2(shaper),
      t3: await runTier3(shaper),
    };
    const d2 = {
      t1: await runTier1(),
      t2: await runTier2(shaper),
      t3: await runTier3(shaper),
    };
    // الحتمية: ملخص التشغيلتين متطابق حرفياً
    expect(JSON.stringify(d2)).toBe(JSON.stringify(d1));
    tick(1);

    // مقياس البطارية: ≥ 200 توكيد فعلي (العتبة بلا تغيير) — PHASE 15 (v8): المقيس F06 §4:
    // 715 قبل v8 ⇒ ~943 بعده (tick بحرفية E03 · +114/تمريرة ×2) — البوابة خضراء بفارق 4.7×.
    expect(assertionCount).toBeGreaterThanOrEqual(200);
  }, 60000);
});
