// @vitest-environment jsdom
// P16-CP1 (F02-a): اختبارات نافذة الانهيار ≤500ms + خمول 500ms في المتجر
// (schedulePersist max-wait) — هنا في tests/ui لأنها تحتاج jsdom + @renderer
// (web tsconfig: DOM lib + مسار @renderer) بينما core.test.ts يعمل تحت node config.
import { describe, expect, it, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { useStore } from '@renderer/state/store';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle, TextBlock, Layer, Page, ProjectMeta } from '@shared/domain/types';

describe('P16-CP1 — F02-a: نافذة الانهيار ≤500ms + خمول 500ms (schedulePersist max-wait)', () => {
  const settings = {
    locale: 'ar' as const, autonomy: 'manual' as const, budgetUsd: null, maxRequestsPerRun: null,
    defaultMode: 'editing' as const, devMockProvider: true, digitPolicy: 'preserve' as const,
  };
  const pageUpdateCalls: { pageId: unknown; patch: unknown }[] = [];
  const historyPushCalls: Record<string, unknown>[] = [];
  const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع CP1', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
  const PAGES: Page[] = [
    { id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported' },
  ];

  beforeAll(() => {
    (window as unknown as { zenith: unknown }).zenith = {
      settingsGet: async () => settings,
      projectsList: async () => [],
      pageUpdateState: async (pageId: unknown, patch: unknown) => { pageUpdateCalls.push({ pageId, patch }); },
      historyPush: async (entry: Record<string, unknown>) => { historyPushCalls.push(entry); },
      on: () => () => {},
    };
  });
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function plant(text: string) {
    const layer: Layer = { id: 'L1', pageId: 'pg1', kind: 'text', name: 'نص 1', order: 10, visible: true, opacity: 1, origin: 'user', bbox: { x: 60, y: 60, w: 360, h: 140 } };
    const tb: TextBlock = { id: 'tb:L1', layerId: 'L1', regionId: null, text, style: { ...DEFAULT_TEXT_STYLE } as TextStyle, renderedAt: null };
    useStore.setState({
      currentProject: PROJECT, pages: PAGES, currentPageId: 'pg1',
      layers: [layer], textBlocks: [tb], regions: [], masks: [],
      selectedLayerId: 'L1', editingTextBlockId: null, zoom: 1, tab: 'editor', locale: 'ar', historyLen: 0, redoLen: 0, toasts: [],
    });
  }
  async function fresh() {
    await useStore.getState().init(); // مكدس جديد + تصفير مؤقتات التأجيل (عزل الاختبارات — نمط D07)
    pageUpdateCalls.length = 0;
    historyPushCalls.length = 0;
  }
  const type = (t: string) => useStore.getState().updateTextBlock('tb:L1', { text: t });

  it('نبضة واحدة: 499ms ⇒ صفر كتابة · +1ms ⇒ كتابة واحدة (خمول 500ms كما كان)', async () => {
    await fresh();
    plant('');
    type('a');
    await vi.advanceTimersByTimeAsync(499);
    expect(pageUpdateCalls.length).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(pageUpdateCalls.length).toBe(1);
    expect(pageUpdateCalls[0]!.pageId).toBe('pg1');
  });

  it('40 ضغطة متصلة @160ms: 8 تدفقات خلال 6.32s (كانت صفراً — F02/S3) والجريان يبقى مفتوحاً (صفر صفوف)', async () => {
    await fresh();
    plant('');
    let txt = '';
    for (let i = 0; i < 40; i++) {
      txt += 'س';
      type(txt);
      await vi.advanceTimersByTimeAsync(160);
    }
    // المنطق الحسابي تحت مؤقتات وهمية: التدفق عند أول ضغطة بعد ≥500ms من أول-وقت النافذة
    // ⇒ ضغطات 4،9،14،19،24،29،34،39 (كل 640ms) = 8 تدفقات:
    expect(pageUpdateCalls.length).toBe(8);
    // التدفق لا يختم الجريان — صفر صفوف وعمق واحد مدموج (×40):
    expect(historyPushCalls.length).toBe(0);
    expect(useStore.getState().historyLen).toBe(1);
    // آخر كتابة تدفق عند الضغطة 39 بعد جهاز الحالة (الكتابة يجري بعد set):
    const last = (pageUpdateCalls[7]!.patch as { textBlocks: TextBlock[] }).textBlocks;
    expect(last.find((x) => x.id === 'tb:L1')!.text).toBe('س'.repeat(40));
    // الفاصل يختم ويكتب الصف (×40) كما في C04:
    useStore.getState().closeEditRun();
    expect(historyPushCalls.length).toBe(1);
    expect(String(historyPushCalls[0]!.label)).toContain('(×40)');
  });
});
