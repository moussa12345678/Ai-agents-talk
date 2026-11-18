// STAGE 06 · PHASE 03 — FR-T6-001 (عزل إخفاق الصفحة): فشل مزروع في صفحة K من N
// ⇒ التشغيل يستمر، N-1 صفحة تُصدَّر سليمة، K موثّقة failed بسببها في job_events،
// والفصل ينتهي completed-with-failures. الصفحات السليمة لا تُمس (الأصول بالبايت).
// سابقة الحقن: p23-pipeline-regressions (Proxy/registerKind) — لا vi.mock إطلاقاً
// (قانون FR-T6-022). سابقة الحرس الجزئي: PARTIAL_TRANSLATION (runtime:457-463 على شجرة الهبوط).
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { AiError } from '@main/services/ai/errors';
import type { ProviderCallContext, TranslationRequest, TranslationResponse } from '@shared/contracts/ai';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

function sha256(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

describe('STAGE 06 · PHASE 03 — FR-T6-001: عزل إخفاق الصفحة (مصفوفة القبول 6)', () => {
  it('فشل مزروع في صفحة K من 5 ⇒ إنهاء + 4 مصدَّرة سليمة + K موثقة failed بسببها + completed-with-failures', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 5, mode: 'translation' });

    // جرد الصفحات والأصول قبل التشغيل (L2: بصمة الأصول قبل=بعد في كل دورة)
    let pages: { id: string; order: number; originalPath: string }[];
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        pages = ctx.projects.listPages(db, chapterId).map((p) => ({ id: p.id, order: p.order, originalPath: p.originalPath }));
      } finally {
        db.close();
      }
    }
    expect(pages.length).toBe(5);
    const failPageId = pages[2]!.id; // الصفحة K (الثالثة)
    const hashesBefore = pages.map((p) => sha256(p.originalPath));

    // مزود يلف الوهمي: يرمي غير-قابل-للإعادة عند ترجمة مقاطع الصفحة K حصراً
    // (سابقة registerKind + createMockProvider — p23:123-143)
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.registerKind('page-fail', (cfg) => {
      const base = createMockProvider(cfg);
      return {
        ...base,
        async translate(req: TranslationRequest, ctx2: ProviderCallContext): Promise<TranslationResponse> {
          const segs = req.segments ?? [];
          if (segs.some((s) => String(s.regionId).startsWith(`${failPageId}:`))) {
            throw new AiError('AI_PROVIDER_ERROR', 'INJECTED_PAGE_FAILURE', false);
          }
          return base.translate!(req, ctx2);
        },
      };
    });
    registry.upsert({
      id: 'page-fail',
      label: 'فشل صفحة مزروع',
      kind: 'page-fail',
      capabilities: ['detection', 'ocr', 'translation', 'context'],
      production: false,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    registry.upsert({ ...registry.list().find((p) => p.id === 'mock')!, enabled: false });

    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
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
      options: { runCleanup: false, runQc: false, exportFormat: 'png' },
    });

    // الفصل انتهى (لم يمت) — مع توثيق الفشل الجزئي
    expect(job.status).toBe('completed-with-failures');
    expect(String(job.error)).toContain('1/5');
    expect(String(job.error)).toContain('INJECTED_PAGE_FAILURE');
    expect(job.endedAt).toBeTruthy();
    // حدث page-done الساكن مفعّل الآن
    expect(events.filter((e) => e === 'page-done').length).toBeGreaterThan(0);
    expect(events).toContain('job-completed');

    const { db } = ctx.projects.openProject(meta.id);
    try {
      const after = ctx.projects.listPages(db, chapterId);
      // N-1 مصدَّرة سليمة — K فشلت وحدها والبقية لم تُمس
      for (const p of after.filter((x) => x.id !== failPageId)) {
        expect(p.status).toBe('exported');
        expect(existsSync(join(meta.dirPath, 'work', 'export', `${String(p.order + 1).padStart(4, '0')}.png`))).toBe(true);
      }
      const k = after.find((p) => p.id === failPageId)!;
      expect(k.status).toBe('failed'); // علامة قابلة للإصلاح (الاستئناف يعيد معالجتها)
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0003.png'))).toBe(false); // K غير مصدَّرة

      // K موثقة بسببها في job_events (حدث واحد بالضبط — لا تكرار عبر الخطوات)
      const ev = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'page-failed'`).all() as { kind: string; data: string }[];
      expect(ev.length).toBe(1);
      const d = JSON.parse(ev[0]!.data) as { pageId: string; step: string; error: string; previousPageStatus: string };
      expect(d.pageId).toBe(failPageId);
      expect(d.step).toBe('translation');
      expect(String(d.error)).toContain('INJECTED_PAGE_FAILURE');
      expect(d.previousPageStatus).toBe('imported'); // (W4-B/مأ) الحالة السابقة مثبتة — K لم تبلغ أي كتابة حالة قبل فشلها

      // صفر ازدواج: OCR اكتمل للصفحات الخمس قبل فشل K في الترجمة؛ الترجمات للسليمات فقط
      expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(15); // 3 × 5
      expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(12); // 3 × 4
      expect((db.prepare(`SELECT COUNT(*) c FROM story_context`).get() as { c: number }).c).toBe(5); // صف لكل صفحة (idempotent)

      // حالة الخطوة صادقة: ترجمة أنجزت 4 من 5 ⇒ done-with-failures؛ الخطوات
      // اللاحقة عالجت الصفحات الحية حصراً (K مستبعدة بliveTargets) فأكملتها
      // كلها ⇒ done — وقصة الاستبعاد مرئية في السجل (لا page-started لK بعدها)
      const trStep = job.steps.find((s) => s.id === 'translation')!;
      expect(trStep.status).toBe('done-with-failures');
      const tsStep = job.steps.find((s) => s.id === 'typesetting')!;
      expect(tsStep.status).toBe('done');
      expect(job.steps.find((s) => s.id === 'export')!.status).toBe('done');
      // شاهد الاستبعاد: لا page-started لK في أي خطوة بعد الترجمة (L8 قابلية الاشتقاق)
      const kStarted = db
        .prepare(`SELECT COUNT(*) c FROM job_events WHERE kind = 'page-started' AND data LIKE ?`)
        .get(`%"${failPageId}"%`) as { c: number };
      expect(kStarted.c).toBe(4); // import(لا) + detection + ocr + context + translation = 4 خطوات صفحية فقط
      const kDone = db
        .prepare(`SELECT COUNT(*) c FROM job_events WHERE kind = 'page-done' AND data LIKE ?`)
        .get(`%"${failPageId}"%`) as { c: number };
      expect(kDone.c).toBe(3); // detection + ocr + context (الترجمة فشلت — لا page-done لها)
    } finally {
      db.close();
    }

    // L2: الأصول بالبايت لم تُمس — الخمس كلها (الفاشلة أيضاً: فشلها لم يدمر شيئاً)
    pages.forEach((p, i) => expect(sha256(p.originalPath)).toBe(hashesBefore[i]));
  }, 90000);

  it('كل الصفحات فشلت ⇒ failed صادقة (لا completed-with-failures زائفة) + كل صفحة موثقة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.registerKind('all-fail', (cfg) => {
      const base = createMockProvider(cfg);
      return {
        ...base,
        async translate(_req: TranslationRequest, _ctx2: ProviderCallContext): Promise<TranslationResponse> {
          throw new AiError('AI_PROVIDER_ERROR', 'INJECTED_TOTAL_FAILURE', false);
        },
      };
    });
    registry.upsert({
      id: 'all-fail',
      label: 'فشل كلي مزروع',
      kind: 'all-fail',
      capabilities: ['detection', 'ocr', 'translation', 'context'],
      production: false,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    registry.upsert({ ...registry.list().find((p) => p.id === 'mock')!, enabled: false });

    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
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
      options: { runCleanup: false, runQc: false, exportFormat: 'png' },
    });

    // صفر نجاح ⇒ failed لا تجميل
    expect(job.status).toBe('failed');
    expect(String(job.error)).toContain('2/2');
    expect(String(job.error)).toContain('INJECTED_TOTAL_FAILURE');
    const trStep = job.steps.find((s) => s.id === 'translation')!;
    expect(trStep.status).toBe('failed');
    // الخطوات اللاحقة كلها تخطّت صفحات فاشلة بتوثيق
    expect(job.steps.find((s) => s.id === 'typesetting')!.status).toBe('skipped');
    expect(job.steps.find((s) => s.id === 'export')!.status).toBe('skipped');

    const { db } = ctx.projects.openProject(meta.id);
    try {
      const after = ctx.projects.listPages(db, chapterId);
      expect(after.every((p) => p.status === 'failed')).toBe(true);
      const ev = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'page-failed'`).all() as { kind: string; data: string }[];
      expect(ev.length).toBe(2); // كل صفحة موثقة بفشلها
      // لا تصدير إطلاقاً
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0001.png'))).toBe(false);
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0002.png'))).toBe(false);
      // OCR أنجز (الفشل وقع في الترجمة) والترجمات صفر
      expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(6);
      expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(0);
    } finally {
      db.close();
    }
  }, 90000);

  it('إعادة تشغيل فصل مصدَّر بالكامل ⇒ no-op موثّق وصفر ازدواج (FR-T6-002)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const events: string[] = [];
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
      onEvent: (_job, kind) => events.push(kind),
    });
    const opts = { runCleanup: false, runQc: false, exportFormat: 'png' } as const;

    const first = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: opts });
    expect(first.status).toBe('completed');

    const { db } = ctx.projects.openProject(meta.id);
    try {
      expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(6);
      expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(6);
      expect((db.prepare(`SELECT COUNT(*) c FROM story_context`).get() as { c: number }).c).toBe(2);
    } finally {
      db.close();
    }

    // التشغيلة الثانية على الفصل المكتمل: تخطي كامل موثّق — لا إعادة كلفة ولا ازدواج
    events.length = 0;
    const second = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: opts });
    expect(second.status).toBe('completed');
    expect(second.progress).toEqual({ done: 0, total: 0 });
    expect(second.id).not.toBe(first.id); // مهمة جديدة توثق المحاولة (عقد retry=re-run)
    expect(events).toContain('warn'); // resume-skipped-exported
    expect(events[events.length - 1]).toBe('job-completed');

    const { db: db2 } = ctx.projects.openProject(meta.id);
    try {
      // صفر ازدواج بعد إعادة التشغيل الكاملة
      expect((db2.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(6);
      expect((db2.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(6);
      expect((db2.prepare(`SELECT COUNT(*) c FROM story_context`).get() as { c: number }).c).toBe(2);
      const warn = db2.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as { data: string }[];
      const skip = warn.map((w) => String(w.data)).find((s) => s.includes('resume-skipped-exported'));
      expect(skip).toBeTruthy();
      expect(skip).toContain('"skipped":2');
      const done = db2
        .prepare(`SELECT data FROM job_events WHERE kind = 'job-completed'`)
        .all() as { data: string }[];
      expect(done.some((d) => String(d.data).includes('all-pages-already-exported'))).toBe(true);
      // (W6-B — شاهد started_at لمسار no-op): الإدراج المبكر بNULL ثم COALESCE يملؤه
      const stRow = db2.prepare(`SELECT started_at AS st FROM jobs WHERE id = ?`).get(second.id) as { st: string | null };
      expect(stRow.st).toBeTruthy();
    } finally {
      db2.close();
    }
  }, 90000);

  it('التعافي (V03-2/م2): إعادة تشغيل فصل بعد completed-with-failures ⇒ الفاشلة وحدها تُعالج والمصدّرة تُتخطى — العلامة قابلة للإصلاح فعلاً', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3, mode: 'translation' });

    let pages: { id: string; order: number; originalPath: string }[];
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        pages = ctx.projects.listPages(db, chapterId).map((p) => ({ id: p.id, order: p.order, originalPath: p.originalPath }));
      } finally {
        db.close();
      }
    }
    const failPageId = pages[1]!.id;
    const hashesBefore = pages.map((p) => sha256(p.originalPath));

    // التشغيلة الأولى: مزود يفشل ترجمة الصفحة K حصراً
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.registerKind('page-fail', (cfg) => {
      const base = createMockProvider(cfg);
      return {
        ...base,
        async translate(req: TranslationRequest, ctx2: ProviderCallContext): Promise<TranslationResponse> {
          const segs = req.segments ?? [];
          if (segs.some((s) => String(s.regionId).startsWith(`${failPageId}:`))) {
            throw new AiError('AI_PROVIDER_ERROR', 'INJECTED_PAGE_FAILURE', false);
          }
          return base.translate!(req, ctx2);
        },
      };
    });
    registry.upsert({
      id: 'page-fail',
      label: 'فشل صفحة مزروع',
      kind: 'page-fail',
      capabilities: ['detection', 'ocr', 'translation', 'context'],
      production: false,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });
    const opts = { runCleanup: false, runQc: false, exportFormat: 'png' } as const;
    const first = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: opts });
    expect(first.status).toBe('completed-with-failures');
    expect(existsSync(join(meta.dirPath, 'work', 'export', '0002.png'))).toBe(false); // K بلا تصدير

    // التشغيلة الثانية على الفصل كله: المزود سليم الآن — المصدّرتان تُتخطيان
    // (نطاق الفصل) والفاشلة وحدها هدف التشغيلة: العلامة failed قابلة للإصلاح
    registry.upsert({ ...registry.list().find((p) => p.id === 'page-fail')!, enabled: false });
    enableMock(registry);
    const runtime2 = new PipelineRuntime({
      projects: ctx.projects,
      gateway,
      shaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });
    const second = await runtime2.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: opts });

    expect(second.status).toBe('completed');
    expect(second.pageIds).toEqual([failPageId]); // تخطي المصدّر: الهدف الوحيد K
    expect(second.progress.done).toBe(second.progress.total); // 100% بصفحة واحدة (شاهد المقام متعدد الصفحات في pipeline.test.ts)
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const after = ctx.projects.listPages(db, chapterId);
      expect(after.every((p) => p.status === 'exported')).toBe(true); // K تعافت
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0002.png'))).toBe(true);
      // صفر ازدواج عبر التشغيلتين: OCR للصفحات الثلاث فقط (K فشلت بعد OCR)
      expect((db.prepare(`SELECT COUNT(*) c FROM ocr_results`).get() as { c: number }).c).toBe(9);
      // ترجمات: صفحتان × 3 من التشغيلة الأولى + 3 لK من الثانية = 9 (لا إعادة للموجود)
      expect((db.prepare(`SELECT COUNT(*) c FROM translations`).get() as { c: number }).c).toBe(9);
      expect((db.prepare(`SELECT COUNT(*) c FROM story_context`).get() as { c: number }).c).toBe(3);
      // حدث page-failed واحد بالضبط (من التشغيلة الأولى) — والثانية نظيفة
      expect((db.prepare(`SELECT COUNT(*) c FROM job_events WHERE kind = 'page-failed'`).get() as { c: number }).c).toBe(1);
      // توثيق التخطي في الثانية
      const warn = db.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as { data: string }[];
      expect(warn.some((w) => String(w.data).includes('"skipped":2'))).toBe(true);
      // (W6-B — شاهد started_at لمسار الاستئناف الجزئي): التشغيلة الثانية فوق فصل
      // نصفه مصدّر — الإدراج المبكر بNULL ثم COALESCE يملؤه عند الضبط
      const stRow = db.prepare(`SELECT started_at AS st FROM jobs WHERE id = ?`).get(second.id) as { st: string | null };
      expect(stRow.st).toBeTruthy();
    } finally {
      db.close();
    }
    // الأصول بالبايت لم تُمس عبر التشغيلتين
    pages.forEach((p, i) => expect(sha256(p.originalPath)).toBe(hashesBefore[i]));
    // (W5-B/م1): اتجاه التخطي لعقد runQc الثنائي — مرآة شاهد cleanup المتخطي
    expect(second.steps.find((st) => st.id === 'qc')!.status).toBe('skipped');
  }, 90000);

  it('الصفحة الشبح (W5-A/W5-D): استهداف صريح لمعرف غير موجود ⇒ PAGE_NOT_FOUND مصنفة معزولة — لا TypeError خام', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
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
      pageIds: ['pg_ghost_absent'],
      pipeline: 'translation',
      options: { runCleanup: false, runQc: false, exportFormat: 'png' },
    });
    // صفر نجاح ⇒ failed صادقة — والخطأ مصنّف لا TypeError خام من عمق خطوة لاحقة
    expect(job.status).toBe('failed');
    expect(String(job.error)).toContain('PAGE_NOT_FOUND:pg_ghost_absent');
    expect(job.steps.find((st) => st.id === 'detection')!.status).toBe('failed');
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const ev = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'page-failed'`).all() as { kind: string; data: string }[];
      expect(ev.length).toBe(1);
      const d = JSON.parse(ev[0]!.data) as { step: string; pageId: string; error: string; previousPageStatus: string };
      expect(d.step).toBe('detection');
      expect(d.error).toContain('PAGE_NOT_FOUND:pg_ghost_absent');
      expect(d.previousPageStatus).toBe('unknown'); // الصفحة غير موجودة أصلاً
      // (W6-B — شاهد إزالة التكرار V03-1/م1): الاستهداف المكرر [شبح، شبح] ⇒ معالجة
      // واحدة بالضبط — الحكم 1/1 لا 1/2 وحدث واحد لا اثنان داخل التشغيلة
      const dupJob = await runtime.run({
        projectId: meta.id,
        chapterId,
        pageIds: ['pg_ghost_absent', 'pg_ghost_absent'],
        pipeline: 'translation',
        options: { runCleanup: false, runQc: false, exportFormat: 'png' },
      });
      expect(dupJob.status).toBe('failed');
      expect(String(dupJob.error)).toContain('1/1 pages failed');
      const ev2 = db.prepare(`SELECT COUNT(*) c FROM job_events WHERE kind = 'page-failed'`).get() as { c: number };
      expect(ev2.c).toBe(2); // واحد لكل تشغيلة — لا ثلاثة (المكرر أُزيل عند الدخول)
    } finally {
      db.close();
    }
  }, 90000);

  it('نافذة حارس export (W6-B): حذف صفحة بين qc والتصدير ⇒ PAGE_NOT_FOUND مصنفة معزولة عند خطوة التصدير — لا TypeError خام', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    let pages: { id: string; order: number }[];
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        pages = ctx.projects.listPages(db, chapterId).map((p) => ({ id: p.id, order: p.order }));
      } finally {
        db.close();
      }
    }
    const victim = pages[0]!.id;
    const survivor = pages[1]!.id;
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000,
      maxAttempts: 1,
      budgetUsd: null,
      maxRequestsPerRun: null,
    });
    const shaper = await ShapingService.create(NASKH);
    // STAGE 06 · PHASE 09 (FR-T6-007): نداء vision-qc أزيل من خطوة qc (كان يُرمى —
    // S6-K) — خطاف التوقيت ينتقل إلى فحص التغطية الحتمي للمفتش المحلي: أول نداء
    // coverage يقع في خطوة qc بعد أن اجتازت الضحية كل الخطوات المحروسة (بما فيها
    // التنضيد) ولم يبق عليها إلا دورة التصدير: نافذة الحارس الثاني نفسها بالضبط
    let deletedVictim = false;
    const deletingShaper = new Proxy(shaper, {
      get(target, prop, receiver) {
        if (prop === 'coverage') {
          return async (...args: unknown[]) => {
            if (!deletedVictim) {
              deletedVictim = true;
              const { db: ddb } = ctx.projects.openProject(meta.id);
              try {
                ddb.prepare(`DELETE FROM pages WHERE id = ?`).run(victim);
              } finally {
                ddb.close();
              }
            }
            return (target as unknown as { coverage: (...a: unknown[]) => Promise<unknown> }).coverage(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as typeof shaper;
    const runtime = new PipelineRuntime({
      projects: ctx.projects,
      gateway: base,
      shaper: deletingShaper,
      fontsDir: join(process.cwd(), 'resources', 'fonts'),
    });
    const job = await runtime.run({
      projectId: meta.id,
      chapterId,
      pageIds: null,
      pipeline: 'translation',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    // الضحية حُذفت بعد اجتياز كل الخطوات — حارس export يلتقطها مصنفة معزولة
    expect(job.status).toBe('completed-with-failures');
    expect(String(job.error)).toContain('export');
    expect(String(job.error)).toContain(`PAGE_NOT_FOUND:${victim}`);
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const ev = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'page-failed'`).all() as { kind: string; data: string }[];
      expect(ev.length).toBe(1);
      const d = JSON.parse(ev[0]!.data) as { step: string; pageId: string; error: string; previousPageStatus: string };
      expect(d.step).toBe('export'); // الفشل وقع في خطوة التصدير تحديداً — نافذة الحارس
      expect(d.pageId).toBe(victim);
      expect(d.error).toContain(`PAGE_NOT_FOUND:${victim}`);
      expect(d.previousPageStatus).toBe('unknown'); // الصفحة محذوفة — صفها غاب فحالتها السابقة غير قابلة للاشتقاق (والحارس نفسه شاهد المرور: الفشل عند export لا قبله)
      const after = ctx.projects.listPages(db, chapterId);
      expect(after.find((p) => p.id === survivor)!.status).toBe('exported');
      expect(existsSync(join(meta.dirPath, 'work', 'export', '0002.png'))).toBe(true);
    } finally {
      db.close();
    }
  }, 90000);
});
