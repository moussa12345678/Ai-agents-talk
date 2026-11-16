// STAGE 06 · PHASE 05 — FR-T6-015 · L2: عقد رمي خطاف بوابة الصفحة في المنسق
// (W15-E/م2): الخطاف عقده الحل لا الرمي — أي استثناء منه (بما فيه اسم
// AwaitingUser من مستقبل خارجي) يُعاد مصنّفاً PageGateError فيفشل
// الخطوة/المهمة أمينة برسالة الصنف، ولا يفتح بوابة انتظار أبداً (فخ
// V03-1/م4 لا يعود من هذا الباب — بنمط orchestrator-awaiting-user-page
// القائم: قيادة مباشرة للمنسق فوق خطة حقيقية).
// (W14-E/م1) الشاهد السلوكي للاستئناف أثناء بوابة واقفة: العلم يُصفّر
// دائماً — الاستئناف لم يعد يضيع صامتاً.
import { describe, expect, it } from 'vitest';
import { Orchestrator, createJobRecord } from '@main/services/pipeline/orchestrator';
import { pipelineFor } from '@main/services/pipeline/definitions';
import type { JobRecord } from '@shared/domain/types';

type Event = { kind: string; data: Record<string, unknown> };

function makeOrchestrator(events: Event[]): Orchestrator {
  return new Orchestrator({
    runStep: async () => {
      /* لا عمل — الخطوة تنجح إن بلغت */
    },
    onEvent: (_jobId: string, kind: string, data: Record<string, unknown>) => events.push({ kind, data }),
    persist: () => {},
  });
}

function freshJob(): JobRecord {
  return createJobRecord({ projectId: 'p1', chapterId: 'ch1', pageIds: ['pg1'], pipeline: 'editing', mode: 'editing' });
}

describe('STAGE 06 · PHASE 05 — عقد رمي بوابة الصفحة (PageGateError) واستئناف البوابة (المنسق المباشر)', () => {
  it('خطاف يرمي AwaitingUser (الاسم القاتل القديم) ⇒ المهمة تفشل بPAGE_GATE_ERROR — لا بوابة انتظار أبداً', async () => {
    const events: Event[] = [];
    const finished = await makeOrchestrator(events).run(
      {
        job: freshJob(),
        stepDefs: pipelineFor('editing'),
        pageIds: ['pg1'],
        options: { runCleanup: false, runQc: false },
        pageGate: async () => {
          throw Object.assign(new Error('gate hook exploded'), { name: 'AwaitingUser' });
        },
      },
      new AbortController().signal,
    );
    expect(finished.status).toBe('failed');
    expect(finished.error).toContain('PAGE_GATE_ERROR:gate hook exploded');
    expect(events.some((e) => e.kind === 'job-failed')).toBe(true);
    // الفخ القديم لا يعود: لا بوابة انتظار ولا تخطي صامت لبقية الصفحات
    expect(events.some((e) => e.kind === 'job-paused')).toBe(false);
  });

  it('خطاف يرمي خطأ عاماً ⇒ نفس التصنيف (كل رمي غير إلغائي يصير PageGateError)', async () => {
    const events: Event[] = [];
    const finished = await makeOrchestrator(events).run(
      {
        job: freshJob(),
        stepDefs: pipelineFor('editing'),
        pageIds: ['pg1'],
        options: { runCleanup: false, runQc: false },
        pageGate: async () => {
          throw new Error('arbitrary hook failure');
        },
      },
      new AbortController().signal,
    );
    expect(finished.status).toBe('failed');
    expect(finished.error).toContain('PAGE_GATE_ERROR:arbitrary hook failure');
  });

  it('إلغاء أثناء انتظار البوابة ⇒ CancelledError يعبر كما هو (لا يُعاد تصنيفه PageGateError)', async () => {
    const events: Event[] = [];
    const abort = new AbortController();
    const runP = makeOrchestrator(events).run(
      {
        job: freshJob(),
        stepDefs: pipelineFor('editing'),
        pageIds: ['pg1'],
        options: { runCleanup: false, runQc: false },
        pageGate: async (_pageId: string, signal: AbortSignal) => {
          await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve(), { once: true }));
          throw Object.assign(new Error('CANCELLED'), { name: 'CancelledError' });
        },
      },
      abort.signal,
    );
    await new Promise((r) => setTimeout(r, 30)); // البوابة قامت وانتظرت
    abort.abort();
    const finished = await runP;
    expect(finished.status).toBe('cancelled'); // عبور الإلغاء لا تصنيفه فشلاً
    expect(finished.error).toBeNull();
  });

  it('استئناف أثناء بوابة صفحة واقفة يلغي طلب الإيقاف المعلق (W14-E/م1 — لا يضيع صامتاً)', async () => {
    const events: Event[] = [];
    const orch = makeOrchestrator(events);
    // البوابة الأولى وحدها تحبس (بيت السيناريو) — البقية تمر (نمط إزالة
    // التكرار الوكيلي: صفحة أكدت لا تعيد التبويب)؛ الحكم على حد الصفحة
    // التالي يصدره waitIfPaused في اللفة التالية مباشرة بعد الحل
    let gateCount = 0;
    let releaseFirst: (() => void) | null = null;
    const job = createJobRecord({ projectId: 'p1', chapterId: 'ch1', pageIds: ['pg1', 'pg2'], pipeline: 'editing', mode: 'editing' });
    const runP = orch.run(
      {
        job,
        stepDefs: pipelineFor('editing'),
        pageIds: ['pg1', 'pg2'],
        options: { runCleanup: false, runQc: false },
        pageGate: async () => {
          gateCount++;
          if (gateCount === 1) {
            await new Promise<void>((resolve) => {
              releaseFirst = resolve;
            });
          }
        },
      },
      new AbortController().signal,
    );
    // البوابة الأولى قامت (صفحة 1) — pause ثم resume خلال انتظارها:
    // القديم كان resume بلا c.resume لا-عملًا كاملاً فيبقى pauseRequested=true
    // فتتوقف المهمة عند حد الصفحة التالي رغم استئناف المستخدم (وتعلق هنا)
    await new Promise((r) => setTimeout(r, 30));
    expect(gateCount).toBe(1);
    expect(releaseFirst).toBeTruthy();
    orch.pause(job.id);
    await orch.resume(job.id);
    // افتح البوابة: كل الحدود التالية تعبر مباشرة — لا pause عالقة
    releaseFirst!();
    const finished = await runP;
    expect(finished.status).toBe('completed');
    expect(gateCount).toBeGreaterThanOrEqual(2); // بلغ بوابات تالية فعلاً
  });
});
