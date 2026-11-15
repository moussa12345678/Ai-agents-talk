// STAGE 06 · PHASE 04 — FR-T6-006 (إتمام Mode B · S6-E): تشغيل فصل Mode B
// بالافتراضيات يكتمل؛ وطلب cleanup يُرفض مصنّفاً مبكراً قبل أي كلفة AI —
// كان الفشل يقع منتصفاً بعد دفع خطوات الترجمة (CLEANUP_WRITE_EXTINGUISHED
// من داخل الخطوة). الشهود:
//  1) تشغيل افتراضي (runCleanup:false) لفصل 3 صفحات ⇒ completed + تصدير كامل.
//  2) runCleanup:true (مسارا translation وediting معاً — القانون موحد) ⇒ رفض
//     مصنّف CLEANUP_WRITE_EXTINGUISHED عند مدخل run + صفر نداءات بوابة + صفر
//     سجلات مهام + صفر مناطق (لا شيء جرى إطلاقاً).
//  3) مسار الوكيل نفسه (run-pipeline فوق الأنبوب الحقيقي) يكتمل Mode B —
//     الوكيل لم يعد يطلب cleanup لمسار editing (كان يطلبه فيدفع حتى الانكسار).
//  4) أرضية p23 القديمة (الرمي منتصفاً) تُطوى بقانون الفازة — تحديث موثق
//     في ملفها؛ هنا يثبت القانون الجديد حصراً.
// موسوم: فوق مزود mock (قاعدة 20) — plumbing لا جودة مزود.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import type { AiGateway as AiGatewayType } from '@main/services/ai/gateway';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

/** بوابة عدّادة — شهيد «صفر استدعاءات بوابة» الحرفي للرفض المبكر */
function countingGateway(base: AiGatewayType): { gateway: AiGatewayType; calls: () => number } {
  let n = 0;
  const realCall = base.call.bind(base);
  const gateway = new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === 'call') {
        return async (...args: Parameters<AiGatewayType['call']>) => {
          n++;
          return realCall(...args);
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  }) as AiGatewayType;
  return { gateway, calls: () => n };
}

describe('STAGE 06 · PHASE 04 — FR-T6-006: إتمام Mode B ورفض cleanup المبكر (مصفوفة القبول 10)', () => {
  it('تشغيل افتراضي لفصل Mode B من 3 صفحات ⇒ completed وتصدير كامل', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });

    const job = await runtime.run({
      projectId: meta.id,
      chapterId,
      pageIds: null,
      pipeline: 'translation',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    expect(job.status).toBe('completed');
    expect(job.error).toBeNull();
    expect(job.progress.done).toBe(job.progress.total);
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(pages.every((p) => p.status === 'exported')).toBe(true);
    } finally {
      db.close();
    }
  }, 90000);

  it('طلب cleanup في مسار الترجمة ⇒ رفض مصنّف مبكر + صفر نداءات بوابة + صفر مهام + لا شيء جرى', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const { gateway, calls } = countingGateway(
      new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }),
    );
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });

    await expect(
      runtime.run({
        projectId: meta.id,
        chapterId,
        pageIds: null,
        pipeline: 'translation',
        options: { runCleanup: true, runQc: true, exportFormat: null },
      }),
    ).rejects.toThrow(/CLEANUP_WRITE_EXTINGUISHED/);

    // القانون الحرفي: قبل أي كلفة AI — صفر نداءات، صفر سجلات، صفر آثار
    expect(calls()).toBe(0);
    expect(ctx.projects.listJobs(meta.id).length).toBe(0);
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(pages.every((p) => ctx.projects.getRegions(db, p.id).length === 0)).toBe(true);
      expect(existsSync(join(meta.dirPath, 'work', 'clean'))).toBe(false);
    } finally {
      db.close();
    }
  }, 60000);

  it('القانون موحد: cleanup في مسار editing يُرفض مبكراً كذلك (لا حالة خاصة)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const { gateway, calls } = countingGateway(
      new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }),
    );
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });

    await expect(
      runtime.run({
        projectId: meta.id,
        chapterId,
        pageIds: null,
        pipeline: 'editing',
        options: { runCleanup: true, runQc: false, exportFormat: null },
      }),
    ).rejects.toThrow(/CLEANUP_WRITE_EXTINGUISHED/);
    expect(calls()).toBe(0);
    expect(ctx.projects.listJobs(meta.id).length).toBe(0);
  }, 60000);

  it('مسار الوكيل: run-pipeline لفصل Mode B فوق الأنبوب الحقيقي يكتمل (الوكيل لم يعد يطلب cleanup)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });
    const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS_DIR);

    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(res.note).toContain('completed');
    expect(res.jobId).toBeTruthy();
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(pages.every((p) => p.status === 'exported')).toBe(true);
      // الوكيل يمرر runCleanup:false دائماً الآن — خطوة cleanup متخطاة لا فاشلة
      const job = ctx.projects.listJobs(meta.id).find((j) => j.id === res.jobId);
      expect(job).toBeTruthy();
      expect(job!.status).toBe('completed');
    } finally {
      db.close();
    }

    // (W9-B/م6) شاهد no-op: إعادة تشغيل فصل مصدّر كاملاً ⇒ {0,0} أمينة — لا
    // عمل ⇒ لا تقدم، وحدث all-pages-already-exported يوثق السبب لا صمتاً
    const res2 = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل ثانية' },
    );
    expect(res2.note).toContain('completed');
    expect(agent.getState().chapterProgress).toEqual({ done: 0, total: 0 });
    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      const noopEvent = db2.prepare(`SELECT data FROM job_events WHERE kind = 'job-completed' AND data LIKE '%all-pages-already-exported%'`).all() as { data: string }[];
      expect(noopEvent.length).toBeGreaterThanOrEqual(1); // السبب موثق لا صامت
    } finally {
      db2.close();
    }
  }, 90000);
});
