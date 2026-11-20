// حالة الواجهة المركزية (zustand) + ناقل الأوامر CommandStack — PHASE 16/17
// [P16-E04] لقطات P16-C04 §3 (S1-S12) من hatchery/D04/store.patched.ts (المُبرهنة
// 181/13 — P16-D04.md؛ نفس لقطات E02 للجراحة المركزية) + حقول جلسة التحرير من
// P16-C05 §2-أ (editingTextBlockId · beginTextEdit/endTextEdit — من store.hatchery D07).
// القرار الموثق (C05 §1-ج/ح12 عبر D07): undo/redo لا يغلقان الجلسة قسراً — السطح
// يختم (closeEditRun) ثم يعيد زرع المسودة؛ openPage/deleteSelected يغلقان قسراً.
import { create } from 'zustand';
import type { Layer, Page, TextBlock, TextRegion, Mask, ProjectMeta, Chapter, AgentState, JobRecord, AutonomyLevel } from '@shared/domain/types';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { AppSettings, PageState, ZenithApi } from '@shared/contracts/ipc';
import { CommandStack } from '@shared/editor/commandStack';
import { t } from '@shared/i18n/index';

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
  // P16-C05 (§2-أ): جلسة التحرير داخل الكانفس — حالة UI صرف (كselectedLayerId/zoom:
  // بلا أمر، بلا DB، بلا تاريخ). draft/selection/caret حالة محلية في المكون.
  editingTextBlockId: string | null;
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
  closeEditRun(): void; // P16-C04 (S3R · S7)
  toggleVisible(layerId: string): void;
  setZoom(z: number): void;
  importTexts(entries: { pageOrder: number; text: string }[]): Promise<void>;
  importImages(source: { kind: 'folder' | 'archive'; path: string }): Promise<void>;
  runExport(format: 'psd' | 'png' | 'jpg' | 'pdf' | 'cbz' | 'zip'): Promise<void>;
  undo(): void;
  redo(): void;
  applyCmd(kind: string, payload: unknown, inverse: unknown, label: string): void;
  // P16-C05 (§2-أ): دورة جلسة التحرير داخل الكانفس (TextLayerEditable).
  beginTextEdit(id: string): void;
  endTextEdit(): void;
}

let cmdStack: CommandStack | null = null;
// P16-C04 (S1 · S3R) + P16-CP1 (F02-a): تأجيل الحفظ — عقد موثق: نافذة الانهيار
// ≤500ms (max-wait) + خمول 500ms (تراجعي) — قرار §3: طبقتان
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistDirty = false;
// P16-CP1 (F02-a · P1): أول-وقت وسخ لسقف-انتظار (max-wait) فوق التراجعي — الكتابة
// المتصلة (فجوات <500ms) كانت تمحو المؤقت وتسلحه إلى ما لا نهاية: 40 ضغطة @160ms
// ⟵ صفر تدفق خلال 6.32s (مقيس F02/S3) فcrash يفقد الجريان كاملاً من القناتين.
let persistFirstDirtyAt = 0;
let lastEvictToastAt = 0;
// P18-R2 (F02-01): رمز جيل متزايد لـopenPage — ضاغطة تفتح صفحة أحدث خلال
// await pageGet تجعل رد الصفحة القديمة قديماً فيُتجاهل (لا يُدمج في الجريان
// المفتوح للصفحة الجديدة ولا يطغى عليها بـset متأخر).
let openPageSeq = 0;
const PERSIST_DEBOUNCE_MS = 500;

export const useStore = create<AppState>((set, get) => {
  const persistPage = async () => {
    const { currentPageId, layers, textBlocks, regions } = get();
    if (!currentPageId) return;
    persistDirty = false; // التدفق يلغي المعلّق
    persistFirstDirtyAt = 0; // P16-CP1 (F02-a): نافذة max-wait جديدة تبدأ مع أول جدولة قادمة
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    await api().pageUpdateState(currentPageId, { layers, textBlocks, regions } as Partial<PageState>);
  };
  /** P16-C04 (S2): منتجو التيار (updateTextBlock — النص والنمط معاً، كلاهما text:update)
   *  يؤجلون 500ms تراجعياً. الفواصل ونقاط التفتيش تدفّق فوراً. الأفعال المنفصلة
   *  (add/delete/nudge/toggle/undo/redo) تبقى فورية — قاعدة الموقع لا النوع. */
  const schedulePersist = () => {
    persistDirty = true;
    // P16-CP1 (F02-a · max-wait): الجدولة بعد ≥500ms من أول-وقت الوسخ تدفّق فوراً —
    // لا تمحو المؤقت وتؤجل للأبد؛ التدفق يصفّر أول-وقت فتبدأ نافذة جديدة (العقد
    // الموثق أعلى الملف). الفواصل/نقاط التفتيش تبقى فورية كما هي.
    const now = Date.now();
    if (persistFirstDirtyAt === 0) persistFirstDirtyAt = now;
    if (now - persistFirstDirtyAt >= PERSIST_DEBOUNCE_MS) {
      void persistPage(); // تدفق فوري — نافذة الانهيار أُغلقت عند ≤500ms
      return;
    }
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistTimer = null;
      if (persistDirty) void persistPage();
    }, PERSIST_DEBOUNCE_MS);
  };

  const makeStack = () =>
    new CommandStack(
      {
        apply: () => {
          /* يطبق المتصل التغيير قبل/أثناء execute — هنا للإشعار فقط */
        },
        applyInverse: () => {
          /* كذلك */
        },
      },
      200, // السقف الآن على الأوامر المدموجة (وحدات جلسات) — C04 §4
      {
        // P16-C04 (S3): صف تاريخ واحد لكل أمر عند ختمه (جريان مدموج أو جلسة-من-1) —
        // يحل محل historyPush داخل applyCmd (عامل 6× مقيس في A07 §4)
        onRunClose: (sealed) => {
          const { currentProject, currentPageId } = get();
          if (!currentProject) return;
          void api().historyPush({
            projectId: currentProject.id,
            pageId: currentPageId,
            kind: sealed.kind,
            payload: sealed.payload,
            inverse: sealed.inverse,
            label: sealed.label,
            actor: sealed.actor,
            providerId: sealed.providerId,
          });
        },
        // P16-C04: الطرد معلَن — toast للمستخدم + warn للمطور (خنق 5s ضد عاصفة الطرد)
        onEvict: (evicted) => {
          console.warn('[CommandStack] سقف التراجع (200) — طرد أقدم أمر:', evicted.kind, evicted.label);
          const now = Date.now();
          if (now - lastEvictToastAt > 5000) {
            lastEvictToastAt = now;
            get().toast('info', t('editor.historyEvicted', get().locale));
          }
        },
      },
    );

  return {
    ready: false,
    settings: {
      locale: 'ar',
      autonomy: 'L0',
      budgetUsd: null,
      maxRequestsPerRun: null,
      // STAGE 06 · PHASE 06 (FR-T6-016): سقف ميزانية الفصل — null افتراضاً
      // (الرفض الاحترازي عند المسار السحابي الحقيقي — مرآة S5-003)
      chapterBudgetUsd: null,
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
    // P16-C05 (§2-أ):
    editingTextBlockId: null,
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
      autonomy: 'L0',
      // STAGE 06 · PHASE 04 (FR-T6-003): عضو الإشراف الحي — مهمل حتى أول بث
      currentJobId: null,
      // STAGE 06 · PHASE 05 (FR-T6-015): لا فعل موقوف ولا بوابة صفحة في السكون
      pendingApproval: null,
      awaitingPageConfirm: null,
    },
    toasts: [],
    historyLen: 0,
    redoLen: 0,

    async init() {
      // P18-R2 (F02-05): ختم مكدس الجلسة السابقة قبل استبداله — init ثانٍ (StrictMode
      // أو إعادة دخول) كان يتم المكدس القديم بلا ختم فلا يُكتب صف الجريان المفتوح أبداً.
      cmdStack?.closeRun();
      const settings = await api().settingsGet();
      cmdStack = makeStack();
      // عزل الاختبارات (نمط D07): مؤقتات التأجيل تُصفّر مع كل init — لا تسريب
      // عدّادات بين حالات jsdom التي تزرع المتجر مباشرة بلا init.
      if (persistTimer) clearTimeout(persistTimer);
      persistTimer = null;
      persistDirty = false;
      persistFirstDirtyAt = 0; // P16-CP1 (F02-a): عزل الاختبارات — نافذة نظيفة مع كل init
      const projects = await api().projectsList();
      set({ ready: true, settings, locale: settings.locale, projects });
      api().on('job:progress', (job) => set({ job }));
      api().on('agent:state', (agent) => set({ agent }));
      // P16-C04: أفضل جهد لإقفال نافذة ≤500ms عند إغفاء/إغلاق النافذة (crash نفسه لا يمر هنا)
      window.addEventListener('beforeunload', () => { if (persistDirty) void persistPage(); });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && persistDirty) void persistPage();
      });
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
      // P16-C05 (§2-ج): إغلاق قسري — الجلسة تُبطل قبل تبديل الصفحة
      get().endTextEdit();
      // P16-C04 (S4): تدفق معلّق الصفحة الحالية قبل الاستبدال (اللقطة تُقرأ تزامنياً قبل set)
      await persistPage();
      // P18-R2 (F02-01): رمز جيل — كل openPage يرفع العدّاد؛ الرد الذي يعود وقد
      // فُتحت صفحة أحدث (seq !== openPageSeq) يُتجاهل صامتاً (return).
      const seq = ++openPageSeq;
      const st: PageState = await api().pageGet(pageId);
      if (seq !== openPageSeq) return; // P18-R2 (F02-01): فُتحت صفحة أحدث — رد قديم يُتجاهل
      // مراجعة R2: سجل التراجع خاص بالصفحة — لا يعبر الصفحات
      // (clear يختم أولاً: صف الجريان المفتوح يُكتب على الصفحة القديمة قبل المسح — C10)
      cmdStack?.clear();
      // P18-R2 (D4): استعادة سجل التراجع من history — التراجع يعمل عبر الجلسات
      // (historyList قائمة: أقدم-أولاً بسقف 500 — معالج القناة في ipc.ts/listHistory).
      // أفضل-جهد: فشل الجلب لا يمنع فتح الصفحة (مكدس فارغ كما كان).
      const proj = get().currentProject;
      if (proj && cmdStack) {
        try {
          const rows = (await api().historyList(proj.id)).filter((h) => h.pageId === pageId);
          // إعادة فحص الجيل بعد await الثانية (امتداد F02-01): استعادة متأخرة لصفحة
          // أقدم لا تطغى على مكدس الصفحة الأحدث ولا على حالتها.
          if (seq !== openPageSeq) return;
          cmdStack.restore(rows.map((h) => ({
            kind: h.kind, payload: h.payload, inverse: h.inverse, label: h.label,
            actor: h.actor, providerId: h.providerId, ts: h.ts ?? Date.now(),
          })));
        } catch { /* history أفضل-جهد — لا يمنع فتح الصفحة */ }
      }
      set({ currentPageId: pageId, layers: st.layers, textBlocks: st.textBlocks, regions: st.regions, masks: st.masks, selectedLayerId: null, historyLen: cmdStack?.undoCount ?? 0, redoLen: 0 });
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
        // شرطي كنظيريه S09/S10؛ يصل DB عبر applyPageState في projectService
        // (مرساة رمزية لا رقم سطر — إسناد projectService.ts:399 السابق كان
        // انجرف بإضافات الفازة 05 فوقه دون أن يُصحح).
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
      schedulePersist(); // P16-C04 (S5): منتج التيار يؤجل — لا void persistPage()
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
      // P16-C05 (§2-ج): إغلاق قسري — حذف الطبقة المحرَّرة يبطل الجلسة أولاً
      get().endTextEdit();
      await persistPage();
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
      // P16-C04 (S6 · S3R): النقر فاصل الجلسة — ختم + تدفق المعلّق فقط
      // (نقرة بلا تحرير = صفر كتابة)
      cmdStack?.closeRun();
      if (persistDirty || persistTimer) void persistPage();
      set({ selectedLayerId: id });
    },

    /** P16-C04 (S7 · S3R): ختم الجلسة عند blur — يوصل في textarea الكانفسي
     *  (TextLayerEditable) — عقد §5 (السطح الكاتب الوحيد). */
    closeEditRun() {
      const sealed = cmdStack?.closeRun();
      if (sealed || persistDirty || persistTimer) void persistPage();
    },

    // ── P16-C05 (§2-أ): جلسة التحرير داخل الكانفس ──
    /** تفعيل الجلسة — من dblclick فوق الكتلة (أو زر «تحرير في اللوحة»).
     *  تبديل كتلة ⇒ ختم جريان الأولى (فاصل الظاهر C04 §1) قبل الفتح. */
    beginTextEdit(id) {
      const cur = get().editingTextBlockId;
      if (cur === id) return;
      if (cur !== null) get().closeEditRun();
      set({ editingTextBlockId: id });
    },

    /** إنهاء الجلسة (حالة عرض فقط — لا أمر ولا DB ولا تاريخ) */
    endTextEdit() {
      if (get().editingTextBlockId === null) return;
      set({ editingTextBlockId: null });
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
        // STAGE 06 (S6-AB): استهداف الفصل المعروض — فصل الصفحة المفتوحة حالياً لا تخمين
        // الفصل الأول دائماً (كان يُدخِل الاستيراد اليدوي في فصلٍ خاطئ في المشاريع
        // متعددة الفصول). لا صفحة معروضة ⇒ نفس السلوك القديم (الفصل الأول).
        const displayedChapterId = get().pages.find((pg) => pg.id === get().currentPageId)?.chapterId ?? null;
        let chapterId = displayedChapterId ?? get().chapters[0]?.id;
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
          report.rejected.length > 0 ? `${report.rejected.length} مرفوض (${report.rejected[0]?.reason ?? ''})` : null,
        ].filter(Boolean);
        get().toast(okCount > 0 ? 'ok' : 'error', parts.join(' · ') || 'لا نتائج');
        // إعادة تحميل المشروع (صفحات جديدة)
        await get().openProject(p.id);
      } catch (e: any) {
        get().toast('error', e?.message ?? 'فشل الاستيراد');
      }
    },

    async importTexts(entries) {
      // STAGE 06 (S6-AB): نفس استهداف الفصل المعروض في importImages أعلاه.
      const displayedChapterId = get().pages.find((pg) => pg.id === get().currentPageId)?.chapterId ?? null;
      const chapterId = displayedChapterId ?? get().chapters[0]?.id;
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

    // [P16-E04 — القرار الموثق أعلى الملف]: undo/redo لا يغلقان الجلسة قسراً —
    // مسار Ctrl+Z داخل الجلسة (C05 §1-ج): السطح يختم (closeEditRun) ثم يستدعي undo
    // ثم يعيد زرع المسودة (اشتراكه في نص المتجر). النواة نفسها تختم الجريان داخل
    // undo() (C04 C6). حماية الانفصال من اشتراك السطح — TextLayerEditable.
    undo() {
      const cmd = cmdStack?.undo();
      if (!cmd) return;
      // تنفيذ عكسي فعلي حسب نوع الأمر (نفس منطق المتجر)
      applyInverse(set, get, cmd.kind, cmd.inverse);
      set({ historyLen: cmdStack?.undoCount ?? 0, redoLen: cmdStack?.redoCount ?? 0 }); // S8: العد الفعلي
      void persistPage(); // قفزة حالة = نقطة تفتيش فورية
    },

    redo() {
      const cmd = cmdStack?.redo();
      if (!cmd) return;
      applyForward(set, get, cmd.kind, cmd.payload);
      set({ historyLen: cmdStack?.undoCount ?? 0, redoLen: cmdStack?.redoCount ?? 0 }); // S9
      void persistPage();
    },

    applyCmd(kind, payload, inverse, label) {
      // P16-C04 (S10 · S3R · B03 §5): المفتاح يُشتق هنا — النواة عمياء والسياسة هنا.
      // جريان الكتابة فقط: text:update · نفس الكتلة · patch.text حصراً.
      cmdStack?.execute(kind, payload, inverse, label, { coalesceKey: coalesceKeyOf(kind, payload) });
      set({ historyLen: cmdStack?.undoCount ?? 0, redoLen: cmdStack?.redoCount ?? 0 });
      // مراجعة R2: تثبيت السجل — انتقل إلى onRunClose (S3): صف واحد عند ختم الجلسة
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

/** P16-C04 (S11 · S3R · عقد B03 §5): مفتاح الدمج = text:update + الكتلة نفسها +
 * patch مفتاحه الوحيد 'text'. ما عداه (style/bbox/أنواع أخرى) بلا مفتاح ⇒ جلسة-من-1.
 * (زر الاتجاه: patch.style ⇒ لا يندمج — أمر مستقل لكل تبديلة — B07-§4-3.) */
function coalesceKeyOf(kind: string, payload: unknown): string | undefined {
  if (kind !== 'text:update') return undefined;
  const p = payload as { id?: unknown; patch?: Record<string, unknown> } | null;
  if (!p || typeof p.id !== 'string' || p.id === '' || !p.patch) return undefined;
  const keys = Object.keys(p.patch);
  if (keys.length !== 1 || keys[0] !== 'text') return undefined;
  return `text:update|${p.id}|text`;
}

export type { AppState, AutonomyLevel };
