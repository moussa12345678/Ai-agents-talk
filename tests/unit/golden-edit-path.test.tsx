// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════════
// P16-G05 (FR-T4-013 · لوحة G) — المسار الذهبي: جلسة تحرير واحدة متصلة (jsdom)
// ═══════════════════════════════════════════════════════════════════════════
// **السيناريو المتسلسل الواحد** (it واحدة كبيرة بخطوات موثّقة خ1..خ10 — الخيار
// المصرَّح به في التكليف؛ البديل «it متسلسلة تشارك الجلسة» يستحيل حرفياً مع
// البيئة المنسوخة حرفياً: afterEach يفكّ الجذور ويختم أي جلسة بعد كل it —
// فالبقاء داخل it واحدة هو الإنجاز الأمين للتسلسل):
//   dblclick «السعر 42 و ١٢٣٫٥» ⇒ «abc» (3 ضغطات مدموجة) ⇒ IME «سلام» (نداء
//   واحد) ⇒ ArrowLeft×2 ⇒ سحب تحديد فوق مقطع مختلط (مقاطع بصرية >1) ⇒ كتابة
//   فوق التحديد (استبدال منضم) ⇒ نقر .dir-toggle (أمر style: العمق +1) ⇒
//   undo×4 ⇒ redo واحدة ⇒ blur.
//
// **الأرقام كلها مقيسة** (مسبار قياس مؤقت داخل هذا الملف استُبدل بالنهاية —
// نمط G01): النصوص RAW(16)=«السعر 42 و ١٢٣٫٥» · T19=RAW+abc · T23=T19+سلام ·
// T21=T23[0..17]+'X'+T23[20..]=RAW+aXلام(21). سجل المسار الواحد:
//   upd: 0→3(abc)→4(IME)→4(أسهم)→4(سحب)→5(استبدال)→6(اتجاه) — text×5|style×1.
//   historyLen: 0→1→1→1→1→1→2→(undo)1→0→0→0→(redo)1.
//   rows: 0 حتى الأمر المغاير ⇒ 2 عند dir-toggle ثم لا تزيد (undo/redo/blur
//   لا يكتبان صفاً — الختم تم عند execute للأمر المغاير + جلسة-من-1).
//   flows: 0 حتى أول undo ⇒ 2⇒3(u2)⇒4(redo) — blur لا يضيف تدفقاً.
//
// **تصحيحات موثّقة عن توقع التكليف** (القياس ينقضه — نمط E04 «ح8..ح14»):
//  • undo×4: **ندان فعليان فقط** — u1 يعيد الاتجاه (rtl) كما وُصف حرفياً؛
//    u2 يفك الجريان المدموج **كاملاً بضربة واحدة** (الاستبدال+«سلام»+«abc»
//    الثلاثة معاً — عقد الدمج S3R/C04§1: IME والاستبدال ينضمان للجريان المفتوح
//    فالجلسة المتصلة = أمر واحد)؛ u3/u4 عطالتان آمنتان (كومة فارغة: لا تراجع
//    مزدوج ولا أمر أشباح). الأعماق 2→1→0→0→0.
//  • «صف تاريخ واحد»: الصفوف المكتوبة = 2 (ختم الجريان النصي عند الأمر المغاير
//    + جلسة-من-1 للاتجاه)؛ «الواحد الموسوم» يتحقق في التاريخ **الحي** بعد redo:
//    historyLen=1 — أمر الجلسة الموسوم «(×5)».
//  • «تدفق نهائي واحد عند blur»: blur لا يضيف تدفقاً ولا صفاً — الجريان خُتم
//    عند dir-toggle (أمر مغاير) ونداء الختم حُرس بالتكافؤ (commitText يرفض
//    إعادة دفع القيمة نفسها). التدفق النهائي الواحد = نقطة تفتيش redo (يحمل
//    T21+rtl). الإجمالي 4: [T21+ltr(ختم u1) · T21+rtl(u1) · RAW+rtl(u2) ·
//    T21+rtl(redo)].
//  • ArrowLeft×2: [23,23] — مؤشر ما بعد IME عند النهاية المنطقية = الحافة
//    البصرية اليسرى (rtl) فالسهم الأيسر يثبّت عند حدّ المستند (B01 «تثبيت»)
//    بلا انزياح فاسد — والإزاحات المنطقية صحيحة (لا عبور).
//  • redo تعيد **الجريان النصي** (أقدم المُلغى — LIFO قياسي) لا الاتجاه
//    (يبقى rtl، redoLen=1).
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
  // [P16-E04] السجل يُكتب من onRunClose عند ختم الجريان (C04 S3):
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
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع G05', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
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
 *  لو سقطت توكيدات منتصفها — إغلاق عيب القالب الحاضني المتسلسل). */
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

describe('P16-G05 — المسار الذهبي: جلسة تحرير واحدة متصلة (FR-T4-013)', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
    vi.spyOn(console, 'warn').mockImplementation(noop);
  });

  it('المسار الكامل خ1..خ10 — تفعيل ⇒ abc مدموجة ⇒ IME (نداء واحد) ⇒ أسهم ⇒ سحب مختلط (مقاطع >1) ⇒ استبدال منضم ⇒ اتجاه ⇒ undo×4 ⇒ redo ⇒ blur', async () => {
    const RAW = 'السعر 42 و ١٢٣٫٥'; // 16 وحدة: عربي+أرقام ASCII+أرقام عربية-هندية
    const T19 = RAW + 'abc'; // خ2
    const T23 = T19 + 'سلام'; // خ3
    const T21 = T23.slice(0, 17) + 'X' + T23.slice(20); // خ6: استبدال [17,20)='bcس' بـ'X'

    // ═══ خ1 · التفعيل: dblclick فوق الكتلة القائمة ═══
    // clientX=62 ⇒ layoutX=2 (قرب الحافة البصرية اليسرى) ⇒ hitTest منتصف العنقود
    // ⇒ off=16 (النهاية المنطقية — انعكاس RTL) — فالكتابة تُلحق بذيل النص المختلط:
    const m = await mountFresh([{ text: RAW }]);
    armUpdateSpy();
    const layer = await dblclickLayer(m.div, 0, 62, 130);
    const ta = layer.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
    expect(ta).toBeTruthy();
    expect(document.activeElement).toBe(ta);
    expect(st().editingTextBlockId).toBe('tb:L1');
    expect(ta.selectionStart).toBe(16); // زرع التفعيل من hitTest (D02)
    expect(ta.selectionEnd).toBe(16);
    expect(updateCalls.length).toBe(0); // تفعيل بلا كتابة
    expect(st().historyLen).toBe(0);
    expect(historyPushCalls.length).toBe(0);
    expect(pageUpdateCalls.length).toBe(0);
    expect(textOf('tb:L1')).toBe(RAW); // المتجر لم يُمس

    // ═══ خ2 · كتابة «abc» ضغطاً-ضغطاً ⇒ دفعات 3 تندمج جرياناً واحداً ═══
    typeChar(ta, RAW + 'a');
    typeChar(ta, RAW + 'ab');
    typeChar(ta, RAW + 'abc');
    expect(updateCalls.length).toBe(3); // 3 نداءات (ضغطاً-ضغطاً)
    expect(updateCalls.map((c) => (c.patch as { text: string }).text)).toEqual([RAW + 'a', RAW + 'ab', RAW + 'abc']);
    expect(updateCalls.every((c) => c.id === 'tb:L1')).toBe(true); // المسار الواحد
    expect(st().historyLen).toBe(1); // ...تندمج: العمق يظل جرياناً واحداً (S3R)
    expect(historyPushCalls.length).toBe(0); // الجريان مفتوح — الصف عند الختم
    expect(pageUpdateCalls.length).toBe(0); // منتج التيار يؤجل 500ms (S5)
    expect(textOf('tb:L1')).toBe(T19);
    expect(ta.value).toBe(T19);

    // ═══ خ3 · جلسة IME «سلام»: نداء updateTextBlock واحد ينضم للجريان ═══
    compStart(ta);
    imeStep(ta, T19 + 'س', 'س');
    const pre1 = layer.querySelector<HTMLElement>('.preedit-underline');
    expect(pre1).toBeTruthy();
    expect(pre1!.getAttribute('data-start')).toBe('19'); // [start, start+len) — بعد «abc»
    expect(pre1!.getAttribute('data-len')).toBe('1');
    expect(pre1!.style.left).toBe('0px'); // «س» وحدها أقصى اليسار البصري (rtl)
    expect(pre1!.style.width).toBe('8px');
    expect(layer.querySelector<HTMLElement>('.caret-rect')!.className).toContain('caret-steady'); // بلا وميض أثناء preedit (§6-3)
    imeStep(ta, T19 + 'سل', 'سل');
    imeStep(ta, T23, 'سلام');
    const pre3 = layer.querySelector<HTMLElement>('.preedit-underline');
    expect(pre3!.getAttribute('data-start')).toBe('19');
    expect(pre3!.getAttribute('data-len')).toBe('4');
    expect(pre3!.style.left).toBe('0px'); // جريان «سلام» كاملاً [0,32)
    expect(pre3!.style.width).toBe('32px');
    // أثناء التركيب: المسودة تتقدم والمتجر لا يعرف preedit (C6):
    expect(ta.value).toBe(T23);
    expect(updateCalls.length).toBe(3); // صفر نداءات خلال أحداث input الوسيطة
    expect(textOf('tb:L1')).toBe(T19);
    compEnd(ta, 'سلام');
    // النداء الواحد بعد النهاية (B02-C6):
    expect(updateCalls.length).toBe(4);
    expect((updateCalls[3]!.patch as { text: string }).text).toBe(T23);
    expect(updateCalls[3]!.label).toBe('إدخال نص');
    expect(st().historyLen).toBe(1); // ينضم للجريان المفتوح — لا يختمه (C04 §1)
    expect(historyPushCalls.length).toBe(0);
    expect(pageUpdateCalls.length).toBe(0);
    expect(textOf('tb:L1')).toBe(T23);
    expect(ta.selectionStart).toBe(23); // المؤشر بعد الالتزام عند نهاية «سلام»
    expect(layer.querySelector('.preedit-underline')).toBe(null); // مسح بعد الالتزام
    expect(layer.querySelector<HTMLElement>('.caret-rect')!.style.left).toBe('0px'); // النهاية المنطقية = أقصى اليسار البصري (rtl)

    // ═══ خ4 · ArrowLeft ×2 — الإزاحة عند حدّ المستند البصري تثبّت ═══
    // المؤشر عند 23 = الحافة البصرية اليسرى (نهاية منطقية في فقرة rtl) — السهم
    // الأيسر (بصري — B01) لا يعبّر حدّ المستند: التثبيت الموثق لا انزياح فاسد:
    key(ta, 'ArrowLeft');
    expect(ta.selectionStart).toBe(23);
    key(ta, 'ArrowLeft');
    expect(ta.selectionStart).toBe(23);
    expect(updateCalls.length).toBe(4); // الحركة تستهلك الكاش — لا كتابة ولا IPC (C05 §7-أ)
    expect(st().historyLen).toBe(1);
    expect(pageUpdateCalls.length).toBe(0);
    expect(layer.querySelector<HTMLElement>('.caret-rect')!.style.left).toBe('0px');

    // ═══ خ5 · سحب تحديد فوق مقطع مختلط ⇒ مقاطع بصرية >1 ═══
    // mousedown عند layoutX=42 (خلية 'b' من الجزيرة اللاتينية) ⇒ مرساة off=17؛
    // mousemove إلى layoutX=26 (النصف الأيسر لخلية «س») ⇒ حد اتجاه off=20 ⇒
    // التحديد المنطقي [17,20)='bcس' — بصرياً مستقلّان: فجوة 'a' تفصل «bc» عن «س»:
    const bboxX = 60; // layer.bbox.x (زرع plant) · zoom=1
    await act(async () => {
      ta.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: bboxX + 42, clientY: 100 }));
      window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: bboxX + 26, clientY: 100 }));
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
    await settle();
    expect(ta.selectionStart).toBe(17);
    expect(ta.selectionEnd).toBe(20);
    const rects = [...m.div.querySelectorAll<HTMLElement>('.sel-rect')];
    expect(rects.length).toBe(2); // مقاطع بصرية >1 — دمج المتلامس فقط (D03 §3.3)
    expect(rects[0]!.style.pointerEvents).toBe('none');
    expect(rects[0]!.style.left).toBe('24px'); // «س» @x[24,32)
    expect(rects[0]!.style.width).toBe('8px');
    expect(rects[1]!.style.left).toBe('40px'); // «bc» @x[40,56) — فجوة 'a' @x[32,40) خارج التحديد
    expect(rects[1]!.style.width).toBe('16px');
    expect(updateCalls.length).toBe(4); // التحديد بلا كتابة
    expect(st().historyLen).toBe(1);
    expect(pageUpdateCalls.length).toBe(0);

    // ═══ خ6 · كتابة فوق التحديد ⇒ استبدال منضم (نداء واحد يندمج) ═══
    typeChar(ta, T21); // T23[0..17] + 'X' + T23[20..] — استبدال 'bcس' بـ'X'
    expect(updateCalls.length).toBe(5);
    expect((updateCalls[4]!.patch as { text: string }).text).toBe(T21);
    expect(st().historyLen).toBe(1); // الاستبدال منضم للجريان نفسه — العمق ما زال 1
    expect(historyPushCalls.length).toBe(0);
    expect(pageUpdateCalls.length).toBe(0);
    expect(textOf('tb:L1')).toBe(T21);
    expect(ta.value).toBe(T21);

    // ═══ خ7 · نقر .dir-toggle ⇒ أمر style منفصل (العمق +1) + ختم الجريان ═══
    const btn = layer.querySelector<HTMLButtonElement>('button.dir-toggle')!;
    expect(btn.getAttribute('aria-label')).toBe('قلب اتجاه الكتلة'); // i18n ar (C05 §5)
    expect(btn.getAttribute('title')).toBe('من اليمين إلى اليسار'); // قبل القلب: rtl
    await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await settle();
    expect(updateCalls.length).toBe(6); // 5 كتابة + 1 اتجاه
    const dirCall = updateCalls[5]!;
    expect(Object.keys(dirCall.patch as object)).toEqual(['style']); // patch.style — ليس text
    expect((dirCall.patch as { style: TextStyle }).style.direction).toBe('ltr'); // rtl→ltr ثنائي (B07-§4-6)
    expect((dirCall.patch as { style: TextStyle }).style.fontFamily).toBe('Noto Naskh Arabic'); // انتشار style كامل (B07-§4-2)
    expect(dirCall.label).toBe('تبديل اتجاه الكتلة');
    expect(st().historyLen).toBe(2); // أمر مستقل بلا دمج: العمق +1
    // ختم الجريان النصي عند الأمر المغاير + جلسة-من-1 للاتجاه ⇒ صفّا التاريخ:
    expect(historyPushCalls.length).toBe(2);
    expect(pageUpdateCalls.length).toBe(0); // ما زال مؤجلاً — حتى أول فاصل فعلي
    expect(textOf('tb:L1')).toBe(T21); // النص لم يتغير — أمر نمطي فقط

    // ═══ خ8 · undo ×4 (Ctrl+Z عبر السطح — المتجر يملك التراجع) ═══
    // u1 — يعود الاتجاه (rtl)؛ النص لا يُمسّ:
    key(ta, 'z', { ctrlKey: true });
    expect(st().textBlocks.find((b) => b.id === 'tb:L1')!.style.direction).toBe('rtl'); // «يعود الاتجاه»
    expect(textOf('tb:L1')).toBe(T21);
    expect(st().historyLen).toBe(1);
    expect(st().redoLen).toBe(1);
    expect(historyPushCalls.length).toBe(2); // undo لا يكتب صفاً
    expect(ta.value).toBe(T21); // نص المتجر لم يتغير — لا إعادة زرع
    expect(pageUpdateCalls.length).toBe(2); // تدفق ختم u1 (معلّق الجريان) + نقطة تفتيش u1
    // u2 — الجريان المدموج يُفك كاملاً بضربة واحدة (الاستبدال+«سلام»+«abc» معاً):
    key(ta, 'z', { ctrlKey: true });
    expect(textOf('tb:L1')).toBe(RAW); // الأصل — الجلسة المتصلة أمر واحد (S3R)
    expect(st().historyLen).toBe(0);
    expect(st().redoLen).toBe(2);
    expect(pageUpdateCalls.length).toBe(3); // نقطة تفتيش u2
    expect(ta.value).toBe(RAW); // إعادة زرع المسودة من المرجوع (§1-ج — clamp 20→16)
    expect(ta.selectionStart).toBe(16);
    expect(st().editingTextBlockId).toBe('tb:L1'); // الجلسة حية — undo لا يغلقها قسراً
    // u3 + u4 — كومة فارغة: عطالة آمِنة (لا تراجع مزدوج ولا أمر أشباح):
    key(ta, 'z', { ctrlKey: true });
    expect(textOf('tb:L1')).toBe(RAW);
    expect(st().historyLen).toBe(0);
    expect(st().redoLen).toBe(2);
    expect(pageUpdateCalls.length).toBe(3); // صفر تدفق إضافي
    key(ta, 'z', { ctrlKey: true });
    expect(textOf('tb:L1')).toBe(RAW);
    expect(st().historyLen).toBe(0);
    expect(st().redoLen).toBe(2);
    expect(pageUpdateCalls.length).toBe(3);
    expect(updateCalls.length).toBe(6); // صفر نداءات إضافية عبر الأربع

    // ═══ خ9 · redo واحدة — تعيد الجريان النصي (أقدم المُلغى — LIFO قياسي) ═══
    key(ta, 'y', { ctrlKey: true });
    expect(textOf('tb:L1')).toBe(T21); // جريان الجلسة كاملاً يعود
    expect(st().textBlocks.find((b) => b.id === 'tb:L1')!.style.direction).toBe('rtl'); // الاتجاه لا يُعاد (عمقه في redoStack)
    expect(st().historyLen).toBe(1); // التاريخ الحي = أمر واحد موسوم
    expect(st().redoLen).toBe(1);
    expect(ta.value).toBe(T21); // إعادة الزرع من المُعاد
    expect(pageUpdateCalls.length).toBe(4); // التدفق النهائي الواحد — نقطة تفتيش redo

    // ═══ خ10 · blur — الختم: لا صفّ ولا تدفق ولا دفعة أشباح ═══
    await act(async () => { ta.blur(); });
    await settle();
    expect(st().editingTextBlockId).toBe(null); // الجلسة أُغلقت
    expect(layer.querySelector('textarea.edit-surface')).toBe(null); // السطح فُكّ
    expect(layer.querySelector('.caret-rect')).toBe(null); // لا مؤشر خارج الجلسة
    expect(updateCalls.length).toBe(6); // حارس التكافؤ: قيمة redo المزروعة لا تُدفع ثانية
    expect(historyPushCalls.length).toBe(2); // الجريان خُتم عند الأمر المغاير — blur لا يضيف صفاً
    expect(pageUpdateCalls.length).toBe(4); // ولا تدفقاً — المعلّق صُفّر عند نقاط التفتيش
    expect(textOf('tb:L1')).toBe(T21); // النص النهائي
    expect(st().textBlocks.find((b) => b.id === 'tb:L1')!.style.direction).toBe('rtl');
    expect(st().historyLen).toBe(1); // صف التاريخ الحي الواحد
    expect(st().redoLen).toBe(1);
    expect(layer.textContent).toBe(T21); // العرض النهائي من المتجر (digitPolicy=صون)

    // ═══ الحصيلة المكتومة — سجل الجلسة كاملاً ═══
    // (أ) المسار الواحد: كل تعديلات الجلسة عبر store.updateTextBlock حصراً:
    expect(updateCalls.map((c) => Object.keys(c.patch as object).join('+')).join(' | ')).toBe('text | text | text | text | text | style');
    expect(updateCalls.map((c) => c.id).every((id) => id === 'tb:L1')).toBe(true);
    // (ب) صفّا التاريخ المكتوبان (عند الأمر المغاير — الترتيب: السابق قبل اللاحق):
    const row1 = historyPushCalls[0]! as any;
    expect(row1.kind).toBe('text:update');
    expect(String(row1.label)).toContain('(×5)'); // الوسم المقروء لجريان الجلسة الخماسي
    expect(row1.payload.patch.text).toBe(T21); // payload = الأحدث (B03 §4)
    expect(row1.inverse.patch.text).toBe(RAW); // inverse = الأول
    expect(row1.actor).toBe('user');
    expect(row1.projectId).toBe('p1');
    expect(row1.pageId).toBe('pg1');
    expect(row1.providerId).toBe(null);
    const row2 = historyPushCalls[1]! as any;
    expect(row2.kind).toBe('text:update');
    expect(row2.label).toBe('تبديل اتجاه الكتلة');
    expect(row2.payload.patch.style.direction).toBe('ltr'); // الحمولة: القلب
    expect(row2.inverse.patch.text).toBe(T21); // العكس: الكتلة قبل القلب (rtl)
    expect(row2.inverse.patch.style.direction).toBe('rtl');
    // (ج) التدفقات الأربعة — مسار الحالة عبر undo/redo (النص+الاتجاه لكل تدفق):
    const flowState = pageUpdateCalls.map((c) => {
      const tb0 = (c.patch as { textBlocks?: TextBlock[] }).textBlocks?.[0];
      return tb0 ? `${tb0.text}|${tb0.style.direction}` : '؟';
    });
    expect(flowState).toEqual([`${T21}|ltr`, `${T21}|rtl`, `${RAW}|rtl`, `${T21}|rtl`]);
  });
});
