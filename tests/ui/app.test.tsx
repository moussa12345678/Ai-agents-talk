// @vitest-environment jsdom
// اختبار الواجهة (jsdom): RTL افتراضي + تنقل + مفاتيح i18n حية (PHASE 13/21)
import { describe, expect, it, beforeAll, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { App } from '@renderer/App';

// محاكاة كاملة لواجهة IPC (لا إلكترون هنا)
const settings = {
  locale: 'ar' as const,
  autonomy: 'L0' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  // P15 (B01-خطر-3 · C05-S11): AppSettings اتحاد مغلق — المترجم يجرد الموك كما
  // المتجر الحقيقي (كسر ترجمة إيجابي مقصود؛ نفس الالتزام الذي يحل store.ts:88-95).
  digitPolicy: 'preserve' as const,
};

const noop = () => {};
;(globalThis as any).window = globalThis;
(globalThis as any).zenith = {
  appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
    queueList: async () => [],
    queueDecide: async () => ({ ok: true as const, openCount: 0 }),
  settingsGet: async () => settings,
  settingsSet: async (patch: any) => ({ ...settings, ...patch }),
  projectsList: async () => [],
  projectCreate: async () => ({ id: 'p1', name: 'مشروع', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'L0', revision: 0 }),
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
  // P14-E05 (C04 §8-ب3): القناة صارت مستدعاة من PropertiesPanel (أول مستدعٍ إنتاجي)
  effectsValidate: async () => ({ ok: true, errors: [] }),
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
  on: () => () => {},
};

// React 19 act
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function render() {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => {
    root.render(React.createElement(App));
  });
  return { div, root };
}

describe('UI shell (jsdom)', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('الواجهة تبدأ عربية RTL مع عنوان التطبيق', async () => {
    const { div } = render();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(document.documentElement.dir).toBe('rtl');
    expect(div.textContent).toContain('استوديو زينيث للمانغا الذكي');
    expect(div.textContent).toContain('المحرر');
    expect(div.textContent).toContain('الإعدادات');
    expect(div.textContent).toContain('الرئيسية');
  });

  it('التنقل يبدل المحتوى (لوحة الوكيل)', async () => {
    const { div } = render();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    const agentBtn = [...div.querySelectorAll('button')].find((b) => b.textContent === 'الوكيل الذكي')!;
    expect(agentBtn).toBeTruthy();
    act(() => {
      agentBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(div.textContent).toContain('افتح مشروعاً من الرئيسية للبدء');
  });

  it('مفتاح i18n يظهر عربياً في الواجهة (تطبيق مباشر)', async () => {
    // إعادة التبويب للرئيسية (المخزن عالمي ويبقى بين الاختبارات)
    const { useStore } = await import('@renderer/state/store');
    useStore.setState({ tab: 'home' });
    const { div } = render();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(div.textContent).toContain('لا مشاريع بعد'); // dashboard.empty
  });
});
