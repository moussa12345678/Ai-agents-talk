// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════════
// P16-نافذة تكميلية (قرار المالك 2026-11-07 — المصالحة خيار 1 «تابع») —
// اختبارات جسر overlay↔channel: الأوفرلاي يستهلك قناة text:layout
// ═══════════════════════════════════════════════════════════════════════════
// **النطاق** (فجوة V07-§3-1 الموثّقة: «قناتهم هبطت لكن الأوفرلاي ما زال يرسم من
//  خريطة تركيبية مؤقتة — القناة لم تُستهلك بعد»):
//  ج1 — الجسر الحي: الطلب (ب) {text, style, box} يطابق العقد · المؤشر من هندسة
//        المحرك (280px/18.6px) لا المسودة التركيبية (80px/14.4px) · شريط الحالة.
//  ج2 — stale-while-revalidate: أثناء الرحلة chip قديم (overlay.stale) والمؤشر
//        على الخريطة السابقة؛ بعد الهدوء يصل الرد الجديد فيتوافق النص.
//  ج3 — الإحالات: overflow/tofu من الرد تُستهلك (مفاتيح i18n المحجوزة).
//  ج4 — invalid: kind خلاف ok ⟵ chip invalid + هبوط محافظ للمسودة التركيبية.
//  ج5 — العمودي متعدد الأسطر: ArrowUp/Down عبر moveVertical (كانت no-op) +
//        shift+عمودي يمتد التحديد — إسناد السطر بقالة affinity (1:10/2:0).
//  ج6 — السقف الموثّق ≤2 استعلام/ث أثناء دفعات الكتابة (trailing 150ms +
//        max-wait 500ms — نمط B05 §4-ب) بمؤقتات زائفة حتمية.
//  ج7 — غياب textLayout من الموك ⟵ سلوك ما قبل الجسر محفوظ حرفياً (لا شريط،
//        مؤشر المسودة 80px/14.4px) — حراسة الهبوط المحافظ.
// **العقد المستهلك**: TextLayoutRequest (ب) · TextLayoutResponse (ipc.ts:161-183)
//  · مفاتيح i18n الثماني المحجوزة (V07-§1) · moveVertical B01-§4.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle, TextBlock, Layer, Page, ProjectMeta } from '@shared/domain/types';
import type { TextLayoutRequest, TextLayoutResponse } from '@shared/contracts/ipc';
import type { LineLayout, TextSource } from '@shared/typesetting/model';

// ── موك IPC كامل (نمط in-canvas-editing.test.tsx:42-100) + قناة textLayout ──
const settings = {
  locale: 'ar' as const,
  autonomy: 'manual' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  digitPolicy: 'preserve' as const,
};
const noop = () => {};
;(globalThis as any).window = globalThis;

/** سجل الطلبات + مُجايب قابل للتبديل — العقد نفسه (ب) حرفياً */
const layoutCalls: TextLayoutRequest[] = [];
let responder: ((req: TextLayoutRequest) => TextLayoutResponse | Promise<TextLayoutResponse>) | null = null;
function respondWith(fn: NonNullable<typeof responder>) {
  responder = fn;
}

const BASE_MOCK: Record<string, unknown> = {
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
  pageUpdateState: async () => {},
  textImport: async () => ({ applied: 0 }),
  importRun: async () => ({ chapterId: 'ch1', imported: [], duplicates: [], rejected: [] }),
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
  historyPush: async () => {},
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

/** القناة نفسها — تسجيل الطلب ثم المُجايب الحالي */
const textLayoutChannel = async (req: TextLayoutRequest): Promise<TextLayoutResponse> => {
  layoutCalls.push(JSON.parse(JSON.stringify(req)) as TextLayoutRequest);
  if (!responder) throw new Error('NO_RESPONDER_ARMED');
  return responder(req);
};

function armMock(withChannel: boolean) {
  const mock: Record<string, unknown> = { ...BASE_MOCK };
  if (withChannel) mock.textLayout = textLayoutChannel;
  ;(globalThis as any).zenith = mock;
}
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط in-canvas-editing.test.tsx:107-127) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع الجسر', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
const PAGE: Page = { id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported' };

const BLOCK_TEXT = 'واحد اثنان ثلاثة'; // 16 وحدة: L1='واحد اثنان' [0..10) · L2=' ثلاثة' [10..16)

/** مصدر منطقي معقول للرد (الأصل=المنطقي — خريطة عناقيد 1:1) */
const MOCK_SOURCE: TextSource = {
  original: BLOCK_TEXT,
  logical: BLOCK_TEXT,
  form: 'NFC',
  logicalToOriginal: Array.from({ length: BLOCK_TEXT.length }, (_, i) => [i, i + 1] as [number, number]),
};

function plant(): TextBlock[] {
  const layers: Layer[] = [];
  const textBlocks: TextBlock[] = [];
  layers.push({ id: 'L1', pageId: 'pg1', kind: 'text', name: 'نص 1', order: 10, visible: true, opacity: 1, origin: 'user', bbox: { x: 60, y: 60, w: 360, h: 140 } });
  textBlocks.push({ id: 'tb:L1', layerId: 'L1', regionId: null, text: BLOCK_TEXT, style: { ...DEFAULT_TEXT_STYLE } as TextStyle, renderedAt: null });
  useStore.setState({
    currentProject: PROJECT, pages: [PAGE], currentPageId: 'pg1',
    layers, textBlocks, regions: [], masks: [],
    selectedLayerId: null, editingTextBlockId: null, zoom: 1, tab: 'editor', locale: 'ar',
    historyLen: 0, redoLen: 0, toasts: [],
  });
  return textBlocks;
}

// ── هندسة المحرك الوهمية (مركزية، RTL، سطران — قيم مقصودة مغايرة للمسودة) ──
// المسودة التركيبية: charW=8 ⇒ 16×8=128px عرض، baseline=28.8 (fs18×lh1.6)، المؤشر
// عند 0 ⇒ x=128؟ لا: المسودة تُرسم من قلم 0 والعرض 128 — المؤشر عند الإزاحة 0
// (downstream) = حافة عنقود البداية اليمنى = 8px... (مرسى أول عنقود [0,8) RTL).
// المحرك الوهمي: عنقود=20px · L1 مركزية x∈[80,280) baseline=33 · L2 x∈[120,240)
// baseline=61.8 — كل قيمة قابلة للتفريق عن المسودة قطعياً.
const ADV = 20;
function line1(): LineLayout {
  // بصرياً L→R (عقد المحرك): الغليف الأول أيسر — سلسلة القلم تنبثق من
  // segments[0].x=80 بترتيب المصفوفة (clusterCells: PositionedGlyph.x حبرٌ لا قلم)
  // ⇒ العنقود المنطقي 9 قلمه [80,100) … المنطقي 0 قلمه [260,280).
  const glyphs = Array.from({ length: 10 }, (_, j) => ({
    x: 80 + j * ADV,
    y: 0,
    gid: 1,
    absCluster: 9 - j,
    advance: ADV,
  }));
  return { glyphs, segments: [{ text: 'واحد اثنان', x: 80, width: 200, dir: 'rtl' as const }], width: 200, baselineY: 33, fontSize: 18, text: 'واحد اثنان', logicalStart: 0 };
}
function line2(): LineLayout {
  // بصرياً L→R: العنقود المنطقي 15 (آخر 'ثلاثة') أيسر [120,140) … الفراغ (10) أيمَن [220,240)
  const glyphs = Array.from({ length: 6 }, (_, j) => ({
    x: 120 + j * ADV,
    y: 0,
    gid: 1,
    absCluster: 15 - j,
    advance: ADV,
  }));
  return { glyphs, segments: [{ text: ' ثلاثة', x: 120, width: 120, dir: 'rtl' as const }], width: 120, baselineY: 61.8, fontSize: 18, text: ' ثلاثة', logicalStart: 10 };
}
function engineResponse(opts?: { overflow?: boolean; tofuCount?: number }): TextLayoutResponse {
  return {
    layout: {
      kind: 'ok',
      lines: [line1(), line2()],
      fontSize: 18,
      overflow: opts?.overflow ?? false,
      heightPx: 57.6,
      ...(opts?.tofuCount ? { tofu: { count: opts.tofuCount, codepoints: [0x25a1], fontTried: ['Noto Naskh Arabic'], fellBack: false } } : {}),
    },
    box: { x: 0, y: 0, w: 360, h: 140 },
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
    source: MOCK_SOURCE,
    engineVersion: 'test-bridge-v1',
  };
}

// ── التركيب + مساعدات المؤقتات الزائفة ──
const mountedStack: Array<{ div: HTMLDivElement; root: ReturnType<typeof createRoot> }> = [];

async function mountFresh(withChannel: boolean): Promise<{ div: HTMLDivElement; ta: () => HTMLTextAreaElement | null }> {
  armMock(withChannel);
  await act(async () => { await useStore.getState().init(); });
  layoutCalls.length = 0;
  plant();
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  mountedStack.push({ div, root });
  act(() => { root.render(React.createElement(EditorWorkspace)); });
  await act(async () => { await Promise.resolve(); });
  return { div, ta: () => div.querySelector<HTMLTextAreaElement>('textarea.edit-surface') };
}

async function activate(div: HTMLDivElement): Promise<HTMLTextAreaElement> {
  const layer = div.querySelectorAll<HTMLElement>('.text-layer')[0]!;
  await act(async () => { layer.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: 150, clientY: 130 })); });
  await act(async () => { await Promise.resolve(); });
  return div.querySelector<HTMLTextAreaElement>('textarea.edit-surface')!;
}

/** زرع تحديد حتمي (الإزاحة 0) — dblclick يحسب إزاحة من هندسة النقرة ( غير صفرية)،
 *  فنزرع 0 عبر مستمع select الأصلي (نفس يد التزامن اليدوي ح6) لتصبح كل القيم
 *  الهندسية للبطارية قابلة للاشتقاق مسبقاً. */
function caret0(ta: HTMLTextAreaElement) {
  act(() => {
    ta.setSelectionRange(0, 0);
    ta.dispatchEvent(new Event('select'));
  });
}

/** تقديم المؤقتات الزائفة + تصريف المهام الدقيقة (رد القناة) */
async function advance(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms);
    await Promise.resolve();
    await Promise.resolve();
  });
}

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

const caretOf = (div: HTMLDivElement): HTMLElement | null => div.querySelector<HTMLElement>('.caret-rect');
const chip = (div: HTMLDivElement, id: string): HTMLElement | null => div.querySelector<HTMLElement>(`[data-testid="${id}"]`);

afterEach(async () => {
  useStore.getState().endTextEdit();
  for (const m of mountedStack.splice(0)) {
    const ta = m.div.querySelector('textarea.edit-surface');
    if (ta) await act(async () => { (ta as HTMLTextAreaElement).blur(); });
    act(() => { m.root.unmount(); });
    m.div.remove();
  }
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('P16-نافذة تكميلية — جسر overlay↔channel (قناة text:layout مستهلكة فعلياً)', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
    vi.spyOn(console, 'warn').mockImplementation(noop);
  });

  it('ج1 — الجسر الحي: الطلب (ب) بعقد C06 · المؤشر من هندسة المحرك لا المسودة', async () => {
    vi.useFakeTimers();
    respondWith(() => engineResponse());
    const { div } = await mountFresh(true);
    const ta = await activate(div);
    caret0(ta);

    // قبل الرد: شريط القناة حاضر بحالة «جارٍ الحساب» (لا خريطة محرك بعد)
    expect(chip(div, 'engine-status')).toBeTruthy();
    expect(chip(div, 'engine-phase')?.textContent).toBe('جارٍ حساب التخطيط…');

    await advance(150); // الكبب الحوافي

    // شكل الطلب (ب) حرفياً: text · style (بسياسة preserve حصراً) · box من bbox الطبقة
    expect(layoutCalls.length).toBe(1);
    const req = layoutCalls[0]!;
    expect(req.text).toBe(BLOCK_TEXT);
    expect('blockId' in req).toBe(false);
    expect(req.box).toEqual({ w: 360, h: 140 });
    expect((req.style as Record<string, unknown>).digitPolicy).toBe('preserve');
    expect((req.style as Record<string, unknown>).direction).toBe('rtl');
    expect((req.style as Record<string, unknown>).fontSize).toBe(18);

    // المؤشر من هندسة المحرك: x=280 (حافة عنقود البداية RTL بمحاذاة مركزية)
    // وy=18.6 (baseline 33 − lineH/2 حيث lineH=57.6/2) — المسودة كانت 128px/14.4px
    const caret = caretOf(div);
    expect(caret).toBeTruthy();
    expect(caret!.style.left).toBe('280px');
    expect(caret!.style.top).toBe('18.6px');

    // انتهت الرحلة: لا chip مرحلة · موضع المؤشر «سطر 1 · إزاحة 0»
    expect(chip(div, 'engine-phase')).toBeNull();
    expect(chip(div, 'engine-caret')?.textContent).toBe('موضع المؤشر 1:0');
  });

  it('ج2 — stale-while-revalidate: chip قديم أثناء الرحلة ثم توافق النص بعد الهدوء', async () => {
    vi.useFakeTimers();
    respondWith(() => engineResponse());
    const { div } = await mountFresh(true);
    const ta = await activate(div);
    caret0(ta);
    await advance(150);
    expect(layoutCalls.length).toBe(1);
    expect(chip(div, 'engine-phase')).toBeNull();

    // ضربة كتابة: الرحلة الجديدة تنطلق — الخريطة السابقة لا تزال معروضة (stale)
    typeChar(ta, 'واحد اثنان ثلاثة!');
    await act(async () => { await Promise.resolve(); });
    expect(chip(div, 'engine-phase')?.textContent).toBe('المعاينة تُحدّث بعد توقف الكتابة');
    // المؤشر ما زال على هندسة الرد السابق (المحرك — ليس المسودة)
    expect(caretOf(div)!.style.left).toBe('280px');

    await advance(150);
    expect(layoutCalls.length).toBe(2);
    expect(layoutCalls[1]!.text).toBe('واحد اثنان ثلاثة!');
    expect(chip(div, 'engine-phase')).toBeNull(); // وصل الرد
  });

  it('ج3 — الإحالات: overflow وtofu من الرد يُستهلكان بمفتاحيهما المحجوزين', async () => {
    vi.useFakeTimers();
    respondWith(() => engineResponse({ overflow: true, tofuCount: 2 }));
    const { div } = await mountFresh(true);
    await activate(div);
    await advance(150);
    expect(chip(div, 'engine-overflow')?.textContent).toBe('النص يفي عن الصندوق');
    expect(chip(div, 'engine-tofu')?.textContent).toBe('محارف بلا غليفات (توفو)');
    expect(chip(div, 'engine-invalid')).toBeNull();
  });

  it('ج4 — invalid: chip النمط غير الصالح + هبوط محافظ لمسودة التركيب', async () => {
    vi.useFakeTimers();
    respondWith(() => ({
      layout: { kind: 'invalid', issues: [{ code: 'TEXT_NOT_STRING', field: 'text' }] },
      box: { x: 0, y: 0, w: 360, h: 140 },
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
      source: null,
      engineVersion: 'test-bridge-v1',
    }));
    const { div } = await mountFresh(true);
    const ta = await activate(div);
    caret0(ta);
    await advance(150);
    expect(chip(div, 'engine-invalid')?.textContent).toBe('نمط غير صالح — تعذّر التنضيد');
    // هبوط محافظ: هندسة المسودة التركيبية (قلم 0 · run RTL واحد عرضه 128 ⇒
    // عنقود البداية [120,128) حده الأيمن 128 · baseline 28.8 − 14.4 = 14.4px)
    const caret = caretOf(div);
    expect(caret!.style.left).toBe('128px');
    expect(caret!.style.top).toBe('14.4px');
  });

  it('ج5 — العمودي متعدد الأسطر: ArrowDown/Up عبر moveVertical + shift يمتد', async () => {
    vi.useFakeTimers();
    respondWith(() => engineResponse());
    const { div } = await mountFresh(true);
    const ta = await activate(div);
    caret0(ta);
    await advance(150);
    expect(chip(div, 'engine-caret')?.textContent).toBe('موضع المؤشر 1:0');

    // النزول: أقرب مرساة أفقياً بالسطر الهدف (x=240 لعنقود الفراغ المنطقي 10)
    key(ta, 'ArrowDown');
    expect(chip(div, 'engine-caret')?.textContent).toBe('موضع المؤشر 2:0');
    expect(caretOf(div)!.style.top).toBe('47.4px'); // baseline2 61.8 − lineH/2
    expect(ta.selectionStart).toBe(10);

    // حدّ المستند: نزول آخر من آخر سطر يثبّت
    key(ta, 'ArrowDown');
    expect(chip(div, 'engine-caret')?.textContent).toBe('موضع المؤشر 2:0');

    // الصعود: يعود للسطر الأول بهندسته
    key(ta, 'ArrowUp');
    expect(chip(div, 'engine-caret')?.textContent).toContain('موضع المؤشر 1:');
    expect(caretOf(div)!.style.top).toBe('18.6px');

    // shift+نزول: تمديد التحديد (anchor يثبت — D03 extendTo)
    key(ta, 'ArrowDown', { shiftKey: true });
    expect(ta.selectionStart).not.toBe(ta.selectionEnd);
  });

  it('ج6 — السقف الموثّق ≤2 استعلام/ث أثناء دفعات الكتابة المتواصلة', async () => {
    vi.useFakeTimers();
    respondWith(() => engineResponse());
    const { div, ta } = await mountFresh(true);
    const taEl = await activate(div);
    void taEl;
    await advance(150);
    expect(layoutCalls.length).toBe(1); // طلب التفعيل

    // 6 ضربات متواصلة بفاصل 100ms: المؤقت الحوافي يُلغى مع كل ضربة — لا يطلق
    // إلا بسقف الانتظار 500ms من أول جدولة الدفعة (نمط B05 §4-ب/G01-fix4)
    let cur = BLOCK_TEXT;
    for (let i = 0; i < 6; i++) {
      cur = cur + 'ا';
      typeChar(ta()!, cur);
      await advance(100);
    }
    // الطلبان فقط: التفعيل + واحد لدفعة الضربات الست (750ms نافذة)
    expect(layoutCalls.length).toBe(2);

    // بعد توقف الكتابة: الحوافي الأخير يطلق طلباً مطابقاً لآخر نص
    await advance(500);
    expect(layoutCalls.length).toBe(3);
    expect(layoutCalls[2]!.text).toBe(cur);
    expect(chip(div, 'engine-phase')).toBeNull();
  });

  it('ج7 — غياب القناة من الموك ⟵ سلوك ما قبل الجسر محفوظ حرفياً', async () => {
    vi.useFakeTimers();
    const { div } = await mountFresh(false); // بلا textLayout
    const ta = await activate(div);
    caret0(ta);
    await advance(600);
    expect(layoutCalls.length).toBe(0); // صفر نداءات
    expect(chip(div, 'engine-status')).toBeNull(); // لا شريط
    // المؤشر من المسودة التركيبية: run RTL واحد عرضه 128 ⇒ عنقود البداية
    // [120,128) حده الأيمن 128 · top=14.4 (baseline 28.8 − 14.4)
    const caret = caretOf(div);
    expect(caret).toBeTruthy();
    expect(caret!.style.left).toBe('128px');
    expect(caret!.style.top).toBe('14.4px');
    expect(chip(div, 'engine-caret')).toBeNull();
  });
});
