// ═══════════════════════════════════════════════════════════════════════════
// مسار مخزن تركيب القبول — دورة حياة كاملة عبر محرك حي ثم runCompositionAccept
// (STAGE 05 · PHASE 13 · FR-T5-009 صف 15). مشروع حقيقي في tmp يستورد ثلاث صفحات
// من عطلة ترميم الخلفية الحقيقية (tests/fixtures/corpus/background-restoration/
// — الهندسة من البيان لا أرقام مثبتة هنا: BG-01 لمسار المنطقة السعيد وإعادة
// التشغيل وسباقي TOCTOU والذرّية، BG-02 بمنطقتيه لتثبيت الإزاحة J8b الموروثة،
// BG-20 لصفحة بِكر تحرس قوانين المرشّحين والحقن) ثم:
//
//  (1) المسار السعيد عبر runBackgroundRestoration الحي (traditional): مهمة →
//      مرشح CANDIDATE → ترقية REVIEW_REQUIRED → runCompositionAccept ⇒ ملف
//      accepted/<pageId>/<artifactId>.png ≡ بايتات candidates/<jobId>/<pageId>.png
//      حرفياً؛ صف المصنوع ACCEPTED بaccepted_at؛ صف المراجعة بقراري وreason
//      وissues كما مرّرتها حرفياً؛ صف history بkind='cleanup:accept' وpayload
//      {kind,jobId,artifactId,report{affectedPx,outsidePx:0,…}} وinverse
//      {kind,jobId,previousAcceptedArtifactId:null}؛ المهمة ACCEPTED؛ الأصل
//      لم يُمسّ (NFR-T5-001) — مع شكل التقرير الكامل وطقم مفاتيحه.
//  (2) قبول ثانٍ عبر محرك حي آخر (منطقتا BG-02) ⇒ supersede عند (page,role):
//      الأول superseded_by=الثاني، مقبول حيّ واحد حصراً، previousAcceptedArtifactId
//      للثاني = الأول (تثبيت J8b الموروث بشفافية — سابقة bubble-cleanup:63:
//      نطاق الإزاحة (الصفحة، الدور) لا يميز المناطق — هذا الاختبار يثبّت
//      السلوك الموثق last-accept-wins ولا يصلحه).
//  (3) إعادة التنفيذ = مهمة جديدة (عقيدة العائلة): بعد القبول، محرك حي جديد ⇒
//      مصنوع جديد في مجلده الخاص قابل للقبول (verifyCompositionCandidate
//      قراءة-فقط تشهد القابلية بلا أي كتابة).
//  (4) TOCTOU القفل بزنادي SQLite حقيقيين (نمط إخوة العائلة :565-603): بذرة
//      AFTER INSERT ON cleanup_jobs تفتح القفل بين قراءة اللقطة وقراءة التنفيذ
//      (اللقطة تشهد قفلاً حقيقياً وقت الإرسال) ثم زند الترقية AFTER UPDATE …
//      REVIEW_REQUIRED يعيد القفل ⇒ runCompositionAccept يرفض REGION_LOCKED
//      والمرشح يبقى CANDIDATEً والمهمة REVIEW_REQUIRED (قابلة للمراجعة) بصفر
//      كتابة — الترقية لم تُستهلك.
//  (5) TOCTOU الهندسة بنفس النمط: زند الترقية ينقل رأس المضلع ⇒
//      REGION_CHANGED_AT_ACCEPT واللقطة (job.request) تشهد الهندسة الأصلية
//      بينما صف المنطقة على القرص يحمل الهندسة المنقولة.
//  (6) الرفض لا يترك أثراً: قفل ما بعد اللقطة يلتقطه حارس ثبات المنطقة
//      (lockEqual — انحراف القفل تغييرٌ للمنطقة) ⇒ رفض مصنَّف، الترقية تبقى
//      REVIEW_REQUIRED والمصنوع CANDIDATEً؛ فك القفل (إصلاح السبب) ثم قبول
//      ناجح كامل الآثار فوق نفس المصنوع.
//  (7) قانون المرشّحين فقط: صفر ACCEPTED قبل أي مراجعة صريحة (قبل النداء
//      الأول وعلى الصفحة البِكر) + لا صف ACCEPTED بلا صف مراجعة ACCEPTED
//      يقابله (لا أيتام).
//  (8) القبول عبر المحرك لا يرقّي أبداً: مهمة CANDIDATE + استدعاء ⇒
//      JOB_NOT_IN_REVIEW:<jobId>:CANDIDATE وحالة المهمة بقيت CANDIDATE
//      (المحرك لا يرقّي)، والقبول المزدوج بعد ACCEPTED يُرفض بالكود نفسه.
//  (9) حقنة writeHistory: تُنادى مرة واحدة حصراً داخل المعاملة الناجحة
//      (عدّاد في الحقنة)، ولا تُنادى أبداً عند أي رفض.
// (10) الذرّية: (أ) حقنة ترمي عمداً بعد إدراج صف التاريخ ⇒ المعاملة تتراجع
//      كلياً (لا تاريخ، لا مراجعة، لا ACCEPTED، لا ملف accepted/)؛ (ب) زند
//      RAISE(ABORT) على إدراج المراجعة يفجّر معاملة المتجر الداخلية
//      (savepoint) فتتراجع المعاملة الخارجية بصف التاريخ الذي سبقها — برهان
//      التعشيش: لو كانت معاملة المتجر مستقلة لنجا صف المراجعة — ثم قبول
//      تعافٍ ناجح فوق نفس المصنوع.
// (11) الختام صفر-شبكة: عدّاد الخناق صفر؛ الأصول الثلاثة وملفات العطلة
//      المصدر لم تتغير (بصمة القرص = بصمة البيان)؛ لا حطام .tmp في المشروع.
// (12) مسح ساكر: مصدر المحرك لا يستورد المحركات الثلاث ولا يستدعيها (عزل
//      13-…) ولا يرقّي الحالة بنفسه (لا setCleanupJobStatus في مصدره إطلاقاً).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta, RegionType } from '@shared/domain/types';
import { COMPOSITION_ENGINE_VERSION } from '@shared/cleaning/composition';
import type { CompositionReport } from '@shared/cleaning/composition';
import { runBackgroundRestoration } from '@main/services/cleaning/backgroundRestoration';
import type { BackgroundRestorationOutcome } from '@main/services/cleaning/backgroundRestoration';
import { runCompositionAccept, verifyCompositionCandidate } from '@main/services/cleaning/composition';
import type { AcceptCompositionDeps, CompositionHistorySeed } from '@main/services/cleaning/composition';
import {
  getCleanupJob,
  listCleanupArtifacts,
  listCleanupReviews,
  readCleanupState,
  setCleanupJobStatus,
} from '@main/services/cleaning/cleanupStore';
import { ImportService } from '@main/services/import/importService';
import { makeContext, type TestContext } from '../helpers/context';

// ── مصدر المحرك (مسح ساكن لقانون العزل 13-… + لا ترقية ذاتية) ──
const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'composition.ts');
const ENGINE_SRC = readFileSync(ENGINE_SOURCE, 'utf8');

// ── العطلة (تُقرأ حرفياً — الهندسة مصدرها البيان لا أرقام مثبتة هنا) ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'background-restoration');

interface CorpusRegion {
  regionId: string;
  regionType: RegionType;
  bbox: { x: number; y: number; w: number; h: number };
  polygon: number[][];
  expectRoute: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  expectReason: string | null;
}

interface CorpusCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
  regions: CorpusRegion[];
}

interface CorpusManifest {
  version: number;
  caseCount: number;
  regionCount: number;
  cases: CorpusCase[];
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const CASE_BG01 = MANIFEST.cases.find((c) => c.caseId === 'BG-01')!;
const CASE_BG02 = MANIFEST.cases.find((c) => c.caseId === 'BG-02')!;
const CASE_BG20 = MANIFEST.cases.find((c) => c.caseId === 'BG-20')!;
const REGION01 = CASE_BG01.regions[0]!;
const REGION02_B1 = CASE_BG02.regions[0]!;
const REGION02_B2 = CASE_BG02.regions[1]!;
const REGION20 = CASE_BG20.regions[0]!;

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** صف منطقة خام (نمط p23-pipeline-regressions/runtime) — قاع المضلع y+h حرفياً. */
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

/** حطام .tmp تحت جذر المشروع — عدّاد متجول (كتابة المخزن النقطية tmp→rename). */
function collectTmpDebris(rootDir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string): void => {
    const abs = join(rootDir, rel);
    for (const de of readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${de.name}` : de.name;
      if (de.isDirectory()) walk(r);
      else if (de.name.endsWith('.tmp')) out.push(r);
    }
  };
  walk('');
  return out;
}

// ── حقنات writeHistory (العدّاد قانون 9 — والرمي قانون 10أ) ──
let historyOrdinal = 0;
/** معرّفات الصفوف التي أدخلتها الحقنات (المتراجعة منها تُفحص غياباً). */
const historyRowIds: string[] = [];
/** عدّاد نداءات الحقنة المحقونة — مرة واحدة حصراً لكل معاملة قبول ناجحة. */
let injectedHistoryCalls = 0;

function insertHistoryRow(db: Database.Database, entry: CompositionHistorySeed, id: string): void {
  historyRowIds.push(id);
  db.prepare(
    `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
  ).run(
    id, entry.pageId, entry.kind, JSON.stringify(entry.payload), JSON.stringify(entry.inverse),
    entry.label, entry.actor, entry.ts, entry.revision,
  );
}

/** الحقنة العادّة المحقونة بعدّاد — قانون 9. */
const countingWriteHistory: AcceptCompositionDeps['writeHistory'] = (db, entry) => {
  injectedHistoryCalls++;
  insertHistoryRow(db, entry, `hist-${entry.pageId}-${historyOrdinal++}`);
  return historyOrdinal;
};

/** الحقنة الصامتة (بلا عدّاد) — لمحاولة الزند (10ب) حتى يبقى العدّاد خالصاً
 *  للمعاملات الناجحة حصراً. */
const plainWriteHistory: AcceptCompositionDeps['writeHistory'] = (db, entry) => {
  insertHistoryRow(db, entry, `hist-plain-${entry.pageId}-${historyOrdinal++}`);
  return historyOrdinal;
};

/** الحقنة الرامية بعد الإدراج عمداً — قانون 10أ (التراجع يبتلع صفها). */
const throwingWriteHistory: AcceptCompositionDeps['writeHistory'] = (db, entry) => {
  insertHistoryRow(db, entry, `hist-throw-${entry.pageId}-${historyOrdinal++}`);
  throw new Error('INJECTED-HISTORY-FAILURE: composition atomicity probe');
};

describe('التنظيف: مسار مخزن تركيب القبول — دورة حياة كاملة عبر محرك حي (FR-T5-009)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page01: Page;
  let page02: Page;
  let page03: Page;
  let regionR1: string;
  let regionB1: string;
  let regionB2: string;
  let regionW1: string;
  let originalSha01 = '';
  let originalSha02 = '';
  let originalSha03 = '';
  // عدّاد نداءات الخناق — الاختبار الختامي يطالب بالصفر المطلق
  let fetchCalls = 0;

  // معرّفات الحالة المشتركة بين الاختبارات (تملؤها الاختبارات بترتيبها)
  let happyJobId = '';
  let happyArtifactId = '';
  let happyReport: CompositionReport | null = null;
  let b1JobId = '';
  let b1ArtifactId = '';
  let b2JobId = '';
  let b2ArtifactId = '';
  let reexecJobId = '';
  let reexecArtifactId = '';
  let w1JobId = '';
  let w1ArtifactId = '';
  let w2JobId = '';
  let w2ArtifactId = '';
  let atomicJobId = '';
  let atomicArtifactId = '';

  beforeAll(async () => {
    // الخناق العالمي أولاً: القبول والترميم التقليدي صفر شبكة حصراً — أي شبكة
    // حقيقية تُفشل البطارية بصوت عالٍ (صفر شبكة P08 §5).
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: composition store-path never hits real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع تركيب القبول', 'editing');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    // استيراد صفحات العطلة الثلاث — كل واحدة في فصل ومجلد مصدر مستقل:
    // BG-01 (مسطّحة — المسار السعيد وإعادة التشغيل والسباقان والذرّية)،
    // BG-02 (مسطّحتان لمنطقتين — تثبيت J8b)، BG-20 (مسطّحة — الصفحة البِكر).
    const entries = [
      { case: CASE_BG01, file: CASE_BG01.page, label: 'BG-01' },
      { case: CASE_BG02, file: CASE_BG02.page, label: 'BG-02' },
      { case: CASE_BG20, file: CASE_BG20.page, label: 'BG-20' },
    ] as const;
    const chapters = entries.map((e) => ctx.projects.addChapter(meta.id, `الفصل ${e.label}`));
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]!;
      const src = join(ctx.root, 'src', entry.label);
      mkdirSync(src, { recursive: true });
      copyFileSync(join(CORPUS_DIR, entry.file), join(src, entry.file));
      const report = await importer.importFolder(chapters[i]!.id, src);
      expect(report.imported, entry.label).toEqual([entry.file]);
    }

    page01 = ctx.projects.listPages(projDb, chapters[0]!.id)[0]!;
    page02 = ctx.projects.listPages(projDb, chapters[1]!.id)[0]!;
    page03 = ctx.projects.listPages(projDb, chapters[2]!.id)[0]!;
    expect(page01.width).toBe(CASE_BG01.width);
    expect(page01.height).toBe(CASE_BG01.height);
    expect(page01.hash).toBe(CASE_BG01.pageSha256); // مرساة الاستيراد = بصمة البيان
    expect(page02.hash).toBe(CASE_BG02.pageSha256);
    expect(page03.hash).toBe(CASE_BG20.pageSha256);

    // صفوف المناطق من هندسة البيان حرفياً — الشكل `${pageId}:rN` (نمط runtime).
    regionR1 = `${page01.id}:r1`;
    regionB1 = `${page02.id}:b1`;
    regionB2 = `${page02.id}:b2`;
    regionW1 = `${page03.id}:w1`;
    insertRegion(projDb, regionR1, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    insertRegion(projDb, regionB1, page02.id, REGION02_B1.regionType, REGION02_B1.bbox, 0, REGION02_B1.polygon);
    insertRegion(projDb, regionB2, page02.id, REGION02_B2.regionType, REGION02_B2.bbox, 0, REGION02_B2.polygon);
    insertRegion(projDb, regionW1, page03.id, REGION20.regionType, REGION20.bbox, 0, REGION20.polygon);

    // بصمات الأصول الثلاثة قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
    originalSha01 = sha256File(page01.originalPath);
    originalSha02 = sha256File(page02.originalPath);
    originalSha03 = sha256File(page03.originalPath);
  }, 90000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  /** تشغيل تقليدي على منطقة (نمط إخوة العائلة) — المرشح الحي من المحرك الحي. */
  function runRegion(pageId: string, regionId: string): Promise<BackgroundRestorationOutcome> {
    return runBackgroundRestoration(projDb, meta.dirPath, pageId, { regionId, method: 'traditional' });
  }

  /** مسار المقبول على القرص (مرآة acceptedPath المتجرية). */
  function acceptedAbs(pageId: string, artifactId: string): string {
    return join(meta.dirPath, 'assets', 'cleanup', 'accepted', pageId, `${artifactId}.png`);
  }

  /** مسار المرشح على القرص (مرآة candidatePath المتجرية). */
  function candidateAbs(jobId: string, pageId: string): string {
    return join(meta.dirPath, 'assets', 'cleanup', 'candidates', jobId, `${pageId}.png`);
  }

  /** عدّ صفوف تاريخ القبول لصفحة (kind='cleanup:accept' حصراً). */
  function countAcceptHistory(pageId: string): number {
    const r = projDb
      .prepare(`SELECT COUNT(*) AS c FROM history WHERE page_id = ? AND kind = 'cleanup:accept'`)
      .get(pageId) as { c: number };
    return r.c;
  }

  // ─────────────────────────────────────────────────────────────────────
  // (1أ) المرشح الحي — محرك ترميم الخلفية فوق منطقة البيان
  // ─────────────────────────────────────────────────────────────────────
  it('live-candidate: محرك حي على BG-01:r1 ⇒ CANDIDATE بمسار flat-fill ومرشح على القرص والأصل لم يُمسّ', async () => {
    const outcome = await runRegion(page01.id, regionR1);
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');
    expect(outcome.error).toBeNull();
    expect(outcome.artifactId).not.toBeNull();
    expect(outcome.candidateRelPath).toBe(`assets/cleanup/candidates/${outcome.jobId}/${page01.id}.png`);
    expect(existsSync(join(meta.dirPath, outcome.candidateRelPath!))).toBe(true);
    expect(existsSync(`${join(meta.dirPath, outcome.candidateRelPath!)}.tmp`)).toBe(false);

    // صف المصنوع: CANDIDATE بدور clean وبصمة الملف على القرص
    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === outcome.artifactId)!;
    expect(row.status).toBe('CANDIDATE');
    expect(row.role).toBe('clean');
    expect(row.regionId).toBe(regionR1);
    expect(row.sha256).toBe(sha256File(join(meta.dirPath, row.filePath)));

    // المهمة CANDIDATE — المحرك لا يرقّي أبداً (لا REVIEW_REQUIRED ذاتياً)
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('CANDIDATE');
    expect(jobRow.request.regionId).toBe(regionR1);

    happyJobId = outcome.jobId;
    happyArtifactId = outcome.artifactId!;
    // الأصل لم يُمسّ (NFR-T5-001)
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (7أ) قانون المرشّحين فقط — قبل أي مراجعة صريحة
  // ─────────────────────────────────────────────────────────────────────
  it('candidates-only-law-before-review: صفر ACCEPTED قبل أي نداء قبول — كل مصنوع CANDIDATE معلق على مهمته', () => {
    for (const page of [page01, page02, page03]) {
      const state = readCleanupState(projDb, page.id, meta.id);
      // لا مصنوع مقبول ولا مهمة مقبولة على أي صفحة — القبول قرار مراجع وحده
      expect(state.artifacts.filter((a) => a.status === 'ACCEPTED'), page.id).toEqual([]);
      expect(state.jobs.filter((j) => j.status === 'ACCEPTED'), page.id).toEqual([]);
      expect(state.jobs.filter((j) => j.status === 'REVIEW_REQUIRED'), page.id).toEqual([]);
      for (const artifact of state.artifacts) {
        expect(artifact.status, `${page.id}/${artifact.id}`).toBe('CANDIDATE');
      }
    }
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1ب) المسار السعيد — آثار القبول على صفوف المتجر
  // ─────────────────────────────────────────────────────────────────────
  it('accept-happy-store-effects: ترقية REVIEW_REQUIRED ثم قبول ⇒ مصنوع ACCEPTED ومراجعة بقراري حرفياً ومهمة ACCEPTED', () => {
    // الترقية فعل منادٍ مستقل — المحرك لا يرقّي (قانون 3 في ترويسة المحرك)
    setCleanupJobStatus(projDb, happyJobId, 'REVIEW_REQUIRED');
    const result = runCompositionAccept(
      projDb,
      meta.dirPath,
      happyArtifactId,
      {
        reviewer: 'user',
        reason: 'قبول تركيب محروس — مسار المخزن',
        issues: [{ kind: 'edge-artifact', severity: 'info', note: 'store-path probe' }],
      },
      { writeHistory: countingWriteHistory },
    );

    // ناتج القبول: مراجعة + تقرير + لا سابق حيّ على الصفحة
    expect(result.previousAcceptedArtifactId).toBeNull();
    expect(result.review.decision).toBe('ACCEPTED');
    expect(result.review.reviewer).toBe('user');
    expect(result.report.outsidePx).toBe(0);
    expect(result.report.affectedPx).toBeGreaterThan(0);
    expect(result.report.identityProven).toBe(true);
    happyReport = result.report;

    // صف المصنوع: ACCEPTED بaccepted_at ولا إزاحة
    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === happyArtifactId)!;
    expect(row.status).toBe('ACCEPTED');
    expect(row.acceptedAt).not.toBeNull();
    expect(row.supersededBy).toBeNull();

    // صف المراجعة: قراري وreason وissues كما مرّرتها حرفياً — المحرك لا يخترع
    const reviews = listCleanupReviews(projDb, happyArtifactId);
    expect(reviews).toHaveLength(1);
    expect(reviews[0]!.decision).toBe('ACCEPTED');
    expect(reviews[0]!.reviewer).toBe('user');
    expect(reviews[0]!.reason).toBe('قبول تركيب محروس — مسار المخزن');
    expect(reviews[0]!.issues).toEqual([{ kind: 'edge-artifact', severity: 'info', note: 'store-path probe' }]);

    // المهمة ACCEPTED (من REVIEW_REQUIRED — قانونية)
    expect(getCleanupJob(projDb, happyJobId, meta.id)!.status).toBe('ACCEPTED');
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (1ج) المقبول ≡ المرشح بتّياً — نسخة قرص مستقلة ببايتات مطابقة
  // ─────────────────────────────────────────────────────────────────────
  it('accept-happy-accepted-file: accepted/<pageId>/<artifactId>.png ≡ candidates/<jobId>/<pageId>.png بتّياً', () => {
    const acc = acceptedAbs(page01.id, happyArtifactId);
    const cand = candidateAbs(happyJobId, page01.id);
    expect(existsSync(acc)).toBe(true);
    expect(readFileSync(acc).equals(readFileSync(cand))).toBe(true);
    expect(existsSync(`${acc}.tmp`)).toBe(false);
    // المرشح الأصلي باقٍ كما هو (النسخة مستقلة لا نقل)
    expect(existsSync(cand)).toBe(true);
    // الأصل لم يُمسّ بعد القبول (NFR-T5-001)
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1د) صف التاريخ — payload/inverse بالشكل العائلي الحرفي
  // ─────────────────────────────────────────────────────────────────────
  it('accept-history-row: kind=cleanup:accept وpayload={kind,jobId,artifactId,report} وinverse={kind,jobId,previousAcceptedArtifactId:null}', () => {
    const rows = projDb
      .prepare(
        `SELECT id, kind, payload, inverse, label, actor, provider_id, ts, revision
         FROM history WHERE page_id = ? AND kind = 'cleanup:accept' ORDER BY revision ASC`,
      )
      .all(page01.id) as Array<{
      id: string; kind: string; payload: string; inverse: string;
      label: string; actor: string; provider_id: string | null; ts: number; revision: number;
    }>;
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.kind).toBe('cleanup:accept');
    expect(row.actor).toBe('user');
    expect(row.label).toBe('قبول تنظيف (تركيب محروس)');
    expect(row.provider_id).toBeNull();
    expect(row.ts).toBeGreaterThan(0);

    const payload = JSON.parse(row.payload) as {
      kind: string; jobId: string; artifactId: string; report: CompositionReport;
    };
    expect(payload.kind).toBe('cleanup:accept');
    expect(payload.jobId).toBe(happyJobId);
    expect(payload.artifactId).toBe(happyArtifactId);
    expect(payload.report).toEqual(happyReport); // التقرير كاملاً — affectedPx وoutsidePx:0 و…
    expect(payload.report.outsidePx).toBe(0);

    const inverse = JSON.parse(row.inverse) as {
      kind: string; jobId: string; previousAcceptedArtifactId: string | null;
    };
    expect(inverse).toEqual({ kind: 'cleanup:accept', jobId: happyJobId, previousAcceptedArtifactId: null });
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1هـ) شكل التقرير — طقم المفاتيح المجمد وحقول الحراسة
  // ─────────────────────────────────────────────────────────────────────
  it('accept-report-shape: طقم مفاتيح التقرير بالضبط وidentityProven وprotectOverlapPx=0 وneighborOverlap=[]', () => {
    expect(happyReport).not.toBeNull();
    const r = happyReport!;
    expect(Object.keys(r).sort()).toEqual(
      [
        'artifactId', 'bandPx', 'affectedPx', 'changedBbox', 'engineVersion', 'identityProven',
        'jobId', 'maxChannelErr', 'neighborOverlap', 'outsidePx', 'pageId', 'protectOverlapPx',
        'regionId',
      ].sort(),
    );
    expect(r.engineVersion).toBe(COMPOSITION_ENGINE_VERSION);
    expect(r.engineVersion).toBe(1);
    expect(r.pageId).toBe(page01.id);
    expect(r.regionId).toBe(regionR1);
    expect(r.jobId).toBe(happyJobId);
    expect(r.artifactId).toBe(happyArtifactId);
    expect(r.outsidePx).toBe(0);
    expect(r.protectOverlapPx).toBe(0);
    expect(r.neighborOverlap).toEqual([]);
    expect(r.bandPx).toBeGreaterThanOrEqual(r.affectedPx);
    expect(r.changedBbox).not.toBeNull();
    expect(r.identityProven).toBe(true);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (2أ) القبول الأول على page02 — عبر محرك حي على منطقة BG-02:b1
  // ─────────────────────────────────────────────────────────────────────
  it('second-live-engine-first-accept: BG-02:b1 ⇒ قبول أول بلا سابق حيّ (previousAccepted=null)', async () => {
    const outB1 = await runRegion(page02.id, regionB1);
    expect(outB1.status).toBe('CANDIDATE');
    expect(outB1.route).toBe('flat-fill');
    b1JobId = outB1.jobId;
    b1ArtifactId = outB1.artifactId!;

    setCleanupJobStatus(projDb, b1JobId, 'REVIEW_REQUIRED');
    const result = runCompositionAccept(
      projDb, meta.dirPath, b1ArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory },
    );
    expect(result.previousAcceptedArtifactId).toBeNull(); // أول مقبول على page02
    expect(result.report.outsidePx).toBe(0);
    const row = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.id === b1ArtifactId)!;
    expect(row.status).toBe('ACCEPTED');
    expect(row.supersededBy).toBeNull();
    expect(readFileSync(acceptedAbs(page02.id, b1ArtifactId)).equals(readFileSync(candidateAbs(b1JobId, page02.id)))).toBe(true);
    expect(getCleanupJob(projDb, b1JobId, meta.id)!.status).toBe('ACCEPTED');
    expect(sha256File(page02.originalPath)).toBe(originalSha02);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2ب) الإزاحة J8b — قبول ثانٍ عبر محرك حي على منطقة ثانية ⇒ حيّ واحد
  // ─────────────────────────────────────────────────────────────────────
  it('supersede-j8b-one-live-winner: قبول BG-02:b2 ⇒ الأول superseded_by=الثاني ومقبول حيّ واحد وpreviousAccepted=الأول', async () => {
    const outB2 = await runRegion(page02.id, regionB2);
    expect(outB2.status).toBe('CANDIDATE');
    expect(outB2.route).toBe('flat-fill');
    b2JobId = outB2.jobId;
    b2ArtifactId = outB2.artifactId!;

    setCleanupJobStatus(projDb, b2JobId, 'REVIEW_REQUIRED');
    const result = runCompositionAccept(
      projDb, meta.dirPath, b2ArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory },
    );
    // سابقة bubble-cleanup:63 الموثقة بشفافية: نطاق الإزاحة (الصفحة، الدور
    // 'clean') لا يميز المناطق — هذا الاختبار يثبّت السلوك ولا يصلحه.
    expect(result.previousAcceptedArtifactId).toBe(b1ArtifactId);

    const afterB1 = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.id === b1ArtifactId)!;
    const afterB2 = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.id === b2ArtifactId)!;
    expect(afterB1.status).toBe('ACCEPTED'); // المُزاح يبقى مقبولاً تاريخياً
    expect(afterB1.supersededBy).toBe(b2ArtifactId); // الإزاحة تشير إلى الوافد الجديد
    expect(afterB2.status).toBe('ACCEPTED');
    expect(afterB2.supersededBy).toBeNull();
    expect(afterB2.acceptedAt).not.toBeNull();

    // بالضبط صف ACCEPTED حيّ واحد لنطاق (الصفحة، الدور 'clean')
    const liveAccepted = listCleanupArtifacts(projDb, page02.id, meta.id, {
      role: 'clean',
      status: 'ACCEPTED',
    }).filter((a) => a.supersededBy === null);
    expect(liveAccepted).toHaveLength(1);
    expect(liveAccepted[0]!.id).toBe(b2ArtifactId);
    // كلا المقبولين ≡ مرشحيهما بتّياً
    expect(readFileSync(acceptedAbs(page02.id, b2ArtifactId)).equals(readFileSync(candidateAbs(b2JobId, page02.id)))).toBe(true);
    expect(sha256File(page02.originalPath)).toBe(originalSha02);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3أ) إعادة التنفيذ = مهمة جديدة (بعد القبول — عقيدة العائلة)
  // ─────────────────────────────────────────────────────────────────────
  it('re-execution-new-job-after-accept: نفس المنطقة بعد القبول ⇒ مهمة جديدة ومصنوع جديد في مجلده الخاص', async () => {
    const second = await runRegion(page01.id, regionR1);
    expect(second.status).toBe('CANDIDATE');
    expect(second.route).toBe('flat-fill');
    expect(second.jobId).not.toBe(happyJobId);
    expect(second.artifactId).not.toBe(happyArtifactId);
    // المرشحان في مجلدين مستقلين — لا دهس ولا تصادم (لا CANDIDATE_EXISTS)
    expect(existsSync(candidateAbs(second.jobId, page01.id))).toBe(true);
    expect(existsSync(candidateAbs(happyJobId, page01.id))).toBe(true);
    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === second.artifactId)!;
    expect(row.status).toBe('CANDIDATE'); // القبول السابق لم يعدّل الجديد
    reexecJobId = second.jobId;
    reexecArtifactId = second.artifactId!;
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3ب) المصنوع الجديد قابل للقبول — التحقق قراءة-فقط يشهد
  // ─────────────────────────────────────────────────────────────────────
  it('re-executed-candidate-acceptable: verifyCompositionCandidate ⇒ ok بلا أي كتابة (المصنوع يبقى CANDIDATE)', () => {
    setCleanupJobStatus(projDb, reexecJobId, 'REVIEW_REQUIRED');
    const historyBefore = countAcceptHistory(page01.id);
    const reviewsBefore = projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews WHERE artifact_id = ?`)
      .get(reexecArtifactId) as { c: number };

    const verification = verifyCompositionCandidate(projDb, meta.dirPath, reexecArtifactId);
    expect(verification.ok).toBe(true);
    if (verification.ok) {
      expect(verification.report.artifactId).toBe(reexecArtifactId);
      expect(verification.report.outsidePx).toBe(0);
      expect(verification.report.affectedPx).toBeGreaterThan(0);
      expect(verification.report.identityProven).toBe(true);
    }

    // التحقق قراءة-فقط: لا حالة ولا مراجعة ولا تاريخ ولا ملف مقبول
    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === reexecArtifactId)!;
    expect(row.status).toBe('CANDIDATE');
    expect(getCleanupJob(projDb, reexecJobId, meta.id)!.status).toBe('REVIEW_REQUIRED');
    expect(countAcceptHistory(page01.id)).toBe(historyBefore);
    const reviewsAfter = projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews WHERE artifact_id = ?`)
      .get(reexecArtifactId) as { c: number };
    expect(reviewsAfter.c).toBe(reviewsBefore.c);
    expect(existsSync(acceptedAbs(page01.id, reexecArtifactId))).toBe(false);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (4أ) TOCTOU القفل — زنادا SQLite حقيقيان (بذرة INSERT + زند الترقية)
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-lock-race-region-locked: زناد الترقية يقفل المنطقة عند REVIEW_REQUIRED ⇒ REGION_LOCKED والمرشح سليم', async () => {
    const raceRegion = `${page01.id}:r-lockrace`;
    // المنطقة تُنشأ مقفلة — البذرة ستفتحها بين قراءة اللقطة وقراءة التنفيذ
    insertRegion(projDb, raceRegion, page01.id, REGION01.regionType, REGION01.bbox, 1, REGION01.polygon);

    // البذرة (نمط إخوة العائلة :565-603): زناد INSERT يشعل بالضبط بين قراءة
    // اللقطة (الخطوة 3 قبل الإدراج) وقراءة التنفيذ (الخطوة 7 بعده) فيفتح القفل.
    const seedTrigger = 'trg_comp_lockrace_seed';
    projDb.exec(
      `CREATE TRIGGER ${seedTrigger} AFTER INSERT ON cleanup_jobs ` +
        `BEGIN ` +
        `UPDATE regions SET locked = 0 WHERE id = '${raceRegion}'; ` +
        `END`,
    );
    let raceOutcome: BackgroundRestorationOutcome;
    try {
      raceOutcome = await runRegion(page01.id, raceRegion);
    } finally {
      projDb.exec(`DROP TRIGGER IF EXISTS ${seedTrigger}`);
    }
    expect(raceOutcome.status).toBe('CANDIDATE');
    expect(raceOutcome.route).toBe('flat-fill');
    // اللقطة شهدت القفل وقت الإرسال (قراءة ما قبل الزناد) والصف الحي مفتوح الآن
    const raceJob = getCleanupJob(projDb, raceOutcome.jobId, meta.id)!;
    expect(raceJob.request.locked).toBe(true);
    const unlockedRow = projDb
      .prepare(`SELECT locked FROM regions WHERE id = ?`)
      .get(raceRegion) as { locked: number };
    expect(unlockedRow.locked).toBe(0);

    // زند الترقية: القفل يعود عند REVIEW_REQUIRED — سباق حقيقي بين الترقية والقبول
    const lockTrigger = 'trg_comp_lockrace_promote';
    projDb.exec(
      `CREATE TRIGGER ${lockTrigger} AFTER UPDATE ON cleanup_jobs ` +
        `WHEN NEW.status = 'REVIEW_REQUIRED' AND OLD.status <> 'REVIEW_REQUIRED' ` +
        `BEGIN ` +
        `UPDATE regions SET locked = 1 WHERE id = '${raceRegion}'; ` +
        `END`,
    );
    try {
      setCleanupJobStatus(projDb, raceOutcome.jobId, 'REVIEW_REQUIRED');
    } finally {
      projDb.exec(`DROP TRIGGER IF EXISTS ${lockTrigger}`);
    }
    const lockedRow = projDb
      .prepare(`SELECT locked FROM regions WHERE id = ?`)
      .get(raceRegion) as { locked: number };
    expect(lockedRow.locked).toBe(1); // الزناد قفل فعلاً

    // القبول يرفض REGION_LOCKED: اللقطة شهدت قفلاً والحي مقفل — lockEqual متحقق
    // ثم liveLocked ⇒ البوابة 9-ج (لا تجاوز لقفل المستخدم في القبول إطلاقاً).
    const beforeCalls = injectedHistoryCalls;
    expect(() =>
      runCompositionAccept(projDb, meta.dirPath, raceOutcome.artifactId!, { reviewer: 'user' }, { writeHistory: countingWriteHistory }),
    ).toThrow(`REGION_LOCKED:${raceRegion}`);
    expect(injectedHistoryCalls).toBe(beforeCalls); // الرفض لا يلمس الحقنة
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (4ب) الرفض بصفر كتابة — المرشح يبقى CANDIDATEً والمهمة قابلة للمراجعة
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-lock-race-zero-trace: الرفض لم يستهلك الترقية — المصنوع CANDIDATE والمهمة REVIEW_REQUIRED بلا أي أثر', () => {
    const raceRegion = `${page01.id}:r-lockrace`;
    const raceArtifact = listCleanupArtifacts(projDb, page01.id, meta.id)
      .find((a) => a.regionId === raceRegion)!;
    // المصنوع والمهمة كما كانا قبل الرفض حرفياً — المراجعة لم تُستهلك
    expect(raceArtifact.status).toBe('CANDIDATE');
    expect(getCleanupJob(projDb, raceArtifact.jobId, meta.id)!.status).toBe('REVIEW_REQUIRED');
    // صفر كتابة: لا مراجعة ولا تاريخ ولا ملف مقبول
    expect(listCleanupReviews(projDb, raceArtifact.id)).toEqual([]);
    expect(countAcceptHistory(page01.id)).toBe(1); // قبول المسار السعيد وحده
    expect(existsSync(acceptedAbs(page01.id, raceArtifact.id))).toBe(false);
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
    // تنظيف القفل — لا يعرقل جيران القبولات اللاحقة على page01 (بوابة 13)
    projDb.prepare(`UPDATE regions SET locked = 0 WHERE id = ?`).run(raceRegion);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (5) TOCTOU الهندسة — زند الترقية ينقل المضلع بين المرشح والقبول
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-geometry-race-region-changed: زند الترقية ينقل رأس المضلع ⇒ REGION_CHANGED_AT_ACCEPT واللقطة تشهد الأصل', async () => {
    const geoRegion = `${page01.id}:r-georace`;
    insertRegion(projDb, geoRegion, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    const geoOutcome = await runRegion(page01.id, geoRegion);
    expect(geoOutcome.status).toBe('CANDIDATE');
    expect(geoOutcome.route).toBe('flat-fill');

    // الزناد ينقل رأس المضلع الأول 7 بكسلات يميناً عند الترقية (طفرة حقيقية
    // بين إنشاء المرشح والقبول — نمط إخوة العائلة :565-603).
    const original = REGION01.polygon.map(([x, y]) => [x!, y!]);
    const mutated: number[][] = original.map(([x, y], i) => (i === 0 ? [x! + 7, y!] : [x!, y!]));
    const geoTrigger = 'trg_comp_georace_promote';
    projDb.exec(
      `CREATE TRIGGER ${geoTrigger} AFTER UPDATE ON cleanup_jobs ` +
        `WHEN NEW.status = 'REVIEW_REQUIRED' AND OLD.status <> 'REVIEW_REQUIRED' ` +
        `BEGIN ` +
        `UPDATE regions SET polygon = '${JSON.stringify(mutated)}' WHERE id = '${geoRegion}'; ` +
        `END`,
    );
    try {
      setCleanupJobStatus(projDb, geoOutcome.jobId, 'REVIEW_REQUIRED');
    } finally {
      projDb.exec(`DROP TRIGGER IF EXISTS ${geoTrigger}`);
    }

    // القبول يرفض: الهندسة الحية ≠ لقطة الإعادة (بوابة 9-ب)
    const beforeCalls = injectedHistoryCalls;
    expect(() =>
      runCompositionAccept(projDb, meta.dirPath, geoOutcome.artifactId!, { reviewer: 'user' }, { writeHistory: countingWriteHistory }),
    ).toThrow(`REGION_CHANGED_AT_ACCEPT:${geoRegion}`);
    expect(injectedHistoryCalls).toBe(beforeCalls);

    // برهان النافذة الزمنية: اللقطة شهدت الهندسة الأصلية بينما صف المنطقة
    // على القرص يحمل الآن الهندسة المنقولة — الحارس صحّد بينهما.
    const jobRow = getCleanupJob(projDb, geoOutcome.jobId, meta.id)!;
    expect(jobRow.request.polygon).toEqual(original.map(([x, y]) => [Math.round(x!), Math.round(y!)]));
    const rowAfter = JSON.parse(
      (projDb.prepare(`SELECT polygon FROM regions WHERE id = ?`).get(geoRegion) as { polygon: string }).polygon,
    ) as number[][];
    expect(rowAfter).toEqual(mutated);

    // الرفض بصفر كتابة: المصنوع CANDIDATE والمهمة REVIEW_REQUIRED
    const geoArtifact = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.regionId === geoRegion)!;
    expect(geoArtifact.status).toBe('CANDIDATE');
    expect(getCleanupJob(projDb, geoArtifact.jobId, meta.id)!.status).toBe('REVIEW_REQUIRED');
    expect(listCleanupReviews(projDb, geoArtifact.id)).toEqual([]);
    expect(existsSync(acceptedAbs(page01.id, geoArtifact.id))).toBe(false);
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (7ب) الصفحة البِكر — محرك حي جديد وصفر ACCEPTED قبل مراجعتها
  // ─────────────────────────────────────────────────────────────────────
  it('fresh-page-candidates-only: محرك حي على BG-20 ⇒ CANDIDATE وpage03 بلا أي ACCEPTED + لا أيتام مقبولين', async () => {
    const w1Outcome = await runRegion(page03.id, regionW1);
    expect(w1Outcome.status).toBe('CANDIDATE');
    expect(w1Outcome.route).toBe('flat-fill');
    w1JobId = w1Outcome.jobId;
    w1ArtifactId = w1Outcome.artifactId!;

    // الصفحة البِكر: صفر ACCEPTED قبل أي مراجعة صريحة عليها
    const state03 = readCleanupState(projDb, page03.id, meta.id);
    expect(state03.artifacts.filter((a) => a.status === 'ACCEPTED')).toEqual([]);
    expect(state03.jobs.filter((j) => j.status === 'ACCEPTED')).toEqual([]);
    expect(state03.jobs.find((j) => j.id === w1JobId)!.status).toBe('CANDIDATE');

    // القانون الشامل: كل ACCEPTED في المشروع تقابله مراجعة ACCEPTED صريحة
    // (لا مصنوع يصبح مقبولاً بلا قرار مراجع — لا أيتام).
    for (const page of [page01, page02]) {
      const st = readCleanupState(projDb, page.id, meta.id);
      for (const a of st.artifacts.filter((x) => x.status === 'ACCEPTED')) {
        expect(
          listCleanupReviews(projDb, a.id).some((r) => r.decision === 'ACCEPTED'),
          `${page.id}/${a.id}`,
        ).toBe(true);
      }
    }
    expect(sha256File(page03.originalPath)).toBe(originalSha03);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) القبول عبر المحرك لا يرقّي أبداً — مهمة CANDIDATE
  // ─────────────────────────────────────────────────────────────────────
  it('accept-without-promotion: مهمة CANDIDATE + استدعاء ⇒ JOB_NOT_IN_REVIEW وحالة المهمة بقيت CANDIDATE', () => {
    const beforeCalls = injectedHistoryCalls;
    expect(() =>
      runCompositionAccept(projDb, meta.dirPath, w1ArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory }),
    ).toThrow(`JOB_NOT_IN_REVIEW:${w1JobId}:CANDIDATE`);
    // المحرك لا يرقّي: المهمة بقيت CANDIDATE (لم تُرفع إلى REVIEW_REQUIRED)
    expect(getCleanupJob(projDb, w1JobId, meta.id)!.status).toBe('CANDIDATE');
    const row = listCleanupArtifacts(projDb, page03.id, meta.id).find((a) => a.id === w1ArtifactId)!;
    expect(row.status).toBe('CANDIDATE');
    expect(listCleanupReviews(projDb, w1ArtifactId)).toEqual([]);
    expect(injectedHistoryCalls).toBe(beforeCalls); // لا حقن عند الرفض
    expect(existsSync(acceptedAbs(page03.id, w1ArtifactId))).toBe(false);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (9أ) الحقنة المحقونة — مرة واحدة حصراً داخل المعاملة الناجحة
  // ─────────────────────────────────────────────────────────────────────
  it('write-history-called-exactly-once: قبول ناجح ⇒ الحقنة نُاديت مرة واحدة بالضبط داخل المعاملة', () => {
    setCleanupJobStatus(projDb, w1JobId, 'REVIEW_REQUIRED');
    const beforeCalls = injectedHistoryCalls;
    const result = runCompositionAccept(
      projDb, meta.dirPath, w1ArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory },
    );
    expect(result.previousAcceptedArtifactId).toBeNull(); // أول مقبول على page03
    expect(injectedHistoryCalls).toBe(beforeCalls + 1); // مرة واحدة حصراً
    expect(countAcceptHistory(page03.id)).toBe(1);
    const row = listCleanupArtifacts(projDb, page03.id, meta.id).find((a) => a.id === w1ArtifactId)!;
    expect(row.status).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, w1JobId, meta.id)!.status).toBe('ACCEPTED');
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (9ب) الحقنة لا تُنادى أبداً عند الرفض — القبول المزدوج
  // ─────────────────────────────────────────────────────────────────────
  it('write-history-never-on-refusal: قبول مزدوج فوق ACCEPTED ⇒ JOB_NOT_IN_REVIEW والحقنة لم تُنادَ ولا صفوف جديدة', () => {
    const beforeCalls = injectedHistoryCalls;
    const historyBefore = countAcceptHistory(page03.id);
    expect(() =>
      runCompositionAccept(projDb, meta.dirPath, w1ArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory }),
    ).toThrow(`JOB_NOT_IN_REVIEW:${w1JobId}:ACCEPTED`);
    expect(injectedHistoryCalls).toBe(beforeCalls); // لا نداء عند الرفض أبداً
    expect(countAcceptHistory(page03.id)).toBe(historyBefore); // لا تاريخ جديد
    expect(listCleanupReviews(projDb, w1ArtifactId)).toHaveLength(1); // المراجعة الأولى وحدها
    // المهمة بقيت ACCEPTED (المحطة لا تتراجع)
    expect(getCleanupJob(projDb, w1JobId, meta.id)!.status).toBe('ACCEPTED');
  });

  // ─────────────────────────────────────────────────────────────────────
  // (6أ) الرفض المصنَّف لا يترك أثراً — قفل ما بعد اللقطة
  // ─────────────────────────────────────────────────────────────────────
  it('refusal-classified-zero-trace: قفل بعد اللقطة ⇒ REGION_CHANGED_AT_ACCEPT والترقية والمصنوع سليمان', async () => {
    const fixRegion = `${page03.id}:w2`;
    insertRegion(projDb, fixRegion, page03.id, REGION20.regionType, REGION20.bbox, 0, REGION20.polygon);
    const out = await runRegion(page03.id, fixRegion);
    expect(out.status).toBe('CANDIDATE');
    expect(out.route).toBe('flat-fill');
    w2JobId = out.jobId;
    w2ArtifactId = out.artifactId!;

    // قفل المنطقة بعد إنشاء المرشح — حارس ثبات المنطقة (lockEqual) يلتقط
    // انحراف القفل كتغيير للمنطقة (بوابة 9-ب): اللقطة شهدت مفتوحاً والحي مقفل.
    projDb.prepare(`UPDATE regions SET locked = 1 WHERE id = ?`).run(fixRegion);
    setCleanupJobStatus(projDb, w2JobId, 'REVIEW_REQUIRED');

    const historyBefore = countAcceptHistory(page03.id);
    const candShaBefore = sha256File(candidateAbs(w2JobId, page03.id));
    const beforeCalls = injectedHistoryCalls;
    expect(() =>
      runCompositionAccept(projDb, meta.dirPath, w2ArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory }),
    ).toThrow(`REGION_CHANGED_AT_ACCEPT:${fixRegion}`);
    expect(injectedHistoryCalls).toBe(beforeCalls);

    // الرفض لا يترك أثراً: الترقية الصحيحة باقية والمصنوع CANDIDATE — يمكن
    // إصلاح السبب ثم القبول (الاختبار التالي).
    expect(getCleanupJob(projDb, w2JobId, meta.id)!.status).toBe('REVIEW_REQUIRED');
    const row = listCleanupArtifacts(projDb, page03.id, meta.id).find((a) => a.id === w2ArtifactId)!;
    expect(row.status).toBe('CANDIDATE');
    expect(listCleanupReviews(projDb, w2ArtifactId)).toEqual([]);
    expect(countAcceptHistory(page03.id)).toBe(historyBefore);
    expect(existsSync(acceptedAbs(page03.id, w2ArtifactId))).toBe(false);
    expect(sha256File(candidateAbs(w2JobId, page03.id))).toBe(candShaBefore); // المرشح لم يُمسّ
    expect(sha256File(page03.originalPath)).toBe(originalSha03);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (6ب) إصلاح السبب ثم قبول ناجح — فك القفل يعيد تطابق اللقطة
  // ─────────────────────────────────────────────────────────────────────
  it('fix-cause-then-accept: فك القفل ⇒ قبول ناجح كامل الآثار مع إزاحة مقبول page03 الحيّ', () => {
    const fixRegion = `${page03.id}:w2`;
    projDb.prepare(`UPDATE regions SET locked = 0 WHERE id = ?`).run(fixRegion); // إصلاح السبب

    const historyBefore = countAcceptHistory(page03.id);
    const result = runCompositionAccept(
      projDb, meta.dirPath, w2ArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory },
    );
    expect(result.report.outsidePx).toBe(0);
    expect(result.report.identityProven).toBe(true);
    // الإزاحة الشفافة: المقبول الحيّ السابق على page03 هو w1
    expect(result.previousAcceptedArtifactId).toBe(w1ArtifactId);
    const afterW1 = listCleanupArtifacts(projDb, page03.id, meta.id).find((a) => a.id === w1ArtifactId)!;
    expect(afterW1.supersededBy).toBe(w2ArtifactId);
    const row = listCleanupArtifacts(projDb, page03.id, meta.id).find((a) => a.id === w2ArtifactId)!;
    expect(row.status).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, w2JobId, meta.id)!.status).toBe('ACCEPTED');
    expect(countAcceptHistory(page03.id)).toBe(historyBefore + 1);
    expect(readFileSync(acceptedAbs(page03.id, w2ArtifactId)).equals(readFileSync(candidateAbs(w2JobId, page03.id)))).toBe(true);
    expect(sha256File(page03.originalPath)).toBe(originalSha03);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10أ) الذرّية — حقنة ترمي بعد إدراج صف التاريخ ⇒ تراجع كلي
  // ─────────────────────────────────────────────────────────────────────
  it('atomicity-throwing-history: الحقنة ترمي بعد إدراج صفها ⇒ المعاملة تتراجع كلياً (لا تاريخ لا مراجعة لا ACCEPTED لا ملف)', async () => {
    const atomicRegion = `${page01.id}:r-atomic`;
    insertRegion(projDb, atomicRegion, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    const out = await runRegion(page01.id, atomicRegion);
    expect(out.status).toBe('CANDIDATE');
    atomicJobId = out.jobId;
    atomicArtifactId = out.artifactId!;
    setCleanupJobStatus(projDb, atomicJobId, 'REVIEW_REQUIRED');

    const historyBefore = countAcceptHistory(page01.id);
    const reviewsBefore = projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews WHERE artifact_id = ?`)
      .get(atomicArtifactId) as { c: number };
    const idsBefore = historyRowIds.length;

    expect(() =>
      runCompositionAccept(projDb, meta.dirPath, atomicArtifactId, { reviewer: 'user' }, { writeHistory: throwingWriteHistory }),
    ).toThrow('INJECTED-HISTORY-FAILURE');

    // التراجع الكلي: صف الحقنة ابتُلع (لا تاريخ)، لا مراجعة، لا ACCEPTED، لا ملف
    expect(countAcceptHistory(page01.id)).toBe(historyBefore);
    const reviewsAfter = projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews WHERE artifact_id = ?`)
      .get(atomicArtifactId) as { c: number };
    expect(reviewsAfter.c).toBe(reviewsBefore.c);
    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === atomicArtifactId)!;
    expect(row.status).toBe('CANDIDATE');
    expect(getCleanupJob(projDb, atomicJobId, meta.id)!.status).toBe('REVIEW_REQUIRED');
    expect(existsSync(acceptedAbs(page01.id, atomicArtifactId))).toBe(false);
    // برهان التراجع: الصف الذي أدخلته الحقنة الرامية غير موجود على القرص
    const thrownId = historyRowIds[historyRowIds.length - 1]!;
    expect(historyRowIds.length).toBe(idsBefore + 1); // الحقنة أدخلت ثم رمت
    const survived = projDb
      .prepare(`SELECT COUNT(*) AS c FROM history WHERE id = ?`)
      .get(thrownId) as { c: number };
    expect(survived.c).toBe(0); // التراجع ابتلعه
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10ب) التعشيش savepoint — زند RAISE على إدراج المراجعة + قبول تعافٍ
  // ─────────────────────────────────────────────────────────────────────
  it('atomicity-review-trigger-savepoint: زند ABORT على cleanup_reviews يفجّر معاملة المتجر داخل الخارجية ⇒ تراجع التاريخ أيضاً ثم تعافٍ ناجح', () => {
    const historyBefore = countAcceptHistory(page01.id);
    const abortTrigger = 'trg_comp_review_abort';
    projDb.exec(
      `CREATE TRIGGER ${abortTrigger} AFTER INSERT ON cleanup_reviews ` +
        `BEGIN SELECT RAISE(ABORT, 'COMPOSITION-TEST-REVIEW-ABORT'); END`,
    );
    const idsBefore = historyRowIds.length;
    try {
      // معاملة المتجر (recordCleanupReview) تُفتح savepoint داخل معاملة المحرك:
      // إدراج المراجعة يفجّر الزند ⇒ الداخلية تتراجع وترمي ⇒ الخارجية تتراجع
      // بصف التاريخ الذي أُدرج قبلها — برهان أن التعشيش savepoint فعّال
      // (لو كانت معاملة المتجر مستقلة لنجا صف المراجعة من التراجع).
      expect(() =>
        runCompositionAccept(projDb, meta.dirPath, atomicArtifactId, { reviewer: 'user' }, { writeHistory: plainWriteHistory }),
      ).toThrow(/COMPOSITION-TEST-REVIEW-ABORT/);
    } finally {
      projDb.exec(`DROP TRIGGER IF EXISTS ${abortTrigger}`);
    }

    // التراجع الكلي: صف التاريخ (الذي سبق معاملة المتجر) ابتُلع هو أيضاً
    expect(countAcceptHistory(page01.id)).toBe(historyBefore);
    const rowMid = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === atomicArtifactId)!;
    expect(rowMid.status).toBe('CANDIDATE');
    expect(listCleanupReviews(projDb, atomicArtifactId)).toEqual([]);
    expect(existsSync(acceptedAbs(page01.id, atomicArtifactId))).toBe(false);
    const plainId = historyRowIds[historyRowIds.length - 1]!;
    expect(historyRowIds.length).toBe(idsBefore + 1); // الحقنة أدخلت قبل الانفجار
    const survived = projDb
      .prepare(`SELECT COUNT(*) AS c FROM history WHERE id = ?`)
      .get(plainId) as { c: number };
    expect(survived.c).toBe(0); // التراجع الخارجي ابتلعه — هذا هو برهان التعشيش

    // قبول التعافٍ فوق نفس المصنوع — الفشلان لم يستهلكا الترقية ولا المرشح
    const beforeCalls = injectedHistoryCalls;
    const result = runCompositionAccept(
      projDb, meta.dirPath, atomicArtifactId, { reviewer: 'user' }, { writeHistory: countingWriteHistory },
    );
    expect(injectedHistoryCalls).toBe(beforeCalls + 1);
    expect(countAcceptHistory(page01.id)).toBe(historyBefore + 1);
    // الإزاحة الشفافة: المقبول الحيّ السابق على page01 هو مصنوع المسار السعيد
    expect(result.previousAcceptedArtifactId).toBe(happyArtifactId);
    const afterHappy = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === happyArtifactId)!;
    expect(afterHappy.supersededBy).toBe(atomicArtifactId);
    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === atomicArtifactId)!;
    expect(row.status).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, atomicJobId, meta.id)!.status).toBe('ACCEPTED');
    expect(readFileSync(acceptedAbs(page01.id, atomicArtifactId)).equals(readFileSync(candidateAbs(atomicJobId, page01.id)))).toBe(true);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (11) الختام صفر-شبكة — الخناق والأصول والعطلة ولا حطام
  // ─────────────────────────────────────────────────────────────────────
  it('zero-network-and-untouched: fetch لم يُستدعَ والأصول الثلاثة وملفات العطلة المصدر ببصماتها ولا حطام .tmp', () => {
    // صفر نداء شبكي فعلي طوال البطارية — العدّاد لم يتحرك مرة واحدة
    expect(fetchCalls).toBe(0);
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
    expect(fetchCalls).toBe(1); // الاستدعاء الاستفزازي وحده

    // الأصول الثلاثة لم تُمسّ بعد البطارية كلها (NFR-T5-001)
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
    expect(sha256File(page02.originalPath)).toBe(originalSha02);
    expect(sha256File(page03.originalPath)).toBe(originalSha03);

    // ملفات العطلة المصدر لم تتغير — بصمة القرص = بصمة البيان حرفياً
    expect(sha256File(join(CORPUS_DIR, CASE_BG01.page))).toBe(CASE_BG01.pageSha256);
    expect(sha256File(join(CORPUS_DIR, CASE_BG02.page))).toBe(CASE_BG02.pageSha256);
    expect(sha256File(join(CORPUS_DIR, CASE_BG20.page))).toBe(CASE_BG20.pageSha256);

    // لا حطام .tmp في المشروع كله (كتابة المخزن tmp→rename لا تترك أثراً)
    expect(collectTmpDebris(meta.dirPath)).toEqual([]);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (12) مسح ساكن — عزل المحرك ولا ترقية ذاتية
  // ─────────────────────────────────────────────────────────────────────
  it('static-isolation-scan: مصدر المحرك لا يستورد المحركات الثلاث ولا يستدعيها ولا يرقّي الحالة بنفسه', () => {
    // عزل 13-…: لا استيراد من المحركات الثلاث (ساكن أو ديناميكي — محدد الوحدة
    // الحرفي لا يظهر في المصدر إطلاقاً؛ الإشارات النصية الوحيدة تعليقات إحالة).
    expect(ENGINE_SRC).not.toContain(`'./textRemoval'`);
    expect(ENGINE_SRC).not.toContain(`'./bubbleCleanup'`);
    expect(ENGINE_SRC).not.toContain(`'./backgroundRestoration'`);
    // ولا استدعاء لدوالها الأمامية
    expect(ENGINE_SRC).not.toMatch(/\brunTextRemoval\s*\(/);
    expect(ENGINE_SRC).not.toMatch(/\brunBubbleCleanup\s*\(/);
    expect(ENGINE_SRC).not.toMatch(/\brunBackgroundRestoration\s*\(/);
    // لا ترقية ذاتية: المحرك لا يستدعي setCleanupJobStatus إطلاقاً — الترقية
    // فعل منادٍ مستقل (قانون 3 في ترويسة المحرك)؛ قراءة REVIEW_REQUIRED في
    // البوابة 2 حسبٌ لا كتابة.
    expect(ENGINE_SRC).not.toContain('setCleanupJobStatus');
  });

  // ─────────────────────────────────────────────────────────────────────
  // الختام — دفتر الحساب الكامل (كل مقبول بمراجعته وملفه وإزاحته)
  // ─────────────────────────────────────────────────────────────────────
  it('final-ledger: ستة قبولات = ست مراجعات = ستة صفوف تاريخ = ست نداءات حقنة، ومقبول حيّ واحد لكل صفحة', () => {
    // الحقنة نُاديت مرة لكل معاملة قبول ناجحة حصراً (قانون 9 — العدّ الختامي)
    expect(injectedHistoryCalls).toBe(6);

    let acceptedTotal = 0;
    for (const page of [page01, page02, page03]) {
      const st = readCleanupState(projDb, page.id, meta.id);
      const accepted = st.artifacts.filter((a) => a.status === 'ACCEPTED');
      acceptedTotal += accepted.length;
      for (const a of accepted) {
        // كل مقبول تقابه مراجعة ACCEPTED واحدة بالضبط (لا أيتام ولا ازدواج)
        expect(
          listCleanupReviews(projDb, a.id).filter((r) => r.decision === 'ACCEPTED'),
          `${page.id}/${a.id}`,
        ).toHaveLength(1);
        // المقبول ≡ المرشح بتّياً (نسخة قرص مستقلة ببايتات مطابقة)
        expect(
          readFileSync(acceptedAbs(page.id, a.id)).equals(readFileSync(join(meta.dirPath, a.filePath))),
          `${page.id}/${a.id}`,
        ).toBe(true);
      }
      // مقبول حيّ واحد حصراً لنطاق (الصفحة، الدور 'clean') — آخر وافد يفوز
      const live = accepted.filter((a) => a.supersededBy === null);
      expect(live, page.id).toHaveLength(1);
    }
    expect(acceptedTotal).toBe(6); // page01×2 (سعيد + ذرّية) + page02×2 + page03×2
    expect(liveWinner(page01)).toBe(atomicArtifactId);
    expect(liveWinner(page02)).toBe(b2ArtifactId);
    expect(liveWinner(page03)).toBe(w2ArtifactId);

    // ستة صفوف تاريخ cleanup:accept — مرة لكل قبول ناجح لا غير
    const histCount = projDb
      .prepare(`SELECT COUNT(*) AS c FROM history WHERE kind = 'cleanup:accept'`)
      .get() as { c: number };
    expect(histCount.c).toBe(6);

    // الأصول الثلاثة ببصماتها بعد كل شيء
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
    expect(sha256File(page02.originalPath)).toBe(originalSha02);
    expect(sha256File(page03.originalPath)).toBe(originalSha03);
  });

  /** معرّف المقبول الحيّ الوحيد لصفحة (role='clean'). */
  function liveWinner(page: Page): string {
    const live = listCleanupArtifacts(projDb, page.id, meta.id, {
      role: 'clean',
      status: 'ACCEPTED',
    }).filter((a) => a.supersededBy === null);
    expect(live).toHaveLength(1);
    return live[0]!.id;
  }
});
