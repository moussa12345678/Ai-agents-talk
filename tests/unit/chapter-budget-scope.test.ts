// STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): ميكانيكا نطاق ميزانية الفصل داخل البوابة —
// تجميع عبر runIds + تقديرات pending + fail-closed عند سقف null بمزود حقيقي + حجز المهلة
// المحتملة الفوترة بلا إعادة عمياء. مرآة بيئة gateway.test.ts حرفياً (قاعدة 20: فوق
// fetch مزيف — لا جودة مزود حقيقية تدّعى هنا؛ السباكة وحدها هي المشهود عليها).
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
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

const OK_BODY = '{"items":[{"id":"s0","text":"نص","alternatives":[]}]}';

/** مزود production حقيقي الشكل بتسعير معلوم — 0.06$ للنداء الواحد (قطعة واحدة) */
function enablePricedOpenAi(registry: ProviderRegistry) {
  return registry.upsert({
    id: 'test-priced',
    label: 'مسعّر',
    kind: 'openai-compat',
    capabilities: ['translation', 'context'],
    production: true,
    enabled: true,
    baseUrl: 'https://fake.test/v1',
    model: 'test-model',
    pricing: { translation: 0.06, context: 0.06 },
  });
}

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

const REQ = { segments: [{ id: 's0', text: 'x' }], sourceLang: 'en' as const, targetLang: 'ar' as const };

describe('chapter budget scope — AiGateway (FR-T6-016 · S6-O)', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('scope-aggregation-across-runids: مهمات N مختلفة على الفصل نفسه تتجمع في سقف واحد — الثالثة تُرفض بصفر شبكة', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    const fetchMock = vi.fn(async () => okChatResponse(OK_BODY));
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.12 },
      () => {},
      async () => {},
    );
    // مهمتا صفحتين مختلفتين (job:1/job:2) + نداء وكيل (agent:p) — كلها الفصل c1
    await gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' });
    await gw.call('translation', REQ, { runId: 'job:2', budgetScope: 'chapter:c1' });
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ requests: 2, costUsd: 0.12, pendingRequests: 0, pendingCostUsd: 0 });
    // الثالثة: التجميع يرى 0.12 ≥ 0.12 ⇒ رفض مصنّف قبل الشبكة (كان يمر في السقف المنفصل — S6-O)
    await expect(gw.call('translation', REQ, { runId: 'agent:p', budgetScope: 'chapter:c1' })).rejects.toMatchObject({
      code: 'AI_BUDGET_EXCEEDED',
      message: expect.stringContaining('CHAPTER_BUDGET_EXHAUSTED'),
    });
    expect(fetchMock.mock.calls.length).toBe(2); // الثالثة لم تصل للشبكة قط
  });

  it('scope-isolation: فصلان متوازيان لا يتقاسمان السقف — عدّاد كل فصل مستقل', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    const fetchMock = vi.fn(async () => okChatResponse(OK_BODY));
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {},
    );
    await gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' });
    // الفصل الثاني: عدّاده من الصفر — يمر رغم استنفاد الأول
    await gw.call('translation', REQ, { runId: 'job:9', budgetScope: 'chapter:c2' });
    expect(gw.chapterUsage('chapter:c1').costUsd).toBe(0.06);
    expect(gw.chapterUsage('chapter:c2').costUsd).toBe(0.06);
    await expect(gw.call('translation', REQ, { runId: 'job:2', budgetScope: 'chapter:c1' })).rejects.toMatchObject({
      message: expect.stringContaining('CHAPTER_BUDGET_EXHAUSTED'),
    });
    expect(fetchMock.mock.calls.length).toBe(2);
  });

  it('pending-reservation: نداءان متوازيان على الفصل — الأول يحجز والثاني يُرفض قبل الشبكة (لا تجاوز تزامني)', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    let release!: () => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(okChatResponse(OK_BODY));
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {},
    );
    // نداءان طائران معاً على نفس الفصل (مهمتان حيتان — الواقع المفترض من S6-AA)
    const first = gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' });
    const secondPromise = gw.call('translation', REQ, { runId: 'job:2', budgetScope: 'chapter:c1' });
    // (نظافة الالتقاط): الرفض يقع قبل انتظارنا له — نلتقطه فوراً فلا رمي غير ملتقط
    const secondErr = secondPromise.catch((e) => e);
    await new Promise((r) => setTimeout(r, 20)); // الأول حجز تقديره (pending 0.06)
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ pendingRequests: 1, pendingCostUsd: 0.06 });
    // الثاني: cost 0 + pending 0.06 ≥ cap 0.06 ⇒ رفض قبل الشبكة — الحجز هو الذي أمسكه
    // (بلا حجز كان كلاهما يجتاز الفحص بcost=0 ثم يتجاوزان السقف معاً — فجوة pending)
    const err = (await secondErr) as Error;
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({
      code: 'AI_BUDGET_EXCEEDED',
      message: expect.stringContaining('CHAPTER_BUDGET_EXHAUSTED'),
    });
    expect(fetchMock.mock.calls.length).toBe(1);
    release!();
    await expect(first).resolves.toBeTruthy();
    // بعد التسوية: pending صفر والتكلفة الفعلية 0.06 (التقدير تحرّر والفعلي ثبت)
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ requests: 1, costUsd: 0.06, pendingRequests: 0, pendingCostUsd: 0 });
  });

  it('fail-closed-null-cap-production: سقف فصل null + مزود حقيقي ⇒ CHAPTER_BUDGET_REQUIRED قبل أي fetch + صف blocked بلا عدّاد', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    const fetchMock = vi.fn(async () => okChatResponse(OK_BODY));
    vi.stubGlobal('fetch', fetchMock);
    const usage = new InMemoryUsageStore();
    const gw = new AiGateway(
      registry,
      usage,
      // chapterBudgetUsd غائبة تماماً — العقد الاختياري يكملها null (فشل مغلق)
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null },
      () => {},
      async () => {},
    );
    await expect(gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' })).rejects.toMatchObject({
      code: 'AI_BUDGET_EXCEEDED',
      message: expect.stringContaining('CHAPTER_BUDGET_REQUIRED'),
    });
    expect(fetchMock.mock.calls.length).toBe(0); // صفر شبكة — الرفض قبل أي fetch قطعاً
    // صف blocked يوثّق الرفض (مرآة recordBlocked في S5-003) بلا أي عدّاد فصلي
    const blocked = usage.rows.filter((r) => r.status === 'blocked');
    expect(blocked.length).toBe(1);
    expect(blocked[0]!.runId).toBe('job:1');
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ requests: 0, costUsd: 0, pendingRequests: 0, pendingCostUsd: 0 });
  });

  it('mock-exempt-null-cap: المزود الوهمي معفى من الرفض الاحترازي — أرضيات mock الحية لا تُمس', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enableMock(registry);
    const fetchMock = vi.fn(async () => okChatResponse(OK_BODY));
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null },
      () => {},
      async () => {},
    );
    // سقف فصل null + scope + مزود production=false ⇒ النداء يمضي (قاعدة 20:
    // فوق وهمي موسوم — لا فاتورة حقيقية تُخشى)
    const res = await gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' });
    expect(res).toBeTruthy();
    expect(fetchMock.mock.calls.length).toBe(0); // المزود الوهمي المدمج لا يفتح شبكة أصلاً — القيمة الحتمية
    expect(gw.chapterUsage('chapter:c1').requests).toBe(1);
  });

  it('timeout-hold-no-blind-retry: مهلة على نداء فصلي ⇒ محاولة واحدة بالضبط + التقدير ملتزم في السقف + التالي يُرفض', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init?: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error(init.signal?.reason?.message ?? "This operation was aborted"), { name: "AbortError" })));
      })),
    );
    const usage = new InMemoryUsageStore();
    const gw = new AiGateway(
      registry,
      usage,
      { timeoutMs: 60, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {},
    );
    const fetchWithCount = vi.mocked(globalThis.fetch);
    // المهلة قد تكون نُفِّذت خدمياً (قابلة للفوترة) ⇒ لا إعادة عمياء على نداء فصلي
    await expect(
      gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' }),
    ).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
    expect(fetchWithCount.mock.calls.length).toBe(1); // محاولة واحدة بالضبط (إعادة القديمة بشاهدها أدناه)
    // التقدير ملتزم في سقف الفصل (حجز محافظ — مرآة settled-timeout-unsettled)
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ requests: 1, costUsd: 0.06, pendingRequests: 0 });
    // تمايز موثق (W2-C/م6-7): صف التاريخ يعرض المجهول كما هو (status=error وcostUsd=null)
    // بينما السقف يحتاط بالتقدير — التاريخ لا يدّعي فاتورة والعدّاد لا يفرّط
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]!.status).toBe('error');
    expect(usage.rows[0]!.costUsd).toBe(null);
    // النداء الفصلي التالي يُرفض — المهلة أكلت السقف احترازياً
    await expect(gw.call('translation', REQ, { runId: 'job:2', budgetScope: 'chapter:c1' })).rejects.toMatchObject({
      message: expect.stringContaining('CHAPTER_BUDGET_EXHAUSTED'),
    });
    expect(fetchWithCount.mock.calls.length).toBe(1);
  });

  it('no-scope-keeps-legacy: بلا budgetScope يبقى سلوك runId المفرد السابق — العدادات لا تتقاطع', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    const fetchMock = vi.fn(async () => okChatResponse(OK_BODY));
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {},
    );
    // نفس السقف الفصلي الضيق 0.06 لكن بلا نطاق: كل runId عدّاده الخاص — الثلاثة تمضي
    // (هذا سلوك S6-O نفسه موثقاً كشاهد مضاد: القانون يسري بالنطاق حصراً)
    await gw.call('translation', REQ, { runId: 'job:1' });
    await gw.call('translation', REQ, { runId: 'job:2' });
    await gw.call('translation', REQ, { runId: 'agent:p' });
    expect(fetchMock.mock.calls.length).toBe(3);
    expect(gw.chapterUsage('chapter:c1').requests).toBe(0);
  });

  it('recheck-between-attempts (FR-T6-016/ج): المحاولة الثانية داخل نداء واحد ترى سقف الفصل المستهلك بين المحاولتين فتُرفض قبل fetch جديد', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    let releaseSleep!: () => void;
    const sleepGate = new Promise<void>((r) => {
      releaseSleep = r;
    });
    const fetchMock = vi.fn(async () => {
      // النداء الأول على الإطلاق (محاولة B الأولى): 503 قابل للإعادة؛ كل تالٍ (نداء A): نجاح
      if (fetchMock.mock.calls.length === 1) return new Response('boom', { status: 503 });
      return okChatResponse(OK_BODY);
    });
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {
        await sleepGate; // backoff خلف بوابتنا — نتحكم بزمنه
      },
    );
    // نداء B: المحاولة 1 تجتاز الفحص (cost 0) ⇒ 503 ⇒ تسوية error تحرر الحجز ⇒ backoff
    const bErr = gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' }).catch((e) => e);
    await new Promise((r) => setTimeout(r, 25)); // المحاولة 1 عبرت وسُوّيت — pending صفر
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ requests: 1, costUsd: 0, pendingRequests: 0 });
    // نداء A أثناء backoff النداء B: يستهلك السقف كاملاً (0.06) ويُسوّى
    await gw.call('translation', REQ, { runId: 'job:2', budgetScope: 'chapter:c1' });
    expect(gw.chapterUsage('chapter:c1').costUsd).toBe(0.06);
    releaseSleep();
    // المحاولة 2 من B: «إعادة الفحص قبل كل محاولة مدفوعة» ترى 0.06 ≥ 0.06 ⇒ رفض
    // مصنّف قبل أي fetch جديد (هذا هو شاهد البند ج الذي ليس غيره)
    const err = (await bErr) as Error;
    expect(err).toMatchObject({
      code: 'AI_BUDGET_EXCEEDED',
      message: expect.stringContaining('CHAPTER_BUDGET_EXHAUSTED'),
    });
    expect(fetchMock.mock.calls.length).toBe(2); // 503 محاولة B الأولى + نجاح A — الثانية لم تبلغ الشبكة
  });

  it('legacy-timeout-retry-preserved-no-scope: بلا نطاق تبقى إعادة المهلة القائمة — maxAttempts=2 ⇒ fetch مرتين', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init?: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error(init.signal?.reason?.message ?? "This operation was aborted"), { name: "AbortError" })));
      })),
    );
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 60, maxAttempts: 2, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {},
    );
    const fetchWithCount = vi.mocked(globalThis.fetch);
    // السلوك القائم محفوظ بالبايت: القانون الفصلي يسري بالنطاق حصراً
    await expect(gw.call('translation', REQ, { runId: 'r-legacy' })).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
    expect(fetchWithCount.mock.calls.length).toBe(2); // أعاد المحاولة مرة (maxAttempts=2)
    expect(gw.chapterUsage('chapter:c1').requests).toBe(0); // لا عدّاد فصلي أصلاً بلا نطاق
  });

  it('live-setconfig-during-flight: خفض السقف حياً أثناء نداء طائر — الطائر يُسوّى والتالي يُرفض فوراً', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    let release!: () => void;
    const gate = new Promise<Response>((r) => {
      release = () => r(okChatResponse(OK_BODY));
    });
    const fetchMock = vi.fn(() => gate);
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {},
    );
    // نداء A طائر (حجز pending 0.06) — المالك يخفض السقف أثناء الطيران
    const a = gw.call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1' });
    await new Promise((r) => setTimeout(r, 25));
    expect(gw.chapterUsage('chapter:c1').pendingCostUsd).toBe(0.06);
    gw.setConfig({ chapterBudgetUsd: 0.02 });
    release();
    await a; // الطائر يُسوّى بتكلفته الفعلية (0.06)
    expect(gw.chapterUsage('chapter:c1').costUsd).toBe(0.06);
    // النداء الفصلي التالي يرى السقف الجديد حياً: 0.06 ≥ 0.02 ⇒ رفض قبل الشبكة
    await expect(gw.call('translation', REQ, { runId: 'job:2', budgetScope: 'chapter:c1' })).rejects.toMatchObject({
      message: expect.stringContaining('CHAPTER_BUDGET_EXHAUSTED'),
    });
    expect(fetchMock.mock.calls.length).toBe(1);
  });

  it('abort-during-backoff-scoped: إلغاء أثناء backoff بعد فشل قابل للإعادة — التسوية سبقت والحجز حرر ونداء تالٍ يمضي', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedOpenAi(registry);
    await registry.setKey('test-priced', 'sk-x');
    const ac = new AbortController();
    let releaseSleep!: () => void;
    const sleepGate = new Promise<void>((r) => {
      releaseSleep = r;
    });
    const fetchMock = vi.fn(async () =>
      fetchMock.mock.calls.length === 1 ? new Response('boom', { status: 503 }) : okChatResponse(OK_BODY),
    );
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(
      registry,
      new InMemoryUsageStore(),
      { timeoutMs: 5000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.06 },
      () => {},
      async () => {
        await sleepGate;
      },
    );
    const callErr = gw
      .call('translation', REQ, { runId: 'job:1', budgetScope: 'chapter:c1', signal: ac.signal })
      .catch((e) => e);
    await new Promise((r) => setTimeout(r, 25)); // المحاولة 1 فشلت 503 وسُوّيت — النوم خلف البوابة
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ requests: 1, costUsd: 0, pendingRequests: 0 });
    ac.abort(); // إلغاء المستخدم أثناء backoff
    releaseSleep();
    const err = (await callErr) as Error;
    expect(err).toMatchObject({ code: 'AI_CANCELLED' });
    expect(gw.chapterUsage('chapter:c1').pendingRequests).toBe(0); // لا حجز مجمّد — التسوية سبقت النوم
    // نداء فصلي تالٍ (إشارة جديدة) يمضي طبيعياً — الفشل القابل للإعادة لم يُكل السقف
    await gw.call('translation', REQ, { runId: 'job:2', budgetScope: 'chapter:c1' });
    expect(gw.chapterUsage('chapter:c1')).toMatchObject({ requests: 2, costUsd: 0.06 });
    expect(fetchMock.mock.calls.length).toBe(2);
  });
});
