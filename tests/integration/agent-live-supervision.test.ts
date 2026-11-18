// STAGE 06 · PHASE 04 — FR-T6-003/004 (الإشراف الحي + التقدم الصادق):
// الوكيل الحقيقي فوق الأنبوب الحقيقي (لا كعوب makeRunner — FR-T6-022 روحاً):
//  1) jobId مكشوف عند البدء (currentJobId قبل الاكتمال — S6-A) + استهداف متعدد
//     الفصول (الفصل الثاني المعروض، والأول لا يُمس — S6-C) + stop منتصف تشغيل
//     مزود بطيء ⇒ توقف بدقة صفحة + حالة cancelled.
//  2) التقاط 2/5 منتصف تشغيل فصل من 5 (chapterProgress من أحداث المنسق — S6-I).
//  3) إلغاء حلقة كشف الوكيل بدقة صفحة (توكن الإلغاء بين الصفحات — S6-D) —
//     الإلغاء ليس فشلاً: صفر failedOps وصفر طابور مراجعة.
//  4) إيقاف مؤقت/استئناف حلقة الوكيل (البوابة الحية — صف المصفوفة 8).
//  5) رفض التخمين: بلا فصل صريح لا كشف ولا تنضيد ولا مسار (S6-C) — والأنبوب
//     يرفض CHAPTER_TARGET_REQUIRED مصنّفاً — وبوابة صفر نداءات.
// المزود بطيء بغرض (Proxy تأخير 40ms/نداء — سابقة pipeline.test.ts:101-113)؛
// موسوم: plumbing فوق mock (قاعدة 20) — لا جودة مزود حقيقية تدّعى هنا.
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { ZenithAgent, type PipelineRunner } from '@main/services/agent/zenithAgent';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { AiError } from '@main/services/ai/errors';
import type { ProviderCallContext, TranslationRequest, TranslationResponse } from '@shared/contracts/ai';
import type { AiGateway as AiGatewayType } from '@main/services/ai/gateway';
import type { AgentState } from '@shared/domain/types';
import { generateSamplePage } from '@main/services/images/imageService';
import { ImportService } from '@main/services/import/importService';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';
import type { TestContext } from '../helpers/context';

const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

/** بوابة بطيئة بغرض — سابقة pipeline.test.ts (Proxy حول call بتأخير ms) */
function slowGateway(base: AiGatewayType, ms: number): AiGatewayType {
  const realCall = base.call.bind(base);
  return new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === 'call') {
        return async (...args: Parameters<AiGatewayType['call']>) => {
          await new Promise((r) => setTimeout(r, ms));
          return realCall(...args);
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  }) as AiGatewayType;
}

/** بوابة عدّادة — شهيد «صفر نداءات» للرفض المبكر (FR-T6-006/003) */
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

/** فصل إضافي بصفحات — مرآة makeProjectWithPages لمشروع متعدد الفصول (S6-C) */
async function addChapterWithPages(
  ctx: TestContext,
  meta: { id: string; dirPath: string },
  title: string,
  count: number,
): Promise<string> {
  const { db } = ctx.projects.openProject(meta.id);
  try {
    const chapter = ctx.projects.addChapter(meta.id, title);
    const src = join(meta.dirPath, 'work', 'src', chapter.id);
    mkdirSync(src, { recursive: true });
    for (let i = 0; i < count; i++) {
      writeFileSync(join(src, `page${i + 1}.png`), await generateSamplePage(600, 900, i + 41));
    }
    const importer = new ImportService(meta.dirPath, db, ctx.projects.insertPage.bind(ctx.projects));
    await importer.importFolder(chapter.id, src);
    return chapter.id;
  } finally {
    db.close();
  }
}

async function waitFor(pred: () => boolean, timeoutMs: number, what: string): Promise<void> {
  const t0 = Date.now();
  while (!pred()) {
    if (Date.now() - t0 > timeoutMs) throw new Error(`waitFor timeout: ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

describe('STAGE 06 · PHASE 04 — FR-T6-003: الإشراف الحي (مصفوفة القبول 8)', () => {
  it('stop منتصف تشغيل مزود بطيء: jobId حي قبل الاكتمال + توقف بدقة صفحة + cancelled + الفصل الآخر لا يُمس', async () => {
    const ctx = makeContext();
    const { meta, chapterId: ch1 } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const ch2 = await addChapterWithPages(ctx, meta, 'الفصل الثاني المعروض', 5);
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: slowGateway(base, 40), shaper, fontsDir: FONTS_DIR });
    const agent = new ZenithAgent(ctx.projects, base, runtime, FONTS_DIR);

    // الأمر: تشغيل ترجمة الفصل الثاني (فصل الصفحة «المعروضة» — يمرره الوكيل
    // من سياق اللوحة؛ شهيد الاستهداف في اختبار الواجهة المرافق)
    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId: ch2, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );

    // S6-A: currentJobId حي قبل الاكتمال — انتظر تصدير أول صفحة على الأقل
    await waitFor(() => agent.getState().currentJobId !== null && agent.getState().chapterProgress.done >= 1, 60000, 'currentJobId + أول صفحة');
    const liveState = agent.getState();
    expect(liveState.running).toBe(true);
    expect(liveState.currentJobId).toBeTruthy();
    // التقدم الحي للمقام الكامل (S6-I): total=5 لا {0,0}
    expect(liveState.chapterProgress.total).toBe(5);

    // الإيقاف منتصف التشغيل
    await agent.stop();
    const res = await p;
    expect(res.note).toContain('cancelled');
    const after = agent.getState();
    expect(after.running).toBe(false);
    expect(after.currentJobId).toBeNull();
    expect(after.task).toBe('idle');

    // المهمة موثقة cancelled في السجل
    const jobs = ctx.projects.listJobs(meta.id);
    const cancelledJob = jobs.find((j) => j.id === liveState.currentJobId);
    expect(cancelledJob).toBeTruthy();
    expect(cancelledJob!.status).toBe('cancelled');

    // دقة الصفحة: بعض صفحات الفصل الثاني اكتمل لا كلها
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const ch2Pages = ctx.projects.listPages(db, ch2);
      const exported = ch2Pages.filter((pg) => pg.status === 'exported');
      expect(exported.length).toBeGreaterThanOrEqual(1);
      expect(exported.length).toBeLessThan(5);

      // S6-C شهيد الاستهداف الكامل (W9-D/م5): الفصل الأول لم يُمس إطلاقاً —
      // صفر مناطق وOCR وترجمات وكتل نص لصفحاته (مباشرة عبر JOIN على صفحاته)
      for (const pg of ctx.projects.listPages(db, ch1)) {
        expect(ctx.projects.getRegions(db, pg.id).length).toBe(0);
      }
      const ch1Ocr = (db.prepare(`SELECT COUNT(*) c FROM ocr_results o JOIN regions r ON o.region_id = r.id JOIN pages p ON r.page_id = p.id WHERE p.chapter_id = ?`).get(ch1) as { c: number }).c;
      expect(ch1Ocr).toBe(0);
      const ch1Tr = (db.prepare(`SELECT COUNT(*) c FROM translations t JOIN regions r ON t.region_id = r.id JOIN pages p ON r.page_id = p.id WHERE p.chapter_id = ?`).get(ch1) as { c: number }).c;
      expect(ch1Tr).toBe(0);
      const ch1Blocks = (db.prepare(`SELECT COUNT(*) c FROM text_blocks b JOIN layers l ON b.layer_id = l.id JOIN pages p ON l.page_id = p.id WHERE p.chapter_id = ?`).get(ch1) as { c: number }).c;
      expect(ch1Blocks).toBe(0);
    } finally {
      db.close();
    }
  }, 90000);

  it('FR-T6-004: التقاط 2/5 منتصف تشغيل فصل من 5 ثم اكتمال 5/5 — chapterProgress مقتبس من أحداث المنسق', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 5, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: slowGateway(base, 25), shaper, fontsDir: FONTS_DIR });
    const states: AgentState[] = [];
    const agent = new ZenithAgent(ctx.projects, base, runtime, FONTS_DIR, (s) => states.push({ ...s }));

    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(res.note).toContain('completed');

    // S6-I: المقام الفعلي من job-started (5) والبسط يزيد لكل صفحة export —
    // الحالة 2/5 التُقطت حرفياً في دفق الحالة (كل patch يبث نسخة)
    expect(states.some((s) => s.chapterProgress.done === 2 && s.chapterProgress.total === 5)).toBe(true);
    expect(states.some((s) => s.chapterProgress.done === 1 && s.chapterProgress.total === 5)).toBe(true);
    // (W11-B/أ) المقام مضبوط من البدء: حالة {0,5} موجودة في الدفق قبل أول
    // إنجاز — لا نافذة تعرض فيها الخلية تقدم الأمر السابق أو {0,0} (W10-B/ن2)
    expect(states.some((s) => s.chapterProgress.done === 0 && s.chapterProgress.total === 5)).toBe(true);
    const finalState = agent.getState();
    expect(finalState.chapterProgress).toEqual({ done: 5, total: 5 });
    expect(finalState.running).toBe(false);
    expect(finalState.currentJobId).toBeNull();
    // S6-A: jobId كان مرئياً في دفق الحالة أثناء التشغيل قبل الاكتمال
    expect(states.some((s) => s.currentJobId !== null && s.chapterProgress.done < 5)).toBe(true);
    // والتقدم لم يتجاوز المقام أبداً
    expect(states.every((s) => s.chapterProgress.done <= s.chapterProgress.total)).toBe(true);
  }, 90000);

  it('(W9-B/م5) فشل جزئي: التقدم يعدّ الناجحات حصراً — 4/5 مع completed-with-failures', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 5, mode: 'translation' });
    // مزود يفشل ترجمة الصفحة الثالثة حصراً (سابقة registerKind — pipeline-page-isolation)
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const { db: dbPages } = ctx.projects.openProject(meta.id);
    let failPageId: string;
    try {
      failPageId = ctx.projects.listPages(dbPages, chapterId)[2]!.id;
    } finally {
      dbPages.close();
    }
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
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: base, shaper, fontsDir: FONTS_DIR });
    const agent = new ZenithAgent(ctx.projects, base, runtime, FONTS_DIR);

    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(res.note).toContain('completed-with-failures');
    // التعليق المسجل يقول «الصفحة الفاشلة لا تُحتسب إنجازاً» — هنا شاهده الحرفي
    expect(agent.getState().chapterProgress).toEqual({ done: 4, total: 5 });
    const job = ctx.projects.listJobs(meta.id).find((j) => j.id === res.jobId);
    expect(job!.status).toBe('completed-with-failures');
    // الصفحة الفاشلة موثقة — والأربع الباقية مصدّرة
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(pages.filter((p) => p.status === 'exported').length).toBe(4);
      expect(pages.find((p) => p.id === failPageId)!.status).toBe('failed');
    } finally {
      db.close();
    }
  }, 90000);

  it('(W9-A/م8) pause/resume/skip فوق مهمة أنبوب حية: المهمة تتجمد paused والاستئناف يكملها وskip-step يعمل', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: slowGateway(base, 60), shaper, fontsDir: FONTS_DIR });
    const agent = new ZenithAgent(ctx.projects, base, runtime, FONTS_DIR);

    const p = agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    await waitFor(() => agent.getState().currentJobId !== null, 30000, 'jobId حي');
    const jobId = agent.getState().currentJobId!;

    // الإيقاف المؤقت يبلغ الأنبوب حياً — المهمة تتجمد paused عند حدّ صفحة
    await agent.pause();
    await waitFor(() => ctx.projects.listJobs(meta.id).find((j) => j.id === jobId)?.status === 'paused', 30000, 'المهمة paused');
    expect(agent.getState().paused).toBe(true);

    // أثناء التجميد: تخطي الخطوة الاختيارية عبر قناة التحكم القائمة (صف 8: skip)
    await runtime.control(jobId, 'skip-step', 'qc');

    await agent.resume();
    const res = await p;
    expect(res.note).toContain('completed');
    expect(agent.getState().paused).toBe(false);

    const job = ctx.projects.listJobs(meta.id).find((j) => j.id === jobId)!;
    expect(job.status).toBe('completed');
    expect(job.steps.find((s) => s.id === 'qc')!.status).toBe('skipped'); // skip-step عمل فوق المهمة الحية
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(pages.every((pg) => pg.status === 'exported')).toBe(true);
    } finally {
      db.close();
    }
  }, 90000);
});

describe('STAGE 06 · PHASE 04 — FR-T6-003 (S6-D): توكن الإلغاء في حلقات الوكيل', () => {
  it('stop أثناء كشف فصل من 5: ملاحظة إلغاء أمينة + توقف بدقة صفحة + الإلغاء ليس فشلاً (صفر failedOps/طابور)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 5, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const agent = new ZenithAgent(ctx.projects, slowGateway(base, 40), makeNoopRunner(), FONTS_DIR);

    const p = agent.executeCommand(
      { intent: 'detect', scope: 'chapter', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف' },
    );
    await waitFor(() => agent.getState().chapterProgress.done >= 1, 30000, 'أول صفحة كشف');
    // (W9-A/م1 · W9-B/م2): أمر ثانٍ أثناء الجري يُرفض أميناً — لا اختلاط
    // عدادات ولا دوس حالة (قبل حارس busy كانت خانة التوكن/البوابة تُداس)
    const second = await agent.executeCommand(
      { intent: 'detect', scope: 'chapter', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف ثانية' },
    );
    expect(second.note).toContain('أمر جارٍ');
    await agent.stop();
    const res = await p;
    expect(res.note).toContain('أُلغي');

    const after = agent.getState();
    expect(after.running).toBe(false);
    // الإلغاء قرار إشراف لا عيب: صفر فشل وصفر طابور مراجعة
    expect(after.failedOps).toBe(0);
    expect(after.reviewQueue.length).toBe(0);

    // (W9-A/م2 · W9-B/م1): الرقم في الملاحظة يطابق المخزّن فعلاً بالبت — لا
    // عدّ للصفحة المُجهضة/الفاشلة (كان العدّاد يقفز حتماً على صفحة لم تُخزّن)
    const storedMatch = /أُلغي الكشف بعد (\d+) من/.exec(res.note);
    expect(storedMatch).toBeTruthy();
    const claimed = Number(storedMatch![1]);
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      const withRegions = pages.filter((pg) => ctx.projects.getRegions(db, pg.id).length > 0);
      expect(withRegions.length).toBeGreaterThanOrEqual(1);
      expect(withRegions.length).toBeLessThan(5);
      expect(claimed).toBe(withRegions.length); // الملاحظة الأمينة بالعدد الحرفي
      expect(after.chapterProgress.done).toBe(claimed); // والتقدم نفسه
    } finally {
      db.close();
    }
  }, 60000);

  it('(W12-A/4أ) stop ثم أمر فوري: finally القديم لا يدوس على الأمر الجديد — النافذة تبقى لمالكها', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 5, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const agent = new ZenithAgent(ctx.projects, slowGateway(base, 50), makeNoopRunner(), FONTS_DIR);

    const detect = { intent: 'detect', scope: 'chapter', params: {} } as const;
    const target = { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف' };

    // أمر طويل ← stop بعد أول صفحة ← أمر جديد فوراً (قبل finally الأول)
    const p1 = agent.executeCommand(detect, target);
    await waitFor(() => agent.getState().chapterProgress.done >= 1, 30000, 'أول صفحة');
    await agent.stop();
    const p2 = agent.executeCommand(detect, { ...target, raw: 'اكتشف ثانية' });
    const r1 = await p1; // finally الأول يشتغل الآن — لا يجوز أن يفتح النافذة ولا أن يرقع سكوناً
    expect(r1.note).toContain('أُلغي');

    // الأمر الثاني ما زال جارياً فعلاً: رقع finally الأول كانت ستكذب running:false هنا
    expect(agent.getState().running).toBe(true);
    expect(agent.getState().task).toBe('detecting');

    // والنافذة لم تُفتح: أمر ثالث يُرفض أميناً (قبل الإصلاح كان يُقبل فيتداخل عدّان)
    const third = await agent.executeCommand(detect, { ...target, raw: 'اكتشف ثالثة' });
    expect(third.note).toContain('أمر جارٍ');

    // والأمر الثاني قابل للإلغاء — سيقرار المستخدم يعمل
    await agent.stop();
    const r2 = await p2;
    expect(r2.note).toContain('أُلغي');
    expect(agent.getState().running).toBe(false);
  }, 60000);

  it('pause/resume حلقة الكشف: الحلقة تقف عند البوابة (تقدم ثابت) ثم تكمل حتى النهاية', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 5, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    // (W13-B) مسجل الحالة: شاهد المقام الابتدائي للحلقة — {0,5} تبث قبل أول
    // إنجاز (W10-B/ن2) — حذف رقعة البدء كان سيترك الخلية بتقدم التشغيلة السابقة
    const states: AgentState[] = [];
    const agent = new ZenithAgent(ctx.projects, slowGateway(base, 30), makeNoopRunner(), FONTS_DIR, (s) => states.push({ ...s }));

    const p = agent.executeCommand(
      { intent: 'detect', scope: 'chapter', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف' },
    );
    await waitFor(() => agent.getState().chapterProgress.done >= 1, 30000, 'أول صفحة كشف');
    // المقام الابتدائي للحلقة مُبث في الدفق قبل أول إنجاز — شاهد حرفي
    expect(states.some((s) => s.chapterProgress.done === 0 && s.chapterProgress.total === 5)).toBe(true);
    await agent.pause();
    expect(agent.getState().paused).toBe(true);
    // الصفحة الطائرة تكتمل ثم تقف الحلقة — عينتان متباعدتان بنفس التقدم
    await new Promise((r) => setTimeout(r, 160));
    const s1 = agent.getState();
    await new Promise((r) => setTimeout(r, 160));
    const s2 = agent.getState();
    expect(s2.paused).toBe(true);
    expect(s2.chapterProgress.done).toBe(s1.chapterProgress.done);
    expect(s2.chapterProgress.done).toBeLessThan(5); // ما زالت واقفة لا منتهية

    await agent.resume();
    const res = await p;
    expect(res.note).toBe('اكتشف على 5 صفحة.');
    expect(agent.getState().detectedRegions).toBe(15); // 3 مناطق × 5 صفحات
    expect(agent.getState().paused).toBe(false);
  }, 60000);
});

describe('STAGE 06 · PHASE 04 — FR-T6-003 (S6-C): لا تخمين فصل أبداً', () => {
  it('كشف/تنضيد/مسار بلا فصل صريح ⇒ ملاحظة رفض أمينة + صفر نداءات بوابة + running لا تعلق', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const base = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const { gateway, calls } = countingGateway(base);
    const agent = new ZenithAgent(ctx.projects, gateway, makeNoopRunner(), FONTS_DIR);
    const noChapter = { projectId: meta.id, chapterId: null, pageId: null, regionId: null, raw: '…' };

    const r1 = await agent.executeCommand({ intent: 'detect', scope: 'chapter', params: {} }, noChapter);
    expect(r1.note).toContain('لن أخمّن الفصل الأول');
    const r2 = await agent.executeCommand({ intent: 'typeset', scope: 'chapter', params: {} }, noChapter);
    expect(r2.note).toContain('لن أخمّن الفصل الأول');
    const r3 = await agent.executeCommand({ intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } }, noChapter);
    expect(r3.note).toContain('لن أخمّن الفصل الأول');

    // صفر نداءات بوابة — الرفض سبق أي كلفة
    expect(calls()).toBe(0);
    // علّة الحالة العالقة (running:true إلى الأبد على مسار رفض الكشف) تُصلح
    expect(agent.getState().running).toBe(false);
    expect(agent.getState().detectedRegions).toBe(0);

    // (W10-B/ن1) شاهد النطاق الفارغ: نطاق صفحي بلا صفحة مفتوحة ولا فصل في
    // السياق ⇒ ملاحظة أمينة + تصفير التقدم — لا «اكتشف على 0 صفحة» زائفة ولا
    // بقاء تقدم الأمر السابق معلقاً
    const r4 = await agent.executeCommand(
      { intent: 'detect', scope: 'page', params: {} },
      { projectId: meta.id, chapterId: null, pageId: null, regionId: null, raw: 'اكتشف' },
    );
    expect(r4.note).toBe('لا صفحات في النطاق المستهدف.');
    expect(agent.getState().chapterProgress).toEqual({ done: 0, total: 0 });
    expect(calls()).toBe(0); // ما زال صفراً — لا كلفة أصلاً
  }, 30000);

  it('(W11-B/ب+ج) تقدم مسار editing عبر الوكيل {2,2} وretry-page {1,1} — المقام من أحداث المنسق في المسارين', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'editing' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });
    const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS_DIR);

    // مسار editing عبر الوكيل: export خطوة صفحية فيه أيضاً — التقدم يُبنى بنفس
    // الآلية (job-started pages:2 ثم export×2)
    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'حرر هذا الفصل دون ترجمة' },
    );
    expect(res.note).toContain('بحالة: completed.');
    expect(agent.getState().chapterProgress).toEqual({ done: 2, total: 2 });

    // retry-page: استهداف صفحة واحدة — المقام 1 والبسط 1 عند اكتمالها
    const { db } = ctx.projects.openProject(meta.id);
    let pageId: string;
    try {
      pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
    } finally {
      db.close();
    }
    const res2 = await agent.executeCommand(
      { intent: 'retry-page', scope: 'page', params: {} },
      { projectId: meta.id, chapterId, pageId, regionId: null, raw: 'أعد معالجة الصفحة' },
    );
    expect(res2.note).toContain('بحالة: completed.');
    expect(agent.getState().chapterProgress).toEqual({ done: 1, total: 1 });

    // (W13-B) مرآة التنضيد: المقام الابتدائي لحلقة typeset — {0,2} تُبث قبل
    // أول صفحة (حذف رقعة البدء لم يكن يكسر أي اختبار — هنا دبوسها)
    const typesetStates: AgentState[] = [];
    const agent2 = new ZenithAgent(ctx.projects, gateway, runtime, FONTS_DIR, (s) => typesetStates.push({ ...s }));
    const res3 = await agent2.executeCommand(
      { intent: 'typeset', scope: 'chapter', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'نضد هذا الفصل' },
    );
    expect(res3.note).toBe('تم التنضيد/التصحيح.');
    expect(typesetStates.some((st) => st.chapterProgress.done === 0 && st.chapterProgress.total === 2)).toBe(true);
    expect(agent2.getState().chapterProgress).toEqual({ done: 2, total: 2 });
  }, 90000);

  it('(W11-A/ن3) عقد الخطافات الحي مباشرة: onJobId قبل الخطوات وonEvent يستلم job-started/page-failed/progress فور صدورها', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    // مزود يفشل ترجمة الصفحة الأولى حصراً — شاهد استلام page-failed عبر الخطاف
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const { db: dbPages } = ctx.projects.openProject(meta.id);
    let failPageId: string;
    try {
      failPageId = ctx.projects.listPages(dbPages, chapterId)[0]!.id;
    } finally {
      dbPages.close();
    }
    registry.registerKind('page-fail', (cfg) => {
      const mock = createMockProvider(cfg);
      return {
        ...mock,
        async translate(req: TranslationRequest, ctx2: ProviderCallContext): Promise<TranslationResponse> {
          const segs = req.segments ?? [];
          if (segs.some((s) => String(s.regionId).startsWith(`${failPageId}:`))) {
            throw new AiError('AI_PROVIDER_ERROR', 'INJECTED_PAGE_FAILURE', false);
          }
          return mock.translate!(req, ctx2);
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
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS_DIR });

    // الخطافات تُستهلك مباشرة فوق الأنبوب (نفس ما يمرره الوكيل داخلياً)
    let hookedJobId: string | null = null;
    const events: { kind: string; data: Record<string, unknown> }[] = [];
    const job = await runtime.run(
      {
        projectId: meta.id,
        chapterId,
        pageIds: null,
        pipeline: 'translation',
        options: { runCleanup: false, runQc: false, exportFormat: null },
      },
      {
        onJobId: (jobId) => {
          hookedJobId = jobId;
        },
        onEvent: (kind, data) => events.push({ kind, data }),
      },
    );

    // onJobId استُدعي بمعرف المهمة قبل أي خطوة (كل الأحداث جاءت بعده)
    expect(hookedJobId).toBe(job.id);
    // الدفق الحي اشتمل على البداية والعزل والتقدم والاكتمال
    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain('job-started');
    expect(kinds).toContain('page-failed'); // (W9-A/م9): العزل يبلغ الخطاف الحي
    expect(kinds).toContain('progress');
    expect(kinds[kinds.length - 1]).toBe('job-completed');
    // حدث العزل يحمل الصفحة والخطوة والسبب
    const pf = events.find((e) => e.kind === 'page-failed')!;
    expect(pf.data.pageId).toBe(failPageId);
    expect(pf.data.step).toBe('translation');
    expect(String(pf.data.error)).toContain('INJECTED_PAGE_FAILURE');
    // حدث البداية يحمل المقام (2 صفحات) — مصدر chapterProgress الوكيلي
    expect(events.find((e) => e.kind === 'job-started')!.data.pages).toBe(2);
    // onJobId سُبق كل الأحداث؟ الأحداث الأولى في الدفق بعد استدعائه بالضرورة
    // (يُستدعى قبل orchestrator.run) — لا ترتيب إضافي مطلوب هنا
  }, 90000);

  it('الأنبوب نفسه: chapterId=null (ولو مع pageIds فارغة) ⇒ CHAPTER_TARGET_REQUIRED مصنّفاً قبل أي كلفة', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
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
        chapterId: null,
        pageIds: null,
        pipeline: 'translation',
        options: { runCleanup: false, runQc: true, exportFormat: null },
      }),
    ).rejects.toThrow(/CHAPTER_TARGET_REQUIRED/);
    // (W9-D/م6-ب): المصفوفة الفارغة كذلك — فرع الفصل لا يقبلها بديلاً عن الفصل
    await expect(
      runtime.run({
        projectId: meta.id,
        chapterId: null,
        pageIds: [],
        pipeline: 'translation',
        options: { runCleanup: false, runQc: true, exportFormat: null },
      }),
    ).rejects.toThrow(/CHAPTER_TARGET_REQUIRED/);
    expect(calls()).toBe(0); // الرفض سبق الشبكة
    expect(ctx.projects.listJobs(meta.id).length).toBe(0); // ولا سجل مهمة أُنشئ
  }, 30000);
});

/** كعب أنبوب أدنى — أوامر هذه البطارية التي تصل الأنبوب تستعمل النسخة الحقيقية
 *  في اختباراتها؛ هذا الكعب لقصدود الوكيل الذاتية (detect/typeset) التي لا
 *  تلمس الأنبوب أصلاً (يرمي فوراً كي يكشف أي استدعاء عرضي). */
function makeNoopRunner(): PipelineRunner {
  return {
    run: async () => {
      throw new Error('UNEXPECTED_PIPELINE_CALL');
    },
    control: async () => {
      throw new Error('UNEXPECTED_PIPELINE_CONTROL');
    },
  };
}
