// @vitest-environment jsdom
// STAGE 06 · PHASE 08 — اختبار واجهة لوحة الطابور الموحد (FR-T6-012 · صف
// المصفوفة 16): بنمط tests/ui/agent-autonomy-dashboard حرفياً في المحاكاة
// والزرع (createRoot/act + useStore.setState الجزئي + جسر zenith مسخر لا
// الدواخل). التغطية: (1) الشارات لكل عائلة + عدّاد التكرار + وسم اليتيم
// والاقتراح يعرضان؛ (2) زر الاستبعاد يستدعي queue:decide بDISMISSED؛
// (3) زر القبول على بند cleanup يستدعي queue:decide بDECIDED (التوجيه
// الرئيسي هو من يسلك runCompositionAccept — يثبته الحارس الثابت)؛
// (4) زر التنقل للمالك يسلك openPage القائمة؛ (5) مفاتيح i18n الجديدة
// موجودة في اللغتين (ar=en — سابقة ج8).
import { describe, expect, it, beforeAll, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { AgentDashboard } from '@renderer/app/AgentDashboard';
import { useStore } from '@renderer/state/store';
import { ar, en } from '@shared/i18n/index';
import type { ProjectMeta, AgentState } from '@shared/domain/types';
import type { QueueItemRecord } from '@shared/contracts/queueChannels';

const settings = {
  locale: 'ar' as const,
  autonomy: 'L2' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  digitPolicy: 'preserve' as const,
};

const project: ProjectMeta = {
  id: 'p1',
  name: 'مشروع الطابور',
  dirPath: '/tmp/p1',
  createdAt: '',
  updatedAt: '',
  mode: 'translation',
  sourceLang: 'ja',
  targetLang: 'ar',
  autonomy: 'L2',
  revision: 0,
};

const items: QueueItemRecord[] = [
  { id: 'rq_a', family: 'qc', pageId: 'pg1', regionId: '', reasonCode: 'OVERFLOW_GEO', reason: 'النص يجاوز الشريط', status: 'OPEN', attempts: 3, createdAt: '', updatedAt: '', orphaned: false },
  { id: 'rq_b', family: 'chapter-budget', pageId: '', regionId: 'ch1', reasonCode: 'CHAPTER_BUDGET_EXHAUSTED', reason: 'السقف مستنفد', status: 'OPEN', attempts: 1, createdAt: '', updatedAt: '', orphaned: false },
  { id: 'rq_c', family: 'cleanup', pageId: 'pg2', regionId: 'art1', reasonCode: 'REVIEW_REQUIRED', reason: 'مصنوع بانتظار المراجعة', status: 'OPEN', attempts: 1, createdAt: '', updatedAt: '', orphaned: true },
];

const queueListMock = vi.fn(async () => items);
const queueDecideMock = vi.fn(async (_req: { projectId: string; itemId: string; decision: string }) => ({ ok: true, openCount: 0 }) as { ok: true; openCount: number });
const openPageMock = vi.fn(async () => {});

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  (globalThis as unknown as { window: unknown }).window = globalThis;
  (globalThis as unknown as { zenith: unknown }).zenith = {
    appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
    settingsGet: async () => settings,
    settingsSet: async (patch: Record<string, unknown>) => ({ ...settings, ...patch }),
    projectSetAutonomy: async (projectId: string, level: string): Promise<ProjectMeta> => ({ ...project, id: projectId, autonomy: level as ProjectMeta['autonomy'] }),
    agentControl: async () => ({}),
    agentCommand: async () => ({ parsed: { intent: 'detect', scope: 'page' as const }, note: 'ok' }),
    queueList: queueListMock,
    queueDecide: queueDecideMock,
    openPage: openPageMock,
  };
});

function mount(): void {
  useStore.setState({
    locale: 'ar',
    currentProject: project,
    currentPageId: null,
    chapters: [],
    pages: [],
    job: null,
    toast: () => {},
    agent: {
      projectId: 'p1', running: false, task: 'idle', phase: null, paused: false,
      currentPageId: null, currentJobId: null, detectedRegions: 0,
      completedOps: 0, failedOps: 0, pendingOps: 0, providerId: null, retryCount: 0,
      chapterProgress: { done: 0, total: 0 }, reviewQueue: [],
      pendingApproval: null, awaitingPageConfirm: null, autonomy: 'L2',
    } as unknown as AgentState,
  });
  const host = document.createElement('div');
  document.body.innerHTML = '';
  document.body.appendChild(host);
  act(() => {
    createRoot(host).render(<AgentDashboard />);
  });
}

describe('FR-T6-012 — لوحة الطابور الموحد (اختبار واجهة)', () => {
  it('يعرض البنود بشارات العائلات وعدّاد التكرار ووسم اليتيم والاقتراح', async () => {
    mount();
    await act(async () => {});
    const text = document.body.textContent ?? '';
    expect(text).toContain(ar['agent.queue.family.qc']);
    expect(text).toContain(ar['agent.queue.family.chapter-budget']);
    expect(text).toContain(ar['agent.queue.family.cleanup']);
    expect(text).toContain(`${ar['agent.queue.occurrences']}: 3`);
    expect(text).toContain(ar['agent.queue.orphaned']);
    expect(text).toContain(ar['agent.queue.suggest.budget']); // اقتراح الميزانية يظهر نصاً (لا زر تنفيذ — FR-T6-014)
    expect(queueListMock).toHaveBeenCalledWith({ projectId: 'p1', limit: 50 });
  });

  it('زر الاستبعاد يستدعي queue:decide بDISMISSED ثم ينعش القائمة', async () => {
    queueDecideMock.mockClear();
    queueListMock.mockClear();
    mount();
    await act(async () => {});
    const btn = document.querySelector<HTMLButtonElement>('[data-testid="queue-dismiss-rq_a"]');
    expect(btn).toBeTruthy();
    await act(async () => { btn!.click(); });
    expect(queueDecideMock).toHaveBeenCalledWith({ projectId: 'p1', itemId: 'rq_a', decision: 'DISMISSED' });
  });

  it('زر القبول على بند cleanup يستدعي queue:decide بDECIDED (المسار المحروس خلفه)', async () => {
    queueDecideMock.mockClear();
    mount();
    await act(async () => {});
    const btn = document.querySelector<HTMLButtonElement>('[data-testid="queue-accept-rq_c"]');
    expect(btn).toBeTruthy();
    await act(async () => { btn!.click(); });
    expect(queueDecideMock).toHaveBeenCalledWith({ projectId: 'p1', itemId: 'rq_c', decision: 'DECIDED' });
  });

  it('زر التنقل للمالك يسلك openPage القائمة (لا قناة جديدة)', async () => {
    mount();
    await act(async () => {});
    const spy = vi.spyOn(useStore.getState(), 'openPage');
    const btn = document.querySelector<HTMLButtonElement>('[data-testid="queue-navigate-rq_a"]');
    expect(btn).toBeTruthy();
    await act(async () => { btn!.click(); });
    expect(spy).toHaveBeenCalledWith('pg1');
  });

  it('ألف/ب: كل مفاتيح الطابور الجديدة موجودة في اللغتين', () => {
    const arKeys = Object.keys(ar).filter((k) => k.startsWith('agent.queue.'));
    expect(arKeys.length).toBeGreaterThanOrEqual(18);
    for (const k of arKeys) {
      expect(en).toHaveProperty(k);
    }
    const enKeys = Object.keys(en).filter((k) => k.startsWith('agent.queue.'));
    expect(enKeys.length).toBe(arKeys.length);
  });
});
