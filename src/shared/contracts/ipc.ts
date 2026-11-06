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
  agentCommand: 'agent:command',
  agentControl: 'agent:control',
  agentState: 'agent:state',
  exportRun: 'export:run',
  fontsDir: 'fonts:dir',
  eventJobProgress: 'event:job:progress',
  eventAgentState: 'event:agent:state',
  eventUsage: 'event:usage',
} as const;

export interface AppSettings {
  locale: 'ar' | 'en';
  autonomy: AutonomyLevel;
  budgetUsd: number | null;
  maxRequestsPerRun: number | null;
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
 *  (layout.ts:899) — القناة لا تدمج شيئاً خفياً (لا digitPolicy من الإعدادات). */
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
  agentCommand(req: AgentCommandRequest): Promise<{ parsed: ParsedAgentCommand; jobId?: string }>;
  agentControl(action: 'pause' | 'resume' | 'stop'): Promise<AgentState>;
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
}

export type { UsageRecord, ProviderInfo, AiCapability };
