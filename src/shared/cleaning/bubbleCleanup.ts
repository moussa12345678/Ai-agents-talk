// عقد تنظيف الفقاعات — STAGE 05 · PHASE 11 (FR-T5-002 · التحكيمات المركزية 11-1..11-17)
// الطبقة النقية لعقد محرك تنظيف الفقاعات: الحدود المجمدة + مُقدِّر مستوى الجوف
// (ملاءمة مربعات الصغرى برفض الشواذ على مرحلتين — نسخ حرفي لأعداديات P10) +
// عدّاد كتل الحبر الصغيرة (وسم النقش — 11-5) + مدقق المدخلات النقي.
// قانون الطور (مرآة textRemoval.ts/traditional.ts): أنواع وتحقق نقيان حصراً —
// لا sharp ولا node: ولا شبكة ولا أي استيراد من العملية الرئيسية؛ المحرك
// (main/services/cleaning/bubbleCleanup.ts) يستهلك هذا العقد ولا يعيد تعريفه.
// النقاء يُصرَّف تحت كلا tsconfig (main + renderer) — كل الأرقام والحواصل هنا
// حتمية بتّياً (IEEE-754، لا عشوائية ولا حالة ولا ساعة).
//
// خريطة المسار (التحكيم 11-1: تنظيف جوف الفقاعة مع حفظ الحدود والذيل والتظليل —
// أبداً ليس تسطيحاً بمستطيل أبيض): الجوف = المنطقة مقصوصة بحارس الحدود
// (borderGuardPx تآكل — 11-3، يبنيه المحرك)؛ يُلاءم مستوى المربعات الصغرى لكل
// قناة (c = α + βx + γy) على كل بكسلات الجوف (11-4 — رفض الشواذ على مرحلتين
// يُسقط أقلية النص)؛ الحبر = انحراف تشيبيشيف لكل قناة عن المستوى > inkTau
// (11-14 — أبداً luma)؛ التصنيف على إعادة ملاءمة S = الجوف∖(الحبرالمتمدد)
// (11-4/11-6): مدى ≤ flatSpanTau مع بقايا ≤ gradientResTau ⇒ «مسطحة»؛ مدى أكبر
// مع بقايا ≤ العتبة ⇒ «متدرجة»؛ ما عدا ذلك أو نقش (11-5) ⇒ «غير موثوقة» ⇒
// المسار needs-cloud (لا تخمين تقليدي أبداً — النقش ساحة السحابة حصراً).

// ---- الإصدار ----

/** إصدار عقد محرك تنظيف الفقاعات — يُرفَق بالمصنوعات (providerMeta) لضبط الترحيل. */
export const BUBBLE_CLEANUP_ENGINE_VERSION = 1;

// ---- المسار ----

/**
 * مسار تنظيف الفقاعة لكل منطقة:
 * - 'flat-fill': جوف مسطح ⇒ تعبئة صلبة بوسيط عينات S (11-9، صفر شبكة).
 * - 'gradient-fill': جوف متدرج خطياً ⇒ تعبئة تدرج (11-7، صفر شبكة).
 * - 'needs-cloud': الجوف غير موثوق للمسار التقليدي (نقش/نسيج/انحناء) ⇒ تُرفض
 *   المهمة (BUBBLE_CLEANUP_NEEDS_CLOUD:<reason>) — قرار المستخدم هو الترقية للسحابة.
 * - 'cloud-dispatch': طلب صريح بالطريقة السحابية ⇒ إرسال عبر منسّق الترميم.
 */
export type BubbleCleanupRoute = 'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch';

// ---- الحدود المجمدة — تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد ----
/**
 * حدود محرك تنظيف الفقاعات (التحكيمات 11-1..11-17):
 * - borderGuardPx (11-3): حارس الحدود — تآكل قناع المنطقة (stampPolygon ثم
 *   morphBox(px, erode)) قبل أي قياس؛ حدّ الفرشاة 3-4 بكسل متمركز ⇒ حافته
 *   الداخلية ~2 بكسل + تنعيم ≤2 ⇒ 4 تُبقي الحدود والذيل خارج الجوف المقاس.
 *   يُطبَّق على كل الأشكال سواسية (11-13: الأنواع الثمانية عبر خط واحد — لا
 *   تآكل إضافي لمناطق الفكر هنا).
 * - inkTau (11-14/10-5): عتبة كشف الحبر داخل الجوف ضد تنبؤ المستوى — بقايا
 *   تشيبيشيف لكل قناة، صارمة (> لا ≥)؛ أبداً luma مجردة (قانون 10-5 المجمد).
 * - inkDilatePx (11-3): تمدد قناع الحبر قبل التقاطع مع الجوف (fill ⊆ zone
 *   حرفياً — قانون الترتيب: التمدد لا يعبر حدود الجوف أبداً).
 * - smallBlobMaxDim (11-5): كتلة حبر «صغيرة» ⇔ عرض صندوقها وارتفاعه ≤ 8 بكسل
 *   (حروف النص/النقش النقطي) — بدائية وسم النقش.
 * - textureBlobMinCount (11-5): عدد الكتل الصغيرة ≥ 12 داخل الحبر ⇒ نقش/
 *   سكرينتون ⇒ needs-cloud (reason 'interior-texture') — في نمطي التعبئة معاً؛
 *   المسار التقليدي لا يحاول حفظ النقش إطلاقاً (عقيدة P10: النقش ساحة السحابة).
 * - flatSpanTau / gradientResTau (11-6): عتبتا التصنيف على إعادة الملاءمة —
 *   مدى المستوى عبر زوايا مدى العينات، ومتوسط بقايا تشيبيشيف.
 * - outlierTau (11-4): عتبة رفض الشواذ على المرحلة الأولى (بقايا تشيبيشيف لكل
 *   عينة) — مرآة ringPx-less لتحكيم 10-1: ملاءمة كل بكسلات الجوف (لا حلقة)
 *   ورفض الشواذ يُسقط أقلية النص حتمياً.
 * - maxRejectFrac / minSamples (11-4): بوابات موثوقية الملاءمة (نسبة مرفوضة
 *   وأدنى ناجين) — خرقهما ⇒ kind='unreliable' ⇒ مسار needs-cloud.
 * - interiorStdTau / interiorResidualTau (11-5): حراسة بنية الجوف (دفاع بالعمق
 *   في النمطين): مسار flat يطلب انحرافاً معيارياً سكانياً لكل قناة على عينات S
 *   ≤ interiorStdTau، ومسار gradient يطلب متوسط بقايا تشيبيشيف ضد المستوى
 *   ≤ interiorResidualTau — خرقهما ⇒ needs-cloud (reason 'interior-structured').
 * - residualTol / gradientResidualMaxFrac (مرآة P10): سماحيات مقارنة لاستهلاك
 *   حصائل المحرك (المحرك نفسه لا يتفرع عليهما؛ موثقتان هنا مصدراً حقيقة واحدة
 *   للمحرك وحصائل الاختبار معاً).
 * - maxSide: أكبر ضلع صورة (مرآة geometry.MAX_IMAGE_SIDE_PX / استيراد 12000).
 */
export const BUBBLE_CLEANUP_BOUNDS = {
  borderGuardPx: 4,
  inkTau: 32,
  inkDilatePx: 1,
  smallBlobMaxDim: 8,
  textureBlobMinCount: 12,
  flatSpanTau: 4,
  gradientResTau: 4,
  outlierTau: 48,
  maxRejectFrac: 0.4,
  minSamples: 16,
  interiorStdTau: 10,
  interiorResidualTau: 8,
  residualTol: 8,
  gradientResidualMaxFrac: 0.005,
  maxSide: 12000,
} as const;

// ---- مُقدِّر مستوى الجوف (نقي — لا يعرف الصور ولا الأقنعة) ----

/** عينة جوف واحدة: موضع بكسل صحيح + قنوات RGB الخام عند ذلك البكسل (مرآة RingSample). */
export interface BubblePlaneSample {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
}

/** كتلة معاملات المستوى لكل قناة بالصيغة c = α + βx + γy (بإحداثيات بكسل خام). */
export interface InteriorPlaneCoefficients {
  alpha: readonly [number, number, number];
  beta: readonly [number, number, number];
  gamma: readonly [number, number, number];
}

/**
 * نتيجة ملاءمة مستوى الجوف (11-4/11-6):
 * - kind: التصنيف؛ 'unreliable' ⇒ المسار needs-cloud (المعاملات/البقايا تشخيصية).
 * - coefficients: معاملات المرحلة الثانية عند التصنيف، أو التشخيصية عند الرفض —
 *   α يُنقل من الصيغة الممركزة الداخلية (انظر leastSquaresPlane أدناه).
 * - span: مدى قيم المستوى عبر زوايا المدى المكاني لعينات الملاءمة (أقصى قناة) —
 *   مرجع عتبة flatSpanTau؛ 0 لصفر عينات.
 * - residual: متوسط بقايا تشيبيشيف (أقصى قناة |فعلي − متنقأ|) على عينات الملاءمة —
 *   نفس مقياس عتبتي outlierTau (رفض الشواذ) وgradientResTau (التصنيف).
 * - rejectedFrac: نسبة عينات المرحلة الأولى المرفوضة (بقايا > outlierTau).
 * - sampleCount: عدد العينات التي وُلِّدت عليها المعاملات المُبلَّغة (الناجون عند
 *   النجاح؛ كل العينات عند المسارات المبكرة).
 */
export interface InteriorPlane {
  kind: 'flat' | 'gradient' | 'unreliable';
  coefficients: InteriorPlaneCoefficients;
  span: number;
  residual: number;
  rejectedFrac: number;
  sampleCount: number;
}

// ---- مساعدات نقية داخلية (لا تُصدَّر — عقد الوحدة الأعلى مغلق) ----

/** كتلة معاملات قابلة للتغيير داخلياً (النتيجة النهائية تُجمَّد readonly). */
interface PlaneCoefficients {
  alpha: [number, number, number];
  beta: [number, number, number];
  gamma: [number, number, number];
}

/** مرآة ID_RE المجمد في validation.ts — محارف المعرفات [\w:.-] بطول 1..128. */
const ID_SEGMENT_RE = /^[\w:.-]{1,128}$/;

/** هل الحاوية كائن مصفوفات-لا (شكل المدقق النقي). */
function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** عتبة «التباين الصفري»: تباين محور صحيح إما 0 (ثابت) أو ≥ 0.25 (قيمتان صحيحتان). */
const AXIS_VARIANCE_EPS = 1e-6;

/** عتبة الانحدار الخطي التام بين المحورين (نسبة محدِّد 2×2 إلى حاصل التباينات). */
const COLLINEAR_REL_EPS = 1e-9;

/**
 * ملاءمة مربعات صغرى لمستوى لكل قناة على العينات المعطاة — بصيغة ممركزة
 * (x' = x − μx، y' = y − μy) للاستقرار العددي: يمتنع الإلغاء الكارثي الذي
 * يصيب المعادلات النظامية الخام عند الإزاحات الكبيرة (بكسل ~12000). النموذج
 * الكامل [1, x', y'] يُحل عبر نظام 2×2 بعد فك ارتباط α' (= وسط القناة)؛ وعند
 * انحلال المحاور (محور ثابت أو انحدار خطي تام بين المحورين — جوف شريط قُطري
 * رفيع مثلاً) يُسقط المحور الأضعف حتمياً (الأكبر تبايناً يبقى)، وعند ثبات
 * المحورين معاً تسقط المستوى الثابت (α = وسط القناة، β = γ = 0). المعاملات
 * المُعادة بصيغة الإحداثيات الخام: α = α' − β·μx − γ·μy.
 * (نسخ حرفي لأعداديات leastSquaresPlane في textRemoval.ts:132-200 — عقد P10 المجمد.)
 */
function leastSquaresPlane(samples: readonly BubblePlaneSample[]): PlaneCoefficients {
  const n = samples.length;
  let sx = 0;
  let sy = 0;
  const sc: [number, number, number] = [0, 0, 0];
  for (const s of samples) {
    sx += s.x;
    sy += s.y;
    sc[0] += s.r;
    sc[1] += s.g;
    sc[2] += s.b;
  }
  const mx = sx / n;
  const my = sy / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  const sxc: [number, number, number] = [0, 0, 0];
  const syc: [number, number, number] = [0, 0, 0];
  for (const s of samples) {
    const dx = s.x - mx;
    const dy = s.y - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
    sxc[0] += dx * s.r;
    sxc[1] += dx * s.g;
    sxc[2] += dx * s.b;
    syc[0] += dy * s.r;
    syc[1] += dy * s.g;
    syc[2] += dy * s.b;
  }
  const meanC: [number, number, number] = [sc[0] / n, sc[1] / n, sc[2] / n];
  const beta: [number, number, number] = [0, 0, 0];
  const gamma: [number, number, number] = [0, 0, 0];
  const xConstant = sxx <= AXIS_VARIANCE_EPS;
  const yConstant = syy <= AXIS_VARIANCE_EPS;
  if (xConstant && yConstant) {
    // المحوران ثابتان (كل العينات بكسلاً واحداً) — مستوى ثابت.
    return { alpha: [meanC[0], meanC[1], meanC[2]], beta, gamma };
  }
  if (xConstant) {
    // سقوط المحور السيني: c = α' + γ·y'.
    for (let c = 0; c < 3; c++) gamma[c] = syc[c]! / syy;
  } else if (yConstant) {
    // سقوط المحور الصادي: c = α' + β·x'.
    for (let c = 0; c < 3; c++) beta[c] = sxc[c]! / sxx;
  } else {
    const det2 = sxx * syy - sxy * sxy;
    if (det2 > COLLINEAR_REL_EPS * sxx * syy) {
      // النظام الكامل 2×2 (كريمر) — الحالة السليمة الغالبة.
      for (let c = 0; c < 3; c++) {
        beta[c] = (syy * sxc[c]! - sxy * syc[c]!) / det2;
        gamma[c] = (sxx * syc[c]! - sxy * sxc[c]!) / det2;
      }
    } else {
      // انحدار خطي تام بين المحورين — إبقاء المحور الأكبر تبايناً (حتمي).
      if (sxx >= syy) {
        for (let c = 0; c < 3; c++) beta[c] = sxc[c]! / sxx;
      } else {
        for (let c = 0; c < 3; c++) gamma[c] = syc[c]! / syy;
      }
    }
  }
  // نقل α من الصيغة الممركزة إلى إحداثيات الصورة الخام.
  const alpha: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) alpha[c] = meanC[c]! - beta[c]! * mx - gamma[c]! * my;
  return { alpha, beta, gamma };
}

/** تنبؤ قناة واحدة عند (x, y) بالمعاملات الخام. */
function predictChannel(p: PlaneCoefficients, channel: number, x: number, y: number): number {
  return p.alpha[channel]! + p.beta[channel]! * x + p.gamma[channel]! * y;
}

/** بقايا تشيبيشيف لعينة واحدة (أقصى قناة |فعلي − متنقأ|) — مقياس outlierTau/التصنيف. */
function chebyshevResidual(p: PlaneCoefficients, s: BubblePlaneSample): number {
  const dr = Math.abs(s.r - predictChannel(p, 0, s.x, s.y));
  const dg = Math.abs(s.g - predictChannel(p, 1, s.x, s.y));
  const db = Math.abs(s.b - predictChannel(p, 2, s.x, s.y));
  return Math.max(dr, dg, db);
}

/** متوسط بقايا تشيبيشيف لمجموعة عينات ضد مستوى — البقايا المُبلَّغة. */
function meanChebyshev(p: PlaneCoefficients, samples: readonly BubblePlaneSample[]): number {
  if (samples.length === 0) return Infinity;
  let sum = 0;
  for (const s of samples) sum += chebyshevResidual(p, s);
  return sum / samples.length;
}

/**
 * مدى قيم المستوى عبر زوايا المدى المكاني للعينات (لكل قناة أقصى − أدنى للتنبؤ
 * عند الزوايا الأربع، ثم الأقصى عبر القنوات) — مرجع عتبة flatSpanTau. صفر عينات
 * ⇒ 0 (شكل صفر-العينات المُبلَّغ). نسخ حرفي لخطوة التصنيف في fitBackgroundPlane
 * (textRemoval.ts:281-308) مع عتبات الفقاعة.
 */
function planeSpanOverExtent(coeffs: PlaneCoefficients, samples: readonly BubblePlaneSample[]): number {
  if (samples.length === 0) return 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.y > maxY) maxY = s.y;
  }
  const corners: Array<[number, number]> = [
    [minX, minY],
    [maxX, minY],
    [maxX, maxY],
    [minX, maxY],
  ];
  let span = 0;
  for (let c = 0; c < 3; c++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const [x, y] of corners) {
      const v = coeffs.alpha[c]! + coeffs.beta[c]! * x + coeffs.gamma[c]! * y;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (hi - lo > span) span = hi - lo;
  }
  return span;
}

/** نتيجة غير موثوقة جاهزة — المعاملات/البقايا تشخيصية فقط (المحرك يتفرع على kind). */
function unreliableResult(
  coeffs: PlaneCoefficients,
  span: number,
  residual: number,
  rejectedFrac: number,
  sampleCount: number,
): InteriorPlane {
  return {
    kind: 'unreliable',
    coefficients: coeffs,
    span,
    residual,
    rejectedFrac,
    sampleCount,
  };
}

/**
 * fitInteriorPlane — مُقدِّر مستوى الجوف على كل العينات المعطاة (التحكيم 11-4/11-6؛
 * نسخ حرفي لأعداديات fitBackgroundPlane — textRemoval.ts:260-329 — بعتبات الفقاعة):
 *
 * 1. المرحلة الأولى: ملاءمة مربعات صغرى على كل العينات (كل بكسلات الجوف — لا
 *    حلقة ولا عينة جزئية ولا عشوائية)، ثم رفض كل عينة بقايا تشيبيشيف لها >
 *    outlierTau (شاذة — نص/ظل/حدود متسربة)؛ أقلية النص تسقط حتمياً هنا.
 * 2. المرحلة الثانية: إعادة ملاءمة على الناجين حصراً.
 * 3. بوابات الموثوقية: ناجون < minSamples أو rejectedFrac > maxRejectFrac ⇒
 *    kind='unreliable' (بمعاملات المرحلة الثانية وبقاياها — تشخيصية).
 * 4. التصنيف (على المرحلة الثانية): مدى المستوى عبر زوايا مدى العينات ≤
 *    flatSpanTau مع residual ≤ gradientResTau ⇒ 'flat'؛ مدى > flatSpanTau مع
 *    residual ≤ gradientResTau ⇒ 'gradient'؛ ما عدا ذلك ⇒ 'unreliable'.
 *
 * عينات أقل من minSamples أصلاً ⇒ unreliable فوراً (بملاءمة المرحلة الأولى على
 * كل العينات وrejectedFrac=0 — لم يُنفَّذ رفض بعد). صفر عينة ⇒ أصفار وبقايا ∞
 * وspan=0. كل الحسابات حتمية بتّياً.
 */
export function fitInteriorPlane(samples: readonly BubblePlaneSample[]): InteriorPlane {
  const total = samples.length;
  if (total === 0) {
    return unreliableResult({ alpha: [0, 0, 0], beta: [0, 0, 0], gamma: [0, 0, 0] }, 0, Infinity, 0, 0);
  }
  // (1) المرحلة الأولى — ملاءمة كلية ثم رفض الشواذ بعتبة تشيبيشيف.
  const pass1 = leastSquaresPlane(samples);
  if (total < BUBBLE_CLEANUP_BOUNDS.minSamples) {
    return unreliableResult(pass1, planeSpanOverExtent(pass1, samples), meanChebyshev(pass1, samples), 0, total);
  }
  const survivors: BubblePlaneSample[] = [];
  for (const s of samples) {
    if (chebyshevResidual(pass1, s) <= BUBBLE_CLEANUP_BOUNDS.outlierTau) survivors.push(s);
  }
  const rejectedFrac = 1 - survivors.length / total;
  const pass2 = survivors.length > 0 ? leastSquaresPlane(survivors) : pass1;
  const residual2 = meanChebyshev(pass2, survivors);
  // (3) بوابات الموثوقية — الناجون كثرتُهم ونظافة الجوف.
  if (
    survivors.length < BUBBLE_CLEANUP_BOUNDS.minSamples ||
    rejectedFrac > BUBBLE_CLEANUP_BOUNDS.maxRejectFrac
  ) {
    return unreliableResult(pass2, planeSpanOverExtent(pass2, samples), residual2, rejectedFrac, survivors.length);
  }
  // (4) التصنيف — مدى المستوى عبر زوايا مدى العينات (كل قناة ثم الأقصى).
  const span = planeSpanOverExtent(pass2, samples);
  const residualOk = residual2 <= BUBBLE_CLEANUP_BOUNDS.gradientResTau;
  const kind: InteriorPlane['kind'] =
    span <= BUBBLE_CLEANUP_BOUNDS.flatSpanTau && residualOk
      ? 'flat'
      : span > BUBBLE_CLEANUP_BOUNDS.flatSpanTau && residualOk
        ? 'gradient'
        : 'unreliable';
  if (kind === 'unreliable') {
    return unreliableResult(pass2, span, residual2, rejectedFrac, survivors.length);
  }
  return {
    kind,
    coefficients: pass2,
    span,
    residual: residual2,
    rejectedFrac,
    sampleCount: survivors.length,
  };
}

// ---- عدّاد كتل الحبر الصغيرة (بدائية وسم النقش — التحكيم 11-5) ----

/** كتلة حبر متصلة (4-ارتباط) بإحداثيات القناع الخام: صندوقها المحيط + عدد بكسلاتها. */
export interface InkBlob {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  pixels: number;
}

/**
 * وسم مكوّنات الحبر داخل المدى (تسمية مكوّنات متصلة نقية — 4-ارتباط، مسح
 * امتدادي بمكدس صريح بترتيب صف-ثم-عمود حتمي؛ مرآة نمط magicWand في maskOps).
 * المجال مقصوص على حدود القناع دفاعياً؛ البكسل خارج data (مصفوفة أقصر من
 * width×height) يُعامل خلفاً (لا حبراً). النتيجة لا تتأثر بترتيب الجولان —
 * الصندوق والعدد خواص المكوّن لا مسار مسحه.
 */
function labelInkBlobs(
  mask: { width: number; height: number; data: Uint8Array | readonly number[] },
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
): InkBlob[] {
  const { width, height, data } = mask;
  // قصّ المدى على حدود القناع (دفاعي — المستدعي السليم يمر حدود مرسومة داخله).
  const minX = Math.max(0, Math.floor(bounds.minX));
  const minY = Math.max(0, Math.floor(bounds.minY));
  const maxX = Math.min(width - 1, Math.ceil(bounds.maxX));
  const maxY = Math.min(height - 1, Math.ceil(bounds.maxY));
  const blobs: InkBlob[] = [];
  if (minX > maxX || minY > maxY) return blobs;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const visited = new Uint8Array(bw * bh);
  const inkAt = (gx: number, gy: number): boolean => {
    const v = data[gy * width + gx];
    return v !== undefined && v > 0;
  };
  for (let sy = 0; sy < bh; sy++) {
    for (let sx = 0; sx < bw; sx++) {
      if (visited[sy * bw + sx] === 1) continue;
      if (!inkAt(minX + sx, minY + sy)) continue;
      // مكوّن جديد — مسح امتدادي من البذرة (row-major ⇒ حتمي).
      let pixels = 0;
      let cMinX = sx;
      let cMaxX = sx;
      let cMinY = sy;
      let cMaxY = sy;
      const stack: Array<[number, number]> = [[sx, sy]];
      while (stack.length > 0) {
        const [x0, y0] = stack.pop()!;
        let x = x0;
        while (x >= 0 && visited[y0 * bw + x] === 0 && inkAt(minX + x, minY + y0)) x--;
        x++;
        let spanUp = false;
        let spanDown = false;
        while (x < bw && visited[y0 * bw + x] === 0 && inkAt(minX + x, minY + y0)) {
          const li = y0 * bw + x;
          visited[li] = 1;
          pixels++;
          if (x < cMinX) cMinX = x;
          if (x > cMaxX) cMaxX = x;
          if (y0 < cMinY) cMinY = y0;
          if (y0 > cMaxY) cMaxY = y0;
          if (y0 > 0) {
            const up = visited[li - bw] === 0 && inkAt(minX + x, minY + y0 - 1);
            if (up && !spanUp) {
              stack.push([x, y0 - 1]);
              spanUp = true;
            } else if (!up) spanUp = false;
          }
          if (y0 < bh - 1) {
            const down = visited[li + bw] === 0 && inkAt(minX + x, minY + y0 + 1);
            if (down && !spanDown) {
              stack.push([x, y0 + 1]);
              spanDown = true;
            } else if (!down) spanDown = false;
          }
          x++;
        }
      }
      blobs.push({
        minX: minX + cMinX,
        minY: minY + cMinY,
        maxX: minX + cMaxX,
        maxY: minY + cMaxY,
        pixels,
      });
    }
  }
  return blobs;
}

/**
 * countSmallInkBlobs — عدّ كتل الحبر الصغيرة داخل المدى (التحكيم 11-5): تسمية
 * مكوّنات متصلة نقية (4-ارتباط، مسح امتدادي حتمي) على البكسلات data[i] > 0
 * داخل bounds حصراً؛ الكتلة «صغيرة» ⇔ (maxX−minX+1) ≤ maxDim و(maxY−minY+1)
 * ≤ maxDim (صندوقها المحيط بكسل خام). يُعاد عدد الكتل الصغيرة وحده — بدائية
 * وسم النقش: النص الممسوح حروفٌ صغيرة كثيرة، والنقش النقطي كتلٌ صغيرة أكثر؛
 * الكتل الكبيرة (خط حدود متسرب/ظل) لا تحسب. حتمي بتّياً — لا حالة ولا عشوائية.
 */
export function countSmallInkBlobs(
  mask: { width: number; height: number; data: Uint8Array | readonly number[] },
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  maxDim: number,
): number {
  let small = 0;
  for (const blob of labelInkBlobs(mask, bounds)) {
    if (blob.maxX - blob.minX + 1 <= maxDim && blob.maxY - blob.minY + 1 <= maxDim) small++;
  }
  return small;
}

// ---- مدقق المدخلات النقي (بوابة دورة الحياة الأولى — لا سجل مهمة قبل سلامته) ----

/**
 * اتحاد أكواد رفض مدقق تنظيف الفقاعات — لا كود خارج القائمة يُصدر أبداً
 * (اصطلاحات مرآة TextRemovalIssueCode):
 * - PARAMS_NOT_OBJECT: الحاوية ليست كائناً.
 * - METHOD_INVALID: method خارج {'traditional','cloud-inpainting'}.
 * - BOTH_SOURCES: مصدرا الجوف معاً (regionId + maskDocumentId) — يُبلَّغ على
 *   maskDocumentId (الحقل الزائد — اصطلاح «الغموض على maskDocumentId»).
 * - NO_SOURCE: لا مصدر أصلاً — يُبلَّغ على regionId (اصطلاح «الغياب على
 *   regionId»).
 * - REGION_ID_ABSENT: مفتاح regionId حاضر بقيمة غائبة (سلسلة فارغة) — «حاضر
 *   المفتاح غائب المعرِّف»؛ null/undefined غيابُ مفتاح (يحكمه NO_SOURCE أو
 *   مسار مستند القناع الشرعي).
 * - REGION_ID_MALFORMED: regionId حاضر غير فارغ لا يطابق ID_RE (نوع خاطئ أو
 *   محارف/طول ممنوع).
 * - MASK_DOC_MALFORMED: maskDocumentId (في نمط مستند القناع) لا يطابق ID_RE.
 * - FILL_MODE_INVALID: fillMode حاضر (ليس null/undefined) وخارج {'ink','zone'}
 *   — يُفحص صيغةً متى حضر؛ النمط الفعلي يشتقه المحرك من مصدر الجوف (11-8).
 * - OVERRIDE_LOCKED_INVALID: overrideLocked حاضر وليس منطقياً.
 * - PROTECT_DOCS_INVALID: protectDocumentIds ليس مصفوفة معرفات سليمة (المصفوفة
 *   الفارغة قيمة قانونية — بلا حماية إضافية).
 * - CLOUD_PROMPT_INVALID: cloudPrompt حاضر وليس سلسلة غير فارغة بعد التقليم —
 *   يُفحص صيغتُه متى حضر ولا يُشترط بالطريقة السحابية فقط (مسار traditional
 *   يتجاهله).
 * - REQUEST_META_INVALID: requestMeta ليس كائناً أو إحدى قيمه ليست بدائية
 *   (string|number|boolean؛ الأعداد منتهية).
 */
export type BubbleCleanupIssueCode =
  | 'PARAMS_NOT_OBJECT'
  | 'METHOD_INVALID'
  | 'BOTH_SOURCES'
  | 'NO_SOURCE'
  | 'REGION_ID_ABSENT'
  | 'REGION_ID_MALFORMED'
  | 'MASK_DOC_MALFORMED'
  | 'FILL_MODE_INVALID'
  | 'OVERRIDE_LOCKED_INVALID'
  | 'PROTECT_DOCS_INVALID'
  | 'CLOUD_PROMPT_INVALID'
  | 'REQUEST_META_INVALID';

/** مشكلة تحقق واحدة: كود مصنَّف + حقل (كما في العقد المشترك للمحرك التقليدي). */
export interface BubbleCleanupIssue {
  code: BubbleCleanupIssueCode;
  field: string;
}

/**
 * مدخلات تنظيف الفقاعة — القناة الوحيدة لدورة الحياة الكاملة (runBubbleCleanup؛
 * pageId يُمرَّر معلمةً مستقلة للدالة لا حقلاً هنا). مصدر الجوف إما هندسة منطقة
 * (regionId — نمط الهندسة، يُلزمه قانون 11-2 مضلعاً ≥3) أو مستند قناع
 * (maskDocumentId — نمط مستند القناع، قناع المستخدم معتمد كما هو 11-8) — بالضبط
 * واحد منهما (خلاف ذلك BOTH_SOURCES/NO_SOURCE). ملاحظات دلالية موثقة:
 * - fillMode حقلاً استشارياً يُفحص شكله متى حضر؛ النمط الفعلي يشتبقه المحرك من
 *   المصدر (هندسة ⇒ 'ink'، مستند ⇒ 'zone') — لا كود لتناقضهما والنمط المشتق
 *   هو الحاكم.
 * - maskVersion لا يُفحص شكلاً هنا (لا كود له في الاتحاد المجمد)؛ بوابة المخزن
 *   تصنِّف أي نسخة لا تُحل MASK_VERSION_NOT_FOUND.
 * - حقول السحابة (cloudPrompt) تُفحص صيغتُها متى حضرت ولا تُشترط بالطريقة
 *   السحابية فقط.
 */
export interface BubbleCleanupParams {
  regionId: string;
  maskDocumentId?: string;
  maskVersion?: number;
  method: 'traditional' | 'cloud-inpainting';
  fillMode?: 'ink' | 'zone';
  overrideLocked?: boolean;
  protectDocumentIds?: string[];
  cloudPrompt?: string;
  requestMeta?: Record<string, unknown>;
}

/** معرف واحد بشكل سليم (مرآة ID_RE) — داخلي. */
function isIdString(v: unknown): v is string {
  return typeof v === 'string' && ID_SEGMENT_RE.test(v);
}

/**
 * مدقق مدخلات تنظيف الفقاعة: يعيد أول مشكلة بترتيب فحص deterministic حصراً أو
 * null. الترتيب: الحاوية ← method ← مصدر الجوف (الغموض/الغياب) ← شكل المعرِّفين
 * (القيمة الغائبة لـregionId ثم سوء شكله، ثم سوء شكل maskDocumentId في نمط
 * المستند) ← fillMode ← overrideLocked ← protectDocumentIds ← cloudPrompt ←
 * requestMeta. الغياب يُبلَّغ على regionId (المحدِّد الأولي) والغموض على
 * maskDocumentId (الحقل الزائد) — اصطلاح موثق للاختبارات؛ null/undefined
 * «غيابُ مفتاح» لكلا المحدِّدين (نمط مستند القناع يمر بغياب regionId).
 */
export function validateBubbleCleanupParams(p: unknown): BubbleCleanupIssue | null {
  if (!isPlainObject(p)) return { code: 'PARAMS_NOT_OBJECT', field: 'params' };
  if (p.method !== 'traditional' && p.method !== 'cloud-inpainting') {
    return { code: 'METHOD_INVALID', field: 'method' };
  }
  // مصدر الجوف — بالضبط واحد (مرآة منطق ZONE_AMBIGUOUS/ZONE_ABSENT في P10).
  const hasRegion = p.regionId !== null && p.regionId !== undefined;
  const hasDoc = p.maskDocumentId !== null && p.maskDocumentId !== undefined;
  if (hasRegion && hasDoc) return { code: 'BOTH_SOURCES', field: 'maskDocumentId' };
  if (!hasRegion && !hasDoc) return { code: 'NO_SOURCE', field: 'regionId' };
  if (hasRegion) {
    // المفتاح حاضر: القيمة الغائبة (سلسلة فارغة) تُبلَّغ غياباً للمعرِّف نفسه.
    if (typeof p.regionId === 'string' && p.regionId.length === 0) {
      return { code: 'REGION_ID_ABSENT', field: 'regionId' };
    }
    if (!isIdString(p.regionId)) return { code: 'REGION_ID_MALFORMED', field: 'regionId' };
  } else if (!isIdString(p.maskDocumentId)) {
    return { code: 'MASK_DOC_MALFORMED', field: 'maskDocumentId' };
  }
  // fillMode — صيغةً متى حضر (النمط الفعلي يشتقه المحرك — 11-8).
  if (p.fillMode !== null && p.fillMode !== undefined && p.fillMode !== 'ink' && p.fillMode !== 'zone') {
    return { code: 'FILL_MODE_INVALID', field: 'fillMode' };
  }
  if (p.overrideLocked !== undefined && p.overrideLocked !== null) {
    if (typeof p.overrideLocked !== 'boolean') {
      return { code: 'OVERRIDE_LOCKED_INVALID', field: 'overrideLocked' };
    }
  }
  if (p.protectDocumentIds !== undefined && p.protectDocumentIds !== null) {
    const ids: unknown = p.protectDocumentIds;
    // المصفوفة الفارغة قيمة قانونية (بلا حماية إضافية) — المطلوب: كل عنصر معرف سليم.
    if (!Array.isArray(ids) || !ids.every((id) => isIdString(id))) {
      return { code: 'PROTECT_DOCS_INVALID', field: 'protectDocumentIds' };
    }
  }
  if (p.cloudPrompt !== undefined && p.cloudPrompt !== null) {
    if (typeof p.cloudPrompt !== 'string' || p.cloudPrompt.trim().length === 0) {
      return { code: 'CLOUD_PROMPT_INVALID', field: 'cloudPrompt' };
    }
  }
  if (p.requestMeta !== undefined && p.requestMeta !== null) {
    const meta: unknown = p.requestMeta;
    if (!isPlainObject(meta)) return { code: 'REQUEST_META_INVALID', field: 'requestMeta' };
    for (const value of Object.values(meta)) {
      if (typeof value === 'number' && !Number.isFinite(value)) {
        return { code: 'REQUEST_META_INVALID', field: 'requestMeta' };
      }
      if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
        return { code: 'REQUEST_META_INVALID', field: 'requestMeta' };
      }
    }
  }
  return null;
}
