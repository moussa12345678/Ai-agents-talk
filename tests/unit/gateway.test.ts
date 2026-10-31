// اختبارات بوابة AI — مهلة/إعادة/ميزانية/استخدام/وسم الوهمي (PHASE 19/21)
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { AiError } from '@main/services/ai/errors';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext } from '../helpers/context';

function okChatResponse(content: string) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content } }],
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function enableOpenAiCompat(registry: ProviderRegistry) {
  return registry.upsert({
    id: 'test-openai',
    label: 'اختبار',
    kind: 'openai-compat',
    capabilities: ['translation', 'context'],
    production: true,
    enabled: true,
    baseUrl: 'https://fake.test/v1',
    model: 'test-model',
  });
}

describe('AiGateway', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('gateway-retries-with-backoff: 503 ثم 429 مع Retry-After ثم نجاح', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableOpenAiCompat(registry);
    await registry.setKey('test-openai', 'sk-x');
    const usage = new InMemoryUsageStore();
    const calls: string[] = [];
    const fetchMock = vi.fn(async () => {
      calls.push(`call-${calls.length}`);
      if (calls.length === 1) return new Response('boom', { status: 503 });
      if (calls.length === 2) return new Response('rate', { status: 429, headers: { 'Retry-After': '0' } });
      return okChatResponse('{"items":[{"id":"s0","text":"مرحبا","alternatives":[]}]}');
    });
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      usage,
      { timeoutMs: 5000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null },
      () => {},
      async () => {}, // sleep فوري
    );
    const res = await gw.call(
      'translation',
      { segments: [{ id: 's0', text: 'hello' }], sourceLang: 'en', targetLang: 'ar' },
      { runId: 'r1' },
    );
    expect(res.items[0]!.text).toBe('مرحبا');
    expect(calls.length).toBe(3); // محاولتان فاشلتان ثم نجاح
    expect(usage.rows.length).toBe(3); // استخدام لكل محاولة
    expect(usage.rows.filter((r) => r.status === 'error').length).toBe(2);
    expect(usage.rows.filter((r) => r.status === 'ok').length).toBe(1);
  });

  it('gateway-timeout-normalizes-error: مزود لا يجيب → AI_TIMEOUT', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableOpenAiCompat(registry);
    await registry.setKey('test-openai', 'sk-x');
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init?: any) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error(init.signal.reason?.message ?? 'This operation was aborted'), { name: 'AbortError' })));
      })),
    );
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 60, maxAttempts: 2, budgetUsd: null, maxRequestsPerRun: null },
      () => {},
      async () => {},
    );
    await expect(
      gw.call('translation', { segments: [{ id: 's0', text: 'x' }], sourceLang: 'en', targetLang: 'ar' }, { runId: 'r2' }),
    ).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
  });

  it('gateway-budget-guard: حد الطلبات يوقف النداء التالي قبل الشبكة', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableOpenAiCompat(registry);
    await registry.setKey('test-openai', 'sk-x');
    const fetchMock = vi.fn(async () => okChatResponse('{"items":[{"id":"s0","text":"نص","alternatives":[]}]}'));
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: 2 },
      () => {},
      async () => {},
    );
    const req = { segments: [{ id: 's0', text: 'x' }], sourceLang: 'en' as const, targetLang: 'ar' as const };
    await gw.call('translation', req, { runId: 'r3' });
    await gw.call('translation', req, { runId: 'r3' });
    await expect(gw.call('translation', req, { runId: 'r3' })).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED' });
    expect(fetchMock.mock.calls.length).toBe(2); // الثالث لم يصل للشبكة
  });

  it('gateway-capability-missing: لا مزود → AI_CAPABILITY_MISSING', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault()); // لا شيء مفعّل
    const gw = new AiGateway(registry, new InMemoryUsageStore());
    await expect(
      gw.call('detection', { image: { data: new Uint8Array([1]) } }, { runId: 'r4' }),
    ).rejects.toMatchObject({ code: 'AI_CAPABILITY_MISSING' });
  });

  it('mock-provider-labeled: وهمي موسوم production=false ونتائجه تحمل وسم الوهم', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const infos = registry.list();
    const mock = infos.find((p) => p.id === 'mock')!;
    expect(mock.production).toBe(false); // ← وسم صريح

    registry.upsert({ ...mock, enabled: true });
    const logs: string[] = [];
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null },
      (m) => logs.push(m),
      async () => {},
    );
    const res = await gw.call(
      'translation',
      { segments: [{ id: 's0', text: 'hello' }], sourceLang: 'en', targetLang: 'ar' },
      { runId: 'r5' },
    );
    expect(res.items[0]!.text).toContain('وهمي'); // النتيجة نفسها موسومة
    expect(logs.some((l) => l.includes('USING MOCK PROVIDER'))).toBe(true); // السجل يوسم
  });

  it('ai-auth: مفتاح خاطئ (401) غير قابل للإعادة', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableOpenAiCompat(registry);
    await registry.setKey('test-openai', 'sk-x');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('unauthorized', { status: 401 })));
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null },
      () => {},
      async () => {},
    );
    await expect(
      gw.call('translation', { segments: [{ id: 's0', text: 'x' }], sourceLang: 'en', targetLang: 'ar' }, { runId: 'r6' }),
    ).rejects.toMatchObject({ code: 'AI_AUTH', retryable: false });
  });

  it('أخطاء المستخدم عربية واضحة', () => {
    const e = new AiError('AI_BUDGET_EXCEEDED', 'cap', false);
    expect(e.userMessage('ar')).toContain('سقف');
    expect(e.userMessage('en')).toContain('cap'.replace('cap', 'Spending')); // رسالة إنجليزية
  });
});
