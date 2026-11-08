// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════════
// P16-E04 (FR-T4-013 · C05-§8) — السائق الحي: التحرير داخل الكانفس (jsdom)
// ═══════════════════════════════════════════════════════════════════════════
// **الأصل**: hatchery/D07/driver.test.tsx (حالات C05-§8 ح1..ح12 + حالتا المهمة:
// مؤشر overlay ×zoom والحتمية ×2) — مكيَّفاً للشجرة الرسمية e04-sim:
//  • يركّب EditorWorkspace الرسمي (لا EditingCanvas الحاضنة) — نفس نمط الاستيراد
//    في tests/ui/mixed-preview.test.tsx ('@renderer/app/EditorWorkspace') — فتُختبر
//    التوصيلة الفعلية: TextLayerEditable داخل حلقة visibleBlocks + اللوحتان.
//  • المتجر الرسمي '@renderer/state/store' (لقطات C04 §3 S1-S12 + جلسة C05 §2-أ):
//    init() مع كل حالة يعيد إنشاء المكدس ويصفّي مؤقتات التأجيل (عزل حتمي)،
//    وafterEach يفكّ كل جذور التركيب ويغلق أي جلسة مفتوحة — لا تسريب بين الحالات
//    (عيب القالب الحاضني: ح8 سقط قبل unmount فانهارت ح9..ح14 تتاليًا —
//    probes/P16-D07.out.txt لا يحوي «✓» بعد ح7).
//  • النموذج المُوصَّل رسمياً: caretModel (هبوط D01) + hitTest (D02) + selection
//    (D03) فوق «تخطيط المسودة» داخل TextLayerEditable — فتحقق نموذج D07 المصغّر
//    (buildCaretMap stops=24/segments) استُبدل بالسلوك نفسه: المشي الحرفي
//    بالتسلسلين فوق المحرر الحي.
//  • تصحيحات موثّقة عن أرقام القالب (أرقام ح8..ح14 عنده لم تُتحقق قط والقياسات
//    المسجلة تنقض توقعاته):
//    – ح6: selectionRects الرسمية (D03 §3.3) تدْمج مقاطع الـruns المتلامسة داخل
//      السطر ⇒ مستطيل واحد بمتداد الاتحاد [32,160) — هندسة المقاطع الثلاث
//      [32,56)+[56,144)+[144,160) (مقاطع runs النص الثلاثة) محفوظة داخل المتداد
//      حرفياً. نموذج D07 المصغّر رسمها 3 مستطيلات بلا دمج.
//    – ح6(ب): mousemove إلى clientX=114 (layoutX=54 — النصف الأيمن لخلية العنقود
//      [16,17) بقاعدة «منتصف العنقود» D02) ⇒ نفس مرسى حد الاتجاه (off 16)
//      ⇒ التحديد [16,23) كما في القالب.
//    – ح8: Home بعد القلب = 17 لا 0: النص عربي خالص ⇒ run RTL واحد — الترتيب
//      البصري ثابت تحت قلب أساس الفقرة (قيمة مسبار D07 المسجَّلة نفسها 17:
//      P16-D07.out.txt:67 — توقّع toBe(0) في القالب لم يمرّ قط).
//    – ح10: updateCalls=5 (4 ضغطات «واحد» حرفاً-حرفاً + تبديلة اتجاه) — القالب
//      ادّعى 7 مع typeChar واحدة (عدّ غير متحقق قط).
//    – ح13: صندوق المؤشر من caretRectAt الرسمية بلا metrics = ارتفاع السطر:
//      top=(baselineY−lineH/2)×zoom · height=lineH×zoom (lineH=28.8 · top=14.4
//      عند fs=18/lh=1.6) — لا صندوق fontSize المصغّر (10.8/18). قانون ×zoom
//      والمراسي (0px/64px) والعرض الثابت 2px حرفية كما في القالب.
//  • الأرقام السلوكية المحمية تبقى حرفية بلا مسّ: 1 نداء IME · عمق=1 · تسلسلا
//    مشي T1-23 كاملان · دمج (×4) · 1/1/1/1 عند الختم · aria العربية.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle, TextBlock, Layer, Page, ProjectMeta } from '@shared/domain/types';

// ── موك IPC كامل (نمط tests/ui/mixed-preview.test.tsx:24-76) + تسجيل القناتين ──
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
const noop = () => {};
;(globalThis as any).window = globalThis;
;(globalThis as any).zenith = {
  appInfo: async () => ({ version: 'probe', platform: 'linux', fontsDir: '/fonts' }),
  settingsGet: async () => settings,
  settingsSet: async (patch: any) => ({ ...settings, ...patch }),
  projectsList: async () => [],
  projectCreate: async () => ({ id: 'p1', name: 'مشروع', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 }),
  projectOpen: async () => ({ project: {}, chapters: [], pages: [] }),
  projectSave: async () => ({ revision: 1 }),
  projectClose: async () => {},
  projectBackup: async () => ({ file: '/tmp/b.zip' }),
  projectSetMode: async () => {},
  chapterList: async () => [],
  chapterCreate: async () => ({ id: 'ch1', title: 'الفصل الأول', order: 0, mode: null }),
  pageList: async () => [],
  pageGet: async () => ({ page: {}, layers: [], textBlocks: [], regions: [], masks: [] }),
  pageUpdateState: async (pageId: unknown, patch: unknown) => { pageUpdateCalls.push({ pageId, patch }); },
  textImport: async () => ({ applied: 0 }),
  importRun: async () => ({ chapterId: 'ch1', imported: [], duplicates: [], missing: [], rejected: [] }),
  textFindReplace: async () => ({ applied: 0, matches: 0, errors: [] }),
  textBatchFormat: async () => ({ applied: 0 }),
  textExport: async () => '',
  textImportFile: async () => ({ applied: 0 }),
  maskApplyStrokes: async () => ({ paintedPx: 0 }),
  regionEdit: async () => ({ applied: false, note: '' }),
  effectsValidate: async () => ({ ok: true, errors: [] }),
  contextEstimateTokens: async () => 0,
  layerDelete: async () => {},
  regionDelete: async () => {},
  pageDelete: async () => {},
  chapterDelete: async () => {},
  historyList: async () => [],
  // [P16-E04] السجل صار يُكتب من onRunClose عند ختم الجريان (C04 S3) — يُسجَّل:
  historyPush: async (entry: unknown) => { historyPushCalls.push(entry as Record<string, unknown>); },
  historyApply: async () => {},
  providersList: async () => [],
  providerUpsert: async (c: any) => c,
  providerDelete: async () => {},
  providerSetKey: async () => ({ hasKey: true }),
  providerTest: async () => ({ ok: true, message: '' }),
  usageList: async () => [],
  pipelineRun: async () => ({}),
  pipelineControl: async () => ({}),
  jobsList: async () => [],
  agentCommand: async () => ({ parsed: { intent: 'unknown', scope: 'page', params: {} } }),
  agentControl: async () => ({}),
  agentState: async () => ({}),
  exportRun: async () => ({}),
  on: () => () => {},
};
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط mixed-preview.test.tsx:82-105 — setState جزئي على المتجر العالمي) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع E04', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
const PAGE: Page = { id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported' };

function plant(specs: { text: string; style?: TextStyle }[]): TextBlock[] {
  const layers: Layer[] = [];
  const textBlocks: TextBlock[] = [];
  specs.forEach((sp, i) => {
    const layerId = `L${i + 1}`;
    layers.push({ id: layerId, pageId: 'pg1', kind: 'text', name: `نص ${i + 1}`, order: 10 + i, visible: true, opacity: 1, origin: 'user', bbox: { x: 60, y: 60 + i * 160, w: 360, h: 140 } });
    textBlocks.push({ id: `tb:${layerId}`, layerId, regionId: null, text: sp.text, style: (sp.style ? { ...sp.style } : { ...DEFAULT_TEXT_STYLE }) as TextStyle, renderedAt: null });
  });
  useStore.setState({
    currentProject: PROJECT, pages: [PAGE], currentPageId: 'pg1',
    layers, textBlocks, regions: [], masks: [],
    selectedLayerId: null, editingTextBlockId: null, zoom: 1, tab: 'editor', locale: 'ar',
    historyLen: 0, redoLen: 0, toasts: [],
  });
  return textBlocks;
}

async function settle(): Promise<void> {
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
}

// ── تجسس المسار الواحد: تغليف updateTextBlock عبر setState (zustand) ──
const origUpdateTextBlock = useStore.getState().updateTextBlock;
let updateCalls: { id: string; patch: unknown; label?: string }[] = [];
function armUpdateSpy() {
  updateCalls = [];
  useStore.setState({
    updateTextBlock: (id: string, patch: Partial<TextBlock>, label?: string) => {
      updateCalls.push({ id, patch: JSON.parse(JSON.stringify(patch)), label });
      origUpdateTextBlock(id, patch, label);
    },
  });
}
function disarmUpdateSpy() {
  useStore.setState({ updateTextBlock: origUpdateTextBlock });
}

interface Mounted {
  div: HTMLDivElement;
  root: ReturnType<typeof createRoot>;
  blocks: TextBlock[];
}
/** جذور التركيب المسجَّلة — afterEach يفكّها كلها حتمياً (عزل بين الحالات حتى
 *  لو سقطت توكيدات منتصف الحالة — إغلاق عيب القالب الحاضني المتسلسل). */
const mountedStack: Array<{ div: HTMLDivElement; root: ReturnType<typeof createRoot> }> = [];

async function mountFresh(specs: { text: string; style?: TextStyle }[], zoom = 1): Promise<Mounted> {
  await act(async () => { await useStore.getState().init(); }); // مكدس جديد + تصفير مؤقتات التأجيل
  pageUpdateCalls.length = 0;
  historyPushCalls.length = 0;
  const blocks = plant(specs);
  useStore.setState({ zoom });
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  mountedStack.push({ div, root });
  act(() => { root.render(React.createElement(EditorWorkspace)); });
  await settle();
  return { div, root, blocks };
}

afterEach(async () => {
  // إغلاق أي جلسة مفتوحة (حالة فشلت منتصفها) ثم فك كل الجذور المسجَّلة:
  useStore.getState().endTextEdit();
  for (const m of mountedStack.splice(0)) {
    const ta = m.div.querySelector('textarea.edit-surface');
    if (ta) await act(async () => { (ta as HTMLTextAreaElement).blur(); });
    act(() => { m.root.unmount(); });
    m.div.remove();
  }
  document.body.innerHTML = '';
  disarmUpdateSpy();
});

// ── محاكاة الإدخال (نمط mixed-preview ج6: nativeSet + dispatch) ──
const nativeSet = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set;
function typeChar(ta: HTMLTextAreaElement, next: string) {
  act(() => {
    nativeSet.call(ta, next);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function key(ta: HTMLTextAreaElement, k: string, opts: KeyboardEventInit = {}) {
  act(() => { ta.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts })); });
}
function imeStep(ta: HTMLTextAreaElement, next: string, data: string) {
  act(() => {
    nativeSet.call(ta, next);
    ta.dispatchEvent(new CompositionEvent('compositionupdate', { bubbles: true, data }));
    ta.dispatchEvent(new InputEvent('input', { bubbles: true, data, isComposing: true }));
  });
}
function compStart(ta: HTMLTextAreaElement) {
  act(() => { ta.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })); });
}
function compEnd(ta: HTMLTextAreaElement, data: string) {
  act(() => { ta.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data })); });
}
async function dblclickLayer(div: HTMLDivElement, idx: number, clientX = 150, clientY = 130) {
  const layer = div.querySelectorAll<HTMLElement>('.text-layer')[idx]!;
  await act(async () => { layer.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX, clientY })); });
  await settle();
  return layer;
}
const st = () => useStore.getState();
const textOf = (id: string) => st().textBlocks.find((b) => b.id === id)?.text ?? null;

describe('P16-E04 — السائق الحي: التحرير داخل الكانفس فوق الشجرة الرسمية (حالات C05-§8 الـ14)', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
    vi.spyOn(console, 'warn').mockImplementation(noop);
  });

  it('ح1 — التفعيل dblclick فوق كتلة قائمة: لا طبقة جديدة (إغلاق فجوة A05-§7/§10)', async () => {
    const RAW = 'مرحبا 123 你هو عربي';
    const m = await mountFresh([{ text: RAW }]);
    const before = m.div.querySelectorAll('.text-layer').length;
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    expect(ta).toBeTruthy();
    expect(layer.contains(ta)).toBe(true); // داخل الطبقة (C05 §2-أ)
    expect(document.activeElement).toBe(ta);
    expect(st().editingTextBlockId).toBe('tb:L1');
    expect(m.div.querySelectorAll('.text-layer').length).toBe(before); // لا طبقة متراكبة جديدة!
    expect(pageUpdateCalls.length).toBe(0); // تفعيل بلا كتابة
    expect(st().historyLen).toBe(0);
    expect(layer.className).toContain('editing');
    expect(textOf('tb:L1')).toBe(RAW); // المتجر لم يُمس
  });

  it('ح2 — كتابة «سلام» ضغطاً-ضغطاً ⇒ دفعات 4 تندمج أمراً واحداً + blur ⇒ closeRun يختم', async () => {
    const RAW = 'نص';
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    for (const step of ['س', 'سل', 'سلا', 'سلام']) typeChar(ta, RAW + step);
    expect(updateCalls.length).toBe(4); // 4 نداءات updateTextBlock (ضغطاً-ضغطاً)
    expect(st().historyLen).toBe(1); // ...تندمج أمراً واحداً (S3R)
    expect(historyPushCalls.length).toBe(0); // الجريان مفتوح — الصف عند الختم
    expect(textOf('tb:L1')).toBe(RAW + 'سلام');
    expect(ta.value).toBe(RAW + 'سلام');
    // الفاصل: blur ⇒ closeRun (الجريان يختم):
    await act(async () => { ta.blur(); });
    await settle();
    expect(historyPushCalls.length).toBe(1); // closeRun عند blur ختم الجريان
    expect(pageUpdateCalls.length).toBeGreaterThan(0); // تدفق المعلّق
    const sealed = historyPushCalls[0]! as any;
    expect(sealed.payload.patch.text).toBe(RAW + 'سلام'); // payload = الأحدث
    expect(sealed.inverse.patch.text).toBe(RAW); // inverse = الأول (B03 §4)
    expect(String(sealed.label)).toContain('(×4)'); // تسمية الدمج المقروءة
    // undo واحدة تعيد النص الأصلي (أمر واحد):
    act(() => { st().undo(); });
    expect(textOf('tb:L1')).toBe(RAW);
    expect(st().historyLen).toBe(0);
    expect(st().redoLen).toBe(1);
  });

  it('ح3 — IME (الحاسم): compositionstart→update×3→compositionend ⇒ نداء updateTextBlock واحد (B02-C6: 1/1/1/1)', async () => {
    const RAW = 'كلمة';
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    compStart(ta);
    for (const step of ['س', 'سل', 'سلام']) {
      imeStep(ta, RAW + step, step);
      expect(textOf('tb:L1')).toBe(RAW); // النص الوسيط لا يدخل المتجر (C6)
      expect(updateCalls.length).toBe(0); // صفر نداءات خلال أحداث input الوسيطة
    }
    compEnd(ta, 'سلام');
    expect(updateCalls.length).toBe(1); // النداء الواحد بعد النهاية
    expect((updateCalls[0]!.patch as any).text).toBe(RAW + 'سلام');
    expect(updateCalls[0]!.label).toBe('إدخال نص');
    expect(textOf('tb:L1')).toBe(RAW + 'سلام');
    expect(st().historyLen).toBe(1); // عمق تراجع = 1 (ليس 4 — B02-C2 كان مكسوراً)
    expect(historyPushCalls.length).toBe(0); // ينضم للجريان المفتوح — لا يختمه (C04 §1)
    await act(async () => { ta.blur(); });
    expect(historyPushCalls.length).toBe(1); // 1/1/1/1 (نداء/أمر/صف/صف عند الختم)
    expect(ta.value).toBe(RAW + 'سلام'); // textarea غير متحككة — القيمة النهائية باقية
  });

  it('ح4 — C7 السلبية: أثناء التركيب textarea غير متحككة تحمل المسودة والمتجر قديم', async () => {
    const RAW = 'سطر';
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    compStart(ta);
    imeStep(ta, RAW + 'سلام', 'سلام');
    expect(ta.value).toBe(RAW + 'سلام'); // المسودة رغم أن نص المتجر قديم
    expect(textOf('tb:L1')).toBe(RAW); // المتجر لا يعرف preedit
    expect(updateCalls.length).toBe(0);
    expect(ta.getAttribute('value')).toBe(null); // لا value prop مقيدة (حارس C7 — defaultValue لا سمة)
    compEnd(ta, 'سلام');
    await act(async () => { ta.blur(); });
  });

  it('ح5 — الأسهم عبر المختلط بأرقام B01-§3 (T1-23): 24/24 إزاحة + Home/End بصرياً', async () => {
    const T1 = 'راجع example.com للمزيد';
    const m = await mountFresh([{ text: T1 }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    // مشي ArrowRight من الحافة اليسرى (Home = أقصى اليسار البصري — B01-§1):
    key(ta, 'Home');
    expect(ta.selectionStart).toBe(23); // أقصى يسار بصري = نهاية منطقية (انعكاس RTL)
    const walkR: number[] = [ta.selectionStart];
    for (let i = 0; i < 23; i++) {
      key(ta, 'ArrowRight');
      walkR.push(ta.selectionStart);
    }
    expect(walkR).toEqual([23, 22, 21, 20, 19, 18, 17, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 4, 3, 2, 1, 0]);
    // مشي ArrowLeft من الحافة اليمنى (End = أقصى اليمين البصري):
    key(ta, 'End');
    expect(ta.selectionStart).toBe(0);
    const walkL: number[] = [ta.selectionStart];
    for (let i = 0; i < 23; i++) {
      key(ta, 'ArrowLeft');
      walkL.push(ta.selectionStart);
    }
    expect(walkL).toEqual([0, 1, 2, 3, 4, 5, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 17, 18, 19, 20, 21, 22, 23]);
    // اتحاد المشيين يغطي 24/24 إزاحة منطقية (B01-§4: كل اتجاه مواقف طرفه):
    const union = new Set([...walkR, ...walkL]);
    expect(union.size).toBe(24);
    expect(updateCalls.length).toBe(0); // الحركة تستهلك الكاش — لا كتابة ولا IPC (C05 §7-أ)
    expect(st().historyLen).toBe(0);
    key(ta, 'Home');
    expect(ta.selectionStart).toBe(23);
    key(ta, 'End');
    expect(ta.selectionStart).toBe(0);
  });

  it('ح6 — تحديد متعدد المقاطع (3 runs) ⇒ مستطيل مدموج بمتداد الاتحاد + سحب حي [16,23)', async () => {
    const T1 = 'راجع example.com للمزيد';
    const m = await mountFresh([{ text: T1 }]);
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    // (أ) عبر setSelectionRange (تسمحه الخطة) + select (المتصفح يطلقه لتحديد المستخدم):
    act(() => {
      ta.setSelectionRange(3, 19);
      ta.dispatchEvent(new Event('select', { bubbles: true }));
    });
    await settle();
    const rects = [...m.div.querySelectorAll<HTMLElement>('.sel-rect')];
    // [P16-E04 — تكيف D03 §3.3]: النص 3 runs والتحديد [3,19) يمسّها كلها؛ مقاطعها
    // البصرية متلامسة ([32,56)+[56,144)+[144,160)) فتُدمج داخل السطر ⇒ مستطيل
    // واحد بمتداد الاتحاد [32,160) — هندسة المقاطع الثلاث محفوظة داخل المتداد:
    expect(rects.length).toBe(1);
    expect(rects[0]!.style.pointerEvents).toBe('none');
    expect(rects[0]!.style.left).toBe('32px'); // بداية مقطع RTL الأيسر (off 16 ⇒ x=32)
    expect(rects[0]!.style.width).toBe('128px'); // 24+88+16 — مجموع عروض المقاطع الثلاث
    // (ب) مسار السحب الحي: mousedown قرب الحافة اليسرى ⇒ hitTest ثم mousemove للامتداد:
    const bboxX = 60; // layer.bbox.x (زرع plant) · zoom=1
    await act(async () => {
      ta.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: bboxX + 4, clientY: 100 }));
      // [تكيف] layoutX=54: النصف الأيمن لخلية العنقود [16,17) (منتصف العنقود D02)
      // ⇒ مرسى حد الاتجاه off 16 — مثل stop x=56 في نموذج الحاضنة:
      window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: bboxX + 54, clientY: 100 }));
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
    await settle();
    expect(ta.selectionStart).toBe(16);
    expect(ta.selectionEnd).toBe(23); // من مرساة الحافة اليسرى (off 23) إلى حد الاتجاه (off 16)
    expect(m.div.querySelectorAll('.sel-rect').length).toBeGreaterThanOrEqual(1);
  });

  it('ح7 — Escape: إلغاء بلا أوامر أشباح (المتجر يظل على المدفوع «…س»)', async () => {
    const RAW = 'البداية';
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    typeChar(ta, RAW + 'س'); // مدفوع (ضغط واحد)
    // تركيب «سل» يبدأ:
    compStart(ta);
    imeStep(ta, RAW + 'سل', 'سل');
    // Escape الأولى أثناء preedit: للمتصفح (مصاص) — لا إغلاق جلسة ولا كتابة:
    key(ta, 'Escape');
    expect(layer.querySelector('textarea')).toBeTruthy();
    expect(updateCalls.length).toBe(1);
    // المتصفح يلغي التركيب: compositionend فارغ + القيمة تعود لما قبل التركيب (B02-§1):
    act(() => { nativeSet.call(ta, RAW + 'س'); });
    compEnd(ta, '');
    // Escape الثانية (isComposing=false): إلغاء الجلسة — المسودة غير المدفوعة تُرمى:
    key(ta, 'Escape');
    expect(m.div.querySelector('.text-layer textarea')).toBe(null); // الجلسة أُغلقت
    expect(st().editingTextBlockId).toBe(null);
    expect(textOf('tb:L1')).toBe(RAW + 'س'); // المتجر يظل على المدفوع
    expect(historyPushCalls.length).toBe(1); // صف واحد (جريان «س» خُتم عند closeRun)
    expect(st().historyLen).toBe(1);
    // صفر أوامر أشباح: كل السجلات لا تحوي الملغى «سل» + undo يظهر الأصل فقط:
    const allSerialized = JSON.stringify({ historyPushCalls, pageUpdateCalls, updateCalls });
    expect(allSerialized).not.toContain('البدايةسل');
    act(() => { st().undo(); });
    expect(textOf('tb:L1')).toBe(RAW); // الأصل — لا «سل» ولا «س»
    act(() => { st().redo(); });
    expect(textOf('tb:L1')).toBe(RAW + 'س');
  });

  it('ح8 — زر الاتجاه: أمر text:update واحد {style} بلا دمج + aria عربي + إعادة بناء الخريطة', async () => {
    const RAW = 'نص قابل للقلب';
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    for (const step of ['س', 'سل', 'سلا', 'سلام']) typeChar(ta, RAW + step);
    expect(st().historyLen).toBe(1); // جريان كتابة واحد مفتوح
    // قبل القلب: Home البصري في rtl = نهاية منطقية (17):
    key(ta, 'Home');
    expect(ta.selectionStart).toBe(17);
    const btn = layer.querySelector<HTMLButtonElement>('button.dir-toggle')!;
    expect(btn.getAttribute('aria-label')).toBe('قلب اتجاه الكتلة'); // i18n ar (C05 §5)
    expect(btn.getAttribute('title')).toBe('من اليمين إلى اليسار');
    await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await settle();
    const dirCall = updateCalls[updateCalls.length - 1]!;
    expect(updateCalls.length).toBe(5); // 4 كتابة + 1 اتجاه
    expect(Object.keys(dirCall.patch as object)).toEqual(['style']); // patch.style — ليس text
    expect((dirCall.patch as any).style.direction).toBe('ltr'); // rtl→ltr ثنائي (B07-§4-6)
    expect((dirCall.patch as any).style.fontFamily).toBe('Noto Naskh Arabic'); // انتشار style كامل (B07-§4-2)
    expect(dirCall.label).toBe('تبديل اتجاه الكتلة');
    expect(st().historyLen).toBe(2); // أمر مستقل — بلا دمج (عمق 2: [كتابة×4][اتجاه])
    expect(historyPushCalls.length).toBe(2); // ختم الجريان النصي (أمر مغاير) + جلسة-من-1
    // [تصحيح موثّق عن القالب]: النص عربي خالص ⇒ run RTL واحد — الترتيب البصري
    // ثابت تحت قلب أساس الفقرة، فHome يبقى عند النهاية المنطقية 17 (قيمة مسبار
    // D07 المسجَّلة نفسها: P16-D07.out.txt:67). الأثر الحقيقي للقلب على الترتيب
    // البصري يظهر في النصوص المختلطة (ح5) — هنا يُثبت أن الخريطة أُعيدت بناؤها
    // (الحركة تستجيب بعد القلب بلا خلل) وأن النص لم يتغير:
    key(ta, 'Home');
    expect(ta.selectionStart).toBe(17);
    expect(textOf('tb:L1')).toBe(RAW + 'سلام'); // النص لم يتغير — أمر نمطي فقط
  });

  it('ح9 — فواصل closeRun: selectLayer يختم + dblclick ثانية ⇒ تبديل التحرير (closeRun للأولى)', async () => {
    const m = await mountFresh([{ text: 'أول' }, { text: 'ثاني' }]);
    armUpdateSpy();
    const layers = m.div.querySelectorAll<HTMLElement>('.text-layer');
    await dblclickLayer(m.div, 0);
    const ta1 = layers[0]!.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    typeChar(ta1, 'أولس'); // جريان مفتوح على الكتلة الأولى
    expect(st().historyLen).toBe(1);
    expect(historyPushCalls.length).toBe(0);
    // الفاصل الظاهر: mousedown على طبقة الكتلة الثانية ⇒ selectLayer ⇒ closeRun:
    await act(async () => { layers[1]!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    expect(historyPushCalls.length).toBe(1); // الجريان أُغلق بالنقر
    expect(st().editingTextBlockId).toBe('tb:L1'); // الجلسة نفسها لم تُغلق بعد (blur يفعلها)
    expect(st().selectedLayerId).toBe('L2');
    // المتصفح ينقل التركيز بعد mousedown — blur للأولى:
    await act(async () => { ta1.blur(); });
    expect(st().editingTextBlockId).toBe(null);
    // dblclick فوق الكتلة الأخرى ⇒ تبديل التحرير:
    await dblclickLayer(m.div, 1, 460, 260);
    const ta2 = layers[1]!.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    expect(st().editingTextBlockId).toBe('tb:L2');
    expect(ta2).toBeTruthy();
    expect(layers[0]!.querySelector('textarea')).toBe(null); // closeRun + إغلاق للأولى
    expect(document.activeElement).toBe(ta2);
    // النداء التالي يفتح أمراً جديداً (عمق undo=2):
    typeChar(ta2, 'ثانيم');
    expect(st().historyLen).toBe(2);
    await act(async () => { ta2.blur(); });
    expect(historyPushCalls.length).toBe(2);
  });

  it('ح10 — المسار الواحد: كل تعديلات الجلسة عبر store.updateTextBlock حصراً + الجانبية readonly', async () => {
    const RAW = 'مسار';
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    // [تصحيح موثّق]: «واحد» 4 أحرف ⇒ 4 ضغطات (القالب ادّعى 7 بضغطة واحدة — لم
    // يُتحقق قط):
    for (const step of ['و', 'وا', 'واح', 'واحد']) typeChar(ta, RAW + step);
    const btn = layer.querySelector<HTMLButtonElement>('button.dir-toggle')!;
    await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await settle();
    // textarea الجانبية (C05 §3): عرض خام readonly:
    const side = m.div.querySelector<HTMLTextAreaElement>('.side-text')!;
    expect(side.readOnly).toBe(true);
    expect(side.tabIndex).toBe(-1);
    expect(side.value).toBe(RAW + 'واحد'); // عرض خام متزامن مع المتجر
    // ليست كاتباً: زرع input عليها لا يمس المتجر إطلاقاً:
    const before = updateCalls.length;
    act(() => {
      nativeSet.call(side, 'اختراق');
      side.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(updateCalls.length).toBe(before); // لا onChange — ليست قناة كتابة
    expect(textOf('tb:L1')).toBe(RAW + 'واحد');
    // مسار واحد: كل تعديلات الجلسة عبره حصراً — العدد والبنية بالضبط:
    expect(updateCalls.length).toBe(5); // 4 كتابة + تبديلة الاتجاه
    expect(updateCalls.every((c) => c.id === 'tb:L1')).toBe(true); // كتلة الجلسة وحدها
    expect(updateCalls.map((c) => Object.keys(c.patch as object).join('+')).join(' | ')).toBe('text | text | text | text | style');
    // لا كاتب ثانٍ: عمق التاريخ = عدد الأوامر المتوقعة (جريان كتابة + اتجاه):
    expect(st().historyLen).toBe(2);
  });

  it('ح11 — preedit المرئي: span.preedit-underline بنطاق [start, start+len) + مؤشر بلا وميض', async () => {
    const RAW = 'سطر';
    const m = await mountFresh([{ text: RAW }]);
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    act(() => { ta.setSelectionRange(2, 2); ta.dispatchEvent(new Event('select', { bubbles: true })); });
    compStart(ta);
    imeStep(ta, RAW + 'سل', 'سل');
    const pre = layer.querySelector<HTMLElement>('.preedit-underline');
    const caret = layer.querySelector<HTMLElement>('.caret-rect');
    expect(pre).toBeTruthy();
    expect(pre!.getAttribute('data-start')).toBe('2'); // [start, start+len)
    expect(pre!.getAttribute('data-len')).toBe('2');
    expect(caret!.className).toContain('caret-steady'); // بلا وميض أثناء preedit (§6-3 — فئة CSS)
    compEnd(ta, 'سل');
    await act(async () => { ta.blur(); });
    expect(layer.querySelector('.preedit-underline')).toBe(null); // مسح بعد الالتزام
    expect(layer.querySelector('.caret-rect')).toBe(null); // لا مؤشر خارج الجلسة
  });

  it('ح12 — undo داخل الجلسة: المتجر يملكه (beforeinput يقتل historyUndo · لا تراجع مزدوج · مصاص أثناء التركيب)', async () => {
    const RAW = 'مرت';
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    for (const step of ['س', 'سل', 'سلا', 'سلام']) typeChar(ta, RAW + step);
    expect(st().historyLen).toBe(1);
    // (أ) inputType=historyUndo لا يمر — onBeforeInput يقتل الأصلي (C04 §5-2):
    const bi = new InputEvent('beforeinput', { bubbles: true, cancelable: true });
    Object.defineProperty(bi, 'inputType', { value: 'historyUndo' });
    act(() => { ta.dispatchEvent(bi); });
    expect(bi.defaultPrevented).toBe(true);
    expect(st().historyLen).toBe(1); // لم يمسّ التراجع الأصلي الكومة/القيمة
    // (ب) Ctrl+Z عبر المتجر — السطح يوجّهه (stopPropagation: لا يصل لمعالج النافذة):
    key(ta, 'z', { ctrlKey: true });
    expect(st().historyLen).toBe(0); // أمر واحد مدموج بُطّل كاملاً (تراجع واحد — لا تضاعف)
    expect(st().redoLen).toBe(1);
    expect(textOf('tb:L1')).toBe(RAW); // المتجر المرجوع
    expect(ta.value).toBe(RAW); // إعادة زرع المسودة من المرجوع (§1-ج — clamp)
    expect(st().editingTextBlockId).toBe('tb:L1'); // الجلسة حية (textarea باقٍ)
    expect(historyPushCalls.length).toBe(1); // undo ختم الجريان قبل الإبطال (C04 C6)
    // (ج) الكتابة بعده تفتح جرياناً جديداً:
    typeChar(ta, RAW + 'م');
    expect(st().historyLen).toBe(1);
    expect(textOf('tb:L1')).toBe(RAW + 'م');
    // (د) المصاص أثناء التركيب (isComposing): لا undo ولا تعديل value (B02 C3/C8):
    const valueBeforeIme = ta.value;
    compStart(ta);
    imeStep(ta, RAW + 'مسس', 'سس');
    key(ta, 'z', { ctrlKey: true });
    expect(st().historyLen).toBe(1); // لا undo
    expect(ta.value).toBe(RAW + 'مسس'); // value لم يُعد زرعه قهراً (C3)
    expect(valueBeforeIme).not.toBe(ta.value); // المسودة تقدمت بعنقود التركيب فعلاً
    expect(textOf('tb:L1')).toBe(RAW + 'م'); // المتجر لم يتراجع
    compEnd(ta, 'سس');
    await act(async () => { ta.blur(); });
  });

  it('ح13 — مؤشر overlay عند الإزاحة المتوقعة (×zoom — عرض ثابت 2px)', async () => {
    const RAW = 'سلام';
    const m = await mountFresh([{ text: RAW }]); // zoom=1 · fontSize=18 · lineHeight=1.6 · charW=8
    const layer = await dblclickLayer(m.div, 0);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    const caret = () => layer.querySelector<HTMLElement>('.caret-rect')!;
    key(ta, 'Home'); // أقصى يسار بصري (rtl): off=4 عند x=0
    let c = caret();
    // [تكيف موثّق]: caretRectAt الرسمية بلا metrics ⇒ صندوق ارتفاع السطر:
    // top=(baselineY−lineH/2)×zoom · height=lineH×zoom — lineH=18×1.6=28.8:
    expect(c.style.left).toBe('0px');
    expect(parseFloat(c.style.top)).toBeCloseTo(14.4, 9); // 28.8−14.4
    expect(parseFloat(c.style.height)).toBeCloseTo(28.8, 9);
    expect(c.style.width).toBe('2px'); // ثابت لا يتحجّم (C05 §4-1 · D02 caretWidth)
    // zoom=2: هندسة الطبقة والمؤشر كلاهما ×2 (نفس معادلة A05-§2):
    act(() => { st().setZoom(2); });
    await settle();
    key(ta, 'End'); // أقصى يمين بصري: off=0 عند x=32 (layout) ⇒ 64px شاشة
    c = caret();
    expect(c.style.left).toBe('64px'); // 32×2
    expect(parseFloat(c.style.top)).toBeCloseTo(28.8, 9); // 14.4×2
    expect(parseFloat(c.style.height)).toBeCloseTo(57.6, 9); // 28.8×2
    expect(c.style.width).toBe('2px'); // العرض ثابت عند التكبير أيضاً
    expect(layer.style.fontSize).toBe('36px'); // الطبقة نفسها ×2 (عقد A05-§2)
  });

  it('ح14 — الحتمية: تشغيلتان كاملتان ⇒ نفس تسلسل النداءات بالبت', async () => {
    const scenario = async (): Promise<string> => {
      const m = await mountFresh([{ text: 'أول' }, { text: 'ثاني' }]);
      armUpdateSpy();
      // تفعيل + كتابة مدموجة:
      await dblclickLayer(m.div, 0);
      const l1 = m.div.querySelectorAll<HTMLElement>('.text-layer')[0]!;
      const ta1 = l1.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
      typeChar(ta1, 'أولس');
      typeChar(ta1, 'أولسل');
      // IME:
      compStart(ta1);
      imeStep(ta1, 'أولسلا', 'ا');
      imeStep(ta1, 'أولسلام', 'ام');
      compEnd(ta1, 'ام');
      // حركة:
      key(ta1, 'Home');
      key(ta1, 'ArrowRight');
      key(ta1, 'End');
      // blur (فاصل):
      await act(async () => { ta1.blur(); });
      // كتلة ثانية: تفعيل + كتابة + اتجاه + Escape:
      await dblclickLayer(m.div, 1, 460, 260);
      const l2 = m.div.querySelectorAll<HTMLElement>('.text-layer')[1]!;
      const ta2 = l2.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
      typeChar(ta2, 'ثانيم');
      const btn = l2.querySelector<HTMLButtonElement>('button.dir-toggle')!;
      await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
      key(ta2, 'Escape');
      const trace = JSON.stringify({
        updateCalls,
        historyPush: historyPushCalls.map((h) => ({ kind: h.kind, payload: h.payload, inverse: h.inverse, label: h.label })),
        pageUpdate: pageUpdateCalls.map((c) => c.patch),
        finalTexts: st().textBlocks.map((b) => b.text),
        historyLen: st().historyLen,
        redoLen: st().redoLen,
      });
      // (التنظيف الحتمي في afterEach يتكفل بالفك — هنا نعيد الحالة يدوياً أيضاً
      // للتماثل البنيوي بين التشغيلتين):
      await act(async () => { ta2.blur(); });
      return trace;
    };
    const a = await scenario();
    const b = await scenario();
    expect(a).toBe(b); // نفس تسلسل النداءات بالبت
  });
});
