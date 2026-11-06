// @vitest-environment jsdom
// اختبار الواجهة (jsdom): معاينة النص المختلط — سياسة الأرقام في العرض فقط + كومة الخطوط
// (P15-C04 §2-د · FR-T4-011 · PHASE 15 — بنمط tests/ui/app.test.tsx حرفياً).
// ـــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــ
// الحالات هنا: ج1-ج3 + ج6 (النص المعروض والمخزن الخام) + فحص وجود fontFamily غير فارغ.
// ج4/ج5 (القفل الحرفي لكومة الخطوط) مقررهما حصراً اختبارُ الوحدة النقية
// tests/unit/preview-font-stack.test.ts: jsdom CSSOM يطبّع الاقتباس (مفرد→مزدوج —
// قيد P15-F05 §3-ج-4 المقيس) فالقفل بالبت في jsdom غير ممكن بصدق.
// التمهيد للهبوط: يستهدف @renderer/app/EditorWorkspace بعد CP4 (د1-د5) — عدّة
// الحاضنة G02 توجّه الاسم إلى نسخة المحاكاة (EditorWorkspace.sim) حتى ذلك الحين.
import { describe, expect, it, beforeAll, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle, TextBlock, Layer, Page, ProjectMeta } from '@shared/domain/types';
import type { DigitPolicy } from '@shared/domain/digits';

// محاكاة كاملة لواجهة IPC (لا إلكترون هنا) — app.test.tsx:10-55 حرفياً +
// سطر digitPolicy (E06 §4-ب: موضع أخير — حقل عقد الموك بعد CP0) + التقاط
// pageUpdateState لج6 (الوحيد المطلوب للقراءة — الباقي كما هو).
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
const noop = () => {};
;(globalThis as any).window = globalThis;
;(globalThis as any).zenith = {
  appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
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
  pageList: async () => [],
  pageGet: async () => ({ page: {}, layers: [], textBlocks: [], regions: [], masks: [] }),
  pageUpdateState: async (pageId: unknown, patch: unknown) => { pageUpdateCalls.push({ pageId, patch }); },
  textImport: async () => ({ applied: 0 }),
  // P14-E05 (C04 §8-ب3): القناة صارت مستدعاة من PropertiesPanel (أول مستدعٍ إنتاجي)
  effectsValidate: async () => ({ ok: true, errors: [] }),
  // P16-E04 (A04-§6 — اكتمال الموك): historyPush صار يُستدعى من onRunClose عند ختم
  // الجريان (لقطات C04 S3) متى وُجد مكدس — العضو موجود في ZenithApi الحقيقي فيُكمل
  // الموك حمايةً من TypeError (لا حاجة لعضو textLayout هنا: قناة C06 لم تهبط في هذه
  // الشجرة — ZenithApi كما هو في contracts/ipc.ts).
  historyPush: async () => {},
  historyList: async () => [],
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

// React 19 act
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط app.test.tsx:105-106: useStore.setState الجزئي على المتجر العالمي) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع المعاينة', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
const PAGE: Page = { id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported' };

/** نمط الكتلة المزروعة — digitPolicy/fallbacks عبر تقاطع موضعي (نمط د3) */
interface PlantSpec {
  text: string;
  style?: TextStyle & { digitPolicy?: DigitPolicy; fallbacks?: string[] };
}

function plant(specs: PlantSpec[]): TextBlock[] {
  const layers: Layer[] = [];
  const textBlocks: TextBlock[] = [];
  specs.forEach((s, i) => {
    const layerId = `L${i + 1}`;
    layers.push({ id: layerId, pageId: 'pg1', kind: 'text', name: `نص ${i + 1}`, order: 10 + i, visible: true, opacity: 1, origin: 'user', bbox: { x: 60, y: 60 + i * 160, w: 360, h: 140 } });
    textBlocks.push({ id: `tb:${layerId}`, layerId, regionId: null, text: s.text, style: (s.style ? { ...s.style } : { ...DEFAULT_TEXT_STYLE }) as TextStyle, renderedAt: null });
  });
  useStore.setState({
    currentProject: PROJECT, pages: [PAGE], currentPageId: 'pg1',
    layers, textBlocks, regions: [], masks: [],
    selectedLayerId: null, zoom: 1, tab: 'editor', locale: 'ar',
  });
  return textBlocks;
}

function renderWorkspace(): { div: HTMLDivElement; root: ReturnType<typeof createRoot> } {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => {
    root.render(React.createElement(EditorWorkspace));
  });
  return { div, root };
}

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
}

describe('معاينة النص المختلط (jsdom) — C04 §2-د ج1-ج3+ج6', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('ج1 — الهوية: preserve — المعاينة ≡ النص الخام بالبت والمخزن لم يتغير', async () => {
    const RAW = 'مرحبا 123 你هو عربي'; // نص ج1 الحرفي: عربي + EN + CJK
    plant([{ text: RAW }]); // style بلا digitPolicy (الغياب ≡ preserve ≡ هوية)
    const { div, root } = renderWorkspace();
    await settle();
    const layer = div.querySelector<HTMLElement>('.text-layer')!;
    expect(layer).toBeTruthy();
    expect(layer.textContent).toBe(RAW); // textContent ≡ الخام بالبت
    // فحص وجود fontFamily غير فارغ (ج4/ج5 الحرفية مقررها الوحدة النقية —
    // jsdom CSSOM يطبّع الاقتباس فلا قفل حرفياً هنا)
    const ff = layer.style.fontFamily;
    expect(typeof ff === 'string' && ff.trim() !== '').toBe(true);
    // المخزن الخام لم يتغير بالبت
    expect(useStore.getState().textBlocks[0]!.text).toBe(RAW);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج2 — التحويل: arabic-indic — المعاينة تحوي ٤٢ لا 42 والمخزن خام بالبت', async () => {
    const RAW = 'السعر 42 دولاراً';
    plant([{ text: RAW, style: { ...DEFAULT_TEXT_STYLE, digitPolicy: 'arabic-indic' } }]);
    const { div, root } = renderWorkspace();
    await settle();
    const layer = div.querySelector<HTMLElement>('.text-layer')!;
    expect(layer.textContent).toContain('٤٢');
    expect(layer.textContent).not.toContain('42');
    expect(layer.textContent).toBe('السعر ٤٢ دولاراً');
    // المخزن ما زال الخام بالبت (42 لا ٤٢) — التحويل داخل قوس العرض فقط
    expect(useStore.getState().textBlocks[0]!.text).toBe(RAW);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج3 — التحويل: western — المعاينة تحوي 42 والمخزن يبقى ٤٢', async () => {
    const RAW = 'عدد ٤٢ صفحة';
    plant([{ text: RAW, style: { ...DEFAULT_TEXT_STYLE, digitPolicy: 'western' } }]);
    const { div, root } = renderWorkspace();
    await settle();
    const layer = div.querySelector<HTMLElement>('.text-layer')!;
    expect(layer.textContent).toContain('42');
    expect(layer.textContent).not.toContain('٤٢');
    expect(layer.textContent).toBe('عدد 42 صفحة');
    // المخزن يبقى ٤٢ بالبت
    expect(useStore.getState().textBlocks[0]!.text).toBe(RAW);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج6 — لا كتابة أبداً: تحرير عبر المحرر يرسل الخام في pageUpdateState (صفر ممرات للمحوَّل)', async () => {
    // زرع ج2 نفسه (C04 §2-د: ج6 بعد ج2) + تحديد الكتلة لفتح المحرر
    const RAW = 'السعر 42 دولاراً';
    const EDITED = 'السعر 43 دولاراً';
    const blocks = plant([{ text: RAW, style: { ...DEFAULT_TEXT_STYLE, digitPolicy: 'arabic-indic' } }]);
    useStore.setState({ selectedLayerId: blocks[0]!.layerId });
    const { div, root } = renderWorkspace();
    await settle();
    // تمهيد ج2: المعاينة محوّلة والمحرر يعرض الخام — قرار عدم C04 §2-ج #2
    // P16-E04 (C05 §3): الجانبية صارت عرضاً خاماً readonly (إنهاء المحرر الثاني —
    // S4-006 من الجذر) والمحرر الكاتب صار textarea الكانفسي المواربة (TextLayerEditable).
    expect(div.querySelector<HTMLElement>('.text-layer')!.textContent).toBe('السعر ٤٢ دولاراً');
    const side = div.querySelector<HTMLTextAreaElement>('.side-text')!;
    expect(side.value).toBe(RAW);
    expect(side.readOnly).toBe(true); // ليست قناة كتابة
    // تفعيل الجلسة داخل الكانفس: dblclick فوق الكتلة القائمة (stopPropagation —
    // لا تُنشأ طبقة جديدة: إغلاق فجوة التفورق A05-§7):
    const layer = div.querySelector<HTMLElement>('.text-layer')!;
    await act(async () => {
      layer.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: 150, clientY: 130 }));
    });
    await settle();
    expect(div.querySelectorAll('.text-layer').length).toBe(1); // لا طبقة متراكبة
    const ta = div.querySelector<HTMLTextAreaElement>('.text-layer textarea.edit-surface')!;
    expect(ta.value).toBe(RAW); // المسودة مزروعة من الخام
    // تحرير إنتاجي كامل: textarea الكانفسي → updateTextBlock → schedulePersist → pageUpdateState
    pageUpdateCalls.length = 0;
    const nativeSet = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
    await act(async () => {
      nativeSet?.call(ta, EDITED); // الضابط الأصلي للقيمة (بلا RTL — نمط dispatchEvent في app.test.tsx)
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      // P16-C04 (§3 · دبوس C07-§1-③): updateTextBlock صار يؤجل الحفظ تراجعياً
      // (schedulePersist — debounce 500ms) — الانتظار 600ms يغطي النافذة كاملة
      // (كان 30ms قبل لقطات S2R) — «كسر زمني فقط» وتوكيدات الجوهر كما هي بالبت.
      await new Promise((r) => setTimeout(r, 600));
    });
    // إغلاق الجلسة (Escape ⇒ endTextEdit + closeEditRun: ختم الجريان + تدفق فوري):
    await act(async () => {
      ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    await settle();
    // الكانفس يعرض المنتج المحوَّل (بعد إغلاق الجلسة — العرض من المتجر بسياسة الأرقام)
    // والمحرر عرض الأصل الخام طوال الجلسة (فصل الأدوار المعلن)
    expect(div.querySelector<HTMLElement>('.text-layer')!.textContent).toBe('السعر ٤٣ دولاراً');
    expect(ta.value).toBe(EDITED); // العنصر (المفصول بعد الإغلاق) يحمل آخر قيمة للمسودة
    // المخزن خام بالبت بعد التحرير
    expect(useStore.getState().textBlocks[0]!.text).toBe(EDITED);
    // الرقعة المرسلة تحمل النص الخام — صفر ممرات للمحوَّل خارج قوس العرض
    expect(pageUpdateCalls.length).toBeGreaterThan(0);
    const last = pageUpdateCalls[pageUpdateCalls.length - 1]!;
    const sent = (last.patch as { textBlocks: TextBlock[] }).textBlocks.find((b) => b.id === blocks[0]!.id)!;
    expect(sent.text).toBe(EDITED); // الخام بالبت في الرقعة (43 لا ٤٣)
    expect(JSON.stringify(last.patch)).toContain('"text":"السعر 43 دولاراً"');
    expect(JSON.stringify(last.patch)).not.toContain('٤٣'); // ناتج التحويل لا يظهر في أي موضع
    act(() => { root.unmount(); });
    div.remove();
  });
});
