// @vitest-environment jsdom
// اختبار الواجهة (jsdom): قائمة مراجعة المحرر — P19-R3 (بند المصفوفة المؤجل
// من #11/#12/#13) — بنمط tests/ui/find-replace.test.tsx حرفياً في المحاكاة
// والزرع والعرض (createRoot/act + useStore.setState الجزئي على المتجر العالمي).
// ـــــــــ────────────────────────────────────────────────────────────────────
// التغطية (الحالات الدنيا للتكليف):
//  1) حدثان (warn بمصفوفة تحذيرات حرفية + log بpageId) ⇒ كل سطر تحذير صفّه
//     المستقل ظاهر، والأنبوب/الحالة معروضان، وزر التحديث موجود — والاستدعاء
//     بالحمولة الصحيحة (projectId + {limit:200}).
//  2) مصفوفة فارغة ⇒ حالة الفراغ بأسلوب i18n (العربية افتراضياً من المتجر).
//  3) عضو jobsEvents مفقود من الجسر (الوجه Partial) ⇒ سطر noChannel بلا رمي.
//  4) رد مرفوض ⇒ حالة الخطأ inline برسالة الرفض.
//  5) دخان التركيب: زر canvas-toolbar يقلب اللوحة داخل EditorWorkspace
//     وonClose يغلقها (مرآة ج6 في find-replace.test.tsx).
// ـــــــــ────────────────────────ــــ────────────────────────────────────
// P20-R3 (خيوط QC الكاملة — بند القبول #12 المؤجل): امتداد سطر ملخص الخيوط
// المجمَّع من أحداث القائمة نفسها (aggregateQc النقي — لا قناة جديدة):
//  6) أحداث بخيوط (بادئات أكواد + سطر صفحي) ⇒ سطر الملخص بالعدّ المقيس:
//     مراجعة مطلوبة: N + العدّ حسب الكود + المعلومة — والأكواد إنجليزية خاماً.
//  7) الملخص مخفي: لا أحداث أصلاً · أحداث صفحية فقط (بلا خيوط).
//  8) مفاتيح i18n الجديدة موجودة في اللغتين (التكافؤ ar=en إلزامي).
import { describe, expect, it, beforeAll, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { ReviewListPanel } from '@renderer/editor/ReviewListPanel';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import { ar, en } from '@shared/i18n/index';
import type { ProjectMeta, Page } from '@shared/domain/types';
import type { JobEventRecord } from '@shared/contracts/ipc';

// ── محاكاة كاملة لواجهة IPC (لا إلكترون هنا) — find-replace.test.tsx:30-89
// حرفياً + العضو تحت الاختبار (jobsEvents) موك قابل للعدّ والتحكم. ──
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

// تحذيرات حرفية كما تُدفع فعلاً وقت التنفيذ (runtime.ts:592/737) — عربية
// خالصة وأخرى ببادئة كود — اللوحة تعرضها كما هي بلا أي تحويل.
const WARN1 = 'صفحة 2: وصل النص لأصغر حجم دون ملاءمة كاملة (النص الطوي…)';
const WARN2 =
  'SHAPE_INVALID:كتلة b1: مضلع الفقاعة غير صالح (concave) — استُخدم الصندوق المحيط بديلاً (120×180px)؛ راجع شكل الفقاعة لملاءمة أدق';

// P20-R3 — أسطر خيوط حرفية من قوالب runtime.ts (مرآة tests/unit/qc-threads.test.ts):
// خيطان review + خيط info واحد + سطر صفحي ليس خيطاً ⇒ مراجعة مطلوبة: 2 · معلومة: 1.
const QC_GEO_LINE =
  'OVERFLOW_GEO:كتلة tb-x: النص يفيض هندسياً عن الفقاعة عند حجم 40px — ارتفاع النص 80px في شريط كتابي 76px';
const QC_DIGIT_LINE =
  'DIGIT_POLICY_APPLIED:كتلة tb-d: حوّل التنضيد 5 رقماً (الغربية (0-9)→الهندية (٠-٩)) وفق digitPolicy=arabic-indic — النص المخزن لم يُمسّ؛ عطّل السياسة من لوحة الخصائص لعرض الأصل';

// القارئ يعيد DESC (أحدثها أولاً) — الحدث الأحدث أولاً في الموك
const EVENTS: JobEventRecord[] = [
  {
    id: 'e1',
    jobId: 'j1',
    ts: 1735689700000,
    kind: 'warn',
    data: { pageId: 'pg1', warnings: [WARN1, WARN2] },
    pipeline: 'translation',
    jobStatus: 'completed',
  },
  {
    id: 'e2',
    jobId: 'j2',
    ts: 1735689600000,
    kind: 'log',
    data: { pageId: 'pg2' },
    pipeline: 'editing',
    jobStatus: 'running',
  },
];

const jobsEventsMock = vi.fn(async (_projectId: string, _opts?: { limit?: number }): Promise<JobEventRecord[]> => EVENTS);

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
  pageUpdateState: async () => {},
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
  // P19-R3: القناة تحت الاختبار — موك قابل للعدّ والتحكم
  jobsEvents: jobsEventsMock,
  on: () => () => {},
};

// React 19 act
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// ── الزرع (نمط find-replace.test.tsx:95-104: setState الجزئي على المتجر العالمي) ──
const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع المراجعة', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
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
    root.render(React.createElement(ReviewListPanel));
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

describe('قائمة مراجعة المحرر (jsdom) — P19-R3', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('ج1 — حدثان: سطور التحذير صفوفاً مستقلة ظاهرة والأنبوب/الحالة معروضان وزر التحديث موجود', async () => {
    plant();
    jobsEventsMock.mockClear();
    const { div, root } = renderPanel();
    await settle();
    // الاستدعاء عند التركيب بالحمولة الصحيحة (العقد حرفياً)
    expect(jobsEventsMock).toHaveBeenCalledTimes(1);
    expect(jobsEventsMock.mock.calls[0]![0]).toBe('p1');
    expect(jobsEventsMock.mock.calls[0]![1]).toEqual({ limit: 200 });
    // سطورا التحذير — كل سطر صفّ مستقل (data.warnings)
    const rows = div.querySelectorAll('[data-testid="review-item-warning"]');
    expect(rows.length).toBe(2);
    expect(div.textContent).toContain(WARN1);
    expect(div.textContent).toContain(WARN2);
    // الأنبوب والحالة (من JOIN jobs) + شارتا kind بالعربية
    expect(div.textContent).toContain('translation');
    expect(div.textContent).toContain('completed');
    expect(div.textContent).toContain('تحذير'); // editor.reviewList.kindWarn (ar)
    expect(div.textContent).toContain('سجل'); // editor.reviewList.kindLog (ar)
    // حدث الـlog بلا warnings ⇒ سطر pageId (JSON-lite)
    expect(div.textContent).toContain('pg2');
    // زر التحديث موجود
    expect(div.querySelector<HTMLButtonElement>('[data-testid="review-list-refresh"]')).toBeTruthy();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج2 — مصفوفة فارغة ⇒ حالة الفراغ بأسلوب i18n (ar افتراضياً من المتجر) ولا صفوف', async () => {
    plant();
    jobsEventsMock.mockResolvedValueOnce([]);
    const { div, root } = renderPanel();
    await settle();
    const empty = div.querySelector<HTMLElement>('[data-testid="review-list-empty"]');
    expect(empty).toBeTruthy();
    expect(empty!.textContent).toContain('لا تحذيرات — كل شيء سليم'); // editor.reviewList.empty (ar)
    // لا صفوف ولا خطأ
    expect(div.querySelectorAll('[data-testid="review-item"]').length).toBe(0);
    expect(div.querySelector('[data-testid="review-list-error"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج3 — عضو jobsEvents مفقود من الجسر (الوجه Partial) ⇒ سطر noChannel بلا رمي', async () => {
    plant();
    // موك jsdom بلا العضو — الحارس Partial يجب ألا يرمي (نمط FindReplacePanel)
    const api = (globalThis as any).zenith as Record<string, unknown>;
    const saved = api.jobsEvents;
    api.jobsEvents = undefined;
    let div: HTMLDivElement | null = null;
    let root: ReturnType<typeof createRoot> | null = null;
    try {
      ({ div, root } = renderPanel());
      await settle();
      const errLine = div.querySelector<HTMLElement>('[data-testid="review-list-error"]');
      expect(errLine).toBeTruthy();
      expect(errLine!.textContent).toContain('القناة غير متاحة'); // editor.reviewList.noChannel (ar)
      // خطأ القناة يملك السطر — لا صفوف ولا حالة فراغ
      expect(div.querySelector('[data-testid="review-item"]')).toBeNull();
      expect(div.querySelector('[data-testid="review-list-empty"]')).toBeNull();
    } finally {
      const r = root; // تثبيت للنوع داخل مغلاق finally (let قابل لإعادة الإسناد)
      if (r) act(() => { r.unmount(); });
      div?.remove();
      api.jobsEvents = saved; // استرجاع العضو لبقية الاختبارات
    }
  });

  it('ج4 — رد مرفوض ⇒ حالة الخطأ inline برسالة الرفض (لا حالة فراغ)', async () => {
    plant();
    jobsEventsMock.mockRejectedValueOnce(new Error('فشل قراءة الأحداث'));
    const { div, root } = renderPanel();
    await settle();
    const errLine = div.querySelector<HTMLElement>('[data-testid="review-list-error"]');
    expect(errLine).toBeTruthy();
    expect(errLine!.textContent).toContain('فشل قراءة الأحداث');
    expect(div.querySelector('[data-testid="review-list-empty"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج5 — دخان التركيب: زر canvas-toolbar يقلب اللوحة داخل EditorWorkspace وonClose يغلقها', async () => {
    plant();
    const { div, root } = renderWorkspace();
    await settle();
    // الزر في الشريط بتسمية i18n، واللوحة غير موجودة قبل التبديل
    const toggle = div.querySelector<HTMLButtonElement>('[data-testid="review-list-toggle"]');
    expect(toggle).toBeTruthy();
    expect(toggle!.textContent).toBe('قائمة المراجعة'); // editor.reviewList.toggle (ar)
    expect(div.querySelector('[data-testid="review-list-panel"]')).toBeNull();
    // التبديل ⇒ اللوحة تركب تحت الشريط مباشرة وتحمّل الأحداث تلقائياً
    act(() => {
      toggle!.click();
    });
    await settle();
    const panel = div.querySelector<HTMLElement>('[data-testid="review-list-panel"]');
    expect(panel).toBeTruthy();
    expect(panel!.textContent).toContain('قائمة المراجعة'); // title
    expect(panel!.querySelectorAll('[data-testid="review-item-warning"]').length).toBe(2);
    // زر الإغلاق (onClose) ⇒ تختفي
    act(() => {
      div.querySelector<HTMLButtonElement>('[data-testid="review-list-close"]')!.click();
    });
    await settle();
    expect(div.querySelector('[data-testid="review-list-panel"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  // ── P20-R3: سطر ملخص خيوط QC (aggregateQc على أحداث القائمة نفسها) ──

  it('ج6 — أحداث بخيوط ⇒ سطر الملخص بالعدّ المقيس: مراجعة مطلوبة: 2 + العدّ حسب الكود + معلومة: 1', async () => {
    plant();
    // خيطا review (GEO + SHAPE_INVALID) + خيط info (DIGIT) + سطر صفحي ليس خيطاً
    jobsEventsMock.mockResolvedValueOnce([
      {
        id: 'eq1', jobId: 'j3', ts: 1735689800000, kind: 'warn',
        data: { pageId: 'pg1', warnings: [QC_GEO_LINE, WARN2, QC_DIGIT_LINE, WARN1] },
        pipeline: 'editing', jobStatus: 'completed',
      },
    ]);
    const { div, root } = renderPanel();
    await settle();
    const summary = div.querySelector<HTMLElement>('[data-testid="review-list-qc-summary"]');
    expect(summary).toBeTruthy();
    // التسميات i18n (ar من المتجر) والأعداد مقيسة من التجميع الفعلي
    expect(summary!.textContent).toContain('خيوط QC'); // editor.reviewList.qcTitle (ar)
    expect(summary!.textContent).toContain('مراجعة مطلوبة: 2'); // editor.reviewList.qcSummary (ar)
    expect(summary!.textContent).toContain('العدّ'); // editor.reviewList.qcCounts (ar)
    expect(summary!.textContent).toContain('معلومة: 1'); // editor.reviewList.qcInfo (ar)
    // الأكواد إنجليزية خاماً — معرّفات مستقرة (over the i18n labels)
    expect(summary!.textContent).toContain('OVERFLOW_GEO');
    expect(summary!.textContent).toContain('SHAPE_INVALID');
    expect(summary!.textContent).toContain('DIGIT_POLICY_APPLIED');
    // السطر الصفحي (WARN1) ليس خيطاً فلا يرفع العدّ ولا يظهر ككود
    expect(summary!.textContent).not.toContain('صفحة 2');
    // الصفوف الخام كما هي — الملخص إضافة لا استبدال (4 أسطر تحذير)
    expect(div.querySelectorAll('[data-testid="review-item-warning"]').length).toBe(4);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('ج7 — سطر الملخص مخفي: لا أحداث أصلاً · أحداث صفحية فقط (بلا خيوط)', async () => {
    plant();
    // (أ) لا أحداث ⇒ حالة الفراغ ولا ملخص
    jobsEventsMock.mockResolvedValueOnce([]);
    const a = renderPanel();
    await settle();
    expect(a.div.querySelector('[data-testid="review-list-empty"]')).toBeTruthy();
    expect(a.div.querySelector('[data-testid="review-list-qc-summary"]')).toBeNull();
    act(() => { a.root.unmount(); });
    a.div.remove();
    // (ب) حدث بأسطر صفحية حصراً (WARN1) ⇒ صفوف ظاهرة ولا ملخص — بلا خيوط بلا ضوضاء
    jobsEventsMock.mockResolvedValueOnce([
      {
        id: 'ep1', jobId: 'j4', ts: 1735689900000, kind: 'warn',
        data: { pageId: 'pg1', warnings: [WARN1] },
        pipeline: 'editing', jobStatus: 'completed',
      },
    ]);
    const b = renderPanel();
    await settle();
    expect(b.div.querySelectorAll('[data-testid="review-item-warning"]').length).toBe(1);
    expect(b.div.querySelector('[data-testid="review-list-qc-summary"]')).toBeNull();
    act(() => { b.root.unmount(); });
    b.div.remove();
  });

  it('ج8 — مفاتيح i18n للملخص موجودة في اللغتين (التكافؤ ar=en إلزامي)', () => {
    const KEYS = [
      'editor.reviewList.qcTitle',
      'editor.reviewList.qcSummary',
      'editor.reviewList.qcCounts',
      'editor.reviewList.qcInfo',
    ] as const;
    for (const k of KEYS) {
      expect(ar[k]).toBeTruthy();
      expect(en[k]).toBeTruthy();
      expect(ar[k]).not.toBe(en[k]); // قيم مترجمة فعلاً لا منسوخة
    }
  });
});
