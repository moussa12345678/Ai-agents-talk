// عقود مزودي Cloud AI — القدرات + الواجهات + أخطاء موحدة (PHASE 18/19)
// قاعدة: البوابة هي المسار الوحيد لأي استدلال AI. لا مسار محلي إطلاقاً (ADR-0002).

import type { BBox, RegionType, TextLanguage } from '../domain/types';

export type AiCapability = 'detection' | 'ocr' | 'translation' | 'inpainting' | 'context' | 'vision-qc';

export const ALL_CAPABILITIES: AiCapability[] = [
  'detection',
  'ocr',
  'translation',
  'inpainting',
  'context',
  'vision-qc',
];

export interface ProviderInfo {
  id: string;
  label: string;
  /** ناقل الموفر: openai-compat | mock | (gemini/google-vision/mistral-ocr/ms-translator/images-edits في L2) */
  kind: string;
  capabilities: AiCapability[];
  /** false = موفر وهمي للاختبار فقط — لا يُقدَّم كاتصال حقيقي (قاعدة المشروع §20) */
  production: boolean;
  enabled: boolean;
  baseUrl: string | null;
  model: string | null;
  hasKey: boolean;
}

// ---- حزم الطلبات/الردود ----

export interface ImageRef {
  /**
   * STAGE 06 · PHASE 02 (L14/FR-T6-005 · S5-002): المسار ممنوع على المهايئات —
   * أي مهايئ يستلم مساراً يرفضه فوراً (PATH_FORBIDDEN فوق AI_PROVIDER_ERROR)، حتى
   * لو رافقه data. المسموح الوحيد للمسار: مدخل إلى readImageRefContained عند
   * المتصل (قبل البوابة — صفر شبكة عند الرفض). الحقل يبقى بالعقد للتوافق الرجعي
   * مع عقود المرحلة 5 المجمدة (cleaning) ولا يعني إباحة تمريره لأي مهايئ.
   */
  path?: string;
  data?: Uint8Array;
  mimeType?: string;
}

export interface DetectedRegion {
  id: string;
  type: RegionType;
  /** P20/PL3-166: وحدة موحّدة موثّقة — نسب مئوية 0-100 من أبعاد الصفحة (يحوّلها runtime إلى بكسل) */
  bbox: BBox;
  confidence: number;
  language: TextLanguage;
  orientation: 'horizontal' | 'vertical';
}

export interface DetectRequest {
  image: ImageRef;
  hints?: { language?: TextLanguage; includeSfx?: boolean; includeOutsideBubble?: boolean };
}

export interface DetectResponse {
  regions: DetectedRegion[];
  providerId: string;
  model: string | null;
  /** P20-R2/PL3-151: مغلف الاستخدام من المزود — لكل القدرات لا الترجمة فقط */
  usage?: { prompt_tokens?: number | null; completion_tokens?: number | null; cost?: number | null };
}

export interface OcrRequest {
  image: ImageRef;
  regions: { id: string; bbox: BBox; language?: TextLanguage }[];
}

export interface OcrItem {
  regionId: string;
  sourceText: string;
  language: TextLanguage;
  confidence: number;
}

export interface OcrResponse {
  items: OcrItem[];
  providerId: string;
  model: string | null;
}

export interface GlossaryPair {
  source: string;
  targetAr: string;
}

export interface TranslationRequest {
  segments: { id: string; text: string; regionId?: string }[];
  sourceLang: TextLanguage;
  targetLang: 'ar';
  glossary?: GlossaryPair[];
  context?: string;
  characterHints?: { name: string; style: string }[];
  maxCharsPerSegment?: number;
}

export interface TranslationResponse {
  items: { id: string; text: string; alternatives: string[] }[];
  providerId: string;
  model: string | null;
  /** P20/PL3-151: مغلف الاستخدام من المزود (OpenRouter يرسل cost محسوباً من الخادم) */
  usage?: { prompt_tokens?: number | null; completion_tokens?: number | null; cost?: number | null };
}

export interface InpaintRequest {
  image: ImageRef;
  maskPolygon: number[][];
  crop?: BBox;
}

export interface InpaintResponse {
  image: Uint8Array;
  mimeType: string;
  providerId: string;
  model: string | null;
  warnings: string[];
}

export interface ContextRequest {
  chapterTexts: { pageId: string; text: string }[];
  glossary?: GlossaryPair[];
  previousSummary?: string;
}

export interface ContextResponse {
  summary: string;
  characters: { name: string; style: string }[];
  keywords: string[];
  providerId: string;
  /** P20-R2/PL3-151: مغلف الاستخدام من المزود */
  usage?: { prompt_tokens?: number | null; completion_tokens?: number | null; cost?: number | null };
}

export interface QcReportItem {
  pageId: string;
  regionId: string | null;
  severity: 'info' | 'warning' | 'error';
  kind:
    | 'text-overflow'
    | 'text-overlap'
    | 'rtl-violation'
    | 'missing-text'
    | 'cleanup-defect'
    | 'inpaint-artifact'
    | 'other';
  message: string;
}

export interface QcRequest {
  image: ImageRef;
  pageId: string;
  regions: { id: string; bbox: BBox; text: string | null }[];
}

export interface QcResponse {
  items: QcReportItem[];
  providerId: string;
  model: string | null;
}

// ---- واجهات المزود (كل مزود ينفذ ما يعلنه فقط) ----

export interface DetectionProvider {
  detect(req: DetectRequest, ctx: ProviderCallContext): Promise<DetectResponse>;
}
export interface OcrProvider {
  recognize(req: OcrRequest, ctx: ProviderCallContext): Promise<OcrResponse>;
}
export interface TranslationProvider {
  translate(req: TranslationRequest, ctx: ProviderCallContext): Promise<TranslationResponse>;
}
export interface InpaintingProvider {
  inpaint(req: InpaintRequest, ctx: ProviderCallContext): Promise<InpaintResponse>;
}
export interface ContextProvider {
  analyze(req: ContextRequest, ctx: ProviderCallContext): Promise<ContextResponse>;
}
export interface VisionQcProvider {
  inspect(req: QcRequest, ctx: ProviderCallContext): Promise<QcResponse>;
}

export type AnyAiProvider = Partial<
  DetectionProvider &
    OcrProvider &
    TranslationProvider &
    InpaintingProvider &
    ContextProvider &
    VisionQcProvider
>;

/** سياق نداء يمرره الـ Gateway: إشارة إلغاء + مسجل منقّح */
export interface ProviderCallContext {
  signal: AbortSignal;
  log: (msg: string, data?: Record<string, unknown>) => void;
}

// ---- الأخطاء الموحدة ----

export type AiErrorCode =
  | 'AI_TIMEOUT'
  | 'AI_RATE_LIMITED'
  | 'AI_QUOTA'
  | 'AI_AUTH'
  | 'AI_BAD_RESPONSE'
  | 'AI_NETWORK'
  | 'AI_CAPABILITY_MISSING'
  | 'AI_BUDGET_EXCEEDED'
  | 'AI_CANCELLED'
  | 'AI_PROVIDER_ERROR'
  | 'AI_VAULT_ERROR'
  | 'MODE_A_NO_AI';

export interface UsageRecord {
  id: string;
  runId: string;
  providerId: string;
  capability: AiCapability;
  status: 'ok' | 'error' | 'blocked';
  latencyMs: number;
  segments: number;
  inTokens: number | null;
  outTokens: number | null;
  images: number;
  costUsd: number | null;
  createdAt: string;
}
