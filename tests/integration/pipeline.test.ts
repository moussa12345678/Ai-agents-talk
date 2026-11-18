// اختبار تكاملي 2: مسار Translation بالكامل عبر Mock + تخطٍّ + إلغاء + إعادة محاولة (PHASE 20/21)
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

describe('MODE B — Translation pipeline (mock provider)', () => {
  it('تشغيل كامل: اكتشاف → OCR → سياق → ترجمة → تنضيد → QC → تصدير', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const usage = new InMemoryUsageStore();
    const gateway = new AiGateway(registry, usage, { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const events: string[] = [];
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
      onEvent: (_job, kind) => events.push(kind),
    });

    const job = await runtime.run({
      projectId: meta.id,
      chapterId,
      pageIds: null,
      pipeline: 'translation',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });

    expect(job.status).toBe('completed');
    expect(job.error).toBeNull();
    // (W4-B/مب — شاهد المقام الفعلي متعدد الصفحات): التشغيلة النظيفة بصفحتين تبلغ
    // 100% فعلًا — الصيغة القديمة كانت تنتهي 15/16 (import غير صفحية تُحسب ×N)
    expect(job.progress.done).toBe(job.progress.total);

    // تسلسل الأحداث منطقي (persist يسبق الأحداث بتصميم — FK)
    expect(events).toContain('job-started');
    expect(events).toContain('job-completed');
    expect(events[events.length - 1]).toBe('job-completed');
    expect(events).toContain('step-started');
    expect(events.filter((e) => e === 'step-done').length).toBeGreaterThanOrEqual(7);

    // الخطوات الاختيرية المتخطاة
    const cleanupStep = job.steps.find((s) => s.id === 'cleanup')!;
    expect(cleanupStep.status).toBe('skipped'); // runCleanup=false

    // المزود الوهمي واضح في الخطوات
    expect(job.steps.find((s) => s.id === 'detection')!.providerId).toBe('mock');

    // البيانات المتراكمة في قاعدة المشروع
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      for (const p of pages) {
        const regions = ctx.projects.getRegions(db, p.id);
        expect(regions.length).toBe(3); // مناطق المزود الوهمي
        // بيانات الاتجاه صادقة للغة المصدر (مراجعة R2): ياباني → ltr/cjk (والعربي وحده rtl/arabic)
        expect(regions.every((r) => (r.language === 'ar' ? r.direction === 'rtl' && r.script === 'arabic' : r.direction === 'ltr'))).toBe(true);
      }
      const ocrCount = (db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as any).c;
      expect(ocrCount).toBe(6); // 3 مناطق × صفحتان
      const trCount = (db.prepare(`SELECT COUNT(*) c FROM translations`).get() as any).c;
      expect(trCount).toBe(6);
      const blocks = ctx.projects.getTextBlocks(db, pages[0]!.id);
      expect(blocks.length).toBe(3); // أنشأها التنضيد من الترجمات
      expect(blocks[0]!.text).toContain('وهمي'); // نص المزود الوهمي موسوم
      expect(blocks[0]!.style.direction).toBe('rtl');
      expect(blocks[0]!.renderedAt).toBeTruthy(); // نُضّد فعلاً (AutoFit)
      // ملفات التصدير موجودة
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0001.png'))).toBe(true);
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0002.png'))).toBe(true);
      // الأصل لم يُمس (non-destructive)
      expect(existsSync(pages[0]!.originalPath)).toBe(true);
    } finally {
      db.close();
    }

    // الاستخدام مسجل لكل نداء
    expect(usage.rows.length).toBeGreaterThanOrEqual(8); // detection×2 + ocr×2 + context×2 + translation×2 (+vision-qc×2)
    expect(usage.rows.every((r) => r.providerId === 'mock')).toBe(true);
  });

  it('إلغاء أثناء التشغيل: تقدم جزئي موثق وحالة cancelled', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    // بوابة بطيئة لإتاحة الإلغاء
    const slowGateway = new Proxy(new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }), {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: any[]) => {
            await new Promise((r) => setTimeout(r, 40));
            return (target as any).call(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGateway;
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway: slowGateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });

    const jobPromise = runtime.run({
      projectId: meta.id,
      chapterId,
      pageIds: null,
      pipeline: 'translation',
      options: { runCleanup: false, runQc: false, exportFormat: null },
    });
    await new Promise((r) => setTimeout(r, 260)); // دع بعض الصفحات تكتشف
    await runtime.control(runtime.lastJobId!, 'cancel');
    const job = await jobPromise;
    expect(['cancelled', 'completed']).toContain(job.status);
    if (job.status === 'cancelled') {
      expect(job.progress.done).toBeLessThan(job.progress.total); // تقدم جزئي
    }
    // تاريخ المهمة محفوظ
    const jobs = ctx.projects.listJobs(meta.id);
    expect(jobs.some((j) => j.id === job.id)).toBe(true);
  });

  it('فشل الترجمة بعد إعادة المحاولة: المهمة تفشل بخطأ موثق لا انهيار', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    // مزود حقيقي الشكل يفشل دائماً (503 قابل للإعادة) + وهمي مفعّل
    registry.upsert({
      id: 'failing',
      label: 'فاشل',
      kind: 'openai-compat',
      capabilities: ['translation'],
      production: true,
      enabled: true,
      baseUrl: 'https://fake.test/v1',
      model: 'm',
    });
    await registry.setKey('failing', 'sk-x');
    enableMock(registry);
    const originalFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls++;
      return new Response('unavailable', { status: 503 });
    }) as any;
    try {
      const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
        timeoutMs: 2000,
        maxAttempts: 2,
        budgetUsd: null,
        maxRequestsPerRun: null,
        // STAGE 06 · PHASE 06 (FR-T6-016 — أرضية تتحرك بقانون موثق): مزود
        // production حقيقي الشكل + تشغيلة فصل ⇒ السقف الفصلي null يرفض احترازياً
        // قبل الشبكة الآن؛ سقف صريح سخي هنا كي يبقى شهود هذا الاختبار على ما
        // صنعه أصلاً: إعادة المحاولة على 503 (سابقة أرضيات runCleanup في ف04)
        chapterBudgetUsd: 100,
      }, () => {}, async () => {});
      const shaper = await ShapingService.create(NASKH);
      const runtime = new PipelineRuntime({
        projects: ctx.projects,
        gateway,
        shaper,
        fontsDir: join(process.cwd(), 'resources', 'fonts'),
      });
      const job = await runtime.run({
        projectId: meta.id,
        chapterId,
        pageIds: null,
        pipeline: 'translation',
        options: { runCleanup: false, runQc: false, exportFormat: null },
      });
      expect(job.status).toBe('failed');
      expect(job.error).toContain('translation');
      expect(fetchCalls).toBe(2); // أعاد المحاولة مرة (maxAttempts=2)
      // الخطوة الموثقة تحمل المحاولات
      const trStep = job.steps.find((s) => s.id === 'translation')!;
      expect(trStep.retries).toBe(1);
      expect(trStep.status).toBe('failed');
      // STAGE 06 · PHASE 03 (FR-T6-001 — العقد المنقلب): صفحة وحيدة فشلت ⇒ معزولة
      // (حدث page-failed + تعليم الصفحة failed) ثم صفر نجاح ⇒ المهمة failed؛
      // الخطوات الصفحية اللاحقة تتخطى الصفحة الفاشلة بتوثيق لا بتنفيذ أعمى
      const tsStep = job.steps.find((s) => s.id === 'typesetting')!;
      expect(tsStep.status).toBe('skipped');
      const { db } = ctx.projects.openProject(meta.id);
      try {
        const pages = ctx.projects.listPages(db, chapterId);
        expect(pages.length).toBe(1);
        expect(pages[0]!.status).toBe('failed'); // علامة قابلة للإصلاح لا محطة محتوى
        const ev = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'page-failed'`).all() as { kind: string; data: string }[];
        expect(ev.length).toBe(1);
        expect(String(ev[0]!.data)).toContain(pages[0]!.id);
        expect(String(ev[0]!.data)).toContain('translation');
      } finally {
        db.close();
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
