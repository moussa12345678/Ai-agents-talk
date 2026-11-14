// @vitest-environment jsdom
// اختبار الواجهة (jsdom): لوحة مراجعة التنظيف — PHASE 16 (S5-006 · rows 17/18
// · FR-T5-011/014) — بنمط tests/ui/review-list.test.tsx وtests/ui/find-replace.test.tsx
// حرفياً في المحاكاة والزرع والعرض (createRoot/act + useStore.setState الجزئي
// على المتجر العالمي).
// ـــــ────────────────────────────────────────────────────────────────────────────
// التغطية (الحالات الدنيا للتكليف):
//  1) قائمة المصنوعات بشارات الحالة الخام بعد التحميل؛ نقر صف ⇒ تحميل المرشّح
//     بالحمولة الصحيحة وصورة «بعد» بمصدر data: (وصورة «قبل» من file:// الأصل —
//     تحكيم 16-1).
//  2) أوضاع المقارنة الثلاثة (تحكيم 16-8): جنباً إلى جنب صورتان معاً؛ منزلق
//     range + صورتان؛ فرق ⇒ كانفس + سطر الانحدار الرشيق (jsdom بلا حزمة canvas
//     ⇒ getContext يعيد null — لا رمي أبداً).
//  3) قبول: اختيار مصنوع + قضية + سبب ⇒ cleanupReview مرة واحدة بالحمولة
//     الحرفية، وعند الحل ⇒ تحديث حالة الصفحة (استدعاء ثانٍ) ومسح حالة الاختيار.
//  4) رفض: كذلك بdecision REJECTED وسبب فارغ ⇒ reason: null.
//  5) إرسال: الحمولة الصحيحة (المنطقة من المتجر؛ إزالة نص بلا مستند قناع سائغة)
//     والنجاح يختار المصنوع الجديد تلقائياً؛ والفشل ⇒ سطر خطأ inline.
//  6) حالة الفراغ: لا مصنوعات ⇒ سطر empty بأسلوب i18n.
//  7) noChannel: أعضاء مفقودون من الجسر (الوجه Partial) ⇒ أسطر inline بلا رمي.
//  8) تكافؤ i18n: كل مفاتيح editor.cleanup.* وeditor.maskEditor.* في اللغتين
//     (تحكيم 16-9 — المفتاح الغائب أو المنسوخ = فشل).
//  9) دخان التركيب: زر cleanup-toggle يقلب اللوحة داخل EditorWorkspace
//     وonClose يغلقها (مرآة ج6 في find-replace.test.tsx).
// 10) لا صفحة حالية ⇒ سطر noPage ولا استدعاء جسر.
// 11) صورة العمل: إعادة البناء بالحمولة الصحيحة + عرض data: والعدد؛ والرفض
//     المصنَّف ⇒ سطر code:detail inline.
// ـــــــــ────────────────────────────────────────────────────────────────────
import { describe, expect, it, beforeAll, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { CleanupReviewPanel } from '@renderer/editor/CleanupReviewPanel';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import { ar, en } from '@shared/i18n/index';
import type { ProjectMeta, Page, TextRegion } from '@shared/domain/types';
import type {
  CleanupCandidateImageResponse,
  CleanupPageStateResponse,
  CleanupReviewResponse,
  CleanupRunResponse,
  CleanupWorkingImageResponse,
} from '@shared/contracts/cleanupChannels';

// ── محاكاة كاملة لواجهة IPC (لا إلكترون هنا) — review-list.test.tsx:35-121
// حرفياً + الأعضاء الخمسة تحت الاختبار (عائلة التنظيف) موكات قابلة للعدّ
// والتحكم. (بلا any — قيد 0 تحذيرات eslint لهذا الملف.) ──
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

// ── بيانات عائلة التنظيف (مساقط العقود حرفياً — cleanupChannels.ts §7) ──
const PAGE_STATE: CleanupPageStateResponse = {
  jobs: [
    {
      id: 'job1', scope: 'region', regionIds: ['r1'], intent: 'text-removal',
      method: 'traditional', status: 'CANDIDATE', providerId: null, costUsd: null,
      error: null, createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-01-01T09:01:00Z',
    },
  ],
  artifacts: [
    {
      id: 'art1', jobId: 'job1', pageId: 'pg1', regionId: 'r1', role: 'clean',
      status: 'CANDIDATE', width: 1200, height: 1800, sha256: 'aa',
      createdAt: '2026-01-01T09:01:00Z', acceptedAt: null, supersededBy: null,
    },
    {
      id: 'art2', jobId: 'job1', pageId: 'pg1', regionId: 'r1', role: 'clean',
      status: 'REVIEW_REQUIRED', width: 1200, height: 1800, sha256: 'ab',
      createdAt: '2026-01-02T09:01:00Z', acceptedAt: null, supersededBy: null,
    },
  ],
  reviewsByArtifact: {
    art2: [
      {
        id: 'rev1', artifactId: 'art2', decision: 'REJECTED', reviewer: 'agent',
        reason: 'بقايا نص في الفقاعة', issues: [], reviewedAt: '2026-01-02T10:00:00Z',
      },
    ],
  },
};

// بعد الإرسال الناجح: المصنوع الجديد art3 في القائمة المحدَّثة
const PAGE_STATE_3: CleanupPageStateResponse = {
  jobs: PAGE_STATE.jobs,
  artifacts: [
    ...PAGE_STATE.artifacts,
    {
      id: 'art3', jobId: 'job2', pageId: 'pg1', regionId: 'r1', role: 'clean',
      status: 'CANDIDATE', width: 1200, height: 1800, sha256: 'ac',
      createdAt: '2026-01-03T09:01:00Z', acceptedAt: null, supersededBy: null,
    },
  ],
  reviewsByArtifact: {},
};

const CANDIDATE: CleanupCandidateImageResponse = { pngBase64: 'aWNvbg==', width: 1200, height: 1800, sha256: 'aa' };
const RUN_OK: CleanupRunResponse = {
  jobId: 'job2', status: 'CANDIDATE', intent: 'text-removal', method: 'traditional',
  artifactId: 'art3', error: null, affectedPx: 4200,
};
const REVIEW_OK: CleanupReviewResponse = {
  review: {
    id: 'rev9', artifactId: 'art1', decision: 'ACCEPTED', reviewer: 'user',
    reason: null, issues: [], reviewedAt: '2026-01-03T00:00:00Z',
  },
  artifactStatus: 'ACCEPTED',
  jobStatus: 'ACCEPTED',
};
const WORKING_OK: CleanupWorkingImageResponse = {
  ok: true, pageId: 'pg1', width: 1200, height: 1800, mergedArtifacts: 1, pngBase64: 'd29yaw==',
};
const WORKING_REFUSAL: CleanupWorkingImageResponse = {
  ok: false, code: 'NO_LIVE_ARTIFACTS', detail: 'لا مصنوعات مقبولة حيّة',
};

const cleanupPageStateMock = vi.fn(
  async (_req: { projectId: string; pageId: string }): Promise<CleanupPageStateResponse> => PAGE_STATE,
);
const cleanupCandidateImageMock = vi.fn(
  async (_req: { projectId: string; pageId: string; artifactId: string }): Promise<CleanupCandidateImageResponse> =>
    CANDIDATE,
);
const cleanupReviewMock = vi.fn(
  async (_req: unknown): Promise<CleanupReviewResponse> => REVIEW_OK,
);
const cleanupRunMock = vi.fn(
  async (_req: unknown): Promise<CleanupRunResponse> => RUN_OK,
);
const cleanupWorkingImageMock = vi.fn(
  async (_req: { projectId: string; pageId: string; rebuild?: boolean }): Promise<CleanupWorkingImageResponse> =>
    WORKING_OK,
);

;(globalThis as unknown as Record<string, unknown>).window = globalThis;
;(globalThis as unknown as Record<string, unknown>).zenith = {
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
  providerUpsert: async (c: unknown) => c,
  providerDelete: async () => {},
  providerSetKey: async () => ({ hasKey: true }),
  providerTest: async () => ({ ok: true, message: '' }),
  usageList: async () => [],
  pipelineRun: async () => ({}),
  pipelineControl: async () => ({}),
  jobsList: async () => [],
  jobsEvents: async () => [],
  agentCommand: async () => ({ parsed: { intent: 'unknown', scope: 'page', params: {} } }),
  agentControl: async () => ({}),
  agentState: async () => ({}),
  exportRun: async () => ({}),
  // PHASE 16: القنوات الخمس تحت الاختبار — موكات قابلة للعدّ والتحكم
  cleanupPageState: cleanupPageStateMock,
  cleanupCandidateImage: cleanupCandidateImageMock,
  cleanupReview: cleanupReviewMock,
  cleanupRun: cleanupRunMock,
  cleanupWorkingImage: cleanupWorkingImageMock,
  on: () => () => {},
};

// React 19 act
;(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط find-replace.test.tsx:95-104: setState الجزئي على المتجر العالمي) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع التنظيف', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
const PAGE: Page = { id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported' };
const REGION: TextRegion = {
  id: 'r1', pageId: 'pg1', type: 'dialogue', bbox: { x: 10, y: 10, w: 100, h: 80 },
  polygon: null, direction: 'rtl', script: 'arabic', orientation: 'horizontal',
  language: 'ar', bubbleId: null, confidence: null, locked: false,
  editStatus: 'approved', procStatus: 'typeset',
};

function plant(): void {
  useStore.setState({
    currentProject: PROJECT, pages: [PAGE], currentPageId: 'pg1',
    layers: [], textBlocks: [], regions: [REGION], masks: [],
    selectedLayerId: null, zoom: 1, tab: 'editor', locale: 'ar',
  });
}

function renderPanel(): { div: HTMLDivElement; root: ReturnType<typeof createRoot> } {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => {
    root.render(React.createElement(CleanupReviewPanel));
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

// ── الضابط الأصلي للقيمة (بلا RTL — نمط find-replace.test.tsx:132-143) ──
function setTextarea(el: HTMLTextAreaElement, value: string): void {
  const nativeSet = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  nativeSet?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('لوحة مراجعة التنظيف (jsdom) — PHASE 16 · rows 17/18', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('ج1 — قائمة المصنوعات بشارات الحالة الخام؛ النقر يحمّل المرشّح وصورة «بعد» data:', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    cleanupCandidateImageMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    // التحميل عند التركيب بالحمولة الصحيحة (العقد حرفياً)
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(1);
    expect(cleanupPageStateMock.mock.calls[0]![0]).toEqual({ projectId: 'p1', pageId: 'pg1' });
    // صفّان بشارات الحالة النصية الخام + الدور + التاريخ
    const rows = div.querySelectorAll<HTMLButtonElement>('[data-testid="artifact-row"]');
    expect(rows.length).toBe(2);
    expect(div.textContent).toContain('CANDIDATE');
    expect(div.textContent).toContain('REVIEW_REQUIRED');
    expect(div.textContent).toContain('clean');
    expect(div.textContent).toContain('2026-01-02T09:01:00Z');
    // النقر على المصنوع الأول ⇒ تحميل المرشّح بالحمولة الصحيحة
    act(() => {
      rows[0]!.click();
    });
    await settle();
    expect(cleanupCandidateImageMock).toHaveBeenCalledTimes(1);
    expect(cleanupCandidateImageMock.mock.calls[0]![0]).toEqual({ projectId: 'p1', pageId: 'pg1', artifactId: 'art1' });
    // صورة «بعد» ظهرت بمصدر بيانات data: (base64 المرشّح — تحكيم 16-1)
    const afterImg = div.querySelector<HTMLImageElement>('[data-testid="compare-after"]');
    expect(afterImg).toBeTruthy();
    expect(afterImg!.getAttribute('src')).toBe('data:image/png;base64,aWNvbg==');
    // صورة «قبل» من أصل الصفحة عبر file:// (تحكيم 16-1 — لا قناة أصل جديدة)
    const beforeImg = div.querySelector<HTMLImageElement>('[data-testid="compare-before"]');
    expect(beforeImg).toBeTruthy();
    expect(beforeImg!.getAttribute('src')).toBe('file:///tmp/p1/pages/p001.png');
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج2 — أوضاع المقارنة الثلاثة: جنباً إلى جنب صورتان · منزلق range + صورتان · فرق كانفس + انحدار رشيق', async () => {
    plant();
    const { div, root } = renderPanel();
    await settle();
    // اختر مرشّحاً أولاً (جانب «بعد» يحتاجه)
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="artifact-row"]')!.click();
    });
    await settle();
    // جنباً إلى جنب (الافتراضي): الصورتان معاً + زر التكبير
    expect(div.querySelector('[data-testid="compare-before"]')).toBeTruthy();
    expect(div.querySelector('[data-testid="compare-after"]')).toBeTruthy();
    expect(div.querySelector('[data-testid="compare-zoom"]')).toBeTruthy();
    // المنزلق: range + الصورتان (قبل تحت، بعد فوق بclipPath)
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="compare-slider"]')!.click();
    });
    await settle();
    expect(div.querySelector<HTMLInputElement>('[data-testid="compare-slider-input"]')).toBeTruthy();
    expect(div.querySelector('[data-testid="compare-before"]')).toBeTruthy();
    const afterTop = div.querySelector<HTMLImageElement>('[data-testid="compare-after"]');
    expect(afterTop).toBeTruthy();
    expect(afterTop!.style.clipPath).toContain('inset');
    // الفرق (تحكيم 16-8): كانفس دائماً + سطر الانحدار الرشيق في jsdom
    // (getContext يعيد null بلا حزمة canvas — لا رمي أبداً)
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="compare-difference"]')!.click();
    });
    await settle();
    expect(div.querySelector('[data-testid="diff-canvas"]')).toBeTruthy();
    const diffLine = div.querySelector<HTMLElement>('[data-testid="diff-unavailable"]');
    expect(diffLine).toBeTruthy();
    expect(diffLine!.textContent).toContain('وضع الفرق يحتاج كانفس'); // editor.cleanup.diffUnavailable (ar)
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج3 — قبول: الحمولة الحرفية لcleanupReview مرة واحدة، وعند الحل ⇒ تحديث + مسح حالة الاختيار', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    cleanupReviewMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(1); // التركيب
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="artifact-row"]')!.click(); // art1
    });
    await settle();
    // قضية واحدة من الاتحاد المجمد (كود P05 خاماً — تحكيم 16-6) + سبب مكتوب
    act(() => {
      div.querySelector<HTMLInputElement>('[data-testid="issue-damaged-line-art"]')!.click();
    });
    await settle();
    setTextarea(div.querySelector<HTMLTextAreaElement>('[data-testid="review-reason"]')!, 'جودة ممتازة');
    await settle();
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="accept-btn"]')!.click();
    });
    await settle();
    // استدعاء واحد بالحمولة الحرفية (العقد حرفياً — شدة warning افتراضية)
    expect(cleanupReviewMock).toHaveBeenCalledTimes(1);
    expect(cleanupReviewMock.mock.calls[0]![0]).toEqual({
      projectId: 'p1',
      pageId: 'pg1',
      artifactId: 'art1',
      decision: 'ACCEPTED',
      reviewer: 'user',
      reason: 'جودة ممتازة',
      issues: [{ kind: 'damaged-line-art', severity: 'warning', note: null }],
    });
    // النجاح ⇒ تحديث حالة الصفحة (استدعاء ثانٍ لcleanupPageState)
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(2);
    // حالة الاختيار مُسحت: القضية غير مفعّلة والسبب فارغ
    expect(div.querySelector<HTMLInputElement>('[data-testid="issue-damaged-line-art"]')!.checked).toBe(false);
    expect(div.querySelector<HTMLTextAreaElement>('[data-testid="review-reason"]')!.value).toBe('');
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج4 — رفض: decision REJECTED وسبب فارغ ⇒ reason: null؛ والمراجعات السابقة ظاهرة', async () => {
    plant();
    cleanupReviewMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    // المصنوع الثاني (art2) — له مراجعة مزروعة سابقة
    const rows = div.querySelectorAll<HTMLButtonElement>('[data-testid="artifact-row"]');
    act(() => {
      rows[1]!.click();
    });
    await settle();
    // المراجعات السابقة للمصنوع المحدد: القرار + المراجع + السبب
    const reviewRows = div.querySelectorAll('[data-testid="review-row"]');
    expect(reviewRows.length).toBe(1);
    expect(div.textContent).toContain('REJECTED');
    expect(div.textContent).toContain('agent');
    expect(div.textContent).toContain('بقايا نص في الفقاعة');
    // قضية بلا سبب ⇒ reason: null
    act(() => {
      div.querySelector<HTMLInputElement>('[data-testid="issue-edge-artifact"]')!.click();
    });
    await settle();
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="reject-btn"]')!.click();
    });
    await settle();
    expect(cleanupReviewMock).toHaveBeenCalledTimes(1);
    expect(cleanupReviewMock.mock.calls[0]![0]).toEqual({
      projectId: 'p1',
      pageId: 'pg1',
      artifactId: 'art2',
      decision: 'REJECTED',
      reviewer: 'user',
      reason: null,
      issues: [{ kind: 'edge-artifact', severity: 'warning', note: null }],
    });
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج5 — إرسال: الحمولة الصحيحة والنجاح يختار المصنوع الجديد؛ والفشل ⇒ سطر خطأ inline', async () => {
    plant();
    cleanupRunMock.mockClear();
    cleanupCandidateImageMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    // القيم الافتراضية: إزالة نص + تقليدي + المنطقة الأولى من المتجر
    // (إزالة نص بلا مستند قناع سائغة — XOR عقد 16-5)
    cleanupPageStateMock.mockResolvedValueOnce(PAGE_STATE_3); // تحديث ما بعد النجاح
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="run-send"]')!.click();
    });
    await settle();
    expect(cleanupRunMock).toHaveBeenCalledTimes(1);
    expect(cleanupRunMock.mock.calls[0]![0]).toEqual({
      projectId: 'p1',
      pageId: 'pg1',
      intent: 'text-removal',
      method: 'traditional',
      regionId: 'r1',
      maskDocumentId: null,
    });
    // سطر النتيجة خاماً: المهمة + الحالة كما وصلتا (لا نجاح مزيف — FR-T5-011)
    const runLine = div.querySelector<HTMLElement>('[data-testid="run-result"]');
    expect(runLine).toBeTruthy();
    expect(runLine!.textContent).toContain('job2');
    expect(runLine!.textContent).toContain('CANDIDATE');
    // المصنوع الجديد مُختاراً تلقائياً ⇒ تحميل مرشّحه
    expect(cleanupCandidateImageMock).toHaveBeenCalledWith({ projectId: 'p1', pageId: 'pg1', artifactId: 'art3' });
    expect(div.textContent).toContain('2026-01-03T09:01:00Z'); // صف art3 في القائمة المحدَّثة
    // الفشل ⇒ سطر خطأ inline برسالة الرفض بأسلوب i18n
    cleanupRunMock.mockRejectedValueOnce(new Error('المزود غير متاح'));
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="run-send"]')!.click();
    });
    await settle();
    const runErr = div.querySelector<HTMLElement>('[data-testid="run-error"]');
    expect(runErr).toBeTruthy();
    expect(runErr!.textContent).toContain('فشل الإرسال'); // editor.cleanup.runError (ar)
    expect(runErr!.textContent).toContain('المزود غير متاح');
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج6 — لا مصنوعات ⇒ حالة الفراغ بأسلوب i18n (ar افتراضياً من المتجر) ولا صفوف', async () => {
    plant();
    cleanupPageStateMock.mockResolvedValueOnce({ jobs: [], artifacts: [], reviewsByArtifact: {} });
    const { div, root } = renderPanel();
    await settle();
    const empty = div.querySelector<HTMLElement>('[data-testid="cleanup-empty"]');
    expect(empty).toBeTruthy();
    expect(empty!.textContent).toContain('لا مهام تنظيف بعد'); // editor.cleanup.empty (ar)
    expect(div.querySelectorAll('[data-testid="artifact-row"]').length).toBe(0);
    expect(div.querySelector('[data-testid="cleanup-error"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج7 — أعضاء مفقودون من الجسر (الوجه Partial) ⇒ أسطر noChannel inline بلا رمي', async () => {
    plant();
    // موك jsdom بلا الأعضاء — الحارس Partial يجب ألا يرمي (نمط FindReplacePanel)
    const api = (globalThis as unknown as { zenith: Record<string, unknown> }).zenith;
    const savedPageState = api.cleanupPageState;
    const savedRun = api.cleanupRun;
    const savedWorking = api.cleanupWorkingImage;
    api.cleanupPageState = undefined;
    api.cleanupRun = undefined;
    api.cleanupWorkingImage = undefined;
    let div: HTMLDivElement | null = null;
    let root: ReturnType<typeof createRoot> | null = null;
    try {
      ({ div, root } = renderPanel());
      await settle();
      // (أ) عضو التحميل مفقود ⇒ سطر noChannel في سطر الخطأ
      const errLine = div.querySelector<HTMLElement>('[data-testid="cleanup-error"]');
      expect(errLine).toBeTruthy();
      expect(errLine!.textContent).toContain('القناة غير متاحة'); // editor.cleanup.noChannel (ar)
      expect(div.querySelector('[data-testid="artifact-row"]')).toBeNull();
      // (ب) عضو الإرسال مفقود ⇒ سطر runError بnoChannel (المنطقة مزروعة فالزر مفعّل)
      const sendBtn = div.querySelector<HTMLButtonElement>('[data-testid="run-send"]')!;
      act(() => {
        sendBtn.click();
      });
      await settle();
      const runErr = div.querySelector<HTMLElement>('[data-testid="run-error"]');
      expect(runErr).toBeTruthy();
      expect(runErr!.textContent).toContain('القناة غير متاحة');
      // (ج) عضو صورة العمل مفقود ⇒ نفس الحراسة في سطر الخطأ العام
      const rebuildBtn = div.querySelector<HTMLButtonElement>('[data-testid="working-rebuild"]')!;
      act(() => {
        rebuildBtn.click();
      });
      await settle();
      expect(div.querySelector<HTMLElement>('[data-testid="cleanup-error"]')!.textContent).toContain('القناة غير متاحة');
    } finally {
      const r = root; // تثبيت للنوع داخل مغلاق finally (let قابل لإعادة الإسناد)
      if (r) act(() => { r.unmount(); });
      div?.remove();
      api.cleanupPageState = savedPageState; // استرجاع الأعضاء لبقية الاختبارات
      api.cleanupRun = savedRun;
      api.cleanupWorkingImage = savedWorking;
    }
  });

  it('ج8 — تكافؤ i18n: كل مفاتيح editor.cleanup.* وeditor.maskEditor.* في اللغتين ومترجمة فعلاً', () => {
    const arMap = ar as unknown as Record<string, string>;
    const enMap = en as unknown as Record<string, string>;
    const keys = Object.keys(ar).filter((k) => /^editor\.cleanup\.|^editor\.maskEditor\./.test(k));
    expect(keys.length).toBeGreaterThan(60); // المرشّح التقط مفاتيح اللوحتين فعلاً
    for (const k of keys) {
      expect(typeof enMap[k]).toBe('string'); // المفتاح الغائب في en = فشل (تحكيم 16-9)
      expect((enMap[k] ?? '').length).toBeGreaterThan(0);
      expect(arMap[k]).not.toBe(enMap[k]); // مترجمة فعلاً لا منسوخة
    }
  });

  it('ج9 — دخان التركيب: زر cleanup-toggle يقلب اللوحة داخل EditorWorkspace وonClose يغلقها', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    const { div, root } = renderWorkspace();
    await settle();
    // الزر في الشريط بتسمية i18n، واللوحة غير موجودة قبل التبديل
    const toggle = div.querySelector<HTMLButtonElement>('[data-testid="cleanup-toggle"]');
    expect(toggle).toBeTruthy();
    expect(toggle!.textContent).toBe('مراجعة التنظيف'); // editor.cleanup.toggle (ar)
    expect(div.querySelector('[data-testid="cleanup-panel"]')).toBeNull();
    // التبديل ⇒ اللوحة تركب تحت الشريط مباشرة وتحمّل الحالة تلقائياً
    act(() => {
      toggle!.click();
    });
    await settle();
    const panel = div.querySelector<HTMLElement>('[data-testid="cleanup-panel"]');
    expect(panel).toBeTruthy();
    expect(panel!.textContent).toContain('مراجعة التنظيف'); // title
    expect(cleanupPageStateMock).toHaveBeenCalledWith({ projectId: 'p1', pageId: 'pg1' });
    expect(panel!.querySelectorAll('[data-testid="artifact-row"]').length).toBe(2);
    // زر الإغلاق (onClose) ⇒ تختفي
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="cleanup-close"]')!.click();
    });
    await settle();
    expect(div.querySelector('[data-testid="cleanup-panel"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج10 — لا صفحة حالية ⇒ سطر noPage ولا استدعاء جسر', async () => {
    plant();
    useStore.setState({ currentPageId: null });
    cleanupPageStateMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    const noPage = div.querySelector<HTMLElement>('[data-testid="cleanup-no-page"]');
    expect(noPage).toBeTruthy();
    expect(noPage!.textContent).toContain('افتح صفحة أولاً'); // editor.cleanup.noPage (ar)
    expect(cleanupPageStateMock).not.toHaveBeenCalled(); // لا استدعاء بلا صفحة
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج11 — صورة العمل: الحمولة الصحيحة وعرض data: والعدد؛ والرفض المصنَّف ⇒ code:detail inline', async () => {
    plant();
    cleanupWorkingImageMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="working-rebuild"]')!.click();
    });
    await settle();
    // الحمولة الصحيحة (rebuild: true — العقد حرفياً)
    expect(cleanupWorkingImageMock).toHaveBeenCalledTimes(1);
    expect(cleanupWorkingImageMock.mock.calls[0]![0]).toEqual({ projectId: 'p1', pageId: 'pg1', rebuild: true });
    // الصورة بمصدر data: + سطر العدد المدموج
    const wimg = div.querySelector<HTMLImageElement>('[data-testid="working-image"]');
    expect(wimg).toBeTruthy();
    expect(wimg!.getAttribute('src')).toBe('data:image/png;base64,d29yaw==');
    const merged = div.querySelector<HTMLElement>('[data-testid="working-merged"]');
    expect(merged).toBeTruthy();
    expect(merged!.textContent).toContain('1');
    expect(merged!.textContent).toContain('مصنوعات مدموجة'); // editor.cleanup.workingImage.merged (ar)
    // الرفض المصنَّف (ok:false) ⇒ سطر code:detail inline خاماً
    cleanupWorkingImageMock.mockResolvedValueOnce(WORKING_REFUSAL);
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="working-rebuild"]')!.click();
    });
    await settle();
    const werr = div.querySelector<HTMLElement>('[data-testid="working-error"]');
    expect(werr).toBeTruthy();
    expect(werr!.textContent).toContain('NO_LIVE_ARTIFACTS');
    expect(werr!.textContent).toContain('لا مصنوعات مقبولة حيّة');
    act(() => { root.unmount(); });
    div.remove();
  });
});
