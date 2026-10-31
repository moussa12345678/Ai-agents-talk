// أنواع مشتركة لمزود mock (لتجنب استيراد دائري)
export type {
  AnyAiProvider,
  DetectRequest,
  DetectResponse,
  OcrRequest,
  OcrResponse,
  TranslationRequest,
  TranslationResponse,
  InpaintRequest,
  InpaintResponse,
  ContextRequest,
  ContextResponse,
  QcRequest,
  QcResponse,
} from '@shared/contracts/ai';

export interface ProviderRuntimeConfigLike {
  id: string;
  model: string | null;
}
