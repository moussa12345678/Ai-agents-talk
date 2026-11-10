// عقد إزالة النص — STAGE 05 · PHASE 10 (FR-T5-001 · التحكيمات المركزية 10-1/10-7)
// الطبقة النقية لعقد محرك إزالة النص: الحدود المجمدة + مُقدِّر مستوى الخلفية
// (ملاءمة مستوى المربعات الصغرى برفض الشواذ على مرحلتين) + مدقق المدخلات النقي.
// قانون الطور (مرآة traditional.ts): أنواع وتحقق نقيان حصراً — لا sharp ولا node:
// ولا شبكة ولا أي استيراد من العملية الرئيسية؛ المحرك (main/services/cleaning/
// textRemoval.ts) يستهلك هذا العقد ولا يعيد تعريفه. النقاء يُصرَّف تحت كلا
// tsconfig (main + renderer) — كل الأرقام والحواصل هنا حتمية بتّياً (IEEE-754، لا
// عشوائية ولا حالة).
//
// خريطة المسار (قرار 10-1/10-7 — مُقدِّر مستوى الحلقة): لكل منطقة تُستخرج «حلقة
// داخلية» من قناع المنطقة (سماكة ringPx — يبنيها المحرك)؛ تُلاءم عليها مستويات
// المربعات الصغرى لكل قناة (c = α + βx + γy) مع رفض الشواذ على مرحلتين، ثم
// يُصنَّف الخلفية: مدى المستوى عبر الحلقة ≤ flatSpanTau مع بقايا ≤ gradientResTau
// ⇒ «مسطحة» (تعبئة لونية)؛ مدى أكبر مع بقايا ≤ العتبة ⇒ «متدرجة» (تعبئة تدرج)؛
// ما عدا ذلك ⇒ «غير موثوقة» ⇒ المسار needs-cloud (لا تخمين تقليدي أبداً).

// ---- الإصدار ----

/** إصدار عقد محرك إزالة النص — يُرفَق بالمصنوعات (providerMeta) لضبط الترحيل. */
export const TEXT_REMOVAL_ENGINE_VERSION = 1;

// ---- المسار ----

/**
 * مسار إزالة النص لكل منطقة:
 * - 'flat-fill': خلفية مسطحة ⇒ تعبئة صلبة بلون الجوف (صفر شبكة).
 * - 'gradient-fill': خلفية متدرجة خطياً ⇒ تعبئة تدرج (صفر شبكة).
 * - 'needs-cloud': الخلفية غير موثوقة للمسار التقليدي ⇒ تُرفض المهمة
 *   (TEXT_REMOVAL_NEEDS_CLOUD) — قرار المستخدم هو الترقية للسحابة.
 * - 'cloud-dispatch': طلب صريح بالطريقة السحابية ⇒ إرسال عبر منسّق الترميم.
 */
export type TextRemovalRoute = 'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch';

// ---- الحدود المجمدة — تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد ----
/**
 * حدود محرك إزالة النص (التحكيمات 10-1..10-23):
 * - ringPx: سماكة الحلقة الداخلية (بكسل) المستخرجة من قناع المنطقة.
 * - outlierTau: عتبة رفض الشواذ — بقايا تشيبيشيف (أقصى قناة) لكل عينة حلقة.
 * - ringMaxRejectFrac / ringMinSamples: بوابات موثوقية الملاءمة (نسبة مرفوضة
 *   وأدنى ناجين) — خرقهما ⇒ kind='unreliable' ⇒ مسار needs-cloud.
 * - flatSpanTau / gradientResTau: عتبتا التصنيف (مدى المستوى عبر الحلقة، والبقايا).
 * - inkTau: عتبة كشف الحبر داخل المنطقة ضد تنبؤ المستوى (بقايا تشيبيشيف).
 * - inkDilatePx: تمدد قناع الحبر قبل التقاطع مع المنطقة (fill ⊆ zone).
 * - thoughtErodePx: تآكل مناطق الفكر (thought) قبل الاستخدام — بديل الأقنعة
 *   المحترفة للحواف المتموجة (قيد موثق لا حل نهائي).
 * - residualTol / gradientResidualMaxFrac: سماحيات مقارنة لاستهلاك حصائل
 *   المحرك (المحرك نفسه لا يتفرع عليهما؛ موثقتان هنا مصدراً حقيقة واحداً
 *   للمحرك وحصائل الاختبار معاً).
 * - interiorStdTau / interiorResidualTau (التحكيم 10-24 — حراسة بنية الجوف):
 *   في نمط ink تُفحص خلفية المنطقة الفعلية (zone∧¬fillMask — ما سيبقى ظاهراً
 *   حول التعبئة): مسار flat يطلب انحرافاً معيارياً لكل قناة ≤ interiorStdTau،
 *   ومسار gradient يطلب متوسط بقايا تشيبيشيف ≤ interiorResidualTau ضد
 *   المستوى؛ خرقهما ⇒ needs-cloud (نقش/نسيج لا يُدهس بلون مسطّح — درس TR-07:
 *   النقش النقطي رفض ~14% من الحلقة فبدت الناجية مسطحة بينما الجوف منقّط).
 * - patternGuardRejectFrac (10-24): نسبة مرفوضي الحلقة ≥ هذه ⇒ needs-cloud
 *   في الوضعين — الخلفية المسطحة النظيفة ترفض ≈0%؛ النقش الدوري يرفض نسبة
 *   ملموسة (قياس TR-07: 0.139).
 * - maxSide: أكبر ضلع صورة (مرآة geometry.MAX_IMAGE_SIDE_PX / استيراد 12000).
 */
export const TEXT_REMOVAL_BOUNDS = { ringPx: 2, outlierTau: 48, ringMaxRejectFrac: 0.4,
  ringMinSamples: 16, flatSpanTau: 4, gradientResTau: 4, inkTau: 32, inkDilatePx: 1,
  thoughtErodePx: 4, residualTol: 8, gradientResidualMaxFrac: 0.005,
  interiorStdTau: 10, interiorResidualTau: 8, patternGuardRejectFrac: 0.05,
  maxSide: 12000 } as const;

// ---- مُقدِّر مستوى الخلفية (نقي — لا يعرف الصور ولا الأقنعة) ----

/** عينة حلقة واحدة: موضع بكسل صحيح + قنوات RGB الخام عند ذلك البكسل. */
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
 * - ok/kind: الموثوقية والتصنيف؛ ok=false (kind='unreliable') ⇒ needs-cloud.
 * - residual: متوسط بقايا تشيبيشيف (أقصى قناة |فعلي − متنقأ|) لعينات الملاءمة —
 *   نفس مقياس عتبتي outlierTau (رفض الشواذ) وgradientResTau (التصنيف).
 * - rejectedFrac: نسبة عينات المرحلة الأولى المرفوضة (بقايا > outlierTau).
 * - sampleCount: عدد العينات التي وُلِّدت عليها المعاملات المُبلَّغة (الناجون عند
 *   النجاح؛ كل العينات عند المسارات المبكرة — ثابتة: المعاملات دائماً ملاءمة
 *   مربعات صغرى على sampleCount عينة والبقايا مقيسة عليها).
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
 * fitBackgroundPlane — مُقدِّر مستوى الخلفية على عينات الحلقة (التحكيم 10-1/10-7):
 *
 * 1. المرحلة الأولى: ملاءمة مربعات صغرى على كل العينات، ثم رفض كل عينة بقايا
 *    تشيبيشيف لها > outlierTau (شاذة — حبر/ظل/فواصل).
 * 2. المرحلة الثانية: إعادة ملاءمة على الناجين حصراً.
 * 3. بوابات الموثوقية: ناجون < ringMinSamples أو rejectedFrac > ringMaxRejectFrac
 *    ⇒ kind='unreliable' (بمعاملات المرحلة الثانية وبقاياها — تشخيصية).
 * 4. التصنيف (على ناجيي المرحلة الثانية): مدى المستوى عبر زوايا المدى المكاني
 *    للعينات (لكل قناة أقصى − أدنى للتنبؤ عند الزوايا الأربع؛ الحلقة تحتضن حدود
 *    المنطقة المرسومة فمدى عيناتها هو المدى المرسوم نفسه) ≤ flatSpanTau مع
 *    residual ≤ gradientResTau ⇒ 'flat'؛ مدى > flatSpanTau مع residual ≤
 *    gradientResTau ⇒ 'gradient'؛ ما عدا ذلك ⇒ 'unreliable'.
 *
 * عينات أقل من ringMinSamples أصلاً ⇒ unreliable فوراً (بملاءمة المرحلة الأولى
 * على كل العينات وrejectedFrac=0 — لم يُنفَّذ رفض بعد). صفر عينة ⇒ أصفار وبقايا
 * ∞. كل الحسابات حتمية بتّياً.
 */
export function fitBackgroundPlane(samples: readonly RingSample[]): BackgroundPlane {
  const total = samples.length;
  if (total === 0) {
    return unreliable({ alpha: [0, 0, 0], beta: [0, 0, 0], gamma: [0, 0, 0] }, Infinity, 0, 0);
  }
  // (1) المرحلة الأولى — ملاءمة كلية ثم رفض الشواذ بعتبة تشيبيشيف.
  const pass1 = leastSquaresPlane(samples);
  if (total < TEXT_REMOVAL_BOUNDS.ringMinSamples) {
    return unreliable(pass1, meanChebyshev(pass1, samples), 0, total);
  }
  const survivors: RingSample[] = [];
  for (const s of samples) {
    if (chebyshevResidual(pass1, s) <= TEXT_REMOVAL_BOUNDS.outlierTau) survivors.push(s);
  }
  const rejectedFrac = 1 - survivors.length / total;
  const pass2 = survivors.length > 0 ? leastSquaresPlane(survivors) : pass1;
  const residual2 = meanChebyshev(pass2, survivors);
  // (3) بوابات الموثوقية — الناجون كثرتُهم ونظافةُ الحلقة.
  if (survivors.length < TEXT_REMOVAL_BOUNDS.ringMinSamples || rejectedFrac > TEXT_REMOVAL_BOUNDS.ringMaxRejectFrac) {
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
  const residualOk = residual2 <= TEXT_REMOVAL_BOUNDS.gradientResTau;
  const kind: BackgroundPlane['kind'] =
    span <= TEXT_REMOVAL_BOUNDS.flatSpanTau && residualOk
      ? 'flat'
      : span > TEXT_REMOVAL_BOUNDS.flatSpanTau && residualOk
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

// ---- مدقق المدخلات النقي (بوابة دورة الحياة الأولى — لا سجل مهمة قبل سلامته) ----

/** اتحاد أكواد رفض مدقق إزالة النص — لا كود خارج القائمة يُصدر أبداً. */
export type TextRemovalIssueCode =
  | 'METHOD_INVALID'
  | 'ZONE_ABSENT'
  | 'ZONE_AMBIGUOUS'
  | 'REGION_ID_INVALID'
  | 'MASK_DOC_ID_INVALID'
  | 'MASK_VERSION_INVALID'
  | 'OVERRIDE_INVALID'
  | 'PROTECT_IDS_INVALID'
  | 'CLOUD_PARAMS_INVALID'
  | 'BOUNDS_INVALID';

/** مشكلة تحقق واحدة: كود مصنَّف + حقل (كما في العقد المشترك للمحرك التقليدي). */
export interface TextRemovalIssue {
  code: TextRemovalIssueCode;
  field: string;
}

/**
 * مدخلات إزالة النص — القناة الوحيدة لدورة الحياة الكاملة (runTextRemoval).
 * المنطقة إما صفحة مناطق (regionId) أو مستند قناع (maskDocumentId) — بالضبط
 * واحد منهما (خلاف ذلك ZONE_AMBIGUOUS/ZONE_ABSENT). ملاحظة دلالية: حقول
 * السحابة (cloudPrompt/cloudBudget) تُفحص صيغتُها متى حضرت ولا تُشترط
 * بالطريقة السحابية فقط — مسار traditional يتجاهلها (مسموح تمريرها).
 */
export interface TextRemovalParams {
  projectId: string;
  pageId: string;
  regionId?: string | null;
  maskDocumentId?: string | null;
  maskVersion?: number | null;
  method: 'traditional' | 'cloud-inpainting';
  cloudPrompt?: string | null;
  cloudBudget?: { estimatedCostUsd: number; spentUsd: number; perPageUsd: number | null } | null;
  overrideLocked?: boolean;
  protectDocumentIds?: string[];
  requestMeta?: Record<string, string | number | boolean>;
}

/** معرف واحد بشكل سليم (مرآة ID_RE) — داخلي. */
function isIdString(v: unknown): v is string {
  return typeof v === 'string' && ID_SEGMENT_RE.test(v);
}

/** فحص حارس الميزانية السحابية (مرآة رفض منسّق الترميم نفسه — قيم ورقية فقط):
 *  الحقلان estimatedCostUsd/spentUsd إلزاميان منتهيين غير سالبين، وperPageUsd
 *  إلزامي الحضور بقيمة null (بلا سقف — منسّق الترميم يرفضه احترازياً للمزود
 *  الحقيقي) أو عدد منتهٍ موجب. */
function cloudBudgetIssue(v: unknown): TextRemovalIssue | null {
  if (!isPlainObject(v)) return { code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget' };
  const est = v.estimatedCostUsd;
  const spent = v.spentUsd;
  const perPage = v.perPageUsd;
  if (typeof est !== 'number' || !Number.isFinite(est) || est < 0) {
    return { code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget.estimatedCostUsd' };
  }
  if (typeof spent !== 'number' || !Number.isFinite(spent) || spent < 0) {
    return { code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget.spentUsd' };
  }
  if (perPage === null) return null; // بلا سقف — قانوني هنا؛ الرفض الاحترازي ساحة المنسّق
  if (typeof perPage !== 'number' || !Number.isFinite(perPage) || perPage <= 0) {
    return { code: 'CLOUD_PARAMS_INVALID', field: 'cloudBudget.perPageUsd' };
  }
  return null;
}

/**
 * مدقق مدخلات إزالة النص: يعيد أول مشكلة بترتيب فحص deterministic حصراً أو null.
 * الترتيب: الحاوية ← projectId/pageId (BOUNDS_INVALID) ← method ← المنطقة
 * (الغموض/الغياب) ← شكل regionId/maskDocumentId/maskVersion ← overrideLocked ←
 * protectDocumentIds ← cloudPrompt/cloudBudget ← requestMeta. غياب المنطقة
 * يُبلَّغ على regionId (المحدِّد الأولي) والغموض على maskDocumentId (الحقل
 * الزائد) — اصطلاح موثق للاختبارات.
 */
export function validateTextRemovalParams(p: unknown): TextRemovalIssue | null {
  if (!isPlainObject(p)) return { code: 'BOUNDS_INVALID', field: 'params' };
  if (!isIdString(p.projectId)) return { code: 'BOUNDS_INVALID', field: 'projectId' };
  if (!isIdString(p.pageId)) return { code: 'BOUNDS_INVALID', field: 'pageId' };
  if (p.method !== 'traditional' && p.method !== 'cloud-inpainting') {
    return { code: 'METHOD_INVALID', field: 'method' };
  }
  const hasRegion = p.regionId !== null && p.regionId !== undefined;
  const hasDoc = p.maskDocumentId !== null && p.maskDocumentId !== undefined;
  if (hasRegion && hasDoc) return { code: 'ZONE_AMBIGUOUS', field: 'maskDocumentId' };
  if (!hasRegion && !hasDoc) return { code: 'ZONE_ABSENT', field: 'regionId' };
  if (hasRegion && !isIdString(p.regionId)) return { code: 'REGION_ID_INVALID', field: 'regionId' };
  if (hasDoc && !isIdString(p.maskDocumentId)) {
    return { code: 'MASK_DOC_ID_INVALID', field: 'maskDocumentId' };
  }
  if (p.maskVersion !== null && p.maskVersion !== undefined) {
    if (typeof p.maskVersion !== 'number' || !Number.isInteger(p.maskVersion) || p.maskVersion < 1) {
      return { code: 'MASK_VERSION_INVALID', field: 'maskVersion' };
    }
  }
  if (p.overrideLocked !== undefined && p.overrideLocked !== null) {
    if (typeof p.overrideLocked !== 'boolean') {
      return { code: 'OVERRIDE_INVALID', field: 'overrideLocked' };
    }
  }
  if (p.protectDocumentIds !== undefined && p.protectDocumentIds !== null) {
    const ids: unknown = p.protectDocumentIds;
    // المصفوفة الفارغة قيمة قانونية (بلا حماية إضافية) — المطلوب: كل عنصر معرف سليم.
    if (!Array.isArray(ids) || !ids.every((id) => isIdString(id))) {
      return { code: 'PROTECT_IDS_INVALID', field: 'protectDocumentIds' };
    }
  }
  if (p.cloudPrompt !== undefined && p.cloudPrompt !== null) {
    if (typeof p.cloudPrompt !== 'string' || p.cloudPrompt.trim().length === 0) {
      return { code: 'CLOUD_PARAMS_INVALID', field: 'cloudPrompt' };
    }
  }
  if (p.cloudBudget !== undefined && p.cloudBudget !== null) {
    const budgetIssue = cloudBudgetIssue(p.cloudBudget);
    if (budgetIssue !== null) return budgetIssue;
  }
  if (p.requestMeta !== undefined && p.requestMeta !== null) {
    const meta: unknown = p.requestMeta;
    if (!isPlainObject(meta)) return { code: 'BOUNDS_INVALID', field: 'requestMeta' };
    for (const value of Object.values(meta)) {
      if (typeof value === 'number' && !Number.isFinite(value)) {
        return { code: 'BOUNDS_INVALID', field: 'requestMeta' };
      }
      if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
        return { code: 'BOUNDS_INVALID', field: 'requestMeta' };
      }
    }
  }
  return null;
}
