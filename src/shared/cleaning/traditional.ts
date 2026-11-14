// عقد المحرك التقليدي: اتحاد عمليات التنظيف التقليدية العشرة + الحدود المجمدة + المدقق
// النقي — STAGE 05 · PHASE 08 (FR-T5-008). قانون الطور: أنواع وتحقق نقيان حصراً — لا
// sharp ولا node: ولا شبكة ولا أي استيراد من العملية الرئيسية؛ المحرك التقليدي يستهلك
// هذا العقد ولا يعيد تعريفه. نقاء تام يُصرَّف تحت كلا tsconfig (main + renderer) —
// مرآة نمط maskStrokes.ts: اتحاد مغلق أسماء وسومه مجمدة يُوزَّع عليها المحرك، والمدقق
// بلا حالة يعيد أول مشكلة بترتيب deterministic حصراً.

import { MAX_IMAGE_SIDE_PX } from './geometry';

/** إصدار عقد المحرك التقليدي — يُرفَق بالسجلات لضبط الترحيل مستقبلاً. */
export const TRADITIONAL_ENGINE_VERSION = 1;

// ---- الأنواع المشتركة — أشكال البيت (pngToRgba/الرُّقع) بلا اختراع جديد ----

/** لون RGB بلا قناة ألفا — المكوّنات أعداد صحيحة 0..255 حصراً. */
export type Rgb = { r: number; g: number; b: number };

/** نقطة بكسل في فضاء الصورة — مؤشر بكسل صحيح (0..width-1 / 0..height-1). */
export type PixelPoint = { x: number; y: number };

/** صورة RGBA مفكوكة — شكل البيت حرفياً (maskOps.pngToRgba). */
export interface RgbaImage {
  width: number;
  height: number;
  rgba: Uint8Array;
}

/**
 * مستطيل في فضاء بكسل الصورة حصراً (قانون FR-T5-006): x/y/w/h مؤشرات بكسل على
 * المصدر المُرسَّى — أبداً إحداثيات UI/عرض/كانفس أو أي فضاء آخر.
 */
export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** رقعة RGBA بأبعادها الخاصة — مدخل alpha-composite/edge-blend/masked-blend/patch. */
export interface ImagePatch {
  width: number;
  height: number;
  rgba: Uint8Array;
}

/**
 * اتحاد أوامر المعالجة التقليدية — عشرة أعضاء، أسماء الوسوم مجمدة يُوزَّع عليها
 * المحرك حرفياً؛ إضافة وسم أو إزالة واحد كسر للعقد. قيدان دلاليان يفحصهما المدقق:
 * sampled-fill يحمل بالضبط واحداً من sample/color؛ وcolor-correction واحداً على
 * الأقل من حقوله الأربعة.
 */
export type TraditionalOp =
  | { op: 'solid-fill'; color: Rgb }
  | { op: 'sampled-fill'; sample?: PixelPoint; color?: Rgb }
  | { op: 'gradient-fill'; from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint }
  | { op: 'color-correction'; brightness?: number; saturation?: number; hue?: number; tint?: Rgb }
  | { op: 'alpha-composite'; patch: ImagePatch; left: number; top: number; opacity?: number }
  | { op: 'edge-blend'; patch: ImagePatch; featherRadius: number }
  | { op: 'clone-stamp'; srcBox: RectBox; dstX: number; dstY: number }
  | { op: 'masked-blend'; patch: ImagePatch; featherRadius?: number }
  | { op: 'region-crop'; box: RectBox }
  | { op: 'patch'; patches: Array<{ patch: ImagePatch; left: number; top: number }> };

// ---- الاتحاد المغلق لأكواد الرفض — لا كود خارج القائمة يُصدر أبداً ----
/**
 * أكواد رفض المدقق النقي. ملاحظتان:
 * - PATCH_DIMS_INVALID بالحقل patch لأوامر full-surface (edge-blend/masked-blend)
 *   تعني حرفياً: أبعاد الرقعة يجب أن تساوي أبعاد الأساس — متطلب تساوٍ لا مجرد نطاق.
 * - DIMS_MISMATCH محجوز للمحرك (تباين أبعاد الفكّ الفعلي ضد المعلَن وقت التنفيذ) —
 *   هذا المدقق النقي لا يُصدره.
 */
export type TraditionalIssueCode =
  | 'OP_UNKNOWN'
  | 'OP_MALFORMED'
  | 'DIMS_INVALID'
  | 'COLOR_INVALID'
  | 'SAMPLE_ABSENT'
  | 'SAMPLE_OUT_OF_BOUNDS'
  | 'GRADIENT_DEGENERATE'
  | 'GRADIENT_POINT_OUT_OF_BOUNDS'
  | 'CORRECTION_ABSENT'
  | 'CORRECTION_VALUE_INVALID'
  | 'PATCH_DIMS_INVALID'
  | 'PATCH_BYTES_INVALID'
  | 'PATCH_OUT_OF_BOUNDS'
  | 'OPACITY_INVALID'
  | 'FEATHER_RADIUS_INVALID'
  | 'BOX_INVALID'
  | 'BOX_OUT_OF_BOUNDS'
  | 'DST_OUT_OF_BOUNDS'
  | 'PATCHES_EMPTY'
  | 'PATCH_COUNT_EXCEEDED'
  | 'DIMS_MISMATCH';

/** مشكلة تحقق واحدة: كود مصنَّف + حقل (قد يكون مساراً مثل patches[3].left). */
export interface TraditionalIssue {
  code: TraditionalIssueCode;
  field: string;
}

/** شكل الحدود المجمدة — قيمها التعاقدية في TRADITIONAL_BOUNDS. */
export interface TraditionalBounds {
  maxSide: number;
  featherRadius: [number, number];
  patchCountMax: number;
  opacity: [number, number];
  brightness: [number, number];
  saturation: [number, number];
  hue: [number, number];
}

// ---- الحدود المجمدة — تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد ----
/**
 * حدود المحرك التقليدي: maxSide مستورد حرفياً من geometry.MAX_IMAGE_SIDE_PX
 * (تكافؤ importService.LIMITS.maxImageSidePx=12000)؛ والبقية نطاقات الأوامر
 * (النطاقات شاملة الطرفين، وfeatherRadius عدد صحيح — وhue صحيح أيضاً:
 * sharp modulate لا يقبل إلا درجات صحيحة؛ الحسم المركزي 08-12/G10-GOLD1 — الكسر
 * كان يمر المدقق النقي ثم يفجر بلا تصنيف داخل sharp).
 */
export const TRADITIONAL_BOUNDS: TraditionalBounds = {
  maxSide: MAX_IMAGE_SIDE_PX,
  featherRadius: [0, 100],
  patchCountMax: 64,
  opacity: [0, 1],
  brightness: [0.1, 8],
  saturation: [0, 8],
  hue: [-360, 360],
};

// مفردة الوسوم — مطابقة حرفية لأعضاء TraditionalOp (تعليق النوع يُلزمها بالعضوية).
const TRADITIONAL_OP_TAGS: readonly TraditionalOp['op'][] = [
  'solid-fill', 'sampled-fill', 'gradient-fill', 'color-correction', 'alpha-composite',
  'edge-blend', 'clone-stamp', 'masked-blend', 'region-crop', 'patch',
];

// ---- مساعدات أوراق نقية (لا تصدير — عقد الوحدة الأعلى مغلق) ----

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** نطاق مستمر شامل الطرفين — NaN و±Infinity تُرفض. */
function isNumberInRange(v: unknown, lo: number, hi: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
}

/** نطاق صحيح شامل الطرفين — العشري والسلاسل تُرفض. */
function isIntegerInRange(v: unknown, lo: number, hi: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
}

/** عدد صحيح ≥ lo بلا سقف أعلى — الاحتواء اللاحق هو من يرفض التجاوز. */
function isIntegerAtLeast(v: unknown, lo: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= lo;
}

/** أبعاد الأساس المصحّحة — تُمرَّر داخلياً بعد فحص dims (صحيحة 1..maxSide). */
type BaseDims = { width: number; height: number };

/** أبعاد رقعة مصحّحة أو أول مشكلة فيها (يميّزها وجود code). */
type PatchDimsOrIssue = { w: number; h: number } | TraditionalIssue;

/** فحص لون: الحاوية ثم المكوّنات الصحيحة 0..255 — أول مشكلة تفوز. */
function colorIssue(value: unknown, field: string): TraditionalIssue | null {
  if (!isPlainObject(value)) return { code: 'OP_MALFORMED', field };
  return colorComponentsIssue(value, field);
}

/** فحص مكوّنات لون (الحاوية مفحوصة سلفاً) — المكوّن ورقي فالكود نوعي دائماً. */
function colorComponentsIssue(c: Record<string, unknown>, field: string): TraditionalIssue | null {
  if (!isIntegerInRange(c.r, 0, 255) || !isIntegerInRange(c.g, 0, 255) || !isIntegerInRange(c.b, 0, 255)) {
    return { code: 'COLOR_INVALID', field };
  }
  return null;
}

/** فحص نقطة بكسل: الحاوية ثم مؤشران صحيحان داخل الأساس — الكود يُمرَّر حسب السياق. */
function pixelPointIssue(
  pt: unknown,
  field: string,
  code: TraditionalIssueCode,
  base: BaseDims,
): TraditionalIssue | null {
  if (!isPlainObject(pt)) return { code: 'OP_MALFORMED', field };
  if (!isIntegerInRange(pt.x, 0, base.width - 1) || !isIntegerInRange(pt.y, 0, base.height - 1)) {
    return { code, field };
  }
  return null;
}

/**
 * فحص رقعة: الحاوية ثم الأبعاد (صحيحة 1..maxSide) ثم البايتات — الطول w*h*4 على
 * Uint8Array حقيقي حصراً (instanceof — يضمن أن فحص الطول معرَّف وأن المحرك سيقرأ
 * مخزناً فعلياً لا كائناً مزوَّراً بطول متطابق؛ إصلاح مركزي: isView لا يكشف .length
 * تحت TS 5.9)؛ البايتات لا تُفحص إلا بعد سلامة الأبعاد — طلب المواصفة حرفياً.
 */
function patchDimsOrIssue(value: unknown, field: string): PatchDimsOrIssue {
  if (!isPlainObject(value)) return { code: 'OP_MALFORMED', field };
  if (
    !isIntegerInRange(value.width, 1, TRADITIONAL_BOUNDS.maxSide)
    || !isIntegerInRange(value.height, 1, TRADITIONAL_BOUNDS.maxSide)
  ) {
    return { code: 'PATCH_DIMS_INVALID', field };
  }
  const w = value.width;
  const h = value.height;
  const rgba = value.rgba;
  if (!(rgba instanceof Uint8Array) || rgba.length !== w * h * 4) {
    return { code: 'PATCH_BYTES_INVALID', field: `${field}.rgba` };
  }
  return { w, h };
}

// ---- فحص الأعضاء العشرة — كل فرع يعيد أول مشكلة أو null ----

/** solid-fill: لون واحد سليم فحسب. */
function solidFillIssue(p: Record<string, unknown>): TraditionalIssue | null {
  return colorIssue(p.color, 'color');
}

/** sampled-fill: بالضبط واحد من sample/color ثم سلامة الموجود منهما. */
function sampledFillIssue(p: Record<string, unknown>, base: BaseDims): TraditionalIssue | null {
  const hasSample = p.sample !== undefined;
  const hasColor = p.color !== undefined;
  if (hasSample === hasColor) return { code: 'SAMPLE_ABSENT', field: 'sample' };
  if (hasSample) return pixelPointIssue(p.sample, 'sample', 'SAMPLE_OUT_OF_BOUNDS', base);
  return colorIssue(p.color, 'color');
}

/** gradient-fill: حاويات الأربعة ثم اللونان ثم التمايز ثم احتواء a ثم b. */
function gradientFillIssue(p: Record<string, unknown>, base: BaseDims): TraditionalIssue | null {
  if (!isPlainObject(p.from)) return { code: 'OP_MALFORMED', field: 'from' };
  if (!isPlainObject(p.to)) return { code: 'OP_MALFORMED', field: 'to' };
  if (!isPlainObject(p.a)) return { code: 'OP_MALFORMED', field: 'a' };
  if (!isPlainObject(p.b)) return { code: 'OP_MALFORMED', field: 'b' };
  const fromColor = colorComponentsIssue(p.from, 'from');
  if (fromColor !== null) return fromColor;
  const toColor = colorComponentsIssue(p.to, 'to');
  if (toColor !== null) return toColor;
  // التمايز يُفحص قبل الاحتواء (نص القاعدة) وعلى القيم الخام.
  if (p.a.x === p.b.x && p.a.y === p.b.y) return { code: 'GRADIENT_DEGENERATE', field: 'b' };
  const aPoint = pixelPointIssue(p.a, 'a', 'GRADIENT_POINT_OUT_OF_BOUNDS', base);
  if (aPoint !== null) return aPoint;
  return pixelPointIssue(p.b, 'b', 'GRADIENT_POINT_OUT_OF_BOUNDS', base);
}

/** color-correction: واحد على الأقل ثم نطاقات brightness/saturation/hue ثم tint. */
function colorCorrectionIssue(p: Record<string, unknown>): TraditionalIssue | null {
  if (
    p.brightness === undefined && p.saturation === undefined
    && p.hue === undefined && p.tint === undefined
  ) {
    return { code: 'CORRECTION_ABSENT', field: 'correction' };
  }
  if (
    p.brightness !== undefined
    && !isNumberInRange(p.brightness, TRADITIONAL_BOUNDS.brightness[0], TRADITIONAL_BOUNDS.brightness[1])
  ) {
    return { code: 'CORRECTION_VALUE_INVALID', field: 'brightness' };
  }
  if (
    p.saturation !== undefined
    && !isNumberInRange(p.saturation, TRADITIONAL_BOUNDS.saturation[0], TRADITIONAL_BOUNDS.saturation[1])
  ) {
    return { code: 'CORRECTION_VALUE_INVALID', field: 'saturation' };
  }
  if (
    p.hue !== undefined
    && !isIntegerInRange(p.hue, TRADITIONAL_BOUNDS.hue[0], TRADITIONAL_BOUNDS.hue[1])
  ) {
    return { code: 'CORRECTION_VALUE_INVALID', field: 'hue' };
  }
  if (p.tint !== undefined) return colorIssue(p.tint, 'tint');
  return null;
}

/** alpha-composite: حضور left/top ثم الرقعة (أبعاد/بايتات) ثم opacity ثم التموضع. */
function alphaCompositeIssue(p: Record<string, unknown>, base: BaseDims): TraditionalIssue | null {
  if (p.left === undefined) return { code: 'OP_MALFORMED', field: 'left' };
  if (p.top === undefined) return { code: 'OP_MALFORMED', field: 'top' };
  const r = patchDimsOrIssue(p.patch, 'patch');
  if ('code' in r) return r;
  if (
    p.opacity !== undefined
    && !isNumberInRange(p.opacity, TRADITIONAL_BOUNDS.opacity[0], TRADITIONAL_BOUNDS.opacity[1])
  ) {
    return { code: 'OPACITY_INVALID', field: 'opacity' };
  }
  // صحيح ≥0 مع احتواء كامل: left+w ≤ width وtop+h ≤ height.
  if (!isIntegerInRange(p.left, 0, base.width - r.w)) return { code: 'PATCH_OUT_OF_BOUNDS', field: 'left' };
  if (!isIntegerInRange(p.top, 0, base.height - r.h)) return { code: 'PATCH_OUT_OF_BOUNDS', field: 'top' };
  return null;
}

/** edge-blend/masked-blend: رقعة full-surface — أبعادها تساوي الأساس حرفياً. */
function fullSurfaceIssue(
  p: Record<string, unknown>,
  base: BaseDims,
  featherRequired: boolean,
): TraditionalIssue | null {
  if (featherRequired && p.featherRadius === undefined) {
    return { code: 'OP_MALFORMED', field: 'featherRadius' };
  }
  const r = patchDimsOrIssue(p.patch, 'patch');
  if ('code' in r) return r;
  if (
    p.featherRadius !== undefined
    && !isIntegerInRange(p.featherRadius, TRADITIONAL_BOUNDS.featherRadius[0], TRADITIONAL_BOUNDS.featherRadius[1])
  ) {
    return { code: 'FEATHER_RADIUS_INVALID', field: 'featherRadius' };
  }
  // متطلب التساوي: PATCH_DIMS_INVALID@patch تعني أبعاد الرقعة = أبعاد الأساس.
  if (r.w !== base.width || r.h !== base.height) return { code: 'PATCH_DIMS_INVALID', field: 'patch' };
  return null;
}

/** clone-stamp: صندوق المصدر ثم احتواؤه ثم مقصد صحيح يستوعب w/h عند الإسقاط. */
function cloneStampIssue(p: Record<string, unknown>, base: BaseDims): TraditionalIssue | null {
  if (!isPlainObject(p.srcBox)) return { code: 'OP_MALFORMED', field: 'srcBox' };
  if (p.dstX === undefined) return { code: 'OP_MALFORMED', field: 'dstX' };
  if (p.dstY === undefined) return { code: 'OP_MALFORMED', field: 'dstY' };
  const box = p.srcBox;
  if (
    !isIntegerAtLeast(box.x, 0) || !isIntegerAtLeast(box.y, 0)
    || !isIntegerAtLeast(box.w, 1) || !isIntegerAtLeast(box.h, 1)
  ) {
    return { code: 'BOX_INVALID', field: 'srcBox' };
  }
  if (box.x + box.w > base.width || box.y + box.h > base.height) {
    return { code: 'BOX_OUT_OF_BOUNDS', field: 'srcBox' };
  }
  if (!isIntegerInRange(p.dstX, 0, base.width - box.w)) return { code: 'DST_OUT_OF_BOUNDS', field: 'dstX' };
  if (!isIntegerInRange(p.dstY, 0, base.height - box.h)) return { code: 'DST_OUT_OF_BOUNDS', field: 'dstY' };
  return null;
}

/** region-crop: صندوق سليم ثم داخل المصدر حصراً. */
function regionCropIssue(p: Record<string, unknown>, base: BaseDims): TraditionalIssue | null {
  if (!isPlainObject(p.box)) return { code: 'OP_MALFORMED', field: 'box' };
  const box = p.box;
  if (
    !isIntegerAtLeast(box.x, 0) || !isIntegerAtLeast(box.y, 0)
    || !isIntegerAtLeast(box.w, 1) || !isIntegerAtLeast(box.h, 1)
  ) {
    return { code: 'BOX_INVALID', field: 'box' };
  }
  if (box.x + box.w > base.width || box.y + box.h > base.height) {
    return { code: 'BOX_OUT_OF_BOUNDS', field: 'box' };
  }
  return null;
}

/** patch: قائمة غير خالية ≤ السقف، وكل مدخل يُفحص كـ alpha-composite بحقول مفهرسة. */
function patchListIssue(p: Record<string, unknown>, base: BaseDims): TraditionalIssue | null {
  if (!Array.isArray(p.patches)) return { code: 'OP_MALFORMED', field: 'patches' };
  const patches: unknown[] = p.patches;
  if (patches.length < 1) return { code: 'PATCHES_EMPTY', field: 'patches' };
  if (patches.length > TRADITIONAL_BOUNDS.patchCountMax) {
    return { code: 'PATCH_COUNT_EXCEEDED', field: 'patches' };
  }
  for (let i = 0; i < patches.length; i++) {
    const entry = patches[i];
    const pf = (name: string): string => `patches[${i}].${name}`;
    if (!isPlainObject(entry)) return { code: 'OP_MALFORMED', field: `patches[${i}]` };
    if (entry.patch === undefined) return { code: 'OP_MALFORMED', field: pf('patch') };
    if (entry.left === undefined) return { code: 'OP_MALFORMED', field: pf('left') };
    if (entry.top === undefined) return { code: 'OP_MALFORMED', field: pf('top') };
    const r = patchDimsOrIssue(entry.patch, pf('patch'));
    if ('code' in r) return r;
    if (!isIntegerInRange(entry.left, 0, base.width - r.w)) {
      return { code: 'PATCH_OUT_OF_BOUNDS', field: pf('left') };
    }
    if (!isIntegerInRange(entry.top, 0, base.height - r.h)) {
      return { code: 'PATCH_OUT_OF_BOUNDS', field: pf('top') };
    }
  }
  return null;
}

// ---- المدقق النقي — بوابة المحرك قبل أي توزيع ----

/**
 * مدقق أمر تقليدي واحد ضد أبعاد الأساس: يعيد أول مشكلة (ترتيب deterministic:
 * dims أولاً، ثم معرفة الوسم، ثم الحضور البنيوي لكل عضو، ثم الحدود العددية، ثم
 * الاحتواء الهندسي ضد dims) أو null إذا سلم كله. OP_MALFORMED = غياب حقل مطلوب أو
 * حاوية خاطئة؛ أما القيم الورقية (مكوّنات/إحداثيات/أعداد) فلكل منها كودها النوعي.
 * النقاط مؤشرات بكسل صحيحة 0..width-1؛ وPATCH_DIMS_INVALID@patch في full-surface
 * تعني تساوي الأبعاد مع الأساس.
 */
export function validateTraditionalOp(
  op: TraditionalOp,
  dims: { width: number; height: number },
): TraditionalIssue | null {
  // (1) الأبعاد أولاً — كل الاحتواء اللاحق يُفحص ضد أساس سليم.
  const dz: unknown = dims;
  if (!isPlainObject(dz)) return { code: 'DIMS_INVALID', field: 'dims' };
  if (
    !isIntegerInRange(dz.width, 1, TRADITIONAL_BOUNDS.maxSide)
    || !isIntegerInRange(dz.height, 1, TRADITIONAL_BOUNDS.maxSide)
  ) {
    return { code: 'DIMS_INVALID', field: 'dims' };
  }
  const base: BaseDims = dims;
  // (2) الوسم معروف — اتحاد مغلق.
  const o: unknown = op;
  if (!isPlainObject(o) || typeof o.op !== 'string') return { code: 'OP_UNKNOWN', field: 'op' };
  const tag = o.op as TraditionalOp['op'];
  if (!TRADITIONAL_OP_TAGS.includes(tag)) return { code: 'OP_UNKNOWN', field: 'op' };
  // (3) التوزيع على العضو — كل فرع يعيد أول مشكلة أو null.
  switch (tag) {
    case 'solid-fill':
      return solidFillIssue(o);
    case 'sampled-fill':
      return sampledFillIssue(o, base);
    case 'gradient-fill':
      return gradientFillIssue(o, base);
    case 'color-correction':
      return colorCorrectionIssue(o);
    case 'alpha-composite':
      return alphaCompositeIssue(o, base);
    case 'edge-blend':
      return fullSurfaceIssue(o, base, true);
    case 'clone-stamp':
      return cloneStampIssue(o, base);
    case 'masked-blend':
      return fullSurfaceIssue(o, base, false);
    case 'region-crop':
      return regionCropIssue(o, base);
    case 'patch':
      return patchListIssue(o, base);
    default:
      return null; // اتحاد مغلق — العضوية فُحصت أعلاه فلا يُبلغ نظرياً
  }
}
