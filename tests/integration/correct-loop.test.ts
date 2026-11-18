// STAGE 06 · PHASE 10 — شهود حلقة INSPECT→CORRECT المحدودة (FR-T6-008/009 · مصفوفة صفّي 18-19)
// ─────────────────────────────────────────────────────────────────────────────
// البطارية العدوانية (صف 18): عيوب لا يصلحها إعادة التنضيد (حتمية الأنبوب) ⇒
//   ≤ سقف L1 (2 مهمة تصحيح لكل صفحة/فئة) + بند طابور ثابت السبب + الأصول
//   بالبايت لم تُمس (بصمة قبل=بعد).
// حظر الفحص الفارغ (صف 19 · L4): لا حدث فحص ⇒ unprovable لا «نظيفة» أبداً —
//   اتحاد النواتج لا يحوي 'clean' أصلاً (بنيةً)؛ فشل مهمة التصحيح ⇒ unprovable.
// السقف المثابر: عدّاد review_queue.attempts يعبر الجلسات — استنفاد سابق ⇒
//   صفر مهام جديدة.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';
import { ShapingService } from '@main/services/typesetting/shaping';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import type { JobRecord } from '@shared/domain/types';
import { enqueueReviewItem } from '@main/services/queue/queueStore';
import {
  runBoundedCorrectLoop,
  assetsFingerprint,
  loopReasonCode,
  type LoopCategoryResult,
} from '@main/services/pipeline/correctLoop';

const FONTS = join(process.cwd(), 'resources', 'fonts');

async function makeRuntime(ctx: ReturnType<typeof makeContext>) {
  const gateway = new AiGateway(new ProviderRegistry(ctx.appDb, new MemoryVault()), new InMemoryUsageStore());
  return new PipelineRuntime({
    projects: ctx.projects,
    gateway,
    shaper: await ShapingService.create(NASKH),
    fontsDir: FONTS,
  });
}

/** بذرة عيب — نفس أسلوب بطارية الفازة 09 (local-inspect.test.ts) */
function seedDefect(
  ctx: ReturnType<typeof makeContext>, projectId: string, pageId: string,
  id: string, bbox: { x: number; y: number; w: number; h: number }, text: string,
  style: Record<string, unknown> = {}, withBlock = true,
): void {
  const { db } = ctx.projects.openProject(projectId);
  try {
    ctx.projects.upsertRegion(db, { id: `r-${id}`, pageId, type: 'dialogue', bbox, polygon: null,
      direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar', bubbleId: null,
      confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending' } as never);
    if (!withBlock) return;
    ctx.projects.upsertLayer(db, { id: `l-${id}`, pageId, kind: 'text', name: `طبقة ${id}`, order: 3,
      visible: true, opacity: 1, origin: 'user', bbox: null } as never);
    ctx.projects.upsertTextBlock(db, {
      id: `tb-${id}`, layerId: `l-${id}`, regionId: `r-${id}`, text, renderedAt: null,
      style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, bold: false, italic: false, align: 'center',
        color: '#111111', outlineColor: null, outlineWidth: 0, lineHeight: 1.6, letterSpacing: 0,
        direction: 'rtl', autofit: true, minFontSize: 10, ...style } as never,
    } as never);
  } finally {
    db.close();
  }
}

function queueRows(ctx: ReturnType<typeof makeContext>, projectId: string) {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return db
      .prepare(`SELECT family, page_id AS pageId, region_id AS regionId, reason_code AS reasonCode, status, attempts FROM review_queue`)
      .all() as { family: string; pageId: string; regionId: string; reasonCode: string; status: string; attempts: number }[];
  } finally {
    db.close();
  }
}

function jobCount(ctx: ReturnType<typeof makeContext>, projectId: string): number {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (db.prepare(`SELECT COUNT(*) AS c FROM jobs`).get() as { c: number }).c;
  } finally {
    db.close();
  }
}

function resultOf(results: LoopCategoryResult[], code: string): LoopCategoryResult | undefined {
  return results.find((r) => r.code === code);
}

describe('FR-T6-008/009 — بطارية الحلقة العدوانية (مصفوفة صف 18)', () => {
  it('عيوب حتمية لا تُصلَح ⇒ ≤سقف L1 لكل فئة + بند طابور ثابت السبب + الأصول بالبايت لم تُمس', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const pageId = (() => {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        return ctx.projects.listPages(db, chapterId)[0]!.id;
      } finally {
        db.close();
      }
    })();
    const runtime = await makeRuntime(ctx);
    // العيوب المزروعة: أرضية مستنفدة (منطقة 300×15 لا تتسع) + منطقة بلا نص +
    // كتلة CJK (توفو — فئة معلنة needs-cloud: الخطوط)
    seedDefect(ctx, meta.id, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, 'سلام', { fontSize: 18, minFontSize: 10 });
    seedDefect(ctx, meta.id, pageId, 'empty', { x: 20, y: 320, w: 300, h: 76 }, '', {}, false);
    seedDefect(ctx, meta.id, pageId, 'tofu', { x: 20, y: 720, w: 300, h: 76 }, '你好');

    const before = assetsFingerprint(ctx.projects, meta.id, meta.dirPath);
    const { job, loop } = await runtime.runWithCorrectLoop({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });

    expect(job.status).toBe('completed');
    expect(loop.inspectedPages).toBe(1);
    expect(loop.unprovablePages).toBe(0);

    // الفئتان المحليتان: استنفاد أمين — سقف 2 مهمة تصحيح لكل فئة و3 تكرارات
    const floor = resultOf(loop.results, 'MINFONT_FLOOR')!;
    expect(floor.outcome).toBe('exhausted');
    expect(floor.correctTasks).toBe(2);
    expect(floor.occurrences).toBe(3);
    const empty = resultOf(loop.results, 'REGION_NO_TEXT')!;
    expect(empty.outcome).toBe('exhausted');
    expect(empty.correctTasks).toBe(2);
    // TOFU: فئة معلنة needs-cloud — صفر مهام محلية وإدراج فوري بالعائلة المخصصة
    const tofu = resultOf(loop.results, 'TOFU')!;
    expect(tofu.outcome).toBe('needs-cloud');
    expect(tofu.correctTasks).toBe(0);

    // المهام الجديدة: وظيفة الفحص الأولى + 2+2 مهام تصحيح — لا شيء فوق السقف
    expect(jobCount(ctx, meta.id)).toBe(5);

    // بنود الطابور: سبب ثابت مصنف + عدّاد مثابر + OPEN لقرار بشري (L5)
    const rows = queueRows(ctx, meta.id);
    const floorRow = rows.find((r) => r.reasonCode === 'QC_LOOP_MINFONT_FLOOR')!;
    expect(floorRow.family).toBe('qc');
    expect(floorRow.status).toBe('OPEN');
    expect(floorRow.attempts).toBe(3);
    const emptyRow = rows.find((r) => r.reasonCode === 'QC_LOOP_REGION_NO_TEXT')!;
    expect(emptyRow.family).toBe('qc');
    expect(emptyRow.regionId).toBe('r-empty');
    expect(emptyRow.attempts).toBe(3);
    const tofuRow = rows.find((r) => r.reasonCode === 'QC_LOOP_TOFU')!;
    expect(tofuRow.family).toBe('needs-cloud');
    expect(tofuRow.attempts).toBe(1);
    expect(loop.queueEnqueued).toBe(7); // 3 أرضية + 3 فراغ + 1 سحاب

    // الأصول بالبايت لم تُمس (L2): بصمة الصفوف + بايتات كل أصل قبل = بعد
    expect(assetsFingerprint(ctx.projects, meta.id, meta.dirPath)).toBe(before);
  }, 60000);

  it('السقف المثابر يعبر الجلسات: استنفاد سابق (attempts=3) ⇒ صفر مهام جديدة فوراً', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const pageId = (() => {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        return ctx.projects.listPages(db, chapterId)[0]!.id;
      } finally {
        db.close();
      }
    })();
    const runtime = await makeRuntime(ctx);
    seedDefect(ctx, meta.id, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, 'سلام', { fontSize: 18, minFontSize: 10 });
    // جلسة سابقة استنفدت السقف: ثلاثة تكرارات مسجلة في الطابور
    {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        for (let i = 0; i < 3; i += 1) {
          enqueueReviewItem(db, {
            family: 'qc', pageId, regionId: null, reasonCode: loopReasonCode('MINFONT_FLOOR'),
            reason: `استنفاد جلسة سابقة ${i + 1}`,
          });
        }
      } finally {
        db.close();
      }
    }
    const { job, loop } = await runtime.runWithCorrectLoop({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    expect(job.status).toBe('completed');
    const floor = resultOf(loop.results, 'MINFONT_FLOOR')!;
    expect(floor.outcome).toBe('exhausted');
    expect(floor.correctTasks).toBe(0); // صفر مهام جديدة — العدّاد المثابر سبق السقف
    expect(floor.occurrences).toBe(1); // تكرار واحد جديد مسجل (الملاحظة الرابعة)
    expect(jobCount(ctx, meta.id)).toBe(1); // وظيفة الفحص وحدها
    const row = queueRows(ctx, meta.id).find((r) => r.reasonCode === 'QC_LOOP_MINFONT_FLOOR')!;
    expect(row.attempts).toBeGreaterThanOrEqual(4);
  }, 60000);
});

describe('FR-T6-008 · L4 — حظر الفحص الفارغ (مصفوفة صف 19)', () => {
  it('بلا فحص (runQc:false) ⇒ لا حلقة ولا بنود — والصفحات غير مثبتة لا «نظيفة»', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const runtime = await makeRuntime(ctx);
    const { job, loop } = await runtime.runWithCorrectLoop({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: false, exportFormat: 'png' },
    });
    expect(job.status).toBe('completed');
    expect(loop.results).toEqual([]);
    expect(loop.queueEnqueued).toBe(0);
    expect(loop.unprovablePages).toBe(1); // لا حدث فحص ⇒ غير مثبتة — البنية لا تعرف «نظيفة»
    expect(queueRows(ctx, meta.id)).toEqual([]);
    expect(jobCount(ctx, meta.id)).toBe(1);
  }, 60000);

  it('نداء مباشر بوظيفة فحص بلا أحداث ⇒ unprovable — اتحاد النواتج لا يحوي clean إطلاقاً', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const runtime = await makeRuntime(ctx);
    const inspectJob = await runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: false, exportFormat: 'png' },
    });
    const report = await runBoundedCorrectLoop(
      { runTask: (r) => runtime.run(r), projects: ctx.projects },
      { projectId: meta.id, chapterId, inspectJob },
    );
    expect(report.results).toEqual([]);
    expect(report.unprovablePages).toBe(1);
    // البنية نفسها: لا يوجد ناتج اسمه clean — الفراغ لا يُنتج passed أبداً
    for (const r of report.results) {
      expect(['corrected', 'exhausted', 'needs-cloud', 'unprovable']).toContain(r.outcome);
    }
    expect(queueRows(ctx, meta.id)).toEqual([]);
  }, 60000);

  it('فشل مهمة التصحيح ⇒ unprovable أمين (ليس clean ولا corrected) — بند الطابور يبقى للبشري', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const pageId = (() => {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        return ctx.projects.listPages(db, chapterId)[0]!.id;
      } finally {
        db.close();
      }
    })();
    const runtime = await makeRuntime(ctx);
    seedDefect(ctx, meta.id, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, 'سلام', { fontSize: 18, minFontSize: 10 });
    const inspectJob = await runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    expect(inspectJob.status).toBe('completed');
    // مهمة التصحيح تفشل دائماً (حقن فاشل — محاكاة انهيار مهمة جديدة)
    const failingDeps = {
      runTask: async () => ({ status: 'failed', pageIds: [pageId] }) as unknown as JobRecord,
      projects: ctx.projects,
    };
    const report = await runBoundedCorrectLoop(failingDeps, { projectId: meta.id, chapterId, inspectJob });
    const floor = resultOf(report.results, 'MINFONT_FLOOR')!;
    expect(floor.outcome).toBe('unprovable');
    expect(floor.correctTasks).toBe(1);
    const row = queueRows(ctx, meta.id).find((r) => r.reasonCode === 'QC_LOOP_MINFONT_FLOOR')!;
    expect(row.status).toBe('OPEN');
    expect(row.attempts).toBe(1);
  }, 60000);
});

describe('FR-T6-008 — المسار السعيد: التصحيح الفعّال بدليل إيجابي', () => {
  it('عيب يزول بعد مهمة التصحيح (منطقة تُوسَّع أثناءها) ⇒ corrected بمهمة واحدة وبند يبقى للبشري', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'editing' });
    const pageId = (() => {
      const { db } = ctx.projects.openProject(meta.id);
      try {
        return ctx.projects.listPages(db, chapterId)[0]!.id;
      } finally {
        db.close();
      }
    })();
    const runtime = await makeRuntime(ctx);
    seedDefect(ctx, meta.id, pageId, 'floor', { x: 20, y: 220, w: 300, h: 15 }, 'سلام', { fontSize: 18, minFontSize: 10 });
    const inspectJob = await runtime.run({
      projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: 'png' },
    });
    let fixed = false;
    const fixingDeps = {
      runTask: async (r: import('@main/services/pipeline/correctLoop').CorrectTaskRequest) => {
        if (!fixed) {
          // التصحيح الفعّال المحقون: تحرير بشري للكتلة (نص أقصر + سقف/أرضية
          // أصغر) قبل مهمة التنضيد الجديدة — autofit يبحث هبوطاً حصراً من
          // fontSize المكتوب، فتحرير النمط هو المسار الواقعي الذي يجد ملاءمة
          // فوق الأرضية الجديدة فيزول العيب بدليل إيجابي (حدث qc بلا الكود)
          fixed = true;
          const { db } = ctx.projects.openProject(meta.id);
          try {
            ctx.projects.upsertTextBlock(db, {
              id: 'tb-floor', layerId: 'l-floor', regionId: 'r-floor', text: 'سـ',
              renderedAt: null,
              style: { fontFamily: 'Noto Naskh Arabic', fontSize: 8, bold: false, italic: false,
                align: 'center', color: '#111111', outlineColor: null, outlineWidth: 0,
                lineHeight: 1.2, letterSpacing: 0, direction: 'rtl', autofit: true,
                minFontSize: 4 } as never,
            } as never);
          } finally {
            db.close();
          }
        }
        return runtime.run({ ...r, projectId: meta.id, chapterId, pipeline: 'editing' as const });
      },
      projects: ctx.projects,
    };
    const report = await runBoundedCorrectLoop(fixingDeps, { projectId: meta.id, chapterId, inspectJob });
    const floor = resultOf(report.results, 'MINFONT_FLOOR')!;
    expect(floor.outcome).toBe('corrected');
    expect(floor.correctTasks).toBe(1);
    const row = queueRows(ctx, meta.id).find((r) => r.reasonCode === 'QC_LOOP_MINFONT_FLOOR')!;
    expect(row.status).toBe('OPEN'); // L5: القرار البشري — الحلقة لا تغلق شيئاً
    expect(row.attempts).toBe(1);
  }, 60000);
});
