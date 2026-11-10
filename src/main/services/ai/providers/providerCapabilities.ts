// السجل التوثيقي لقدرات مزودي الترميم السحابي — STAGE 05 · PHASE 09 (FR-T5-004)
// طبقتا الصدق (حسم مركزي 09-1):
//   Tier-1 = isProviderAvailable (contracts/cleaning) — بوابة «السطح الموثق»:
//            المحاور العشرة documented/measured — كل السجلات السبعة false اليوم
//            (التسعيرة/الحدود/الاستبقاء/windows غير مكتملة في أحسن الأحوال).
//   Tier-2 = INPAINT_VALIDATION_VERDICTS — «الحقيقة الاستهلاكية» الوحيدة:
//            التوافر الحي المسبور V1–V8. كل حكم 'not-available' اليوم لأن المسابر
//            الحية V1–V7 لا يمكن تنفيذها بلا اعتماديات المزود (لا مفاتيح في هذه
//            البيئة؛ بند الميزانية الموافَق عليه لم يُستوف عند دخول الطور 09 —
//            بروتوكول §6). المحور windows = V8 جزئي (مستوى بناء) للسجلات السبعة.
// المصادر الحاكمة: docs/stage-05/providers/provider-capability-matrix.md
//                + docs/stage-05/providers/provider-validation.md
// العقيدة: لا تُرقَّى أي دعوى أبداً — كل محور documented يحمل دليله حرفياً،
// وكل محور غير محسوم يُسمّي سبب فشله ومسباره المعلق (أبداً صمت).
// الحصر: 7 سجلات (5 مهايئات + رفضان metadata-only: sdxl و fal)؛ Azure مستبعد
// حصرياً على مستوى الوثائق (حسم 09-2). عقد مجمّد مع H07/H08 — الأسماء لا تتغير.

import type {
  Axis,
  MaskConversionSpec,
  ProviderErrorAxisEntry,
  ProviderMetadata,
  ProviderRateLimitAxis,
  ProviderRetentionAxis,
  ProviderValidationVerdict,
} from '../../../../shared/contracts/cleaning';

// ---- 1. الإصدار والأنواع المحلية (بلا أي استيراد خارج وحدة العقود) ----

/** ختم إصدار سجل القدرات — يردده سجل التشخيص واختبارات التثبيت (H07/H08). */
export const INPAINT_CAPABILITY_VERSION = 'inpaint-cap:v1';

/** AiErrorCode (أكواد ai.ts الاثنا عشر) — يُستخرج بالفهرسة من عقد التنظيف نفسه:
 *  الاتحاد الناتج مطابق حرفياً؛ لا استيراد إضافي خارج وحدة العقود المجمدة. */
type AiErrorCode = ProviderErrorAxisEntry['code'];

/** اتحاد عائلات المزوّد — مطابق حرفياً لـ ProviderFamily في shared/cleaning/providerSpace
 *  (القيم الست نفسها)؛ يُعاد تعريفه محلياً التزاماً بحدود استيراد هذه الوحدة
 *  (مطابقة بنيوية كاملة الاتجاهين — لا ازدواج مصدر حقيقة). */
type ProviderFamily =
  | 'openai-images'
  | 'stability-edit'
  | 'replicate-flux-fill'
  | 'replicate-lama'
  | 'fal-mask'
  | 'clipdrop-clean';

/** محور فاشل مسمّى — يُستدل على T من سياق الإسناد داخل ProviderMetadata. */
function notAvailable<T>(reason: string): Axis<T> {
  return { status: 'not-available', reason };
}

// ---- 2. الأدلة والجداول المشتركة (تُنسخ حرفياً — لا تُرقَّى أبداً) ----

const EV_OPENAPI_YAML = {
  sourceUrl: 'https://raw.githubusercontent.com/openai/openai-openapi/master/openapi.yaml',
  artifact: 'openapi.yaml images/edits (master, fetched 2026-11-08)',
  dateIso: '2026-11-08',
};

const EV_STABILITY_INPAINT = {
  sourceUrl: 'https://docs.stability.ai/api-reference/edit/inpaint',
  artifact: 'docs.stability.ai api-reference edit/inpaint (fetched 2026-11-08)',
  dateIso: '2026-11-08',
};

const EV_STABILITY_PRICING = {
  sourceUrl: 'https://docs.stability.ai/api-reference/edit/inpaint',
  artifact: 'تسعيرة Stability — 5 ائتمانات × $0.01 لكل نداء (docs.stability.ai pricing، 2026-11-08)',
  dateIso: '2026-11-08',
};

const EV_REPLICATE_HTTP = {
  sourceUrl: 'https://replicate.com/docs/reference/http',
  artifact: 'Replicate HTTP reference — POST /v1/predictions (fetched 2026-11-08)',
  dateIso: '2026-11-08',
};

const EV_REPLICATE_RETENTION = {
  sourceUrl: 'https://replicate.com/docs/topics/data-retention',
  artifact: 'سياسة استبقاء بيانات Replicate — إزالة تلقائية للمدخلات والمخرجات بعد ساعة واحدة',
  dateIso: '2026-11-08',
};

/** دليل صفحة موديل Replicate — الصفحة 2026-11-08 والبصمة الحية 2026-11-10 عند وجودها. */
const evReplicateModel = (slug: string, note: string) => ({
  sourceUrl: `https://replicate.com/${slug}`,
  artifact: `صفحة الموديل replicate.com/${slug} (2026-11-08) + docs/reference/http${note}`,
  dateIso: '2026-11-08',
});

const evReplicatePricing = (slug: string, note: string) => ({
  sourceUrl: `https://replicate.com/${slug}`,
  artifact: `صفحة الموديل replicate.com/${slug} — ${note}`,
  dateIso: '2026-11-08',
});

const EV_CLIPDROP_DOCS = {
  sourceUrl: 'https://clipdrop.co/apis/docs/cleanup',
  artifact: 'clipdrop.co/apis/docs/cleanup (جُلبت بنجاح 2026-11-08 — أعادت 404 لدى D06: هشة)',
  dateIso: '2026-11-08',
};

const EV_FAL_ENDPOINT = {
  sourceUrl: 'https://fal.run/fal-ai/lama',
  artifact: 'fal.run/fal-ai/lama (متغير الطابور: fal.ai/queue/fal-ai/lama) — جُلب 2026-11-08',
  dateIso: '2026-11-08',
};

const EV_FAL_AUTH = {
  sourceUrl: 'https://fal.ai',
  artifact: 'Authorization: Key <FAL_KEY> — لا يوجد مخطط تعداد أدق في العقد المجمد',
  dateIso: '2026-11-08',
};

const EV_FAL_DOCS = {
  sourceUrl: 'https://fal.ai',
  artifact: 'وثائق fal.ai — الأخطاء/الحدود/الاستبقاء (جُلبت 2026-11-08)',
  dateIso: '2026-11-08',
};

const EV_FAL_PRICING = {
  sourceUrl: 'https://fal.ai',
  artifact: 'تسعيرة fal — fal-ai/flux-pro/v1/fill: $0.05 لكل ميغابكسل (2026-11-08)',
  dateIso: '2026-11-08',
};

/** بصمات إصدارات Replicate المثبتة (تُرددها specs وأحكام التحقق — حسم 09-3). */
const LAMA_VERSION_PIN = 'cdac78a1bec5b23c07fd29692fb70baa513ea403a39e643c48ec5edadb15fe72';
const FLUX_FILL_VERSION_PIN = 'a053f84125613d83e65328a289e14eb6639e10725c243e8fb0c24128e5573f4c';
const SDXL_VERSION_PIN = 'a5b13068cc81a89a4fbeefeccc774869fcb34df4dbc92c1555e0f2771d49dde7';

/** صياغة محور windows الموحدة للسجلة السبعة (V8 جزئي — مستوى بناء حصراً). */
const WINDOWS_V8_PARTIAL_REASON =
  'V8 جزئي (مستوى بناء) عبر عدّاء Windows لهذا الطور — المعرف يسجل في الدفتر؛ V8 الكامل يتطلب نداء شبكي حي';

// سلوك المحاسبة عند الفشل غير موثق لدى OpenAI — يُقاس بمسبار V5
// (charged:false هنا = طلب مرفوض قبل التوليد، تقدير غير موثق لا دعوى)
const OPENAI_ERROR_TABLE: readonly ProviderErrorAxisEntry[] = [
  { httpStatus: 400, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
  { httpStatus: 401, code: 'AI_AUTH', retryable: false, charged: false },
  { httpStatus: 403, code: 'AI_AUTH', retryable: false, charged: false },
  { httpStatus: 410, code: 'AI_CAPABILITY_MISSING', retryable: false, charged: false },
  { httpStatus: 429, code: 'AI_RATE_LIMITED', retryable: true, charged: false },
  { httpStatus: 500, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
  { httpStatus: 503, code: 'AI_PROVIDER_ERROR', retryable: true, charged: false },
];

// التوليدات الفاشلة لا تُحتسب (موثق لدى Stability) — ما عدا ترشيح المحتوى أدناه
const STABILITY_ERROR_TABLE: readonly ProviderErrorAxisEntry[] = [
  { httpStatus: 400, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
  { httpStatus: 401, code: 'AI_AUTH', retryable: false, charged: false },
  { httpStatus: 402, code: 'AI_QUOTA', retryable: false, charged: false },
  { httpStatus: 403, code: 'AI_AUTH', retryable: false, charged: false },
  { httpStatus: 413, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
  { httpStatus: 422, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
  { httpStatus: 429, code: 'AI_RATE_LIMITED', retryable: true, charged: false },
  { httpStatus: 500, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
  // جسم الرد CONTENT_FILTERED (يصل تحت 400): الخرج المموّه قد يُحتسب — charged:true تحفظاً
  { httpStatus: 400, code: 'AI_PROVIDER_ERROR', retryable: false, charged: true },
];

// جدول أخطاء منصة Replicate (يشترك lama/flux-fill/sdxl) — التشغيلات الفاشلة
// لا تُحتسب (موثق). E9243/E1001 تصل في جسم الرد تحت 422 ويحسمها
// classifyReplicateErrorBody بغض النظر عن حالة HTTP.
const REPLICATE_PLATFORM_ERRORS: readonly ProviderErrorAxisEntry[] = [
  { httpStatus: 401, code: 'AI_AUTH', retryable: false, charged: false },
  // 404: سابقة slug المتقادم zhiqw2002/lama — نُصنّفها AI_CAPABILITY_MISSING لا خطأ مزود عام
  { httpStatus: 404, code: 'AI_CAPABILITY_MISSING', retryable: false, charged: false },
  { httpStatus: 429, code: 'AI_RATE_LIMITED', retryable: true, charged: false },
  // E9243: خطأ تنبؤ غير قابل لإعادة المحاولة
  { httpStatus: 422, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
  // E1001: قابل لإعادة المحاولة
  { httpStatus: 422, code: 'AI_PROVIDER_ERROR', retryable: true, charged: false },
  { httpStatus: 500, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
];

const FAL_ERROR_TABLE: readonly ProviderErrorAxisEntry[] = [
  // 422 content_policy_violation: قد تُحتسب إذا استُهلك وقت GPU قبل الرفض (fal) — charged:true تحفظاً
  { httpStatus: 422, code: 'AI_PROVIDER_ERROR', retryable: false, charged: true },
  // 5xx: لا تُحتسب أبداً (موثق) — 502/503/504 قابلة لإعادة المحاولة وفق المصنِّف العام
  { httpStatus: 500, code: 'AI_PROVIDER_ERROR', retryable: false, charged: false },
];

const REPLICATE_RATE_LIMITS: ProviderRateLimitAxis = { requestsPerMinute: 600, concurrency: null, retryAfterHonored: false };

const REPLICATE_RETENTION: ProviderRetentionAxis = {
  windowHours: 1,
  trainsOnInput: null,
  termsUrl: 'https://replicate.com/docs/topics/data-retention',
  consentWording: 'تُزال مدخلات ومخرجات التنبؤات تلقائياً بعد ساعة واحدة (Replicate) — يُعرض في حوار الموافقة قبل الرفع',
};

// ---- 3. سجلات الميتاداتا السبعة (Tier-1 — السطح الموثق) ----

// (أ) OpenAI images/edits — الناقل الموثق الوحيد بدلالة alpha0-edits
const META_OPENAI: ProviderMetadata = {
  providerId: 'openai-images-edits',
  kind: 'images-edits',
  capability: 'inpainting',
  endpoint: {
    status: 'documented',
    value: { method: 'POST', url: 'https://api.openai.com/v1/images/edits', transport: 'both' },
    evidence: EV_OPENAPI_YAML,
  },
  auth: {
    status: 'documented',
    value: { scheme: 'bearer', headerName: 'Authorization' },
    evidence: EV_OPENAPI_YAML,
  },
  input: {
    status: 'documented',
    value: {
      imageFormats: ['png', 'webp', 'jpg'],
      maxImageBytes: 52428800,
      maxImages: 16,
      maskFormat: 'png-alpha',
      maxMaskBytes: 4194304,
      maskMustMatchImageDims: true,
      maskSemantics: {
        semantics: 'alpha0-edits',
        provenance: 'documented',
        versionPin: null,
        evidenceRef: 'openai-openapi master yaml + openai-node v7.53.0 images.ts (identical wording)',
      },
      promptRequired: true,
      maxPromptChars: 32000,
      extraParams: [
        { name: 'model', kind: 'pinned-model', constraint: 'gpt-image-2.5-sunburst — gpt-image-1 أُوقف 2026-10-23' },
        { name: 'size', kind: 'optional', constraint: 'مقاسات قياسية أو حر ÷16 ضمن نسبة 1:3–3:1' },
        { name: 'quality', kind: 'optional', constraint: 'جودة الخرج' },
        { name: 'output_format', kind: 'optional', constraint: 'png|jpeg|webp' },
        { name: 'n', kind: 'optional', constraint: 'عدد الصور — المهايئ يرسل 1' },
        { name: 'markup', kind: 'never-send', constraint: 'متعارض مع القناع (حصرية متبادلة) — لا يُرسل أبداً' },
        { name: 'response_format', kind: 'never-send', constraint: 'مهمل (deprecated) — لا يُرسل' },
      ],
    },
    evidence: EV_OPENAPI_YAML,
  },
  output: {
    status: 'documented',
    value: {
      formats: ['png', 'jpeg', 'webp', 'gif'],
      // data[0].b64_json حصراً — لا مسار url
      encoding: 'b64-json',
      outputDimsPolicy: 'requested-size (3 standards + arbitrary ÷16, 1:3–3:1, ≤3840×2160)',
      maxOutputDims: { width: 3840, height: 2160 },
    },
    evidence: EV_OPENAPI_YAML,
  },
  errors: { status: 'documented', value: OPENAI_ERROR_TABLE, evidence: EV_OPENAPI_YAML },
  pricing: notAvailable(
    'تسعيرة رسمية غير متاحة من بيئة البحث (Cloudflare 403 — أعيدت المحاولة 2026-11-10)؛ فهرس المجتمع NON-OFFICIAL لا يُشحن أبداً كقيمة — مسبار V5 مطلوب',
  ),
  rateLimits: notAvailable('جداول الحدود غير متاحة — مسبار V6 مطلوب'),
  retention: notAvailable('سياسات الاستبقاء غير متاحة — مسبار V7 مطلوب'),
  windows: notAvailable(WINDOWS_V8_PARTIAL_REASON),
};

// (ب) Stability stable-image/edit/inpaint — قوة التدرج موثقة (passthrough) والخرج ثابت 4MP
const META_STABILITY: ProviderMetadata = {
  providerId: 'stability-edit-inpaint',
  kind: 'stable-image-edit',
  capability: 'inpainting',
  endpoint: {
    status: 'documented',
    value: { method: 'POST', url: 'https://api.stability.ai/v2beta/stable-image/edit/inpaint', transport: 'multipart' },
    evidence: EV_STABILITY_INPAINT,
  },
  auth: {
    status: 'documented',
    value: { scheme: 'bearer', headerName: 'Authorization' },
    evidence: EV_STABILITY_INPAINT,
  },
  input: {
    status: 'documented',
    value: {
      imageFormats: ['png', 'jpg', 'webp'],
      maxImageBytes: 10485760,
      maxImages: 1,
      maskFormat: 'png-bw',
      maxMaskBytes: 10485760,
      // إعادة القياس التلقائي للقناع موثقة — لا رفض عند تباين الأبعاد
      maskMustMatchImageDims: false,
      maskSemantics: {
        semantics: 'white-edits',
        provenance: 'documented',
        versionPin: null,
        evidenceRef: 'docs.stability.ai edit/inpaint — B/W: black=0 strength, white=max',
      },
      promptRequired: true,
      maxPromptChars: 1000,
      extraParams: [
        { name: 'image-formats-note', kind: 'undocumented-tolerant', constraint: 'صيغ الصور لم تُستخرج من الصفحات الرسمية — قيمنا متسامحة' },
        { name: 'max-image-bytes', kind: 'zenith-imposed-cap', constraint: '10MB سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'max-mask-bytes', kind: 'zenith-imposed-cap', constraint: '10MB سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'max-prompt-chars', kind: 'zenith-imposed-cap', constraint: '1000 حرف سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'negative_prompt', kind: 'optional', constraint: 'نص سلبي اختياري' },
        { name: 'seed', kind: 'optional', constraint: 'بذرة اختيارية للحتمية' },
        { name: 'output_format', kind: 'optional', constraint: 'png|jpeg|webp' },
        // حسم 09-12: احترام قناع المستخدم الحرفي — المهايئ يرسل دائماً 0 رغم الافتراضي 5
        { name: 'grow_mask', kind: 'adapter-pinned', constraint: '0–100 افتراضي 5 — المهايئ يرسل دائماً 0 (حسم 09-12: قناع المستخدم الحرفي، FR-T5-002)' },
      ],
    },
    evidence: EV_STABILITY_INPAINT,
  },
  output: {
    status: 'documented',
    value: {
      formats: ['png', 'jpeg', 'webp'],
      // Accept: image/* — بايتات خام لا ترميز
      encoding: 'raw-bytes',
      outputDimsPolicy: 'fixed-4MP (aspect tolerance ±1%, area 3.5–4.5MP — unverified until V3)',
      maxOutputDims: null,
    },
    evidence: EV_STABILITY_INPAINT,
  },
  errors: { status: 'documented', value: STABILITY_ERROR_TABLE, evidence: EV_STABILITY_INPAINT },
  pricing: {
    status: 'documented',
    value: [{ model: 'stable-image/edit/inpaint', unit: 'per-call (5 credits × $0.01)', usd: 0.05 }],
    evidence: EV_STABILITY_PRICING,
  },
  rateLimits: {
    status: 'documented',
    // الموثق 150 طلب/10ث ⇒ 900/دقيقة استنتاجي — يُقاس بمسبار V6
    value: { requestsPerMinute: 900, concurrency: null, retryAfterHonored: false },
    evidence: EV_STABILITY_INPAINT,
  },
  retention: notAvailable('لا تصريح "لا تدريب على الصور" وُجد — جزئي غير مؤكد — مسبار V7'),
  windows: notAvailable(WINDOWS_V8_PARTIAL_REASON),
};

// (ج) Replicate allenhooo/lama — القطبية موثقة على مستوى الخوارزمية (masks.py)
//      مع تحفظ «معالجة الاستضافة» حتى مسبار V2 (سجل فرضيات P04-D06)
const META_LAMA: ProviderMetadata = {
  providerId: 'replicate-allenhooo-lama',
  kind: 'replicate-prediction',
  capability: 'inpainting',
  endpoint: {
    status: 'documented',
    value: { method: 'POST', url: 'https://api.replicate.com/v1/predictions', transport: 'json' },
    evidence: evReplicateModel('allenhooo/lama', ' — بصمة الإصدار جُلبت حياً 2026-11-10'),
  },
  auth: {
    status: 'documented',
    // رموز r8_
    value: { scheme: 'bearer', headerName: 'Authorization' },
    evidence: EV_REPLICATE_HTTP,
  },
  input: {
    status: 'documented',
    value: {
      imageFormats: ['png', 'jpg', 'webp'],
      maxImageBytes: 10485760,
      maxImages: 1,
      maskFormat: 'png-bw',
      maxMaskBytes: 10485760,
      // fail-closed — غير موثق؛ الرفض أأمن
      maskMustMatchImageDims: true,
      maskSemantics: {
        semantics: 'white-edits',
        provenance: 'documented',
        versionPin: LAMA_VERSION_PIN,
        evidenceRef: 'LaMa repo saicinpainting/training/data/masks.py (mask=1.0=hole — algorithm-level convention) + replicate.com/allenhooo/lama',
      },
      promptRequired: false,
      maxPromptChars: 0,
      extraParams: [
        { name: 'image-formats-note', kind: 'undocumented-tolerant', constraint: 'الصفحة تقبل URL/ملف/base64 — قيود الصيغ غير مستخرجة' },
        { name: 'max-image-bytes', kind: 'zenith-imposed-cap', constraint: '10MB سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'max-mask-bytes', kind: 'zenith-imposed-cap', constraint: '10MB سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'polarity-caveat', kind: 'hosting-unverified', constraint: 'hosting-level mask handling unverified until V2 live probe (P04-D06 hypothesis register)' },
      ],
    },
    evidence: evReplicateModel('allenhooo/lama', ' — بصمة الإصدار جُلبت حياً 2026-11-10'),
  },
  output: {
    status: 'documented',
    value: {
      formats: ['png'],
      // تنزيل عبر قائمة السماح (REPLICATE_DOWNLOAD_ALLOWLIST) — حسم 09-11
      encoding: 'file-uri',
      outputDimsPolicy: 'exact-input (LaMa يحفظ الأبعاد)',
      maxOutputDims: null,
    },
    evidence: evReplicateModel('allenhooo/lama', ''),
  },
  errors: { status: 'documented', value: REPLICATE_PLATFORM_ERRORS, evidence: EV_REPLICATE_HTTP },
  pricing: {
    status: 'documented',
    value: [{ model: 'allenhooo/lama', unit: 'per-second (T4)', usd: 0.000225 }],
    evidence: evReplicatePricing('allenhooo/lama', 'تسعيرة بالثانية (T4) — متحقق حي 2026-11-08 (≈$0.00022 للتشغيلة)'),
  },
  rateLimits: { status: 'documented', value: REPLICATE_RATE_LIMITS, evidence: EV_REPLICATE_HTTP },
  retention: { status: 'documented', value: REPLICATE_RETENTION, evidence: EV_REPLICATE_RETENTION },
  windows: notAvailable(WINDOWS_V8_PARTIAL_REASON),
};

// (د) Replicate black-forest-labs/flux-fill-dev — القطبية موثقة حرفياً على الصفحة + قيد رخصة BFL
const META_FLUX: ProviderMetadata = {
  providerId: 'replicate-flux-fill-dev',
  kind: 'replicate-prediction',
  capability: 'inpainting',
  endpoint: {
    status: 'documented',
    value: { method: 'POST', url: 'https://api.replicate.com/v1/predictions', transport: 'json' },
    evidence: evReplicateModel('black-forest-labs/flux-fill-dev', ' — بصمة الإصدار جُلبت حياً 2026-11-10'),
  },
  auth: {
    status: 'documented',
    value: { scheme: 'bearer', headerName: 'Authorization' },
    evidence: EV_REPLICATE_HTTP,
  },
  input: {
    status: 'documented',
    value: {
      imageFormats: ['png', 'jpg', 'webp'],
      maxImageBytes: 10485760,
      maxImages: 1,
      maskFormat: 'png-bw',
      maxMaskBytes: 10485760,
      // 'Must have the same size as image' — موثقة حرفياً على الصفحة
      maskMustMatchImageDims: true,
      maskSemantics: {
        semantics: 'white-edits',
        provenance: 'documented',
        versionPin: FLUX_FILL_VERSION_PIN,
        evidenceRef: 'replicate.com/black-forest-labs/flux-fill-dev — "Black areas will be preserved while white areas will be inpainted"',
      },
      promptRequired: true,
      maxPromptChars: 1000,
      extraParams: [
        { name: 'steps', kind: 'optional', constraint: '1–50 افتراضي 28' },
        { name: 'output_format', kind: 'optional', constraint: 'webp|jpg|png' },
        { name: 'max-image-bytes', kind: 'zenith-imposed-cap', constraint: '10MB سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'max-mask-bytes', kind: 'zenith-imposed-cap', constraint: '10MB سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'max-prompt-chars', kind: 'zenith-imposed-cap', constraint: '1000 حرف سقف مفروض من Zenith — غير موثق لدى المزود' },
        { name: 'license', kind: 'FLUX.1-dev-non-commercial', constraint: 'الاستخدام التجاري يتطلب رخصة BFL — بديل خالٍ من القيد: lucataco/sdxl-inpainting (مرفوض هذا الطور لغياب القطبية الموثقة)' },
      ],
    },
    evidence: evReplicateModel('black-forest-labs/flux-fill-dev', ' — بصمة الإصدار جُلبت حياً 2026-11-10'),
  },
  output: {
    status: 'documented',
    value: {
      formats: ['webp', 'jpg', 'png'],
      encoding: 'file-uri',
      outputDimsPolicy: 'expected-after-plan (auto-scale multiples of 32, ≤1440 — in-tree policy)',
      maxOutputDims: null,
    },
    evidence: evReplicateModel('black-forest-labs/flux-fill-dev', ''),
  },
  errors: { status: 'documented', value: REPLICATE_PLATFORM_ERRORS, evidence: EV_REPLICATE_HTTP },
  pricing: {
    status: 'documented',
    value: [{ model: 'black-forest-labs/flux-fill-dev', unit: 'per-second', usd: 0.001525 }],
    evidence: evReplicatePricing('black-forest-labs/flux-fill-dev', 'تسعيرة بالثانية (2026-11-08)'),
  },
  rateLimits: { status: 'documented', value: REPLICATE_RATE_LIMITS, evidence: EV_REPLICATE_HTTP },
  retention: { status: 'documented', value: REPLICATE_RETENTION, evidence: EV_REPLICATE_RETENTION },
  windows: notAvailable(WINDOWS_V8_PARTIAL_REASON),
};

// (هـ) Clipdrop cleanup/v1 — وثائق هشة (أعادت 404 لدى D06) ولا prompt إطلاقاً
const META_CLIPDROP: ProviderMetadata = {
  providerId: 'clipdrop-cleanup',
  kind: 'clipdrop-cleanup',
  capability: 'inpainting',
  endpoint: {
    status: 'documented',
    value: { method: 'POST', url: 'https://clipdrop-api.co/cleanup/v1', transport: 'multipart' },
    evidence: EV_CLIPDROP_DOCS,
  },
  auth: {
    status: 'documented',
    value: { scheme: 'api-key-header', headerName: 'x-api-key' },
    evidence: EV_CLIPDROP_DOCS,
  },
  input: {
    status: 'documented',
    value: {
      imageFormats: ['png', 'jpg'],
      maxImageBytes: 31457280,
      maxImages: 1,
      maskFormat: 'png-bw',
      maxMaskBytes: 10485760,
      // 'same resolution' — موثقة
      maskMustMatchImageDims: true,
      maskSemantics: {
        semantics: 'white-edits',
        provenance: 'documented',
        versionPin: null,
        evidenceRef: 'clipdrop.co/apis/docs/cleanup — pure B/W: 0=keep, 255=clean up',
      },
      promptRequired: false,
      maxPromptChars: 0,
      extraParams: [
        { name: 'mode', kind: 'adapter-pinned', constraint: 'fast|quality — المهايئ يرسل دائماً quality' },
        { name: 'docs-fragile', kind: 'maintenance-risk', constraint: 'docs-fragile: أعيد جلبها 404 لدى D06 — مخاطرة صيانة Jasper' },
        { name: 'max-mask-bytes', kind: 'zenith-imposed-cap', constraint: '10MB سقف مفروض من Zenith — غير موثق لدى المزود' },
      ],
    },
    evidence: EV_CLIPDROP_DOCS,
  },
  output: {
    status: 'documented',
    value: {
      formats: ['png'],
      encoding: 'raw-bytes',
      outputDimsPolicy: 'exact-input (same dims as input)',
      maxOutputDims: null,
    },
    evidence: EV_CLIPDROP_DOCS,
  },
  errors: notAvailable(
    'مجموعة حالات HTTP غير مستخرجة من الوثائق (هشة) — أسماء المحاور الفاشلة: errors — يُستخدم المصنِّف العام مؤقتاً',
  ),
  pricing: notAvailable(
    'سعر الدولار/الائتمان يُعرض من العميل (client-rendered) — 1 ائتمان/نداء + 100 مجانية تطوير — مسبار V5',
  ),
  rateLimits: {
    status: 'documented',
    value: { requestsPerMinute: 60, concurrency: null, retryAfterHonored: false },
    evidence: EV_CLIPDROP_DOCS,
  },
  retention: notAvailable('غير موثقة — مسبار V7'),
  windows: notAvailable(WINDOWS_V8_PARTIAL_REASON),
};

// (و) lucataco/sdxl-inpainting — مرفوض هذا الطور (metadata-only حسم 09-2/09-3):
//      القطبية غير موثقة + لا عائلة أبعاد مجمّدة — بصمة الإصدار أدناه للتثبيت فقط
const META_SDXL: ProviderMetadata = {
  providerId: 'replicate-lucataco-sdxl',
  kind: 'replicate-prediction',
  capability: 'inpainting',
  endpoint: {
    status: 'documented',
    value: { method: 'POST', url: 'https://api.replicate.com/v1/predictions', transport: 'json' },
    evidence: evReplicateModel('lucataco/sdxl-inpainting', ` — بصمة الإصدار ${SDXL_VERSION_PIN} (حسم 09-3، metadata-only)`),
  },
  auth: {
    status: 'documented',
    value: { scheme: 'bearer', headerName: 'Authorization' },
    evidence: EV_REPLICATE_HTTP,
  },
  input: notAvailable(
    'قطبية القناع غير موثقة على صفحة الموديل (P04-D06) + لا توجد عائلة أبعاد مجمّدة في providerSpace (الجدول المجدّد 6 عائلات) — الرفض حتى مسبار V2 + تعديل مجدول للجدول',
  ),
  output: {
    status: 'documented',
    value: {
      // المنصة لا تقيد أصناف الخرج (كل موديل يعلن أصنافه) — أصناف هذا الموديل غير
      // مستخرجة: السجل مرفوض metadata-only ولا يُستهلك للتوطين أبداً
      formats: [],
      encoding: 'file-uri',
      outputDimsPolicy: 'model-level — غير مستخرج (سجل مرفوض metadata-only حتى مسبار V2)',
      maxOutputDims: null,
    },
    evidence: EV_REPLICATE_HTTP,
  },
  errors: { status: 'documented', value: REPLICATE_PLATFORM_ERRORS, evidence: EV_REPLICATE_HTTP },
  pricing: {
    status: 'documented',
    value: [{ model: 'lucataco/sdxl-inpainting', unit: 'per-run (per-second estimate)', usd: 0.031 }],
    evidence: evReplicatePricing('lucataco/sdxl-inpainting', 'تقدير تكلفة التشغيلة الواحدة (per-second estimate، 2026-11-08)'),
  },
  rateLimits: { status: 'documented', value: REPLICATE_RATE_LIMITS, evidence: EV_REPLICATE_HTTP },
  retention: { status: 'documented', value: REPLICATE_RETENTION, evidence: EV_REPLICATE_RETENTION },
  windows: notAvailable(WINDOWS_V8_PARTIAL_REASON),
};

// (ز) fal-ai/lama (fal.run) — مرفوض هذا الطور (metadata-only): القطبية غير موثقة
//      على أي صفحة schema — بيانات المنصة أدناه للتثبيت فقط حتى مسبار V2
const META_FAL: ProviderMetadata = {
  providerId: 'fal-ai-mask',
  kind: 'fal-run',
  capability: 'inpainting',
  endpoint: {
    status: 'documented',
    value: { method: 'POST', url: 'https://fal.run/fal-ai/lama', transport: 'json' },
    evidence: EV_FAL_ENDPOINT,
  },
  auth: {
    status: 'documented',
    value: { scheme: 'api-key-header', headerName: 'Authorization' },
    evidence: EV_FAL_AUTH,
  },
  input: notAvailable('قطبية القناع غير موثقة على أي صفحة schema — NOT AVAILABLE حتى مسبار V2 (مصفوفة القدرات §3)'),
  output: {
    status: 'documented',
    value: {
      formats: ['png', 'jpeg'],
      encoding: 'url',
      outputDimsPolicy: 'dims must match image/mask',
      maxOutputDims: null,
    },
    evidence: EV_FAL_DOCS,
  },
  errors: { status: 'documented', value: FAL_ERROR_TABLE, evidence: EV_FAL_DOCS },
  pricing: {
    status: 'documented',
    value: [{ model: 'fal-ai/flux-pro/v1/fill', unit: 'per-megapixel', usd: 0.05 }],
    evidence: EV_FAL_PRICING,
  },
  rateLimits: {
    status: 'documented',
    // 2 متزامن يرتفع إلى 40 مع سجل الائتمان
    value: { requestsPerMinute: null, concurrency: 2, retryAfterHonored: false },
    evidence: EV_FAL_DOCS,
  },
  retention: {
    status: 'documented',
    value: {
      windowHours: 168,
      trainsOnInput: null,
      termsUrl: 'https://fal.ai',
      consentWording: 'تبقى الملفات على CDN ≥7 أيام (fal.ai) — يُعرض في حوار الموافقة',
    },
    evidence: EV_FAL_DOCS,
  },
  windows: notAvailable(WINDOWS_V8_PARTIAL_REASON),
};

/** السجل التوثيقي الكامل — 7 سجلات بهذا الترتيب المجمّد (تثبته INPAINT_METADATA_PROVIDER_IDS). */
export const INPAINT_PROVIDER_METADATA: Readonly<Record<string, ProviderMetadata>> = {
  'openai-images-edits': META_OPENAI,
  'stability-edit-inpaint': META_STABILITY,
  'replicate-allenhooo-lama': META_LAMA,
  'replicate-flux-fill-dev': META_FLUX,
  'clipdrop-cleanup': META_CLIPDROP,
  'replicate-lucataco-sdxl': META_SDXL,
  'fal-ai-mask': META_FAL,
};

/** الحدود المجمّدة — مفاتيح السجل السبعة بهذا الترتيب (تثبتها اختبارات H07/H08). */
export const INPAINT_METADATA_PROVIDER_IDS: readonly string[] = Object.keys(INPAINT_PROVIDER_METADATA);

// ---- 4. مواصفات تحويل القناع (5 مهايئات — sdxl/fal مستبعدان:
//      دلالة هدفهما 'undocumented' والعقد يستبعدها من MaskConversionSpec.to) ----

export const INPAINT_MASK_SPECS: Readonly<Record<string, MaskConversionSpec>> = {
  'openai-images-edits': {
    from: 'alpha255-repaint',
    to: 'alpha0-edits',
    conversion: 'invert-alpha',
    declaration: { semantics: 'alpha0-edits', provenance: 'documented', versionPin: null, evidenceRef: 'openai-openapi master' },
    antiAlias: 'threshold-resmooth',
    dimsMismatch: 'reject',
    maxMaskBytes: 4194304,
  },
  'stability-edit-inpaint': {
    from: 'alpha255-repaint',
    to: 'white-edits',
    conversion: 'alpha-to-luminance',
    declaration: { semantics: 'white-edits', provenance: 'documented', versionPin: null, evidenceRef: 'docs.stability.ai edit/inpaint' },
    // قوة التدرج موثقة لدى Stability — بايتات حرفية بلا عتبة
    antiAlias: 'passthrough',
    dimsMismatch: 'resize-to-image',
    maxMaskBytes: 10485760,
  },
  'replicate-allenhooo-lama': {
    from: 'alpha255-repaint',
    to: 'white-edits',
    conversion: 'alpha-to-luminance',
    declaration: { semantics: 'white-edits', provenance: 'documented', versionPin: LAMA_VERSION_PIN, evidenceRef: 'LaMa repo masks.py' },
    antiAlias: 'threshold-resmooth',
    dimsMismatch: 'reject',
    maxMaskBytes: 10485760,
  },
  'replicate-flux-fill-dev': {
    from: 'alpha255-repaint',
    to: 'white-edits',
    conversion: 'alpha-to-luminance',
    declaration: { semantics: 'white-edits', provenance: 'documented', versionPin: FLUX_FILL_VERSION_PIN, evidenceRef: 'replicate.com/black-forest-labs/flux-fill-dev' },
    antiAlias: 'threshold-resmooth',
    dimsMismatch: 'reject',
    maxMaskBytes: 10485760,
  },
  'clipdrop-cleanup': {
    from: 'alpha255-repaint',
    to: 'white-edits',
    conversion: 'alpha-to-luminance',
    declaration: { semantics: 'white-edits', provenance: 'documented', versionPin: null, evidenceRef: 'clipdrop cleanup docs' },
    antiAlias: 'threshold-resmooth',
    dimsMismatch: 'reject',
    maxMaskBytes: 10485760,
  },
};

// ---- 5. أحكام التحقق الحي V1–V8 (Tier-2 — الحقيقة الاستهلاكية الوحيدة) ----
// المسابر الحية V1–V7 تتطلب اعتماديات يوفرها المالك: مفاتيح المزودين + بند ميزانية
// موافَق عليه (بروتوكول §6) — لم يُستوف أي منهما عند دخول الطور 09؛ فكل حكم
// 'not-available' اليوم بلا استثناء (حسم مركزي 09-1). لا يُرقَّى حكم بلا مسبار.

function notAvailableVerdict(meta: ProviderMetadata, modelVersionPin?: string): ProviderValidationVerdict {
  return {
    providerId: meta.providerId,
    endpoint: meta.endpoint.status === 'documented' ? meta.endpoint.value.url : '',
    modelVersion:
      modelVersionPin ?? (meta.input.status === 'documented' ? (meta.input.value.maskSemantics.versionPin ?? '') : ''),
    probesExecuted: [],
    polarity: null,
    contractFacts: { dimsParity: false, outputFormat: '', usageFieldsPresent: false },
    errorMap: meta.errors.status === 'documented' ? meta.errors.value : [],
    measuredCostUsd: { at1024: null, atPageScale: null },
    measuredRpm: null,
    retentionWording: null,
    windowsRunnerRunId: null,
    verdict: 'not-available',
    dateIso: '2026-11-10',
  };
}

export const INPAINT_VALIDATION_VERDICTS: Readonly<Record<string, ProviderValidationVerdict>> = {
  'openai-images-edits': notAvailableVerdict(META_OPENAI),
  'stability-edit-inpaint': notAvailableVerdict(META_STABILITY),
  'replicate-allenhooo-lama': notAvailableVerdict(META_LAMA),
  'replicate-flux-fill-dev': notAvailableVerdict(META_FLUX),
  'clipdrop-cleanup': notAvailableVerdict(META_CLIPDROP),
  // sdxl مرفوض — بصمة الإصدار (حسم 09-3) تسكن هنا إذ محور input غير متاح لديه
  'replicate-lucataco-sdxl': notAvailableVerdict(META_SDXL, SDXL_VERSION_PIN),
  'fal-ai-mask': notAvailableVerdict(META_FAL),
};

// ---- 6. خريطة الأنواع → العائلات (5 مهايئات — تجميد H07/H08) ----

/** ربط نوع الناقل (kind) بعائلته ونقطة نهايته — المهايئ (inpaintingAdapters.ts) يستهلكها. */
export interface InpaintKindMapping {
  providerId: string;
  family: ProviderFamily;
  endpointUrl: string;
  transport: 'multipart' | 'json';
}

export const INPAINT_KIND_FAMILIES: Readonly<Record<string, InpaintKindMapping>> = {
  'openai-images': {
    providerId: 'openai-images-edits',
    family: 'openai-images',
    endpointUrl: 'https://api.openai.com/v1/images/edits',
    transport: 'multipart',
  },
  'stability-edit': {
    providerId: 'stability-edit-inpaint',
    family: 'stability-edit',
    endpointUrl: 'https://api.stability.ai/v2beta/stable-image/edit/inpaint',
    transport: 'multipart',
  },
  'replicate-lama': {
    providerId: 'replicate-allenhooo-lama',
    family: 'replicate-lama',
    endpointUrl: 'https://api.replicate.com/v1/predictions',
    transport: 'json',
  },
  'replicate-flux-fill': {
    providerId: 'replicate-flux-fill-dev',
    family: 'replicate-flux-fill',
    endpointUrl: 'https://api.replicate.com/v1/predictions',
    transport: 'json',
  },
  'clipdrop-clean': {
    providerId: 'clipdrop-cleanup',
    family: 'clipdrop-clean',
    endpointUrl: 'https://clipdrop-api.co/cleanup/v1',
    transport: 'multipart',
  },
};

/** الحدود المجمّدة — مفاتيح الأنواع الخمسة بهذا الترتيب (تثبتها اختبارات H07/H08). */
export const INPAINT_ADAPTER_KINDS: readonly string[] = Object.keys(INPAINT_KIND_FAMILIES);

// ---- 7. المصنِّفات (حسم مركزي 09-7 — جدول الترقيم؛ الأولى المطابقة تفوز) ----

/** تصنيف خطأ HTTP لمزودي الترميم — استنساخ مُحكم من adjudication 09-7 (لا يستورد errors.ts). */
export function classifyInpaintHttpError(status: number, body: string): { code: AiErrorCode; retryable: boolean; retryAfterMs?: number } {
  const lower = body.toLowerCase();
  if (status === 408) return { code: 'AI_TIMEOUT', retryable: true };
  if (status === 429) return { code: 'AI_RATE_LIMITED', retryable: true };
  if (status === 401 || status === 403) return { code: 'AI_AUTH', retryable: false };
  if (status === 402 || lower.includes('quota') || lower.includes('insufficient') || lower.includes('credit balance')) {
    return { code: 'AI_QUOTA', retryable: false };
  }
  if (status === 400 && (lower.includes('not support') || lower.includes('unknown model'))) {
    return { code: 'AI_PROVIDER_ERROR', retryable: false };
  }
  if (
    status === 400 &&
    (lower.includes('image_content_policy_violation') || lower.includes('content_policy_violation') || lower.includes('content_filtered'))
  ) {
    return { code: 'AI_PROVIDER_ERROR', retryable: false };
  }
  if (status === 500 || status === 501) {
    // درس KŌMA: لا إعادة محاولة على 500/501
    return { code: 'AI_PROVIDER_ERROR', retryable: false };
  }
  if (status === 502 || status === 503 || status === 504) {
    return { code: 'AI_PROVIDER_ERROR', retryable: true };
  }
  if (status < 400) {
    // دفاعي: نداء ناجح لا يُمرَّر للمصنِّف أصلاً — إن وصل فهو رد سيئ
    return { code: 'AI_BAD_RESPONSE', retryable: false };
  }
  if (status >= 500) {
    // بقية فئة 5xx غير المذكورة — عابرة افتراضاً
    return { code: 'AI_PROVIDER_ERROR', retryable: true };
  }
  // بقية 4xx غير المذكورة
  return { code: 'AI_PROVIDER_ERROR', retryable: false };
}

/** تصنيف جسم خطأ Replicate برموز E — يتقدم على حالة HTTP عند وجوده (09-7). */
export function classifyReplicateErrorBody(body: string): { code: AiErrorCode; retryable: boolean } | null {
  if (body.includes('E9243')) return { code: 'AI_PROVIDER_ERROR', retryable: false };
  if (body.includes('E1001')) return { code: 'AI_PROVIDER_ERROR', retryable: true };
  if (/E\d{4}/.test(body)) return { code: 'AI_PROVIDER_ERROR', retryable: false };
  return null;
}

/** تثبيت قيمة Retry-After ضمن [0, 10000] مللي — أبداً سالب (استنساخ محكم بتثبيت 09-7). */
export function parseInpaintRetryAfterMs(v: string | null): number | null {
  if (v === null) return null;
  const s = v.trim();
  if (s === '') return null;
  if (/^\d+(\.\d+)?$/.test(s)) {
    const seconds = Number.parseFloat(s);
    if (!Number.isFinite(seconds)) return null;
    return clampRetryAfterMs(Math.round(seconds * 1000));
  }
  const dateMs = Date.parse(s);
  if (!Number.isNaN(dateMs)) {
    return clampRetryAfterMs(dateMs - Date.now());
  }
  return null;
}

function clampRetryAfterMs(ms: number): number {
  return Math.max(0, Math.min(10000, ms));
}

// ---- 8. احتواء تنزيل خرج Replicate (حسم 09-11 — مضاد SSRF) ----

/** قائمة سماح مضيفي تنزيل خرج Replicate: يُقبل المضيف فقط إذا ساوى عنصراً حرفياً
 *  أو انتهى بـ '.'+العنصر (replicate.com و *.replicate.com و replicate.delivery
 *  و *.replicate.delivery). */
export const REPLICATE_DOWNLOAD_ALLOWLIST: readonly string[] = ['replicate.com', 'replicate.delivery'];
