// @vitest-environment jsdom
// اختبار الواجهة (jsdom): زرّا التراجع/الإعادة في رأس لوحة مراجعة التنظيف —
// STAGE 05 · PHASE 18 (بند المصفوفة 19: «التراجع/الإعادة يعمل — تراجع/إعادة
// متعدد الخطوات شاملاً عكس التنظيف المقبول» · FR-T5-013) — بنمط
// tests/ui/cleanup-review.test.tsx حرفياً في المحاكاة والزرع والعرض
// (createRoot/act + useStore.setState الجزئي على المتجر العالمي).
// ـــــ────────ــــ────────────────────────────────────────────────────────────
// المرجعية المجمدة (docs/stage-05/cleaning/composition-undo-adjudications.md):
//  • تحكيم 18-8: زرّا «تراجع/إعادة» في رأس لوحة المراجعة بعمقين حيّين من
//    الرد (قناتا cleanup:undo / cleanup:redo بطلب {projectId, pageId}) وتحديث
//    الحالة عبر نداء page-state الموجود (نمط التحديث اليدوي الموروث — لا قناة دفع).
//  • الفصل الصادق (تحكيم 18-4/6): انتقال التراجع/الإعادة ورفضُ بناء صورة العمل
//    حدثان منفصلان — نجاح الانتقال (تحديث الأعماق + إعادة تحميل حالة الصفحة)
//    لا يُبلَّغ فشلاً للأزرار، ورفض البناء (workingImageRefusal) يُعرض inline
//    بلا إنكار ولا خلط مع رفض الانتقال نفسه.
// ـــــ────────────────────────────────────────────────────────────────────────────
// التغطية (الحالات الدنيا للتكليف):
//  1) العرض: تسميتا i18n للأزرار (تراجع/إعادة بلا عمق قبل أول رد) + التعطيل
//     الصادق بلا صفحة مفتوحة (!ready) ولا استدعاء جسر.
//  2) الصفحة مفتوحة ⇒ الزران مفعّلان؛ نقر «تراجع» ⇒ cleanupUndo مرة واحدة
//     بالحمولة الحرفية {projectId, pageId}.
//  3) تراجع ناجح (undoDepth 1 / redoDepth 1 / pngBase64 'x'): تسميتا العمقين
//     تتحدّثان (تراجع (1) / إعادة (1)) وصورة العمل بمصدر data: + إعادة تحميل
//     حالة الصفحة (عدّاد cleanupPageState يرتفع).
//  4) ok بpngBase64 null (د2 — لا مقبولات حيّة بعد الانتقال): حالة «لا مقبولات
//     حيّة — الأصل معروض» بلا انهيار وبلا سطر خطأ.
//  5) الرفض المصنَّف (ok:false UNDO_EMPTY): سطر code:detail inline في
//     undo-redo-error، بلا تحديث أعماق وبلا إعادة تحميل (صفر كتابة = صفر عرض نجاح).
//  6) الفصل الصادق (18-4/6): ok:true مع workingImageRefusal — الانتقال ناجح
//     (الأعماق تتحدث + إعادة التحميل) وكود رفض البناء يُعرض وحده (لا UNDO_EMPTY).
//  7) الانشغال: وعد معلّق ⇒ الزران معطّلان معاً (والنقر ثانية لا يزداد نداء)؛
//     الحل ⇒ مفعّلان مجدداً بالعمق الجديد.
//  8) noChannel: عضوا cleanupUndo/cleanupRedo مفقودان من الجسر (الوجه Partial)
//     ⇒ سطر editor.cleanup.noChannel inline في undo-redo-error بلا رمي.
//  9) مرآة الإعادة: نقر «إعادة» ⇒ cleanupRedo مرة واحدة بالحمولة الصحيحة
//     (ولا يُستدعى undo) + الأعماق وإعادة التحميل.
// 10) تكافؤ i18n (نمط 16-9): المفاتيح الأربعة الجديدة editor.cleanup.undo /
//     editor.cleanup.redo / editor.cleanup.undoError / editor.cleanup.redoError
//     في اللغتين وبقيم مختلفة فعلاً (المفتاح الغائب أو المنسوخ = فشل).
// ـــــ────────────────────────────────────────────────────────────────────────────
import { describe, expect, it, beforeAll, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { CleanupReviewPanel } from '@renderer/editor/CleanupReviewPanel';
import { useStore } from '@renderer/state/store';
import { ar, en } from '@shared/i18n/index';
import type { ProjectMeta, Page } from '@shared/domain/types';
import type {
  CleanupPageStateResponse,
  CleanupUndoRedoResponse,
} from '@shared/contracts/cleanupChannels';

// ── محاكاة كاملة لواجهة IPC (لا إلكترون هنا) — cleanup-review.test.tsx:49-186
// حرفياً + القناتان الجديدتان تحت الاختبار موكات قابلة للعدّ والتحكم. ──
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

// ── حالة الصفحة المُزروعة (مقطع من cleanup-review.test.tsx — يكفي مصنوع واحد) ──
const PAGE_STATE: CleanupPageStateResponse = {
  jobs: [],
  artifacts: [
    {
      id: 'art1', jobId: 'job1', pageId: 'pg1', regionId: 'r1', role: 'clean',
      status: 'CANDIDATE', width: 1200, height: 1800, sha256: 'aa',
      createdAt: '2026-01-01T09:01:00Z', acceptedAt: null, supersededBy: null,
    },
  ],
  reviewsByArtifact: {},
};

// ── ردود قناتي التراجع/الإعادة (مساقط العقد حرفياً — cleanupChannels.ts §4-ج/§8) ──
const UNDO_OK: CleanupUndoRedoResponse = {
  ok: true, kind: 'cleanup:undo-accept', pageId: 'pg1', artifactId: 'art1',
  restoredArtifactId: null, undoDepth: 1, redoDepth: 1, pngBase64: 'x',
  width: 1200, height: 1800, mergedArtifacts: 1, workingImageRefusal: null,
};
// د2: لا مقبولات حيّة بعد التراجع ⇒ pngBase64 null والأصل هو المعروض
const UNDO_OK_NULL_PNG: CleanupUndoRedoResponse = {
  ok: true, kind: 'cleanup:undo-accept', pageId: 'pg1', artifactId: 'art1',
  restoredArtifactId: null, undoDepth: 1, redoDepth: 0, pngBase64: null,
  width: 1200, height: 1800, mergedArtifacts: 0, workingImageRefusal: null,
};
// الفصل الصادق (18-4/6): انتقال ناجح + رفض بناء صورة العمل منفصل
const UNDO_OK_WIREFUSAL: CleanupUndoRedoResponse = {
  ok: true, kind: 'cleanup:undo-accept', pageId: 'pg1', artifactId: 'art1',
  restoredArtifactId: null, undoDepth: 0, redoDepth: 1, pngBase64: null,
  width: 1200, height: 1800, mergedArtifacts: 0,
  workingImageRefusal: { code: 'WORKING_SHA_MISMATCH', detail: 'art-x' },
};
const REDO_OK: CleanupUndoRedoResponse = {
  ok: true, kind: 'cleanup:redo-accept', pageId: 'pg1', artifactId: 'art1',
  restoredArtifactId: 'art0', undoDepth: 0, redoDepth: 2, pngBase64: 'cg==',
  width: 1200, height: 1800, mergedArtifacts: 1, workingImageRefusal: null,
};
const UNDO_REFUSAL: CleanupUndoRedoResponse = {
  ok: false, code: 'UNDO_EMPTY', detail: 'pg1',
};

const cleanupPageStateMock = vi.fn(
  async (_req: { projectId: string; pageId: string }): Promise<CleanupPageStateResponse> => PAGE_STATE,
);
const cleanupUndoMock = vi.fn(
  async (_req: { projectId: string; pageId: string }): Promise<CleanupUndoRedoResponse> => UNDO_OK,
);
const cleanupRedoMock = vi.fn(
  async (_req: { projectId: string; pageId: string }): Promise<CleanupUndoRedoResponse> => REDO_OK,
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
  // بقية عائلة التنظيف (اكتمال الجسر بنمط اللوحة الحارسة) — page-state هو
  // المسؤول عن التحميل عند التركيب وعن إعادة التحميل بعد التراجع/الإعادة (18-8)
  cleanupPageState: cleanupPageStateMock,
  cleanupCandidateImage: async () => ({ pngBase64: 'aWNvbg==', width: 1200, height: 1800, sha256: 'aa' }),
  cleanupReview: async () => ({}),
  cleanupRun: async () => ({}),
  cleanupWorkingImage: async () => ({ ok: true, pageId: 'pg1', width: 1200, height: 1800, mergedArtifacts: 1, pngBase64: 'd29yaw==' }),
  // PHASE 18 (تحكيم 18-8): القناتان تحت الاختبار — موكات قابلة للعدّ والتحكم
  cleanupUndo: cleanupUndoMock,
  cleanupRedo: cleanupRedoMock,
  on: () => () => {},
};

// React 19 act
;(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط cleanup-review.test.tsx:192-207: setState الجزئي على المتجر العالمي) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع التنظيف', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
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
    root.render(React.createElement(CleanupReviewPanel));
  });
  return { div, root };
}

async function settle(ms = 30): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

/** مختصرو الزرّين (رأس اللوحة — تحكيم 18-8) */
function undoButton(div: HTMLDivElement): HTMLButtonElement {
  return div.querySelector<HTMLButtonElement>('[data-testid="cleanup-undo"]')!;
}
function redoButton(div: HTMLDivElement): HTMLButtonElement {
  return div.querySelector<HTMLButtonElement>('[data-testid="cleanup-redo"]')!;
}

describe('زرّا التراجع/الإعادة في لوحة مراجعة التنظيف (jsdom) — PHASE 18 · بند 19', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('ج1 — تسميتا i18n بلا عمق قبل أول رد، والزران معطّلان بلا صفحة مفتوحة (!ready)', async () => {
    plant();
    useStore.setState({ currentPageId: null }); // لا صفحة ⇒ !ready
    cleanupUndoMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    const ub = undoButton(div);
    const rb = redoButton(div);
    // تسميتا i18n (ar من المتجر) بلا لاحقة عمق — العمق null قبل أول رد
    expect(ub.textContent).toBe('تراجع'); // editor.cleanup.undo (ar)
    expect(rb.textContent).toBe('إعادة'); // editor.cleanup.redo (ar)
    // التعطيل الصادق عند !ready + سطر noPage ولا استدعاء جسر
    expect(ub.disabled).toBe(true);
    expect(rb.disabled).toBe(true);
    expect(div.querySelector<HTMLElement>('[data-testid="cleanup-no-page"]')).toBeTruthy();
    expect(cleanupUndoMock).not.toHaveBeenCalled();
    expect(cleanupRedoMock).not.toHaveBeenCalled();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج2 — الصفحة مفتوحة ⇒ مفعّلان؛ نقر «تراجع» ⇒ cleanupUndo مرة واحدة بالحمولة الحرفية', async () => {
    plant();
    cleanupUndoMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    const ub = undoButton(div);
    const rb = redoButton(div);
    expect(ub.disabled).toBe(false);
    expect(rb.disabled).toBe(false);
    act(() => {
      ub.click();
    });
    await settle();
    // العقد حرفياً (تحكيم 18-8): {projectId, pageId} لا شيء غيرهما
    expect(cleanupUndoMock).toHaveBeenCalledTimes(1);
    expect(cleanupUndoMock.mock.calls[0]![0]).toEqual({ projectId: 'p1', pageId: 'pg1' });
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج3 — تراجع ناجح: تسميتا العمقين تتحدّثان وصورة العمل data: وإعادة تحميل حالة الصفحة', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    cleanupUndoMock.mockClear();
    cleanupUndoMock.mockResolvedValueOnce(UNDO_OK);
    const { div, root } = renderPanel();
    await settle();
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(1); // تحميل التركيب
    act(() => {
      undoButton(div).click();
    });
    await settle();
    // العمقان من آخر رد (تحكيم 18-8): تراجع (1) / إعادة (1)
    expect(undoButton(div).textContent).toContain('تراجع (1)');
    expect(redoButton(div).textContent).toContain('إعادة (1)');
    // صورة العمل الجديدة مدمجة في رد القناة ⇒ img بمصدر data:
    const wimg = div.querySelector<HTMLImageElement>('[data-testid="working-image"]');
    expect(wimg).toBeTruthy();
    expect(wimg!.getAttribute('src')).toBe('data:image/png;base64,x');
    const merged = div.querySelector<HTMLElement>('[data-testid="working-merged"]');
    expect(merged).toBeTruthy();
    expect(merged!.textContent).toContain('1');
    expect(merged!.textContent).toContain('مصنوعات مدموجة'); // editor.cleanup.workingImage.merged (ar)
    // الحالات تغيّرت ⇒ إعادة تحميل حالة الصفحة (استدعاء ثانٍ — نمط 16-أ)
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(2);
    expect(cleanupPageStateMock.mock.calls[1]![0]).toEqual({ projectId: 'p1', pageId: 'pg1' });
    // لا سطر خطأ — النجاح نجاح
    expect(div.querySelector('[data-testid="undo-redo-error"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج4 — ok بpngBase64 null (د2): حالة «لا مقبولات حيّة — الأصل معروض» بلا انهيار وبلا خطأ', async () => {
    plant();
    cleanupUndoMock.mockClear();
    cleanupUndoMock.mockResolvedValueOnce(UNDO_OK_NULL_PNG);
    const { div, root } = renderPanel();
    await settle();
    act(() => {
      undoButton(div).click();
    });
    await settle();
    // المسار الصفري: لا صورة عمل ⇒ سطر د2 بأسلوب i18n (لا انهيار)
    expect(div.querySelector('[data-testid="working-image"]')).toBeNull();
    const none = div.querySelector<HTMLElement>('[data-testid="working-none"]');
    expect(none).toBeTruthy();
    expect(none!.textContent).toContain('لا مقبولات حيّة — الأصل معروض'); // editor.cleanup.workingImage.none (ar)
    // الانتقال نفسه ناجح: العمق تحدّث ولا سطر خطأ ولا خطأ عام
    expect(undoButton(div).textContent).toContain('تراجع (1)');
    expect(redoButton(div).textContent).toContain('إعادة (0)');
    expect(div.querySelector('[data-testid="undo-redo-error"]')).toBeNull();
    expect(div.querySelector('[data-testid="cleanup-error"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج5 — الرفض المصنَّف (ok:false UNDO_EMPTY): سطر code:detail inline بلا تحديث أعماق ولا إعادة تحميل', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    cleanupUndoMock.mockClear();
    cleanupUndoMock.mockResolvedValueOnce(UNDO_REFUSAL);
    const { div, root } = renderPanel();
    await settle();
    act(() => {
      undoButton(div).click();
    });
    await settle();
    // الرفض الصادق يُعرض حرفياً code:detail (لا نجاح مزيف)
    const err = div.querySelector<HTMLElement>('[data-testid="undo-redo-error"]');
    expect(err).toBeTruthy();
    expect(err!.textContent).toContain('فشل التراجع'); // editor.cleanup.undoError (ar) — البادئة
    expect(err!.textContent).toContain('UNDO_EMPTY: pg1');
    // صفر كتابة = صفر عرض نجاح: الأعماق لم تتغير (بلا لاحقة) ولا إعادة تحميل حالة
    expect(undoButton(div).textContent).toBe('تراجع');
    expect(redoButton(div).textContent).toBe('إعادة');
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(1); // تركيب فقط
    // الانشغال انتهى ⇒ الزران مفعّلان مجدداً
    expect(undoButton(div).disabled).toBe(false);
    expect(redoButton(div).disabled).toBe(false);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج6 — الفصل الصادق (18-4/6): انتقال ناجح + workingImageRefusal — الأعماق تُحدَّث ويُعرض كود رفض البناء وحده', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    cleanupUndoMock.mockClear();
    cleanupUndoMock.mockResolvedValueOnce(UNDO_OK_WIREFUSAL);
    const { div, root } = renderPanel();
    await settle();
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(1);
    act(() => {
      undoButton(div).click();
    });
    await settle();
    // (أ) الانتقال نفسه لم يُبلَّغ فشلاً: الأعماق من الرد + إعادة تحميل الحالة
    //     (مسار ok فقط هو الذي يعيد التحميل — رفض البناء لا يلغيه)
    expect(undoButton(div).textContent).toContain('تراجع (0)');
    expect(redoButton(div).textContent).toContain('إعادة (1)');
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(2);
    // (ب) رفض بناء صورة العمل يُعرض inline وحده — ليس رفضاً للانتقال
    const err = div.querySelector<HTMLElement>('[data-testid="undo-redo-error"]');
    expect(err).toBeTruthy();
    expect(err!.textContent).toContain('WORKING_SHA_MISMATCH: art-x');
    expect(err!.textContent).not.toContain('UNDO_EMPTY'); // لا خلط مع رفض الانتقال
    // (ج) الأزرار مفعّلة — فشل البناء لا يعطّل التراجع/الإعادة
    expect(undoButton(div).disabled).toBe(false);
    expect(redoButton(div).disabled).toBe(false);
    // (د) لا صورة عمل مبنية ⇒ سطر د2 ظاهر (الرفض مُفصَل في سطر الخطأ أعلاه)
    expect(div.querySelector('[data-testid="working-image"]')).toBeNull();
    expect(div.querySelector<HTMLElement>('[data-testid="working-none"]')).toBeTruthy();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج7 — الانشغال: وعد معلّق ⇒ الزران معطّلان معاً؛ الحل ⇒ مفعّلان بالعمق الجديد', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    cleanupUndoMock.mockClear();
    let resolveUndo: ((v: CleanupUndoRedoResponse) => void) | null = null;
    cleanupUndoMock.mockImplementationOnce(
      () => new Promise<CleanupUndoRedoResponse>((res) => { resolveUndo = res; }),
    );
    const { div, root } = renderPanel();
    await settle();
    act(() => {
      undoButton(div).click();
    });
    // أثناء الطيران: الزران معطّلان معاً (undoRedoBusy !== null)
    expect(undoButton(div).disabled).toBe(true);
    expect(redoButton(div).disabled).toBe(true);
    // النقر ثانية أثناء الانشغال لا يزداد نداء (زر معطّل)
    act(() => {
      undoButton(div).click();
    });
    expect(cleanupUndoMock).toHaveBeenCalledTimes(1);
    // الحل ⇒ المسار الناجح كاملاً: الأعماق + إعادة التحميل + مفعّلان مجدداً
    await act(async () => {
      resolveUndo?.(UNDO_OK);
    });
    await settle();
    expect(undoButton(div).disabled).toBe(false);
    expect(redoButton(div).disabled).toBe(false);
    expect(undoButton(div).textContent).toContain('تراجع (1)');
    expect(redoButton(div).textContent).toContain('إعادة (1)');
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(2);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج8 — noChannel: عضوا cleanupUndo/cleanupRedo مفقودان (الوجه Partial) ⇒ سطر inline بلا رمي', async () => {
    plant();
    cleanupUndoMock.mockClear();
    cleanupRedoMock.mockClear();
    // موك jsdom بلا العضوين — الحارس Partial يجب ألا يرمي (نمط cleanup-review ج7)
    const api = (globalThis as unknown as { zenith: Record<string, unknown> }).zenith;
    const savedUndo = api.cleanupUndo;
    const savedRedo = api.cleanupRedo;
    api.cleanupUndo = undefined;
    api.cleanupRedo = undefined;
    let div: HTMLDivElement | null = null;
    let root: ReturnType<typeof createRoot> | null = null;
    try {
      ({ div, root } = renderPanel());
      await settle();
      // الزران مفعّلان (الصفحة مفتوحة) — النقر لا يرمي بل يعرض noChannel
      // (المرجع يُثبَّت في const قبل المغلاق — نمط تثبيت النوع للمتغير let)
      const ub = undoButton(div);
      act(() => {
        ub.click();
      });
      await settle();
      const err1 = div.querySelector<HTMLElement>('[data-testid="undo-redo-error"]');
      expect(err1).toBeTruthy();
      expect(err1!.textContent).toContain('القناة غير متاحة'); // editor.cleanup.noChannel (ar)
      // الاتجاه الآخر كذلك (cleanupRedo مفقود أيضاً) — ولا استدعاء للموكات
      const rb = redoButton(div);
      act(() => {
        rb.click();
      });
      await settle();
      const err2 = div.querySelector<HTMLElement>('[data-testid="undo-redo-error"]');
      expect(err2).toBeTruthy();
      expect(err2!.textContent).toContain('القناة غير متاحة');
      expect(cleanupUndoMock).not.toHaveBeenCalled();
      expect(cleanupRedoMock).not.toHaveBeenCalled();
    } finally {
      const r = root; // تثبيت للنوع داخل مغلاق finally (let قابل لإعادة الإسناد)
      if (r) act(() => { r.unmount(); });
      div?.remove();
      api.cleanupUndo = savedUndo; // استرجاع العضوين لبقية الاختبارات
      api.cleanupRedo = savedRedo;
    }
  });

  it('ج9 — مرآة الإعادة: نقر «إعادة» ⇒ cleanupRedo بالحمولة الصحيحة (ولا undo) + الأعماق وإعادة التحميل', async () => {
    plant();
    cleanupPageStateMock.mockClear();
    cleanupUndoMock.mockClear();
    cleanupRedoMock.mockClear();
    cleanupRedoMock.mockResolvedValueOnce(REDO_OK);
    const { div, root } = renderPanel();
    await settle();
    act(() => {
      redoButton(div).click();
    });
    await settle();
    // العقد حرفياً — نفس شكل طلب التراجع (تحكيم 18-8) وبلا مساس undo
    expect(cleanupRedoMock).toHaveBeenCalledTimes(1);
    expect(cleanupRedoMock.mock.calls[0]![0]).toEqual({ projectId: 'p1', pageId: 'pg1' });
    expect(cleanupUndoMock).not.toHaveBeenCalled();
    // الأعماق من رد الإعادة (undoDepth 0 / redoDepth 2) + إعادة تحميل الحالة
    expect(undoButton(div).textContent).toContain('تراجع (0)');
    expect(redoButton(div).textContent).toContain('إعادة (2)');
    expect(cleanupPageStateMock).toHaveBeenCalledTimes(2);
    expect(div.querySelector('[data-testid="undo-redo-error"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج10 — تكافؤ i18n (نمط 16-9): المفاتيح الأربعة الجديدة في اللغتين ومترجمة فعلاً', () => {
    const arMap = ar as unknown as Record<string, string>;
    const enMap = en as unknown as Record<string, string>;
    const keys = [
      'editor.cleanup.undo',
      'editor.cleanup.redo',
      'editor.cleanup.undoError',
      'editor.cleanup.redoError',
    ];
    for (const k of keys) {
      // المفتاح الغائب في أي لغة = فشل (تحكيم 16-9 — امتداد 18-8)
      expect(typeof arMap[k]).toBe('string');
      expect((arMap[k] ?? '').length).toBeGreaterThan(0);
      expect(typeof enMap[k]).toBe('string');
      expect((enMap[k] ?? '').length).toBeGreaterThan(0);
      // مترجمة فعلاً لا منسوخة
      expect(arMap[k]).not.toBe(enMap[k]);
    }
  });
});
