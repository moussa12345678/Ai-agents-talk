// preload.ts — جسر contextBridge آمن: يعرض ZenithApi فقط (لا nodeIntegration) — PHASE 12
import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC,
  type ZenithApi,
  type FxRenderRequest,
  type FxRenderResponse,
  type FontsListEntry,
  type FontsReadResult,
} from '@shared/contracts/ipc';

// P17-R2 (FR-T4-014 «تكامل العرض»): الأعضاء الثلاثة تُعرَّض كامتداد نوعي محلي —
// العقود المشتركة هبطت مجمّدة من R1 بلا أعضاء الجسر (انحراف §8-7 في تقريره:
// ملكية preload/ZenithApi للرندرر)، وقاعدة هذا التكليف صفر تغيير في src/shared
// (العقود هبطت)، فالامتداد هنا يستهلك أنواع العقود نفسها المهبوطة حرفياً
// (FxRenderRequest/FxRenderResponse/FontsListEntry/FontsReadResult) ولا يخترع
// وجهاً جديداً. windowShim.ts يعلن الوجه المتطابق بنيوياً في الرندرر — التطابق
// بين الوجهين يضمنه استيراد النوع نفسه من المصدر نفسه.
type ZenithApiP17 = ZenithApi & {
  fxRender(req: FxRenderRequest): Promise<FxRenderResponse>;
  fontsList(): Promise<FontsListEntry[]>;
  fontsRead(family: string): Promise<FontsReadResult>;
};

const api: ZenithApiP17 = {
  appInfo: () => ipcRenderer.invoke(IPC.appInfo),
  settingsGet: () => ipcRenderer.invoke(IPC.settingsGet),
  settingsSet: (patch) => ipcRenderer.invoke(IPC.settingsSet, patch),
  projectsList: () => ipcRenderer.invoke(IPC.projectsList),
  projectCreate: (name, mode) => ipcRenderer.invoke(IPC.projectCreate, name, mode),
  projectOpen: (id) => ipcRenderer.invoke(IPC.projectOpen, id),
  projectSave: (id) => ipcRenderer.invoke(IPC.projectSave, id),
  projectClose: (id) => ipcRenderer.invoke(IPC.projectClose, id),
  projectBackup: (id) => ipcRenderer.invoke(IPC.projectBackup, id),
  projectSetMode: (projectId, level, targetId, mode) =>
    ipcRenderer.invoke(IPC.projectSetMode, projectId, level, targetId, mode),
  // STAGE 06 · PHASE 05 (FR-T6-015): كاتب مستوى المشروع من اللوحة
  projectSetAutonomy: (projectId, level) =>
    ipcRenderer.invoke(IPC.projectSetAutonomy, projectId, level),
  chapterList: (id) => ipcRenderer.invoke(IPC.chapterList, id),
  chapterCreate: (projectId, title) => ipcRenderer.invoke(IPC.chapterCreate, projectId, title),
  pageList: (chapterId) => ipcRenderer.invoke(IPC.pageList, chapterId),
  pageGet: (pageId) => ipcRenderer.invoke(IPC.pageGet, pageId),
  pageUpdateState: (pageId, state) => ipcRenderer.invoke(IPC.pageUpdateState, pageId, state),
  textImport: (payload) => ipcRenderer.invoke(IPC.textImport, payload),
  importRun: (req) => ipcRenderer.invoke(IPC.importRun, req),
  textFindReplace: (req) => ipcRenderer.invoke(IPC.textFindReplace, req),
  textBatchFormat: (req) => ipcRenderer.invoke(IPC.textBatchFormat, req),
  textExport: (projectId, pageId, format) => ipcRenderer.invoke(IPC.textExport, projectId, pageId, format),
  textImportFile: (projectId, pageId, content, format) => ipcRenderer.invoke(IPC.textImportFile, projectId, pageId, content, format),
  // P16-E03 (FR-T4-013 · S4-005 شقه الثاني): جسر قناة استعلام التنضيد —
  // الطلب الاتحادي يمر كما هو (التمييز البنيوي في المعالج — C06-§1.1).
  textLayout: (req) => ipcRenderer.invoke(IPC.textLayout, req),
  // P17-R2 (قرار D8): جسر قناة fx:v1 — الطلب الاتحادي يمر كما هو (نمط textLayout:
  // التمييز البنيوي 'blockId' in req في المعالج، لا هنا).
  fxRender: (req) => ipcRenderer.invoke(IPC.fxRender, req),
  // P17-R2 (قرار D5): جسرا الخطوط — سرد المضمّنة (eager/كسول) + قراءة بايتات
  // العائلة عند الطلب (SC 10.6MB لا يُحمّل إلا بطلب فعلي — read-on-demand).
  fontsList: () => ipcRenderer.invoke(IPC.fontsList),
  fontsRead: (family) => ipcRenderer.invoke(IPC.fontsRead, family),
  maskApplyStrokes: (req) => ipcRenderer.invoke(IPC.maskApplyStrokes, req),
  // PHASE 16 (S5-006 · تحكيم 16-3): جسر عائلة التنظيف — الطلبات تمر كما هي
  // (التحقق النقي في المعالج قبل أي فتح قاعدة — نمط maskApplyStrokes).
  cleanupPageState: (req) => ipcRenderer.invoke(IPC.cleanupPageState, req),
  cleanupCandidateImage: (req) => ipcRenderer.invoke(IPC.cleanupCandidateImage, req),
  cleanupReview: (req) => ipcRenderer.invoke(IPC.cleanupReview, req),
  cleanupRun: (req) => ipcRenderer.invoke(IPC.cleanupRun, req),
  cleanupWorkingImage: (req) => ipcRenderer.invoke(IPC.cleanupWorkingImage, req),
  // PHASE 18 (تحكيم 18-8): جسر التراجع/الإعادة — النمط الحرفي نفسه
  cleanupUndo: (req) => ipcRenderer.invoke(IPC.cleanupUndo, req),
  cleanupRedo: (req) => ipcRenderer.invoke(IPC.cleanupRedo, req),
  maskCreate: (req) => ipcRenderer.invoke(IPC.maskCreate, req),
  maskEdit: (req) => ipcRenderer.invoke(IPC.maskEdit, req),
  maskPreview: (req) => ipcRenderer.invoke(IPC.maskPreview, req),
  maskState: (req) => ipcRenderer.invoke(IPC.maskState, req),
  repairPreview: (req) => ipcRenderer.invoke(IPC.repairPreview, req),
  repairRun: (req) => ipcRenderer.invoke(IPC.repairRun, req),
  regionEdit: (req) => ipcRenderer.invoke(IPC.regionEdit, req),
  effectsValidate: (stack) => ipcRenderer.invoke(IPC.effectsValidate, stack),
  contextEstimateTokens: (text) => ipcRenderer.invoke(IPC.contextEstimateTokens, text),
  layerDelete: (projectId, layerId) => ipcRenderer.invoke(IPC.layerDelete, projectId, layerId),
  regionDelete: (projectId, regionId) => ipcRenderer.invoke(IPC.regionDelete, projectId, regionId),
  pageDelete: (projectId, pageId) => ipcRenderer.invoke(IPC.pageDelete, projectId, pageId),
  chapterDelete: (projectId, chapterId) => ipcRenderer.invoke(IPC.chapterDelete, projectId, chapterId),
  historyList: (projectId) => ipcRenderer.invoke(IPC.historyList, projectId),
  historyPush: (entry) => ipcRenderer.invoke(IPC.historyPush, entry),
  historyApply: (projectId, entryId, direction) =>
    ipcRenderer.invoke(IPC.historyApply, projectId, entryId, direction),
  providersList: () => ipcRenderer.invoke(IPC.providersList),
  providerUpsert: (cfg) => ipcRenderer.invoke(IPC.providerUpsert, cfg),
  providerDelete: (id) => ipcRenderer.invoke(IPC.providerDelete, id),
  providerSetKey: (id, key) => ipcRenderer.invoke(IPC.providerSetKey, id, key),
  providerTest: (id) => ipcRenderer.invoke(IPC.providerTest, id),
  usageList: () => ipcRenderer.invoke(IPC.usageList),
  pipelineRun: (req) => ipcRenderer.invoke(IPC.pipelineRun, req),
  pipelineControl: (jobId, action, stepId) =>
    ipcRenderer.invoke(IPC.pipelineControl, jobId, action, stepId),
  jobsList: (projectId) => ipcRenderer.invoke(IPC.jobsList, projectId),
  // P19 (قائمة مراجعة المحرر): أحداث المهام — عضو القناة jobs:events (الوجه
  // يتدفق من ZenithApi في العقود المشتركة — لا امتداد محلي: القناة سُجِّلت
  // مركزياً في contracts/ipc.ts لا من حاضنة وكيل مقيدة بقاعدة «صفر shared»).
  jobsEvents: (projectId, opts) => ipcRenderer.invoke(IPC.jobsEvents, projectId, opts),
  agentCommand: (req) => ipcRenderer.invoke(IPC.agentCommand, req),
  agentControl: (action) => ipcRenderer.invoke(IPC.agentControl, action),
  agentState: () => ipcRenderer.invoke(IPC.agentState),
  queueList: (req: { projectId: string; limit?: number }) => ipcRenderer.invoke(IPC.queueList, req),
  queueDecide: (req: { projectId: string; itemId: string; decision: 'DECIDED' | 'DISMISSED' }) => ipcRenderer.invoke(IPC.queueDecide, req),
  exportRun: (req) => ipcRenderer.invoke(IPC.exportRun, req),
  on: (event, cb) => {
    const channel = event === 'job:progress' ? IPC.eventJobProgress : event === 'agent:state' ? IPC.eventAgentState : IPC.eventUsage;
    const listener = (_e: unknown, data: any) => cb(data);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
};

contextBridge.exposeInMainWorld('zenith', api);
