// عقد صورة العمل — STAGE 05 · PHASE 14 · FR-T5-005 (S5-005: استمرارية المشتقات)
// ============================================================================
// صورة العمل = المشهد الحي للصفحة كما يُرسم/يُصدَّر: الأصل المرسّى مُدمَجاً مع
// نطاقات المصنوعات المقبولة الحيّة. **الطور 18 (تحكيم 18-1/18-2): مزج متعدد
// الأدوار — الدوران `clean` و`repair` حصراً** (أدوار mask/diff بلا منتج في
// الشجرة كلها — تظل ARTIFACT_ROLE_UNSUPPORTED). بيانات خالصة لا عمليات: كل
// الدوال نقية، صفر استيرادات Node، صفر وصول قاعدة/قرص — هذا الملف هو
// المرجع الرياضي الوحيد لقانون المزج الذي يطابق compositeBand في
// composition.ts بتّياً (الهوية compositeBand≡candidate ⟺ outsidePx=0
// المثبتة ذهبياً في الطور 13).
//
// العقيدة الملزمة لهذا العقد (تحكيمات الطور 14 المجمّدة):
//  (1) الإلحاق فقط فوق السطح المجمد للطور 05: CleanupCommandKind/CleanupStatus
//      وآلة الانتقال لا تُمسّ — 'working-image:build' عقدة جديدة في اتحاد
//      أوامر التنظيف بلا أثر رجعي على الستة المجمدة (append-only).
//  (2) كل صورة عمل مشتقة حتمية تماماً من (الأصل، المقبولات الحيّة، إصدار
//      المحرك): لا ساعة، لا عشوائية، لا حالة — نفس المدخلات ⇒ نفس البايتات
//      حرفياً (قابلية إعادة البناء المطلقة هي البديل عن «كتابة فوق كل تشغيلة»
//      القديمة التي سجّلها S5-005 كخطر HIGH).
//  (3) المقبول الحيّ واحد لكل (صفحة، دور) — فهرس المخطط الفريد الجزئي يضمنه
//      بنيوياً؛ القراءة هنا تفترض المنادى قد حدّد الواحد الحيّ (getLiveAccepted).
//  (4) مزج النطاقات حتمي: النطاق ثنائي الأبعاد (band) يحدد حيث يستبدل المرشح
//      الأصل بتّياً (4 قنوات شاملة alpha)؛ خارج النطاق = الأصل حرفياً.
//  (5) رفض مصنَّف صاخب لكل فساد: اتحاد أكواد مغلق — لا كود خارج القائمة
//      يُصدر أبداً (نمط CompositionRefusalCode).
// ============================================================================

// ---- إصدار المحرك (يتغير فقط بتغير قانون المزج — كل تغيير يعني إعادة توليد) ----
// الطور 18: 1 ← 2 — قانون المزج دخله بُعد ترتيب الأدوار (تحكيم 18-2/18-3):
// رتبة الدور (clean قبل repair) ثم created_at ASC, id ASC داخل الدور.
// على النطاق القديم (clean حصراً) القانون لم يتغير — إثبات الهوية الرجعية
// (pngSha للحالات أحادية الدور مطابقة للمانيفست v1) مقرَّن في إعادة التوليد.

export const WORKING_IMAGE_ENGINE_VERSION = 2;

/** الأدوار المسموح مزجها وترتيبها الملزم (تحكيم 18-1/18-2) — مصدر وحيد. */
export const WORKING_IMAGE_MERGE_ROLES = ['clean', 'repair'] as const;

/** نوع دور المصنوع داخل مزج صورة العمل (اتحاد مغلق — تحكيم 18-1). */
export type WorkingImageMergeRole = (typeof WORKING_IMAGE_MERGE_ROLES)[number];

/** حدود صورة العمل المجمدة (مرآة COMPOSITION_BOUNDS حيث تتقاطع الدلالات). */
export const WORKING_IMAGE_BOUNDS = {
  /** عتبة ثنينة قناع النسخة — نفس قيمة compositeBand (compositeBand:maskAlphaThreshold). */
  maskAlphaThreshold: 128,
  /** أقصى عدد مصنوعات مقبولة حيّة تدخل مزجاً واحداً (حراسة انفجار). */
  maxLiveArtifacts: 16,
  /** أقصى أبعاد صورة (حراسة OOM — مرآة LIMITS.maxImageSidePx في الاستيراد). */
  maxImageSidePx: 12000,
} as const;

// ---- اتحاد أكواد رفض صورة العمل (مغلق — الترتيب ترتيب البوابات في المحرك) ----

/**
 * اتحاد أكواد رفض بناء صورة العمل — لا كود خارج القائمة يُصدر أبداً.
 * الترتيب أدناه هو ترتيب البوابات الملزم في المحرك (أول اشتعال يفوز):
 */
export type WorkingImageRefusalCode =
  | 'PAGE_NOT_FOUND'            // (1) الصفحة مفقودة — لا مرساة ولا أبعاد
  | 'ARTIFACT_NOT_FOUND'        // (2) مصنوع مقبول حيّ مُعلن اختفى بين التحديد والبناء
  | 'ARTIFACT_NOT_LIVE'         // (3) مصنوع ليس مقبولاً حياً (أُزيح أو رُفض بعد التحديد)
  | 'ARTIFACT_ROLE_UNSUPPORTED' // (4) دور خارج اتحاد المزج (تحكيم 18-1: mask/diff يظل مرفوضاً)
  | 'WORKING_DECODE_FAILED'     // (5) بايتات مصنوع/أصل غير قابلة للفك
  | 'WORKING_DIMS_MISMATCH'     // (6) أبعاد مصنوع ≠ أبعاد الصفحة — لا تصغير أبداً (S5-008)
  | 'WORKING_SHA_MISMATCH'      // (7) بصمة بايتات المصنوع ≠ المسجلة — مصنوع مدوَّس
  | 'WORKING_TOO_MANY_LIVE'     // (8) مقبولات حيّة فوق الحد — رفض قبل أي مزج
  | 'WORKING_BOUNDS_INVALID';   // (9) مدخل فاسد (معرفات/أبعاد) قبل أي بوابة

/** رفض صورة العمل — كود مصنَّف + تفصيل نصي حتمي (بلا ساعة/عشوائية). */
export interface WorkingImageRefusal {
  code: WorkingImageRefusalCode;
  detail: string;
}

// ---- كيانات العقد ----

/** مرجع مصنوع مقبول حيّ يدخل مزج صورة العمل (يحدده المنادى من المتجر). */
export interface LiveArtifactRef {
  artifactId: string;          // معرف صف cleanup_artifacts
  role: WorkingImageMergeRole; // اتحاد المزج المجمد (تحكيم 18-1) — clean | repair
  sha256: string;              // البصمة المسجلة (بوابة 7 تطابق بايتات القرص)
  width: number;
  height: number;
  /** نطاق المزج ثنائي الأبعاد (1 داخل النطاق / 0 خارجه) — طوله w×h حصراً. */
  band: Uint8Array;
}

/** مرساة الصفحة لبناء صورة العمل (الأصل هو قاع المزج دائماً). */
export interface WorkingImagePageAnchor {
  pageId: string;
  width: number;
  height: number;
  /** صورة RGBA مفكوكة للأصل — الأصل يُقرأ مرة واحدة ويُمزج فوقه. */
  originalRgba: { width: number; height: number; data: Uint8Array };
}

/** مدخل بناء صورة العمل — كل شيء يُحقن؛ العقد لا يلمس قاعدة/قرص أبداً. */
export interface WorkingImageBuildInput {
  anchor: WorkingImagePageAnchor;
  liveArtifacts: LiveArtifactRef[];
}

/** نتيجة البناء الناجحة — RGBA حتمي من (المدخلات، إصدار المحرك). */
export interface WorkingImageResult {
  engineVersion: number;
  pageId: string;
  width: number;
  height: number;
  data: Uint8Array;            // w×h×4 — بايتات RGBA النهائية
  /** عدد المصنوعات التي دخلت المزج فعلاً (بعد البوابات). */
  mergedArtifacts: number;
}

export type WorkingImageOutcome =
  | { ok: true; result: WorkingImageResult }
  | { ok: false; refusal: WorkingImageRefusal };

// ---- الحرّاس النقيون ----

const ID_RE = /^[\w:.-]{1,128}$/;
const SHA_RE = /^[0-9a-f]{8,128}$/i;

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** تحقق مدخلات البناء (بوابة 9 مقدّمة — مدخل فاسد لا يلمس المزج أبداً). */
export function validateWorkingImageInput(p: unknown): { code: WorkingImageRefusalCode; field: string } | null {
  if (!isPlainObject(p)) return { code: 'WORKING_BOUNDS_INVALID', field: 'input' };
  const anchor: unknown = p.anchor;
  if (!isPlainObject(anchor)) return { code: 'WORKING_BOUNDS_INVALID', field: 'anchor' };
  if (typeof anchor.pageId !== 'string' || !ID_RE.test(anchor.pageId)) {
    return { code: 'WORKING_BOUNDS_INVALID', field: 'anchor.pageId' };
  }
  const w: unknown = anchor.width;
  const h: unknown = anchor.height;
  if (typeof w !== 'number' || !Number.isFinite(w) || !Number.isInteger(w) || w <= 0 || w > WORKING_IMAGE_BOUNDS.maxImageSidePx) {
    return { code: 'WORKING_BOUNDS_INVALID', field: 'anchor.width' };
  }
  if (typeof h !== 'number' || !Number.isFinite(h) || !Number.isInteger(h) || h <= 0 || h > WORKING_IMAGE_BOUNDS.maxImageSidePx) {
    return { code: 'WORKING_BOUNDS_INVALID', field: 'anchor.height' };
  }
  const rgba: unknown = anchor.originalRgba;
  if (!isPlainObject(rgba)) return { code: 'WORKING_BOUNDS_INVALID', field: 'anchor.originalRgba' };
  if (rgba.width !== w || rgba.height !== h) {
    return { code: 'WORKING_BOUNDS_INVALID', field: 'anchor.originalRgba.dims' };
  }
  if (!(rgba.data instanceof Uint8Array) || rgba.data.length !== w * h * 4) {
    return { code: 'WORKING_BOUNDS_INVALID', field: 'anchor.originalRgba.data' };
  }
  const list: unknown = p.liveArtifacts;
  if (!Array.isArray(list)) return { code: 'WORKING_BOUNDS_INVALID', field: 'liveArtifacts' };
  if (list.length > WORKING_IMAGE_BOUNDS.maxLiveArtifacts) {
    return { code: 'WORKING_TOO_MANY_LIVE', field: 'liveArtifacts' };
  }
  for (let i = 0; i < list.length; i++) {
    const a: unknown = list[i];
    if (!isPlainObject(a)) return { code: 'WORKING_BOUNDS_INVALID', field: `liveArtifacts[${i}]` };
    if (typeof a.artifactId !== 'string' || !ID_RE.test(a.artifactId)) {
      return { code: 'WORKING_BOUNDS_INVALID', field: `liveArtifacts[${i}].artifactId` };
    }
    if (a.role !== 'clean' && a.role !== 'repair') {
      return { code: 'ARTIFACT_ROLE_UNSUPPORTED', field: `liveArtifacts[${i}].role` };
    }
    if (typeof a.sha256 !== 'string' || !SHA_RE.test(a.sha256)) {
      return { code: 'WORKING_BOUNDS_INVALID', field: `liveArtifacts[${i}].sha256` };
    }
    if (typeof a.width !== 'number' || !Number.isInteger(a.width) || a.width <= 0
      || typeof a.height !== 'number' || !Number.isInteger(a.height) || a.height <= 0) {
      return { code: 'WORKING_BOUNDS_INVALID', field: `liveArtifacts[${i}].dims` };
    }
    if (!(a.band instanceof Uint8Array) || a.band.length !== a.width * a.height) {
      return { code: 'WORKING_BOUNDS_INVALID', field: `liveArtifacts[${i}].band` };
    }
  }
  return null;
}

/** هل النطاق ثنائي صالح (كل قيمة 0 أو 1 وطول w×h)؟ — حرّيس داخلي للمدخلات. */
export function isBinaryBand(band: Uint8Array): boolean {
  for (let i = 0; i < band.length; i++) {
    if (band[i] !== 0 && band[i] !== 1) return false;
  }
  return true;
}

// ---- القلب النقي: مزج صورة العمل ----

/**
 * workingImageCompose — القلب النقي لقانون المزج:
 * لكل مصنوع حيّ (بترتيب الإدخال — والمنادى يفرض ترتيب 18-2: رتبة الدور ثم
 * created_at ASC, id ASC): داخل نطاقه يستبدل البكسل بتّياً (4 قنوات شاملة
 * alpha)، وخارجه يبقى كما كان. المصنوعات المتأخرة تغلب المتقدمة داخل
 * تقاطع نطاقاتها (نمط «آخر مقبول يفوز» الموروث من إزاحة المتجر J8b داخل
 * الدور — وعبر الأدوار: repair فوق clean بتحكيم 18-2).
 *
 * هذه الدالة هي المرجع الرياضي: أي تنفيذ محرك (متزامن أو غيره) يجب أن
 * يطابقها بتّياً على نفس المدخلات — والذهب (working-image-golden) يثبّتها.
 */
export function workingImageCompose(
  anchor: WorkingImagePageAnchor,
  liveArtifacts: Array<LiveArtifactRef & { rgba: { width: number; height: number; data: Uint8Array<ArrayBufferLike> } }>,
): { data: Uint8Array<ArrayBuffer>; merged: number } {
  let current: Uint8Array<ArrayBuffer> = new Uint8Array(anchor.originalRgba.data); // نسخة — الأصل لا يُمسّ أبداً
  let merged = 0;
  for (const a of liveArtifacts) {
    current = replaceWithinBand(current, a.rgba.data, a.band);
    merged++;
  }
  return { data: current, merged };
}

/**
 * استبدال بتّي داخل النطاق: لكل بكسل داخل النطاق تأخذ البايتات الأربع من
 * المصنوع حرفياً؛ خارج النطاق تبقى بايتات القاع. المرجع الوحيد للهوية
 * compositeBand≡candidate المثبتة في الطور 13 (خارج النطاق ⇒ القاع).
 */
export function replaceWithinBand(
  base: Uint8Array<ArrayBuffer>,
  candidate: Uint8Array<ArrayBufferLike>,
  band: Uint8Array<ArrayBufferLike>,
): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(base);
  for (let i = 0; i < band.length; i++) {
    if (band[i] !== 0) {
      out[i * 4] = candidate[i * 4]!;
      out[i * 4 + 1] = candidate[i * 4 + 1]!;
      out[i * 4 + 2] = candidate[i * 4 + 2]!;
      out[i * 4 + 3] = candidate[i * 4 + 3]!;
    }
  }
  return out;
}
