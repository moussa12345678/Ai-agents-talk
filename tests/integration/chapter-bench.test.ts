// STAGE 06 · PHASE 11 — كرسي الفصل + شبكة الأحكام + قياس الكشف الموسوم
// (FR-T6-021 · FR-T6-023 · FR-T6-024 · مصفوفة صفي 20)
// ─────────────────────────────────────────────────────────────────────────────
// الدليل المطلوب حرفياً من التجميد:
//  • FR-T6-021: pages.hash == sha256(الملف) == المبيّن + حارس تغطية (كل عائلة وكل
//    صنف حكم مُمثَّل) — فوق صفحات sharp حقيقية وعيوب مُبذَّرة حتمية.
//  • FR-T6-023: الشبكة تساوي المبيّن (حكم واحد لكل صفحة من حالة الصفحة) + كناري:
//    صفحة فاشلة بين ناجحات لا تختفي في التقرير (الصفوف الفردية محفوظة).
//  • FR-T6-024: حساب المقاييس + اختبار حضور الوسم — مصدر حتمي موسوم، ليست جودة
//    مزود، لا ادعاء 100% على أي شيء حقيقي (§10.5).
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { AiError } from '@main/services/ai/errors';
import type { ProviderCallContext, TranslationRequest, TranslationResponse } from '@shared/contracts/ai';
import type { JobRecord } from '@shared/domain/types';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';
import {
  benchCoverageGuard,
  computeBenchManifestHash,
  makeChapterBench,
  BENCH_FAMILIES,
  BENCH_EXPECTED_VERDICTS,
  type ChapterBench,
} from '../helpers/chapter-bench';
import {
  computePageVerdictGrid,
  detectionMetrics,
  summaryOfGrid,
  verdictClass,
  DETECTION_METRICS_SOURCE_LABEL,
  type PageVerdictRow,
} from '../helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

async function makeRuntime(ctx: ReturnType<typeof makeContext>, onEvent?: (jobId: string, kind: string, data: Record<string, unknown>) => void) {
  const gateway = new AiGateway(new ProviderRegistry(ctx.appDb, new MemoryVault()), new InMemoryUsageStore());
  return new PipelineRuntime({
    projects: ctx.projects,
    gateway,
    shaper: await ShapingService.create(NASKH),
    fontsDir: FONTS,
    ...(onEvent ? { onEvent: (job, kind, data) => onEvent(job.id, kind, data) } : {}),
  });
}

/** ترجمة حكم الشبكة إلى تصنيف المبيّن — عقد المساواة (refuse ببذرة needs-cloud يبقى رفضاً) */
function toBenchClass(rows: PageVerdictRow[], bench: ChapterBench): { pageId: string; got: string; want: string } | null {
  const byId = new Map(bench.pages.map((p) => [p.pageId, p]));
  for (const r of rows) {
    const spec = byId.get(r.pageId);
    if (!spec) return { pageId: r.pageId, got: 'صفحة خارج المبيّن', want: 'صفحة المبيّن' };
    const got = verdictClass(r.verdict);
    const want =
      spec.expectedVerdict === 'refuse:needs-cloud'
        ? 'refuse'
        : spec.expectedVerdict === 'review'
          ? 'review'
          : 'pass';
    if (got !== want) return { pageId: r.pageId, got, want };
    if (spec.expectedVerdict === 'refuse:needs-cloud' && r.verdict.verdict === 'refuse' && !r.verdict.reason.startsWith('needs-cloud:')) {
      return { pageId: r.pageId, got: r.verdict.reason, want: 'needs-cloud:TOFU' };
    }
  }
  return null;
}

describe('FR-T6-021 — كرسي الفصل: البصمات + حارس التغطية', () => {
  it('pages.hash == sha256(الملف) == المبيّن — ثلاثية الدليل فوق البايتات', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { db } = ctx.projects.openProject(bench.projectId);
    try {
      for (const p of bench.pages) {
        const row = db.prepare('SELECT hash FROM pages WHERE id = ?').get(p.pageId) as { hash: string };
        const file = createHash('sha256').update(readFileSync(p.filePath)).digest('hex');
        expect(row.hash).toBe(p.sha256);
        expect(file).toBe(p.sha256);
      }
      expect(bench.manifestSha256).toBe(computeBenchManifestHash(bench.pages));
      expect(bench.pages.length).toBeGreaterThanOrEqual(10);
    } finally {
      db.close();
    }
  });

  it('حارس التغطية: كل عائلة وكل صنف حكم مُمثَّل + مراجعة لكل عائلة', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const guard = benchCoverageGuard(bench);
    expect(guard.problems).toEqual([]);
    expect(guard.ok).toBe(true);

    const families = new Set(bench.pages.map((p) => p.family));
    expect([...families].sort()).toEqual([...BENCH_FAMILIES].sort());
    const verdicts = new Set(bench.pages.map((p) => p.expectedVerdict));
    expect([...verdicts].sort()).toEqual([...BENCH_EXPECTED_VERDICTS].sort());
    expect(bench.pages.filter((p) => p.expectedVerdict === 'review').length).toBeGreaterThanOrEqual(BENCH_FAMILIES.length);
    expect(bench.pages.filter((p) => p.expectedVerdict === 'refuse:needs-cloud').length).toBeGreaterThanOrEqual(1);

    // الحارس رافض فعلاً — عيب مُزروع في التغطية يُكشف (لا حرص صامت):
    const broken: ChapterBench = { ...bench, pages: bench.pages.filter((p) => p.family !== 'CG') };
    expect(benchCoverageGuard(broken).ok).toBe(false);
    const noVerdictClass: ChapterBench = {
      ...bench,
      pages: bench.pages.filter((p) => p.expectedVerdict !== 'refuse:needs-cloud'),
    };
    expect(benchCoverageGuard(noVerdictClass).problems.some((s) => s.includes('refuse'))).toBe(true);
  });
});

describe('FR-T6-023 — شبكة أحكام لكل صفحة فوق الأنبوب الحقيقي', () => {
  it('الشبكة تساوي المبيّن — حكم واحد لكل صفحة من حالة الصفحة (qc-report/page-failed) لا من حالة المهمة', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const runtime = await makeRuntime(ctx);
    const { job, loop } = await runtime.runWithCorrectLoop({
      projectId: bench.projectId,
      chapterId: bench.chapterId,
      pageIds: null,
      pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    // حالة المهمة الصادقة — لكن الشبكة لا تُشتق منها:
    expect(job.status).toBe('completed');
    expect(loop.unprovablePages).toBe(0);

    const rows = computePageVerdictGrid(ctx.projects, bench.projectId, job.id, bench.pages.map((p) => p.pageId));
    expect(rows.length).toBe(bench.pages.length); // صف لكل صفحة — لا صفوف زائدة
    expect(new Set(rows.map((r) => r.pageId)).size).toBe(rows.length); // حكم واحد بالضبط

    // مساواة الشبكة بالمبيّن — عيب صفحة منطقي vs حكم فعلي:
    const mismatch = toBenchClass(rows, bench);
    expect(mismatch).toBeNull();

    // حلقة التصحيح استهلكت المُفشِّس الموثق — التصنيفات على مستوى الصفحة:
    const tofu = loop.results.filter((r) => r.code === 'TOFU');
    expect(tofu.length).toBeGreaterThan(0);
    expect(tofu.every((r) => r.outcome === 'needs-cloud' && r.correctTasks === 0)).toBe(true);
    const floor = loop.results.find((r) => r.code === 'MINFONT_FLOOR')!;
    expect(floor.outcome).toBe('exhausted');
    expect(floor.correctTasks).toBe(2);
  });

  it('كناري: صفحة فاشلة بين ناجحات لا تختفي — الصفوف الفردية محفوظة والحكم من الصفحة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 5, mode: 'translation' });
    let pages: { id: string; originalPath: string }[];
    { const { db } = ctx.projects.openProject(meta.id); try { pages = ctx.projects.listPages(db, chapterId); } finally { db.close(); } }
    const failPageId = pages[2]!.id;

    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    registry.registerKind('canary-page-fail', (cfg) => {
      const base = createMockProvider(cfg);
      return {
        ...base,
        async translate(req: TranslationRequest, ctx2: ProviderCallContext): Promise<TranslationResponse> {
          if ((req.segments ?? []).some((s) => String(s.regionId).startsWith(`${failPageId}:`))) {
            throw new AiError('AI_PROVIDER_ERROR', 'INJECTED_PAGE_FAILURE', false);
          }
          return base.translate!(req, ctx2);
        },
      };
    });
    registry.upsert({ id: 'canary-page-fail', label: 'كناري فشل صفحة', kind: 'canary-page-fail',
      capabilities: ['detection', 'ocr', 'translation', 'context'], production: false, enabled: true, baseUrl: null, model: null });
    registry.upsert({ ...registry.list().find((p) => p.id === 'mock')!, enabled: false });

    const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
    const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper: await ShapingService.create(NASKH), fontsDir: FONTS });
    const job: JobRecord = await runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'translation',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    expect(job.status).toBe('completed-with-failures');

    // الحكم من حالة الصفحة: الكناري refuse موثوق السبب، والناجحات بقفتها صفحتها
    const rows = computePageVerdictGrid(ctx.projects, meta.id, job.id, pages.map((p) => p.id));
    expect(rows.length).toBe(5);
    const canary = rows.find((r) => r.pageId === failPageId)!;
    expect(canary.verdict.verdict).toBe('refuse');
    if (canary.verdict.verdict === 'refuse') {
      expect(canary.verdict.reason).toContain('INJECTED_PAGE_FAILURE');
    }
    const summary = summaryOfGrid(rows);
    expect(summary.refuse).toBe(1); // الفشل الفردي حي في التقرير — لا وسط يبتلعه
    expect(summary.pass).toBe(4); // الناجحات بقيت pass رغم حالة المهمة المختلطة
    expect(rows.every((r) => r.verdict.verdict !== 'refuse' || r.pageId === failPageId)).toBe(true);
  });
});

describe('FR-T6-024 — قياس جودة الكشف موسوماً على الكوربوس الاصطناعي', () => {
  it('المقاييس محسوبة من شبكة الكرسي + مصدر حتمي موسوم الوسم (ليست جودة مزود — §10.5)', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const runtime = await makeRuntime(ctx);
    const { job } = await runtime.runWithCorrectLoop({
      projectId: bench.projectId, chapterId: bench.chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    expect(job.status).toBe('completed');

    const rows = computePageVerdictGrid(ctx.projects, bench.projectId, job.id, bench.pages.map((p) => p.pageId));
    const expected = new Map(bench.pages.map((p) => [p.pageId, p.defects.length > 0 ? 'defective' : 'clean'] as const));
    const report = detectionMetrics(expected, rows);

    // اختبار حضور الوسم — إلزامي في التقرير:
    expect(report.sourceLabel).toBe(DETECTION_METRICS_SOURCE_LABEL);
    expect(report.sourceLabel).toContain('deterministic-bench');
    expect(report.sourceLabel).toContain('ليس جودة مزود');
    expect(report.groundTruth).toContain('seeded-defect-manifest');

    // الأرقام مشتقة من الصفوف الفردية المرئية — لا متوسط يخفي كناري:
    expect(report.rows.length).toBe(bench.pages.length);
    const recomputed = report.rows.reduce(
      (acc, r) => { if (r.tp) acc.tp++; if (r.fp) acc.fp++; if (r.fn) acc.fn++; if (r.tn) acc.tn++; return acc; },
      { tp: 0, fp: 0, fn: 0, tn: 0 },
    );
    expect(report.confusion).toEqual(recomputed);
    // الحساب رياضيات صحيحة (وليس تعبئة يدوية): precision من confusion
    const { tp, fp, fn } = report.confusion;
    expect(report.precision).toBeCloseTo(tp / (tp + fp));
    expect(report.recall).toBeCloseTo(tp / (tp + fn));
    // على هذا الكوربوس الحتمي: كل صفحة معيبة تُكتشف وكل نظيفة صامتة — أرقام مقيسة لا مُدّعاة
    expect(report.confusion.fn).toBe(0);
    expect(report.confusion.fp).toBe(0);
  });
});
