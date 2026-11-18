// @vitest-environment jsdom
// اختبار الواجهة (jsdom): استهداف الفصل المعروض في لوحة الوكيل — FR-T6-003/S6-C
// (مصفوفة القبول 9). بنمط tests/ui/find-replace.test.tsx حرفياً في المحاكاة
// والزرع (createRoot/act + useStore.setState الجزئي على المتجر العالمي).
// ─────────────────────────────────────────────────────────────────────────────
// التغطية:
//  1) مشروع متعدد الفصول، الصفحة المعروضة من الفصل الثاني ⇒ agentCommand يُستدعى
//     بchapterId = الفصل الثاني — لا chapters[0] أبداً (كان الأول يُخمَّن دائماً).
//  2) لا صفحة معروضة ⇒ chapterId=null (الوكيل يرفض التخمين أميناً — لا أفضلية
//     للأول) — والصفحة الحالية null.
//  3) خلية المهمة الجارية تعرض currentJobId الحي (S6-A — كانت لا تظهر إلا بعد
//     الاكتمال) وخلية الفصل المستهدف تظهر الفصل وعدد الفصول.
//  4) مفاتيح i18n الجديدة موجودة في اللغتين (التكافؤ ar=en إلزامي — سابقة ج8
//     في review-list).
import { describe, expect, it, beforeAll, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { AgentDashboard } from '@renderer/app/AgentDashboard';
import { useStore } from '@renderer/state/store';
import { ar, en } from '@shared/i18n/index';
import type { ProjectMeta, Page, Chapter, AgentState } from '@shared/domain/types';
import type { AgentCommandRequest } from '@shared/contracts/ipc';

const settings = {
  locale: 'ar' as const,
  autonomy: 'L0' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  digitPolicy: 'preserve' as const,
};

const agentCommandMock = vi.fn(
  async (_req: AgentCommandRequest): Promise<{ parsed: { intent: string; scope: string; params: Record<string, unknown> } }> =>
    ({ parsed: { intent: 'run-pipeline', scope: 'chapter', params: {} } }),
);

beforeAll(() => {
  // (W11-E/قاتلة): بيئة act مدعومة رسمياً — كل ملفات tests/ui القائمة
  // (app/fx-bridge/find-replace…) تضبط هذا العلم؛ بدونه act خارج دلالاته
  // المضمونة وتظهر تحذيرات React 19 على stderr
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  (globalThis as unknown as { window: unknown }).window = globalThis;
  (globalThis as unknown as { zenith: unknown }).zenith = {
    appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
    queueList: async () => [],
    queueDecide: async () => ({ ok: true as const, openCount: 0 }),
    settingsGet: async () => settings,
    settingsSet: async (patch: Record<string, unknown>) => ({ ...settings, ...patch }),
    projectsList: async () => [],
    projectCreate: async () => ({ id: 'p1', name: 'مشروع', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'translation', sourceLang: 'ja', targetLang: 'ar', autonomy: 'L0', revision: 0 }),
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
    // القناة تحت الاختبار — موك قابل للعدّ والتحكم
    agentCommand: agentCommandMock,
    agentControl: async () => ({}),
    agentState: async () => ({}),
    exportRun: async () => ({}),
    on: () => () => {},
  };
});

const project: ProjectMeta = {
  id: 'p1',
  name: 'مشروع متعدد الفصول',
  dirPath: '/tmp/p1',
  createdAt: '',
  updatedAt: '',
  mode: 'translation',
  sourceLang: 'ja',
  targetLang: 'ar',
  autonomy: 'L0',
  revision: 0,
};

const chapters: Chapter[] = [
  { id: 'ch-first', title: 'الفصل الأول', order: 0, mode: null },
  { id: 'ch-second', title: 'الفصل الثاني', order: 1, mode: null },
];

function pageOf(id: string, chapterId: string, order: number): Page {
  return { id, chapterId, order, fileName: `${id}.png`, originalPath: `/tmp/p1/${id}.png`, width: 600, height: 900, hash: 'h', mode: null, status: 'imported' };
}

const pages: Page[] = [
  pageOf('pg-a1', 'ch-first', 0),
  pageOf('pg-b1', 'ch-second', 0),
  pageOf('pg-b2', 'ch-second', 1),
];

function agentStateWith(patch: Partial<AgentState>): AgentState {
  return {
    projectId: 'p1',
    task: 'idle',
    currentPageId: null,
    phase: null,
    detectedRegions: 0,
    completedOps: 0,
    failedOps: 0,
    pendingOps: 0,
    providerId: null,
    retryCount: 0,
    confidence: null,
    chapterProgress: { done: 0, total: 0 },
    reviewQueue: [],
    running: false,
    paused: false,
    autonomy: 'L0',
    currentJobId: null,
    // STAGE 06 · PHASE 05 (FR-T6-015): عضوا المستوى الجديدان في جهاز الحالة
    pendingApproval: null,
    awaitingPageConfirm: null,
    ...patch,
  };
}

function mountDashboard(): { container: HTMLElement; unmount: () => void } {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<AgentDashboard />);
  });
  return { container, unmount: () => act(() => root.unmount()) };
}

describe('STAGE 06 · PHASE 04 — استهداف الفصل المعروض في لوحة الوكيل (FR-T6-003/S6-C)', () => {
  it('صفحة معروضة من الفصل الثاني ⇒ الأمر يحمل ch-second لا chapters[0]', async () => {
    useStore.setState({
      currentProject: project,
      chapters,
      pages,
      currentPageId: 'pg-b1',
      agent: agentStateWith({ running: true, task: 'translating', currentJobId: 'job_live_12345678', chapterProgress: { done: 2, total: 5 } }),
    });
    agentCommandMock.mockClear();
    const { container, unmount } = mountDashboard();

    // خلية المهمة الجارية الحية (S6-A) والفصل المستهدف معروضتان — والنص
    // الحرفي المحكم للعدد (W11-E/ب: توكيد الصيغة المحايدة نحوياً حرفياً)
    expect(container.textContent).toContain('job_live_12345678'.slice(0, 18));
    expect(container.textContent).toContain('ch-second'.slice(0, 10));
    expect(container.textContent).toContain('عدد الفصول: 2');
    expect(container.textContent).toContain('2/5');

    // زر التنفيذ ⇒ القناة استُدعيت بفصل الصفحة المعروضة
    const runButton = container.querySelector('button.primary')!;
    expect(runButton).toBeTruthy();
    await act(async () => {
      runButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(agentCommandMock).toHaveBeenCalledTimes(1);
    expect(agentCommandMock.mock.calls[0]![0]).toMatchObject({
      projectId: 'p1',
      pageId: 'pg-b1',
      chapterId: 'ch-second',
    });
    // لا أثر للتخمين القديم إطلاقاً
    expect(agentCommandMock.mock.calls[0]![0].chapterId).not.toBe('ch-first');
    unmount();
    container.remove();
  });

  it('لا صفحة معروضة ⇒ chapterId=null (رفض التخمين لا أفضلية للأول)', async () => {
    useStore.setState({
      currentProject: project,
      chapters,
      pages,
      currentPageId: null,
      agent: agentStateWith({}),
    });
    agentCommandMock.mockClear();
    const { container, unmount } = mountDashboard();
    await act(async () => {
      container.querySelector('button.primary')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(agentCommandMock).toHaveBeenCalledTimes(1);
    expect(agentCommandMock.mock.calls[0]![0]).toMatchObject({ chapterId: null, pageId: null });
    // (W11-B/د) خلية التقدم عند السكون: قيمتها '—' — لا نسبة N/M داخل خلية
    // التقدم حصراً (خلية العمليات 0/0/0 المشروعة خارج الفحص)
    const progressCell = [...container.querySelectorAll('.state-cell')].find((el) =>
      el.textContent?.includes('تقدم التشغيل'),
    );
    expect(progressCell).toBeTruthy();
    expect(progressCell!.textContent).toContain('—');
    expect(progressCell!.textContent).not.toMatch(/\d+\/\d+/);
    unmount();
    container.remove();
  });

  it('(W9-D/م6-أ) حالة انتقالية: صفحة معروضة بلا قائمة صفحات ⇒ chapterId=null أمين لا انهيار', async () => {
    useStore.setState({
      currentProject: project,
      chapters,
      pages: [],
      currentPageId: 'pg-ghost',
      agent: agentStateWith({}),
    });
    agentCommandMock.mockClear();
    const { container, unmount } = mountDashboard();
    await act(async () => {
      container.querySelector('button.primary')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(agentCommandMock).toHaveBeenCalledTimes(1);
    expect(agentCommandMock.mock.calls[0]![0]).toMatchObject({ chapterId: null, pageId: 'pg-ghost' });
    unmount();
    container.remove();
  });

  it('مفاتيح i18n الجديدة موجودة في اللغتين (ar=en)', () => {
    expect(ar).toHaveProperty('agent.currentJob');
    expect(en).toHaveProperty('agent.currentJob');
    expect(ar).toHaveProperty('agent.targetChapter');
    expect(en).toHaveProperty('agent.targetChapter');
  });
});
