// MockProvider — مزود وهمي حتمي النتائج للاختبارات والتطوير (PHASE 19)
// وسم إلزامي: production=false — ويظهر بلافتة واضحة في الواجهة (لا يقدم كاتصال حقيقي أبداً).
import type {
  AnyAiProvider,
  ContextRequest,
  ContextResponse,
  DetectRequest,
  DetectResponse,
  InpaintRequest,
  InpaintResponse,
  OcrRequest,
  OcrResponse,
  QcRequest,
  QcResponse,
  TranslationRequest,
  TranslationResponse,
} from '@shared/contracts/ai';
import { AiError } from '../errors';

export function createMockProvider(cfg: { id: string; model: string | null }): AnyAiProvider & {
  meta: { id: string; production: false };
} {
  const pid = cfg.id;
  return {
    meta: { id: pid, production: false },
    async detect(req: DetectRequest): Promise<DetectResponse> {
      // STAGE 06 · PHASE 02 (L14 · تحكيم موجة التدقيق V02-1/6-3): اتحاد المهايئات
      // واحد حرفياً — كل مهايئ يستلم ImageRef يرفض المسار، الوهمي لا يستثنى
      if (req.image.path != null) {
        throw new AiError('AI_PROVIDER_ERROR', 'PATH_FORBIDDEN:المهايئ يستقبل بايتات فقط (L14/FR-T6-005)', false, pid);
      }
      // حتمي: شبكة مناطق ثابتة — P20/PL3-166: وحدة العقد موحّدة = نسب مئوية 0-100
      // (كانت بكسل بينما openaiCompat يرسل نسباً — ازدواج وحدات يفسد الهندسة بمزود حقيقي)
      void req;
      const regions = [
        { id: 'mock-r1', type: 'dialogue' as const, bbox: { x: 8, y: 6, w: 32, h: 11 }, confidence: 0.92, language: 'ja' as const, orientation: 'vertical' as const },
        { id: 'mock-r2', type: 'dialogue' as const, bbox: { x: 58, y: 50, w: 33, h: 14 }, confidence: 0.88, language: 'ja' as const, orientation: 'vertical' as const },
        { id: 'mock-r3', type: 'sfx' as const, bbox: { x: 35, y: 78, w: 27, h: 10 }, confidence: 0.7, language: 'ja' as const, orientation: 'horizontal' as const },
      ];
      return { regions, providerId: pid, model: 'mock-detection-1' };
    },
    async recognize(req: OcrRequest): Promise<OcrResponse> {
      // STAGE 06 · PHASE 02 (L14): نفس الاتحاد — المسار مرفوض في كل مهايئ يستلم صورة
      if (req.image.path != null) {
        throw new AiError('AI_PROVIDER_ERROR', 'PATH_FORBIDDEN:المهايئ يستقبل بايتات فقط (L14/FR-T6-005)', false, pid);
      }
      return {
        items: req.regions.map((r, i) => ({
          regionId: r.id,
          sourceText: `MOCK_SOURCE_TEXT_${i + 1}`,
          language: r.language ?? 'ja',
          confidence: 0.9,
        })),
        providerId: pid,
        model: 'mock-ocr-1',
      };
    },
    async translate(req: TranslationRequest): Promise<TranslationResponse> {
      return {
        items: req.segments.map((s) => ({
          id: s.id,
          text: `نص وهمي للاختبار (${s.id})`,
          alternatives: [`بديل وهمي 1 (${s.id})`],
        })),
        providerId: pid,
        model: 'mock-translate-1',
      };
    },
    async inpaint(req: InpaintRequest): Promise<InpaintResponse> {
      // STAGE 06 · PHASE 02 (L14/FR-T6-005): حتى المزود الوهمي يرفض المسار —
      // اتحاد المهايئات واحد: bytes فقط، PATH_FORBIDDEN عند استلام مسار
      if (req.image.path != null) {
        throw new AiError('AI_PROVIDER_ERROR', 'PATH_FORBIDDEN:المهايئ يستقبل بايتات فقط (L14/FR-T6-005)', false, pid);
      }
      // يعيد الصورة كما هي — مع تحذير صريح بأنه لا تنظيف حقيقياً
      const data = req.image.data ?? new Uint8Array([0]);
      return { image: data, mimeType: req.image.mimeType ?? 'image/png', providerId: pid, model: 'mock-inpaint-1', warnings: ['نتيجة وهمية — لم يتم تنظيف فعلي'] };
    },
    async analyze(req: ContextRequest): Promise<ContextResponse> {
      return {
        summary: `ملخص وهمي لـ ${req.chapterTexts.length} صفحة — للسياق الاختباري.`,
        characters: [{ name: 'بطل وهمي', style: 'حيوي' }],
        keywords: ['وهمي', 'اختبار'],
        providerId: pid,
      };
    },
    async inspect(req: QcRequest): Promise<QcResponse> {
      // STAGE 06 · PHASE 02 (L14): نفس الاتحاد — المسار مرفوض في كل مهايئ يستلم صورة
      if (req.image.path != null) {
        throw new AiError('AI_PROVIDER_ERROR', 'PATH_FORBIDDEN:المهايئ يستقبل بايتات فقط (L14/FR-T6-005)', false, pid);
      }
      void req;
      return { items: [], providerId: pid, model: 'mock-qc-1' };
    },
  };
}
