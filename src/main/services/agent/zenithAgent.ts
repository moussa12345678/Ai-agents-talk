// ZenithAgent — الوكيل المستقل: تنفيذ عبر نفس نواقل التحرير + إشراف كامل (أساس PHASE 20)
// كل عملية ينفذها تسجل بactor='agent' وقابلة للتراجع (ADR-0007). المناطق المثبتة (locked) لا تُمس.
import type {
  AgentState,
  AgentTask,
  AutonomyLevel,
  JobRecord,
  TextRegion,
  WorkMode,
} from '@shared/domain/types';
import type BetterSqlite3 from 'better-sqlite3';
import type { ParsedAgentCommand } from '@shared/contracts/ipc';
import type { AiGateway } from '../ai/gateway';
import { AiError } from '../ai/errors';
// STAGE 06 · PHASE 02 (FR-T6-005 · L14 · S5-002 · D9-ب): كل قراءة AI-bound عبر
// القارئ المحتوى الواحد — الرفض قبل البوابة (صفر شبكة/كلفة عند الهروب).
import { readImageRefContained } from '../ai/containedImage';
import { ShapingService } from '../typesetting/shaping';
import { FontRegistry } from '../typesetting/fontRegistry';
import { TextLayoutEngine } from '../typesetting/layout';
import { classifyRegionShape, MIN_READABLE_FONT_PX } from '@shared/typesetting/bubbleShape';
// PHASE 14 (S17 · E02): إدراك الكومة في الملاءمة — بوابة العقد + effectAwareQuad.
import { effectAwareProfile, effectPadOf, mergePad } from '@shared/typesetting/effectPad';
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
import type { TextEffectStack } from '@shared/editor/ballon';
import type { ProjectService } from '../projects/projectService';
// STAGE 06 · PHASE 04 (FR-T6-003/004): خطافات التشغيل الحي من الأنبوب — jobId
// عند البدء + دفق أحداث المنسق للاستهلاك الوكيلي (نوع فقط — لا استيراد دوري:
// runtime لا يستورد الوكيل).
import type { PipelineRunHooks } from '../pipeline/runtime';
import * as engines from '../editor/engineDispatch';
import { deriveDetectionPolygon } from '../editor/maskOps';
// P15 (C01-11 · B07): خريطة language→script الموحدة — توحيد السطرين المتطابقين (DRY — B05-خطر-5).
import { scriptOf } from '@shared/domain/script';
// P18-R1 (wave-2 · D1/D5): الحلّال الموحد لصندوق النص (استيراد فقط — typesetting
// مجمد) + بوابة توازن العوازل الاستشارية من domain/isolates.
import { resolveTextBox } from '../typesetting/computeTextLayout';
import { isolateBalance } from '@shared/domain/isolates';
// P15 (F03-2/G04): fontTried يحمل مسارات مطلقة متغيرة بالآلة — basename للعرض.
import { basename } from 'node:path';
import { newId } from '../../db/database';

export const MAX_OP_RETRIES = 2;

export interface PipelineRunner {
  run(
    req: {
      projectId: string;
      chapterId: string | null;
      pageIds: string[] | null;
      pipeline: 'editing' | 'translation';
      options: { runCleanup: boolean; runQc: boolean; exportFormat: string | null };
    },
    // STAGE 06 · PHASE 04 (FR-T6-003/004): خطافات الإشراف — اختيارية كي لا
    // تكسر كعوب الاختبارات القائمة (البنية الهيكلية تسمح بمعاملات أقل)
    hooks?: PipelineRunHooks,
  ): Promise<JobRecord>;
  control(jobId: string, action: 'pause' | 'resume' | 'cancel'): Promise<JobRecord>;
}

export class ZenithAgent {
  private state: AgentState = idleState();
  private currentJobId: string | null = null;
  private shaper: ShapingService | null = null;
  /** PHASE 10 (S4-003): سجل الخطوط — يُنشأ كسولاً مع المحرك */
  private fontRegistry: FontRegistry | null = null;
  // ── STAGE 06 · PHASE 04 (FR-T6-003 · S6-A/S6-D): التوكن الحي للأمر الجاري ──
  /** توكن إلغاء الأمر الجاري — يُنشأ مع كل أمر طويل ويُجهض من stop()؛ حلقات
   *  الوكيل تفحصه بين الصفحات وكل نداء بوابة يحمله (نفس عقد signal الأنبوب
   *  في runtime.ts — مواضع gateway.call الحاملة signal — المسار الصفحي كان
   *  يحمله والوكيل لا؛ تفتيش حي بالبحث عن "signal: ctx.signal"). */
  private runAbort: AbortController | null = null;
  /** بوابة الإيقاف المؤقت لحلقات الوكيل (مصفوفة القبول 8: stop/skip/resume):
   *  بين الصفحات تنتظر الحلقة عند هذه البوابة حتى resume()/stop() — كانت
   *  pause() ترقع الحالة فقط فتكذب على المستخدم أثناء detect/typeset. */
  private pauseGate: (() => void) | null = null;
  /** STAGE 06 · PHASE 04 (FR-T6-004 · S6-I): عدّاد الصفحات المكتملة لهذه
   *  التشغيلة — مشتق من أحداث المنسق progress@export (البوابة ترسلها لكل
   *  صفحة تنجز خطوة التصدير): مجموعة تضمن العد الفريد للصفحة الواحدة مهما
   *  تعددت خطواتها. */
  private exportedPages = new Set<string>();

  constructor(
    private projects: ProjectService,
    private gateway: AiGateway,
    private pipelines: PipelineRunner,
    private fontsDir: string,
    private onStateChange: (s: AgentState) => void = () => {},
    /** S4-016 (إغلاق PHASE 09): مصدر المشكّل المشترك (ipc) — الغائب = إنشاء
     *  خاص (توافق رجعياً للاختبارات المباشرة). */
    private ensureShaper?: () => Promise<ShapingService>,
  ) {}

  getState(): AgentState {
    return { ...this.state };
  }

  /** S4-016: مشكّل واحد مشترك عبر الحقن إن توفر — وإلا إنشاء خاص (اختبارات).
   *  PHASE 10: إنشاء خاص يمر عبر التسجيل (المسار الافتراضي من سجله). */
  private async acquireShaper(): Promise<ShapingService> {
    return this.ensureShaper
      ? this.ensureShaper()
      : ShapingService.create((this.fontRegistry ??= FontRegistry.create(this.fontsDir)).defaultFontPath());
  }

  setAutonomy(level: AutonomyLevel): AgentState {
    this.state.autonomy = level;
    this.emit();
    return this.getState();
  }

  private emit(): void {
    // STAGE 06 · PHASE 04 (W11-A/ن1 — إصلاح حاجب): نفس عقيدة الخطافات التي
    // أسستها هذه الفازة في الأنبوب («خطاف يرمي لا يقتل المهمة أبداً») تطبق
    // هنا: onStateChange مستهلك خارجي (ipc: webContents.send على نافذة قد
    // تكون مدمّرة) — رميه كان يقتل الأمر الجاري ويعلّق running/busy للأبد
    // (wedge إشرافي دائم — عيب من فصيلة S6-A التي وُجدت الفازة لإزالتها)،
    // بل كان يمنع حتى stop() من تحرير النافذة. البث أفضل-جهد: يرمي فتُبتلع
    // والحالة المحلية تظل مصدر الحقيقة للسلوك.
    try {
      this.onStateChange(this.getState());
    } catch {
      /* خطاف حالة مكسور لا يقتل أمراً ولا يعلّق إشرافاً */
    }
  }

  private patch(p: Partial<AgentState>): void {
    this.state = { ...this.state, ...p };
    this.emit();
  }

  // ── STAGE 06 · PHASE 04 (FR-T6-003/004): أدوات الإشراف الحي ──

  /** فتح نافذة توكن لأمر جديد — **أمر واحد في كل لحظة** (ملاحظتا W9-A/م1،
   *  W9-B/م2): busy يحرس التداخل (أمر ثانٍ يُرفض أميناً لا أن يدوس حالة الأول
   *  وخلط عداداته)، وقبل التملك يُجهض توكن أي أثر متقادم وتُحل أي بوابة
   *  إيقاف معلقة (نافذة الإيقاف: لا وعد مستخدم يتدلى أبداً). */
  private busy = false;

  private beginRun(): AbortController | null {
    if (this.busy) return null; // أمر جارٍ يملك النافذة — الرفض على المستدعي
    this.busy = true;
    // تحصين النافذة اليتيمة: توكن متقادم يُجهض وبوابة معلقة تُحل قبل التملك
    this.runAbort?.abort();
    this.pauseGate?.();
    this.pauseGate = null;
    const token = new AbortController();
    this.runAbort = token;
    return token;
  }

  /** إقفال نافذة التوكن عند خروج الأمر — **واعية بالملكية** (W12-A/4أ):
   *  فقط مالك النافذة الحالي (this.runAbort === token) يفتحها — أمر قديم
   *  أُلغي بstop ثم استلم أمر جديد النافذة لا يجوز أن يدوس finally القديم
   *  عليها (فتح busy لثالث + رقع سكون فوق أمر حي = كذب إشرافي مبرهن). */
  private endRun(token: AbortController): void {
    if (this.runAbort === token) {
      this.busy = false;
      this.runAbort = null;
    }
  }

  /** بوابة الإيقاف المؤقت بين الصفحات — تعود فوراً إن لم تكن الحالة paused.
   *  resume()/stop() يحلان القفل؛ الإقفال معلق لا يستهلك وحدة معالجة. */
  private async waitIfPaused(): Promise<void> {
    if (!this.state.paused) return;
    await new Promise<void>((resolve) => {
      this.pauseGate = resolve;
    });
    this.pauseGate = null;
  }

  /** استهلاك أحداث المنسق الحية (FR-T6-004): job-started يضبط المقام الفعلي
   *  (صفحات التشغيلة المستهدفة من resolve الأنبوب — مصدر الحقيقة الواحد، لا
   *  ازدواج منطق التخطي هنا) وprogress@export يزيد البسط لكل صفحة مكتملة
   *  (الصفحة الفاشلة لا تُحتسب إنجازاً — حالتها failed موثقة بحدثها الخاص).
   *  **مقام التشغيلة لا الفصل الكامل**: عند استئناف فصل مصدّر جزئياً يقفز
   *  المصدّر من النطاق (runtime resolve) فيكون المقام صفحات هذه التشغيلة
   *  حصراً — الفرق موثق بحدث resume-skipped-exported في job_events؛ وحدث
   *  job-completed بreason all-pages-already-exported مع pages:0 يعطي
   *  {0,0} أمينة (لا عمل ⇒ لا تقدم) — ليست عودة لعيب {0,0} الدائم. */
  private onJobEvent(kind: string, data: Record<string, unknown>): void {
    if (kind === 'job-started') {
      this.exportedPages.clear();
      const total = typeof data.pages === 'number' ? data.pages : 0;
      this.patch({ chapterProgress: { done: 0, total } });
      return;
    }
    if (kind === 'progress' && data.step === 'export' && typeof data.pageId === 'string') {
      this.exportedPages.add(data.pageId);
      this.patch({
        chapterProgress: { done: this.exportedPages.size, total: this.state.chapterProgress.total },
      });
    }
  }

  // ---- الإشراف ----

  async pause(): Promise<AgentState> {
    // STAGE 06 · PHASE 04 (FR-T6-003 · S6-A): currentJobId يُملأ الآن لحظة بدء
    // المهمة (hook onJobId) — فالتحكم يبلغ الأنبوب فعلاً أثناء التشغيل لا بعده.
    // (W9-A/م6): فشل control لا يرفض الإيقاف المحلي — الحلقة تتوقف عند
    // البوابة والحالة تصدق، وإلا مات الإشراف بفشل قناة عرضي
    if (this.currentJobId) {
      try {
        await this.pipelines.control(this.currentJobId, 'pause');
      } catch {
        /* الأنبوب رفض/غاب — الإيقاف المحلي يكفي */
      }
    }
    // حلقات الوكيل الذاتية (detect/typeset): الحالة المقفلة تجعل الحلقة تنتظر
    // عند waitIfPaused بين الصفحات (كانت ترقع الحالة فقط وتكمل العمل — كذب إشرافي)
    this.patch({ paused: true });
    return this.getState();
  }

  async resume(): Promise<AgentState> {
    // (W9-A/م6): نفس الحماية — حل البوابة يحدث على أي حال كي لا تتدلى حلقة
    // مقفلة بفشل control عرضي
    if (this.currentJobId) {
      try {
        await this.pipelines.control(this.currentJobId, 'resume');
      } catch {
        /* الأنبوب رفض/غاب — الاستئناف المحلي يكفي */
      }
    }
    // حل قفل بوابة الإيقاف المؤقت إن كانت معلقة (حلقة وكيل واقفة عند صفحة)
    this.pauseGate?.();
    this.pauseGate = null;
    this.patch({ paused: false });
    return this.getState();
  }

  async stop(): Promise<AgentState> {
    // STAGE 06 · PHASE 04 (FR-T6-003 · S6-D): الإيقاف الثلاثي — (1) أجهِض توكن
    // الأمر الجاري فيُلغى نداء البوابة الطائر وتتوقف حلقة الوكيل عند حدّ الصفحة
    // التالي، (2) ألغِ مهمة الأنبوب الحية إن وُجدت (cancelled عند حدّ صفحة
    // المنسق)، (3) حل قفل الإيقاف المؤقت إن كان معلقاً (إيقاف منتصف pause لا
    // يتدلى أبداً). الترتيب مقصود: التوكن أولاً كي لا تلتقط الحلقة صفحة جديدة
    // بينما تُعالَج المهمة.
    // (W11-A/ن1): التحرير التحريزي — قرار الإيقاف يجب أن يفتح النافذة دائماً
    // حتى لو كان الأمر الجاري قد مات استثناءً (busy عالقة) — stop قرار
    // إشراف لا يجوز أن يرث أي حالة فاسدة. الإجهاض أولاً ثم إسقاط المرجع
    // (الحلقة الجارية تحمل مرجع التوكن المحلي فتفهم الإلغاء)
    this.runAbort?.abort();
    this.busy = false;
    this.runAbort = null;
    const jobId = this.currentJobId;
    this.currentJobId = null;
    if (jobId) {
      try {
        await this.pipelines.control(jobId, 'cancel');
      } catch {
        /* مهمة منتهية/مجهولة — الإيقاف المحلي يكفي (سابقة control الغائب) */
      }
    }
    this.pauseGate?.();
    this.pauseGate = null;
    this.patch({ running: false, paused: false, task: 'idle', phase: null, currentPageId: null, currentJobId: null });
    return this.getState();
  }

  // ---- تنفيذ الأوامر ----

  async executeCommand(
    parsed: ParsedAgentCommand,
    ctx: { projectId: string; chapterId: string | null; pageId: string | null; regionId: string | null; raw: string },
  ): Promise<{ jobId?: string; note: string }> {
    const { projectId } = ctx;
    const recordDecision = (accepted: boolean) => {
      const { db } = this.projects.openProject(projectId);
      try {
        db.prepare(
          `INSERT INTO agent_decisions (id, command, intent, scope, accepted, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).run(newId('dec'), ctx.raw, parsed.intent, parsed.scope, accepted ? 1 : 0, new Date().toISOString()); // P23/V3: لا معرف زمني صرف
      } finally {
        db.close();
      }
    };
    recordDecision(true);
    this.state.projectId = projectId;

    switch (parsed.intent) {
      case 'stop':
        await this.stop();
        return { note: 'تم الإيقاف.' };

      case 'set-mode-editing': {
        const level = parsed.scope === 'page' && ctx.pageId ? 'page' : parsed.scope === 'chapter' && ctx.chapterId ? 'chapter' : 'project';
        this.projects.setMode(projectId, level, level === 'page' ? ctx.pageId : level === 'chapter' ? ctx.chapterId : null, 'editing');
        return { note: 'الوضع الآن: تحرير فقط — لن تُستدعى أي خدمة ترجمة.' };
      }
      case 'set-mode-translation': {
        const level = parsed.scope === 'page' && ctx.pageId ? 'page' : parsed.scope === 'chapter' && ctx.chapterId ? 'chapter' : 'project';
        this.projects.setMode(projectId, level, level === 'page' ? ctx.pageId : level === 'chapter' ? ctx.chapterId : null, 'translation');
        return { note: 'الوضع الآن: ترجمة + تحرير (يتطلب مزوداً مفعلاً بمفتاحك).' };
      }

      case 'lock-region': {
        this.withPageDb(projectId, ctx.pageId, (db, pid) => {
          const regionId = ctx.regionId ?? this.firstRegion(db, pid);
          if (regionId) db.prepare(`UPDATE regions SET locked = 1 WHERE id = ?`).run(regionId);
        });
        return { note: 'تم تثبيت المنطقة — الوكيل لن يعدلها.' };
      }
      case 'unlock-region': {
        this.withPageDb(projectId, ctx.pageId, (db, pid) => {
          const regionId = ctx.regionId ?? this.firstRegion(db, pid);
          if (regionId) db.prepare(`UPDATE regions SET locked = 0 WHERE id = ?`).run(regionId);
        });
        return { note: 'تم فك التثبيت.' };
      }

      case 'detect': {
        // حرس الوضع (مراجعة R2) أولاً — STAGE 06 · PHASE 04: كان يُقيّم بعد رقع
        // running:true فيعلقها للأبد على مسار الرفض (علّة إشراف عالقة من S6-A
        // تُصلح مع فازة الإشراف): الرفض الآن يسبق أي رقع حالة
        const metaDetect = this.projects.getMeta(projectId);
        if (metaDetect?.mode === 'editing') {
          return { note: 'المشروع في وضع التحرير فقط — الاكتشاف متاح عند تفعيل وضع الترجمة.' };
        }
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): لا تخمين فصل — بلا فصل صريح
        // ولا صفحة يُرفض أميناً قبل أي كلفة (سابقة رفض الوضع نفسها). نطاق صفحي
        // بلا صفحة مفتوحة لكن بفصل صريح يسقط لمعالجة الفصل (نمط الاختبارات
        // القائمة)؛ الوضع الفارغ تماماً (لا صفحة ولا فصل) تلتقطه ملاحظة النطاق
        // الفارغ أدناه — لا نجاح زائف على صفر صفحات (W9-D/م2)
        if (parsed.scope !== 'page' && !ctx.chapterId && !ctx.pageId) {
          return { note: 'حدد الفصل المستهدف (افتح صفحة منه أولاً) — لن أخمّن الفصل الأول.' };
        }
        const token = this.beginRun();
        // (W9-A/م1 · W9-B/م2): أمر واحد في كل لحظة — أمر ثانٍ أثناء الجري يُرفض
        // أميناً لا أن يختلط عدّه وحالته مع الجاري
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        this.patch({ running: true, paused: false, task: 'detecting', phase: 'EXECUTE' });
        try {
          const pages = this.scopePages(projectId, ctx, parsed.scope);
          // (W9-B/م7): النطاق الفارغ يُعلن صادقاً ويصفّر التقدم — لا عرض تقدم
          // الأمر السابق كأنه تقدم هذا النطاق
          if (pages.length === 0) {
            this.patch({ chapterProgress: { done: 0, total: 0 } });
            return { note: 'لا صفحات في النطاق المستهدف.' };
          }
          // STAGE 06 · PHASE 02 (FR-T6-005 · L14): جذر المشروع للقارئ المحتوى —
          // من نفس getMeta المستدعى أعلاه لحرس الوضع (لا أسلاك جديدة).
          const projectRoot = metaDetect?.dirPath;
          // (شكل موحد مع حراس الأنبوب الثلاثة — معرف المشروع مضموم تشخيصاً: V02-6/م1)
          if (!projectRoot) throw new AiError('AI_PROVIDER_ERROR', `PROJECT_NOT_FOUND:${projectId}`, false);
          let processed = 0;
          let cancelled = false;
          // (W10-B/ن2): المقام يضبط فور البدء — لا نافذة تعرض فيها الخلية تقدم
          // التشغيلة السابقة فوق أمر حي (البسط 0 حتى إنجاز أول صفحة)
          this.patch({ chapterProgress: { done: 0, total: pages.length } });
          for (const pageId of pages) {
            // FR-T6-003 (S6-D): فحص الإلغاء بين الصفحات + بوابة الإيقاف المؤقت —
            // التوقف بدقة صفحة: نداء البوابة الطائر يُلغى بالإشارة، ولا صفحة
            // جديدة تُلتقط بعده (ملاحظة W9-A/م3: النداء الطائر يُلغى ولا "يكمل"
            // — signal مار للبوابة حرفياً)
            await this.waitIfPaused();
            if (token.signal.aborted) {
              cancelled = true;
              break;
            }
            const detectOk = await this.withRetry(
              'detect',
              async () => {
                const page = this.projects.getPageDb(projectId, pageId);
                if (!page || page.mode === 'editing') return; // Mode A صفحة: تخطي صامت موثق
                const result = await this.gateway.call(
                  'detection',
                  { image: await readImageRefContained(projectRoot, { path: page.originalPath }) },
                  // FR-T6-003 (S6-D): الإلغاء يبلغ البوابة نفسها (كان runId
                  // وحده — الأنبوب يمرر signal والوكيل لا)
                  { runId: `agent:${projectId}`, signal: token.signal },
                );
                const { db } = this.projects.openProject(projectId);
                try {
                  for (const r of result.regions) {
                    // P20-R2/PL3-166 (مراجعة مستقلة): مسار الوكيل كان يخزّن النسب المئوية كبكسل!
                    // نفس تحويل runtime.detect — وحدة العقد موحّدة 0-100
                    const bbox = {
                      x: Math.round((r.bbox.x / 100) * page.width),
                      y: Math.round((r.bbox.y / 100) * page.height),
                      w: Math.round((r.bbox.w / 100) * page.width),
                      h: Math.round((r.bbox.h / 100) * page.height),
                    };
                    this.projects.upsertRegion(db, {
                      id: `${pageId}:${r.id}`,
                      pageId,
                      type: r.type,
                      bbox,
                      // PHASE 13 (D05/E04): مضلع اصطناعي 24 رأساً حول bbox — نفس
                      // عقد runtime.detect (مولد موحد في maskOps — J01).
                      polygon: deriveDetectionPolygon(bbox),
                      direction: r.language === 'ar' ? 'rtl' : 'ltr',
                      // P15 (C01-11): scriptOf النقية — نفس مصدر الحقيقة الواحد للأنبوب والوكيل.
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
                  this.patch({ detectedRegions: this.state.detectedRegions + result.regions.length, currentPageId: pageId });
                } finally {
                  db.close();
                }
              },
              token.signal,
            );
            // (W9-A/م2 · W9-B/م1/م3): العد الصادق — الصفحة المُلغاة (withRetry
            // عادت false على AI_CANCELLED) والفاشلة بعد استنفاد المحاولات لا
            // تُحسبان إنجازاً؛ الرقم في الملاحظة والتقدم يطابق ما خُزّن فعلاً
            if (token.signal.aborted) {
              cancelled = true;
              break;
            }
            if (detectOk) processed++;
            // FR-T6-004 (S6-I): تقدم حي صادق لحلقة الوكيل أيضاً — بسط يزيد لكل
            // صفحة مكتملة ومقام نطاق التشغيلة (لا {0,0} بعد اليوم)
            this.patch({ chapterProgress: { done: processed, total: pages.length } });
          }
          // (W9-B/م8 · W9-F/م11): الإلغاء ليس إنجازاً — VERIFY/completedOps
          // للخاتمة الطبيعية حصراً؛ الملغى يغادر بلا رقع إنجاز
          if (!cancelled) {
            this.patch({ phase: 'VERIFY', completedOps: this.state.completedOps + 1 });
          }
          // ملاحظة أمينة: الإلغاء والفشل الجزئي يُعلنان أعدادهما الفعلية —
          // الرقم يطابق ما خُزّن فعلاً لا ما مُرّ عليه (W9-A/م2 · W9-B/م1)
          if (cancelled) {
            return { note: `أُلغي الكشف بعد ${processed} من ${pages.length} صفحة.` };
          }
          if (processed < pages.length) {
            return { note: `اكتشف على ${processed} من ${pages.length} صفحة (${pages.length - processed} فشلت — راجع طابور المراجعة).` };
          }
          return { note: `اكتشف على ${pages.length} صفحة.` };
        } finally {
          // (W12-A/4أ): رقع السكون للمالك حصراً — أمر مُلغى استلم غيرُه النافذة
          // لا يدوس running:false فوق أمر حي
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) this.patch({ running: false, task: 'idle', phase: null });
        }
      }

      case 'apply-font': {
        const family = String(parsed.params.fontFamily ?? 'Noto Naskh Arabic');
        this.withPageDb(projectId, ctx.pageId, (db) => {
          const blocks = (db.prepare(`SELECT * FROM text_blocks`).all() as any[]).map((r) => ({ ...r, style: JSON.parse(r.style) }));
          for (const b of blocks) {
            b.style.fontFamily = family;
            db.prepare(`UPDATE text_blocks SET style = ? WHERE id = ?`).run(JSON.stringify(b.style), b.id);
          }
          db.prepare(
            `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
             VALUES (?, NULL, 'agent:apply-font', ?, ?, ?, 'agent', NULL, ?, 0)`,
          ).run(newId('h'), JSON.stringify({ family, count: blocks.length }), 'null', `تطبيق الخط ${family}`, Date.now());
        });
        return { note: `تم تطبيق الخط ${family}.` };
      }

      case 'typeset':
      case 'fix-formatting': {
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): نفس رفض التخمين — بلا فصل
        // صريح ولا صفحة يُرفض؛ النطاق الفارغ تماماً تلتقطه ملاحظة النطاق الفارغ
        // أدناه (W9-D/م2 — لا نجاح زائف على صفر صفحات)
        if (parsed.scope !== 'page' && !ctx.chapterId && !ctx.pageId) {
          return { note: 'حدد الفصل المستهدف (افتح صفحة منه أولاً) — لن أخمّن الفصل الأول.' };
        }
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        this.patch({ running: true, paused: false, task: 'typesetting', phase: 'EXECUTE' });
        try {
          if (!this.shaper) this.shaper = await this.acquireShaper();
          // PHASE 10 (S4-003): التسجيل يحل fontFamily لكل كتلة داخل layout()
          const registry = this.fontRegistry ??= FontRegistry.create(this.fontsDir);
          const engine = new TextLayoutEngine(this.shaper, registry.defaultFontPath(), registry);
          const pages = this.scopePages(projectId, ctx, parsed.scope);
          // (W9-B/م7): النطاق الفارغ يُعلن صادقاً ويصفّر التقدم
          if (pages.length === 0) {
            this.patch({ chapterProgress: { done: 0, total: 0 } });
            return { note: 'لا صفحات في النطاق المستهدف.' };
          }
          let processed = 0;
          let cancelled = false;
          // (W10-B/ن2): المقام فور البدء — مرآة الحلقة الكشفية أعلاه
          this.patch({ chapterProgress: { done: 0, total: pages.length } });
          for (const pageId of pages) {
            // FR-T6-003 (S6-D): توكن الإلغاء + بوابة الإيقاف المؤقت بين الصفحات
            await this.waitIfPaused();
            if (token.signal.aborted) {
              cancelled = true;
              break;
            }
            const { db } = this.projects.openProject(projectId);
            try {
              const blocks = this.projects.getTextBlocks(db, pageId);
              const page = this.projects.getPageById(db, pageId);
              // P18-R1 (wave-2): الطبقات مرة لكل صفحة بجوار جلب blocks/page — للحلّال الموحد
              const layers = this.projects.getLayers(db, pageId);
              for (const b of blocks) {
                const region = b.regionId ? this.getRegion(db, b.regionId) : null;
                // P18-R1 (wave-2 · ADR-0019 §5): توحيد الحلّال — كتلة بلا region لها layer.bbox
                // (إغلاق فجوة H05-M2)؛ بدائل null-page القائمة 800/1200 محفوظة بالبت
                const layer = b.layerId ? layers.find((l) => l.id === b.layerId) : undefined;
                const box = resolveTextBox(region, layer, page ?? { width: 800, height: 1200 });
                // STAGE 04 · PHASE 05: النموذج الموحد — الناتج مصنَّف (ok/empty/invalid)
                const res = await engine.layout(b.text, { w: box.w, h: box.h }, b.style);
                if (res.kind === 'empty') continue; // NEW-03-02: فقاعة فارغة — لا تصغير ولا حفظ
                if (res.kind === 'invalid') {
                  // NEW-03-01/03: مدخل فاسد — صف مراجعة صريح لا جواب صامت
                  this.patch({
                    reviewQueue: [...this.state.reviewQueue, {
                      pageId,
                      reason: `كتلة نص بمدخلات غير صالحة (${res.issues.map((i) => i.code).join(', ')})`,
                    }],
                  });
                  continue;
                }
                const style = { ...b.style, fontSize: res.fontSize };
                this.projects.upsertTextBlock(db, { ...b, style, renderedAt: new Date().toISOString() });
                if (res.overflow) {
                  this.patch({ reviewQueue: [...this.state.reviewQueue, { pageId, reason: 'نص يفيض عن الفقاعة حتى بأصغر حجم' }] });
                }
                // P18-R1 (wave-2 · D5): توازن العوازل — صف مراجعة استشاري غير حاجب
                // بنمط علم الفيض القائم (X9a سلوك معرَّف لا رفض)
                const bal = isolateBalance(typeof b.text === 'string' ? b.text : '');
                if (!bal.balanced && bal.advisories) {
                  this.patch({ reviewQueue: [...this.state.reviewQueue, { pageId, reason: bal.advisories.map((a) => a.message).join('؛') }] });
                }
              }
              this.patch({ currentPageId: pageId, completedOps: this.state.completedOps + 1, phase: 'VERIFY' });
            } finally {
              db.close();
            }
            processed++;
            // FR-T6-004 (S6-I): التقدم الحي لحلقة التنضيد كذلك
            this.patch({ chapterProgress: { done: processed, total: pages.length } });
          }
          // ملاحظة أمينة بالإلغاء — لا ادعاء إنجاز
          return {
            note: cancelled
              ? `أُلغي التنضيد بعد ${processed} من ${pages.length} صفحة.`
              : 'تم التنضيد/التصحيح.',
          };
        } finally {
          // (W12-A/4أ): الملكية تحرس رقع السكون — مرآة الكشف أعلاه
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) this.patch({ running: false, task: 'idle', phase: null });
        }
      }

      case 'retry-page': {
        const pageId = ctx.pageId;
        if (!pageId) return { note: 'حدد صفحة.' };
        // STAGE 06 · PHASE 04 (FR-T6-003): نافذة توكن للأمر — stop() يجهضها ويُلغي
        // المهمة عبر control (لا حلقة محلية هنا تفحص التوكن بين صفحات)
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        this.patch({ running: true, paused: false, task: 'exporting', phase: 'EXECUTE' });
        try {
          const job = await this.pipelines.run(
            {
              projectId,
              chapterId: ctx.chapterId,
              pageIds: [pageId],
              pipeline: 'editing',
              options: { runCleanup: false, runQc: true, exportFormat: null },
            },
            // STAGE 06 · PHASE 04 (FR-T6-003/004): نفس خطافي الإشراف — jobId
            // عند البدء وتقدم حي (total=1 للاستهداف الصفحي)
            {
              onJobId: (jobId) => {
                this.currentJobId = jobId;
                this.patch({ currentJobId: jobId });
              },
              onEvent: (kind, data) => this.onJobEvent(kind, data),
            },
          );
          return { jobId: job.id, note: `إعادة معالجة الصفحة — انتهت بحالة: ${job.status}.` };
        } finally {
          // (W12-A/4أ): الملكية تحرس رقع السكون وتحرير النافذة
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) {
            this.currentJobId = null;
            // (W9-A/م5): لا تسريب task/phase — السكون يعيد الخلية كما في detect/typeset
            this.patch({ running: false, currentJobId: null, task: 'idle', phase: null });
          }
        }
      }

      case 'run-pipeline': {
        const pipeline = (parsed.params.pipeline as 'editing' | 'translation') ?? 'editing';
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): نطاق الفصل بلا فصل صريح يُرفض
        // أميناً هنا قبل بلوغ الأنبوب (CHAPTER_TARGET_REQUIRED هناك — الرفضان
        // متكاملان: الوكيل يوجه بالتوجيه والأنبوب يحرس العقد)
        if (parsed.scope !== 'page' && !ctx.chapterId) {
          return { note: 'حدد الفصل المستهدف (افتح صفحة منه أولاً) — لن أخمّن الفصل الأول.' };
        }
        const pageIds = parsed.scope === 'page' && ctx.pageId ? [ctx.pageId] : null;
        // STAGE 06 · PHASE 04 (FR-T6-003 · إصلاح W9-A/م7): نافذة التوكن هنا
        // لنداءات بوابة الوكيل المباشرة حصراً (لا شيء منها في هذا القصد) —
        // إلغاء مهمة الأنبوب نفسها يسلك مسار control('cancel') في stop() الذي
        // يجهض AbortController خاصاً بالأنبوب (runtime)؛ لا حاجة لحلقة محلية
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        // (W9-A/م10): task/phase حيّان أثناء التشغيل — «idle» كانت تكذب على اللوحة
        const task: AgentTask = pipeline === 'translation' ? 'translating' : 'typesetting';
        this.patch({ running: true, paused: false, task, phase: 'EXECUTE', currentJobId: null });
        try {
          const job = await this.pipelines.run(
            {
              projectId,
              chapterId: ctx.chapterId,
              pageIds,
              pipeline,
              // STAGE 06 · PHASE 04 (FR-T6-006 · S6-E): runCleanup:false دائماً —
              // كان يُطلب لمسار editing فيدفع حتى ينكسر منتصفاً عند إطفاء
              // كتابة التنظيف (S5-005)؛ الأنبوب الآن يرفض أي طلب cleanup قبل
              // أي كلفة، والوكيل لا يطلبه أصلاً (خيار التنظيف عبر الطور 16
              // المستقبلي وقناة المراجعة الصريحة — ليس عبر الأنبوب)
              options: { runCleanup: false, runQc: true, exportFormat: null },
            },
            {
              // FR-T6-003 (S6-A): jobId مكشوف عند البدء — currentJobId يُبث حياً
              // قبل أي خطوة فتعمل stop/pause/resume طوال التشغيل
              onJobId: (jobId) => {
                this.currentJobId = jobId;
                this.patch({ currentJobId: jobId });
              },
              // FR-T6-004 (S6-I): chapterProgress من أحداث المنسق نفسها —
              // job-started يضبط المقام وprogress@export يزيد البسط
              onEvent: (kind, data) => this.onJobEvent(kind, data),
            },
          );
          // ملاحظة أمينة: run ينتظر الاكتمال — فالإعلان يذكر الحالة النهائية
          // لا «بدأ» الزائفة (الإشراف الحي كان يصل عبر الحدث لا الملاحظة)
          return { jobId: job.id, note: `انتهى المسار (${pipeline}) بحالة: ${job.status}.` };
        } finally {
          // (W12-A/4أ): الملكية تحرس رقع السكون وتحرير النافذة
          const stillOwner = this.runAbort === token;
          this.endRun(token);
          if (stillOwner) {
            this.currentJobId = null;
            // (W9-A/م5/م10): إعادة السكون كاملة — لا تسريب task/phase بعد الاكتمال
            this.patch({ running: false, currentJobId: null, task: 'idle', phase: null });
          }
        }
      }

      // ---- P23/PL3-002: قصدود التحرير المتقدم تنفّذ فعلياً (كانت تسقط إلى ملاحظة تخطيط) ----
      case 'find-replace': {
        if (!ctx.pageId) return { note: 'حدد صفحة أولاً.' };
        // استخراج البحث/الاستبدال من الأمر الطبيعي: «استبدل X بـ Y»
        const m = /(?:استبدل[ي]?ت?م?ن?|ابحث عن)\s+(.+?)\s+(?:ب|بال|إلى)\s+(.+)/.exec(ctx.raw);
        if (!m) return { note: 'صيغة الأمر: «استبدل <النص> بـ <البديل>».' };
        const { applied, plan } = engines.applyPageFindReplace(
          this.projects, projectId, ctx.pageId, m[1]!, m[2]!,
          { scope: 'page', regex: false, caseSensitive: true, wholeWord: false, field: 'arabic' }, 'agent',
        );
        return { note: applied > 0 ? `استُبدل في ${applied} كتلة.` : `لا تطابقات. ${plan.errors.join(' ')}`.trim() };
      }
      case 'batch-format': {
        if (!ctx.pageId) return { note: 'حدد صفحة أولاً.' };
        const { applied } = engines.applyPageBatchFormat(this.projects, projectId, ctx.pageId, { style: {} }, 'agent');
        return { note: `وُحّد التنسيق على ${applied} كتلة.` };
      }
      case 'mask-op': {
        if (!ctx.pageId) return { note: 'حدد صفحة ومنطقة أولاً.' };
        const page = this.projects.getPageDb(projectId, ctx.pageId);
        const { db } = this.projects.openProject(projectId);
        let regionBbox: { x: number; y: number; w: number; h: number } | null = null;
        let regionId = ctx.regionId;
        try {
          if (!regionId) regionId = this.firstRegion(db, ctx.pageId);
          const regions = this.projects.getRegions(db, ctx.pageId);
          regionBbox = regions.find((r) => r.id === regionId)?.bbox ?? null;
        } finally {
          db.close();
        }
        if (!regionBbox) return { note: 'لا منطقة للتعامل معها.' };
        const { paintedPx } = engines.applyMaskStrokes(
          this.projects, projectId, ctx.pageId,
          `${ctx.pageId}:mask:agent`, [{ tool: 'rect', points: [], radius: 0, box: regionBbox }],
          page?.width ?? 1000, page?.height ?? 1400, 'replace', 'agent',
        );
        return { note: `طلّب القناع على المنطقة (${paintedPx} بكسل) — جاهز للتنظيف السحابي.` };
      }
      case 'bubble-fit': {
        if (!ctx.pageId) return { note: 'حدد صفحة ومنطقة أولاً.' };
        if (!this.shaper) this.shaper = await this.acquireShaper();
        const { db } = this.projects.openProject(projectId);
        try {
          const blocks = this.projects.getTextBlocks(db, ctx.pageId);
          const regions = this.projects.getRegions(db, ctx.pageId);
          const regionId = ctx.regionId ?? this.firstRegion(db, ctx.pageId);
          const region = regions.find((r) => r.id === regionId);
          const block = blocks.find((b) => b.regionId === regionId) ?? blocks[0];
          if (!region || !block) return { note: 'لا نص/منطقة للملاءمة.' };
          // PHASE 11 — تقارب مسار الوكيل على المحرك الواحد (PL3-095/P09-A09-D3):
          // كانت الملاءمة تقيس بمخزن واحد اتجاه 'rtl' صلب بلا نمط الكتلة (عائلة/
          // ميزات/محاور/سلسلة احتياط) وبـ lineHeight 1.6 صلبة وبانهيار الفقرات —
          // كل مسارات الانحراف الأربعة. الآن: engine.layout بالنمط الكامل.
          // PHASE 12 (P12-F05/B03 §4-5): إحلال margin اليدوي بpadding عبر النمط —
          // يغلق «انحراف الإحداثين» (ملاءمة على inner مقابل تصدير على bbox الكامل):
          // ww/wh من المحرك نفسه، وpadding يُثبَّت في صف الكتلة فيتطابق الحفظ/التصدير.
          const registry = this.fontRegistry ??= FontRegistry.create(this.fontsDir);
          const engine = new TextLayoutEngine(this.shaper, registry.defaultFontPath(), registry);
          // PHASE 13 (C01-1/E02): المنطقة القابلة للكتابة من هندسة inscribed —
          // المضلع (المشتق عند الكشف — D05) يُحوّل حشيةً رباعية محسوبة داخل
          // bbox فيُمرر للمحرك كpadding (صفر تعديل محرك — برهان E01 57/57).
          // بلا مضلع: هوية P12 بالبت (userPad الافتراضي كما هو — كناري الوكيل في agent.test.ts).
          // الفاسد يُعلن SHAPE_INVALID ويسقط bbox كنسياً (إعلان لا توقف — F06).
          const userPad: import('@shared/typesetting/model').Padding =
            (block.style as { padding?: import('@shared/typesetting/model').Padding }).padding ??
            { top: 4, right: 4, bottom: 4, left: 4 };
          const shape = classifyRegionShape(region);
          const badShape = region.polygon !== null && shape === null;
          // P14-CP4 (S17 · C03 §4 · E02): إدراك الكومة في اشتقاق الرباعية — بوابة
          // العقد ثم effectAwareQuad (بلا كومة ∨ محايدة ⇒ تعبير P13 حرفياً — كناري
          // كناري الوكيل لا يتحرك: نفس النداء بمفتاح الكاش نفسه)؛ الفاسدة ⇒ undefined
          // + علم EFFECTS_INVALID أدناه (رسم بلا تأثيرات — إعلان لا توقف).
          const rawStack = (block.style as { effects?: unknown }).effects;
          const stackVerdict = rawStack == null ? null : validateEffectStackV2(rawStack);
          const stack = rawStack != null && stackVerdict?.ok ? (rawStack as TextEffectStack) : undefined;
          // P20/ADR-0022 (widthAtY): الشكل بياناتً في shapeProfile نسبياً للصندوق
          // (صندوق النداء ≡ region.bbox أبعاداً وأصلاً) والحشية الخام user⊕effect
          // (mergePad: كومة صفرية ⇒ userPad بالمرجع)؛ المحرك يلف بالبانديات السطرية
          // الموسّطة ويسترد الأفق المقيس. بلا شكل: userPad بالبت (توافقية رجعية).
          const pad: import('@shared/typesetting/model').Padding =
            shape ? mergePad(userPad, effectPadOf(stack)) : userPad;
          const profile20 = shape ? effectAwareProfile(shape, region.bbox, stack) : undefined;
          // PHASE 13 (C03): أرضية القراءة 10 عالمياً — بدل 8 الصمّاء (تغلق فجوة
          // fit@8/export@10 — S4-018) مع احترام أرضية أشد من نمط الكتلة (G02 it-3).
          const floor = Math.max(block.style.minFontSize ?? 0, MIN_READABLE_FONT_PX);
          const res = await engine.layout(block.text, { w: region.bbox.w, h: region.bbox.h }, {
            ...block.style,
            padding: pad,
            shapeProfile: profile20 ?? undefined,
            minFontSize: floor,
            fontSize: block.style.fontSize,
          });
          if (res.kind === 'empty') return { note: 'فقاعة فارغة — لا ملاءمة ولا حفظ (NEW-03-02).' };
          if (res.kind === 'invalid') {
            this.patch({
              reviewQueue: [...this.state.reviewQueue, {
                pageId: ctx.pageId,
                reason: `ملاءمة بمدخلات غير صالحة (${res.issues.map((i) => i.code).join(', ')})`,
              }],
            });
            return { note: `ملاءمة مرفوضة: ${res.issues.map((i) => i.code).join(', ')}` };
          }
          // P12-F05: النسب على الشريط الكتابي (ww/wh — لا inner اليدوي) والحبر
          // الصادق: visualOverflow يفجّر المراجعة (القصّ غير مشروط عند bbox — B06)،
          // وrequiredScale يغطي الحبر كاملاً (inkHeight من inkBottomPx − pad.top).
          // P13: pad هنا هو الفعّال (المشتق عند الشكل) فالفيض يقاس على الشريط
          // الحقيقي للمنطقة — إغلاق هروب 115.9px خارج المنحنى (A06).
          const ww = region.bbox.w - pad.left - pad.right;
          const wh = region.bbox.h - pad.top - pad.bottom;
          const wRatio = Math.max(0, ...res.lines.map((l) => l.width)) / Math.max(1, ww);
          const hRatio = res.heightPx / Math.max(1, wh);
          const inkRatio =
            res.inkBottomPx !== undefined ? (res.inkBottomPx - pad.top) / Math.max(1, wh) : hRatio;
          const fit = {
            fontSize: res.fontSize,
            fits: !res.overflow && res.visualOverflow !== true,
            requiredScale: Math.max(1, wRatio, hRatio, inkRatio),
            emergencyBreaks: res.emergencyBreaks === true,
          };
          const beforeSize = block.style.fontSize;
          // P13-C05/E02: أعلام المراجعة الأربعة بأنواع موحدة (قوالب عربية مغلقة):
          // OVERFLOW_GEO (فيض هندسي على الشريط المشتق) · OVERFLOW_INK (حبري —
          // visualOverflow) · FLOOR_REACHED (استنفاد الملاءمة عند الأرضية) ·
          // SHAPE_INVALID (مضلع فاسد — قبل كل شيء). إعلان لا توقف في كل الأحوال.
          const flags: string[] = [];
          if (badShape) flags.push(`SHAPE_INVALID:منطقة ${regionId}: مضلع فاسد — سقطت الملاءمة إلى bbox`);
          // P14-CP4 (E02 §2-ب): العضو الخامس — كومة فاسدة سقطت كلياً (غير مشروط
          // بـ!fit.fits — بنمط SHAPE_INVALID: إعلان دائماً لا يوقف).
          if (rawStack != null && stackVerdict != null && !stackVerdict.ok) {
            flags.push(`EFFECTS_INVALID:منطقة ${regionId}: سقطت كومة التأثيرات كلياً (${stackVerdict.issues[0]?.code ?? 'EFFECTS_ELEMENT_INVALID'} — ${stackVerdict.errors[0] ?? 'كومة غير صالحة'}) — رُسم النص بلا أي تأثير`);
          }
          // P15 (C01-9 · B04-ج · F03/G04): استهلاك res.tofu في الوكيل — علم السبب
          // فوق بوق الأنبوب (يغلق فجوة التوفو الصامت في قناة الوكيل — B04-خطر-8).
          // نطاق الكشف Han+Kana حصراً (Hangul مستثنى — إنذار كاذب بعد إضافة SC)؛
          // fontTried بbasename لا المسار المطلق (F03-2)؛ tofuCount غليفات (F03-3).
          if (res.tofu) {
            const cjk = res.tofu.codepoints.filter(
              (c) => (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3040 && c <= 0x30ff),
            );
            if (cjk.length > 0) {
              flags.push(`CJK_FONT_MISSING:منطقة ${regionId}: CJK بلا خط في السلسلة (جرّب: ${res.tofu.fontTried.map((f) => basename(f)).join('، ')}) — سيرسم ${res.tofu.count} توفو؛ أضف خطاً صينياً`);
            }
          }
          if (!fit.fits) {
            if (res.overflow) flags.push(`OVERFLOW_GEO:منطقة ${regionId}: النص يجاوز الشريط الكتابي المشتق (تكبير ×${fit.requiredScale.toFixed(3)})`);
            if (res.visualOverflow === true) flags.push(`OVERFLOW_INK:منطقة ${regionId}: الحبر يجاوز الشريط (inkBottomPx=${res.inkBottomPx?.toFixed(1) ?? '؟'}px) — القصص شبكة أمان عند bbox (ADR-0014)`);
            if (fit.fontSize <= floor) flags.push(`FLOOR_REACHED:منطقة ${regionId}: وصلت أرضية القراءة (${floor}px) والنص لا يلائم — يتطلب مراجعة بشرية`);
          }
          if (flags.length > 0) {
            this.patch({
              reviewQueue: [...this.state.reviewQueue, ...flags.map((reason) => ({ pageId: ctx.pageId!, reason }))],
            });
          }
          this.projects.upsertTextBlock(db, {
            ...block,
            // P13-E06 (خيار-2): يُحفظ userPad فقط لا الحشية المشتقة — منعاً للطيّ
            // التراكمي (ملاءمة تلو ملاءمة كانت ستقرأ quad السابق كuserPad —
            // كاشف H03/M10)؛ التصدير يشتق طازجاً من polygon نفسه (نفس القيم).
            style: { ...block.style, fontSize: fit.fontSize, padding: userPad } as typeof block.style,
          });
          // P23/V4: أثر تراجع لملاءمة الفقاعة (كان يكتب بلا سجل)
          this.projects.addHistory(db, {
            projectId, pageId: ctx.pageId,
            kind: 'agent:bubble-fit', payload: { regionId, fontSize: fit.fontSize },
            inverse: { regionId, fontSize: beforeSize },
            label: `ملاءمة فقاعة (${beforeSize}→${fit.fontSize})`, actor: 'agent', providerId: null,
            ts: Date.now(), revision: (db.prepare(`SELECT COALESCE(MAX(revision), 0) r FROM history`).get() as any).r + 1,
          });
          return {
            note: `ملاءمة الفقاعة: الحجم ${fit.fontSize} (${fit.fits ? 'يلائم' : `يحتاج تكبير ×${fit.requiredScale.toFixed(3)}`})${fit.emergencyBreaks ? ' — بكسر طارئ للكلمات الطويلة' : ''}${shape ? ' — هندسة inscribed' : ''}.${flags.length > 0 ? ` (${flags.length} تنبيه${flags.length > 1 ? 'ات' : ''} مراجعة)` : ''}`,
          };
        } finally {
          db.close();
        }
      }
      case 'region-edit': {
        if (!ctx.pageId) return { note: 'حدد صفحة ومنطقة أولاً.' };
        const { db } = this.projects.openProject(projectId);
        let regionId = ctx.regionId;
        try {
          if (!regionId) regionId = this.firstRegion(db, ctx.pageId);
        } finally {
          db.close();
        }
        if (!regionId) return { note: 'لا منطقة.' };
        const res = engines.applyRegionEdit(
          this.projects, projectId, ctx.pageId,
          { kind: 'associate', regionId, bubbleId: (parsed.params.bubbleId as string) ?? null, previousBubbleId: null },
          'agent',
        );
        return { note: res.applied ? 'تم الربط بالفقاعة.' : `لم يُطبق: ${res.note}` };
      }
      case 'proofread':
      case 'review-alternatives': {
        // تدقيق/بدائل = نداء سحابي (قدرة context) — ممنوع في وضع التحرير فقط (قاعدة Mode A)
        const meta = this.projects.getMeta(projectId);
        if (meta?.mode === 'editing') {
          return { note: 'المشروع في وضع التحرير فقط — التدقيق السحابي متاح عند تفعيل وضع الترجمة.' };
        }
        if (!ctx.pageId) return { note: 'حدد صفحة أولاً.' };
        const pairs = engines.collectPairs(this.projects, projectId, ctx.pageId);
        if (pairs.length === 0) return { note: 'لا نصوص للتدقيق على هذه الصفحة.' };
        // STAGE 06 · PHASE 04 (FR-T6-003 · S6-D): نداء بوابة الوكيل الأخير يحمل
        // signal أيضاً — «تمرير AbortSignal لكل استدعاء بوابة» بلا استثناء
        const token = this.beginRun();
        if (!token) return { note: 'أمر جارٍ — أوقفه أولاً بزر الإيقاف أو انتظر اكتماله.' };
        try {
          const summary = parsed.intent === 'proofread'
            ? await engines.proofreadViaGateway(this.gateway, `agent:${projectId}`, pairs, token.signal)
            : await engines.alternativesViaGateway(this.gateway, `agent:${projectId}`, pairs, token.signal);
          return { note: summary.slice(0, 500) || 'اكتمل التدقيق.' };
        } catch (e) {
          if (e instanceof AiError && e.code === 'AI_CAPABILITY_MISSING') {
            return { note: 'لا يوجد مزود مفعّل يوفر قدرة السياق — فعّل مزوداً من الإعدادات.' };
          }
          throw e;
        } finally {
          this.endRun(token);
        }
      }

      case 'cleanup':
      case 'review':
      default:
        return { note: `الأمر (${parsed.intent}) يتطلب تحديد نطاق أولاً — استخدم: اكتشف/نضّد/ثبّت الخط أو حدد صفحة.` };
    }
  }

  // ---- أدوات ----

  private scopePages(projectId: string, ctx: { chapterId: string | null; pageId: string | null }, scope: ParsedAgentCommand['scope']): string[] {
    const { db } = this.projects.openProject(projectId);
    try {
      if (scope === 'page' && ctx.pageId) return [ctx.pageId];
      // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): احتياط تخمين أول فصل حُذف — كان
      // يخمّن أول فصل بترتيب sort_order فيعالج الفصل الخطأ في المشاريع متعددة
      // الفصول؛ الفصل الآن صريح من السياق (الفصل المعروض في اللوحة) والرفض
      // بلا تصريح يحدث في قصدود الأوامر قبل هذه الدالة
      const chapterId = ctx.chapterId;
      if (!chapterId) return ctx.pageId ? [ctx.pageId] : [];
      return this.projects.listPages(db, chapterId).map((p) => p.id);
    } finally {
      db.close();
    }
  }

  private withPageDb(projectId: string, pageId: string | null, fn: (db: BetterSqlite3.Database, pageId: string | null) => void): void {
    const { db } = this.projects.openProject(projectId);
    try {
      fn(db, pageId);
    } finally {
      db.close();
    }
  }

  private firstRegion(db: BetterSqlite3.Database, pageId: string | null): string | null {
    if (!pageId) return null;
    const r = db.prepare(`SELECT id FROM regions WHERE page_id = ? LIMIT 1`).get(pageId) as any;
    return r?.id ?? null;
  }

  private getRegion(db: BetterSqlite3.Database, regionId: string): TextRegion | null {
    const r = db.prepare(`SELECT * FROM regions WHERE id = ?`).get(regionId) as any;
    return r ? { ...r, bbox: JSON.parse(r.bbox), locked: !!r.locked } : null;
  }

  /** حد محاولات صارم لكل عملية — لا حلقات لا نهائية (متطلب §9)
   *  STAGE 06 · PHASE 04 (FR-T6-003 · S6-D + إصلاح W9-A/م4): signal اختياري
   *  والعودة بوليانية — true: العملية أنجزت فعلاً؛ false: أُلغيت (رمي
   *  AI_CANCELLED بعد إجهاض — رحيل صامت: صفر failedOps وصفر طابور، إيقاف
   *  المستخدم قرار إشراف لا عيب) أو فشلت نهائياً (تُوثّق failedOps وطابور
   *  المراجعة كما قبل). خطأ حقيقي غير إلغائي بعد إجهاض لا يُبتلع — الفحص على
   *  كود AI_CANCELLED لا على حالة الإشارة وحدها */
  private async withRetry(op: string, fn: () => Promise<void>, signal?: AbortSignal): Promise<boolean> {
    let attempt = 0;
    while (attempt <= MAX_OP_RETRIES) {
      attempt++;
      try {
        await fn();
        return true;
      } catch (e) {
        // الإلغاء رحيل صمت — ليس فشلاً يوثّق
        if (signal?.aborted && e instanceof AiError && e.code === 'AI_CANCELLED') return false;
        const retryable = e instanceof AiError && e.retryable;
        if (!retryable || attempt > MAX_OP_RETRIES) {
          this.patch({ failedOps: this.state.failedOps + 1, reviewQueue: [...this.state.reviewQueue, { pageId: this.state.currentPageId ?? '', reason: `فشل ${op}: ${e instanceof Error ? e.message : String(e)}` }] });
          return false; // لا يوقف بقية الفصل — يدرج في طابور المراجعة
        }
        this.patch({ retryCount: this.state.retryCount + 1 });
      }
    }
    return false;
  }
}

function idleState(): AgentState {
  return {
    projectId: null,
    task: 'idle',
    currentPageId: null,
    phase: null,
    detectedRegions: 0,
    completedOps: 0,
    failedOps: 0,
    pendingOps: 0,
    providerId: null,
    retryCount: 0,
    confidence: null,
    chapterProgress: { done: 0, total: 0 },
    reviewQueue: [],
    running: false,
    paused: false,
    autonomy: 'manual',
    // STAGE 06 · PHASE 04 (FR-T6-003): عضو الإشراف الحي — null في السكون
    currentJobId: null,
  };
}

export type { WorkMode };
