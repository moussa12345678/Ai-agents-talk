// @vitest-environment jsdom
// اختبار الواجهة (jsdom): شارة مستوى الاستقلالية في بطاقات المشاريع
// (STAGE 06 · PHASE 05 · FR-T6-015 · W15-F/م8): مستوى كل مشروع ظاهر في
// لوحة المشاريع من ProjectMeta الحي (المطبَّع عند القراءة) — قبل هذا لم
// يعرض المستوى في أي مكان خارج لوحة الوكيل، وكان تحديث المتجر بلا قارئ.
import { describe, expect, it, beforeAll } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { Dashboard } from '@renderer/app/Dashboard';
import { useStore } from '@renderer/state/store';
import type { ProjectMeta } from '@shared/domain/types';

const settings = {
  locale: 'ar' as const,
  autonomy: 'L0' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  digitPolicy: 'preserve' as const,
};

const project = (autonomy: ProjectMeta['autonomy'], id: string, name: string): ProjectMeta => ({
  id, name, dirPath: `/tmp/${id}`, createdAt: '', updatedAt: '', mode: 'translation', sourceLang: 'ja', targetLang: 'ar', autonomy, revision: 0,
});

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  (globalThis as unknown as { window: unknown }).window = globalThis;
  (globalThis as unknown as { zenith: unknown }).zenith = {
    appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
    settingsGet: async () => settings,
    settingsSet: async (patch: Record<string, unknown>) => ({ ...settings, ...patch }),
    projectsList: async () => [],
    projectCreate: async () => project('L0', 'p-new', 'جديد'),
    projectOpen: async () => ({ project: {}, chapters: [], pages: [] }),
    projectSave: async () => ({ revision: 1 }),
    projectClose: async () => {},
    projectBackup: async () => ({ file: '/tmp/b.zip' }),
    projectSetMode: async () => {},
    projectSetAutonomy: async (_id: string, level: string) => project(level as ProjectMeta['autonomy'], 'p1', 'أحدهم'),
    chapterList: async () => [],
    chapterCreate: async () => ({ id: 'c', title: '', order: 0, mode: null }),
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
    agentCommand: async () => ({ parsed: { intent: 'stop', scope: 'project', params: {} }, note: '' }),
    agentControl: async () => ({}),
    agentState: async () => ({}),
    exportRun: async () => ({}),
    on: () => () => {},
  };
});

function mountDashboard(): { container: HTMLElement; unmount: () => void } {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<Dashboard />);
  });
  return { container, unmount: () => act(() => root.unmount()) };
}

describe('STAGE 06 · PHASE 05 — شارة مستوى الاستقلالية في بطاقات المشاريع (FR-T6-015/W15-F/م8)', () => {
  it('كل بطاقة تعرض تسمية مستوى مشروعها (L2/L4) — والتحديث عبر المتجر يظهر فوراً', async () => {
    useStore.setState({
      projects: [project('L2', 'p1', 'مشروع الترجمة'), project('L4', 'p2', 'المشروع الصامت')],
      currentProject: null,
    });
    const { container, unmount } = mountDashboard();
    const text = container.textContent ?? '';
    // تسميتا المستويين من i18n (ar): L2 تأكيد لكل صفحة · L4 صامت
    expect(text).toContain('L2 — تأكيد لكل صفحة');
    expect(text).toContain('L4 — صامت (طابور مؤجل)');
    // لا تسمية مستوى لم يُزر (L0/L1/L3 غير موجودة في المشاريع)
    expect(text).not.toContain('L0 — اقتراح فقط');
    unmount();
    container.remove();

    // التحديث عبر المتجر (نمط projectSetAutonomy في لوحة الوكيل) ينعكس هنا
    useStore.setState({
      projects: [project('L3', 'p1', 'مشروع الترجمة'), project('L4', 'p2', 'المشروع الصامت')],
    });
    const second = mountDashboard();
    expect(second.container.textContent ?? '').toContain('L3 — فصل ذاتي بطابور');
    second.unmount();
    second.container.remove();
  });
});
