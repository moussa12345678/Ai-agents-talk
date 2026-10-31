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

export function createMockProvider(cfg: { id: string; model: string | null }): AnyAiProvider & {
  meta: { id: string; production: false };
} {
  const pid = cfg.id;
  return {
    meta: { id: pid, production: false },
    async detect(req: DetectRequest): Promise<DetectResponse> {
      // حتمي: شبكة مناطق ثابتة تعتمد على أبعاد الصورة (اختبارات مستقرة)
      const w = 1200;
      const h = 1800;
      const regions = [
        { id: 'mock-r1', type: 'dialogue' as const, bbox: { x: 100, y: 120, w: 380, h: 200 }, confidence: 0.92, language: 'ja' as const, orientation: 'vertical' as const },
        { id: 'mock-r2', type: 'dialogue' as const, bbox: { x: 700, y: 900, w: 400, h: 260 }, confidence: 0.88, language: 'ja' as const, orientation: 'vertical' as const },
        { id: 'mock-r3', type: 'sfx' as const, bbox: { x: 420, y: 1400, w: 320, h: 180 }, confidence: 0.7, language: 'ja' as const, orientation: 'horizontal' as const },
      ];
      void w;
      void h;
      void req;
      return { regions, providerId: pid, model: 'mock-detection-1' };
    },
    async recognize(req: OcrRequest): Promise<OcrResponse> {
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
      void req;
      return { items: [], providerId: pid, model: 'mock-qc-1' };
    },
  };
}
