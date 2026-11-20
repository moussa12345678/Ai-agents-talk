// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════════
// tests/ui/store-import-target-chapter-s6ab.test.tsx — S6-AB (MEDIUM):
// الاستيراد اليدوي (importImages/importTexts) كان يُسقِط دائماً على
// chapters[0] حتى لو كانت الصفحة المعروضة تابعة لفصل آخر — يُدخِل المحتوى
// الجديد في فصلٍ خاطئ في المشاريع متعددة الفصول.
// الإصلاح: اشتقاق chapterId من الصفحة المعروضة (نمط إغلاق S6-C في
// AgentDashboard.tsx) مع تراجع آمن إلى chapters[0] فقط بلا صفحة معروضة.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it, beforeAll, beforeEach, vi } from 'vitest';
import { useStore } from '@renderer/state/store';
import type { Page, ProjectMeta, Chapter } from '@shared/domain/types';
import type { PageState } from '@shared/contracts/ipc';

const PROJECT: ProjectMeta = {
  id: 'p1', name: 'مشروع S6-AB', dirPath: '/tmp/p1', createdAt: '', updatedAt: '',
  mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'L0', revision: 0,
};

const PG1: Page = {
  id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png',
  width: 1200, height: 1800, hash: 'h1', mode: 'editing', status: 'imported',
};
const PG2: Page = { ...PG1, id: 'pg2', chapterId: 'ch2', order: 1, fileName: 'p002.png', originalPath: '/tmp/p1/pages/p002.png' };
const CH1: Chapter = { id: 'ch1', title: 'الفصل الأول', order: 0, mode: 'editing' };
const CH2: Chapter = { ...CH1, id: 'ch2', title: 'الفصل الثاني', order: 1 };

const stateOf = (page: Page): PageState => ({
  page,
  layers: [],
  textBlocks: [],
  regions: [],
  masks: [],
});

const importRunCalls: { projectId: string; chapterId: string; source: unknown }[] = [];
const chapterCreateCalls: string[] = [];
const textImportCalls: { chapterId: string; entries: unknown }[] = [];

beforeAll(() => {
  (window as unknown as { zenith: unknown }).zenith = {
    settingsGet: async () => ({
      locale: 'ar', autonomy: 'L0', budgetUsd: null, maxRequestsPerRun: null,
      defaultMode: 'editing', devMockProvider: true, digitPolicy: 'preserve',
    }),
    projectsList: async () => [],
    projectOpen: async () => ({ project: PROJECT, chapters: [CH1, CH2], pages: [PG1, PG2] }),
    pageGet: async (pageId: string) => stateOf(pageId === 'pg1' ? PG1 : PG2),
    pageUpdateState: async () => {},
    historyList: async () => [],
    historyPush: async () => {},
    chapterCreate: async (_projectId: string, title: string) => {
      chapterCreateCalls.push(title);
      return { ...CH1, id: 'ch:new', order: 99 };
    },
    importRun: async (req: { projectId: string; chapterId: string; source: unknown }) => {
      importRunCalls.push(req);
      return { chapterId: req.chapterId, imported: ['a.png'], duplicates: [], missing: [], rejected: [] };
    },
    textImport: async (payload: { chapterId: string; entries: unknown }) => {
      textImportCalls.push(payload);
      return { applied: payload.entries ? 1 : 0 };
    },
    on: () => () => {},
  };
});

beforeEach(() => {
  useStore.setState({
    currentProject: PROJECT, chapters: [CH1, CH2], pages: [PG1, PG2], currentPageId: null,
    layers: [], textBlocks: [], regions: [], masks: [], selectedLayerId: null,
    editingTextBlockId: null, zoom: 1, tab: 'editor', locale: 'ar',
    historyLen: 0, redoLen: 0, toasts: [],
  });
  importRunCalls.length = 0;
  chapterCreateCalls.length = 0;
  textImportCalls.length = 0;
  vi.clearAllMocks();
});

describe('S6-AB — الاستيراد اليدوي يستهدف فصل الصفحة المعروضة (store.ts)', () => {
  it('importImages: الصفحة المعروضة من الفصل الثاني ⇒ الاستيراد في ch2 لا ch1', async () => {
    useStore.setState({ currentPageId: 'pg2' });
    await useStore.getState().importImages({ kind: 'folder', path: '/tmp/src' });
    expect(importRunCalls).toHaveLength(1);
    expect(importRunCalls[0]!.chapterId).toBe('ch2');
    expect(chapterCreateCalls).toHaveLength(0);
  });

  it('importImages: بلا صفحة معروضة ⇒ السلوك القديم محفوظ (الفصل الأول)', async () => {
    useStore.setState({ currentPageId: null });
    await useStore.getState().importImages({ kind: 'folder', path: '/tmp/src' });
    expect(importRunCalls).toHaveLength(1);
    expect(importRunCalls[0]!.chapterId).toBe('ch1');
    expect(chapterCreateCalls).toHaveLength(0);
  });

  it('importImages: لا فصول ولا صفحة ⇒ إنشاء فصل جديد (توافق تراجع)', async () => {
    useStore.setState({ chapters: [], pages: [], currentPageId: null });
    await useStore.getState().importImages({ kind: 'folder', path: '/tmp/src' });
    expect(chapterCreateCalls).toEqual(['الفصل الأول']);
    expect(importRunCalls[0]!.chapterId).toBe('ch:new');
  });

  it('importImages: صفحة معروضة وفصول تالفة (الفصل الأول غير موجود في القائمة) ⇒ فصل الصفحة المعروضة رقماً واحداً', async () => {
    useStore.setState({ currentPageId: 'pg2' });
    await useStore.getState().importImages({ kind: 'archive', path: '/tmp/src.cbz' });
    expect(importRunCalls[0]!.chapterId).toBe('ch2');
  });

  it('importTexts: الصفحة المعروضة من الفصل الثاني ⇒ الاستيراد في ch2 لا ch1', async () => {
    useStore.setState({ currentPageId: 'pg2' });
    await useStore.getState().importTexts([{ fileName: 'a.txt', content: 'نص' } as unknown as never]);
    expect(textImportCalls).toHaveLength(1);
    expect(textImportCalls[0]!.chapterId).toBe('ch2');
  });

  it('importTexts: بلا صفحة معروضة ⇒ السلوك القديم محفوظ (الفصل الأول)', async () => {
    useStore.setState({ currentPageId: null });
    await useStore.getState().importTexts([{ fileName: 'a.txt', content: 'نص' } as unknown as never]);
    expect(textImportCalls).toHaveLength(1);
    expect(textImportCalls[0]!.chapterId).toBe('ch1');
  });

  it('importTexts: بلا صفحة معروضة وبلا فصول ⇒ رفض أمين بلا نداء textImport', async () => {
    useStore.setState({ chapters: [], pages: [], currentPageId: null });
    await useStore.getState().importTexts([{ fileName: 'a.txt', content: 'نص' } as unknown as never]);
    expect(textImportCalls).toHaveLength(0);
    expect(useStore.getState().toasts.some((t) => t.kind === 'error')).toBe(true);
  });
});
