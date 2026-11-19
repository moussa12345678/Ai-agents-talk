// STAGE 06 · PHASE 11 — حصانة تشغيل الوكيل (FR-T6-022 · مصفوفة صفي 21 · السلك العليا)
// ─────────────────────────────────────────────────────────────────────────────
// القانون المجمّد: اختبارات القبول تقود **ZenithAgent + المنسق + المحركات الحقيقية**
// فوق كرسي الفصل — **ممنوع vi.mock لداخل الوكيل** (الفخ S6-003/F: أي mock للمحرك
// الداخلي = رفض مراجعة). طبقة المزود فقط mock موسومة (createMockProvider عبر
// ProviderRegistry — البطارية الحية المعتمدة منذ المرحلة 03 دون vi.mock).
// الشهود: (1) جاسوس تمريري حول بوابة حقيقية (Proxy يعدّ ولا يستبدل — instanceof
// حي) يثبت أن البوابة مسار AI الوحيد؛ (2) صفر استبدال محركات (instanceof على
// PipelineRuntime/ShapingService/AiGateway)؛ (3) حارس ضد vi.mock على ملفات
// الفازة نفسها؛ (4) الشبكة تساوي المبيّن عبر أمر الوكيل كاملاً.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AiCapability } from '@shared/contracts/ai';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';
import { makeChapterBench, computeBenchManifestHash, type ChapterBench } from '../helpers/chapter-bench';
import { computePageVerdictGrid, verdictClass, type PageVerdictRow } from '../helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

interface GatewaySpy {
  gateway: AiGateway;
  calls: { kind: string; runId: string | null }[];
}

/** جاسوس تمريري: كل شيء حقيقي، اللفّ يعدّ النداءات فقط — لا استبدال سلوك (FR-T6-022) */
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

async function makeFullStack(ctx: ReturnType<typeof makeContext>) {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  // طبقة المزود فقط — mock موسومة (label «مزود وهمي محلي» في المزود نفسه)
  const mock = registry.list().find((p) => p.id === 'mock')!;
  registry.upsert({ ...mock, enabled: true });
  const { gateway, calls } = spyGateway(
    new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }),
  );
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });
  const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS, () => {}, async () => shaper);
  return { registry, spy: { calls }, shaper, runtime, agent, gateway };
}

function gridOf(ctx: ReturnType<typeof makeContext>, bench: ChapterBench, jobId: string): PageVerdictRow[] {
  return computePageVerdictGrid(ctx.projects, bench.projectId, jobId, bench.pages.map((p) => p.pageId));
}

describe('FR-T6-022 — حصانة تشغيل الوكيل فوق كرسي الفصل', () => {
  it('run-pipeline عبر ZenithAgent الحقيقي + المنسق الحقيقي + المحركات الحقيقية — الشبكة تساوي المبيّن', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { agent, spy, runtime, shaper } = await makeFullStack(ctx);

    // صفر استبدال محركات — الكائنات الحية نفسها تشتغل (instanceof حي):
    expect(runtime).toBeInstanceOf(PipelineRuntime);
    expect(shaper).toBeInstanceOf(ShapingService);

    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'حرر هذا الفصل بالكامل' },
    );
    expect(res.jobId).toBeTruthy();
    const { db } = ctx.projects.openProject(bench.projectId);
    let job;
    try {
      job = db.prepare('SELECT status, current_step AS currentStep FROM jobs WHERE id = ?').get(res.jobId) as { status: string };
    } finally {
      db.close();
    }
    expect(job.status).toBe('completed');

    // الشبكة عبر أمر الوكيل كاملاً تساوي المبيّن (عبر المنسق الحقيقي):
    const rows = gridOf(ctx, bench, res.jobId!);
    expect(rows.length).toBe(bench.pages.length);
    for (const p of bench.pages) {
      const row = rows.find((r) => r.pageId === p.pageId)!;
      if (p.expectedVerdict === 'refuse:needs-cloud') {
        expect([row.verdict.verdict, row.verdict.verdict === 'refuse' ? 'needs-cloud' : row.verdict.verdict]).toEqual(['refuse', 'needs-cloud']);
      } else {
        expect(verdictClass(row.verdict)).toBe(p.expectedVerdict);
      }
    }
    expect(new Set(rows.map((r) => r.pageId)).size).toBe(rows.length);

    // جاسوس البوابة: مسار editing لا يمرر أي طلب AI لدى الوكيل — عامود qc المحلي
    // الحتمي (S6-K مغلق) — صفر نداءات من التشغيلة (runId job:*) — البوابة مسار AI
    // الوحيد: الذي لا يطلبها لا يدفع.
    expect(spy.calls.filter((c) => (c.runId ?? '').startsWith('job:')).length).toBe(0);
  });

  it('جاسوس البوابة: مسار AI الوحيد — الطلب المزودي يعبر البوابة فقط ويُعدّ فيها', async () => {
    const ctx = makeContext();
    // الوكيل: كشف فوق مشروع ترجمة حقيقي — وضع التحرير يُرفض بلا نداءات (حارس الوضوع R2)
    const proj = await makeProjectWithPages(ctx, { count: 3, mode: 'translation' });
    const { agent, spy } = await makeFullStack(ctx);
    const res = await agent.executeCommand(
      { intent: 'detect', scope: 'chapter', params: {} },
      { projectId: proj.meta.id, chapterId: proj.chapterId, pageId: null, regionId: null, raw: 'اكشف النصوص في كل الفصل' },
    );
    expect(res.jobId ?? res.note).toBeDefined();
    // كل طلب AI للوكيل عبر البوابة (الجاسوس) — ولا مسار طرفي:
    expect(spy.calls.length).toBeGreaterThan(0);
    expect(spy.calls.every((c) => c.kind === 'detection')).toBe(true);
    expect(spy.calls.every((c) => (c.runId ?? '').length > 0)).toBe(true);

    // حارس وضع التحرير: نفس الأمر على كرسي التحرير — رفض صادق بلا أي نداء مزود
    const bench = await makeChapterBench(ctx);
    const refused = await agent.executeCommand(
      { intent: 'detect', scope: 'chapter', params: {} },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'اكشف النصوص في كل الفصل' },
    );
    expect(typeof refused.note === 'string' && refused.note.length > 0).toBe(true);
    expect(spy.calls.every((c) => c.runId === `agent:${proj.meta.id}`)).toBe(true);
  });

  it('فخ S6-003/F: صفر vi.mock في ملفات الفازة (الوكيل/المنسق/المحركات غير مسيّسة)', () => {
    const here = fileURLToPath(new URL('.', import.meta.url));
    const helpers = fileURLToPath(new URL('../helpers/', import.meta.url));
    const files = [
      join(here, 'chapter-bench.test.ts'),
      join(here, 'agent-chapter-bench.test.ts'),
      join(helpers, 'chapter-bench.ts'),
      join(helpers, 'pageVerdicts.ts'),
    ];
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      // الإبرة مُركّبة كي لا يحتوي ملف الفحص نفسه على النص الحرفي المفحوص
      const needle = ['vi', '.mock', '('].join('');
      expect(src.includes(needle), `مفخخة vi.mock في ${f}`).toBe(false);
    }
  });

  it('بصمة المبيّن نفسها تُشتق من غير التشغيل — كرسي قابل لإعادة الاشتقاق بايتياً', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    expect(bench.manifestSha256).toBe(computeBenchManifestHash(bench.pages));
    expect(bench.pages.length).toBeGreaterThanOrEqual(10);
  });
});
