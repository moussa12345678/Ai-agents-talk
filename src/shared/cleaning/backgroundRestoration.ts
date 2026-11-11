// عقد ترميم الخلفية — STAGE 05 · PHASE 12 (FR-T5-003 · التحكيمات المركزية 12-1..12-16)
// الطبقة النقية لعقد محرك ترميم الخلفية: الحدود المجمدة (18 حداً) + مُقدِّر مستوى
// الحلقة الخارجية (ملاءمة مربعات الصغرى برفض الشواذ على مرحلتين — نسخ حرفي
// لأعداديات P10) + كاشف دورية الحلقة (12-4 — وسم السكرينتون بالارتباط الذاتي)
// + مدقق المدخلات النقي.
// قانون الطور (مرآة textRemoval.ts/bubbleCleanup.ts): أنواع وتحقق نقيان حصراً —
// لا sharp ولا node: ولا شبكة ولا أي استيراد من العملية الرئيسية؛ المحرك
// (main/services/cleaning/backgroundRestoration.ts) يستهلك هذا العقد ولا يعيد
// تعريفه؛ ولا استيراد بين العقود (العقيدة العائلية — النسخ الحرفي المعلَّق
// الإحالة هو القناة الوحيدة). النقاء يُصرَّف تحت كلا tsconfig (main + renderer) —
// كل الأرقام والحواصل هنا حتمية بتّياً (IEEE-754، لا عشوائية ولا حالة ولا ساعة).
//
// خريطة المسار (التحكيم 12-1/12-3 — الحلقة الخارجية): لكل منطقة تُستخرج «حلقة
// خارجية» حول قناع المنطقة (dilate(zone, ringOuterPx) ∖ dilate(zone, ringInnerPx)
// — يبنيها المحرك)؛ تُلاءم عليها مستويات المربعات الصغرى لكل قناة
// (c = α + βx + γy) مع رفض الشواذ على مرحلتين، ثم تُصنَّف الخلفية: مدى المستوى
// عبر الحلقة ≤ flatSpanTau مع بقايا ≤ gradientResTau ⇒ «مسطحة» (تعبئة صلبة
// بوسيط الناجين)؛ مدى أكبر مع بقايا ≤ العتبة ⇒ «متدرجة» (تعبئة تدرج)؛ ما عدا
// ذلك أو نقش (نسبة رفض ملموسة) أو دورية (12-4) ⇒ «غير موثوقة» ⇒ المسار
// needs-cloud (لا تخمين تقليدي أبداً — السكرينتون والنقش ساحة السحابة حصراً).

// ---- الإصدار ----

/** إصدار عقد محرك ترميم الخلفية — يُرفَق بالمصنوعات (providerMeta) لضبط الترحيل. */
export const BACKGROUND_RESTORATION_ENGINE_VERSION = 1;

// ---- المسار ----

/**
 * مسار ترميم الخلفية لكل منطقة:
 * - 'flat-fill': خلفية مسطحة ⇒ تعبئة صلبة بوسيط قنوات ناجيي الحلقة (صفر شبكة).
 * - 'gradient-fill': خلفية متدرجة خطياً ⇒ تعبئة تدرج من محور المستوى (صفر شبكة).
 * - 'needs-cloud': الخلفية غير موثوقة للمسار التقليدي (حلقة شحيحة/منقوشة/
 *   مهيكلة/دورية/محور متلاشٍ) ⇒ تُرفض المهمة (BACKGROUND_RESTORATION_NEEDS_CLOUD)
 *   — قرار المستخدم هو الترقية للسحابة.
 * - 'cloud-dispatch': طلب صريح بالطريقة السحابية ⇒ إرسال عبر منسّق الترميم
 *   (بلاطة واحدة أو تبليط KŌMA حسب ضلع صندوق الرسم).
 */
export type BackgroundRestorationRoute = 'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch';

// ---- الحدود المجمدة — تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد ----
/**
 * حدود محرك ترميم الخلفية (التحكيمات 12-1..12-16):
 * - ringOuterPx (12-1/12-3): نصف قطر تمدد الحلقة الخارجية (بكسل) حول قناع
 *   المنطقة — الحلقة = dilate(zone, ringOuterPx) ∖ dilate(zone, ringInnerPx).
 * - ringInnerPx (12-1/12-3): نصف قطر التمدد الداخلي الذي يُطرح — يستأثر منطقة
 *   العمل نفسها فتبقى الحلقة خلفيةً خارجية نظيفة حصراً (عكس P10 الذي أخذ حلقة
 *   داخلية بسماكة ringPx).
 * - outlierTau: عتبة رفض الشواذ — بقايا تشيبيشيف (أقصى قناة) لكل عينة حلقة.
 * - ringMaxRejectFrac / ringMinSamples: بوابات موثوقية الملاءمة (نسبة مرفوضة
 *   وأدنى ناجين) — خرقهما ⇒ reason 'ring-insufficient' ⇒ مسار needs-cloud.
 * - flatSpanTau / gradientResTau: عتبتا التصنيف (مدى المستوى عبر الحلقة، والبقايا).
 * - gradientResidualMaxFrac / residualTol (مرآة P10/P11): سماحيات مقارنة
 *   لاستهلاك حصائل المحرك (المحرك نفسه لا يتفرع عليهما؛ موثقتان هنا مصدراً
 *   حقيقة واحدة للمحرك وحصائل الاختبار معاً).
 * - patternGuardRejectFrac (12-2): نسبة مرفوضي الحلقة ≥ هذه ⇒ reason
 *   'ring-pattern' في الوضعين — الخلفية النظيفة ترفض ≈0%؛ السكرينتون النقطي
 *   يرفض نسبة ملموسة (درس TR-07: 0.139).
 * - interiorStdTau / interiorResidualTau (12-5): حراسة بنية ناجيي الحلقة —
 *   مسار flat يطلب انحرافاً معيارياً سكانياً لكل قناة ≤ interiorStdTau، ومسار
 *   gradient يطلب متوسط بقايا تشيبيشيف ≤ interiorResidualTau؛ خرقهما ⇒ reason
 *   'ring-structured' (نقش/نسيج لا يُدهس بلون مسطّح).
 * - periodicMinLag / periodicMaxLag (12-4): نطاق الإزاحات المفحوصة للدورية —
 *   لكل متتالية [periodicMinLag, periodicMaxLag] ∩ [2, floor(len/2)].
 * - periodicThreshold (12-4): عتبة إشعال الارتباط الذاتي — AC > العتبة عند
 *   إزاحة صالحة (شرط أول الإشعال).
 * - periodicCombFactor (12-4): عتبة التوافقية — الإشعال يشترط (2L خارج نطاق
 *   المتتالية الصالح OR AC(2L) ≥ العامل) كي لا يُشعل الترددُ المضاعف وهمًا.
 * - periodicVisibilityFloor (12-4): أرضية الرؤية — أقصى بقيا ≤ الأرضية ⇒
 *   {periodic:false} فوراً: نمطٌ دون مستوى الرؤية ضجيجُ تقريبٍ لا سكرينتون.
 * - maxSide: أكبر ضلع صورة (مرآة geometry.MAX_IMAGE_SIDE_PX / استيراد 12000).
 */
export const BACKGROUND_RESTORATION_BOUNDS = {
  ringOuterPx: 3,
  ringInnerPx: 1,
  outlierTau: 48,
  ringMaxRejectFrac: 0.4,
  ringMinSamples: 16,
  flatSpanTau: 4,
  gradientResTau: 4,
  gradientResidualMaxFrac: 0.005,
  patternGuardRejectFrac: 0.05,
  interiorStdTau: 10,
  interiorResidualTau: 8,
  residualTol: 8,
  periodicMinLag: 12,
  periodicMaxLag: 64,
  periodicThreshold: 0.75,
  periodicCombFactor: 0.5,
  periodicVisibilityFloor: 8,
  maxSide: 12000,
} as const;

// ---- مُقدِّر مستوى الحلقة الخارجية (نقي — لا يعرف الصور ولا الأقنعة) ----

/** عينة حلقة واحدة: موضع بكسل صحيح + قنوات RGB الخام عند ذلك البكسل
 *  (نسخ حرفي من عقد P10 — shared/cleaning/textRemoval.ts:68-75). */
export interface RingSample {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
}

/**
 * نتيجة ملاءمة مستوى الخلفية: معاملات لكل قناة بالصيغة c = α + βx + γy بإحداثيات
 * بكسل الصورة الخام (α يُنقل من الصيغة الممركزة الداخلية — انظر التفاصيل أدناه).
 * - ok/kind: الموثوقية والتصنيف؛ ok=false (kind='unreliable') ⇒ قرار الرفض عند
 *   المحرك بحسب أولوية الحرّاس (ring-insufficient أو ring-structured).
 * - residual: متوسط بقايا تشيبيشيف (أقصى قناة |فعلي − متنقأ|) لعينات الملاءمة —
 *   نفس مقياس عتبتي outlierTau (رفض الشواذ) وgradientResTau (التصنيف).
 * - rejectedFrac: نسبة عينات المرحلة الأولى المرفوضة (بقايا > outlierTau).
 * - sampleCount: عدد العينات التي وُلِّدت عليها المعاملات المُبلَّغة (الناجون عند
 *   النجاح؛ كل العينات عند المسارات المبكرة — ثابتة: المعاملات دائماً ملاءمة
 *   مربعات صغرى على sampleCount عينة والبقايا مقيسة عليها).
 * (نسخ حرفي من عقد P10 — shared/cleaning/textRemoval.ts:88-97.)
 */
export interface BackgroundPlane {
  ok: boolean;
  kind: 'flat' | 'gradient' | 'unreliable';
  alpha: readonly [number, number, number];
  beta: readonly [number, number, number];
  gamma: readonly [number, number, number];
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
 * انحلال المحاور (محور ثابت أو انحدار خطي تام بين المحورين — حلقة شريط قُطري
 * رفيع مثلاً) يُسقط المحور الأضعف حتمياً (الأكبر تبايناً يبقى)، وعند ثبات
 * المحورين معاً تسقط المستوى الثابت (α = وسط القناة، β = γ = 0). المعاملات
 * المُعادة بصيغة الإحداثيات الخام: α = α' − β·μx − γ·μy.
 * (نسخ حرفي من leastSquaresPlane في عقد P10 — shared/cleaning/textRemoval.ts:132-200.)
 */
function leastSquaresPlane(samples: readonly RingSample[]): PlaneCoefficients {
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
function chebyshevResidual(p: PlaneCoefficients, s: RingSample): number {
  const dr = Math.abs(s.r - predictChannel(p, 0, s.x, s.y));
  const dg = Math.abs(s.g - predictChannel(p, 1, s.x, s.y));
  const db = Math.abs(s.b - predictChannel(p, 2, s.x, s.y));
  return Math.max(dr, dg, db);
}

/** متوسط بقايا تشيبيشيف لمجموعة عينات ضد مستوى — البقايا المُبلَّغة. */
function meanChebyshev(p: PlaneCoefficients, samples: readonly RingSample[]): number {
  if (samples.length === 0) return Infinity;
  let sum = 0;
  for (const s of samples) sum += chebyshevResidual(p, s);
  return sum / samples.length;
}

/** نتيجة غير موثوقة جاهزة — المعاملات/البقايا تشخيصية فقط (المحرك يتفرع على kind). */
function unreliable(
  coeffs: PlaneCoefficients,
  residual: number,
  rejectedFrac: number,
  sampleCount: number,
): BackgroundPlane {
  return {
    ok: false,
    kind: 'unreliable',
    alpha: coeffs.alpha,
    beta: coeffs.beta,
    gamma: coeffs.gamma,
    residual,
    rejectedFrac,
    sampleCount,
  };
}

/**
 * fitBackgroundPlane — مُقدِّر مستوى الخلفية على عينات الحلقة الخارجية
 * (التحكيم 12-1؛ نسخ حرفي لأعداديات fitBackgroundPlane — عقد P10
 * shared/cleaning/textRemoval.ts:260-329 — بعتبات P12 المطابقة عددياً):
 *
 * 1. المرحلة الأولى: ملاءمة مربعات صغرى على كل العينات، ثم رفض كل عينة بقايا
 *    تشيبيشيف لها > outlierTau (شاذة — حبر/ظل/فواصل/نقش).
 * 2. المرحلة الثانية: إعادة ملاءمة على الناجين حصراً.
 * 3. بوابات الموثوقية: ناجون < ringMinSamples أو rejectedFrac > ringMaxRejectFrac
 *    ⇒ kind='unreliable' (بمعاملات المرحلة الثانية وبقاياها — تشخيصية).
 * 4. التصنيف (على ناجيي المرحلة الثانية): مدى المستوى عبر زوايا المدى المكاني
 *    للعينات (لكل قناة أقصى − أدنى للتنبؤ عند الزوايا الأربع؛ الحلقة الخارجية
 *    تحتضن حدود المنطقة المرسومة فمدى عيناتها يحتضنها) ≤ flatSpanTau مع
 *    residual ≤ gradientResTau ⇒ 'flat'؛ مدى > flatSpanTau مع residual ≤
 *    gradientResTau ⇒ 'gradient'؛ ما عدا ذلك ⇒ 'unreliable'.
 *
 * عينات أقل من ringMinSamples أصلاً ⇒ unreliable فوراً (بملاءمة المرحلة الأولى
 * على كل العينات وrejectedFrac=0 — لم يُنفَّذ رفض بعد). صفر عينة ⇒ أصفار وبقايا
 * ∞. كل الحسابات حتمية بتّياً؛ تعمل فوق أي مصفوفة عينات (لا تعرف الأقنعة).
 */
export function fitBackgroundPlane(samples: readonly RingSample[]): BackgroundPlane {
  const total = samples.length;
  if (total === 0) {
    return unreliable({ alpha: [0, 0, 0], beta: [0, 0, 0], gamma: [0, 0, 0] }, Infinity, 0, 0);
  }
  // (1) المرحلة الأولى — ملاءمة كلية ثم رفض الشواذ بعتبة تشيبيشيف.
  const pass1 = leastSquaresPlane(samples);
  if (total < BACKGROUND_RESTORATION_BOUNDS.ringMinSamples) {
    return unreliable(pass1, meanChebyshev(pass1, samples), 0, total);
  }
  const survivors: RingSample[] = [];
  for (const s of samples) {
    if (chebyshevResidual(pass1, s) <= BACKGROUND_RESTORATION_BOUNDS.outlierTau) survivors.push(s);
  }
  const rejectedFrac = 1 - survivors.length / total;
  const pass2 = survivors.length > 0 ? leastSquaresPlane(survivors) : pass1;
  const residual2 = meanChebyshev(pass2, survivors);
  // (3) بوابات الموثوقية — الناجون كثرتُهم ونظافةُ الحلقة.
  if (
    survivors.length < BACKGROUND_RESTORATION_BOUNDS.ringMinSamples ||
    rejectedFrac > BACKGROUND_RESTORATION_BOUNDS.ringMaxRejectFrac
  ) {
    return unreliable(pass2, residual2, rejectedFrac, survivors.length);
  }
  // (4) التصنيف — مدى المستوى عبر زوايا مدى العينات (كل قناة ثم الأقصى).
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
      const v = pass2.alpha[c]! + pass2.beta[c]! * x + pass2.gamma[c]! * y;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (hi - lo > span) span = hi - lo;
  }
  const residualOk = residual2 <= BACKGROUND_RESTORATION_BOUNDS.gradientResTau;
  const kind: BackgroundPlane['kind'] =
    span <= BACKGROUND_RESTORATION_BOUNDS.flatSpanTau && residualOk
      ? 'flat'
      : span > BACKGROUND_RESTORATION_BOUNDS.flatSpanTau && residualOk
        ? 'gradient'
        : 'unreliable';
  if (kind === 'unreliable') {
    return unreliable(pass2, residual2, rejectedFrac, survivors.length);
  }
  return {
    ok: true,
    kind,
    alpha: pass2.alpha,
    beta: pass2.beta,
    gamma: pass2.gamma,
    residual: residual2,
    rejectedFrac,
    sampleCount: survivors.length,
  };
}

// ---- كاشف دورية الحلقة (التحكيم 12-4 — وسم السكرينتون بالإرتباط الذاتي) ----

/** نتيجة فحص الدورية: الإشعال مع الإزاحة وقوة الارتباط، أو النفي الصريح. */
export interface RingPeriodicity {
  periodic: boolean;
  lag: number | null;
  strength: number;
}

/** ارتباط ذاتي غير متحيز عند إزاحة lag: Σ(rᵢ−μ)(rᵢ₊L−μ)/Σ(rᵢ−μ)² — داخلي. */
function autocorrelationAt(
  series: readonly number[],
  lag: number,
  mean: number,
  denom: number,
): number {
  let sum = 0;
  for (let i = 0; i + lag < series.length; i++) {
    sum += (series[i]! - mean) * (series[i + lag]! - mean);
  }
  return sum / denom;
}

/**
 * detectRingPeriodicity — كاشف الدورية على بقايا الحلقة الخارجية (التحكيم 12-4):
 *
 * 1. البقايا: لكل عينة تشيبيشيف أقصى قناة |عينة − تنبؤ المستوى| ضد المستوى
 *    المُعاد من fitBackgroundPlane.
 * 2. أرضية الرؤية: maxResidual ≤ periodicVisibilityFloor ⇒ {periodic:false}
 *    فوراً — نمط دون مستوى الرؤية ضجيج تقريب لا سكرينتون، وإشعاله من تقاطع
 *    الضجيج وهمٌ يرقّي الخلفية النظيفة للسحابة بلا سبب.
 * 3. المتتاليات: صفوف (تجميع بحسب y، ترتيب x تصاعدياً) ثم أعمدة (تجميع بحسب x،
 *    ترتيب y تصاعدياً) — السكرينتون شبكة محورية فدوريته تظهر على محور واحد
 *    على الأقل.
 * 4. نطاق الإزاحة لكل متتالية: [periodicMinLag, periodicMaxLag] ∩ [2,
 *    floor(len/2)] — خارجه لا تُحسب AC إطلاقاً.
 * 5. تباين المتتالية < 1e-9 ⇒ AC := 0 (سلسلة ثابتة — لا إشارة).
 * 6. الإشعال: AC > periodicThreshold عند إزاحة L صالحة AND (2L > حد النطاق
 *    الصالح للمتتالية OR AC(2L) ≥ periodicCombFactor) — شرط التوافقية يمنع
 *    إشعال التردد المضاعف وهماً (نمط دورته 2L يُرى قوياً عند L أيضاً).
 *
 * المسح حتمي بتّياً: صفوف بترتيب y تصاعدياً ثم أعمدة بترتيب x تصاعدياً،
 * والإزاحات تصاعدياً داخل كل متتالية — أول إشعال في هذا الترتيب هو الناتج
 * (lag = إزاحته، strength = قيمة AC عنده). لا إشعال ⇒ {periodic:false,
 * lag:null, strength:0}. صفر عينات ⇒ أرضية الرؤية تنفي فوراً (maxResidual=0).
 */
export function detectRingPeriodicity(
  samples: readonly RingSample[],
  plane: BackgroundPlane,
  bounds: typeof BACKGROUND_RESTORATION_BOUNDS,
): RingPeriodicity {
  // (1) البقايا لكل عينة ضد تنبؤ المستوى.
  const residuals: number[] = new Array<number>(samples.length);
  let maxResidual = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    const dr = Math.abs(s.r - (plane.alpha[0]! + plane.beta[0]! * s.x + plane.gamma[0]! * s.y));
    const dg = Math.abs(s.g - (plane.alpha[1]! + plane.beta[1]! * s.x + plane.gamma[1]! * s.y));
    const db = Math.abs(s.b - (plane.alpha[2]! + plane.beta[2]! * s.x + plane.gamma[2]! * s.y));
    const r = Math.max(dr, dg, db);
    residuals[i] = r;
    if (r > maxResidual) maxResidual = r;
  }
  // (2) أرضية الرؤية — النفي الصريح قبل أي حساب ارتباط.
  if (maxResidual <= bounds.periodicVisibilityFloor) {
    return { periodic: false, lag: null, strength: 0 };
  }
  // (3) المتتاليات — صفوف ثم أعمدة (تجميع وترتيب حتميان).
  const rows = new Map<number, Array<{ key: number; residual: number }>>();
  const cols = new Map<number, Array<{ key: number; residual: number }>>();
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    const res = residuals[i]!;
    const rowEntries = rows.get(s.y);
    if (rowEntries === undefined) rows.set(s.y, [{ key: s.x, residual: res }]);
    else rowEntries.push({ key: s.x, residual: res });
    const colEntries = cols.get(s.x);
    if (colEntries === undefined) cols.set(s.x, [{ key: s.y, residual: res }]);
    else colEntries.push({ key: s.y, residual: res });
  }
  const sequences: number[][] = [];
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    sequences.push(rows.get(y)!.sort((a, b) => a.key - b.key).map((e) => e.residual));
  }
  for (const x of [...cols.keys()].sort((a, b) => a - b)) {
    sequences.push(cols.get(x)!.sort((a, b) => a.key - b.key).map((e) => e.residual));
  }
  // (4)-(6) المسح الحتمي — أول إشعال هو الناتج.
  for (const series of sequences) {
    const n = series.length;
    const lo = Math.max(bounds.periodicMinLag, 2);
    const hi = Math.min(bounds.periodicMaxLag, Math.floor(n / 2));
    if (lo > hi) continue; // متتالية أقصر من أصغر إزاحة صالحة
    let sum = 0;
    for (const v of series) sum += v;
    const mean = sum / n;
    let denom = 0;
    for (const v of series) denom += (v - mean) * (v - mean);
    if (denom / n < 1e-9) continue; // تباين < 1e-9 ⇒ AC := 0 — لا إشارة
    for (let lag = lo; lag <= hi; lag++) {
      const ac = autocorrelationAt(series, lag, mean, denom);
      if (ac > bounds.periodicThreshold) {
        // شرط التوافقية: 2L خارج النطاق الصالح للمتتالية أو حاضرة بقوة.
        const combOk =
          2 * lag > hi || autocorrelationAt(series, 2 * lag, mean, denom) >= bounds.periodicCombFactor;
        if (combOk) return { periodic: true, lag, strength: ac };
      }
    }
  }
  return { periodic: false, lag: null, strength: 0 };
}

// ---- مدقق المدخلات النقي (بوابة دورة الحياة الأولى — لا سجل مهمة قبل سلامته) ----

/**
 * اتحاد أكواد رفض مدقق ترميم الخلفية — لا كود خارج القائمة يُصدر أبداً
 * (مرآة BubbleCleanupIssueCode الاثنا عشر حرفياً):
 * - PARAMS_NOT_OBJECT: الحاوية ليست كائناً.
 * - METHOD_INVALID: method حاضر (ليس null/undefined) وخارج {'traditional',
 *   'cloud-inpainting'} — غيابه قانوني: الطريقة الافتراضية 'traditional'
 *   (توقيع P12 — أول انحراف موثق عن مرآة P11 التي تشترط حضوره).
 * - BOTH_SOURCES: مصدرا المنطقة معاً (regionId + maskDocumentId) — يُبلَّغ على
 *   maskDocumentId (الحقل الزائد — اصطلاح «الغموض على maskDocumentId»).
 * - NO_SOURCE: لا مصدر أصلاً — يُبلَّغ على regionId (اصطلاح «الغياب على
 *   regionId»).
 * - REGION_ID_ABSENT: مفتاح regionId حاضر بقيمة غائبة (سلسلة فارغة) — «حاضر
 *   المفتاح غائب المعرِّف»؛ null/undefined غيابُ مفتاح (يحكمه NO_SOURCE أو
 *   مسار مستند القناع الشرعي).
 * - REGION_ID_MALFORMED: regionId حاضر غير فارغ لا يطابق ID_RE (نوع خاطئ أو
 *   محارف/طول ممنوع).
 * - MASK_DOC_MALFORMED: maskDocumentId (في نمط مستند القناع) لا يطابق ID_RE.
 * - MODE_INVALID: المقصود الأخير في مرآة P11 (FILL_MODE_INVALID هناك — إذن
 *   التسمية صريح من المواصفة)؛ P12 بلا حقل نمط أصلاً — التعبئة كاملة دائماً
 *   (12-2: لا قناع حبر ولا NO_INK) — فالكود ثابت في الأبجدية المجمدة
 *   الاثني عشر ولا يُصدره هذا المدقق أبداً (مقعد محجوز للاتحاد العائلي).
 * - OVERRIDE_LOCKED_INVALID: overrideLocked حاضر وليس منطقياً.
 * - PROTECT_DOCS_INVALID: protectDocumentIds ليس مصفوفة معرفات سليمة (المصفوفة
 *   الفارغة قيمة قانونية — بلا حماية إضافية).
 * - CLOUD_PROMPT_INVALID: cloudPrompt حاضر وليس سلسلة غير فارغة بعد التقليم —
 *   يُفحص صيغةً متى حضر ولا يُشترط بالطريقة السحابية فقط (مسار traditional
 *   يتجاهله).
 * - REQUEST_META_INVALID: requestMeta ليس كائناً أو إحدى قيمه ليست بدائية
 *   (string|number|boolean؛ الأعداد منتهية).
 */
export type BackgroundRestorationIssueCode =
  | 'PARAMS_NOT_OBJECT'
  | 'METHOD_INVALID'
  | 'BOTH_SOURCES'
  | 'NO_SOURCE'
  | 'REGION_ID_ABSENT'
  | 'REGION_ID_MALFORMED'
  | 'MASK_DOC_MALFORMED'
  | 'MODE_INVALID'
  | 'OVERRIDE_LOCKED_INVALID'
  | 'PROTECT_DOCS_INVALID'
  | 'CLOUD_PROMPT_INVALID'
  | 'REQUEST_META_INVALID';

/** مشكلة تحقق واحدة: كود مصنَّف + حقل (كما في العقد المشترك للمحرك التقليدي). */
export interface BackgroundRestorationIssue {
  code: BackgroundRestorationIssueCode;
  field: string;
}

/**
 * مدخلات ترميم الخلفية — القناة الوحيدة لدورة الحياة الكاملة
 * (runBackgroundRestoration؛ pageId يُمرَّر معلمةً مستقلة للدالة لا حقلاً هنا —
 * مرآة P11). مصدر المنطقة إما هندسة منطقة (regionId — نمط الهندسة، يُلزمه قانون
 * 11-2-نمط مضلعاً ≥3) أو مستند قناع (maskDocumentId — نمط مستند القناع، قناع
 * المستخدم معتمد كما هو) — بالضبط واحد منهما. ملاحظات دلالية موثقة:
 * - method اختياري: غيابه ⇒ 'traditional' (الطريقة الأولى افتراضياً)؛ حضوره
 *   بقيمة خارج الاتحاد ⇒ METHOD_INVALID.
 * - maskVersion لا يُفحص شكلاً هنا (لا كود له في الاتحاد المجمد — مرآة P11)؛
 *   بوابة المخزن تصنِّف أي نسخة لا تُحل MASK_VERSION_NOT_FOUND.
 * - حقول السحابة (cloudPrompt) تُفحص صيغتُها متى حضرت ولا تُشترط بالطريقة
 *   السحابية فقط.
 */
export interface BackgroundRestorationParams {
  regionId: string;
  maskDocumentId?: string;
  maskVersion?: number;
  method?: 'traditional' | 'cloud-inpainting';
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
 * مدقق مدخلات ترميم الخلفية: يعيد أول مشكلة بترتيب فحص deterministic حصراً أو
 * null. الترتيب (مرآة P11): الحاوية ← method (صيغةً متى حضر — الغياب افتراضي
 * مشروع) ← مصدر المنطقة (الغموض/الغياب) ← شكل المعرِّفين (القيمة الغائبة
 * لـregionId ثم سوء شكله، ثم سوء شكل maskDocumentId في نمط المستند) ←
 * overrideLocked ← protectDocumentIds ← cloudPrompt ← requestMeta. الغياب يُبلَّغ
 * على regionId (المحدِّد الأولي) والغموض على maskDocumentId (الحقل الزائد) —
 * اصطلاح موثق للاختبارات؛ null/undefined «غيابُ مفتاح» لكلا المحدِّدين (نمط
 * مستند القناع يمر بغياب regionId).
 */
export function validateBackgroundRestorationParams(p: unknown): BackgroundRestorationIssue | null {
  if (!isPlainObject(p)) return { code: 'PARAMS_NOT_OBJECT', field: 'params' };
  if (
    p.method !== null &&
    p.method !== undefined &&
    p.method !== 'traditional' &&
    p.method !== 'cloud-inpainting'
  ) {
    return { code: 'METHOD_INVALID', field: 'method' };
  }
  // مصدر المنطقة — بالضبط واحد (مرآة منطق BOTH_SOURCES/NO_SOURCE في P11).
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
