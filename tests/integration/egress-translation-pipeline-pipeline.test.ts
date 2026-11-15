// STAGE 06 · PHASE 02 · FR-T6-005 (S5-002 · D9-ب) — انحدار أمني: مسار الأنبوب (pipeline)
// ============================================================================
// مرآة حرفية لسابقة egress-anchor-escape (cleaning-budget-privacy.test.ts:459-501)
// لكن الدافع PipelineRuntime بمسار translation: نسخة خارج الجذر بنفس sha256
// (فحص البصمة وحده كان سيمر — الاحتواء هو الحارس الوحيد) ⇒ فشل detection أميناً
// بـEGRESS_CONTAINMENT + صفر شبكة + صفر صفوف استخدام + الملف الخارجي لم يُمس.
// + مجسات symlink/نسبي/مفقود (تصنيف متمايز FILE_READ_FAILED) — نص صف المصفوفة 5.
// فخ المزود الوهمي (W2-F): المزود الوهمي يتجاهل الصورة كلياً — لذا مزود حقيقي
// الشكل (openai-compat · production · مفتاح) إلزامي كي يثبت الاختبار أن المسار
// كان سيبلغ الشبكة لولا الاحتواء (الاختبار فارغ بدونه).
// ============================================================================
import { describe, expect, it, afterEach, vi } from 'vitest';
import { copyFileSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH, type TestContext } from '../helpers/context';

function sha256File(p: string): string {
  return createHash('sha256').update(readFileSync(p)).digest('hex');
}

// (V02-1/م4 · V02-3/م4): لا خناق ميت هنا — الشاهد الوحيد الصادق هو عدّاد stubFetch
// نفسه (expect(fn).not.toHaveBeenCalled())؛ السابقة cleaning-budget-privacy تستخدم
// الخناق حين توجد اختبارات لا تستبدل fetch — هنا تستبدله كلها.

/** عدّاد fetch مع رد سعيد — يثبت أن المسار كان سيصل الشبكة لولا الاحتواء */
function stubFetch(): { fn: ReturnType<typeof vi.fn> } {
  const fn = vi.fn(async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content:
                '{"regions":[{"type":"dialogue","x":8,"y":6,"w":32,"h":11,"confidence":0.9,"language":"ja","orientation":"vertical"}]}',
            },
            finish_reason: 'stop',
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  );
  vi.stubGlobal('fetch', fn);
  return { fn };
}

afterEach(() => {
  vi.unstubAllGlobals(); // (V02-3/م3) مرآة الملف الشقيق — لا استبدال ينجو من الاختبار
});

interface EgressRig {
  ctx: TestContext;
  meta: { id: string; dirPath: string };
  chapterId: string;
  runtime: PipelineRuntime;
  usage: InMemoryUsageStore;
  pages: { id: string; originalPath: string }[];
}

async function makeEgressRig(count = 2): Promise<EgressRig> {
  const ctx = makeContext();
  const { meta, chapterId } = await makeProjectWithPages(ctx, { count, mode: 'translation' });
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  registry.upsert({
    id: 'egress-oa',
    label: 'خارج-الجذر (اختبار)',
    kind: 'openai-compat',
    capabilities: ['detection', 'translation', 'context'],
    production: true,
    enabled: true,
    baseUrl: 'https://fake.test/v1',
    model: 'm',
  });
  await registry.setKey('egress-oa', 'sk-test-egress');
  const usage = new InMemoryUsageStore();
  const gateway = new AiGateway(registry, usage, {
    timeoutMs: 5000,
    maxAttempts: 1,
    budgetUsd: null,
    maxRequestsPerRun: null,
  });
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({
    projects: ctx.projects,
    gateway,
    shaper,
    fontsDir: join(process.cwd(), 'resources', 'fonts'),
  });
  const { db } = ctx.projects.openProject(meta.id);
  let pages: { id: string; originalPath: string }[];
  try {
    pages = ctx.projects.listPages(db, chapterId) as unknown as { id: string; originalPath: string }[];
  } finally {
    db.close();
  }
  return { ctx, meta: meta as unknown as { id: string; dirPath: string }, chapterId, runtime, usage, pages };
}

/** تسميم original_path — يعيد المسار الصادق للاستعادة في finally (نمط السابقة :465-469) */
function poisonOriginalPath(ctx: TestContext, projectId: string, pageId: string, newPath: string): string {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const row = db.prepare(`SELECT original_path AS p FROM pages WHERE id = ?`).get(pageId) as { p: string };
    db.prepare(`UPDATE pages SET original_path = ? WHERE id = ?`).run(newPath, pageId);
    return row.p;
  } finally {
    db.close();
  }
}

function runTranslation(rig: EgressRig) {
  return rig.runtime.run({
    projectId: rig.meta.id,
    chapterId: rig.chapterId,
    pageIds: null,
    pipeline: 'translation',
    options: { runCleanup: false, runQc: false, exportFormat: null },
  });
}

describe('egress-translation-pipeline (pipeline path) — FR-T6-005 · S5-002 · D9-ب', () => {
  it(
    'egress-translation-pipeline-outside-root: نسخة خارج الجذر بنفس sha256 ⇒ فشل detection بـEGRESS_CONTAINMENT وصفر شبكة وصفر صفوف استخدام',
    async () => {
      const { fn } = stubFetch();
      // صفحة وحيدة (الفازة 03): عزل الصفحة جعل السيناريوهات المختلطة تكمل — هذا
      // الاختبار يعزل زاوية الرفض الأمني نقية: الصفحة المسمومة وحيدة فلا شبكة
      // ولا عدادات إطلاقاً (السيناريو المختلط له اختبار مخصص أدناه)
      const rig = await makeEgressRig(1);
      const page = rig.pages[0]!;
      const outside = join(rig.ctx.root, '..', `zenith-egress-outside-${process.pid}-${Date.now().toString(36)}.png`);
      copyFileSync(page.originalPath, outside);
      const outsideShaBefore = sha256File(outside);
      const honest = poisonOriginalPath(rig.ctx, rig.meta.id, page.id, outside);
      try {
        const job = await runTranslation(rig);
        expect(job.status).toBe('failed');
        expect(job.error).toContain('EGRESS_CONTAINMENT');
        const det = job.steps.find((s) => s.id === 'detection')!;
        expect(det.status).toBe('failed');
        expect(fn).not.toHaveBeenCalled(); // صفر شبكة — الرفض قبل البوابة
        expect(rig.usage.rows.length).toBe(0); // صفر صفوف استخدام — قبل أي عدّاد
        expect(sha256File(outside)).toBe(outsideShaBefore); // الملف الخارجي لم يُمس
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
        rmSync(outside, { force: true }); // (V02-3/م5) لا مخلفات خارج الجذر
        const { db } = rig.ctx.projects.openProject(rig.meta.id);
        try {
          const row = db.prepare(`SELECT original_path AS p FROM pages WHERE id = ?`).get(page.id) as { p: string };
          expect(row.p).toBe(honest); // توكد الاستعادة (نمط السابقة :500)
        } finally {
          db.close();
        }
      }
    },
    90000,
  );

  it(
    'egress-translation-pipeline-outside-root-isolated: الفازة 03 (FR-T6-001) — رفض أمني معزول بين صفحة مسمومة وأخرى سليمة: السليمة تكمل exported والمسمومة فاشلة موثقة وصفر شبكة حقيقية',
    async () => {
      const { fn } = stubFetch();
      // rig وهمي (مزود mock): إثبات «كان سيبلغ الشبكة» لرفض الاحتواء نُقل إلى
      // الاختبار أحادي الصفحة أعلاه (مزود production حقيقي الشكل)؛ جوهر هذا
      // الاختبار هو العزل: الرفض يقع قبل أي مزود على أي حال (القارئ المحتوى
      // يسبق البوابة) — والسليمة تحتاج مساراً كاملاً حتى export
      const ctx = makeContext();
      const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2, mode: 'translation' });
      const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
      const mock = registry.list().find((p) => p.id === 'mock')!;
      registry.upsert({ ...mock, enabled: true });
      const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
        timeoutMs: 5000,
        maxAttempts: 1,
        budgetUsd: null,
        maxRequestsPerRun: null,
      });
      const shaper = await ShapingService.create(NASKH);
      const runtime = new PipelineRuntime({
        projects: ctx.projects,
        gateway,
        shaper,
        fontsDir: join(process.cwd(), 'resources', 'fonts'),
      });
      let pages: { id: string; originalPath: string }[];
      {
        const { db } = ctx.projects.openProject(meta.id);
        try {
          pages = ctx.projects.listPages(db, chapterId) as unknown as { id: string; originalPath: string }[];
        } finally {
          db.close();
        }
      }
      const poisoned = pages[0]!;
      const healthy = pages[1]!;
      const outside = join(ctx.root, '..', `zenith-egress-outside-iso-${process.pid}-${Date.now().toString(36)}.png`);
      copyFileSync(poisoned.originalPath, outside);
      const honest = poisonOriginalPath(ctx, meta.id, poisoned.id, outside);
      try {
        const job = await runtime.run({
          projectId: meta.id,
          chapterId,
          pageIds: null,
          pipeline: 'translation',
          options: { runCleanup: false, runQc: false, exportFormat: 'png' },
        });
        // العزل (FR-T6-001): الفصل انتهى مع فشل موثق — لا موت للتشغيل
        expect(job.status).toBe('completed-with-failures');
        expect(String(job.error)).toContain('EGRESS_CONTAINMENT');
        const det = job.steps.find((s) => s.id === 'detection')!;
        expect(det.status).toBe('done-with-failures');
        // الرفض يسبق البوابة والمزود وهمي لا يلمس fetch — صفر شبكة حقيقية
        expect(fn).not.toHaveBeenCalled();
        const { db } = ctx.projects.openProject(meta.id);
        try {
          const after = ctx.projects.listPages(db, chapterId);
          expect(after.find((p) => p.id === poisoned.id)!.status).toBe('failed');
          expect(after.find((p) => p.id === healthy.id)!.status).toBe('exported');
          const ev = db.prepare(`SELECT kind, data FROM job_events WHERE kind = 'page-failed'`).all() as { kind: string; data: string }[];
          const pf = ev.map((e) => JSON.parse(e.data) as { pageId: string; step: string; error: string })
            .find((d) => d.pageId === poisoned.id);
          expect(pf).toBeTruthy();
          expect(pf!.step).toBe('detection');
          expect(String(pf!.error)).toContain('EGRESS_CONTAINMENT');
        } finally {
          db.close();
        }
      } finally {
        poisonOriginalPath(ctx, meta.id, poisoned.id, honest);
        rmSync(outside, { force: true });
        const { db } = ctx.projects.openProject(meta.id);
        try {
          const row = db.prepare(`SELECT original_path AS p FROM pages WHERE id = ?`).get(poisoned.id) as { p: string };
          expect(row.p).toBe(honest);
        } finally {
          db.close();
        }
      }
    },
    90000,
  );

  it(
    'egress-translation-pipeline-symlink: رابط رمزي داخل الجذر يشير خارجه ⇒ نفس الرفض (realpath يحل الرمز بأي عمق)',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeEgressRig(1);
      const page = rig.pages[0]!;
      const outside = join(rig.ctx.root, '..', `zenith-egress-link-target-${process.pid}-${Date.now().toString(36)}.png`);
      copyFileSync(page.originalPath, outside);
      const { symlinkSync } = await import('node:fs');
      const link = join(rig.meta.dirPath, `leak-${Date.now().toString(36)}.png`);
      symlinkSync(outside, link);
      const honest = poisonOriginalPath(rig.ctx, rig.meta.id, page.id, link);
      try {
        const job = await runTranslation(rig);
        expect(job.status).toBe('failed');
        expect(job.error).toContain('EGRESS_CONTAINMENT');
        expect(fn).not.toHaveBeenCalled();
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
        rmSync(link, { force: true }); // (V02-3/م5) الرمز والهدف لا يبقيان
        rmSync(outside, { force: true });
      }
    },
    90000,
  );

  it(
    'egress-translation-pipeline-relative: مسار نسبي هارب ⇒ تطبيع ضد الجذر ثم رفض EGRESS_CONTAINMENT (لا انزياح CWD)',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeEgressRig(1);
      const page = rig.pages[0]!;
      // نسبي يهرب فوق الجذر بأي عمق — يُطبَّع join(projectRoot, rel) قبل الفحص (مرآة R-ANCHOR)
      const honest = poisonOriginalPath(
        rig.ctx,
        rig.meta.id,
        page.id,
        `../../../../zenith-egress-rel-${process.pid}-${Date.now().toString(36)}.png`,
      );
      try {
        const job = await runTranslation(rig);
        expect(job.status).toBe('failed');
        expect(job.error).toContain('EGRESS_CONTAINMENT');
        expect(fn).not.toHaveBeenCalled();
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
      }
    },
    90000,
  );

  it(
    'egress-translation-pipeline-missing-file: ملف مفقود داخل الجذر ⇒ FILE_READ_FAILED — تصنيف متمايز لا رفض أمني',
    async () => {
      const { fn } = stubFetch();
      const rig = await makeEgressRig(1);
      const page = rig.pages[0]!;
      const honest = poisonOriginalPath(
        rig.ctx,
        rig.meta.id,
        page.id,
        join(rig.meta.dirPath, `nope-missing-${Date.now().toString(36)}.png`),
      );
      try {
        const job = await runTranslation(rig);
        expect(job.status).toBe('failed');
        expect(job.error).toContain('FILE_READ_FAILED');
        expect(job.error).not.toContain('EGRESS_CONTAINMENT'); // متمايز: داخل الجذر لكن الملف غائب
        expect(fn).not.toHaveBeenCalled();
      } finally {
        poisonOriginalPath(rig.ctx, rig.meta.id, page.id, honest);
      }
    },
    90000,
  );
});
