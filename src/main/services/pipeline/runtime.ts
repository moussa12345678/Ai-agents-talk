// PipelineRuntime — تنفيذ المسارين فوق Orchestrator بخطوات حقيقية (PHASE 20)
// لا يستورد electron — يُختبر مباشرة في Node، ويُستخدم من ipc.ts.
import type { Database as SqliteDB } from 'better-sqlite3';
import { inspectPageLocally } from './localInspect';
import { runBoundedCorrectLoop, CORRECT_LOOP_VERSION, type CorrectLoopReport } from './correctLoop';
import type { JobRecord, StepId, TextLanguage } from '@shared/domain/types';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
// P15 (C01-3أ · B01-7): عقد الإعدادات لعضو deps الاختياري (S08).
import type { AppSettings, PipelineRunRequest } from '@shared/contracts/ipc';
import { AiError } from '../ai/errors';
// STAGE 06 · PHASE 02 (FR-T6-005 · L14 · S5-002 · D9-ب): كل قراءة AI-bound عبر
// القارئ المحتوى الواحد — الرفض قبل البوابة (صفر شبكة/كلفة/صفوف استخدام عند الهروب).
import { readImageRefContained } from '../ai/containedImage';
// STAGE 06 (S6-X): احتواء originalPath في خطوة export الخاصة بالمسار الآلي — الطرف الثاني لسلسلة
// التسريب (PL3-067): المسار اليدوي محروس في ipc.ts عبر isPathInside، أما هذه الخطوة فقد كانت
// تقرأ originalPath كما هو من قاعدة بيانات مجدَّدة للتو. نفس الرمي بالضبط: ORIGINAL_PATH_UNSAFE:<pageId>.
import { isPathInside } from '../security/containment';
// PHASE 14 (S5-005): decideInpaint/DEFAULT_INPAINT_BUDGET خرجتا من مرحلة cleanup
// مع إطفاء كتابة work/clean — عقدهما الحي الآن decideInpaintBudget في engineDispatch خارج الأنبوب
// (حارس سقف التكلفة لم يُقتل: القبض ما زال في p23-085 عبر تلك الواجهة، ومسار
// الأنبوب الجديد يُبنى في الطور 16 فوق المراجعة الصريحة).
import { newId } from '../../db/database';
import type { AiGateway } from '../ai/gateway';
import type { ProjectService } from '../projects/projectService';
import type { ShapingService } from '../typesetting/shaping';
import { TextLayoutEngine } from '../typesetting/layout';
import { classifyRegionShape, MIN_READABLE_FONT_PX, validatePolygon } from '@shared/typesetting/bubbleShape';
// PHASE 14 (S13 · C03 §4 · E01): إدراك كومة التأثيرات في اشتقاق الرباعية —
// effectAwareQuad (حشية التأثير + التناظر المضاد T⁻¹ قبل inscribed) + بوابة العقد.
// effectAwareProfile (P20) + الحشية الخام mergePad/effectPadOf — مسار widthAtY
// (ADR-0022): الشكل بياناتً في shapeProfile والحشية user⊕effect؛ الحشية الرباعية
// inscribed تبقى مسار بلا-شكل حصراً (توافقية رجعية بالبت).
import { effectAwareProfile, effectPadOf, mergePad } from '@shared/typesetting/effectPad';
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
import type { TextEffectStack } from '@shared/editor/ballon';
import { FontRegistry } from '../typesetting/fontRegistry';
import { deriveDetectionPolygon } from '../editor/maskOps';
// P15 (C01-11 · B07): خريطة language→script الموحدة — توحيد السطرين المتطابقين (DRY — B05-خطر-5).
import { scriptOf } from '@shared/domain/script';
// P15 (C01-9 · B04-أ): اشتقاق علم تحويل الأرقام (قبل/بعد بالوحدة النقية) — لا WASM.
import { applyDigitPolicy, digitSystemCounts, type DigitPolicy } from '@shared/domain/digits';
// P18-R1 (wave-2 · D1/D5): الحلّال الموحد لصندوق النص (استيراد فقط — typesetting
// مجمد) + بوابة توازن العوازل الاستشارية من domain/isolates.
import { resolveTextBox } from '../typesetting/computeTextLayout';
import { isolateBalance } from '@shared/domain/isolates';
// P15 (F03-2/G04): fontTried يحمل مسارات مطلقة متغيرة بالآلة — basename للعرض.
import { basename } from 'node:path';
import { ExportService } from '../export/exportService';
import { createJobRecord, Orchestrator } from './orchestrator';
import { pipelineFor } from './definitions';

export class AwaitingUserError extends Error {
  name = 'AwaitingUser';
}

export interface PipelineRuntimeDeps {
  projects: ProjectService;
  gateway: AiGateway;
  /** S4-016 (إغلاق PHASE 09): قابل للتأخير — يُحقن من ipc عبر ensureShaper
   *  قبل أي تشغيل (لم يعد null-as-any يكذب على النظام النوعي). */
  shaper: ShapingService | null;
  /** PHASE 10 (S4-003): سجل الخطوط — حل fontFamily من طرف إلى طرف */
  fontRegistry?: FontRegistry;
  /** P15 (C01-3 · B01-7): قارئ إعدادات اختياري — سياسة الأرقام عند ختم الإنشاء
   *  حصراً (المحرك يبقى أعمى عن AppSettings — نقاء ADR-0016). اختياري النوع كي
   *  لا تتطلب الاختبارات المباشرة للأنبوب قاعدة إعدادات (نمط fontRegistry القائم). */
  settings?: { get(): AppSettings };
  fontsDir: string;
  onEvent?: (job: JobRecord, kind: string, data: Record<string, unknown>) => void;
  persistEvent?: (projectId: string, jobId: string, kind: string, data: Record<string, unknown>) => void;
}

interface RunningJob {
  orchestrator: Orchestrator;
  signal: AbortController;
  job: JobRecord;
  lastStep: StepId | null;
}

/** STAGE 06 · PHASE 04 (FR-T6-003/004 · S6-A/S6-I): خطافات التشغيل الحي —
 * * قناة الإشراف للوكيل فوق نفس الناقل (لا IPC): onJobId يُستدعى فور إنشاء
 *   سجل المهمة وقبل أي خطوة (jobId مكشوف عند البدء — السابقة: currentJobId
 *   كان لا يُملأ إلا بعد اكتمال run فماتت stop/pause/resume طوال التشغيل)؛
 * * onEvent يستلم دفق أحداث المنسق الحية فور صدورها (بما فيها page-failed
 *   عبر معالج العزل أدناه) لاستهلاك وكيلي حي — chapterProgress الوكيلي
 *   مشتق منها (job-started للمقام وprogress@export للبسط).
 * كلاهما اختياري وأفضل-جهد: خطاف يرمي لا يقتل المهمة أبداً (عقيدة الأحداث
 * نفسها — runtime onEvent: «حدث مفقود لا يوقف مساراً»).
 * STAGE 06 · PHASE 05 (FR-T6-015 · L2): onPageGate — بوابة تأكيد-لصفحة داخل
 * مسار الأنبوب: يستدعيها المنسق قبل معالجة كل صفحة (في كل خطوة صفحية)
 * وتنتظر رضا بشرياً؛ على عكس الخطافين أعلاه هذه **حاجبة بالقصد** (صمت
 * المستخدم = توقف الجولة عند حد الصفحة) — عقيدة البوابة عكس عقيدة
 * الأحداث، وتمريرها اختياري: غيابها (كل المستويات غير L2) = صفر أثر. */
export interface PipelineRunHooks {
  onJobId?: (jobId: string) => void;
  onEvent?: (kind: string, data: Record<string, unknown>) => void;
  onPageGate?: (pageId: string, signal: AbortSignal) => Promise<void>;
}

export class PipelineRuntime {
  private jobs = new Map<string, RunningJob>();
  /** آخر مهمة أُنشئت — يتيح التحكم قبل اكتمال الوعد */
  lastJobId: string | null = null;

  constructor(private deps: PipelineRuntimeDeps) {}

  /** S4-016 (إغلاق PHASE 09): حقن المشكّل المشترك — بدل كتابة deps الخاصة من ipc.
   *  PHASE 10: والتسجيل معه (حل fontFamily في خطوة التنضيد). */
  setShaper(shaper: ShapingService, fontRegistry?: FontRegistry): void {
    this.deps.shaper = shaper;
    if (fontRegistry) this.deps.fontRegistry = fontRegistry;
  }

  listJobs(projectId: string): JobRecord[] {
    return this.deps.projects.listJobs(projectId);
  }

  /**
   * STAGE 06 · PHASE 10 (FR-T6-008/009): تشغيلة + حلقة التصحيح المحدودة فوق
   * نتائج المفتش المحلي — «الفحص يستهلك النتيجة»: run ثم runBoundedCorrectLoop
   * (سقف L1 لكل صفحة/فئة عبر عدّاد الطابور المثابر؛ الفئات المعلنة needs-cloud
   * تُدرج بعائلتها فوراً بلا مهام محلية). لا تغيير لسلوك run نفسه إطلاقاً —
   * مسار الاستهلاك الصريح هذا فوق الأنبوب القائم (الوكيل/IPC يتبنانه لاحقاً
   * ببوابة مستوى دون كسر كعب واحد قائم — موثق بالدفتر).
   */
  async runWithCorrectLoop(
    req: PipelineRunRequest,
    hooks?: PipelineRunHooks,
  ): Promise<{ job: JobRecord; loop: CorrectLoopReport }> {
    const job = await this.run(req, hooks);
    const ok = job.status === 'completed' || job.status === 'completed-with-failures';
    if (!ok || req.options?.runQc !== true) {
      // L4: بلا فحص ⇒ لا إثبات — الصفحات غير مثبتة (unprovable) لا «نظيفة»
      return {
        job,
        loop: {
          version: CORRECT_LOOP_VERSION,
          results: [],
          queueEnqueued: 0,
          inspectedPages: job.pageIds.length,
          unprovablePages: job.pageIds.length,
        },
      };
    }
    const loop = await runBoundedCorrectLoop(
      { runTask: (r) => this.run(r), projects: this.deps.projects },
      { projectId: req.projectId, chapterId: req.chapterId, inspectJob: job },
    );
    return { job, loop };
  }

  async run(req: PipelineRunRequest, hooks?: PipelineRunHooks): Promise<JobRecord> {
    const { projects } = this.deps;

    // 0) STAGE 06 · PHASE 04 (FR-T6-006 · S6-E): طلب cleanup يُرفض مصنَّفاً قبل
    // أي كلفة AI — كتابة work/clean مطفأة بإطفاء P14/S5-005، فأي تشغيلة تطلبه
    // كانت تدفع خطوات الترجمة كاملة ثم تنهار منتصفاً عند CLEANUP_WRITE_EXTINGUISHED
    // (فشل بعد الدفع). الرفض هنا يسبق إنشاء السجل ونداء البوابة معاً: صفر شبكة،
    // صفر صفوف استخدام، صفر مهام. سابقة التصنيف المبكر: رفض MODE_A_NO_AI
    // في الفقرة التالية مباشرة.
    // خطوة cleanup نفسها تبقى حارساً داخلياً (دفاع في العمق) لأي مسار مستقبلي
    // يبلغها خارج options.runCleanup — عقد رميها لم يُمس.
    if (req.options?.runCleanup) {
      throw new AiError(
        'AI_PROVIDER_ERROR',
        'CLEANUP_WRITE_EXTINGUISHED:pre-refused:S5-005-phase14 (FR-T6-006: rejected before any AI cost)',
        false,
      );
    }

    // 1) فرض الوضع: مسار الترجمة ممنوع في نطاق mode=A (قاعدة §2-الترجمة غير إجبارية + §8-7)
    const meta = projects.getMeta(req.projectId);
    if (!meta) throw new AiError('AI_PROVIDER_ERROR', 'PROJECT_NOT_FOUND', false);
    const mode = meta.mode;
    if (req.pipeline === 'translation' && mode === 'editing') {
      throw new AiError('MODE_A_NO_AI', 'editing-only project cannot run translation pipeline', false);
    }

    // 2) الصفحات المستهدفة
    const { db } = projects.openProject(req.projectId);
    let pageIds: string[];
    let skippedExported = 0;
    // STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): نطاق ميزانية الفصل الذي
    // يُمرَّر لكل نداءات بوابة هذه التشغيلة — البوابة تُجمِّع السقف الفصلي عبر
    // كل runIds الفصل (job:* + agent:*) بتقديرات pending وترفض fail-closed
    let budgetScope: string | undefined;
    try {
      if (req.pageIds && req.pageIds.length > 0) {
        // V03-1/م1 (إصلاح موجة التدقيق 1): إزالة التكرار — المكررات كانت تكسر
        // صيغة حكم النهاية (صفر نجاح يعلن completed-with-failures) وتحاول
        // الصفحة نفسها مرتين داخل الخطوة (مخالفة روح L1)
        pageIds = [...new Set(req.pageIds)];
      } else {
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): لا احتياط chapters[0] أبداً —
        // كان الفصل الغائب يُخمَّن بأول فصل بترتيب sort_order فتُعالَج فصول
        // خاطئة ويُكتب فوق محتواها في المشاريع متعددة الفصول. الفعل الحر
        // الآن: فصل صريح من الطلب، أو استهداف صفحات صريح — وإلا رفض مصنَّف
        // قبل أي كلفة (سابقة NO_PAGES/NO_CHAPTER التصنيفية نفسها).
        const chapterId = req.chapterId;
        if (!chapterId) throw new AiError('AI_PROVIDER_ERROR', 'CHAPTER_TARGET_REQUIRED:explicit chapterId or pageIds required (no chapters[0] guessing)', false);
        const pages = projects.listPages(db, chapterId);
        if (pages.length === 0) throw new AiError('AI_PROVIDER_ERROR', 'NO_PAGES', false);
        // STAGE 06 · PHASE 03 (FR-T6-002): الاستئناف يتخطى الصفحات المكتملة — نطاق
        // الفصل كله فقط؛ الاستهداف الصريح بpageIds يعالج دائماً ولو كانت مصدّرة
        // (pages.status تُكتب عند export — لا منطق يستهلكها قبل هذه الفازة؛ الآن أساس التخطي).
        // حصر التخطي بمسار translation عمد: أنبوب editing إعادة-معالجة بطبيعته
        // (خطواته محلية صرفة — لا مصدّر مكتمل هناك تُخشى تكرار كلفته)
        const pending =
          req.pipeline === 'translation' ? pages.filter((p) => p.status !== 'exported') : pages;
        skippedExported = pages.length - pending.length;
        pageIds = pending.map((p) => p.id);
      }
      // STAGE 06 · PHASE 06 (FR-T6-016): حل النطاق الفصلي — فصل صريح من
      // الطلب، أو الفصل الموحّد للصفحات المستهدفة صراحة (استهداف صفحات من
      // فصول مختلفة/يتيمة = بلا نطاق فصلي — سلوك runId المفرد موثقاً هنا؛
      // لا تخمين أبداً — عقيدة S6-C نفسها). الاستئناف داخل الجلسة نفسها
      // يستأنف العدّاد الفصلي الحي (عدادات البوابة عمرها عمر العملية).
      if (req.chapterId) {
        budgetScope = `chapter:${req.chapterId}`;
      } else if (pageIds.length > 0) {
        const chapters = new Set<string>();
        for (const pid of pageIds) {
          const row = db
            .prepare(`SELECT chapter_id FROM pages WHERE id = ?`)
            .get(pid) as { chapter_id: string | null } | undefined;
          if (row?.chapter_id) chapters.add(row.chapter_id);
        }
        if (chapters.size === 1) budgetScope = `chapter:${chapters.values().next().value}`;
      }
    } finally {
      db.close();
    }

    // 3) بناء المهمة والمنسق
    const job = createJobRecord({
      projectId: req.projectId,
      chapterId: req.chapterId,
      pageIds,
      pipeline: req.pipeline,
      mode,
    });
    const persist = (j: JobRecord) => {
      const { db: pdb } = projects.openProject(j.projectId);
      try {
        projects.upsertJob(pdb, j);
      } finally {
        pdb.close();
      }
      this.deps.onEvent?.(j, 'progress', { ...j.progress, status: j.status, step: j.currentStep });
    };
    const onEvent = (jobId: string, kind: string, data: Record<string, unknown>) => {
      // الحدث لا يجوز أن يكسر سير المهمة أبداً (سجل أفضل جهد)
      try {
        const { db: pdb } = projects.openProject(req.projectId);
        try {
          projects.addJobEvent(pdb, jobId, kind, data);
        } finally {
          pdb.close();
        }
      } catch {
        /* حدث مفقود لا يوقف مساراً */
      }
      this.deps.persistEvent?.(req.projectId, jobId, kind, data);
      this.deps.onEvent?.(job, kind, data);
      // STAGE 06 · PHASE 04 (FR-T6-003/004): بث الحدث للوكيل المستمع — نفس
      // عقيدة أفضل-جهد أعلاه: خطاف يرمي لا يقتل المهمة (الوكيل يستهلك أحداث
      // job-started/progress لبناء chapterProgress الحي وcurrentJobId)
      try {
        hooks?.onEvent?.(kind, data);
      } catch {
        /* خطاف مكسور لا يوقف مساراً */
      }
    };

    const orchestrator = new Orchestrator({
      runStep: async (ctx) => {
        // STAGE 06 · PHASE 06 (FR-T6-016): النطاق الفصلي يعبر مع الخطوة —
        // كل نداء بوابة في executeStep يستقبله من هنا
        await this.executeStep(ctx, req, budgetScope);
      },
      onEvent,
      persist,
      // STAGE 06 · PHASE 03 (FR-T6-001): حدث page-failed + تعليم الصفحة failed
      // في معاملة واحدة (ProjectService.markPageFailed) + إبلاغ مستمع onEvent
      onPageFailed: (jobId, pageId, step, error) => {
        const { db: pdb } = projects.openProject(req.projectId);
        try {
          projects.markPageFailed(pdb, jobId, pageId, step, error);
        } finally {
          pdb.close();
        }
        this.deps.onEvent?.(job, 'page-failed', { step, pageId, error });
        // STAGE 06 · PHASE 04 (W9-A/م9): عزل الصفحة يبلغ الخطاف الحي أيضاً —
        // دفق onEvent يعد بأنه دفق المنسق الحي، وعزل الصفحة حدث حي منه
        try {
          hooks?.onEvent?.('page-failed', { step, pageId, error });
        } catch {
          /* خطاف مكسور لا يوقف مساراً */
        }
      },
    });

    const signal = new AbortController();
    this.jobs.set(job.id, { orchestrator, signal, job, lastStep: null });
    this.lastJobId = job.id;
    // STAGE 06 · PHASE 04 (FR-T6-003 · S6-A): jobId مكشوف عند البدء — قبل أي
    // خطوة وقبل أي انتظار؛ المستمع (الوكيل) يعيّن currentJobId لحظياً فتصبح
    // stop/pause/resume فاعلة طوال التشغيل لا بعد الاكتمال فقط. أفضل-جهد:
    // مستمع يرمي لا يمنع انطلاق المهمة (نفس عقيدة الأحداث أعلاه)
    try {
      hooks?.onJobId?.(job.id);
    } catch {
      /* خطاف مكسور لا يوقف مساراً */
    }

    // STAGE 06 · PHASE 03 (FR-T6-002): توثيق التخطي قبل أي معالجة — الصف موجود
    // أولاً (FK: job_events → jobs)؛ والتقدّم يظل صادقاً (السكون لا يُحتسب إنجازاً)
    if (skippedExported > 0 || pageIds.length === 0) {
      persist(job);
    }
    if (skippedExported > 0) {
      onEvent(job.id, 'warn', { reason: 'resume-skipped-exported', skipped: skippedExported });
    }
    // FR-T6-002: فصل مصدّر بالكامل ⇒ مهمة no-op مكتملة بأمان (لا PAGE_REQUIRED
    // زائف من خطوات صفحية بلا أهداف) — السلوك موثّق بالحدث لا صامت
    if (pageIds.length === 0) {
      job.status = 'completed';
      job.progress = { done: 0, total: 0 };
      job.startedAt = new Date().toISOString(); // (V03-5/t1) اكتمال بلا بدء وقت مضبوط = سجل مبتور
      job.endedAt = new Date().toISOString();
      persist(job);
      onEvent(job.id, 'job-started', { pipeline: job.pipeline, pages: 0 });
      onEvent(job.id, 'job-completed', { reason: 'all-pages-already-exported' });
      this.jobs.delete(job.id);
      return job;
    }

    const stepDefs = pipelineFor(req.pipeline);
    const finished = await orchestrator.run(
      // STAGE 06 · PHASE 05 (FR-T6-015 · L2): البوابة الصفحية تعبر مع الخطة
      // — حاضرة حصراً حين يمررها الوكيل (مستوى L2)؛ غيابها لا يمس أي مسار
      // قائم (خطاف اختياري لا يُستدعى أصلاً)
      { job, stepDefs, pageIds, options: req.options, pageGate: hooks?.onPageGate },
      signal.signal,
    );
    if (finished.status !== 'awaiting-user') this.jobs.delete(job.id);
    return finished;
  }

  async control(jobId: string, action: 'pause' | 'resume' | 'cancel' | 'retry-step' | 'skip-step' | 're-run', stepId?: string): Promise<JobRecord> {
    const entry = this.jobs.get(jobId);
    if (!entry) {
      const rec = this.findJobRecord(jobId);
      if (!rec) throw new Error(`JOB_NOT_FOUND:${jobId}`);
      return rec;
    }
    const { orchestrator, signal } = entry;
    switch (action) {
      case 'pause':
        orchestrator.pause(jobId);
        break;
      case 'resume':
        await orchestrator.resume(jobId);
        break;
      case 'cancel':
        orchestrator.cancel(jobId);
        signal.abort();
        break;
      case 'skip-step':
        if (stepId) orchestrator.skipStep(jobId, stepId as StepId);
        break;
      case 'retry-step':
      case 're-run':
        break; // إعادة الخطوة تتم بتشغيل مهمة جديدة (JobRecord جديد يوثق المحاولة)
    }
    return entry.job;
  }

  private findJobRecord(jobId: string): JobRecord | null {
    for (const p of this.deps.projects.listProjects()) {
      const found = this.deps.projects.listJobs(p.id).find((j) => j.id === jobId);
      if (found) return found;
    }
    return null;
  }

  // ---- الخطوات الفعلية ----

  private async executeStep(
    ctx: { jobId: string; pageId: string | null; stepId: StepId; signal: import('node:events').EventEmitter | AbortSignal; setProvider: (p: string) => void },
    req: PipelineRunRequest,
    // STAGE 06 · PHASE 06 (FR-T6-016): نطاق ميزانية الفصل — undefined = نداءات
    // بلا قانون فصلي (سلوك runId المفرد السابق حرفياً)
    budgetScope?: string,
  ): Promise<void> {
    const { projects, gateway, shaper, fontsDir } = this.deps;
    const projectId = req.projectId;
    const step = ctx.stepId;
    const runId = `job:${ctx.jobId}`;

    const withDb = async <T>(fn: (db: SqliteDB, pageId: string) => Promise<T> | T): Promise<T> => {
      if (!ctx.pageId) throw new Error('PAGE_REQUIRED');
      const { db } = projects.openProject(req.projectId);
      try {
        // (W4-F/m-1): صفحة محذوفة/غريبة أثناء التشغيل — خطأ مصنَّف واحد عند البوابة
        // المشتركة بدل TypeError خام من الخطوة الأولى اللاحقة (كان detection ينجح
        // صامتاً ثم ocr ينهار برسالة غير قابلة للتصنيف)
        if (!projects.getPageById(db, ctx.pageId)) {
          throw new AiError('AI_PROVIDER_ERROR', `PAGE_NOT_FOUND:${ctx.pageId}`, false);
        }
        return await fn(db, ctx.pageId);
      } finally {
        db.close();
      }
    };

    switch (step) {
      case 'import': {
        // الصفحات موجودة مسبقاً (استيراد واجهة) — الخطوة تحقق وجودها فقط
        if (ctx.pageId) return; // تُنفذ لكل صفحة: لا شيء إضافي
        return;
      }
      case 'editing': {
        // P20/PL3-025 (إصلاح حرج): كانت هذه الخطوة ترمي AwaitingUserError دائماً (autonomy='manual'
        // مثبتة) فتوقف البَيبلاين للأبد في انتظار control('resume') لا تصل أبداً من الواجهة
        // (pipelineControl لا يُستدعى و jobId غير مرئي إلا بعد اكتمال run).
        // الإصلاح الجراحي: الخطوة تكتمل — المستخدم يحرر عبر المحرر ويحفظ بشكل طبيعي.
        // (بوابة المراجعة resume/stop الفعلية = تصميم الطبقة 3 عند توفر UI لها)
        return;
      }
      case 'detection': {
        // STAGE 06 · PHASE 02 (FR-T6-005 · L14): جذر المشروع من مصدر الحقيقة الوحيد
        // (getMeta().dirPath — نمط ipc.ts projectDirOf) للقارئ المحتوى أدناه.
        const projectRoot = projects.getMeta(req.projectId)?.dirPath;
        // (سابقتا الشكل: نداء run القديم بلا معرف ومعالج ipc Error بمعرف — هنا مضموم للرسالة
        // تشخيصاً مع بقاء AiError غير القابل لإعادة المحاولة — تحكيم V02-6/م1)
        if (!projectRoot) throw new AiError('AI_PROVIDER_ERROR', `PROJECT_NOT_FOUND:${req.projectId}`, false);
        await withDb(async (_db, pageId) => {
          const page = this.deps.projects.getPageById(_db, pageId);
          if (page?.mode === 'editing') return; // إيقاف ترجمة صفحة منفردة (Mode A صفحة)
          if (!page) return;
          const result = await gateway.call('detection', { image: await readImageRefContained(projectRoot, { path: page.originalPath }) }, { runId, signal: ctx.signal as AbortSignal, budgetScope });
          ctx.setProvider(result.providerId);
          const { db } = projects.openProject(req.projectId);
          try {
            // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال، W17-B/م3):
            // إعادة الكشف لا تدهس المقفل القائم (حارس المضلع في upsertRegion
            // يحمي polygon وحده — type/bbox/confidence كانت تُستبدل فوق
            // القفل)؛ الصف المقفل يُتخطى بالكامل — مرآة حلقة الوكيل
            const existingLocked = new Set(
              (db.prepare(`SELECT id FROM regions WHERE page_id = ? AND locked = 1`).all(pageId) as { id: string }[]).map((x) => x.id),
            );
            for (const r of result.regions) {
              if (existingLocked.has(`${pageId}:${r.id}`)) continue;
              // P20/PL3-166: العقد = نسب مئوية 0-100 — التحويل إلى بكسل مرة واحدة هنا
              // (كان mock يرسل بكسل و openaiCompat نسباً — فساد هندسي بمزود حقيقي)
              const bbox = {
                x: Math.round((r.bbox.x / 100) * page.width),
                y: Math.round((r.bbox.y / 100) * page.height),
                w: Math.round((r.bbox.w / 100) * page.width),
                h: Math.round((r.bbox.h / 100) * page.height),
              };
              projects.upsertRegion(db, {
                id: `${pageId}:${r.id}`,
                pageId,
                type: r.type,
                bbox,
                // PHASE 13 (D05/E04): مضلع اصطناعي 24 رأساً حول bbox ببكسل
                // الصفحة — مصدر هندسة inscribed لاحقاً (كان null-write يهدر
                // العمود منذ البداية — S4-007). إعادة الكشف تعلو بCASE-2
                // والقفل صامد بCASE-1.
                polygon: deriveDetectionPolygon(bbox),
                // بيانات النص المصدر يابانية عادة — الاتجاه للسكربت الأصلي لا للترجمة
                direction: r.language === 'ar' ? 'rtl' : 'ltr',
                // P15 (C01-11): scriptOf النقية — تصحح السماح المقلوب (mixed/unknown كانت تسقط cjk).
                script: scriptOf(r.language),
                orientation: r.orientation,
                language: r.language,
                bubbleId: null,
                confidence: r.confidence,
                locked: false,
                editStatus: 'new',
                procStatus: 'pending',
              });
            }
          } finally {
            db.close();
          }
        });
        return;
      }
      case 'ocr': {
        // STAGE 06 · PHASE 02 (FR-T6-005 · L14): نفس القارئ المحتوى لمسار OCR
        const projectRoot = projects.getMeta(req.projectId)?.dirPath;
        if (!projectRoot) throw new AiError('AI_PROVIDER_ERROR', `PROJECT_NOT_FOUND:${req.projectId}`, false);
        await withDb(async (db, pageId) => {
          const page = projects.getPageById(db, pageId)!;
          if (page.mode === 'editing') return; // Mode A صفحة: لا OCR
          const regions = projects.getRegions(db, pageId);
          if (regions.length === 0) return;
          // STAGE 06 · PHASE 03 (FR-T6-002 · S6-H): idempotent — المنطقة ذات OCR
          // قائم لا تُعاد (صفر ازدواج صفوف وصفر كلفة عند الاستئناف بعد الانهيار)
          // STAGE 06 · PHASE 05 (الأقفال، W17-B/م4): المقفلة تُستثنى كذلك — مرآة
          // الخطوتين الشقيقتين (الترجمة/التنظيف)؛ كان الـOCR يدخل نتائجه فوق
          // المناطق المقفلة ويرقع proc_status لصفوفها
          const todo = regions.filter(
            (r) => !r.locked && !db.prepare(`SELECT 1 FROM ocr_results WHERE region_id = ? LIMIT 1`).get(r.id),
          );
          // (W18-B/م1) هوية المطلوب حصراً — نتائج المزود تُقارن بها أدناه
          const todoIds = new Set(todo.map((r) => r.id));
          if (todo.length === 0) return;
          const result = await gateway.call(
            'ocr',
            {
              image: await readImageRefContained(projectRoot, { path: page.originalPath }),
              regions: todo.map((r) => ({ id: r.id, bbox: r.bbox, language: r.language })),
            },
            { runId, signal: ctx.signal as AbortSignal, budgetScope },
          );
          ctx.setProvider(result.providerId);
          // STAGE 06 · PHASE 03 تحصين (S6-AA — سباق التزامني، صاده مدقق V03-2/م1
          // للخط الموازي وأُغلق هنا فوق الرأس الهابط): الفلتر أعلاه يسبق نداء
          // البوابة بزمن شبكة كامل — مهمتان حيتان على نفس الصفحات تجتازان
          // الفحص معاً ثم تلتزمان معاً فيضاعفان الصفوف (ازدواج كتل نص لاحقاً).
          // الإدراج المشروط بعبارة واحدة ذرّية (تقييم+إدراج في لقطة واحدة)
          // يجعل السباق تخطياً لا ازدواجاً — الثانية ترى التزام الأولى فتمتنع.
          // الفحص المسبق يبقى كتحسين كلفة (صفر نداء للعمل المنجز) لا كضمان تفرد.
          for (const item of result.items) {
            // (W18-B/م1 — تحصين المهلوس): الفلتر أعلاه يحرس ما طلبناه؛ هذا
            // يحرس ما أعاده المزود — معرف منطقة لم يكن في todo (مقفل ابتُعد
            // عن الطلب أو أجنبي عن الصفحة) لا يُدخل نتيجة فوقه مهما قال الرد
            if (!todoIds.has(item.regionId)) continue;
            // تحكيم 03-4 (W7-B/م4): التحديث فقط عند إدراج فعلي — الخاسر في السباق
            // (إدراج مكبوت) لا يدين حالة المنطقة رجوعاً بعدما ربحتها المهمة
            // الأسرع (ocr→translated مسجلاً). نافذة القتل بين إدراج وتحديث فعل
            // واحد تبقى كما في كود الهبوط (بقايا ج الموثقة في صف S6-AA).
            const inserted = db.prepare(
              `INSERT INTO ocr_results (id, region_id, source_text, language, confidence, provider_id, created_at)
               SELECT ?, ?, ?, ?, ?, ?, ?
               WHERE NOT EXISTS (SELECT 1 FROM ocr_results WHERE region_id = ?)`,
            ).run(
              // P23/PL3-120: معرفات زمنية صرفة كانت تتصادم بين الصفحات في نفس الملّي —
              // الآن newId (زمن + لاحقة عشوائية) — برهان الساعة المجمّدة P21-10
              newId('ocr'),
              item.regionId,
              item.sourceText,
              item.language,
              item.confidence,
              result.providerId,
              new Date().toISOString(),
              item.regionId,
            );
            if (inserted.changes > 0) {
              db.prepare(`UPDATE regions SET proc_status = 'ocr' WHERE id = ?`).run(item.regionId);
            }
          }
        });
        return;
      }
      case 'context': {
        await withDb(async (db, pageId) => {
          // STAGE 06 · PHASE 21 (S6-G إغلاق): سياق الفصل حصراً — قراءة OCR عبر
          // JOIN regions→pages محصورة بفصل صفحة الخطوة الجارية؛ لا تسريب
          // لنصوص فصول أخرى، والترتيب rowid حتمي (لا created_at قابل للتساوي).
          const texts = (db
            .prepare(
              `SELECT o.source_text FROM ocr_results o
               JOIN regions rg ON rg.id = o.region_id
               JOIN pages pg ON pg.id = rg.page_id
               WHERE pg.chapter_id = (SELECT chapter_id FROM pages WHERE id = ?)
               ORDER BY o.rowid`,
            )
            .all(pageId) as any[]).map((r) => r.source_text);
          if (texts.length === 0) return;
          const result = await gateway.call('context', { chapterTexts: texts.map((t, i) => ({ pageId: `p${i}`, text: t })) }, { runId, signal: ctx.signal as AbortSignal, budgetScope });
          ctx.setProvider(result.providerId);
          // STAGE 06 · PHASE 03 (FR-T6-002): idempotent — معرف حتمي لكل صفحة:
          // إعادة التشغيل تستبدل صف السياق لا أن تضاعفه. PHASE 21 (S6-G):
          // chapter_id صريح في الإدراج ليكون الاحتياطي في translation
          // محصوراً بالفصل نفسه أيضاً.
          db.prepare(
            `INSERT INTO story_context (id, chapter_id, summary, keywords, created_at) VALUES (?, (SELECT chapter_id FROM pages WHERE id = ?), ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET summary=excluded.summary, keywords=excluded.keywords, chapter_id=excluded.chapter_id, created_at=excluded.created_at`,
          ).run(
            `ctx:${pageId}`,
            pageId,
            result.summary,
            JSON.stringify(result.keywords),
            new Date().toISOString(),
          );
        });
        return;
      }
      case 'translation': {
        await withDb(async (db, pageId) => {
          const pageRow = projects.getPageById(db, pageId)!;
          if (pageRow.mode === 'editing') return; // Mode A صفحة: لا ترجمة
          const regions = projects.getRegions(db, pageId).filter((r) => !r.locked);
          const items: { regionId: string; source: string }[] = [];
          for (const r of regions) {
            const ocr = db
              .prepare(`SELECT * FROM ocr_results WHERE region_id = ? ORDER BY created_at DESC LIMIT 1`)
              .get(r.id) as any;
            if (ocr) items.push({ regionId: r.id, source: ocr.source_text });
          }
          if (items.length === 0) return;
          // STAGE 06 · PHASE 03 (FR-T6-002 · S6-H): idempotent — منطقة لها ترجمة
          // قائمة (draft/approved) لا تُعاد؛ المرفوضة تُعاد ترجمتها (قرار مراجعة
          // صريح لا ازدواجاً). الاستئناف يكمّل الصفحات الناقصة حصراً
          const pending = items.filter(
            (it) =>
              !db
                .prepare(`SELECT 1 FROM translations WHERE region_id = ? AND status IN ('draft','approved') LIMIT 1`)
                .get(it.regionId),
          );
          if (pending.length === 0) return;
          const glossary = (db.prepare(`SELECT source, target_ar FROM glossary`).all() as any[]).map((g) => ({ source: g.source, targetAr: g.target_ar }));
          // STAGE 06 · PHASE 21 (S6-G إغلاق): قراءة سياق صفحة الخطوة نفسها
          // (`ctx:<pageId>`) حصراً بدل أحدث صف عام عابر للفصول؛
          // الاحتياطي (خطوة context لم تنجز لهذه الصفحة) محصور بالفصل
          // نفسه عبر chapter_id الصريح — لا تلوث عابر للفصول إطلاقاً.
          const ctxRow = (db.prepare(`SELECT summary FROM story_context WHERE id = ? LIMIT 1`).get(`ctx:${pageId}`)
            ?? db.prepare(
              `SELECT s.summary FROM story_context s
               WHERE s.chapter_id = (SELECT chapter_id FROM pages WHERE id = ?)
               ORDER BY s.created_at DESC LIMIT 1`,
            ).get(pageId)) as any;
          // STAGE 06 (S6-L): لغة المصدر كانت مثبتة على 'ja' مع تجاهل إعداد
          // المشروع sourceLang. الآن تُقرأ من ProjectMeta عبر getMeta — أي
          // لغة مُعلنة صالحة تُمرَّر كما هي، و'unknown' (الافتراضي للإعداد
          // غير المضبوط) يعود إلى السلوك القديم 'ja'.
          const declaredSourceLang = projects.getMeta(req.projectId)?.sourceLang;
          const sourceLang: TextLanguage = declaredSourceLang && declaredSourceLang !== 'unknown' ? declaredSourceLang : 'ja';
          const result = await gateway.call(
            'translation',
            {
              segments: pending.map((it, i) => ({ id: `s${i}`, text: it.source, regionId: it.regionId })),
              sourceLang,
              targetLang: 'ar',
              glossary,
              context: ctxRow?.summary ?? undefined,
            },
            { runId, signal: ctx.signal as AbortSignal, budgetScope },
          );
          ctx.setProvider(result.providerId);
          // P23/PL3-118: استجابة ناقصة = فشل صريح قبل أي إدراج — لا نجاح صامت
          // ولا حالة جزئية: أي مقطع بلا ترجمة يوقف المسار قبل cleanup
          // (حماية الرسم من التدمير بلا نص بديل)
          const returnedIds = new Set(result.items.map((x: { id: string }) => x.id));
          const missingCount = pending.filter((_it, i) => !returnedIds.has(`s${i}`)).length;
          if (missingCount > 0) {
            throw new AiError(
              'AI_BAD_RESPONSE',
              `PARTIAL_TRANSLATION:${pending.length - missingCount}/${pending.length}`,
              false,
            );
          }
          // STAGE 06 · PHASE 03 تحصين (S6-AA — نفس سدّ السباق الموثق في خطوة ocr
          // أعلاه): إدراج مشروط ذرّي بعبارة واحدة يطابق فلتر الفازة حرفياً
          // (status IN ('draft','approved') حصراً) — دلالة «المرفوضة تُعاد ترجمتها
          // بقرار مراجعة صريح» محفوظة بالبايت: صف rejected لا يحجب إعادة
          // الترجمة، والمهمتين المتزامنتين لا تضاعفان draft/approved أبداً.
          for (let i = 0; i < pending.length; i++) {
            const it = pending[i]!;
            const tr = result.items.find((x: { id: string }) => x.id === `s${i}`)!;
            // تحكيم 03-4 (W7-B/م4): نفس حراسة changes>0 الموثقة في خطوة ocr —
            // الخاسر المتزامن لا يدين translated رجوعاً إلى ocr.
            const inserted = db.prepare(
              `INSERT INTO translations (id, region_id, ocr_result_id, source_text, arabic_text, provider_id, model, status, alternatives, created_at)
               SELECT ?, ?, NULL, ?, ?, ?, ?, 'draft', ?, ?
               WHERE NOT EXISTS (SELECT 1 FROM translations WHERE region_id = ? AND status IN ('draft','approved'))`,
            ).run(
              // P23/PL3-120: tr_<ms>_<i> بفهرس محلي للصفحة كان يتصادم بين صفحات الدفعة
              newId('tr'),
              it.regionId,
              it.source,
              tr.text,
              result.providerId,
              result.model,
              JSON.stringify(tr.alternatives),
              new Date().toISOString(),
              it.regionId,
            );
            if (inserted.changes > 0) {
              db.prepare(`UPDATE regions SET proc_status = 'translated' WHERE id = ?`).run(it.regionId);
            }
          }
        });
        return;
      }
      case 'cleanup': {
        await withDb(async (db, pageId) => {
          const page = projects.getPageById(db, pageId)!;
          if (page.mode === 'editing') return; // Mode A صفحة: لا تنظيف AI
          // P20/PL3-161 (إصلاح انتهاك Mode A): فحص وضع المشروع كله لا الصفحة فقط —
          // صفحات الاستيراد mode=NULL فيمر الحارس القديم ويُرسل نداء inpainting في مشروع «تحرير فقط»
          if (projects.getMeta(req.projectId)?.mode === 'editing') return;
          const regions = projects.getRegions(db, pageId).filter((r) => !r.locked);
          // P20/PL3-118 (بوابة الأمان الحرجة): لا تنظيف قبل اكتمال ترجمة كل المناطق المفتوحة —
          // P23/PL3-118: التخطي موثّق بحدث warn لا صمت — المستخدم يرى السبب
          const untranslated = regions.filter((r) => r.procStatus !== 'translated');
          if (untranslated.length > 0) {
            const { db: pdb } = projects.openProject(req.projectId);
            try {
              projects.addJobEvent(pdb, ctx.jobId, 'warn', {
                pageId,
                reason: 'cleanup-skipped-incomplete',
                untranslated: untranslated.map((r) => r.id),
              });
            } finally {
              pdb.close();
            }
            return;
          }
          if (regions.length === 0) return;
          // STAGE 05 · PHASE 14 (S5-005): إطفاء كتابة work/clean القديمة — رمي
          // مبكر قبل أي نداء سحابي (لا كلفة تُدفع لمسار نعلم أنه يكتب مشتقاً
          // غير مراجَع). الكتابة القديمة كانت تدوس الملف كل تشغيلة بلا مراجعة
          // (خطر S5-005 HIGH المسجّل عند التجميد)؛ صورة العمل الآن مشتقة حتمية
          // من المقبولات الحيّة عبر محرك workingImage.ts (مراجعة صريحة إلزامية
          // قبل أي أثر — عقد القبول في الطور 13). حادث warn موثّق ثم خطأ مصنَّف:
          // التحويل إلى أنبوب المراجعة الكامل موثّح كتسليم الطور 16 (واجهة
          // المراجعة)؛ الأنبوب هنا يرفض الاستمرار بصمت لا أن يتظاهر بالنجاح.
          const { db: pdb } = projects.openProject(req.projectId);
          try {
            projects.addJobEvent(pdb, ctx.jobId, 'warn', {
              pageId,
              reason: 'cleanup-disabled-working-image-phase14',
              detail: 'work/clean write extinguished (S5-005): derived image = workingImage engine over live accepted artifacts — explicit review required (Phase 16 review UI)',
            });
          } finally {
            pdb.close();
          }
          throw new Error(`CLEANUP_WRITE_EXTINGUISHED:${pageId}:S5-005-phase14`);
        });
        return;
      }
      case 'typesetting': {
        await withDb(async (db, pageId) => {
          // S4-016: رفض صريح لا TypeError غامض لو شُغّل المسار بلا مشكّل
          if (!shaper) throw new Error('pipeline typesetting: shaper not injected');
          // PHASE 10 (S4-003): التسجيل يحل fontFamily لكل كتلة داخل layout()
          const registry = this.deps.fontRegistry ?? FontRegistry.create(fontsDir);
          const engine = new TextLayoutEngine(shaper, registry.defaultFontPath(), registry);
          const page = projects.getPageById(db, pageId)!;
          const blocks = projects.getTextBlocks(db, pageId);
          // PHASE 10 (قبولية #9): ملفات الخطوط موصولة — سلسلة احتياط كل كتلة
          // من font_profiles (بمطابقة العائلة) تدخل النمط كـ fallbacks
          const fontProfiles = projects.getFontProfiles(db, projectId);
          const profileFor = (family: string) =>
            fontProfiles.find((fp) => fp.family === family) ?? null;
          // إن وُجدت ترجمات مسودة بلا TextBlock → أنشئها (ربط الترجمة بالتنضيد)
          const translations = db
            .prepare(`SELECT * FROM translations WHERE status = 'draft' ORDER BY created_at`)
            .all() as any[];
          const existingRegionIds = new Set(blocks.map((b) => b.regionId));
          // P15 (C01-3أ · B01-8): سياسة الأرقام من الإعدادات عند الإنشاء حصراً —
          // عقد الأسبقية B01: حقل الكتلة يغلب عند التنضيد، ولا يُعاد ختم القديم
          // أبداً بتغيير الإعداد. الختم شرطي إلزامي: تجسيد 'preserve' يحرّك styleHash
          // بلا رسم مختلف (قياس B03 §2/C02 §12: 52cfbe4c مقابل c79bc61b).
          const digitPolicy = this.deps.settings?.get().digitPolicy ?? 'preserve';
          for (const tr of translations) {
            if (existingRegionIds.has(tr.region_id)) continue;
            const region = projects.getRegions(db, pageId).find((r) => r.id === tr.region_id);
            if (!region) continue; // ترجمة صفحة أخرى
            // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال، W17-B/م2):
            // منطقة مقفلة لا تُموَّد كتلة من ترجمتها والترجمة لا تُعتّم — قفل
            // المالك يعني لا مسّ أنبوبيا لها (كان الإنشاء يمر بلا فحص)
            if (region.locked) continue;
            const layerId = `${pageId}:txt:${tr.id}`;
            projects.upsertLayer(db, {
              id: layerId,
              pageId,
              kind: 'text',
              name: `نص: ${tr.arabic_text.slice(0, 12)}…`,
              order: 10,
              visible: true,
              opacity: 1,
              origin: 'agent',
              bbox: region.bbox,
            });
            projects.upsertTextBlock(db, {
              id: `tb:${tr.id}`,
              layerId,
              regionId: tr.region_id,
              text: tr.arabic_text,
              // STAGE 04 · PHASE 05: مصدر وحيد للنمط الافتراضي — كان حرفياً مكرراً هنا (S4-003 جزئياً)
              // P15 (C01-3أ): ختم شرطي — الانتشار الشرطي يحفظ «الغياب ≡ undefined بالبت».
              style: { ...DEFAULT_TEXT_STYLE, ...(digitPolicy !== 'preserve' ? { digitPolicy } : {}) },
              renderedAt: null,
            });
            db.prepare(`UPDATE translations SET status = 'approved' WHERE id = ?`).run(tr.id);
          }
          // AutoFit على كل الكتل
          const allBlocks = projects.getTextBlocks(db, pageId);
          const invalidWarnings: string[] = [];
          const allRegions = projects.getRegions(db, pageId);
          // P18-R1 (wave-2 · ADR-0019 §5): الطبقات مرة واحدة قبل الحلقة — يقرأها الحلّال الموحد
          const allLayers = projects.getLayers(db, pageId);
          for (const b of allBlocks) {
            const region = b.regionId ? (allRegions.find((r) => r.id === b.regionId) ?? null) : null;
            // STAGE 06 · PHASE 05 (مصفوفة الممنوع مطلقاً — الأقفال، W17-B/م2):
            // AutoFit لا يلمس كتلة منطقة مقفلة — مرآة عقيدة filter !locked
            // في الترجمة/التنظيف (كان يكتب fontSize/renderedAt فوق المقفل)
            if (region?.locked) continue;
            // P18-R1 (wave-2 · ADR-0019 §5): توحيد الحلّال — كتلة بلا region لها layer.bbox (إغلاق فجوة H05-M2)
            const layer = b.layerId ? allLayers.find((l) => l.id === b.layerId) : undefined;
            const box = resolveTextBox(region, layer, page);
            // STAGE 04 · PHASE 05: النمط الكامل يمر للنموذج الموحد (لا انتقاء حقول)،
            // والناتج LayoutOutcome مصنَّف: فارغ/غير صالح لا يعود «نجاحاً» صامتاً
            // PHASE 10: سلسلة احتياط ملف الخط (إن وُجد لعائلة الكتلة) تدخل النمط
            const fp = profileFor(b.style.fontFamily);
            const styleWithFallbacks = fp?.fallbackChain?.length
              ? { ...b.style, fallbacks: fp.fallbackChain }
              : b.style;
            // PHASE 13 (E03/C01-1): هندسة inscribed — مضلع المنطقة (المشتق عند
            // الكشف — D05) يُحوّل حشيةً رباعية محسوبة تُدمج في النمط قبل layout
            // (المحرك صفر تعديل — E01 57/57). بلا مضلع: النمط كما هو بالمرجع
            // (هوية P12 بالبت). المضلع الفاسد يُعلن SHAPE_INVALID قبل layout ويُسقط
            // bbox كنسياً (إعلان لا توقف — حتى كتلة فارغة النص تب announce — G03‌·5).
            const polyCheck = region?.polygon ? validatePolygon(region.polygon) : null;
            const badShape = region?.polygon != null && polyCheck != null && !polyCheck.ok;
            const shape = region ? classifyRegionShape(region) : null;
            const userPad: import('@shared/typesetting/model').Padding | undefined =
              (b.style as { padding?: import('@shared/typesetting/model').Padding }).padding;
            // P14-CP4 (S13 · C03 §4 · E01 G0): الكومة تُقرأ خلف بوابة العقد — فاسدة
            // ⇒ undefined + إعلان EFFECTS_INVALID (لا توقف) ⇒ الرباعية كـP13 بالبت.
            const rawStack = (b.style as { effects?: unknown }).effects;
            const stackVerdict = rawStack == null ? null : validateEffectStackV2(rawStack);
            const stack = rawStack != null && stackVerdict?.ok ? (rawStack as TextEffectStack) : undefined;
            // effectAwareQuad ⇒ P20/ADR-0022: مسار الشكل — الحشية الخام user⊕effect
            // (mergePad: كومة صفرية ⇒ نفس كائن userPad بالمرجع) والشكل بياناتً في
            // shapeProfile نسبياً للصندوق (effectAwareProfile بالتناظر المضاد عند
            // الدوران/التحجيم — صندوق الحلّال ≡ region.bbox فالإزاحة صادقة). المحرك
            // يلف بالبانديات السطرية الموسّطة ويسترد الأفق المقيس؛ خيوط التحذير
            // أدناه تقرأ wh من الحشية نفسها التي رآها المحرك (لا تضليل). بلا شكل:
            // النمط كما هو بالبت (توافقية رجعية).
            const effPad: import('@shared/typesetting/model').Padding =
              shape && region
                ? mergePad(userPad ?? { top: 0, right: 0, bottom: 0, left: 0 }, effectPadOf(stack))
                : userPad ?? { top: 0, right: 0, bottom: 0, left: 0 };
            const style2 = shape && region
              ? ({
                  ...styleWithFallbacks,
                  padding: effPad,
                  shapeProfile: effectAwareProfile(shape, region.bbox, stack),
                } as unknown as typeof styleWithFallbacks)
              : styleWithFallbacks;
            // P13-C03: أرضية القراءة 10 — النمط الافتراضي يحملها أصلاً (types.ts — minFontSize: 10)
            // فالحقن يرفع فقط الأنماط التي خفضها المستخدم دونها (يغلق فجوة
            // fit@8/export@10 — S4-018 — من طرف الأنابيب).
            const floor = Math.max(b.style.minFontSize ?? 0, MIN_READABLE_FONT_PX);
            const res = await engine.layout(b.text, { w: box.w, h: box.h },
              floor > (b.style.minFontSize ?? 0)
                ? { ...style2, minFontSize: floor } as typeof style2
                : style2);
            // P18-R1 (wave-2 · D5): توازن العوازل — إعلان استشاري غير حاجب (X9a سلوك
            // معرَّف لا خطأ) يلحق بمصفوفة التحذيرات القائمة — نفس قناة jobEvent 'warn'.
            const bal = isolateBalance(typeof b.text === 'string' ? b.text : '');
            if (!bal.balanced && bal.advisories) {
              invalidWarnings.push(`عوازل اتجاه غير متوازنة (${b.id}): ${bal.advisories.map((a) => a.message).join('؛')}`);
            }
            if (badShape) {
              invalidWarnings.push(
                `SHAPE_INVALID:كتلة ${b.id}: مضلع الفقاعة غير صالح (${polyCheck!.ok === false ? polyCheck.reason : '؟'}) — استُخدم الصندوق المحيط بديلاً (${Math.round(box.w)}×${Math.round(box.h)}px)؛ راجع شكل الفقاعة لملاءمة أدق`,
              );
            }
            // P14-CP4 (S14 · B04 قالب أ حرفياً · F01-G1): كومة فاسدة ⇒ سقوط كلي
            // معلن بصيغة B04 المقفولة: (STACK_DROPPED — CODE:field=value) — لا رسم
            // صامت خاطئ ولا توقف (رفض ⇒ رسم بلا تأثيرات).
            if (rawStack != null && stackVerdict != null && !stackVerdict.ok) {
              const first = stackVerdict.issues[0];
              const reason = first
                ? `${first.code}:${first.field}=${String(first.value)}`
                : 'كومة غير صالحة';
              invalidWarnings.push(
                `EFFECTS_INVALID:كتلة ${b.id}: سقطت كومة التأثيرات كلياً (STACK_DROPPED — ${reason}) — رُسم النص بلا أي تأثير؛ راجع كومة التأثيرات في لوحة الخصائص`,
              );
            }
            // P23/PL3-077: بعد الانتظار نعيد قراءة الصف الحي وندمج ما تملكه الخطوة فقط
            // (fontSize/renderedAt) — كتابة اللاقطة الكاملة كانت تدهس نص المستخدم الذي
            // حرره أثناء انتظار التخطيط (مُثبت حياً P07-05)
            const live = projects.getTextBlocks(db, pageId).find((t) => t.id === b.id);
            if (!live) continue; // حذفها المستخدم أثناء الانتظار — لا نبعثها من جديد
            if (res.kind === 'empty') {
              // NEW-03-02 (إغلاق مبكر): فقاعة فارغة — لا تصغير autofit ولا كتابة حجم مصغّر
              continue;
            }
            if (res.kind === 'invalid') {
              // NEW-03-01/03: مدخل فاسد (هندسة NaN/قيم معدومة/محارف تحكم) — إعلان صريح
              // لا جواب صامت خاطئ؛ تقرير تحذيري حتى خيوط QC الكاملة (PHASE 12/20)
              invalidWarnings.push(
                `كتلة ${b.id}: ${res.issues.map((i) => `${i.code}:${i.field}`).join(', ')}`,
              );
              continue;
            }
            // PHASE 10 (S4-004، شرط P10-A09): لا توفو صامتاً في المسار الإنتاجي —
            // تقرير التوفو وتحذيرات الخط ترفع في قناة تحذيرات المهمة (خيوط QC
            // الكاملة تبقى للمراحل 12/20 — هذا الإعلان الأولي الموثق)
            if (res.tofu) {
              invalidWarnings.push(
                `كتلة ${b.id}: توفو ${res.tofu.count} (${res.tofu.codepoints.map((c) => 'U+' + c.toString(16).toUpperCase()).join(' ')})`,
              );
            }
            // P15 (C01-9 · B04-ج · F03/G04): بوق السبب فوق بوق العرض — توفو CJK (Han
            // U+4E00-9FFF + Kana U+3040-30FF حصراً؛ Hangul مستثنى بقرار مقصود:
            // إنذار «أضف خط CJK» بعد إضافته كاذب — B04-خطر-3). مرة لكل كتلة بجوار
            // سطر التوفو القائم (منوال تعايش GEO/INK) — لا إعادة كتابته. الرقمان
            // منفصلان: cjkCount نقاط كود فريدة · tofuCount غليفات (F03-3)؛
            // fontTried بbasename لا المسار المطلق (F03-2 — قابل للتثبيت عبر الآلات).
            if (res.tofu) {
              const cjk = res.tofu.codepoints.filter(
                (c) => (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3040 && c <= 0x30ff),
              );
              if (cjk.length > 0) {
                invalidWarnings.push(
                  `CJK_FONT_MISSING:كتلة ${b.id}: ${cjk.length} محرفاً CJK بلا خط يغطيها (جرّب: ${res.tofu.fontTried.map((f) => basename(f)).join('، ')}) — ستُصدَّر ${res.tofu.count} مربع توفو؛ أضف عائلة CJK إلى سلسلة الاحتياط أو مجلد الخطوط`,
                );
              }
            }
            if (res.fontWarnings?.length) {
              invalidWarnings.push(`كتلة ${b.id}: ${res.fontWarnings.join('؛ ')}`);
            }
            // P15 (C01-9 · B04-أ · F03/G04): شفافية تحويل الأرقام — قناة job_events
            // 'warn' فقط (لا reviewQueue: إعداد صريح من المستخدم لا عيب مراجعة —
            // إدخاله يكرر العلم لكل كتلة ويدفن أعلام FLOOR_REACHED). n>0 حصراً —
            // كتلة بلا أرقام محوّلة = صمت. n = |Δwestern| حصراً (F03-1: جمع الحوضين
            // يزدوج — «5→0» + «0→5» = 10 لمحوَّل فعليّ 5). الاشتقاق من حقل الكتلة
            // (لا إعداد الإنشاء — عقد الأسبقية B01: ما رسمه المحرك فعلاً هو المُعلَن).
            const policy = (b.style as { digitPolicy?: DigitPolicy }).digitPolicy ?? 'preserve';
            if (policy !== 'preserve') {
              const cntBefore = digitSystemCounts(b.text);
              const cntAfter = digitSystemCounts(applyDigitPolicy(b.text, policy));
              const n = Math.abs(cntBefore.western - cntAfter.western);
              if (n > 0) {
                const from = policy === 'arabic-indic' ? 'الغربية (0-9)' : 'الهندية (٠-٩)';
                const to = policy === 'arabic-indic' ? 'الهندية (٠-٩)' : 'الغربية (0-9)';
                invalidWarnings.push(
                  `DIGIT_POLICY_APPLIED:كتلة ${b.id}: حوّل التنضيد ${n} رقماً (${from}→${to}) وفق digitPolicy=${policy} — النص المخزن لم يُمسّ؛ عطّل السياسة من لوحة الخصائص لعرض الأصل`,
                );
              }
            }
            // PHASE 13 (E03/B05): خيط الفيض — لا فيض صامت على أي مسار (قبول #12):
            // OVERFLOW_GEO (هندسي — يقيس على الشريط المشتق/الافتراضي) ·
            // OVERFLOW_INK (حبري — visualOverflow/inkBottomPx) · MINFONT_FLOOR
            // (استنفاد الملاءمة عند الأرضية) — بادئات مستقرة بعقد للمرحلة 20.
            const wh = box.h - effPad.top - effPad.bottom;
            if (res.overflow) {
              invalidWarnings.push(
                `OVERFLOW_GEO:كتلة ${b.id}: النص يفيض هندسياً عن الفقاعة عند حجم ${res.fontSize}px — ارتفاع النص ${Math.ceil(res.heightPx)}px في شريط كتابي ${Math.round(wh)}px`,
              );
            }
            if (res.visualOverflow === true && res.inkBottomPx !== undefined) {
              invalidWarnings.push(
                `OVERFLOW_INK:كتلة ${b.id}: حبر النص ينزل حتى ${res.inkBottomPx.toFixed(1)}px وقاع الشريط الكتابي ${Math.round(effPad.top + wh)}px — سيُقصّ عند التصدير`,
              );
            }
            if (res.fontSize <= MIN_READABLE_FONT_PX && (res.overflow || res.visualOverflow === true)) {
              invalidWarnings.push(
                `MINFONT_FLOOR:كتلة ${b.id}: وصل النص إلى أرضية أصغر حجم مقروء (${res.fontSize}px) وما زال يفيض — ارتفاع ${Math.ceil(res.heightPx)}px في شريط ${Math.round(wh)}px${res.emergencyBreaks === true ? ' مع كسر طارئ للكلمات الطويلة' : ''} — يتطلب مراجعة بشرية`,
              );
            }
            // P14-CP4 (S14 · C03 §الأرضية · A04 شرط 6): حشية التأثير تصطدم بأرضية
            // القراءة — إعلان لا بتر صامت (علمان صادقان يجاوران FLOOR_REACHED).
            if (stack != null && (res.overflow || res.visualOverflow === true)
              && res.fontSize <= MIN_READABLE_FONT_PX) {
              const fx = effectPadOf(stack);
              if (fx.left > 0 || fx.right > 0 || fx.top > 0 || fx.bottom > 0) {
                invalidWarnings.push(
                  `EFFECTS_INVALID:كتلة ${b.id}: حشية التأثيرات (${Math.round(fx.top)}/${Math.round(fx.right)}/${Math.round(fx.bottom)}/${Math.round(fx.left)}px) اصطدمت بأرضية القراءة 10px — النص عند ${res.fontSize}px مع فيض؛ راجع سماكة التأثيرات أو حجم الفقاعة`,
                );
              }
            }
            // P14-CP4 (S14 · B04 قالب د · A05): الدوران يهرب من الفقاعة — الملاءمة
            // تمت قبل الدوران (هروب مقيس: 15° ⇒ 6.8% من الحبر) — إعلان مراجعة.
            if (stack != null && stack.rotationDeg % 360 !== 0 && (res.overflow || res.visualOverflow === true)) {
              invalidWarnings.push(
                `EFFECTS_INVALID:كتلة ${b.id}: الدوران ${stack.rotationDeg}° يُخرج الحبر من الفقاعة (ROT_ESCAPE — الملاءمة تمت قبل الدوران؛ قُصّ مقيس عند التصدير) — يتطلب مراجعة بشرية`,
              );
            }
            projects.upsertTextBlock(db, {
              ...live,
              style: { ...live.style, fontSize: res.fontSize },
              renderedAt: new Date().toISOString(),
            });
          }
          if (invalidWarnings.length > 0) {
            const { db: pdb } = projects.openProject(req.projectId);
            try {
              projects.addJobEvent(pdb, ctx.jobId, 'warn', { pageId, warnings: invalidWarnings });
            } finally {
              pdb.close();
            }
          }
          db.prepare(`UPDATE pages SET status = 'typeset' WHERE id = ?`).run(pageId);
        });
        return;
      }
      case 'qc': {
        // STAGE 06 · PHASE 09 (FR-T6-007 · S6-K CLOSED): INSPECT محلي حتمي بالكامل —
        // نداء vision-qc المدفوع الذي كان يُرمى (الناتج بلا إسناد أبداً — عيب S6-K)
        // أُزيل من هذه الخطوة: الفحص البصري السحابي يصعد لاحقاً عبر سلم FR-T6-009
        // كخطوة اختيارية موافق عليها فقط (الفازة 10) — من هذه الخطفة صفر نداءات
        // بوابة (شاهد الجاسوس في tests/integration/local-inspect.test.ts)
        if (!shaper) throw new Error('pipeline qc: shaper not injected (FR-T6-007)');
        await withDb(async (db, pageId) => {
          const page = projects.getPageById(db, pageId)!;
          const blocks = projects.getTextBlocks(db, pageId);
          const regions = projects.getRegions(db, pageId);
          // فحوص هندسية دائماً (بدون AI): فيض/تداخل/نص مفقود — القوالب الحرفية
          // مجمدة بعقود القارئ والواجهة (job-events-reader:315 · review-list ج6/ج7)
          const warnings: string[] = [];
          for (const b of blocks) {
            const region = b.regionId ? regions.find((r) => r.id === b.regionId) : null;
            if (!region) continue;
            if (b.style.fontSize <= b.style.minFontSize) {
              warnings.push(`صفحة ${page.order + 1}: وصل النص لأصغر حجم دون ملاءمة كاملة (${b.text.slice(0, 10)}…)`);
            }
          }
          for (const r of regions) {
            const hasText = blocks.some((b) => b.regionId === r.id && b.text.trim().length > 0);
            if (!hasText) warnings.push(`صفحة ${page.order + 1}: منطقة بلا نص (${r.id})`);
          }
          if (regions.some((r) => r.direction !== 'rtl' && r.language === 'ar')) {
            warnings.push(`صفحة ${page.order + 1}: منطقة عربية باتجاه غير RTL`);
          }
          // STAGE 06 · PHASE 09 (FR-T6-007): المفتش المحلي الحتمي — ملاحظات منظمة
          // باتحاد مغلق + مقاييس مسجلة: أرضية/مضلع (هندسي) · منطقة-بلا-نص/
          // توفو/توازن العوازل/اتجاه (نصية بنيوية) · إعادة فحص نطاق التركيب
          // (مرآة بوابة 9) — كله محلي بلا أي نداء بوابة
          const registry = this.deps.fontRegistry ?? FontRegistry.create(fontsDir);
          const compositionAccepted = db
            .prepare(
              `SELECT ca.region_id AS regionId, cj.request AS requestRaw
               FROM cleanup_artifacts ca JOIN cleanup_jobs cj ON cj.id = ca.job_id
               WHERE ca.page_id = ? AND UPPER(ca.status) = 'ACCEPTED' AND ca.superseded_by IS NULL
                 AND ca.region_id IS NOT NULL AND ca.region_id != ''`,
            )
            .all(pageId) as { regionId: string; requestRaw: string }[];
          const report = await inspectPageLocally(
            {
              page: { id: pageId, order: page.order },
              blocks,
              regions,
              compositionAccepted,
              resolveFontPath: (family) => {
                try {
                  return registry.resolveOrDefault(family).path;
                } catch {
                  return undefined;
                }
              },
            },
            { coverage: (text, fontPath) => shaper.coverage(text, fontPath) },
          );
          // STAGE 06 · PHASE 10 (FR-T6-008 · L4): تقرير الفحص المنظم يصدر
          // دائماً — حتى للصفحة النظيفة — لأن غياب الدليل ليس دليل غياب: حلقة
          // التصحيح تعتمد حدث qc-report حصراً كمصدر إثبات إيجابي (صفحة فُحصت
          // فعلاً ⇒ لها تقرير؛ لا تقرير ⇒ unprovable لا «نظيفة» أبداً)
          {
            const { db: pdb } = projects.openProject(req.projectId);
            try {
              projects.addJobEvent(pdb, ctx.jobId, 'qc-report', {
                pageId,
                findings: report.findings,
                metrics: report.metrics,
              });
            } finally {
              pdb.close();
            }
          }
          if (warnings.length > 0 || report.findings.length > 0) {
            const { db: pdb } = projects.openProject(req.projectId);
            try {
              projects.addJobEvent(pdb, ctx.jobId, 'warn', {
                pageId,
                warnings,
                findings: report.findings,
                metrics: report.metrics,
              });
            } finally {
              pdb.close();
            }
          }
        });
        return;
      }
      case 'export': {
        if (ctx.pageId) {
          // التصدير يجري مرة واحدة بعد كل الصفحات في Orchestrator؟ ننفذه لكل صفحة (ملف لكل صفحة)
          const { db } = projects.openProject(req.projectId);
          try {
            if (!shaper) throw new Error('pipeline export: shaper not injected');
            const exportService = new ExportService(shaper, fontsDir);
            // (W5-A/W5-F — استكمال W4-F/m-1): خطوة export تفتح اتصالها الخاص خارج
            // withDb فحارس الصفحة الشبح المشترك لا يبلغها — نفس الخطأ المصنّف هنا
            // (نافذة الحذف بين آخر خطوة محروسة ودورة التصدير) بدل TypeError خام
            const page = projects.getPageById(db, ctx.pageId);
            if (!page) throw new AiError('AI_PROVIDER_ERROR', `PAGE_NOT_FOUND:${ctx.pageId}`, false);
            // STAGE 06 (S6-X): لا قراءة لـ originalPath إلا داخل جذر المشروع — نفس شرط المسار اليدوي في ipc.ts.
            const projectRoot = projects.getMeta(req.projectId)?.dirPath;
            if (!projectRoot || !isPathInside(projectRoot, page.originalPath)) {
              throw new Error(`ORIGINAL_PATH_UNSAFE:${page.id}`);
            }
            // STAGE 06 (S6-Y): بنية spec موحدة لكل صفحة — نفس الحقول حرفياً كما كانت لصفحة سياق واحدة،
            // لكنها الآن قابلة للاستدعاء لأي صفحة (تدرّج الفصل + إعادة تصيير صفحات exported بتشغيل مواصل).
            const { readFileSync, existsSync, mkdirSync, readdirSync, rmSync, rmdirSync } = await import('node:fs');
            const { join, dirname } = await import('node:path');
            const buildSpec = (pg: typeof page) => {
              const blocks = projects.getTextBlocks(db, pg.id);
              const regions = projects.getRegions(db, pg.id);
              // P18-R1 (wave-2 · ADR-0019 §5): الطبقات بجوار جلب blocks/regions — للحلّال الموحد
              const layers = projects.getLayers(db, pg.id);
              const cleanPath = join(dirname(pg.originalPath), '..', '..', 'work', 'clean', `${pg.id}.png`);
              return {
                pageId: pg.id,
                order: pg.order,
                originalBuffer: readFileSync(pg.originalPath),
                cleanBuffer: existsSync(cleanPath) ? readFileSync(cleanPath) : null,
                repairBuffers: [],
                textLayers: blocks.map((b) => {
                const region = b.regionId ? (regions.find((r) => r.id === b.regionId) ?? null) : null;
                // P18-R1 (wave-2 · ADR-0019 §5): توحيد الحلّال — كتلة بلا region لها layer.bbox (إغلاق فجوة H05-M2)
                const layer = b.layerId ? layers.find((l) => l.id === b.layerId) : undefined;
                return {
                  name: b.id,
                  text: b.text,
                  box: resolveTextBox(region, layer, pg),
                  // P13-E06 (خيار-2) + P14-CP4 (S16 — مرآة E01 G3) + P20/ADR-0022:
                  // اشتقاق طازج وقت التصدير — نفس القيم التي قاستها الملاءمة (نفس
                  // المضلع + نفس الكومة ⇒ نفس البروفايل/الحشية ⇒ لا انزياح fit/export —
                  // درس S4-018/P19): مسار الشكل = shapeProfile + الحشية الخام (مرآة
                  // موقع الملاءمة حرفياً)؛ بلا مضلع: النمط كما هو بالبت (توافقية رجعية).
                  style: region && classifyRegionShape(region)
                    ? ({ ...b.style, padding: mergePad(
                        (b.style as { padding?: import('@shared/typesetting/model').Padding }).padding ?? { top: 0, right: 0, bottom: 0, left: 0 },
                        effectPadOf(
                          (b.style as { effects?: unknown }).effects != null
                            && validateEffectStackV2((b.style as { effects?: unknown }).effects).ok
                              ? ((b.style as { effects?: unknown }).effects as TextEffectStack)
                              : undefined,
                        ),
                      ), shapeProfile: effectAwareProfile(
                        classifyRegionShape(region)!, region.bbox,
                        (b.style as { effects?: unknown }).effects != null
                          && validateEffectStackV2((b.style as { effects?: unknown }).effects).ok
                            ? ((b.style as { effects?: unknown }).effects as TextEffectStack)
                            : undefined,
                      ) } as typeof b.style)
                    : b.style,
                };
              }),
              };
            };
            const outDir = join(dirname(page.originalPath), '..', '..', 'work', 'export');
            const fmt = ((req.options.exportFormat as string) ?? 'png');
            // STAGE 06 (S6-Y): png/jpg/psd — مسار الصفحة-الملف التراثي حرفياً بلا أي تغيير سلوكي
            if (fmt !== 'pdf' && fmt !== 'cbz' && fmt !== 'zip') {
              await exportService.exportPages([buildSpec(page)], fmt as 'png' | 'jpg' | 'psd', outDir);
              db.prepare(`UPDATE pages SET status = 'exported' WHERE id = ?`).run(ctx.pageId);
              return;
            }
            // STAGE 06 (S6-Y): الصيغ المجمعة (pdf/cbz/zip) — التدرّج أولاً ثم ملف الفصل مرة واحدة تلقائياً.
            // العيب المصحح: exportPages([spec]) لكل صفحة كان يكتب chapter.* فيُطعن آخر صفحة كل ما سبق.
            const stagingDir = join(outDir, '.staging', page.chapterId);
            mkdirSync(stagingDir, { recursive: true });
            await exportService.exportPages([buildSpec(page)], 'png', stagingDir);
            db.prepare(`UPDATE pages SET status = 'exported' WHERE id = ?`).run(ctx.pageId);
            // صفحات exported من تشغيل مواصل بلا تصيير في هذا التشغيل — إعادة تصييرها للفصل الكامل
            // (نفس حارس S6-X: لا قراءة originalPath خارج الجذر حتى في إعادة التصيير)
            const chapterPages = db.prepare(`SELECT id, status FROM pages WHERE chapter_id = ?`).all(page.chapterId) as { id: string; status: string }[];
            for (const r of chapterPages) {
              if (r.status !== 'exported') continue;
              const pg = projects.getPageById(db, r.id);
              if (!pg || !isPathInside(projectRoot, pg.originalPath)) {
                throw new Error(`ORIGINAL_PATH_UNSAFE:${r.id}`);
              }
              const orderName = `${String(pg.order + 1).padStart(4, '0')}.png`;
              if (existsSync(join(stagingDir, orderName))) continue;
              await exportService.exportPages([buildSpec(pg)], 'png', stagingDir);
            }
            // اكتمال الفصل = كل الصفحات مُسلَّمة (مُصدَّرة في التدرّج أو فاشلة) ← كتابة واحدة تلقائية
            const staged = readdirSync(stagingDir).filter((f) => f.endsWith('.png')).sort();
            const failed = chapterPages.filter((r) => r.status === 'failed').length;
            if (staged.length > 0 && staged.length + failed >= chapterPages.length) {
              await exportService.exportChapterFromStaged(
                staged.map((f) => ({ name: f.replace(/\.png$/, ''), png: readFileSync(join(stagingDir, f)) })),
                fmt as 'pdf' | 'cbz' | 'zip',
                outDir,
              );
              rmSync(stagingDir, { recursive: true, force: true });
              // تنظيف جذر التدرّج إن أصبح فارغاً — فصول أخرى متدرّجة لا تُمَس (rmdir يفشل بلا ضرر)
              try {
                rmdirSync(join(outDir, '.staging'));
              } catch {
                /* غير فارغ أو مفقود — عادي */
              }
            }
          } finally {
            db.close();
          }
        }
        return;
      }
    }
  }
}

// PHASE 14 (S5-005): bboxToPolygon حُذفت مع إطفاء مرحلة cleanup — مشتق
// المضلع الحي للأنبوب الآن deriveDetectionPolygon في maskOps.ts (P13-E04)،
// وقناع نداء الترميم القادم يُبنى في الطور 16 فوق عقد المراجعة الصريحة.
