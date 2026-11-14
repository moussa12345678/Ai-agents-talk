// ═══════════════════════════════════════════════════════════════════════════
// مسار مخزن ترميم الخلفية — دورة حياة كاملة عبر runBackgroundRestoration
// (STAGE 05 · PHASE 12 · FR-T5-003 صف 12 · K10). مشروع حقيقي في tmp يستورد
// صفحات عطلة ترميم الخلفية الحقيقية (tests/fixtures/corpus/background-
// restoration/ — البيان يُقرأ حرفياً داخل التشغيلة: الهندسة من هناك لا أرقام
// مثبتة هنا) ثم:
//
//  (1) مسار المنطقة السعيد: BG-01:sfx بمضلع البيان ⇒ CANDIDATE بمسار
//      flat-fill ومصنوع على القرص بأبعاد الصفحة + لقطة الطلب القابلة لإعادة
//      التشغيل (polygon/bounds الـ18/engineVersion) + ميتا الحلقة الكاملة
//      (ring/affectedPx) والأصل لم يُمسّ (NFR-T5-001).
//  (2) لقطة FR-T5-013: requestMeta يُنشر أولاً والمحجوزة تغلبه (engineVersion/
//      zone المخترَقة تُسحق) + method المحلولة عند الغياب ('traditional') +
//      cloudPrompt عند حضوره + طقم المفاتيح بالضبط (لا حقول نواتج في اللقطة).
//  (3) الرفض الأمين needs-cloud (BG-05 — حلقة شحيحة): مهمة FAILED بلا مصنوع
//      وعمود الخطأ يحمل الكود المصنَّف حرفياً مع سبب مرحلة الصفر
//      'ring-insufficient' وaffectedPx=0.
//  (4) REGION_NOT_FOUND: معرِّف غائب حرفياً + منطقة صفحة أخرى (عبور الصفحات
//      مرفوض قبل أي تطبيق).
//  (5) القفل: منطقة مقفلة ⇒ MASK_REGION_LOCKED؛ التجاوز الصريح وحده يجيز.
//  (6) TOCTOU القفل: القفل بين إنشاء الصف والتشغيل — إعادة قراءة وقت التوزيع
//      تصطاده.
//  (7) TOCTOU الهندسة (11-18 — حرج): طفرة المضلع بين قراءة اللقطة وقراءة
//      التنفيذ تُحقن بزناد SQLite حقيقي يشعل وقت INSERT المهمة (بين القراءتين
//      حرفياً) ⇒ REGION_CHANGED_AT_DISPATCH واللقطة تشهد الهندسة الأصلية.
//  (8) قانون الهندسة (12-2 بنمط 11-2 — حرج): polygon معدوم أو <3 رؤوس ⇒
//      BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT — بوابة منع التسطيح؛
//      أبداً لا stampRect ولا deriveDetectionPolygon (مسح مصدر ثابت).
//  (9) المرساة (R-ANCHOR): بصمة مزوَّرة + خروج عن الاحتواء + قراءة فاشلة ⇒
//      ANCHOR_STALE (الملف على القرص هو الحكم).
// (10) INPUT_DECODE_FAILED: أصل غير PNG (قيد الطور الموثق) — البوابة بعد
//      المرساة لا قبلها.
// (11) قانون الأبعاد (لا resize صامت): أبعاد مستند القناع ≠ الصورة وأبعاد
//      الصورة المفكوكة ≠ عمودها ⇒ MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H> حرفياً.
// (12) نمط مستند القناع (12-2/11-8-نمط): قناع المستخدم كما هو (affectedPx =
//      البكسلات المرسومة حرفياً وmaskVersionId = النسخة) + MASK_VERSION_NOT_FOUND
//      لنسخة مطلوبة غائبة.
// (13) MASK_EMPTY: مستند قناع بلا أي ضربة (v1 الفارغة) ⇒ رفض مصنَّف.
// (14) قصّ الحماية الجزئي: protect فوق نصف المنطقة ⇒ affectedPx أصغر وحبر
//      المحمي باقٍ ببايتاته الأصلية (إعادة تطبيق التعبئة على القناع المقصوص).
// (15) PROTECTED_FULLY: protect يغطي المنطقة كلها ⇒ رفض مصنَّف بلا مصنوع.
// (16) قانون المرشّحين فقط: النجاح = CANDIDATE حصراً — لا ACCEPTED تلقائي
//      أبداً على أي صفحة قبل المراجعة الصريحة.
// (17) السحابة بصدق: (أ) بلا مزود مفعّل ⇒ AI_CAPABILITY_MISSING (الكل Tier-2
//      غير متاح — قاعدة صف 33)؛ (ب) بلا اعتماديات ⇒ رمي قبل إنشاء المهمة؛
//      (ج) الوهمي المفعّل ببلاطة واحدة (ضلع ≤1800): صدى بتّي (المرشّح ≡ الأصل
//      باباً-ببايت) + mock:true والتحذير الحرفي لا يُنزع + دفتر [pending,
//      settled-ok] بمعرفات الميزانية الحرفية + costUsd:null.
// (18) BG-21 cloudPractice (من المخطط): قناع 480×2000 على هالفتون ناعم ⇒
//      تقطيع planInpaintTiles(1800، تداخل 160): بلاطتان 480×1800 و480×360
//      (تداخل 160px حرفياً) + مرساة لكل بلاطة {width,height,contentHash:
//      sha256(قصاصة)} (تُثبَّت عبر imageHash الدفتر بإعادة اشتقاق مستقلة) +
//      مفاتيح فريدة cj:<jobId>:t<idx> و<jobId>:<pageId>:t<idx> + التركيب
//      المرجّح المستقل عن الترتيب ≡ الأصل بتّياً (فرق درز صفر — برهان عدّة
//      للتركيب لا جودة مزود: الوهمي صدى فيكون المتوسط المرجّح للقيم المتطابقة
//      هو القيمة نفسها) + providerMeta {route:'cloud-dispatch', tier:'large',
//      tiles:{planned,sent,overlapPx:160,seamPolicy:'linear-weight-order-
//      independent'}} + الناتج CANDIDATE.
// (19) الإلغاء: AiError AI_CANCELLED يُحقن من محاكٍ معتمد بعدّاد نداء (دفتر
//      يرمي عند إرسال البلاطة الثانية) ⇒ المهمة CANCELLED والناتج FAILED بأثر
//      'AI_CANCELLED: …' — لا مصنوع جزئي أبداً (البلاطة الفاشلة توقف السلسلة).
// (20) إعادة التشغيل = مهمة جديدة (مرشّحان في مجلدين — لا CANDIDATE_EXISTS).
// (21) المراجعة — تثبيت التركيب J8b الموروث (11-12): منطقتا BG-02 مقبولتان
//      تباعاً ⇒ إزاحة مقبول الأولى (superseded_by) وصف ACCEPTED حيّ واحد
//      لنطاق (الصفحة، الدور 'clean') — دلالة الركيزة P05 (last-accept-wins)
//      موثّقة بشفافية: هذا الاختبار يُثبِّت القيد ولا يُصلحه (التركيب الحقيقي
//      Phase 18/19).
// (22) الخناق: fetch مخنوق برمي صاخب طوال البطارية وبعدّاد استدعاءات — صفر
//      نداء شبكي فعلي + الأصول الأربعة لم تُمسّ (صفر شبكة P08 §5).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import sharp from 'sharp';
import type { BBox, RegionType } from '@shared/domain/types';
import type { Page, ProjectMeta } from '@shared/domain/types';
import type { MaskStroke } from '@shared/editor/ballon';
import {
  BACKGROUND_RESTORATION_BOUNDS,
  BACKGROUND_RESTORATION_ENGINE_VERSION,
} from '@shared/cleaning/backgroundRestoration';
import {
  buildBackgroundZoneMask,
  runBackgroundRestoration,
} from '@main/services/cleaning/backgroundRestoration';
import type { BackgroundRestorationOutcome } from '@main/services/cleaning/backgroundRestoration';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import { countMaskPixels, planInpaintTiles } from '@main/services/editor/maskOps';
import { DEFAULT_INPAINT_BUDGET } from '@main/services/ai/inpaintPolicy';
import { AiError } from '@main/services/ai/errors';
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
import type { CleaningCallLedger, CleaningCallLedgerRow } from '@main/services/ai/cleaningInpaint';
import { makeContext, type TestContext } from '../helpers/context';

// ── مصدر المحرك (مسح ثابت لقانون 12-2 — نمط cleaning-*-offline الثابت) ──
const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'backgroundRestoration.ts');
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
const CASE_BG05 = MANIFEST.cases.find((c) => c.caseId === 'BG-05')!;
const CASE_BG21 = MANIFEST.cases.find((c) => c.caseId === 'BG-21')!;
const REGION01 = CASE_BG01.regions[0]!;
const REGION02_B1 = CASE_BG02.regions[0]!;
const REGION02_B2 = CASE_BG02.regions[1]!;
const REGION05 = CASE_BG05.regions[0]!;
const REGION21 = CASE_BG21.regions[0]!;

/** وسم الوهمي الملزم (§20/صف 33) — يُطالب بحفظه حرفياً في providerMeta.warnings. */
const MOCK_WARNING = 'نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)';

/** رسالة الإلغاء المحقونة (اختبار 19) — تظهر في الأثر 'AI_CANCELLED: <هذه الرسالة>'. */
const CANCEL_MESSAGE = 'cancelled at tile-2 dispatch (test-injected via ledger)';

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** صف منطقة خام (نمط p23-pipeline-regressions/runtime) — البادئ يقرؤه وقت التوزيع. */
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

/** ضربة مضلع فوق منطقة البيان (radius إلزامي في العقد ولا تستهلكه polygon). */
function polyStroke(polygon: number[][]): MaskStroke {
  return { tool: 'polygon', points: [], radius: 1, polygon };
}

/** ضربة مستطيل مثبتة (radius إلزامي في العقد ولا تستهلكه rect). */
function rectStroke(x: number, y: number, w: number, h: number): MaskStroke {
  return { tool: 'rect', points: [], radius: 1, box: { x, y, w, h } };
}

/** مدى الرسم لقناع (بكسلات > 0) — مرآة منطق المحرك لاكثراد قصاصة التبليط. */
function paintedBoundsOf(m: MaskBuffer): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = -1;
  let minY = -1;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < m.height; y++) {
    const row = y * m.width;
    for (let x = 0; x < m.width; x++) {
      if (m.data[row + x]! > 0) {
        if (minX < 0 || x < minX) minX = x;
        if (minY < 0 || y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { minX: minX!, minY: minY!, maxX: maxX!, maxY: maxY! };
}

/** إعادة اشتقاق قصاصة بلاطة (مرآة extractTilePng في المحرك حرفياً): sharp raw→
 * extract→png — نفس المسار ⇒ نفس البايتات ⇒ نفس بصمة المرساة. */
async function extractTilePng(
  rgba: Uint8Array,
  pageW: number,
  pageH: number,
  box: BBox,
): Promise<Uint8Array> {
  const out = await sharp(Buffer.from(rgba), {
    raw: { width: pageW, height: pageH, channels: 4 },
  })
    .extract({ left: box.x, top: box.y, width: box.w, height: box.h })
    .png()
    .toBuffer();
  return new Uint8Array(out);
}

/** فك PNG إلى RGBA خام — نفس مسار المولّد والمحرك (sharp ensureAlpha raw). */
async function decodeRgba(abs: string): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  const { data, info } = await sharp(readFileSync(abs)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(4);
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

/**
 * دفتر إلغاء معتمد بعدّاد نداء (اختبار 19 — أنظف نمط متاح بلا محاكاة وحدات):
 * يمرّر كل الصفوف للدفتر الحقيقي بأمانة ثم يرمي AiError AI_CANCELLED عند
 * العدد المختار — محاكاة إشارة إلغاء المستخدم أثناء إرسال البلاطة الثانية
 * (السلسلة المتسلسلة: البلاطة الفاشلة توقف الإرسال ولا مصنوع جزئي بعدها).
 */
class CancellingLedger implements CleaningCallLedger {
  private ordinal = 0;
  constructor(
    private readonly delegate: InMemoryCleaningCallLedger,
    private readonly cancelAtOrdinal: number,
    private readonly providerId: string,
  ) {}
  append(row: CleaningCallLedgerRow): void {
    this.delegate.append(row); // الصف يُسجَّل بأمانة أولاً — أثر التدقيق يبقى
    this.ordinal++;
    if (this.ordinal === this.cancelAtOrdinal) {
      throw new AiError('AI_CANCELLED', CANCEL_MESSAGE, false, this.providerId);
    }
  }
  get rows(): CleaningCallLedgerRow[] {
    return this.delegate.rows;
  }
}

describe('التنظيف: مسار مخزن ترميم الخلفية — دورة حياة كاملة على مشروع حقيقي (FR-T5-003)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page01: Page;
  let page02: Page;
  let page05: Page;
  let page21: Page;
  let regionR1: string;
  let regionB1: string;
  let regionB2: string;
  let region05: string;
  let region21: string;
  let originalSha01 = '';
  let originalSha02 = '';
  let originalSha05 = '';
  let originalSha21 = '';
  // عدّاد نداءات الخناق — الاختبار الختامي يطالب بالصفر المطلق
  let fetchCalls = 0;

  beforeAll(async () => {
    // الخناق العالمي أولاً: المسارات التقليدية والرفض صفر شبكة حصراً؛ المسار
    // السحابي هنا وهمي حصداً — أي شبكة حقيقية تُفشل البطارية بصوت عالٍ.
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: background-restoration store-path never hits real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع ترميم الخلفية', 'editing');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    // استيراد صفحات العطلة الأربع — كل واحدة في فصل ومجلد مصدر مستقل:
    // BG-01 (مسطّحة)، BG-02 (مسطّتان لمنطقتين — J8b)، BG-05 (حلقة شحيحة)،
    // BG-21 (cloudPractice — هالفتون ناعم بمساحة 480×2000 للتبليط السحابي).
    const entries = [
      { case: CASE_BG01, file: CASE_BG01.page, label: 'BG-01' },
      { case: CASE_BG02, file: CASE_BG02.page, label: 'BG-02' },
      { case: CASE_BG05, file: CASE_BG05.page, label: 'BG-05' },
      { case: CASE_BG21, file: CASE_BG21.page, label: 'BG-21' },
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
    page05 = ctx.projects.listPages(projDb, chapters[2]!.id)[0]!;
    page21 = ctx.projects.listPages(projDb, chapters[3]!.id)[0]!;
    expect(page01.width).toBe(CASE_BG01.width);
    expect(page01.height).toBe(CASE_BG01.height);
    expect(page01.hash).toBe(CASE_BG01.pageSha256); // مرساة الاستيراد = بصمة البيان
    expect(page02.hash).toBe(CASE_BG02.pageSha256);
    expect(page05.hash).toBe(CASE_BG05.pageSha256);
    expect(page21.hash).toBe(CASE_BG21.pageSha256);

    // صفوف المناطق من هندسة البيان حرفياً — الشكل `${pageId}:rN` (نمط runtime).
    regionR1 = `${page01.id}:r1`;
    regionB1 = `${page02.id}:b1`;
    regionB2 = `${page02.id}:b2`;
    region05 = `${page05.id}:r1`;
    region21 = `${page21.id}:r1`;
    insertRegion(projDb, regionR1, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    insertRegion(projDb, regionB1, page02.id, REGION02_B1.regionType, REGION02_B1.bbox, 0, REGION02_B1.polygon);
    insertRegion(projDb, regionB2, page02.id, REGION02_B2.regionType, REGION02_B2.bbox, 0, REGION02_B2.polygon);
    insertRegion(projDb, region05, page05.id, REGION05.regionType, REGION05.bbox, 0, REGION05.polygon);
    insertRegion(projDb, region21, page21.id, REGION21.regionType, REGION21.bbox, 0, REGION21.polygon);

    // بصمات الأصول الأربعة قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
    originalSha01 = sha256File(page01.originalPath);
    originalSha02 = sha256File(page02.originalPath);
    originalSha05 = sha256File(page05.originalPath);
    originalSha21 = sha256File(page21.originalPath);
  }, 90000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  /** تشغيل تقليدي على منطقة (نمط الهندسة) مع امتدادات اختيارية. */
  function runRegion(pageId: string, regionId: string, extra: Record<string, unknown> = {}): Promise<BackgroundRestorationOutcome> {
    return runBackgroundRestoration(projDb, meta.dirPath, pageId, { regionId, method: 'traditional', ...extra });
  }

  // ─────────────────────────────────────────────────────────────────────
  // (1) مسار المنطقة السعيد — CANDIDATE بمسار flat-fill
  // ─────────────────────────────────────────────────────────────────────
  it('region-happy-path: BG-01:sfx ⇒ CANDIDATE بمسار flat-fill ومصنوع بأبعاد الصفحة ولقطة طلب كاملة والأصل لم يُمسّ', async () => {
    const outcome = await runRegion(page01.id, regionR1);
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');
    expect(outcome.error).toBeNull();
    expect(outcome.affectedPx).toBeGreaterThan(0);
    expect(outcome.fillColor).not.toBeNull();
    expect(outcome.gradient).toBeNull();
    expect(outcome.reason).toBeNull();
    expect(outcome.ring).not.toBeNull();
    expect(outcome.ring!.samples).toBeGreaterThan(0);
    expect(outcome.tiles).toBeNull(); // المسار التقليدي بلا بلاطات

    // المرشّح تحت مجلد المهمة الحصرية (write-once لكل مهمة)
    expect(outcome.candidateRelPath).toBe(`assets/cleanup/candidates/${outcome.jobId}/${page01.id}.png`);
    expect(existsSync(join(meta.dirPath, outcome.candidateRelPath!))).toBe(true);
    expect(existsSync(`${join(meta.dirPath, outcome.candidateRelPath!)}.tmp`)).toBe(false);

    // صف المصنوع: الدور والمرساة وميتا المحرك التقليدي (بيانات تدقيق الحلقة)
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
      backgroundRestorationEngineVersion: BACKGROUND_RESTORATION_ENGINE_VERSION,
      tier: 'simple',
      reason: null,
      fillColor: outcome.fillColor,
      ring: outcome.ring,
    });
    expect(row!.sha256).toBe(sha256File(join(meta.dirPath, row!.filePath)));

    // المرشّح على القرص يُفكّ بأبعاد الصفحة حرفياً
    const decoded = await decodeImagePng(new Uint8Array(readFileSync(join(meta.dirPath, outcome.candidateRelPath!))));
    expect(decoded.width).toBe(page01.width);
    expect(decoded.height).toBe(page01.height);

    // لقطة الطلب (FR-T5-013 — بنيت من إعادة القراءة المرجعية وقت الإرسال):
    // المنطقة والهندسة والقفل والحدود الـ18 والإصدار — إعادة التشغيل الممكنة.
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id);
    expect(jobRow).not.toBeNull();
    expect(jobRow!.status).toBe('CANDIDATE'); // قانون المرشّحين — ليست ACCEPTED
    expect(jobRow!.method).toBe('traditional');
    expect(jobRow!.intent).toBe('background-restoration');
    expect(jobRow!.scope).toBe('region');
    expect(jobRow!.regionIds).toEqual([regionR1]);
    expect(jobRow!.imageHash).toBe(page01.hash);
    expect(jobRow!.error).toBeNull();
    expect(jobRow!.startedAt).toBeTruthy(); // RUNNING ختم البدء
    expect(jobRow!.endedAt).toBeNull(); // CANDIDATE ليست محطة
    const req = jobRow!.request;
    expect(req.zone).toBe('region');
    expect(req.regionId).toBe(regionR1);
    expect(req.regionType).toBe(REGION01.regionType);
    expect(req.bbox).toEqual(REGION01.bbox);
    // المضلع يُقرَّب أعداداً صحيحة في اللقطة (JSON-تسلسلية حصراً)
    expect(req.polygon).toEqual(REGION01.polygon.map(([x, y]) => [Math.round(x!), Math.round(y!)]));
    expect(req.locked).toBe(false);
    expect(req.maskDocumentId).toBeNull();
    expect(req.maskVersion).toBeNull();
    expect(req.method).toBe('traditional');
    expect(req.bounds).toEqual({ ...BACKGROUND_RESTORATION_BOUNDS });
    expect(Object.keys(req.bounds as object)).toHaveLength(18); // الحدود الثمانية عشر حرفياً
    expect(req.engineVersion).toBe(BACKGROUND_RESTORATION_ENGINE_VERSION);
    expect(req.cloudPrompt).toBeUndefined(); // لم يُمرَّر — لا مفتاح أصلاً

    // الحالة المقروءة تعرض المهمة CANDIDATE مع مصنوعها
    const state = readCleanupState(projDb, page01.id, meta.id);
    expect(state.jobs.find((j) => j.id === outcome.jobId)?.status).toBe('CANDIDATE');
    expect(state.artifacts.find((a) => a.id === outcome.artifactId)?.status).toBe('CANDIDATE');

    // الأصل لم يُمسّ (NFR-T5-001)
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) لقطة FR-T5-013 — النشر أولاً والمحجوزة تغلب + method المحلولة
  // ─────────────────────────────────────────────────────────────────────
  it('request-snapshot-frt5013: requestMeta يُنشر أولاً والمحجوزة تغلبه وmethod الغائبة تُحل traditional وcloudPrompt يُلتقط', async () => {
    const outcome = await runBackgroundRestoration(projDb, meta.dirPath, page01.id, {
      regionId: regionR1,
      // method غائبة حرفياً ⇒ المحلولة 'traditional' (الافتراضي الموثق)
      requestMeta: {
        foo: 'bar',
        engineVersion: 999, // محجوزة — يجب أن تُسحق بقيمة المحرك الحية
        zone: 'hijack', // محجوزة — 'region' تغلب
      },
      cloudPrompt: 'Reconstruct the missing background softly.',
    });
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');

    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    const req = jobRow.request;
    // المحجوزة تغلب مفاتيح requestMeta المتعارضة (النشر أولاً ثم التثبيت)
    expect(req.engineVersion).toBe(BACKGROUND_RESTORATION_ENGINE_VERSION);
    expect(req.zone).toBe('region');
    // المفتاح الأجنبي يمر كما هو — النشر لا يصفّي
    expect(req.foo).toBe('bar');
    // method المحلولة عند الغياب + cloudPrompt عند حضوره حرفياً
    expect(req.method).toBe('traditional');
    expect(req.cloudPrompt).toBe('Reconstruct the missing background softly.');
    expect(jobRow.method).toBe('traditional');
    // طقم مفاتيح اللقطة بالضبط — لا حقول نواتج أبداً (المخرجات تسكن providerMeta)
    expect(Object.keys(req).sort()).toEqual(
      [
        'bbox', 'bounds', 'cloudPrompt', 'engineVersion', 'foo', 'locked', 'maskDocumentId',
        'maskVersion', 'method', 'polygon', 'regionId', 'regionType', 'zone',
      ].sort(),
    );
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) الرفض الأمين needs-cloud (BG-05 — الحلقة الشحيحة، سبب مرحلة الصفر)
  // ─────────────────────────────────────────────────────────────────────
  it('needs-cloud-honest-refusal: BG-05 ⇒ FAILED بمسار needs-cloud بلا أي مصنوع والكود المصنَّف في عمود الخطأ', async () => {
    const outcome = await runRegion(page05.id, region05);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('needs-cloud');
    expect(outcome.error).toBe('BACKGROUND_RESTORATION_NEEDS_CLOUD:ring-insufficient');
    expect(outcome.reason).toBe('ring-insufficient'); // بوابة الملاءمة الأولى (12-1)
    expect(outcome.artifactId).toBeNull();
    expect(outcome.candidateRelPath).toBeNull();
    expect(outcome.affectedPx).toBe(0); // الصورة غير ممسوسة

    // لا مصنوع للصفحة إطلاقاً + المهمة FAILED بخطأها المصنَّف
    expect(listCleanupArtifacts(projDb, page05.id, meta.id)).toEqual([]);
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id);
    expect(jobRow!.status).toBe('FAILED');
    expect(jobRow!.error).toBe('BACKGROUND_RESTORATION_NEEDS_CLOUD:ring-insufficient');
    expect(jobRow!.endedAt).not.toBeNull(); // FAILED محطة

    // الأصل لم يُمسّ رغم الرفض
    expect(sha256File(page05.originalPath)).toBe(originalSha05);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) REGION_NOT_FOUND — الغياب الحرفي ومنطقة صفحة أخرى
  // ─────────────────────────────────────────────────────────────────────
  it('region-not-found: معرِّف غائب ومنطقة صفحة أخرى ⇒ FAILED REGION_NOT_FOUND بلا مصنوع', async () => {
    // (أ) منطقة لم تُدرج أصلاً
    const voidId = `${page01.id}:r-void`;
    const missing = await runRegion(page01.id, voidId);
    expect(missing.status).toBe('FAILED');
    expect(missing.error).toBe(`REGION_NOT_FOUND:${voidId}`);
    expect(missing.artifactId).toBeNull();
    expect(getCleanupJob(projDb, missing.jobId, meta.id)!.error).toBe(`REGION_NOT_FOUND:${voidId}`);

    // (ب) منطقة صفحة أخرى ليست منطقة هذه الصفحة — الرفض قبل أي تطبيق عابر
    const foreign = await runRegion(page01.id, region05); // region05 يسكن page05
    expect(foreign.status).toBe('FAILED');
    expect(foreign.error).toBe(`REGION_NOT_FOUND:${region05}`);
    expect(foreign.artifactId).toBeNull();
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === foreign.jobId)).toBeUndefined();
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) القفل — الرفض والتجاوز الصريح
  // ─────────────────────────────────────────────────────────────────────
  it('locked-region: منطقة مقفلة ⇒ MASK_REGION_LOCKED؛ وoverrideLocked وحده يجيزها إلى CANDIDATE', async () => {
    const lockedId = `${page01.id}:r-lock`;
    insertRegion(projDb, lockedId, page01.id, REGION01.regionType, REGION01.bbox, 1, REGION01.polygon);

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
  // (6) TOCTOU القفل — القفل بين إنشاء الصف والتشغيل (إعادة القراءة وقت التوزيع)
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-lock-race: منطقة تُنشأ مفتوحة ثم تُقفل قبل التشغيل ⇒ الرفض وقت التوزيع', async () => {
    const raceId = `${page01.id}:r-toctou`;
    insertRegion(projDb, raceId, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    // القفل يدخل بعد إنشاء الصف وقبل runBackgroundRestoration — البادئ يعيد قراءة
    // الصف وقت التوزيع (readRegionRow داخل المهمة) لا عند بناء اللقطة.
    projDb.prepare(`UPDATE regions SET locked = 1 WHERE id = ?`).run(raceId);

    const outcome = await runRegion(page01.id, raceId);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe(`MASK_REGION_LOCKED:${raceId}`);
    expect(outcome.artifactId).toBeNull();
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) TOCTOU الهندسة (11-18) — طفرة المضلع بين قراءتي اللقطة والتنفيذ
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-dispatch-mutation: زناد SQLite يطفّر المضلع بين قراءة اللقطة وقراءة التنفيذ ⇒ REGION_CHANGED_AT_DISPATCH', async () => {
    const raceId = `${page01.id}:r-dispatch`;
    insertRegion(projDb, raceId, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    // حقن TOCTOU حقيقي أحادي الخيط: زناد AFTER INSERT ON cleanup_jobs يشتعل
    // وقت إنشاء صف المهمة — بالضبط بين قراءة اللقطة (الخطوة 3 قبل الإدراج)
    // وقراءة التنفيذ (الخطوة 7 بعده) — فيطفّر رأس المضلع 7 بكسلات يميناً.
    const original = REGION01.polygon.map(([x, y]) => [x!, y!]);
    const mutated: number[][] = original.map(([x, y], i) => (i === 0 ? [x! + 7, y!] : [x!, y!]));
    const triggerName = 'trg_bgrest_dispatch_mutate';
    projDb.exec(
      `CREATE TRIGGER ${triggerName} AFTER INSERT ON cleanup_jobs ` +
        `BEGIN ` +
        `UPDATE regions SET polygon = '${JSON.stringify(mutated)}' WHERE id = '${raceId}'; ` +
        `END`,
    );
    let outcome: BackgroundRestorationOutcome;
    try {
      outcome = await runRegion(page01.id, raceId);
    } finally {
      projDb.exec(`DROP TRIGGER IF EXISTS ${triggerName}`);
    }
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe(`REGION_CHANGED_AT_DISPATCH:${raceId}`);
    expect(outcome.artifactId).toBeNull();
    expect(outcome.candidateRelPath).toBeNull();
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('FAILED');
    expect(jobRow.error).toBe(`REGION_CHANGED_AT_DISPATCH:${raceId}`);
    expect(jobRow.endedAt).not.toBeNull();
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    // برهان النافذة الزمنية: اللقطة شهدت الهندسة الأصلية (قُرئت قبل الزناد)
    // بينما صف المنطقة على القرص يحمل الآن الهندسة الطافرة — الحارس صحّد بينهما.
    expect(jobRow.request.polygon).toEqual(original.map(([x, y]) => [Math.round(x!), Math.round(y!)]));
    const rowAfter = JSON.parse(
      (projDb.prepare(`SELECT polygon FROM regions WHERE id = ?`).get(raceId) as { polygon: string }).polygon,
    ) as number[][];
    expect(rowAfter).toEqual(mutated);
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) قانون الهندسة (12-2) — بوابة منع التسطيح بالمستطيل
  // ─────────────────────────────────────────────────────────────────────
  it('geometry-insufficient: polygon معدوم أو برأسين ⇒ FAILED BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT بلا مصنوع', async () => {
    // (أ) صندوق فقط — polygon معدوم
    const bboxOnlyId = `${page01.id}:r-bbox`;
    insertRegion(projDb, bboxOnlyId, page01.id, REGION01.regionType, REGION01.bbox, 0, null);
    const bboxOnly = await runRegion(page01.id, bboxOnlyId);
    expect(bboxOnly.status).toBe('FAILED');
    expect(bboxOnly.error).toBe(`BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:${bboxOnlyId}`);
    expect(bboxOnly.artifactId).toBeNull();
    expect(bboxOnly.candidateRelPath).toBeNull();
    expect(getCleanupJob(projDb, bboxOnly.jobId, meta.id)!.error).toBe(
      `BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:${bboxOnlyId}`,
    );

    // (ب) مضلع برأسين فقط (<3) — نفس البوابة
    const twoVertsId = `${page01.id}:r-2verts`;
    const twoVerts = [
      [REGION01.polygon[0]![0]!, REGION01.polygon[0]![1]!],
      [REGION01.polygon[1]![0]!, REGION01.polygon[1]![1]!],
    ];
    insertRegion(projDb, twoVertsId, page01.id, REGION01.regionType, REGION01.bbox, 0, twoVerts);
    const degenerate = await runRegion(page01.id, twoVertsId);
    expect(degenerate.status).toBe('FAILED');
    expect(degenerate.error).toBe(`BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:${twoVertsId}`);
    expect(degenerate.artifactId).toBeNull();

    // بوابة قابلة للتدقيق بعد إنشاء المهمة — أثر مسموع لا رمي صامت
    expect(getCleanupJob(projDb, degenerate.jobId, meta.id)!.status).toBe('FAILED');
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === degenerate.jobId)).toBeUndefined();
    // لا تسطيح أبداً: لا نداء stampRect ولا deriveDetectionPolygon في مصدر المحرك
    // (صيغة النداء حصراً — نمط مسح cleaning-*-offline)؛ المسار الشرعي الوحيد
    // للهندسة stampPolygon عبر buildBackgroundZoneMask (قانون 12-2).
    expect(ENGINE_SRC.includes('stampRect(')).toBe(false);
    expect(ENGINE_SRC.includes('deriveDetectionPolygon(')).toBe(false);
    expect(ENGINE_SRC.includes('stampPolygon(')).toBe(true);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (9) المرساة (R-ANCHOR) — بصمة/احتواء/قراءة (الملف على القرص هو الحكم)
  // ─────────────────────────────────────────────────────────────────────
  it('anchor-stale: بصمة مزوَّرة وخروج عن الاحتواء وقراءة فاشلة ⇒ FAILED ANCHOR_STALE', async () => {
    const anchorId = `${page01.id}:r-anchor`;
    insertRegion(projDb, anchorId, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    const pageRow = projDb
      .prepare(`SELECT original_path, hash FROM pages WHERE id = ?`)
      .get(page01.id) as { original_path: string; hash: string };
    const tamperedHash = 'deadbeef'.repeat(8);

    try {
      // (أ) بصمة مزوَّرة — الملف على القرص لا يطابق عمود القاعدة
      projDb.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(tamperedHash, page01.id);
      const byHash = await runRegion(page01.id, anchorId);
      expect(byHash.status).toBe('FAILED');
      expect(byHash.error).toBe(`ANCHOR_STALE:${page01.id}`);
      expect(byHash.artifactId).toBeNull();
      expect(getCleanupJob(projDb, byHash.jobId, meta.id)!.status).toBe('FAILED');

      // (ب) خروج عن الاحتواء — مسار مطلق خارج جذر المشروع لا يُقرأ أبداً
      projDb
        .prepare(`UPDATE pages SET original_path = ?, hash = ? WHERE id = ?`)
        .run('/etc/hosts', pageRow.hash, page01.id);
      const byEscape = await runRegion(page01.id, anchorId);
      expect(byEscape.status).toBe('FAILED');
      expect(byEscape.error).toBe(`ANCHOR_STALE:${page01.id}`);
      expect(byEscape.artifactId).toBeNull();

      // (ج) قراءة فاشلة — مسار داخل الجذر لملف غير موجود
      projDb
        .prepare(`UPDATE pages SET original_path = ?, hash = ? WHERE id = ?`)
        .run(join(meta.dirPath, 'pages', 'missing-anchor.png'), pageRow.hash, page01.id);
      const byRead = await runRegion(page01.id, anchorId);
      expect(byRead.status).toBe('FAILED');
      expect(byRead.error).toBe(`ANCHOR_STALE:${page01.id}`);
      expect(byRead.artifactId).toBeNull();
    } finally {
      // إعادة المرساة الصادقة — بقية البطارية تعتمد عليها
      projDb
        .prepare(`UPDATE pages SET original_path = ?, hash = ? WHERE id = ?`)
        .run(pageRow.original_path, pageRow.hash, page01.id);
    }
    // الملف نفسه لم يُلمس — التلاعب كان في القاعدة حصراً
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10) INPUT_DECODE_FAILED — أصل غير PNG (قيد الطور الموثق)
  // ─────────────────────────────────────────────────────────────────────
  it('input-decode-failed: أصل غير PNG ⇒ FAILED INPUT_DECODE_FAILED بعد نجاح المرساة', async () => {
    const decodeId = `${page01.id}:r-decode`;
    insertRegion(projDb, decodeId, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    // بايتات نصية حتمية (لا RNG) — ليست أي صيغة صورة يعرفها المفكّك
    const fakeBytes = new TextEncoder().encode('NOT-A-PNG background-restoration decode gate probe\n');
    const fakeAbs = join(meta.dirPath, `fake-not-png-${page01.id}.bin`);
    writeFileSync(fakeAbs, fakeBytes);
    const pageRow = projDb
      .prepare(`SELECT original_path, hash FROM pages WHERE id = ?`)
      .get(page01.id) as { original_path: string; hash: string };
    // المرساة صادقة: البصمة = بصمة البايتات نفسها (البوابة بعدها هي فك PNG)
    projDb
      .prepare(`UPDATE pages SET original_path = ?, hash = ? WHERE id = ?`)
      .run(fakeAbs, sha256Bytes(fakeBytes), page01.id);
    try {
      const outcome = await runRegion(page01.id, decodeId);
      expect(outcome.status).toBe('FAILED');
      expect(outcome.error).toBe(`INPUT_DECODE_FAILED:${page01.id}`);
      expect(outcome.artifactId).toBeNull();
      expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.error).toBe(`INPUT_DECODE_FAILED:${page01.id}`);
    } finally {
      projDb
        .prepare(`UPDATE pages SET original_path = ?, hash = ? WHERE id = ?`)
        .run(pageRow.original_path, pageRow.hash, page01.id);
    }
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (11) قانون الأبعاد — لا resize صامت أبداً (10-3/10-4)
  // ─────────────────────────────────────────────────────────────────────
  it('mask-dims-mismatch: مستند بأبعاد مخالفة وعمود صفحة منحرف ⇒ MASK_DIMS_MISMATCH بصيغة <w>x<h>vs<W>x<H>', async () => {
    // (أ) مستند قناع بأبعاد تخالف الصفحة — لا قصّ ولا تمديد صامت
    const wrongDoc = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page01.id,
      regionId: null,
      kind: 'inpaint',
      imageHash: page01.hash,
      width: page01.width + 7,
      height: page01.height,
      actor: 'user',
    });
    const byDocDims = await runBackgroundRestoration(projDb, meta.dirPath, page01.id, {
      regionId: undefined as unknown as string, // نمط مستند القناع: غياب المفتاح
      maskDocumentId: wrongDoc.document.id,
      method: 'traditional',
    });
    expect(byDocDims.status).toBe('FAILED');
    expect(byDocDims.error).toBe(
      `MASK_DIMS_MISMATCH:${page01.width + 7}x${page01.height}vs${page01.width}x${page01.height}`,
    );
    expect(byDocDims.artifactId).toBeNull();

    // (ب) عمود الصفحة نفسه منحرف عن الأبعاد المفكوكة حرفياً — المفكوك هو الحكم
    const dimsId = `${page01.id}:r-dims`;
    insertRegion(projDb, dimsId, page01.id, REGION01.regionType, REGION01.bbox, 0, REGION01.polygon);
    try {
      projDb.prepare(`UPDATE pages SET width = ? WHERE id = ?`).run(page01.width + 1, page01.id);
      const byPageDims = await runRegion(page01.id, dimsId);
      expect(byPageDims.status).toBe('FAILED');
      expect(byPageDims.error).toBe(
        `MASK_DIMS_MISMATCH:${page01.width}x${page01.height}vs${page01.width + 1}x${page01.height}`,
      );
      expect(byPageDims.artifactId).toBeNull();
      expect(getCleanupJob(projDb, byPageDims.jobId, meta.id)!.error).toBe(
        `MASK_DIMS_MISMATCH:${page01.width}x${page01.height}vs${page01.width + 1}x${page01.height}`,
      );
    } finally {
      projDb.prepare(`UPDATE pages SET width = ? WHERE id = ?`).run(page01.width, page01.id);
    }
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (12) نمط مستند القناع — قناع المستخدم كما هو + بوابة النسخة
  // ─────────────────────────────────────────────────────────────────────
  it('mask-doc-mode: مستند قناع بمضلع BG-01 ⇒ CANDIDATE وaffectedPx = المرسوم وmaskVersionId = النسخة؛ ونسخة غائبة ⇒ MASK_VERSION_NOT_FOUND', async () => {
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page01.id,
      regionId: null,
      kind: 'inpaint',
      imageHash: page01.hash,
      width: page01.width,
      height: page01.height,
      actor: 'user',
    });
    // ضربة مضلع فوق منطقة البيان — v2 هي النشطة (قناع المستخدم كما هو)
    const v2 = await applyMaskEdit(
      projDb,
      meta.dirPath,
      created.document.id,
      { change: 'stroke', params: { strokes: [polyStroke(REGION01.polygon)], combine: 'merge' } },
      { actor: 'user' },
    );
    expect(v2.paintedPx).not.toBeNull();
    expect(v2.paintedPx!).toBeGreaterThan(0);
    const activeVersionId = getMaskDocumentState(projDb, created.document.id)!.activeVersionId;
    expect(activeVersionId).toBe(v2.id);

    const outcome = await runBackgroundRestoration(projDb, meta.dirPath, page01.id, {
      // نمط مستند القناع: غياب regionId حرفياً — «غياب مفتاح» عند المحقق النقي
      // (null/undefined غياب لكلا المحدِّدين — موثق في العقد)؛ النوع الأساسي
      // يطالب regionId فيُمرَّر غيابه بتصريح التضييق الموثق في رأس المحرك.
      regionId: undefined as unknown as string,
      maskDocumentId: created.document.id,
      method: 'traditional',
    });
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('flat-fill');
    // نمط المستند: كل بكسل مرسوم يُعبَّأ (zone = القناع حرفياً — لا حارس حدود)
    expect(outcome.affectedPx).toBe(v2.paintedPx);

    const row = listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.id === outcome.artifactId);
    expect(row!.maskVersionId).toBe(activeVersionId);
    // لقطة الطلب في نمط المستند: zone='mask-doc' بلا منطقة مرتبطة
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.request.zone).toBe('mask-doc');
    expect(jobRow.request.maskDocumentId).toBe(created.document.id);
    expect(jobRow.request.regionId).toBeNull();
    expect(jobRow.request.regionType).toBeNull();
    expect(jobRow.request.bbox).toBeNull();
    expect(jobRow.request.polygon).toBeNull();
    expect(jobRow.request.locked).toBeNull();
    expect(jobRow.request.maskVersion).toBeNull(); // النسخة النشطة (لم تُطلب برقمها)
    expect(jobRow.scope).toBe('page');
    expect(jobRow.regionIds).toEqual([]);

    // بوابة النسخة: طلب رقم نسخة غائب ⇒ MASK_VERSION_NOT_FOUND بلا مصنوع
    const byMissingVersion = await runBackgroundRestoration(projDb, meta.dirPath, page01.id, {
      regionId: undefined as unknown as string,
      maskDocumentId: created.document.id,
      maskVersion: 99,
      method: 'traditional',
    });
    expect(byMissingVersion.status).toBe('FAILED');
    expect(byMissingVersion.error).toBe(`MASK_VERSION_NOT_FOUND:${created.document.id}`);
    expect(byMissingVersion.artifactId).toBeNull();
    expect(getCleanupJob(projDb, byMissingVersion.jobId, meta.id)!.error).toBe(
      `MASK_VERSION_NOT_FOUND:${created.document.id}`,
    );
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (13) MASK_EMPTY — مستند قناع بلا أي ضربة (v1 الفارغة)
  // ─────────────────────────────────────────────────────────────────────
  it('mask-empty: مستند قناع فارغ (v1 البِكر) ⇒ FAILED MASK_EMPTY بلا مصنوع', async () => {
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page01.id,
      regionId: null,
      kind: 'inpaint',
      imageHash: page01.hash,
      width: page01.width,
      height: page01.height,
      actor: 'user',
    });
    expect(getMaskDocumentState(projDb, created.document.id)!.activeVersionId).toBe(created.version.id);

    const outcome = await runBackgroundRestoration(projDb, meta.dirPath, page01.id, {
      regionId: undefined as unknown as string,
      maskDocumentId: created.document.id,
      method: 'traditional',
    });
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe(`MASK_EMPTY:${page01.id}`);
    expect(outcome.artifactId).toBeNull();
    expect(outcome.affectedPx).toBe(0);
    expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.error).toBe(`MASK_EMPTY:${page01.id}`);
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (14) قصّ الحماية الجزئي — مستند protect فوق نصف المنطقة
  // ─────────────────────────────────────────────────────────────────────
  it('protect-reclip: protect فوق نصف المنطقة ⇒ affectedPx أصغر وحبر المحمي باقٍ ببايتاته وإعادة تطبيق التعبئة على القناع المقصوص', async () => {
    // (أ) خط الأساس غير المحمي — لا مستندات protect على الصفحة بعد
    const baseline = await runRegion(page01.id, regionR1);
    expect(baseline.status).toBe('CANDIDATE');
    expect(baseline.route).toBe('flat-fill');
    const baselineAbs = join(meta.dirPath, baseline.candidateRelPath!);

    // (ب) صندوق الحماية مشتق من هندسة البيان (لا إحداثيات مثبتة): النصف الأيسر
    //     من bbox المنطقة — فوق منطقة العمل حتماً وخارج الحلقة (الإطار الخارجي)
    //     فلا يفسد عينات الملاءمة.
    const protectBox = {
      x: REGION01.bbox.x,
      y: REGION01.bbox.y,
      w: Math.ceil(REGION01.bbox.w / 2),
      h: REGION01.bbox.h,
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
      projDb, meta.dirPath, created.document.id,
      { change: 'stroke', params: { strokes: [rectStroke(protectBox.x, protectBox.y, protectBox.w, protectBox.h)], combine: 'merge' } },
      { actor: 'user', rationale: 'حماية نصف منطقة BG-01 في اختبار مسار المخزن' }, // التحرير المباشر لمستند protect يستلزم مبرراً
    );
    expect(v2.paintedPx).toBe(protectBox.w * protectBox.h);

    // (ج) التشغيل المحمي — القصّ يقلّل التعبئة (إعادة تطبيق كاملة على المقصوص)
    const protectedRun = await runRegion(page01.id, regionR1);
    expect(protectedRun.status).toBe('CANDIDATE');
    expect(protectedRun.route).toBe('flat-fill');
    expect(protectedRun.affectedPx).toBeLessThan(baseline.affectedPx);
    expect(protectedRun.affectedPx).toBeGreaterThan(0);

    // (د) المحاسبة البكسلية: مجموعتان منفصلتان حصراً —
    //     · محمي: عُبِّئ في الأساس وبقي ببايتات الأصل في المحمي (غير فارغة)
    //     · تعبئة مشتركة: تغيّر في الاثنين وبنفس البايتات حرفياً (لون التعبئة
    //       نفسه — الحلقة لم تتأثر بالحماية) — أي بكسل تغيّر في المحمي دون
    //       تطابق مع الأساس يكسر عقد إعادة التطبيق
    const baselinePng = await decodeImagePng(new Uint8Array(readFileSync(baselineAbs)));
    const originalPng = await decodeImagePng(new Uint8Array(readFileSync(page01.originalPath)));
    const protectedPng = await decodeImagePng(
      new Uint8Array(readFileSync(join(meta.dirPath, protectedRun.candidateRelPath!))),
    );
    let protectedPx = 0;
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
        protectedPx++; // حجبته الحماية ⇒ بقي أصلياً
        continue;
      }
      protectedChanged++;
      const sameFill =
        baselinePng.rgba[p] === protectedPng.rgba[p] &&
        baselinePng.rgba[p + 1] === protectedPng.rgba[p + 1] &&
        baselinePng.rgba[p + 2] === protectedPng.rgba[p + 2];
      if (!sameFill) divergentFill++;
    }
    expect(protectedPx).toBeGreaterThan(0); // الحماية غطت منطقة عمل حقيقية وبقيت بايتاتها
    expect(divergentFill).toBe(0); // لا تعبئة divergent — نفس اللون حرفياً (إعادة تطبيق صادقة)
    expect(protectedChanged).toBeGreaterThan(0); // الجزء غير المحمي عُبِّئ فعلاً
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (15) PROTECTED_FULLY — protect يغطي المنطقة كلها
  // ─────────────────────────────────────────────────────────────────────
  it('protected-fully: protect يغطي كامل المنطقة ⇒ FAILED BACKGROUND_RESTORATION_PROTECTED_FULLY بلا مصنوع', async () => {
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page01.id,
      regionId: null,
      kind: 'protect',
      imageHash: page01.hash,
      width: page01.width,
      height: page01.height,
      actor: 'user',
    });
    // صندوق الحماية = bbox المنطقة كاملاً: يغطي منطقة العمل كلها ويبقى خارج
    // إطار الحلقة (يبدأ من حافة المنطقة نفسها) فتجتاز الملاءمة ثم يُقصّ كل شيء.
    const v2 = await applyMaskEdit(
      projDb, meta.dirPath, created.document.id,
      {
        change: 'stroke',
        params: {
          strokes: [rectStroke(REGION01.bbox.x, REGION01.bbox.y, REGION01.bbox.w, REGION01.bbox.h)],
          combine: 'merge',
        },
      },
      { actor: 'user', rationale: 'تغطية كاملة لمنطقة BG-01 لاختبار PROTECTED_FULLY' },
    );
    expect(v2.paintedPx).toBe(REGION01.bbox.w * REGION01.bbox.h);

    const outcome = await runRegion(page01.id, regionR1);
    expect(outcome.status).toBe('FAILED');
    expect(outcome.error).toBe('BACKGROUND_RESTORATION_PROTECTED_FULLY'); // حرفية بلا معامل
    expect(outcome.artifactId).toBeNull();
    expect(outcome.candidateRelPath).toBeNull();
    expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.error).toBe('BACKGROUND_RESTORATION_PROTECTED_FULLY');
    expect(listCleanupArtifacts(projDb, page01.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    expect(sha256File(page01.originalPath)).toBe(originalSha01);
    // إزالة مستندي الحماية (الجزئي والكامل) — لا يتسربان إلى تشغيلات page01 اللاحقة
    const protectIds = projDb
      .prepare(`SELECT id FROM mask_documents WHERE page_id = ? AND kind = 'protect'`)
      .all(page01.id) as Array<{ id: string }>;
    expect(protectIds).toHaveLength(2);
    for (const p of protectIds) {
      projDb.prepare(`DELETE FROM mask_documents WHERE id = ?`).run(p.id);
    }
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (16) قانون المرشّحين فقط — لا ACCEPTED تلقائي أبداً
  // ─────────────────────────────────────────────────────────────────────
  it('candidates-only-law: كل نجاح حتى الآن CANDIDATE حصراً — صفر ACCEPTED قبل أي مراجعة صريحة', () => {
    for (const page of [page01, page02, page05, page21]) {
      const state = readCleanupState(projDb, page.id, meta.id);
      // لا مصنوع مقبول ولا مهمة مقبولة على أي صفحة — القبول قرار مستخدم وحده
      expect(state.artifacts.filter((a) => a.status === 'ACCEPTED'), page.id).toEqual([]);
      expect(state.jobs.filter((j) => j.status === 'ACCEPTED'), page.id).toEqual([]);
      // كل مصنوع حتى الآن معلّق على مهمته واقف عند CANDIDATE — لا مراجعة جرت بعد
      for (const artifact of state.artifacts) {
        expect(artifact.status, `${page.id}/${artifact.id}`).toBe('CANDIDATE');
        const job = state.jobs.find((j) => j.id === artifact.jobId);
        expect(job, `${page.id}/${artifact.id}`).toBeDefined();
        expect(job!.status, `${page.id}/${artifact.id}`).toBe('CANDIDATE');
      }
    }
  });

  // ─────────────────────────────────────────────────────────────────────
  // (17أ) السحابة بلا مزود مفعّل — رفض مصنَّف بلا شبكة (قاعدة صف 33)
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-no-provider: اعتماديات حقيقية بلا مزود مفعّل ⇒ FAILED AI_CAPABILITY_MISSING بلا مصنوع', async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const usage = new InMemoryUsageStore();
    // تعطيل صريح للوهمي — الاختبار مستقل عن ترتيب التشغيلة (appDb مشترك)
    const mockSeeded = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mockSeeded, enabled: false });
    expect(registry.list().every((p) => !p.enabled)).toBe(true); // الكل Tier-2 غير متاح

    const outcome = await runBackgroundRestoration(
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
  // (17ب) الطريقة السحابية بلا اعتماديات — رمي قبل إنشاء المهمة
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-no-deps: method=cloud-inpainting بلا deps ⇒ رمي CLOUD_DEPS_INVALID@deps قبل أي صف مهمة', async () => {
    const jobsBefore = listCleanupJobs(projDb, page01.id, meta.id).length;
    await expect(
      runBackgroundRestoration(projDb, meta.dirPath, page01.id, {
        regionId: regionR1,
        method: 'cloud-inpainting',
      }),
    ).rejects.toThrow('BACKGROUND_RESTORATION_INVALID:CLOUD_DEPS_INVALID@deps');
    // لا مهمة أُنشئت أصلاً — الرمي سابق للإدراج (بوابة المدقق الأولى)
    expect(listCleanupJobs(projDb, page01.id, meta.id)).toHaveLength(jobsBefore);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (17ج) الوهمي المفعّل ببلاطة واحدة (ضلع ≤1800) — صدى بتّي موسوم (§20/صف 33)
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-mock-single-tile: الوهمي المفعّل (ضلع ≤1800) ⇒ CANDIDATE بصدى بتّي باباً-ببايت ودفتر [pending, settled-ok] وcostUsd:null', async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();

    const outcome = await runBackgroundRestoration(
      projDb,
      meta.dirPath,
      page01.id,
      { regionId: regionR1, method: 'cloud-inpainting' },
      { registry, usage, ledger },
    );
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBeNull();
    expect(outcome.tiles).toBeNull(); // بلاطة واحدة — لا خطة تبليط

    // affectedPx في المسار السحابي = بكسلات قناع المنطقة كاملة (المنطقة كلها
    // للمزود) — القناع من هندسة البيان عبر باني المحرك نفسه (لا رقم مثبت)
    const zonePx = countMaskPixels(
      buildBackgroundZoneMask(
        {
          regionId: REGION01.regionId,
          regionType: REGION01.regionType,
          bbox: REGION01.bbox,
          polygon: REGION01.polygon,
          locked: false,
        },
        page01.width,
        page01.height,
      )!,
    );
    expect(outcome.affectedPx).toBe(zonePx);

    // الصدى البتّي باباً-ببايت: مرشّح الوهمي = بايتات ملف الأصل كما دخلت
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
  // (18) BG-21 cloudPractice — التقطيع planInpaintTiles(1800، تداخل 160)
  // ─────────────────────────────────────────────────────────────────────
  it('cloud-mock-tiled-bg21: قناع 480×2000 ⇒ بلاطتا 480×1800 و480×360 بتداخل 160 ومرساة لكل بلاطة وتركيب مرجّح ≡ الأصل بتّياً', async () => {
    // (أ) خطة التقطيع المستقلة — من هندسة البيان عبر باني المحرك نفسه:
    //     مدى الرسم ⇒ صندوق التبليط ⇒ planInpaintTiles(1800، 160) بترتيب الأغنى.
    const zone21 = buildBackgroundZoneMask(
      {
        regionId: REGION21.regionId,
        regionType: REGION21.regionType,
        bbox: REGION21.bbox,
        polygon: REGION21.polygon,
        locked: false,
      },
      page21.width,
      page21.height,
    )!;
    expect(zone21).not.toBeNull();
    const pb = paintedBoundsOf(zone21);
    const tileBox = { x: pb.minX, y: pb.minY, w: pb.maxX - pb.minX + 1, h: pb.maxY - pb.minY + 1 };
    // سحابة الممارسة من المخطط: 480×2000 (صندوق الرسم) ⇒ ضلع 2000 > 1800 ⇒ تبليط
    expect(Math.max(tileBox.w, tileBox.h)).toBeGreaterThan(DEFAULT_INPAINT_BUDGET.maxTileSide);
    const plan = planInpaintTiles(
      zone21,
      tileBox,
      DEFAULT_INPAINT_BUDGET.maxTileSide,
      DEFAULT_INPAINT_BUDGET.tileOverlapPx,
    );
    expect(plan.length).toBeGreaterThanOrEqual(2); // ≥2 بلاطات (cloudPractice.expectMinTiles)
    expect(plan).toHaveLength(2); // 480×2000 ب step=1640 ⇒ بلاطتان بالضبط
    for (const tile of plan) {
      expect(tile.box.w).toBeLessThanOrEqual(DEFAULT_INPAINT_BUDGET.maxTileSide);
      expect(tile.box.h).toBeLessThanOrEqual(DEFAULT_INPAINT_BUDGET.maxTileSide);
      expect(tile.box.w).toBe(tileBox.w); // العرض كامل — الانقسام على المحور الطولي
    }
    // البلاطتان: 480×1800 (الأغنى — أولاً) و480×360 بتداخل 160px حرفياً
    expect(plan[0]!.box).toEqual({ x: tileBox.x, y: tileBox.y, w: tileBox.w, h: DEFAULT_INPAINT_BUDGET.maxTileSide });
    expect(plan[1]!.box).toEqual({
      x: tileBox.x,
      y: tileBox.y + DEFAULT_INPAINT_BUDGET.maxTileSide - DEFAULT_INPAINT_BUDGET.tileOverlapPx,
      w: tileBox.w,
      h: tileBox.h + tileBox.y - (tileBox.y + DEFAULT_INPAINT_BUDGET.maxTileSide - DEFAULT_INPAINT_BUDGET.tileOverlapPx),
    });
    const overlap = plan[0]!.box.y + plan[0]!.box.h - plan[1]!.box.y;
    expect(overlap).toBe(DEFAULT_INPAINT_BUDGET.tileOverlapPx); // 160px حرفياً

    // (ب) مراسي البلاطات المستقلة: قصاصات sharp من الأصل المفكوك (مرآة
    //     extractTilePng) — بصمة كل قصاصة وأبعادها تُطابق imageHash الدفتر.
    const originalRgba = await decodeRgba(page21.originalPath);
    const tileShas: string[] = [];
    for (const tile of plan) {
      const tilePng = await extractTilePng(originalRgba.rgba, page21.width, page21.height, tile.box);
      tileShas.push(sha256Bytes(tilePng));
      const meta = await sharp(Buffer.from(tilePng)).metadata();
      expect(meta.width).toBe(tile.box.w); // رِجْل الأبعاد في مرساة البلاطة
      expect(meta.height).toBe(tile.box.h);
    }
    expect(tileShas[0]).not.toBe(tileShas[1]); // قصاصتان مختلفتان — بصمتان مختلفتان

    // (ج) التشغيل السحابي المبلطل بالوهمي
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const outcome = await runBackgroundRestoration(
      projDb,
      meta.dirPath,
      page21.id,
      { regionId: region21, method: 'cloud-inpainting' },
      { registry, usage, ledger },
    );
    expect(outcome.status).toBe('CANDIDATE');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBeNull();
    expect(outcome.affectedPx).toBe(countMaskPixels(zone21)); // كامل منطقة العمل
    expect(outcome.tiles).toEqual({ planned: plan.length, sent: plan.length });

    // (د) مفاتيح الميزانية الفريدة لكل بلاطة: pending→settled لكل واحدة
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok', 'pending', 'settled-ok']);
    const pendingRows = ledger.rows.filter((r) => r.status === 'pending');
    expect(pendingRows.map((r) => r.ledgerId)).toEqual([
      `cj:${outcome.jobId}:t0`,
      `cj:${outcome.jobId}:t1`,
    ]);
    expect(pendingRows.map((r) => r.singleFlightKey)).toEqual([
      `${outcome.jobId}:${page21.id}:t0`,
      `${outcome.jobId}:${page21.id}:t1`,
    ]);
    // مرساة كل بلاطة {width, height, contentHash} — contentHash = بصمة القصاصة
    // (رِجْل الأبعاد أثبتها (أ) + نجاح صدى الوهمي نفسه: أي انحراف أبعاد كان
    // سيُفشل PROVIDER_DIMS_MISMATCH ويقتل المهمة).
    expect(pendingRows[0]!.imageHash).toBe(tileShas[0]);
    expect(pendingRows[1]!.imageHash).toBe(tileShas[1]);
    expect(usage.rows).toHaveLength(2);
    for (const u of usage.rows) {
      expect(u).toMatchObject({ status: 'ok', providerId: 'mock', images: 1 });
    }

    // (هـ) التركيب المرجّح المستقل عن الترتيب ≡ الأصل بتّياً — فرق الدرز صفر.
    //     برهان عدّة لا جودة مزود: الوهمي صدى فيكون المتوسط المرجّح لقيم
    //     متطابقة هو القيمة نفسها أياً كانت الأوزان وترتيب الجمع — هذا يثبت
    //     أن سياسة الدرج لا تلوّث البكسلات عند الحدود (الخارج كذلك من الأصل).
    const candidateRgba = await decodeRgba(join(meta.dirPath, outcome.candidateRelPath!));
    expect(candidateRgba.width).toBe(page21.width);
    expect(candidateRgba.height).toBe(page21.height);
    expect(Buffer.from(candidateRgba.rgba).equals(Buffer.from(originalRgba.rgba))).toBe(true);

    // (و) ميتا المصنوع المبلطل — route/tier/tiles بالتعداد وسياسة الدرز
    const row = listCleanupArtifacts(projDb, page21.id, meta.id).find((a) => a.id === outcome.artifactId)!;
    expect(row.providerId).toBe('mock');
    expect(row.costUsd).toBeNull(); // الوهمي بلا تكلفة
    expect(row.providerMeta).toMatchObject({
      route: 'cloud-dispatch',
      tier: 'large',
      mock: true,
      tiles: {
        planned: plan.length,
        sent: plan.length,
        overlapPx: DEFAULT_INPAINT_BUDGET.tileOverlapPx,
        seamPolicy: 'linear-weight-order-independent',
      },
    });
    const warnings = row.providerMeta.warnings as unknown[];
    expect(warnings).toHaveLength(plan.length); // تحذير لكل بلاطة — لا إزالة ولا دمج
    for (const w of warnings) expect(w).toBe(MOCK_WARNING);
    expect(getCleanupJob(projDb, outcome.jobId, meta.id)!.status).toBe('CANDIDATE');
    expect(sha256File(page21.originalPath)).toBe(originalSha21);
  }, 240000);

  // ─────────────────────────────────────────────────────────────────────
  // (19) الإلغاء — AiError AI_CANCELLED من محاكٍ معتمد بعدّاد نداء
  // ─────────────────────────────────────────────────────────────────────
  it('cancellation: AI_CANCELLED عند إرسال البلاطة الثانية ⇒ المهمة CANCELLED والناتج FAILED بأثر AI_CANCELLED ولا مصنوع جزئي', async () => {
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    const mock = registry.list().find((p) => p.id === 'mock')!;
    registry.upsert({ ...mock, enabled: true });
    const usage = new InMemoryUsageStore();
    // المحاكي: يرمي عند الصف الثالث للدفتر = pending البلاطة الثانية (بعد أن
    // استقرت الأولى كاملة) — إلغاء أثناء الإرسال المتسلسل.
    const ledger = new CancellingLedger(new InMemoryCleaningCallLedger(), 3, 'mock');

    const outcome = await runBackgroundRestoration(
      projDb,
      meta.dirPath,
      page21.id,
      { regionId: region21, method: 'cloud-inpainting' },
      { registry, usage, ledger },
    );
    // شكل الإلغاء الموثق: ناتج الدالة union مجمّد (CANDIDATE|FAILED) ⇒ FAILED
    expect(outcome.status).toBe('FAILED');
    expect(outcome.route).toBe('cloud-dispatch');
    expect(outcome.error).toBe(`AI_CANCELLED: ${CANCEL_MESSAGE}`);
    expect(outcome.artifactId).toBeNull();
    expect(outcome.candidateRelPath).toBeNull();
    expect(outcome.affectedPx).toBe(0);
    expect(outcome.tiles).toBeNull();

    // المهمة CANCELLED (قانونية من RUNNING — نمط Orchestrator) بأثرها المصنَّف
    const jobRow = getCleanupJob(projDb, outcome.jobId, meta.id)!;
    expect(jobRow.status).toBe('CANCELLED');
    expect(jobRow.error).toBe(`AI_CANCELLED: ${CANCEL_MESSAGE}`);
    expect(jobRow.endedAt).not.toBeNull(); // CANCELLED محطة

    // لا مصنوع جزئي أبداً: البلاطة الفاشلة أوقفت السلسلة — الأولى استقرت
    // كاملة (pending ثم settled-ok) والثانية علقت pending ثم الإلغاء.
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok', 'pending']);
    expect(usage.rows).toHaveLength(1); // البلاطة الأولى وحدها بلّغت استخداماً
    expect(listCleanupArtifacts(projDb, page21.id, meta.id).find((a) => a.jobId === outcome.jobId)).toBeUndefined();
    expect(sha256File(page21.originalPath)).toBe(originalSha21);
  }, 240000);

  // ─────────────────────────────────────────────────────────────────────
  // (20) إعادة التشغيل = مهمة جديدة (لا CANDIDATE_EXISTS)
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
  // (21) المراجعة — تثبيت تركيب J8b الموروث (11-12): قبولان ⇒ إزاحة وحيّ واحد
  // ─────────────────────────────────────────────────────────────────────
  it('review-supersede-j8b: منطقتا BG-02 مقبولتان تباعاً ⇒ إزاحة مقبول b1 وصف ACCEPTED حيّ واحد', async () => {
    // المنطقتان من البيان — كلٌّ مناطقته الخاصة (استقلال المناطق)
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
      reason: 'منطقة b1 مرمّمة',
      issues: [],
    });
    expect(reviewB1.decision).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, outB1.jobId, meta.id)!.status).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, outB1.jobId, meta.id)!.endedAt).not.toBeNull();
    const acceptedFileB1 = join(meta.dirPath, 'assets', 'cleanup', 'accepted', page02.id, `${artifactB1.id}.png`);
    expect(existsSync(acceptedFileB1)).toBe(true);
    expect(readFileSync(acceptedFileB1).equals(readFileSync(join(meta.dirPath, artifactB1.filePath)))).toBe(true);

    // القبول الثاني — إزاحة المقبول الحيّ السابق (دلالة P05 الموروثة، 11-12).
    // توثيق شفاف للقيد: نطاق الإزاحة (الصفحة، الدور 'clean') لا يميز المناطق —
    // قبول منطقة ثانية على نفس الصفحة يزيح مقبول الأولى حتى مع اختلاف المنطقة.
    // هذا الاختبار يثبّت السلوك الموثق (last-accept-wins) ولا يصلحه: التركيب
    // الحقيقي متعدد المناطق هو Phase 18/19 (FR-T5-013) فوق نفس الركيزة.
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
  // (22) الخناق مسلّح طوال البطارية + الأصول الأربعة لم تُمسّ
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
    expect(sha256File(page05.originalPath)).toBe(originalSha05);
    expect(sha256File(page21.originalPath)).toBe(originalSha21);
  });
});
