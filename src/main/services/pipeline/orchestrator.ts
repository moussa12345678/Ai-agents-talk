// Orchestrator — تنفيذ المهام بتحكم كامل: إيقاف/استئناف/إلغاء/تخطٍّ/إعادة (PHASE 20)
import type { JobRecord, StepId, StepState } from '@shared/domain/types';
import { pipelineFor, PAGE_SCOPED_STEPS, type StepDef } from './definitions';

export interface RunPlan {
  job: JobRecord;
  stepDefs: StepDef[];
  pageIds: string[];
  options: { runCleanup: boolean; runQc: boolean };
  startAfter?: StepId | null; // استئناف بعد خطوة (interactive)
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
    if (c?.resume) {
      c.pauseRequested = false;
      c.resume();
      c.resume = null;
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

    const totalUnits = stepDefs.filter((s) => !s.optional || this.optionalEnabled(s, options)).length * Math.max(1, pageIds.length);
    let doneUnits = 0;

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
        try {
          for (const pageId of targets) {
            await this.waitIfPaused(job, c);
            this.ensureCancelled(c);
            if (signal.aborted) throw Object.assign(new Error('CANCELLED'), { name: 'CancelledError' });
            job.currentPageId = pageId;
            this.deps.onEvent(job.id, 'page-started', { step: def.id, pageId });
            await this.deps.runStep({
              jobId: job.id,
              pageId,
              stepId: def.id,
              signal,
              setProvider: (p) => {
                st.providerId = p;
              },
            });
            doneUnits++;
            job.progress = { done: doneUnits, total: totalUnits };
            this.deps.onEvent(job.id, 'progress', { ...job.progress, step: def.id, pageId });
            this.deps.persist(job);
          }
          st.status = 'done';
          this.deps.onEvent(job.id, 'step-done', { step: def.id });
        } catch (e: any) {
          if (e?.name === 'AwaitingUser') {
            // الخطوة التفاعلية (editing في المسار اليدوي): بوابة انتظار — resume يكمل تلقائياً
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
          if (e?.name === 'CancelledError' || signal.aborted) {
            st.status = 'skipped';
            job.status = 'cancelled';
            job.endedAt = new Date().toISOString();
            this.deps.persist(job);
            this.deps.onEvent(job.id, 'job-cancelled', { step: def.id });
            this.running.delete(job.id);
            return job;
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
      job.status = 'completed';
      job.progress = { done: totalUnits, total: totalUnits };
      job.endedAt = new Date().toISOString();
      this.deps.persist(job);
      this.deps.onEvent(job.id, 'job-completed', {});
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
