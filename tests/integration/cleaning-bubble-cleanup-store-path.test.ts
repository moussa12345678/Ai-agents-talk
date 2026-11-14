// ═══════════════════════════════════════════════════════════════════════════
// مسار مخزن تنظيف الفقاعات — دورة حياة كاملة عبر runBubbleCleanup (STAGE 05 ·
// PHASE 11 · FR-T5-002 صف 11 · K09). مشروع حقيقي في tmp يستورد صفحات عطلة
// الفقاعات الحقيقية (tests/fixtures/corpus/bubble-cleanup/ — البيان يُقرأ حرفياً
// داخل التشغيلة: مضلعات الفقاعات وحدودها من هناك لا أرقام مثبتة هنا) ثم:
//
//  (1) مسار المنطقة السعيد: BC-01:b1 بمضلع البيان ⇒ CANDIDATE بمسار flat-fill
//      ومصنوع على القرص بأبعاد الصفحة + لقطة الطلب القابلة لإعادة التشغيل
//      (polygon/bounds/engineVersion) + ميتا مزود كاملة (textureGuard/inkPx)
//      والأصل لم يُمسّ (NFR-T5-001).
//  (2) الرفض الأمين needs-cloud (BC-10 — النقش النقطي): مهمة FAILED بلا مصنوع
//      وعمود الخطأ يحمل الكود المصنَّف حرفياً مع سبب مرحلة الصفر
//      'interior-unreliable'.
//  (3) قانون الهندسة (التحكيم 11-2 — حرج): منطقة بصندوق فقط (polygon معدوم)
//      ⇒ BUBBLE_GEOMETRY_INSUFFICIENT — بوابة منع التسطيح؛ أبداً لا stampRect
//      ولا deriveDetectionPolygon.
//  (4) القفل: منطقة مقفلة ⇒ MASK_REGION_LOCKED؛ التجاوز الصريح وحده يجيز.
//  (5) TOCTOU: القفل بين الإنشاء والتشغيل — إعادة قراءة وقت التوزيع تصطاده.
//  (6) المرساة: تلاعب بـ pages.hash ⇒ ANCHOR_STALE (بصمة الأصل هي الحكم).
//  (7) حارس طفرة الإرسال (التحكيم 11-18): REGION_CHANGED_AT_DISPATCH مُثبَّت
//      وجوداً بمسح المصدر (وثيقة صدق: السباق الحقيقي يستلزم تعدد عمليات).
//  (8) نمط مستند القناع: قناع المستخدم كما هو (التحكيم 11-8) — affectedPx =
//      البكسلات المرسومة حرفياً وmaskVersionId = النسخة ولقطة zone='mask-doc'.
//  (9) NO_INK (11-10): فقاعة نظيفة أصلاً (زوج العطلة النظيف كصفحة) ⇒ رفض مصنَّف.
// (10) السحابة بصدق: (أ) بلا مزود مفعّل ⇒ AI_CAPABILITY_MISSING؛ (ب) بلا
//      اعتماديات ⇒ رمي قبل إنشاء المهمة (لا صف مهمة أصلاً)؛ (ج) الوهمي المفعّل
//      ⇒ CANDIDATE بصدى بتّي ووسم «نتيجة وهمية» محفوظاً حرفياً (§20/صف 33)
//      ودفتر النداءات مكتوب بمُعرّفات الميزانية الحرفية.
// (11) إعادة التشغيل = مهمة جديدة (مرشّحان في مجلدين — لا CANDIDATE_EXISTS).
// (12) المراجعة — تثبيت التركيب J8b (التحكيم 11-12): فقاعتا BC-02 (b1 ثم b2)
//      كلٌّ CANDIDATE ← REVIEW_REQUIRED ← ACCEPT؛ قبول b2 يزيح مقبول b1
//      (superseded_by) ويبقى صف ACCEPTED حيّ واحد لنطاق (الصفحة، الدور 'clean')
//      — دلالة الركيزة P05 الموروثة (last-accept-wins) موثّقة بشفافية: هذا
//      الاختبار يُثبِّت القيد ولا يصلحه (التركيب الحقيقي Phase 18/19).
// (13) قصّ الحماية: مستند protect فوق جزء من حبر النص ⇒ affectedPx أصغر وحبر
//      المحمي باقٍ ببايتاته الأصلية في المرشّح (صندوق الحماية مشتق من مدى
//      التعبئة الفعلي — لا إحداثيات مثبتة).
// (14) الخناق: fetch مخنوق برمي صاخب طوال البطارية وبعدّاد استدعاءات — صفر
//      نداء شبكي فعلي + الأصول الأربعة لم تُمسّ (صفر شبكة P08 §5).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, RegionType } from '@shared/domain/types';
import type { Page, ProjectMeta } from '@shared/domain/types';
import type { MaskStroke } from '@shared/editor/ballon';
import { BUBBLE_CLEANUP_BOUNDS, BUBBLE_CLEANUP_ENGINE_VERSION } from '@shared/cleaning/bubbleCleanup';
import { buildBubbleZoneMask, runBubbleCleanup } from '@main/services/cleaning/bubbleCleanup';
import type { BubbleCleanupOutcome } from '@main/services/cleaning/bubbleCleanup';
import { countMaskPixels } from '@main/services/editor/maskOps';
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

// ── مصدر المحرك (مسح ثابت لحارس 11-18 — نمط cleaning-*-offline الثابت) ──
const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'bubbleCleanup.ts');
const ENGINE_SRC = readFileSync(ENGINE_SOURCE, 'utf8');

// ── العطلة (تُقرأ حرفياً — الهندسة مصدرها البيان لا أرقام مثبتة هنا) ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'bubble-cleanup');

interface CorpusBubble {
  bubbleId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  bubblePolygon: number[][];
  borderWidth: number;
  tailPolygon: number[][] | null;
  interiorKind: string;
  expectRoute: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
}

interface CorpusCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
  bubbles: CorpusBubble[];
}

interface CorpusManifest {
  version: number;
  caseCount: number;
  bubbleCount: number;
  cases: CorpusCase[];
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const CASE_BC01 = MANIFEST.cases.find((c) => c.caseId === 'BC-01')!;
const CASE_BC02 = MANIFEST.cases.find((c) => c.caseId === 'BC-02')!;
const CASE_BC10 = MANIFEST.cases.find((c) => c.caseId === 'BC-10')!;
const BUBBLE01 = CASE_BC01.bubbles[0]!;
const BUBBLE02_B1 = CASE_BC02.bubbles[0]!;
const BUBBLE02_B2 = CASE_BC02.bubbles[1]!;
const BUBBLE10 = CASE_BC10.bubbles[0]!;

/** وسم الوهمي الملزم (§20/صف 33) — يُطالب بحفظه حرفياً في providerMeta.warnings. */
const MOCK_WARNING = 'نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)';

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** bbox البيان [x,y,w,h] ⇒ شكل عمود regions JSON. */
function bboxOf(b: CorpusBubble): BBox {
  return { x: b.bbox[0]!, y: b.bbox[1]!, w: b.bbox[2]!, h: b.bbox[3]! };
}

/**
 * صف منطقة خام (نمط p23-pipeline-regressions/runtime) — البادئ يقرؤه وقت التوزيع.
 * عمود polygon سلسلة JSON لمضلع الفقاعة (بثلاثة رؤوس فأكثر — قانون 11-2) أو NULL
 * لمنطقة الصندوق-فقط (اختبار البوابة).
 */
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

/** ضربة مضلع فوق فقاعة البيان (radius إلزامي في العقد ولا تستهلكه polygon). */
function polyStroke(polygon: number[][]): MaskStroke {
  return { tool: 'polygon', points: [], radius: 1, polygon };
}

/** ضربة مستطيل مثبتة (radius إلزامي في العقد ولا تستهلكه rect). */
function rectStroke(x: number, y: number, w: number, h: number): MaskStroke {
  return { tool: 'rect', points: [], radius: 1, box: { x, y, w, h } };
}

describe('التنظيف: مسار مخزن تنظيف الفقاعات — دورة حياة كاملة على مشروع حقيقي (FR-T5-002)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page01: Page;
  let page02: Page;
  let page10: Page;
  let pageClean: Page;
  let regionR1: string;
  let regionB1: string;
  let regionB2: string;
  let region10: string;
  let regionClean: string;
  let originalSha01 = '';
  let originalSha02 = '';
  let originalSha10 = '';
  let originalShaClean = '';
  // عدّاد نداءات الخناق — الاختبار الختامي يطالب بالصفر المطلق
  let fetchCalls = 0;

  beforeAll(async () => {
    // الخناق العالمي أولاً: المسارات التقليدية والرفض صفر شبكة حصراً؛ المسار
    // السحابي هنا وهمي حصداً — أي شبكة حقيقية تُفشل البطارية بصوت عالٍ.
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: bubble-cleanup store-path never hits real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع تنظيف الفقاعات', 'editing');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    // استيراد صفحات العطلة الأربع — كل واحدة في فصل ومجلد مصدر مستقل:
    // BC-01 الوسخ، BC-02 الوسخ (فقاعتان)، BC-10 الوسخ (نقش)، وزوج BC-01 النظيف
    // كصفحة مستقلة (فقاعة نظيفة أصلاً — بوابة NO_INK).
    const entries = [
      { case: CASE_BC01, file: CASE_BC01.page, label: 'BC-01' },
      { case: CASE_BC02, file: CASE_BC02.page, label: 'BC-02' },
      { case: CASE_BC10, file: CASE_BC10.page, label: 'BC-10' },
      { case: CASE_BC01, file: CASE_BC01.page.replace(/\.png$/, '.clean.png'), label: 'BC-01-clean' },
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
    page10 = ctx.projects.listPages(projDb, chapters[2]!.id)[0]!;
    pageClean = ctx.projects.listPages(projDb, chapters[3]!.id)[0]!;
    expect(page01.width).toBe(CASE_BC01.width);
    expect(page01.height).toBe(CASE_BC01.height);
    expect(page01.hash).toBe(CASE_BC01.pageSha256); // مرساة الاستيراد = بصمة البيان
    expect(page02.hash).toBe(CASE_BC02.pageSha256);
    expect(page10.hash).toBe(CASE_BC10.pageSha256);
    expect(pageClean.hash).toBe(CASE_BC01.cleanSha256); // الزوج النظيف بصمته في البيان

    // صفوف المناطق من هندسة البيان حرفياً — الشكل `${pageId}:rN` (نمط runtime).
    regionR1 = `${page01.id}:r1`;
    regionB1 = `${page02.id}:b1`;
    regionB2 = `${page02.id}:b2`;
    region10 = `${page10.id}:r1`;
    regionClean = `${pageClean.id}:r1`;
    insertRegion(projDb, regionR1, page01.id, BUBBLE01.regionType, bboxOf(BUBBLE01), 0, BUBBLE01.bubblePolygon);
    insertRegion(projDb, regionB1, page02.id, BUBBLE02_B1.regionType, bboxOf(BUBBLE02_B1), 0, BUBBLE02_B1.bubblePolygon);
    insertRegion(projDb, regionB2, page02.id, BUBBLE02_B2.regionType, bboxOf(BUBBLE02_B2), 0, BUBBLE02_B2.bubblePolygon);
    insertRegion(projDb, region10, page10.id, BUBBLE10.regionType, bboxOf(BUBBLE10), 0, BUBBLE10.bubblePolygon);
    insertRegion(projDb, regionClean, pageClean.id, BUBBLE01.regionType, bboxOf(BUBBLE01), 0, BUBBLE01.bubblePolygon);

    // بصمات الأصول الأربعة قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
    originalSha01 = sha256File(page01.originalPath);
    originalSha02 = sha256File(page02.originalPath);
    originalSha10 = sha256File(page10.originalPath);
    originalShaClean = sha256File(pageClean.originalPath);
  }, 90000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  /** تشغيل تقليدي على منطقة (نمط الهندسة) مع امتدادات اختيارية. */
  function runRegion(pageId: string, regionId: string, extra: Record<string, unknown> = {}): Promise<BubbleCleanupOutcome> {
    return runBubbleCleanup(projDb, meta.dirPath, pageId, { regionId, method: 'traditional', ...extra });
  }

  // ─────────────────────────────────────────────────────────────────────
  // (1) مسار المنطقة السعيد — CANDIDATE بمسار flat-fill
  // ─────────────────────────────────────────────────────────────────────
  it('region-happy-path: BC-01:b1 ⇒ CANDIDATE بمسار flat-fill ومصنوع بأبعاد الصفحة ولقطة طلب كاملة والأصل لم يُمسّ', async () => {
    const outcome = await runRegion(page01.id, regionR1);
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');
    expect(outcome.error).toBeNull();
    expect(outcome.affectedPx).toBeGreaterThan(0);
    expect(outcome.fillColor).not.toBeNull();
    expect(outcome.gradient).toBeNull();
    expect(outcome.textureGuard).not.toBeNull();

    // المرشّح تحت مجلد المهمة الحصرية (write-once لكل مهمة)
    expect(outcome.candidateRelPath).toBe(`assets/cleanup/candidates/${outcome.jobId}/${page01.id}.png`);
    expect(existsSync(join(meta.dirPath, outcome.candidateRelPath!))).toBe(true);
    expect(existsSync(`${join(meta.dirPath, outcome.candidateRelPath!)}.tmp`)).toBe(false);

    // صف المصنوع: الدور والمرساة وميتا المزود التقليدي (11-5/11-10 بيانات تدقيق)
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
      bubbleCleanupEngineVersion: BUBBLE_CLEANUP_ENGINE_VERSION,
      fillColor: outcome.fillColor,
      textureGuard: outcome.textureGuard,
    });
    expect(typeof row!.providerMeta.inkPx).toBe('number');
    expect(row!.providerMeta.inkPx as number).toBeGreaterThan(0); // حبر النص حقيقي
    expect(row!.sha256).toBe(sha256File(join(meta.dirPath, row!.filePath)));

    // المرشّح على القرص يُفكّ بأبعاد الصفحة حرفياً
    const decoded = await decodeImagePng(new Uint8Array(readFileSync(join(meta.dirPath, outcome.candidateRelPath!))));
    expect(decoded.width).toBe(page01.width);
    expect(decoded.height).toBe(page01.height);

    // لقطة الطلب (11-11 — بنيت من إعادة قراءة وقت الإرسال): المنطقة والهندسة
    // والقفل والحدود والإصدار — إعادة التشغيل الممكنة.
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id);
    expect(jobRow).not.toBeNull();
    expect(jobRow!.status).toBe('CANDIDATE');
    expect(jobRow!.method).toBe('traditional');
    expect(jobRow!.intent).toBe('bubble-cleanup');
    expect(jobRow!.scope).toBe('region');
    expect(jobRow!.regionIds).toEqual([regionR1]);
    expect(jobRow!.imageHash).toBe(page01.hash);
    expect(jobRow!.error).toBeNull();
    expect(jobRow!.startedAt).toBeTruthy(); // RUNNING ختم البدء
    expect(jobRow!.endedAt).toBeNull(); // CANDIDATE ليست محطة
    const req = jobRow!.request;
    expect(req.zone).toBe('region');
    expect(req.regionId).toBe(regionR1);
    expect(req.regionType).toBe(BUBBLE01.regionType);
    expect(req.bbox).toEqual(bboxOf(BUBBLE01));
    // المضلع يُقرَّب أعداداً صحيحة في اللقطة (JSON-تسلسلية حصراً)
    expect(req.polygon).toEqual(BUBBLE01.bubblePolygon.map(([x, y]) => [Math.round(x!), Math.round(y!)]));
    expect(req.locked).toBe(false);
    expect(req.maskDocumentId).toBeNull();
    expect(req.maskVersion).toBeNull();
    expect(req.method).toBe('traditional');
    expect(req.bounds).toEqual({ ...BUBBLE_CLEANUP_BOUNDS });
    expect(req.engineVersion).toBe(BUBBLE_CLEANUP_ENGINE_VERSION);

    // الحالة المقروءة تعرض المهمة CANDIDATE مع مصنوعها
    const state = readCleanupState(projDb, page01.id, meta.id);
    expect(state.jobs.find((j) => j.id === outcome.jobId)?.status).toBe('CANDIDATE');
    expect(state.artifacts.find((a) => a.id === outcome.artifactId)?.status).toBe('CANDIDATE');

    // الأصل لم يُمسّ (NFR-T5-001)
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) الرفض الأمين needs-cloud (BC-10 — النقش النقطي، سبب مرحلة الصفر)
  // ─────────────────────────────────────────────────────────────────────
  it('needs-cloud-honest-refusal: BC-10 ⇒ FAILED بمسار needs-cloud بلا أي مصنوع والكود المصنَّف في عمود الخطأ', async () => {
    const outcome = await runRegion(page10.id, region10);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('needs-cloud');
    expect(outcome.error).toBe('BUBBLE_CLEANUP_NEEDS_CLOUD:interior-unreliable');
    expect(outcome.reason).toBe('interior-unreliable'); // مرحلة الصفر (11-4/11-6)
    expect(outcome.artifactId).toBeNull();
    expect(outcome.candidateRelPath).toBeNull();
    expect(outcome.affectedPx).toBe(0);

    // لا مصنوع للصفحة إطلاقاً + المهمة FAILED بخطأها المصنَّف
    expect(listCleanupArtifacts(projDb, page10.id, meta.id)).toEqual([]);
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id);
    expect(jobRow!.status).toBe('FAILED');
    expect(jobRow!.error).toBe('BUBBLE_CLEANUP_NEEDS_CLOUD:interior-unreliable');
    expect(jobRow!.endedAt).not.toBeNull(); // FAILED محطة

    // الأصل لم يُمسّ رغم الرفض
    expect(sha256File(page10.originalPath)).toBe(originalSha10);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) قانون الهندسة (11-2) — بوابة منع التسطيح بالمستطيل الأبيض
  // ─────────────────────────────────────────────────────────────────────
  it('geometry-insufficient: منطقة بصندوق فقط (polygon معدوم) ⇒ FAILED BUBBLE_GEOMETRY_INSUFFICIENT بلا مصنوع', async () => {
    const bboxOnlyId = `${page01.id}:r-bbox`;
    insertRegion(projDb, bboxOnlyId, page01.id, BUBBLE01.regionType, bboxOf(BUBBLE01), 0, null);

    const outcome = await runRegion(page01.id, bboxOnlyId);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe(`BUBBLE_GEOMETRY_INSUFFICIENT:${bboxOnlyId}`);
    expect(outcome.artifactId).toBeNull();
    expect(outcome.candidateRelPath).toBeNull();
    // بوابة قابلة للتدقيق بعد إنشاء المهمة — أثر مسموع لا رمي صامت
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id);
    expect(jobRow!.status).toBe('FAILED');
    expect(jobRow!.error).toBe(`BUBBLE_GEOMETRY_INSUFFICIENT:${bboxOnlyId}`);
    expect(jobRow!.endedAt).not.toBeNull();
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    // لا تسطيح أبداً: لا نداء stampRect ولا deriveDetectionPolygon في مصدر المحرك
    // (صيغة النداء حصراً — نمط مسح fetch( في cleaning-*-offline)؛ المسار الشرعي
    // الوحيد للهندسة stampPolygon عبر buildBubbleZoneMask (قانون 11-2).
    expect(ENGINE_SRC.includes('stampRect(')).toBe(false);
    expect(ENGINE_SRC.includes('deriveDetectionPolygon(')).toBe(false);
    expect(ENGINE_SRC.includes('stampPolygon(')).toBe(true);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) القفل — الرفض والتجاوز الصريح
  // ─────────────────────────────────────────────────────────────────────
  it('locked-region: منطقة مقفلة ⇒ MASK_REGION_LOCKED؛ وoverrideLocked وحده يجيزها إلى CANDIDATE', async () => {
    const lockedId = `${page01.id}:r-lock`;
    insertRegion(projDb, lockedId, page01.id, BUBBLE01.regionType, bboxOf(BUBBLE01), 1, BUBBLE01.bubblePolygon);

    const refused = await runRegion(page01.id, lockedId);
    expect(refused.status).toBe('FAILED');
    expect(refused.route).toBe('needs-cloud'); // اصطلاح المسار قبل تحديده (تقليدية)
    expect(refused.error).toBe(`MASK_REGION_LOCKED:${lockedId}`);
    expect(refused.artifactId).toBeNull();
    expect(getCleanupJob(projDb, refused.jobId, meta.id)!.error).toBe(`MASK_REGION_LOCKED:${lockedId}`);

    // التجاوز الصريح وحده يجيز — نفس الهندسة ⇒ CANDIDATE بمسار flat-fill
    const allowed = await runRegion(page01.id, lockedId, { overrideLocked: true });
    expect(allowed.status).toBe('CANDIDATE');
    expect(allowed.route).toBe('flat-fill');
    expect(allowed.error).toBeNull();
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) TOCTOU — القفل بين الإنشاء والتشغيل (إعادة القراءة وقت التوزيع)
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-lock-race: منطقة تُنشأ مفتوحة ثم تُقفل قبل التشغيل ⇒ الرفض وقت التوزيع', async () => {
    const raceId = `${page01.id}:r-toctou`;
    insertRegion(projDb, raceId, page01.id, BUBBLE01.regionType, bboxOf(BUBBLE01), 0, BUBBLE01.bubblePolygon);
    // القفل يدخل بعد إنشاء الصف وقبل runBubbleCleanup — البادئ يعيد قراءة الصف
    // وقت التوزيع (readRegionRow داخل المهمة) لا عند بناء اللقطة.
    projDb.prepare(`UPDATE regions SET locked = 1 WHERE id = ?`).run(raceId);

    const outcome = await runRegion(page01.id, raceId);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe(`MASK_REGION_LOCKED:${raceId}`);
    expect(outcome.artifactId).toBeNull();
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) المرساة — بصمة الأصل هي الحكم
  // ─────────────────────────────────────────────────────────────────────
  it('anchor-stale: تلاعب بـ pages.hash ⇒ FAILED ANCHOR_STALE (الملف على القرص هو الحكم)', async () => {
    const anchorId = `${page01.id}:r-anchor`;
    insertRegion(projDb, anchorId, page01.id, BUBBLE01.regionType, bboxOf(BUBBLE01), 0, BUBBLE01.bubblePolygon);
    const tampered = `${'deadbeef'.repeat(8)}`;
    projDb.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(tampered, page01.id);
    try {
      const outcome = await runRegion(page01.id, anchorId);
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
  // (7) حارس طفرة الإرسال (11-18) — تثبيت وجودي بمسح المصدر
  // ─────────────────────────────────────────────────────────────────────
  it('dispatch-guard-static-pin: REGION_CHANGED_AT_DISPATCH (11-18) حيٌّ في مصدر المحرك — الحارس مقارنةً بين قراءتي التوزيع', () => {
    // وثيقة صدق كاملة: الحارس يشتعل فقط تحت طفرة قاعدة بيانات حقيقية متعددة
    // العمليات بين قراءة اللقطة (الخطوة 3) وإعادة قراءة التنفيذ (الخطوة 7) —
    // القراءتان متزامنتان داخل دورة JS واحدة فلا يمكن لاختبار أحادي الخيط أن
    // يقحم طفرة بينهما بأمانة (أي محاولة اصطناع سباق تختبر الاختبار لا المحرك).
    // مساره السعيد (الصف لم يتغير بين القراءتين) تمرّ به كل السيناريوهات أعلاه
    // (كل تشغيلة ناجحة تشهد أن المقارنة عبرت)؛ نثبّت هنا وجود الحارس نفسه في
    // المصدر: رمز الخطأ الحرفي + مقارنة المضلع القيمية التي تحرسه (نمط مسح
    // cleaning-text-removal-engine-offline الثابت).
    expect(ENGINE_SRC.includes('REGION_CHANGED_AT_DISPATCH'), 'حارس 11-18 مفقود من مصدر المحرك').toBe(true);
    expect(
      ENGINE_SRC.includes('samePolygon(row.polygon, dispatchRegionRow.polygon)'),
      'مقارنة المضلع وقت التوزيع (samePolygon) مفقودة من مصدر المحرك',
    ).toBe(true);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (8) نمط مستند القناع — قناع المستخدم كما هو (11-8)
  // ─────────────────────────────────────────────────────────────────────
  it('mask-doc-mode: مستند قناع بمضلع فقاعة BC-02:b1 ⇒ CANDIDATE وaffectedPx = البكسلات المرسومة وmaskVersionId = النسخة', async () => {
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page02.id,
      regionId: null,
      kind: 'inpaint',
      imageHash: page02.hash,
      width: page02.width,
      height: page02.height,
      actor: 'user',
    });
    // ضربة مضلع فوق فقاعة البيان — v2 هي النشطة (قناع المستخدم كما هو)
    const v2 = await applyMaskEdit(
      projDb,
      meta.dirPath,
      created.document.id,
      { change: 'stroke', params: { strokes: [polyStroke(BUBBLE02_B1.bubblePolygon)], combine: 'merge' } },
      { actor: 'user' },
    );
    expect(v2.paintedPx).not.toBeNull();
    expect(v2.paintedPx!).toBeGreaterThan(0);
    const activeVersionId = getMaskDocumentState(projDb, created.document.id)!.activeVersionId;
    expect(activeVersionId).toBe(v2.id);

    const outcome = await runBubbleCleanup(projDb, meta.dirPath, page02.id, {
      // نمط مستند القناع: غياب regionId حرفياً — «غياب مفتاح» عند المحقق النقي
      // (null/undefined غياب لكلا المحدِّدين — موثق في العقد)؛ النوع الأساسي
      // يطالب regionId فيُمرَّر غيابه بتصريح التضييق الموثق في رأس المحرك.
      regionId: undefined as unknown as string,
      maskDocumentId: created.document.id,
      method: 'traditional',
    });
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');
    // نمط zone (11-8): كل بكسل مرسوم يُعبَّأ — لا حارس حدود ولا إعادة كشف حبر
    expect(outcome.affectedPx).toBe(v2.paintedPx);

    const row = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.id === outcome.artifactId);
    expect(row!.maskVersionId).toBe(activeVersionId);
    // لقطة الطلب في نمط المستند: zone='mask-doc' بلا منطقة مرتبطة
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.request.zone).toBe('mask-doc');
    expect(jobRow.request.maskDocumentId).toBe(created.document.id);
    expect(jobRow.request.regionId).toBeNull();
    expect(jobRow.scope).toBe('page');
    expect(jobRow.regionIds).toEqual([]);
    expect(sha256File(page02.originalPath)).toBe(originalSha02);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (9) NO_INK (11-10) — فقاعة نظيفة أصلاً ترفض بصدق
  // ─────────────────────────────────────────────────────────────────────
  it('no-ink: فقاعة نظيفة (زوج العطلة النظيف كصفحة) ⇒ FAILED BUBBLE_CLEANUP_NO_INK', async () => {
    const outcome = await runRegion(pageClean.id, regionClean);
    expect(outcome.status).toBe('FAILED');
    // الجوف صُنِّف مسطحاً سليماً لكن الحبر معدوم — البوابة عند المنادي (11-10)
    expect(outcome.route).toBe('flat-fill');
    expect(outcome.error).toBe('BUBBLE_CLEANUP_NO_INK');
    expect(outcome.affectedPx).toBe(0);
    expect(outcome.artifactId).toBeNull();
    expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.error).toBe('BUBBLE_CLEANUP_NO_INK');
    expect(listCleanupArtifacts(projDb, pageClean.id, meta.id)).toEqual([]);
    expect(sha256File(pageClean.originalPath)).toBe(originalShaClean);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10أ) السحابة بلا مزود مفعّل — رفض مصنَّف بلا شبكة
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-no-provider: اعتماديات حقيقية بلا مزود مفعّل ⇒ FAILED AI_CAPABILITY_MISSING بلا مصنوع', async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const usage = new InMemoryUsageStore();
    // تعطيل صريح للوهمي — الاختبار مستقل عن ترتيب التشغيلة (appDb مشترك)
    const mockSeeded = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mockSeeded, enabled: false });
    expect(registry.list().every((p) => !p.enabled)).toBe(true); // لا مزود مفعّل إطلاقاً

    const outcome = await runBubbleCleanup(
      projDb,
      meta.dirPath,
      page01.id,
      { regionId: regionR1, method: 'cloud-inpainting' },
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
  // (10ب) الطريقة السحابية بلا اعتماديات — رمي قبل إنشاء المهمة
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-no-deps: method=cloud-inpainting بلا deps ⇒ رمي CLOUD_DEPS_INVALID@deps قبل أي صف مهمة', async () => {
    const jobsBefore = listCleanupJobs(projDb, page01.id, meta.id).length;
    await expect(
      runBubbleCleanup(projDb, meta.dirPath, page01.id, {
        regionId: regionR1,
        method: 'cloud-inpainting',
      }),
    ).rejects.toThrow('BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps');
    // لا مهمة أُنشئت أصلاً — الرمي سابق للإدراج (بوابة المدقق الأولى)
    expect(listCleanupJobs(projDb, page01.id, meta.id)).toHaveLength(jobsBefore);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10ج) الوهمي المفعّل — صدى بتّي موسوم (§20/صف 33)
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-mock-echo: الوهمي المفعّل ⇒ CANDIDATE بصدى بتّي ووسم وهمي محفوظ حرفياً ودفتر كامل', async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    const outcome = await runBubbleCleanup(
      projDb,
      meta.dirPath,
      page01.id,
      { regionId: regionR1, method: 'cloud-inpainting' },
      { registry, usage, ledger },
    );
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBeNull();

    // affectedPx في المسار السحابي = بكسلات قناع الجوف كاملة (المنطقة كلها للمزود)
    // — القناع من هندسة البيان عبر باني المحرك نفسه (لا رقم مثبت)
    const zonePx = countMaskPixels(
      buildBubbleZoneMask(
        {
          regionId: BUBBLE01.bubbleId,
          regionType: BUBBLE01.regionType,
          bbox: bboxOf(BUBBLE01),
          polygon: BUBBLE01.bubblePolygon,
          locked: false,
        },
        page01.width,
        page01.height,
      )!,
    );
    expect(outcome.affectedPx).toBe(zonePx);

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
  // (11) إعادة التشغيل = مهمة جديدة (لا CANDIDATE_EXISTS)
  // ─────────────────────────────────────────────────────────────────────
  it('re-execution-new-job: نفس المنطقة مرتين ⇒ معرّفا مهمتين مختلفان وكلاهما CANDIDATE في مجلدين', async () => {
    const first = await runRegion(page01.id, regionR1);
    const second = await runRegion(page01.id, regionR1);
    expect(first.status).toBe('CANDIDATE');
    expect(second.status).toBe('CANDIDATE');
    expect(first.jobId).not.toBe(second.jobId);
    expect(first.artifactId).not.toBe(second.artifactId);
    // المرشّحان في مجلدين مستقلين — لا دهس ولا تصادم
    expect(existsSync(join(meta.dirPath, first.candidateRelPath!))).toBe(true);
    expect(existsSync(join(meta.dirPath, second.candidateRelPath!))).toBe(true);
    expect(first.candidateRelPath).not.toBe(second.candidateRelPath);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (12) المراجعة — تثبيت تركيب J8b (11-12): قبولان ⇒ إزاحة وحيّ واحد
  // ─────────────────────────────────────────────────────────────────────
  it('review-supersede-j8b: فقاعتا BC-02 مقبولتان تباعاً ⇒ إزاحة مقبول b1 وصف ACCEPTED حيّ واحد', async () => {
    // الفقاعتان من البيان — كلٌّ مناطقته الخاصة (استقلال الفقاعات)
    const outB1 = await runRegion(page02.id, regionB1);
    const outB2 = await runRegion(page02.id, regionB2);
    expect(outB1.status).toBe('CANDIDATE');
    expect(outB1.route).toBe('flat-fill');
    expect(outB2.status).toBe('CANDIDATE');
    expect(outB2.route).toBe('flat-fill');

    const artifactB1 = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.jobId === outB1.jobId)!;
    const artifactB2 = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.jobId === outB2.jobId)!;
    expect(artifactB1.status).toBe('CANDIDATE');
    expect(artifactB2.status).toBe('CANDIDATE');

    // القبول الأول — لا إزاحة (لا حيّ سابق)
    setCleanupJobStatus(projDb, outB1.jobId, 'REVIEW_REQUIRED');
    const reviewB1 = recordCleanupReview(projDb, meta.dirPath, artifactB1.id, {
      decision: 'ACCEPTED',
      reviewer: 'user',
      reason: 'فقاعة b1 نظيفة',
      issues: [],
    });
    expect(reviewB1.decision).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, outB1.jobId, meta.id)!.status).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, outB1.jobId, meta.id)!.endedAt).not.toBeNull();
    const acceptedFileB1 = join(meta.dirPath, 'assets', 'cleanup', 'accepted', page02.id, `${artifactB1.id}.png`);
    expect(existsSync(acceptedFileB1)).toBe(true);
    expect(readFileSync(acceptedFileB1).equals(readFileSync(join(meta.dirPath, artifactB1.filePath)))).toBe(true);

    // القبول الثاني — إزاحة المقبول الحيّ السابق (دلالة P05 الموروثة، 11-12).
    // توثيق شفاف للقيد: نطاق الإزاحة (الصفحة، الدور 'clean') لا يميز الفقاعات —
    // قبول فقاعة ثانية على نفس الصفحة يزيح مقبول الأولى حتى مع اختلاف المنطقة.
    // هذا الاختبار يثبّت السلوك الموثق (last-accept-wins) ولا يصلحه: التركيب
    // الحقيقي متعدد الفقاعات هو Phase 18/19 (FR-T5-013) فوق نفس الركيزة.
    setCleanupJobStatus(projDb, outB2.jobId, 'REVIEW_REQUIRED');
    recordCleanupReview(projDb, meta.dirPath, artifactB2.id, { decision: 'ACCEPTED', reviewer: 'user' });
    const afterB1 = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.id === artifactB1.id)!;
    const afterB2 = listCleanupArtifacts(projDb, page02.id, meta.id).find((a) => a.id === artifactB2.id)!;
    expect(afterB1.status).toBe('ACCEPTED');
    expect(afterB1.supersededBy).toBe(artifactB2.id); // الإزاحة تشير إلى الوافد الجديد
    expect(afterB2.status).toBe('ACCEPTED');
    expect(afterB2.supersededBy).toBeNull(); // الحيّ الواحد
    expect(afterB2.acceptedAt).not.toBeNull();
    expect(getCleanupJob(projDb, outB2.jobId, meta.id)!.status).toBe('ACCEPTED');

    // بالضبط صف ACCEPTED حيّ واحد لنطاق (الصفحة، الدور 'clean')
    const liveAccepted = listCleanupArtifacts(projDb, page02.id, meta.id, {
      role: 'clean',
      status: 'ACCEPTED',
    }).filter((a) => a.supersededBy === null);
    expect(liveAccepted).toHaveLength(1);
    expect(liveAccepted[0]!.id).toBe(artifactB2.id);
    // الأصل ما زال لم يُمسّ بعد دورة المراجعة كاملة
    expect(sha256File(page02.originalPath)).toBe(originalSha02);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (13) قصّ الحماية — مستند protect فوق جزء من حبر النص
  // ─────────────────────────────────────────────────────────────────────
  it('protect-reclip: مستند protect فوق جزء من الحبر ⇒ affectedPx أصغر وحبر المحمي باقٍ ببايتاته', async () => {
    // (أ) خط الأساس غير المحمي — لا مستندات protect على الصفحة بعد
    const baseline = await runRegion(page01.id, regionR1);
    expect(baseline.status).toBe('CANDIDATE');
    expect(baseline.route).toBe('flat-fill');
    const baselineAbs = join(meta.dirPath, baseline.candidateRelPath!);

    // (ب) صندوق الحماية مشتق من مدى الحبر المتأثر فعلاً في الأساس (لا إحداثيات
    //     مثبتة): النصف الأيسر من مدى البكسلات المتغيرة يغطي حبراً حقيقياً حتماً.
    const baselinePng = await decodeImagePng(new Uint8Array(readFileSync(baselineAbs)));
    const originalPng = await decodeImagePng(new Uint8Array(readFileSync(page01.originalPath)));
    let minX = -1;
    let minY = -1;
    let maxX = -1;
    let maxY = -1;
    for (let p = 0; p < originalPng.rgba.length; p += 4) {
      const changed =
        baselinePng.rgba[p] !== originalPng.rgba[p] ||
        baselinePng.rgba[p + 1] !== originalPng.rgba[p + 1] ||
        baselinePng.rgba[p + 2] !== originalPng.rgba[p + 2];
      if (!changed) continue;
      const x = (p / 4) % originalPng.width;
      const y = Math.floor(p / 4 / originalPng.width);
      if (minX < 0 || x < minX) minX = x;
      if (minY < 0 || y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    expect(minX).toBeGreaterThanOrEqual(0); // التعبئة لمست حبراً فعلاً
    const protectBox = {
      x: minX,
      y: minY,
      w: Math.ceil((maxX - minX + 1) / 2),
      h: maxY - minY + 1,
    };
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
      { actor: 'user', rationale: 'حماية جزء من حبر الفقاعة في اختبار التكامل' }, // التحرير المباشر لمستند protect يستلزم مبرراً
    );
    expect(v2.paintedPx).toBe(protectBox.w * protectBox.h);

    // (ج) التشغيل المحمي — القصّ يقلّل التعبئة
    const protectedRun = await runRegion(page01.id, regionR1);
    expect(protectedRun.status).toBe('CANDIDATE');
    expect(protectedRun.route).toBe('flat-fill');
    expect(protectedRun.affectedPx).toBeLessThan(baseline.affectedPx);
    expect(protectedRun.affectedPx).toBeGreaterThan(0);

    // (د) المحاسبة البكسلية: مجموعتان منفصلتان حصراً —
    //     · حبر محمي: عُبِّئ في الأساس وبقي ببايتات الأصل في المحمي (غير فارغة)
    //     · تعبئة مشتركة: تغيّر في الاثنين وبنفس البايتات حرفياً (لون التعبئة
    //       نفسه — الحلقة لم تتغير) — أي بكسل تغيّر في المحمي دون تطابق مع
    //       الأساس يكسر العقد
    const protectedPng = await decodeImagePng(
      new Uint8Array(readFileSync(join(meta.dirPath, protectedRun.candidateRelPath!))),
    );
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
  // (14) الخناق مسلّح طوال البطارية + الأصول الأربعة لم تُمسّ
  // ─────────────────────────────────────────────────────────────────────
  it('zero-network-armed-and-originals-untouched: fetch لم يُستدعَ إطلاقاً والأصول الأربعة ببصماتها', () => {
    // صفر نداء شبكي فعلي طوال البطارية — العدّاد لم يتحرك مرة واحدة
    expect(fetchCalls).toBe(0);
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
    expect(fetchCalls).toBe(1); // الاستدعاء الاستفزازي وحده
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
    expect(sha256File(page02.originalPath)).toBe(originalSha02);
    expect(sha256File(page10.originalPath)).toBe(originalSha10);
    expect(sha256File(pageClean.originalPath)).toBe(originalShaClean);
  });
});
