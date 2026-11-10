// ═══════════════════════════════════════════════════════════════════════════
// مسار مخزن إزالة النص — دورة حياة كاملة عبر runTextRemoval (STAGE 05 · PHASE 10
// · FR-T5-001 صف 10 · I09). مشروع حقيقي في tmp يستورد صفحات العطلة الحقيقية
// (tests/fixtures/corpus/text-removal/ — البيان يُقرأ حرفياً داخل التشغيلة) ثم:
//
//  (1) مسار المنطقة السعيد ⇒ CANDIDATE بمسار flat-fill + مصنوع على القرص بأبعاد
//      الصفحة + لقطة الطلب القابلة لإعادة التشغيل + الأصل لم يُمسّ (NFR-T5-001).
//  (2) الرفض الأمين needs-cloud (TR-07 — النقش النقطي): مهمة FAILED بلا مصنوع
//      وعمود الخطأ يحمل الكود المصنَّف حرفياً.
//  (3) القفل: منطقة مقفلة ⇒ MASK_REGION_LOCKED؛ التجاوز الصريح وحده يجيز.
//  (4) TOCTOU: القفل بين الإنشاء والتشغيل — إعادة قراءة وقت التوزيع تصطاده.
//  (5) المرساة: تلاعب بـ pages.hash ⇒ ANCHOR_STALE (بصمة الأصل هي الحكم).
//  (6) نمط مستند القناع: zone mode — التعبئة = قناع المستخدم حرفياً
//      (affectedPx == البكسلات المرسومة) وmaskVersionId = النسخة المستخدمة.
//  (7) قصّ الحماية: مستند protect فوق جزء من الحبر ⇒ affectedPx أصغر وحبر
//      المحمي باقٍ ببايتاته الأصلية في المرشّح.
//  (8) NO_INK: منطقة فوق خلفية مسطحة خالية من الحبر ⇒ رفض مصنَّف.
//  (9) السحابة بصدق: (أ) بلا مزود مفعّل ⇒ AI_CAPABILITY_MISSING؛ (ب) بلا
//      اعتماديات ⇒ رمي قبل إنشاء المهمة (لا صف مهمة أصلاً)؛ (ج) الوهمي المفعّل
//      ⇒ CANDIDATE بصدى بتّي ووسم «نتيجة وهمية» محفوظاً حرفياً (§20/صف 33).
// (10) إعادة التشغيل = مهمة جديدة (مرشّحان في مجلدين — لا CANDIDATE_EXISTS).
// (11) المراجعة بعد المحرك: REVIEW_REQUIRED ثم قبولان متتاليان ⇒ إزاحة
//      المقبول السابق (supersede) ونسخة قرص مستقلة تحت accepted/.
// (12) الخناق: fetch مخنوق برمي صاخب طوال البطارية — المسارات التقليدية
//      والرفض لا تلمس الشبكة إطلاقاً (صفر شبكة P08 §5).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, RegionType } from '@shared/domain/types';
import type { Page, ProjectMeta } from '@shared/domain/types';
import type { MaskStroke } from '@shared/editor/ballon';
import { TEXT_REMOVAL_BOUNDS, TEXT_REMOVAL_ENGINE_VERSION } from '@shared/cleaning/textRemoval';
import { runTextRemoval } from '@main/services/cleaning/textRemoval';
import type { TextRemovalOutcome } from '@main/services/cleaning/textRemoval';
import {
  getCleanupJob,
  listCleanupArtifacts,
  listCleanupJobs,
  readCleanupState,
  recordCleanupReview,
  setCleanupJobStatus,
} from '@main/services/cleaning/cleanupStore';
import { applyMaskEdit, createMaskDocument, getMaskDocumentState } from '@main/services/cleaning/maskEditor';
import { decodeImagePng } from '@main/services/cleaning/traditionalEngine';
import { ImportService } from '@main/services/import/importService';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import { InMemoryCleaningCallLedger } from '@main/services/ai/cleaningInpaint';
import { makeContext, type TestContext } from '../helpers/context';

// ── العطلة (تُقرأ حرفياً — الإحداثيات مصدرها البيان لا أرقام مثبتة هنا) ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'text-removal');

interface CorpusRegion {
  regionId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  polygon: number[][] | null;
  locked: boolean;
  textRects: number[][];
  expectRoute: string;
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
  cases: CorpusCase[];
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const CASE_TR01 = MANIFEST.cases.find((c) => c.caseId === 'TR-01')!;
const CASE_TR07 = MANIFEST.cases.find((c) => c.caseId === 'TR-07')!;
const REGION_TR01 = CASE_TR01.regions[0]!;
const REGION_TR07 = CASE_TR07.regions[0]!;

/** وسم الوهمي الملزم (§20/صف 33) — يُطالب بحفظه حرفياً في providerMeta.warnings. */
const MOCK_WARNING = 'نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)';

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** bbox البيان [x,y,w,h] ⇒ شكل عمود regions JSON. */
function bboxOf(r: CorpusRegion): BBox {
  return { x: r.bbox[0]!, y: r.bbox[1]!, w: r.bbox[2]!, h: r.bbox[3]! };
}

/** صف منطقة خام (نمط p23-pipeline-regressions/runtime) — البادئ يقرؤه وقت التوزيع. */
function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  type: string,
  bbox: BBox,
  locked: 0 | 1,
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, ?, ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, type, JSON.stringify(bbox), locked);
}

/** ضربة مستطيل مثبتة (radius إلزامي في العقد ولا تستهلكه rect). */
function rectStroke(x: number, y: number, w: number, h: number): MaskStroke {
  return { tool: 'rect', points: [], radius: 1, box: { x, y, w, h } };
}

describe('التنظيف: مسار مخزن إزالة النص — دورة حياة كاملة على مشروع حقيقي (FR-T5-001)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page01: Page;
  let page07: Page;
  let regionR1: string;
  let region07: string;
  let originalSha01 = '';
  let originalSha07 = '';
  // ناتجا إعادة التشغيل (اختبار 10) — يستهلكهما اختبار المراجعة (11) بالترتيب
  let reexecFirst: TextRemovalOutcome | null = null;
  let reexecSecond: TextRemovalOutcome | null = null;

  beforeAll(async () => {
    // الخناق العالمي أولاً: المسارات التقليدية والرفض صفر شبكة حصراً؛ المسار
    // السحابي هنا وهمي حصراً — أي شبكة حقيقية تُفشل البطارية بصوت عالٍ.
    vi.stubGlobal('fetch', () => {
      throw new Error('ZERO-NETWORK: text-removal store-path never hits real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع إزالة النص', 'editing');
    const chapter01 = ctx.projects.addChapter(meta.id, 'الفصل TR-01');
    const chapter07 = ctx.projects.addChapter(meta.id, 'الفصل TR-07');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    // استيراد صفحتي العطلة الحقيقيتين — كل واحدة في مجلد مصدر مستقل (بصمتان مختلفتان).
    for (const [chapterId, entry] of [
      [chapter01.id, CASE_TR01],
      [chapter07.id, CASE_TR07],
    ] as const) {
      const src = join(ctx.root, 'src', entry.caseId);
      mkdirSync(src, { recursive: true });
      copyFileSync(join(CORPUS_DIR, entry.page), join(src, entry.page));
      const report = await importer.importFolder(chapterId, src);
      expect(report.imported, entry.caseId).toEqual([entry.page]);
    }

    page01 = ctx.projects.listPages(projDb, chapter01.id)[0]!;
    page07 = ctx.projects.listPages(projDb, chapter07.id)[0]!;
    expect(page01.width).toBe(CASE_TR01.width);
    expect(page01.height).toBe(CASE_TR01.height);
    expect(page01.hash).toBe(CASE_TR01.pageSha256); // مرساة الاستيراد = بصمة البيان
    expect(page07.hash).toBe(CASE_TR07.pageSha256);

    // صفوف المناطق من البيان حرفياً — الشكل `${pageId}:r1` (نمط runtime).
    regionR1 = `${page01.id}:r1`;
    region07 = `${page07.id}:r1`;
    insertRegion(projDb, regionR1, page01.id, REGION_TR01.regionType, bboxOf(REGION_TR01), 0);
    insertRegion(projDb, region07, page07.id, REGION_TR07.regionType, bboxOf(REGION_TR07), 0);

    // بصمة الأصلين قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
    originalSha01 = sha256File(page01.originalPath);
    originalSha07 = sha256File(page07.originalPath);
  }, 90000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  /** تشغيل تقليدي على منطقة صفحات TR-01. */
  function runTraditional(pageId: string, regionId: string, extra: Record<string, unknown> = {}): Promise<TextRemovalOutcome> {
    return runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId,
      regionId,
      method: 'traditional',
      ...extra,
    });
  }

  // ─────────────────────────────────────────────────────────────────────
  // (1) مسار المنطقة السعيد — CANDIDATE بمسار flat-fill
  // ─────────────────────────────────────────────────────────────────────
  it('region-happy-path: TR-01:r1 ⇒ CANDIDATE بمسار flat-fill ومصنوع بأبعاد الصفحة ولقطة طلب كاملة والأصل لم يُمسّ', async () => {
    const outcome = await runTraditional(page01.id, regionR1);
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');
    expect(outcome.error).toBeNull();
    expect(outcome.affectedPx).toBeGreaterThan(0);
    expect(outcome.fillColor).not.toBeNull();

    // المرشّح تحت مجلد المهمة الحصرية (write-once لكل مهمة)
    expect(outcome.candidateRelPath).toBe(`assets/cleanup/candidates/${outcome.jobId}/${page01.id}.png`);
    expect(existsSync(join(meta.dirPath, outcome.candidateRelPath!))).toBe(true);
    expect(existsSync(`${join(meta.dirPath, outcome.candidateRelPath!)}.tmp`)).toBe(false);

    // صف المصنوع: الدور والمرساة وميتا المزود التقليدي
    const artifacts = listCleanupArtifacts(projDb, page01.id, meta.id);
    const row = artifacts.find((a) => a.id === outcome.artifactId);
    expect(row).toBeDefined();
    expect(row!.role).toBe('clean');
    expect(row!.inputHash).toBe(page01.hash);
    expect(row!.providerId).toBeNull();
    expect(row!.costUsd).toBeNull();
    expect(row!.providerMeta).toMatchObject({
      engine: 'traditional',
      route: 'flat-fill',
      textRemovalEngineVersion: TEXT_REMOVAL_ENGINE_VERSION,
      fillColor: outcome.fillColor,
    });
    expect(row!.sha256).toBe(sha256File(join(meta.dirPath, row!.filePath)));

    // المرشّح على القرص يُفكّ بأبعاد الصفحة حرفياً
    const decoded = await decodeImagePng(new Uint8Array(readFileSync(join(meta.dirPath, outcome.candidateRelPath!))));
    expect(decoded.width).toBe(page01.width);
    expect(decoded.height).toBe(page01.height);

    // لقطة الطلب (10-23): إعادة التشغيل الممكنة — المنطقة والهندسة والحدود والإصدار
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id);
    expect(jobRow).not.toBeNull();
    expect(jobRow!.status).toBe('CANDIDATE');
    expect(jobRow!.method).toBe('traditional');
    expect(jobRow!.intent).toBe('text-removal');
    expect(jobRow!.scope).toBe('region');
    expect(jobRow!.regionIds).toEqual([regionR1]);
    expect(jobRow!.imageHash).toBe(page01.hash);
    expect(jobRow!.error).toBeNull();
    expect(jobRow!.startedAt).toBeTruthy(); // RUNNING ختم البدء
    expect(jobRow!.endedAt).toBeNull(); // CANDIDATE ليست محطة
    const req = jobRow!.request;
    expect(req.zone).toBe('region');
    expect(req.regionId).toBe(regionR1);
    expect(req.regionType).toBe(REGION_TR01.regionType);
    expect(req.bbox).toEqual(bboxOf(REGION_TR01));
    expect(req.polygon).toBeNull();
    expect(req.locked).toBe(false);
    expect(req.method).toBe('traditional');
    expect(req.bounds).toEqual({ ...TEXT_REMOVAL_BOUNDS });
    expect(req.engineVersion).toBe(TEXT_REMOVAL_ENGINE_VERSION);

    // الحالة المقروءة تعرض المهمة CANDIDATE مع مصنوعها
    const state = readCleanupState(projDb, page01.id, meta.id);
    expect(state.jobs.find((j) => j.id === outcome.jobId)?.status).toBe('CANDIDATE');
    expect(state.artifacts.find((a) => a.id === outcome.artifactId)?.status).toBe('CANDIDATE');

    // الأصل لم يُمسّ (NFR-T5-001)
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) الرفض الأمين needs-cloud (TR-07 — النقش النقطي)
  // ─────────────────────────────────────────────────────────────────────
  it('needs-cloud-honest-refusal: TR-07 ⇒ FAILED بمسار needs-cloud بلا أي مصنوع والكود في عمود الخطأ', async () => {
    const outcome = await runTraditional(page07.id, region07);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('needs-cloud');
    expect(outcome.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(outcome.artifactId).toBeNull();
    expect(outcome.candidateRelPath).toBeNull();
    expect(outcome.affectedPx).toBe(0);

    // لا مصنوع للصفحة إطلاقاً + المهمة FAILED بخطأها المصنَّف
    expect(listCleanupArtifacts(projDb, page07.id, meta.id)).toEqual([]);
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id);
    expect(jobRow!.status).toBe('FAILED');
    expect(jobRow!.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(jobRow!.endedAt).not.toBeNull(); // FAILED محطة

    // الأصل لم يُمسّ رغم الرفض
    expect(sha256File(page07.originalPath)).toBe(originalSha07);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) القفل — الرفض والتجاوز الصريح
  // ─────────────────────────────────────────────────────────────────────
  it('locked-region: منطقة مقفلة ⇒ MASK_REGION_LOCKED؛ وoverrideLocked وحده يجيزها إلى CANDIDATE', async () => {
    const lockedId = `${page01.id}:r-lock`;
    insertRegion(projDb, lockedId, page01.id, REGION_TR01.regionType, bboxOf(REGION_TR01), 1);

    const refused = await runTraditional(page01.id, lockedId);
    expect(refused.status).toBe('FAILED');
    expect(refused.route).toBe('needs-cloud'); // اصطلاح المسار قبل تحديده (تقليدية)
    expect(refused.error).toBe(`MASK_REGION_LOCKED:${lockedId}`);
    expect(refused.artifactId).toBeNull();
    expect(getCleanupJob(projDb, refused.jobId, meta.id)!.error).toBe(`MASK_REGION_LOCKED:${lockedId}`);

    // التجاوز الصريح وحده يجيز — نفس الهندسة ⇒ CANDIDATE بمسار flat-fill
    const allowed = await runTraditional(page01.id, lockedId, { overrideLocked: true });
    expect(allowed.status).toBe('CANDIDATE');
    expect(allowed.route).toBe('flat-fill');
    expect(allowed.error).toBeNull();
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) TOCTOU — القفل بين الإنشاء والتشغيل (إعادة القراءة وقت التوزيع)
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-lock-race: منطقة تُنشأ مفتوحة ثم تُقفل قبل التشغيل ⇒ الرفض وقت التوزيع', async () => {
    const raceId = `${page01.id}:r-toctou`;
    insertRegion(projDb, raceId, page01.id, REGION_TR01.regionType, bboxOf(REGION_TR01), 0);
    // القفل يدخل بعد إنشاء الصف وقبل runTextRemoval — البادئ يعيد قراءة الصف
    // وقت التوزيع (readRegionRow داخل المهمة) لا عند بناء اللقطة.
    projDb.prepare(`UPDATE regions SET locked = 1 WHERE id = ?`).run(raceId);

    const outcome = await runTraditional(page01.id, raceId);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe(`MASK_REGION_LOCKED:${raceId}`);
    expect(outcome.artifactId).toBeNull();
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) المرساة — بصمة الأصل هي الحكم
  // ─────────────────────────────────────────────────────────────────────
  it('anchor-stale: تلاعب بـ pages.hash ⇒ FAILED ANCHOR_STALE (الملف على القرص هو الحكم)', async () => {
    const anchorId = `${page01.id}:r-anchor`;
    insertRegion(projDb, anchorId, page01.id, REGION_TR01.regionType, bboxOf(REGION_TR01), 0);
    const tampered = `${'deadbeef'.repeat(8)}`;
    projDb.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(tampered, page01.id);
    try {
      const outcome = await runTraditional(page01.id, anchorId);
      expect(outcome.status).toBe('FAILED');
      expect(outcome.error).toBe(`ANCHOR_STALE:${page01.id}`);
      expect(outcome.artifactId).toBeNull();
      expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.status).toBe('FAILED');
    } finally {
      // إعادة البصمة الصادقة — بقية البطارية تعتمد عليها
      projDb.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(page01.hash, page01.id);
    }
    // الملف نفسه لم يُلمس — التلاعب كان في القاعدة حصراً
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) نمط مستند القناع — zone mode: التعبئة = قناع المستخدم حرفياً
  // ─────────────────────────────────────────────────────────────────────
  it('mask-doc-mode: مستند قناع بضربة فوق كتلة النص ⇒ CANDIDATE وaffectedPx = البكسلات المرسومة وmaskVersionId = النسخة', async () => {
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page01.id,
      regionId: null,
      kind: 'inpaint',
      imageHash: page01.hash,
      width: page01.width,
      height: page01.height,
      actor: 'user',
    });
    // ضربة مستطيلة فوق منطقة البيان كلها (كتلة النص) — v2 هي النشطة
    const stroke = rectStroke(REGION_TR01.bbox[0]!, REGION_TR01.bbox[1]!, REGION_TR01.bbox[2]!, REGION_TR01.bbox[3]!);
    const v2 = await applyMaskEdit(
      projDb,
      meta.dirPath,
      created.document.id,
      { change: 'stroke', params: { strokes: [stroke], combine: 'merge' } },
      { actor: 'user' },
    );
    const paintedPx = REGION_TR01.bbox[2]! * REGION_TR01.bbox[3]!;
    expect(v2.paintedPx).toBe(paintedPx);
    const activeVersionId = getMaskDocumentState(projDb, created.document.id)!.activeVersionId;
    expect(activeVersionId).toBe(v2.id);

    const outcome = await runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page01.id,
      maskDocumentId: created.document.id,
      method: 'traditional',
    });
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');
    // نمط zone: كل بكسل مرسوم يُعبَّأ — لا إعادة كشف حبر
    expect(outcome.affectedPx).toBe(paintedPx);

    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === outcome.artifactId);
    expect(row!.maskVersionId).toBe(activeVersionId);
    // لقطة الطلب في نمط المستند: zone='mask-doc' بلا منطقة مرتبطة
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.request.zone).toBe('mask-doc');
    expect(jobRow.request.maskDocumentId).toBe(created.document.id);
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) NO_INK — منطقة خالية من الحبر (تسبق اختبارات الحماية: بلا مستندات protect بعد)
  // ─────────────────────────────────────────────────────────────────────
  it('no-ink: منطقة فوق خلفية مسطحة خالية من الحبر ⇒ FAILED TEXT_REMOVAL_NO_INK', async () => {
    const noinkId = `${page01.id}:r-noink`;
    // منطقة أسفل يسار الصفحة — خلفية مسطحة نقية (خارج أي فقاعة/نص في العطلة)
    insertRegion(projDb, noinkId, page01.id, 'dialogue', { x: 100, y: 900, w: 120, h: 90 }, 0);

    const outcome = await runTraditional(page01.id, noinkId);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe('TEXT_REMOVAL_NO_INK');
    expect(outcome.affectedPx).toBe(0);
    expect(outcome.artifactId).toBeNull();
    expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.error).toBe('TEXT_REMOVAL_NO_INK');
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (9أ) السحابة بلا مزود مفعّل — رفض مصنَّف بلا شبكة
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-no-provider: اعتماديات حقيقية بلا مزود مفعّل ⇒ FAILED AI_CAPABILITY_MISSING بلا مصنوع', async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const usage = new InMemoryUsageStore();
    // تعطيل صريح للوهمي — الاختبار مستقل عن ترتيب التشغيلة (appDb مشترك)
    const mockSeeded = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mockSeeded, enabled: false });
    expect(registry.list().every((p) => !p.enabled)).toBe(true); // لا مزود مفعّل إطلاقاً

    const outcome = await runTextRemoval(
      projDb,
      meta.dirPath,
      { projectId: meta.id, pageId: page01.id, regionId: regionR1, method: 'cloud-inpainting' },
      { registry, usage },
    );
    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toContain('AI_CAPABILITY_MISSING');
    expect(outcome.artifactId).toBeNull();
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.status).toBe('FAILED');
    // الخناق مسلّح: أي نداء شبكي كان سيرمي ZERO-NETWORK ويفشل الاختبار بصوت أعلى
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (9ب) الطريقة السحابية بلا اعتماديات — رمي قبل إنشاء المهمة
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-no-deps: method=cloud-inpainting بلا deps ⇒ رمي CLOUD_PARAMS_INVALID@deps قبل أي صف مهمة', async () => {
    const jobsBefore = listCleanupJobs(projDb, page01.id, meta.id).length;
    await expect(
      runTextRemoval(projDb, meta.dirPath, {
        projectId: meta.id,
        pageId: page01.id,
        regionId: regionR1,
        method: 'cloud-inpainting',
      }),
    ).rejects.toThrow('TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@deps');
    // لا مهمة أُنشئت أصلاً — الرمي سابق للإدراج (بوابة المدقق الأولى)
    expect(listCleanupJobs(projDb, page01.id, meta.id)).toHaveLength(jobsBefore);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (9ج) الوهمي المفعّل — صدى بتّي موسوم (§20/صف 33)
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-mock-echo: الوهمي المفعّل ⇒ CANDIDATE بصدى بتّي ووسم وهمي محفوظ حرفياً ودفتر كامل', async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    const outcome = await runTextRemoval(
      projDb,
      meta.dirPath,
      { projectId: meta.id, pageId: page01.id, regionId: regionR1, method: 'cloud-inpainting' },
      { registry, usage, ledger },
    );
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBeNull();

    // affectedPx في المسار السحابي = بكسلات القناع كاملة (المنطقة كلها للمزود)
    expect(outcome.affectedPx).toBe(REGION_TR01.bbox[2]! * REGION_TR01.bbox[3]!);

    // الصدى البتّي: مرشّح الوهمي = بايتات الأصل كما دخلت (identity echo)
    const candidateAbs = join(meta.dirPath, outcome.candidateRelPath!);
    expect(Buffer.from(readFileSync(candidateAbs)).equals(Buffer.from(readFileSync(page01.originalPath)))).toBe(true);

    // ميتا المزود: الوهمية موسومة + التحذير محفوظ حرفياً (انضباط صف 33)
    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === outcome.artifactId)!;
    expect(row.providerId).toBe('mock');
    expect(row.providerMeta).toMatchObject({
      mock: true,
      route: 'cloud-dispatch',
      semanticsApplied: 'alpha255-repaint',
    });
    const warnings = row.providerMeta.warnings as unknown[];
    expect(Array.isArray(warnings)).toBe(true);
    expect(warnings).toContain(MOCK_WARNING); // حرفياً — لا إعادة صياغة ولا إزالة

    // الدفتر: pending قبل الإرسال ثم settled-ok — بمُعرّفات الميزانية الحرفية
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok']);
    expect(ledger.rows[0]!.ledgerId).toBe(`cj:${outcome.jobId}`);
    expect(ledger.rows[0]!.singleFlightKey).toBe(`${outcome.jobId}:${page01.id}:${regionR1}`);
    expect(usage.rows).toHaveLength(1);
    expect(usage.rows[0]).toMatchObject({ status: 'ok', providerId: 'mock', images: 1 });
    // الوهمي بلا تكلفة — costUsd فارغ لا رقم مُختلق
    expect(row.costUsd).toBeNull();
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10) إعادة التشغيل = مهمة جديدة (لا CANDIDATE_EXISTS)
  // ─────────────────────────────────────────────────────────────────────
  it('re-execution-new-job: نفس المنطقة مرتين ⇒ معرّفا مهمتين مختلفان وكلاهما CANDIDATE في مجلدين', async () => {
    const first = await runTraditional(page01.id, regionR1);
    const second = await runTraditional(page01.id, regionR1);
    expect(first.status).toBe('CANDIDATE');
    expect(second.status).toBe('CANDIDATE');
    expect(first.jobId).not.toBe(second.jobId);
    expect(first.artifactId).not.toBe(second.artifactId);
    // المرشّحان في مجلدين مستقلين — لا دهس ولا تصادم
    expect(existsSync(join(meta.dirPath, first.candidateRelPath!))).toBe(true);
    expect(existsSync(join(meta.dirPath, second.candidateRelPath!))).toBe(true);
    expect(first.candidateRelPath).not.toBe(second.candidateRelPath);
    // تحفظ الناتجين للمراجعة (الاختبار التالي يستهلكهما بالترتيب)
    reexecFirst = first;
    reexecSecond = second;
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (11) المراجعة بعد المحرك — قبولان ⇒ إزاحة وsupersede
  // ─────────────────────────────────────────────────────────────────────
  it('review-flow-after-engine: REVIEW_REQUIRED ثم قبولان ⇒ ACCEPTED بإزاحة المقبول السابق ونسخة قرص مستقلة', async () => {
    expect(reexecFirst).not.toBeNull();
    expect(reexecSecond).not.toBeNull();
    const jobIdA = reexecFirst!.jobId;
    const jobIdB = reexecSecond!.jobId;
    const artifactA = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === jobIdA)!;
    const artifactB = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === jobIdB)!;
    expect(artifactA.status).toBe('CANDIDATE');
    expect(artifactB.status).toBe('CANDIDATE');

    // القبول الأول — لا إزاحة (لا حيّ سابق)
    setCleanupJobStatus(projDb, jobIdA, 'REVIEW_REQUIRED');
    const reviewA = recordCleanupReview(projDb, meta.dirPath, artifactA.id, {
      decision: 'ACCEPTED',
      reviewer: 'user',
      reason: 'نظيف',
      issues: [],
    });
    expect(reviewA.decision).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, jobIdA, meta.id)!.status).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, jobIdA, meta.id)!.endedAt).not.toBeNull();
    const acceptedFileA = join(meta.dirPath, 'assets', 'cleanup', 'accepted', page01.id, `${artifactA.id}.png`);
    expect(existsSync(acceptedFileA)).toBe(true);
    expect(readFileSync(acceptedFileA).equals(readFileSync(join(meta.dirPath, artifactA.filePath)))).toBe(true);

    // القبول الثاني — إزاحة المقبول الحيّ السابق (supersede semantics)
    setCleanupJobStatus(projDb, jobIdB, 'REVIEW_REQUIRED');
    recordCleanupReview(projDb, meta.dirPath, artifactB.id, { decision: 'ACCEPTED', reviewer: 'user' });
    const afterA = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === artifactA.id)!;
    const afterB = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === artifactB.id)!;
    expect(afterA.status).toBe('ACCEPTED');
    expect(afterA.supersededBy).toBe(artifactB.id); // الإزاحة تشير إلى الوافد الجديد
    expect(afterB.status).toBe('ACCEPTED');
    expect(afterB.supersededBy).toBeNull(); // الحيّ الواحد
    expect(afterB.acceptedAt).not.toBeNull();
    expect(getCleanupJob(projDb, jobIdB, meta.id)!.status).toBe('ACCEPTED');
    // الأصل ما زال لم يُمسّ بعد دورة المراجعة كاملة
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) قصّ الحماية — مستند protect فوق جزء من الحبر
  // ─────────────────────────────────────────────────────────────────────
  it('protect-reclip: مستند protect فوق جزء من كتلة النص ⇒ affectedPx أصغر وحبر المحمي باقٍ ببايتاته', async () => {
    // (أ) خط الأساس غير المحمي — لا مستندات protect على الصفحة بعد
    const baseline = await runTraditional(page01.id, regionR1);
    expect(baseline.status).toBe('CANDIDATE');
    const baselineAbs = join(meta.dirPath, baseline.candidateRelPath!);

    // (ب) مستند حماية فوق جزء من سطر النص الأول (البيان: textRects[0])
    const tr = REGION_TR01.textRects[0]!;
    const protectBox = { x: tr[0]! + 5, y: tr[1]! - 2, w: 60, h: tr[3]! + 4 };
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page01.id,
      regionId: null,
      kind: 'protect',
      imageHash: page01.hash,
      width: page01.width,
      height: page01.height,
      actor: 'user',
    });
    const v2 = await applyMaskEdit(
      projDb,
      meta.dirPath,
      created.document.id,
      { change: 'stroke', params: { strokes: [rectStroke(protectBox.x, protectBox.y, protectBox.w, protectBox.h)], combine: 'merge' } },
      { actor: 'user', rationale: 'حماية جزء من النص في اختبار التكامل' }, // التحرير المباشر لمستند protect يستلزم مبرراً
    );
    expect(v2.paintedPx).toBe(protectBox.w * protectBox.h);

    // (ج) التشغيل المحمي — القصّ يقلّل التعبئة
    const protectedRun = await runTraditional(page01.id, regionR1);
    expect(protectedRun.status).toBe('CANDIDATE');
    expect(protectedRun.route).toBe('flat-fill');
    expect(protectedRun.affectedPx).toBeLessThan(baseline.affectedPx);
    expect(protectedRun.affectedPx).toBeGreaterThan(0);

    // (د) المحاسبة البكسلية: مجموعتان منفصلتان حصراً —
    //     · حبر محمي: عُبِّئ في الأساس وبقي ببايتات الأصل في المحمي (غير فارغة)
    //     · تعبئة مشتركة: تغيّر في الاثنين وبنفس البايتات حرفياً (لون التعبئة نفسه —
    //       الحلقة لم تتغير) — أي بكسل تغيّر في المحمي دون تطابق مع الأساس يكسر العقد
    const baselinePng = await decodeImagePng(new Uint8Array(readFileSync(baselineAbs)));
    const protectedPng = await decodeImagePng(
      new Uint8Array(readFileSync(join(meta.dirPath, protectedRun.candidateRelPath!))),
    );
    const originalPng = await decodeImagePng(new Uint8Array(readFileSync(page01.originalPath)));
    let protectedInk = 0;
    let divergentFill = 0;
    let protectedChanged = 0;
    for (let p = 0; p < originalPng.rgba.length; p += 4) {
      const changedInBaseline =
        baselinePng.rgba[p] !== originalPng.rgba[p] ||
        baselinePng.rgba[p + 1] !== originalPng.rgba[p + 1] ||
        baselinePng.rgba[p + 2] !== originalPng.rgba[p + 2];
      if (!changedInBaseline) continue;
      const unchangedInProtected =
        protectedPng.rgba[p] === originalPng.rgba[p] &&
        protectedPng.rgba[p + 1] === originalPng.rgba[p + 1] &&
        protectedPng.rgba[p + 2] === originalPng.rgba[p + 2];
      if (unchangedInProtected) {
        protectedInk++; // حجبته الحماية ⇒ بقي أصلياً
        continue;
      }
      protectedChanged++;
      const sameFill =
        baselinePng.rgba[p] === protectedPng.rgba[p] &&
        baselinePng.rgba[p + 1] === protectedPng.rgba[p + 1] &&
        baselinePng.rgba[p + 2] === protectedPng.rgba[p + 2];
      if (!sameFill) divergentFill++;
    }
    expect(protectedInk).toBeGreaterThan(0); // الحماية غطت حبراً حقيقياً وبقيت بايتاته
    expect(divergentFill).toBe(0); // لا تعبئة divergent — نفس اللون حرفياً
    expect(protectedChanged).toBeGreaterThan(0); // الجزء غير المحمي عُبِّئ فعلاً
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (12) الخناق مسلّح طوال البطارية + الأصلان لم يُمسّا
  // ─────────────────────────────────────────────────────────────────────
  it('zero-network-armed-and-originals-untouched: fetch ما زال مخنوقاً والأصلان ببصمتيهما', () => {
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
    expect(sha256File(page07.originalPath)).toBe(originalSha07);
  });
});
