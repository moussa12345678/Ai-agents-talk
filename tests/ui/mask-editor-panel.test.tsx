// @vitest-environment jsdom
// اختبار الواجهة (jsdom): محرّر الأقنعة — PHASE 16 (S5-006) · محرك P07 فوق
// IPC — بنمط tests/ui/review-list.test.tsx حرفياً في المحاكاة والزرع والعرض
// (createRoot/act + useStore.setState الجزئي على المتجر العالمي).
// ـــــــــ────────────────────────────────────────────────────────────────────
// التغطية (الحالات الدنيا للتكليف 2-c):
//  ج1) إنشاء: سطر «لا مستند» قبل الإنشاء، ثم maskCreate بالحمولة الصحيحة
//      {projectId, pageId, kind:'clean'} ⇒ اللوحة تظهر وmaskState+maskPreview
//      تُستدعيان بعدها.
//  ج2) رسمة فرشاة: قذف pointerdown/move/up على اللوحة ⇒ maskEdit بعملية
//      stroke/merge والنقاط مطابقة للإحداثيات المقذوفة (نقاط نسبية للوحة)،
//      ثم «تكرار آخر رسمة» يعيد نفس الحمولة حرفياً.
//  ج3) أداة المحو ⇒ edit.change === 'erase' (بلا combine).
//  ج4) أداة المستطيل عبر مسار الفأرة (mousedown/mousemove/mouseup — مسار
//      jsdom الاحتياطي الموثق في اللوحة): الصندوق {10,10,50,40}، وسحب صفري
//      الحجم يُشبَع إلى w=1/h=1 (الحد w>0/h>0).
//  ج5) نصف القطر: 9999 ⇒ مقصوص إلى 500؛ 250.7 ⇒ مقرّب إلى 251؛ 0.5 ⇒ 1 —
//      والحمولة دائماً عدد صحيح (حد P07).
//  ج6) المعاينة: بعد تحرير ناجح ⇒ صورة data:image/png;base64 + سطر البكسلات
//      المرسومة ورقم الإصدار.
//  ج7) الإصدارات: ردا maskState بإصدارين ⇒ الصفان معروضان.
//  ج8) أعضاء القناع الأربعة مفقودة من الجسر (الوجه Partial) ⇒ سطر noChannel
//      بلا رمي.
//  ج9) رفض maskEdit ⇒ خطأ inline برسالة الرفض حرفياً (والرسمة تبقى).
// ج10) تكافؤ i18n: كل مفاتيح editor.maskEditor.* في اللغتين ومترجمة فعلاً.
// ج11) دخان التركيب: زر mask-editor-toggle يقلب اللوحة داخل EditorWorkspace
//      وonClose يغلقها.
// ج12) لا صفحة مفتوحة ⇒ خطأ editor.cleanup.noPage ولا استدعاء إنشاء.
// ـــــ────────────────────────────────────────────────────────────────────────────
// ملاحظة أحداث الرسم: jsdom هنا تدعم PointerEvent فنقذف أحداث المؤشر مباشرة؛
// واللوحة تربط مساري pointer وmouse بنفس الدوال (توثيق داخل MaskEditorPanel)
// فنغطي المسارين: ج2/ج3 بالمؤشر، وج4 بالفأرة.
import { describe, expect, it, beforeAll, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MaskEditorPanel } from '@renderer/editor/MaskEditorPanel';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import { ar, en } from '@shared/i18n/index';
import type { MessageKey } from '@shared/i18n/index';
import type { ProjectMeta, Page } from '@shared/domain/types';
import type {
  MaskCreateRequest,
  MaskCreateResponse,
  MaskEditRequest,
  MaskEditResponse,
  MaskDocumentTargetRequest,
  MaskDocumentView,
  MaskPreviewResponse,
  MaskStateResponse,
  MaskVersionView,
} from '@shared/contracts/cleanupChannels';

// ── محاكاة كاملة لواجهة IPC (لا إلكترون هنا) — review-list.test.tsx:35-121
//    حرفياً + قنوات القناع الأربع تحت الاختبار موكات قابلة للعدّ والتحكم. ──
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

// ── عناصر maskState/maskPreview الحرفية (مساقط العقد — IPC-safe) ──
const DOC: MaskDocumentView = {
  id: 'md1', pageId: 'pg1', regionId: null, kind: 'clean',
  width: 1200, height: 1800, currentVersionId: 'mv2',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z',
};
const VER1: MaskVersionView = {
  id: 'mv1', documentId: 'md1', version: 1, paintedPx: 0, author: 'user',
  createdAt: '2026-01-01T00:00:00.000Z',
};
const VER2: MaskVersionView = {
  id: 'mv2', documentId: 'md1', version: 2, paintedPx: 1234, author: 'user',
  createdAt: '2026-01-02T00:00:00.000Z',
};

const maskCreateMock = vi.fn(
  async (_req: MaskCreateRequest): Promise<MaskCreateResponse> => ({ document: DOC, version: VER1 }),
);
const maskEditMock = vi.fn(
  async (_req: MaskEditRequest): Promise<MaskEditResponse> => ({ version: VER2 }),
);
const maskPreviewMock = vi.fn(
  async (_req: MaskDocumentTargetRequest): Promise<MaskPreviewResponse> => ({
    pngBase64: 'aGVsbG8=', version: 2, paintedPx: 1234, width: 1200, height: 1800, contentHash: 'sha-x',
  }),
);
const maskStateMock = vi.fn(
  async (_req: MaskDocumentTargetRequest): Promise<MaskStateResponse> => ({
    document: DOC, activeVersionId: 'mv2', regionLocked: null, versionCount: 2, versions: [VER2, VER1],
  }),
);

const zenithMock: Record<string, unknown> = {
  appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
  settingsGet: async () => settings,
  settingsSet: async (patch: Record<string, unknown>) => ({ ...settings, ...patch }),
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
  pageUpdateState: async () => {},
  textImport: async () => ({ applied: 0 }),
  effectsValidate: async () => ({ ok: true, errors: [] }),
  historyPush: async () => {},
  historyList: async () => [],
  historyApply: async () => {},
  providersList: async () => [],
  providerUpsert: async (c: Record<string, unknown>) => c,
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
  // PHASE 16: قنوات القناع الأربع تحت الاختبار — موكات قابلة للعدّ والتحكم
  maskCreate: maskCreateMock,
  maskEdit: maskEditMock,
  maskPreview: maskPreviewMock,
  maskState: maskStateMock,
  on: () => () => {},
};

;(globalThis as Record<string, unknown>).window = globalThis;
;(globalThis as Record<string, unknown>).zenith = zenithMock;

// React 19 act
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط review-list.test.tsx:127-136: setState الجزئي على المتجر العالمي) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع القناع', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
const PAGE: Page = { id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported' };

function plant(): void {
  useStore.setState({
    currentProject: PROJECT, pages: [PAGE], currentPageId: 'pg1',
    layers: [], textBlocks: [], regions: [], masks: [],
    selectedLayerId: null, zoom: 1, tab: 'editor', locale: 'ar',
  });
}

function renderPanel(): { div: HTMLDivElement; root: ReturnType<typeof createRoot> } {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => {
    root.render(React.createElement(MaskEditorPanel));
  });
  return { div, root };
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

async function settle(ms = 30): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

// ── ضابط القيمة الأصلي (بلا RTL — نمط find-replace.test.tsx:133-143) ──
function setInput(el: HTMLInputElement, value: string): void {
  const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  nativeSet?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function setSelect(el: HTMLSelectElement, value: string): void {
  const nativeSet = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  nativeSet?.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** قذف حدث مؤشر/فأرة على عنصر — الإحداثيات clientX/Y كما في المتصفح */
function fire(el: Element, type: string, x: number, y: number): void {
  const init = { bubbles: true, clientX: x, clientY: y };
  if (typeof PointerEvent === 'function') {
    el.dispatchEvent(new PointerEvent(type, init));
  } else {
    // بيئات بلا PointerEvent: MouseEvent بنوع الحدث نفسه يكفي React (مطابقة
    // المستمع بالنوع) — واللوحة تربط مسار الفأرة أيضاً فالتغطية قائمة.
    el.dispatchEvent(new MouseEvent(type, init));
  }
}

/** إنشاء مستند داخل اللوحة (خطوة مشتركة بين عدة اختبارات) */
async function createDocument(div: HTMLDivElement): Promise<void> {
  act(() => {
    div.querySelector<HTMLButtonElement>('[data-testid="mask-create"]')!.click();
  });
  await settle();
}

/** رسمة مسار حر (down/move×2/up) بأحداث المؤشر */
function dragBrush(div: HTMLDivElement, type: 'pointer' | 'mouse' = 'pointer'): void {
  const pad = div.querySelector<HTMLElement>('[data-testid="mask-pad"]')!;
  const down = type === 'pointer' ? 'pointerdown' : 'mousedown';
  const move = type === 'pointer' ? 'pointermove' : 'mousemove';
  const up = type === 'pointer' ? 'pointerup' : 'mouseup';
  act(() => {
    fire(pad, down, 10, 12);
    fire(pad, move, 20, 22);
    fire(pad, move, 30, 30);
    fire(pad, up, 30, 30);
  });
}

describe('محرّر الأقنعة (jsdom) — PHASE 16 · S5-006', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('ج1 — إنشاء: «لا مستند» قبل الإنشاء ثم maskCreate بالحمولة الصحيحة وmaskState+maskPreview بعدها', async () => {
    plant();
    maskCreateMock.mockClear();
    maskStateMock.mockClear();
    maskPreviewMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    // قبل الإنشاء: سطر noDocument ولا لوحة رسم بعد
    const noDoc = div.querySelector<HTMLElement>('[data-testid="mask-no-document"]');
    expect(noDoc).toBeTruthy();
    expect(noDoc!.textContent).toContain('لا مستند — أنشئ واحداً للبدء'); // editor.maskEditor.noDocument (ar)
    expect(div.querySelector('[data-testid="mask-pad"]')).toBeNull();
    // الصنف الافتراضي clean — والاستدعاء بالعقد حرفياً
    expect(div.querySelector<HTMLSelectElement>('[data-testid="mask-kind-select"]')!.value).toBe('clean');
    await createDocument(div);
    expect(maskCreateMock).toHaveBeenCalledTimes(1);
    expect(maskCreateMock.mock.calls[0]![0]).toEqual({ projectId: 'p1', pageId: 'pg1', kind: 'clean' });
    // الحالة والمعاينة تُحمّلان بعد الإنشاء
    expect(maskStateMock).toHaveBeenCalledTimes(1);
    expect(maskStateMock.mock.calls[0]![0]).toEqual({ projectId: 'p1', documentId: 'md1' });
    expect(maskPreviewMock).toHaveBeenCalledTimes(1);
    // اللوحة ظاهرة الآن ولا سطر noDocument
    expect(div.querySelector('[data-testid="mask-pad"]')).toBeTruthy();
    expect(div.querySelector('[data-testid="mask-no-document"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج2 — رسمة فرشاة عبر أحداث المؤشر ⇒ maskEdit بعملية stroke/merge والنقاط مطابقة، ثم «تكرار» يعيد نفسها', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    await createDocument(div);
    maskEditMock.mockClear();
    dragBrush(div); // pointerdown(10,12) → move(20,22) → move(30,30) → up
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    expect(maskEditMock).toHaveBeenCalledTimes(1);
    const req = maskEditMock.mock.calls[0]![0];
    expect(req.projectId).toBe('p1');
    expect(req.documentId).toBe('md1');
    expect(req.opts).toBeUndefined();
    expect(req.edit.change).toBe('stroke');
    if (req.edit.change !== 'stroke') throw new Error('stroke متوقعة');
    expect(req.edit.params.combine).toBe('merge');
    expect(req.edit.params.strokes.length).toBe(1);
    const s = req.edit.params.strokes[0]!;
    expect(s.tool).toBe('brush');
    expect(s.radius).toBe(8); // الافتراضي
    // الإحداثيات نسبية إلى مستطيل اللوحة (jsdom: أصفار) ومقربة لأعداد صحيحة
    expect(s.points.length).toBeGreaterThanOrEqual(2);
    expect(s.points).toEqual([{ x: 10, y: 12 }, { x: 20, y: 22 }, { x: 30, y: 30 }]);
    // بعد النجاح: اللوحة صُفّرت وزر التطبيق معطّل حتى رسمة جديدة
    expect(div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.disabled).toBe(true);
    // «تكرار آخر رسمة» ⇒ نفس الحمولة حرفياً
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="repeat-stroke"]')!.click();
    });
    await settle();
    expect(maskEditMock).toHaveBeenCalledTimes(2);
    expect(maskEditMock.mock.calls[1]![0].edit).toEqual(req.edit);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج3 — أداة المحو ⇒ edit.change === "erase" بلا combine', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    await createDocument(div);
    setSelect(div.querySelector<HTMLSelectElement>('[data-testid="mask-tool-select"]')!, 'eraser');
    maskEditMock.mockClear();
    dragBrush(div);
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    expect(maskEditMock).toHaveBeenCalledTimes(1);
    const req = maskEditMock.mock.calls[0]![0];
    expect(req.edit.change).toBe('erase');
    if (req.edit.change !== 'erase') throw new Error('erase متوقعة');
    expect('combine' in req.edit.params).toBe(false);
    const s = req.edit.params.strokes[0]!;
    expect(s.tool).toBe('eraser');
    expect(s.radius).toBe(8);
    expect(s.points.length).toBeGreaterThanOrEqual(2);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج4 — مستطيل عبر مسار الفأرة: صندوق {10,10,50,40}، والسحب الصفري يُشبَع إلى 1×1', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    await createDocument(div);
    setSelect(div.querySelector<HTMLSelectElement>('[data-testid="mask-tool-select"]')!, 'rect');
    maskEditMock.mockClear();
    // مسار الفأرة (الاحتياطي الموثق) — down(10,10) → move(60,50) → up
    const pad = div.querySelector<HTMLElement>('[data-testid="mask-pad"]')!;
    act(() => {
      fire(pad, 'mousedown', 10, 10);
      fire(pad, 'mousemove', 60, 50);
      fire(pad, 'mouseup', 60, 50);
    });
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    expect(maskEditMock).toHaveBeenCalledTimes(1);
    const req1 = maskEditMock.mock.calls[0]![0];
    expect(req1.edit.change).toBe('stroke');
    if (req1.edit.change !== 'stroke') throw new Error('stroke متوقعة');
    const s1 = req1.edit.params.strokes[0]!;
    expect(s1.tool).toBe('rect');
    expect(s1.points).toEqual([]); // أداة الصندوق: بلا نقاط مسار
    expect(s1.box).toEqual({ x: 10, y: 10, w: 50, h: 40 });
    // سحب صفري الحجم ⇒ الحد الأدنى w=1/h=1 (w>0/h>0 في العقد)
    act(() => {
      fire(pad, 'mousedown', 30, 40);
      fire(pad, 'mouseup', 30, 40);
    });
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    expect(maskEditMock).toHaveBeenCalledTimes(2);
    const req2 = maskEditMock.mock.calls[1]![0];
    expect(req2.edit.change).toBe('stroke');
    if (req2.edit.change !== 'stroke') throw new Error('stroke متوقعة');
    const s2 = req2.edit.params.strokes[0]!;
    expect(s2.box).toEqual({ x: 30, y: 40, w: 1, h: 1 });
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج5 — نصف القطر: 9999 ⇒ 500، و250.7 ⇒ 251 (Math.round)، و0.5 ⇒ 1 — دائماً عدد صحيح', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    await createDocument(div);
    maskEditMock.mockClear();
    const radiusInput = div.querySelector<HTMLInputElement>('[data-testid="radius-input"]')!;
    // (أ) تجاوز السقف ⇒ 500
    setInput(radiusInput, '9999');
    dragBrush(div);
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    // (ب) كسر ⇒ تقريب Math.round
    setInput(radiusInput, '250.7');
    dragBrush(div);
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    // (ج) كسر تحت 0.5 يقرّب إلى 1 (الحد الأدنى)
    setInput(radiusInput, '0.5');
    dragBrush(div);
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    expect(maskEditMock).toHaveBeenCalledTimes(3);
    const radii = maskEditMock.mock.calls.map((c) => {
      const edit = c[0].edit;
      if (edit.change !== 'stroke') throw new Error('stroke متوقعة');
      return edit.params.strokes[0]!.radius;
    });
    expect(radii[0]).toBe(500);
    expect(radii[1]).toBe(251);
    expect(radii[2]).toBe(1);
    for (const r of radii) expect(Number.isInteger(r)).toBe(true); // حد P07: صحيح حصراً
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج6 — المعاينة: بعد تحرير ناجح ⇒ صورة base64 وسطر البكسلات المرسومة ورقم الإصدار', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    await createDocument(div);
    dragBrush(div);
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    // المعاينة حُمّلت بعد التحرير (maskPreview داخل إعادة التحميل)
    const img = div.querySelector<HTMLImageElement>('[data-testid="mask-preview-img"]');
    expect(img).toBeTruthy();
    expect(img!.src.startsWith('data:image/png;base64,')).toBe(true);
    const stats = div.querySelector<HTMLElement>('[data-testid="mask-preview-stats"]');
    expect(stats).toBeTruthy();
    expect(stats!.textContent).toContain('1234');
    expect(stats!.textContent).toContain('بكسلات مرسومة'); // editor.maskEditor.paintedPx (ar)
    expect(stats!.textContent).toContain('v2');
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج7 — الإصدارات: ردا maskState بإصدارين ⇒ الصفان معروضان بالرقم والفاعل والبكسلات', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    await createDocument(div);
    const rows = div.querySelectorAll('[data-testid="mask-version-item"]');
    expect(rows.length).toBe(2);
    expect(div.textContent).toContain('v2'); // الأحدث أولاً كما أعادها الموك
    expect(div.textContent).toContain('v1');
    expect(div.textContent).toContain('user'); // الفاعل
    expect(div.textContent).toContain('1234'); // paintedPx للإصدار 2
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج8 — أعضاء القناع الأربعة مفقودة من الجسر (الوجه Partial) ⇒ سطر noChannel بلا رمي', async () => {
    plant();
    maskCreateMock.mockClear();
    const saved: Record<string, unknown> = {
      maskCreate: zenithMock.maskCreate,
      maskEdit: zenithMock.maskEdit,
      maskPreview: zenithMock.maskPreview,
      maskState: zenithMock.maskState,
    };
    let div: HTMLDivElement | null = null;
    let root: ReturnType<typeof createRoot> | null = null;
    try {
      // موك jsdom بلا الأعضاء — الحارس Partial يجب ألا يرمي (نمط FindReplacePanel)
      zenithMock.maskCreate = undefined;
      zenithMock.maskEdit = undefined;
      zenithMock.maskPreview = undefined;
      zenithMock.maskState = undefined;
      ({ div, root } = renderPanel());
      const host = div; // تثبيت النوع قبل المغلاق (act callback) — نمط review-list ج3
      await settle();
      act(() => {
        host.querySelector<HTMLButtonElement>('[data-testid="mask-create"]')!.click();
      });
      await settle();
      const errLine = div.querySelector<HTMLElement>('[data-testid="mask-editor-error"]');
      expect(errLine).toBeTruthy();
      expect(errLine!.textContent).toContain('القناة غير متاحة'); // editor.maskEditor.noChannel (ar)
      // لا استدعاء ولا مستند
      expect(maskCreateMock).not.toHaveBeenCalled();
      expect(div.querySelector('[data-testid="mask-pad"]')).toBeNull();
    } finally {
      const r = root; // تثبيت للنوع داخل مغلاق finally (let قابل لإعادة الإسناد)
      if (r) act(() => { r.unmount(); });
      div?.remove();
      Object.assign(zenithMock, saved); // استرجاع الأعضاء لبقية الاختبارات
    }
  });

  it('ج9 — رفض maskEdit ⇒ خطأ inline برسالة الرفض حرفياً والرسمة تبقى (لا نجاح زائف)', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    await createDocument(div);
    dragBrush(div);
    maskEditMock.mockRejectedValueOnce(new Error('رفض المحرك: القناع مقفل'));
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.click();
    });
    await settle();
    const errLine = div.querySelector<HTMLElement>('[data-testid="mask-editor-error"]');
    expect(errLine).toBeTruthy();
    expect(errLine!.textContent).toContain('رفض المحرك: القناع مقفل'); // حرفياً كما رُفض
    // الفشل لا يصفّر اللوحة — الرسمة باقية وزر التطبيق متاح للإعادة
    expect(div.querySelector<HTMLButtonElement>('[data-testid="apply-stroke"]')!.disabled).toBe(false);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج10 — تكافؤ i18n: كل مفاتيح editor.maskEditor.* موجودة في اللغتين ومترجمة فعلاً', () => {
    const keys = Object.keys(ar).filter((k) => k.startsWith('editor.maskEditor.'));
    expect(keys.length).toBeGreaterThanOrEqual(19); // 19 مفتاحاً مجمداً لهذه اللوحة
    for (const k of keys) {
      const key = k as MessageKey;
      expect(ar[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
      expect(ar[key]).not.toBe(en[key]); // قيم مترجمة فعلاً لا منسوخة
    }
  });

  it('ج11 — دخان التركيب: زر mask-editor-toggle يقلب اللوحة داخل EditorWorkspace وonClose يغلقها', async () => {
    plant();
    const { div, root } = renderWorkspace();
    await settle();
    // الزر في الشريط بتسمية i18n، واللوحة غير موجودة قبل التبديل
    const toggle = div.querySelector<HTMLButtonElement>('[data-testid="mask-editor-toggle"]');
    expect(toggle).toBeTruthy();
    expect(toggle!.textContent).toBe('تحرير القناع'); // editor.maskEditor.toggle (ar)
    expect(div.querySelector('[data-testid="mask-editor-panel"]')).toBeNull();
    // التبديل ⇒ اللوحة تركب تحت الشريط مباشرة بحالة «لا مستند»
    act(() => {
      toggle!.click();
    });
    await settle();
    const panel = div.querySelector<HTMLElement>('[data-testid="mask-editor-panel"]');
    expect(panel).toBeTruthy();
    expect(panel!.textContent).toContain('محرّر القناع'); // editor.maskEditor.title (ar)
    expect(panel!.querySelector('[data-testid="mask-no-document"]')).toBeTruthy();
    // زر الإغلاق (onClose) ⇒ تختفي
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="mask-editor-close"]')!.click();
    });
    await settle();
    expect(div.querySelector('[data-testid="mask-editor-panel"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج12 — لا صفحة مفتوحة ⇒ خطأ editor.cleanup.noPage ولا استدعاء إنشاء', async () => {
    plant();
    useStore.setState({ currentPageId: null });
    maskCreateMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="mask-create"]')!.click();
    });
    await settle();
    const errLine = div.querySelector<HTMLElement>('[data-testid="mask-editor-error"]');
    expect(errLine).toBeTruthy();
    expect(errLine!.textContent).toContain('افتح صفحة أولاً'); // editor.cleanup.noPage (ar)
    expect(maskCreateMock).not.toHaveBeenCalled();
    act(() => { root.unmount(); });
    div.remove();
  });
});
