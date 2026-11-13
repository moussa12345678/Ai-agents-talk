// المقاييس المساعدة النقية للتنظيف — STAGE 05 · PHASE 20 (NFR-T5-007 · تحكيم 20-5)
// ============================================================================
// ثلاث دوال قياس فطرية صرفة فوق بايتات RGBA الخام + قناع 0/255: لا sharp ولا
// vitest ولا حالة ولا ساعة ولا شبكة — صفر اعتمادات جديدة (رياضيات JS الخام
// حصراً). قانون «مساعدة حصراً» (NFR-T5-007 حرفياً): هذه الدوال تُسجَّل ولا
// تُحاكَم — لا عتبة PSNR/SSIM تصدر من هنا أيَّ «حكم جودة فنية» أبداً؛ الأحكام
// كلها بتّية/بنائية في مواضعها (البصمات والثوابت البنائية في الذهبي).
//
// العلاقة مع tests/helpers/imageMetrics.ts (طور 10): المساعد القديم بيتُّ
// اختبارات إزالة النص منذ الطور 10 ويبقى untouched لمستهلكيه (اختبارات العطلة
// + مولّد الأدلة)، وهذه الوحدة هي «البيت المشترك القانوني» للمرحلة 20+
// (الذهبي الموحّد + الانحدار الوظيفي). الدلالات المشتركة — إضاءة BT.601،
// القناع 0/255، الفشل الصاخب بنمط fail(fn,msg) — مرآةٌ حرفية للنمط القديم
// حتى تُقرأ الوحدتان كعائلة واحدة.
//
// القيم المجمدة (تحكيم 20-5 — يغلق السؤال D08 المفتوح 4): نافذة SSIM ‏8×8
// غاوسية sigma=1.5 بانزلاق stride=4 — التوازن المقاس بين الكلفة والحساسية
// عند ~1200². منطقة الحساب إقليمية: المستدعي يمرّر اقتصاص الإقليم (bbox) —
// الوحدة لا تقصّ بنفسها.
//
// إسقاط Infinity في التسلسل الذهبي: JSON لا يحمل Infinity — عند MSE=0 تُعيد
// psnrLumaDb القيمة Number.POSITIVE_INFINITY حرفياً (لا قطع كاذب أبداً)،
// والمولّد الذهبي يخزن { psnrDb: null, psnrExact: true } والاختبارات تطبّق
// نفس الإسقاط عند المقارنة (مطابقة حتمية حرفية).
//
// قرارات تصميم موثقة:
//  - الإضاءة BT.601 (0.299r+0.587g+0.114b — نفس أوزان luma601 القديم) تُحسب
//    في float مزدوج: القيم اللومية ليست صحيحة والعمل الصحيح يفسد MSE/SSIM.
//  - عزوم SSIM بمرورين (المتوسطان المرجّحان ثم العزوم المركزية) — الصيغة
//    المعيارية المستقرة عددياً، وتضمن لصورتين متطابقتين ناتجاً 1 بتّياً حتى
//    عند σ=0 (ثابتا C1/C2 يحفظان الاستقرار).
//  - مصفوفتا الإضاءة الوسيطتان Float64Array (واحدة لكل صورة) — مقروئية
//    أولاً، وهو الخيار المصرَّح به في التحكيم؛ الاستهلاك المقصود اقتصاصات
//    الأقاليم لا صفحات كاملة عند الأبعاد القصوى.
//  - لا نافذة كاملة داخل الصورة (window أكبر من أحد البعدين) ⇒ فشل صوت
//    عالٍ لا NaN صامت — اقتصاص أصغر من النافذة مدخل فاسد يجب أن يصرخ.
//  - دلالة القناع مرآة المساعد القديم: «داخل» = قيمة 255 حرفياً، وكل قيمة
//    أخرى (بما فيها 1..254) خارج.
// ============================================================================

/** شكل القناع — مرآة tests/helpers/imageMetrics.ts (عائلة واحدة، شكل واحد). */
export interface MaskLike {
  width: number;
  height: number;
  data: Uint8Array;
}

/** خيارات SSIM — القيم الافتراضية مجمدة بتحكيم 20-5 (نافذة 8 / sigma 1.5 / انزلاق 4). */
export interface SsimOptions {
  /** ضلع النافذة المربعة — عدد صحيح ≥ 2. الافتراضي 8. */
  window?: number;
  /** معامل الغاوسي — عدد حقيقي محدود > 0. الافتراضي 1.5. */
  sigma?: number;
  /** خط الانزلاق بالبكسل — عدد صحيح ≥ 1. الافتراضي 4. */
  stride?: number;
}

/** نتيجة pixelDiffStats — فرق واعٍ بالقناع بلا مرجع نظيف (امتداد countResidual بلا نظيف). */
export interface PixelDiffStats {
  /** عدد بكسلات الداخل (قناع 255) التي فيها أي فرق قنوات RGB ≠ 0 حرفياً. */
  diffCountInside: number;
  /** diffCountInside ÷ إجمالي بكسلات الداخل (0 عند قناع فارغ — لا NaN أبداً). */
  diffRatioInside: number;
  /** أقصى فرق قناة RGB مطلق داخل القناع (0 عند قناع فارغ). */
  maxAbsDeltaInside: number;
}

/** فشل بصوت عالٍ برسالة مفصّلة (نمط البيت — لا قيم عائدية كاذبة). */
function fail(fn: string, msg: string): never {
  throw new Error(`imageMetrics.${fn}: ${msg}`);
}

/** تحقق بافر RGBA بطول width*height*4 — مرآة المساعد القديم حرفياً. */
function requireRgba(fn: string, rgba: Uint8Array, width: number, height: number, label: string): void {
  if (!rgba) fail(fn, `${label} معدوم`);
  if (!(rgba instanceof Uint8Array)) fail(fn, `${label} ليس Uint8Array`);
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    fail(fn, `أبعاد غير صالحة ${width}×${height}`);
  }
  const expected = width * height * 4;
  if (rgba.length !== expected) {
    fail(fn, `${label}: الطول ${rgba.length} ≠ width*height*4 = ${expected} (${width}×${height})`);
  }
}

/** تحقق شكل القناع: data بطول width*height — مرآة المساعد القديم حرفياً. */
function requireMask(fn: string, mask: MaskLike): void {
  if (!mask) fail(fn, 'mask معدوم');
  if (typeof mask !== 'object') fail(fn, 'mask ليس كائناً');
  if (!(mask.data instanceof Uint8Array)) fail(fn, 'mask.data ليس Uint8Array');
  const { width, height, data } = mask;
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    fail(fn, `أبعاد القناع غير صالحة ${width}×${height}`);
  }
  if (data.length !== width * height) {
    fail(fn, `mask.data: الطول ${data.length} ≠ width*height = ${width * height}`);
  }
}

/** الإضاءة BT.601 عند إزاحة بايت o — float مزدوج (نفس أوزان luma601 القديم). */
function luma601At(rgba: Uint8Array, o: number): number {
  return 0.299 * rgba[o]! + 0.587 * rgba[o + 1]! + 0.114 * rgba[o + 2]!;
}

/**
 * نافذة غاوسية size×size مطبَّعة للمجموع 1 — النمط المعياري:
 * g(i,j) = exp(-((i-c)²+(j-c)²)/(2σ²))، c=(size-1)/2 (المركز 3.5 عند size=8).
 * الأوزان ثابتة تُحسب مرة واحدة لكل نداء (لا حالة عابرة للنداءات).
 */
function gaussianWindow(size: number, sigma: number): Float64Array {
  const c = (size - 1) / 2;
  const twoSigmaSq = 2 * sigma * sigma;
  const g = new Float64Array(size * size);
  let sum = 0;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const v = Math.exp(-((i - c) * (i - c) + (j - c) * (j - c)) / twoSigmaSq);
      g[j * size + i] = v;
      sum += v;
    }
  }
  for (let k = 0; k < g.length; k++) {
    g[k] = g[k]! / sum;
  }
  return g;
}

/**
 * PSNR من MSE محسوب على إضاءة BT.601 لكل بكسل (ألفا خارج القياس حصراً):
 *   MSE = Σ(lumaA−lumaB)² ÷ (width·height)   — تراكم float مزدوج
 *   PSNR = 10·log10(255² ÷ MSE)
 * عند MSE=0 (تطابق لومي تام — بما فيه اختلاف ألفا وحده) تُعيد
 * Number.POSITIVE_INFINITY حرفياً: لا قطع كاذب؛ الذهبي يخزن الإسقاط
 * { psnrDb: null, psnrExact: true } والمقارنة تطبّقه (تحكيم 20-5).
 */
export function psnrLumaDb(a: Uint8Array, b: Uint8Array, width: number, height: number): number {
  requireRgba('psnrLumaDb', a, width, height, 'a');
  requireRgba('psnrLumaDb', b, width, height, 'b');
  const px = width * height;
  let mse = 0;
  for (let p = 0; p < px; p++) {
    const o = p * 4;
    const d = luma601At(a, o) - luma601At(b, o);
    mse += d * d;
  }
  mse /= px;
  if (mse === 0) return Number.POSITIVE_INFINITY;
  return 10 * Math.log10((255 * 255) / mse);
}

/**
 * متوسط SSIM على نوافذ غاوسية فوق الرمادي (إضاءة BT.601) — نافذة 8×8
 * (sigma=1.5) بانزلاق stride=4 (القيم المجمدة في تحكيم 20-5). تُحتسب فقط
 * النوافذ الكاملة داخل الصورة (x0+window ≤ width و y0+window ≤ height) —
 * النوافذ الملاصقة/العابرة للحدود تُقص؛ الناتج متوسط قيم SSIM لكل النوافذ
 * الصالحة، ونطاقه النظري [-1, 1].
 *
 * لكل نافذة (الأوزان w مطبَّعة للمجموع 1):
 *   μa=Σw·La، μb=Σw·Lb، σa²=Σw(La−μa)²، σb²=Σw(Lb−μb)²، σab=Σw(La−μa)(Lb−μb)
 *   SSIM = ((2μaμb+C1)(2σab+C2)) ÷ ((μa²+μb²+C1)(σa²+σb²+C2))
 *   C1=(0.01·255)²=6.5025، C2=(0.03·255)²=58.5225 (ثابتا Wang المعياريان).
 */
export function ssimGray(
  a: Uint8Array,
  b: Uint8Array,
  width: number,
  height: number,
  opts?: SsimOptions,
): number {
  requireRgba('ssimGray', a, width, height, 'a');
  requireRgba('ssimGray', b, width, height, 'b');
  if (opts !== undefined && (typeof opts !== 'object' || opts === null)) {
    fail('ssimGray', 'opts ليس كائناً');
  }
  const win = opts?.window ?? 8;
  const sigma = opts?.sigma ?? 1.5;
  const stride = opts?.stride ?? 4;
  if (!Number.isInteger(win) || win < 2) {
    fail('ssimGray', `window غير صالح: ${win} (مطلوب عدد صحيح ≥ 2)`);
  }
  if (typeof sigma !== 'number' || !Number.isFinite(sigma) || sigma <= 0) {
    fail('ssimGray', `sigma غير صالح: ${sigma} (مطلوب عدد حقيقي محدود > 0)`);
  }
  if (!Number.isInteger(stride) || stride < 1) {
    fail('ssimGray', `stride غير صالح: ${stride} (مطلوب عدد صحيح ≥ 1)`);
  }
  if (win > width || win > height) {
    fail('ssimGray', `لا توجد نافذة كاملة: window=${win} أكبر من أحد البعدين ${width}×${height}`);
  }

  // مصفوفتا الإضاءة (Float64) — الخيار المصرَّح به في التحكيم: مقروئية أولاً.
  const px = width * height;
  const la = new Float64Array(px);
  const lb = new Float64Array(px);
  for (let p = 0; p < px; p++) {
    const o = p * 4;
    la[p] = luma601At(a, o);
    lb[p] = luma601At(b, o);
  }

  const w = gaussianWindow(win, sigma);
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;

  let total = 0;
  let windows = 0;
  const maxX = width - win;
  const maxY = height - win;
  for (let y0 = 0; y0 <= maxY; y0 += stride) {
    for (let x0 = 0; x0 <= maxX; x0 += stride) {
      // المرور الأول: المتوسطان المرجّحان بالأوزان.
      let muA = 0;
      let muB = 0;
      for (let j = 0; j < win; j++) {
        const row = (y0 + j) * width + x0;
        const wrow = j * win;
        for (let i = 0; i < win; i++) {
          const wt = w[wrow + i]!;
          muA += wt * la[row + i]!;
          muB += wt * lb[row + i]!;
        }
      }
      // المرور الثاني: العزوم المركزية المرجّحة (الصيغة المعيارية المستقرة).
      let sAA = 0;
      let sBB = 0;
      let sAB = 0;
      for (let j = 0; j < win; j++) {
        const row = (y0 + j) * width + x0;
        const wrow = j * win;
        for (let i = 0; i < win; i++) {
          const wt = w[wrow + i]!;
          const da = la[row + i]! - muA;
          const db = lb[row + i]! - muB;
          sAA += wt * da * da;
          sBB += wt * db * db;
          sAB += wt * da * db;
        }
      }
      const ssim =
        ((2 * muA * muB + C1) * (2 * sAB + C2)) /
        ((muA * muA + muB * muB + C1) * (sAA + sBB + C2));
      total += ssim;
      windows++;
    }
  }
  // win ≤ min(width,height) مضمون أعلاه ⇒ نافذة (0,0) صالحة دائماً — الحارس
  // الآلي يحمي فقط من انكسار القاعدة في تعديل مستقبلي (لا فشل صامت أبداً).
  if (windows === 0) fail('ssimGray', 'لا نوافذ صالحة — عنصر مستحيل بنيوياً (خلل داخلي)');
  return total / windows;
}

/**
 * فرق واعٍ بالقناع بلا مرجع نظيف. «داخل» = قيمة القناع 255 حرفياً (مرآة
 * دلالة المساعد القديم)، وفرق البكسل = أقصى فرق مطلق عبر قنوات RGB حصراً
 * (ألفا لا يدخل أبداً — لا في العدّ ولا في الأقصى):
 *   diffCountInside   = عدد بكسلات الداخل بفرق ≠ 0 حرفياً (لا عتبة — دالة raw)
 *   diffRatioInside   = diffCountInside ÷ إجمالي بكسلات الداخل
 *   maxAbsDeltaInside = أقصى فرق قناة مطلق داخل القناع
 * القناع الفارغ: البسط 0 والمقام 0 ⇒ الكسر 0 لا NaN (تدقيق خاص صريح).
 */
export function pixelDiffStats(a: Uint8Array, b: Uint8Array, mask: MaskLike): PixelDiffStats {
  requireMask('pixelDiffStats', mask);
  requireRgba('pixelDiffStats', a, mask.width, mask.height, 'a');
  requireRgba('pixelDiffStats', b, mask.width, mask.height, 'b');
  let inside = 0;
  let diffCount = 0;
  let maxDelta = 0;
  const px = mask.width * mask.height;
  for (let p = 0; p < px; p++) {
    if (mask.data[p]! !== 255) continue;
    inside++;
    const o = p * 4;
    const delta = Math.max(
      Math.abs(a[o]! - b[o]!),
      Math.abs(a[o + 1]! - b[o + 1]!),
      Math.abs(a[o + 2]! - b[o + 2]!),
    );
    if (delta !== 0) diffCount++;
    if (delta > maxDelta) maxDelta = delta;
  }
  const diffRatioInside = inside === 0 ? 0 : diffCount / inside;
  return { diffCountInside: diffCount, diffRatioInside, maxAbsDeltaInside: maxDelta };
}
