// @vitest-environment jsdom
// اختبار الواجهة (jsdom): لوحة البحث والاستبدال — P18-R3 (D6 «واجهة
// find-replace» · NEW-15-B06-03) — بنمط tests/ui/app.test.tsx
// وtests/ui/fx-bridge.test.tsx حرفياً في المحاكاة والزرع والعرض
// (createRoot/act + useStore.setState الجزئي على المتجر العالمي).
// ـــــــــ══ــــ══ــــــــ══ــــــــ══────────────────────────────────────
// التغطية (الحالات الدنيا للتكليف):
//  1) يُرندر بالعربية — نصوص i18n حية تظهر.
//  2) «تطبيق» ⇒ textFindReplace استُدعي بالحمولة الصحيحة (projectId/pageId/
//     find/replace/options) والنتيجة ظهرت سطراً — وصفر كتابة متجر.
//  3) find فارغ ⇒ الزر معطّل ولا استدعاء.
//  4) batch-format: ملء fontSize فقط ⇒ textBatchFormat استُدي برقعة فيها
//     fontSize وحدها (24 رقماً) والحقول الفارغة لم تدخل.
//  5) رد فيه errors ⇒ تُعرض inline بأسلوب i18n.
//  6) دخان التركيب: زر canvas-toolbar يقلب اللوحة داخل EditorWorkspace
//     وonClose يغلقها (جراحة ≤12 سطراً — لا شيء آخر).
import { describe, expect, it, beforeAll, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { FindReplacePanel } from '@renderer/editor/FindReplacePanel';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import type { ProjectMeta, Page } from '@shared/domain/types';
import type { FindReplaceRequest, BatchFormatRequest } from '@shared/contracts/ipc';

// ── محاكاة كاملة لواجهة IPC (لا إلكترون هنا) — fx-bridge.test.tsx:34-127
// حرفياً + العضوين تحت الاختبار (textFindReplace/textBatchFormat) موكات
// قابلة للعدّ والتحكم + التقاط pageUpdateCalls لج «صفر كتابة متجر» (ج6). ──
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
const pageUpdateCalls: { pageId: unknown; patch: unknown }[] = [];

const textFindReplaceMock = vi.fn(
  async (_req: FindReplaceRequest): Promise<{ applied: number; matches: number; errors: string[] }> =>
    ({ applied: 2, matches: 5, errors: [] }),
);
const textBatchFormatMock = vi.fn(
  async (_req: BatchFormatRequest): Promise<{ applied: number }> => ({ applied: 3 }),
);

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
  effectsValidate: async () => ({ ok: true, errors: [] }),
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
  // P18-R3: القناتان تحت الاختبار — موكات قابلة للعدّ والتحكم
  textFindReplace: textFindReplaceMock,
  textBatchFormat: textBatchFormatMock,
  on: () => () => {},
};

// React 19 act
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط mixed-preview.test.tsx:82-105: setState الجزئي على المتجر العالمي) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع البحث', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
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
    root.render(React.createElement(FindReplacePanel));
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

// ── الضابط الأصلي للقيمة (بلا RTL — نمط mixed-preview.test.tsx:203-206) ──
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

describe('لوحة البحث والاستبدال (jsdom) — P18-R3 · D6', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('ج1 — يُرندر بالعربية: نصوص i18n حية تظهر (القسمان + الأزرار)', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    // القسم الأول: العنوان والملصقات وخيارات الحقل
    expect(div.textContent).toContain('بحث واستبدال'); // title
    expect(div.textContent).toContain('البحث عن'); // find
    expect(div.textContent).toContain('استبدال بـ'); // replace
    expect(div.textContent).toContain('تعبير نمطي (Regex)'); // regex
    expect(div.textContent).toContain('مطابقة حالة الأحرف'); // caseSensitive
    expect(div.textContent).toContain('كلمة كاملة'); // wholeWord
    expect(div.textContent).toContain('الحقل'); // field
    expect(div.textContent).toContain('العربية'); // fieldArabic (الخيار الافتراضي)
    // القسم الثاني: تنسيق جماعي
    expect(div.textContent).toContain('تنسيق جماعي'); // batchTitle
    expect(div.textContent).toContain('الحجم'); // fontSize
    expect(div.textContent).toContain('الخط'); // fontFamily
    expect(div.textContent).toContain('المحاذاة'); // align
    expect(div.textContent).toContain('الاتجاه'); // direction
    // الزران
    expect(div.textContent).toContain('تطبيق'); // apply
    expect(div.textContent).toContain('تطبيق على الكل'); // applyBatch
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج2 — «تطبيق» ⇒ textFindReplace بالحمولة الصحيحة والنتيجة ظهرت — وصفر كتابة متجر', async () => {
    plant();
    pageUpdateCalls.length = 0;
    const { div, root } = renderPanel();
    await settle();
    // ملء الحقلين + تفعيل regex + اختيار field=source
    setInput(div.querySelector<HTMLInputElement>('[data-testid="fr-find"]')!, 'مرحبا');
    setInput(div.querySelector<HTMLInputElement>('[data-testid="fr-replace"]')!, 'أهلاً');
    await settle();
    act(() => {
      div.querySelector<HTMLInputElement>('[data-testid="fr-regex"]')!.click();
    });
    await settle();
    setSelect(div.querySelector<HTMLSelectElement>('[data-testid="fr-field"]')!, 'source');
    await settle();
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="fr-apply"]')!.click();
    });
    await settle();
    // الحمولة الصحيحة (العقد حرفياً)
    expect(textFindReplaceMock).toHaveBeenCalledTimes(1);
    expect(textFindReplaceMock.mock.calls[0]![0]).toEqual({
      projectId: 'p1',
      pageId: 'pg1',
      find: 'مرحبا',
      replace: 'أهلاً',
      options: { regex: true, caseSensitive: false, wholeWord: false, field: 'source' },
    });
    // النتيجة ظهرت سطراً (الرد الافتراضي: applied 2 / matches 5)
    const line = div.querySelector<HTMLElement>('[data-testid="fr-result"]');
    expect(line).toBeTruthy();
    expect(line!.textContent).toContain('النتيجة (مطبَّق / مطابق)');
    expect(line!.textContent).toContain('2 / 5');
    // لا أخطاء ⇒ لا سطر أخطاء
    expect(div.querySelector('[data-testid="fr-errors"]')).toBeNull();
    // اللوحة للقراءة فقط: صفر كتابة متجر عبر القناة كلها
    expect(pageUpdateCalls.length).toBe(0);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج3 — find فارغ ⇒ الزر معطّل ولا استدعاء (حارس الزر + حارس الفعل)', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    const btn = div.querySelector<HTMLButtonElement>('[data-testid="fr-apply"]')!;
    expect(btn.disabled).toBe(true); // find فارغ ⇒ معطّل
    act(() => {
      btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); // حتى مع قذف يدوي
    });
    await settle();
    expect(textFindReplaceMock).not.toHaveBeenCalled();
    // ولا زر batch برقعة فارغة
    expect(div.querySelector<HTMLButtonElement>('[data-testid="fr-apply-batch"]')!.disabled).toBe(true);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج4 — batch-format: ملء fontSize فقط ⇒ رقعة فيها fontSize وحدها (24 رقماً) والفارغ لم يدخل', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    setInput(div.querySelector<HTMLInputElement>('[data-testid="fr-size"]')!, '24');
    await settle();
    // fontFamily/align/direction فُرِغت كلها — الرقعة فيها fontSize فقط
    const btn = div.querySelector<HTMLButtonElement>('[data-testid="fr-apply-batch"]')!;
    expect(btn.disabled).toBe(false);
    act(() => {
      btn.click();
    });
    await settle();
    expect(textBatchFormatMock).toHaveBeenCalledTimes(1);
    expect(textBatchFormatMock.mock.calls[0]![0]).toEqual({
      projectId: 'p1',
      pageId: 'pg1',
      patch: { fontSize: 24 }, // الحقول الفارغة لم تدخل الرقعة إطلاقاً
    });
    // applied ظهر سطراً
    const line = div.querySelector<HTMLElement>('[data-testid="fr-batch-result"]');
    expect(line).toBeTruthy();
    expect(line!.textContent).toContain('عدد الكتل المحدَّثة');
    expect(line!.textContent).toContain('3');
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج5 — رد فيه errors ⇒ تُعرض inline بالفاصل «·» بأسلوب i18n', async () => {
    plant();
    textFindReplaceMock.mockResolvedValueOnce({ applied: 1, matches: 3, errors: ['كتلة مقفلة', 'نمط غير صالح'] });
    const { div, root } = renderPanel();
    await settle();
    setInput(div.querySelector<HTMLInputElement>('[data-testid="fr-find"]')!, 'نص');
    await settle();
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="fr-apply"]')!.click();
    });
    await settle();
    const errLine = div.querySelector<HTMLElement>('[data-testid="fr-errors"]');
    expect(errLine).toBeTruthy();
    expect(errLine!.textContent).toContain('أخطاء'); // editor.findReplace.errors
    expect(errLine!.textContent).toContain('كتلة مقفلة');
    expect(errLine!.textContent).toContain('نمط غير صالح');
    expect(errLine!.textContent).toContain('·'); // الفاصل
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج6 — دخان التركيب: زر canvas-toolbar يقلب اللوحة داخل EditorWorkspace وonClose يغلقها', async () => {
    plant();
    const { div, root } = renderWorkspace();
    await settle();
    // الزر في الشريط بتسمية i18n، واللوحة غير موجودة قبل التبديل
    const toggle = div.querySelector<HTMLButtonElement>('[data-testid="find-replace-toggle"]');
    expect(toggle).toBeTruthy();
    expect(toggle!.textContent).toBe('بحث واستبدال'); // editor.findReplace.toggle (ar)
    expect(div.querySelector('[data-testid="find-replace-panel"]')).toBeNull();
    // التبديل ⇒ اللوحة تركب تحت الشريط مباشرة
    act(() => {
      toggle!.click();
    });
    await settle();
    const panel = div.querySelector<HTMLElement>('[data-testid="find-replace-panel"]');
    expect(panel).toBeTruthy();
    expect(panel!.textContent).toContain('تنسيق جماعي');
    // زر الإغلاق (onClose) ⇒ تختفي
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="find-replace-close"]')!.click();
    });
    await settle();
    expect(div.querySelector('[data-testid="find-replace-panel"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });
});
