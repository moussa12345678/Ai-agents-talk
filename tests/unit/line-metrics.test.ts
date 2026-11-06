// مقاييس الأسطر والحبر — بطارية PHASE 12 · P12-G02 (tests/unit/line-metrics.test.ts)
// ------------------------------------------------------------------------
// نطاق البطارية:
//  · الدالتان النقيتان من F03 (§4.1/§4.2): resolveLineHeightEm وinkHeightOf —
//    بلا WASM أصلاً، بنمط font-metrics.test.ts الذي يختبر firstBaselineOffset
//    بكائنات FontMetrics حرفية (10 حالات لكل دالة — جدولا F03 المحسوبان يدوياً).
//  · lineHeight:'normal' عبر المحرك الحقيقي (B02 §بنود-2 · B07 §بنود-3): نَسخ
//    lineH=54.496 (1.703) وسنس 67.584 (2.112) وخط الأساس الأول لا يتغير (===)
//    والخطوة بين الأسطر = lineH_normal.
//  · إعلان الحبر inkBottomPx/visualOverflow (B01/B04 · E05 §5): بقعة S4-013
//    بسطري الاختبار الجاهزين حرفياً + padding مع الحبر (B04 §2).
//  · autofit الحبري تحت 'normal' (B02 §بنود-4 · B07 §بنود-4 · B04 §3): حجم أصغر
//    من الرقمي 1.6 + حدّية الحد الأقصى + رتابة wh + حتمية البحث.
//  · empty/invalid (E05 §4 · B07 §بنود-1): 'normal' مع نص فارغ → kind:'empty'
//    بلا حبر — الحقلان غائبان هيكلياً (undefined).
//
// سياسة القيم الحرفية (قاعدة A07-2): أرقام hhea هنا حقائق بايتات مودعة في
// المستودع — بصمات sha256 للخطين محراسة في font-metrics.test.ts، ودبابيس
// 34.208/43.968/51.2 الحارسة هناك؛ هذه البطارية تبني عليها ولا تكررها.
// البطارية تعمل ضد مظلة stage4-1.5.0 (ترقى مع PR اللوحات — F03/E05/E06).
// ملاحظة تكييف: visualOverflow/inkBottomPx حقول اختيارية «تُعلَن عند الصدق»
// (نمط tofu/emergencyBreakes — model.ts) — لذا يُقرأ غيابها بـ«?? false»
// (كما تفعل البطاريات القائمة مع emergencyBreaks) لا بـtoBe(false) خام.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import {
  ENGINE_VERSION,
  firstBaselineOffset,
  inkHeightOf,
  resolveLineHeightEm,
  type FontMetrics,
} from '@shared/typesetting/model';
import { FONTS_DIR, NASKH } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');

// hhea للخطين المودعين (وحدات الخط عند upem) — مثبتة بدبابيس font-metrics.test.ts
const NASKH_M: FontMetrics = { upem: 1000, ascender: 1069, descender: -634, lineGap: 0 };
const SANS_M: FontMetrics = { upem: 1000, ascender: 1374, descender: -738, lineGap: 0 };
// مشتقات حسابية (تعليقات الأرقام أدناه ترجع إليها — F03 §4.0):
//   نسخ @fs32: ascPx=1069/1000×32=34.208 · descPx=634/1000×32=20.288 ·
//              extentEm=(1069+634)/1000=1.703 · extentPx=32×1.703=54.496
//   سنس @fs32: ascPx=1374/1000×32=43.968 · descPx=738/1000×32=23.616 ·
//              extentEm=(1374+738)/1000=2.112 · extentPx=32×2.112=67.584

// نص autofit (بنمط autofit.test.ts) — متعدد الأسطر في صندوق ضيق العرض
const LONG = 'هذا نص عربي طويل جداً لاختبار خاصية الملاءمة التلقائية داخل فقاعة حوار صغيرة';

// ── (1) الدوال النقية — بلا WASM ───────────────────────────────────────────

describe('resolveLineHeightEm — المضاعف الفعلي (em) — دالة نقية (F03 §4.1: 10 حالات)', () => {
  it('الرقمي هوية بالبت — لا حزام ولا تحويل على المسار القائم كله', () => {
    // صفوف 1/2/5/6 من جدول F03 §4.1: كل مدخل رقمي يعود نفسه بالضبط — حتى خارج
    // [0.5,8] (صف 6): البوابة الرقمية (validation.ts) مسؤولة عن الرقمي،
    // والحزام داخل الدالة لـ'normal' حصراً (عقد موثّق B07-D5).
    expect(resolveLineHeightEm(1.6, NASKH_M)).toBe(1.6); // صف 1 — كل مدخلات اليوم
    expect(resolveLineHeightEm(1.6, SANS_M)).toBe(1.6); // صف 2
    expect(resolveLineHeightEm(2.0, NASKH_M)).toBe(2.0); // صف 5 — فوق extent (1.703) بلا قصّ
    expect(resolveLineHeightEm(0.2, NASKH_M)).toBe(0.2); // صف 6 — دون 0.5: تمرير أمانة
  });

  it("'normal' = امتداد hhea الكامل للخطين المودعين: (asc+gap+|desc|)/upem", () => {
    // صف 3: (1069+0+634)/1000 = 1703/1000 = 1.703 — lineH@fs32 = 32×1.703 = 54.496
    expect(resolveLineHeightEm('normal', NASKH_M)).toBe(1.703);
    // صف 4: (1374+0+738)/1000 = 2112/1000 = 2.112 — lineH@fs32 = 32×2.112 = 67.584
    expect(resolveLineHeightEm('normal', SANS_M)).toBe(2.112);
  });

  it('الحزام [LINE_HEIGHT_MIN, LINE_HEIGHT_MAX] = [0.5, 8] لخط مُتلف hhea', () => {
    // صف 7: em=(100+100)/1000 = 0.2 → مرفوع إلى 0.5 (حد السفلي)
    expect(resolveLineHeightEm('normal', { upem: 1000, ascender: 100, descender: -100, lineGap: 0 })).toBe(0.5);
    // صف 8: em=(9000+100)/1000 = 9.1 → مقصوص إلى 8 (حد العلوي)
    expect(resolveLineHeightEm('normal', { upem: 1000, ascender: 9000, descender: -100, lineGap: 0 })).toBe(8);
  });

  it('استهلاك lineGap الوحيد المشروع: +gap/upem — وطفرته تحرك baseline بمقدار gap/2 (B02 §بنود-3)', () => {
    // صف 9 (Times حقيقي): (1825+87+443)/2048 = 2355/2048 = 1.14990234375 — أول
    // استهلاك حقيقي لـ gap غير صفري (بنود B02 §2-ب — خطوط المستقبل)
    expect(resolveLineHeightEm('normal', { upem: 2048, ascender: 1825, descender: -443, lineGap: 87 })).toBe(1.14990234375);
    // صف 10 (نمط طفرة B02 §بنود-3): نسخ + gap=200 → (1069+200+634)/1000 = 1903/1000 = 1.903
    const mutated: FontMetrics = { ...NASKH_M, lineGap: 200 };
    expect(resolveLineHeightEm('normal', mutated)).toBe(1.903); // 1.703 + 200/1000
    // الأنياب: الرقمي لا يستهلك gap إطلاقاً — نفس المدخل الرقمي ثابتاً رغم الطفرة
    expect(resolveLineHeightEm(1.6, mutated)).toBe(1.6);
    // والاستهلاك الضمني عبر lineH (لا تعديل صيغة — B07-D3): lineH=32×1.903=60.896 →
    // فائض=60.896−54.496=6.4 → نصفه 3.2 → baseline = 34.208+3.2 = 37.408
    expect(firstBaselineOffset(mutated, 32, 32 * resolveLineHeightEm('normal', mutated))).toBeCloseTo(37.408, 3);
  });
});

describe('inkHeightOf — ارتفاع الحبر الرأسي (الصيغة المغلقة بحد hhea) — دالة نقية (F03 §4.2: 10 حالات)', () => {
  it('LH<extent: التحوّط — الحبر أعرض من كتلة الأسطر (inkHeight = heightPx + sz·(extent−lh))', () => {
    // صف 1 (نسخ fs32 lh1.6 n=1): lineH=51.2 < extentPx=54.496 → half-leading سالب
    // → تحوّط → fbo=34.208؛ +descPx=20.288 → 54.496 = extentPx بالضبط (ثابتة n=1)
    expect(inkHeightOf(1, 32, 1.6, NASKH_M)).toBeCloseTo(54.496, 3);
    // صف 2 (سنس fs32 lh1.6 n=1): fbo=43.968 + 23.616 = 67.584 — دبوس E05 §5-1
    // (inkBottomPx بلا padding — بقعة S4-013 نفسها)
    expect(inkHeightOf(1, 32, 1.6, SANS_M)).toBeCloseTo(67.584, 3);
    // صف 3 (نسخ n=2): 34.208 + 51.2 + 20.288 = 105.696 = heightPx(2×51.2=102.4) + 3.296
    // (D = extentEm−lh = 1.703−1.6 = 0.103em → 0.103×32 = 3.296px)
    expect(inkHeightOf(2, 32, 1.6, NASKH_M)).toBeCloseTo(105.696, 3);
    // صف 4 (سنس n=3): 43.968 + 2×51.2 + 23.616 = 169.984 = heightPx(153.6) + 16.384
    // (D = 2.112−1.6 = 0.512em → 0.512×32 = 16.384px — انسكاب S4-013)
    expect(inkHeightOf(3, 32, 1.6, SANS_M)).toBeCloseTo(169.984, 3);
    // صف 10 (سنس fs24 n=1 — تناسب خطي): ascPx=32.976 · descPx=17.712 · lineH=38.4 <
    // extentPx=50.688 → تحوّط → 32.976+17.712 = 50.688 = 67.584×24/32
    expect(inkHeightOf(1, 24, 1.6, SANS_M)).toBeCloseTo(50.688, 3);
  });

  it("LH=extent ('normal'): D=0 — inkHeight = heightPx (بلا قصّ ذاتي التكيف — B02 §1)", () => {
    // صف 5 (نسخ normal=1.703 n=1): lineH=32×1.703=54.496 = extentPx → فائض=0 → D=0
    expect(inkHeightOf(1, 32, resolveLineHeightEm('normal', NASKH_M), NASKH_M)).toBeCloseTo(54.496, 3);
    // صف 6 (سنس normal=2.112 n=1): 67.584 — نفس قيمة lhEm=1.6 عند n=1 (ثابتة n=1:
    // inkHeight=extentPx لأي lhEm≤extent — هنا بالمساواة)
    expect(inkHeightOf(1, 32, resolveLineHeightEm('normal', SANS_M), SANS_M)).toBeCloseTo(67.584, 3);
    // صف 7 (سنس normal n=2): 43.968 + 67.584 + 23.616 = 135.168 = 2×67.584 (D=0)
    expect(inkHeightOf(2, 32, resolveLineHeightEm('normal', SANS_M), SANS_M)).toBeCloseTo(135.168, 3);
  });

  it('LH>extent: الحبر داخل كتلة الأسطر (inkHeight = heightPx − sz·(lh−extent)/2)', () => {
    // صف 8 (نسخ lh2.0 n=1): lineH=64 > 54.496 → فائض=9.504 → fbo=34.208+4.752=38.96 →
    // 38.96+20.288 = 59.248 = 64 − 4.752 (D = −(2.0−1.703)/2 = −0.1485em → −4.752px)
    expect(inkHeightOf(1, 32, 2.0, NASKH_M)).toBeCloseTo(59.248, 3);
    // صف 9 (سنس lh2.5 n=2): lineH=80 > 67.584 → فائض=12.416 → fbo=43.968+6.208=50.176 →
    // 50.176+80+23.616 = 153.792 = 160 − 6.208 (D = −(2.5−2.112)/2 = −0.194em → −6.208px)
    expect(inkHeightOf(2, 32, 2.5, SANS_M)).toBeCloseTo(153.792, 3);
  });
});

// ── (2) 'normal' عبر المحرك الحقيقي ────────────────────────────────────────

describe("lineHeight:'normal' عبر المحرك — B02 §بنود-2 · B07 §بنود-3", () => {
  it("نَسخ @fs32: lineH=54.496 وخط الأساس الأول لا يتغير (34.208 بمطابقة حرفية ===) والخطوة 54.496", async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('سلام', { w: 300, h: 120 }, {
      fontSize: 32, lineHeight: 'normal', align: 'center', direction: 'rtl', autofit: false,
    }));
    expect(res.lines.length).toBe(1);
    // سطر واحد → heightPx = 1×lineH = 32×1.703 = 54.496 (امتداد hhea الكامل)
    expect(res.heightPx).toBeCloseTo(54.496, 3);
    // gap=0 → half-leading=0 بالضبط (lineH_normal = extentPx بالبت) → baseline =
    // ascPx = 1069/1000×32 = 34.208 — مطابقة حرفية === بلا إبسيلون (B07-D3/§بنود-3)
    // (تحقق البتّية: probe-IMPL3c — baselineY === 34.208 حرفياً)
    expect(res.lines[0]!.baselineY).toBe(34.208);
    // «لا يتغير»: نفس الدبوس الحارس للرقمي 1.6 (font-metrics.test.ts) — تحت
    // 'normal' لا يتحرك خط الأساس الأول إطلاقاً (ما يتحرك: الخطوة/heightPx/autofit)
    const numeric = unwrapOk(await engine.layout('سلام', { w: 300, h: 120 }, {
      fontSize: 32, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: false,
    }));
    expect(res.lines[0]!.baselineY).toBe(numeric.lines[0]!.baselineY); // 34.208 === 34.208
    // الخطوة بين الأسطر المتتالية = lineH_normal (baselineY[i+1]−baselineY[i])
    const multi = unwrapOk(await engine.layout('سلام أيها العالم الطويل جداً هنا', { w: 120, h: 400 }, {
      fontSize: 32, lineHeight: 'normal', align: 'start', direction: 'rtl', autofit: false,
    }));
    expect(multi.lines.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < multi.lines.length; i++) {
      expect(multi.lines[i]!.baselineY - multi.lines[i - 1]!.baselineY).toBeCloseTo(54.496, 3); // 32×1.703
    }
  });

  it("سنس @fs32: lineH=67.584 وخط الأساس الأول 43.968 بمطابقة حرفية (===) والخطوة 67.584", async () => {
    const shaper = await ShapingService.create(SANS);
    const engine = new TextLayoutEngine(shaper, SANS);
    const res = unwrapOk(await engine.layout('سلام', { w: 300, h: 150 }, {
      fontSize: 32, lineHeight: 'normal', align: 'center', direction: 'rtl', autofit: false,
    }));
    expect(res.lines.length).toBe(1);
    // 32×2.112 = 67.584 — امتداد hhea الكامل (1374+0+738=2112/1000)
    expect(res.heightPx).toBeCloseTo(67.584, 3);
    // gap=0 → half-leading=0 بالضبط → baseline = ascPx = 1374/1000×32 = 43.968 (===)
    expect(res.lines[0]!.baselineY).toBe(43.968);
    const multi = unwrapOk(await engine.layout('سلام أيها العالم الطويل جداً هنا', { w: 120, h: 400 }, {
      fontSize: 32, lineHeight: 'normal', align: 'start', direction: 'rtl', autofit: false,
    }));
    expect(multi.lines.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < multi.lines.length; i++) {
      expect(multi.lines[i]!.baselineY - multi.lines[i - 1]!.baselineY).toBeCloseTo(67.584, 3); // 32×2.112
    }
  });
});

// ── (3) الفيض الحبري المعلَن — إغلاق S4-013 (سطرا E05 §5 الجاهزان) ─────────

describe('الفيض الحبري المعلَن — إغلاق S4-013 (B01/B04 · E05 §5)', () => {
  it('S4-013: Sans fs32 LH1.6 في 300×51.2 — ملاءمة هندسية وفيض حبري 16.384px (E05 §5-1)', async () => {
    const shaper = await ShapingService.create(SANS);
    const engine = new TextLayoutEngine(shaper, SANS);
    // المسار الثابت عمداً (autofit:false) — بالحبري التصغيري تُصلَح البقعة (32→24)
    // فلا يُرصد العلم؛ هنا نرصد الإعلان الصادق على الحالة المنتِجة للعيب.
    const result = unwrapOk(await engine.layout('سلام', { w: 300, h: 51.2 }, {
      fontSize: 32, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: false,
    }));
    expect(result.lines.length).toBe(1); // سطر واحد — spill مستقل عن n (برهان B01 §1.1)
    expect(result.overflow).toBe(false); // heightPx=1×32×1.6=51.2 ≤ box.h — «يلائم» هندسياً (البقعة)
    expect(result.visualOverflow).toBe(true); // لكن الحبر ينزل تحت القاع — معلَن الآن (إغلاق S4-013)
    expect(result.inkBottomPx).toBeCloseTo(67.584, 3); // 43.968 (firstBase) + 23.616 (descPx)
    expect(result.inkBottomPx! - 51.2).toBeCloseTo(16.384, 3); // فيض قاع writable: 67.584−51.2
  });

  it('B04 §2: padding {4,4,4,4} على 300×59.2 — مستويا الفيض من حقل واحد (16.384/12.384)', async () => {
    const shaper = await ShapingService.create(SANS);
    const engine = new TextLayoutEngine(shaper, SANS);
    const result = unwrapOk(await engine.layout('سلام', { w: 300, h: 59.2 }, {
      fontSize: 32, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: false,
      padding: { top: 4, right: 4, bottom: 4, left: 4 },
    }));
    // wh = 59.2−(4+4) = 51.2 · ww = 300−8 = 292 — heightPx=51.2 ≤ wh (المساواة بالحدّ)
    expect(result.overflow).toBe(false);
    // inkBottomPx = 71.584 > pad.top+wh = 4+51.2 = 55.2 → فيض حبري معلَن
    expect(result.visualOverflow).toBe(true);
    // قاع الحبر من قمة الصندوق الكامل: pad.top(4) + 43.968 + 23.616 = 71.584
    expect(result.inkBottomPx).toBeCloseTo(71.584, 3);
    expect(result.inkBottomPx! - 55.2).toBeCloseTo(16.384, 3); // فيض قاع writable (S4-013 معمَّماً)
    // القصّ الفعلي وراء الصندوق الكامل — ما يزيله clip{300,59.2} (يُشتق من الحقل نفسه)
    expect(result.inkBottomPx! - 59.2).toBeCloseTo(12.384, 3);
  });
});

// ── (4) autofit الحبري تحت 'normal' ────────────────────────────────────────

describe("autofit الحبري تحت 'normal' — B02 §بنود-4 · B07 §بنود-4 · B04 §3", () => {
  it("'normal' يشد autofit أكثر من الرقمي 1.6 (lhEm أكبر) — مع ثابتة fits⇒¬flags", async () => {
    const shaper = await ShapingService.create(SANS);
    const engine = new TextLayoutEngine(shaper, SANS);
    // صندوق ضيق العرض (180) يجبر أسطراً متعددة حيث يفترق أثر المضاعف:
    // inkHeight@normal = n·2.112·sz (D=0) مقابل inkHeight@1.6 = n·1.6·sz+0.512·sz
    const numeric = unwrapOk(await engine.layout(LONG, { w: 180, h: 155 }, {
      fontSize: 30, minFontSize: 8, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: true,
    }));
    const normal = unwrapOk(await engine.layout(LONG, { w: 180, h: 155 }, {
      fontSize: 30, minFontSize: 8, lineHeight: 'normal', align: 'center', direction: 'rtl', autofit: true,
    }));
    // lineH أكبر (2.112 ضد 1.6) → الحد الأقصى الملائم أصغر حتماً (رتابة نزولاً)
    expect(normal.fontSize).toBeLessThan(numeric.fontSize);
    expect(normal.fontSize).toBeGreaterThanOrEqual(8); // داخل نطاق البحث [minFontSize..fontSize]
    // الثابتة (B04 §2/§5-3): بعد بحث ناجح (bestLines≠null) ⇒ overflow=false ∧
    // visualOverflow=false — بشرط الصيغة المغلقة نفسها في fits والإعلان (E06).
    // (visualOverflow اختيارية تُعلَن عند الصدق فقط — الغياب = false)
    expect(normal.overflow).toBe(false);
    expect(normal.visualOverflow ?? false).toBe(false);
    expect(normal.heightPx).toBeLessThanOrEqual(155 + 0.001); // الشرط الهندسي داخل fits
    expect(normal.inkBottomPx).toBeLessThanOrEqual(155 + 0.001); // الشرط الحبري (pad.top=0)
  });

  it('حدّية الحد الأقصى (fs+1 لا يلائم) + رتابة wh + حتمية البحث (لا تذبذب)', async () => {
    const shaper = await ShapingService.create(SANS);
    const engine = new TextLayoutEngine(shaper, SANS);
    const style = (sz: number, autofit: boolean) => ({
      fontSize: sz, minFontSize: 8, lineHeight: 'normal' as const, align: 'center' as const,
      direction: 'rtl' as const, autofit,
    });
    const r1 = unwrapOk(await engine.layout(LONG, { w: 180, h: 155 }, style(30, true)));
    // الحتمية: نداءان متطابقان → نفس الحجم (البحث حتمي — NFR-T4-001)
    const r2 = unwrapOk(await engine.layout(LONG, { w: 180, h: 155 }, style(30, true)));
    expect(r2.fontSize).toBe(r1.fontSize);
    // الحدّية (نتيجتان متتاليتان fs* وfs*+1): fits مغلقة نزولاً → fs* هو الأقصى —
    // الحجم المختار يلائم بالمسار الثابت...
    const atFs = unwrapOk(await engine.layout(LONG, { w: 180, h: 155 }, style(r1.fontSize, false)));
    expect(atFs.overflow).toBe(false);
    expect(atFs.visualOverflow ?? false).toBe(false);
    // ...والحجم التالي المتتالي لا يلائم (المسار الثابت يعلن الفائض بصدق)
    const atFs1 = unwrapOk(await engine.layout(LONG, { w: 180, h: 155 }, style(r1.fontSize + 1, false)));
    expect(atFs1.overflow || (atFs1.visualOverflow ?? false)).toBe(true);
    // رتابة fits في wh: شريط كتابي أطول لا يعطي حجماً أصغر أبداً
    const tall = unwrapOk(await engine.layout(LONG, { w: 180, h: 200 }, style(30, true)));
    expect(tall.fontSize).toBeGreaterThanOrEqual(r1.fontSize);
  });
});

// ── (5) empty/invalid — لا هندسة حبر لمدخل بلا تخطيط ────────────────────────

describe("empty/invalid — الحقلان غائبان هيكلياً (E05 §4 · B07 §بنود-1)", () => {
  it("'normal' مع نص فارغ → kind:'empty' بلا حبر؛ invalid كذلك (الحقلان undefined)", async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // العودة المبكرة قبل رفع المقاييس — لا تحميل خط لمدخل فارغ (B07-D1 حالة حدية 1)
    const empty = await engine.layout('', { w: 100, h: 100 }, { fontSize: 20, lineHeight: 'normal' });
    expect(empty.kind).toBe('empty');
    if (empty.kind === 'empty') {
      expect(empty.fontSize).toBe(20); // NEW-03-02: الحجم كما هو — لا autofit لمدخل فارغ
      // الغياب هيكلي: اتحاد LayoutOutcome لا يحمل حقول ok أصلاً (نمط tofu الغائب)
      expect('inkBottomPx' in empty).toBe(false);
      expect('visualOverflow' in empty).toBe(false);
    }
    // فراغات فقط = بلا حبر مرئي (سياسة PHASE 06) → empty كذلك
    const blank = await engine.layout('   ', { w: 100, h: 100 }, { fontSize: 20, lineHeight: 'normal' });
    expect(blank.kind).toBe('empty');
    // المدخل المرفوض لا يحمل هندسة حبر أيضاً (fontSize=0 → FONT_SIZE_NON_POSITIVE)
    const invalid = await engine.layout('سلام', { w: 100, h: 100 }, { fontSize: 0, lineHeight: 'normal' });
    expect(invalid.kind).toBe('invalid');
    if (invalid.kind === 'invalid') {
      expect(invalid.issues.some((i) => i.code === 'FONT_SIZE_NON_POSITIVE')).toBe(true);
      expect('inkBottomPx' in invalid).toBe(false);
      expect('visualOverflow' in invalid).toBe(false);
    }
  });
});

// ── (6) دبوس النسخة — توكيد واحد ───────────────────────────────────────────

describe('دبوس النسخة — توكيد واحد لا تكرار', () => {
  it("ENGINE_VERSION = 'stage4-1.5.0' (الدبوس الحرفي الحارس في font-metrics.test.ts)", () => {
    // هذه البطارية تعمل ضد مظلة هندسة الحبر والشريط الكتابي (stage4-1.5.0 —
    // F03/E05/E06)؛ دبوس النسخة الحرفي يُحدَّث في موضعه هناك — هنا توكيد عابر واحد.
    expect(ENGINE_VERSION).toBe('stage4-1.5.0');
  });
});
