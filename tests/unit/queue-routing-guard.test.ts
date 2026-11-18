// STAGE 06 · PHASE 08 — حارس معماري ثابت (FR-T6-012): مسار القبول الواحد.
// جاسوس مصدري بنمط حارس الإشراف القائم: يقرأ المصدر ويثبت أن قرار الطابور
// لعائلة cleanup يسلك handleCleanupReview (الغلاف الوحيد لrunCompositionAccept)
// حصراً وبreviewer مثبت 'user' (L5) — وأن ipc لا يستدعي محرك القبول مباشرة
// أبداً (لا تنفيذ قبول ثانٍ)، وأن cleanup:review يحسم بند الطابور المرتبط.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ipc = readFileSync(join(process.cwd(), 'src/main/ipc.ts'), 'utf8');
const cleanupIpc = readFileSync(join(process.cwd(), 'src/main/services/cleaning/cleanupIpc.ts'), 'utf8');

describe('FR-T6-012 — مسار القبول الواحد (حارس معماري ثابت)', () => {
  it('queue:decide لعائلة cleanup يسلك handleCleanupReview حصراً — لا تنفيذ قبول ثانٍ', () => {
    expect(ipc).toContain("item.family === 'cleanup'");
    expect(ipc).toContain('handleCleanupReview(');
    // ipc لا يستدعي محرك القبول مباشرة أبداً — الغلاف الوحيد هو cleanupIpc
    expect(ipc).not.toContain('runCompositionAccept('); // الذكر التوثيقي في التعليق مشروع — الاستدعاء ممنوع
  });

  it('reviewer مثبت \'user\' حرفياً في مسار الطابور (L5 — لا وسم بشري زائف)', () => {
    expect(ipc).toContain("reviewer: 'user'");
  });

  it('الربط: cleanup:review يحسم بند الطابور المرتبط (settleCleanupQueueRow) — لا زومبي بين السطحين', () => {
    expect(cleanupIpc).toContain('settleCleanupQueueRow');
  });

  it('الاستبعاد الاحتياطي للبند المتقادر يمر بتسوية دفترية مصنّفة لا بمحرك', () => {
    expect(ipc).toContain('settleReviewItem');
  });
});
