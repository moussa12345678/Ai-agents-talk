// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════════
// tests/ui/store-openpage-f02.test.tsx — P18-R2 (لوحة D · قرارا D3/D4): عائلة
// NEW-16-F02 لسلامة الجلسة في المتجر + undo-عبر-الجلسات:
//   F02-01 سباق openPage: رمز جيل متزايد (module-level seq) — رد pageGet المتأخر
//          لصفحة قديمة يُتجاهل (كان يطغى بـset متأخر فيُدمج في الجريان المفتوح
//          للصفحة الجديدة ثم يُخسر).
//   F02-05 init() الثاني يختم المكدس القديم قبل makeStack — StrictMode بلا يتم
//          (صف history للجريان المفتوح يُكتب عبر onRunClose→historyPush).
//   D4 undo-عبر-الجلسات: openPage يستعيد المكدس من historyList (القائمة:
//          أقدم-أولاً بسقف 500) بعد تصفية pageId ⇒ undo الاعتيادي يعمل بعد
//          إعادة الفتح — historyApply تبقى no-op للسجل التوثيقي.
// هنا في tests/ui لأنها تحتاج jsdom + @renderer (نمط store-coalescing.test.tsx).
// api وهمي قابل للتحكم: pageGet مؤجلة-بالوعد (deferred) يحلّها الاختبار بالترتيب
// الذي يريده — أداة سباق F02-01 الحرفية.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { useStore } from '@renderer/state/store';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle, TextBlock, Layer, Page, ProjectMeta, HistoryEntry } from '@shared/domain/types';
import type { PageState } from '@shared/contracts/ipc';

/** وعد قابل للحل اليدوي — أداة السباق: نحلّ رد الصفحة الأحدث أولاً ثم القديم */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

/** تصفية الميكروتاسك حتى يستقر عدد نداءات pageGet المعلّقة — pageGet لا يُستدعى
 *  إلا بعد اجتياز await persistPage داخل openPage (لا مؤقتات هنا: الميكروتاسك
 *  تجري بغض النظر عن المؤقتات الوهمية). */
async function untilPageGets(n: number) {
  for (let i = 0; i < 100 && pageGetPending.length < n; i++) await Promise.resolve();
  expect(pageGetPending.length).toBe(n);
}

const settings = {
  locale: 'ar' as const,
  autonomy: 'manual' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  digitPolicy: 'preserve' as const,
};
const pageUpdateCalls: { pageId: unknown; patch: unknown }[] = [];
const historyPushCalls: Record<string, unknown>[] = [];
/** نداءات pageGet المعلّقة — كل نداء يعلق حتى يحلّه الاختبار */
const pageGetPending: { pageId: string; resolve: (st: PageState) => void }[] = [];
/** صفوف historyList التي يرجّعها الوهمي (يضبطها اختبار D4) */
let historyRows: HistoryEntry[] = [];
/** إن ضُبط: historyList يرمي (اختبار أفضل-جهد D4) */
let historyListError: Error | null = null;

const PROJECT: ProjectMeta = {
  id: 'p1', name: 'مشروع R2', dirPath: '/tmp/p1', createdAt: '', updatedAt: '',
  mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0,
};
const PG1: Page = {
  id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png',
  width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported',
};
const PG2: Page = { ...PG1, id: 'pg2', order: 1, fileName: 'p002.png', originalPath: '/tmp/p1/pages/p002.png' };
const PAGES: Page[] = [PG1, PG2];

/** حالة صفحة كاملة (PageState) بطبقة/كتلة واحدة قابلة للتمييز — أداة السباق */
const stateOf = (page: Page, layerId: string, text: string): PageState => ({
  page,
  layers: [{
    id: layerId, pageId: page.id, kind: 'text', name: `نص ${layerId}`, order: 10, visible: true,
    opacity: 1, origin: 'user', bbox: { x: 60, y: 60, w: 360, h: 140 },
  }],
  textBlocks: [{
    id: `tb:${layerId}`, layerId, regionId: null, text,
    style: { ...DEFAULT_TEXT_STYLE } as TextStyle, renderedAt: null,
  }],
  regions: [],
  masks: [],
});

beforeAll(() => {
  (window as unknown as { zenith: unknown }).zenith = {
    settingsGet: async () => settings,
    projectsList: async () => [],
    pageGet: (pageId: string) => {
      const d = deferred<PageState>();
      pageGetPending.push({ pageId, resolve: d.resolve });
      return d.promise;
    },
    pageUpdateState: async (pageId: unknown, patch: unknown) => { pageUpdateCalls.push({ pageId, patch }); },
    historyList: async () => {
      if (historyListError) throw historyListError;
      return historyRows;
    },
    historyPush: async (entry: Record<string, unknown>) => { historyPushCalls.push(entry); },
    on: () => () => {},
  };
});
beforeEach(() => {
  vi.useFakeTimers();
  pageUpdateCalls.length = 0;
  historyPushCalls.length = 0;
  pageGetPending.length = 0;
  historyRows = [];
  historyListError = null;
});
afterEach(() => { vi.useRealTimers(); });

function plant(currentPageId: string, text: string) {
  const layer: Layer = {
    id: 'L1', pageId: currentPageId, kind: 'text', name: 'نص 1', order: 10, visible: true,
    opacity: 1, origin: 'user', bbox: { x: 60, y: 60, w: 360, h: 140 },
  };
  const tb: TextBlock = {
    id: 'tb:L1', layerId: 'L1', regionId: null, text,
    style: { ...DEFAULT_TEXT_STYLE } as TextStyle, renderedAt: null,
  };
  useStore.setState({
    currentProject: PROJECT, pages: PAGES, currentPageId,
    layers: [layer], textBlocks: [tb], regions: [], masks: [],
    selectedLayerId: 'L1', editingTextBlockId: null, zoom: 1, tab: 'editor', locale: 'ar',
    historyLen: 0, redoLen: 0, toasts: [],
  });
}

describe('P18-R2 — F02-01/F02-05/D4 في المتجر (store.ts)', () => {
  it('F02-01 — سباق openPage: رد pg1 المتأخر يُتجاهل — الحالة النهائية pg2 وطبقاتها', async () => {
    await useStore.getState().init(); // مكدس جديد + مؤقتات مصفّرة (عزل — نمط D07)
    plant('pg1', 'قبل التبديل');
    // ضاغطتان متتاليتان: openPage('pg1') ثم openPage('pg2') فوراً — كلاهما يعلق
    // في await pageGet (الوهمي المؤجل) قبل أي set:
    const p1 = useStore.getState().openPage('pg1');
    const p2 = useStore.getState().openPage('pg2');
    await untilPageGets(2);
    expect(pageGetPending.map((x) => x.pageId)).toEqual(['pg1', 'pg2']);
    // حلّ وعد الأحدث (pg2) أولاً — تكتمل دورتها كاملة (set + استعادة history):
    pageGetPending[1]!.resolve(stateOf(PG2, 'L2', 'نص الصفحة الثانية'));
    await p2;
    expect(useStore.getState().currentPageId).toBe('pg2');
    // ثم رد القديم (pg1) يصل متأخراً — يُتجاهل صامتاً (حارس رمز الجيل):
    pageGetPending[0]!.resolve(stateOf(PG1, 'L1', 'نص الصفحة الأولى'));
    await p1;
    // الحالة النهائية = pg2 وlayers الخاص بها — رد pg1 المتأخر لم يطغَ:
    const s = useStore.getState();
    expect(s.currentPageId).toBe('pg2');
    expect(s.layers.map((l) => l.id)).toEqual(['L2']);
    expect(s.layers[0]!.pageId).toBe('pg2');
    expect(s.textBlocks[0]!.text).toBe('نص الصفحة الثانية');
    expect(s.selectedLayerId).toBeNull();
    // والمكدس فارغ (historyList وهمي بلا صفوف) — لا حالة مهجنة بين الصفحتين:
    expect(s.historyLen).toBe(0);
    expect(s.redoLen).toBe(0);
  });

  it('F02-05 — init ثانٍ مع جريان مفتوح بينهما: صف history للجريان يُكتب قبل استبدال المكدس (StrictMode بلا يتم)', async () => {
    await useStore.getState().init();
    plant('pg1', '');
    // جريان كتابة مفتوح (text:update + patch.text ⇒ مفتاح دمج — coalesceKeyOf):
    useStore.getState().updateTextBlock('tb:L1', { text: 'سلام' });
    expect(useStore.getState().historyLen).toBe(1); // عمق 1 مدموج
    expect(historyPushCalls).toHaveLength(0); // الجريان مفتوح — الصف عند الختم فقط
    // init ثانٍ (StrictMode يركّب مرتين): كان يتم المكدس القديم بلا ختم —
    // الآن closeRun أولاً ⇒ الصف يُكتب عبر onRunClose → historyPush:
    await useStore.getState().init();
    expect(historyPushCalls).toHaveLength(1);
    expect(String(historyPushCalls[0]!.label)).toBe('تعديل نص'); // جلسة من عملية واحدة — بلا ×
    expect(historyPushCalls[0]!.pageId).toBe('pg1');
    expect(historyPushCalls[0]!.kind).toBe('text:update');
  });

  it('D4 — undo-عبر-الجلسات: openPage يستعيد المكدس من historyList (مصفّى بالصفحة) وundo يطبّق inverse', async () => {
    // صفوف بترتيب listHistory الزمني (أقدم-أولاً) — صف منها لصفحة أخرى (pg2)
    // لتثبيت التصفية: عمق pg1 = 2 لا 3:
    historyRows = [
      {
        id: 'h1', projectId: 'p1', pageId: 'pg1', revision: 1, kind: 'text:update',
        payload: { id: 'tb:L1', patch: { text: 'أول' } }, inverse: { id: 'tb:L1', patch: { text: '' } },
        label: 'كتابة أولى', actor: 'user', providerId: null, ts: 1000,
      },
      {
        id: 'h2', projectId: 'p1', pageId: 'pg2', revision: 2, kind: 'text:update',
        payload: { id: 'tb:L2', patch: { text: 'صفحة أخرى' } }, inverse: { id: 'tb:L2', patch: { text: '' } },
        label: 'كتابة في صفحة أخرى', actor: 'user', providerId: null, ts: 1100,
      },
      {
        id: 'h3', projectId: 'p1', pageId: 'pg1', revision: 3, kind: 'text:update',
        payload: { id: 'tb:L1', patch: { text: 'ثانٍ' } }, inverse: { id: 'tb:L1', patch: { text: 'أول' } },
        label: 'كتابة ثانية', actor: 'user', providerId: null, ts: 1200,
      },
    ];
    await useStore.getState().init();
    plant('pg1', 'ثانٍ'); // «إعادة فتح» بعد جلسة سابقة أنجزت الأمرين
    const p = useStore.getState().openPage('pg1');
    await untilPageGets(1);
    pageGetPending[0]!.resolve(stateOf(PG1, 'L1', 'ثانٍ')); // الحالة الحية بعد آخر أمر
    await p;
    // الاستعادة: عمق التراجع = صفوف pg1 فقط (h2 لصفحة أخرى رُشّح خارجاً):
    const s = useStore.getState();
    expect(s.currentPageId).toBe('pg1');
    expect(s.historyLen).toBe(2);
    expect(s.redoLen).toBe(0);
    expect(s.textBlocks[0]!.text).toBe('ثانٍ');
    // undo الاعتيادي يعمل عبر الجلسات — يطبّق inverse الأحدث (h3):
    useStore.getState().undo();
    expect(useStore.getState().textBlocks[0]!.text).toBe('أول');
    expect(useStore.getState().historyLen).toBe(1);
    expect(useStore.getState().redoLen).toBe(1);
    // وundo ثانٍ يطبّق inverse h1 (ما قبل الجلسة السابقة كلها):
    useStore.getState().undo();
    expect(useStore.getState().textBlocks[0]!.text).toBe('');
    expect(useStore.getState().historyLen).toBe(0);
  });

  it('D4 (أفضل-جهد) — فشل historyList لا يمنع فتح الصفحة: المكدس فارغ والحالة تُفتح كما كانت', async () => {
    historyListError = new Error('DB مغلق');
    await useStore.getState().init();
    plant('pg1', 'قديم');
    const p = useStore.getState().openPage('pg2');
    await untilPageGets(1);
    pageGetPending[0]!.resolve(stateOf(PG2, 'L9', 'فتحت رغم فشل history'));
    await p; // لا رمي — الفتح نجح والاستعادة تخطّت (try/catch)
    const s = useStore.getState();
    expect(s.currentPageId).toBe('pg2');
    expect(s.textBlocks[0]!.text).toBe('فتحت رغم فشل history');
    expect(s.historyLen).toBe(0);
    expect(s.redoLen).toBe(0);
    expect(useStore.getState().undo()).toBeUndefined(); // مكدس فارغ — no-op آمن
  });
});
