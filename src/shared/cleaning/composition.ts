// عقد التركيب المحروس — STAGE 05 · PHASE 13 (FR-T5-009 · التحكيمات المركزية 13-1..13-17)
// الطبقة النقية لعقد محرك التركيب/القبول فوق مخزن التنظيف: الحدود المجمدة + بنّاء
// نطاق الاتحاد (13-4: اتحاد لا تقاطع — مضلع بختم scanline زوجي-فردي بنسخ حرفي
// معلَّق الإحالة من maskOps.ts:91-115، ومستطيل بكسلات نصف-مفتوح بقاع y+h — درس
// P12، وقناع نسخة بثنينة alpha≥128) + الفرق البتّي رباعي القنوات شاملاً alpha +
// الدمج الثنائي 0/1 (خارج النطاق بايتات الأساس حرفياً، داخله بايتات المرشح
// حرفياً — لا مزج جديد أبداً) + مدقق المدخلات النقي.
// قانون الطور (مرآة textRemoval.ts/bubbleCleanup.ts/backgroundRestoration.ts):
// أنواع وتحقق نقيان حصراً — لا sharp ولا node: ولا شبكة ولا أي استيراد من
// العملية الرئيسية؛ المحرك (main/services/cleaning/composition.ts) يستهلك هذا
// العقد ولا يعيد تعريفه؛ ولا استيراد بين العقود (العقيدة العائلية — النسخ
// الحرفي المعلَّق الإحالة هو القناة الوحيدة). النقاء يُصرَّف تحت كلا tsconfig
// (main + renderer) — كل الأرقام والحواصل هنا حتمية بتّياً (IEEE-754، لا
// عشوائية ولا حالة ولا ساعة).
//
// خريطة المسار (13-1): القبول ليس نسخ بايتات — إنه تركيب محروس: يُبنى «نطاق
// العمل» من هندسة الإرسال (لقطة cleanup_jobs.request) اتحاداً (13-4)، ثم
// تُقاس فروق المرشح عن الأصل بتّياً على 4 قنوات؛ كل فرق خارج النطاق رفض
// مصنَّف، وكل فرق داخل النطاق مسجَّل في تقرير خالٍ من الطوابع الزمنية حفاظاً
// على الحتمية. المحرك (المستهلك) يضيف حراسة الحماية/الجيران/الهوية فوق هذه
// الأعداديات؛ هذا العقد مصدر الحقيقة الواحد للهندسة والمقاييس.

// ---- الإصدار ----

/** إصدار عقد محرك التركيب — يُرفَق بتقارير القبول (report.engineVersion) لضبط الترحيل. */
export const COMPOSITION_ENGINE_VERSION = 1;

// ---- الحدود المجمدة — تُثبَّت حرفياً بالاختبارات؛ تغييرها كسر للعقد ----
/**
 * حدود محرك التركيب (التحكيمات 13-1..13-17 وتراث العائلة):
 * - maskAlphaThreshold (قانون P07/A1-1 العائلي — مرآة binarizeInPlace ≥128 في
 *   المحركات الثلاثة، وmaskFromPng قناة alpha حصراً): ثنينة قناع نسخة القناع
 *   عند حدود المحرك — alpha ≥ 128 ⇒ البكسل داخل النطاق؛ ما دون ذلك خارج.
 * - guardPx (تحكيم 13-4): تمدد النطاق بالبكسل بعد الاتحاد — صفر: النطاق هو
 *   اتحاد المصادر كما رُسم بالضبط، لا هامش أمان ولا تضخيم؛ كل بكسل خارج
 *   الاتحاد محروس ببوابة الخروج من النطاق، وكل بكسل داخله مسموح به.
 * - maxNeighborsReported (عقد التقرير — CompositionReport.neighborOverlap):
 *   سقف الجيران المُبلَّغين؛ يُرتبون تنازلياً بعدد البكسلات المتداخلة ثم
 *   معجمياً بمعرف المنطقة، ويُقتطعون عند هذا السقف.
 */
export const COMPOSITION_BOUNDS = {
  maskAlphaThreshold: 128,
  guardPx: 0,
  maxNeighborsReported: 8,
} as const;

// ---- اتحاد أكواد الرفض السبعة عشر (المجمد حرفياً — موثق سطراً-سطراً) ----

/**
 * اتحاد أكواد رفض التركيب — لا كود خارج القائمة يُصدر أبداً. الترتيب أدناه
 * هو ترتيب البوابات في المحرك (أول اشتعال يفوز):
 */
export type CompositionRefusalCode =
  | 'ARTIFACT_NOT_FOUND'         // (بوابة 1) صف المصنوع غير موجود — قبول بلا مصنوع محال.
  | 'JOB_NOT_IN_REVIEW'          // (بوابة 2) حالة المهمة ≠ REVIEW_REQUIRED — لا قبول تلقائي: المحرك لا يرقّي CANDIDATE→REVIEW_REQUIRED أبداً؛ الترقية فعل منادٍ مستقل، وآلة الانتقال تجعل CANDIDATE→ACCEPTED مستحيلة فتتراجع معاملة المتجر كلها لو تُركت.
  | 'CANDIDATE_TAMPERED'         // (بوابة 3) بايتات المرشح على القرص ≠ sha256 المسجل في صف المصنوع — مرشح مدوَّس أو مفقود (المسار candidates/<jobId>/<pageId>.png الذي ينسخ منه المتجر حرفياً).
  | 'COMPOSITION_DECODE_FAILED'  // (بوابة 4) فك بايتات المرشح PNG فشل.
  | 'COMPOSITION_FORMAT_INVALID' // (بوابة 5) mime المصنوع ≠ image/png.
  | 'COMPOSITION_DIMS_MISMATCH'  // (بوابة 6) الأبعاد الثلاثية (مفكوكة/صف المصنوع/صفحة) لا تتطابق — لا تصغير ولا resize أبداً (S5-008).
  | 'ANCHOR_STALE'               // (بوابة 7) مرساة الصفحة متقادمة — sha256(ملف الأصل) ≠ pages.hash (عقيدة R-ANCHOR من إخوة المحرك حرفياً).
  | 'INPUT_EVOLVED'              // (بوابة 8) بصمة دخل المصنوع ≠ pages.hash — بصمة الصفحة هي عمود pages.hash حرفياً (تحكيم 13-5/N05)، فتطور الصفحة يقدّم المصنوع.
  | 'REGION_NOT_FOUND'           // (بوابة 9-أ) صف المنطقة الهدف مفقود (عند regionId غير معدوم).
  | 'REGION_CHANGED_AT_ACCEPT'   // (بوابة 9-ب) الهندسة الحية ≠ لقطة الإعادة في cleanup_jobs.request — طفرة بين الإرسال والقبول (مرآة 11-18 حرفياً).
  | 'REGION_LOCKED'              // (بوابة 9-ج) المنطقة الهدف مقفلة الآن — قفل المستخدم لا يُتجاوز في القبول إطلاقاً.
  | 'MASK_VERSION_NOT_FOUND'     // (بوابة 10-أ) نسخة القناع/أصلها مفقودة أو غير قابلة للفك (وجود فقط — لا يُشترط أن تكون النسخة الحالية؛ موثق).
  | 'MASK_DIMS_MISMATCH'         // (بوابة 10-ب) أبعاد النسخة ≠ أبعاد الصفحة — لا resize أبداً (قانون 10-3/10-4).
  | 'PROTECTED_TOUCHED'          // (بوابة 12) الفروق لمست قناع حماية حياً — رفض صارم بلا override (تحصين مقصود؛ التجاوز ملك واجهة المراجعة الطور 16).
  | 'NEIGHBOR_LOCKED'            // (بوابة 13) الفروق لمست هندسة منطقة أخرى مقفلة — تمديد محافظ لـFR-T5-001.
  | 'COMPOSITION_OUT_OF_SCOPE'   // (بوابة 14) فروق خارج النطاق — بتّية 4 قنوات شاملاً alpha؛ guardPx=0.
  | 'COMPOSITE_IDENTITY_BROKEN'; // (بوابة 15) backstop دفاعي معلَن: compositeBand(base,candidate,band) ≢ candidate بتّياً — غير متوقع الوصول (سابقة gradient-degenerate في P11).

// ---- الأنواع النقية ----

/** صورة RGBA خام: data بالطول width·height·4 حصراً (بترتيب R,G,B,A لكل بكسل). */
export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/**
 * مدخلات بناء النطاق — كل مصدر اختياري معدوماً:
 * - polygon: مضلع بثلاثة رؤوس فأكثر (رؤوس [x,y])؛ أقل من ثلاثة ⇒ يُتجاهل (ختم
 *   المضلع غير معرّف تحته — قانون 11-2 العائلي).
 * - bboxRect: صندوق {x,y,w,h} — مستطيل بكسلات نصف-مفتوح [x,x+w)×[y,y+h).
 * - maskRgba: قناع نسخة (RgbaImage) — يُثنَّن على قناة alpha حصراً (≥128).
 */
export interface BandInput {
  polygon: number[][] | null;
  bboxRect: { x: number; y: number; w: number; h: number } | null;
  maskRgba: RgbaImage | null;
}

/** تداخل جار واحد في التقرير: معرف المنطقة وعدد بكسلات الفروق داخل هندستها. */
export interface NeighborOverlapEntry {
  regionId: string;
  px: number;
}

/**
 * تقرير التركيب — خالٍ من الطوابع الزمنية حفاظاً على الحتمية (المحرك يملؤه
 * مرة واحدة عند القبول ويسجله تحت مفتاح report في حمولة التاريخ):
 * - bandPx: عدد بكسلات النطاق (الاتحاد 13-4).
 * - affectedPx: بكسلات الفروق داخل النطاق (المسموح بها)؛ صفر = مرشح مطابق
 *   تماماً — مسموح ومسجَّل (سلوك الوهمي السليم)، لا رفض.
 * - outsidePx: بكسلات الفروق خارج النطاق — صفر إلزامي عند القبول.
 * - maxChannelErr: أقصى فرق قناة مفردة على البكسلات المتغيرة (بتّي).
 * - changedBbox: الصندوق المحيط بكل البكسلات المتغيرة، أو null عند صفر تغيير.
 * - protectOverlapPx: بكسلات الفروق داخل أقنعة الحماية (يقيسها المحرك عند
 *   البوابة 12 ويملأها في التقرير — الدالة النقية تعيدها صفراً).
 * - neighborOverlap: تداخلات الجيران المقفلة (تنازلياً بالعدد ثم معجمياً
 *   بمعرف المنطقة، بسقف maxNeighborsReported).
 * - identityProven: بوابة الهوية اجتازت (compositeBand ≡ candidate بتّياً).
 */
export interface CompositionReport {
  engineVersion: number;
  artifactId: string;
  jobId: string;
  pageId: string;
  regionId: string | null;
  bandPx: number;
  affectedPx: number;
  outsidePx: number;
  maxChannelErr: number;
  changedBbox: { x: number; y: number; w: number; h: number } | null;
  protectOverlapPx: number;
  neighborOverlap: NeighborOverlapEntry[];
  identityProven: boolean;
}

/** حصيلة الفرق النقية — التقرير ناقص حقول الهوية التي يختمها المحرك. */
export type CompositionDiffMetrics = Omit<
  CompositionReport,
  'engineVersion' | 'artifactId' | 'jobId' | 'pageId' | 'regionId' | 'identityProven'
>;

// ---- مساعدات نقية داخلية (لا تُصدَّر — عقد الوحدة الأعلى مغلق) ----

/** مرآة ID_RE المجمد في validation.ts — محارف المعرفات [\w:.-] بطول 1..128. */
const ID_SEGMENT_RE = /^[\w:.-]{1,128}$/;

/** هل الحاوية كائن مصفوفات-لا (شكل المدقق النقي). */
function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** معرف واحد بشكل سليم (مرآة ID_RE) — داخلي. */
function isIdString(v: unknown): v is string {
  return typeof v === 'string' && ID_SEGMENT_RE.test(v);
}

/**
 * مرآة ISSUE_KINDS المجمد في validation.ts — أنواع مشكلات المراجعة العشرة
 * حرفياً (المدقق المشترك يرفض أي نوع خارجها؛ النسخ هنا لأن العقد النقي
 * لا يستورد — قانون صفر استيراد).
 */
const TEN_ISSUE_KINDS: readonly string[] = [
  'incomplete-removal', 'artifact', 'damaged-line-art', 'damaged-border',
  'color-mismatch', 'texture-mismatch', 'edge-artifact',
  'outside-region-change', 'wrong-dims', 'invalid-output',
];

/** مرآة SEVERITIES المجمدة — الشدات الثلاث حرفياً. */
const THREE_SEVERITIES: readonly string[] = ['info', 'warning', 'error'];

/** سقف طول سبب المراجعة (سلسلة ≤ 2000 أو معدوم — عقد القبول). */
const REASON_MAX_LEN = 2000;

/** تحقق رأس مضلع واحد: زوج أعداد منتهية (دفاع صاخب ضد المدخول الفاسد). */
function validPolygonVertex(v: unknown): boolean {
  return (
    Array.isArray(v) && v.length >= 2
    && typeof v[0] === 'number' && Number.isFinite(v[0])
    && typeof v[1] === 'number' && Number.isFinite(v[1])
  );
}

/** تحقق صندوق واحد: أربعة أعداد منتهية (دفاع صاخب). */
function validBBoxFields(b: unknown): b is { x: number; y: number; w: number; h: number } {
  return (
    isPlainObject(b)
    && typeof b.x === 'number' && Number.isFinite(b.x)
    && typeof b.y === 'number' && Number.isFinite(b.y)
    && typeof b.w === 'number' && Number.isFinite(b.w)
    && typeof b.h === 'number' && Number.isFinite(b.h)
  );
}

// ---- بنّاء نطاق الاتحاد (13-4) ----

/**
 * buildCompositionBand — نطاق العمل: اتحاد (لا تقاطع) كل المصادر المتاحة،
 * بلا أي تمدد (guardPx=0 — تحكيم 13-4). الناتج Uint8Array بطول width·height:
 * 255 داخل النطاق، 0 خارجه. المصادر الثلاثة:
 *
 * 1. polygon بثلاثة رؤوس فأكثر ⇒ ختم scanline زوجي-فردي **بنسخ حرفي معلَّق
 *    الإحالة من stampPolygon (maskOps.ts:91-115) — لا استيراد (قانون صفر
 *    استيراد)**: مراكز صفوف نصف-صحيحة yc=y+0.5، النطاق الرأسي نصف-مفتوح
 *    [ymin,ymax) لكل ضلع، وMath.round شامل على تقاطعات X (المضلع خارج
 *    اللوحة يُقصّ ذاتياً بالحدود [0,width-1]×[yStart,yEnd]).
 * 2. bboxRect ⇒ مستطيل بكسلات نصف-مفتوح [x,x+w)×[y,y+h): أول عمود/صف
 *    Math.floor(·)، والنهاية النصف-مفتوحة Math.ceil(·) بقاع y+h حصراً —
 *    درس P12: لا صف تحت قاع الصندوق أبداً (على المدخلات الصحيحة القادمة
 *    من المحرك — أعداداً صحيحة — يكون المستطيل [x,x+w)×[y,y+h) بالضبط).
 * 3. maskRgba ⇒ ثنينة قناة alpha: alpha ≥ maskAlphaThreshold (128) ⇒ داخل.
 *
 * مضلع أقل من ثلاثة رؤوس يُتجاهل (ليس رفضاً — قانون 11-2: الختم غير معرّف
 * تحته)؛ صندوق غير سليم الأعداد يرمى بصوت (COMPOSITION_BAND:BBOX)؛ رؤوس
 * مضلع فاسدة ترمى بصوت (COMPOSITION_BAND:POLYGON)؛ قناع بأبعاد ≠ اللوحة
 * يرمى بصوت (COMPOSITION_BAND:MASK_DIMS) — المحرك يضمن الحدود قبل النداء
 * (هذه الدفاعات آخر خط، لا مسار عمل).
 */
export function buildCompositionBand(width: number, height: number, inputs: BandInput): Uint8Array {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error('COMPOSITION_BAND:DIMS');
  }
  const band = new Uint8Array(width * height);

  // (1) ختم المضلع — نسخ حرفي معلَّق الإحالة من maskOps.ts:91-115 (stampPolygon).
  //     مضلع دون ثلاثة رؤوس يُتجاهل بالكامل (قانون 11-2 العائلي: الختم غير
  //     معرّف تحته — تجاهل لا رفض).
  const polygon = inputs.polygon;
  if (polygon !== null && polygon.length >= 3) {
    for (const v of polygon) {
      if (!validPolygonVertex(v)) throw new Error('COMPOSITION_BAND:POLYGON');
    }
    const ys = polygon.map((p) => p[1]!);
    const yStart = Math.max(0, Math.floor(Math.min(...ys)));
    const yEnd = Math.min(height - 1, Math.ceil(Math.max(...ys)));
    for (let y = yStart; y <= yEnd; y++) {
      const yc = y + 0.5; // مراكز نصف-صحيحة — قلب اصطلاح stampPolygon.
      const xs: number[] = [];
      for (let i = 0; i < polygon.length; i++) {
        const p1 = polygon[i]!;
        const p2 = polygon[(i + 1) % polygon.length]!;
        if (p1[1] === p2[1]) continue; // ضلع أفقي — لا تقاطع.
        const ymin = Math.min(p1[1]!, p2[1]!);
        const ymax = Math.max(p1[1]!, p2[1]!);
        if (yc < ymin || yc >= ymax) continue; // نصف-مفتوح [ymin,ymax).
        xs.push(p1[0]! + ((yc - p1[1]!) / (p2[1]! - p1[1]!)) * (p2[0]! - p1[0]!));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xa = Math.max(0, Math.round(xs[i]!)); // Math.round شامل للـX.
        const xb = Math.min(width - 1, Math.round(xs[i + 1]!));
        for (let x = xa; x <= xb; x++) band[y * width + x] = 255;
      }
    }
  }

  // (2) مستطيل البكسلات — نصف-مفتوح [x,x+w)×[y,y+h) بقاع y+h (درس P12).
  const rect = inputs.bboxRect;
  if (rect !== null) {
    if (!validBBoxFields(rect)) throw new Error('COMPOSITION_BAND:BBOX');
    const x0 = Math.max(0, Math.floor(rect.x));
    const y0 = Math.max(0, Math.floor(rect.y));
    const x1 = Math.min(width, Math.ceil(rect.x + rect.w)); // نهاية نصف-مفتوحة.
    const y1 = Math.min(height, Math.ceil(rect.y + rect.h)); // القاع — لا صف تحته.
    for (let y = y0; y < y1; y++) {
      const row = y * width;
      for (let x = x0; x < x1; x++) band[row + x] = 255;
    }
  }

  // (3) قناع النسخة — ثنينة alpha ≥ 128 (قانون P07/A1-1؛ قناة alpha حصراً
  //     بنمط maskFromPng — لا قراءة للقنوات اللونية إطلاقاً).
  const mask = inputs.maskRgba;
  if (mask !== null) {
    if (mask.width !== width || mask.height !== height || mask.data.length !== width * height * 4) {
      throw new Error('COMPOSITION_BAND:MASK_DIMS');
    }
    for (let i = 0; i < width * height; i++) {
      if (mask.data[i * 4 + 3]! >= COMPOSITION_BOUNDS.maskAlphaThreshold) band[i] = 255;
    }
  }

  // الاتحاد محقق بنيوياً: كل مصدر يرفع 255 فقط (لا يخفض أبداً) — لا تمدد
  // بعده (guardPx=0): النطاق يسلم كما هو.
  return band;
}

// ---- الفرق البتّي رباعي القنوات ----

/**
 * computeCompositionDiff — فروق الأساس/المرشح بتّياً على 4 قنوات شاملاً alpha:
 * - changed (داخلي): أي بكسل يختلف بأي قناة — بتّياً (لا عتبة ولا سماحية).
 * - affectedPx = changed ∩ band؛ outsidePx = changed ⊄ band؛ صفر تغيير ⇒
 *   bbox معدوم وmaxChannelErr=0.
 * - maxChannelErr: أقصى فرق قناة مفردة (0..255) على البكسلات المتغيرة.
 * - changedBbox: الصندوق المحيط بالمتغير (بأبعاد شاملة، وحد أدنى 1×1).
 * - protectOverlapPx: تُعاد صفراً هنا (المحرك يقيسها عند بوابة الحماية
 *   ويملؤها في التقرير النهائي — عقد القسمة: القياس الخام في المحرك).
 * - neighborOverlap: عند تمرير neighbors اختيارياً تُحسب هنا (تداخل الفروق
 *   مع كل قناع جار) مرتبةً تنازلياً بالعدد ثم معجمياً بمعرف المنطقة، بسقف
 *   maxNeighborsReported، وبإسقاط مدخلات العدد الصفري (جار بلا تداخل لا
 *   يشغل التقرير)؛ بدون المعامل تُعاد مصفوفة فارغة (المحرك يملؤها).
 */
export function computeCompositionDiff(
  base: RgbaImage,
  candidate: RgbaImage,
  band: Uint8Array,
  width: number,
  height: number,
  neighbors?: readonly { regionId: string; mask: Uint8Array }[],
): CompositionDiffMetrics {
  const n = width * height;
  if (base.width !== width || base.height !== height || base.data.length !== n * 4) {
    throw new Error('COMPOSITION_DIFF:BASE_DIMS');
  }
  if (candidate.width !== width || candidate.height !== height || candidate.data.length !== n * 4) {
    throw new Error('COMPOSITION_DIFF:CANDIDATE_DIMS');
  }
  if (band.length !== n) {
    throw new Error('COMPOSITION_DIFF:BAND_DIMS');
  }
  const bd = base.data;
  const cd = candidate.data;
  const changed = new Uint8Array(n); // خريطة الفروق — تُغذي عدّ الجيران أدناه.
  let affectedPx = 0;
  let outsidePx = 0;
  let maxChannelErr = 0;
  let minX = -1;
  let minY = -1;
  let maxX = -1;
  let maxY = -1;
  let bandPx = 0;
  for (let i = 0; i < n; i++) {
    if (band[i]! !== 0) bandPx++;
    const o = i * 4;
    const d0 = bd[o]! - cd[o]!;
    const d1 = bd[o + 1]! - cd[o + 1]!;
    const d2 = bd[o + 2]! - cd[o + 2]!;
    const d3 = bd[o + 3]! - cd[o + 3]!;
    if (d0 === 0 && d1 === 0 && d2 === 0 && d3 === 0) continue;
    changed[i] = 1;
    if (band[i]! !== 0) affectedPx++;
    else outsidePx++;
    const err = Math.max(Math.abs(d0), Math.abs(d1), Math.abs(d2), Math.abs(d3));
    if (err > maxChannelErr) maxChannelErr = err;
    const x = i % width;
    const y = (i - x) / width;
    if (minX < 0 || x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (minY < 0 || y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const neighborOverlap: NeighborOverlapEntry[] = [];
  if (neighbors !== undefined) {
    for (const nb of neighbors) {
      if (nb.mask.length !== n) throw new Error('COMPOSITION_DIFF:NEIGHBOR_DIMS');
      let px = 0;
      for (let i = 0; i < n; i++) {
        if (changed[i] !== 0 && nb.mask[i]! !== 0) px++;
      }
      if (px > 0) neighborOverlap.push({ regionId: nb.regionId, px });
    }
    neighborOverlap.sort((a, b) => (a.px !== b.px ? b.px - a.px : a.regionId < b.regionId ? -1 : 1));
    if (neighborOverlap.length > COMPOSITION_BOUNDS.maxNeighborsReported) {
      neighborOverlap.length = COMPOSITION_BOUNDS.maxNeighborsReported;
    }
  }
  return {
    bandPx,
    affectedPx,
    outsidePx,
    maxChannelErr,
    changedBbox:
      minX < 0
        ? null
        : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
    protectOverlapPx: 0, // يملؤها المحرك بقياس بوابة الحماية — أنظر الترويسة.
    neighborOverlap,
  };
}

// ---- الدمج الثنائي 0/1 ----

/**
 * compositeBand — الدمج الفيزيائي: خارج النطاق بايتات الأساس حرفياً، داخل
 * النطاق بايتات المرشح حرفياً — قناع ثنائي صرف 0/1، لا مزج جديد أبداً
 * (الاستثناء العائلي الوحيد مزج KŌMA المبلَّط — لا يسكن هنا). هوية السلامة
 * (يحرسها المحرك بالبوابة 15): compositeBand ≡ candidate بتّياً ⟺ outsidePx=0.
 */
export function compositeBand(base: RgbaImage, candidate: RgbaImage, band: Uint8Array, width: number, height: number): RgbaImage {
  const n = width * height;
  if (base.width !== width || base.height !== height || base.data.length !== n * 4) {
    throw new Error('COMPOSITION_MERGE:BASE_DIMS');
  }
  if (candidate.width !== width || candidate.height !== height || candidate.data.length !== n * 4) {
    throw new Error('COMPOSITION_MERGE:CANDIDATE_DIMS');
  }
  if (band.length !== n) {
    throw new Error('COMPOSITION_MERGE:BAND_DIMS');
  }
  const out: RgbaImage = { width, height, data: new Uint8Array(n * 4) };
  const bd = base.data;
  const cd = candidate.data;
  const od = out.data;
  for (let i = 0; i < n; i++) {
    const src = band[i]! !== 0 ? cd : bd;
    const o = i * 4;
    od[o] = src[o]!;
    od[o + 1] = src[o + 1]!;
    od[o + 2] = src[o + 2]!;
    od[o + 3] = src[o + 3]!;
  }
  return out;
}

// ---- مدقق المدخلات النقي (بوابة الدخول — قبل أي بوابة محرك) ----

/**
 * اتحاد أكواد رفض مدقق القبول — خارج اتحاد الرفض السبعة عشر (تصنيف مستوى
 * المدخل، مرآة عائلة INVALID في P10/P11/P12؛ يُرمى من المحرك بصيغة
 * COMPOSITION_INVALID:<code>@<field>).
 */
export type CompositionIssueCode =
  | 'PARAMS_INVALID'       // الحاوية ليست كائناً.
  | 'ARTIFACT_ID_INVALID'  // artifactId ليس معرفاً محرساً ([\w:.-] بطول 1..128).
  | 'REVIEWER_INVALID'     // reviewer ∉ {user, agent, editor}.
  | 'REASON_INVALID'       // reason ليس سلسلة ≤ 2000 ولا معدوماً.
  | 'ISSUES_INVALID';      // issues ليست مصفوفة مشكلات سليمة الشكل.

/** مشكلة تحقق واحدة: كود مصنَّف + حقل (كما في العقود المشتركة للمحركات). */
export interface CompositionIssue {
  code: CompositionIssueCode;
  field: string;
}

/**
 * مدقق مدخلات القبول: يعيد أول مشكلة بترتيب فحص deterministic حصراً أو null.
 * الترتيب: الحاوية ← artifactId (محرَّس بنمط ID_SEGMENT_RE) ← reviewer ∈
 * user/agent/editor ← reason (سلسلة ≤ 2000 أو معدوم — الغياب يُعامل معدوماً)
 * ← issues (معدومة/معدومة-قيمة ⇒ سليمة؛ وإلا مصفوفة كل عنصر فيها كائن
 * kind من العشرة حرفياً + severity من الثلاث + note سلسلة أو معدومة).
 * مسارات الحقول المركبة تُبلَّغ بمسار كامل (issues.kind/issues.severity/
 * issues.note) — اصطلاح موثق للاختبارات.
 */
export function validateCompositionParams(p: unknown): CompositionIssue | null {
  if (!isPlainObject(p)) return { code: 'PARAMS_INVALID', field: 'params' };
  if (!isIdString(p.artifactId)) return { code: 'ARTIFACT_ID_INVALID', field: 'artifactId' };
  const reviewer: unknown = p.reviewer;
  if (reviewer !== 'user' && reviewer !== 'agent' && reviewer !== 'editor') {
    return { code: 'REVIEWER_INVALID', field: 'reviewer' };
  }
  const reason: unknown = p.reason;
  if (reason !== undefined && reason !== null) {
    if (typeof reason !== 'string' || reason.length > REASON_MAX_LEN) {
      return { code: 'REASON_INVALID', field: 'reason' };
    }
  }
  const issues: unknown = p.issues;
  if (issues !== undefined && issues !== null) {
    if (!Array.isArray(issues)) return { code: 'ISSUES_INVALID', field: 'issues' };
    for (const item of issues) {
      if (!isPlainObject(item)) return { code: 'ISSUES_INVALID', field: 'issues' };
      if (typeof item.kind !== 'string' || !TEN_ISSUE_KINDS.includes(item.kind)) {
        return { code: 'ISSUES_INVALID', field: 'issues.kind' };
      }
      if (typeof item.severity !== 'string' || !THREE_SEVERITIES.includes(item.severity)) {
        return { code: 'ISSUES_INVALID', field: 'issues.severity' };
      }
      const note: unknown = item.note;
      if (note !== undefined && note !== null && typeof note !== 'string') {
        return { code: 'ISSUES_INVALID', field: 'issues.note' };
      }
    }
  }
  return null;
}
