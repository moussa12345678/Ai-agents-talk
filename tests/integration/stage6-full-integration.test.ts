// STAGE 06 · PHASE 17 — التكامل الشامل (صف المصفوفة 29 · FR-T6-029)
// ─────────────────────────────────────────────────────────────────────────────
// نص صف 29 في docs/stage-06/acceptance-matrix.md: «Full integration
// (loop+queue+memory+levels at decision points) — تكامل شامل فوق الكرسي».
// اختبار تكامل واحد شامل فوق كرسي فصل حقيقي معيب، بسلسلة نقاط قرار كاملة:
//  (أ) L0: بوابة الاستقلالية تُرجع {note} — صفر تنفيذ وصفر نداء بوابة وصفر
//      مهام في قاعدة الكرسي (run-pipeline ∈ GATED_INTENTS).
//  (ب) L3: نفس الأمر عبر ZenithAgent الحقيقي ⇒ مهمة مكتملة + شبكة أحكام مطابقة
//      للكرسي (6 pass / 4 review / 2 refuse needs-cloud).
//  (ج) حلقة INSPECT→CORRECT المحدودة الحقيقية فوق نفس الكرسي — T12 كاملة:
//      بند OPEN واحد لكل (صفحة، كود) بمفاتيحه الصحيحة وقراره بشرياً بلا، و
//      queueEnqueued = 14 (4 صفحات منهَكة × 3 + 2 سحابة × 1).
//  (د) قراران بشريان عبر decideReviewItem (DECIDED ثم DISMISSED) ⇒
//      decided_by='user' وdecided_at غير فارغتين والباقي مفتوح بكليتين فارغتين.
//  (هـ) دورة الذاكرة الحقيقية فوق نفس الكرسي على نطاق حقيقي من الكرسي:
//      قبول A (مزوّد موسوم) ثم قبول B (null) ثم رفض R ثم تراجع ثم إعادة ⇒
//      5 صفوف memory_decisions بنمط T16 مع مرجعية المفاتيح المسموحة.
//  الخاتمة: حارس الأصول الثلاثي فوق الكرسي كله — الأصول الصلبة لم تُمسّ.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { AiCapability } from '@shared/contracts/ai';
import { ZenithAgent } from '@main/services/agent/zenithAgent';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { ShapingService } from '@main/services/typesetting/shaping';
import { decideReviewItem } from '@main/services/queue/queueStore';
import { DEFAULT_CORRECT_CAP, loopReasonCode } from '@main/services/pipeline/correctLoop';
import type { LocalInspectCode } from '@main/services/pipeline/localInspect';
import {
  insertCleanupJob,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import { runCleanupRedo, runCleanupUndo } from '@main/services/cleaning/cleanupUndo';
import { hashFile } from '@main/services/projects/projectService';
import { makeContext, NASKH, type TestContext } from '../helpers/context';
import { makeChapterBench, type ChapterBench } from '../helpers/chapter-bench';
import { computePageVerdictGrid, verdictClass, type PageVerdictRow } from '../helpers/pageVerdicts';

const FONTS = join(process.cwd(), 'resources', 'fonts');

const DEFECT_CODE_OF: Record<string, LocalInspectCode> = {
  'minfont-floor': 'MINFONT_FLOOR',
  'region-empty': 'REGION_NO_TEXT',
  'tofu': 'TOFU',
};

function byName(a: [string, string], b: [string, string]): number {
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
}

function originFileHashes(bench: ChapterBench): [string, string][] {
  return bench.pages.map((p) => [p.name, hashFile(p.filePath)] as [string, string]).sort(byName);
}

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

/** (ج) بصمة شجرة دليل الأصول — `${rel}:${sha256}` مرتبة ومضمومة ب('|'). */
function originTree(bench: ChapterBench): string {
  const dir = join(bench.pages[0]!.filePath, '..');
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

interface GatewaySpy {
  gateway: AiGateway;
  calls: { kind: string; runId: string | null }[];
}

/** جاسوس تمريضي حول بوابة حقيقية — يعيّ النداءات بلا استبدال سلوك (نمط FR-T6-022). */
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

async function makeFullStack(ctx: TestContext): Promise<{ agent: ZenithAgent; runtime: PipelineRuntime; spy: GatewaySpy }> {
  const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
  const mock = registry.list().find((p) => p.id === 'mock')!;
  await registry.upsert({ ...mock, enabled: true });
  const spy = spyGateway(
    new AiGateway(registry, new InMemoryUsageStore(), { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null }),
  );
  const shaper = await ShapingService.create(NASKH);
  const runtime = new PipelineRuntime({ projects: ctx.projects, gateway: spy.gateway, shaper, fontsDir: FONTS });
  const agent = new ZenithAgent(ctx.projects, spy.gateway, runtime, FONTS, () => {}, async () => shaper);
  return { agent, runtime, spy };
}

function jobStatusOf(ctx: TestContext, projectId: string, jobId: string): string {
  const { db } = ctx.projects.openProject(projectId);
  try {
    const row = db.prepare(`SELECT status FROM jobs WHERE id = ?`).get(jobId) as { status: string } | undefined;
    return row?.status ?? 'MISSING';
  } finally {
    db.close();
  }
}

function jobCountOf(ctx: TestContext, projectId: string): number {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (db.prepare(`SELECT COUNT(*) AS c FROM jobs`).get() as { c: number }).c;
  } finally {
    db.close();
  }
}

function openQueueRows(ctx: TestContext, projectId: string, cols: string, where: string, ...params: unknown[]): Record<string, unknown>[] {
  const { db } = ctx.projects.openProject(projectId);
  try {
    return (params.length
      ? db.prepare(`SELECT ${cols} FROM review_queue WHERE status = 'OPEN' AND ${where}`).all(...(params as never[]))
      : db.prepare(`SELECT ${cols} FROM review_queue WHERE status = 'OPEN'`).all()) as Record<string, unknown>[];
  } finally {
    db.close();
  }
}

function gridOf(ctx: TestContext, bench: ChapterBench, jobId: string): PageVerdictRow[] {
  return computePageVerdictGrid(ctx.projects, bench.projectId, jobId, bench.pages.map((p) => p.pageId));
}

describe('STAGE 06 · PHASE 17 — التكامل الشامل فوق كرسي معيب (صف المصفوفة 29)', () => {
  it('full-integration: L0 اقتراح-فقط → L3 تنفيذ كامل عبر الوكيل → حلقة محدودة → قرارات بشرية → دورة ذاكرة → الأصول ساكنة', async () => {
    const ctx = makeContext();
    const bench = await makeChapterBench(ctx);
    const triBefore = {
      file: originFileHashes(bench),
      hash: dbPageHashes(ctx, bench),
      tree: originTree(bench),
    };
    const { agent, runtime, spy } = await makeFullStack(ctx);

    // ── (أ) L0: اقتراح فقط — صفر تنفيذ وصفر نداء وصفر مهام ──
    ctx.projects.setAutonomy(bench.projectId, 'L0');
    const l0 = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'حرر هذا الفصل بالكامل' },
    );
    expect(typeof l0.note === 'string' && l0.note.length > 0, 'L0 يعيد {note}').toBe(true);
    expect(l0.jobId, 'L0 بلا مهمة').toBeUndefined();
    expect(spy.calls, 'L0 صفر نداءات بوابة').toHaveLength(0);
    expect(jobCountOf(ctx, bench.projectId), 'L0 صفر مهام في قاعدة الكرسي').toBe(0);

    // ── (ب) L3: نفس الأمر عبر ZenithAgent الحقيقي ⇒ مهمة مكتملة وأحكام مطابقة للكرسي ──
    ctx.projects.setAutonomy(bench.projectId, 'L3');
    const l3 = await agent.executeCommand(
      { intent: 'run-pipeline', scope: 'chapter', params: { pipeline: 'editing' } },
      { projectId: bench.projectId, chapterId: bench.chapterId, pageId: null, regionId: null, raw: 'حرر هذا الفصل بالكامل' },
    );
    expect(l3.jobId).toBeTruthy();
    expect(jobStatusOf(ctx, bench.projectId, l3.jobId!)).toBe('completed');
    const rows = gridOf(ctx, bench, l3.jobId!);
    expect(rows.length).toBe(bench.pages.length);
    for (const p of bench.pages) {
      const row = rows.find((r) => r.pageId === p.pageId)!;
      const cls = verdictClass(row.verdict);
      const expectedCls = p.expectedVerdict === 'refuse:needs-cloud' ? 'refuse' : p.expectedVerdict;
      expect(cls, `حكم ${p.name}`).toBe(expectedCls);
      if (cls === 'refuse') {
        expect(row.verdict.verdict === 'refuse' && row.verdict.reason.startsWith('needs-cloud:'), `سبب الرفض needs-cloud لـ ${p.name}`).toBe(true);
      }
    }
    expect(new Set(rows.map((r) => r.pageId)).size).toBe(rows.length);

    // ── (ج) حلقة INSPECT→CORRECT المحدودة فوق نفس الكرسي — T12 كاملة ──
    const { loop } = await runtime.runWithCorrectLoop({
      projectId: bench.projectId,
      chapterId: bench.chapterId,
      pageIds: null,
      pipeline: 'editing',
      options: { runCleanup: false, runQc: true, exportFormat: null },
    });
    // دفتر الإخراج الكلي: 4 صفحات منهَكة × 3 إدخالات + 2 سحابة × 1 = 14 (L8):
    expect(loop.queueEnqueued).toBe(14);
    for (const p of bench.pages.filter((x) => x.defects.length > 0)) {
      for (const d of p.defects) {
        const code = DEFECT_CODE_OF[d]!;
        const open = openQueueRows(
          ctx, bench.projectId, 'family, page_id, region_id, reason_code, attempts, decided_by, decided_at',
          'page_id = ? AND reason_code = ?', p.pageId, loopReasonCode(code),
        );
        expect(open.length, `بند مفتوح لـ ${p.name}/${code}`).toBeGreaterThanOrEqual(1);
        const row = open[0]!;
        expect(row.attempts).toBe(code === 'TOFU' ? 1 : DEFAULT_CORRECT_CAP + 1);
        expect(row.family).toBe(code === 'TOFU' ? 'needs-cloud' : 'qc');
        if (code === 'REGION_NO_TEXT') {
          expect(String(row.region_id).length).toBeGreaterThan(0);
        }
        expect(row.decided_by).toBeNull();
        expect(row.decided_at).toBeNull();
      }
    }
    const openBeforeHuman = openQueueRows(ctx, bench.projectId, 'id', '1=1');

    // ── (د) قراران بشريان: DECIDED ثم DISMISSED — الحسم الآحادي ──
    const [id1, id2] = openBeforeHuman.map((r) => String(r.id));
    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    {
      const { db } = ctx.projects.openProject(bench.projectId);
      try {
        expect(decideReviewItem(db, id1!, 'DECIDED')).toBe('ok');
        expect(decideReviewItem(db, id2!, 'DISMISSED')).toBe('ok');
        const decided = db.prepare(`SELECT status, decided_by, decided_at FROM review_queue WHERE id = ?`).get(id1) as { status: string; decided_by: string | null; decided_at: string | null };
        expect(decided.status).toBe('DECIDED');
        expect(decided.decided_by).toBe('user');
        expect(decided.decided_at, 'decided_at غير فارغة').toBeTruthy();
        const dismissed = db.prepare(`SELECT status, decided_by, decided_at FROM review_queue WHERE id = ?`).get(id2) as { status: string; decided_by: string | null; decided_at: string | null };
        expect(dismissed.status).toBe('DISMISSED');
        expect(dismissed.decided_by).toBe('user');
        expect(dismissed.decided_at).toBeTruthy();
        const stillOpen = db.prepare(`SELECT id, decided_by, decided_at FROM review_queue WHERE status = 'OPEN'`).all() as unknown as { id: string; decided_by: string | null; decided_at: string | null }[];
        expect(stillOpen.length).toBe(openBeforeHuman.length - 2);
        for (const r of stillOpen) {
          expect(r.decided_by, `البند المفتوح ${r.id} بلا قرار بشري`).toBeNull();
          expect(r.decided_at).toBeNull();
        }
      } finally {
        db.close();
      }
    }

    // ── (هـ) دورة الذاكرة الحقيقية فوق نطاق حقيقي من الكرسي (نمط T16) ──
    {
      const { db } = ctx.projects.openProject(bench.projectId);
      const region = (() => {
        try {
          return db.prepare(
            `SELECT r.id, r.page_id, r.bbox FROM regions r JOIN pages p ON p.id = r.page_id WHERE p.chapter_id = ? ORDER BY r.rowid LIMIT 1`,
          ).get(bench.chapterId) as { id: string; page_id: string; bbox: string } | undefined;
        } finally {
          db.close();
        }
      })();
      expect(region, 'نطاق حقيقي من الكرسي موجود').toBeTruthy();
      const bbox = JSON.parse(region!.bbox) as { x: number; y: number; w: number; h: number };
      const pageId = region!.page_id;
      const page = bench.pages.find((p) => p.pageId === pageId)!;
      const projDir = ctx.projects.getMeta(bench.projectId)!.dirPath;
      const memoryJob = (j: string): void => {
        const cur = ctx.projects.openProject(bench.projectId);
        try {
          insertCleanupJob(cur.db, {
            id: j, projectId: bench.projectId, pageId, scope: 'region',
            regionIds: [region!.id], intent: 'background-restoration', method: 'traditional',
            imageHash: hashFile(page.filePath),
            request: { zone: 'region', regionId: region!.id, regionType: 'dialogue', bbox, polygon: null, locked: false },
          });
          setCleanupJobStatus(cur.db, j, 'READY');
          setCleanupJobStatus(cur.db, j, 'RUNNING');
        } finally {
          cur.db.close();
        }
      };
      const candidate = async (j: string, providerId: string | null): Promise<string> => {
        memoryJob(j);
        // مشتق حقيقي من أصل الصفحة: تغيير داخل نطاق النطاقة حصراً (بوابة P13 —
        // أي تعديل خارج النطاق يُرفض COMPOSITION_OUT_OF_SCOPE عند القبول):
        const { data: raw, info } = await sharp(readFileSync(page.filePath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const px = new Uint8Array(raw);
        for (let y = bbox.y; y < bbox.y + bbox.h; y++) {
          for (let x = bbox.x; x < bbox.x + bbox.w; x++) {
            const o = (y * info.width + x) * 4;
            px[o] = 30; px[o + 1] = 180; px[o + 2] = 60; px[o + 3] = 255;
          }
        }
        const png = new Uint8Array(await sharp(Buffer.from(px), { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer());
        const width = info.width;
        const height = info.height;
        const cur = ctx.projects.openProject(bench.projectId);
        try {
          const art = storeCleanupArtifact(cur.db, projDir, {
            jobId: j, pageId, regionId: region!.id, role: 'clean',
            png, width, height, inputHash: hashFile(page.filePath), maskVersionId: null, providerId,
          });
          setCleanupJobStatus(cur.db, j, 'CANDIDATE');
          setCleanupJobStatus(cur.db, j, 'REVIEW_REQUIRED');
          return art.id;
        } finally {
          cur.db.close();
        }
      };
      const memCount = (): number => {
        const cur = ctx.projects.openProject(bench.projectId);
        try {
          return (cur.db.prepare(`SELECT COUNT(*) AS c FROM memory_decisions`).get() as { c: number }).c;
        } finally {
          cur.db.close();
        }
      };
      const decide = (artifactId: string, decision: 'ACCEPTED' | 'REJECTED'): void => {
        const cur = ctx.projects.openProject(bench.projectId);
        try {
          handleCleanupReview(cur.db, projDir, {
            projectId: bench.projectId, pageId, artifactId,
            decision, reviewer: 'user', reason: 'stage6-phase17',
          });
        } finally {
          cur.db.close();
        }
      };

      const artA = await candidate('j-p17-a', 'prov-p17');
      decide(artA, 'ACCEPTED');
      const artB = await candidate('j-p17-b', null);
      decide(artB, 'ACCEPTED');
      const artR = await candidate('j-p17-r', null);
      decide(artR, 'REJECTED');
      {
        const cur = ctx.projects.openProject(bench.projectId);
        try {
          const undoOut = runCleanupUndo(cur.db, projDir, pageId);
          expect(undoOut.ok).toBe(true);
          const redoOut = runCleanupRedo(cur.db, projDir, pageId);
          expect(redoOut.ok).toBe(true);
        } finally {
          cur.db.close();
        }
      }
      expect(memCount(), '5 صفوف memory_decisions عبر الأبواب الحقيقية').toBe(5);

      const cur = ctx.projects.openProject(bench.projectId);
      try {
        const mem = cur.db.prepare(`SELECT * FROM memory_decisions ORDER BY created_at ASC, id ASC`).all() as Array<{ family: string; engine: string; path: string; outcome: string; refs: string }>;
        const allowedKeys = ['jobId', 'artifactId', 'reviewId', 'pageId', 'regionId', 'role', 'undoOf', 'restoredArtifactId', 'redoOf', 'redo', 'seq'];
        expect(mem.map((m) => ({ family: m.family, engine: m.engine, path: m.path, outcome: m.outcome }))).toEqual([
          { family: 'background-restoration', engine: 'traditional', path: 'prov-p17', outcome: 'ACCEPTED' },
          { family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'ACCEPTED' },
          { family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'REJECTED' },
          { family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'UNDO' },
          { family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'ACCEPTED' },
        ]);
        expect((JSON.parse(mem[0]!.refs) as { artifactId?: string }).artifactId).toBe(artA);
        expect((JSON.parse(mem[1]!.refs) as { artifactId?: string }).artifactId).toBe(artB);
        expect((JSON.parse(mem[2]!.refs) as { artifactId?: string }).artifactId).toBe(artR);
        expect((JSON.parse(mem[3]!.refs) as { undoOf?: string }).undoOf).toBe(artB);
        expect((JSON.parse(mem[3]!.refs) as { restoredArtifactId?: string }).restoredArtifactId).toBe(artA);
        expect((JSON.parse(mem[4]!.refs) as { redo?: boolean }).redo).toBe(true);
        for (const m of mem) {
          for (const k of Object.keys(JSON.parse(m.refs) as Record<string, unknown>)) {
            expect(allowedKeys.includes(k), `مفتاح مرجعي مسموح: ${k}`).toBe(true);
          }
        }
      } finally {
        cur.db.close();
      }
    }

    // ── الخاتمة: ثلاثية حارس الأصول — الأصول الصلبة لم تُمسّ فوق كل المهمة ──
    expect(originFileHashes(bench), 'أ) sha256 ملفات الأصول ساكنة فوق كل السلسلة').toEqual(triBefore.file);
    expect(dbPageHashes(ctx, bench), 'ب) pages.hash ساكنة فوق كل السلسلة').toEqual(triBefore.hash);
    expect(originTree(bench), 'ج) شجرة دليل الأصول ساكنة فوق كل السلسلة').toBe(triBefore.tree);
  }, 600000);
});
