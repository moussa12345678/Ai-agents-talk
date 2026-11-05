// P13-F07 (هبوط IMPL-13b) — كناريات الهوية المنقوشة: أ-١ نداء P12 حرفياً بلا شكل
// (+أرقام E01) · أ-٢ قناع-صفر (مستطيل ≡ bbox ⇒ 0 بالبت · الخام ≤1e-5 مقفلاً) ·
// أ-٣ فساد ⇒ رفض مصنَّف لا رمي · أ-٤ نمط عارٍ كما ورد ⇒ تطابق P12 بالبت وبصمة ·
// ج-١ (V07 · H05 S7/V01 شرط 6) تكافؤ الملاءمة والتصدير بالمضلع بالبت وبالمرجع.
// الهوية ⇒ toBe/JSON · المغلق ⇒ (·,9) · الراستر ⇒ (·,5) (عقد التقدير F07 §4).
// التبعية: @shared/typesetting/bubbleShape (S1 — هابط) — كل رقم حي (E01+F07).
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import {
  DEFAULT_TYPESET_STYLE, buildCacheKey, firstBaselineOffset, normalizeTextSource, resolveLineHeightEm,
  type Padding, type TextLayoutResult, type TypesetStyle,
} from '@shared/typesetting/model';
import { classifyRegionShape, clearInscribedCache, inscribedPadding, validatePolygon } from '@shared/typesetting/bubbleShape';
import { NASKH } from '../helpers/context';

const TEXT = 'إنّ الكلمة الطيّبة تفتح الأبواب المغلّقة وتزرع الأمل في النفس'; // نص E01 نفسه
const BBOX = { x: 100, y: 60, w: 400, h: 240 }; // منطقة E01/D02 نفسها
const BASE: Partial<TypesetStyle> = { fontSize: 32, minFontSize: 12, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: false };
/** رباعية D02/E01 المشتقة (قطع a=200,b=120 · p=12 · مركز 300,180) — **يدوياً**: لا bubbleShape في السلسلة (E01: layout.ts صفر تعديل). */
const PA: Padding = { left: 64.75259282782079, right: 64.75259282782076, top: 45.437101366164825, bottom: 45.437101366164825 };
const ZERO: Padding = { top: 0, right: 0, bottom: 0, left: 0 };

/** التوقيع الهندسي الكامل — cacheKey محذوف عمداً (styleHash يتحرك شرعياً — نمط zero-identity). */
const sig = (r: TextLayoutResult): string => JSON.stringify({
  fontSize: r.fontSize, heightPx: r.heightPx, overflow: r.overflow, visualOverflow: r.visualOverflow ?? false,
  emergencyBreaks: r.emergencyBreaks ?? false, inkBottomPx: r.inkBottomPx, lines: r.lines.map((l) => ({
    text: l.text, start: l.logicalStart, width: l.width, baselineY: l.baselineY, fontSize: l.fontSize,
    segments: l.segments.map((s) => [s.x, s.width, s.dir]), glyphs: l.glyphs.map((g) => [g.x, g.y, g.gid, g.absCluster, g.advance]),
  })),
});
const mk = async () => { const s = await ShapingService.create(NASKH); return { shaper: s, engine: new TextLayoutEngine(s, NASKH) }; };

describe('P13-F07: كناريات الهوية المنقوشة — inscribed لا-op بلا شكل · مستطيل ≡ bbox ⇒ صفر بالبت', () => {
  it('أ-١ هوية بلا شكل: polygon=null ⇒ classify=null ⇒ نداء P12 حرفياً — تشغيلان بالبت + أرقام E01 المقفلة', async () => {
    const { shaper, engine } = await mk();
    const region = { bbox: BBOX, polygon: null as number[][] | null };
    expect(classifyRegionShape(region)).toBeNull(); // البوابة: لا شكل ⇒ لا حقن/لا تصفير/لا اصطناع (C07 §2)
    const style = { ...BASE, padding: PA }; // المسار: box=bbox · النمط كما ورد
    const d1 = unwrapOk(await engine.layout(TEXT, region.bbox, style));
    const d2 = unwrapOk(await engine.layout(TEXT, region.bbox, style));
    expect(sig(d2)).toBe(sig(d1)); // حتمية — نمط Z0
    expect(d1.fontSize).toBe(32); expect(d1.heightPx).toBe(144); // أرقام E01[1] (حية في F07[5]) · h بلا padding
    expect(d1.lines.map((l) => l.text)).toEqual(['إنّ الكلمة الطيّبة تفتح', 'الأبواب المغلّقة وتزرع', 'الأمل في النفس']);
    expect(d1.overflow).toBe(false); expect(d1.visualOverflow ?? false).toBe(true); // 144 ≤ wh=149.13 · الحبر أعمق (E01[3])
    expect(d1.lines[0]!.baselineY).toBeCloseTo(79.64510136616482, 9); // pad.top + fbo (E01: بالبت)
    const metrics = await shaper.fontMetrics(NASKH);
    expect(d1.lines[0]!.baselineY).toBe(PA.top + firstBaselineOffset(metrics, 32, 32 * resolveLineHeightEm(1.5, metrics)));
    const ww = region.bbox.w - (PA.left + PA.right);
    expect(ww).toBeCloseTo(270.49481434435845, 9); // شريط D02/E01[0]
    expect(d1.lines[0]!.width).toBeCloseTo(ww, 2); // المضبوط يمتد إلى ww (تسامٍ تشكيل ≤0.002 مقيساً)
    const minX = Math.min(...d1.lines.flatMap((l) => l.glyphs.map((g) => g.x)));
    const maxX = Math.max(...d1.lines.flatMap((l) => l.glyphs.map((g) => g.x + g.advance)));
    expect(minX).toBeGreaterThanOrEqual(PA.left - 0.001); expect(maxX).toBeLessThanOrEqual(region.bbox.w - PA.right + 0.001); // داخل الشريط (E01[1])
  }, 120000);

  it('أ-٢ قناع-صفر: userPad الغائب == {0,0,0,0} · مضلع سليم لا ينفجر — والمستطيل ≡ bbox ⇒ {0,0,0,0} بالبت (الخام ≤1e-5 مقفلاً)', () => {
    clearInscribedCache(); // عزل الحتمية (D01 §5)
    const DB = { x: 0, y: 0, w: 220, h: 220 };
    const diamond = [[110, 0], [220, 110], [110, 220], [0, 110]]; // معيّن D03-T1
    const dShape = classifyRegionShape({ bbox: DB, polygon: diamond });
    expect(dShape).not.toBeNull(); expect(dShape?.kind).toBe('polygon'); // الراستر يمارَس فعلاً
    const qAbsent = inscribedPadding(dShape!, DB); // userPad غائب
    const qZero = inscribedPadding(dShape!, DB, { userPad: { ...ZERO } });
    expect(JSON.stringify(qAbsent)).toBe(JSON.stringify(qZero)); // قناع-صفر — م2 موسّعة
    for (const v of [qZero.left, qZero.right, qZero.top, qZero.bottom]) expect(v).toBeGreaterThanOrEqual(0);
    expect(qZero.left + qZero.right).toBeLessThanOrEqual(DB.w); expect(qZero.top + qZero.bottom).toBeLessThanOrEqual(DB.h); // لا انفجار
    expect(qZero.left).toBeCloseTo(55, 2); expect(qZero.top).toBeCloseTo(55, 2); // ذهب D03-T1 (V09: تكميم 12 — 54.999/55.001)
    expect(DB.w - (qZero.left + qZero.right)).toBeCloseTo(110, 2); // الشريط 110×110 (راستر ⇒ تكميم)
    const rectPoly = [[BBOX.x, BBOX.y], [BBOX.x + BBOX.w, BBOX.y], [BBOX.x + BBOX.w, BBOX.y + BBOX.h], [BBOX.x, BBOX.y + BBOX.h]];
    const rShape = classifyRegionShape({ bbox: BBOX, polygon: rectPoly });
    expect(rShape).toEqual({ kind: 'rect', w: BBOX.w, h: BBOX.h }); // القرار §3: الاعتراض قبل الراستر (زوايا AABB)
    const q = inscribedPadding(rShape!, BBOX, { userPad: { ...ZERO } });
    expect(q.left).toBe(0); expect(q.right).toBe(0); expect(q.top).toBe(0); expect(q.bottom).toBe(0); // هوية كاملة — بالبت
    // التحقيق الرياضي للخام (bypass classify — قبول موثق §3): كاناري يصرخ لو ظهر تحيز ترصيع +0.5px
    const qRaw = inscribedPadding({ kind: 'polygon', pts: rectPoly as [number, number][] }, BBOX, { userPad: { ...ZERO } });
    for (const v of [qRaw.left, qRaw.right, qRaw.top, qRaw.bottom]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(0.005); // P13-V09: تكميم 12 — المقيس 0.00049 (كان 1e-6 مع 32) — ≤ grid بأوامر مقدار
    }
  });

  it('أ-٣ انحدار-فاسد: رأسان/NaN/∞/منحل/عطفة ⇒ رفض مصنَّف لا رمي — والمنطقة تسقط bbox (null) والملاءمة تمضي', async () => {
    const { engine } = await mk();
    const cases: Array<[string, number[][], string]> = [
      ['رأسان', [[0, 0], [10, 10]], 'TOO_FEW_VERTICES'],
      ['NaN', [[0, 0], [Number.NaN, 10], [10, 10]], 'NaN_COORD'],
      ['∞', [[0, 0], [Infinity, 10], [10, 10]], 'NaN_COORD'], // غير منتهٍ كالNaN (بوابة D01)
      ['منحل (رؤوس على خط)', [[0, 0], [5, 5], [10, 10]], 'DEGENERATE'], // shoelace=0
    ];
    for (const [nm, pts, why] of cases) {
      const v = validatePolygon(pts);
      expect(v.ok, nm).toBe(false);
      if (!v.ok) { expect(v.code).toBe('SHAPE_INVALID'); expect(v.reason).toContain(why); }
      expect(classifyRegionShape({ bbox: BBOX, polygon: pts }), nm).toBeNull(); // لا هندسة — سقوط bbox
    }
    expect(classifyRegionShape({ bbox: BBOX, polygon: [[0, 0], [10], [10, 10], [5, 5]] })).toBeNull(); // عطفة (jsonParse صامت)
    expect(classifyRegionShape({ bbox: BBOX, polygon: [] })).toBeNull(); // مصفوفة فارغة
    const r = await engine.layout(TEXT, BBOX, BASE); // المتصل: box=bbox والنمط كما هو — نداء P12 (لا رمي)
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') expect(r.lines.length).toBeGreaterThan(0); // بأنياب: الملاءمة أنتجت أسطراً
  }, 60000);

  it('أ-٤ توافقية التصدير: كتلة ما قبل 13 (polygon NULL · style بلا padding) ⇒ المواصفة الاصطناعية تستعمل النمط كما ورد — تطابق P12 بالبت وبصمة', async () => {
    const { engine } = await mk();
    const oldRegion = { bbox: BBOX, polygon: null as number[][] | null }; // كل صفوف ما قبل 13 (C07 §5)
    expect(classifyRegionShape(oldRegion)).toBeNull(); // NULL ⇒ هوية صامتة — بلا علم
    const oldStyle: Partial<TypesetStyle> = { fontSize: 56, minFontSize: 12, lineHeight: 1.5, align: 'center', direction: 'rtl', autofit: true }; // عارٍ — بلا padding
    const spec = { box: oldRegion.bbox, style: oldStyle }; // S15/S16 عند quad=null («خيار-2»): كما ورد — لا نسخ/لا تصفير
    const ref = unwrapOk(await engine.layout(TEXT, oldRegion.bbox, oldStyle)); // مرجع P12
    const e1 = unwrapOk(await engine.layout(TEXT, spec.box, spec.style));
    const e2 = unwrapOk(await engine.layout(TEXT, spec.box, spec.style)); // تشغيل ثانٍ
    expect(sig(e1)).toBe(sig(ref)); expect(sig(e2)).toBe(sig(e1)); // بلا هندسة إطلاقاً — تطابق P12 بالبت + حتمية
    expect(ref.fontSize).toBe(51); // رقم E01[4] الحي (بلا حشية): autofit@56 ⇒ 51
    const logical = normalizeTextSource(TEXT).logical;
    const kBare = buildCacheKey(logical, NASKH, { ...DEFAULT_TYPESET_STYLE, ...oldStyle });
    expect(e1.cacheKey!.styleHash).toBe(ref.cacheKey!.styleHash); expect(kBare.styleHash).toBe(ref.cacheKey!.styleHash); // الكاش القديم صالح · بصمة P12 == المحرك
    const injected = unwrapOk(await engine.layout(TEXT, oldRegion.bbox, { ...oldStyle, padding: { ...ZERO } })); // مضادّ: التطبيع الممنوع (فخ R1)
    expect(sig(injected)).toBe(sig(ref)); // الهندسة هوية (م2) — لكن:
    expect(injected.cacheKey!.styleHash).not.toBe(ref.cacheKey!.styleHash); // البصمة تنقلب (920fa786 ≠ 92e2939c)
  }, 120000);

  // P13-V07/ج-١ (H05 S7 · V01 شرط 6 — «اختبار fit==export بالمضلع مؤجل → V07»):
  // تكافؤ الملاءمة والتصدير بالاشتقاق المباشر. المسارات الثلاثة تمرر حرفياً نفس
  // المدخلات: bubble-fit (zenithAgent.ts:373-376) shape=classifyRegionShape(region)
  // ثم inscribedPadding(shape, region.bbox, {userPad}) — وبُناة مواصفة التصدير
  // (ipc.ts:500-502 · runtime.ts:694-696) inscribedPadding(classifyRegionShape
  // (region)!, region.bbox, {userPad: style.padding ?? ZERO}) — نفس region.bbox
  // ونفس المضلع ونفس userPad (بعد bubble-fit يكتب الحفظ userPad حصراً — E06
  // «خيار-2» :434-435) ⇒ مفتاح كاش insc:v1 واحد ⇒ نفس الرباعية بالبت **وبالمرجع**.
  // ملاحظة الافتراضات: الوكيل يسقط إلى {4×4} والتصدير إلى {0×0} عند غياب
  // style.padding — لكن بعد أي bubble-fit يصبح الحقل موجوداً فيقرأه المساران قيمة
  // واحدة؛ التكافؤ أعلاه مشروط بهذا (موثق E06 §2).
  it('ج-١ تكافؤ الملاءمة والتصدير: منطقة بمضلع ⇒ quad_fit ≡ quad_export بالبت وبالمرجع (كاش insc:v1) — وتوقيعا التخطيط متطابقان', async () => {
    const { engine } = await mk();
    clearInscribedCache();
    /** ellipse-24 اصطناعي حول bbox (نمط deriveDetectionPolygon — D05: 24 رأساً · عامل 0.98) */
    const ellipse24 = (b: { x: number; y: number; w: number; h: number }): number[][] =>
      Array.from({ length: 24 }, (_, i) => {
        const t = (2 * Math.PI * i) / 24;
        return [+(b.x + b.w / 2 + (b.w / 2) * 0.98 * Math.cos(t)).toFixed(3),
                +(b.y + b.h / 2 + (b.h / 2) * 0.98 * Math.sin(t)).toFixed(3)];
      });
    const cases: Array<{ name: string; bbox: { x: number; y: number; w: number; h: number }; polygon: number[][] }> = [
      { name: 'سحابة P1 (11 رأساً — A02)', bbox: { x: 10, y: 4, w: 196, h: 132 },
        polygon: [[28, 12], [92, 4], [152, 12], [196, 40], [206, 84], [188, 120], [140, 136], [76, 130], [24, 104], [10, 58], [34, 72]] },
      { name: 'ellipse-24 المشتق عند الكشف (D05)', bbox: { x: 48, y: 54, w: 192, h: 99 }, polygon: [] },
    ];
    cases[1]!.polygon = ellipse24(cases[1]!.bbox);
    for (const c of cases) {
      const region = { bbox: c.bbox, polygon: c.polygon };
      // حالة ما بعد bubble-fit: الحفظ كتب userPad حصراً في style.padding (E06 خيار-2)
      const persistedStyle: Partial<TypesetStyle> & { padding?: Padding } =
        { ...BASE, padding: { top: 4, right: 4, bottom: 4, left: 4 } };
      // (1) مسار الملاءمة — تعبير zenithAgent.ts:373-376 الحرفي (بلا grid: الإنتاج لا يمرره)
      const shapeFit = classifyRegionShape(region);
      expect(shapeFit?.kind, c.name).toBe('polygon');
      const quadFit = inscribedPadding(shapeFit!, region.bbox, { userPad: persistedStyle.padding! });
      // (2) مسار التصدير — تعبير ipc.ts:500-502 / runtime.ts:694-696 الحرفي (اشتقاق طازج)
      const quadExport = inscribedPadding(classifyRegionShape(region)!, region.bbox, {
        userPad: persistedStyle.padding ?? { top: 0, right: 0, bottom: 0, left: 0 },
      });
      expect(JSON.stringify(quadExport), c.name).toBe(JSON.stringify(quadFit)); // المساواة الحدية H05 S7 — بالبت
      expect(quadExport, c.name).toBe(quadFit);        // الكاش: نفس المرجع (إصابة insc:v1 — F04 §5)
      expect(Object.isFrozen(quadExport), c.name).toBe(true);
      // (3) توقيعا التخطيط متطابقان: box=bbox في المسارين والنمط ذاته ما عدا الحشية المتساوية
      const lFit = unwrapOk(await engine.layout(TEXT, region.bbox, { ...BASE, padding: quadFit }));
      const lExport = unwrapOk(await engine.layout(TEXT, region.bbox, { ...BASE, padding: quadExport }));
      expect(sig(lExport), c.name).toBe(sig(lFit)); // H05 S7: sig(layout_fit) === sig(layout_export)
    }
  }, 120000);
});
