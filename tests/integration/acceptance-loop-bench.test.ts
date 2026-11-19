// STAGE 06 · PHASE 12-13 — اختبارات القبول 9-13 (صف المصفوفة 23 · FR-T6-025)
// ─────────────────────────────────────────────────────────────────────────────
// حقن عيوب كرسي الفصل الحقيقي ⇒ الحلقة المحدودة INSPECT→CORRECT تُدمَق تماماً:
//  T9) كل عيب مزروع (صفحة، كود) يظهر في loop.results — مساواة مجموعات صارمة:
//      MINFONT_FLOOR وREGION_NO_TEXT وTOFU على الصفحات الست المعنيّة، وبلا أي
//      عنصر زائد (لا إنذار كاذب من العيوب المزروعة نفسها).
//  T10) سلم التصعيد المجمّد: TOFU → needs-cloud بصفر مهام تصحيح (L7)؛
//      MINFONT_FLOOR وREGION_NO_TEXT → exhausted بتقصير السقف الحرفي (L1).
//  T11) سقف المحاولات: كل correctTasks ≤ DEFAULT_CORRECT_CAP ودفتر المحاولات
//      متسق: queueAttempts = correctTasks+1 للاستنفاد و1 لسحابة (L8).
//  T12) الخاتمة fail-closed فِي طابور المراجعة: لكل (صفحة،كود) منهَك بند OPEN
//      واحد attempts=3 reasonCode=QC_LOOP_<code>، ولكل TOFU بند OPEN
//      attempts=1 family=needs-cloud — وdecided_by خالية (قرار بشري فقط).
//  T13) لا إنذار كاذب: الصفحات الست النظيفة أحكامها pass + صفر بنود طابور لها
//      + findings [] في أحداث qc-report (الاتحاد المغلق — فراغ = pass وفيه فقط).
// عقد الصفوف: LoopCategoryResult (correctLoop.ts) عبر runtime.runWithCorrectLoop
// الحقيقي — لا vmock ولا كعوب: الأنابيب الحقيقية كلها فوق كرسي makeChapterBench.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { DEFAULT_CORRECT_CAP, NEEDS_CLOUD_CODES, loopReasonCode, CORRECT_LOOP_VERSION } from '@main/services/pipeline/correctLoop';
import type { LocalInspectCode } from '@main/services/pipeline/localInspect';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { makeContext, NASKH } from '../helpers/context';
import { makeChapterBench, type ChapterBench } from '../helpers/chapter-bench';
import { computePageVerdictGrid, verdictClass } from '../helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

async function makeEditingStack(ctx: ReturnType<typeof makeContext>) {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  await registry.upsert({ ...mock, enabled: true });
  const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
    timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
  });
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });
  return { registry, runtime };
}

function qcFindings(ctx: ReturnType<typeof makeContext>, projectId: string, jobId: string): Map<string, { code: string }[]> {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const rows = db
      .prepare(`SELECT data FROM job_events WHERE job_id = ? AND kind = 'qc-report' ORDER BY rowid`)
      .all(jobId) as unknown as { data: string }[];
    const map = new Map<string, { code: string }[]>();
    for (const { data } of rows) {
      const parsed = JSON.parse(data) as { pageId?: string; findings: { code: string }[] };
      map.set(parsed.pageId!, parsed.findings ?? []);
    }
    return map;
  } finally {
    db.close();
  }
}

function openQueueRows(
  ctx: ReturnType<typeof makeContext>,
  projectId: string,
  cols: string,
  where: string,
  ...params: unknown[]
): Record<string, unknown>[] {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (params.length
      ? db.prepare(`SELECT ${cols} FROM review_queue WHERE status = 'OPEN' AND ${where}`).all(...(params as never[]))
      : db.prepare(`SELECT ${cols} FROM review_queue WHERE status = 'OPEN'`).all()) as Record<string, unknown>[];
  } finally {
    db.close();
  }
}

async function runLoop(_ctx: ReturnType<typeof makeContext>, runtime: PipelineRuntime, bench: ChapterBench) {
  return runtime.runWithCorrectLoop(
    {
      projectId: bench.projectId,
      chapterId: bench.chapterId,
      pageIds: null,
      pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: null },
    },
  );
}

const DEFECT_CODE_OF: Record<string, LocalInspectCode> = {
  'minfont-floor': 'MINFONT_FLOOR',
  'region-empty': 'REGION_NO_TEXT',
  'tofu': 'TOFU',
};

describe('STAGE 06 · PHASE 12-13 — اختبارات القبول 9-13: بطارية الحلقة فوق عيوب الكرسي (صف المصفوفة 23)', () => {
  it('T9 — كل عيب مزروع يبلغ الحلقة: مساواة مجموعات (صفحة،كود) بالضبط + لا عناصر زائدة', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { runtime } = await makeEditingStack(ctx);

    const { job, loop } = await runLoop(ctx, runtime, bench);
    expect(['completed', 'completed-with-failures']).toContain(job.status);
    expect(loop.version).toBe(CORRECT_LOOP_VERSION);

    const implanted = bench.pages
      .filter((p) => p.defects.length > 0)
      .flatMap((p) => p.defects.map((d) => `${p.pageId}|${DEFECT_CODE_OF[d]}`))
      .sort();
    const detected = loop.results.map((r) => `${r.pageId}|${r.code}`).sort();
    expect(detected.length).toBe(implanted.length);
    expect(detected).toEqual(implanted);

    // كل صفحة مزروعة عيباً فُحصت فعلاً، ولا صفحة دفعت من الفحص إلى «فراغ»:
    expect(loop.inspectedPages).toBe(bench.pages.length);
    expect(loop.unprovablePages).toBe(0);
  }, 180000);

  it('T10 — سلم التصعيد المجمّد: TOFU→needs-cloud بصفر مهام تصحيح؛ النمطية/الناقص→exhausted بسقف محاولات كامل', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { runtime } = await makeEditingStack(ctx);
    const { loop } = await runLoop(ctx, runtime, bench);

    for (const r of loop.results) {
      const impl = bench.pages.find((p) => p.pageId === r.pageId)!.defects.map((d) => DEFECT_CODE_OF[d]);
      if (NEEDS_CLOUD_CODES.includes(r.code)) {
        expect(impl).toContain(r.code);
        expect(r.outcome, `TOFU لا يُصحَّح محلياً — ${r.pageId}`).toBe('needs-cloud');
        expect(r.correctTasks).toBe(0);
        expect(r.occurrences).toBe(1);
      } else {
        expect(['MINFONT_FLOOR', 'REGION_NO_TEXT']).toContain(r.code);
        expect(r.outcome, `العيب المستعصٍ يُنفَد — ${r.pageId}/${r.code}`).toBe('exhausted');
        expect(r.correctTasks).toBe(DEFAULT_CORRECT_CAP);
      }
    }
    // نافذة عليها: عيبان على الأقل من كل مسار حاضران في التقرير:
    expect(loop.results.filter((r) => r.outcome === 'needs-cloud').length).toBe(2);
    expect(loop.results.filter((r) => r.outcome === 'exhausted').length).toBe(4);
  }, 180000);

  it('T11 — السقف الحرفي: كل correctTasks ≤ DEFAULT_CORRECT_CAP ودفتر queueAttempts متسق (L8)', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { runtime } = await makeEditingStack(ctx);
    const { loop } = await runLoop(ctx, runtime, bench);

    expect(loop.results.length).toBeGreaterThan(0);
    for (const r of loop.results) {
      expect(r.correctTasks).toBeLessThanOrEqual(DEFAULT_CORRECT_CAP);
      if (r.outcome === 'exhausted') {
        expect(r.queueAttempts).toBe(r.correctTasks + 1);
        expect(r.occurrences).toBe(r.correctTasks + 1);
      } else {
        expect(r.outcome).toBe('needs-cloud');
        expect(r.queueAttempts).toBe(1);
      }
    }
    // دفتر الإدراج الكلي: 4 صفحات منهَكة × 3 إدراجات + 2 سحابة × 1 = 14 يوثَّق
    // في queueEnqueued (L8: كل محاولة = سجل قابل لإعادة الاشتقاق):
    expect(loop.queueEnqueued).toBe(14);
  }, 180000);

  it('T12 — خاتمة fail-closed في الطابور: بند OPEN واحد لكل (صفحة،كود) بمفاتيحه الصحيحة وقراره بشرياً', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { runtime } = await makeEditingStack(ctx);
    await runLoop(ctx, runtime, bench);

    for (const p of bench.pages.filter((p) => p.defects.length > 0)) {
      for (const d of p.defects) {
        const code = DEFECT_CODE_OF[d]!;
        const rows = openQueueRows(
          ctx, bench.projectId, 'family, page_id, region_id, reason_code, attempts, decided_by, decided_at',
          'page_id = ? AND reason_code = ?', p.pageId, loopReasonCode(code),
        );
        expect(rows.length, `بند مفتوح واحد له ${p.name}/${code}`).toBe(1);
        const row = rows[0]!;
        expect(row.attempts).toBe(code === 'TOFU' ? 1 : DEFAULT_CORRECT_CAP + 1);
        expect(row.family).toBe(code === 'TOFU' ? 'needs-cloud' : 'qc');
        if (code === 'REGION_NO_TEXT') {
          // عيب نطاقي-منطقة: مفاتيح التقرير الحي — لا مفتاح ميت:
          expect(String(row.region_id).length).toBeGreaterThan(0);
        }
        expect(row.decided_by).toBeNull();
        expect(row.decided_at).toBeNull();
      }
    }
    // لا بنود مفتوحة خارج عيوب الكرسي:
    const openAll = openQueueRows(ctx, bench.projectId, 'family, page_id, reason_code', '1=1');
    expect(openAll.length).toBe(6);
  }, 180000);

  it('T13 — لا إنذار كاذب فوق الأصل النظيف: pass + صفر بنود طابور + findings [] في qc-report', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { runtime } = await makeEditingStack(ctx);

    expect(bench.pages.filter((p) => p.defects.length === 0).length).toBe(6);
    const { job } = await runLoop(ctx, runtime, bench);

    const findings = qcFindings(ctx, bench.projectId, job.id);
    for (const p of bench.pages.filter((p) => p.defects.length === 0)) {
      const f = findings.get(p.pageId);
      expect(f, `أحداث فحص موجودة للصفحة النظيفة ${p.name}`).toBeDefined();
      expect(f!.filter((x) => (x.code ?? '').length > 0), `لا findings للصفحة النظيفة ${p.name}`).toHaveLength(0);
      const rows = openQueueRows(ctx, bench.projectId, 'page_id', 'page_id = ?', p.pageId);
      expect(rows.length, `صفر طابور للصفحة النظيفة ${p.name}`).toBe(0);
    }

    // والشبكة الحية: كل الصفحات النظيفة pass تحديداً (الاتحاد المغلق):
    const grid = computePageVerdictGrid(ctx.projects, bench.projectId, job.id, bench.pages.map((p) => p.pageId));
    for (const p of bench.pages.filter((x) => x.defects.length === 0)) {
      const row = grid.find((r) => r.pageId === p.pageId)!;
      expect(verdictClass(row.verdict), `حكم ${p.name}`).toBe('pass');
    }
  }, 180000);
});
