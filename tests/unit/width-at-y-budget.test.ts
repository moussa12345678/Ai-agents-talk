// اختبارات وحدة ميزانية widthAtY على المضلعات الضخمة الحية — PHASE 21 · R3
// (tests/unit/width-at-y-budget.test.ts)
// ------------------------------------------------------------------------
// المهمة التعاقدية: **القياس الحي الذي يحسم** شرط المصدر bubbleShape.ts:339-341
// — «نقية حتمية بلا كاش (O(1) rect/ellipse · O(V) مضلع — الميزانية تقاس في
// بطارية R1؛ كاش wty يُؤجَّل ل21 مع glyph-cache إن لزم الأداء)». مرحلة 21 الآن:
// هذا الملف يقيس الميزانية على سلّم مضلعات دائرية منتظمة **حيّة** (V ∈ {64,
// 256, 512, 1024, 2048, 4096} — نفس نمط توليد POLY512 المرجعي في بطارية
// P20-R1: زاوية 2πk/V حول (200,150) بنصف قطر 120، فالمتسقة V=512 ≡ POLY512
// بالبت) ثم يعلّق القرار D10 الموثق بالقياس لا بالحدس.
//
// لماذا V>512 رغم سقف H04؟ سقف INSCRIBED_MAX_POLYGON_VERTICES=512 يحرس مسار
// inscribed (راستر D03) فقط؛ widthAtY نفسها بلا سقف رؤوس (عقد O(V)) فالميزانية
// تُوثَّق على السلم الكامل حتى 4096 — الخطية المقيسة هي أساس القرار.
//
// السقوف الكريمة مضادة للهشاشة (هدف التوثيق لا الصرامة الزمنية — تقاوم CI
// وآلة محمّلة): V≤512 ⇒ ≤50µs · V=1024 ⇒ ≤200µs · V=2048 ⇒ ≤800µs · V=4096
// ⇒ ≤3000µs لكل نداء. المتوقع الخطي: 512-gon قيس 0.003ms=3µs/نداء في P20-R1
// (و0.033ms على آلة أبطأ — كلاهما تحت 50µs بمراحل) ⇒ 4096-gon متوقع ~24µs
// (×8 خطية) أي هامش ~125× تحت سقفه. bandInterval على شريط ±20px بشبكة 8px ⇒
// n = max(2, ceil(40/8)) = 5 عينات ⇒ سقفه = 5× سقف widthAtY لنفس V.
//
// سلوك مقيس موثق مسبقاً (انحراف (2) المقفل في رأس بطارية P20-R1): إحداثية
// مضلع NaN تُصلح fin⇒0 ويستمر المسح (bubbleShape.ts:389-390) — لا «فاصل صفري
// عند مركز الصندوق» كما تقتضيه عبارة التكليف؛ العقد المحفوظ فعلاً هو «لا نشر
// NaN» (أطراف منتهية دوماً) — يُقفل هنا على 4096-gon بقيم مقيسة حرفية.
//
// الوحدة نقية 100% (Math فقط) فلا ShapingService ولا خطوط ولا WASM — بيئة
// node خالصة (نمط width-at-y.test.ts). صراعية-صفر: لا يلمس هذا الملف شيئاً
// غير نفسه؛ بطارية P20-R1 الدلالية تبقى مرجع الحقيقة الشكلية.
import { describe, expect, it } from 'vitest';
import { bandInterval, widthAtY } from '@shared/typesetting/bubbleShape';
import type { WritableInterval, WritableShape } from '@shared/typesetting/bubbleShape';

// ── الثوابت الهندسية (نفس مرجعيات P20-R1: BOX 400×240 · مركز (200,150) · r=120) ──
const BOX = { w: 400, h: 240 };
const CX = 200, CY = 150, R = 120;
const width = (iv: WritableInterval): number => iv.x1 - iv.x0;

/** مضلع دائري منتظم حي — نفس نمط POLY512 المرجعي حتمياً (زاوية 2πk/V). */
const regularGon = (V: number): WritableShape => ({
  kind: 'polygon',
  pts: Array.from({ length: V }, (_, k): readonly [number, number] => {
    const t = (k * 2 * Math.PI) / V;
    return [CX + R * Math.cos(t), CY + R * Math.sin(t)];
  }),
});

// ── شريط bandInterval: [CY−20, CY+20] بشبكة 8px ⇒ n = max(2, ceil(40/8)) = 5 ──
const BAND_TOP = CY - 20, BAND_BOTTOM = CY + 20, BAND_GRID = 8;
const BAND_SAMPLES = 5; // ⇒ سقف الشريط = 5 × سقف widthAtY لنفس V (موثق أدناه)
const ROUNDS = 5; // أفضل الجولات — الضجيج لا يزيد السرعة قط (نمط ط-١ المرجعي)

// جامعا القياسات (يملؤهما its السلّم بالترتيب؛ يقرؤهما it القرار D10 أخيراً —
// توكيداته حقيقية فوق القياسات المجمعة لا توكيدات شكلية).
const wtyMeasured: Array<{ V: number; usPerCall: number; ceilUs: number }> = [];
const bandMeasured: Array<{ V: number; usPerCall: number; ceilUs: number }> = [];

/** أفضل µs/نداء لwidthAtY عند y ثابت (المركز) — إحماء ثم أفضل ROUNDS جولات × M. */
const bestWtyUs = (shape: WritableShape, calls: number): number => {
  for (let i = 0; i < 16; i++) widthAtY(shape, CY, BOX); // إحماء JIT
  const avgs: number[] = [];
  for (let r = 0; r < ROUNDS; r++) {
    const t0 = performance.now();
    for (let i = 0; i < calls; i++) widthAtY(shape, CY, BOX);
    avgs.push(((performance.now() - t0) / calls) * 1000);
  }
  return Math.min(...avgs);
};

/** أفضل µs/نداء لbandInterval على الشريط ±20px/شبكة 8 — نفس بنية القياس. */
const bestBandUs = (shape: WritableShape, calls: number): number => {
  for (let i = 0; i < 16; i++) bandInterval(shape, BAND_TOP, BAND_BOTTOM, BOX, BAND_GRID);
  const avgs: number[] = [];
  for (let r = 0; r < ROUNDS; r++) {
    const t0 = performance.now();
    for (let i = 0; i < calls; i++) bandInterval(shape, BAND_TOP, BAND_BOTTOM, BOX, BAND_GRID);
    avgs.push(((performance.now() - t0) / calls) * 1000);
  }
  return Math.min(...avgs);
};

/** صحة الوتر عند المركز لكل V زوجي (قوى 2): رأس عند زاوية 0 وπ بالضبط ⇒
 *  تقاطعان عند [CX−R, CX+R] بهامش 1e-6 — V=512 ≡ POLY512 ⇒ {80,320}
 *  (تقاطع مع المقيسة الحية ج-٥ في بطارية P20-R1). */
const assertCenterChord = (gon: WritableShape): WritableInterval => {
  const iv = widthAtY(gon, CY, BOX);
  expect(Math.abs(iv.x0 - (CX - R))).toBeLessThanOrEqual(1e-6);
  expect(Math.abs(iv.x1 - (CX + R))).toBeLessThanOrEqual(1e-6);
  expect(Math.abs(width(iv) - 2 * R)).toBeLessThanOrEqual(2e-6);
  return iv;
};

// ══ البطارية ══════════════════════════════════════════════════════════════════
describe('widthAtY — ميزانية المضلعات الضخمة الحية والقرار D10 · PHASE 21 (R3)', () => {
  // ══ (س) سلّم المضلعات الحية — لكل V: صحة المركز + الميزانية المقيسة ════════
  it('س-١ (V=64): وتر المركز ≈[80,320] بهامش 1e-6 + ميزانية ≤50µs/نداء (M=2000 × 5 جولات)', () => {
    const gon = regularGon(64);
    const center = assertCenterChord(gon);
    const us = bestWtyUs(gon, 2000);
    wtyMeasured.push({ V: 64, usPerCall: us, ceilUs: 50 });
    console.log(`[P21-R3·قياس] V=64 المركز: ${JSON.stringify(center)} · [P21-R3·ميزانية] V=64: ${us.toFixed(3)}µs/نداء (السقف 50µs · M=2000)`);
    expect(us).toBeLessThanOrEqual(50);
  });

  it('س-٢ (V=256): وتر المركز ≈[80,320] بهامش 1e-6 + ميزانية ≤50µs/نداء (M=2000 × 5 جولات)', () => {
    const gon = regularGon(256);
    const center = assertCenterChord(gon);
    const us = bestWtyUs(gon, 2000);
    wtyMeasured.push({ V: 256, usPerCall: us, ceilUs: 50 });
    console.log(`[P21-R3·قياس] V=256 المركز: ${JSON.stringify(center)} · [P21-R3·ميزانية] V=256: ${us.toFixed(3)}µs/نداء (السقف 50µs · M=2000)`);
    expect(us).toBeLessThanOrEqual(50);
  });

  it('س-٣ (V=512): وتر المركز ≡ POLY512 المرجعي {80,320} + ميزانية ≤50µs/نداء (M=2000 × 5 جولات)', () => {
    const gon = regularGon(512);
    const center = assertCenterChord(gon);
    const us = bestWtyUs(gon, 2000);
    wtyMeasured.push({ V: 512, usPerCall: us, ceilUs: 50 });
    console.log(`[P21-R3·قياس] V=512 المركز: ${JSON.stringify(center)} · [P21-R3·ميزانية] V=512: ${us.toFixed(3)}µs/نداء (السقف 50µs · M=2000 — مرساة P20-R1: 3–33µs)`);
    expect(us).toBeLessThanOrEqual(50);
  });

  it('س-٤ (V=1024): وتر المركز ≈[80,320] بهامش 1e-6 + ميزانية ≤200µs/نداء (M=400 × 5 جولات)', () => {
    const gon = regularGon(1024);
    const center = assertCenterChord(gon);
    const us = bestWtyUs(gon, 400);
    wtyMeasured.push({ V: 1024, usPerCall: us, ceilUs: 200 });
    console.log(`[P21-R3·قياس] V=1024 المركز: ${JSON.stringify(center)} · [P21-R3·ميزانية] V=1024: ${us.toFixed(3)}µs/نداء (السقف 200µs · M=400)`);
    expect(us).toBeLessThanOrEqual(200);
  });

  it('س-٥ (V=2048): وتر المركز ≈[80,320] بهامش 1e-6 + ميزانية ≤800µs/نداء (M=100 × 5 جولات)', () => {
    const gon = regularGon(2048);
    const center = assertCenterChord(gon);
    const us = bestWtyUs(gon, 100);
    wtyMeasured.push({ V: 2048, usPerCall: us, ceilUs: 800 });
    console.log(`[P21-R3·قياس] V=2048 المركز: ${JSON.stringify(center)} · [P21-R3·ميزانية] V=2048: ${us.toFixed(3)}µs/نداء (السقف 800µs · M=100)`);
    expect(us).toBeLessThanOrEqual(800);
  });

  it('س-٦ (V=4096): وتر المركز ≈[80,320] بهامش 1e-6 + ميزانية ≤3000µs/نداء (M=40 × 5 جولات)', () => {
    const gon = regularGon(4096);
    const center = assertCenterChord(gon);
    const us = bestWtyUs(gon, 40);
    wtyMeasured.push({ V: 4096, usPerCall: us, ceilUs: 3000 });
    console.log(`[P21-R3·قياس] V=4096 المركز: ${JSON.stringify(center)} · [P21-R3·ميزانية] V=4096: ${us.toFixed(3)}µs/نداء (السقف 3000µs · M=40 — المتوقع الخطي ~24µs من مرساة 512)`);
    expect(us).toBeLessThanOrEqual(3000);
  });

  // ══ (ت) التوسع شبه الخطي — نسبة زمن 4096/512 بنطاق مضاد للهشاشة ═══════════
  it('ت-١: التوسع شبه الخطي — نسبة (V=4096 / V=512) ضمن [4, 16] (خطي نظري 8× · هامش ×2 لكل طرف)', () => {
    expect(wtyMeasured).toHaveLength(6); // السلّم مكتمل قبل قراءة النسبة
    const v512 = wtyMeasured.find((m) => m.V === 512);
    const v4096 = wtyMeasured.find((m) => m.V === 4096);
    expect(v512).toBeDefined();
    expect(v4096).toBeDefined();
    const t512 = v512!.usPerCall;
    const t4096 = v4096!.usPerCall;
    const ratio = t4096 / t512;
    console.log(`[P21-R3·توسع] V=512 → ${t512.toFixed(3)}µs · V=4096 → ${t4096.toFixed(3)}µs · النسبة ${ratio.toFixed(2)}× (النطاق المفروض [4, 16] · الخطي النظري 8×)`);
    expect(ratio).toBeGreaterThanOrEqual(4); // وثّاق نطاق لا مساواة — مقاومة ضجيج القياس
    expect(ratio).toBeLessThanOrEqual(16);
  });

  // ══ (ش) bandInterval على الضخم — صحة الشريط + ميزانيته ═════════════════════
  it('ش-١: صحة الشريط على السلّم (±20px/شبكة 8) — الفاصل يضيق عن المركز (~236.6 < 240) ومتداخل داخله', () => {
    for (const V of [64, 256, 512, 1024, 2048, 4096]) {
      const gon = regularGon(V);
      const center = widthAtY(gon, CY, BOX);
      const band = bandInterval(gon, BAND_TOP, BAND_BOTTOM, BOX, BAND_GRID);
      expect(width(band)).toBeLessThan(width(center)); // يضيق عن المركز (المغلق: 2√(120²−20²)≈236.63)
      expect(width(band)).toBeGreaterThan(230);        // وما يزال عرضاً ذا معنى
      expect(band.x0).toBeGreaterThan(center.x0);      // متداخل داخل وتر المركز
      expect(band.x1).toBeLessThan(center.x1);
      console.log(`[P21-R3·قياس] band V=${V}: ${JSON.stringify(band)} (المركز ${JSON.stringify(center)})`);
    }
    // رتابة تقلص النطاق على 512-gon (نمط هـ-٣ المرجعي): s أصغر ⇒ عرض أكبر أو مساوٍ
    const gon = regularGon(512);
    const widths = [40, 20, 8, 2].map((s) => width(bandInterval(gon, CY - s, CY + s, BOX, 4)));
    for (let i = 1; i < widths.length; i++) {
      expect(widths[i]!).toBeGreaterThanOrEqual(widths[i - 1]!);
    }
    console.log('[P21-R3·قياس] رتابة s→width (V=512):', JSON.stringify(widths));
  });

  it('ش-٢: ميزانية bandInterval على السلّم — سقف كريم = 5× سقف widthAtY (5 عينات/شريط)', () => {
    // [V, M, ceilUs] — M كسلّم widthAtY؛ السقف = BAND_SAMPLES × سقف V نفسه
    const rows: Array<[number, number, number]> = [
      [64, 2000, 250], [256, 2000, 250], [512, 2000, 250],
      [1024, 400, 1000], [2048, 100, 4000], [4096, 40, 15000],
    ];
    for (const [V, M, ceilUs] of rows) {
      const gon = regularGon(V);
      const us = bestBandUs(gon, M);
      bandMeasured.push({ V, usPerCall: us, ceilUs });
      console.log(`[P21-R3·ميزانية] band V=${V}: ${us.toFixed(3)}µs/نداء (السقف ${ceilUs}µs = ${BAND_SAMPLES}×سقف wty · M=${M})`);
      expect(us).toBeLessThanOrEqual(ceilUs);
    }
    expect(bandMeasured).toHaveLength(6);
  });

  // ══ (ح) حتمية القياس الوظيفي — لا حالة: مثيلان ونداءان ⇒ بالبت ═══════════
  it('ح-١: الحتمية — نفس V ونفس y في نداءين ومثيلين مستقلين ⇒ نفس الفاصل بالبت (نقاء بلا حالة)', () => {
    for (const V of [2048, 4096]) {
      for (const y of [CY, 170.5]) { // المركز + خط عام (لا رؤوس عليه)
        const a = regularGon(V);      // مثيل أول (توليد مستقل)
        const b = regularGon(V);      // مثيل ثانٍ — لا حالة مشتركة إطلاقاً
        const ivA = widthAtY(a, y, BOX);
        const ivB = widthAtY(b, y, BOX);
        const ivA2 = widthAtY(a, y, BOX); // نداء ثانٍ على المثيل نفسه
        expect(JSON.stringify(ivB)).toBe(JSON.stringify(ivA));
        expect(JSON.stringify(ivA2)).toBe(JSON.stringify(ivA));
      }
    }
    // الشريط كذلك: مثيلان مستقلان من 1024-gon ⇒ نفس فاصل النطاق بالبت
    expect(JSON.stringify(bandInterval(regularGon(1024), BAND_TOP, BAND_BOTTOM, BOX, BAND_GRID)))
      .toBe(JSON.stringify(bandInterval(regularGon(1024), BAND_TOP, BAND_BOTTOM, BOX, BAND_GRID)));
  });

  // ══ (ن) بوابات اللا-انتهاء على الضخم — لا نشر NaN إطلاقاً ═════════════════
  it('ن-١: 4096-gon بنقطة NaN واحدة — fin⇒0 والمسح يستمر (أطراف منتهية) · y=NaN ⇒ صفري عند bw/2', () => {
    // السلوك الفعلي كما يعالجه الملف (bubbleShape.ts:389-390، وانحراف (2) المقفل
    // في بطارية P20-R1): إحداثة الرأس NaN تُصلح إلى 0 ويستمر المسح — **ليس**
    // «فاصل صفري عند مركز الصندوق» كما تقتضيه عبارة التكليف؛ العقد المحفوظ
    // فعلاً هو «لا نشر NaN» (أطراف منتهية دوماً) وهو المقفول هنا بالقيم المقيسة.
    const pts: Array<readonly [number, number]> = Array.from(
      { length: 4096 },
      (_, k): readonly [number, number] => {
        const t = (k * 2 * Math.PI) / 4096;
        return [CX + R * Math.cos(t), CY + R * Math.sin(t)];
      },
    );
    pts[0] = [NaN, CY]; // الرأس الأيمن (CX+R, CY) يفسد ⇒ fin⇒ (0, CY)
    const bad: WritableShape = { kind: 'polygon', pts };
    const iv = widthAtY(bad, CY, BOX);
    console.log('[P21-R3·قياس] 4096-gon بنقطة NaN عند الرأس 0 (المسح عند المركز):', JSON.stringify(iv));
    expect(Number.isFinite(iv.x0)).toBe(true); // لا نشر NaN — العقد
    expect(Number.isFinite(iv.x1)).toBe(true);
    expect(iv.x0).toBe(0); // الرأس المُصلَح (0, CY) على خط المسح ⇒ تقاطع عند 0 بالضبط
    expect(iv.x1).toBeCloseTo(CX - R, 6); // التقاطع الآخر: الطرف الأيسر ≈ 80 (قياس مُوثق)
    // البوابة الصفرية الحقيقية للمسار النقي: y غير منتهٍ ⇒ صفري عند bw/2 (المصدر:363)
    expect(widthAtY(regularGon(4096), NaN, BOX)).toEqual({ x0: BOX.w / 2, x1: BOX.w / 2 });
  });

  // ══ (ق) القرار D10 — قلب المهمة: توثيق القياس وتعليق القرار ═══════════════
  it('القرار D10 — لا كاش wty: الميزانية ضمن الحدود بلا كاش', () => {
    // القرار المستحق من شرط المصدر bubbleShape.ts:339-341 («كاش wty يُؤجَّل ل21
    // مع glyph-cache إن لزم الأداء») يتقرر بهذا القياس الحي: إن وقعت كل مقيسات
    // widthAtY وbandInterval تحت سقوفها الكريمة بمراحل فشرط «إن لزم الأداء»
    // لم يلزم ⇒ **كاش wty غير لازم** — الوحدة تبقى نقية حتمية بلا كاش (O(1)
    // rect/ellipse · O(V) مضلع ضمن الميزانية). التوكيدات أدناه حقيقية فوق
    // القياسات المجمعة من (س) و(ش) — لا توكيدات شكلية.
    expect(wtyMeasured).toHaveLength(6);
    expect(bandMeasured).toHaveLength(6);
    for (const V of [64, 256, 512, 1024, 2048, 4096]) {
      expect(wtyMeasured.find((m) => m.V === V)).toBeDefined();
      expect(bandMeasured.find((m) => m.V === V)).toBeDefined();
    }
    for (const m of wtyMeasured) expect(m.usPerCall).toBeLessThanOrEqual(m.ceilUs);
    for (const m of bandMeasured) expect(m.usPerCall).toBeLessThanOrEqual(m.ceilUs);
    console.log('[P21-R3·قرار] جدول ميزانية widthAtY المقيس (µs/نداء · أفضل 5 جولات × M نداء):');
    for (const m of wtyMeasured) {
      console.log(`  V=${String(m.V).padStart(4)} · مقيس=${m.usPerCall.toFixed(3).padStart(9)}µs · السقف=${String(m.ceilUs).padStart(5)}µs`);
    }
    console.log('[P21-R3·قرار] جدول ميزانية bandInterval المقيس (شريط ±20px/شبكة 8 = 5 عينات):');
    for (const m of bandMeasured) {
      console.log(`  V=${String(m.V).padStart(4)} · مقيس=${m.usPerCall.toFixed(3).padStart(9)}µs · السقف=${String(m.ceilUs).padStart(5)}µs`);
    }
    const t512 = wtyMeasured.find((m) => m.V === 512)!.usPerCall;
    const t4096 = wtyMeasured.find((m) => m.V === 4096)!.usPerCall;
    console.log(`[P21-R3·قرار] نسبة التوسع 4096/512 = ${(t4096 / t512).toFixed(2)}× (النطاق المفروض [4, 16] · الخطي النظري 8×)`);
    // D10 — القرار المعلّق بالنص الحرفي (يُطبع في سجل كل تشغيل لتوثيق التقرير):
    console.log('[P21-R3·قرار] D10: كل مقيسات widthAtY وbandInterval تحت السقوف الكريمة بمراحل ⇒ «إن لزم الأداء» لم يلزم ⇒ كاش wty غير لازم — bubbleShape.ts يبقى نقياً حتمياً بلا كاش (O(1) rect/ellipse · O(V) مضلع ضمن الميزانية).');
  });
});

// ── القفل ─────────────────────────────────────────────────────────────────────
// العدد المقفل النهائي: 12 it — س(6) · ت(1) · ش(2) · ح(1) · ن(1) · ق(1). أي
// إضافة/حذف بعده قرار مرقّم في تقرير الهبوط. صراعية-صفر: ملف واحد جديد فقط —
// لا تعديل على bubbleShape.ts ولا على بطارية P20-R1 الدلالية.
