// STAGE 06 · PHASE 04 — إغلاق فخ V03-1/م4 الموثق في المنسق: AwaitingUser من
// خطوة صفحية وسط صفحاتها كان يُعامل كبوابة الخطوة كلها فتتخطى بقية صفحاتها
// بعد الاستئناف (فخ مثبت بصفر راميات حينها — إغلاق دفاعي بعقد FR-T6-003).
// القانون الجديد: الرمي الصفحي يُعزل كإخفاق صفحة (عقيدة FR-T6-001) وبوابات
// الخطوات التفاعلية تبقى حصراً للخطوات غير الصفحية (pageId=null).
// قيادة مباشرة للمنسق بكعب runStep — أول قيادة مباشرة للمنسق في شجرة
// الاختبارات (W9-E/م2): عائلة pipeline-page-isolation سابقة حقن الأعطال فوق
// الأنبوب الكامل بمزودات مسجلة، لا عزل المنسق بكعب — عقد التحكم هذا (رمي
// باسم استثناء) لا يحتاج محركات حقيقية. موسوم: كعب طبقة التحكم حصراً —
// قاعدة 20 (لا جودة مزود تدّعى هنا أصلاً).
import { describe, expect, it } from 'vitest';
import { Orchestrator, createJobRecord } from '@main/services/pipeline/orchestrator';
import type { StepDef } from '@main/services/pipeline/definitions';
import type { JobRecord, StepId } from '@shared/domain/types';

function makeJob(pageIds: string[]): JobRecord {
  return createJobRecord({
    projectId: 'p1',
    chapterId: 'ch1',
    pageIds,
    pipeline: 'translation',
    mode: 'translation',
  });
}

describe('STAGE 06 · PHASE 04 — فخ V03-1/م4: AwaitingUser الصفحي يُعزل لا يتخطى', () => {
  it('رمي AwaitingUser لصفحة 2 من 3 داخل خطوة صفحية ⇒ الصفحة تعزل والبقية تكمل ومهمة completed-with-failures', async () => {
    const pages = ['pg1', 'pg2', 'pg3'];
    const job = makeJob(pages);
    const events: { kind: string; data: Record<string, unknown> }[] = [];
    const failed: { pageId: string; step: StepId; error: string }[] = [];
    const stepDefs: StepDef[] = [{ id: 'translation' }];

    const orchestrator = new Orchestrator({
      runStep: async (ctx) => {
        if (ctx.pageId === 'pg2') {
          const err = new Error('interactive gate from page step');
          err.name = 'AwaitingUser';
          throw err;
        }
      },
      onEvent: (_jobId, kind, data) => events.push({ kind, data }),
      persist: () => {},
      onPageFailed: (_jobId, pageId, step, error) => failed.push({ pageId, step, error }),
    });

    const finished = await orchestrator.run(
      { job, stepDefs, pageIds: pages, options: { runCleanup: false, runQc: false } },
      new AbortController().signal,
    );

    // العقيدة الجديدة: عزل صفحة لا بوابة خطوة — البقية اكتملت
    expect(failed).toEqual([{ pageId: 'pg2', step: 'translation', error: 'interactive gate from page step' }]);
    expect(finished.status).toBe('completed-with-failures');
    expect(String(finished.error)).toContain('1/3 pages failed');
    // حدثا الصفحة: إنجاز الصفحتين السليمتين — لا تخطٍّ لصفحة (حدث page-failed
    // ينبعث من runtime عبر onPageFailed — هنا المنسق المباشر شاهده مصفوفة failed)
    const pageDone = events.filter((e) => e.kind === 'page-done').map((e) => e.data.pageId);
    expect(pageDone).toEqual(['pg1', 'pg3']);
    // لا بوابة انتظار فُتحت أصلاً (job-paused بreason awaiting-user غائب)
    expect(events.some((e) => e.kind === 'job-paused')).toBe(false);
    // الخطوة نفسها صادقة: بعض صفحاتها نجح
    const st = finished.steps.find((s) => s.id === 'translation')!;
    expect(st.status).toBe('done-with-failures');
  });

  it('(W9-E/م1) زاوية الإلغاء+بوابة: AwaitingUser واصل بإشارة مجهضة يُحسم إلغاءً لا بوابة انتظار', async () => {
    const job = makeJob(['pg1', 'pg2']);
    const events: { kind: string; data: Record<string, unknown> }[] = [];
    const stepDefs: StepDef[] = [{ id: 'translation' }];
    const controller = new AbortController();

    const orchestrator = new Orchestrator({
      runStep: async (_ctx) => {
        // الركن الحرفي: بوابة انتظار تُرمى من خطوة صفحية والإشارة مجهضة أصلاً —
        // الحارس الصفحي يرميها (signal.aborted) والفرع الخارجي يحسمها إلغاءً
        controller.abort();
        const err = new Error('gate thrown with aborted signal');
        err.name = 'AwaitingUser';
        throw err;
      },
      onEvent: (_jobId, kind, data) => events.push({ kind, data }),
      persist: () => {},
    });

    const finished = await orchestrator.run(
      { job, stepDefs, pageIds: ['pg1', 'pg2'], options: { runCleanup: false, runQc: false } },
      controller.signal,
    );

    // الإلغاء يُحسم قبل بوابة الانتظار: مهمة cancelled لا awaiting-user —
    // ولا تخطٍّ صامت لبقية الصفحات عبر بوابة صفحية (بقايا الفخ القديم)
    expect(finished.status).toBe('cancelled');
    expect(events.some((e) => e.kind === 'job-paused')).toBe(false);
    expect(events.some((e) => e.kind === 'job-cancelled')).toBe(true);
    // صفر إنجاز — الإلغاء سبق كل شيء
    expect(events.filter((e) => e.kind === 'page-done')).toHaveLength(0);
  });

  it('الرمي غير الصفحي (pageId=null) يبقى بوابة تفاعلية: awaiting-user ثم resume يكمل', async () => {
    const job = makeJob([]);
    const events: { kind: string; data: Record<string, unknown> }[] = [];
    const stepDefs: StepDef[] = [{ id: 'import' }];

    const orchestrator = new Orchestrator({
      runStep: async () => {
        const err = new Error('user editing gate');
        err.name = 'AwaitingUser';
        throw err;
      },
      onEvent: (_jobId, kind, data) => events.push({ kind, data }),
      persist: () => {},
    });

    const runPromise = orchestrator.run(
      { job, stepDefs, pageIds: [], options: { runCleanup: false, runQc: false } },
      new AbortController().signal,
    );
    // البوابة مفتوحة — المهمة معلقة حتى resume
    await new Promise((r) => setTimeout(r, 60));
    expect(job.status).toBe('awaiting-user');
    expect(events.some((e) => e.kind === 'job-paused' && e.data.reason === 'awaiting-user')).toBe(true);

    await orchestrator.resume(job.id);
    const finished = await runPromise;
    expect(finished.status).toBe('completed');
    expect(events.some((e) => e.kind === 'job-resumed')).toBe(true);
  });
});
