// preload.ts — جسر contextBridge آمن: يعرض ZenithApi فقط (لا nodeIntegration) — PHASE 12
import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type ZenithApi } from '@shared/contracts/ipc';

const api: ZenithApi = {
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
  maskApplyStrokes: (req) => ipcRenderer.invoke(IPC.maskApplyStrokes, req),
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
  agentCommand: (req) => ipcRenderer.invoke(IPC.agentCommand, req),
  agentControl: (action) => ipcRenderer.invoke(IPC.agentControl, action),
  agentState: () => ipcRenderer.invoke(IPC.agentState),
  exportRun: (req) => ipcRenderer.invoke(IPC.exportRun, req),
  on: (event, cb) => {
    const channel = event === 'job:progress' ? IPC.eventJobProgress : event === 'agent:state' ? IPC.eventAgentState : IPC.eventUsage;
    const listener = (_e: unknown, data: any) => cb(data);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
};

contextBridge.exposeInMainWorld('zenith', api);
