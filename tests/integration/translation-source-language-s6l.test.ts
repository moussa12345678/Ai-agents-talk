// ═══════════════════════════════════════════════════════════════════════════
// tests/integration/translation-source-language-s6l.test.ts — S6-L (MEDIUM):
// خطوة translation في الأنبوب كانت تُرسل sourceLang: 'ja' مثبتة مع تجاهل
// إعداد المشروع (project_index.source_lang / ProjectMeta.sourceLang).
// الإصلاح: قراءة sourceLang من getMeta — أي لغة مُعلنة صالحة تُمرَّر كما هي
// فعلاً حتى واجهة المزود، و'unknown' (افتراضي الإعداد غير المضبوط) يعود إلى
// 'ja' السلوك القديم.
// المزود: تسجيل «recording» يغلّف createMockProvider — إنتاج وهمي حتمي غير
// شبكي لكن يمر عبر نفس عقد TranslationRequest الرسمي (بانياً عن الالتفاف).
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { MemoryVault } from '@main/services/ai/secureStore';
import type { TranslationRequest, ProviderCallContext } from '@shared/contracts/ai';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

async function makeRig(sourceLang: string | null) {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
  ctx.appDb
    .prepare(`UPDATE project_index SET source_lang = ${sourceLang === null ? 'NULL' : '?'} WHERE id = ?`)
    .run(sourceLang, meta.id);

  const recorded: TranslationRequest[] = [];
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  registry.registerKind('recording', (cfg) => {
    const base = createMockProvider(cfg);
    return {
      ...base,
      async translate(req: TranslationRequest, callCtx: ProviderCallContext) {
        recorded.push(req);
        return base.translate!(req, callCtx);
      },
    } as typeof base;
  });
  registry.upsert({
    id: 's6l-rec',
    label: 'مسجِّل (S6-L)',
    kind: 'recording',
    capabilities: ['detection', 'ocr', 'translation', 'context'],
    production: false,
    enabled: true,
    baseUrl: 'x',
    model: 'm',
  });

  const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: join(process.cwd(), 'resources', 'fonts') });
  const job = await runtime.run({
    projectId: meta.id,
    chapterId,
    pageIds: null,
    pipeline: 'translation',
    options: { runCleanup: false, runQc: false, exportFormat: null },
  });
  return { job, recorded };
}

describe('S6-L — لغة مصدر الترجمة من إعداد المشروع لا قيمة مثبتة', () => {
  it('source_lang = ko ⇒ TranslationRequest يحمل ko فعلاً حتى المزود', async () => {
    const { job, recorded } = await makeRig('ko');
    expect(job.status).toBe('completed');
    expect(recorded.length).toBeGreaterThan(0);
    for (const r of recorded) expect(r.sourceLang).toBe('ko');
  });

  it('source_lang = en — عقد الطلب ثابت وtargetLang = ar', async () => {
    const { job, recorded } = await makeRig('en');
    expect(job.status).toBe('completed');
    expect(recorded.length).toBeGreaterThan(0);
    for (const r of recorded) {
      expect(r.sourceLang).toBe('en');
      expect(r.targetLang).toBe('ar');
      expect(Array.isArray(r.segments)).toBe(true);
      expect(Object.keys(r).sort()).toEqual(['context', 'glossary', 'segments', 'sourceLang', 'targetLang'].sort());
    }
  });

  it('source_lang = ja (أي الإعداد القديم) ⇒ السلوك القديم محفوظ حرفياً', async () => {
    const { job, recorded } = await makeRig('ja');
    expect(job.status).toBe('completed');
    expect(recorded.length).toBeGreaterThan(0);
    for (const r of recorded) expect(r.sourceLang).toBe('ja');
  });

  it('source_lang = unknown (مشاريع جديدة — لم يضبطه المالك) ⇒ التراجع إلى ja كما كان', async () => {
    const { job, recorded } = await makeRig('unknown');
    expect(job.status).toBe('completed');
    expect(recorded.length).toBeGreaterThan(0);
    for (const r of recorded) expect(r.sourceLang).toBe('ja');
  });
});
