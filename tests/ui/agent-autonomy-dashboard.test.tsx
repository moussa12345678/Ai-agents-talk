// @vitest-environment jsdom
// اختبار الواجهة (jsdom): مستويات الاستقلالية في لوحة الوكيل — FR-T6-015/S6-N
// (مصفوفة القبول 11 — الطبقة البصرية). بنمط tests/ui/agent-dashboard-targeting
// حرفياً في المحاكاة والزرع (createRoot/act + useStore.setState الجزئي).
// ─────────────────────────────────────────────────────────────────────────────
// التغطية:
//  1) محدد مستوى المشروع يعرض قيمة ProjectMeta الحية وتغييره يستدعي
//     projectSetAutonomy (الكاتب الوحيد) ويحدّث المتجر.
//  2) خلية «بانتظار تأكيدك» (L1): تعرض الأمر وزرا نفّذ/ألغِ يسلكان
//     agentControl('confirm'/'discard').
//  3) خلية «موافقة الصفحة التالية» (L2): تعرض k من N وزر الموافقة يسلك
//     agentControl('confirm').
//  4) غياب الحالتين ⇒ لا خلايا (لا وهم انتظار عند السكون).
//  5) مفاتيح i18n الجديدة موجودة في اللغتين (ar=en — سابقة ج8).
import { describe, expect, it, beforeAll, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { AgentDashboard } from '@renderer/app/AgentDashboard';
import { useStore } from '@renderer/state/store';
import { ar, en } from '@shared/i18n/index';
import type { ProjectMeta, AgentState } from '@shared/domain/types';

const settings = {
  locale: 'ar' as const,
  autonomy: 'L0' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  digitPolicy: 'preserve' as const,
};

const projectSetAutonomyMock = vi.fn(async (projectId: string, level: string): Promise<ProjectMeta> => ({
  ...project,
  autonomy: level as ProjectMeta['autonomy'],
  id: projectId,
}));

const agentControlMock = vi.fn(async () => ({}));

const project: ProjectMeta = {
  id: 'p1',
  name: 'مشروع المستويات',
  dirPath: '/tmp/p1',
  createdAt: '',
  updatedAt: '',
  mode: 'translation',
  sourceLang: 'ja',
  targetLang: 'ar',
  autonomy: 'L2',
  revision: 0,
};

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  (globalThis as unknown as { window: unknown }).window = globalThis;
  (globalThis as unknown as { zenith: unknown }).zenith = {
    appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
    queueList: async () => [],
    queueDecide: async () => ({ ok: true as const, openCount: 0 }),
    settingsGet: async () => settings,
    settingsSet: async (patch: Record<string, unknown>) => ({ ...settings, ...patch }),
    projectsList: async () => [project],
    projectCreate: async () => project,
    projectOpen: async () => ({ project: {}, chapters: [], pages: [] }),
    projectSave: async () => ({ revision: 1 }),
    projectClose: async () => {},
    projectBackup: async () => ({ file: '/tmp/b.zip' }),
    projectSetMode: async () => {},
    // القناة تحت الاختبار — كاتب مستوى المشروع الوحيد
    projectSetAutonomy: projectSetAutonomyMock,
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
    agentCommand: async () => ({ parsed: { intent: 'detect', scope: 'chapter', params: {} }, note: '' }),
    // قناة الإشراف الموسعة — confirm/discard تحت الاختبار
    agentControl: agentControlMock,
    agentState: async () => ({}),
    exportRun: async () => ({}),
    on: () => () => {},
  };
});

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
    autonomy: 'L2',
    currentJobId: null,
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

describe('STAGE 06 · PHASE 05 — مستويات الاستقلالية في لوحة الوكيل (FR-T6-015/S6-N)', () => {
  it('محدد المستوى: يعرض قيمة ProjectMeta الحية (لا مرآة الوكيل — شاهد المصدر بالتفاضل) والتغيير يستدعي الكاتب الوحيد ويحدّث المتجر', async () => {
    // (W14-F/م6) شاهد المصدر: المرآة تحمل L4 والمشروع L2 — المحدد يعرض L2 حصراً
    useStore.setState({
      currentProject: project,
      projects: [project],
      chapters: [],
      pages: [],
      currentPageId: null,
      agent: agentStateWith({ autonomy: 'L4' }),
    });
    projectSetAutonomyMock.mockClear();
    const { container, unmount } = mountDashboard();
    const select = container.querySelector('[data-testid="autonomy-select"]') as HTMLSelectElement;
    expect(select).toBeTruthy();
    expect(select.value).toBe('L2'); // من currentProject لا من agent.autonomy (المرآة L4 خُذلت)
    // خيارات الاتحاد الخمسة كاملة
    expect([...select.querySelectorAll('option')].map((o) => o.getAttribute('value'))).toEqual(['L0', 'L1', 'L2', 'L3', 'L4']);
    await act(async () => {
      select.value = 'L3';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(projectSetAutonomyMock).toHaveBeenCalledTimes(1);
    expect(projectSetAutonomyMock.mock.calls[0]).toEqual(['p1', 'L3']);
    // المتجر يتحدث بالميتا المرجعة: currentProject **و** قائمة projects (W14-F/م7)
    expect(useStore.getState().currentProject!.autonomy).toBe('L3');
    expect(useStore.getState().projects.find((p) => p.id === 'p1')!.autonomy).toBe('L3');
    unmount();
    container.remove();
  });

  it('خلية L1 «بانتظار تأكيدك»: تعرض الأمر — نفّذ/ألغِ يسلكان confirm/discard', async () => {
    useStore.setState({
      currentProject: project,
      chapters: [],
      pages: [],
      currentPageId: null,
      agent: agentStateWith({ pendingApproval: { command: 'نضّد هذا الفصل', intent: 'typeset', scope: 'chapter' } }),
    });
    agentControlMock.mockClear();
    const { container, unmount } = mountDashboard();
    const cell = container.querySelector('[data-testid="pending-approval"]')!;
    expect(cell).toBeTruthy();
    expect(cell.textContent).toContain('نضّد هذا الفصل');
    const buttons = [...cell.querySelectorAll('button')];
    expect(buttons).toHaveLength(2);
    await act(async () => {
      buttons[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true })); // نفّذ
    });
    expect(agentControlMock).toHaveBeenCalledWith('confirm');
    await act(async () => {
      buttons[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true })); // ألغِ
    });
    expect(agentControlMock).toHaveBeenCalledWith('discard');
    unmount();
    container.remove();
  });

  it('خلية L2 «موافقة الصفحة التالية»: تعرض k من N — الموافقة تسلك confirm', async () => {
    useStore.setState({
      currentProject: project,
      chapters: [],
      pages: [],
      currentPageId: null,
      agent: agentStateWith({ running: true, task: 'detecting', awaitingPageConfirm: { projectId: project.id, pageId: 'pg-abcdef123456', index: 2, total: 5 } }),
    });
    agentControlMock.mockClear();
    const { container, unmount } = mountDashboard();
    const cell = container.querySelector('[data-testid="page-confirm"]')!;
    expect(cell).toBeTruthy();
    expect(cell.textContent).toContain('2/5');
    expect(cell.textContent).toContain('pg-abcdef12'); // مقطوع للعرض
    await act(async () => {
      cell.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(agentControlMock).toHaveBeenCalledWith('confirm');
    unmount();
    container.remove();
  });

  it('السكون: لا خليتا انتظار إطلاقاً (لا وهم موافقة معلقة)', () => {
    useStore.setState({ currentProject: project, chapters: [], pages: [], currentPageId: null, agent: agentStateWith({}) });
    const { container, unmount } = mountDashboard();
    expect(container.querySelector('[data-testid="pending-approval"]')).toBeNull();
    expect(container.querySelector('[data-testid="page-confirm"]')).toBeNull();
    unmount();
    container.remove();
  });

  it('مفاتيح i18n الجديدة موجودة في اللغتين (ar=en إلزامي)', () => {
    const keys = [
      'settings.autonomyDefault',
      'agent.autonomy.level',
      'agent.autonomy.L0',
      'agent.autonomy.L1',
      'agent.autonomy.L2',
      'agent.autonomy.L3',
      'agent.autonomy.L4',
      'agent.pending.title',
      'agent.pending.confirm',
      'agent.pending.discard',
      'agent.pageConfirm.title',
      'agent.pageConfirm.approve',
    ];
    for (const k of keys) {
      expect(ar[k as keyof typeof ar], `ar يفتقد ${k}`).toBeTruthy();
      expect(en[k as keyof typeof en], `en يفتقد ${k}`).toBeTruthy();
    }
  });
});
