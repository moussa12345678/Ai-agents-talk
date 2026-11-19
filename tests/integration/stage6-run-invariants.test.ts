// STAGE 06 · PHASE 17 — بطارية ثوابت التشغيل (صف المصفوفة 28 · FR-T6-028)
// ─────────────────────────────────────────────────────────────────────────────
// نص صف 28 في docs/stage-06/acceptance-matrix.md: «Agent-run invariants
// (originals/zero-network/determinism) — مسح نهائي بمرآة المرحلة 5 + تشغيلان
// متطابقان bitwise». الاختبارات الثلاثة تقود PipelineRuntime الحقيقي
// (runWithCorrectLoop) فوق كرسي الفصل الحقيقي — لا محاكاة للوكيل ولا للمحرك:
//  V1) ثبات الأصول (مرآة cleaning-originals-invariant): اللوب المحدود الكامل
//      ثم قرار بشري عبر decideReviewItem — القياس الثلاثي قبل/بعد: (أ) sha256
//      لكل ملف أصل على القرص، (ب) قيمة pages.hash في قاعدة الكرسي، (ج) بصمة
//      شجرة دليل الأصول كاملة (rel:sha256 مرتبة). الثلاثة ساكنة شاملة الفشل.
//  V2) صفر شبكة: فخ `globalThis.fetch` في try/finally مزوَّد بواسم
//      ZERO_NETWORK_TRAP الحتمي — أي نداء شبكة يُسقط المهمة. المرور الكامل مع
//      صفر نداء يحسم أن مسار editing للفحص QC محلي فقط.
//  V3) حتمية bitwise: تشغيلان متطابقان — كرسيّان متماثلان بنفس البذور (101-402)
//      في سياقين مستقلين (W17-1): التشغيل الثاني على نفس الكرسي يرى حالة معدلة
//      من تصحيحات اللوب الأول (مقيساً: نفس الأكواد سِت لكن عدّادات التصحيح مختلفة)
//      فالحتمية الحقيقية هي «نفس المُدخل ⇒ نفس المُخرج»، والمساواة بالمفتاح
//      الجاسم (اسم الصفحة) لأن pageIds يختلفان مشروعياً.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { decideReviewItem } from '@main/services/queue/queueStore';
import { hashFile } from '@main/services/projects/projectService';
import { makeContext, NASKH, type TestContext } from '../helpers/context';
import { makeChapterBench, computeBenchManifestHash, type ChapterBench } from '../helpers/chapter-bench';
import { computePageVerdictGrid } from '../helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

async function makeEditingRuntime(ctx: TestContext): Promise<PipelineRuntime> {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  await registry.upsert({ ...mock, enabled: true });
  const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
    timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
  });
  const shaper = await ShapingService.create(NASKH);
  return new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });
}

function originalsDir(bench: ChapterBench): string {
  return join(bench.pages[0]!.filePath, '..');
}

function byName(a: [string, string], b: [string, string]): number {
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
}

/** (أ) sha256 لكل ملف أصل على القرص — مرتبة باسم الملف. */
function originFileHashes(bench: ChapterBench): [string, string][] {
  return bench.pages.map((p) => [p.name, hashFile(p.filePath)] as [string, string]).sort(byName);
}

/** (ب) قيم pages.hash من قاعدة الكرسي — مرتبة باسم الملف. */
function dbPageHashes(ctx: TestContext, bench: ChapterBench): [string, string][] {
  const { db } = ctx.projects.openProject(bench.projectId);
  try {
    const rows = db
      .prepare(`SELECT file_name AS name, hash FROM pages WHERE chapter_id = ? ORDER BY file_name ASC`)
      .all(bench.chapterId) as unknown as { name: string; hash: string }[];
    return rows.map((r) => [r.name, r.hash] as [string, string]);
  } finally {
    db.close();
  }
}

/** (ج) بصمة شجرة الدليل كاملة — `${rel}:${sha256}` مرتبة ومضمومة ب('|'). */
function treeFingerprint(dir: string): string {
  const out: string[] = [];
  const walk = (rel: string): void => {
    for (const de of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const r = rel === '' ? de.name : `${rel}/${de.name}`;
      if (de.isDirectory()) walk(r);
      else out.push(`${r}:${createHash('sha256').update(readFileSync(join(dir, r))).digest('hex')}`);
    }
  };
  walk('');
  return out.sort().join('|');
}

type TriGuard = { file: [string, string][]; hash: [string, string][]; tree: string };

function takeTriGuard(ctx: TestContext, bench: ChapterBench): TriGuard {
  return {
    file: originFileHashes(bench),
    hash: dbPageHashes(ctx, bench),
    tree: treeFingerprint(originalsDir(bench)),
  };
}

function expectOriginalsUntouched(ctx: TestContext, bench: ChapterBench, before: TriGuard): void {
  expect(originFileHashes(bench), 'أ) sha256 ملفات الأصول على القرص ساكنة').toEqual(before.file);
  expect(dbPageHashes(ctx, bench), 'ب) قيم pages.hash في القاعدة ساكنة').toEqual(before.hash);
  expect(treeFingerprint(originalsDir(bench)), 'ج) شجرة دليل الأصول ساكنة').toBe(before.tree);
  expect(bench.manifestSha256).toBe(computeBenchManifestHash(bench.pages));
}

/** فخ الشبكة — يعيّن globalThis.fetch بمرفوض موسوم ويعيد العدّاد وخصم الفخ. */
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

type ResultRow = { pageId: string; code: string; outcome: string; occurrences: number; correctTasks: number; queueAttempts: number };


/** خريطة pageId → JSON(findings) من أحداث qc-report التشغيلة. */
function findingsRepr(ctx: TestContext, projectId: string, jobId: string): Map<string, string> {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const rows = db
      .prepare(`SELECT data FROM job_events WHERE job_id = ? AND kind = 'qc-report' ORDER BY rowid`)
      .all(jobId) as unknown as { data: string }[];
    const map = new Map<string, string>();
    for (const { data } of rows) {
      const parsed = JSON.parse(data) as { pageId?: string; findings: { code: string; severity: string }[] };
      // تمثيل دلالي يجرد حقول الهوية (pageId/targetId تختلفان مشروعياً كخلايا العهدة):
      // P18-B1: fail-fast on contract break - no silent grouping under one key
      if (!parsed.pageId) throw new Error(`QC_REPORT_PAGELESS:${data.slice(0, 60)}`);
      map.set(parsed.pageId, JSON.stringify((parsed.findings ?? []).map((f) => ({ code: f.code, severity: f.severity }))));
    }
    return map;
  } finally {
    db.close();
  }
}

function gridRepr(ctx: TestContext, bench: ChapterBench, jobId: string): Map<string, string> {
  const grid = computePageVerdictGrid(ctx.projects, bench.projectId, jobId, bench.pages.map((p) => p.pageId));
  return new Map(grid.map((r) => [r.pageId, JSON.stringify(r.verdict)] as const));
}

const LOOP_REQ = (bench: ChapterBench, exportFormat: 'png' | null) => ({
  projectId: bench.projectId,
  chapterId: bench.chapterId,
  pageIds: null,
  pipeline: 'editing' as const,
  options: { runCleanup: false, runQc: true, exportFormat },
});

describe('STAGE 06 · PHASE 17 — بطارية ثوابت التشغيل فوق كرسي الفصل (صف المصفوفة 28)', () => {
  it('V1 — ثبات الأصول: اللوب الحقيقي + قرار بشري عبر الطابور — القياس الثلاثي ساكن شاملة الفشل', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const runtime = await makeEditingRuntime(ctx);
    const before = takeTriGuard(ctx, bench);

    const { job } = await runtime.runWithCorrectLoop(LOOP_REQ(bench, null));
    expect(['completed', 'completed-with-failures']).toContain(job.status);

    // قرار بشري على أول بند طابور مفتوح — تكملة مسار المرحلة 20 (L5):
    {
      const { db } = ctx.projects.openProject(bench.projectId);
      try {
        const open = db.prepare(`SELECT id FROM review_queue WHERE status = 'OPEN' ORDER BY rowid LIMIT 1`).all() as unknown as { id: string }[];
        expect(open.length).toBeGreaterThan(0);
        expect(decideReviewItem(db, open[0]!.id, 'DECIDED')).toBe('ok');
      } finally {
        db.close();
      }
    }

    expectOriginalsUntouched(ctx, bench, before);
  }, 300000);

  it('V2 — صفر شبكة: فخ fetch على اللوب الحقيقي كاملاً — صفر نداء والفحص محلي (T13 على الكرسي كله)', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const runtime = await makeEditingRuntime(ctx);
    const trap = trapFetch();

    try {
      const { job, loop } = await runtime.runWithCorrectLoop(LOOP_REQ(bench, null));
      expect(['completed', 'completed-with-failures']).toContain(job.status);
      expect(trap.tally(), 'صفر نداء شبكة مبذول أثناء اللوب الحقيقي كاملاً').toBe(0);
      expect(loop.inspectedPages).toBe(bench.pages.length);
      expect(loop.unprovablePages).toBe(0);
      for (const p of bench.pages.filter((x) => x.defects.length === 0)) {
        const { db } = ctx.projects.openProject(bench.projectId);
        try {
          const rows = db.prepare(`SELECT id FROM review_queue WHERE status = 'OPEN' AND page_id = ?`).all(p.pageId);
          expect(rows.length, `صفر طابور للصفحة النظيفة ${p.name}`).toBe(0);
        } finally {
          db.close();
        }
      }
    } finally {
      trap.release();
    }
  }, 300000);

  it('V3 — حتمية bitwise: كرسيّان متماثلان بنفس البذور — النتائج/الأحكام/الأحداث/شجرة التصدير متطابقة بيتياً', async () => {
    const ctx1 = makeContext();
    const ctx2 = makeContext();
    const bench1 = await makeChapterBench(ctx1);
    const bench2 = await makeChapterBench(ctx2);

    // العهدة: البذور نفسها ⇒ محتويات الأصول متطابقة بايتاً (المصدر الحتمي):
    expect(bench1.pages.map((p) => [p.name, p.sha256] as [string, string]).sort(byName))
      .toEqual(bench2.pages.map((p) => [p.name, p.sha256] as [string, string]).sort(byName));
    // صك الاختلاف المشروعي الوحيد: هويات المشاريع بين سياقين مستقلين:
    expect(bench1.projectId).not.toBe(bench2.projectId);

    const nameOf1 = new Map(bench1.pages.map((p) => [p.pageId, p.name] as const));
    const nameOf2 = new Map(bench2.pages.map((p) => [p.pageId, p.name] as const));
    const withName = (nameOf: Map<string, string>, rs: readonly ResultRow[]): string[] =>
      rs.map((r) => `${nameOf.get(r.pageId)}|${r.code}|${r.outcome}|${r.occurrences}|${r.correctTasks}|${r.queueAttempts}`).sort();

    const rt1 = await makeEditingRuntime(ctx1);
    const r1 = await rt1.runWithCorrectLoop(LOOP_REQ(bench1, 'png'));
    const exportDir1 = join(ctx1.projects.getMeta(bench1.projectId)!.dirPath, 'work', 'export');
    expect(existsSync(exportDir1), 'التصدير اشتغل في التشغيل الأول').toBe(true);
    const exportTree1 = treeFingerprint(exportDir1);

    const rt2 = await makeEditingRuntime(ctx2);
    const r2 = await rt2.runWithCorrectLoop(LOOP_REQ(bench2, 'png'));
    const exportDir2 = join(ctx2.projects.getMeta(bench2.projectId)!.dirPath, 'work', 'export');
    const exportTree2 = treeFingerprint(exportDir2);

    // loop.results متساوية كاملاً — على تمثيل مفتاحي بالاسم (pageIds يختلفان مشروعياً):
    expect(withName(nameOf2, r2.loop.results)).toEqual(withName(nameOf1, r1.loop.results));
    expect(r2.loop.inspectedPages).toBe(r1.loop.inspectedPages);
    expect(r2.loop.inspectedPages).toBe(bench1.pages.length);
    expect(r2.loop.queueEnqueued).toBe(r1.loop.queueEnqueued);

    // الأحداث qc-report لكل صفحة (بالمفتاح: الاسم) متطابقة بين التشغيلتين:
    const f1 = byPageName(findingsRepr(ctx1, bench1.projectId, r1.job.id), nameOf1);
    const f2 = byPageName(findingsRepr(ctx2, bench2.projectId, r2.job.id), nameOf2);
    expect(f2.size).toBe(f1.size);
    for (const [name, repr] of f1) {
      expect(f2.get(name), `findings متطابقة لـ ${name}`).toEqual(repr);
    }

    // شبكة الأحكام متساوية لكل صفحة (بالمفتاح: الاسم):
    const g1 = byPageName(gridRepr(ctx1, bench1, r1.job.id), nameOf1);
    const g2 = byPageName(gridRepr(ctx2, bench2, r2.job.id), nameOf2);
    expect([...g2.entries()]).toEqual([...g1.entries()]);

    // بصمة شجرة التصدير bitwise-identical بين التشغيلتين (أسماء NNNN.png ثابتة):
    expect(exportTree2, 'شجرة التصدير bitwise-identical بين التشغيلتين').toBe(exportTree1);

    // الأصول لم تُمس في أيٍّ من التشغيلتين (الحارس الثلاثي مقابل عهدة الكرسي):
    for (const [c, b] of [[ctx1, bench1], [ctx2, bench2]] as const) {
      const benchFileHashes = b.pages.map((p) => [p.name, p.sha256] as [string, string]).sort(byName);
      expect(originFileHashes(b)).toEqual(benchFileHashes);
      expect(dbPageHashes(c, b)).toEqual(benchFileHashes);
    }
  }, 600000);
});

function byPageName(repr: Map<string, string>, nameOf: Map<string, string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const [pageId, v] of repr) out.set(nameOf.get(pageId) as string, v);
  return out;
}
