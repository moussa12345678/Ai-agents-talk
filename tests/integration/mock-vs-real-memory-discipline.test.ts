// STAGE 06 · PHASE 20 — إثبات Mock ≠ Real بذاكرة مُدرَجة (صف المصفوفة 33 · القاعدة 20)
// ─────────────────────────────────────────────────────────────────────────────
// القاعدة 33 (من المرحلة 1 · ACTIVE RULE): صدى mock لا يُحسب نجاحاً ولا تعلّماً —
// والذاكرة المشمولة: أي إدخال في memory_decisions يجب أن يأتي من قرار بشري حصري
// (reviewer='user' عبر handleCleanupReview) لا من أي مسار آلي مهما بلغ حجمه.
// الأدلة الحية المطلوبة هنا:
//  1) مسار editing كامل فوق كرسي حقيقي: الهلالق الحقيقية تعمل (queueEnqueued=14 ·
//     شبكة أحكام 6 pass / 4 review / 2 refuse needs-cloud فوق 12 صفحة) — ومع ذلك
//     صفر صفوف memory_decisions: أحكام الآلة آجلةٌ للبشري (review_queue كلها OPEN
//     وdecided_by NULL) ولا تعلم آلي بأي شكل.
//  2) مسار translation كامل عبر mock مفعّل: كل بنود الاستخدام موسومة live بـ
//     providerId='mock' (قناة الوسم حرفياً) — ومع 12 حكماً pass عبر mock يبقى
//     عداد memory_decisions صفراً. ثم ثلاث دورات ذاكرة بشريّة حقيقية (نمط
//     الأداء M4: مهمة تنظيف → أثر → REVIEW_REQUIRED → قبول reviewer='user')
//     ترفع العداد إلى 3 بالتحديد وكلها موقعة بالبشري.
//  3) المزود الوهمي نفسه موسوم بنيوياً: production=false وlabel «وهمي» في السجل —
//     لا أحد يستطيع ادعاء أنه إنتاج.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import {
  insertCleanupJob,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import { hashFile } from '@main/services/projects/projectService';
import { makeContext, NASKH, type TestContext } from '../helpers/context';
import {
  makeChapterBench,
  makeModeBChapterBench,
  type ChapterBench,
} from '../helpers/chapter-bench';
import { computePageVerdictGrid, verdictClass, type PageVerdictRow } from '../helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

interface DisciplineStack {
  runtime: PipelineRuntime;
  agent: ZenithAgent;
  registry: ProviderRegistry;
  usage: InMemoryUsageStore;
}

async function makeFullStack(ctx: TestContext): Promise<DisciplineStack> {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  await registry.upsert({ ...mock, enabled: true });
  const usage = new InMemoryUsageStore();
  const gateway = new AiGateway(registry, usage, {
    timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
  });
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper, fontsDir: FONTS });
  const agent = new ZenithAgent(ctx.projects, gateway, runtime, FONTS, () => {}, async () => shaper);
  return { runtime, agent, registry, usage };
}

function memoryDecisionCount(ctx: TestContext, projectId: string): { total: number; byUser: number } {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const total = (db.prepare('SELECT COUNT(*) AS c FROM memory_decisions').get() as { c: number }).c;
    const byUser = (db.prepare(`SELECT COUNT(*) AS c FROM memory_decisions WHERE reviewer = 'user'`).get() as { c: number }).c;
    return { total, byUser };
  } finally {
    db.close();
  }
}

function queueAudit(ctx: TestContext, projectId: string): { status: string; decided_by: string | null }[] {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return db.prepare('SELECT status, decided_by FROM review_queue ORDER BY id ASC').all() as unknown as { status: string; decided_by: string | null }[];
  } finally {
    db.close();
  }
}

async function jobStatus(ctx: TestContext, projectId: string, jobId: string): Promise<string> {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return ((db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId) ?? {}) as { status?: string }).status ?? '';
  } finally {
    db.close();
  }
}

function expectBenchVerdicts(rows: PageVerdictRow[], bench: ChapterBench, tag: string): void {
  expect(rows.length, `${tag}: صف لكل صفحة`).toBe(bench.pages.length);
  for (const p of bench.pages) {
    const row = rows.find((r) => r.pageId === p.pageId)!;
    const cls = verdictClass(row.verdict);
    const expected = p.expectedVerdict === 'refuse:needs-cloud' ? 'refuse' : p.expectedVerdict;
    expect(cls, `${tag}: حكم ${p.name}`).toBe(expected);
  }
}

describe('STAGE 06 · PHASE 20 — إثبات Mock لا يساوي Real بذاكرة مُدرَجة (صف المصفوفة 33)', () => {
  it('T1 — مسار editing: الحلقة الحقيقية كاملة بأحكام آلة آجلة للبشري وصفر تعلم', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const { runtime, registry } = await makeFullStack(ctx);

    const { job, loop } = await runtime.runWithCorrectLoop({
      projectId: bench.projectId,
      chapterId: bench.chapterId,
      pageIds: null,
      pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: null },
    });

    expect(job.status, 'T1: المهمة مكتملة عبر المكدس الحقيقي').toBe('completed');
    expect(loop.queueEnqueued, 'T1: الحلقة الحقيقية دخلت الطابور (4 منتهية×3 + 2 سحابية×1)').toBe(14);
    expectBenchVerdicts(
      computePageVerdictGrid(ctx.projects, bench.projectId, job.id, bench.pages.map((p) => p.pageId)),
      bench,
      'T1',
    );

    const audit = queueAudit(ctx, bench.projectId);
    expect(audit.length, 'T1: الحلقة أنتجت بنود طابور').toBeGreaterThan(0);
    for (const r of audit) {
      expect(r.status, 'T1: بنود الآلة كلها آجلة OPEN — لا حسم آلي').toBe('OPEN');
      expect(r.decided_by, 'T1: لا قرار مسجل من الآلة').toBeNull();
    }

    expect(memoryDecisionCount(ctx, bench.projectId).total, 'T1: صفر ذاكرة من مسار الآلة كاملاً').toBe(0);

    const mock = registry.list().find((p) => p.id === 'mock')!;
    expect(mock.production, 'T1: المزود الوهمي production=false بنيوياً').toBe(false);
    expect(mock.label.includes('وهمي'), 'T1: المزود الوهمي موسوم الهمي في السجل').toBe(true);
  }, 180000);

  it('T2 — مسار translation: استخدام موسوم حياً بـ mock وصفر تعلم آلي ثم ثلاث دورات ذاكرة بشريّة', async () => {
    const ctx = makeContext();
    const bench = await makeModeBChapterBench(ctx);
    const { agent, registry, usage } = await makeFullStack(ctx);

    const res = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'translation' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'ترجم هذا الفصل بالكامل' },
    );
    expect(res.jobId).toBeTruthy();
    expect(await jobStatus(ctx, bench.projectId, res.jobId!)).toBe('completed');

    expect(usage.rows.length, 'T2: الاستخدام مسجل live عبر البوابة').toBeGreaterThan(0);
    for (const row of usage.rows) {
      expect(row.providerId, 'T2: كل بند استخدام موسوم providerId=mock حرفياً').toBe('mock');
    }

    expect(memoryDecisionCount(ctx, bench.projectId).total, 'T2: صفر تعلم من الفصل كاملاً عبر mock').toBe(0);

    const region = (() => {
      const { db } = ctx.projects.openProject(bench.projectId);
      try {
        return db.prepare(
          `SELECT r.id, r.page_id, r.bbox, r.polygon, r.locked FROM regions r JOIN pages p ON p.id = r.page_id WHERE p.chapter_id = ? ORDER BY r.rowid LIMIT 1`,
        ).get(bench.chapterId) as { id: string; page_id: string; bbox: string; polygon: string | null; locked: number } | undefined;
      } finally {
        db.close();
      }
    })();
    expect(region, 'T2: نطاق حقيقي من الكرسي موجود').toBeTruthy();
    const bbox = JSON.parse(region!.bbox) as { x: number; y: number; w: number; h: number };
    // لقطة الطلب مرآة الهندسة الحية كما تكتبها المحركات الحقيقية (textRemoval.ts:730-756):
    // أي انحراف بين اللقطة والنطاق الساكن يُمسك ببنية عند القبول (حارس REGION_CHANGED_AT_ACCEPT).
    const polygon = region!.polygon === null ? null : (JSON.parse(region!.polygon) as number[][]);
    const locked = region!.locked === 1;
    const pageId = region!.page_id;
    const page = bench.pages.find((p) => p.pageId === pageId)!;
    const projDir = ctx.projects.getMeta(bench.projectId)!.dirPath;

    for (let i = 0; i < 3; i++) {
      const jobId = `j-p20-m${i}`;
      const cur1 = ctx.projects.openProject(bench.projectId);
      try {
        insertCleanupJob(cur1.db, {
          id: jobId, projectId: bench.projectId, pageId, scope: 'region',
          regionIds: [region!.id], intent: 'background-restoration', method: 'traditional',
          imageHash: hashFile(page.filePath),
          request: { zone: 'region', regionId: region!.id, regionType: 'dialogue', bbox, polygon, locked },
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
          projectId: bench.projectId, pageId, artifactId, decision: 'ACCEPTED', reviewer: 'user', reason: 'stage6-phase20-mock-vs-real',
        });
      } finally {
        cur3.db.close();
      }
    }

    const mem = memoryDecisionCount(ctx, bench.projectId);
    expect(mem.total, 'T2: ثلاث دورات ذاكرة بشريّة حقيقية فقط').toBe(3);
    expect(mem.byUser, 'T2: كل بنود الذاكرة الثلاثة موقعة reviewer=user حصراً').toBe(3);
    expect(registry.list().filter((p) => p.enabled).map((p) => p.id), 'T2: المفعّل الوحيد هو الموسوم الوهمي').toEqual(['mock']);
  }, 180000);
});
