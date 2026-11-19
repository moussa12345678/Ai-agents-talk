// STAGE 06 · PHASE 19 — خط أساس الأداء المقيس فوق تشغيلات الفصل (صف المصفوفة 31)
// ─────────────────────────────────────────────────────────────────────────────────
// القانون المتوارث (NFR-T5-006 · «مقياس لا مُختلَق» — عصا الشواهد القاتلة):
//  · قياس صادق بلا أي أحكام زمنية متقلبة: الوسيط هو المسجَّل، وكل الأزمنة الفردية
//    تُطبع بشفافية كاملة عبر [perf-baseline-chapter] لتنسخ إلى وثيقة المرجع
//    docs/stage-06/testing/performance-baseline.md — الفوازات اللاحقة تقارن ضدها.
//  · تحقُّق صحة المسار/الحدس شرط صحة القياس: لا نقيس محركاً يُعطي جواباً مختلفاً
//    كل مرة — كل تشغيلة يجب أن تُعيد باسماً حتمياً مطابقاً (queueEnqueued=14 وشبكة
//    أحكام 6 pass / 4 review / 2 refuse needs-cloud فوق كرسي 12 صفحة).
//  · الادعاءات الزمنية الوحيدة: أثمان موجبة متناهية (Number.isFinite && dt>0) وسقف
//    سخيٌّ جداً مكتوم الانحدارات الجسيمة فقط — هو سقف تقاطُعٍ لا هدف أداء،
//    والأهداف الرقمية الحقيقية تُضبَط لاحقاً بقياس أوسع لا بالإختراع.
//  · بلا vi.mock إطلاقاً — كرسي حقيقي كامل (makeFullStack) فوق مشروع فصل حقيقي.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { decideReviewItem } from '@main/services/queue/queueStore';
import {
  insertCleanupJob,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import { hashFile } from '@main/services/projects/projectService';
import { makeContext, NASKH, type TestContext } from '../../tests/helpers/context';
import { makeChapterBench, type ChapterBench } from '../../tests/helpers/chapter-bench';
import { computePageVerdictGrid, verdictClass, type PageVerdictRow } from '../../tests/helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

async function makeFullStack(ctx: TestContext): Promise<PipelineRuntime> {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  await registry.upsert({ ...mock, enabled: true });
  const gateway = new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
  const shaper = await ShapingService.create(NASKH);
  return new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });
}

/** تحقُّق الحدس الحتمي لكل تشغيلة — شرط صحة القياس (المسار الصحيح قبل الوسيط) */
function expectBenchVerdicts(rows: PageVerdictRow[], bench: ChapterBench, runTag: string): void {
  expect(rows.length, `تشغيلة ${runTag}: صف لكل صفحة`).toBe(bench.pages.length);
  for (const p of bench.pages) {
    const row = rows.find((r) => r.pageId === p.pageId)!;
    const cls = verdictClass(row.verdict);
    const expectedCls = p.expectedVerdict === 'refuse:needs-cloud' ? 'refuse' : p.expectedVerdict;
    expect(cls, `تشغيلة ${runTag}: حكم ${p.name}`).toBe(expectedCls);
    if (cls === 'refuse') {
      expect(row.verdict.verdict === 'refuse' && row.verdict.reason.startsWith('needs-cloud:'), `تشغيلة ${runTag}: سبب needs-cloud لـ ${p.name}`).toBe(true);
    }
  }
}

function openQueueIds(ctx: TestContext, projectId: string): string[] {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const rows = db.prepare(`SELECT id FROM review_queue WHERE status = 'OPEN' ORDER BY id ASC`).all() as unknown as { id: string }[];
    return rows.map((r) => r.id);
  } finally {
    db.close();
  }
}

describe('STAGE 06 · PHASE 19 — خط أساس الأداء فوق تشغيلات الفصل (صف المصفوفة 31 · مقياس لا مُختلَق)', () => {
  it('M1+M2: وسيط زمن تشغيل فصل كامل بالحلقة المحدودة فوق N=3 كراسٍ طازجة + الحتمية الزمنية bitwise للتقرير', async () => {
    const RUNNING = 3;
    const walls: number[] = [];
    let firstResultsJson: string | null = null;
    for (let i = 0; i < RUNNING; i++) {
      const ctx = makeContext();
      const bench = await makeChapterBench(ctx);
      const runtime = await makeFullStack(ctx);
      const t0 = performance.now();
      const { job, loop } = await runtime.runWithCorrectLoop({
        projectId: bench.projectId,
        chapterId: bench.chapterId,
        pageIds: null,
        pipeline: 'editing',
        options: { runCleanup: false, runQc: true, exportFormat: null },
      });
      const dt = performance.now() - t0;

      expect(Number.isFinite(dt) && dt > 0, `M1: التشغيلة ${i + 1} زمن موجب متناهي`).toBe(true);
      expect(job.status, `M1: التشغيلة ${i + 1} المهمة مكتملة`).toBe('completed');
      expect(loop.queueEnqueued, `M1: التشغيلة ${i + 1} باسم الحلقة (4 منهكة×3 + 2 سحابة×1)`).toBe(14);
      expectBenchVerdicts(computePageVerdictGrid(ctx.projects, bench.projectId, job.id, bench.pages.map((p) => p.pageId)), bench, String(i + 1));

      // M2 — الحتمية bitwise للتقرير اللوبي بين التشغيلتين الأولى والثانية.
      // المُعرّفات (pageId/jobId) تُولَّد عشوائياً لكل كرسي طازج فليست جزءاً من العقد؛
      // الاستقرار المُعلن يُقاس على المنظور المستقر المسمّى الحتمي:
      // (اسم الصفحة، الكود، النتيجة، التكرارات، مهام التصحيح، محاولات الطابور) مرتَّباً —
      // نفس معيار الحتمية الذي أثبتَه P17/V3 فوق بيانات ثابتة:
      const nameOf = (id: string): string => bench.pages.find((p) => p.pageId === id)?.name ?? `?${id}`;
      const resultsJson = JSON.stringify(
        loop.results
          .map((r) => ({ n: nameOf(r.pageId), code: r.code, outcome: r.outcome, occ: r.occurrences, tasks: r.correctTasks, q: r.queueAttempts }))
          .sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : a.code < b.code ? -1 : a.code > b.code ? 1 : 0)),
      );
      if (firstResultsJson === null) {
        firstResultsJson = resultsJson;
      } else {
        expect(resultsJson, 'M2: تقرير الحلقة متطابق bitwise (منظور المسميات) بين تشغيلتين').toBe(firstResultsJson);
      }
      walls.push(dt);
      console.log(`[perf-baseline-chapter] M1 run${i + 1} wall=${dt.toFixed(1)}ms enqueued=${loop.queueEnqueued}`);
    }
    // فرق الجدار بين التشغيلتين الأولى والثانية — تسجَّل شفافياً ولا يُحكَم عليه بحدّ
    // زمني (معيار الحتمية المعلن هو اتساق النتائج bitwise لا اتساق الجدار):
    console.log(`[perf-baseline-chapter] M2 wall-delta |run1-run2|=${Math.abs(walls[0]! - walls[1]!).toFixed(1)}ms (walls=${walls.map((w) => w.toFixed(1)).join(',')})`);
    const m = median(walls);
    console.log(`[perf-baseline-chapter] M1 chapter-run median=${m.toFixed(1)}ms runs=${RUNNING}`);
    // سقف تقاطُع سخيّ قاطِع الانحدارات الجسيمة فقط — ليس هدفاً ولا وعداً زمنياً:
    expect(m, 'M1: الوسيط تحت سقف التقاطع الواسع (سقف تقاطع لا هدف)').toBeLessThan(180000);
  }, 600000);

  it('M3+M4+M5: وسيط أثمان قرارات الطابور البشرية ودورة الذاكرة وحساب شبكة الأحكام فوق تشغيلة بأساس حقيقي', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const runtime = await makeFullStack(ctx);
    const { job } = await runtime.runWithCorrectLoop({
      projectId: bench.projectId,
      chapterId: bench.chapterId,
      pageIds: null,
      pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: null },
    });
    expect(job.status).toBe('completed');

    // ── M3: أثمان القرارات البشرية على الطابور (decideReviewItem) — DECIDED/DISMISSED بالتناوب ──
    // عقد الحلقة (T12): بند OPEN واحد لكل (صفحة، كود) — المفاتيح المكررة تُحدِّث
    // attempts في الصف نفسه، فالكرسي 4×3+2×1=14 إدراجاً منطقياً تُقابل 6 بنود OPEN
    // (REGION_NO_TEXT وMINFONT_FLOOR وTOFU على صفحات المنهك) — النطاق الصادق:
    const openIds = openQueueIds(ctx, bench.projectId);
    expect(openIds.length, 'M3: كل بنود الكرسي المفتوحة (6 مفاتيح فريدة)').toBe(6);
    const decisionTimes: number[] = [];
    {
      const { db } = ctx.projects.openProject(bench.projectId);
      try {
        for (let i = 0; i < openIds.length; i++) {
          const st = i % 2 === 0 ? 'DECIDED' : 'DISMISSED';
          const t0 = performance.now();
          const out = decideReviewItem(db, openIds[i]!, st);
          const dt = performance.now() - t0;
          expect(out, `M3: قرار ${st} على البند ${openIds[i]}`).toBe('ok');
          expect(Number.isFinite(dt) && dt > 0, 'M3: زمن القرار موجب متناهي').toBe(true);
          decisionTimes.push(dt);
        }
        const audit = db.prepare(`SELECT status, decided_by, decided_at FROM review_queue ORDER BY id ASC`).all() as unknown as { status: string; decided_by: string | null; decided_at: string | null }[];
        for (const r of audit) {
          if (r.status === 'DECIDED' || r.status === 'DISMISSED') {
            expect(r.decided_by, 'M3: الحكم البشري موقَّع user').toBe('user');
            expect(r.decided_at, 'M3: زمن الحسم مسجَّل').toBeTruthy();
          }
        }
      } finally {
        db.close();
      }
    }
    console.log(`[perf-baseline-chapter] M3 decide-review median=${median(decisionTimes).toFixed(3)}ms n=${decisionTimes.length} all=${decisionTimes.map((t) => t.toFixed(3)).join(',')}`);

    // ── M4: أثمان دورة الذاكرة المختصرَة (وظيفة→مشتق داخل bbox→أثر→CANDIDATE/REVIEW_REQUIRED→قبول) ──
    const region = (() => {
      const { db } = ctx.projects.openProject(bench.projectId);
      try {
        return db.prepare(
          `SELECT r.id, r.page_id, r.bbox FROM regions r JOIN pages p ON p.id = r.page_id WHERE p.chapter_id = ? ORDER BY r.rowid LIMIT 1`,
        ).get(bench.chapterId) as { id: string; page_id: string; bbox: string } | undefined;
      } finally {
        db.close();
      }
    })();
    expect(region, 'M4: نطاق حقيقي من الكرسي موجود').toBeTruthy();
    const bbox = JSON.parse(region!.bbox) as { x: number; y: number; w: number; h: number };
    const pageId = region!.page_id;
    const page = bench.pages.find((p) => p.pageId === pageId)!;
    const projDir = ctx.projects.getMeta(bench.projectId)!.dirPath;
    const cycleTimes: number[] = [];
    for (let i = 0; i < 3; i++) {
      const jobId = `j-p19-m${i}`;
      const t0 = performance.now();
      const cur1 = ctx.projects.openProject(bench.projectId);
      try {
        insertCleanupJob(cur1.db, {
          id: jobId, projectId: bench.projectId, pageId, scope: 'region',
          regionIds: [region!.id], intent: 'background-restoration', method: 'traditional',
          imageHash: hashFile(page.filePath),
          request: { zone: 'region', regionId: region!.id, regionType: 'dialogue', bbox, polygon: null, locked: false },
        });
        setCleanupJobStatus(cur1.db, jobId, 'READY');
        setCleanupJobStatus(cur1.db, jobId, 'RUNNING');
      } finally {
        cur1.db.close();
      }
      const { data: raw, info } = await sharp(readFileSync(page.filePath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const px = new Uint8Array(raw);
      for (let y = bbox.y; y < bbox.y + bbox.h; y++) {
        for (let x = bbox.x; x < bbox.x + bbox.w; x++) {
          const o = (y * info.width + x) * 4;
          px[o] = 30; px[o + 1] = 180; px[o + 2] = 60; px[o + 3] = 255;
        }
      }
      const png = new Uint8Array(await sharp(Buffer.from(px), { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer());
      const cur2 = ctx.projects.openProject(bench.projectId);
      let artifactId: string;
      try {
        const art = storeCleanupArtifact(cur2.db, projDir, {
          jobId, pageId, regionId: region!.id, role: 'clean',
          png, width: info.width, height: info.height, inputHash: hashFile(page.filePath), maskVersionId: null, providerId: null,
        });
        setCleanupJobStatus(cur2.db, jobId, 'CANDIDATE');
        setCleanupJobStatus(cur2.db, jobId, 'REVIEW_REQUIRED');
        artifactId = art.id;
      } finally {
        cur2.db.close();
      }
      const cur3 = ctx.projects.openProject(bench.projectId);
      try {
        handleCleanupReview(cur3.db, projDir, {
          projectId: bench.projectId, pageId, artifactId, decision: 'ACCEPTED', reviewer: 'user', reason: 'stage6-phase19-baseline',
        });
      } finally {
        cur3.db.close();
      }
      const dt = performance.now() - t0;
      expect(Number.isFinite(dt) && dt > 0, `M4: الدورة ${i + 1} زمن موجب متناهي`).toBe(true);
      cycleTimes.push(dt);
    }
    {
      const { db } = ctx.projects.openProject(bench.projectId);
      try {
        const c = (db.prepare(`SELECT COUNT(*) AS k FROM memory_decisions`).get() as { k: number }).k;
        expect(c, 'M4: ثلاث دورات ذاكرة حقيقية عبر البوابات الحية').toBe(3);
      } finally {
        db.close();
      }
    }
    console.log(`[perf-baseline-chapter] M4 memory-cycle median=${median(cycleTimes).toFixed(1)}ms all=${cycleTimes.map((t) => t.toFixed(1)).join(',')}`);

    // ── M5: أثمان حساب شبكة الأحكام لكل الصفحات (مسار التقرير FR-T6-023) ──
    const GRID_RUNS = 5;
    const gridTimes: number[] = [];
    const pageIds = bench.pages.map((p) => p.pageId);
    for (let i = 0; i < GRID_RUNS; i++) {
      const t0 = performance.now();
      const rows = computePageVerdictGrid(ctx.projects, bench.projectId, job.id, pageIds);
      const dt = performance.now() - t0;
      expect(rows.length, `M5: الشبكة ${i + 1} صف لكل صفحة`).toBe(pageIds.length);
      expect(Number.isFinite(dt) && dt > 0, 'M5: زمن الشبكة موجب متناهي').toBe(true);
      gridTimes.push(dt);
    }
    console.log(`[perf-baseline-chapter] M5 verdict-grid median=${median(gridTimes).toFixed(3)}ms n=${GRID_RUNS} all=${gridTimes.map((t) => t.toFixed(3)).join(',')}`);
  }, 600000);
});
