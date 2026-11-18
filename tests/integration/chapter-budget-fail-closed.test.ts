// STAGE 06 · PHASE 06 — FR-T6-016 · L10 · S6-O: ميزانية فصل fail-closed + تجميع عبر مهام N صفحات
// (مصفوفة القبول صف 13 — الشاهد المسمى حرفياً في التجميد «chapter-budget-fail-closed»).
// قاعدة 20: كل الشهود فوق fetch مزيف/مزود mock موسوم — لا جودة مزود حقيقية تُدّعى هنا.
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { ShapingService } from '@main/services/typesetting/shaping';
import { SettingsService } from '@main/services/settings/settingsService';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';
import type { TestContext } from '../helpers/context';

function okChatResponse(content: string) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function enableMock(registry: ProviderRegistry) {
  const mock = registry.list().find((p) => p.id === 'mock')!;
  return registry.upsert({ ...mock, enabled: true });
}

function enablePricedContext(registry: ProviderRegistry, price = 0.03) {
  return registry.upsert({
    id: 'test-priced-ctx', label: 'مسعّر سياق', kind: 'openai-compat', capabilities: ['context'],
    production: true, enabled: true, baseUrl: 'https://fake.test/v1', model: 'test-model',
    pricing: { context: price },
  });
}

function enablePricedDetection(registry: ProviderRegistry, price = 0.03) {
  return registry.upsert({
    id: 'test-priced-det', label: 'مسعّر كشف', kind: 'openai-compat', capabilities: ['detection'],
    production: true, enabled: true, baseUrl: 'https://fake.test/v1', model: 'test-model',
    pricing: { detection: price },
  });
}

function originalsFingerprint(ctx: TestContext, meta: { id: string; dirPath: string }, chapterId: string): string {
  const { db } = ctx.projects.openProject(meta.id);
  try {
    const pages = ctx.projects.listPages(db, chapterId).sort((a, b) => a.id.localeCompare(b.id));
    const h = createHash('sha256');
    for (const p of pages) {
      h.update(p.id);
      h.update(readFileSync(p.originalPath.startsWith("/") ? p.originalPath : join(process.cwd(), p.originalPath)));
    }
    return h.digest('hex');
  } finally {
    db.close();
  }
}

const RUN_OPTS = { runCleanup: false, runQc: false, exportFormat: null };

describe('STAGE 06 · PHASE 06 — FR-T6-016: ميزانية فصل fail-closed + تجميع (مصفوفة 13)', () => {
  beforeEach(() => { vi.stubEnv('NODE_ENV', 'test'); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('settings-defaults-null-chapter-cap: الافتراض null — الفشل المغلق عند المسار السحابي الحقيقي', () => {
    const ctx = makeContext();
    const settings = new SettingsService(ctx.appDb).get();
    expect(settings.chapterBudgetUsd).toBe(null);
  });

  it('fail-closed-null-cap-zero-network: مزود حقيقي + سقف فصل null ⇒ فشل مصنّف قبل أي fetch + صف blocked + الأصول لم تُمس', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedContext(registry);
    await registry.setKey('test-priced-ctx', 'sk-x');
    enableMock(registry);
    const fetchMock = vi.fn(async () => okChatResponse('{"summary":"سياق"}'));
    vi.stubGlobal('fetch', fetchMock);
    const usage = new InMemoryUsageStore();
    const gw = new AiGateway(registry, usage, { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }, () => {}, async () => {});
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: gw, shaper, fontsDir: join(process.cwd(), 'resources', 'fonts') });
    const before = originalsFingerprint(ctx, meta, chapterId);
    const job = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: { ...RUN_OPTS } });
    expect(job.status).toBe('failed');
    expect(job.error).toContain('CHAPTER_BUDGET_REQUIRED');
    expect(fetchMock.mock.calls.length).toBe(0);
    const blocked = usage.rows.filter((r) => r.status === 'blocked');
    expect(blocked.length).toBe(1);
    expect(blocked[0]!.capability).toBe('context');
    expect(originalsFingerprint(ctx, meta, chapterId)).toBe(before);
  });

  it('aggregation-across-n-jobs-shared-cap-freezes: السقف المشترك يتجمد عبر المهام — التشغيلة الثانية تُرفض بصفر شبكة جديدة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 4, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedContext(registry);
    await registry.setKey('test-priced-ctx', 'sk-x');
    enableMock(registry);
    const fetchMock = vi.fn(async () => okChatResponse('{"summary":"سياق"}'));
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.03 }, () => {}, async () => {});
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: gw, shaper, fontsDir: join(process.cwd(), 'resources', 'fonts') });
    const before = originalsFingerprint(ctx, meta, chapterId);
    const job1 = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: { ...RUN_OPTS } });
    expect(job1.status).toBe('failed');
    expect(job1.error).toContain('CHAPTER_BUDGET_EXHAUSTED');
    expect(fetchMock.mock.calls.length).toBe(1);
    const after1 = gw.chapterUsage(`chapter:${chapterId}`);
    // حساب الطلبات التسعة بالضبط: 4 كشف وهمي (نداء/صفحة) + 4 OCR وهمي (نداء مجمّع
    // واحد/صفحة) + 1 سياق مدفوع للصفحة الأولى (سياقات 2-4 رُفضت بالسقف قبل الشبكة)
    // — عدّاد الطلبات يحصي نداءات الفصل كلها والمدفوع بالدولار وحده
    expect(after1).toMatchObject({ requests: 9, costUsd: 0.03, pendingRequests: 0, pendingCostUsd: 0 });
    const { db } = ctx.projects.openProject(meta.id);
    let failedMarked = 0;
    try {
      failedMarked = ctx.projects.listPages(db, chapterId).filter((p) => p.status === 'failed').length;
    } finally {
      db.close();
    }
    expect(failedMarked).toBe(0);
    const job2 = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: { ...RUN_OPTS } });
    expect(job2.status).toBe('failed');
    expect(job2.error).toContain('CHAPTER_BUDGET_EXHAUSTED');
    expect(fetchMock.mock.calls.length).toBe(1);
    expect(gw.chapterUsage(`chapter:${chapterId}`)).toMatchObject({ requests: 9, costUsd: 0.03 });
    expect(originalsFingerprint(ctx, meta, chapterId)).toBe(before);
  });

  it('agent-detect-honest-stop: حلقة كشف الوكيل تتوقف عند استنفاد السقف بملاحظة أمينة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedDetection(registry);
    await registry.setKey('test-priced-det', 'sk-x');
    enableMock(registry);
    const fetchMock = vi.fn(async () =>
      okChatResponse('{"regions":[{"type":"dialogue","x":10,"y":10,"w":30,"h":10,"confidence":0.9,"language":"ja","orientation":"vertical"}]}'),
    );
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 0.03 }, () => {}, async () => {});
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: gw, shaper, fontsDir: join(process.cwd(), 'resources', 'fonts') });
    const agent = new ZenithAgent(ctx.projects, gw, runtime, join(process.cwd(), 'resources', 'fonts'));
    const res = await agent.executeCommand(
      { intent: 'detect', scope: 'chapter', params: {} },
      { projectId: meta.id, chapterId, pageId: null, regionId: null, raw: 'اكتشف الفصل' },
    );
    expect(res.note).toContain('توقف الكشف عند 1 من 2 صفحة');
    expect(res.note).toContain('سقف ميزانية الفصل');
    expect(fetchMock.mock.calls.length).toBe(1);
    expect(gw.chapterUsage(`chapter:${chapterId}`).requests).toBe(1);
    expect(agent.getState().failedOps).toBe(0);
    // W2-F/م7: الطابور لم ينمُ أيضاً — لا بنود مراجعة بلا كلفة جديدة (الحلقة
    // توقفت فوراً ولم تكمل كل صفحة تالية بفشل ميزانية مكدّس)
    expect(agent.getState().reviewQueue.length).toBe(0);
  });

  it('spoof-provider-prefix-still-isolates: جسم خطأ مزود يبدأ ببادئة الفصل لا يقتل المهمة — عزل الصفحة FR-T6-001 يظل يحكم (إصلاح مركزي 1/W2-E)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    enablePricedContext(registry);
    await registry.setKey('test-priced-ctx', 'sk-x');
    enableMock(registry);
    // جسم HTTP الخام يدخل رسالة AiError عبر openaiCompat — البادئة وحدها لا تكفي:
    // تمييز المنسق مقيد بالثلاثية (صنف + كود AI_BUDGET_EXCEEDED + بادئة) والكود
    // تصنّفه البوابة بنفسها (AI_NETWORK هنا) فلا يُقلَّد من نص المزود
    const fetchMock = vi.fn(
      async () => new Response('CHAPTER_BUDGET_EXHAUSTED: نص مزيف من جسم المزود', { status: 503 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const gw = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null, chapterBudgetUsd: 100 }, () => {}, async () => {});
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: gw, shaper, fontsDir: join(process.cwd(), 'resources', 'fonts') });
    const job = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation', options: { ...RUN_OPTS } });
    // التزييف فشل: الصفحتان حاولتا فعلاً (fetch=2 — لو انتزع النص المزيف حكم
    // التشغيلة لتوقفت الصفحة الأولى عندها ولم تُحاول الثانية قط)
    expect(fetchMock.mock.calls.length).toBe(2);
    // عزل الصفحة حكم: كلتا الصفحتين معلّمتان failed (فشل صفحة موثق) — لا قتل تشغيلة
    const { db } = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(db, chapterId);
      expect(pages.filter((p) => p.status === 'failed').length).toBe(2);
    } finally {
      db.close();
    }
    expect(job.status).toBe('failed'); // صفر نجاح بعد عزل الصفحتين — الحكم الصادق المعتاد
    expect(job.error).toContain('context'); // السبب الفعلي (خطوة السياق) لا بادئة مزيفة
  });
});
