// هندسة padding — الشريط الكتابي — STAGE 04 · PHASE 12 (B03 §خطوة5 · إغلاق S4-007)
// ------------------------------------------------------------------------
// الدلالة المقررة (B03 §1): padding حشوة طباعية (inset) تُستهلك هندسياً في
// أربعة مواضع حصراً — اللف (ww) + خط الأساس الأول (pad.top) + المحاذاة
// (pad.left) + علم الفائض (wh/ww) — ولا تدخل: firstBaselineOffset (نقية)،
// heightPx (يبقى n×lineH بلا padding)، القصّ (الصندوق الكامل — B03 §2).
//   ww = box.w − (pad.left + pad.right)   ·   wh = box.h − (pad.top + pad.bottom)
//   baselineY(0) = pad.top + firstBaselineOffset(…) · x = pad.left + x′ (E03 §1-ب)
// كل قيمة عددية أدناه **مقيسة** على المحرك/الخط الحقيقي المودَع (بصمة sha256
// مثبتة font-metrics.test.ts) بمسباري phase12-reports/probe-g03(.b).ts وأعيد
// تحققها حرفياً على التنفيذ الحالي بمسبار phase12-reports/probe-IMPL3(.b).ts —
// لا قيمة مقدَّرة بالتخمين؛ سياسة القيم الحرفية P08-A07 قاعدة 2.
// بوابات F02 (PADDING_INVALID / PADDING_EXCEEDS_BOX عبر validatePaddingVsBox)
// مختبرة عبر الدالة وعبر layout() (الحارس الأخير — B03 §3-2).
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { validateStyleFields, validatePaddingVsBox } from '@shared/domain/validation';
import { ENGINE_VERSION } from '@shared/typesetting/model';
import { NASKH } from '../helpers/context';

const mk = async () => {
  const shaper = await ShapingService.create(NASKH);
  return { shaper, engine: new TextLayoutEngine(shaper, NASKH) };
};
const lay = (e: TextLayoutEngine, text: string, w: number, h: number, style: Record<string, unknown> = {}) =>
  e.layout(text, { w, h }, {
    fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, ...style,
  });

/** مثال E03 §2 المرجعي: box 300×80 + حشوة {top:4,right:6,bottom:4,left:10}
 *  → pad.left=10 · pad.right=6 · ww = 300−16 = 284 · wh = 80−8 = 72 */
const PAD = { top: 4, right: 6, bottom: 4, left: 10 };
/** الحشوة الصفرية الصريحة — هندتها مطابقة بالبت لغياب الحقل (E03 §3) */
const ZERO = { top: 0, right: 0, bottom: 0, left: 0 };

/** الكناري (أ): مطابقة JSON حرفية للنتيجة كاملة — cacheKey مستثنى عمداً:
 *  styleHash يميّز الغائب عن {0,0,0,0} بحكم التصميم منذ P05 (model.ts
 *  «padding ?? null») — تمييزه هو بند (ز)؛ الكناري هنا هندسي صرف. */
const snap = (r: ReturnType<typeof unwrapOk>) =>
  JSON.stringify({
    fontSize: r.fontSize, overflow: r.overflow, heightPx: r.heightPx, emergencyBreaks: r.emergencyBreaks ?? false,
    inkBottomPx: r.inkBottomPx, visualOverflow: r.visualOverflow ?? false,
    lines: r.lines.map((l) => ({
      text: l.text, start: l.logicalStart, width: l.width, baselineY: l.baselineY,
      segments: l.segments.map((s) => [s.x, s.width, s.dir]),
      glyphs: l.glyphs.map((g) => [g.x, g.y, g.gid, g.advance, g.absCluster]),
    })),
  });

describe('هندسة padding — الشريط الكتابي · PHASE 12 (B03 §خطوة5)', () => {
  // ══ (أ) هوية الصفر — الكناري الأهم: 3 نصوص × (غائب == أصفار صريحة) ════════

  it('أ-١: هوية الصفر — عربي خالص بمسار autofit: بلا padding == {0,0,0,0} (JSON حرفياً)', async () => {
    const { engine } = await mk();
    const t = 'هذا نص عربي طويل جداً لاختبار خاصية الملاءمة التلقائية داخل فقاعة حوار صغيرة نسبياً مقارنة بمحتوى النص الكامل.';
    // مسار autofit (البحث الثنائي يرى ww): يثبت أن الحشية الصفرية لا تحرك قرار تصغير
    const a = unwrapOk(await lay(engine, t, 180, 90, { fontSize: 30, align: 'center', autofit: true }));
    const b = unwrapOk(await lay(engine, t, 180, 90, { fontSize: 30, align: 'center', autofit: true, padding: ZERO }));
    // تعديل مسبب (لا تخفيف — دبوس حرفي كما كان): المسودة الأولية أرست 15؛ القياس
    // الفعلي على stage4-1.5.0 يعطي 14 لأن fits الحبري (P12-B01/B04 — إغلاق S4-013)
    // يرفض fs=15: 4 أسطر → inkHeightOf(4,15,1.5,نسخ)=93.045 > wh=90+0.001 بينما
    // heightPx=90≤90.001 وحده (كان يمر بالشرط الرأسي فقط قبل الحبر). عند fs=14:
    // ink=86.842 ≤ 90.001 فيُقبل — والبحث الثنائي يستقر عليه.
    expect(a.fontSize).toBe(14);
    expect(a.lines.length).toBeGreaterThan(0); // غير فارغة — الكناري غير عديم الأنياب
    expect(snap(b)).toBe(snap(a)); // مطابقة JSON حرفية: كل الأسطر/الغليفات/المقاطع
  });

  it('أ-٢: هوية الصفر — نص مختلط الاتجاهات (bidi): بلا padding == أصفار صريحة (JSON حرفياً)', async () => {
    const { engine } = await mk();
    const t = 'الصفحة ٣٤ تحتوي نصاً مع كلمة hello وأرقام 45';
    const a = unwrapOk(await lay(engine, t, 140, 200, { fontSize: 18, align: 'center' }));
    const b = unwrapOk(await lay(engine, t, 140, 200, { fontSize: 18, align: 'center', padding: ZERO }));
    // مسار الـruns المختلط مُمارَس فعلاً: مقاطع ltr حقيقية داخل أسطر rtl
    expect(a.lines.some((l) => l.segments.some((s) => s.dir === 'ltr'))).toBe(true);
    expect(snap(b)).toBe(snap(a));
  });

  it('أ-٣: هوية الصفر — متعدد الفقرات (\\n\\n): بلا padding == أصفار صريحة (JSON حرفياً)', async () => {
    const { engine } = await mk();
    const t = 'سطر أول هنا\nفقرة ثانية أطول قليلاً\n\nالفقرة الأخيرة';
    const a = unwrapOk(await lay(engine, t, 140, 200, { fontSize: 16, align: 'end' }));
    const b = unwrapOk(await lay(engine, t, 140, 200, { fontSize: 16, align: 'end', padding: ZERO }));
    // فقرة وسطى فارغة (تثبيت M3 — سطر '' محفوظ): مسار الفواصل الإلزامية مُمارَس
    expect(a.lines.some((l) => l.text === '')).toBe(true);
    expect(snap(b)).toBe(snap(a));
  });

  // ══ (ب) عرض اللف: الشريط ww هو ما يُلف عليه — لا box.w ═════════════════════

  it('ب-١: «سلام عليكم» (81px) يلائم box.w=100 ولا يلائم ww=80 → سطران', async () => {
    const { engine } = await mk();
    // عرض «سلام عليكم» @fs20 = 81 بالضبط (مقيس — مثبّت line-break.test.ts:39)
    // و«سلام»=35 · «عليكم»=42 (letter-spacing.test.ts — مقيس)
    const flat = unwrapOk(await lay(engine, 'سلام عليكم', 100, 80));
    expect(flat.lines.length).toBe(1); // 81 ≤ 100.001 → سطر واحد
    expect(flat.overflow).toBe(false); // height 1×30=30 ≤ 80
    const pad = unwrapOk(await lay(engine, 'سلام عليكم', 100, 80, { padding: { top: 0, right: 10, bottom: 0, left: 10 } }));
    // ww = 100 − (10+10) = 80 < 81 → يلتف؛ كلٌّ من السطرين يلائم: 35، 42 ≤ 80
    expect(pad.lines.length).toBe(2);
    expect(pad.lines.map((l) => l.text)).toEqual(['سلام', 'عليكم']);
    expect(pad.lines[0]!.width).toBeCloseTo(35, 1);
    expect(pad.lines[1]!.width).toBeCloseTo(42, 1);
    expect(pad.overflow).toBe(false); // height 2×30=60 ≤ wh=80 — الفرق في اللف لا الفيض
  });

  it('ب-٢: الرتابة — عدد الأسطر مع padding ≥ بلا padding (الحزام يضيّق الشريط فقط)', async () => {
    const { engine } = await mk();
    // [نص، fs، box.w، عدد الأسطر بلا padding]: المرجع مثبّت في line-break.test.ts
    const cases: [string, number, number, number][] = [
      ['سلام عليكم', 20, 100, 1], // 1 → 2 مع ww=80 (الحالة الحادة أعلاه)
      ['كلمة أولى كلمة ثانية كلمة رابعة', 16, 140, 2], // RG line-break — ww=120: 2 (فائض السعة يمتص الحزام)
      ['مرحبا يا صديقي، كيف حالك', 20, 116, 3], // K line-break — ww=96: 3 (مقيس)
    ];
    for (const [t, fs, w, nopadCount] of cases) {
      const a = unwrapOk(await lay(engine, t, w, 400, { fontSize: fs }));
      expect(a.lines.length, JSON.stringify(t)).toBe(nopadCount); // مرساة السلوك القائم
      const b = unwrapOk(await lay(engine, t, w, 400, { fontSize: fs, padding: { top: 0, right: 10, bottom: 0, left: 10 } }));
      expect(b.lines.length, JSON.stringify(t)).toBeGreaterThanOrEqual(a.lines.length); // ww = w−20
    }
  });

  it('ب-٣: autofit يرى الشريط — {4,4,4,4} على 180×90: الحجم 13 ≤ 15 (بلا padding)', async () => {
    const { engine } = await mk();
    const t = 'هذا نص عربي طويل جداً لاختبار خاصية الملاءمة التلقائية داخل فقاعة حوار صغيرة نسبياً مقارنة بمحتوى النص الكامل.';
    // الشريط 172×82 ≡ صندوق 172×82 بلا حشوة (B03 §1) — استقر البحث الثنائي (مع
    // fits الحبري) على 13؛ نثبّت العلاقة الرتيبة والحد الأدنى والحرفية معاً:
    const f0 = unwrapOk(await lay(engine, t, 180, 90, { fontSize: 30, align: 'center', autofit: true }));
    const f1 = unwrapOk(await lay(engine, t, 180, 90, { fontSize: 30, align: 'center', autofit: true, padding: { top: 4, right: 4, bottom: 4, left: 4 } }));
    expect(f1.fontSize).toBeLessThanOrEqual(f0.fontSize); // العلاقة الرتيبة
    expect(f1.fontSize).toBe(13); // مشتق قياسياً: البحث الثنائي يستقر على 13 عند 172×82
    expect(f1.fontSize).toBeGreaterThanOrEqual(8); // الحضيض minFontSize
    expect(f1.overflow).toBe(false); // 4 أسطر × 13×1.5 = 78 ≤ wh=82 — مقيس
  });

  // ══ (ج) خط الأساس الأول: يقاس داخل الصندوق الكتابي (pad.top + fbo) ═════════

  it('ج-١: خط الأساس الأول = pad.top + 34.208 → 38.208 عند pad.top=4 (fs32·LH1.6·hhea)', async () => {
    const { engine } = await mk();
    // hhea نسخ (font-metrics.test.ts): asc=1069، desc=−634، upem=1000 →
    // ascPx = 1069/1000×32 = 34.208 · descPx = 634/1000×32 = 20.288 · lineH = 32×1.6 = 51.2
    // نصف الفائض = (51.2−34.208−20.288)/2 = −1.648 < 0 → تحوّط → fbo = 34.208
    // (القيمة الحارسة — font-metrics.test.ts) — «سلام»@fs32 = 57px ≤ ww=284: سطر واحد
    const flat = unwrapOk(await lay(engine, 'سلام', 300, 80, { fontSize: 32, minFontSize: 12, lineHeight: 1.6 }));
    expect(flat.lines.length).toBe(1);
    expect(flat.lines[0]!.baselineY).toBeCloseTo(34.208, 3); // الهوية: pad.top=0
    const pad = unwrapOk(await lay(engine, 'سلام', 300, 80, { fontSize: 32, minFontSize: 12, lineHeight: 1.6, padding: PAD }));
    expect(pad.lines[0]!.baselineY).toBeCloseTo(38.208, 3); // 4 + 34.208 (B03 §1-ب)
    expect(pad.lines[0]!.baselineY - flat.lines[0]!.baselineY).toBeCloseTo(4, 6); // الإزاحة = pad.top بالضبط
  });

  it('ج-٢: ترقّم الأسطر مع pad.top=4: 38.208 ثم 89.408 (خطوة 51.2) — وheightPx بلا padding', async () => {
    const { engine } = await mk();
    // «سلام أيها العالم الطويل جداً هنا» @fs32 في ww=284 → سطران مقيسان [257، 83]
    const r = unwrapOk(await lay(engine, 'سلام أيها العالم الطويل جداً هنا', 300, 120, {
      fontSize: 32, minFontSize: 12, lineHeight: 1.6, padding: PAD,
    }));
    expect(r.lines.length).toBe(2);
    expect(r.lines[0]!.width).toBeCloseTo(257, 1); // مقيس عند ww=284
    expect(r.lines[1]!.width).toBeCloseTo(83, 1);
    expect(r.heightPx).toBeCloseTo(102.4, 3); // 2×51.2 — heightPx يبقى بلا padding (B03 §1)
    expect(r.overflow).toBe(false); // 102.4 ≤ wh = 120−8 = 112
    expect(r.lines[0]!.baselineY).toBeCloseTo(38.208, 3); // pad.top + fbo
    expect(r.lines[1]!.baselineY).toBeCloseTo(89.408, 3); // 38.208 + lineH
    for (let i = 0; i < r.lines.length; i++) {
      expect(r.lines[i]!.baselineY).toBeCloseTo(38.208 + i * 51.2, 3); // baselineY(i) = pad.top + fbo + i×lineH
    }
  });

  // ══ (د) جدول المحاذاة — direction × align × padding (صيغ B03 §1-ج / خلايا E03 §2) ══

  it('د-١: padding=0 (خلايا E03 1/2/3/5/6/7) — الصيغ القديمة حرفياً بالبت', async () => {
    const { engine } = await mk();
    const w = 300;
    // «سلام عليكم» @fs20: سطر واحد width=81 بالضبط (مقيس — لا لف في 300)
    const cells: [string, string, (lw: number) => number, string][] = [
      ['rtl', 'start', (lw) => w - lw, 'خلية 1: x = box.w − lw = 219'],
      ['rtl', 'center', (lw) => (w - lw) / 2, 'خلية 2: (300−81)/2 = 109.5'],
      ['rtl', 'end', () => 0, 'خلية 3: x = 0'],
      ['ltr', 'start', () => 0, 'خلية 5: x = 0'],
      ['ltr', 'center', (lw) => (w - lw) / 2, 'خلية 6: 109.5'],
      ['ltr', 'end', (lw) => w - lw, 'خلية 7: x = box.w − lw = 219'],
    ];
    for (const [dir, align, expected, label] of cells) {
      const r = unwrapOk(await lay(engine, 'سلام عليكم', w, 80, { direction: dir, align }));
      const line = r.lines[0]!;
      expect(line.width, label).toBe(81); // مقيس — يقفل صيغ الجدول على قيمة معروفة
      // toBe = Object.is — مستوى البت (برهان الهوية E03 §3: طرح/جمع الأصفار تام)
      expect(line.segments[0]!.x, label).toBe(expected(line.width));
    }
  });

  it('د-٢: padding={4,6,4,10} (خلايا E03 9/10/11/13/14/15) — صيغ B03 §1(ج)', async () => {
    const { engine } = await mk();
    const L = 10, R = 6, WW = 300 - (L + R); // pad.left=10 · pad.right=6 · ww=284
    const cells: [string, string, (lw: number) => number, string][] = [
      ['rtl', 'start', (lw) => 300 - R - lw, 'خلية 9: box.w − pad.right − lw = 294−81 = 213'],
      ['rtl', 'center', (lw) => L + (WW - lw) / 2, 'خلية 10: 10 + (284−81)/2 = 111.5'],
      ['rtl', 'end', () => L, 'خلية 11: x = pad.left = 10'],
      ['ltr', 'start', () => L, 'خلية 13: x = pad.left = 10'],
      ['ltr', 'center', (lw) => L + (WW - lw) / 2, 'خلية 14: 111.5 (متماثلة اتجاهياً)'],
      ['ltr', 'end', (lw) => 300 - R - lw, 'خلية 15: 294−81 = 213'],
    ];
    for (const [dir, align, expected, label] of cells) {
      const r = unwrapOk(await lay(engine, 'سلام عليكم', 300, 80, { direction: dir, align, padding: PAD }));
      const line = r.lines[0]!;
      expect(line.width, label).toBe(81); // نفس القياس — اللف لا يتغير (81 ≤ ww=284)
      expect(line.segments[0]!.x, label).toBe(expected(line.width)); // x = pad.left + x′ (E03 §1-ب)
    }
  });

  // ══ (هـ) الفيض المنطقي RTL محفوظ عبر حزام الحشية (P23/PL3-094) ═════════════

  it('هـ: فيض RTL يخترق حزام اليسار — «٥»×20 (غراء LB25): x=−86 سالب وoverflow=true بلا طوارئ', async () => {
    const { engine } = await mk();
    // «٥»×20 @fs20 = 180 بالضبط (خانة ٥ = 9px — مقيس): رقم واحد بغراء LB25 →
    // لا كسر رخو ولا طوارئ (NUMERIC_GLUE يمنع شطر الرقم) → فيض صادق معلَن
    // بلا تضحية عنقود
    const r = unwrapOk(await lay(engine, '٥'.repeat(20), 100, 80, { padding: { top: 0, right: 6, bottom: 0, left: 10 } }));
    const line = r.lines[0]!;
    expect(r.lines.length).toBe(1); // جزء مفرد غير قابل للشطر — يبقى سطراً واحداً
    expect(line.width).toBe(180); // مقيس
    expect(r.heightPx).toBe(30); // 1×20×1.5 — الفيض ليس رأسياً
    expect(r.overflow).toBe(true); // 180 > ww = 100−(10+6) = 84 — فيض عرضي صرف
    expect(line.segments[0]!.x).toBe(-86); // box.w − pad.right − lw = 100−6−180 — سالب: يخترق حزام اليسار (0..10)
    expect(Math.min(...line.glyphs.map((g) => g.x))).toBeLessThan(0); // minX سالب عبر pad.left
    expect(line.segments[0]!.x + line.width).toBeCloseTo(94, 6); // الحافة اليمنى = box.w − pad.right (start RTL)
    expect(r.emergencyBreaks ?? false).toBe(false); // لا كلمة ضُحّيت — الفيض منطقي صادق
  });

  // ══ (و) البوابات — رمزان مصنّفان (F02 §2.6/§2.7) عبر الدالة وعبر layout() ═══

  it('و-١: padding غير كائن → PADDING_INVALID — البوابة وlayout() (kind:"invalid")', async () => {
    const { engine } = await mk();
    const ok = { fontFamily: 'Noto Naskh Arabic', fontSize: 18, minFontSize: 10, lineHeight: 1.6 };
    expect(validateStyleFields({ ...ok, padding: 5 })).toEqual([{ code: 'PADDING_INVALID', field: 'padding' }]);
    // عبر المحرك (الحارس الأخير — B03 §3-2): مدخل غير موثوق كما يصل من صف DB خام
    const r = await lay(engine, 'سلام', 100, 60, { padding: 5 });
    expect(r.kind).toBe('invalid');
    if (r.kind === 'invalid') {
      expect(r.issues.some((i) => i.code === 'PADDING_INVALID' && i.field === 'padding')).toBe(true);
    }
  });

  it('و-٢: {left:50,right:60} على box.w=100 → PADDING_EXCEEDS_BOX — البوابة وlayout() (kind:"invalid")', async () => {
    const { engine } = await mk();
    // 50+60 = 110 ≥ 100 (عتبة >= — B03 §3-2: ww=0 بالضبط لا سطر يلائمه أبداً)
    const exceeds = { top: 0, right: 60, bottom: 0, left: 50 };
    expect(validatePaddingVsBox({ w: 100, h: 60 }, { padding: exceeds }))
      .toEqual([{ code: 'PADDING_EXCEEDS_BOX', field: 'padding' }]);
    const r = await lay(engine, 'سلام', 100, 60, { padding: exceeds });
    expect(r.kind).toBe('invalid');
    if (r.kind === 'invalid') {
      expect(r.issues.some((i) => i.code === 'PADDING_EXCEEDS_BOX' && i.field === 'padding')).toBe(true);
    }
  });

  // ══ (ز) styleHash يميز — دخل المفتاح منذ P05 (نمط letter-spacing.test.ts) ═══

  it('ز: styleHash يميز padding {4,4,4,4} عن الغائب (model.ts «padding ?? null»)', async () => {
    const { engine } = await mk();
    const a = unwrapOk(await lay(engine, 'سلام', 300, 80, { align: 'center' })).cacheKey!;
    const b = unwrapOk(await lay(engine, 'سلام', 300, 80, { align: 'center', padding: { top: 4, right: 4, bottom: 4, left: 4 } })).cacheKey!;
    expect(b.styleHash).not.toBe(a.styleHash); // مقيس: b6364abd ≠ 264305c5
    expect(b.engineVersion).toBe(a.engineVersion); // نفس المحرك — الفاصل التعاقدي للمفتاح
  });

  // ══ (ح) دبوس الإصدار — ترقية هندسة padding (B03 §5: 1.3.0 → 1.4.0) ═════════

  it('ح: دبوس الإصدار — ENGINE_VERSION = stage4-1.6.0 وcacheKey يحمله (إعادة قفل P20/ADR-0022)', async () => {
    const { engine } = await mk();
    expect(ENGINE_VERSION).toBe('stage4-1.6.0'); // نمط line-break.test.ts — مسار widthAtY
    const r = unwrapOk(await lay(engine, 'سلام', 100, 60));
    expect(r.cacheKey?.engineVersion).toBe(ENGINE_VERSION);
  });
});

  // ══ (ط) P13 — المساواة الحدية ww=0/wh=0 عبر مسار المحرك (H01 و-٣ · F01) ═════
  // القاتل المعتمد لطفرة validation.ts:278 «l+r>=w → l+r>w»: الحدّية نفسها
  // (المجاميع = الأبعاد بالضبط — لا أكبر) يجب أن تشتعل PADDING_EXCEEDS_BOX
  // وتعود kind:'invalid' — إسقاط المساواة = بوابة مفتوحة لحشية inscribed
  // المنهارة (C07 §1.3: المجاميع=الأبعاد بلا أي هامش — بالبت في IEEE-754).

  it('ط-١: المساواة الأفقية الحدية — left+right === w بالضبط ⇒ invalid/PADDING_EXCEEDS_BOX (و-٣)', async () => {
    const { engine } = await mk();
    const r = await engine.layout('سلام', { w: 100, h: 60 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
      padding: { top: 0, right: 50, bottom: 0, left: 50 }, // 50+50 === 100 — لا أكبر
    });
    expect(r.kind).toBe('invalid');
    if (r.kind === 'invalid') {
      expect(r.issues.map((i) => i.code)).toContain('PADDING_EXCEEDS_BOX');
    }
  });

  it('ط-٢: المساواة الرأسية الحدية — top+bottom === h بالضبط ⇒ invalid/PADDING_EXCEEDS_BOX (و-٣)', async () => {
    const { engine } = await mk();
    const r = await engine.layout('سلام', { w: 100, h: 60 }, {
      fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false,
      padding: { top: 30, right: 0, bottom: 30, left: 0 }, // 30+30 === 60 — لا أكبر
    });
    expect(r.kind).toBe('invalid');
    if (r.kind === 'invalid') {
      expect(r.issues.map((i) => i.code)).toContain('PADDING_EXCEEDS_BOX');
    }
  });
