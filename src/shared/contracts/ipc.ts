// عقود IPC — قنوات مسماة + أنواع الطلبات/الردود + واجهة window.zenith (PHASE 12)
// القاعدة: Renderer يتحدث فقط عبر هذه العقود. لا renderer→شبكة. لا مفاتيح عبر IPC.

import type {
  AgentState,
  BBox,
  Chapter,
  ExportJob,
  HistoryEntry,
  JobRecord,
  Layer,
  Mask,
  Page,
  ProjectMeta,
  TextBlock,
  TextRegion,
  WorkMode,
  AutonomyLevel,
} from '../domain/types';
import type { ProviderInfo, UsageRecord, AiCapability } from './ai';
import type { QueueItemRecord } from './queueChannels';
// PHASE 16 (S5-006 · تحكيم 16-3): أنواع قنوات عائلة التنظيف — العقد النقي المجمد
import type {
  CleanupPageStateRequest,
  CleanupPageStateResponse,
  CleanupCandidateImageRequest,
  CleanupCandidateImageResponse,
  CleanupReviewRequest,
  CleanupReviewResponse,
  CleanupRunRequest,
  CleanupRunResponse,
  CleanupUndoRedoRequest,
  CleanupUndoRedoResponse,
  CleanupWorkingImageRequest,
  CleanupWorkingImageResponse,
  MaskCreateRequest,
  MaskCreateResponse,
  MaskEditRequest,
  MaskEditResponse,
  MaskDocumentTargetRequest,
  MaskPreviewResponse,
  MaskStateResponse,
  RepairPreviewRequest,
  RepairPreviewResponse,
  RepairRunRequest,
  RepairRunResponse,
} from './cleanupChannels';

// ─── P19 (قائمة مراجعة المحرر): حدث مهمة واحد كما يقرؤه المحرر ─── ─── ─── ───
/** حدث من job_events بسياق وظيفته — بيان warn يحمل تحذيرات الأنابيب
 *  الحرفية (OVERFLOW_GEO: · OVERFLOW_INK: · MINFONT_FLOOR: · SHAPE_INVALID: ·
 *  EFFECTS_INVALID: · DIGIT_POLICY_APPLIED: … — قوالب p23-pipeline-regressions)
 *  وdata هي {pageId?, warnings?/…} كما دُفعت وقت التنفيذ. الحقول المرافقة
 *  (pipeline/jobStatus) من JOIN jobs — حدث يتيم (وظيفة محذوفة) يحمل null لا
 *  إسقاطاً للصف. */
export interface JobEventRecord {
  id: string;
  jobId: string;
  ts: number;
  kind: string;
  data: Record<string, unknown>;
  /** نوع الأنبوب الذي أنتج الحدث — null ⇔ وظيفة يتيمة/غير معروفة */
  pipeline: string | null;
  /** حالة الوظيفة المُنتِجة وقت القراءة — null ⇔ يتيمة */
  jobStatus: string | null;
}
// P15 (C01-3 · B01-2): عقد سياسة الأرقام — الوحدة المجالية النقية (CP0 · S01).
import type { DigitPolicy } from '../domain/digits';
// P16-E03 (FR-T4-013 · S4-005 شقه الثاني): أنواع قناة text:layout المشتركة من
// نموذج المحرك (C06-§1) — كانت جاهزة للعبور عبر IPC منذ P05 (model.ts:159-162).
import type {
  LayoutBox,
  TypesetStyle,
  LayoutOutcome,
  TextSource,
  Padding,
} from '../typesetting/model';

export const IPC = {
  appInfo: 'app:info',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  projectsList: 'projects:list',
  projectCreate: 'project:create',
  projectOpen: 'project:open',
  projectSave: 'project:save',
  projectClose: 'project:close',
  projectBackup: 'project:backup',
  projectRestore: 'project:restore',
  projectSetMode: 'project:set-mode',
  // STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): كاتب مستوى استقلالية المشروع
  projectSetAutonomy: 'project:set-autonomy',
  chapterList: 'chapter:list',
  chapterCreate: 'chapter:create', // P23/PL3-001: كان إنشاء الفصل بلا قناة — لا مسار استيراد أصلاً
  pageList: 'page:list',
  pageGet: 'page:get',
  pageUpdateState: 'page:update-state',
  textImport: 'text:import',
  importRun: 'import:run',
  // P23/PL3-002+078: قنوات المحركات الستة + الحذف + الاستيراد/التصدير — كانت المحركات يتيمة
  textFindReplace: 'text:find-replace',
  textBatchFormat: 'text:batch-format',
  textExport: 'text:export',
  textImportFile: 'text:import-file',
  // P16-E03 (FR-T4-013 · S4-005 شقه الثاني): قناة استعلام التنضيد — كانت الفجوة
  // «no layout-query IPC» (A04-§2)؛ عائلة text:* الخمسة كتابة/نقل فقط قبلها.
  textLayout: 'text:layout',
  maskApplyStrokes: 'mask:apply-strokes',
  regionEdit: 'region:edit',
  effectsValidate: 'effects:validate',
  contextEstimateTokens: 'context:estimate-tokens',
  // STAGE 05 · PHASE 16 (تحكيم 16-3 · S5-006): قنوات عائلة التنظيف الإحدى
  // عشرة — الأسماء من CLEANUP_IPC (مصدر وحيد في cleanupChannels.ts)؛ التسجيل
  // هنا بالقيمة الحرفية نفسها (سجل أسماء IPC مجمّد بالنمط — لا استيراد دوري).
  cleanupPageState: 'cleanup:page-state',
  cleanupCandidateImage: 'cleanup:candidate-image',
  cleanupReview: 'cleanup:review',
  cleanupRun: 'cleanup:run',
  cleanupWorkingImage: 'cleanup:working-image',
  // STAGE 05 · PHASE 18 (تحكيم 18-8): قناتا التراجع/الإعادة — العائلة ثلاث عشرة
  cleanupUndo: 'cleanup:undo',
  cleanupRedo: 'cleanup:redo',
  maskCreate: 'mask:create',
  maskEdit: 'mask:edit',
  maskPreview: 'mask:preview',
  maskState: 'mask:state',
  repairPreview: 'repair:preview',
  repairRun: 'repair:run',
  layerDelete: 'layer:delete',
  regionDelete: 'region:delete',
  pageDelete: 'page:delete',
  chapterDelete: 'chapter:delete',
  historyList: 'history:list',
  historyPush: 'history:push',
  historyApply: 'history:apply',
  providersList: 'providers:list',
  providerUpsert: 'provider:upsert',
  providerDelete: 'provider:delete',
  providerSetKey: 'provider:set-key',
  providerTest: 'provider:test',
  usageList: 'usage:list',
  pipelineRun: 'pipeline:run',
  pipelineControl: 'pipeline:control',
  jobsList: 'jobs:list',
  // P19 (قائمة مراجعة المحرر — بند المصفوفة المؤجل من #11/#12/#13): قناة
  // قراءة أحداث المهام — تحذيرات الأنابيب (job_events) تصل لمساحة التحرير
  // بدل حصرها في قاعدة البيانات بلا مستهلك بشري.
  jobsEvents: 'jobs:events',
  // STAGE 06 · PHASE 07 (FR-T6-011): قناتا الطابور الموحد
  queueList: 'queue:list',
  queueDecide: 'queue:decide',
  agentCommand: 'agent:command',
  agentControl: 'agent:control',
  agentState: 'agent:state',
  exportRun: 'export:run',
  fontsDir: 'fonts:dir',
  // P17-R1 (FR-T4-014 «تكامل العرض» · قرار D8): قناة رندر التأثيرات بمحرك
  // الحقيقة — المفتاح الحرفي 'fx:v1' (إصدار الصيغة في اسم القناة: أي ترقية
  // مستقبلية للحمولة تنزاح إلى fx:v2 ولا تُغيَّر تحت القدم بلا علم).
  fxRender: 'fx:v1',
  // P17-R1 (قرار D5): قناتا الخطوط — سرد المضمّنة (eager/كسول) + قراءة
  // البايتات عند الطلب (SC 10.6MB لا يُحمّل إلا بطلب فعلي — read-on-demand).
  fontsList: 'fonts:list',
  fontsRead: 'fonts:read',
  eventJobProgress: 'event:job:progress',
  eventAgentState: 'event:agent:state',
  eventUsage: 'event:usage',
} as const;

export interface AppSettings {
  locale: 'ar' | 'en';
  autonomy: AutonomyLevel;
  budgetUsd: number | null;
  maxRequestsPerRun: number | null;
  /** STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): سقف ميزانية الفصل بالدولار
   *  — تجميع مشترك عبر كل runIds الفصل (job:* + agent:*) مع تقديرات pending؛
   *  null مع مسار سحابي حقيقي ⇒ رفض احترازي قبل الشبكة (مرآة S5-003).
   *  الدمج الرجعي في get() يكمّل القواعد القديمة بلا هجرة (نمط digitPolicy). */
  chapterBudgetUsd: number | null;
  defaultMode: WorkMode;
  devMockProvider: boolean;
  /** P15 (C01-3 · FR-T4-011): سياسة الأرقام عند التنضيد — 'preserve' امتناع
   *  (الغياب التام في قاعدة قديمة يحل سلسلةً إلى preserve بدمج get :30). */
  digitPolicy: DigitPolicy;
}

export interface PageState {
  page: Page;
  layers: Layer[];
  textBlocks: TextBlock[];
  regions: TextRegion[];
  masks: Mask[];
}

export interface ProjectSnapshot {
  project: ProjectMeta;
  chapters: Chapter[];
  pages: Page[];
}

export interface ImportReport {
  chapterId: string;
  imported: string[];
  duplicates: string[];
  missing: string[];
  rejected: { file: string; reason: string }[];
}

export interface ExportRequest {
  projectId: string;
  format: 'psd' | 'png' | 'jpg' | 'pdf' | 'cbz' | 'zip';
  targetDir: string;
  pageIds: string[] | null; // null = الكل
  includeOriginalLayer: boolean;
  includeCleanLayer: boolean;
}

/** عقد استيراد النصوص (PHASE 17 — Text Import Contract) */
export interface TextImportPayload {
  chapterId: string;
  entries: { pageOrder: number; regionIndex?: number; text: string }[];
}

/** P23/PL3-001: طلب استيراد صور (مجلد أو أرشيف) إلى فصل — كان بلا قناة أصلاً */
export interface ImportRunRequest {
  projectId: string;
  chapterId: string;
  source: { kind: 'folder' | 'archive'; path: string };
}

/** P23/PL3-002: عقود توزيع المحركات عبر IPC */
export interface FindReplaceRequest {
  projectId: string;
  pageId: string;
  find: string;
  replace: string;
  options: { regex: boolean; caseSensitive: boolean; wholeWord: boolean; field: 'arabic' | 'source' | 'both' };
}

export interface BatchFormatRequest {
  projectId: string;
  pageId: string;
  patch: Record<string, unknown>;
}

/** P16-E03 (FR-T4-013 · S4-005 شقه الثاني · C06-§1.1): طلب قناة text:layout —
 *  اتحاد بنمط FindReplaceRequest، التمييز بنيوي: 'blockId' in req ⇒ (أ)؛ وإلا (ب).
 *  (أ) الثلاثي إلزامي (لا مسح O(مشاريع) بنمط pageGet — الرندرر يملكه دائماً).
 *  (ب) يطابق توقيع المحرك حرفياً layout(text, box, Partial<TypesetStyle>)
 *  (layout.ts — صنف المحرك) — القناة لا تدمج شيئاً خفياً (لا digitPolicy من الإعدادات). */
export type TextLayoutRequest =
  | { projectId: string; pageId: string; blockId: string } // (أ) كتلة مخزنة
  | { text: string; style: Partial<TypesetStyle>; box: LayoutBox }; // (ب) تنضيد حر

/** P16-E03 (C06-§1.2): رد text:layout — layout خام بلا مراسي مؤشر (الاشتقاق
 *  رندرر — قرار caretAnchors: لا) + صدى الصندوق المحلول والحشية الفعلية
 *  وخريطة الأصل↔المنطقي وإصدار المحرك بالمستوى الأعلى (يشمل empty/invalid
 *  الخاليتين من cacheKey — إبطال كاش الرندر عند رفع الإصدار). */
export interface TextLayoutResponse {
  layout: LayoutOutcome;
  /** الصندوق المحلول في فضاء الصفحة — (أ): من الحلّال الموحد؛ (ب): {x:0,y:0,w,h} */
  box: BBox;
  /** الحشية الفعلية المستهلكة (المشتقة inscribed/effect-aware إن حُلّت) */
  padding: Padding;
  /** null ⇔ kind:'invalid' ∧ النص غير نصي (TEXT_NOT_STRING) */
  source: TextSource | null;
  engineVersion: string;
}

export type PipelineControlAction = 'pause' | 'resume' | 'cancel' | 'retry-step' | 'skip-step' | 're-run';

// ─── P17-R1 (FR-T4-014 · قرار D3/D8): عقود قناة fx:v1 — رندر التأثيرات ───

/** خيارات الرندر الاختيارية لقناة fx:v1 (P17-R1 · قرار D3): fillColor لون
 *  التعبئة الاحتياطية (غيابه = #111111 — عقد renderEffectsSvg:108). */
export interface FxRenderOptionsRequest {
  fillColor?: string;
}

/** طلب fx:v1 (P17-R1 · FR-T4-014 · قرار D3): اتحاد بنمط TextLayoutRequest
 *  (C06-§1.1)، التمييز البنيوي: 'blockId' in req ⇒ (أ)؛ وإلا (ب).
 *  (أ) الثلاثي إلزامي — كومة التأثيرات من style الكتلة المخزنة نفسها (لا
 *  تعبر IPC أصلاً — القناة تعيد قراءتها من قاعدة البيانات).
 *  (ب) تنضيد حر يطابق توقيع المحرك + كومة خام غير موثوقة: effects هنا
 *  unknown لا TextEffectStack (نمط الفرع المجمد) لأن القناة هي بوابة
 *  validateEffectStackV2 — الرندرر يرسل مدخلات المستخدم قبل أي تحقق. */
export type FxRenderRequest =
  | ({ projectId: string; pageId: string; blockId: string } & FxRenderOptionsRequest) // (أ) كتلة مخزنة
  | {
      text: string;
      style: (Omit<Partial<TypesetStyle>, 'effects'> & { effects?: unknown }) | undefined; // (ب) تنضيد حر
      box: LayoutBox;
    } & FxRenderOptionsRequest;

/** مشكلة مصنّفة لقناة fx:v1 (P17-R1 · NFR-T4-004 — لا Error مقذوف أبداً):
 *  code من مساحة أكواد المحرك/بوابة الكومة (TEXT_NOT_STRING · BOX_NOT_FINITE
 *  · EFFECTS_KIND_UNKNOWN …) أو أكواد القناة نفسها (FX_REQUEST_INVALID). */
export interface FxRenderIssue {
  code: string;
  field: string;
}

/** رد fx:v1 (P17-R1 · قرار D3): رندر كومة التأثيرات PNG خام فوق التنضيد
 *  الحقيقي — الاستهلاك المرجعي: جسر المعاينة في الرندرر (بدل تقريب CSS وحده).
 *  الفشل مصنّف في issues لا مقذوف؛ png/svg فارغان عند neutral أو الفشل. */
export interface FxRenderResponse {
  /** إصدار صيغة القناة (قرار D8 — مطابق لاسم القناة 'fx:v1') */
  fxVersion: 'fx:v1';
  /** إصدار المحرك (ENGINE_VERSION دائماً — إبطال كاش الرندر عند الرفع) */
  engineVersion: string;
  ok: boolean;
  /** true ⇔ لا كومة قابلة للرسم (الجسر يتخطى الرسم) — ok يبقى true */
  neutral: boolean;
  /** بايتات PNG؛ طولها 0 عند neutral أو الفشل */
  png: Uint8Array;
  /** SVG التشخيصي (نفس ما نُقّط)؛ '' عند الفشل — وعند neutral لا رسم أصلاً */
  svg: string;
  /** أبعاد قماش الرندر (== w/h للصندوق المحلول، مقرَّبة، أرضية 1) */
  width: number;
  height: number;
  /** الصندوق المحلول — (أ): الحلّال الموحد في فضاء الصفحة؛ (ب): {0,0,w,h} */
  box: BBox;
  /** الفشل المصنّف (NFR-T4-004) — فارغ عند النجاح */
  issues: FxRenderIssue[];
}

// ─── P17-R1 (قرار D5): عقود قناتي fonts:list / fonts:read ───

/** محور خط متغير — مضمَّن هنا (مطابق بنيوياً لVariableAxisInfo في السجل)
 *  كي تبقى العقود المشتركة بلا استيراد من src/main (tsconfig.web لا يراه). */
export interface FontVariableAxisInfo {
  tag: string;
  min: number;
  default: number;
  max: number;
}

/** مدخل سرد الخطوط لقناة fonts:list (P17-R1 · قرار D5): file هو اسم الملف
 *  الأساس (basename — لا مسار مطلق يُسرَّب للرندرر)، وbytes حجم الملف على
 *  القرص. المحاور اختيارية: المسار المتزامن لا يسبُرها (سبرها يحتاج WASM —
 *  listFonts(shaper) القائمة)؛ الرندرر يعوّضها عند الحاجة من fonts:read. */
export interface FontsListEntry {
  family: string;
  file: string;
  source: 'bundled' | 'user';
  bytes: number;
  variableAxes?: FontVariableAxisInfo[];
  /** true ⇔ عائلة مندفع (eager): تسجيل فوري في الرندرر عند الإقلاع —
 *  حصراً للعائلتين العربيتين (قرار D5)؛ SC كسول عبر fonts:read عند الطلب. */
  eager: boolean;
}

/** نتيجة fonts:read (P17-R1 · قرار D5): الاتحاد مصنّف — العائلة المجهولة
 *  رفض معلَن بصوت لا تخمين (نمط resolve الصارم) ولا مسار من المستخدم
 *  يعبر أصلاً (family ← ملف معروف من الفهرس — لا عبور مسارات بنيوياً). */
export type FontsReadResult =
  | {
      ok: true;
      family: string;
      file: string;
      source: 'bundled' | 'user';
      bytes: Uint8Array;
      variableAxes?: FontVariableAxisInfo[];
    }
  | { ok: false; code: 'FONT_FAMILY_UNKNOWN'; family: string; message: string };

export interface PipelineRunRequest {
  projectId: string;
  chapterId: string | null;
  pageIds: string[] | null;
  pipeline: 'editing' | 'translation';
  options: { runCleanup: boolean; runQc: boolean; exportFormat: string | null };
}

export interface AgentCommandRequest {
  projectId: string;
  command: string;
  pageId: string | null;
  chapterId: string | null;
  regionId: string | null;
}

/** الواجهة التي يعرضها preload على window.zenith */
export interface ZenithApi {
  appInfo(): Promise<{ version: string; platform: string; fontsDir: string }>;
  settingsGet(): Promise<AppSettings>;
  settingsSet(patch: Partial<AppSettings>): Promise<AppSettings>;
  projectsList(): Promise<ProjectMeta[]>;
  projectCreate(name: string, mode: WorkMode): Promise<ProjectMeta>;
  projectOpen(projectId: string): Promise<ProjectSnapshot>;
  projectSave(projectId: string): Promise<{ revision: number }>;
  projectClose(projectId: string): Promise<void>;
  projectBackup(projectId: string): Promise<{ file: string }>;
  projectSetMode(
    projectId: string,
    level: 'project' | 'chapter' | 'page',
    id: string | null,
    mode: WorkMode | null,
  ): Promise<void>;
  // STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): مستوى استقلالية المشروع — الكاتب
  // الوحيد لproject_index.autonomy (قائمة سماح بالاتحاد المجمد في الخدمة)
  projectSetAutonomy(projectId: string, level: AutonomyLevel): Promise<ProjectMeta>;
  chapterList(projectId: string): Promise<Chapter[]>;
  chapterCreate(projectId: string, title: string): Promise<Chapter>;
  pageList(chapterId: string): Promise<Page[]>;
  pageGet(pageId: string): Promise<PageState>;
  pageUpdateState(pageId: string, state: Partial<PageState>): Promise<void>;
  textImport(payload: TextImportPayload): Promise<{ applied: number }>;
  importRun(req: ImportRunRequest): Promise<ImportReport>;
  textFindReplace(req: FindReplaceRequest): Promise<{ applied: number; matches: number; errors: string[] }>;
  textBatchFormat(req: BatchFormatRequest): Promise<{ applied: number }>;
  textExport(projectId: string, pageId: string, format: 'txt' | 'json'): Promise<string>;
  textImportFile(projectId: string, pageId: string, content: string, format: 'txt' | 'json'): Promise<{ applied: number }>;
  textLayout(req: TextLayoutRequest): Promise<TextLayoutResponse>;
  maskApplyStrokes(req: { projectId: string; pageId: string; maskId: string; strokes: unknown[]; width: number; height: number; combine?: 'replace' | 'merge' | 'subtract' }): Promise<{ paintedPx: number }>;
  // PHASE 16 (S5-006): وجه عائلة التنظيف — الأنواع من cleanupChannels.ts
  cleanupPageState(req: CleanupPageStateRequest): Promise<CleanupPageStateResponse>;
  cleanupCandidateImage(req: CleanupCandidateImageRequest): Promise<CleanupCandidateImageResponse>;
  cleanupReview(req: CleanupReviewRequest): Promise<CleanupReviewResponse>;
  cleanupRun(req: CleanupRunRequest): Promise<CleanupRunResponse>;
  cleanupWorkingImage(req: CleanupWorkingImageRequest): Promise<CleanupWorkingImageResponse>;
  // PHASE 18 (تحكيم 18-8): وجه التراجع/الإعادة
  cleanupUndo(req: CleanupUndoRedoRequest): Promise<CleanupUndoRedoResponse>;
  cleanupRedo(req: CleanupUndoRedoRequest): Promise<CleanupUndoRedoResponse>;
  maskCreate(req: MaskCreateRequest): Promise<MaskCreateResponse>;
  maskEdit(req: MaskEditRequest): Promise<MaskEditResponse>;
  maskPreview(req: MaskDocumentTargetRequest): Promise<MaskPreviewResponse>;
  maskState(req: MaskDocumentTargetRequest): Promise<MaskStateResponse>;
  repairPreview(req: RepairPreviewRequest): Promise<RepairPreviewResponse>;
  repairRun(req: RepairRunRequest): Promise<RepairRunResponse>;
  regionEdit(req: { projectId: string; pageId: string; op: Record<string, unknown> }): Promise<{ applied: boolean; note: string }>;
  effectsValidate(stack: { effects: unknown[] }): Promise<{ ok: boolean; errors: string[] }>;
  contextEstimateTokens(text: string): Promise<number>;
  layerDelete(projectId: string, layerId: string): Promise<void>;
  regionDelete(projectId: string, regionId: string): Promise<void>;
  pageDelete(projectId: string, pageId: string): Promise<void>;
  chapterDelete(projectId: string, chapterId: string): Promise<void>;
  historyList(projectId: string): Promise<HistoryEntry[]>;
  historyPush(entry: { projectId: string; pageId: string | null; kind: string; payload: unknown; inverse: unknown; label: string; actor: 'user' | 'agent'; providerId: string | null }): Promise<void>;
  historyApply(projectId: string, entryId: string, direction: 'undo' | 'redo'): Promise<void>;
  providersList(): Promise<ProviderInfo[]>;
  providerUpsert(cfg: Omit<ProviderInfo, 'hasKey'>): Promise<ProviderInfo>;
  providerDelete(id: string): Promise<void>;
  providerSetKey(id: string, key: string | null): Promise<{ hasKey: boolean }>;
  providerTest(id: string): Promise<{ ok: boolean; message: string }>;
  usageList(): Promise<UsageRecord[]>;
  pipelineRun(req: PipelineRunRequest): Promise<JobRecord>;
  pipelineControl(jobId: string, action: PipelineControlAction, stepId?: string): Promise<JobRecord>;
  jobsList(projectId: string): Promise<JobRecord[]>;
  // P19 (قائمة مراجعة المحرر): أحداث المهام للمشروع — أحدثها أولاً؛ limit
  // محصور [1,1000] بافتراضي 200 (القارئ في projectService.listJobEvents).
  jobsEvents(projectId: string, opts?: { limit?: number }): Promise<JobEventRecord[]>;
  // STAGE 06 · PHASE 07 (FR-T6-011): قناتا الطابور — عقد queueChannels النقي
  // (محققات مصنّفة قبل أي خدمة؛ القرار بشري حصراً — L5)
  queueList(req: { projectId: string; limit?: number }): Promise<QueueItemRecord[]>;
  queueDecide(req: { projectId: string; itemId: string; decision: 'DECIDED' | 'DISMISSED' }): Promise<{ ok: true; openCount: number }>;
  agentCommand(req: AgentCommandRequest): Promise<{ parsed: ParsedAgentCommand; jobId?: string; note?: string }>;
  // STAGE 06 · PHASE 05 (FR-T6-015): تأكيد/رفض الفعل الموقوف وبوابة الصفحة —
  // امتداد قائمة السماح الحية نفسها (لا قناة جديدة: نفس عقد الإشراف)؛
  // note اختيارية تعبر للرندرر (W14-A/م2: رفض حرس أو هبوط مستوى لا يبتلع
  // صامتاً بعد موافقة بشريّة صريحة)
  agentControl(action: 'pause' | 'resume' | 'stop' | 'confirm' | 'discard'): Promise<AgentState & { note?: string }>;
  agentState(): Promise<AgentState>;
  exportRun(req: ExportRequest): Promise<ExportJob>;
  on(event: 'job:progress', cb: (job: JobRecord) => void): () => void;
  on(event: 'agent:state', cb: (state: AgentState) => void): () => void;
  on(event: 'usage', cb: (u: UsageRecord) => void): () => void;
}

export interface ParsedAgentCommand {
  intent:
    | 'run-pipeline'
    | 'detect'
    | 'cleanup'
    | 'typeset'
    | 'fix-formatting'
    | 'apply-font'
    | 'review'
    | 'set-mode-editing'
    | 'set-mode-translation'
    | 'lock-region'
    | 'unlock-region'
    | 'retry-page'
    | 'stop'
    // ---- LAYER 2 · PHASE 19: قصدود التحرير المتقدم ----
    | 'batch-format'
    | 'find-replace'
    | 'mask-op'
    | 'bubble-fit'
    | 'region-edit'
    | 'proofread'
    | 'review-alternatives'
    | 'unknown';
  scope: 'region' | 'page' | 'chapter' | 'project';
  params: Record<string, unknown>;
  // ---- STAGE 06 · PHASE 14 (FR-T6-017): وسم مصدر التفسير للأوامر الطبيعية ----
  // اختيارية كلها للتوافق الخلفي الكامل مع القواعدي parseAgentCommand الذي
  // يعيد كائناً بلا وسم. source='llm' يعني أن الخرج جاء من LLM عبر البوابة
  // (مزود حقيقي حصراً) وتم اجتياز validateCommand على الاتحاد المغلق؛
  // source='rules' مع fallbackReason يعني احتياطياً موسوماً بعد فشل/غِياب LLM.
  source?: 'llm' | 'rules';
  /** خرج الـ LLM احتاج تطبيعاً للدخول في الاتحاد (إسقاط مفاتيح غريبة/تعبئة pipeline/تطبيع الخط) */
  canonicalized?: boolean;
  /** حُرِّفت صيغة معادية من المُدخل قبل التفسير (حقن عبر نص منسوخ من صفحة) */
  sanitized?: boolean;
  /** رُفض مُدخل معادٍ بالكامل — لم يُرسل للمزود ولم يُفسر */
  refused?: boolean;
  /** سبب الهبوط للاحتياطي القواعدي (اختياري — يغيب في التفسير القواعدي الصافي) */
  fallbackReason?: 'no-real-provider' | 'llm-error' | 'llm-invalid' | 'adversarial' | null;
}

export type { UsageRecord, ProviderInfo, AiCapability };
