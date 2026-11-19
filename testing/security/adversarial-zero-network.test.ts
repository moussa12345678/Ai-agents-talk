// STAGE 06 · PHASE 18 — T-N1/T-E1: سلسلة الوكيل كاملة تحت فخ الشبكة + إثبات الحتمية (صف المصفوفة 30)
// ─────────────────────────────────────────────────────────────────────────────
// يُغلق W18-D1: P17 خنّق fetch على runWithCorrectLoop فقط؛ هنا السلسلة كاملة
// (ZenithAgent L0 ثم L3 فوق كرسي فصل حقيقي) تحت الفخ — أي نداء شبكة يُفجّر الفخ.
// T-E1: حتمية الشبكة — شبكة الأحكام idempotent على استدعاءين، وبصمات الأصول ساكنة.
// بلا جانب محاكاة داخل الأنابيب (فخ S6-003/F).
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import type { AiCapability } from '@shared/contracts/ai';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { hashFile } from '@main/services/projects/projectService';
import { makeContext, NASKH, type TestContext } from '../../tests/helpers/context';
import { makeChapterBench, type ChapterBench } from '../../tests/helpers/chapter-bench';
import { computePageVerdictGrid } from '../../tests/helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

function trapFetch(): { tally: () => number; release: () => void } {
  const g = globalThis as unknown as { fetch: unknown };
  const real = g.fetch;
  let calls = 0;
  g.fetch = ((_input: unknown, _init?: unknown) => {
    calls++;
    return Promise.reject(new Error('ZERO_NETWORK_TRAP'));
  }) as typeof globalThis.fetch;
  return {
    tally: () => calls,
    release: () => {
      g.fetch = real;
    },
  };
}

interface GatewaySpy {
  gateway: AiGateway;
  calls: { kind: string; runId: string | null }[];
}

function spyGateway(real: AiGateway): GatewaySpy {
  const calls: { kind: string; runId: string | null }[] = [];
  const gateway = new Proxy(real, {
    get(target, prop, receiver) {
      if (prop === 'call') {
        return (kind: AiCapability, data: unknown, opts?: { runId?: string; signal?: AbortSignal; budgetScope?: string }) => {
          calls.push({ kind, runId: opts?.runId ?? null });
          return (target as never as { call: typeof AiGateway.prototype.call }).call(kind, data, opts as never);
        };
      }
      return Reflect.get(target, prop, receiver);
    },
  }) as AiGateway;
  return { gateway, calls };
}

function originSha(bench: ChapterBench): [string, string][] {
  return bench.pages.map((p) => [p.name, hashFile(p.filePath)] as [string, string]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

describe('STAGE 06 · PHASE 18 — T-N1/T-E1: السلسلة كاملة تحت فخ الشبكة + الحتمية', () => {
  it('L0 إقتراح-فقط ثم L3 تنفيذ كامل عبر ZenithAgent الحقيقي — تحت فخ fetch: صفر نداء شبكة عبر السلسلة كاملها · الأصول ساكنة · الشبكة الحتمية مُثبتة', async () => {
    const ctx: TestContext = makeContext();
    const bench = await makeChapterBench(ctx);
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    await registry.upsert({ ...mock, enabled: true });
    const spy = spyGateway(
      new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }),
    );
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: spy.gateway, shaper, fontsDir: FONTS });
    const agent = new ZenithAgent(ctx.projects, spy.gateway, runtime, FONTS, () => {}, async () => shaper);
    const before = originSha(bench);

    const trap = trapFetch();
    try {
      ctx.projects.setAutonomy(bench.projectId, 'L0');
      const l0 = await agent.executeCommand(
        { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
        { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'حرر هذا الفصل بالكامل' },
      );
      expect(typeof l0.note === 'string' && l0.note.length > 0, 'L0 يعيد {note}').toBe(true);
      expect(l0.jobId, 'L0 بلا مهمة').toBeUndefined();

      ctx.projects.setAutonomy(bench.projectId, 'L3');
      const l3 = await agent.executeCommand(
        { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
        { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'حرر هذا الفصل بالكامل' },
      );
      expect(l3.jobId).toBeTruthy();

      expect(trap.tally(), 'صفر استدعاء شبكة عبر السلسلة الكاملة (وكيل+محرك+بوابة)').toBe(0);
      expect(spy.calls.filter((c) => c.kind === 'translate').length, 'لا ترجمة في وضع editing').toBe(0);
      expect(originSha(bench), 'sha256 الأصول ساكنة تحت الفخ').toEqual(before);
      expect(
        bench.pages.map((p) => [p.name, p.sha256] as [string, string]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)),
      ).toEqual(before);

      const g1 = computePageVerdictGrid(ctx.projects, bench.projectId, l3.jobId!, bench.pages.map((p) => p.pageId));
      const g2 = computePageVerdictGrid(ctx.projects, bench.projectId, l3.jobId!, bench.pages.map((p) => p.pageId));
      expect(JSON.stringify(g1.map((r) => [r.pageId, r.verdict])), 'شبكة الأحكام idempotent على الاستدعاءين').toBe(
        JSON.stringify(g2.map((r) => [r.pageId, r.verdict])),
      );
      expect(g1.length).toBe(bench.pages.length);
    } finally {
      trap.release();
    }
  }, 600000);
});
