// ipc.ts — تركيب الخدمات + تسجيل قنوات IPC (طبقة الوصل — تستورد electron عمداً) (PHASE 12)
import { ipcMain, safeStorage, type BrowserWindow } from 'electron';
import { enqueueReviewItem, listReviewQueue, decideReviewItem, countOpenReviewItems, getOpenReviewItem, settleReviewItem } from './services/queue/queueStore';
import { validateQueueListRequest, validateQueueDecideRequest } from '@shared/contracts/queueChannels';
import { join, extname } from 'node:path';
import { mkdirSync } from 'node:fs';
import Database from 'better-sqlite3';
import { IPC } from '@shared/contracts/ipc';
import type { JobRecord } from '@shared/domain/types';
import type { AutonomyLevel } from '@shared/domain/types';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
// P15 (C01-9 · S07): بوابة قيمة سياسة الأرقام — الوحدة النقية (CP0 · S01).
import { isDigitPolicy } from '@shared/domain/digits';
import { classifyRegionShape } from '@shared/typesetting/bubbleShape';
// P19 (إغلاق NEW-15-C01-02): التصدير اليدوي يمر عبر effectAwareQuad — مرآة
// عقد runtime.export (لا inscribedPadding خام بعد اليوم: كومة غير محايدة كانت
// تُقصّ حبر التأثيرات في export:run بينما الأنبوب يحفظه — «مشروع واحد، قصّان»).
import { effectAwareProfile, effectPadOf, mergePad } from '@shared/typesetting/effectPad';
// PHASE 14 (S24 · E04): بوابة قناة التأثيرات تستدعي المدقق النهائي من العقد المشترك.
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
// P07-F07 (FR-T5-007 · S5-011): بوابة قناة القناع تستدعي المدقق النقي من المشترك —
// رفض مصنَّف بصوت INVALID_INPUT:<code>@<field> قبل لمس المحرك (إغلاق ثغرة 1e10:
// Number.isInteger(1e10)===true — فالسقف ≤12000 هو الفحص الحامل للحمل).
import { validateMaskStrokesRequest } from '@shared/cleaning/maskStrokes';
// STAGE 05 · PHASE 16 (S5-006 · تحكيم 16-3): مدققات عائلة التنظيف النقية +
// المعالجات الخالية من Electron — التسجيل رقيق (تحقق ← فتح ← نداء ← إغلاق).
import {
  validateCleanupPageStateRequest,
  validateCleanupCandidateImageRequest,
  validateCleanupReviewRequest,
  validateCleanupRunRequest,
  validateCleanupWorkingImageRequest,
  validateCleanupUndoRedoRequest,
  validateMaskCreateRequest,
  validateMaskEditRequest,
  validateMaskDocumentTargetRequest,
  validateRepairPreviewRequest,
  validateRepairRunRequest,
} from '@shared/contracts/cleanupChannels';
import type {
  CleanupPageStateRequest,
  CleanupCandidateImageRequest,
  CleanupReviewRequest,
  CleanupRunRequest,
  CleanupUndoRedoRequest,
  CleanupWorkingImageRequest,
  MaskCreateRequest,
  MaskEditRequest,
  MaskDocumentTargetRequest,
  RepairPreviewRequest,
  RepairRunRequest,
} from '@shared/contracts/cleanupChannels';
import {
  handleCleanupPageState,
  handleCleanupCandidateImage,
  handleCleanupReview,
  handleCleanupRun,
  handleCleanupWorkingImage,
  handleCleanupUndo,
  handleCleanupRedo,
  handleMaskCreate,
  handleMaskEdit,
  handleMaskPreview,
  handleMaskState,
  handleRepairPreview,
  handleRepairRun,
} from './services/cleaning/cleanupIpc';
import { openAppDb, newId } from './db/database';
import { ProjectService } from './services/projects/projectService';
import { ImportService, SUPPORTED_ARCHIVE_EXTENSIONS } from './services/import/importService';
import type { ImportRunRequest, FindReplaceRequest, BatchFormatRequest, TextLayoutRequest, FxRenderRequest } from '@shared/contracts/ipc';
import * as engines from './services/editor/engineDispatch';
import type { MaskStroke, RegionEditOp, TextEffectStack } from '@shared/editor/ballon';
import { ProviderRegistry } from './services/ai/providerRegistry';
import { AiGateway, InMemoryUsageStore } from './services/ai/gateway';
import type { SecretVault } from './services/ai/secureStore';
import { MemoryVault, DevFileVault } from './services/ai/secureStore';
import { SettingsService } from './services/settings/settingsService';
import { ShapingService } from './services/typesetting/shaping';
import { PipelineRuntime } from './services/pipeline/runtime';
import { ZenithAgent } from './services/agent/zenithAgent';
import { FontRegistry } from './services/typesetting/fontRegistry';
// P16-E03 (FR-T4-013 · S4-005 شقه الثاني): المعالج المستخرج لقناة text:layout —
// هابط من الحاضنة D05 (المُبرهن 57/57) بنمط engineDispatch: دالة نقية
// قابلة للاختبار بلا إلكترون (C06-§6)؛ المحرك كخدمة عبر layout.ts (صنف المحرك).
import { computeTextLayout, resolveTextBox } from './services/typesetting/computeTextLayout';
// P17-R1 (FR-T4-014 «تكامل العرض» · قرار D3/D6/D8): المعالج المستخرج لقناة
// fx:v1 — رندر التأثيرات بمحرك الحقيقة (renderEffectsSvg+rasterizeEffects)
// فوق computeTextLayout نفسه؛ نقيع بنمط E03 أعلاه (LRU داخلي بسقف 32 — D6).
import { computeEffectsRender } from './services/typesetting/computeEffectsRender';
import { parseAgentCommandSmart } from './services/agent/nlCommand';
import { ExportService } from './services/export/exportService';
import { assertExportContainment, isPathInside } from './services/security/containment';
// P15 (C01-9): AiError لبوابة قيمة سياسة الأرقام — رفض مصنَّف بصوت (S07).
import { AiError, redact } from './services/ai/errors';
import type { UsageRecord } from '@shared/contracts/ai';

/** STAGE 06 · PHASE 04 (FR-T6-003 — الإشراف الحي): الأنواع الحية المبثوثة
 * للرندرر عبر event:job:progress — توسيع موثق لمرشح الفازة 03 الأربعة
 * (progress/job-completed/job-failed/job-paused): بداية المهمة وصفحاتها
 * الجارية والمكتملة والفاشلة والاستئناف والإلغاء. (W9-F/م2): job-interrupted
 * يُستثنى عمداً — منبعه الوحيد مسح الإقلاع sweepInterruptedJobs (كتابة DB
 * مباشرة عند البناء قبل توصيل أي نافذة) فلا مصدر حياً له؛ يستقر في
 * job_events للقراءة التاريخية. بقية الأنواع (step-* التفصيلية وwarn
 * وresume-skipped…) حكراً على job_events التاريخية — المرشح مقصود لا شامل. */
const LIVE_JOB_EVENT_KINDS = new Set([
  'progress',
  'job-started',
  'job-completed',
  'job-failed',
  'job-paused',
  'job-resumed',
  'job-cancelled',
  'page-started',
  'page-done',
  'page-failed',
]);

/** مخزن مفاتيح عبر safeStorage (DPAPI على Windows) — النموذج المعتمد من تدقيق KŌMA Electron (A5) */
class SafeStorageVault implements SecretVault {
  constructor(private dir: string) {
    mkdirSync(dir, { recursive: true });
  }
  private file(id: string) {
    if (/[\\/\0]/.test(id)) throw new Error('BAD_SECRET_ID');
    return join(this.dir, `${id}.bin`);
  }
  async set(id: string, secret: string) {
    const { writeFileSync } = await import('node:fs');
    const buf = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(secret)
      : Buffer.from(secret, 'utf8');
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('SECURE_STORAGE_UNAVAILABLE — رفض الحفظ بدل تخزين نص صريح (ADR-0005)');
    }
    writeFileSync(this.file(id), buf, { mode: 0o600 });
  }
  async get(id: string) {
    const { existsSync, readFileSync } = await import('node:fs');
    const f = this.file(id);
    if (!existsSync(f)) return null;
    const buf = readFileSync(f);
    return safeStorage.decryptString(buf);
  }
  async delete(id: string) {
    const { existsSync, rmSync } = await import('node:fs');
    if (existsSync(this.file(id))) rmSync(this.file(id));
  }
  async list() {
    const { readdirSync } = await import('node:fs');
    return readdirSync(this.dir).filter((f) => f.endsWith('.bin')).map((f) => f.replace(/\.bin$/, ''));
  }
  backendName(): string {
    return `safeStorage (${safeStorage.isEncryptionAvailable() ? 'encrypted' : 'UNAVAILABLE'})`;
  }
}

export class ZenithBackend {
  appDb: Database.Database;
  projects: ProjectService;
  registry: ProviderRegistry;
  gateway: AiGateway;
  settings: SettingsService;
  usageStore = new InMemoryUsageStore();

  /** PHASE 16 (S5-006): مسار مشروع من الخدمة — للمعالجات الرقيقة (dirPath
   *  مصدر الحقيقة الوحيد؛ getMeta يرمي PROJECT_NOT_FOUND بنفسه عند الغياب). */
  private projectDirOf(projectId: string): string {
    const meta = this.projects.getMeta(projectId);
    if (!meta) throw new Error(`PROJECT_NOT_FOUND:${projectId}`);
    return meta.dirPath;
  }

  /** PHASE 16: تضييق الطلب بعد نجاح مدقق العقد — نقطة الرفض الوحيدة أعلاه */
  private cleanupReq<T>(check: { ok: boolean; code?: string; field?: string; detail?: string }, req: unknown): T {
    if (!check.ok) {
      throw new Error(`INVALID_INPUT:${check.code}@${check.field}: ${check.detail}`);
    }
    return req as T;
  }
  shaper: ShapingService | null = null;
  pipelineRuntime: PipelineRuntime;
  agent: ZenithAgent;
  private usageLogs = new Map<string, UsageRecord[]>();
  private win: BrowserWindow | null = null;

  constructor(public userData: string) {
    this.appDb = openAppDb(join(userData, 'zenith.db'));
    // مراجعة R5: في الإنتاج لا نكتفٍ أبداً بمخزن نص صريح — إن تعذر safeStorage
    // نستخدم MemoryVault (الجلسة فقط) — الرفض بدل النص الصريح (ADR-0005)
    const vault: SecretVault =
      process.env.ZENITH_DEV === '1'
        ? new DevFileVault(join(userData, 'secure-store-dev'))
        : safeStorage?.isEncryptionAvailable?.()
          ? new SafeStorageVault(join(userData, 'secure-store'))
          : new MemoryVault();
    this.projects = new ProjectService(this.appDb, join(userData, 'projects'));
    this.registry = new ProviderRegistry(this.appDb, vault);
    this.settings = new SettingsService(this.appDb);
    this.gateway = new AiGateway(this.registry, {
      record: (u) => {
        this.usageStore.record(u);
        // مراجعة R2: الاستهلاك يُثبّت في قاعدة التطبيق (يبقى بعد الإغلاق)
        try {
          this.appDb
            .prepare(
              `INSERT OR IGNORE INTO api_usage (id, run_id, provider_id, capability, status, latency_ms, segments, in_tokens, out_tokens, images, cost_usd, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              u.id,
              u.runId,
              u.providerId,
              u.capability,
              u.status,
              u.latencyMs,
              u.segments,
              u.inTokens,
              u.outTokens,
              u.images,
              u.costUsd,
              u.createdAt,
            );
        } catch {
          /* جدول الاستخدام قد لا يكون بعد الترقية — يُنشأ أدناه */
        }
        const arr = this.usageLogs.get(u.runId.split(':')[0] ?? 'adhoc') ?? [];
        arr.push(u);
        this.usageLogs.set(u.runId.split(':')[0] ?? 'adhoc', arr);
        // STAGE 06 · PHASE 06 (إصلاح مركزي 1 — W2-J/م5): بث الاستخدام أفضل-جهد —
        // نافذة مدمرة/مغلقة ترمي من webContents.send فتُفشل ردّ record كله
        // (إدخال DB المجاور محمي أصلاً) فتتجمد تسوية حجوزات ميزانية الفصل؛
        // نفس عقيدة الأحداث في الأنبوب: خطاف يرمي لا يقتل مساراً
        try {
          this.win?.webContents.send(IPC.eventUsage, u);
        } catch {
          /* نافذة غير جاهزة — التاريخ في القاعدة يكفي */
        }
      },
      sum: () => ({ requests: 0, costUsd: 0, images: 0 }), // البوابة تجمع داخلياً
    });
    // جدول استخدام على مستوى التطبيق (يبقى بعد إعادة التشغيل)
    this.appDb.exec(`CREATE TABLE IF NOT EXISTS api_usage (
      id TEXT PRIMARY KEY, run_id TEXT NOT NULL, provider_id TEXT NOT NULL, capability TEXT NOT NULL,
      status TEXT NOT NULL, latency_ms INTEGER NOT NULL, segments INTEGER NOT NULL DEFAULT 0,
      in_tokens INTEGER, out_tokens INTEGER, images INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL, created_at TEXT NOT NULL)`);
    const settings = this.settings.get();
    // STAGE 06 · PHASE 06 (FR-T6-016): سقف الفصل يعبر إلى البوابة مع رفيقيه —
    // نقطة التمرير الوحيدة عند الإقلاع (نقطة إعادة التمرير: settingsSet أعلاه)
    this.gateway.setConfig({
      budgetUsd: settings.budgetUsd,
      maxRequestsPerRun: settings.maxRequestsPerRun,
      chapterBudgetUsd: settings.chapterBudgetUsd,
    });

    // STAGE 06 · PHASE 03 (FR-T6-002 · S6-J): المسح الإقلاعي — المهمات الحية
    // المتقادمة من جلسة منهارة تُعلَّم interrupted مع حدث job-interrupted قبل أي
    // تفاعل. fail-soft: فشل مسح مشروع لا يمنع الإقلاع أبداً (المسح داخل الخدمة
    // أيضاً per-project fail-soft — طبقتا حماية)
    try {
      this.projects.sweepInterruptedJobs();
    } catch {
      /* أفضل جهد — الإقلاع لا يتعطل */
    }

    const fontsDir = join(__dirname, '..', 'resources', 'fonts');
    this.fontsDir = fontsDir;
    this.pipelineRuntime = new PipelineRuntime({
      projects: this.projects,
      gateway: this.gateway,
      // P15 (C01-3أ · B01-7 · C01-18): قارئ الإعدادات — متاح تزامنياً عند البناء
      // (settingsService أُنشئ قبل بناء الخلفية) فحقن المنشئ يكفي؛ setShaper القائم في معالجي pipelineRun/agentCommand لا يُمس.
      settings: this.settings,
      shaper: null,
      fontsDir,
      onEvent: (job, kind) => {
        // STAGE 06 · PHASE 04 (FR-T6-003 — الإشراف الحي): توسيع المرشح الموثق
        // في الفازة 03 («محصورة عمداً بهذه الأربعة؛ الإشراف الحي يوسع هذا
        // المرشح») — القناة تدفع سجل JobRecord كاملاً والرندرر يرى: بداية
        // المهمة وصفحتها الجارية (page-started) وإنجاز الصفحات (page-done)
        // وعزل الفاشلة (page-failed) والاستئناف والإلغاء فور صدورها — الحدث
        // الكامل يبقى محفوظاً في job_events للقراءة التاريخية (jobs:events)
        // مهما توسع المرشح الحي.
        // STAGE 06 · PHASE 07 (FR-T6-010): منتج «سقف مستنفد» — فشل مهمة أنبوب
        // برفض ميزانية فصل يدرج بنداً واحداً مجمّداً (dedup) في طابور المشروع
        if (kind === 'job-failed' && job.error && String(job.error).includes('CHAPTER_BUDGET_')) {
          try {
            const { db: qdb } = this.projects.openProject(job.projectId);
            try {
              enqueueReviewItem(qdb, {
                family: 'chapter-budget',
                regionId: job.chapterId ?? '',
                reasonCode: String(job.error).startsWith('CHAPTER_BUDGET_REQUIRED') ? 'CHAPTER_BUDGET_REQUIRED' : 'CHAPTER_BUDGET_EXHAUSTED',
                reason: `توقفت مهمة الأنبوب (${job.id}) عند رفض ميزانية الفصل: ${String(job.error).slice(0, 200)}`,
              });
              this.agent.reloadReviewQueue(job.projectId);
            } finally {
              qdb.close();
            }
          } catch {
            /* أفضل جهد — الفشل موثق في job.error أصلاً */
          }
        }
        if (LIVE_JOB_EVENT_KINDS.has(kind)) {
          this.win?.webContents.send(IPC.eventJobProgress, job);
        }
      },
    });
    // S4-016 (إغلاق PHASE 09): مثيل ShapingService واحد مشترك — ipc والمسار
    // والوكيل (كان الوكيل ينشئ نسخته الخاصة: تحميل خط مزدوج في كومة WASM)
    this.agent = new ZenithAgent(this.projects, this.gateway, this.pipelineRuntime, fontsDir, (s) => {
      this.win?.webContents.send(IPC.eventAgentState, s);
    }, () => this.ensureShaper());
  }

  fontsDir: string;

  /** P09-A09 D2: مذكرة وعد — نداءان متزامنان لا ينشئان نسختين من الخط في WASM */
  private shaperPromise: Promise<ShapingService> | null = null;
  /** PHASE 10 (S4-003): سجل الخطوط — يُنشأ مرة مع المشكّل */
  private fontRegistry: FontRegistry | null = null;
  async ensureShaper(): Promise<ShapingService> {
    if (!this.shaperPromise) {
      this.fontRegistry = FontRegistry.create(this.fontsDir);
      this.shaperPromise = ShapingService.create(this.fontRegistry.defaultFontPath());
      this.shaper = await this.shaperPromise;
    }
    return this.shaperPromise;
  }

  attachWindow(win: BrowserWindow): void {
    this.win = win;
  }

  registerAll(): void {
    const log = (msg: string, data?: Record<string, unknown>) =>
      console.log(`[zenith] ${redact(msg)}${data ? ` ${redact(JSON.stringify(data))}` : ''}`);

    ipcMain.handle(IPC.appInfo, () => ({
      version: '0.1.0-layer1',
      platform: process.platform,
      fontsDir: this.fontsDir,
    }));

    ipcMain.handle(IPC.settingsGet, () => this.settings.get());
    ipcMain.handle(IPC.settingsSet, (_e, patch) => {
      // مراجعة R5: تحقق من القيم — NaN يعطّل الحدود بصمت
      const safe = { ...patch };
      if ('budgetUsd' in safe && safe.budgetUsd !== null && !Number.isFinite(Number(safe.budgetUsd))) {
        safe.budgetUsd = null;
      }
      if ('maxRequestsPerRun' in safe && safe.maxRequestsPerRun !== null && !Number.isFinite(Number(safe.maxRequestsPerRun))) {
        safe.maxRequestsPerRun = null;
      }
      // STAGE 06 · PHASE 06 (FR-T6-016): سقف الفصل رقمي nullable — نفس نمط
      // budgetUsd حرفياً (تعقيم صامت إلى null؛ الرفض الصوت محجوز لاتحادات
      // enum المغلقة كdigitPolicy أدناه — التضارب الموثق قائم)
      if ('chapterBudgetUsd' in safe && safe.chapterBudgetUsd !== null && !Number.isFinite(Number(safe.chapterBudgetUsd))) {
        safe.chapterBudgetUsd = null;
      }
      // P15 (C01-9 · B01-5 · B04-ب(2) — تعارض #7 محسوم دمجاً): بوابة قيمة سياسة
      // الأرقام — رفض صوت للرقعة كاملة (لا تطهير صامت بنمط budgetUsd أعلاه —
      // تضارب مقصود موثق: قيمة enum فاسدة «نجاح منحرف» صنف NEW-03-03). الرسالة
      // قالب B04-ب(2) الحرفي بالقيمة والقائمة المسموحة؛ الشكل AiError من B01-5.
      // (لا يُضاف عضو إلى اتحاد AiErrorCode — خارج جدول C01 §5؛ userMessage
      // يعرضها بصيغة الكود:الرسالة، ومفتاح error.digitPolicy (S18) للعرض المنقول.)
      if ('digitPolicy' in safe && !isDigitPolicy(safe.digitPolicy)) {
        throw new AiError('AI_PROVIDER_ERROR', `DIGIT_POLICY_INVALID: قيمة سياسة الأرقام غير صالحة (${String(safe.digitPolicy)}) — المسموح: preserve | arabic-indic | western`, false);
      }
      const next = this.settings.set(safe);
      this.gateway.setConfig({
        budgetUsd: next.budgetUsd,
        maxRequestsPerRun: next.maxRequestsPerRun,
        chapterBudgetUsd: next.chapterBudgetUsd,
      });
      return next;
    });

    // المشاريع
    ipcMain.handle(IPC.projectsList, () => this.projects.listProjects());
    ipcMain.handle(IPC.projectCreate, (_e, name: string, mode) => this.projects.createProject(name, mode));
    ipcMain.handle(IPC.projectOpen, (_e, id: string) => {
      const chapters = this.projects.listChapters(id);
      const meta = this.projects.getMeta(id)!;
      const { db } = this.projects.openProject(id);
      let pages: unknown[] = [];
      for (const ch of chapters) pages = pages.concat(this.projects.listPages(db, ch.id));
      db.close();
      // STAGE 06 · PHASE 05 (FR-T6-015 · W14-A/م3): فتح مشروع يصفّر معلقاً من
      // مشروع آخر (يُسجل مرفوضاً في قاعدة صاحبه) — لا موافقة تُنفّذ على مشروع
      // غير المعروض ظناً أنها له
      this.agent.onProjectOpened(id);
      return { project: meta, chapters, pages };
    });
    ipcMain.handle(IPC.projectSave, (_e, id: string) => this.projects.saveProject(id));
    ipcMain.handle(IPC.projectClose, (_e, id: string) => void id);
    ipcMain.handle(IPC.projectBackup, (_e, id: string) => this.projects.backup(id));
    ipcMain.handle(IPC.projectRestore, (_e, id: string, zip: string) => {
      this.projects.restore(id, zip);
      return { ok: true };
    });
    ipcMain.handle(IPC.projectSetMode, (_e, projectId, level, targetId, mode) => {
      this.projects.setMode(projectId, level, targetId, mode);
    });
    // STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): كاتب مستوى الاستقلالية — الخدمة
    // تحرس قائمة السماح (الاتحاد المجمد) وترفض مصنّفاً؛ مرآة الوكيل تُحدّث
    // للعرض فقط (لا أثر سلوكياً — السلوك يقرأ لقطة L9 عند بدء الجولة التالية؛
    // الجولة الجارية لا تُمس مطلقاً بقانون L9)
    ipcMain.handle(IPC.projectSetAutonomy, (_e, projectId: string, level: AutonomyLevel) => {
      const meta = this.projects.setAutonomy(projectId, level);
      this.agent.setAutonomy(meta.autonomy);
      return meta;
    });
    ipcMain.handle(IPC.chapterList, (_e, id: string) => this.projects.listChapters(id));
    // P23/PL3-001: إنشاء فصل — كان بلا قناة: مشروع جديد بلا فصول ولا طريقة لإنشائها من الواجهة
    ipcMain.handle(IPC.chapterCreate, (_e, projectId: string, title: string) =>
      this.projects.addChapter(projectId, title),
    );
    ipcMain.handle(IPC.pageList, (_e, chapterId: string) => {
      const proj = this.projects.listProjects().find((p) => this.projects.listChapters(p.id).some((c) => c.id === chapterId));
      if (!proj) return [];
      const { db } = this.projects.openProject(proj.id);
      try {
        return this.projects.listPages(db, chapterId);
      } finally {
        db.close();
      }
    });
    ipcMain.handle(IPC.pageGet, (_e, pageId: string) => {
      for (const p of this.projects.listProjects()) {
        const { db } = this.projects.openProject(p.id);
        try {
          const page = this.projects.getPageById(db, pageId);
          if (!page) continue;
          return {
            page,
            layers: this.projects.getLayers(db, pageId),
            textBlocks: this.projects.getTextBlocks(db, pageId),
            regions: this.projects.getRegions(db, pageId),
            masks: this.projects.getMasks(db, pageId),
          };
        } finally {
          db.close();
        }
      }
      throw new Error('PAGE_NOT_FOUND');
    });
    ipcMain.handle(IPC.pageUpdateState, (_e, pageId: string, state) => {
      for (const p of this.projects.listProjects()) {
        const { db } = this.projects.openProject(p.id);
        try {
          const page = this.projects.getPageById(db, pageId);
          if (!page) continue;
          // P23/PL3-183/M2: المنطق مستخرج إلى ProjectService.applyPageState —
          // كان الاختبار يعيد تنفيذه داخله (يتحقق من نسخة لا من المعالج الحقيقي)
          this.projects.applyPageState(db, pageId, state);
          return;
        } finally {
          db.close();
        }
      }
      throw new Error('PAGE_NOT_FOUND');
    });

    // P23/PL3-002: قنوات المحركات الستة — التوصيل الحقيقي (كانت يتيمة تماماً)
    ipcMain.handle(IPC.textFindReplace, (_e, req: FindReplaceRequest) => {
      const { plan, applied } = engines.applyPageFindReplace(
        this.projects, req.projectId, req.pageId, req.find, req.replace,
        { scope: 'page', ...req.options }, 'user',
      );
      return { applied, matches: plan.matches.length, errors: plan.errors };
    });
    ipcMain.handle(IPC.textBatchFormat, (_e, req: BatchFormatRequest) => {
      const { applied } = engines.applyPageBatchFormat(
        this.projects, req.projectId, req.pageId, req.patch as never, 'user',
      );
      return { applied };
    });
    ipcMain.handle(IPC.textExport, (_e, projectId: string, pageId: string, format: 'txt' | 'json') =>
      engines.exportPageTexts(this.projects, projectId, pageId, format),
    );
    ipcMain.handle(IPC.textImportFile, (_e, projectId: string, pageId: string, content: string, format: 'txt' | 'json') =>
      engines.importPageTexts(this.projects, projectId, pageId, content, format, 'user'),
    );
    // P16-E03 (FR-T4-013 · S4-005 شقه الثاني · C06-§1.4): قناة استعلام التنضيد
    // text:layout — أول قناة تعيد هندسة المحرك للرندرر (كانت «no layout-query
    // IPC» — A04-§2). المعالج دالة نقية مستخرجة (computeTextLayout) تُختبر
    // مباشرة بلا إلكترون؛ ensureShaper أولًا (نمط معالج pipelineRun — مثيل
    // ShapingService الوحيد + FontRegistry · S4-016)، وكل المنطق في المعالج:
    // الحلّال الموحد + تجميع النمط بنمط الأنابيب + اشتقاق source — الفشل
    // مصنّف في LayoutOutcome لا Error مقذوف (NFR-T4-004) عدا PROJECT/PAGE/
    // BLOCK_NOT_FOUND بنمط معالج pageGet.
    ipcMain.handle(IPC.textLayout, async (_e, req: TextLayoutRequest) => {
      await this.ensureShaper();
      return computeTextLayout(
        { projects: this.projects, shaper: this.shaper!, fontRegistry: this.fontRegistry! },
        req,
      );
    });
    // P17-R1 (FR-T4-014 «تكامل العرض» · قرار D3/D8): قناة fx:v1 — رندر كومة
    // التأثيرات PNG خام من محرك الحقيقة (بدل تقريب CSS وحده في المعاينة)؛
    // المعالج نقيع مستخرج بنمط text:layout أعلاه (ensureShaper أولاً — مثيل
    // ShapingService/FontRegistry الوحيد · S4-016)، والفشل مصنّف في issues لا
    // Error مقذوف (NFR-T4-004) — الكومة الخام تُبوَّب داخل المعالج (C02 §6-ج).
    ipcMain.handle(IPC.fxRender, async (_e, req: FxRenderRequest) => {
      await this.ensureShaper();
      return computeEffectsRender(
        { projects: this.projects, shaper: this.shaper!, fontRegistry: this.fontRegistry! },
        req,
      );
    });
    // P17-R1 (قرار D5): قناتا الخطوط — سرد المضمّنة (eager/كسول) وقراءة
    // البايتات عند الطلب (SC 10.6MB لا يُحمّل إلا بطلب فعلي). السجل يُنشأ مع
    // المشكّل (دالة ensureShaper) فنضمن إنشاءه أولاً بنفس المذكرة.
    ipcMain.handle(IPC.fontsList, async () => {
      await this.ensureShaper();
      return this.fontRegistry!.list();
    });
    ipcMain.handle(IPC.fontsRead, async (_e, family: string) => {
      await this.ensureShaper();
      return this.fontRegistry!.readByFamily(family);
    });
    ipcMain.handle(IPC.maskApplyStrokes, (_e, req: { projectId: string; pageId: string; maskId: string; strokes: MaskStroke[]; width: number; height: number; combine?: 'replace' | 'merge' | 'subtract' }) => {
      // P07-F07 (S5-011): المدقق النقي أولاً — لا يمرّ أي مدخل غير مصنَّف إلى المحرك.
      const check = validateMaskStrokesRequest(req);
      if (!check.ok) throw new Error(`INVALID_INPUT:${check.code}@${check.field}: ${check.detail}`);
      const { paintedPx } = engines.applyMaskStrokes(
        this.projects, req.projectId, req.pageId, req.maskId, req.strokes, req.width, req.height, req.combine ?? 'merge', 'user',
      );
      return { paintedPx };
    });
    ipcMain.handle(IPC.regionEdit, (_e, req: { projectId: string; pageId: string; op: RegionEditOp }) =>
      engines.applyRegionEdit(this.projects, req.projectId, req.pageId, req.op, 'user'),
    );
    // P14-CP4 (S24 · E04 · C02 §6-ب): بوابة قناة التأثيرات المصعّدة — تستدعي
    // المدقق النهائي مباشرة (validateEffectStackV2 من العقد المشترك) لا الغلاف:
    // كليّة/مصنّفة/لا تقذف — effects=null ⇒ جواب مصنّف ok=false/STACK_NOT_ARRAY
    // (كان TypeError خاماً — A02 ق1 · مقيس 29/29). الشكل {ok, errors} محفوظ بالبت
    // للقناة القائمة + حقل issues الزائد يعبر IPC (توافق PropertiesPanel — أول
    // مستدعٍ إنتاجي لها بعد CP3). `as never` مات — المدخل unknown أصلاً.
    ipcMain.handle(IPC.effectsValidate, (_e, stack: unknown) =>
      validateEffectStackV2(stack),
    );
    ipcMain.handle(IPC.contextEstimateTokens, (_e, text: string) => engines.estimateContextTokens(text));

    // P23/PL3-078: واجهات الحذف (كانت غائبة كلياً — deleteTextBlock بلا مستدعٍ)
    ipcMain.handle(IPC.layerDelete, (_e, projectId: string, layerId: string) => {
      const { db } = this.projects.openProject(projectId);
      try { this.projects.deleteLayer(db, layerId); } finally { db.close(); }
    });
    ipcMain.handle(IPC.regionDelete, (_e, projectId: string, regionId: string) => {
      const { db } = this.projects.openProject(projectId);
      try { this.projects.deleteRegion(db, regionId); } finally { db.close(); }
    });
    ipcMain.handle(IPC.pageDelete, (_e, projectId: string, pageId: string) => {
      this.projects.deletePage(projectId, pageId);
    });
    ipcMain.handle(IPC.chapterDelete, (_e, projectId: string, chapterId: string) => {
      this.projects.deleteChapter(projectId, chapterId);
    });
    ipcMain.handle(IPC.textImport, (_e, payload) => {
      // عقد استيراد النصوص: JSON {chapterId, entries:[{pageOrder, regionIndex?, text}]}
      const proj = this.projects.listProjects().find((p) =>
        this.projects.listChapters(p.id).some((c) => c.id === payload.chapterId),
      );
      if (!proj) throw new Error('CHAPTER_NOT_FOUND');
      const { db } = this.projects.openProject(proj.id);
      try {
        let applied = 0;
        // P15 (C01-3أ · B06-ختم#2): ختم استيراد النصوص الشرطي — المصدر قارئ
        // الإعدادات المتاح في الصنف نفسه (نفس صنف بوابة الإنفاق في هذا الملف).
        const digitPolicy = this.settings.get().digitPolicy ?? 'preserve';
        for (const e of payload.entries) {
          const page = (db.prepare(`SELECT * FROM pages WHERE chapter_id = ? ORDER BY sort_order`).all(payload.chapterId) as any[])
            .find((p) => p.sort_order === e.pageOrder - 1 || p.sort_order === e.pageOrder);
          if (!page) continue;
          const layerId = `${page.id}:txt:imp:${applied}`;
          this.projects.upsertLayer(db, {
            id: layerId,
            pageId: page.id,
            kind: 'text',
            name: `نص مستورد ${e.pageOrder}`,
            order: 20,
            visible: true,
            opacity: 1,
            origin: 'user',
            bbox: { x: 60, y: 60 + applied * 120, w: 320, h: 110 },
          });
          this.projects.upsertTextBlock(db, {
            id: `tb:imp:${page.id}:${applied}`,
            layerId,
            regionId: null,
            text: e.text,
            // P15 (C01-3أ · B06 §1): انتشار شرطي — الشكل الأمثل المقيس (الغياب ≡ preserve بالبت).
            style: { ...DEFAULT_TEXT_STYLE, ...(digitPolicy !== 'preserve' ? { digitPolicy } : {}) },
            renderedAt: null,
          });
          applied++;
        }
        return { applied };
      } finally {
        db.close();
      }
    });
    ipcMain.handle(IPC.historyList, (_e, projectId: string) => this.projects.listHistory(projectId));
    ipcMain.handle(IPC.historyPush, (_e, entry) => {
      // مراجعة R2: تثبيت سجل التراجع من الواجهة (يبقى بعد الإغلاق)
      const { db } = this.projects.openProject(entry.projectId);
      try {
        const rev = (db.prepare(`SELECT COALESCE(MAX(revision), 0) r FROM history`).get() as any).r as number;
        this.projects.addHistory(db, {
          projectId: entry.projectId,
          pageId: entry.pageId,
          kind: entry.kind,
          payload: entry.payload,
          inverse: entry.inverse,
          label: entry.label,
          actor: entry.actor,
          providerId: entry.providerId,
          ts: Date.now(),
          revision: rev + 1,
        });
      } finally {
        db.close();
      }
    });
    ipcMain.handle(IPC.historyApply, () => {
      /* P18-R2 (قرار D4 — C01-DECISIONS): التراجع بين الجلسات يتم في الـRenderer عبر
         استعادة المكدس من history:list عند openPage ثم undo الاعتيادي (CommandStack
         يطبّق inverse على الحالة الحية ويُحفظ أثرها عبر pageUpdateState) — هذه القناة
         تبقى للسجل التوثيقي فقط: لا مسار تطبيق مزدوج في main يكرر applyForward/
         applyInverse (no-op مقصود، بلا تغيير سلوك). */
    });

    // المزودون
    ipcMain.handle(IPC.providersList, () => this.registry.list());
    ipcMain.handle(IPC.providerUpsert, (_e, cfg) => this.registry.upsert(cfg));
    ipcMain.handle(IPC.providerDelete, (_e, id: string) => {
      this.registry.delete(id);
    });
    ipcMain.handle(IPC.providerSetKey, (_e, id: string, key: string | null) => this.registry.setKey(id, key));
    ipcMain.handle(IPC.providerTest, (_e, id: string) => this.registry.testConnection(id));
    ipcMain.handle(IPC.usageList, () => {
      // من قاعدة التطبيق (استهلاك مثبت — مراجعة R2)
      return (this.appDb.prepare(`SELECT * FROM api_usage ORDER BY created_at DESC LIMIT 500`).all() as any[]).map((r) => ({
        id: r.id,
        runId: r.run_id,
        providerId: r.provider_id,
        capability: r.capability,
        status: r.status,
        latencyMs: r.latency_ms,
        segments: r.segments,
        inTokens: r.in_tokens,
        outTokens: r.out_tokens,
        images: r.images,
        costUsd: r.cost_usd,
        createdAt: r.created_at,
      }));
    });

    // المسارات
    ipcMain.handle(IPC.pipelineRun, async (_e, req) => {
      this.pipelineRuntime.setShaper(await this.ensureShaper(), this.fontRegistry ?? undefined);
      return this.pipelineRuntime.run(req);
    });
    ipcMain.handle(IPC.pipelineControl, (_e, jobId, action, stepId) =>
      this.pipelineRuntime.control(jobId, action, stepId),
    );
    ipcMain.handle(IPC.jobsList, (_e, projectId: string) => this.pipelineRuntime.listJobs(projectId));
    // P19 (قائمة مراجعة المحرر): أحداث المهام للقراءة في مساحة التحرير —
    // القارئ مباشرة من ProjectService (لا حالة أنابيب بين) والفشل المصنّف
    // يصل الرندرر كما في سائر القنوات (PROJECT_NOT_FOUND من openProject).
    ipcMain.handle(
      IPC.jobsEvents,
      (_e, projectId: string, opts?: { limit?: number }) =>
        this.projects.listJobEvents(projectId, opts ?? {}),
    );

    // ══════════════════════════════════════════════════════════════════════
    // STAGE 05 · PHASE 16 (S5-006 · تحكيم 16-3): قنوات عائلة التنظيف الإحدى
    // عشرة. النمط الرقيق الموحد: المدقق النقي من العقد المشترك أولاً (رفض
    // مصنَّف INVALID_INPUT:<code>@<field> قبل أي فتح قاعدة — نمط P07-F07)،
    // ثم فتح المشروع، ثم نداء المعالج الخالي من Electron (cleanupIpc —
    // C06-§6)، ثم الإغلاق في finally. صفر منطق أعمال هنا.
    // ══════════════════════════════════════════════════════════════════════
    ipcMain.handle(IPC.cleanupPageState, (_e, req: unknown) => {
      const r = this.cleanupReq<CleanupPageStateRequest>(validateCleanupPageStateRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return handleCleanupPageState(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    // STAGE 06 · PHASE 07 (FR-T6-011): قناتا الطابور — محقق مصنّف قبل أي
    // خدمة (نمط cleanupChannels حرفياً)؛ القرار بشري حصراً (decided_by='user' — L5)
    ipcMain.handle(IPC.queueList, (_e, req: unknown) => {
      const r = validateQueueListRequest(req);
      if (!r.ok) throw new Error(`INVALID_INPUT:${r.code}@${r.field}: ${r.detail}`);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return listReviewQueue(db, r.limit);
      } finally {
        db.close();
      }
    });
    ipcMain.handle(IPC.queueDecide, (_e, req: unknown) => {
      const r = validateQueueDecideRequest(req);
      if (!r.ok) throw new Error(`INVALID_INPUT:${r.code}@${r.field}: ${r.detail}`);
      const opened = this.projects.openProject(r.projectId);
      try {
        const item = getOpenReviewItem(opened.db, r.itemId);
        if (!item) throw new Error(`QUEUE_NOT_FOUND:${r.itemId}`);
        if (item.family === 'cleanup') {
          // STAGE 06 · PHASE 08 (FR-T6-012): مسار القبول الواحد — قرار الطابور
          // لعائلة cleanup يسلك handleCleanupReview نفسه (الغلاف الوحيد
          // لrunCompositionAccept — يمنعه الحارس الثابت)؛ reviewer مثبت 'user'
          // حرفياً (L5 — لا وسم بشري زائف أبداً)؛ handleCleanupReview يحسم بند
          // الطابور المرتبط داخلياً (settleCleanupQueueRow)
          try {
            handleCleanupReview(opened.db, opened.meta.dirPath, {
              projectId: r.projectId,
              pageId: item.pageId,
              artifactId: item.regionId,
              decision: r.decision === 'DECIDED' ? 'ACCEPTED' : 'REJECTED',
              reviewer: 'user',
              reason: 'قرار من لوحة الطابور الموحد',
              issues: [],
            });
          } catch (e) {
            // المحرك رفض مصنَّفاً (بوابات/يتيم مصنوع/محسوم من لوحة المصنوع):
            // الاستبعاد البشري يُسوّى دفترياً (لا خلود)؛ القبول يرفض صوتاً
            if (r.decision === 'DISMISSED') {
              settleReviewItem(opened.db, r.itemId, 'DISMISSED');
            } else {
              throw e;
            }
          }
        } else {
          const verdict = decideReviewItem(opened.db, r.itemId, r.decision);
          if (verdict !== 'ok') throw new Error(`${verdict}:${r.itemId}`);
        }
        const openCount = countOpenReviewItems(opened.db);
        this.agent.reloadReviewQueue(r.projectId);
        return { ok: true, openCount };
      } finally {
        opened.db.close();
      }
    });

    ipcMain.handle(IPC.cleanupCandidateImage, (_e, req: unknown) => {
      const r = this.cleanupReq<CleanupCandidateImageRequest>(validateCleanupCandidateImageRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return handleCleanupCandidateImage(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.cleanupReview, (_e, req: unknown) => {
      const r = this.cleanupReq<CleanupReviewRequest>(validateCleanupReviewRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return handleCleanupReview(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.cleanupRun, async (_e, req: unknown) => {
      const r = this.cleanupReq<CleanupRunRequest>(validateCleanupRunRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        // تحكيم 16-4: السحابي الصريح وحده يلمس البوابة (registry+usage من
        // الخلفية) — التقليدي يصل المعالج بdeps السحابية دون تشغيلها قط.
        return await handleCleanupRun(db, this.projectDirOf(r.projectId), r, {
          registry: this.registry,
          usage: this.usageStore,
        });
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.cleanupWorkingImage, async (_e, req: unknown) => {
      const r = this.cleanupReq<CleanupWorkingImageRequest>(validateCleanupWorkingImageRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleCleanupWorkingImage(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    // STAGE 05 · PHASE 18 (تحكيم 18-8): قناتا التراجع/الإعادة — النمط الرقيق
    // الموحد نفسه (مدقق ← فتح ← معالج بلا Electron ← إغلاق) — صفر منطق أعمال.
    ipcMain.handle(IPC.cleanupUndo, async (_e, req: unknown) => {
      const r = this.cleanupReq<CleanupUndoRedoRequest>(validateCleanupUndoRedoRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleCleanupUndo(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.cleanupRedo, async (_e, req: unknown) => {
      const r = this.cleanupReq<CleanupUndoRedoRequest>(validateCleanupUndoRedoRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleCleanupRedo(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.maskCreate, async (_e, req: unknown) => {
      const r = this.cleanupReq<MaskCreateRequest>(validateMaskCreateRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleMaskCreate(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.maskEdit, async (_e, req: unknown) => {
      const r = this.cleanupReq<MaskEditRequest>(validateMaskEditRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleMaskEdit(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.maskPreview, async (_e, req: unknown) => {
      const r = this.cleanupReq<MaskDocumentTargetRequest>(validateMaskDocumentTargetRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleMaskPreview(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.maskState, (_e, req: unknown) => {
      const r = this.cleanupReq<MaskDocumentTargetRequest>(validateMaskDocumentTargetRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return handleMaskState(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.repairPreview, async (_e, req: unknown) => {
      const r = this.cleanupReq<RepairPreviewRequest>(validateRepairPreviewRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleRepairPreview(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });
    ipcMain.handle(IPC.repairRun, async (_e, req: unknown) => {
      const r = this.cleanupReq<RepairRunRequest>(validateRepairRunRequest(req), req);
      const { db } = this.projects.openProject(r.projectId);
      try {
        return await handleRepairRun(db, this.projectDirOf(r.projectId), r);
      } finally { db.close(); }
    });

    // الوكيل
    ipcMain.handle(IPC.agentCommand, async (_e, req) => {
      // STAGE 06 · PHASE 14 (FR-T6-017): smart natural interpretation — real provider → LLM via the gateway
      // (context exclusively) with a closed union + channel checkers (fonts); mock/gates ⇒ labeled rule-based fallback.
      const parsed = await parseAgentCommandSmart(String(req?.command ?? ''), {
        gateway: this.gateway,
        registry: this.registry,
        fontChecker: this.fontRegistry
          ? (family: string) => this.fontRegistry!.canonicalize(family)
          : undefined,
      });
      log('agent command', { intent: parsed.intent, scope: parsed.scope, source: parsed.source, fallback: parsed.fallbackReason ?? null });
      // مراجعة R2: مسارات الوكيل تحتاج المشكّل أيضاً (لا pipelineRun وحده)
      this.pipelineRuntime.setShaper(await this.ensureShaper(), this.fontRegistry ?? undefined);
      const res = await this.agent.executeCommand(parsed, {
        projectId: req.projectId,
        chapterId: req.chapterId,
        pageId: req.pageId,
        regionId: req.regionId,
        raw: req.command,
      });
      // STAGE 06 · PHASE 04 (W12-E/السيناريو 3): الملاحظة الأمينة تعبر IPC —
      // كانت تسقط هنا فلا يرى الرندرر رفض «أمر جارٍ» ولا أي توجيه، ونقرة
      // مزدوجة تظهر توستين متطابقتين
      return { parsed, jobId: res.jobId, note: res.note };
    });
    ipcMain.handle(IPC.agentControl, (_e, action) => {
      // مراجعة R5: قائمة سماح صريحة — لا dispatch ديناميكي من الواجهة.
      // STAGE 06 · PHASE 05 (FR-T6-015): confirm/discard — نفس عقد الإشراف
      // (تأكيد بشري للفعل الموقوف L1/L2 غير الحلقي أو لبوابة الصفحة الحية L2)
      const allowed = {
        pause: this.agent.pause,
        resume: this.agent.resume,
        stop: this.agent.stop,
        confirm: this.agent.approve,
        discard: this.agent.discard,
      } as const;
      const fn = (allowed as any)[action];
      if (typeof fn !== 'function') throw new Error(`BAD_ACTION:${action}`);
      return fn.call(this.agent);
    });
    ipcMain.handle(IPC.agentState, () => this.agent.getState());

    // التصدير
    ipcMain.handle(IPC.exportRun, async (_e, req) => {
      // P23/PL3-177: الاحتواء المعجمي وحده لا يرى symlinks — طبقة realpath إلزامية
      // (PoC حي: symlink داخل projects يشير خارجه — استنسخ مرتين في P21-08/P22-07)
      const projectsRoot = join(this.userData, 'projects');
      assertExportContainment(projectsRoot, req.targetDir);
      await this.ensureShaper();
      const exporter = new ExportService(this.shaper, this.fontsDir);
      const { db } = this.projects.openProject(req.projectId);
      try {
        const specs = [];
        const chapters = this.projects.listChapters(req.projectId);
        let pages: any[] = [];
        for (const ch of chapters) pages = pages.concat(this.projects.listPages(db, ch.id));
        if (req.pageIds) pages = pages.filter((p) => req.pageIds!.includes(p.id));
        const { readFileSync, existsSync } = await import('node:fs');
        const { join, dirname } = await import('node:path');
        const projDir = this.projects.getMeta(req.projectId)?.dirPath;
        for (const page of pages) {
          // P23/PL3-067: احتواء originalPath وقت التنفيذ — قاعدة مسمومة سابقاً
          // لا تسلّب ملفات خارج المشروع إلى PNG المصدّر (قطع السلسلة من الطرف الثاني)
          if (!projDir || !isPathInside(projDir, page.originalPath)) {
            throw new Error(`ORIGINAL_PATH_UNSAFE:${page.id}`);
          }
          const blocks = this.projects.getTextBlocks(db, page.id);
          const regions = this.projects.getRegions(db, page.id);
          const cleanPath = join(dirname(page.originalPath), '..', '..', 'work', 'clean', `${page.id}.png`);
          specs.push({
            pageId: page.id,
            order: page.order,
            originalBuffer: readFileSync(page.originalPath),
            cleanBuffer: req.includeCleanLayer && existsSync(cleanPath) ? readFileSync(cleanPath) : null,
            repairBuffers: [],
            textLayers: blocks
              // P23/PL3-145: منطقة مقفلة خام (لم تُترجم ولم تُحرر) لا تُخبز في التصدير —
              // نصها الأصلي عمل قيد المستخدم؛ المقفلة المُحررة قرار نهائي ويُصدّر كما هو
              .filter((b) => {
                const region = b.regionId ? regions.find((r) => r.id === b.regionId) : null;
                return !(region?.locked && region.procStatus === 'pending' && region.editStatus === 'new');
              })
              .map((b) => {
                // P17-R1 · الموجة 1: طيّ undefined إلى null بنمط computeTextLayout.ts:155
                // (توقيع الحلّال الموحد TextRegion | null — find وحدها تعيد undefined).
                const region = b.regionId ? (regions.find((r) => r.id === b.regionId) ?? null) : null;
                return {
                  name: b.id,
                  text: b.text,
                  // P17-R1 · الموجة 1 (D2) — إعادة توجيه حلّال التصدير إلى الحلّال
                  // الموحد resolveTextBox (computeTextLayout.ts:73): كان البديل
                  // هنا {40,40,300,120} بينما الأنابيب/المعاينة على 40%w×20%h —
                  // أسوأ انزياح F4 مقيساً ومقفولاً في golden-box-lock.test.ts
                  // (37 حالة × SHA مزدوج). بحث الطبقة مرة واحدة كما كان.
                  box: resolveTextBox(
                    region,
                    b.layerId ? this.projects.getLayers(db, page.id).find((l) => l.id === b.layerId) : undefined,
                    page,
                  ),
                  // P13-E06 (خيار-2): اشتقاق طازج للحشية المشتقة عند التصدير اليدوي —
                  // نفس عقد runtime.export (لا حفظ quad في style — منع الطيّ التراكمي
                  // H03/M10)؛ بلا مضلع: النمط كما هو بالبت (توافقية رجعية — V10).
                  // P20/ADR-0022 (مرآة موقع التصدير في runtime.ts حرفياً — درس
                  // P19: fit≡export عبر التعبير نفسه): مسار الشكل = shapeProfile
                  // (effectAwareProfile بالتناظر المضاد) + الحشية الخام user⊕effect؛
                  // بلا مضلع: النمط كما هو بالبت (توافقية رجعية — V10). لا حفظ quad
                  // في style (منع الطيّ التراكمي H03/M10 — عقد P13-E06 قائم).
                  style: region && classifyRegionShape(region)
                    ? ({
                        ...b.style,
                        padding: mergePad(
                          (b.style as { padding?: import('@shared/typesetting/model').Padding }).padding ?? { top: 0, right: 0, bottom: 0, left: 0 },
                          effectPadOf(
                            (b.style as { effects?: unknown }).effects != null
                              && validateEffectStackV2((b.style as { effects?: unknown }).effects).ok
                              ? ((b.style as { effects?: unknown }).effects as TextEffectStack)
                              : undefined,
                          ),
                        ),
                        shapeProfile: effectAwareProfile(
                          classifyRegionShape(region)!, region.bbox,
                          (b.style as { effects?: unknown }).effects != null
                            && validateEffectStackV2((b.style as { effects?: unknown }).effects).ok
                            ? ((b.style as { effects?: unknown }).effects as TextEffectStack)
                            : undefined,
                        ),
                      } as typeof b.style)
                    : b.style,
                };
              }),
          });
        }
        // P20/PL3-142: إعادة ترقيم عامة (موضع الصفحة في مجموعة التصدير) بدل order لكل فصل
        specs.forEach((s, i) => { s.order = i; });
        const result = await exporter.exportPages(specs, req.format, req.targetDir);
        const rec = {
          id: newId('exp'), // P23/V3: تصادم نفس الملّي بين تصديرين كان ممكناً
          projectId: req.projectId,
          format: req.format,
          targetPath: req.targetDir,
          pages: pages.map((p) => p.id),
          status: 'completed' as const,
          error: null,
        };
        db.prepare(
          `INSERT INTO export_jobs (id, format, target_path, pages, status, error) VALUES (?, ?, ?, ?, ?, NULL)`,
        ).run(rec.id, rec.format, rec.targetPath, JSON.stringify(rec.pages), rec.status);
        return { ...rec, files: result.files } as any;
      } catch (err) {
        // P23/PL3-145: صيغة غير معروفة/فشل تنفيذ = سجل فشل صريح — لا «completed» كاذبة
        try {
          db.prepare(
            `INSERT INTO export_jobs (id, format, target_path, pages, status, error)
             VALUES (?, ?, ?, ?, 'failed', ?)`,
          ).run(
            newId('exp'),
            String(req.format),
            String(req.targetDir),
            JSON.stringify([]),
            String((err as Error)?.message ?? err).slice(0, 300),
          );
        } catch {
          /* أفضل جهد — الفشل الأصلي أهم */
        }
        throw err;
      } finally {
        db.close();
      }
    });

    // P23/PL3-001: قناة استيراد الصور — ImportService كان معزولاً تماماً (لا IPC ولا UI)
    ipcMain.handle(IPC.importRun, async (_e, req: ImportRunRequest) => {
      const meta = this.projects.getMeta(req.projectId);
      if (!meta) throw new Error(`PROJECT_NOT_FOUND:${req.projectId}`);
      const { db } = this.projects.openProject(req.projectId);
      try {
        const importer = new ImportService(meta.dirPath, db, (d, p) => this.projects.insertPage(d, p));
        if (req.source.kind === 'folder') return importer.importFolder(req.chapterId, req.source.path);
        const ext = extname(req.source.path).toLowerCase();
        if (!SUPPORTED_ARCHIVE_EXTENSIONS.includes(ext as any)) {
          return {
            chapterId: req.chapterId,
            imported: [], duplicates: [], missing: [],
            rejected: [{ file: req.source.path, reason: `UNSUPPORTED_ARCHIVE:${ext}` }],
          };
        }
        return importer.importArchive(req.chapterId, req.source.path);
      } finally {
        db.close();
      }
    });

    ipcMain.handle(IPC.fontsDir, () => this.fontsDir);
  }
}

export { ImportService };
export type { JobRecord };
