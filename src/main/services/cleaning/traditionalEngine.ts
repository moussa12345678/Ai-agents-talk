// TraditionalEngine — STAGE 05 · PHASE 08 · FR-T5-008 (G07)
// المحرك التقليدي للمعالجة: عشر عمليات نقية + بوابة flat-fill التكيفية + الموزِّع الموحَّد.
// قوانين المحرك (ملزمة عند كل مدخل عام — أي خرق لها عيب تصميمي لا "تفصيل"):
//  1. bytes→bytes نقية حصراً: لا قاعدة بيانات ولا ملفات ولا مسارات ولا شبكة إطلاقاً —
//     المُستدعي هو من يخزّن النتيجة عبر المخزن (فصل المحرك عن كل تأثير خارجي).
//  2. قطبية القناع: بايت 255 = المنطقة المطلوب تعديلها، 0 = تُترك كما هي
//     (عقد 'alpha255-repaint' — مطابق لعقد maskOps.maskFromPng/maskToPng).
//  3. قانون الأبعاد عند كل مدخل يستقبل قناعاً/رقعة: أي تباين ⇒ رفض مصنَّف صريح
//     TRADITIONAL_DIMS_MISMATCH:… — أبداً تخمين resize أو تصحيح صامت.
//  4. الحتمية: رياضات المخازن الخام مفضَّلة (تطابق بتّي عابر للمنصات)؛ sharp فقط
//     حيث الرياضة مركّبة فعلاً — modulate/tint لتصحيح اللون ومرمّز PNG — مع تثبيت
//     خيوط/ذاكرة vips (ensureDeterministicSharp — قرار 08-6: الحتمية على حساب الإنتاجية).
//     عمليات مسار sharp مستقرة بتّياً داخل التشغيلة الواحدة؛ استقرار بتّي عابر للمنصات
//     غير مُدَّعى لها (توثيق صدق).
//  5. عدم التخريب (NFR-T5-001): الأصل لا يُطفَّر أبداً — كل عملية تعيد مخزناً جديداً
//     (copy-on-write؛ حتى applyPatches/cloneStamp تبنيان نسخة الخروج أولاً ثم تلصقان
//     عليها، فيبقى القراءة دائماً من الأصل والكتابة في النسخة).

import {
  TRADITIONAL_BOUNDS,
  TRADITIONAL_ENGINE_VERSION,
  validateTraditionalOp,
} from '../../../shared/cleaning/traditional';
import type {
  ImagePatch,
  PixelPoint,
  RectBox,
  Rgb,
  RgbaImage,
  TraditionalOp,
} from '../../../shared/cleaning/traditional';
import { analyzeFlatFill, countMaskPixels, pngToRgba } from '../editor/maskOps';
import type { FlatFillAnalysis, MaskBuffer } from '../editor/maskOps';

// ---------- القوانين المشتركة (تثبيت sharp + الأبعاد + النسخ والاستيفاء) ----------

/** قرار 08-6: الحتمية على حساب الإنتاجية — يُستدعى عند كل مدخل عام يمر عبر sharp. */
let deterministicPinned = false;

/** تثبيت idempotent لـ libvips: خيط واحد وبلا كاش — حتمية بتّية داخل التشغيلة. */
async function ensureDeterministicSharp(): Promise<void> {
  if (deterministicPinned) return;
  const sharp = (await import('sharp')).default;
  sharp.concurrency(1);
  sharp.cache(false);
  deterministicPinned = true;
}

/**
 * قانون الأبعاد (القناع): أي تباين بين القناع والصورة ⇒ رفض مصنَّف صريح
 * TRADITIONAL_DIMS_MISMATCH:mask=WxH,image=WxH — بأسلوب رمي المخزن الصاخب؛
 * لا تخمين resize إطلاقاً (المتصل هو من يصحّح).
 * الحسم المركزي 08-12/UV2: يشمل القانون الآن طول بيانات القناع نفسه
 * (data.length = w·h — قناع قصير/طويل كان يمر صامتاً فيحسب affectedPx كاذباً
 * أو يملأ جزئياً) — يغطي كل المداخل بما فيها الاستدعاء المباشر للدوال الخام.
 */
function assertSameDims(image: RgbaImage, mask: MaskBuffer): void {
  if (mask.width !== image.width || mask.height !== image.height) {
    throw new Error(`TRADITIONAL_DIMS_MISMATCH:mask=${mask.width}x${mask.height},image=${image.width}x${image.height}`);
  }
  if (mask.data.length !== mask.width * mask.height) {
    throw new Error(`TRADITIONAL_DIMS_MISMATCH:mask.data=${mask.data.length},expected=${mask.width * mask.height}`);
  }
}

/**
 * قانون بايتات الصورة/الرقعة (نفس عائلة TRADITIONAL_DIMS_MISMATCH): الطول الفعلي
 * للمخزن يجب أن يساوي width·height·4 المعلَن — يمنع القراءة خارج الحدود على مخازن
 * مزوَّرة (المدقق النقي يفحص بايتات الرُّقع؛ هذا الحارس يغطي الصورة الأساس والاستدعاء
 * المباشر للدوال الخام). DIMS_MISMATCH محجوز للمحرك حرفياً (تعليق العقد المشترك).
 */
function assertRgbaBytes(img: RgbaImage, name: string): void {
  const expected = img.width * img.height * 4;
  if (img.rgba.length !== expected) {
    throw new Error(`TRADITIONAL_DIMS_MISMATCH:${name}.rgba=${img.rgba.length},expected=${expected}`);
  }
}

/** نسخة جديدة كاملة (copy-on-write) — الأصل لا يُلمس أبداً (NFR-T5-001). */
function cloneImage(image: RgbaImage): RgbaImage {
  return { width: image.width, height: image.height, rgba: new Uint8Array(image.rgba) };
}

/**
 * الصيغة المجمدة للاستيفاء بألفا القناع (كل عمليات الدمج الخام):
 *   out_c = Math.round(dst_c + (src_c − dst_c)·alpha / 255)
 * الضرب (src_c−dst_c)·alpha عدد صحيح ≤ 255·255 (تمثيل مضبوط) ثم قسمة واحدة على 255 —
 * Math.round نصف-الأعلى — حتمي بتّياً على كل منصة (IEEE-754). alpha = 0 ⇒ البايت كما دخل.
 */
function lerp255(dst: number, src: number, alpha: number): number {
  return Math.round(dst + ((src - dst) * alpha) / 255);
}

/** قصّ إلى نطاق البايت — لب الصيغ المجمدة (نتائج مركّبة قد تتجاوز 255). */
function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * دمج طبقة كاملة الأبعاد فوق الأساس عبر مصفوفة ألفا (القلب المشترك للسِدر):
 * كل القنوات الأربع تستوفى بالصيغة المجمدة lerp255 — ألفا 0 ⇒ البايت كما دخل حرفياً.
 */
function blendOverlayThroughAlpha(base: RgbaImage, overlay: Uint8Array, alpha: Uint8Array): RgbaImage {
  const out = new Uint8Array(base.rgba);
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i]!;
    if (a === 0) continue;
    const p = i * 4;
    out[p] = lerp255(base.rgba[p]!, overlay[p]!, a);
    out[p + 1] = lerp255(base.rgba[p + 1]!, overlay[p + 1]!, a);
    out[p + 2] = lerp255(base.rgba[p + 2]!, overlay[p + 2]!, a);
    out[p + 3] = lerp255(base.rgba[p + 3]!, overlay[p + 3]!, a);
  }
  return { width: base.width, height: base.height, rgba: out };
}

// ---------- التمويه (نواة صندوقية نقية على ألفا القناع — بلا vips) ----------

/** عدد مرات تكرار نواة التمويه: مرتان (تنعيم أقرب لغاوس بتكلفة صندوقية — قرار 08). */
const FEATHER_ITERATIONS = 2;

/**
 * featherMaskAlpha — النواة المجمدة (حتمية بتّياً، JS خالص بلا vips):
 * - النواة: صندوق قابل للفصل [1×(2r+1)] ثم [(2r+1)×1]، العينة خارج الصورة تُحتسب
 *   صفراً (امتداد صفري — القاسم ثابت 2r+1 دائماً)، والقيمة = Math.round(المجموع/(2r+1)).
 * - الامتداد الصفري مقصود: هو ما يجعل حدود الرقعة/اللوحة تولّد منحدر ألفا فعلياً
 *   (متطلب blendEdges) بدل تمديد القيم الحدودية.
 * - خريطة radius→iterations المجمدة: r ≤ 0 ⇒ لا تمويه (نسخة حرفية)؛ r ≥ 1 ⇒
 *   تمريرتان (أفقي+عمودي لكل تمريرة). r يُقرَّب لعدد صحيح ويُقصّ إلى نطاق العقد
 *   [0,100] (حارس الاستدعاء المباشر؛ المدقق النقي هو البوابة الفعلية عند الموزِّع).
 */
function featherMaskAlpha(mask: MaskBuffer, radius: number): MaskBuffer {
  const r = Math.min(
    TRADITIONAL_BOUNDS.featherRadius[1],
    Math.max(TRADITIONAL_BOUNDS.featherRadius[0], Math.round(radius)),
  );
  if (r === 0) return { width: mask.width, height: mask.height, data: new Uint8Array(mask.data) };
  const { width: w, height: h } = mask;
  let buf: Uint8Array = new Uint8Array(mask.data);
  for (let iter = 0; iter < FEATHER_ITERATIONS; iter++) {
    buf = boxBlurAxis(buf, w, h, r, true);
    buf = boxBlurAxis(buf, w, h, r, false);
  }
  return { width: w, height: h, data: buf };
}

/** مرور صندوقي واحد (أفقي أو عمودي) بنافذة منزلقة مجموع صحيح — امتداد صفري. */
function boxBlurAxis(src: Uint8Array, w: number, h: number, r: number, horizontal: boolean): Uint8Array {
  const out = new Uint8Array(src.length);
  const win = 2 * r + 1;
  if (horizontal) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = 0; k <= r; k++) sum += k < w ? src[row + k]! : 0;
      for (let x = 0; x < w; x++) {
        out[row + x] = Math.round(sum / win);
        const leave = x - r;
        const enter = x + r + 1;
        sum -= leave >= 0 ? src[row + leave]! : 0;
        sum += enter < w ? src[row + enter]! : 0;
      }
    }
  } else {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = 0; k <= r; k++) sum += k < h ? src[k * w + x]! : 0;
      for (let y = 0; y < h; y++) {
        out[y * w + x] = Math.round(sum / win);
        const leave = y - r;
        const enter = y + r + 1;
        sum -= leave >= 0 ? src[leave * w + x]! : 0;
        sum += enter < h ? src[enter * w + x]! : 0;
      }
    }
  }
  return out;
}

// ---------- العمليات العشر — المسار الخام (رياضات مخازن، تطابق بتّي) ----------

/**
 * solid-fill (مسار خام): تعبئة لونية عبر القناع. التعبئة معتمة (Rgb بلا ألفا) فألفا
 * الهدف تنجذب إلى 255 بنفس lerp. خارج القناع (ألفا 0) البايتات كما دخلت حرفياً.
 * NFR-T5-001: يعيد مخزناً جديداً؛ الأصل لا يُطفَّر.
 */
export function applySolidFill(image: RgbaImage, mask: MaskBuffer, color: Rgb): RgbaImage {
  assertRgbaBytes(image, 'image');
  assertSameDims(image, mask);
  const out = new Uint8Array(image.rgba);
  for (let i = 0; i < mask.data.length; i++) {
    const alpha = mask.data[i]!;
    if (alpha === 0) continue;
    const p = i * 4;
    out[p] = lerp255(image.rgba[p]!, color.r, alpha);
    out[p + 1] = lerp255(image.rgba[p + 1]!, color.g, alpha);
    out[p + 2] = lerp255(image.rgba[p + 2]!, color.b, alpha);
    out[p + 3] = lerp255(image.rgba[p + 3]!, 255, alpha);
  }
  return { width: image.width, height: image.height, rgba: out };
}

/**
 * sampled-fill (مسار خام): قراءة بكسل مباشرة عند (x,y) — الإحداثيات مؤشرات بكسل صحيحة
 * بعقد العقد المشترك (Math.round يجعل الاستدعاء المباشر غير الصحيح حتمياً لا NaN صامتاً)،
 * ثم تعبئة صلبة بذلك اللون (RGB فقط — التعبئة معتمة). خارج الحدود ⇒ رفض مصنَّف.
 */
export function applySampledFill(
  image: RgbaImage,
  mask: MaskBuffer,
  source: { sample: PixelPoint } | { color: Rgb },
): RgbaImage {
  assertRgbaBytes(image, 'image');
  if ('sample' in source) {
    // الحسم المركزي 08-12/UV1: حارس اللانهية — مقارنات NaN كلها كاذبة فكانت تخطف
    // الاستدعاء المباشر إلى تعبئة صامتة (مؤشر غير معرّف)؛ الصخب على الصمت.
    if (!Number.isFinite(source.sample.x) || !Number.isFinite(source.sample.y)) {
      throw new Error('TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample');
    }
    const sx = Math.round(source.sample.x);
    const sy = Math.round(source.sample.y);
    if (sx < 0 || sy < 0 || sx >= image.width || sy >= image.height) {
      throw new Error(`TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample`);
    }
    const p = (sy * image.width + sx) * 4;
    return applySolidFill(image, mask, { r: image.rgba[p]!, g: image.rgba[p + 1]!, b: image.rgba[p + 2]! });
  }
  return applySolidFill(image, mask, source.color);
}

/**
 * gradient-fill (مسار خام) — الصيغة المجمدة:
 * - t = إسقاط dot-product للبكسل (بمؤشره الصحيح x,y) على المحور a→b مقسوماً على |ab|²،
 *   مقصوص إلى [0,1]: t = clamp(((x−ax)·abx + (y−ay)·aby) / ab², 0, 1).
 * - المحور المتلاشي (a ≡ b — يرفضه المدقق عند الموزِّع): t = 0 (لون from الموحد) —
 *   قاعدة الاستدعاء المباشر الحتمية بدل قسمة على صفر.
 * - لون البكسل: c = Math.round(from + (to−from)·t) لكل قناة، ثم استيفاء lerp بألفا
 *   القناع (خارج القناع بتّياً كما دخل). a/b مؤشرات صحيحة داخل الصورة عند الموزِّع.
 */
export function applyGradientFill(
  image: RgbaImage,
  mask: MaskBuffer,
  params: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint },
): RgbaImage {
  assertRgbaBytes(image, 'image');
  assertSameDims(image, mask);
  const { from, to, a, b } = params;
  const ax = Math.round(a.x);
  const ay = Math.round(a.y);
  const abx = Math.round(b.x) - ax;
  const aby = Math.round(b.y) - ay;
  const ab2 = abx * abx + aby * aby;
  const out = new Uint8Array(image.rgba);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const i = y * image.width + x;
      const alpha = mask.data[i]!;
      if (alpha === 0) continue;
      const t = ab2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * abx + (y - ay) * aby) / ab2));
      const p = i * 4;
      const cr = Math.round(from.r + (to.r - from.r) * t);
      const cg = Math.round(from.g + (to.g - from.g) * t);
      const cb = Math.round(from.b + (to.b - from.b) * t);
      out[p] = lerp255(image.rgba[p]!, cr, alpha);
      out[p + 1] = lerp255(image.rgba[p + 1]!, cg, alpha);
      out[p + 2] = lerp255(image.rgba[p + 2]!, cb, alpha);
      out[p + 3] = lerp255(image.rgba[p + 3]!, 255, alpha);
    }
  }
  return { width: image.width, height: image.height, rgba: out };
}

/**
 * clone-stamp (مسار خام): نسخ بايتي 4-قنوات من srcBox إلى (dstX,dstY). القراءة من
 * الأصل والكتابة في نسخة الخروج ⇒ التداخل src/dst سليم بلا تلطخ (smear). الموضِّع
 * يضمن الاحتواء الكامل للمصدر والمقصد؛ القص هنا دفاع للاستدعاء المباشر فقط.
 */
export function cloneStamp(image: RgbaImage, params: { srcBox: RectBox; dstX: number; dstY: number }): RgbaImage {
  assertRgbaBytes(image, 'image');
  const { srcBox, dstX, dstY } = params;
  const out = new Uint8Array(image.rgba);
  // الحسم المركزي 08-12/UV3: حلقات O(المساحة المقصوصة) لا O(مساحة الصندوق المعلَنة) —
  // استدعاء مباشر بصندوق 1e9×1e9 كان يدور ~11.8 ثانية (الموزّع يحتويه بالمدقق؛
  // هذا حارس الاستدعاء المباشر): قيِّد نطاقَي j/i إلى تقاطع المصدر/المقصد مع الصورة.
  const jStart = Math.max(0, -srcBox.y, -dstY);
  const jEnd = Math.min(srcBox.h, image.height - srcBox.y, image.height - dstY);
  const iStart = Math.max(0, -srcBox.x, -dstX);
  const iEnd = Math.min(srcBox.w, image.width - srcBox.x, image.width - dstX);
  for (let j = jStart; j < jEnd; j++) {
    const sy = srcBox.y + j;
    const dy = dstY + j;
    for (let i = iStart; i < iEnd; i++) {
      const sx = srcBox.x + i;
      const dx = dstX + i;
      const dst = (dy * image.width + dx) * 4;
      const src = (sy * image.width + sx) * 4;
      out[dst] = image.rgba[src]!;
      out[dst + 1] = image.rgba[src + 1]!;
      out[dst + 2] = image.rgba[src + 2]!;
      out[dst + 3] = image.rgba[src + 3]!;
    }
  }
  return { width: image.width, height: image.height, rgba: out };
}

/**
 * region-crop (مسار خام): نسخ بايتي لمنطقة فرعية (row-set عبر subarray — بلا أي تحويل).
 * الصندوق يُقصّ إلى حدود الصورة دفاعياً (الموزِّع يضمن الاحتواء)؛ القصعة الفارغة
 * (استدعاء مباشر) تعيد 0×0 — دالة كلية حتمية.
 */
export function cropRegion(image: RgbaImage, box: RectBox): RgbaImage {
  assertRgbaBytes(image, 'image');
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(image.width, Math.ceil(box.x + box.w));
  const y1 = Math.min(image.height, Math.ceil(box.y + box.h));
  const w = Math.max(0, x1 - x0);
  const h = Math.max(0, y1 - y0);
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const src = ((y0 + y) * image.width + x0) * 4;
    rgba.set(image.rgba.subarray(src, src + w * 4), y * w * 4);
  }
  return { width: w, height: h, rgba };
}

/**
 * patch (مسار خام): لصق خام مرتَّب — ترتيب المصفوفة هو ترتيب التطبيق حرفياً (لاحق يطغى
 * على سابقه عند التداخل). نسخة الخروج تُبنى أولاً ثم يُلصق عليها؛ الرُّقع والصورة
 * الأصل لا تُلمس. الموزِّع يضمن احتواء كل رقعة؛ القص دفاعي للاستدعاء المباشر.
 */
export function applyPatches(image: RgbaImage, patches: Array<{ patch: ImagePatch; left: number; top: number }>): RgbaImage {
  assertRgbaBytes(image, 'image');
  const out = new Uint8Array(image.rgba);
  for (const { patch, left, top } of patches) {
    assertRgbaBytes(patch, 'patch');
    const xEnd = Math.min(image.width, left + patch.width);
    const yEnd = Math.min(image.height, top + patch.height);
    for (let y = Math.max(0, top); y < yEnd; y++) {
      for (let x = Math.max(0, left); x < xEnd; x++) {
        const dst = (y * image.width + x) * 4;
        const src = ((y - top) * patch.width + (x - left)) * 4;
        out[dst] = patch.rgba[src]!;
        out[dst + 1] = patch.rgba[src + 1]!;
        out[dst + 2] = patch.rgba[src + 2]!;
        out[dst + 3] = patch.rgba[src + 3]!;
      }
    }
  }
  return { width: image.width, height: image.height, rgba: out };
}

/**
 * masked-blend (مسار خام): استيفاء الرقعة فوق الأساس بألفا القناع لكل بكسل —
 * out_c = Math.round(dst_c + (src_c − dst_c)·alpha/255) للقنوات الأربع.
 * قانون الأبعاد الثلاثي: base = patch = mask حرفياً (رفض مصنَّف عند أي تباين).
 * featherRadius اختياري: إن حُدِّد (> 0) تُريَّش ألفا القناع أولاً (featherMaskAlpha).
 */
export function maskedBlend(
  base: RgbaImage,
  patch: ImagePatch,
  mask: MaskBuffer,
  featherRadius?: number,
): RgbaImage {
  assertRgbaBytes(base, 'base');
  assertRgbaBytes(patch, 'patch');
  if (patch.width !== base.width || patch.height !== base.height) {
    throw new Error(`TRADITIONAL_DIMS_MISMATCH:patch=${patch.width}x${patch.height},image=${base.width}x${base.height}`);
  }
  assertSameDims(base, mask);
  const alpha =
    featherRadius !== undefined && featherRadius > 0 ? featherMaskAlpha(mask, featherRadius).data : mask.data;
  return blendOverlayThroughAlpha(base, patch.rgba, alpha);
}

/**
 * alpha-composite (مسار خام) — صيغة Porter-Duff-over غير-المضروبة-مسبقاً الصحيحة
 * (الحسم المركزي 08-11 — أُصلحت في المركز بعد ملاحظة صدق G07-UV1: الصيغة الحرفية
 * الأولى من موجّه المواصفة كانت تدخل RGB المصدر غير مشروط بألفاه فيلوّث بكسلاً
 * شفافاً الوجهة — أُصلحت هنا بالصيغة النصّية):
 *   sa  = min(255, Math.round(src_a · opacity))          (ألفا المصدر الفعّالة)
 *   inv = 255 − sa
 *   out_a = min(255, sa + Math.round(dst_a · inv / 255))
 *   out_a = 0 ⇒ out_c = 0                                (كلتاهما شفافة)
 *   وإلا:  out_c = min(255, Math.round((src_c · sa + Math.round(dst_c · dst_a · inv / 255)) / out_a))
 * كل خطوة تقريب Math.round نصف-الأعلى مجمّدة بالاسم — حتمي بتّياً (IEEE-754).
 * الحالات المرجعية المثبتة بالاختبار: مصدر معتم ⇒ استبدال تام (out=src) ·
 * مصدر شفاف تماماً ⇒ الوجهة محفوظة بايت-ببايت (out=dst) · أساس معتم ⇒ المزج
 * الكلاسيكي round((src_c·sa + dst_c·inv)/255).
 * opacity تُقصّ إلى نطاق العقد [0,1] (حارس الاستدعاء المباشر؛ الموزِّع هو البوابة).
 * الموزِّع يضمن احتواء الرقعة كاملاً؛ القص دفاعي.
 */
export function compositeRgba(
  base: RgbaImage,
  patch: ImagePatch,
  opts: { left: number; top: number; opacity: number },
): RgbaImage {
  assertRgbaBytes(base, 'base');
  assertRgbaBytes(patch, 'patch');
  const opacity = Math.min(TRADITIONAL_BOUNDS.opacity[1], Math.max(TRADITIONAL_BOUNDS.opacity[0], opts.opacity));
  const out = new Uint8Array(base.rgba);
  const xEnd = Math.min(base.width, opts.left + patch.width);
  const yEnd = Math.min(base.height, opts.top + patch.height);
  for (let y = Math.max(0, opts.top); y < yEnd; y++) {
    for (let x = Math.max(0, opts.left); x < xEnd; x++) {
      const dst = (y * base.width + x) * 4;
      const src = ((y - opts.top) * patch.width + (x - opts.left)) * 4;
      const sa = clamp255(Math.round(patch.rgba[src + 3]! * opacity));
      const inv = 255 - sa;
      const outA = clamp255(sa + Math.round((base.rgba[dst + 3]! * inv) / 255));
      out[dst + 3] = outA;
      if (outA === 0) {
        out[dst] = 0;
        out[dst + 1] = 0;
        out[dst + 2] = 0;
        continue;
      }
      for (let c = 0; c < 3; c++) {
        const srcC = patch.rgba[src + c]!;
        const dstC = base.rgba[dst + c]!;
        const dstA = base.rgba[dst + 3]!;
        const dstTerm = Math.round((dstC * dstA * inv) / 255);
        out[dst + c] = clamp255(Math.round((srcC * sa + dstTerm) / outA));
      }
    }
  }
  return { width: base.width, height: base.height, rgba: out };
}

/**
 * edge-blend (مسار خام): دمج الرقعة فوق الأساس عبر قناع full-canvas مشتق من حدود
 * الرقعة عند (0,0) + featherRadius: 255 داخل مستطيل الرقعة، 0 خارجه، ثم تمويه
 * صندوقي (منحدر ألفا). خارج نطاق التمويه — وخارج حدود الرقعة قطعاً — البايتات كما
 * دخلت حرفياً؛ داخل حدود الرقعة يستوفى البكسل عبر lerp بألفا المنحدر (الحدود الناعمة).
 * الرقعة full-surface عند الموزِّع (أبعادها = الأساس — PATCH_DIMS_INVALID@patch)؛
 * الاستدعاء المباشر برقعة أصغر: مرساة (0,0) مع قصّ دفاعي.
 */
export function blendEdges(base: RgbaImage, patch: ImagePatch, featherRadius: number): RgbaImage {
  assertRgbaBytes(base, 'base');
  assertRgbaBytes(patch, 'patch');
  const mask: MaskBuffer = { width: base.width, height: base.height, data: new Uint8Array(base.width * base.height) };
  const pw = Math.min(patch.width, base.width);
  const ph = Math.min(patch.height, base.height);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) mask.data[y * base.width + x] = 255;
  }
  const alpha = featherMaskAlpha(mask, featherRadius).data;
  const out = new Uint8Array(base.rgba);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const i = y * base.width + x;
      const a = alpha[i]!;
      if (a === 0) continue;
      const p = i * 4;
      const q = (y * patch.width + x) * 4;
      out[p] = lerp255(base.rgba[p]!, patch.rgba[q]!, a);
      out[p + 1] = lerp255(base.rgba[p + 1]!, patch.rgba[q + 1]!, a);
      out[p + 2] = lerp255(base.rgba[p + 2]!, patch.rgba[q + 2]!, a);
      out[p + 3] = lerp255(base.rgba[p + 3]!, patch.rgba[q + 3]!, a);
    }
  }
  return { width: base.width, height: base.height, rgba: out };
}

// ---------- تصحيح اللون (مسار sharp — الرياضة المركّبة الوحيدة) ----------

/**
 * color-correction (مسار sharp): modulate {brightness, saturation, hue} ثم tint —
 * ترتيب الأنبوب مجمَّد: modulate أولاً ثم tint. يعمل على نسخة (Buffer.from نسخة —
 * الأصل لا يُمرَّر لـ sharp أصلاً). القناع إن حُدِّد: المصحَّح يُدمج فوق الأصل عبر
 * masked-blend — خارج القناع بتّياً كما دخل؛ القناع null ⇒ التصحيح على الصورة كلها.
 * فراغ الحقول كلها (يرفضه المدقق عند الموزِّع) ⇒ محاكاة صريحة نسخة كما هي.
 * صدق الحتمية: مستقر بتّياً داخل التشغيلة (vips مثبت)؛ الاستقرار عابر المنصات
 * غير مُدَّعى (sharp/libvips إصدار-ومنصة).
 */
export async function applyColorCorrection(
  image: RgbaImage,
  mask: MaskBuffer | null,
  params: { brightness?: number; saturation?: number; hue?: number; tint?: Rgb },
): Promise<RgbaImage> {
  assertRgbaBytes(image, 'image');
  if (mask !== null) assertSameDims(image, mask);
  const hasModulate =
    params.brightness !== undefined || params.saturation !== undefined || params.hue !== undefined;
  const hasTint = params.tint !== undefined;
  if (!hasModulate && !hasTint) return cloneImage(image);
  await ensureDeterministicSharp();
  const sharp = (await import('sharp')).default;
  let pipe = sharp(Buffer.from(image.rgba), {
    raw: { width: image.width, height: image.height, channels: 4 },
  });
  if (hasModulate) {
    pipe = pipe.modulate({
      brightness: params.brightness ?? 1,
      saturation: params.saturation ?? 1,
      hue: params.hue ?? 0,
    });
  }
  if (hasTint) {
    pipe = pipe.tint({ r: params.tint!.r, g: params.tint!.g, b: params.tint!.b });
  }
  const { data, info } = await pipe.raw().toBuffer({ resolveWithObject: true });
  if (info.width !== image.width || info.height !== image.height || info.channels !== 4) {
    throw new Error(
      `TRADITIONAL_DIMS_MISMATCH:sharp=${info.width}x${info.height}x${info.channels},image=${image.width}x${image.height}x4`,
    );
  }
  const corrected = new Uint8Array(data);
  if (mask === null) return { width: image.width, height: image.height, rgba: corrected };
  return blendOverlayThroughAlpha(image, corrected, mask.data);
}

// ---------- بوابة flat-fill التكيفية (BT A4 — موفّر التكلفة) ----------

/** قرار بوابة flat-fill: العتبة التكيفية + الفرع + انحرافات القنوات الأصلية. */
export interface FlatFillDecision {
  isFlat: boolean;
  fillColor: Rgb | null;
  std: number;
  stdOfChannels: number;
  adaptiveThreshold: number;
  branch: 'tight' | 'uniform';
  /** انحرافات القنوات كما أعادها المحلل — غائبة عند مسارات الرفض المبكر (لا اختلاق). */
  stdR?: number;
  stdG?: number;
  stdB?: number;
}

/**
 * decideFlatFill — بوابة BT A4 التكيفية:
 * - stdOfChannels = الانحراف المجتمعي (÷3) على [stdR, stdG, stdB] — تفسيرنا الموثق
 *   لصيغة "الانحراف الخارجي" (الحقائق نفسها مستقاة clean-room من تحليل مرجع P04:
 *   docs/stage-05/references/reference-analysis.md §1.3 — الثوابت 7/10 وقاعدة
 *   "الانحراف بين القنوات" حقائق BT معتمدة؛ صيغة الانحراف الخارجي بالضبط تفسير
 *   موثق منّا لا من المرجع).
 * - adaptiveThreshold = stdOfChannels > 1 ? 7 : 10 (فرع 'tight' مقابل 'uniform').
 * - isFlat = std < adaptiveThreshold بمقارنة صارمة — مرآة مقارنة المحلل نفسه.
 * - مسارات الرفض المبكر في المحلل (لا عينات كافية): std = ∞ ⇒ stdOfChannels = ∞
 *   (مرآة الحارس) ⇒ غير مسطحة دائماً — بلا اختلاق أرقام.
 */
export function decideFlatFill(image: RgbaImage, mask: MaskBuffer): FlatFillDecision {
  assertRgbaBytes(image, 'image');
  assertSameDims(image, mask);
  const analysis: FlatFillAnalysis = analyzeFlatFill(image, mask);
  const { stdR, stdG, stdB } = analysis;
  let stdOfChannels = Infinity; // مسارات الرفض المبكر في المحلل — مرآة std=∞
  if (stdR !== undefined && stdG !== undefined && stdB !== undefined) {
    const mean = (stdR + stdG + stdB) / 3;
    stdOfChannels = Math.sqrt(((stdR - mean) ** 2 + (stdG - mean) ** 2 + (stdB - mean) ** 2) / 3);
  }
  const adaptiveThreshold = stdOfChannels > 1 ? 7 : 10;
  return {
    isFlat: analysis.std < adaptiveThreshold,
    fillColor: analysis.fillColor,
    std: analysis.std,
    stdOfChannels,
    adaptiveThreshold,
    branch: adaptiveThreshold === 7 ? 'tight' : 'uniform',
    stdR,
    stdG,
    stdB,
  };
}

/**
 * fillFlatIfFlat — توليفة موفّر التكلفة A4: البوابة ثم — إن كانت المسطحة — تعبئة صلبة
 * بلون الجوف (صفر AI/شبكة). غير المسطحة ⇒ filled=false مع نسخة جديدة من الصورة
 * (قانون copy-on-write: كل دالة عامة تعيد مخزناً جديداً حتى عند عدم التغيير).
 */
export function fillFlatIfFlat(
  image: RgbaImage,
  mask: MaskBuffer,
): { filled: boolean; image: RgbaImage; decision: FlatFillDecision } {
  const decision = decideFlatFill(image, mask);
  if (decision.isFlat && decision.fillColor !== null) {
    return { filled: true, image: applySolidFill(image, mask, decision.fillColor), decision };
  }
  return { filled: false, image: cloneImage(image), decision };
}

// ---------- المرمّز (PNG عبر sharp — نفس مسار maskOps) ----------

/** فك PNG إلى RgbaImage — تغليف pngToRgba (ensureAlpha ⇒ 4 قنوات دائماً). */
export async function decodeImagePng(png: Uint8Array): Promise<RgbaImage> {
  await ensureDeterministicSharp();
  const { width, height, rgba } = await pngToRgba(png);
  return { width, height, rgba };
}

/**
 * ترميز RgbaImage إلى PNG (sharp raw→png — نفس مسار maskToPng). صدق الحتمية كما
 * في applyColorCorrection: مستقر بتّياً داخل التشغيلة؛ عابر المنصات غير مُدَّعى.
 */
export async function encodeImagePng(image: RgbaImage): Promise<Uint8Array> {
  assertRgbaBytes(image, 'image');
  await ensureDeterministicSharp();
  const sharp = (await import('sharp')).default;
  const out = await sharp(Buffer.from(image.rgba), {
    raw: { width: image.width, height: image.height, channels: 4 },
  })
    .png()
    .toBuffer();
  return new Uint8Array(out);
}

// ---------- الموزِّع الموحَّد (البوابة الكاملة قبل أي توزيع) ----------

/** المداخل المقنَّعة: القناع إلزامي — null ⇒ رفض مصنَّف (OP_MALFORMED@mask). */
function requireMask(mask: MaskBuffer | null): MaskBuffer {
  if (mask === null) throw new Error('TRADITIONAL_OP_INVALID:OP_MALFORMED@mask');
  return mask;
}

function metaOf(
  op: TraditionalOp['op'],
  affectedPx: number,
): { op: TraditionalOp['op']; affectedPx: number; engineVersion: number } {
  return { op, affectedPx, engineVersion: TRADITIONAL_ENGINE_VERSION };
}

/**
 * runTraditionalOp — الموزِّع الموحَّد، بواباته بالترتيب الحرفي:
 *  1. ensureDeterministicSharp (تثبيت idempotent).
 *  2. قانون بايتات الصورة (الطول = width·height·4).
 *  3. validateTraditionalOp(op, dims الصورة) — أول مشكلة ⇒
 *     Error('TRADITIONAL_OP_INVALID:<code>@<field>') بأسلوب المخزن المصنَّف.
 *  4. قانون الأبعاد: قناع غير معدوم (لأي عملية) ⇒ assertSameDims؛ والعمليات
 *     المقنَّعة (solid-fill/sampled-fill/gradient-fill/masked-blend) يُلزم قناعها
 *     بالحضور (null ⇒ OP_MALFORMED@mask). العمليات غير المقنَّعة تقبل قناعاً
 *     معدوماً (وتتجاهله) — وإن مُرِّر قناع غير معدوم فتطبيق قانون الأبعاد عليه
 *     أيضاً (الصخب على الصمت).
 *  5. التوزيع الحرفي على وسم العقد المشترك — لا ابتكار وسوم.
 *  6. meta.affectedPx: العمليات المقنَّعة ⇒ countMaskPixels(mask)؛ تصحيح اللون
 *     بلا قناع ⇒ كل البكسلات؛ اللصق ⇒ مساحة الرُّقع الملصوقة (بترتيب المصفوفة)؛
 *     clone-stamp/region-crop ⇒ مساحة الصندوق. engineVersion من العقد المشترك.
 */
export async function runTraditionalOp(
  image: RgbaImage,
  mask: MaskBuffer | null,
  op: TraditionalOp,
): Promise<{ image: RgbaImage; meta: { op: TraditionalOp['op']; affectedPx: number; engineVersion: number } }> {
  await ensureDeterministicSharp();
  assertRgbaBytes(image, 'image');
  const issue = validateTraditionalOp(op, { width: image.width, height: image.height });
  if (issue !== null) throw new Error(`TRADITIONAL_OP_INVALID:${issue.code}@${issue.field}`);
  if (mask !== null) assertSameDims(image, mask);
  switch (op.op) {
    case 'solid-fill': {
      const m = requireMask(mask);
      return { image: applySolidFill(image, m, op.color), meta: metaOf(op.op, countMaskPixels(m)) };
    }
    case 'sampled-fill': {
      const m = requireMask(mask);
      const source: { sample: PixelPoint } | { color: Rgb } =
        op.sample !== undefined ? { sample: op.sample } : { color: op.color! };
      return { image: applySampledFill(image, m, source), meta: metaOf(op.op, countMaskPixels(m)) };
    }
    case 'gradient-fill': {
      const m = requireMask(mask);
      return {
        image: applyGradientFill(image, m, { from: op.from, to: op.to, a: op.a, b: op.b }),
        meta: metaOf(op.op, countMaskPixels(m)),
      };
    }
    case 'color-correction': {
      const corrected = await applyColorCorrection(image, mask, {
        brightness: op.brightness,
        saturation: op.saturation,
        hue: op.hue,
        tint: op.tint,
      });
      const affectedPx = mask !== null ? countMaskPixels(mask) : image.width * image.height;
      return { image: corrected, meta: metaOf(op.op, affectedPx) };
    }
    case 'alpha-composite': {
      const affectedPx = op.patch.width * op.patch.height;
      return {
        image: compositeRgba(image, op.patch, { left: op.left, top: op.top, opacity: op.opacity ?? 1 }),
        meta: metaOf(op.op, affectedPx),
      };
    }
    case 'edge-blend': {
      const affectedPx = op.patch.width * op.patch.height;
      return { image: blendEdges(image, op.patch, op.featherRadius), meta: metaOf(op.op, affectedPx) };
    }
    case 'clone-stamp': {
      const affectedPx = op.srcBox.w * op.srcBox.h;
      return {
        image: cloneStamp(image, { srcBox: op.srcBox, dstX: op.dstX, dstY: op.dstY }),
        meta: metaOf(op.op, affectedPx),
      };
    }
    case 'masked-blend': {
      const m = requireMask(mask);
      return { image: maskedBlend(image, op.patch, m, op.featherRadius), meta: metaOf(op.op, countMaskPixels(m)) };
    }
    case 'region-crop': {
      const affectedPx = op.box.w * op.box.h;
      return { image: cropRegion(image, op.box), meta: metaOf(op.op, affectedPx) };
    }
    case 'patch': {
      let affectedPx = 0;
      for (const entry of op.patches) affectedPx += entry.patch.width * entry.patch.height;
      return { image: applyPatches(image, op.patches), meta: metaOf(op.op, affectedPx) };
    }
  }
}
