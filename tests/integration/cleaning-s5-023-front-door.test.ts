// ═══════════════════════════════════════════════════════════════════════════
// الباب الأمامي الحارس للإصلاح اليدوي نطاق-المنطقة — إغلاق S5-023 (STAGE 05 ·
// PHASE 21 · تحكيم 21-1). العيب المسجل (دفتر العيوب، الملاحظة المرحلة 20):
// لقطة طلب runManualRepair لم تكن تحمل هندسة المنطقة (bbox/polygon/locked)،
// فبوابة 9 في runCompositionAccept ترى snapBox=null ⇒ boxEqual=false ⇒ رفض
// REGION_CHANGED_AT_ACCEPT غير مشروط — أي أن مصنوع إصلاح نطاق-منطقة كان
// مستحيلاً قبوله عبر cleanup:review (الباب الأمامي الحارس حصراً — تحكيم 16-2).
// كل اختبارات القبول السابقة (phase-15 store-path باب المتجر · phase-18
// undo-redo صفوف اصطناعية بلقطات تحمل bbox) لم تلمس هذا المسار أبداً.
//
// الإصلاح (21-1): اللقطة تحمل الهندسة عند إنشاء المهمة — مرآة بناة TR/BC/BG
// حرفياً (regionType خاماً · bbox خاماً كما كُتب ويُقرَّب عند الاستهلاك —
// قانون P10-12 · المضلع مقرَّب الرؤوس عند الكتابة · locked منطقياً). البوابة
// 9 نفسها لم تُمسّ ولا إعفاء أُضيف — القبول يظل محروساً بالشروط نفسها.
//
// البطارية (كلها عبر المحرك الحقيقي runManualRepair ثم handleCleanupReview):
//  (1) الانحدار: نطاق-منطقة ⇒ REVIEW_REQUIRED ⇒ قبول الباب الأمامي ينجح —
//      كان يرمي REGION_CHANGED_AT_ACCEPT قبل الإصلاق حتماً.
//  (2) تثبيت اللقطة: regionType/bbox/polygon/locked بالقيم الحرفية للمنطقة
//      (شاهد مستقل: القيم من صف المنطقة الحي، لا من ثابت الاختبار وحده).
//  (3) البوابة 9 عضّتها باقية للإصلاح: تحريك المنطقة بعد التشغيل ⇒ رفض
//      REGION_CHANGED_AT_ACCEPT بصفر كتابة (المصنوع CANDIDATE والمهمة
//      REVIEW_REQUIRED كما كانتا).
//  (4) صدق اللقطات القديمة: صف مهمة بلقطة بلا هندسة (محاكاة ما قبل الإصلاح
//      بتحرير SQL موثق — العقد هو القاعدة) ⇒ الرفض نفسه موثقاً كسلوك
//      صادق للقطات غير القابلة للإعادة، لا كعيب.
//  (5) منطقة بمضلع كسري الرؤوس: التقريب قانون واحد على الجانبين (P10-12)
//      ⇒ القبول يمر.
//  (6) نطاق الصفحة (regionId معدوم): اكتشاف صادق أثناء هذه البطارية — بوابة 9
//      تُتخطى فعلاً، لكن عقيدة النطاق المجمدة (13-4 — بوابة 11/14 في
//      composition.ts) تجعل نطاق العمل = اتحاد (مضلع اللقطة ∪ bbox اللقطة ∪
//      قناع نسخة المصنوع)؛ إصلاح نطاق-الصفحة بلا حامل نطاق أصلاً (العمليات
//      عديمة الحالة 15-8 — لا مستند قناع) ⇒ نطاق فارغ ⇒ أي فرق يُرفض
//      COMPOSITION_OUT_OF_SCOPE — وهذا سلوك الباب الحارس قبل الإصلاح وبعده
//      حرفياً (اللقطة بلا هندسة في الحالتين). المسار القانوني الموثق لقبول
//      إصلاح نطاق-الصفحة هو باب المتجر recordCleanupReview (لا بوابات
//      التركيب) — يُثبَّت هنا بالبايت. حامل نطاق لإصلاح نطاق-الصفحة (اتحاد
//      هندسة العمليات مثلاً) قرار منتج مؤجل — قيد كقيود موثقة، لا إصلاح
//      صامت خارج تجميد 21-1.
//  (7) الخناق: صفر نداء شبكي (المحرك تقليدي صرف 15-4) والأصول لم تُمسّ.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta } from '@shared/domain/types';
import type { RepairOpEnvelope } from '@shared/cleaning/manualRepair';
import { runManualRepair, type ManualRepairResult } from '@main/services/cleaning/manualRepair';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import { getCleanupJob, listCleanupArtifacts, listCleanupReviews, recordCleanupReview } from '@main/services/cleaning/cleanupStore';
import { encodeImagePng } from '@main/services/cleaning/traditionalEngine';
import { ImportService } from '@main/services/import/importService';
import { makeContext, type TestContext } from '../helpers/context';

// ── هندسة الصفحة التوليفية 32×20 (نمط store-path المرجعي): كتلة حمراء على أبيض ──
const W = 32;
const H = 20;
const RED_BOX: BBox = { x: 2, y: 2, w: 14, h: 10 };
const FILL = { r: 10, g: 200, b: 30 };
// مضلع كسري الرؤوس حول الكتلة الحمراء — يثبّت قانون التقريب المتماثل (P10-12):
// الكتابة تقرب (Math.round) والبوابة تقرب الجانب الحي بالقانون نفسه.
const RED_POLY: number[][] = [
  [1.6, 1.4], [16.2, 1.6], [16.4, 12.3], [1.5, 12.2],
];

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** صف منطقة خام — بلا مضلع (نمط store-path). */
function insertRegion(db: Database.Database, id: string, pageId: string, bbox: BBox, locked: 0 | 1): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify(bbox), locked);
}

/** صف منطقة بمضلع — الجدول نفسه بحقل polygon غير معدوم. */
function insertPolygonRegion(db: Database.Database, id: string, pageId: string, bbox: BBox, polygon: number[][]): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify(bbox), JSON.stringify(polygon));
}

/** عملية repair-brush قياسية فوق الكتلة الحمراء (نمط store-path). */
function brushOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'repair-brush',
    params: {
      strokes: [{ tool: 'rect', points: [], radius: 1, box: RED_BOX }],
      fill: { kind: 'color', color: FILL },
    },
  };
}

describe('التنظيف: الباب الأمامي للإصلاح اليدوي نطاق-المنطقة — إغلاق S5-023 (FR-T5-010/013)', () => {
  // ── الحالة المشتركة ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page1: Page; // الانحدار + تثبيت اللقطة + البوابة العاضة
  let page2: Page; // اللقطة القديمة بلا هندسة (تحرير SQL موثق)
  let page3: Page; // منطقة المضلع الكسري
  let page4: Page; // نطاق الصفحة
  const originalSha: string[] = [];
  let fetchCalls = 0;

  async function fabricatePagePng(sentinelBlue: number): Promise<Uint8Array> {
    const rgba = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const p = i * 4;
      const x = i % W;
      const y = Math.floor(i / W);
      const inRed = x >= RED_BOX.x && x < RED_BOX.x + RED_BOX.w
        && y >= RED_BOX.y && y < RED_BOX.y + RED_BOX.h;
      rgba[p] = inRed ? 190 : 250;
      rgba[p + 1] = inRed ? 30 : 250;
      rgba[p + 2] = inRed ? 40 : 250;
      rgba[p + 3] = 255;
      if (x === W - 1 && y === H - 1) rgba[p + 2] = sentinelBlue;
    }
    return encodeImagePng({ width: W, height: H, rgba });
  }

  function runRepair(page: Page, regionId: string | null): Promise<ManualRepairResult> {
    return runManualRepair(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      ops: [brushOp()],
      regionId,
      requestMeta: { source: 's5-023-front-door' },
    }, []);
  }

  /** قبول الباب الأمامي الحارس حصراً (تحكيم 16-2 — runCompositionAccept). */
  function acceptViaFrontDoor(page: Page, artifactId: string) {
    return handleCleanupReview(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId: page.id,
      artifactId,
      decision: 'ACCEPTED',
      reviewer: 'user',
      reason: 's5-023 regression',
      issues: [],
    });
  }

  beforeAll(async () => {
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: s5-023 front-door never hits real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع باب الإصلاح الأمامي', 'editing');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    const made: Page[] = [];
    for (let i = 0; i < 4; i++) {
      const label = `p${i + 1}`;
      const chapter = ctx.projects.addChapter(meta.id, `الفصل ${label}`);
      const src = join(ctx.root, 'src', label);
      mkdirSync(src, { recursive: true });
      writeFileSync(join(src, `${label}.png`), await fabricatePagePng(90 + i));
      const report = await importer.importFolder(chapter.id, src);
      expect(report.imported, label).toEqual([`${label}.png`]);
      made.push(ctx.projects.listPages(projDb, chapter.id)[0]!);
    }
    page1 = made[0]!;
    page2 = made[1]!;
    page3 = made[2]!;
    page4 = made[3]!;
    for (const p of made) {
      expect(p.width).toBe(W);
      expect(p.height).toBe(H);
      originalSha.push(sha256File(p.originalPath));
    }

    insertRegion(projDb, `${page1.id}:r1`, page1.id, RED_BOX, 0);
    insertRegion(projDb, `${page2.id}:r1`, page2.id, RED_BOX, 0);
    insertPolygonRegion(projDb, `${page3.id}:rp`, page3.id, RED_BOX, RED_POLY);
  }, 120000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1) الانحدار ذاته: القبول عبر الباب الأمامي ينجح بعد الإصلاح
  // ─────────────────────────────────────────────────────────────────────
  it('front-door-region-scope-accept: إصلاح نطاق-منطقة ⇒ REVIEW_REQUIRED ⇒ handleCleanupReview ACCEPTED ينجح (كان يرمي REGION_CHANGED_AT_ACCEPT دائماً)', async () => {
    const res = await runRepair(page1, `${page1.id}:r1`);
    expect(res.status).toBe('REVIEW_REQUIRED');
    expect(res.artifactId).not.toBeNull();

    // القبول — هذا النداء تحديداً كان يرمي قبل الإصلاح (S5-023 حرفياً)
    const out = acceptViaFrontDoor(page1, res.artifactId);

    expect(out.review.decision).toBe('ACCEPTED');
    expect(out.artifactStatus).toBe('ACCEPTED');
    expect(out.jobStatus).toBe('ACCEPTED');

    // صف المراجعة + المصنوع المقبول على القرص (نمط store-path (8))
    const reviews = listCleanupReviews(projDb, res.artifactId);
    expect(reviews.at(-1)!.decision).toBe('ACCEPTED');
    const art = listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.id === res.artifactId)!;
    expect(art.status).toBe('ACCEPTED');
    expect(art.acceptedAt).not.toBeNull();
    const acceptedFile = join(meta.dirPath, 'assets/cleanup/accepted', page1.id, `${res.artifactId}.png`);
    expect(existsSync(acceptedFile)).toBe(true);
    expect(readFileSync(acceptedFile).equals(readFileSync(join(meta.dirPath, art.filePath)))).toBe(true);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) تثبيت اللقطة: الهندسة بالقيم الحرفية من صف المنطقة الحي
  // ─────────────────────────────────────────────────────────────────────
  it('snapshot-carries-geometry: لقطة الطلب تحمل regionType/bbox/polygon/locked — مرآة بناة TR/BC/BG', async () => {
    const res = await runRepair(page1, `${page1.id}:r1`);
    expect(res.status).toBe('REVIEW_REQUIRED');
    const job = getCleanupJob(projDb, res.jobId, meta.id)!;
    const req = job.request;
    // الشاهد الحي: القيم تطابق صف المنطقة، لا ثابتاً فقط
    expect(req.zone).toBe('region');
    expect(req.regionId).toBe(`${page1.id}:r1`);
    expect(req.regionType).toBe('dialogue');
    expect(req.bbox).toEqual({ x: RED_BOX.x, y: RED_BOX.y, w: RED_BOX.w, h: RED_BOX.h });
    expect(req.polygon).toBeNull(); // المنطقة بلا مضلع — معدوم ⇔ معدوم
    expect(req.locked).toBe(false);
    // القبول يمر أيضاً (منطقة ساكنة) ثم يزيح المقبول السابق (قانون الحيّ الواحد)
    acceptViaFrontDoor(page1, res.artifactId);
    const jobs = listCleanupArtifacts(projDb, page1.id, meta.id, { role: 'repair', status: 'ACCEPTED' });
    expect(jobs.filter((a) => a.supersededBy === null)).toHaveLength(1);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) البوابة 9 العاضة باقية: تحريك المنطقة بعد التشغيل ⇒ رفض بصفر كتابة
  // ─────────────────────────────────────────────────────────────────────
  it('gate9-moved-region-refuses: تحريك bbox بين التشغيل والقبول ⇒ REGION_CHANGED_AT_ACCEPT بلا أي كتابة', async () => {
    const res = await runRepair(page1, `${page1.id}:r1`);
    expect(res.status).toBe('REVIEW_REQUIRED');

    // تحريك المنطقة الحية (إحداثية واحدة تكفي — ≥ عتبة التقريب)
    projDb
      .prepare(`UPDATE regions SET bbox = ? WHERE id = ?`)
      .run(JSON.stringify({ ...RED_BOX, x: RED_BOX.x + 2 }), `${page1.id}:r1`);

    expect(() => acceptViaFrontDoor(page1, res.artifactId)).toThrow('REGION_CHANGED_AT_ACCEPT');

    // صفر كتابة عند الرفض: المصنوع CANDIDATE والمهمة REVIEW_REQUIRED كما كانتا
    const art = listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.id === res.artifactId)!;
    expect(art.status).toBe('CANDIDATE');
    expect(getCleanupJob(projDb, res.jobId, meta.id)!.status).toBe('REVIEW_REQUIRED');
    expect(listCleanupReviews(projDb, res.artifactId)).toEqual([]);
    expect(
      existsSync(join(meta.dirPath, 'assets/cleanup/accepted', page1.id, `${res.artifactId}.png`)),
    ).toBe(false);

    // إعادة المنطقة لمكانها ⇒ القبول يمر (اللفظة صادقة وليست رفضاً أعمى)
    projDb.prepare(`UPDATE regions SET bbox = ? WHERE id = ?`).run(JSON.stringify(RED_BOX), `${page1.id}:r1`);
    const out = acceptViaFrontDoor(page1, res.artifactId);
    expect(out.artifactStatus).toBe('ACCEPTED');
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) صدق اللقطات القديمة: بلا هندسة ⇒ الرفض موثق (سلوك صادق لا عيب)
  // ─────────────────────────────────────────────────────────────────────
  it('legacy-geometryless-snapshot-refuses-honestly: لقطة ما قبل الإصلاح (بلا bbox) تُرفض REGION_CHANGED_AT_ACCEPT — موثقة كقانون اللقطات غير القابلة للإعادة', async () => {
    const res = await runRepair(page2, `${page2.id}:r1`);
    expect(res.status).toBe('REVIEW_REQUIRED');

    // محاكاة صف مهمة ما قبل الإصلاح: تحرير SQL مباشر موثق — العقد هو القاعدة،
    // والصفوف التاريخية المكتوبة قبل الإصلاح تحمل هذا الشكل حرفياً.
    const job = getCleanupJob(projDb, res.jobId, meta.id)!;
    const stripped = { ...(job.request as Record<string, unknown>) };
    delete stripped.bbox;
    delete stripped.polygon;
    delete stripped.locked;
    delete stripped.regionType;
    projDb
      .prepare(`UPDATE cleanup_jobs SET request = ? WHERE id = ?`)
      .run(JSON.stringify(stripped), res.jobId);

    expect(() => acceptViaFrontDoor(page2, res.artifactId)).toThrow('REGION_CHANGED_AT_ACCEPT');
    const art = listCleanupArtifacts(projDb, page2.id, meta.id).find((a) => a.id === res.artifactId)!;
    expect(art.status).toBe('CANDIDATE');
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) مضلع كسري الرؤوس: التقريب قانون واحد على الجانبين ⇒ القبول يمر
  // ─────────────────────────────────────────────────────────────────────
  it('polygon-region-rounding-law: مضلع كسري ⇒ تقريب الكتابة = تقريب البوابة ⇒ قبول', async () => {
    const res = await runRepair(page3, `${page3.id}:rp`);
    expect(res.status).toBe('REVIEW_REQUIRED');

    // اللقطة كتبت الرؤوس مقربة (Math.round) — قانون P10-12
    const job = getCleanupJob(projDb, res.jobId, meta.id)!;
    const req = job.request as Record<string, unknown>;
    expect(req.polygon).toEqual(RED_POLY.map((p) => [Math.round(p[0]!), Math.round(p[1]!)]));

    const out = acceptViaFrontDoor(page3, res.artifactId);
    expect(out.artifactStatus).toBe('ACCEPTED');
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) نطاق الصفحة: عقيدة النطاق الفارغ (13-4) ترفض عبر الباب الحارس —
  //     وباب المتجر هو المسار القانوني الموثق (السلوك قبل/بعد الإصلاح حرفياً)
  // ─────────────────────────────────────────────────────────────────────
  it('page-scope-doctrine: الباب الحارس يرفض COMPOSITION_OUT_OF_SCOPE (نطاق فارغ موثق 13-4) وباب المتجر يقبل — لا تغيير سلوك من الإصلاح', async () => {
    const res = await runRepair(page4, null);
    expect(res.status).toBe('REVIEW_REQUIRED');

    // لقطة نطاق الصفحة لا تحمل حقول الهندسة (regionId معدوم — البوابة 9 تتخطى)
    const job = getCleanupJob(projDb, res.jobId, meta.id)!;
    const req = job.request as Record<string, unknown>;
    expect(req.zone).toBe('page');
    expect(req.regionId).toBeNull();
    expect(req.bbox).toBeNull();
    expect(req.polygon).toBeNull();
    expect(req.locked).toBeNull();

    // الباب الحارس: نطاق فارغ (لا bbox/مضلع/قناع) ⇒ أي فرق يُرفض — عقيدة 13-4
    // المجمدة، سلوك مطابق حرفياً لما قبل الإصلاح (الإصلاح أضاف null الصريح
    // فقط — parseRequestSnapshot يقرأ الغياب والnull بالمكافئ).
    expect(() => acceptViaFrontDoor(page4, res.artifactId)).toThrow('COMPOSITION_OUT_OF_SCOPE');

    // باب المتجر: المسار القانوني الموثق لقبول نطاق-الصفحة — يمر بالبايت
    const review = recordCleanupReview(projDb, meta.dirPath, res.artifactId, {
      decision: 'ACCEPTED',
      reviewer: 'user',
      reason: 'page-scope repair via store door (documented path)',
      issues: [],
    });
    expect(review.decision).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, res.jobId, meta.id)!.status).toBe('ACCEPTED');
    const art = listCleanupArtifacts(projDb, page4.id, meta.id).find((a) => a.id === res.artifactId)!;
    expect(art.status).toBe('ACCEPTED');
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) الخناق: صفر شبكة + الأصول الأربعة لم تُمسّ (NFR-T5-001)
  // ─────────────────────────────────────────────────────────────────────
  it('zero-network-and-originals-untouched: صفر نداء شبكي والأصول بالبايت كما كانت', () => {
    expect(fetchCalls).toBe(0);
    expect(sha256File(page1.originalPath)).toBe(originalSha[0]);
    expect(sha256File(page2.originalPath)).toBe(originalSha[1]);
    expect(sha256File(page3.originalPath)).toBe(originalSha[2]);
    expect(sha256File(page4.originalPath)).toBe(originalSha[3]);
    // الخناق مسلّح بعد انتهاء كل شيء أيضاً (نمط البطاريات القائمة)
    expect(() => globalThis.fetch('https://never.example/zenith')).toThrow(/ZERO-NETWORK/);
  }, 30000);
});
