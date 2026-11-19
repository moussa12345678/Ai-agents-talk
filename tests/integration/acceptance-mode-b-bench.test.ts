// STAGE 06 · PHASE 12-13 — اختبار القبول 2 (صف المصفوفة 21 · FR-T6-025)
// ─────────────────────────────────────────────────────────────────────────────
// فصل Mode B ذاتياً فوق كرسي الترجمة (plumbing موسوم mock — القاعدتان 20/33):
// الدليل المطلوب حرفياً: **الحلقة الحقيقية + موسمية القاعدة 20**. الشهود:
//  1) تشغيل فصل Mode B كامل (12 صفحة، بذور 501-512) عبر ZenithAgent الحقيقي
//     + المنسق الحقيقي + الأنابيب الحقيقية — لا vi.mock ولا استبدال محركات.
//  2) عقد Mode B الجوهري: كل ترجمة مرتبطة بصفحتها ومنطقتها — OCR لكل منطقة
//     وترجمة لكل منطقة (JOIN حي عبر regions/ocr_results/translations).
//  3) الحلقة الحقيقية عملت: أحداث qc-report لكل صفحة (INSPECT المحدود فوق
//     مصفوفة ترجمة كاملة) + شبكة أحكام صفحة-بصفحة (كلها pass — كرسي نظيف).
//  4) الأصول لم تُمس: pages.hash == sha256(الملف) == بصمة المبيّن بعد التشغيل.
//  5) موسمية القاعدة 20: إعادة التشغيل تتخطى المُصدَّر (resume-skipped-exported
//     skipped=12) بصفر تكلفة AI — ولا ادعاء جودة مزود.
//  6) حصانة كرسي Mode B: الأنبوب لا يتطلّب مفتاحاً حياً (V1-V8 خارج النطاق —
//     freeze §4) والمزود الوهمي الموسوم هو البوابة الوحيدة.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { hashFile } from '@main/services/projects/projectService';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import type { AiCapability } from '@shared/contracts/ai';
import type { AiGateway as AiGatewayType } from '@main/services/ai/gateway';
import { makeContext, NASKH } from '../helpers/context';
import {
  makeModeBChapterBench,
  computeModeBManifestHash,
} from '../helpers/chapter-bench';
import { computePageVerdictGrid, verdictClass } from '../helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

interface ModeBStack {
  registry: ProviderRegistry;
  agent: ZenithAgent;
  runtime: PipelineRuntime;
  shaper: ShapingService;
  calls: { kind: string; runId: string | null }[];
  spy: { start(): void; since(): number };
}

/** جاسوس تجميري حول البوابة الحقيقية — يعدّ النداءات ولا يستبدلها (FR-T6-022 روحاً) */
function spyModeBStack(ctx: ReturnType<typeof makeContext>, slowMs: number): Promise<ModeBStack> {
  return (async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    await registry.upsert({ ...mock, enabled: true });
    const base = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const calls: { kind: string; runId: string | null }[] = [];
    const rawCall = base.call.bind(base) as unknown as
      (...a: unknown[]) => Promise<unknown>;
    const gateway = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'call') {
          return async (...args: unknown[]) => {
            const [kind, , opts] = args as [AiCapability, unknown, { runId?: string } | undefined];
            calls.push({ kind, runId: opts?.runId ?? null });
            if (slowMs > 0) await new Promise((r) => setTimeout(r, slowMs));
            return rawCall(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AiGatewayType;
    const shaper = await ShapingService.create(NASKH);
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });
    const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS, () => {}, async () => shaper);
    const spy = {
      start: () => { calls.length = 0; },
      since: () => calls.length,
    };
    return { registry, agent, runtime, shaper, calls, spy };
  })();
}

async function jobStatus(ctx: ReturnType<typeof makeContext>, projectId: string, jobId: string): Promise<string> {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return ((db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId) ?? {}) as { status?: string }).status ?? '';
  } finally {
    db.close();
  }
}

function qcReportCount(ctx: ReturnType<typeof makeContext>, projectId: string, jobId: string): number {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (db.prepare(`SELECT COUNT(*) AS c FROM job_events WHERE job_id = ? AND kind = 'qc-report'`).get(jobId) as { c: number }).c;
  } finally {
    db.close();
  }
}

function warnEvent(ctx: ReturnType<typeof makeContext>, projectId: string, jobId: string): { reason: string; skipped: number } | null {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const rows = db
      .prepare(`SELECT data FROM job_events WHERE job_id = ? AND kind = 'warn' AND data LIKE '%resume-skipped-exported%'`)
      .all(jobId) as { data: string }[];
    if (rows.length === 0) return null;
    return JSON.parse(rows[rows.length - 1]!.data) as { reason: string; skipped: number };
  } finally {
    db.close();
  }
}

const AI_CAPABILITIES: readonly string[] = ['detection', 'ocr', 'translation', 'context', 'vision-qc'];

describe('STAGE 06 · PHASE 12-13 — اختبار القبول 2: فصل Mode B ذاتياً (صف المصفوفة 21)', () => {
  it('Acceptance Test 2 — تشغيل Mode B كامل ذكياً: ربط كل ترجمة بصفحتها ومنطقتها + الحلقة الحقيقية + الأصول لم تُمس', async () => {
    const ctx = makeContext();
    const bench = await makeModeBChapterBench(ctx);
    const { agent, registry, shaper, runtime, calls } = await spyModeBStack(ctx, 0);

    expect(runtime).toBeInstanceOf(PipelineRuntime);
    expect(shaper).toBeInstanceOf(ShapingService);
    expect(bench.pages.length).toBe(12);
    expect(bench.manifestSha256).toBe(computeModeBManifestHash(bench.pages));

    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل بالكامل' },
    );
    expect(res.jobId).toBeTruthy();
    expect(await jobStatus(ctx, bench.projectId, res.jobId!)).toBe('completed');

    // عقد Mode B: كل منطقة لها OCR وترجمة مرتبطة بصفحتها (JOIN حي):
    const { db } = ctx.projects.openProject(bench.projectId);
    try {
      for (const p of bench.pages) {
        const regions = (db.prepare('SELECT COUNT(*) AS c FROM regions WHERE page_id = ?').get(p.pageId) as { c: number }).c;
        expect(regions, `منطقة على ${p.name}`).toBeGreaterThan(0);
        const ocr = (db.prepare('SELECT COUNT(*) AS c FROM ocr_results o JOIN regions r ON o.region_id = r.id WHERE r.page_id = ?').get(p.pageId) as { c: number }).c;
        expect(ocr, `OCR كامل لمناطق ${p.name}`).toBe(regions);
        const tr = (db.prepare('SELECT COUNT(*) AS c FROM translations t JOIN regions r ON t.region_id = r.id WHERE r.page_id = ?').get(p.pageId) as { c: number }).c;
        expect(tr, `ترجمة مرتبطة بمنطقة ${p.name}`).toBe(ocr);
      }
    } finally {
      db.close();
    }

    // الحلقة الحقيقية فوق مصفوفة Mode B: INSPECT أصدر تقريراً لكل صفحة —
    // والشبكة فوق الحلقة كاملة عبر أمر الوكيل تساوي مبيّناً نظيفاً (12 pass):
    expect(qcReportCount(ctx, bench.projectId, res.jobId!)).toBe(bench.pages.length);
    const grid = computePageVerdictGrid(ctx.projects, bench.projectId, res.jobId!, bench.pages.map((p) => p.pageId));
    expect(grid.length).toBe(12);
    for (const row of grid) expect(verdictClass(row.verdict)).toBe('pass');

    // الأصول لم تُمس: بصمة الملف == بصمة المبيّن == عمود pages.hash:
    for (const p of bench.pages) {
      expect(hashFile(p.filePath), `أصل ${p.name}`).toBe(p.sha256);
    }
    const { db: db2 } = ctx.projects.openProject(bench.projectId);
    try {
      for (const p of bench.pages) {
        expect((db2.prepare('SELECT hash FROM pages WHERE id = ?').get(p.pageId) as { hash: string }).hash).toBe(p.sha256);
      }
    } finally {
      db2.close();
    }

    // البوابة مسار AI وحيد: كل النداءات من قدرات الاتحاد المجمّد ومرمّزة بالمهمة:
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      expect(AI_CAPABILITIES.includes(c.kind)).toBe(true);
      expect((c.runId ?? '').startsWith('job:')).toBe(true);
    }
    // موسمية القاعدة 20: المزود المفعّل هو الموسوم الوهمي فقط:
    const enabled = registry.list().filter((p) => p.enabled);
    expect(enabled.map((p) => p.id)).toEqual(['mock']);
  }, 180000);

  it('حصانة كرسي Mode B — إعادة التشغيل تتخطى المُصدَّر بصفر تكلفة AI (موسومة القاعدة 20)', async () => {
    const ctx = makeContext();
    const bench = await makeModeBChapterBench(ctx);
    const { agent, spy } = await spyModeBStack(ctx, 0);

    const first = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل' },
    );
    expect(await jobStatus(ctx, bench.projectId, first.jobId!)).toBe('completed');

    const trBefore = translateCount(ctx, bench.projectId);
    spy.start();

    const second = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'أعد ترجمة الفصل' },
    );
    expect(await jobStatus(ctx, bench.projectId, second.jobId!)).toBe('completed');

    // التخطي الممتنع: حدث warn موثق resume-skipped-exported skipped=12 —
    // وصفر تكلفة AI في الجولة الثانية (القاعدة 20: لا حساب mock نجاحاً):
    expect(warnEvent(ctx, bench.projectId, second.jobId!)).toMatchObject({ reason: 'resume-skipped-exported', skipped: 12 });
    expect(spy.since()).toBe(0);
    expect(translateCount(ctx, bench.projectId)).toBe(trBefore);
  }, 180000);
});

function translateCount(ctx: ReturnType<typeof makeContext>, projectId: string): number {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (db.prepare('SELECT COUNT(*) AS c FROM translations').get() as { c: number }).c;
  } finally {
    db.close();
  }
}
