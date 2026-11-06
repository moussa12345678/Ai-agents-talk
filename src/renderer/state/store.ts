// حالة الواجهة المركزية (zustand) + ناقل الأوامر CommandStack — PHASE 16/17
import { create } from 'zustand';
import type { Layer, Page, TextBlock, TextRegion, Mask, ProjectMeta, Chapter, AgentState, JobRecord, AutonomyLevel } from '@shared/domain/types';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { AppSettings, PageState, ZenithApi } from '@shared/contracts/ipc';
import { CommandStack } from '@shared/editor/commandStack';

declare global {
  interface Window {
    zenith: ZenithApi;
  }
}

const api = () => window.zenith;

interface Toast {
  id: number;
  kind: 'info' | 'error' | 'ok';
  text: string;
}

interface AppState {
  ready: boolean;
  settings: AppSettings;
  locale: 'ar' | 'en';
  tab: 'home' | 'editor' | 'agent' | 'settings';
  projects: ProjectMeta[];
  currentProject: ProjectMeta | null;
  chapters: Chapter[];
  pages: Page[];
  currentPageId: string | null;
  layers: Layer[];
  textBlocks: TextBlock[];
  regions: TextRegion[];
  masks: Mask[];
  selectedLayerId: string | null;
  zoom: number;
  job: JobRecord | null;
  agent: AgentState;
  toasts: Toast[];
  historyLen: number;
  redoLen: number;
  // actions
  init(): Promise<void>;
  setTab(t: AppState['tab']): void;
  setLocale(l: 'ar' | 'en'): Promise<void>;
  toast(kind: Toast['kind'], text: string): void;
  createProject(name: string, mode: 'editing' | 'translation'): Promise<void>;
  openProject(id: string): Promise<void>;
  saveProject(): Promise<void>;
  openPage(pageId: string): Promise<void>;
  addTextLayer(x?: number, y?: number): Promise<void>;
  updateTextBlock(id: string, patch: Partial<TextBlock>, label?: string): void;
  nudgeSelected(dx: number, dy: number): void;
  deleteSelected(): Promise<void>;
  selectLayer(id: string | null): void;
  toggleVisible(layerId: string): void;
  setZoom(z: number): void;
  importTexts(entries: { pageOrder: number; text: string }[]): Promise<void>;
  importImages(source: { kind: 'folder' | 'archive'; path: string }): Promise<void>;
  runExport(format: 'psd' | 'png' | 'jpg' | 'pdf' | 'cbz' | 'zip'): Promise<void>;
  undo(): void;
  redo(): void;
  applyCmd(kind: string, payload: unknown, inverse: unknown, label: string): void;
}

let cmdStack: CommandStack | null = null;

export const useStore = create<AppState>((set, get) => {
  const persistPage = async () => {
    const { currentPageId, layers, textBlocks, regions } = get();
    if (!currentPageId) return;
    await api().pageUpdateState(currentPageId, { layers, textBlocks, regions } as Partial<PageState>);
  };

  const makeStack = () =>
    new CommandStack({
      apply: () => {
        /* يطبق المتصل التغيير قبل/أثناء execute — هنا للإشعار فقط */
      },
      applyInverse: () => {
        /* كذلك */
      },
    });

  return {
    ready: false,
    settings: {
      locale: 'ar',
      autonomy: 'manual',
      budgetUsd: null,
      maxRequestsPerRun: null,
      defaultMode: 'editing',
      devMockProvider: true,
      // P15 (C01-3 · B01-13): literal الإعدادات — اتحاد AppSettings المغلق يجرد
      // نقاط الختم بالمترجم (كسر ترجمة إيجابي مقصود؛ يُحل مع موك app.test.tsx بنفس الالتزام).
      digitPolicy: 'preserve',
    },
    locale: 'ar',
    tab: 'home',
    projects: [],
    currentProject: null,
    chapters: [],
    pages: [],
    currentPageId: null,
    layers: [],
    textBlocks: [],
    regions: [],
    masks: [],
    selectedLayerId: null,
    zoom: 0.6,
    job: null,
    agent: {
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
    },
    toasts: [],
    historyLen: 0,
    redoLen: 0,

    async init() {
      const settings = await api().settingsGet();
      cmdStack = makeStack();
      const projects = await api().projectsList();
      set({ ready: true, settings, locale: settings.locale, projects });
      api().on('job:progress', (job) => set({ job }));
      api().on('agent:state', (agent) => set({ agent }));
    },

    setTab(tab) {
      set({ tab });
    },

    async setLocale(locale) {
      const settings = await api().settingsSet({ locale });
      set({ settings, locale });
      document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = locale;
    },

    toast(kind, text) {
      const id = Date.now() + Math.random();
      set({ toasts: [...get().toasts, { id, kind, text }] });
      setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 5000);
    },

    async createProject(name, mode) {
      const p = await api().projectCreate(name, mode);
      set({ projects: [p, ...get().projects] });
      await get().openProject(p.id);
    },

    async openProject(id) {
      const snap = await api().projectOpen(id);
      set({ currentProject: snap.project, chapters: snap.chapters, pages: snap.pages, tab: 'editor' });
      if (snap.pages.length > 0) await get().openPage(snap.pages[0]!.id);
    },

    async saveProject() {
      if (!get().currentProject) return;
      await persistPage();
      const { revision } = await api().projectSave(get().currentProject!.id);
      get().toast('ok', `تم الحفظ (مراجعة ${revision})`);
    },

    async openPage(pageId) {
      const st: PageState = await api().pageGet(pageId);
      // مراجعة R2: سجل التراجع خاص بالصفحة — لا يعبر الصفحات
      cmdStack?.clear();
      set({ currentPageId: pageId, layers: st.layers, textBlocks: st.textBlocks, regions: st.regions, masks: st.masks, selectedLayerId: null, historyLen: 0, redoLen: 0 });
    },

    async addTextLayer(x = 60, y = 60) {
      const { currentPageId, layers, textBlocks } = get();
      if (!currentPageId) return;
      const page = get().pages.find((p) => p.id === currentPageId)!;
      const id = `L${Date.now().toString(36)}`;
      const layer: Layer = {
        id,
        pageId: currentPageId,
        kind: 'text',
        name: `نص ${layers.length + 1}`,
        order: 10 + layers.length,
        visible: true,
        opacity: 1,
        origin: 'user',
        bbox: { x, y, w: Math.min(360, page.width * 0.35), h: 130 },
      };
      // P15 (C01-3أ · B06-ختم#3): سياسة المستخدم عند الإنشاء — من متجر الإعدادات
      // (get() داخل منشئ المتجر؛ النوع non-optional بعد S05 فال?? تحوط للموكات الجزئية).
      const policy = get().settings.digitPolicy ?? 'preserve';
      const tb: TextBlock = {
        id: `tb:${id}`,
        layerId: id,
        regionId: null,
        text: '',
        // P15 (C01-3أ · B06-ختم#3): ختم كتل المستخدم عند الإنشاء — المصدر متجر
        // الإعدادات عبر get() المتاح في النطاق (لا useStore.getState الخارجي).
        // شرطي كنظيريه S09/S10؛ يصل DB عبر applyPageState (projectService.ts:399).
        style: { ...DEFAULT_TEXT_STYLE, ...(policy !== 'preserve' ? { digitPolicy: policy } : {}) },
        renderedAt: null,
      };
      const before = { layers, textBlocks };
      set({
        layers: [...layers, layer],
        textBlocks: [...textBlocks, tb],
        selectedLayerId: id,
      });
      get().applyCmd(
        'layer:add',
        { layer, textBlock: tb },
        { before },
        `إضافة طبقة نص`,
      );
      await persistPage();
    },

    updateTextBlock(id, patch, label = 'تعديل نص') {
      const { textBlocks } = get();
      const idx = textBlocks.findIndex((t) => t.id === id);
      if (idx < 0) return;
      const before = { ...textBlocks[idx]! };
      const next = [...textBlocks];
      next[idx] = { ...before, ...patch } as TextBlock;
      set({ textBlocks: next });
      get().applyCmd('text:update', { id, patch }, { id, patch: before }, label);
      void persistPage();
    },

    nudgeSelected(dx, dy) {
      const { selectedLayerId, layers } = get();
      if (!selectedLayerId) return;
      const idx = layers.findIndex((l) => l.id === selectedLayerId);
      if (idx < 0) return;
      const before = { ...layers[idx]! };
      if (!before.bbox) return; // مراجعة R2: طبقات بلا bbox (مثل clean) لا تُحرّك
      const l = layers[idx]!;
      const next = [...layers];
      const newBbox = { ...l.bbox!, x: l.bbox!.x + dx, y: l.bbox!.y + dy };
      next[idx] = { ...l, bbox: newBbox };
      set({ layers: next });
      // مراجعة R2: صيغة موحدة {id, patch} ليعمل undo/redo فعلاً
      get().applyCmd('layer:move', { id: selectedLayerId, patch: { bbox: newBbox } }, { id: selectedLayerId, patch: { bbox: before.bbox } }, 'تحريك طبقة');
      void persistPage();
    },

    async deleteSelected() {
      const { selectedLayerId, layers, textBlocks } = get();
      if (!selectedLayerId) return;
      const layer = layers.find((l) => l.id === selectedLayerId)!;
      const tb = textBlocks.find((t) => t.layerId === selectedLayerId);
      const before = { layers, textBlocks };
      set({
        layers: layers.filter((l) => l.id !== selectedLayerId),
        textBlocks: textBlocks.filter((t) => t.layerId !== selectedLayerId),
        selectedLayerId: null,
      });
      get().applyCmd('layer:delete', { id: selectedLayerId }, { before, layer, textBlock: tb }, 'حذف طبقة');
      await persistPage();
    },

    selectLayer(id) {
      set({ selectedLayerId: id });
    },

    toggleVisible(layerId) {
      const { layers } = get();
      const idx = layers.findIndex((l) => l.id === layerId);
      if (idx < 0) return;
      const before = layers[idx]!.visible;
      const next = [...layers];
      next[idx] = { ...next[idx]!, visible: !before };
      set({ layers: next });
      get().applyCmd('layer:visible', { id: layerId, patch: { visible: !before } }, { id: layerId, patch: { visible: before } }, 'إظهار/إخفاء');
      void persistPage();
    },

    setZoom(zoom) {
      set({ zoom: Math.min(4, Math.max(0.08, zoom)) });
    },

    // P23/PL3-001: مسار استيراد الصور المتاح للمستخدم — كان ImportService معزولاً بلا قناة ولا زر
    async importImages(source: { kind: 'folder' | 'archive'; path: string }) {
      const p = get().currentProject;
      if (!p) {
        get().toast('error', 'افتح مشروعاً أولاً');
        return;
      }
      try {
        let chapterId = get().chapters[0]?.id;
        if (!chapterId) {
          const ch = await api().chapterCreate(p.id, 'الفصل الأول');
          chapterId = ch.id;
          set({ chapters: [ch] });
        }
        const report = await api().importRun({ projectId: p.id, chapterId, source });
        const okCount = report.imported.length;
        const parts = [
          okCount > 0 ? `استُوردت ${okCount} صفحة` : null,
          report.duplicates.length > 0 ? `${report.duplicates.length} مكررة` : null,
          report.missing.length > 0 ? `مفقود محتمل: ${report.missing.join(',')}` : null,
          report.rejected.length > 0 ? `${report.rejected.length} مرفوضة (${report.rejected[0]?.reason ?? ''})` : null,
        ].filter(Boolean);
        get().toast(okCount > 0 ? 'ok' : 'error', parts.join(' · ') || 'لا نتائج');
        // إعادة تحميل المشروع (صفحات جديدة)
        await get().openProject(p.id);
      } catch (e: any) {
        get().toast('error', e?.message ?? 'فشل الاستيراد');
      }
    },

    async importTexts(entries) {
      const chapterId = get().chapters[0]?.id;
      if (!chapterId) {
        get().toast('error', 'لا يوجد فصل — استورد صفحات أولاً');
        return;
      }
      const res = await api().textImport({ chapterId, entries });
      get().toast('ok', `تم استيراد ${res.applied} نصاً`);
      if (get().currentPageId) await get().openPage(get().currentPageId!);
    },

    async runExport(format) {
      const p = get().currentProject;
      if (!p) return;
      try {
        const job = await api().exportRun({
          projectId: p.id,
          format,
          targetDir: `${p.dirPath}/work/export`,
          pageIds: null,
          includeOriginalLayer: true,
          includeCleanLayer: true,
        });
        get().toast('ok', `تم التصدير (${format}) → ${job.targetPath}`);
      } catch (e: any) {
        get().toast('error', e?.message ?? 'فشل التصدير');
      }
    },

    undo() {
      const cmd = cmdStack?.undo();
      if (!cmd) return;
      // تنفيذ عكسي فعلي حسب نوع الأمر (نفس منطق المتجر)
      applyInverse(set, get, cmd.kind, cmd.inverse);
      set({ historyLen: cmdStack?.undoCount ?? 0, redoLen: cmdStack?.canRedo ? 1 : 0 });
      void persistPage();
    },

    redo() {
      const cmd = cmdStack?.redo();
      if (!cmd) return;
      applyForward(set, get, cmd.kind, cmd.payload);
      set({ historyLen: cmdStack?.undoCount ?? 0, redoLen: cmdStack?.canRedo ? 1 : 0 });
      void persistPage();
    },

    applyCmd(kind, payload, inverse, label) {
      const cmd = cmdStack?.execute(kind, payload, inverse, label);
      set({ historyLen: cmdStack?.undoCount ?? 0, redoLen: cmdStack?.canRedo ? 1 : 0 });
      // مراجعة R2: تثبيت السجل في قاعدة المشروع (يبقى بعد الإغلاق)
      if (cmd) {
        const { currentProject, currentPageId } = get();
        if (currentProject) {
          void api().historyPush({
            projectId: currentProject.id,
            pageId: currentPageId,
            kind: cmd.kind,
            payload: cmd.payload,
            inverse: cmd.inverse,
            label: cmd.label,
            actor: cmd.actor,
            providerId: cmd.providerId,
          });
        }
      }
    },
  };
});

type Set = (partial: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;
type Get = () => AppState;

function applyInverse(set: Set, get: Get, kind: string, inverse: any): void {
  switch (kind) {
    case 'layer:add':
    case 'layer:delete':
    case 'text:update':
    case 'layer:move':
    case 'layer:visible':
      if (inverse?.before) {
        set({ layers: inverse.before.layers, textBlocks: inverse.before.textBlocks });
      } else if (inverse?.id && inverse?.patch) {
        const { textBlocks, layers } = get();
        if (kind === 'layer:visible' || kind === 'layer:move') {
          set({ layers: layers.map((l) => (l.id === inverse.id ? { ...l, ...inverse.patch } : l)) });
        } else {
          set({ textBlocks: textBlocks.map((t) => (t.id === inverse.id ? { ...t, ...inverse.patch } : t)) });
        }
      }
      return;
    default:
      return;
  }
}

function applyForward(set: Set, get: Get, kind: string, payload: any): void {
  if (payload?.layer && payload?.textBlock) {
    set({
      layers: [...get().layers.filter((l) => l.id !== payload.layer.id), payload.layer],
      textBlocks: [...get().textBlocks.filter((t) => t.id !== payload.textBlock.id), payload.textBlock],
    });
    return;
  }
  if (payload?.id && payload?.patch) {
    const { textBlocks, layers } = get();
    if (kind === 'layer:visible' || kind === 'layer:move') {
      set({ layers: layers.map((l) => (l.id === payload.id ? { ...l, ...payload.patch } : l)) });
    } else if (payload.id.startsWith('tb:')) {
      set({ textBlocks: textBlocks.map((t) => (t.id === payload.id ? { ...t, ...payload.patch } : t)) });
    }
  }
  if (payload?.id && kind === 'layer:delete') {
    set({
      layers: get().layers.filter((l) => l.id !== payload.id),
      textBlocks: get().textBlocks.filter((t) => t.layerId !== payload.id),
    });
  }
}

export type { AppState, AutonomyLevel };
