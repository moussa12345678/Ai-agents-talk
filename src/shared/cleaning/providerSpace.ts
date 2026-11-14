// انضباط فضاء المزوّد وحرّاس أبعاده — STAGE 05 · PHASE 06 (FR-T5-006 · S5-008)
// الغرض: مصدر الحقيقة الوحيد لهندسة «فضاء المزوّد» (CoordinateSpace='provider'):
// اشتقاق خطة أبعاد الطلب لكل عائلة مزوّد (كبس ÷16 / تقطيع KŌMA / تصغير موحد /
// إعادة قياس إلزامية)، ثم حرّاس التحقق أن ردّ المزوّد طابق الخطة قبل قبوله.
// العقيدة: كل ما يُرسل للسحابة يبقى مرسوّاً ببكسل الصورة المصدر — bbox بكسل
// المصدر حصراً أبداً إحداثيات واجهة (FR-T5-006)، وحارس التصدير S5-008 يمنع
// الثقة الصامتة بأبعاد نسخة «النظيف». دوال نقية حصراً — لا حالة ولا ساعة ولا
// شبكة؛ مخرجات الخطة كائنات فطرية قابلة لـ structuredClone حرفياً (عقد التراجع
// FR-T5-005). الثوابت هنا مرجع فضاء المزوّد وحده؛ طبقة main (inpaintPolicy.ts)
// تحمل قيمها الخاصة ولا تُستورد هنا إطلاقاً (وصلات الأسماء تأتي في أطوار توصيل
// لاحقة موثقة).

import { planTileGeometry } from './geometry';
import type { BBox } from '../domain/types';
import type { ImageVersionRef } from './model';
import { validateMaskGeometry } from './validation';
import type { CleanupValidationIssue } from './validation';
import type { MaskSpec } from '../contracts/cleaning';

// ---- ثوابت KŌMA (تقطيع التنظيف السحابي للصفحات الكبيرة — مرجع التحليل §3) ----
/** أكبر ضلع صفحة قبل إلزام التقطيع (نمط KŌMA الموثق حرفياً) */
export const KOMA_MAX_TILE_DIM = 1800;
/** طول القسمة على المحور المقطّع */
export const KOMA_SEGMENT = 1400;
/** تداخل الأقسام بالبكسل (خياطة الالتئام بعد الردود) */
export const KOMA_OVERLAP_PX = 160;
/** حد الأقسام المتزامنة لدى المزوّد */
export const KOMA_MAX_CONCURRENT = 2;
/** سقف حمولة الطلب الواحد بالبايت — يُفحص في طبقة المهايئ عند التوصيل اللاحق */
export const KOMA_MAX_PAYLOAD_BYTES = 32 * 1024 * 1024;

// ---- حدود OpenAI images/edits (مصفوفة قدرات المزوّين §2.1: ÷16، 1:3–3:1، ≤3840×2160) ----
/** مضاعف الكبس الإلزامي للبعدين (أرضاً — floor) */
export const OPENAI_SIZE_MULTIPLE = 16;
export const OPENAI_MAX_WIDTH = 3840;
export const OPENAI_MAX_HEIGHT = 2160;
export const OPENAI_ASPECT_MIN = 1 / 3;
export const OPENAI_ASPECT_MAX = 3;
/** قناع OpenAI PNG <4MB ⇒ تقطيع KŌMA عند التجاوز */
export const OPENAI_MASK_MAX_BYTES = 4 * 1024 * 1024;

// ---- حدود العائلات الأخرى (مصفوفة القدرات §2.2–§2.6) ----
/** flux-fill-dev: الصورة ≤1440×1440 */
export const FLUX_FILL_MAX_SIDE = 1440;
/** Stability edit/inpaint: الخرج ثابت 4MP بإعادة تطبيع المزوّد */
export const STABILITY_FIXED_MP = 4;
/** سماحية مساحة الخرج حول الـ4MP (بالميغابكسل) */
export const STABILITY_AREA_MP_TOLERANCE = 0.5;
/** سماحية نسبة الخرج حول نسبة الهدف (±1% نسبياً) */
export const STABILITY_ASPECT_TOLERANCE = 0.01;
/** Clipdrop cleanup/v1: الصورة ≤16MP — رفض لا تصغير */
export const CLIPDROP_MAX_MP = 16;

/** ختم إصدار وحدة فضاء المزوّد — يردده سجل/تشخيص أطوار التوصيل اللاحقة */
export const PROVIDER_SPACE_VERSION = 'pspace:v1';

// ---- عائلات المزوّد الست (الجدول المجمد في مصفوفة القدرات) ----
export type ProviderFamily =
  | 'openai-images' | 'stability-edit' | 'replicate-flux-fill'
  | 'replicate-lama' | 'fal-mask' | 'clipdrop-clean';

/** سياسة أبعاد العائلة — تصريح مجمّد؛ الاشتقاق الفعلي يسكن deriveProviderDimsPlan. */
export interface ProviderDimsPolicy {
  family: ProviderFamily;
  /** مضاعف الكبس الإلزامي (OpenAI ÷16) أو null */
  sizeMultiple: number | null;
  /** مدى النسبة المسموح [min,max] أو null */
  aspect: readonly [number, number] | null;
  /** سقف أبعاد الخرج أو null */
  maxOutput: { width: number; height: number } | null;
  /** أكبر ضلع مدخل مسموح أو null */
  maxInputSide: number | null;
  /** سقف بايتات القناع أو null */
  maxMaskBytes: number | null;
  /** دلالة أبعاد الخرج: مطابقة الطلب / ميغابكسل ثابت / المتوقع بعد الخطة */
  outputDims: 'exact-input' | 'fixed-mp' | 'expected-after-plan';
  /** سلوك تجاوز المدخل */
  onInputOverflow: 'tile' | 'downscale' | 'reject';
  /** إعادة القياس إلى الأصل بعد الردّ */
  resizeBack: 'none' | 'required';
}

/** الجدول المجمد حرفياً لسياسات الأبعاد — لا نسخ محلية في أي مهايئ. */
export const PROVIDER_DIMS_POLICIES: Readonly<Record<ProviderFamily, ProviderDimsPolicy>> = {
  // OpenAI: الخرج بأبعاد الطلب بالضبط (exact-input)؛ الكبس ÷16 محفّز التقطيع عند
  // تجاوز سقف KŌMA أو تجاوز القناع 4MB؛ إعادة القياس إلزامية لأن الطلب مكبوس.
  'openai-images': {
    family: 'openai-images',
    sizeMultiple: OPENAI_SIZE_MULTIPLE,
    aspect: [OPENAI_ASPECT_MIN, OPENAI_ASPECT_MAX],
    maxOutput: { width: OPENAI_MAX_WIDTH, height: OPENAI_MAX_HEIGHT },
    maxInputSide: null,
    maxMaskBytes: OPENAI_MASK_MAX_BYTES,
    outputDims: 'exact-input',
    onInputOverflow: 'tile',
    resizeBack: 'required',
  },
  // Stability: الخرج ثابت 4MP بإعادة تطبيع — لا حدود مدخل موثقة؛ البعدان كما هما.
  'stability-edit': {
    family: 'stability-edit',
    sizeMultiple: null,
    aspect: null,
    maxOutput: null,
    maxInputSide: null,
    maxMaskBytes: null,
    outputDims: 'fixed-mp',
    onInputOverflow: 'downscale',
    resizeBack: 'required',
  },
  // flux-fill: الردّ بأبعاد الطلب (expected-after-plan)؛ الصورة ≤1440 — تصغير
  // موحد في المسار المباشر عند التجاوز، والمحور المقطّع ≤1400 ≤1440 فلا تصغير.
  'replicate-flux-fill': {
    family: 'replicate-flux-fill',
    sizeMultiple: null,
    aspect: null,
    maxOutput: null,
    maxInputSide: FLUX_FILL_MAX_SIDE,
    maxMaskBytes: null,
    outputDims: 'expected-after-plan',
    onInputOverflow: 'tile',
    resizeBack: 'required',
  },
  // LaMa: أبعاد المصدر كما هي ذهاباً وإياباً — لا كبس ولا إعادة قياس.
  'replicate-lama': {
    family: 'replicate-lama',
    sizeMultiple: null,
    aspect: null,
    maxOutput: null,
    maxInputSide: null,
    maxMaskBytes: null,
    outputDims: 'exact-input',
    onInputOverflow: 'tile',
    resizeBack: 'none',
  },
  // fal (lama القناعي): مطابق لسياسة LaMa حتى مسبار القطبية V2.
  'fal-mask': {
    family: 'fal-mask',
    sizeMultiple: null,
    aspect: null,
    maxOutput: null,
    maxInputSide: null,
    maxMaskBytes: null,
    outputDims: 'exact-input',
    onInputOverflow: 'tile',
    resizeBack: 'none',
  },
  // Clipdrop: أبعاد المصدر كما هي + بوابة 16MP داخل الاشتقاق (رفض لا تصغير).
  'clipdrop-clean': {
    family: 'clipdrop-clean',
    sizeMultiple: null,
    aspect: null,
    maxOutput: null,
    maxInputSide: null,
    maxMaskBytes: null,
    outputDims: 'exact-input',
    onInputOverflow: 'tile',
    resizeBack: 'none',
  },
};

/** خطة أبعاد فضاء المزوّد — كائن فطري واحد قابل لـ structuredClone (عقد التراجع). */
export interface ProviderDimsPlan {
  /** الاستراتيجية: مباشر / كبس+إياب / مقطّع / مقطّع+تصغير (محجوز لسياسات لاحقة) */
  strategy: 'direct' | 'downscale-roundtrip' | 'tiled' | 'tiled-downscale';
  /** أبعاد الطلب الفعلية؛ للتقطيع هذا ظرف العملية الكلية (= المصدر) والفعلي في tiles[] */
  requestWidth: number;
  requestHeight: number;
  /** حارس S5-008: النتيجة النهائية MUST تطابق (يغذي CleaningInpaintRequest.targetWidth/Height) */
  targetWidth: number;
  targetHeight: number;
  /** الكبس المطبّق على أبعاد الطلب */
  snap: 'none' | 'floor-multiple-16';
  /** الأفين المصدر→طلب لكل محور (num/den)؛ null = لا تحويل — OpenAI خام، flux مبسّط */
  scale: { numX: number; denX: number; numY: number; denY: number } | null;
  /** قسمات KŌMA مع أبعاد طلب كل قسمة (بعد كبس العائلة إن وجد) */
  tiles: { box: BBox; requestWidth: number; requestHeight: number }[];
  /** تداخل الخياطة بالبكسل (غير المقطّع = 0) */
  joinOverlapPx: number;
  /** حد التزامن: المقطّع = KOMA_MAX_CONCURRENT؛ غير المقطّع = 1 (طلب واحد) */
  maxConcurrent: number;
  /** التعليل العربي المُلزم — يستشير السياسة والثوابت */
  rationale: string;
}

// ---- أدوات نقية داخلية (لا تُصدَّر — تفاصيل الاشتقاق) ----

/** أكبر قاسم مشترك (إقليدس) — على أعداد صحيحة موجبة */
function gcdInt(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y > 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

/** تبسيط نسبة num/den إلى أدنى حدين صحيحين — فضاء المزوّد يخزّن الكسور المبسطة حصراً */
function reduceRatio(num: number, den: number): { num: number; den: number } {
  const g = gcdInt(num, den);
  if (g <= 1) return { num, den };
  return { num: num / g, den: den / g };
}

/** كبس أرضاً إلى مضاعف — بُعد الطلب لا يتجاوز الأصل أبداً */
function floorToMultiple(v: number, multiple: number): number {
  return Math.floor(v / multiple) * multiple;
}

/** رفض صوت عالٍ (عربي) لأبعاد طلب تخالف سياسة العائلة — يُستدعى بعد الكبس حصراً */
function assertPolicyRequestDims(policy: ProviderDimsPolicy, w: number, h: number): void {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    throw new Error(`فضاء المزوّد [${policy.family}]: أبعاد طلب غير صالحة ${w}×${h} — رفض صوت عالٍ لا جواب صامت`);
  }
  if (policy.aspect !== null) {
    const a = w / h;
    if (a < policy.aspect[0] || a > policy.aspect[1]) {
      throw new Error(
        `فضاء المزوّد [${policy.family}]: نسبة الطلب ${w}×${h}=${a.toFixed(3)} خارج المدى [${policy.aspect[0]}، ${policy.aspect[1]}] — كبّس أو قسّم قبل الإرسال`,
      );
    }
  }
  if (policy.maxOutput !== null && (w > policy.maxOutput.width || h > policy.maxOutput.height)) {
    throw new Error(
      `فضاء المزوّد [${policy.family}]: بُعد الطلب ${w}×${h} يتجاوز سقف الخرج ${policy.maxOutput.width}×${policy.maxOutput.height}`,
    );
  }
  // حارس دفاعي (الحسم المركزي 06-2): لا بلاطة/طلب يسلل ضلعاً فوق سقف مدخل العائلة —
  // التقطيع الفعّال يضمنها بنيوياً وهذا الحارس يمسك أي سياسة مستقبلية متناقضة.
  if (policy.maxInputSide !== null && (w > policy.maxInputSide || h > policy.maxInputSide)) {
    throw new Error(
      `فضاء المزوّد [${policy.family}]: بُعد الطلب ${w}×${h} يتجاوز سقف مدخل العائلة ${policy.maxInputSide}px`,
    );
  }
}

/** المسار المقطّع — قسمات KŌMA بسقف التقطيع الفعّال لكل عائلة (الحسم المركزي 06-2) */
function deriveTiledPlan(
  srcW: number,
  srcH: number,
  maskPngBytes: number | null,
  policy: ProviderDimsPolicy,
): ProviderDimsPlan {
  const mult = policy.sizeMultiple;
  // الحسم المركزي 06-2: سقف التقطيع الفعّال = min(KOMA، سقف مدخل العائلة) — وإلا
  // تسلّل المحور غير المقطّع ببلاطة 1800 > سقف flux-fill 1440 (عيب اكتشفه التحقق
  // المركزي في تقرير E07 وأنصفه التعليق القديم ضمنياً دون إصلاح).
  const tileCap = policy.maxInputSide !== null ? Math.min(KOMA_MAX_TILE_DIM, policy.maxInputSide) : KOMA_MAX_TILE_DIM;
  const boxes = planTileGeometry(
    { x: 0, y: 0, w: srcW, h: srcH },
    KOMA_SEGMENT,
    KOMA_OVERLAP_PX,
    tileCap,
  );
  // تعديل كل قسمة حسب العائلة: OpenAI يكبس ÷16 (1400→1392، 1360→1360 لأن 1360=85×16)،
  // وكل قسمة ≤1400 ≤ سقف التقطيع الفعّال (1440 لـflux-fill) فلا تصغير لأي قسمة.
  const tiles = boxes.map((box) => {
    const rw = mult !== null ? floorToMultiple(box.w, mult) : box.w;
    const rh = mult !== null ? floorToMultiple(box.h, mult) : box.h;
    assertPolicyRequestDims(policy, rw, rh);
    return { box: { x: box.x, y: box.y, w: box.w, h: box.h }, requestWidth: rw, requestHeight: rh };
  });
  const maskOverflow = maskPngBytes !== null && policy.maxMaskBytes !== null && maskPngBytes > policy.maxMaskBytes;
  const rationale = maskOverflow
    ? `سياسة ${policy.family} (${policy.outputDims}): القناع ${maskPngBytes}B يتجاوز سقف العائلة ${policy.maxMaskBytes}B ⇒ تقطيع KŌMA ${KOMA_SEGMENT}/${KOMA_OVERLAP_PX}` +
      (mult !== null ? ` مع كبس ÷${mult} لأبعاد كل قسمة` : '') +
      `؛ إعادة القياس للأصل ${policy.resizeBack === 'required' ? 'إلزامية' : 'غير مطلوبة'}`
    : `سياسة ${policy.family} (${policy.outputDims}): أكبر ضلع ${Math.max(srcW, srcH)} > ${KOMA_MAX_TILE_DIM} ⇒ تقطيع KŌMA ${KOMA_SEGMENT}/${KOMA_OVERLAP_PX}` +
      (mult !== null ? ` مع كبس ÷${mult} لأبعاد كل قسمة` : '') +
      ` بسقف فعّال ${tileCap}؛ كل قسمة ≤${KOMA_SEGMENT}؛ إعادة القياس للأصل ${policy.resizeBack === 'required' ? 'إلزامية' : 'غير مطلوبة'}`;
  return {
    strategy: 'tiled',
    requestWidth: srcW,
    requestHeight: srcH,
    targetWidth: srcW,
    targetHeight: srcH,
    snap: mult !== null ? 'floor-multiple-16' : 'none',
    scale: null, // الأفين لكل قسمة يُشتق من tiles[i]: box مقابل requestWidth/Height
    tiles,
    joinOverlapPx: KOMA_OVERLAP_PX,
    maxConcurrent: KOMA_MAX_CONCURRENT,
    rationale,
  };
}

/** المسار غير المقطّع — تعديل مباشر حسب العائلة (OpenAI كبس / flux تصغير / Stability 4MP) */
function deriveDirectPlan(srcW: number, srcH: number, policy: ProviderDimsPolicy): ProviderDimsPlan {
  const mult = policy.sizeMultiple;
  // OpenAI: كبس ÷16 للبعدين — الصورة والقناع عبر نفس الأفين (قرار D2) ثم إعادة
  // القياس الإلزامية؛ scale خام {مكبوس/أصل} حرفياً كما في عقد الوحدة.
  if (mult !== null) {
    const rw = floorToMultiple(srcW, mult);
    const rh = floorToMultiple(srcH, mult);
    assertPolicyRequestDims(policy, rw, rh);
    return {
      strategy: 'downscale-roundtrip',
      requestWidth: rw,
      requestHeight: rh,
      targetWidth: srcW,
      targetHeight: srcH,
      snap: 'floor-multiple-16',
      scale: { numX: rw, denX: srcW, numY: rh, denY: srcH },
      tiles: [],
      joinOverlapPx: 0,
      maxConcurrent: 1,
      rationale:
        `سياسة ${policy.family} (exact-input): كبس ÷${mult} للبعدين ${srcW}×${srcH} ⇒ ${rw}×${rh}` +
        ` والقناع عبر نفس الأفين (D2)؛ الردّ يعود بأبعاد الطلب فيُقاس عائداً إلى ${srcW}×${srcH} (resizeBack=required)`,
    };
  }
  // flux-fill: أكبر ضلع يتجاوز سقف المدخل ⇒ تصغير موحد للاحتواء بنِسَب كسرية
  // مبسطة لكل محور — مثال العقد 1800×2600: numY/denY = 36/65 (اختزال 1440/2600)
  // وnumX/denX = 997/1800 حيث 997 = round(1800×1440/2600) — حساب صحيح لا عشري.
  const maxSide = Math.max(srcW, srcH);
  if (policy.maxInputSide !== null && maxSide > policy.maxInputSide) {
    const cap = policy.maxInputSide;
    const heightCapped = srcH >= srcW;
    const otherSrc = heightCapped ? srcW : srcH;
    const reqOther = Math.max(1, Math.round((otherSrc * cap) / maxSide));
    const rw = heightCapped ? reqOther : cap;
    const rh = heightCapped ? cap : reqOther;
    const rx = reduceRatio(rw, srcW);
    const ry = reduceRatio(rh, srcH);
    return {
      strategy: 'downscale-roundtrip',
      requestWidth: rw,
      requestHeight: rh,
      targetWidth: srcW,
      targetHeight: srcH,
      snap: 'none',
      scale: { numX: rx.num, denX: rx.den, numY: ry.num, denY: ry.den },
      tiles: [],
      joinOverlapPx: 0,
      maxConcurrent: 1,
      rationale:
        `سياسة ${policy.family} (expected-after-plan): أكبر ضلع ${maxSide} > ${cap} ⇒ تصغير موحد إلى ${rw}×${rh}` +
        ` بنسب مبسطة ${rx.num}/${rx.den} و${ry.num}/${ry.den}؛ الردّ بأبعاد الطلب يُقاس عائداً إلى ${srcW}×${srcH} (resizeBack=required)`,
    };
  }
  // Stability: المزوّد نفسه يعيد التطبيع إلى 4MP ثابتة — scale=null لأن القياس
  // يصنعه المزوّد لا نحن؛ الإرجاع aspect-fit إلى أبعاد المصدر (resizeBack=required).
  if (policy.outputDims === 'fixed-mp') {
    return {
      strategy: 'downscale-roundtrip',
      requestWidth: srcW,
      requestHeight: srcH,
      targetWidth: srcW,
      targetHeight: srcH,
      snap: 'none',
      scale: null,
      tiles: [],
      joinOverlapPx: 0,
      maxConcurrent: 1,
      rationale:
        `سياسة ${policy.family} (fixed-mp): الطلب بأبعاد المصدر ${srcW}×${srcH} والمزوّد يعيد ${STABILITY_FIXED_MP}MP ثابتة بإعادة تطبيع` +
        `؛ scale=null لأن القياس من صنع المزوّد — الإرجاع aspect-fit إلى ${srcW}×${srcH} (resizeBack=required)`,
    };
  }
  // LaMa / fal / Clipdrop: أبعاد المصدر كما هي ذهاباً وإياباً — لا كبس ولا إعادة قياس.
  return {
    strategy: 'direct',
    requestWidth: srcW,
    requestHeight: srcH,
    targetWidth: srcW,
    targetHeight: srcH,
    snap: 'none',
    scale: null,
    tiles: [],
    joinOverlapPx: 0,
    maxConcurrent: 1,
    rationale:
      `سياسة ${policy.family} (exact-input): أكبر ضلع ${maxSide} ضمن الحدود ⇒ إرسال مباشر بأبعاد المصدر ${srcW}×${srcH}` +
      ` — لا كبس ولا إعادة قياس (resizeBack=none)`,
  };
}

/**
 * الفصل المركزي لخطة أبعاد فضاء المزوّد (KŌMA حرفياً):
 * محفّز التقطيع العالمي = أكبر ضلع مصدر > KOMA_MAX_TILE_DIM (1800) أو قناع
 * يتجاوز سقف بايتات العائلة (عند توثيق سقف). المسار المقطّع: قسمات 1400 بتداخل
 * 160 عبر geometry.planTileGeometry بسقف فعّال لكل عائلة = min(KOMA، سقف المدخل)
 * — الحسم المركزي 06-2 — مع تعديل كل قسمة حسب العائلة (OpenAI يكبس
 * ÷16؛ flux سقفه الفعّال 1440 فكل قسمة ≤1400؛ الباقي كما هو). المسار المباشر: OpenAI
 * يكبس ÷16 للبعدين (الصورة والقناع عبر نفس الأفين) بإستراتيجية إياب إلزامية؛
 * flux يصغّر موحداً بنِسَب مبسطة عند تجاوز 1440؛ Stability يرسل الأبعاد كما هي
 * والردّ 4MP؛ LaMa/fal/Clipdrop مباشر. حدود OpenAI (النسبة والسقف) تُفحص بعد
 * الكبس وتُرفض بصوت عالٍ عربي. Clipdrop يرفض >16MP داخل الاشتقاق.
 */
export function deriveProviderDimsPlan(input: {
  sourceWidth: number;
  sourceHeight: number;
  maskPngBytes: number | null;
  policy: ProviderDimsPolicy;
}): ProviderDimsPlan {
  const { sourceWidth: srcW, sourceHeight: srcH, maskPngBytes, policy } = input;
  if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW <= 0 || srcH <= 0) {
    throw new Error(`فضاء المزوّد [${policy.family}]: أبعاد مصدر غير صالحة ${srcW}×${srcH} — لا خطة لمدخل فاسد`);
  }
  // بوابة Clipdrop: ≤16MP حرفياً — رفض عربي صوت عالٍ قبل أي خطة (لا تصغير)
  if (policy.family === 'clipdrop-clean' && srcW * srcH > CLIPDROP_MAX_MP * 1e6) {
    throw new Error(
      `فضاء المزوّد [clipdrop-clean]: مساحة المصدر ${srcW}×${srcH}=${((srcW * srcH) / 1e6).toFixed(2)}MP تتجاوز السقف ${CLIPDROP_MAX_MP}MP — رفض`,
    );
  }
  const maskOverflow = maskPngBytes !== null && policy.maxMaskBytes !== null && maskPngBytes > policy.maxMaskBytes;
  const mustTile = Math.max(srcW, srcH) > KOMA_MAX_TILE_DIM || maskOverflow;
  if (mustTile) return deriveTiledPlan(srcW, srcH, maskPngBytes, policy);
  return deriveDirectPlan(srcW, srcH, policy);
}

/**
 * هل أبعاد ردّ المزوّد تطابق الخطة؟ (FR-T5-006)
 * - exact-input (OpenAI/LaMa/fal/Clipdrop): ok ⇔ الردّ = أبعاد الطلب بالضبط؛
 *   للخطط المقطّعة يمرّر المستدعي «خطة القسمة» (requestWidth/Height = أبعاد طلب
 *   تلك القسمة) عند فحص ردّ قسمة — التوثيق الملزم لعقد المستدعي.
 * - expected-after-plan (flux): ok ⇔ الردّ = أبعاد الطلب (ما بعد الخطة).
 * - fixed-mp (Stability): ok ⇔ النسبة ضمن ±1% من نسبة الهدف والمساحة ضمن
 *   [4−0.5، 4+0.5]MP؛ dimsMatch تظل مطابقة الطلب الخام (عادة false قبل الإرجاع).
 * بعد إعادة القياس يستدعي المهايئ validateResizedBackDims بأبعاد ما بعد الإرجاع.
 * المستدعي يربط ok=false بـ InpaintingResultEntity.dimsMatch=false ومشكلة مراجعة
 * بنوع 'wrong-dims' — الكتابة على الكيان ليست من عمل هذه الوحدة (موثقة لا منفذة).
 */
export function validateProviderResultDims(
  resultDims: { width: number; height: number },
  plan: ProviderDimsPlan,
  policy: ProviderDimsPolicy,
): { ok: boolean; dimsMatch: boolean; reason: string } {
  const w = resultDims.width;
  const h = resultDims.height;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { ok: false, dimsMatch: false, reason: 'invalid-dims' };
  }
  const dimsMatch = w === plan.requestWidth && h === plan.requestHeight;
  if (policy.outputDims === 'fixed-mp') {
    const targetAspect = plan.targetWidth / plan.targetHeight;
    const aspect = w / h;
    const aspectOk = Math.abs(aspect - targetAspect) <= STABILITY_ASPECT_TOLERANCE * targetAspect;
    const areaMp = (w * h) / 1e6;
    const areaOk =
      areaMp >= STABILITY_FIXED_MP - STABILITY_AREA_MP_TOLERANCE &&
      areaMp <= STABILITY_FIXED_MP + STABILITY_AREA_MP_TOLERANCE;
    const reason = !aspectOk ? 'aspect-out-of-tolerance' : !areaOk ? 'area-out-of-range' : 'fixed-mp-ok';
    return { ok: aspectOk && areaOk, dimsMatch, reason };
  }
  return { ok: dimsMatch, dimsMatch, reason: dimsMatch ? 'dims-match' : 'result-dims-mismatch' };
}

/**
 * حارس ما بعد إعادة القياس: الردّ المُعاد إلى الأصل MUST يساوي targetWidth/Height
 * بالضبط (S5-008) — أي انحراف يعني أن الإرجاع فسد وليس أن المزوّد "تقريباً صادق".
 */
export function validateResizedBackDims(
  resized: { width: number; height: number },
  plan: ProviderDimsPlan,
): { ok: boolean; dimsMatch: boolean; reason: string } {
  const w = resized.width;
  const h = resized.height;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { ok: false, dimsMatch: false, reason: 'invalid-dims' };
  }
  const dimsMatch = w === plan.targetWidth && h === plan.targetHeight;
  return { ok: dimsMatch, dimsMatch, reason: dimsMatch ? 'dims-match' : 'resized-dims-mismatch' };
}

/**
 * باب دخول المهايئ (FR-T5-006): يثبت أن مدخلات المزوّد مرساة بالصفحة/الصورة —
 * إعادة استخدام validateMaskGeometry على كائن بهيئة MaskGeometry بفضاء 'page'
 * إلزامياً، ثم فحصا المرساة: بصمة القناع = بصمة نسخة الصورة، وأبعاد المصدر =
 * أبعاد النسخة. أي إحداثيات واجهة تتسلل هنا تُرفض بأكواد مصنَّفة قائمة — لا
 * أكواد جديدة (HASH_INVALID / IMAGE_DIMS_INVALID). مصفوفة فارغة = الدخول سليم.
 */
export function assertImageSpace(spec: MaskSpec, anchor: ImageVersionRef): CleanupValidationIssue[] {
  const issues: CleanupValidationIssue[] = validateMaskGeometry(
    {
      bbox: spec.bbox,
      polygon: spec.polygon,
      sourceWidth: spec.sourceWidth,
      sourceHeight: spec.sourceHeight,
      space: 'page',
    },
    { enforcePageSpace: true },
  );
  if (spec.imageHash !== anchor.contentHash) {
    issues.push({ code: 'HASH_INVALID', field: 'imageHash' });
  }
  if (spec.sourceWidth !== anchor.width) {
    issues.push({ code: 'IMAGE_DIMS_INVALID', field: 'sourceWidth' });
  }
  if (spec.sourceHeight !== anchor.height) {
    issues.push({ code: 'IMAGE_DIMS_INVALID', field: 'sourceHeight' });
  }
  return issues;
}

/**
 * حارس أساس التصدير (S5-008 — تصميم الآن ووصل لاحق): exportService.composite
 * (السطور 252-257 اليوم) يثق بصمت بأبعاد cleanBuffer ويقرأها من الميتاداتا؛
 * هذا الحارس النقي يقرر الأساس قبل التركيب: لا نسخة نظيف ⇒ الأصل؛ أبعاد نظيف
 * تخالف الأصل ⇒ رفض بهدوء مسموع والرجوع للأصل (reason:'clean-dims-mismatch'
 * يستدعي تحذير المستدعي)؛ تطابق ⇒ النظيف. الوصل في طور موثق لاحق (الملف مثبّت
 * قنواتياً) — لا يُلمس exportService.ts من هنا.
 */
export function assertExportBaseDims(spec: {
  originalDims: { width: number; height: number };
  cleanDims: { width: number; height: number } | null;
}): { ok: boolean; base: 'original' | 'clean'; reason: string } {
  if (spec.cleanDims === null) {
    return { ok: true, base: 'original', reason: 'no-clean-dims' };
  }
  const match = spec.cleanDims.width === spec.originalDims.width && spec.cleanDims.height === spec.originalDims.height;
  if (!match) {
    return { ok: false, base: 'original', reason: 'clean-dims-mismatch' };
  }
  return { ok: true, base: 'clean', reason: 'clean-dims-match' };
}
