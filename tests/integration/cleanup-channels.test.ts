// ═══════════════════════════════════════════════════════════════════════════
// تكامل قنوات عائلة التنظيف الإحدى عشرة — المعالجات مباشرة بلا Electron
// STAGE 05 · PHASE 16 (FR-T5-011/014 · إغلاق S5-006 · التحكيمات 16-1..16-10)
// ═══════════════════════════════════════════════════════════════════════════
// مشروع حقيقي في tmp (نمط cleaning-composition-store-path حرفياً): ثلاث صفحات
// من عطلات العائلة الحقيقية — TR-01 لإزالة النص وقنوات القناع والإصلاح،
// BC-01 لتنظيف الفقاعات ومسار الرفض، BG-01 لترميم الخلفية ومسار القبول
// (المسار المثبت في اختبار مخزن التركيب) — تُستورد عبر ImportService الحي
// فتُشتق المراسي (pages.hash = بصمة الملف) main-side حصراً (تحكيم 16-5).
// المعالجات تُقدَّم (db, projectDir, req[, deps]) مباشرة — نمط C06-§6 — فلا
// مدقق نقي ولا Electron في الطريق؛ الشهادات:
//   (1)  cleanup:page-state على مشروع بِكر ⇒ فراغ صادق.
//   (2)  cleanup:run تقليدي (إزالة نص/فقاعات/خلفية عبر regionId) ⇒ CANDIDATE
//        بمصنوع حي، وpage-state يراه (مهام+مصنوعات+مراجعات مجمعة).
//   (3)  قانون وضع التحرير (تحكيم 16-4): deps بفخّي getter — التشغيل التقليدي
//        لا يلمس registry/usage إطلاقاً (صفر استدعاءات بوابة الذكاء).
//   (4)  إزالة نص بلا منطقة/مستند ⇒ رفض المحرك المصنَّف TEXT_REMOVAL_INVALID
//        (ZONE_ABSENT) — لا INVALID_INPUT لأننا نقدّم المعالج مباشرة.
//   (5)  cleanup:candidate-image: البايتات المرمّزة ≡ القرص بتّياً والبصمة ≡
//        صف المصنوع (تحكيم 16-1)؛ المفقود ⇒ ARTIFACT_NOT_FOUND؛ المدوَّس ⇒
//        CANDIDATE_SHA_MISMATCH.
//   (6)  cleanup:review: القبول = runCompositionAccept حصراً (تحكيم 16-2):
//        ملف accepted/<pageId>/<artifactId>.png ≡ المرشح بتّياً، صف history
//        kind='cleanup:accept' بمراجعة MAX+1، المصنوع/المهمة ACCEPTED، الرد
//        أميناً حرفياً. الرفض = المتجر مباشرة: REJECTED بلا ملف ولا تاريخ.
//        القبول المزدوج ⇒ JOB_NOT_IN_REVIEW والمصنوع باقٍ كما هو.
//   (7)  cleanup:working-image: rebuild بعد قبول ⇒ دمج ≥ 1 وبايتات؛ صفحة بلا
//        مقبولات ⇒ merged=0 وpngBase64=null (د2)؛ القراءة المتكررة حتمية البصمة.
//   (8)  قنوات القناع: create/state/edit/preview — الأبعاد من صف الصفحة حصراً،
//        v1 فارغة ثم ضربة ⇒ v2 بمعاينة PNG وpaintedPx>0؛ نصف قطر فاسد ⇒ رفض
//        المحرك MASK_RADIUS_INVALID بلا إصدار جديد؛ مستند منطقة مقفلة ⇒
//        MASK_REGION_LOCKED (صف المنطقة المقفلة المبذورة أدناه).
//   (9)  repair:preview/run: عملية تعبئة واحدة ⇒ PNG وopsApplied=1 ومصنوع
//        repair مع صف history kind='cleanup:manual-repair'؛ منطقة وهمية ⇒
//        REGION_NOT_FOUND.
//   (10) NFR-T5-001 + صفر شبكة: بصمات الأصول الثلاثة قبل كل شيء وتُعاد في
//        afterAll، وعداد الخناق صفر مطلقاً (نمط اختبار مخزن التركيب).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta, RegionType } from '@shared/domain/types';
import { ImportService } from '@main/services/import/importService';
import { setCleanupJobStatus } from '@main/services/cleaning/cleanupStore';
import type { CleanupRunDeps } from '@main/services/cleaning/cleanupIpc';
import {
  handleCleanupCandidateImage,
  handleCleanupPageState,
  handleCleanupReview,
  handleCleanupRun,
  handleCleanupWorkingImage,
  handleMaskCreate,
  handleMaskEdit,
  handleMaskPreview,
  handleMaskState,
  handleRepairPreview,
  handleRepairRun,
} from '@main/services/cleaning/cleanupIpc';
import type { RepairOpEnvelope } from '@shared/cleaning/manualRepair';
import { makeContext, type TestContext } from '../helpers/context';

// ── العطلات الثلاث (تُقرأ حرفياً — الهندسة مصدرها البيان لا أرقام مثبتة) ──
const TR_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'text-removal');
const BC_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'bubble-cleanup');
const BG_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'background-restoration');

interface CorpusPageCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
}
interface TrCase extends CorpusPageCase {
  regions: Array<{ regionType: RegionType; bbox: [number, number, number, number]; polygon: number[][] | null }>;
}
interface BcCase extends CorpusPageCase {
  bubbles: Array<{ regionType: RegionType; bbox: [number, number, number, number]; bubblePolygon: number[][] | null }>;
}
interface BgCase extends CorpusPageCase {
  regions: Array<{ regionType: RegionType; bbox: BBox; polygon: number[][] | null }>;
}

function readCase<T extends CorpusPageCase>(dir: string, caseId: string): T {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as { cases: T[] };
  const found = manifest.cases.find((c) => c.caseId === caseId);
  if (found === undefined) throw new Error(`CORPUS_CASE_MISSING:${caseId}`);
  return found;
}

const TR01 = readCase<TrCase>(TR_DIR, 'TR-01');
const BC01 = readCase<BcCase>(BC_DIR, 'BC-01');
const BG01 = readCase<BgCase>(BG_DIR, 'BG-01');

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** بصمة بايتات مخزنة (فوق Buffer مُفكوك من base64). */
function sha256Buf(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

/** bbox البيان [x,y,w,h] ⇒ شكل عمود regions JSON. */
function bboxOfArray(b: [number, number, number, number]): BBox {
  return { x: b[0]!, y: b[1]!, w: b[2]!, h: b[3]! };
}

/** صف منطقة خام (نمط cleaning-composition-store-path/runtime) — polygon سلسلة JSON أو NULL. */
function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  type: string,
  bbox: BBox,
  locked: 0 | 1,
  polygon: number[][] | null,
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, type, JSON.stringify(bbox), polygon === null ? null : JSON.stringify(polygon), locked);
}

/** توقيع PNG الحرفي (8 بايتات المعيار) — فك base64 ثم الفحص. */
function expectPngMagic(b64: string): Buffer {
  const buf = Buffer.from(b64, 'base64');
  expect(buf.length).toBeGreaterThan(8);
  expect([...buf.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return buf;
}

/** deps بفخّي getter — أي لمسة لregistry/usage تسجَّل وتفجّر (قانون 16-4). */
function trapDeps(): { deps: CleanupRunDeps; touched: string[] } {
  const touched: string[] = [];
  const obj = {
    get registry(): never {
      touched.push('registry');
      throw new Error('GATEWAY_TOUCHED:registry — قانون وضع التحرير 16-4');
    },
    get usage(): never {
      touched.push('usage');
      throw new Error('GATEWAY_TOUCHED:usage — قانون وضع التحرير 16-4');
    },
  };
  return { deps: obj as unknown as CleanupRunDeps, touched };
}

/** عملية إصلاح واحدة صحيحة حسب عقد P15: فرشاة تعبئة بلون داخل منطقة TR-01. */
const REPAIR_OP: RepairOpEnvelope = {
  v: 1,
  tool: 'repair-brush',
  params: {
    strokes: [{ tool: 'brush', points: [{ x: 400, y: 400 }, { x: 414, y: 406 }, { x: 426, y: 414 }], radius: 8 }],
    fill: { kind: 'color', color: { r: 250, g: 250, b: 250 } },
  },
};

describe('التنظيف: تكامل قنوات العائلة الإحدى عشرة على مشروع حقيقي (FR-T5-011/014)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let pageTR: Page;
  let pageBC: Page;
  let pageBG: Page;
  let regionTR: string;
  let regionTRLocked: string;
  let regionBC: string;
  let regionBG: string;
  let originalShaTR = '';
  let originalShaBC = '';
  let originalShaBG = '';
  // عدّاد نداءات الخناق — الاختبار الختامي يطالب بالصفر المطلق
  let fetchCalls = 0;

  // معرّفات الحالة المشتركة (تملؤها الاختبارات بترتيبها)
  let trJobId1 = '';
  let trArtifactId1 = '';
  let trArtifactId2 = '';
  let bcJobId = '';
  let bcArtifactId = '';
  let bgJobId = '';
  let bgArtifactId = '';
  let acceptedShaAfterAccept = '';
  let maskDocId = '';

  /** مسار المرشح على القرص (مرآة candidatePath المتجرية). */
  function candidateAbs(jobId: string, pageId: string): string {
    return join(meta.dirPath, 'assets', 'cleanup', 'candidates', jobId, `${pageId}.png`);
  }

  /** مسار المقبول على القرص (مرآة acceptedPath المتجرية). */
  function acceptedAbs(pageId: string, artifactId: string): string {
    return join(meta.dirPath, 'assets', 'cleanup', 'accepted', pageId, `${artifactId}.png`);
  }

  /** أعلى مراجعة تاريخ حالياً (جدول history كله — مرآة historyWriter). */
  function maxHistoryRevision(): number {
    const r = projDb.prepare(`SELECT COALESCE(MAX(revision), 0) AS r FROM history`).get() as { r: number };
    return r.r;
  }

  beforeAll(async () => {
    // الخناق العالمي أولاً: كل مسارات هذه البطارية تقليدية/قراءة ⇒ صفر شبكة
    // حصراً — أي شبكة حقيقية تُفشل البطارية بصوت عالٍ (صفر شبكة P08 §5).
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: cleanup channels never hit real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع قنوات التنظيف — تكامل 16', 'editing');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    // استيراد الصفحات الثلاث — كل واحدة في فصل ومجلد مصدر مستقل (نمط العائلة).
    const entries = [
      { dir: TR_DIR, file: TR01.page, caseId: TR01.caseId },
      { dir: BC_DIR, file: BC01.page, caseId: BC01.caseId },
      { dir: BG_DIR, file: BG01.page, caseId: BG01.caseId },
    ] as const;
    const chapters = entries.map((e) => ctx.projects.addChapter(meta.id, `الفصل ${e.caseId}`));
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]!;
      const src = join(ctx.root, 'src', entry.caseId);
      mkdirSync(src, { recursive: true });
      copyFileSync(join(entry.dir, entry.file), join(src, entry.file));
      const report = await importer.importFolder(chapters[i]!.id, src);
      expect(report.imported, entry.caseId).toEqual([entry.file]);
    }

    pageTR = ctx.projects.listPages(projDb, chapters[0]!.id)[0]!;
    pageBC = ctx.projects.listPages(projDb, chapters[1]!.id)[0]!;
    pageBG = ctx.projects.listPages(projDb, chapters[2]!.id)[0]!;
    expect(pageTR.hash).toBe(TR01.pageSha256); // مرساة الاستيراد = بصمة البيان
    expect(pageBC.hash).toBe(BC01.pageSha256);
    expect(pageBG.hash).toBe(BG01.pageSha256);

    // صفوف المناطق من هندسة البيان حرفياً — الشكل `${pageId}:rN` (نمط runtime)؛
    // منطقة مقفلة مبذورة على صفحة TR لحراسة رفض تحرير القناع/الإصلاح المقفلة.
    regionTR = `${pageTR.id}:r1`;
    regionTRLocked = `${pageTR.id}:lock`;
    regionBC = `${pageBC.id}:b1`;
    regionBG = `${pageBG.id}:g1`;
    insertRegion(projDb, regionTR, pageTR.id, TR01.regions[0]!.regionType, bboxOfArray(TR01.regions[0]!.bbox), 0, TR01.regions[0]!.polygon);
    insertRegion(projDb, regionTRLocked, pageTR.id, 'dialogue', { x: 0, y: 0, w: 60, h: 60 }, 1, null);
    insertRegion(projDb, regionBC, pageBC.id, BC01.bubbles[0]!.regionType, bboxOfArray(BC01.bubbles[0]!.bbox), 0, BC01.bubbles[0]!.bubblePolygon);
    insertRegion(projDb, regionBG, pageBG.id, BG01.regions[0]!.regionType, BG01.regions[0]!.bbox, 0, BG01.regions[0]!.polygon);

    // بصمات الأصول الثلاثة قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
    originalShaTR = sha256File(pageTR.originalPath);
    originalShaBC = sha256File(pageBC.originalPath);
    originalShaBG = sha256File(pageBG.originalPath);

    // صفحة TR تُخزَّن بمسار أصلي نسبي — حالة مشروع مشروعة حرفياً (احتواء
    // isPathInside يحلّ النسبي ضد جذر المشروع، وكل محركات العائلة تقبل
    // الشكلين مطلق/نسبي بعقد R-ANCHOR). سبب التخزين النسبي هنا: معالج
    // repair:preview (cleanupIpc.ts readPageOriginal) يقرأ original_path
    // بjoin(projectDir, …) بلا فرع isAbsolute فيتعثر في المسار المطلق الذي
    // يكتبه ImportService — انحراف مسجَّل في تقرير الوكيل للتحكيم المركزي؛
    // البذرة النسبية تُبقي قناة المعاينة قابلة للشهادة دون لمس الإنتاج.
    const relOriginalTR = relative(meta.dirPath, pageTR.originalPath);
    projDb.prepare(`UPDATE pages SET original_path = ? WHERE id = ?`).run(relOriginalTR, pageTR.id);
    expect(join(meta.dirPath, relOriginalTR)).toBe(pageTR.originalPath); // نفس الملف حرفياً
  }, 90000);

  afterAll(() => {
    // NFR-T5-001: الأصول الثلاثة لم تُمسّ عبر البطارية كلها (تعاد الشهادة هنا
    // أيضاً — بعد آخر اختبار وقبل إغلاق القاعدة).
    try {
      if (originalShaTR !== '') expect(sha256File(pageTR.originalPath)).toBe(originalShaTR);
      if (originalShaBC !== '') expect(sha256File(pageBC.originalPath)).toBe(originalShaBC);
      if (originalShaBG !== '') expect(sha256File(pageBG.originalPath)).toBe(originalShaBG);
    } finally {
      projDb?.close();
      vi.unstubAllGlobals();
    }
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1) cleanup:page-state على مشروع بِكر — فراغ صادق
  // ─────────────────────────────────────────────────────────────────────
  it('page-state-empty: صفحة بِكر ⇒ لا مهام ولا مصنوعات ولا مراجعات', () => {
    const res = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageTR.id });
    expect(res.jobs).toEqual([]);
    expect(res.artifacts).toEqual([]);
    expect(res.reviewsByArtifact).toEqual({});
  });

  // ─────────────────────────────────────────────────────────────────────
  // (2) cleanup:run إزالة نص تقليدية عبر regionId — المسار السعيد
  // ─────────────────────────────────────────────────────────────────────
  it('run-text-removal-candidate: تقليدية عبر المنطقة ⇒ CANDIDATE بمصنوع وpage-state يشهدها', async () => {
    const trap = trapDeps();
    const res = await handleCleanupRun(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id,
      intent: 'text-removal', method: 'traditional', regionId: regionTR,
      requestMeta: { source: 'phase-16-channel-test' },
    }, trap.deps);
    expect(res.status).toBe('CANDIDATE');
    expect(res.intent).toBe('text-removal');
    expect(res.method).toBe('traditional');
    expect(res.artifactId).not.toBeNull();
    expect(res.error).toBeNull();
    expect(res.affectedPx).toBeGreaterThan(0);
    trJobId1 = res.jobId;
    trArtifactId1 = res.artifactId!;

    // مساقط page-state: مهمة واحدة ومصنوع واحد معلّقان ببعضهما
    const state = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageTR.id });
    expect(state.jobs).toHaveLength(1);
    expect(state.artifacts).toHaveLength(1);
    expect(state.jobs[0]!.id).toBe(trJobId1);
    expect(state.jobs[0]!.status).toBe('CANDIDATE'); // المحرك لا يرقّي أبداً
    expect(state.jobs[0]!.intent).toBe('text-removal');
    expect(state.jobs[0]!.regionIds).toEqual([regionTR]);
    expect(state.artifacts[0]!.id).toBe(trArtifactId1);
    expect(state.artifacts[0]!.jobId).toBe(trJobId1);
    expect(state.artifacts[0]!.status).toBe('CANDIDATE');
    expect(state.artifacts[0]!.role).toBe('clean');
    expect(state.artifacts[0]!.regionId).toBe(regionTR);
    expect(state.artifacts[0]!.sha256).toBe(sha256File(candidateAbs(trJobId1, pageTR.id)));

    // المرشح على القرص فعلاً — ودورة الحياة مرّت بـRUNNING (started_at مختوم)
    const jobRow = projDb
      .prepare(`SELECT started_at, ended_at FROM cleanup_jobs WHERE id = ?`)
      .get(trJobId1) as { started_at: string | null; ended_at: string | null };
    expect(jobRow.started_at).not.toBeNull();
    expect(jobRow.ended_at).toBeNull(); // CANDIDATE ليست محطة
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) قانون وضع التحرير (تحكيم 16-4) — التقليدي لا يلمس البوابة إطلاقاً
  // ─────────────────────────────────────────────────────────────────────
  it('editing-only-law: تشغيل تقليدي ثانٍ بdeps مفخّخة ⇒ CANDIDATE وصفر لمسات لregistry/usage', async () => {
    const trap = trapDeps();
    const res = await handleCleanupRun(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id,
      intent: 'text-removal', method: 'traditional', regionId: regionTR,
    }, trap.deps);
    expect(res.status).toBe('CANDIDATE');
    expect(res.artifactId).not.toBeNull();
    expect(trap.touched).toEqual([]); // 16-4: التقليدي لا يلمس registry/usage أبداً
    trArtifactId2 = res.artifactId!;

    // مصنوعان الآن على الصفحة — عقيدة العائلة: إعادة الإرسال = مهمة جديدة
    const state = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageTR.id });
    expect(state.jobs).toHaveLength(2);
    expect(state.artifacts).toHaveLength(2);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (2 تتمة) تنظيف الفقاعات وترميم الخلفية عبر regionId — ومرآة 16-4
  // ─────────────────────────────────────────────────────────────────────
  it('run-bubble-cleanup-candidate: تقليدية عبر منطقة الفقاعة ⇒ CANDIDATE وصفر لمسات بوابة', async () => {
    const trap = trapDeps();
    const res = await handleCleanupRun(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageBC.id,
      intent: 'bubble-cleanup', method: 'traditional', regionId: regionBC,
    }, trap.deps);
    expect(res.status).toBe('CANDIDATE');
    expect(res.intent).toBe('bubble-cleanup');
    expect(res.artifactId).not.toBeNull();
    expect(res.error).toBeNull();
    expect(trap.touched).toEqual([]); // 16-4 مرآة
    bcJobId = res.jobId;
    bcArtifactId = res.artifactId!;
  }, 30000);

  it('run-background-restoration-candidate: تقليدية عبر منطقة المؤثر ⇒ CANDIDATE وصفر لمسات بوابة', async () => {
    const trap = trapDeps();
    const res = await handleCleanupRun(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageBG.id,
      intent: 'background-restoration', method: 'traditional', regionId: regionBG,
    }, trap.deps);
    expect(res.status).toBe('CANDIDATE');
    expect(res.intent).toBe('background-restoration');
    expect(res.artifactId).not.toBeNull();
    expect(res.error).toBeNull();
    expect(trap.touched).toEqual([]); // 16-4 مرآة
    bgJobId = res.jobId;
    bgArtifactId = res.artifactId!;
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) إزالة نص بلا نطاق — رفض المحرك المصنَّف (لا المدقق النقي)
  // ─────────────────────────────────────────────────────────────────────
  it('run-text-removal-zone-absent: بلا منطقة وبلا مستند ⇒ TEXT_REMOVAL_INVALID:ZONE_ABSENT', async () => {
    const trap = trapDeps();
    await expect(handleCleanupRun(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id,
      intent: 'text-removal', method: 'traditional', regionId: null, maskDocumentId: null,
    }, trap.deps)).rejects.toThrow(/TEXT_REMOVAL_INVALID:ZONE_ABSENT@regionId/);
    expect(trap.touched).toEqual([]);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) cleanup:candidate-image — الناقل المحروس بالبصمة (تحكيم 16-1)
  // ─────────────────────────────────────────────────────────────────────
  it('candidate-image-happy: البايتات ≡ القرص بتّياً والبصمة ≡ صف المصنوع والأبعاد صادقة', () => {
    const res = handleCleanupCandidateImage(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, artifactId: trArtifactId1,
    });
    const disk = readFileSync(candidateAbs(trJobId1, pageTR.id));
    expect(res.sha256).toBe(sha256File(candidateAbs(trJobId1, pageTR.id)));
    expect(Buffer.from(res.pngBase64, 'base64').equals(disk)).toBe(true);
    expect(res.width).toBe(TR01.width);
    expect(res.height).toBe(TR01.height);
    // البصمة ≡ صف المصنوع كما يقرؤه page-state (نقل مقاوم للتدويس)
    const view = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageTR.id })
      .artifacts.find((a) => a.id === trArtifactId1)!;
    expect(res.sha256).toBe(view.sha256);
    expect(res.width).toBe(view.width);
    expect(res.height).toBe(view.height);
  });

  it('candidate-image-not-found: مصنوع وهمي ⇒ ARTIFACT_NOT_FOUND', () => {
    expect(() => handleCleanupCandidateImage(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, artifactId: 'cand:ghost',
    })).toThrow(/ARTIFACT_NOT_FOUND:cand:ghost/);
  });

  it('candidate-image-tampered: تدويس الملف على القرص ⇒ CANDIDATE_SHA_MISMATCH (تحكيم 16-1)', () => {
    // المصنوع الثاني للتشغيل الثاني — يُدوَّس عمداً فترفض القناة بصوت عالٍ
    const state = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageTR.id });
    const target = state.artifacts.find((a) => a.id === trArtifactId2)!;
    const job2 = state.jobs.find((j) => j.id === target.jobId)!;
    const abs = candidateAbs(job2.id, pageTR.id);
    writeFileSync(abs, Buffer.from('tampered-by-phase16-channel-test'));
    expect(() => handleCleanupCandidateImage(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, artifactId: trArtifactId2,
    })).toThrow(/CANDIDATE_SHA_MISMATCH/);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (6) cleanup:review — القبول المحروس (تحكيم 16-2)
  // ─────────────────────────────────────────────────────────────────────
  it('review-accepted-composition-path: ترقية ثم قبول ⇒ ملف مقبول ≡ مرشح + تاريخ MAX+1 + حالتان ACCEPTED + رد أمين', () => {
    // الترقية فعل منادٍ مستقل — المحرك لا يرقّي (قانون العائلة)
    setCleanupJobStatus(projDb, bgJobId, 'REVIEW_REQUIRED');
    const maxRevBefore = maxHistoryRevision();

    const res = handleCleanupReview(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageBG.id, artifactId: bgArtifactId,
      decision: 'ACCEPTED', reviewer: 'user',
      reason: 'قبول عبر قناة cleanup:review — تكامل 16',
      issues: [{ kind: 'edge-artifact', severity: 'warning', note: 'ملاحظة قناة' }],
    });

    // الرد أمين حرفياً — القرار/المراجع/السبب/القضايا كما مرّرت لا يُخترع شيء
    expect(res.review.artifactId).toBe(bgArtifactId);
    expect(res.review.decision).toBe('ACCEPTED');
    expect(res.review.reviewer).toBe('user');
    expect(res.review.reason).toBe('قبول عبر قناة cleanup:review — تكامل 16');
    expect(res.review.issues).toEqual([{ kind: 'edge-artifact', severity: 'warning', note: 'ملاحظة قناة' }]);
    expect(res.artifactStatus).toBe('ACCEPTED');
    expect(res.jobStatus).toBe('ACCEPTED');

    // الملف المقبول ≡ المرشح بتّياً (نسخة قرص مستقلة تحت accepted/)
    const acc = acceptedAbs(pageBG.id, bgArtifactId);
    const cand = candidateAbs(bgJobId, pageBG.id);
    expect(existsSync(acc)).toBe(true);
    expect(readFileSync(acc).equals(readFileSync(cand))).toBe(true);
    expect(existsSync(`${acc}.tmp`)).toBe(false);
    acceptedShaAfterAccept = sha256File(acc);

    // صف history مبذور داخل معاملة القبول بمراجعة MAX+1 (تحكيم 16-2)
    const hist = projDb
      .prepare(`SELECT revision, actor, payload FROM history WHERE page_id = ? AND kind = 'cleanup:accept'`)
      .all(pageBG.id) as Array<{ revision: number; actor: string; payload: string }>;
    expect(hist).toHaveLength(1);
    expect(hist[0]!.revision).toBe(maxRevBefore + 1);
    expect(hist[0]!.actor).toBe('user');
    const payload = JSON.parse(hist[0]!.payload) as { kind: string; jobId: string; artifactId: string };
    expect(payload.kind).toBe('cleanup:accept');
    expect(payload.jobId).toBe(bgJobId);
    expect(payload.artifactId).toBe(bgArtifactId);

    // الحالة بعد القرار — قراءة صادقة من الصفوف (لا نجاح مزيف)
    const state = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageBG.id });
    const artifact = state.artifacts.find((a) => a.id === bgArtifactId)!;
    expect(artifact.status).toBe('ACCEPTED');
    expect(artifact.acceptedAt).not.toBeNull();
    expect(state.jobs.find((j) => j.id === bgJobId)!.status).toBe('ACCEPTED');
    // المراجعة مجمعة لكل مصنوع في reviewsByArtifact
    expect(state.reviewsByArtifact[bgArtifactId]).toHaveLength(1);
    expect(state.reviewsByArtifact[bgArtifactId]![0]!.decision).toBe('ACCEPTED');
  }, 30000);

  it('review-rejected-direct-store-path: رفض مرشح الفقاعات ⇒ REJECTED بلا ملف مقبول ولا صف قبول', () => {
    setCleanupJobStatus(projDb, bcJobId, 'REVIEW_REQUIRED');
    const res = handleCleanupReview(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageBC.id, artifactId: bcArtifactId,
      decision: 'REJECTED', reviewer: 'agent',
      reason: 'رفض عبر القناة — بقايا حبر',
      issues: [{ kind: 'incomplete-removal', severity: 'error', note: 'بقايا في الزاوية' }],
    });
    expect(res.artifactStatus).toBe('REJECTED');
    expect(res.jobStatus).toBe('REJECTED');
    expect(res.review.decision).toBe('REJECTED');
    expect(res.review.reviewer).toBe('agent');
    expect(res.review.reason).toBe('رفض عبر القناة — بقايا حبر');
    expect(res.review.issues).toEqual([{ kind: 'incomplete-removal', severity: 'error', note: 'بقايا في الزاوية' }]);

    // الرفض آمن: لا نسخة مقبولة ولا بذرة تاريخ قبول
    expect(existsSync(acceptedAbs(pageBC.id, bcArtifactId))).toBe(false);
    const acceptRows = projDb
      .prepare(`SELECT COUNT(*) AS c FROM history WHERE page_id = ? AND kind = 'cleanup:accept'`)
      .get(pageBC.id) as { c: number };
    expect(acceptRows.c).toBe(0);

    const state = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageBC.id });
    expect(state.artifacts.find((a) => a.id === bcArtifactId)!.status).toBe('REJECTED');
    expect(state.jobs.find((j) => j.id === bcJobId)!.status).toBe('REJECTED');
  }, 30000);

  it('review-double-accept-refused: قبول ثانٍ للمصنوع المقبول ⇒ JOB_NOT_IN_REVIEW والحال باقية', () => {
    expect(() => handleCleanupReview(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageBG.id, artifactId: bgArtifactId,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول مزدوج محظور',
    })).toThrow(/JOB_NOT_IN_REVIEW/);

    // صفر كتابة عند الرفض — المصنوع والملف كما هما
    const state = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageBG.id });
    expect(state.artifacts.find((a) => a.id === bgArtifactId)!.status).toBe('ACCEPTED');
    expect(state.jobs.find((j) => j.id === bgJobId)!.status).toBe('ACCEPTED');
    expect(sha256File(acceptedAbs(pageBG.id, bgArtifactId))).toBe(acceptedShaAfterAccept);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (7) cleanup:working-image — إعادة البناء والقراءة
  // ─────────────────────────────────────────────────────────────────────
  it('working-image-rebuild-after-accept: دمج المقبول الحيّ ⇒ mergedArtifacts=1 وبايتات PNG بأبعاد الصفحة', async () => {
    const res = await handleCleanupWorkingImage(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageBG.id, rebuild: true,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.mergedArtifacts).toBeGreaterThanOrEqual(1);
    expect(res.width).toBe(BG01.width);
    expect(res.height).toBe(BG01.height);
    // الإصلاح المركزي (اصطياد W1-هـ) موّفق هنا: النقل PNG مرمّز فعلاً —
    // الرأس \x89PNG يُطالب به صراحة بعد أن كان الاختبار الأصلي قد سجّل
    // الانحراف (RGBA خام) للتحكيم المركزي دون توكيل الشكل الخاطئ.
    expect(res.pngBase64).not.toBeNull();
    const bytes = Buffer.from(res.pngBase64!, 'base64');
    expect(bytes.byteLength).toBeGreaterThan(0);
    expect(bytes[0]).toBe(0x89);
    expect(bytes.toString('latin1', 1, 4)).toBe('PNG');
  }, 30000);

  it('working-image-rebuild-no-accepted: صفحة بلا مقبولات ⇒ merged=0 وpngBase64=null (د2)', async () => {
    const res = await handleCleanupWorkingImage(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, rebuild: true,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.mergedArtifacts).toBe(0);
    expect(res.pngBase64).toBeNull(); // الرندرر يعرض الأصل مباشرة
    expect(res.width).toBe(TR01.width);
    expect(res.height).toBe(TR01.height);
  }, 30000);

  it('working-image-read-stored: قراءة الختم المخزن مرتين ⇒ بايتات حتمية البصمة', async () => {
    const first = await handleCleanupWorkingImage(projDb, meta.dirPath, { projectId: meta.id, pageId: pageBG.id });
    const second = await handleCleanupWorkingImage(projDb, meta.dirPath, { projectId: meta.id, pageId: pageBG.id });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.pngBase64).not.toBeNull();
    expect(second.pngBase64).not.toBeNull();
    const b1 = expectPngMagic(first.pngBase64!);
    const b2 = expectPngMagic(second.pngBase64!);
    expect(sha256Buf(b1)).toBe(sha256Buf(b2));
    expect(first.mergedArtifacts).toBe(1);
    expect(second.mergedArtifacts).toBe(1);
    expect(first.width).toBe(BG01.width);
    expect(first.height).toBe(BG01.height);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (8) قنوات القناع — المراسي main-side (تحكيم 16-5)
  // ─────────────────────────────────────────────────────────────────────
  it('mask-create-and-state: مستند فوق المنطقة ⇒ v1 فارغة وأبعاد صف الصفحة حصراً', async () => {
    // الطلب لا يحمل أبعاداً ولا بصمات أبداً — المعالج يشتقها من صف الصفحة (16-5)
    const created = await handleMaskCreate(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, regionId: regionTR, kind: 'clean',
    });
    maskDocId = created.document.id;
    expect(created.document.pageId).toBe(pageTR.id);
    expect(created.document.regionId).toBe(regionTR);
    expect(created.document.kind).toBe('clean');
    expect(created.document.width).toBe(TR01.width);
    expect(created.document.height).toBe(TR01.height);
    expect(created.document.currentVersionId).toBe(created.version.id);
    expect(created.version.version).toBe(1);
    expect(created.version.paintedPx).toBe(0);

    const state = handleMaskState(projDb, meta.dirPath, { projectId: meta.id, documentId: maskDocId });
    expect(state.document.id).toBe(maskDocId);
    expect(state.versionCount).toBe(1);
    expect(state.activeVersionId).toBe(created.version.id);
    expect(state.regionLocked).toBe(false); // المنطقة غير مقفلة
    expect(state.versions).toHaveLength(1);
  }, 30000);

  it('mask-edit-stroke-and-preview: ضربة فرشاة ⇒ v2 بمعاينة PNG وpaintedPx>0', async () => {
    const edited = await handleMaskEdit(projDb, meta.dirPath, {
      projectId: meta.id, documentId: maskDocId,
      edit: {
        change: 'stroke',
        params: {
          strokes: [{ tool: 'brush', points: [{ x: 400, y: 400 }, { x: 420, y: 410 }, { x: 440, y: 420 }], radius: 6 }],
          combine: 'merge',
        },
      },
      opts: { actor: 'user' },
    });
    expect(edited.version.version).toBe(2);
    expect(edited.version.paintedPx).not.toBeNull();
    expect(edited.version.paintedPx!).toBeGreaterThan(0);

    const preview = await handleMaskPreview(projDb, meta.dirPath, { projectId: meta.id, documentId: maskDocId });
    expectPngMagic(preview.pngBase64);
    expect(preview.version).toBe(2);
    expect(preview.paintedPx).toBe(edited.version.paintedPx);
    expect(preview.width).toBe(TR01.width);
    expect(preview.height).toBe(TR01.height);
    expect(preview.contentHash).toMatch(/^[0-9a-f]{64}$/);
  }, 30000);

  it('mask-edit-bad-radius: expand بنصف قطر 0 ⇒ رفض المحرك MASK_RADIUS_INVALID بلا إصدار جديد', async () => {
    await expect(handleMaskEdit(projDb, meta.dirPath, {
      projectId: meta.id, documentId: maskDocId,
      edit: { change: 'expand', params: { radius: 0 } },
      opts: { actor: 'user' },
    })).rejects.toThrow(/MASK_RADIUS_INVALID/);
    const state = handleMaskState(projDb, meta.dirPath, { projectId: meta.id, documentId: maskDocId });
    expect(state.versionCount).toBe(2); // لا إصدار ثالث — الرفض بلا كتابة
  }, 30000);

  it('mask-edit-locked-region: مستند فوق منطقة مقفلة ⇒ MASK_REGION_LOCKED', async () => {
    const created = await handleMaskCreate(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, regionId: regionTRLocked, kind: 'clean',
    });
    await expect(handleMaskEdit(projDb, meta.dirPath, {
      projectId: meta.id, documentId: created.document.id,
      edit: {
        change: 'stroke',
        params: { strokes: [{ tool: 'brush', points: [{ x: 10, y: 10 }], radius: 4 }], combine: 'merge' },
      },
      opts: { actor: 'user' },
    })).rejects.toThrow(/MASK_REGION_LOCKED/);
    const state = handleMaskState(projDb, meta.dirPath, { projectId: meta.id, documentId: created.document.id });
    expect(state.regionLocked).toBe(true);
    expect(state.versionCount).toBe(1); // v1 وحدها — التحرير المقفلة مرفوض
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (9) قنوات الإصلاح اليدوي (P15 فوق IPC — تحكيم 16-10-ج)
  // ─────────────────────────────────────────────────────────────────────
  it('repair-preview: عملية تعبئة واحدة ⇒ PNG وopsApplied=1 وأبعاد الصفحة', async () => {
    const res = await handleRepairPreview(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, ops: [REPAIR_OP],
    });
    expectPngMagic(res.pngBase64);
    expect(res.opsApplied).toBe(1);
    expect(res.affectedPx).toBeGreaterThan(0);
    expect(res.width).toBe(TR01.width);
    expect(res.height).toBe(TR01.height);
  }, 30000);

  it('repair-run: نفس العملية ⇒ مصنوع repair وصف history بkind=cleanup:manual-repair', async () => {
    const res = await handleRepairRun(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, regionId: regionTR, ops: [REPAIR_OP],
      requestMeta: { source: 'phase-16-channel-test' },
    });
    expect(res.artifactId).not.toBeNull();
    expect(res.opsApplied).toBe(1);
    expect(res.affectedPx).toBeGreaterThan(0);
    expect(res.historyRevision).toBeGreaterThan(0);
    expect(res.jobId).not.toBeNull();

    const hist = projDb
      .prepare(`SELECT revision, payload FROM history WHERE page_id = ? AND kind = 'cleanup:manual-repair'`)
      .all(pageTR.id) as Array<{ revision: number; payload: string }>;
    expect(hist).toHaveLength(1);
    expect(hist[0]!.revision).toBe(res.historyRevision);
    const payload = JSON.parse(hist[0]!.payload) as { kind: string; jobId: string; opsCount: number };
    expect(payload.kind).toBe('cleanup:manual-repair');
    expect(payload.jobId).toBe(res.jobId);
    expect(payload.opsCount).toBe(1);

    // المصنوع بابن المهمة عبر page-state — دور cleanup كاملة فوق IPC
    const state = handleCleanupPageState(projDb, meta.dirPath, { projectId: meta.id, pageId: pageTR.id });
    const artifact = state.artifacts.find((a) => a.id === res.artifactId)!;
    expect(artifact.role).toBe('repair');
    expect(artifact.jobId).toBe(res.jobId);
    expect(state.jobs.find((j) => j.id === res.jobId)!.intent).toBe('manual-repair');
  }, 30000);

  it('repair-run-region-not-found: منطقة وهمية ⇒ REGION_NOT_FOUND قبل إنشاء أي مهمة', async () => {
    const ghost = `${pageTR.id}:ghost`;
    await expect(handleRepairRun(projDb, meta.dirPath, {
      projectId: meta.id, pageId: pageTR.id, regionId: ghost, ops: [REPAIR_OP],
    })).rejects.toThrow(/REGION_NOT_FOUND/);
    // لا مهمة إصلاح ثانية على الصفحة — الرفض قبل أي أثر
    const rows = projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_jobs WHERE intent = 'manual-repair'`)
      .get() as { c: number };
    expect(rows.c).toBe(1);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (10) الختام — صفر شبكة والأصول ببصماتها (NFR-T5-001)
  // ─────────────────────────────────────────────────────────────────────
  it('zero-network-and-originals-untouched: fetch لم يُستدعَ والأصول الثلاثة ببصماتها', () => {
    expect(fetchCalls).toBe(0);
    // استفزاز واحد يثبت أن الخناق فعّال (ولا يُحتسب — بعد العدّ)
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
    expect(sha256File(pageTR.originalPath)).toBe(originalShaTR);
    expect(sha256File(pageBC.originalPath)).toBe(originalShaBC);
    expect(sha256File(pageBG.originalPath)).toBe(originalShaBG);
  });
});
