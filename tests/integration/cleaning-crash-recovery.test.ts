// ═══════════════════════════════════════════════════════════════════════════
// تعافي الانهيار واستمرارية الحفظ للتنظيف — صف مصفوفة القبول 21 (FR-T5-013)
// «Persistence sound — round-trip, autosave, crash recovery, history preservation»
// ============================================================================
// هذه البطارية تُغلق فجوات دورة cleanup-persistence-roundtrip القائمة (التي
// تبني حالتها اصطناعياً عبر باب المتجر insertCleanupJob/storeCleanupArtifact
// بلا محرك): كل شيء هنا عبر المحرك الحقيقي runManualRepair ثم الباب الأمامي
// الحارس حصراً handleCleanupReview (تحكيم 16-2 — runCompositionAccept) —
// والفجوات المغطاة حصراً:
//  (1) round-trip عند كل مرحلة: REVIEW_REQUIRED → إغلاق/فتح (الصفوف بالبايت
//      ولقطة الطلب بهندستها الكاملة S5-023: bbox/polygon/locked/regionType)
//      → القبول على المقبض المُفتاح حديثاً → إغلاق/فتح: المقبول والمراجعة
//      والملف باقون. «الحفظ التلقائي» (autosave) للصف = كل خطوة محرك ملتزمة
//      على القرص فوراً (WAL) — لا ذاكرة وسيطة تفقد شيئاً عند الإغلاق.
//  (2) انهيار حقيقي: عملية Node ابنة حقيقية (نمط persistence-soundness حرفياً
//      — سكربت CommonJS يُكتب إلى tmp ثم spawnSync) تفتح قاعدة المشروع وتُجري
//      تشغيل إصلاح كاملاً + قبول الباب الأمامي ثم تقتل نفسها بـ SIGKILL قبل
//      أي close أو checkpoint — والفتح التالي عبر الخدمة يسترد كل شيء من
//      ملف ‎-wal. تحميل محرك TypeScript داخل الابنة يتم عبر خادم vite SSR
//      مؤقت (الطريقة الوحيدة لعملية node ساذجة لتشغيل مصدر TS بمرادفات
//      المستودع ‎@main/@shared — لا بناء ولا لمس src).
//  (3) حفظ التاريخ: سجل history عبر قبولين وإزاحة وتراجع وإعادة لا ينمو إلا
//      (لا صف يُحذف أو يتحور — مقارنة الصفوف كاملة بالمعرف) وبذور القبول
//      الأول حرفية بعد كل خطوة.
//  (4) استمرارية التراجع/الإعادة عبر إعادة الفتح: الكومتان مشتقتان من صفوف
//      السجل وحدها (تحكيم 18-6) — تعافٍ بلا حالة إضافية.
//  (5) الملفات على القرص (مرشّح/مقبول/أصل قناع/رقعة إصلاح) تطابق صفوف
//      القاعدة بعد إعادة الفتح ببصمات sha256.
//  (6) صدق الفشل: مهمة FAILED حقيقية (ANCHOR_STALE) تبقى فاشلة بنص الخطأ
//      نفسه وصفر مصنوعات عبر إعادة الفتح — لا «إصلاح» صامت للفشل.
//  (7) الثوابت: الأصل لم يُمسّ أبداً (NFR-T5-001) وصفر شبكة (خناق ملفي
//      بعدّاد — يُثبت صفره في الاجتياح الأخير).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta } from '@shared/domain/types';
import {
  MANUAL_REPAIR_ENGINE_VERSION,
  repairOpsDigestInput,
  type RepairOpEnvelope,
} from '@shared/cleaning/manualRepair';
import { runManualRepair, type ManualRepairResult } from '@main/services/cleaning/manualRepair';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import {
  getCleanupJob,
  getLiveAcceptedArtifacts,
  insertMaskDocument,
  insertMaskVersion,
  listCleanupArtifacts,
  listCleanupJobs,
  listCleanupReviews,
} from '@main/services/cleaning/cleanupStore';
import { runCleanupRedo, runCleanupUndo } from '@main/services/cleaning/cleanupUndo';
import { encodeImagePng } from '@main/services/cleaning/traditionalEngine';
import { ImportService } from '@main/services/import/importService';
import { makeContext, type TestContext } from '../helpers/context';

// ── هندسة الصفحة التوليفية 32×20 (نمط s5-023 المرجعي): كتلة حمراء على أبيض ──
const W = 32;
const H = 20;
const REGION_BOX: BBox = { x: 2, y: 2, w: 14, h: 10 };
const FILL = { r: 10, g: 200, b: 30 };
const REPO_ROOT = process.cwd();

function sha256Bytes(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex');
}
function sha256File(p: string): string {
  return sha256Bytes(new Uint8Array(readFileSync(p)));
}

/** أصل حتمي: كتلة حمراء فوق أبيض — لا RNG ولا ساعة (نمط s5-023). */
function fabricateRgba(): Uint8Array {
  const d = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const x = i % W;
    const y = Math.floor(i / W);
    const inBox =
      x >= REGION_BOX.x && x < REGION_BOX.x + REGION_BOX.w
      && y >= REGION_BOX.y && y < REGION_BOX.y + REGION_BOX.h;
    d[i * 4] = inBox ? 190 : 250;
    d[i * 4 + 1] = inBox ? 30 : 250;
    d[i * 4 + 2] = inBox ? 40 : 250;
    d[i * 4 + 3] = 255;
  }
  return d;
}
async function fabricatePagePng(): Promise<Uint8Array> {
  return encodeImagePng({ width: W, height: H, rgba: fabricateRgba() });
}
function solidRgba(w: number, h: number, rgb: readonly [number, number, number]): Uint8Array {
  const d = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    d[i * 4] = rgb[0]!;
    d[i * 4 + 1] = rgb[1]!;
    d[i * 4 + 2] = rgb[2]!;
    d[i * 4 + 3] = 255;
  }
  return d;
}

/** عملية repair-brush قياسية فوق كتلة المنطقة (نمط s5-023). */
function brushOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'repair-brush',
    params: {
      strokes: [{ tool: 'rect', points: [], radius: 1, box: { ...REGION_BOX } }],
      fill: { kind: 'color', color: { ...FILL } },
    },
  };
}

/** صف منطقة خام — بلا مضلع (نمط store-path). */
function insertRegion(db: Database.Database, id: string, pageId: string, bbox: BBox): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify(bbox));
}

// ── التأسيس: مشروع حي + صفحة مستوردة + منطقة — لكل اختبار حالته المستقلة ──

interface Fixture {
  ctx: TestContext;
  meta: ProjectMeta;
  db: Database.Database;
  page: Page;
  regionId: string;
  originalSha: string;
}

async function makeCrashFixture(): Promise<Fixture> {
  const ctx = makeContext();
  const meta = ctx.projects.createProject('مشروع تعافي الانهيار', 'editing');
  const db = ctx.projects.openProject(meta.id).db;
  const importer = new ImportService(meta.dirPath, db, ctx.projects.insertPage.bind(ctx.projects));
  const chapter = ctx.projects.addChapter(meta.id, 'الفصل الأول');
  const src = join(ctx.root, 'src');
  mkdirSync(src, { recursive: true });
  writeFileSync(join(src, 'p1.png'), await fabricatePagePng());
  const report = await importer.importFolder(chapter.id, src);
  expect(report.imported).toEqual(['p1.png']);
  const page = ctx.projects.listPages(db, chapter.id)[0]!;
  expect(page.width).toBe(W);
  expect(page.height).toBe(H);
  insertRegion(db, `${page.id}:r1`, page.id, REGION_BOX);
  return {
    ctx,
    meta,
    db,
    page,
    regionId: `${page.id}:r1`,
    originalSha: sha256File(page.originalPath),
  };
}

/** إغلاق لا يرمي إن كان المقبض مغلقاً أصلاً (تمزيق الاختبارات متعددة الفتح). */
function safeClose(db: Database.Database): void {
  try {
    db.close();
  } catch {
    // مقبض أُغلق داخل جسم الاختبار — لا شيء يُفعل
  }
}

/** تشغيل إصلاح عبر المحرك الحقيقي — db معامل صريح كي يعمل على المقابض المُفتاحة حديثاً. */
function runRepair(
  fx: Fixture,
  db: Database.Database,
  ops: RepairOpEnvelope[] = [brushOp()],
  patchAssets: Array<{ patchAssetId: string; png: Uint8Array }> = [],
): Promise<ManualRepairResult> {
  return runManualRepair(
    db,
    fx.meta.dirPath,
    {
      projectId: fx.meta.id,
      pageId: fx.page.id,
      ops,
      regionId: fx.regionId,
      requestMeta: { source: 'crash-recovery' },
    },
    patchAssets,
  );
}

/** قبول الباب الأمامي الحارس حصراً (تحكيم 16-2 — runCompositionAccept). */
function acceptViaFrontDoor(fx: Fixture, db: Database.Database, artifactId: string) {
  return handleCleanupReview(db, fx.meta.dirPath, {
    projectId: fx.meta.id,
    pageId: fx.page.id,
    artifactId,
    decision: 'ACCEPTED',
    reviewer: 'user',
    reason: 'crash-recovery',
    issues: [],
  });
}

// ── قراءات التثبيت (قراءة فقط — لا SQL كتابة إطلاقاً) ──

interface HistRow {
  id: string;
  kind: string;
  payload: string;
  inverse: string;
  label: string;
  actor: string;
  provider_id: string | null;
  ts: number | string;
  revision: number;
}

function historyRows(db: Database.Database, pageId: string): HistRow[] {
  return db
    .prepare(
      `SELECT id, kind, payload, inverse, label, actor, provider_id, ts, revision
       FROM history WHERE page_id = ? ORDER BY rowid ASC`,
    )
    .all(pageId) as HistRow[];
}

function idKindList(rows: HistRow[]): string[] {
  return rows.map((r) => `${r.id}|${r.kind}`);
}

/**
 * قانون نمو السجل: الصفوف الجديدة إلحاقية حصراً — كل صف سابق موجود بالمعرف
 * نفسه وبمحتواه الحرفي كاملاً (لا حذف ولا تحوير)، ولا تكرار معرفات.
 */
function assertHistoryOnlyGrows(prev: HistRow[], next: HistRow[]): void {
  expect(new Set(idKindList(next)).size).toBe(next.length); // لا تكرار معرفات
  const nextById = new Map(next.map((r) => [r.id, r] as const));
  for (const row of prev) {
    const kept = nextById.get(row.id);
    expect(kept, `صف التاريخ اختفى: ${row.id}`).toBeDefined();
    expect(JSON.stringify(kept), `صف التاريخ تحوّر: ${row.id}`).toBe(JSON.stringify(row));
  }
  expect(next.length).toBeGreaterThanOrEqual(prev.length); // نمو حصراً
}

// ── كتاب الانهيار (CommonJS — يُكتب إلى tmp عند التشغيل ويُنفَّذ بعملية Node ابنة) ──
// مرآة ميكانيكا persistence-soundness.test.ts: يفتح قاعدة المشروع مباشرة،
// يتحقق أن WAL مفعّل، يلتزم (تشغيل إصلاح كامل + قبول الباب الأمامي — المحرك
// الحقيقي حصراً)، يكتب ملف «جاهز»، ثم يقتل نفسه بـ SIGKILL — لا close() ولا
// checkpoint: محاكاة موت العملية بعد التزام القبول مباشرة.
// تحميل مصدر TS للمحرك: خادم vite SSR مؤقت بمرادفات المستودع — لا بناء ولا
// لمس src ولا شبكة. الخناق مسلّح داخل الابنة أيضاً (المحرك تقليدي صرف 15-4).
const CRASH_RUNNER = `const path = require('node:path');
const fs = require('node:fs');
const argv = process.argv.slice(2);
const dbFile = argv[0];
const projDir = argv[1];
const projectId = argv[2];
const pageId = argv[3];
const regionId = argv[4];
const opsJson = argv[5];
const readyFile = argv[6];
const repoRoot = argv[7];
globalThis.fetch = function () {
  throw new Error('ZERO-NETWORK: crash recovery never hits real network');
};
async function main() {
  const Database = require('better-sqlite3');
  const db = new Database(dbFile);
  const mode = db.pragma('journal_mode', { simple: true });
  if (mode !== 'wal') {
    fs.writeFileSync(readyFile, 'NOT_WAL:' + mode);
    process.exit(3);
  }
  const { createServer } = require('vite');
  const server = await createServer({
    configFile: false,
    root: repoRoot,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    resolve: {
      alias: {
        '@shared': path.join(repoRoot, 'src', 'shared'),
        '@main': path.join(repoRoot, 'src', 'main'),
        '@renderer': path.join(repoRoot, 'src', 'renderer'),
      },
    },
  });
  const mr = await server.ssrLoadModule('/src/main/services/cleaning/manualRepair.ts');
  const ipc = await server.ssrLoadModule('/src/main/services/cleaning/cleanupIpc.ts');
  const res = await mr.runManualRepair(db, projDir, {
    projectId: projectId,
    pageId: pageId,
    ops: JSON.parse(opsJson),
    regionId: regionId,
    requestMeta: { source: 'crash-recovery-child' },
  }, []);
  if (res.status !== 'REVIEW_REQUIRED') {
    fs.writeFileSync(readyFile, 'NOT_REVIEW_REQUIRED:' + res.status);
    process.exit(5);
  }
  const out = ipc.handleCleanupReview(db, projDir, {
    projectId: projectId,
    pageId: pageId,
    artifactId: res.artifactId,
    decision: 'ACCEPTED',
    reviewer: 'user',
    reason: 'crash-recovery-child',
    issues: [],
  });
  if (out.artifactStatus !== 'ACCEPTED' || out.jobStatus !== 'ACCEPTED') {
    fs.writeFileSync(readyFile, 'NOT_ACCEPTED:' + out.artifactStatus + '/' + out.jobStatus);
    process.exit(6);
  }
  fs.writeFileSync(readyFile, 'COMMITTED');
  process.kill(process.pid, 'SIGKILL');
}
main().catch(function (e) {
  try {
    fs.writeFileSync(readyFile, 'ERROR:' + String((e && e.message) || e));
  } catch (e2) {
    // لا ملف جاهز — الرمز الأصلي يظهر في stderr
  }
  process.exit(4);
});
`;

describe('التنظيف: تعافي الانهيار واستمرارية الحفظ — صف مصفوفة القبول 21 (FR-T5-013)', () => {
  let fetchCalls = 0;

  beforeAll(() => {
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: crash recovery never hits real network');
    });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1) دورة إعادة الفتح عند كل مرحلة — الصفوف بالبايت والقبول على المقبض الجديد
  // ─────────────────────────────────────────────────────────────────────
  it('reopen-roundtrip-every-stage: تشغيل إصلاح ⇒ REVIEW_REQUIRED ⇒ إغلاق/فتح (الصفوف بالبايت واللقطة بهندسة S5-023) ⇒ قبول الباب الأمامي على المقبض المُفتاح ⇒ إغلاق/فتح — كل مرحلة ملتزمة على القرص فوراً (autosave) والمقبول والمراجعة والملف باقون', async () => {
    const fx = await makeCrashFixture();
    try {
      // التشغيل: كل خطوة محرك معاملة ملتزمة على القرص فوراً — لا ذاكرة وسيطة
      const res = await runRepair(fx, fx.db);
      expect(res.status).toBe('REVIEW_REQUIRED');
      expect(res.artifactId).not.toBe('');
      expect(res.opsApplied).toBe(1);
      expect(res.affectedPx).toBe(REGION_BOX.w * REGION_BOX.h);
      expect(res.historyRevision).toBe(1); // أول بذرة للصفحة البِكر

      const jobBefore = getCleanupJob(fx.db, res.jobId, fx.meta.id)!;
      expect(jobBefore.status).toBe('REVIEW_REQUIRED');
      expect(jobBefore.error).toBeNull();
      expect(jobBefore.startedAt).not.toBeNull(); // RUNNING ختم البدء
      expect(jobBefore.endedAt).toBeNull(); // REVIEW_REQUIRED ليست محطة
      const artBefore = listCleanupArtifacts(fx.db, fx.page.id, fx.meta.id).find(
        (a) => a.id === res.artifactId,
      )!;
      // سلوك حقيقي (موثق في store-path): المحرك يرقّي المهمة إلى REVIEW_REQUIRED
      // لكن صف المصنوع يبقى CANDIDATE — recordCleanupReview تقبل كليهما
      expect(artBefore.status).toBe('CANDIDATE');
      const jobJson = JSON.stringify(jobBefore);
      const artJson = JSON.stringify(artBefore);

      // إغلاق ثم إعادة فتح — الصفان حرفيان (لا طابع يعاد توليده عبر الفتح)
      fx.db.close();
      const r1 = fx.ctx.projects.openProject(fx.meta.id);
      let acceptedFile = '';
      let acceptedShaAtAccept = '';
      let jobAcceptedJson = '';
      let artAcceptedJson = '';
      let reviewsJson = '';
      try {
        const jobRe = getCleanupJob(r1.db, res.jobId, fx.meta.id)!;
        const artRe = listCleanupArtifacts(r1.db, fx.page.id, fx.meta.id).find(
          (a) => a.id === res.artifactId,
        )!;
        expect(JSON.stringify(jobRe)).toBe(jobJson);
        expect(JSON.stringify(artRe)).toBe(artJson);

        // لقطة الطلب بهندستها الكاملة عبر حدود الإغلاق (حقول S5-023)
        const req = jobRe.request as Record<string, unknown>;
        expect(req.zone).toBe('region');
        expect(req.regionId).toBe(fx.regionId);
        expect(req.regionType).toBe('dialogue');
        expect(req.bbox).toEqual({ x: REGION_BOX.x, y: REGION_BOX.y, w: REGION_BOX.w, h: REGION_BOX.h });
        expect(req.polygon).toBeNull();
        expect(req.locked).toBe(false);
        expect(req.ops).toEqual([brushOp()]);
        expect(req.opsDigest).toBe(repairOpsDigestInput([brushOp()]));
        expect(req.source).toBe('crash-recovery'); // requestMeta مدمج أول اللقطة
        expect(req.engineVersion).toBe(MANUAL_REPAIR_ENGINE_VERSION);

        // القبول عبر الباب الأمامي على المقبض المُفتاح حديثاً
        const out = acceptViaFrontDoor(fx, r1.db, res.artifactId);
        expect(out.review.decision).toBe('ACCEPTED');
        expect(out.artifactStatus).toBe('ACCEPTED');
        expect(out.jobStatus).toBe('ACCEPTED');

        // لقطات ما بعد القبول (المرجع للمقارنة عبر الفتح الثاني)
        jobAcceptedJson = JSON.stringify(getCleanupJob(r1.db, res.jobId, fx.meta.id)!);
        const artAccepted = listCleanupArtifacts(r1.db, fx.page.id, fx.meta.id).find(
          (a) => a.id === res.artifactId,
        )!;
        artAcceptedJson = JSON.stringify(artAccepted);
        reviewsJson = JSON.stringify(listCleanupReviews(r1.db, res.artifactId));
        expect(artAccepted.status).toBe('ACCEPTED');
        expect(artAccepted.acceptedAt).not.toBeNull();
        expect(getCleanupJob(r1.db, res.jobId, fx.meta.id)!.endedAt).not.toBeNull();
        acceptedFile = join(fx.meta.dirPath, 'assets/cleanup/accepted', fx.page.id, `${res.artifactId}.png`);
        expect(existsSync(acceptedFile)).toBe(true);
        acceptedShaAtAccept = sha256File(acceptedFile);
        // نسخة المقبول المستقلة = بايتات المرشّح
        expect(readFileSync(acceptedFile).equals(readFileSync(join(fx.meta.dirPath, artAccepted.filePath)))).toBe(true);
      } finally {
        r1.db.close();
      }

      // الفتح الثاني: المقبول والمراجعة والملف كلها باقية بالبايت
      const r2 = fx.ctx.projects.openProject(fx.meta.id);
      try {
        expect(JSON.stringify(getCleanupJob(r2.db, res.jobId, fx.meta.id))).toBe(jobAcceptedJson);
        const art2 = listCleanupArtifacts(r2.db, fx.page.id, fx.meta.id).find(
          (a) => a.id === res.artifactId,
        )!;
        expect(JSON.stringify(art2)).toBe(artAcceptedJson);
        expect(JSON.stringify(listCleanupReviews(r2.db, res.artifactId))).toBe(reviewsJson);
        const reviews = listCleanupReviews(r2.db, res.artifactId);
        expect(reviews).toHaveLength(1);
        expect(reviews[0]!.decision).toBe('ACCEPTED');
        expect(reviews[0]!.reviewer).toBe('user');
        // الملف المقبول سليم بالبايت وبصمته = بصمة الصف
        expect(existsSync(acceptedFile)).toBe(true);
        expect(sha256File(acceptedFile)).toBe(acceptedShaAtAccept);
        expect(sha256File(acceptedFile)).toBe(art2.sha256);
        // NFR-T5-001: الأصل لم يُمسّ عبر الدورة كلها
        expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      } finally {
        r2.db.close();
      }
    } finally {
      safeClose(fx.db);
    }
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) الانهيار الحقيقي: SIGKILL بلا close/checkpoint — الاسترداد من ‎-wal
  // ─────────────────────────────────────────────────────────────────────
  it('crash-survivor-sigkill: عملية ابنة حقيقية (سكربت tmp يحمّل المحرك عبر vite-SSR) تُشغّل الإصلاح وتقبل الباب الأمامي ثم تُقتل SIGKILL بلا close/checkpoint — الفتح التالي يسترد المصنوع المقبول والمراجعة وبذور التاريخ والملف من ملف ‎-wal والأصل سليم', async () => {
    const fx = await makeCrashFixture();
    const dbFile = join(fx.meta.dirPath, 'zenith.db');
    const scriptFile = join(fx.ctx.root, 'crash-runner.cjs');
    const readyFile = join(fx.ctx.root, 'crash-ready.txt');
    writeFileSync(scriptFile, CRASH_RUNNER, 'utf8');
    // آخر إغلاق نظيف قبل الانهيار — ما بعده التزامات الابنة وحدها في WAL
    fx.db.close();

    const res = spawnSync(
      process.execPath,
      [scriptFile, dbFile, fx.meta.dirPath, fx.meta.id, fx.page.id, fx.regionId, JSON.stringify([brushOp()]), readyFile, REPO_ROOT],
      {
        env: { ...process.env, NODE_PATH: join(REPO_ROOT, 'node_modules') },
        encoding: 'utf8',
        timeout: 60000,
      },
    );
    // الانهيار حقيقي: الإشارة SIGKILL — لو خرجت العملية نظيفة لتولى close عمل
    // checkpoint ولصار القياس قياس close لا قياس crash-recovery (مرآة السابقة).
    const hardKilled =
      process.platform === 'win32'
        ? res.signal === null && res.status !== 0 && res.status !== null
        : res.signal === 'SIGKILL';
    expect(hardKilled, `crash-runner stderr: ${res.stderr} status=${res.status}`).toBe(true);
    expect(readFileSync(readyFile, 'utf8')).toBe('COMMITTED'); // الالتزام تمّ قبل الموت
    expect(existsSync(`${dbFile}-wal`)).toBe(true); // التزامات الابنة تسكن ملف WAL

    // الملف الرئيس وحده (نسخة بلا ‎-wal) لا يرى التزامات العملية المنهارة —
    // الاسترداد أدناه قراءة حقيقية من WAL لا بيانات كانت في الملف أصلاً
    const mainOnlyCrash = join(fx.ctx.root, 'mainfile-only-crash.db');
    copyFileSync(dbFile, mainOnlyCrash);
    {
      const c = new Database(mainOnlyCrash);
      try {
        const n = c.prepare(`SELECT COUNT(*) AS n FROM cleanup_jobs`).get() as { n: number };
        expect(n.n).toBe(0); // كل كتابات التنظيف صنعها المنهار — في WAL حصراً
      } finally {
        c.close();
      }
    }

    // الاسترداد: فتح جديد عبر الخدمة يقرأ التزامات العملية المنهارة من WAL
    const rec = fx.ctx.projects.openProject(fx.meta.id);
    try {
      const jobs = listCleanupJobs(rec.db, fx.page.id, fx.meta.id);
      expect(jobs).toHaveLength(1);
      const job = jobs[0]!;
      expect(job.status).toBe('ACCEPTED');
      expect(job.error).toBeNull();
      expect(job.intent).toBe('manual-repair');
      expect(job.startedAt).not.toBeNull();
      expect(job.endedAt).not.toBeNull();
      expect((job.request as Record<string, unknown>).source).toBe('crash-recovery-child'); // شاهد الابنة

      const arts = listCleanupArtifacts(rec.db, fx.page.id, fx.meta.id);
      expect(arts).toHaveLength(1);
      const art = arts[0]!;
      expect(art.jobId).toBe(job.id);
      expect(art.status).toBe('ACCEPTED');
      expect(art.acceptedAt).not.toBeNull();
      expect(art.supersededBy).toBeNull();
      expect(art.inputHash).toBe(fx.page.hash); // المرساة الحية للصفحة

      // صف المراجعة نجا كاملاً
      const reviews = listCleanupReviews(rec.db, art.id);
      expect(reviews).toHaveLength(1);
      expect(reviews[0]!.decision).toBe('ACCEPTED');
      expect(reviews[0]!.reviewer).toBe('user');
      expect(reviews[0]!.reason).toBe('crash-recovery-child');

      // بذرتا التاريخ نجاتا كاملتين: بذرة التشغيل ثم بذرة القبول (ترتيب rowid)
      const hist = historyRows(rec.db, fx.page.id);
      expect(hist.map((r) => r.kind)).toEqual(['cleanup:manual-repair', 'cleanup:accept']);
      expect(hist[0]!.id).toBe(`h:${job.id}`);
      expect(JSON.parse(hist[0]!.payload)).toMatchObject({
        kind: 'cleanup:manual-repair',
        jobId: job.id,
        opsCount: 1,
        opsDigest: repairOpsDigestInput([brushOp()]),
      });
      expect(JSON.parse(hist[1]!.payload)).toMatchObject({
        kind: 'cleanup:accept',
        jobId: job.id,
        artifactId: art.id,
      });
      expect(JSON.parse(hist[1]!.inverse)).toEqual({
        kind: 'cleanup:accept',
        jobId: job.id,
        previousAcceptedArtifactId: null,
      });

      // ملف المقبول نجا على القرص: نسخة مستقلة = المرشّح وبصمة الصف
      const acceptedFile = join(fx.meta.dirPath, 'assets/cleanup/accepted', fx.page.id, `${art.id}.png`);
      expect(existsSync(acceptedFile)).toBe(true);
      expect(readFileSync(acceptedFile).equals(readFileSync(join(fx.meta.dirPath, art.filePath)))).toBe(true);
      expect(sha256File(acceptedFile)).toBe(art.sha256);
      expect(existsSync(join(fx.meta.dirPath, art.filePath))).toBe(true); // المرشّح نفسه نجا

      // NFR-T5-001: الأصل لم يمسه الانهيار
      expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
    } finally {
      rec.db.close();
    }

    // الاسترداد دائم: الإغلاق النظيف دمج WAL في الملف الرئيس — نسخة الملف
    // وحدها (بلا ‎-wal) ترى المهمة المقبولة الآن
    const mainOnlyAfter = join(fx.ctx.root, 'mainfile-only-after-recovery.db');
    copyFileSync(dbFile, mainOnlyAfter);
    {
      const c = new Database(mainOnlyAfter);
      try {
        const row = c.prepare(`SELECT status FROM cleanup_jobs`).get() as { status: string };
        expect(row.status).toBe('ACCEPTED');
      } finally {
        c.close();
      }
    }
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) حفظ التاريخ: السجل ينمو حصراً — لا صف يُحذف أو يتحور
  // ─────────────────────────────────────────────────────────────────────
  it('history-preservation-under-new-ops: قبولان في المنطقة نفسها (الثاني يزيح الأول) ثم تراجع وإعادة — سجل history ينمو حصراً (لا صف يُحذف أو يتحور) وبذور القبول الأول حرفية بعد كل خطوة', async () => {
    const fx = await makeCrashFixture();
    try {
      // القبول الأول (المنطقة r1) — بذرتا التشغيل والقبول
      const res1 = await runRepair(fx, fx.db);
      const out1 = acceptViaFrontDoor(fx, fx.db, res1.artifactId);
      expect(out1.artifactStatus).toBe('ACCEPTED');
      const art1 = res1.artifactId;
      const s1 = historyRows(fx.db, fx.page.id);
      expect(s1.map((r) => r.kind)).toEqual(['cleanup:manual-repair', 'cleanup:accept']);

      // القبول الثاني — المنطقة نفسها: يزيح الأول (قانون الحيّ الواحد لكل دور)
      const res2 = await runRepair(fx, fx.db);
      const out2 = acceptViaFrontDoor(fx, fx.db, res2.artifactId);
      expect(out2.artifactStatus).toBe('ACCEPTED');
      const art2 = res2.artifactId;
      const s2 = historyRows(fx.db, fx.page.id);
      expect(s2.map((r) => r.kind)).toEqual([
        'cleanup:manual-repair', 'cleanup:accept',
        'cleanup:manual-repair', 'cleanup:accept',
      ]);
      assertHistoryOnlyGrows(s1, s2); // نمو حصراً وبذور الأول حرفية
      const artsAfter2 = listCleanupArtifacts(fx.db, fx.page.id, fx.meta.id);
      expect(artsAfter2.find((a) => a.id === art1)!.supersededBy).toBe(art2); // الأول مُزاح
      expect(artsAfter2.find((a) => a.id === art2)!.supersededBy).toBeNull(); // الثاني هو الحيّ

      // التراجع عن القبول الثاني: يُخفض ويُستعاد الأول المُزاح
      const undo = runCleanupUndo(fx.db, fx.meta.dirPath, fx.page.id);
      expect(undo.ok).toBe(true);
      if (!undo.ok) throw new Error(undo.refusal.code);
      expect(undo.kind).toBe('cleanup:undo-accept');
      expect(undo.artifactId).toBe(art2);
      expect(undo.restoredArtifactId).toBe(art1); // السابق من بذرة القبول
      expect(undo.undoDepth).toBe(1); // [الأول]
      expect(undo.redoDepth).toBe(1); // [الثاني]
      const s3 = historyRows(fx.db, fx.page.id);
      expect(s3).toHaveLength(5);
      assertHistoryOnlyGrows(s2, s3);
      assertHistoryOnlyGrows(s1, s3);

      // الإعادة: الثاني يعود حياً ويزيح الأول مجدداً
      const redo = runCleanupRedo(fx.db, fx.meta.dirPath, fx.page.id);
      expect(redo.ok).toBe(true);
      if (!redo.ok) throw new Error(redo.refusal.code);
      expect(redo.kind).toBe('cleanup:redo-accept');
      expect(redo.artifactId).toBe(art2);
      expect(redo.undoDepth).toBe(2); // [الأول، الثاني]
      expect(redo.redoDepth).toBe(0);
      const s4 = historyRows(fx.db, fx.page.id);
      expect(s4.map((r) => r.kind)).toEqual([
        'cleanup:manual-repair', 'cleanup:accept',
        'cleanup:manual-repair', 'cleanup:accept',
        'cleanup:undo-accept', 'cleanup:redo-accept',
      ]);
      assertHistoryOnlyGrows(s3, s4);
      assertHistoryOnlyGrows(s1, s4); // بذورتا القبول الأول حرفيتان حتى النهاية

      // صفوف المراجعة إلحاقية — لم تُمس عبر التراجع والإعادة (تحكيم 18-4/4)
      expect(listCleanupReviews(fx.db, art1)).toHaveLength(1);
      expect(listCleanupReviews(fx.db, art2)).toHaveLength(1);
      // والأصل لم يُمسّ
      expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
    } finally {
      safeClose(fx.db);
    }
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) استمرارية التراجع/الإعادة عبر إعادة الفتح — الكومتان من الصفوف وحدها
  // ─────────────────────────────────────────────────────────────────────
  it('reopen-undo-redo-continuity: بعد إغلاق/فتح يظل التراجع والإعادة يعملان على المقبول السابق — العمقان صحيحان (تراجع ⇒ 0 حيّ للدور/إعادة ⇒ 1) والحيّ يعود', async () => {
    const fx = await makeCrashFixture();
    try {
      const res = await runRepair(fx, fx.db);
      acceptViaFrontDoor(fx, fx.db, res.artifactId);
      expect(getLiveAcceptedArtifacts(fx.db, fx.page.id, 'repair').map((a) => a.id)).toEqual([res.artifactId]);
      fx.db.close();

      const rec = fx.ctx.projects.openProject(fx.meta.id);
      try {
        // التراجع على المقبض المُفتاح حديثاً — الاشتقاق من صفوف history وحدها
        const undo = runCleanupUndo(rec.db, fx.meta.dirPath, fx.page.id);
        expect(undo.ok).toBe(true);
        if (!undo.ok) throw new Error(undo.refusal.code);
        expect(undo.kind).toBe('cleanup:undo-accept');
        expect(undo.artifactId).toBe(res.artifactId);
        expect(undo.restoredArtifactId).toBeNull(); // لا سابق — قبول وحيد
        expect(undo.undoDepth).toBe(0); // الكومة فرغت
        expect(undo.redoDepth).toBe(1); // [المقبول المعكوس]
        expect(undo.workingImage).toBeNull(); // لا حيّ ⇒ الأصل النقي
        const demoted = listCleanupArtifacts(rec.db, fx.page.id, fx.meta.id).find(
          (a) => a.id === res.artifactId,
        )!;
        expect(demoted.status).toBe('REVIEW_REQUIRED');
        expect(demoted.acceptedAt).toBeNull();
        expect(getCleanupJob(rec.db, res.jobId, fx.meta.id)!.status).toBe('REVIEW_REQUIRED');
        expect(getLiveAcceptedArtifacts(rec.db, fx.page.id, 'repair')).toEqual([]); // صفر حيّ للدور

        // الإعادة تعيد الحياة — على المقبض نفسه بعد الفتح
        const redo = runCleanupRedo(rec.db, fx.meta.dirPath, fx.page.id);
        expect(redo.ok).toBe(true);
        if (!redo.ok) throw new Error(redo.refusal.code);
        expect(redo.kind).toBe('cleanup:redo-accept');
        expect(redo.artifactId).toBe(res.artifactId);
        expect(redo.undoDepth).toBe(1); // عاد للكومة
        expect(redo.redoDepth).toBe(0);
        expect(redo.workingImage).not.toBeNull();
        expect(redo.workingImage!.mergedArtifacts).toBe(1); // حيّ وحيد مدموج
        const revived = listCleanupArtifacts(rec.db, fx.page.id, fx.meta.id).find(
          (a) => a.id === res.artifactId,
        )!;
        expect(revived.status).toBe('ACCEPTED');
        expect(revived.acceptedAt).not.toBeNull();
        expect(getCleanupJob(rec.db, res.jobId, fx.meta.id)!.status).toBe('ACCEPTED');
        expect(getLiveAcceptedArtifacts(rec.db, fx.page.id, 'repair').map((a) => a.id)).toEqual([res.artifactId]);

        // السجل بعد الدورة: بذرة تشغيل + قبول + تراجع + إعادة — بالترتيب
        expect(historyRows(rec.db, fx.page.id).map((r) => r.kind)).toEqual([
          'cleanup:manual-repair',
          'cleanup:accept',
          'cleanup:undo-accept',
          'cleanup:redo-accept',
        ]);
        expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      } finally {
        rec.db.close();
      }
    } finally {
      safeClose(fx.db);
    }
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) الملفات على القرص تطابق صفوف القاعدة بعد إعادة الفتح
  // ─────────────────────────────────────────────────────────────────────
  it('artifacts-files-survive-reopen: مرشّح المصنوع وملف المقبول وأصل القناع ورقعة الإصلاح على القرص تطابق صفوف القاعدة بعد إعادة الفتح (بصمات sha256)', async () => {
    const fx = await makeCrashFixture();
    try {
      // أصل قناع عبر باب المتجر (مستند 'clean' — لا يتدخل في تشغيل الإصلاح:
      // حماية الإصلاح تقرأ مستندات 'protect' حصراً)
      const doc = insertMaskDocument(fx.db, {
        pageId: fx.page.id,
        regionId: null,
        kind: 'clean',
        imageHash: fx.page.hash,
        width: W,
        height: H,
      });
      const ver = insertMaskVersion(fx.db, fx.meta.dirPath, {
        documentId: doc.id,
        version: 1,
        png: await fabricatePagePng(),
        width: W,
        height: H,
        sourceImageHash: fx.page.hash,
        sourceWidth: W,
        sourceHeight: H,
        strokes: [{ tool: 'rect', box: { ...REGION_BOX } }],
        paintedPx: REGION_BOX.w * REGION_BOX.h,
        author: 'user',
      });
      expect(ver.assetId).not.toBeNull();
      expect(existsSync(join(fx.meta.dirPath, 'assets', 'masks', doc.id, 'v1.png'))).toBe(true);

      // تشغيل إصلاح برقعة patch-replacement — يكتب أصل الرقعة أولاً (كتابة-مرة)
      const patchPng = await encodeImagePng({ width: 4, height: 4, rgba: solidRgba(4, 4, [10, 200, 30]) });
      const patchOp: RepairOpEnvelope = {
        v: 1,
        tool: 'patch-replacement',
        params: { patches: [{ patchAssetId: 'patch-a', left: 4, top: 4 }] }, // داخل bbox المنطقة
      };
      const res = await runRepair(fx, fx.db, [patchOp], [{ patchAssetId: 'patch-a', png: patchPng }]);
      expect(res.status).toBe('REVIEW_REQUIRED');
      const patchFile = join(fx.meta.dirPath, 'assets', 'repair', res.jobId, 'patch-a.png');
      expect(existsSync(patchFile)).toBe(true);
      expect(sha256File(patchFile)).toBe(sha256Bytes(patchPng)); // بايتات الرقعة كما مُرّرت

      // القبول عبر الباب الأمامي — الرقعة داخل نطاق اللقطة فبوابات التركيب تمر
      const out = acceptViaFrontDoor(fx, fx.db, res.artifactId);
      expect(out.artifactStatus).toBe('ACCEPTED');

      const art = listCleanupArtifacts(fx.db, fx.page.id, fx.meta.id).find(
        (a) => a.id === res.artifactId,
      )!;
      const artJson = JSON.stringify(art);
      const maskAssetsBefore = fx.db
        .prepare(
          `SELECT id, page_id, file_path, sha256, width, height, mime, bytes FROM mask_assets WHERE page_id = ?`,
        )
        .all(fx.page.id) as Array<Record<string, unknown>>;
      const maskJson = JSON.stringify(maskAssetsBefore);
      expect(maskAssetsBefore.length).toBeGreaterThan(0); // الفحص على صفوف فعلية
      const candidateSha = sha256File(join(fx.meta.dirPath, art.filePath));
      fx.db.close();

      const rec = fx.ctx.projects.openProject(fx.meta.id);
      try {
        const art2 = listCleanupArtifacts(rec.db, fx.page.id, fx.meta.id).find(
          (a) => a.id === res.artifactId,
        )!;
        expect(JSON.stringify(art2)).toBe(artJson); // الصف حرفي بعد الفتح
        // مسار POSIX نسبي تحت المشروع (قانون الاحتواء) — النمط المتجرية الموثق
        expect(art2.filePath).toBe(`assets/cleanup/candidates/${res.jobId}/${fx.page.id}.png`);
        // المرشّح على القرص يطابق بصمة الصف بعد الفتح
        expect(sha256File(join(fx.meta.dirPath, art2.filePath))).toBe(art2.sha256);
        expect(sha256File(join(fx.meta.dirPath, art2.filePath))).toBe(candidateSha);
        // المقبول: المسار المتجرية وبايتاته = المرشّح وبصمة الصف
        const acceptedFile = join(fx.meta.dirPath, 'assets/cleanup/accepted', fx.page.id, `${art2.id}.png`);
        expect(existsSync(acceptedFile)).toBe(true);
        expect(sha256File(acceptedFile)).toBe(art2.sha256);
        expect(readFileSync(acceptedFile).equals(readFileSync(join(fx.meta.dirPath, art2.filePath)))).toBe(true);
        // أصول الأقنعة: الصفوف حرفية وكل ملف يطابق بصمة صفه
        const maskAssetsAfter = rec.db
          .prepare(
            `SELECT id, page_id, file_path, sha256, width, height, mime, bytes FROM mask_assets WHERE page_id = ?`,
          )
          .all(fx.page.id) as Array<Record<string, unknown>>;
        expect(JSON.stringify(maskAssetsAfter)).toBe(maskJson);
        for (const row of maskAssetsAfter) {
          expect(sha256File(join(fx.meta.dirPath, String(row.file_path)))).toBe(String(row.sha256));
        }
        expect(existsSync(join(fx.meta.dirPath, 'assets', 'masks', doc.id, 'v1.png'))).toBe(true);
        // رقعة الإصلاح باقية ببايتاتها (أصل كتابة-مرة بلا صف قاعدة — الملف هو العقد)
        expect(existsSync(patchFile)).toBe(true);
        expect(sha256File(patchFile)).toBe(sha256Bytes(patchPng));
        // الأصل لم يُمسّ
        expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      } finally {
        rec.db.close();
      }
    } finally {
      safeClose(fx.db);
    }
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) صدق الفشل: مهمة FAILED تبقى فاشلة عبر إعادة الفتح
  // ─────────────────────────────────────────────────────────────────────
  it('failed-jobs-persist-honestly: مهمة FAILED حقيقية (تدوير pages.hash ⇒ ANCHOR_STALE) تبقى فاشلة بنص الخطأ نفسه وصفر مصنوعات عبر إعادة الفتح', async () => {
    const fx = await makeCrashFixture();
    try {
      const realHash = fx.page.hash;
      // تدوير المرساة: بصمة الصفحة ≠ بصمة الملف — المحرك يفشل مصنَّفاً بعد
      // إنشاء المهمة (تحرير SQL موثق — العقد هو القاعدة، وstore-path (4) ثبّت
      // التصنيف؛ تركيزنا هنا استمرارية الفشل عبر إعادة الفتح)
      fx.db.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run('f'.repeat(64), fx.page.id);
      const res = await runRepair(fx, fx.db);
      expect(res.status).toBe('FAILED');
      expect(res.artifactId).toBe('');
      expect(res.opsApplied).toBe(0);
      const job = getCleanupJob(fx.db, res.jobId, fx.meta.id)!;
      expect(job.status).toBe('FAILED');
      expect(job.error).toBe(`ANCHOR_STALE:${fx.page.id}`);
      expect(listCleanupArtifacts(fx.db, fx.page.id, fx.meta.id)).toEqual([]); // صفر مصنوعات
      expect(historyRows(fx.db, fx.page.id)).toEqual([]); // لا بذرة لمهمة فاشلة
      expect(existsSync(join(fx.meta.dirPath, 'assets', 'cleanup', 'candidates', res.jobId))).toBe(false);
      // إعادة المرساة إلى صدقها (الملف هو الحكم) — قبل الإغلاق
      fx.db.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(realHash, fx.page.id);
      const jobJson = JSON.stringify(job);

      fx.db.close();
      const rec = fx.ctx.projects.openProject(fx.meta.id);
      try {
        const jobRe = getCleanupJob(rec.db, res.jobId, fx.meta.id)!;
        expect(JSON.stringify(jobRe)).toBe(jobJson); // حرفي — لا «إصلاح» صامت للفشل
        expect(jobRe.status).toBe('FAILED');
        expect(jobRe.error).toBe(`ANCHOR_STALE:${fx.page.id}`);
        expect(jobRe.endedAt).not.toBeNull(); // المحطة ختمت النهاية
        expect(listCleanupArtifacts(rec.db, fx.page.id, fx.meta.id)).toEqual([]); // صفر مصنوعات
        expect(historyRows(rec.db, fx.page.id)).toEqual([]); // ولا بذور
        // المرساة المستعادة: بصمة الصف = بصمة الملف الحي
        const row = rec.db.prepare(`SELECT hash FROM pages WHERE id = ?`).get(fx.page.id) as { hash: string };
        expect(row.hash).toBe(realHash);
        expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      } finally {
        rec.db.close();
      }
    } finally {
      safeClose(fx.db);
    }
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) الاجتياح الأخير: الأصل لم يُمسّ + صفر شبكة — الخناق مسلّح بعدّاده
  // ─────────────────────────────────────────────────────────────────────
  it('originals-and-zero-network: الأصل لم يُمسّ عبر دورة كاملة (تشغيل→قبول→تراجع→إعادة) وصفر نداء شبكي — الخناق مسلّح بعدّاده', async () => {
    const fx = await makeCrashFixture();
    try {
      const res = await runRepair(fx, fx.db);
      expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      acceptViaFrontDoor(fx, fx.db, res.artifactId);
      expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      const undo = runCleanupUndo(fx.db, fx.meta.dirPath, fx.page.id);
      expect(undo.ok).toBe(true);
      expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      const redo = runCleanupRedo(fx.db, fx.meta.dirPath, fx.page.id);
      expect(redo.ok).toBe(true);
      expect(sha256File(fx.page.originalPath)).toBe(fx.originalSha);
      // المقبول حيّ وحيد لدوره بعد الإعادة
      expect(getLiveAcceptedArtifacts(fx.db, fx.page.id, 'repair').map((a) => a.id)).toEqual([res.artifactId]);
      // الخناق: صفر نداءات شبكية عبر البطارية كلها — ومسلّح بعد انتهاء كل شيء
      expect(fetchCalls).toBe(0);
      expect(() => globalThis.fetch('https://never.example/zenith')).toThrow(/ZERO-NETWORK/);
    } finally {
      safeClose(fx.db);
    }
  }, 60000);
});
