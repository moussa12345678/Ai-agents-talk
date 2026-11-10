// ═══════════════════════════════════════════════════════════════════════════
// منسّق الترميم السحابي — البوابات/الميزانية/single-flight/الدفتر/الاستخدام
// (STAGE 05 · PHASE 09 · FR-T5-004/015/016 — بطارية H09 للمنسّق)
//
// وسم إلزامي (قاعدة المشروع §20/صف 33): كل استجابة مزود هنا مركّبة عبر
// fetch مزيف عالمي (vi.stubGlobal قبل runCleaningInpaint — المهايئات تلتقط
// globalThis.fetch وقت إنشائها داخل المنفّذ)؛ لا نداء شبكياً حقيقياً واحداً
// ولا تُستشهد أي نتيجة كنجاح مزود حقيقي أبداً.
//
// ترتيب الخطوات الملزم داخل executeCleaningInpaint (أ…م) هو مادة الاختبار:
//  (أ) قيم الميزانية — رفض برمجي بلا صفوف؛ (ب) حل المزود؛ (ج) عقد المهايئ؛
//  (د) بوابة الموافقة افتراضياً مغلقة (FR-T5-016) — صف blocked؛ (هـ) سقف
//  الصفحة الاحترازي (S5-003) — صف blocked؛ (و) الاحتواء والبايتات؛ (ز) دفتر
//  pending قبل الإرسال؛ (ح) المهلة/الإلغاء؛ (ط) نداء واحد لا يُعاد؛ (ي)
//  استقرار الدفتر؛ (ك) صف الاستخدام؛ (ل) الفشل بعد الاستقرار.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, it, expect, vi, afterEach } from 'vitest';
import sharp from 'sharp';
import type { ImageRef } from '@shared/contracts/ai';
import type { CleaningInpaintRequest, CleaningBudgetGuard } from '@shared/contracts/cleaning';
import { ProviderRegistry, KIND_LABELS } from '@main/services/ai/providerRegistry';
import { InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import {
  runCleaningInpaint,
  ensureInpaintKindsRegistered,
  InMemoryCleaningCallLedger,
} from '@main/services/ai/cleaningInpaint';
import { makeContext } from '../helpers/context';

const REPLICATE_PREDICTIONS = 'https://api.replicate.com/v1/predictions';

// ── بانيات تركيبية (نفس أدوات بطارية المهايئات — مستقلة لكل ملف) ──

async function makePng(w: number, h: number): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  let v = 11;
  for (let i = 0; i < w * h; i++) {
    v = (v * 48271 + 13) % 249;
    rgba[i * 4] = 40 + (v % 200);
    rgba[i * 4 + 1] = 30 + ((v * 5) % 200);
    rgba[i * 4 + 2] = 20 + ((v * 11) % 200);
    rgba[i * 4 + 3] = 255;
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

async function quadMaskPng(w: number, h: number): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      rgba[i] = 255;
      rgba[i + 1] = 255;
      rgba[i + 2] = 255;
      rgba[i + 3] = x < Math.floor(w / 2) ? 255 : 0;
    }
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

interface ReqOverrides {
  budget?: Partial<CleaningBudgetGuard>;
  image?: ImageRef;
}

/** طلب 64×48 ببايتات بيانات (لا مسار) — LaMa بلا برومبت (H07 UV-1: prompt:''). */
async function makeReq(o: ReqOverrides = {}): Promise<CleaningInpaintRequest> {
  return {
    image: o.image ?? { data: await makePng(64, 48), mimeType: 'image/png' },
    mask: {
      rasterPng: { data: await quadMaskPng(64, 48) },
      polygon: [],
      bbox: { x: 0, y: 0, w: 64, h: 48 },
      sourceWidth: 64,
      sourceHeight: 48,
      imageHash: 'h1',
      maskVersion: 1,
    },
    prompt: '', // replicate-lama: maxPromptChars=0 — البرومبت الفارغ إلزامي
    intent: 'text-removal',
    regionType: 'dialogue',
    method: 'cloud-inpainting',
    targetWidth: 64,
    targetHeight: 48,
    budget: {
      estimatedCostUsd: 0.05,
      spentUsd: 0,
      perPageUsd: 1,
      ledgerId: 'L9',
      singleFlightKey: `sf-${Math.random().toString(36).slice(2, 10)}`,
      billableNoRetryOnTimeout: true,
      ...o.budget,
    },
  };
}

/** سياق + سجل معزولان لكل اختبار (نمط gateway.test.ts). */
function freshDeps(): { ctx: ReturnType<typeof makeContext>; registry: ProviderRegistry } {
  const ctx = makeContext();
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  return { ctx, registry };
}

/** مزود replicate-lama إنتاجي مفعّل بمفتاح r8_x. */
async function setupReplicate(registry: ProviderRegistry, pricing?: Record<string, number>): Promise<void> {
  registry.upsert({
    id: 'test-rep',
    label: 'اختبار الترميم',
    kind: 'replicate-lama',
    capabilities: ['inpainting'],
    production: true,
    enabled: true,
    baseUrl: null,
    model: null,
    ...(pricing ? { pricing } : {}),
  });
  await registry.setKey('test-rep', 'r8_x');
}

/** fetch السعادة المركّب: توقع JSON ثم تنزيل بايتات من replicate.delivery. */
function happyFetch(png: Uint8Array, outputUrl = 'https://replicate.delivery/xyz/img.png') {
  return vi.fn(async (input: Parameters<typeof fetch>[0], _init?: RequestInit): Promise<Response> => {
    if (String(input) === REPLICATE_PREDICTIONS) {
      return new Response(JSON.stringify({ output: [outputUrl] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(Buffer.from(png), { status: 200, headers: { 'Content-Type': 'image/png' } });
  });
}

describe('runCleaningInpaint orchestrator (synthetic fetch — موسومة مركّبة §20/صف 33)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('happy-path-ledger-usage: نتيجة + صف ok واحد + دفتر pending ثم settled-ok بالترتيب', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const png = await makePng(64, 48);
    const fake = happyFetch(png);
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    const result = await runCleaningInpaint(
      await makeReq(),
      { runId: 'r1', projectRoot: ctx.root },
      { registry, usage, ledger, cloudInpaintAllowed: () => true },
    );

    expect(result.providerId).toBe('test-rep');
    expect(result.width).toBe(64);
    expect(result.height).toBe(48);
    expect(result.warnings).toEqual([]); // المزود الحقيقي يمر نظيفاً بلا تحذيرات مصطنعة
    expect(fake).toHaveBeenCalledTimes(2); // توقع + تنزيل — نداء واحد للمهايئ

    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]).toMatchObject({
      runId: 'r1',
      providerId: 'test-rep',
      capability: 'inpainting',
      status: 'ok',
      images: 1,
      segments: 0,
      costUsd: null, // لا تسعير محلي ولا تكلفة خادم (usage=null لدى LaMa)
    });

    expect(ledger.rows.length).toBe(2);
    expect(ledger.rows[0]).toMatchObject({
      ledgerId: 'L9',
      singleFlightKey: expect.stringMatching(/^sf-/),
      imageHash: 'h1',
      providerId: 'test-rep',
      model: null,
      estimatedCostUsd: 0.05,
      status: 'pending',
      settledCostUsd: null,
      usage: null,
      errorCode: null,
      settledAt: null,
    });
    expect(ledger.rows[1]).toMatchObject({
      ledgerId: 'L9',
      status: 'settled-ok',
      settledCostUsd: null,
      errorCode: null,
    });
    expect(ledger.rows[1]!.settledAt).toBeTruthy(); // خُتم وقت الاستقرار
  }, 60000);

  it('consent-gate-default-closed: بلا cloudInpaintAllowed ⇒ AI_CAPABILITY_MISSING + صف blocked بلا شبكة ولا دفتر', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    await expect(
      runCleaningInpaint(await makeReq(), { runId: 'r2', projectRoot: ctx.root }, { registry, usage, ledger }),
    ).rejects.toMatchObject({
      code: 'AI_CAPABILITY_MISSING',
      message: expect.stringMatching(/صلاحية الترميم السحابي غير مفعّلة.*FR-T5-016/),
    });

    expect(fake).not.toHaveBeenCalled(); // البوابة أغلقت قبل أي شبكة
    expect(ledger.rows.length).toBe(0); // لا صف دفتر — لم يُرسل شيء
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]).toMatchObject({ status: 'blocked', providerId: 'test-rep', images: 1, costUsd: null });
  });

  it('consent-enabled-passes: الموافقة الصريحة تفتح المسار', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    vi.stubGlobal('fetch', happyFetch(await makePng(64, 48)));
    const result = await runCleaningInpaint(
      await makeReq(),
      { runId: 'r3', projectRoot: ctx.root },
      { registry, usage: new InMemoryUsageStore(), ledger: new InMemoryCleaningCallLedger(), cloudInpaintAllowed: () => true },
    );
    expect(result.providerId).toBe('test-rep');
    expect(result.width).toBe(64);
  }, 60000);

  it('budget-null-cap-rejected: سقف صفحة null لمزود حقيقي ⇒ AI_BUDGET_EXCEEDED (S5-003) + blocked', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    await expect(
      runCleaningInpaint(
        await makeReq({ budget: { perPageUsd: null } }),
        { runId: 'r4', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({
      code: 'AI_BUDGET_EXCEEDED',
      message: expect.stringMatching(/S5-003/),
    });

    expect(fake).not.toHaveBeenCalled();
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]!.status).toBe('blocked');
    expect(ledger.rows.length).toBe(0);
  });

  it('budget-cap-exceeded: صرف 0.98+تقدير 0.05 > سقف 1.0 ⇒ AI_BUDGET_EXCEEDED + blocked', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    await expect(
      runCleaningInpaint(
        await makeReq({ budget: { spentUsd: 0.98 } }),
        { runId: 'r5', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({
      code: 'AI_BUDGET_EXCEEDED',
      message: expect.stringMatching(/سقف الصفحة/),
    });

    expect(fake).not.toHaveBeenCalled();
    expect(usage.rows[0]).toMatchObject({ status: 'blocked' });
    expect(ledger.rows.length).toBe(0);
  });

  it('budget-invalid-est-nan: تقدير NaN ⇒ رفض برمجي بلا أي صفوف (خطوة أ)', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    await expect(
      runCleaningInpaint(
        await makeReq({ budget: { estimatedCostUsd: Number.NaN } }),
        { runId: 'r6', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({
      code: 'AI_BUDGET_EXCEEDED',
      message: expect.stringMatching(/قيم ميزانية غير صالحة/),
    });
    expect(usage.rows.length).toBe(0); // خطأ برمجي — لا صف استخدام
    expect(ledger.rows.length).toBe(0);
    expect(fake).not.toHaveBeenCalled();
  });

  it('budget-invalid-spent-negative: صرف سالب ⇒ نفس الرفض البرمجي', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const usage = new InMemoryUsageStore();
    await expect(
      runCleaningInpaint(
        await makeReq({ budget: { spentUsd: -1 } }),
        { runId: 'r7', projectRoot: ctx.root },
        { registry, usage, ledger: new InMemoryCleaningCallLedger(), cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED', message: expect.stringMatching(/قيم ميزانية غير صالحة/) });
    expect(usage.rows.length).toBe(0);
  });

  it('budget-invalid-perpage-zero: سقف 0 ⇒ «سقف صفحة غير صالح» بلا صفوف', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const usage = new InMemoryUsageStore();
    await expect(
      runCleaningInpaint(
        await makeReq({ budget: { perPageUsd: 0 } }),
        { runId: 'r8', projectRoot: ctx.root },
        { registry, usage, ledger: new InMemoryCleaningCallLedger(), cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED', message: expect.stringMatching(/سقف صفحة غير صالح/) });
    expect(usage.rows.length).toBe(0);
  });

  it('no-provider-enabled: لا مزود ترميم مفعّل ⇒ AI_CAPABILITY_MISSING بلا صفوف', async () => {
    const { ctx, registry } = freshDeps(); // الوهمي موجود لكنه معطّل افتراضياً
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    await expect(
      runCleaningInpaint(
        await makeReq(),
        { runId: 'r9', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({ code: 'AI_CAPABILITY_MISSING', message: expect.stringMatching(/لا مزود ترميم مفعّل/) });
    expect(usage.rows.length).toBe(0);
    expect(ledger.rows.length).toBe(0);
  });

  it('unknown-kind-adapter-refused: نوع openai-compat يُحل ثم يُرفض من مصنع المهايئ — بلا شبكة', async () => {
    const { ctx, registry } = freshDeps();
    registry.upsert({
      id: 'test-compat',
      label: 'متوافق عام',
      kind: 'openai-compat',
      capabilities: ['inpainting'],
      production: true,
      enabled: true,
      baseUrl: 'https://fake.test/v1',
      model: 'test-model',
    });
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    // المصنع القديم openai-compat يُحل من السجل لكن المنسّق يبني مهايئه من مصنع
    // هذا الطور حصراً — النوع غير المخطط يُرفض صوتاً عالياً قبل أي عقد/شبكة.
    await expect(
      runCleaningInpaint(
        await makeReq(),
        { runId: 'r10', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({
      code: 'AI_CAPABILITY_MISSING',
      message: expect.stringMatching(/نوع غير معروف للمهايئ: openai-compat/),
    });
    expect(fake).not.toHaveBeenCalled();
    expect(usage.rows.length).toBe(0);
    expect(ledger.rows.length).toBe(0);
  });

  it('single-flight-shared-execution: نداءان متزامنان بمفتاح واحد ⇒ تنفيذ واحد ونتيجة واحدة مشتركة', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const png = await makePng(64, 48);
    let release!: (r: Response) => void;
    const gate = new Promise<Response>((res) => {
      release = res;
    });
    let gateUsed = false; // جسم Response يُستهلك مرة واحدة — نداء التنبؤ الثالث يأخذ نسخة جديدة
    const fake = vi.fn(async (input: Parameters<typeof fetch>[0], _init?: RequestInit): Promise<Response> => {
      if (String(input) === REPLICATE_PREDICTIONS) {
        if (!gateUsed) {
          gateUsed = true;
          return gate; // التنبؤ الأول معلّق حتى الإطلاق
        }
        return new Response(JSON.stringify({ output: ['https://replicate.delivery/a/b.png'] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(Buffer.from(png), { status: 200, headers: { 'Content-Type': 'image/png' } });
    });
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const deps = { registry, usage, ledger, cloudInpaintAllowed: () => true };
    const opts = { runId: 'r-sf', projectRoot: ctx.root };

    const reqA = await makeReq({ budget: { ledgerId: 'L-a', singleFlightKey: 'sf-conc' } });
    const reqB = await makeReq({ budget: { ledgerId: 'L-b', singleFlightKey: 'sf-conc' } });
    const p1 = runCleaningInpaint(reqA, opts, deps);
    const p2 = runCleaningInpaint(reqB, opts, deps); // القيد متزامن — يشارك نفس الوعد

    // التنفيذ الأول معلّق على بوابة التنبؤ: نداء توقع واحد لا اثنان
    for (let i = 0; i < 200 && fake.mock.calls.length < 1; i++) await new Promise((r) => setTimeout(r, 10));
    expect(fake.mock.calls.length).toBe(1);
    expect(ledger.rows.filter((r) => r.status === 'pending').length).toBe(1);

    release(new Response(JSON.stringify({ output: ['https://replicate.delivery/a/b.png'] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(r1).toBe(r2); // نفس كائن النتيجة — الوعد المشترك (FR-T5-015)
    expect(fake.mock.calls.length).toBe(2); // توقع + تنزيل حصراً
    expect(ledger.rows.length).toBe(2); // pending واحد + settled واحد
    expect(ledger.rows[0]).toMatchObject({ status: 'pending', ledgerId: 'L-a' }); // طلب الوصول الأول يملك التنفيذ
    expect(ledger.rows[1]).toMatchObject({ status: 'settled-ok', ledgerId: 'L-a' });
    expect(usage.rows.length).toBe(1); // تنفيذ واحد = صف استخدام واحد

    // المفتاح يُمسح بعد الاستقرار: نداء ثالث يبدأ تنفيذاً جديداً بالكامل
    const r3 = await runCleaningInpaint(await makeReq({ budget: { singleFlightKey: 'sf-conc' } }), opts, deps);
    expect(r3.width).toBe(64);
    expect(fake.mock.calls.length).toBe(4); // تنفيذ ثانٍ كامل
    expect(ledger.rows.length).toBe(4);
  }, 60000);

  it('ledger-pending-before-send: صف pending موجود لحظة إطلاق fetch (القانون 4)', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const png = await makePng(64, 48);
    let pendingSeenAtSend = false;
    let pendingProviderAtSend: string | null = null;
    const fake = vi.fn(async (input: Parameters<typeof fetch>[0], _init?: RequestInit): Promise<Response> => {
      if (String(input) === REPLICATE_PREDICTIONS) {
        // الدفتر كُتب قبل الإرسال حصراً — نلتقط الحقيقة من داخل النداء نفسه
        const pending = ledger.rows.find((r) => r.status === 'pending');
        pendingSeenAtSend = pending != null;
        pendingProviderAtSend = pending?.providerId ?? null;
        return new Response(JSON.stringify({ output: ['https://replicate.delivery/p/q.png'] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(Buffer.from(png), { status: 200, headers: { 'Content-Type': 'image/png' } });
    });
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    await runCleaningInpaint(
      await makeReq(),
      { runId: 'r-lb', projectRoot: ctx.root },
      { registry, usage, ledger, cloudInpaintAllowed: () => true },
    );
    expect(pendingSeenAtSend, 'صف pending كان موجوداً لحظة النداء الشبكي').toBe(true);
    expect(pendingProviderAtSend).toBe('test-rep');
  }, 60000);

  it('timeout-settled-unsettled: مهلة 50ms ⇒ AI_TIMEOUT + دفتر settled-timeout-unsettled + محاولة واحدة (FR-T5-015)', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    // نمط gateway.test.ts: تعليق دائم يرفض عند الإلغاء بسبب TIMEOUT
    const fake = vi.fn((_input: Parameters<typeof fetch>[0], init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(Object.assign(new Error(init.signal?.reason?.message ?? 'This operation was aborted'), { name: 'AbortError' })),
        );
      }),
    );
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    await expect(
      runCleaningInpaint(
        await makeReq(),
        { runId: 'r-to', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true, timeoutMs: 50 },
      ),
    ).rejects.toMatchObject({ code: 'AI_TIMEOUT', retryable: true });

    expect(fake).toHaveBeenCalledTimes(1); // محاولة واحدة أبداً — لا إعادة تلقائية
    expect(ledger.rows.length).toBe(2);
    expect(ledger.rows[1]).toMatchObject({
      status: 'settled-timeout-unsettled',
      settledCostUsd: null, // غير محسومة المصير — قد تكون محسبة لدى المزود
      errorCode: 'AI_TIMEOUT',
      usage: null,
    });
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]).toMatchObject({ status: 'error', images: 1 });
  });

  it('pre-aborted-signal: إشارة ملغاة مسبقاً ⇒ AI_CANCELLED بعد دفتر pending/settled-error', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const ctrl = new AbortController();
    ctrl.abort();

    await expect(
      runCleaningInpaint(
        await makeReq(),
        { runId: 'r-cancel', projectRoot: ctx.root, signal: ctrl.signal },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({ code: 'AI_CANCELLED', retryable: false });

    expect(fake).not.toHaveBeenCalled(); // الإلغاء قبل النداء مباشرة
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-error']);
    expect(ledger.rows[1]!.errorCode).toBe('AI_CANCELLED');
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]!.status).toBe('error');
  });

  it('mock-path-gates-exempt: الوهمي معفى من الموافقة والسقف — صدى موسوم بلا شبكة', async () => {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    expect(mock.production).toBe(false); // وسم صريح — ليس مزوداً إنتاجياً
    registry.upsert({ ...mock, enabled: true });
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const png = await makePng(64, 48);

    // بلا cloudInpaintAllowed وبلا سقف صفحة — الوهمي معفى (لا سحابة ولا تكلفة)
    const result = await runCleaningInpaint(
      await makeReq({ budget: { perPageUsd: null }, image: { data: png, mimeType: 'image/png' } }),
      { runId: 'r-mock', projectRoot: ctx.root },
      { registry, usage, ledger },
    );

    expect(Buffer.from(result.image).equals(Buffer.from(png))).toBe(true); // صدى بتّي
    expect(result.warnings[0]).toMatch(/وهمي/); // الوسم الملزم (§20/صف 33)
    expect(result.semanticsApplied).toBe('alpha255-repaint');
    expect(result.providerId).toBe('mock');
    expect(fake).not.toHaveBeenCalled(); // لا شبكة إطلاقاً
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]).toMatchObject({ status: 'ok', providerId: 'mock', images: 1 });
  }, 60000);

  it('containment-outside-root: مسار خارج جذر المشروع ⇒ EGRESS_CONTAINMENT قبل الدفتر (S5-002)', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    await expect(
      runCleaningInpaint(
        await makeReq({ image: { path: '/etc/passwd' } }),
        { runId: 'r-eg', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      message: expect.stringMatching(/EGRESS_CONTAINMENT/),
    });

    expect(fake).not.toHaveBeenCalled();
    expect(ledger.rows.length).toBe(0); // الرفض (و) قبل الدفتر (ز)
    expect(usage.rows.length).toBe(0); // وليس رفض بوابة — لا صف blocked
  });

  it('containment-missing-file: مسار داخل الجذر لملف غير موجود ⇒ FILE_READ_FAILED', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = happyFetch(await makePng(64, 48));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const missing = `${ctx.root}/nope/missing.png`;
    await expect(
      runCleaningInpaint(
        await makeReq({ image: { path: missing } }),
        { runId: 'r-mf', projectRoot: ctx.root },
        { registry, usage, ledger, cloudInpaintAllowed: () => true },
      ),
    ).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      message: expect.stringMatching(/FILE_READ_FAILED/),
    });
    expect(fake).not.toHaveBeenCalled();
    expect(ledger.rows.length).toBe(0);
  });

  it('containment-real-file-inside-root: ملف حقيقي داخل الجذر يُقرأ ويمر', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry);
    const { writeFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const png = await makePng(64, 48);
    const inside = join(ctx.root, 'contained-image.png');
    writeFileSync(inside, png);
    vi.stubGlobal('fetch', happyFetch(png));
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const result = await runCleaningInpaint(
      await makeReq({ image: { path: inside, mimeType: 'image/png' } }),
      { runId: 'r-ok', projectRoot: ctx.root },
      { registry, usage, ledger, cloudInpaintAllowed: () => true },
    );
    expect(result.providerId).toBe('test-rep');
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
  }, 60000);

  it('usage-cost-from-local-pricing: تسعير inpainting=0.04 يحمل صف النجاح عند غياب تكلفة الخادم', async () => {
    const { ctx, registry } = freshDeps();
    await setupReplicate(registry, { inpainting: 0.04 });
    vi.stubGlobal('fetch', happyFetch(await makePng(64, 48)));
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    await runCleaningInpaint(
      await makeReq(),
      { runId: 'r-price', projectRoot: ctx.root },
      { registry, usage, ledger, cloudInpaintAllowed: () => true },
    );
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]!.costUsd).toBe(0.04); // التقدير المحلي للنجاح حصراً (PL3-086)
    expect(ledger.rows[1]!.settledCostUsd).toBeNull(); // الدفتر يسجل تكلفة الخادم فقط — null لدى LaMa
  }, 60000);

  it('kinds-registered-idempotent: تسجيل الأنواع مرتين لا يفجر + التسميات العربية + الحل يعمل', async () => {
    const { registry } = freshDeps();
    await setupReplicate(registry);
    // كل اختبارات هذه البطارية لم تستدعِ ensureInpaintKindsRegistered صراحة —
    // المنفّذ يسجلها دفاعياً (خطوة أ+1)؛ هنا نثبت الـ idempotence والتسميات.
    expect(() => ensureInpaintKindsRegistered(registry)).not.toThrow();
    expect(() => ensureInpaintKindsRegistered(registry)).not.toThrow();
    expect(KIND_LABELS['replicate-lama']).toContain('LaMa');
    expect(KIND_LABELS['openai-images']).toContain('OpenAI');
    expect(KIND_LABELS['clipdrop-clean']).toContain('Clipdrop');
    expect(KIND_LABELS['replicate-flux-fill']).toContain('FLUX');
    expect(KIND_LABELS['stability-edit']).toContain('Stability');
    const resolved = await registry.resolveForCapability('inpainting');
    expect(resolved?.info.id).toBe('test-rep');
    expect(typeof (resolved?.provider as unknown as { inpaint?: unknown }).inpaint).toBe('function');
  });
});
