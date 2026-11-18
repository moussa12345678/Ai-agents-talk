// Orchestrator — تنفيذ المهام بتحكم كامل: إيقاف/استئناف/إلغاء/تخطٍّ/إعادة (PHASE 20)
import type { JobRecord, StepId, StepState } from '@shared/domain/types';
import { pipelineFor, PAGE_SCOPED_STEPS, type StepDef } from './definitions';
// STAGE 06 · PHASE 06 (FR-T6-016 — إصلاح مركزي 1/W2-E): تمييز رفض ميزانية الفصل
// مقيد بالصنف والكود مع البادئة — نص جسم خطأ مزود وحده لا يكفي
import { AiError } from '@main/services/ai/errors';

export interface RunPlan {
  job: JobRecord;
  stepDefs: StepDef[];
  pageIds: string[];
  options: { runCleanup: boolean; runQc: boolean };
  startAfter?: StepId | null; // استئناف بعد خطوة (interactive)
  /** STAGE 06 · PHASE 05 (FR-T6-015 · L2): بوابة تأكيد-لصفحة اختيارية —
   *  تُستدعى قبل معالجة كل صفحة في كل خطوة صفحية (المستدعي يضمن تأكيداً
   *  واحداً لكل صفحة عبر إزالة التكرار عنده — المنسق لا يفترض شيئاً عن
   *  دلالتها). حاجبة بالقصد: الإشارة المُجهضة تفتحها والفحص بعدها يُلغي.
   *  **عقد الرمي (W14-E/م2): الحل لا الرمي** — أي استثناء من الخطاف يعاد
   *  مصنّفاً PageGateError (لا يفتح بوابة انتظار أبداً) ويفشل المهمة
   *  أمينة؛ الإلغاء وحده (CancelledError/إشارة مجهضة) يعبر كما هو. */
  pageGate?: (pageId: string, signal: AbortSignal) => Promise<void>;
}

export interface StepContext {
  jobId: string;
  pageId: string | null;
  stepId: StepId;
  signal: AbortSignal;
  setProvider: (providerId: string) => void;
}

export interface OrchestratorDeps {
  runStep: (ctx: StepContext) => Promise<void>;
  onEvent: (jobId: string, kind: string, data: Record<string, unknown>) => void;
  persist: (job: JobRecord) => void;
  /** STAGE 06 · PHASE 03 (FR-T6-001): عزل إخفاق الصفحة — تعليم الصفحة failed +
   *  إدراج حدث page-failed (السبب) في معاملة واحدة. ينفذه runtime عبر
   *  ProjectService.markPageFailed (نمط recordCleanupReview — لا اتصالين منفصلين). */
  onPageFailed?: (jobId: string, pageId: string, step: StepId, error: string) => void;
  sleep?: (ms: number) => Promise<void>;
}

interface ControlState {
  pauseRequested: boolean;
  cancelRequested: boolean;
  skipSteps: Set<StepId>;
  resume: (() => void) | null;
}

export class Orchestrator {
  private controls = new Map<string, ControlState>();
  private running = new Set<string>();

  constructor(private deps: OrchestratorDeps) {}

  isRunning(jobId: string): boolean {
    return this.running.has(jobId);
  }

  // ---- واجهة التحكم (Supervision) ----

  pause(jobId: string): void {
    const c = this.controls.get(jobId);
    if (c) c.pauseRequested = true;
  }

  async resume(jobId: string): Promise<void> {
    const c = this.controls.get(jobId);
    // STAGE 06 · PHASE 05 (W14-E/م1): العلم يُصفّر **دائماً** ولو بلا بوابة
    // إيقاف معلقة — استئنافٌ وصل والمنسق واقف عند بوابة تأكيد صفحة (L2) كان
    // يضيع صامتاً (resume بلا c.resume كان لا-عمل كاملاً) فتُعالج صفحة تحت
    // لافتة paused ثم تتوقف التي بعدها رغم استئناف المستخدم — كذب إشرافي
    if (c) {
      c.pauseRequested = false;
      if (c.resume) {
        c.resume();
        c.resume = null;
      }
    }
  }

  cancel(jobId: string): void {
    const c = this.controls.get(jobId);
    if (c) {
      c.cancelRequested = true;
      if (c.resume) {
        c.resume();
        c.resume = null;
      }
    }
  }

  skipStep(jobId: string, stepId: StepId): void {
    this.controls.get(jobId)?.skipSteps.add(stepId);
  }

  // ---- التنفيذ ----

  private async waitIfPaused(job: JobRecord, c: ControlState): Promise<void> {
    if (!c.pauseRequested) return;
    job.status = 'paused';
    this.deps.persist(job);
    this.deps.onEvent(job.id, 'job-paused', {});
    await new Promise<void>((resolve) => {
      c.resume = resolve;
    });
    job.status = 'running';
    this.deps.persist(job);
    this.deps.onEvent(job.id, 'job-resumed', {});
  }

  private ensureCancelled(c: ControlState): void {
    if (c.cancelRequested) {
      const err = new Error('CANCELLED');
      err.name = 'CancelledError';
      throw err;
    }
  }

  async run(plan: RunPlan, signal: AbortSignal): Promise<JobRecord> {
    const { job, stepDefs, pageIds, options } = plan;
    const c: ControlState = { pauseRequested: false, cancelRequested: false, skipSteps: new Set(), resume: null };
    this.controls.set(job.id, c);
    this.running.add(job.id);

    // V03-4/م-1 + V03-5/M1 (إصلاح موجة التدقيق 1): المقام الفعلي — الخطوة الصفحية
    // تُحسب بعدد صفحاتها والخطوة غير الصفحية (import/editing) وحدة واحدة (تهدف
    // [null]): التشغيلة النظيفة تبلغ 100% بلا تزوير (كانت تنتهي 15/16 و8/10)
    const activeSteps = stepDefs.filter((s) => !s.optional || this.optionalEnabled(s, options));
    const totalUnits = activeSteps.reduce(
      (acc, def) => acc + (PAGE_SCOPED_STEPS.includes(def.id) && pageIds.length > 0 ? pageIds.length : 1),
      0,
    );
    let doneUnits = 0;
    // STAGE 06 · PHASE 03 (FR-T6-001): سجل الصفحات الفاشلة داخل هذه التشغيلة —
    // الصفحة الفاشلة تُعزل (حدث السبب + تعليمها failed) وتُستبعد من الخطوات
    // اللاحقة، والتشغيل يستمر لبقية الصفحات (الصفحات السليمة لا تُمس)
    const failedPages = new Set<string>();
    const pageFailures: { pageId: string; step: StepId; error: string }[] = [];

    if (job.status !== 'paused' && job.status !== 'awaiting-user') {
      job.status = 'running';
      job.startedAt = new Date().toISOString();
    } else {
      job.status = 'running';
    }
    this.deps.persist(job); // الصف يجب أن يوجد قبل أي حدث (FK: job_events → jobs)
    if (!job.steps.length) {
      this.deps.onEvent(job.id, 'job-started', { pipeline: job.pipeline, pages: pageIds.length });
    }

    try {
      let started = plan.startAfter == null;
      for (const def of stepDefs) {
        if (!started) {
          if (def.id === plan.startAfter) started = true;
          continue;
        }
        // تخطٍّ مطلوب صراحة أو اختياري غير مفعّل
        if (c.skipSteps.has(def.id) || (def.optional && !this.optionalEnabled(def, options))) {
          this.stepState(job, def.id).status = 'skipped';
          this.deps.onEvent(job.id, 'step-skipped', { step: def.id });
          this.deps.persist(job);
          continue;
        }
        await this.waitIfPaused(job, c);
        this.ensureCancelled(c);

        const st = this.stepState(job, def.id);
        st.status = 'running';
        job.currentStep = def.id;
        this.deps.persist(job);
        this.deps.onEvent(job.id, 'step-started', { step: def.id });

        const targets = PAGE_SCOPED_STEPS.includes(def.id) && pageIds.length > 0 ? pageIds : [null];
        // FR-T6-001: كل صفحات الخطوة فشلت في خطوة سابقة ⇒ تخطٍّ موثّق (لا صفحة تعمل)
        const liveTargets = targets.filter((p) => p === null || !failedPages.has(p));
        if (targets.length > 0 && liveTargets.length === 0) {
          st.status = 'skipped';
          this.deps.onEvent(job.id, 'step-skipped', { step: def.id, reason: 'pages-failed-earlier' });
          this.deps.persist(job);
          continue;
        }
        let stepFailed = 0;
        let stepDone = 0;
        try {
          for (const pageId of liveTargets) {
            await this.waitIfPaused(job, c);
            this.ensureCancelled(c);
            if (signal.aborted) throw Object.assign(new Error('CANCELLED'), { name: 'CancelledError' });
            // STAGE 06 · PHASE 05 (FR-T6-015 · L2): بوابة التأكيد الصفحية قبل
            // التقاط الصفحة (الخطوات الصفحية حصراً — pageId غير معدوم)؛ بعد
            // البوابة يُعاد فحص الإشارة فوراً — إجهاض أثناء الانتظار يُلغي لا
            // يُكمل (لا صفحة تُعالج بعد إلغاء انتظر عبره المستخدم).
            // (W14-E/م2): خطاف البوابة **عقده الحل لا الرمي** — أي رمي منه
            // (بما فيه اسم AwaitingUser من مستقبل خارجي) يُعاد مصنّفاً
            // PageGateError فلا يفتح بوابة انتظار (فخ V03-1/م4 لا يعود من
            // هذا الباب) بل يفشل الخطوة/المهمة أمينة برسالة الصنف
            if (plan.pageGate && pageId !== null) {
              try {
                await plan.pageGate(pageId, signal);
              } catch (gateErr) {
                if (signal.aborted || (gateErr instanceof Error && gateErr.name === 'CancelledError')) throw gateErr;
                throw Object.assign(new Error(`PAGE_GATE_ERROR:${(gateErr as Error)?.message ?? String(gateErr)}`), {
                  name: 'PageGateError',
                });
              }
              if (signal.aborted) throw Object.assign(new Error('CANCELLED'), { name: 'CancelledError' });
            }
            job.currentPageId = pageId;
            this.deps.onEvent(job.id, 'page-started', { step: def.id, pageId });
            try {
              await this.deps.runStep({
                jobId: job.id,
                pageId,
                stepId: def.id,
                signal,
                setProvider: (p) => {
                  st.providerId = p;
                },
              });
            } catch (e) {
              // استثناءات التحكم قاتلة للمهمة كلها (الإلغاء)، وكذلك أخطاء
              // الخطوات غير الصفحية (pageId=null: import/editing). انتظار-المستخدم
              // الصفحي ليس منها — يُعزل أدناه (STAGE 06 · PHASE 04).
              // STAGE 06 · PHASE 04 (إغلاق فخ V03-1/م4 الموثق): AwaitingUser من
              // خطوة صفحية وسط صفحاتها لم يعد قاتلاً للمهمة — كان يُعامل كبوابة
              // الخطوة كلها فتتخطى بقية صفحاتها بعد الاستئناف (فخ مثبت: صفر راميات
              // في الشجرة لكن العقد يسمح به). الآن يُعزل كإخفاق صفحة موثّق (عقيدة
              // FR-T6-001: الصفحة وحدها تفشل بسببها والتشغيل يستمر) — بوابات
              // الخطوات التفاعلية تبقى حصراً للخطوات غير الصفحية (pageId=null)
              const ename = e instanceof Error ? e.name : undefined;
              const emsg = e instanceof Error ? e.message : String(e);
              if (pageId === null || ename === 'CancelledError' || signal.aborted) throw e;
              // STAGE 06 · PHASE 06 (FR-T6-016 · S6-O): رفض ميزانية الفصل شرط
              // تشغيلة لا عيب صفحة — التمييز مقيد بالثلاثية (صنف AiError + كود
              // AI_BUDGET_EXCEEDED + بادئة الرسالة) فلا يُزوَّر من نص جسم خطأ
              // مزود يبدأ بالبادئة نفسها (إصلاح مركزي 1 — W2-E/م1: جسم HTTP
              // الخام يدخل رسالة AiError عبر openaiCompat — أما الكود فتصنّفه
              // البوابة بنفسها ولا يُقلَّد). الصفحات الباقية لم تُحاول أصلاً
              // (الشبكة متوقفة عند الرفض — «السقف المشترك يتجمد») فلا تُعلَّم
              // failed ولا تُعزل صفحة-صفحة (كان كل تالٍ سيفشل بالسقف نفسه
              // ويكدّس أحداثاً بلا كلفة جديدة)؛ الرمي يبلغ حارس الخطوة فيصدر
              // الحكم المصنّف failed على المهمة كلها برسالة السقف نفسها
              // (شاهد التزييف المضاد: spoof-provider-prefix-still-isolates)
              if (
                e instanceof AiError &&
                e.code === 'AI_BUDGET_EXCEEDED' &&
                (emsg.startsWith('CHAPTER_BUDGET_EXHAUSTED:') || emsg.startsWith('CHAPTER_BUDGET_REQUIRED:'))
              ) {
                throw e;
              }
              // FR-T6-001: عزل إخفاق الصفحة — الصفحة K وحدها تفشل (سببها موثّق
              // في job_events عبر onPageFailed) والتشغيل يستمر لبقية الصفحات
              failedPages.add(pageId);
              pageFailures.push({ pageId, step: def.id, error: emsg });
              // (V03-5/m3 — توثيق دلالة): st.retries هنا عدّاد إخفاقات الصفحات
              // المعزولة داخل الخطوة (1 لكل صفحة فاشلة) — ليس إعادات محاولة:
              // إعادة المحاولة عقدُها تشغيلة جديدة (retry=re-run) والبوابة
              // تعيد داخلياً ضمن maxAttempts فقط
              st.retries++;
              stepFailed++;
              this.deps.onPageFailed?.(job.id, pageId, def.id, emsg);
              job.progress = { done: doneUnits, total: totalUnits };
              this.deps.persist(job);
              continue; // الصفحة التالية — لا موت للتشغيل
            }
            doneUnits++;
            stepDone++;
            job.progress = { done: doneUnits, total: totalUnits };
            this.deps.onEvent(job.id, 'page-done', { step: def.id, pageId }); // تفعيل النوع الساكن
            this.deps.onEvent(job.id, 'progress', { ...job.progress, step: def.id, pageId });
            this.deps.persist(job);
          }
          if (stepFailed > 0) {
            // حالة الخطوة صادقة: كل صفحاتها فشلت ⇒ failed؛ بعضها ⇒ done-with-failures
            st.status = stepDone > 0 ? 'done-with-failures' : 'failed';
            st.error = `${stepFailed}/${liveTargets.length} pages failed`; // (V03-1/م5) المقام الحي لا الأصلي
            this.deps.persist(job);
            if (stepDone === 0) {
              this.deps.onEvent(job.id, 'step-failed', { step: def.id, error: st.error, failedPages: stepFailed });
            } else {
              this.deps.onEvent(job.id, 'step-done', { step: def.id, failedPages: stepFailed });
            }
          } else {
            st.status = 'done';
            this.deps.onEvent(job.id, 'step-done', { step: def.id });
          }
        } catch (e: any) {
          // (W9-E/م1): الإلغاء يُفحص أولاً — AwaitingUser واصل بإشارة مجهضة
          // يُحسم إلغاءً لا بوابة انتظار (الزاوية القديمة كانت تفتح البوابة من
          // مصدر صفحي وتتخطى بقية الصفحات — بقايا الفخ ذاتها)
          if (e?.name === 'CancelledError' || signal.aborted) {
            st.status = 'skipped';
            job.status = 'cancelled';
            job.endedAt = new Date().toISOString();
            this.deps.persist(job);
            this.deps.onEvent(job.id, 'job-cancelled', { step: def.id });
            this.running.delete(job.id);
            return job;
          }
          if (e?.name === 'AwaitingUser') {
            // الخطوة التفاعلية غير الصفحية (editing في المسار اليدوي): بوابة انتظار
            // — resume يكمل تلقائياً. (فخ V03-1/م4 يُغلق بالفازة 04: الرمي الصفحي
            // من AwaitingUser يُعزل في حارس الصفحة أعلاه — هذا الفرع حصراً
            // لpageId=null؛ لا تخطي لبقية صفحات خطوة صفحية بعد اليوم)
            st.status = 'awaiting-user';
            job.status = 'awaiting-user';
            this.deps.persist(job);
            this.deps.onEvent(job.id, 'job-paused', { reason: 'awaiting-user', step: def.id });
            await new Promise<void>((resolve) => {
              c.resume = resolve;
            });
            job.status = 'running';
            st.status = 'done';
            this.deps.persist(job);
            this.deps.onEvent(job.id, 'job-resumed', { step: def.id });
            this.deps.onEvent(job.id, 'step-done', { step: def.id, after: 'user-editing' });
            continue; // الخطوة التفاعلية اعتُبرت منجزة بعد تحرير المستخدم (أو الإلغاء يلتقط بالدورة التالية)
          }
          st.status = 'failed';
          st.error = String(e?.message ?? e);
          st.retries++;
          job.status = 'failed';
          job.error = `${def.id}: ${st.error}`;
          job.endedAt = new Date().toISOString();
          this.deps.persist(job);
          this.deps.onEvent(job.id, 'step-failed', { step: def.id, error: st.error });
          this.deps.onEvent(job.id, 'job-failed', { step: def.id });
          this.running.delete(job.id);
          return job;
        }
      }
      // STAGE 06 · PHASE 03 (FR-T6-001): حكم النهاية الصادق — فشل جزئي مع نجاح
      // جزئي ⇒ completed-with-failures؛ صفر نجاح ⇒ failed؛ التقدّم الفعلي لا الكامل
      const targetedPages = pageIds.length;
      if (pageFailures.length > 0 && targetedPages > 0) {
        const first = pageFailures[0]!;
        const succeeded = targetedPages - failedPages.size;
        job.status = succeeded > 0 ? 'completed-with-failures' : 'failed';
        job.error = `${failedPages.size}/${targetedPages} pages failed (first: ${first.step}: ${first.error})`;
      } else {
        job.status = 'completed';
      }
      job.progress = { done: doneUnits, total: totalUnits };
      job.endedAt = new Date().toISOString();
      this.deps.persist(job);
      this.deps.onEvent(job.id, job.status === 'failed' ? 'job-failed' : 'job-completed', {
        failedPages: failedPages.size,
      });
      return job;
    } catch (e: any) {
      // إلغاء من أي نقطة (بما قبل بدء خطوة) يُوثق ولا يرفض الوعد أبداً
      if (e?.name === 'CancelledError' || signal.aborted) {
        job.status = 'cancelled';
        job.endedAt = new Date().toISOString();
        this.deps.persist(job);
        this.deps.onEvent(job.id, 'job-cancelled', { step: job.currentStep });
        return job;
      }
      throw e;
    } finally {
      this.running.delete(job.id);
      this.controls.delete(job.id);
    }
  }

  private optionalEnabled(def: StepDef, options: { runCleanup: boolean; runQc: boolean }): boolean {
    if (def.id === 'cleanup') return options.runCleanup;
    if (def.id === 'qc') return options.runQc;
    return true;
  }

  private stepState(job: JobRecord, id: StepId): StepState {
    let st = job.steps.find((s) => s.id === id);
    if (!st) {
      st = { id, status: 'pending', retries: 0, error: null, providerId: null };
      job.steps.push(st);
    }
    return st;
  }
}

/** بناء سجل مهمة جديد */
export function createJobRecord(
  partial: Pick<JobRecord, 'projectId' | 'chapterId' | 'pageIds' | 'pipeline' | 'mode'>,
): JobRecord {
  return {
    id: `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    ...partial,
    status: 'queued',
    steps: [],
    currentStep: null,
    currentPageId: null,
    progress: { done: 0, total: 0 },
    error: null,
    startedAt: null,
    endedAt: null,
  };
}

export { pipelineFor };
