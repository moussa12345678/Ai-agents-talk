// عقود التنظيف السحابي — STAGE 05 · PHASE 05 (FR-T5-004/005)
// قطبية القناع + محاور توثيق المزود العشرة + حارس الميزانية + محول القناع (عقد المهايئ).
// ai.ts لا يُمَسّ هذا الطور — هذا العقد يستوعب InpaintRequest الناقص (بلا prompt/maskPng/dims/budget).
import type { BBox, RegionType } from '../domain/types';
import type { AiCapability, AiErrorCode, ImageRef, ProviderCallContext } from './ai';
import type { CleanupIntent, CleanupMethod } from '../cleaning/model';

// ---- 1. دلالات القناع (S5-004: alpha=255=repaint داخلياً مقابل OpenAI alpha=0=edit) ----
export type MaskSemantics =
  | 'alpha255-repaint'   // Zenith داخلياً (maskOps.maskToPng)
  | 'alpha0-edits'       // OpenAI + Azure images/edits
  | 'white-edits'        // Stability B/W + Replicate flux-fill/LaMa + Clipdrop
  | 'black-edits'        // Replicate SD-inpainting @ e5a34f91 (انقلاب مثبت بالإصدار)
  | 'undocumented';      // fal اليوم — غير متاح حتى مسبار V2

export type MaskSemanticsProvenance = 'documented' | 'measured' | 'undocumented';

export interface MaskSemanticsDeclaration {
  semantics: MaskSemantics;
  provenance: MaskSemanticsProvenance;
  versionPin: string | null;      // إلزامي عند تعليق الدلالة على الإصدار — ارفض غير المثبت
  evidenceRef: string | null;     // URL توثيقي أو معرف تشغيل مسبار V2
}

// ---- 2. عقد تحويل القناع (عمل المهايئ — FR-T5-004) ----
export type MaskConversion =
  | 'identity'            // الهدف = alpha255-repaint (mock فقط — ليس مزوداً حقيقياً)
  | 'invert-alpha'        // ALPHA0_EDITS: alpha' = 255 - alpha
  | 'alpha-to-luminance'  // WHITE_EDITS: رمادي معتم، قيمة القناع كإضاءة
  | 'invert-luminance';   // BLACK_EDITS

export interface MaskConversionSpec {
  from: MaskSemantics;
  to: Exclude<MaskSemantics, 'undocumented'>;
  conversion: MaskConversion;
  declaration: MaskSemanticsDeclaration;   // المهايئ يتحقق to === declaration.semantics
  antiAlias: 'threshold-resmooth' | 'passthrough';
  dimsMismatch: 'reject' | 'resize-to-image';
  maxMaskBytes: number;                    // OpenAI <4MB → تقطيع KŌMA عند التجاوز
}

/** maskToProviderPng — يُختبر بذهاب-وإياب بايتي ضد تركيبات ذهبية (مسبار V2). */
export interface MaskConverter {
  convert(zenithMaskPng: Uint8Array, spec: MaskConversionSpec, imageDims: { width: number; height: number }): Promise<Uint8Array>;
}

// ---- 3. MaskSpec — النقطية + الهندسة + المرساة (FR-T5-006) ----
export interface MaskSpec {
  rasterPng: ImageRef;            // بدلالات ZENITH (alpha255-repaint) — المهايئ يحوّل
  polygon: number[][];
  bbox: BBox;                     // بكسل الصورة المصدر — أبداً إحداثيات واجهة
  sourceWidth: number;
  sourceHeight: number;
  imageHash: string;              // pages.hash — مرساة نسخة الصورة
  maskVersion: number;
}

// ---- 4. الطلب/النتيجة ----
/** حارس الميزانية قبل الإرسال (دفتر pending→settled + single-flight + لا إعادة محاولة تلقائية على مهلة نداء قابل للفوترة). */
export interface CleaningBudgetGuard {
  estimatedCostUsd: number;
  spentUsd: number;
  perPageUsd: number | null;
  ledgerId: string;
  singleFlightKey: string;               // (runId, pageId, regionId)
  billableNoRetryOnTimeout: boolean;
}

export interface CleaningInpaintRequest {
  image: ImageRef;                // الخروج containment إلزامي (NFR-T5-003)
  mask: MaskSpec;
  prompt: string;                 // مطلوب من Stability/flux-fill/OpenAI
  intent: CleanupIntent;          // من cleaning/model — لا ازدواج
  regionType: RegionType | null;
  method: CleanupMethod;
  targetWidth: number;            // حارس الأبعاد S5-008: النتيجة MUST تطابق
  targetHeight: number;
  budget: CleaningBudgetGuard;
}

/** مغلّف الاستخدام — أسماء الحقول مطابقة لعقود ai.ts كي يلتقطها gateway.recordUsage دون تغيير. */
export interface CleaningUsage {
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  cost?: number | null;
  image_tokens?: number | null;
  remaining_credits?: number | null;
}

export interface CleaningInpaintResult {
  image: Uint8Array;
  mimeType: string;
  width: number;                  // أبعاد مفكوكة — المستدعي يطابق مع targetWidth/Height
  height: number;
  providerId: string;
  model: string | null;
  modelVersion: string | null;    // مثبت الإصدار (Replicate) — يردد versionPin
  semanticsApplied: MaskSemantics; // ما أُرسل فعلاً — إثبات لسجل V2/QC
  usage: CleaningUsage | null;
  warnings: string[];
}

// ---- 5. ProviderMetadata — محاور التوثيق العشرة (FR-T5-004) ----
export type ProbeId = 'V1' | 'V2' | 'V3' | 'V4' | 'V5' | 'V6' | 'V7' | 'V8';

export interface DocumentationEvidence { sourceUrl: string; artifact: string; dateIso: string; }
export interface ProbeEvidence { probe: ProbeId; runId: string; dateIso: string; }

export type Axis<T> =
  | { status: 'documented'; value: T; evidence: DocumentationEvidence }
  | { status: 'measured'; value: T; evidence: ProbeEvidence }
  | { status: 'not-available'; reason: string };   // المحور الفاشل مسمّى — أبداً صمت

export interface ProviderEndpointAxis { method: string; url: string; transport: 'multipart' | 'json' | 'both'; }
export interface ProviderAuthAxis { scheme: 'bearer' | 'api-key-header' | 'key-param'; headerName: string | null; }
export interface ProviderInputAxis {
  imageFormats: string[];
  maxImageBytes: number;
  maxImages: number;
  maskFormat: 'png-alpha' | 'png-bw';
  maxMaskBytes: number;
  maskMustMatchImageDims: boolean;
  maskSemantics: MaskSemanticsDeclaration;
  promptRequired: boolean;
  maxPromptChars: number;
  extraParams: { name: string; kind: string; constraint: string }[];
}
export interface ProviderOutputAxis {
  formats: string[];
  encoding: 'b64-json' | 'url' | 'raw-bytes' | 'file-uri';
  outputDimsPolicy: string;
  maxOutputDims: { width: number; height: number } | null;
}
export interface ProviderErrorAxisEntry { httpStatus: number; code: AiErrorCode; retryable: boolean; charged: boolean; }
export interface ProviderPricingAxis { model: string; unit: string; usd: number | null; }
export interface ProviderRateLimitAxis { requestsPerMinute: number | null; concurrency: number | null; retryAfterHonored: boolean; }
export interface ProviderRetentionAxis { windowHours: number | null; trainsOnInput: boolean | null; termsUrl: string; consentWording: string; }
export interface ProviderWindowsAxis { runnerRunId: string; }

export interface ProviderMetadata {
  providerId: string;
  kind: string;                  // نوع السجل (مثل 'images-edits' المعلن مسبقاً)
  capability: AiCapability;      // 'inpainting' هذا الطور
  endpoint: Axis<ProviderEndpointAxis>;    // V1
  auth: Axis<ProviderAuthAxis>;            // V1
  input: Axis<ProviderInputAxis>;          // V2 يغلق القطبية
  output: Axis<ProviderOutputAxis>;       // V3
  errors: Axis<readonly ProviderErrorAxisEntry[]>;  // V4
  pricing: Axis<readonly ProviderPricingAxis[]>;    // V5
  rateLimits: Axis<ProviderRateLimitAxis>;          // V6
  retention: Axis<ProviderRetentionAxis>;           // V7
  windows: Axis<ProviderWindowsAxis>;               // V8
}

/** بوابة الصدق FR-T5-004: متاح فقط إذا كانت المحاور العشرة كلها documented/measured.
 *  (V1 يثبت محورَي endpoint+auth؛ محور dims يسكن داخل input/output —
 *  حقول Axis التسعة في ProviderMetadata تغطي المحاور العشرة الموثقة كاملة.) */
export function isProviderAvailable(meta: ProviderMetadata): boolean {
  return (
    meta.endpoint.status !== 'not-available' &&
    meta.auth.status !== 'not-available' &&
    meta.input.status !== 'not-available' &&
    meta.output.status !== 'not-available' &&
    meta.errors.status !== 'not-available' &&
    meta.pricing.status !== 'not-available' &&
    meta.rateLimits.status !== 'not-available' &&
    meta.retention.status !== 'not-available' &&
    meta.windows.status !== 'not-available'
  );
}

// ---- 6. حكم أدلة التحقق الحي V1–V8 ----
export interface ProviderValidationVerdict {
  providerId: string;
  endpoint: string;
  modelVersion: string;
  probesExecuted: { probe: ProbeId; dateIso: string; runId: string }[];
  polarity: { verdict: 'as-is' | 'converted'; fixtures: { asIsSha256: string; convertedSha256: string } } | null;
  contractFacts: { dimsParity: boolean; outputFormat: string; usageFieldsPresent: boolean };
  errorMap: readonly ProviderErrorAxisEntry[];
  measuredCostUsd: { at1024: number | null; atPageScale: number | null };
  measuredRpm: number | null;
  retentionWording: { url: string; quote: string } | null;
  windowsRunnerRunId: string | null;
  verdict: 'available' | 'not-available';
  dateIso: string;
}

// ---- 7. واجهة المهايئ (تحويل دلالة القناع هنا — FR-T5-004) ----
export interface InpaintingAdapter {
  readonly metadata: ProviderMetadata;
  readonly maskSemantics: MaskSemanticsDeclaration;
  readonly converter: MaskConverter;
  /** يرمي AiError بأكواد ai.ts الاثني عشر فقط — لا أكواد جديدة. */
  inpaint(req: CleaningInpaintRequest, ctx: ProviderCallContext): Promise<CleaningInpaintResult>;
}
// ملحوظة مقصودة: المهايئ ليس AnyAiProvider — عقد InpaintRequest القديم لا يحمل
// prompt/maskPng/dims/budget. التوصيل (registry/gateway) عمل الطورين 09/10؛ ai.ts مجمّد هذا الطور.
