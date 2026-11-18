// STAGE 06 · PHASE 06 — شهود ميزانية الفصل fail-closed المجمّعة (FR-T6-016 · L10 · سدّ S6-O)
// صف المصفوفة 13: «سقف مشترك عبر مهام N صفحات؛ null ⇒ رفض بصفر شبكة».
// الأنماط: خناق صفر-شبكة + عدّاد fetch (cleaning-budget-privacy) · مزود حقيقي-الشكل
// (openai-compat + مفتاح) · بذور صرف SQL مباشرة (المرآة القاعدية لما يكتبه رد
// التسجيل في ipc). كل الشهود plumbing فوق مزود حقيقي-الشكل بfetch مبدّل — موسومة
// (قاعدة 20): إثبات بوابة/تجميع لا جودة محتوى.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { join } from 'node:path';
import type BetterSqlite3 from 'better-sqlite3';
import { ProviderRegistry } from '../../src/main/services/ai/providerRegistry';
import { MemoryVault } from '../../src/main/services/ai/secureStore';
import { AiGateway, InMemoryUsageStore } from '../../src/main/services/ai/gateway';
import { ChapterBudgetAuthority } from '../../src/main/services/ai/chapterBudget';
import { AiError } from '../../src/main/services/ai/errors';
import { PipelineRuntime } from '../../src/main/services/pipeline/runtime';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import type { UsageRecord } from '../../src/shared/contracts/ai';

const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

/** مرآة رد تسجيل ipc: الاستخدام يستقر في قاعدة التطبيق (api_usage) لا الذاكرة
 *  وحدها — بدونه لا يرى التجميعُ كلفةَ النداءات الناجحة */
class AppDbUsageStore extends InMemoryUsageStore {
  constructor(private appDb: BetterSqlite3.Database) {
    super();
  }
  record(u: UsageRecord): void {
    super.record(u);
    try {
      this.appDb
        .prepare(
          `INSERT OR IGNORE INTO api_usage (id, run_id, provider_id, capability, status, latency_ms, segments, in_tokens, out_tokens, images, cost_usd, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(u.id, u.runId, u.providerId, u.capability, u.status, u.latencyMs, u.segments, u.inTokens, u.outTokens, u.images, u.costUsd, u.createdAt);
    } catch {
      /* أفضل جهد */
    }
  }
}

function armStrangler(): void {
  vi.stubGlobal('fetch', () => {
    throw new Error('ZERO-NETWORK: chapter-budget never hits real network');
  });
}

function stubFetchCounter() {
  const fn = vi.fn(async () => new Response(JSON.stringify({ error: 'unused' }), { status: 500 }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

function stubHangingFetch() {
  const fn = vi.fn(
    (_u: string, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => {
        init?.signal?.addEventListener('abort', () =>
          rej(Object.assign(new Error((init.signal as AbortSignal & { reason?: Error }).reason?.message ?? 'This operation was aborted'), { name: 'AbortError' })),
        );
      }),
  );
  vi.stubGlobal('fetch', fn as unknown as typeof fetch);
  return fn;
}

async function makeRig(capUsd: number | null) {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 3, mode: 'translation' });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  registry.upsert({
    id: 'test-openai',
    label: 'اختبار حقيقي-الشكل',
    kind: 'openai-compat',
    capabilities: ['translation', 'detection'],
    production: true,
    enabled: true,
    baseUrl: 'https://fake.test/v1',
    model: 'test-model',
    pricing: { translation: 0.06, detection: 0.06 },
  } as never);
  await registry.setKey('test-openai', 'sk-x');
  const usage = new AppDbUsageStore(ctx.appDb);
  const budget = new ChapterBudgetAuthority(ctx.appDb, () => capUsd);
  const gateway = new AiGateway(registry, usage, { timeoutMs: 5000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null });
  gateway.setBudgetAuthority(budget);
  return { ctx, meta, chapterId, registry, usage, budget, gateway };
}

function seedSpend(appDb: BetterSqlite3.Database, runId: string, costUsd: number): void {
  appDb
    .prepare(
      `INSERT INTO api_usage (id, run_id, provider_id, capability, status, latency_ms, segments, in_tokens, out_tokens, images, cost_usd, created_at)
       VALUES (?, ?, 'test-openai', 'translation', 'ok', 10, 1, NULL, NULL, 0, ?, ?)`,
    )
    .run(`seed_${Math.random().toString(36).slice(2, 10)}`, runId, costUsd, new Date().toISOString());
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('S6-O/FR-T6-016 — ميزانية فصل fail-closed مجمّعة (مصفوفة القبول 13)', () => {
  it('null-cap-real-provider: سقف null + مزود حقيقي ⇒ رفض قبل الشبكة بصفر fetch وصف blocked (مرآة S5-003)', async () => {
    const rig = await makeRig(null);
    armStrangler();
    rig.budget.registerRun('job:t1', rig.meta.id, [rig.chapterId]);
    await expect(
      rig.gateway.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:t1' }),
    ).rejects.toThrow('لا سقف ميزانية فصل مضبوط — الرفض الاحترازي (مرآة S5-003 · FR-T6-016)');
    const blocked = rig.usage.rows.filter((r) => r.status === 'blocked');
    expect(blocked.length).toBe(1);
    expect(blocked[0]!.costUsd).toBeNull();
    // موسوم (قاعدة 20): بوابة plumbing فوق مزود حقيقي-الشكل — لا جودة محتوى
  }, 30000);

  it('unregistered-runid-refused: تشغيل غير مسجل ⇒ رفض مصنّف قبل الشبكة (سدّ فضاء runId الحر)', async () => {
    const rig = await makeRig(1);
    armStrangler();
    await expect(
      rig.gateway.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:ghost' }),
    ).rejects.toThrow('تشغيل غير مسجل بميزانية فصل');
    expect(rig.usage.rows.some((r) => r.status === 'blocked')).toBe(true);
  }, 30000);

  it('shared-cap-across-runids: صرف تحت job:A يجمّد نداء job:B على نفس الفصل — السقف المشترك', async () => {
    const rig = await makeRig(0.1);
    armStrangler();
    rig.budget.registerRun('job:a', rig.meta.id, [rig.chapterId]);
    rig.budget.registerRun('job:b', rig.meta.id, [rig.chapterId]);
    seedSpend(rig.ctx.appDb, 'job:a', 0.06);
    // 0.06 مستقرة + تقدير 0.06 = 0.12 > 0.10 ⇒ رفض قبل الشبكة والسقف متجمد
    await expect(
      rig.gateway.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:b' }),
    ).rejects.toThrow('سقف الفصل 0.1$ مستهلك');
    expect(rig.budget.aggregate(rig.meta.id, rig.chapterId)).toBeCloseTo(0.06, 6);
  }, 30000);

  it('agent-runid-shares-chapter-cap: صرف الوكيل (agent:*) يدخل نفس سقف الفصل', async () => {
    const rig = await makeRig(0.1);
    armStrangler();
    const agentRun = `agent:${rig.meta.id}:ch:${rig.chapterId}`;
    rig.budget.registerRun('job:a', rig.meta.id, [rig.chapterId]);
    rig.budget.registerRun(agentRun, rig.meta.id, [rig.chapterId], { refreshCap: true });
    seedSpend(rig.ctx.appDb, agentRun, 0.09);
    await expect(
      rig.gateway.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:a' }),
    ).rejects.toThrow('سقف الفصل 0.1$ مستهلك');
  }, 30000);

  it('timeout-single-attempt-permanent-charge: مهلة ⇒ محاولة واحدة لا إعادة عمياء + الدين الدائم يجمّد التالي (FR-T5-011)', async () => {
    const rig = await makeRig(0.1);
    const fake = stubHangingFetch();
    const gw = new AiGateway(
      (rig.gateway as unknown as { registry: ProviderRegistry }).registry,
      rig.usage,
      { timeoutMs: 60, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null },
    );
    gw.setBudgetAuthority(rig.budget);
    rig.budget.registerRun('job:t3', rig.meta.id, [rig.chapterId]);
    await expect(gw.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:t3' })).rejects.toMatchObject({
      code: 'AI_TIMEOUT',
    });
    // لا إعادة محاولة عمياء: fetch نُدي مرة واحدة رغم maxAttempts=3
    expect(fake).toHaveBeenCalledTimes(1);
    // التقدير تحول ديناً دائماً (settled-timeout-unsettled — مرآة cleaningInpaint)
    const unsettled = rig.ctx.appDb
      .prepare(`SELECT COALESCE(SUM(estimated_usd), 0) AS c FROM chapter_budget_unsettled n JOIN chapter_budget_runs r ON n.run_id = r.run_id WHERE r.project_id = ? AND r.chapter_id = ?`)
      .get(rig.meta.id, rig.chapterId) as { c: number };
    expect(unsettled.c).toBeCloseTo(0.06, 6);
    // النداء التالي يعيد الفحص داخل السقف المشترك: 0.06 دين + 0.06 تقدير > 0.10 ⇒ رفض
    await expect(gw.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:t3' })).rejects.toThrow('سقف الفصل');
  }, 30000);

  it('error-releases-reservation: خطأ مزود (500 غير قابل للفوترة) ⇒ إخلاء الحجز لا دين', async () => {
    const rig = await makeRig(0.1);
    const fake = stubFetchCounter();
    rig.budget.registerRun('job:t4', rig.meta.id, [rig.chapterId]);
    await expect(rig.gateway.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:t4' })).rejects.toBeInstanceOf(AiError);
    expect(fake.mock.calls.length).toBeGreaterThanOrEqual(1);
    const pending = rig.ctx.appDb.prepare(`SELECT COUNT(*) AS c FROM chapter_budget_pending`).get() as { c: number };
    expect(pending.c).toBe(0);
    const unsettled = rig.ctx.appDb.prepare(`SELECT COUNT(*) AS c FROM chapter_budget_unsettled`).get() as { c: number };
    expect(unsettled.c).toBe(0);
  }, 30000);

  it('mock-exempt: الوهمي معفى من بوابة الفصل (لا شبكة ولا كلفة — قاعدة 20)', async () => {
    const rig = await makeRig(null);
    armStrangler();
    const mock = rig.registry.list().find((p) => p.id === 'mock')!;
    rig.registry.upsert({ ...mock, enabled: true } as never);
    // الوهمي مقدَّم؟ الحقيقي مفعّل أيضاً — نعطّل الحقيقي لعزل مسار الوهمي
    const real = rig.registry.list().find((p) => p.id === 'test-openai')!;
    rig.registry.upsert({ ...real, enabled: false } as never);
    rig.budget.registerRun('job:m1', rig.meta.id, [rig.chapterId]);
    await expect(rig.gateway.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:m1' })).resolves.toBeTruthy();
    expect(rig.usage.rows.some((r) => r.status === 'blocked')).toBe(false);
  }, 30000);

  it('aggregation-persists-restart: سلطة جديدة فوق نفس القاعدة ترى الصرف (الانهيار لا يصفّر السقف)', async () => {
    const rig = await makeRig(0.1);
    rig.budget.registerRun('job:p1', rig.meta.id, [rig.chapterId]);
    seedSpend(rig.ctx.appDb, 'job:p1', 0.07);
    const reborn = new ChapterBudgetAuthority(rig.ctx.appDb, () => 0.1);
    expect(reborn.aggregate(rig.meta.id, rig.chapterId)).toBeCloseTo(0.07, 6);
    armStrangler();
    await expect(
      rig.gateway.call('translation', { segments: [{ text: 'مرحبا' }] }, { runId: 'job:p1' }),
    ).rejects.toThrow('سقف الفصل');
  }, 30000);

  it('invalid-cap-refused: قيم سقف فاسدة تُرفض صوتاً عند التسجيل (لا تطهير صامت)', async () => {
    const rig = await makeRig(-5);
    expect(() => rig.budget.registerRun('job:bad', rig.meta.id, [rig.chapterId])).toThrow(AiError);
  }, 30000);

  it('pipeline-end-to-end-null-cap: أنبوب كامل فوق مزود حقيقي بلا سقف ⇒ عزل الصفحات الفاشلة وصفر شبكة', async () => {
    const rig = await makeRig(null);
    armStrangler();
    const runtime = new PipelineRuntime({
      projects: rig.ctx.projects,
      gateway: rig.gateway,
      shaper: null,
      fontsDir: FONTS_DIR,
      budget: rig.budget,
    });
    const job = await runtime.run({
      projectId: rig.meta.id,
      chapterId: rig.chapterId,
      pageIds: null,
      pipeline: 'translation',
      options: { runCleanup: false, runQc: false, exportFormat: 'png' },
    });
    expect(['completed-with-failures', 'failed']).toContain(job.status);
    // كل صفحة عُزلت برفض الميزانية قبل أي شبكة — وصفوف blocked موثقة
    expect(rig.usage.rows.filter((r) => r.status === 'blocked').length).toBeGreaterThanOrEqual(3);
  }, 60000);
});
