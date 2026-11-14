// محوّل القناع بين دلالات Zenith ومزودي الترميم — STAGE 05 · PHASE 09 (FR-T5-004 · S5-004)
// القوانين (مجمّدة):
// (1) قناة ألفا وحدها هي ناقل القناع — R=G=B=255 في مدخلات Zenith (maskOps.maskToPng)؛
//     قراءة أي قناة أخرى = فخ المسح الكامل (درس P08).
// (2) 'threshold-resmooth' := عتبة ≥128 إلى ثنائي نقي بلا أي تنعيم مورفولوجي —
//     التنعيم بالتصويت الأغلبي يحذف خطوط 1px وبقع الغبار المثبتة بالذهب
//     (حسم مركزي 09-4، تقرير H05 A2-1).
// (3) 'passthrough' := تحويل قناتي حرفي للبايتات (قوة التدرج موثقة لدى Stability).
// (4) imageDims = أبعاد الطلب بعد الخطة (لا المصدر) — حسم 09-5.
// (5) لا شبكة ولا ملفات — نقاء كامل (قانون P08).
// عقد الحدود:
// - كل رميٍ هنا يحمل بادئة مصنَّفة (MASK_DECODE_FAILED / MASK_RESIZE_FAILED /
//   MASK_DIMS_MISMATCH / MASK_SPEC_FROM_INVALID / MASK_SPEC_SEMANTICS_MISMATCH /
//   MASK_ENCODE_FAILED / MASK_ENCODE_DIMS_MISMATCH) — المهايئ (inpaintingAdapters.ts)
//   يلتقطها ويحوّلها إلى AiError بأكواد ai.ts الاثني عشر (AI_PROVIDER_ERROR عموماً)؛
//   هذه الوحدة لا تستورد errors.ts كي تبقى نقية قابلة للاختبار دونياً.
// - سقف بايتات القناع (spec.maxMaskBytes) لا يُفحص هنا: المهايئ يملكه ويقيسه على
//   بايتات الخرج النهائية (حسم 09-17 / تقرير H05 A2-5#7) — المحوّل محكوم بالمواصفة وحدها.

import type { MaskConversionSpec, MaskConverter } from '../../../../shared/contracts/cleaning';
import { pngToRgba } from '../../editor/maskOps';

// ---- تثبيت sharp الحتمي (نمط traditionalEngine.ts:41-47 — خاص بهذه الوحدة، لا استيراد متبادل) ----

let deterministicPinned = false;

/** تثبيت idempotent لـ libvips: خيط واحد وبلا كاش — حتمية بتّية داخل التشغيلة (قرار 08-6). */
async function ensureDeterministicSharp(): Promise<void> {
  if (deterministicPinned) return;
  const sharp = (await import('sharp')).default;
  sharp.concurrency(1);
  sharp.cache(false);
  deterministicPinned = true;
}

/** ختم إصدار المحوّل — يردده سجل التشخيص واختبارات الذهاب-والإياب (النصف المحلي من مسبار V2). */
export const MASK_CONVERTER_VERSION = 'mask-conv:v1';

/** فك PNG القناع مع تصنيف الفشل — المدخل الفارغ/الفسيد يُرمى ببادئة MASK_DECODE_FAILED. */
async function decodeMaskPng(zenithMaskPng: Uint8Array): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  if (zenithMaskPng.byteLength === 0) {
    throw new Error('MASK_DECODE_FAILED:empty');
  }
  try {
    return await pngToRgba(zenithMaskPng);
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    throw new Error(`MASK_DECODE_FAILED:${cause}`);
  }
}

/**
 * convertMaskToProvider — تحويل قناع Zenith (alpha255-repaint) إلى دلالة المزود الهدف.
 * رياضيات بايتات خام حصراً — لا تحويل فضاء لوني إطلاقاً (بايت القناع هو بايت الألفا الخام).
 * قانون الأبعاد: تباين القناع مع imageDims ⇒ رفض مصنَّف صريح، إلا إذا أجازت المواصفة
 * 'resize-to-image' (إعادة قياس بنفس نداء المهايئ لصورة الطلب، ثم إعادة العتبة للثنائي).
 */
export async function convertMaskToProvider(
  zenithMaskPng: Uint8Array,
  spec: MaskConversionSpec,
  imageDims: { width: number; height: number },
): Promise<Uint8Array> {
  // عقد المواصفة أولاً — أرخص فشل صاخب قبل أي فك
  if (spec.from !== 'alpha255-repaint') {
    throw new Error(`MASK_SPEC_FROM_INVALID:${spec.from}`);
  }
  if (spec.declaration.semantics !== spec.to) {
    throw new Error(`MASK_SPEC_SEMANTICS_MISMATCH:${spec.to}≠${spec.declaration.semantics}`);
  }
  await ensureDeterministicSharp();

  // ---------- الفك (قانون 1: الألفا في rgba[i*4+3] حصراً) ----------
  const decoded = await decodeMaskPng(zenithMaskPng);
  let { width, height, rgba } = decoded;

  // ---------- حارس الأبعاد (قانون 4: imageDims بعد الخطة لا المصدر) ----------
  if (width !== imageDims.width || height !== imageDims.height) {
    if (spec.dimsMismatch === 'reject') {
      throw new Error(`MASK_DIMS_MISMATCH:${width}x${height}≠${imageDims.width}x${imageDims.height}`);
    }
    // 'resize-to-image': إعادة قياس حرفية إلى أبعاد الطلب — نفس نداء المهايئ لصورة
    // الطلب (kernel الافتراضي). إعادة القياس تعيد إدخال الرمادي، فتُطبَّق العتبة
    // بعدها في القلب أدناه إن كان الهدف ثنائياً ('threshold-resmooth' — حسم 09-5).
    const sharp = (await import('sharp')).default;
    try {
      const resized = await sharp(Buffer.from(rgba), { raw: { width, height, channels: 4 } })
        .resize(imageDims.width, imageDims.height)
        .raw()
        .toBuffer({ resolveWithObject: true });
      width = resized.info.width;
      height = resized.info.height;
      rgba = new Uint8Array(resized.data);
    } catch (err) {
      const cause = err instanceof Error ? err.message : String(err);
      throw new Error(`MASK_RESIZE_FAILED:${cause}`);
    }
  }

  // ---------- التحويل الجوهري (بايتات خام — بلا أي تحويل فضاء لوني) ----------
  const n = width * height;
  const a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = rgba[i * 4 + 3]!;

  // قانون 2: العتبة ≥128 إلى ثنائي نقي — بلا أي تنعيم مورفولوجي
  // (خطوط 1px وبقع الغبار تنجو حرفياً — الدليل الذهبي لمسبار V2 النصف المحلي)
  if (spec.antiAlias === 'threshold-resmooth') {
    for (let i = 0; i < n; i++) {
      const v = a[i]!;
      a[i] = v >= 128 ? 255 : 0;
    }
  }

  // قانون 3: 'passthrough' يتخطى العتبة أعلاه — البايتات حرفية (قوة التدرج)
  const outRgba = new Uint8Array(n * 4);
  switch (spec.conversion) {
    case 'invert-alpha':
      // ALPHA0_EDITS (OpenAI): alpha' = 255 - alpha
      for (let i = 0; i < n; i++) {
        outRgba[i * 4] = 255;
        outRgba[i * 4 + 1] = 255;
        outRgba[i * 4 + 2] = 255;
        outRgba[i * 4 + 3] = 255 - a[i]!;
      }
      break;
    case 'alpha-to-luminance':
      // WHITE_EDITS (Stability/Replicate/Clipdrop): رمادي معتم — قيمة القناع كإضاءة
      for (let i = 0; i < n; i++) {
        const v = a[i]!;
        outRgba[i * 4] = v;
        outRgba[i * 4 + 1] = v;
        outRgba[i * 4 + 2] = v;
        outRgba[i * 4 + 3] = 255;
      }
      break;
    case 'invert-luminance':
      // BLACK_EDITS (SD-inpainting @ e5a34f91): الإضاءة معكوسة
      for (let i = 0; i < n; i++) {
        const v = 255 - a[i]!;
        outRgba[i * 4] = v;
        outRgba[i * 4 + 1] = v;
        outRgba[i * 4 + 2] = v;
        outRgba[i * 4 + 3] = 255;
      }
      break;
    case 'identity':
      // الهدف = دلالة Zenith نفسها (mock فقط — ليس مزوداً حقيقياً)
      for (let i = 0; i < n; i++) {
        outRgba[i * 4] = 255;
        outRgba[i * 4 + 1] = 255;
        outRgba[i * 4 + 2] = 255;
        outRgba[i * 4 + 3] = a[i]!;
      }
      break;
  }

  // ---------- الترميز (نفس مسار maskToPng) + حارس أبعاد ما بعد sharp (قانون P08) ----------
  const sharp = (await import('sharp')).default;
  let encoded: { data: Buffer; info: { width: number; height: number } };
  try {
    encoded = await sharp(Buffer.from(outRgba), {
      raw: { width, height, channels: 4 },
    })
      .png()
      .toBuffer({ resolveWithObject: true });
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    throw new Error(`MASK_ENCODE_FAILED:${cause}`);
  }
  if (encoded.info.width !== width || encoded.info.height !== height) {
    throw new Error(`MASK_ENCODE_DIMS_MISMATCH:${encoded.info.width}x${encoded.info.height}≠${width}x${height}`);
  }
  return new Uint8Array(encoded.data);
}

/** مثيل عقد P05 (MaskConverter) — يُحقن في كل مهايئ ترميم (FR-T5-004). */
export const zenithMaskConverter: MaskConverter = { convert: convertMaskToProvider };
