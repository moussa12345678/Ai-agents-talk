// ═══════════════════════════════════════════════════════════════════════════
// مسار مخزن الإصلاح اليدوي — دورة حياة كاملة عبر runManualRepair (STAGE 05 ·
// PHASE 15 · FR-T5-010). مشروع حقيقي في tmp يستورد صفحات PNG توليفية 32×20
// (كتلة حمراء على أبيض — هندسة معلنة هنا لأن الاختبار هو من يصنع الصفحة، لا
// عطلة خارجية) ثم يثبّت تحكيمات 15-1..15-10 عبر المتجر الفعلي:
//
//  (1) المسار السعيد (قالب P10 حرفياً — 15-9): repair-brush على منطقة ⇒
//      REVIEW_REQUIRED (الترقية 15-6 — المحرك يرقّي CANDIDATE→REVIEW_REQUIRED
//      فور هبوط المصنوع لأن recordCleanupReview تتطلبها) بمصنوع role='repair'
//      ولقطة طلب كاملة (ops + opsDigest — 15-2) وinputHash = pages.hash
//      وproviderMeta.engine='manual-repair' وبذرة تاريخ داخل معاملة
//      (kind='cleanup:manual-repair'، revision=COALESCE(MAX)+1 — 15-2).
//  (2) الرفض النقي قبل إنشاء المهمة: MANUAL_REPAIR_INVALID (نصف قطر فاسد) و
//      REGION_NOT_FOUND وPAGE_NOT_FOUND وأصول الرقع (مفقودة/غير معلنة) —
//      رمي مصنَّف بلا أي صف مهمة.
//  (3) TOCTOU (15-5 — مرآة 11-18): منطقة تُنشأ مفتوحة ثم تُقفل قبل التشغيل ⇒
//      إعادة القراءة وقت التنفيذ تصطادها ⇒ failJob MANUAL_REPAIR_REGION_LOCKED.
//  (4) المرساة (R-ANCHOR — 15-1): تلاعب بـ pages.hash ⇒ FAILED ANCHOR_STALE.
//  (5) بصمة الرفض: الرفض النقي لا يكتب شيئاً إطلاقاً؛ بوابة دلالية تكتب صف
//      مهمة FAILED (المحرك يدرج المهمة قبل البوابات — موثّق بصدق أدناه) لكن
//      صفر مصنوعات وصفر ملفات: شجرة الملفات قبل ≡ بعد والأصل لم يُمسّ.
//  (6) إعادة قصّ الحماية (15-5 — مرآة 10-9): مستند protect فوق نصف مساحة
//      الفرشاة ⇒ محاسبة بكسلية بمجموعتين منفصلتين: المحمي ببايتات الأصل
//      حرفياً، وغير المحمي بلون التعبئة حرفياً.
//  (7) نطاق منطقة مقفلة + تثبيت حارس الطي بمسح المصدر: البوابة قبل RUNNING
//      وحارس تقاطع القناع داخل foldOps — كلاهما حيّ في المصدر.
//  (8) المراجعة — تركيب J8b عند role='repair' (مرآة 11-12): قبولان تباعاً ⇒
//      إزاحة المقبول الأول (superseded_by) وحيّ واحد لنطاق (الصفحة، 'repair').
//      فرق المرآة عن الفقاعات: المحرك يرقّي بنفسه إلى REVIEW_REQUIRED (15-6)
//      فلا نداء setCleanupJobStatus يدوي قبل القبول (REVIEW_REQUIRED→
//      REVIEW_REQUIRED انتقال غير قانوني).
//  (9) الإلغاء: جدول الانتقالات المجمد هو الحكم — REVIEW_REQUIRED لا تعود
//      READY؛ وPENDING→CANCELLED قانوني (مهمة PENDING حقيقية عبر insertCleanupJob)
//      والإلغاء متاح من كل حالة غير محطة.
// (10) إعادة التشغيل = مهمة جديدة (عقيدة runtime): مرتان ⇒ معرّفان مختلفان.
// (11) الخناق: fetch مخنوق برمي صاخب طوال البطارية وبعدّاد استدعاءات — صفر
//      نداء شبكي فعلي (صفر شبكة بالبنية — 15-4) + أصول الصفحات الأربع لم تُمسّ.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta } from '@shared/domain/types';
import {
  MANUAL_REPAIR_ENGINE_VERSION,
  MAX_REPAIR_OPS_PER_REQUEST,
  repairOpsDigestInput,
  type RepairOpEnvelope,
} from '@shared/cleaning/manualRepair';
import { runManualRepair, type ManualRepairResult } from '@main/services/cleaning/manualRepair';
import {
  insertCleanupJob,
  getCleanupJob,
  listCleanupArtifacts,
  listCleanupJobs,
  recordCleanupReview,
  setCleanupJobStatus,
} from '@main/services/cleaning/cleanupStore';
import { applyMaskEdit, createMaskDocument } from '@main/services/cleaning/maskEditor';
import { decodeImagePng, encodeImagePng } from '@main/services/cleaning/traditionalEngine';
import { ImportService } from '@main/services/import/importService';
import { canTransition } from '@shared/cleaning/model';
import { makeContext, type TestContext } from '../helpers/context';

// ── مصدر المحرك (مسح ثابت لحارس الطي — نمط cleaning-*-store-path الثابت) ──
const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'manualRepair.ts');
const ENGINE_SRC = readFileSync(ENGINE_SOURCE, 'utf8');

// ── هندسة الصفحة التوليفية 32×20: كتلة حمراء (2,2)-(15,11) على أبيض ──
const W = 32;
const H = 20;
const RED_BOX: BBox = { x: 2, y: 2, w: 14, h: 10 }; // 140 بكسل أحمر
const FILL = { r: 10, g: 200, b: 30 }; // لون تعبئة الفرشاة — مميز عن الأحمر والأبيض
// النصف الأيسر من مساحة الفرشاة — صندوق الحماية في اختبار إعادة القصّ
const PROTECT_BOX: BBox = { x: 2, y: 2, w: 7, h: 10 }; // 70 بكسل
// النصف الأيمن — الجزء غير المحمي الذي يجب أن يُعبَّأ فعلاً
const FREE_BOX: BBox = { x: 9, y: 2, w: 7, h: 10 }; // 70 بكسل
// صندوق بعيد عن مساحة الفرشاة كلياً (25,15)-(30,18) — لمناطق الأقفال
// الاختبارية (r-locked/r-lock/r-neighbor): منطقة النطاق نفسها تُرفض ببوابة
// القفل الذاتي، بينما حارس الطي (مرآة بوابة 13 NEIGHBOR_LOCKED) يمتحن
// تقاطع قناع العملية مع أقفال الجيران — فالمناطق السعيدة تبقى بلا مساس:
const LOCKED_BOX: BBox = { x: 25, y: 15, w: 6, h: 4 };

/** بصمة ملف على القرص. */
function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** شجرة الملفات النسبية مرتبة — بصمة قائمة (لا بايتات) لاختبار الرفض. */
function listTree(root: string): string[] {
  const out: string[] = [];
  const walk = (rel: string): void => {
    const abs = join(root, rel);
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      const r = rel === '' ? e.name : `${rel}/${e.name}`;
      if (e.isDirectory()) walk(r);
      else out.push(r);
    }
  };
  walk('');
  return out.sort();
}

/** صف منطقة خام (نمط p23-pipeline-regressions/runtime) — بكسل-فقط بلا مضلع. */
function insertRegion(db: Database.Database, id: string, pageId: string, bbox: BBox, locked: 0 | 1): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify(bbox), locked);
}

/** ضربة مستطيل (radius إلزامي في العقد ولا تستهلكه rect). */
function rectStroke(box: BBox): { tool: 'rect'; points: Array<{ x: number; y: number }>; radius: number; box: BBox } {
  return { tool: 'rect', points: [], radius: 1, box };
}

/** عملية repair-brush قياسية فوق الكتلة الحمراء بلون التعبئة المميز. */
function brushOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'repair-brush',
    params: { strokes: [rectStroke(RED_BOX)], fill: { kind: 'color', color: FILL } },
  };
}

/** عملية بنصف قطر فاسد (0 < REPAIR_RADIUS_MIN) — رفض نقي مصنَّف. */
function badRadiusOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'repair-brush',
    params: {
      strokes: [{ ...rectStroke(RED_BOX), radius: 0 }],
      fill: { kind: 'color', color: FILL },
    },
  };
}

/** عدد البكسلات داخل الصندوق المخالفة للمسند (بكسل أصلي أو لون التعبئة). */
function countBoxNot(
  _rgba: Uint8Array,
  box: BBox,
  pred: (p: number) => boolean,
): number {
  let n = 0;
  for (let y = box.y; y < box.y + box.h; y++) {
    for (let x = box.x; x < box.x + box.w; x++) {
      const p = (y * W + x) * 4;
      if (!pred(p)) n++;
    }
  }
  return n;
}

/** هل البكسل يطابق بايتات مرجعية حرفياً (4 قنوات)؟ */
function matchesRef(rgba: Uint8Array, ref: Uint8Array, p: number): boolean {
  return rgba[p] === ref[p] && rgba[p + 1] === ref[p + 1]
    && rgba[p + 2] === ref[p + 2] && rgba[p + 3] === ref[p + 3];
}

/** هل البكسل هو لون التعبئة المعتم حرفياً؟ */
function isFill(rgba: Uint8Array, p: number): boolean {
  return rgba[p] === FILL.r && rgba[p + 1] === FILL.g && rgba[p + 2] === FILL.b && rgba[p + 3] === 255;
}

describe('التنظيف: مسار مخزن الإصلاح اليدوي — دورة حياة كاملة على مشروع حقيقي (FR-T5-010)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let page1: Page; // مسار الحياة السعيد + المراجعة + إعادة التشغيل
  let page2: Page; // بصمة الرفض + إعادة قصّ الحماية
  let page3: Page; // PAGE_NOT_FOUND حصرياً — لا تُمس أبداً
  let page4: Page; // جدول الانتقالات والإلغاء
  const originalSha: string[] = [];
  const origRgba: Uint8Array[] = [];
  // عدّاد نداءات الخناق — الاختبار الختامي يطالب بالصفر المطلق
  let fetchCalls = 0;
  // نتيجة المسار السعيد + سابقة المراجعة — تُستكمل assertions في الاختبار الثاني
  let happyRes: ManualRepairResult;
  let happyOps: RepairOpEnvelope[] = [];
  let happyMaxRevBefore = 0;

  /** توليف صفحة PNG 32×20: كتلة حمراء على أبيض + بكسل مميز (31,19) لكل صفحة
   *  (يمنع اقتلاع الاستيراد للتكرار: hash مختلف لكل ملف حتماً). */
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
      if (x === W - 1 && y === H - 1) rgba[p + 2] = sentinelBlue; // البصمة المميزة
    }
    return encodeImagePng({ width: W, height: H, rgba });
  }

  /** تشغيل الإصلاح — غلاف موحّد فوق runManualRepair بمعرّف المشروع الثابت. */
  function runRepair(
    page: Page,
    ops: RepairOpEnvelope[],
    regionId: string | null = null,
    patchAssets: Array<{ patchAssetId: string; png: Uint8Array }> = [],
  ): Promise<ManualRepairResult> {
    return runManualRepair(
      projDb,
      meta.dirPath,
      {
        projectId: meta.id,
        pageId: page.id,
        ops,
        regionId,
        requestMeta: { source: 'integration-test' },
      },
      patchAssets,
    );
  }

  beforeAll(async () => {
    // الخناق العالمي أولاً (قيد التنفيذ): المحرك تقليدي صرف (15-4) — أي شبكة
    // حقيقية تُفشل البطارية بصوت عالٍ.
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: manual-repair store-path never hits real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع الإصلاح اليدوي', 'editing');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    // أربع صفحات توليفية — كل واحدة في فصل ومجلد مصدر مستقل (نمط العطلة)
    const made: Page[] = [];
    for (let i = 0; i < 4; i++) {
      const label = `p${i + 1}`;
      const chapter = ctx.projects.addChapter(meta.id, `الفصل ${label}`);
      const src = join(ctx.root, 'src', label);
      mkdirSync(src, { recursive: true });
      const png = await fabricatePagePng(200 + i);
      writeFileSync(join(src, `${label}.png`), png);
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
    }

    // المناطق: r1 مفتوحة (المسار السعيد/المراجعة/إعادة التشغيل)، r-toctou تُقفل
    // بعد الإدراج (اختبار TOCTOU)، r-anchor للمرساة، r-locked مقفلة من الولادة.
    insertRegion(projDb, `${page1.id}:r1`, page1.id, RED_BOX, 0);
    insertRegion(projDb, `${page1.id}:r-toctou`, page1.id, RED_BOX, 0);
    insertRegion(projDb, `${page1.id}:r-anchor`, page1.id, RED_BOX, 0);
    insertRegion(projDb, `${page1.id}:r-locked`, page1.id, LOCKED_BOX, 1);

    // بصمات الأصول الأربعة وفك الأصل قبل أي كتابة تنظيفية (NFR-T5-001)
    for (const p of made) {
      originalSha.push(sha256File(p.originalPath));
      const decoded = await decodeImagePng(new Uint8Array(readFileSync(p.originalPath)));
      origRgba.push(decoded.rgba);
    }
  }, 120000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1أ) المسار السعيد — الدورة الكاملة والمصفوف والطلب (قالب P10 — 15-9)
  // ─────────────────────────────────────────────────────────────────────
  it('happy-path-lifecycle: repair-brush على منطقة ⇒ REVIEW_REQUIRED بمصنوع repair ولقطة طلب كاملة', async () => {
    happyOps = [brushOp()];
    const revRow = projDb
      .prepare(`SELECT COALESCE(MAX(revision), 0) AS maxRev FROM history WHERE page_id = ?`)
      .get(page1.id) as { maxRev: number };
    happyMaxRevBefore = revRow.maxRev;

    happyRes = await runRepair(page1, happyOps, `${page1.id}:r1`);

    // النتيجة: الترقية 15-6 — المحرك يهبط بالمصنوع ثم يرقّي فوراً
    expect(happyRes.status).toBe('REVIEW_REQUIRED');
    expect(happyRes.artifactId).not.toBe('');
    expect(happyRes.opsApplied).toBe(1);
    expect(happyRes.affectedPx).toBe(RED_BOX.w * RED_BOX.h); // 140 — مساحة الضربة كاملة

    // صف المهمة: النية والطريقة والنطاق والمرساة (15-2 — العملليات الكاملة في request)
    const jobRow = getCleanupJob(projDb, happyRes.jobId, meta.id);
    expect(jobRow).not.toBeNull();
    expect(jobRow!.status).toBe('REVIEW_REQUIRED');
    expect(jobRow!.intent).toBe('manual-repair');
    expect(jobRow!.method).toBe('manual');
    expect(jobRow!.scope).toBe('region');
    expect(jobRow!.regionIds).toEqual([`${page1.id}:r1`]);
    expect(jobRow!.imageHash).toBe(page1.hash); // المرساة = pages.hash (R-ANCHOR)
    expect(jobRow!.error).toBeNull();
    expect(jobRow!.startedAt).toBeTruthy(); // RUNNING ختم البدء
    expect(jobRow!.endedAt).toBeNull(); // REVIEW_REQUIRED ليست محطة
    const req = jobRow!.request;
    expect(req.zone).toBe('region');
    expect(req.regionId).toBe(`${page1.id}:r1`);
    expect(req.method).toBe('manual');
    expect(req.engineVersion).toBe(MANUAL_REPAIR_ENGINE_VERSION);
    expect(req.source).toBe('integration-test'); // requestMeta يُدمج أول القبطة
    expect(req.ops).toEqual(happyOps); // العمليات الكاملة — إعادة تشغيل ممكنة
    expect(req.opsDigest).toBe(repairOpsDigestInput(happyOps));
    expect(req.bounds).toEqual({
      maxRepairOpsPerRequest: MAX_REPAIR_OPS_PER_REQUEST,
      engineVersion: MANUAL_REPAIR_ENGINE_VERSION,
    });

    // صف المصنوع: الدور 'repair' والمرساة وميتا المحرك التقليدي.
    // ملاحظة صادقة (اكتشاف W2c): المحرك يرقّي المهمة إلى REVIEW_REQUIRED لكن صف
    // المصنوع يبقى CANDIDATE (storeCleanupArtifact لا تُحدّث حالة الصف —
    // recordCleanupReview تقبل كليهما؛ التوثيق في التحكيم 15-6):
    const artifacts = listCleanupArtifacts(projDb, page1.id, meta.id);
    const row = artifacts.find((a) => a.id === happyRes.artifactId);
    expect(row).toBeDefined();
    expect(row!.role).toBe('repair');
    expect(row!.status).toBe('CANDIDATE');
    expect(row!.inputHash).toBe(page1.hash);
    expect(row!.maskVersionId).toBeNull(); // العمليات عديمة الحالة (15-8) — لا مستند قناع
    expect(row!.providerId).toBeNull(); // تقليدي صرف — لا مزود
    expect(row!.costUsd).toBeNull(); // ولا كلفة مختلقة
    expect(row!.width).toBe(W);
    expect(row!.height).toBe(H);
    expect(row!.providerMeta).toMatchObject({
      engine: 'manual-repair',
      manualRepairEngineVersion: MANUAL_REPAIR_ENGINE_VERSION,
      opsApplied: 1,
      affectedPx: RED_BOX.w * RED_BOX.h,
      opsDigest: repairOpsDigestInput(happyOps),
    });
    // المصنوع على القرص تحت مجلد المهمة الحصرية وبصمته مطابقة
    expect(row!.filePath).toBe(`assets/cleanup/candidates/${happyRes.jobId}/${page1.id}.png`);
    expect(existsSync(join(meta.dirPath, row!.filePath))).toBe(true);
    expect(existsSync(`${join(meta.dirPath, row!.filePath)}.tmp`)).toBe(false);
    expect(row!.sha256).toBe(sha256File(join(meta.dirPath, row!.filePath)));
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (1ب) المسار السعيد — المحاسبة البكسلية وبذرة التاريخ (15-2)
  // ─────────────────────────────────────────────────────────────────────
  it('happy-path-pixels-and-history: المرشّح يعبّئ الكتلة وحدها وبذرة التاريخ revision=MAX+1', async () => {
    // المرشّح بأبعاد الصفحة حرفياً
    const candidateAbs = join(meta.dirPath, 'assets/cleanup/candidates', happyRes.jobId, `${page1.id}.png`);
    const decoded = await decodeImagePng(new Uint8Array(readFileSync(candidateAbs)));
    expect(decoded.width).toBe(W);
    expect(decoded.height).toBe(H);
    const ref = origRgba[0]!;

    // داخل مساحة الفرشاة: لون التعبئة المعتم حرفياً (كل 140 بكسلاً)
    expect(countBoxNot(decoded.rgba, RED_BOX, (p) => isFill(decoded.rgba, p))).toBe(0);
    // خارج مساحة الفرشاة: بايتات الأصل حرفياً (4 قنوات)
    let outsideChanged = 0;
    for (let p = 0; p < decoded.rgba.length; p += 4) {
      if (!matchesRef(decoded.rgba, ref, p)) outsideChanged++;
    }
    expect(outsideChanged).toBe(RED_BOX.w * RED_BOX.h); // التغيير داخل الصندوق حصراً

    // بذرة التاريخ داخل المعاملة: kind/payload/inverse/revision (15-2)
    const hist = projDb
      .prepare(`SELECT id, page_id, kind, payload, inverse, label, actor, revision FROM history WHERE id = ?`)
      .get(`h:${happyRes.jobId}`) as
      | { id: string; page_id: string; kind: string; payload: string; inverse: string; label: string; actor: string; revision: number }
      | undefined;
    expect(hist).toBeDefined();
    expect(hist!.page_id).toBe(page1.id);
    expect(hist!.kind).toBe('cleanup:manual-repair');
    expect(JSON.parse(hist!.payload)).toEqual({
      kind: 'cleanup:manual-repair',
      jobId: happyRes.jobId,
      opsCount: 1,
      opsDigest: repairOpsDigestInput(happyOps),
    });
    expect(JSON.parse(hist!.inverse)).toEqual({ kind: 'cleanup:manual-repair', jobId: happyRes.jobId });
    expect(hist!.actor).toBe('user');
    expect(hist!.revision).toBe(happyMaxRevBefore + 1); // COALESCE(MAX)+1 داخل المعاملة
    expect(happyRes.historyRevision).toBe(happyMaxRevBefore + 1);
    // لا RGBA مضمّن أبداً — الحمولة معرّفات وأعداد حصراً (15-2)
    expect(hist!.payload).not.toContain('rgba');

    // الأصل لم يُمسّ (NFR-T5-001)
    expect(sha256File(page1.originalPath)).toBe(originalSha[0]);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2أ) رفض نقي — نصف قطر فاسد: رمي قبل أي صف مهمة
  // ─────────────────────────────────────────────────────────────────────
  it('pure-refusal-invalid-radius: radius=0 ⇒ رمي MANUAL_REPAIR_INVALID:RADIUS بلا صف مهمة', async () => {
    const jobsBefore = listCleanupJobs(projDb, page1.id, meta.id).length;
    await expect(runRepair(page1, [badRadiusOp()], `${page1.id}:r1`)).rejects.toThrow(
      'MANUAL_REPAIR_INVALID:RADIUS@ops[0].params.strokes[0].radius',
    );
    expect(listCleanupJobs(projDb, page1.id, meta.id)).toHaveLength(jobsBefore);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2ب) رفض نقي — منطقة مجهولة
  // ─────────────────────────────────────────────────────────────────────
  it('pure-refusal-region-not-found: regionId مجهول ⇒ رمي REGION_NOT_FOUND بلا صف مهمة', async () => {
    const jobsBefore = listCleanupJobs(projDb, page1.id, meta.id).length;
    await expect(runRepair(page1, [brushOp()], 'nope:xyz')).rejects.toThrow('REGION_NOT_FOUND:nope:xyz');
    expect(listCleanupJobs(projDb, page1.id, meta.id)).toHaveLength(jobsBefore);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2ج) رفض نقي — صفحة مجهولة
  // ─────────────────────────────────────────────────────────────────────
  it('pure-refusal-page-not-found: pageId مجهول ⇒ رمي PAGE_NOT_FOUND والصفحة الثالثة بلا مهام', async () => {
    const ghost = `${page1.id}x`;
    await expect(runRepair({ ...page1, id: ghost }, [brushOp()], null)).rejects.toThrow(`PAGE_NOT_FOUND:${ghost}`);
    // الصفحة الثالثة لم تُلمس إطلاقاً — صفر مهات ومصنوعات
    expect(listCleanupJobs(projDb, page3.id, meta.id)).toHaveLength(0);
    expect(listCleanupArtifacts(projDb, page3.id, meta.id)).toEqual([]);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2د) رفض نقي — أصول الرقع: معرّف معلن بلا بايتات، وبايتات بلا إعلان
  // ─────────────────────────────────────────────────────────────────────
  it('pure-refusal-patch-assets: رقعة معلنة مفقودة وأخرى غير معلنة ⇒ رمي مصنَّف بلا صف مهمة', async () => {
    const jobsBefore = listCleanupJobs(projDb, page1.id, meta.id).length;
    // (أ) العملية تعلن pa-x ولا patchAssets تحمله
    const patchOp: RepairOpEnvelope = {
      v: 1,
      tool: 'patch-replacement',
      params: { patches: [{ patchAssetId: 'pa-x', left: 0, top: 0 }] },
    };
    await expect(runRepair(page1, [patchOp], null)).rejects.toThrow('MANUAL_REPAIR_PATCH_ASSET_MISSING:pa-x');
    // (ب) patchAssets تحمل pa-extra والعملية لا تعلنه
    const tiny = await encodeImagePng({ width: 2, height: 2, rgba: new Uint8Array(16).fill(255) });
    await expect(runRepair(page1, [brushOp()], null, [{ patchAssetId: 'pa-extra', png: tiny }])).rejects.toThrow(
      'MANUAL_REPAIR_PATCH_ASSET_UNDECLARED:pa-extra',
    );
    expect(listCleanupJobs(projDb, page1.id, meta.id)).toHaveLength(jobsBefore);
    // ولا مجلد أصول رقع أُنشئ لأي من الرفضين
    expect(existsSync(join(meta.dirPath, 'assets/repair'))).toBe(false);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) TOCTOU (15-5 — مرآة 11-18): القفل بعد الإدراج وقبل التشغيل
  // ─────────────────────────────────────────────────────────────────────
  it('toctou-locked-after-insert: منطقة تُقفل بعد الإدراج ⇒ failJob MANUAL_REPAIR_REGION_LOCKED', async () => {
    const raceId = `${page1.id}:r-toctou`;
    // القفل يدخل بعد إنشاء الصف وقبل runManualRepair — المحرك يعيد قراءة الصف
    // وقت التنفيذ (البوابة الدلالية بعد READY) لا عند بناء المدقق النقي.
    projDb.prepare(`UPDATE regions SET locked = 1 WHERE id = ?`).run(raceId);
    try {
      const res = await runRepair(page1, [brushOp()], raceId);
      expect(res.status).toBe('FAILED');
      expect(res.artifactId).toBe('');
      expect(res.opsApplied).toBe(0);
      expect(res.affectedPx).toBe(0);
      expect(res.historyRevision).toBe(0);

      const jobRow = getCleanupJob(projDb, res.jobId, meta.id);
      expect(jobRow!.status).toBe('FAILED');
      expect(jobRow!.error).toBe(`MANUAL_REPAIR_REGION_LOCKED:${raceId}`);
      expect(jobRow!.endedAt).not.toBeNull(); // FAILED محطة
      // صفر مصنوعات لهذه المهمة — الفشل لا يلوّث المتجر
      expect(listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.jobId === res.jobId)).toBeUndefined();
      expect(sha256File(page1.originalPath)).toBe(originalSha[0]);
    } finally {
      // فك القفل — r-toctou فوق RED_BOX (مساحة الفرشاة السعيدة): بقاؤه مقفلاً
      // كان سيرفض كل اختبار لاحق عبر حارس أقفال الجيران (مرآة 13):
      projDb.prepare(`UPDATE regions SET locked = 0 WHERE id = ?`).run(raceId);
    }
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) المرساة (R-ANCHOR — 15-1): بصمة الأصل هي الحكم
  // ─────────────────────────────────────────────────────────────────────
  it('anchor-tamper: تلاعب بـ pages.hash ⇒ FAILED ANCHOR_STALE والملف على القرص هو الحكم', async () => {
    const tampered = 'deadbeef'.repeat(8);
    projDb.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(tampered, page1.id);
    try {
      const res = await runRepair(page1, [brushOp()], `${page1.id}:r-anchor`);
      expect(res.status).toBe('FAILED');
      expect(res.artifactId).toBe('');
      const jobRow = getCleanupJob(projDb, res.jobId, meta.id);
      expect(jobRow!.status).toBe('FAILED');
      expect(jobRow!.error).toBe(`ANCHOR_STALE:${page1.id}`);
      expect(jobRow!.endedAt).not.toBeNull();
      expect(listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.jobId === res.jobId)).toBeUndefined();
    } finally {
      // إعادة البصمة الصادقة — بقية البطارية تعتمد عليها
      projDb.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(page1.hash, page1.id);
    }
    // الملف نفسه لم يُلمس — التلاعب كان في القاعدة حصراً
    expect(sha256File(page1.originalPath)).toBe(originalSha[0]);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) بصمة الرفض — الجانب الذي يضمنه المحرك بصدق
  // ─────────────────────────────────────────────────────────────────────
  it('refusal-footprint-pin: الرفض النقي صفر أثر؛ والبوابة الدلالية صف FAILED بلا أي ملف أو مصنوع', async () => {
    // وثيقة صدق كاملة: المحرك يدرج صف cleanup_jobs قبل البوابات الدلالية
    // (insertCleanupJob في الخطوة 3، والبوابات في الخطوة 5 — manualRepair.ts)،
    // لذا بصمة «قاعدة-البيانات-ملفاً» تتغير حتماً عند فشل البوابة، ويستحيل
    // تثبيت قاعدة المشروع كاملة قبل ≡ بعد. ما يُثبَّت هنا هو الجانب الذي
    // يضمنه العقد فعلاً: صفر مصنوعات، صفر ملفات جديدة (شجرة القائمة قبل ≡
    // بعد)، والأصل ببصمته. الرفض النقي (قبل الإنشاء) لا يكتب حتى صف المهمة.
    const treeBefore = listTree(meta.dirPath);
    const shaBefore = sha256File(page2.originalPath);
    const jobsBefore = listCleanupJobs(projDb, page2.id, meta.id).length;
    expect(listCleanupArtifacts(projDb, page2.id, meta.id)).toEqual([]);

    // (أ) رفض نقي — لا صف مهمة أصلاً
    await expect(runRepair(page2, [badRadiusOp()], null)).rejects.toThrow(
      'MANUAL_REPAIR_INVALID:RADIUS@ops[0].params.strokes[0].radius',
    );
    expect(listCleanupJobs(projDb, page2.id, meta.id)).toHaveLength(jobsBefore);

    // (ب) بوابة دلالية — منطقة مقفلة على الصفحة الثانية
    const lockId = `${page2.id}:r-lock`;
    insertRegion(projDb, lockId, page2.id, LOCKED_BOX, 1);
    const refused = await runRepair(page2, [brushOp()], lockId);
    expect(refused.status).toBe('FAILED');
    expect(getCleanupJob(projDb, refused.jobId, meta.id)!.error).toBe(`MANUAL_REPAIR_REGION_LOCKED:${lockId}`);
    // صف المهمة الوحيد الجديد — الأثر الدلالي الموثق للبوابة (لا صفر صفوف)
    expect(listCleanupJobs(projDb, page2.id, meta.id)).toHaveLength(jobsBefore + 1);

    // الجانب المشترك المضمون: صفر مصنوعات وصفر ملفات والأصل لم يُمسّ
    expect(listCleanupArtifacts(projDb, page2.id, meta.id)).toEqual([]);
    expect(listTree(meta.dirPath)).toEqual(treeBefore); // لا مرشّح ولا أصل رقع
    expect(sha256File(page2.originalPath)).toBe(shaBefore);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) إعادة قصّ الحماية (15-5 — مرآة 10-9): مجموعتان منفصلتان حصراً
  // ─────────────────────────────────────────────────────────────────────
  it('protect-reclip: مستند protect فوق نصف الفرشاة ⇒ المحمي بأصل بايتاته وغير المحمي بلون التعبئة', async () => {
    // مستند حماية فوق النصف الأيسر من مساحة الفرشاة — تحرير مباشر يستلزم مبرراً
    const created = await createMaskDocument(projDb, meta.dirPath, {
      pageId: page2.id,
      regionId: null,
      kind: 'protect',
      imageHash: page2.hash,
      width: W,
      height: H,
      actor: 'user',
    });
    const v2 = await applyMaskEdit(
      projDb,
      meta.dirPath,
      created.document.id,
      { change: 'stroke', params: { strokes: [rectStroke(PROTECT_BOX)], combine: 'merge' } },
      { actor: 'user', rationale: 'حماية نصف مساحة الفرشاة في اختبار التكامل' },
    );
    expect(v2.paintedPx).toBe(PROTECT_BOX.w * PROTECT_BOX.h);

    // الفرشاة فوق مساحة الفرشاة كاملة (نطاق الصفحة — بلا منطقة)
    const res = await runRepair(page2, [brushOp()], null);
    expect(res.status).toBe('REVIEW_REQUIRED');
    // ملاحظة محاسبية صادقة: affectedPx يُجمع قبل الاستعادة (قانون 3 — الاستعادة
    // بعد-لكل-عملية لا تُطرح) فيحمل 140؛ الصافي المتغيّر فعلاً 70 (المحمي استُعيد).
    expect(res.affectedPx).toBe(RED_BOX.w * RED_BOX.h);

    const candidateAbs = join(meta.dirPath, 'assets/cleanup/candidates', res.jobId, `${page2.id}.png`);
    const decoded = await decodeImagePng(new Uint8Array(readFileSync(candidateAbs)));
    const ref = origRgba[1]!;

    // المحاسبة بالمجموعتين: المحمي (يسار) ببايتات الأصل حرفياً — كله، لا بعضه
    expect(countBoxNot(decoded.rgba, PROTECT_BOX, (p) => matchesRef(decoded.rgba, ref, p))).toBe(0);
    // وغير المحمي (يمين) بلون التعبئة المعتم حرفياً — كله
    expect(countBoxNot(decoded.rgba, FREE_BOX, (p) => isFill(decoded.rgba, p))).toBe(0);
    // ولا ثالث بينهما: لا بكسل داخل المساحة جمع بين الأصالة والتعبئة الناقصة
    expect(countBoxNot(decoded.rgba, RED_BOX, (p) => matchesRef(decoded.rgba, ref, p) || isFill(decoded.rgba, p))).toBe(0);
    // خارج مساحة الفرشاة: الأصل حرفياً
    let outsideChanged = 0;
    for (let p = 0; p < decoded.rgba.length; p += 4) {
      if (!matchesRef(decoded.rgba, ref, p)) outsideChanged++;
    }
    expect(outsideChanged).toBe(FREE_BOX.w * FREE_BOX.h); // الصافي 70 حصراً
    expect(sha256File(page2.originalPath)).toBe(originalSha[1]);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) نطاق المنطقة المقفلة + تثبيت حارس الطي بمسح المصدر
  // ─────────────────────────────────────────────────────────────────────
  it('locked-region-scope-and-fold-guard-pin: منطقة مقفلة من الولادة ⇒ failJob، والحارس مزدوج في المصدر', async () => {
    // (أ) القفل الذاتي: منطقة النطاق نفسها مقفلة ⇒ البوابة ترفض قبل RUNNING:
    const lockedId = `${page1.id}:r-locked`;
    const res = await runRepair(page1, [brushOp()], lockedId);
    expect(res.status).toBe('FAILED');
    expect(res.artifactId).toBe('');
    const jobRow = getCleanupJob(projDb, res.jobId, meta.id);
    expect(jobRow!.status).toBe('FAILED');
    expect(jobRow!.error).toBe(`MANUAL_REPAIR_REGION_LOCKED:${lockedId}`);
    expect(jobRow!.endedAt).not.toBeNull();
    expect(listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.jobId === res.jobId)).toBeUndefined();

    // (ب) حارس الطي — قفل الجار (مرآة بوابة 13 NEIGHBOR_LOCKED): نطاق الصفحة،
    // منطقة r-locked بعيدة عن RED_BOX، والفرشاة تمتد عمداً فوقها ⇒ الرفض
    // من داخل foldOps بأول جار متقاطع (id ASC) — المحرك يعلّم الغطاس:
    const reachOps: RepairOpEnvelope[] = [{
      v: 1,
      tool: 'repair-brush',
      params: {
        strokes: [rectStroke({ x: 2, y: 2, w: 28, h: 16 })], // يشمل RED_BOX وLOCKED_BOX معاً
        fill: { kind: 'color', color: FILL },
      },
    }];
    const neighbor = await runRepair(page1, reachOps, null);
    expect(neighbor.status).toBe('FAILED');
    expect(getCleanupJob(projDb, neighbor.jobId, meta.id)!.error)
      .toBe(`MANUAL_REPAIR_REGION_LOCKED:${lockedId}`);
    // صفر مصنوعات للمحاولتين
    expect(listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.jobId === neighbor.jobId)).toBeUndefined();

    // (ج) وثيقة صدق (نمط مسح المصدر الثابت): الحارس مزدوج — البوابة + داخل
    // الطي عبر lockedHit (قناع العملية أو صندوق الوجهة × صناديق الأقفال):
    const guardHits = ENGINE_SRC.split('MANUAL_REPAIR_REGION_LOCKED').length - 1;
    expect(guardHits, 'حارس 15-5 مفقود من مصدر المحرك').toBeGreaterThanOrEqual(2);
    expect(ENGINE_SRC.includes('lockedHit('), 'حارس تقاطع الطي مفقود').toBe(true);
    expect(ENGINE_SRC.includes('readLockedRegionBoxes'), 'قارئ صناديق الأقفال مفقود').toBe(true);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) المراجعة — تركيب J8b عند role='repair' (مرآة 11-12)
  // ─────────────────────────────────────────────────────────────────────
  it('review-supersede-j8b-repair-role: قبولان تباعاً ⇒ إزاحة الأول وحيّ واحد للدور repair', async () => {
    // فرق المرآة عن الفقاعات (15-6): المحرك يرقّي بنفسه إلى REVIEW_REQUIRED،
    // فالقبول يُسجَّل مباشرة — REVIEW_REQUIRED→REVIEW_REQUIRED غير قانوني في
    // آلة الانتقال، وأي setCleanupJobStatus يدوي هنا كان سيرمي ILLEGAL_TRANSITION.
    const runA = await runRepair(page1, [brushOp()], `${page1.id}:r1`);
    expect(runA.status).toBe('REVIEW_REQUIRED');

    // القبول الأول — لا إزاحة (لا حيّ سابق)
    const reviewA = recordCleanupReview(projDb, meta.dirPath, runA.artifactId, {
      decision: 'ACCEPTED',
      reviewer: 'user',
      reason: 'إصلاح أول مقبول',
      issues: [],
    });
    expect(reviewA.decision).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, runA.jobId, meta.id)!.status).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, runA.jobId, meta.id)!.endedAt).not.toBeNull();
    const artifactA = listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.id === runA.artifactId)!;
    expect(artifactA.status).toBe('ACCEPTED');
    expect(artifactA.acceptedAt).not.toBeNull();
    expect(artifactA.supersededBy).toBeNull();
    // نسخة المقبول على القرص مستقلة عن المرشّح وبايتاتها مطابقة
    const acceptedFileA = join(meta.dirPath, 'assets/cleanup/accepted', page1.id, `${runA.artifactId}.png`);
    expect(existsSync(acceptedFileA)).toBe(true);
    expect(readFileSync(acceptedFileA).equals(readFileSync(join(meta.dirPath, artifactA.filePath)))).toBe(true);

    // الوافد الثاني — مهمة ومصنوع جديدان ثم قبول يزيح الحيّ السابق
    const runB = await runRepair(page1, [brushOp()], `${page1.id}:r1`);
    expect(runB.status).toBe('REVIEW_REQUIRED');
    expect(runB.jobId).not.toBe(runA.jobId);
    expect(runB.artifactId).not.toBe(runA.artifactId);
    recordCleanupReview(projDb, meta.dirPath, runB.artifactId, { decision: 'ACCEPTED', reviewer: 'user' });

    const afterA = listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.id === runA.artifactId)!;
    const afterB = listCleanupArtifacts(projDb, page1.id, meta.id).find((a) => a.id === runB.artifactId)!;
    expect(afterA.status).toBe('ACCEPTED');
    expect(afterA.supersededBy).toBe(runB.artifactId); // الإزاحة تشير إلى الوافد الجديد
    expect(afterB.status).toBe('ACCEPTED');
    expect(afterB.supersededBy).toBeNull(); // الحيّ الواحد
    expect(getCleanupJob(projDb, runB.jobId, meta.id)!.status).toBe('ACCEPTED');

    // بالضبط صف ACCEPTED حيّ واحد لنطاق (الصفحة، الدور 'repair')
    const liveAccepted = listCleanupArtifacts(projDb, page1.id, meta.id, {
      role: 'repair',
      status: 'ACCEPTED',
    }).filter((a) => a.supersededBy === null);
    expect(liveAccepted).toHaveLength(1);
    expect(liveAccepted[0]!.id).toBe(runB.artifactId);
    // عزل الدور: الإصلاح لا يلوّث دور 'clean' إطلاقاً
    expect(listCleanupArtifacts(projDb, page1.id, meta.id, { role: 'clean', status: 'ACCEPTED' })).toEqual([]);
    expect(sha256File(page1.originalPath)).toBe(originalSha[0]);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (9) الإلغاء — جدول الانتقالات المجمد هو الحكم الوحيد
  // ─────────────────────────────────────────────────────────────────────
  it('cancel-transitions: REVIEW_REQUIRED لا تعود، وPENDING→CANCELLED قانوني، والإلغاء من كل غير-محطة', async () => {
    // مهمة محرك حقيقية هبطت REVIEW_REQUIRED — لا رجوع إلى READY (لا إعادة تشغيل
    // نفس المهمة: عقيدة runtime — retry = job جديد)
    const engineRun = await runRepair(page4, [brushOp()], null);
    expect(engineRun.status).toBe('REVIEW_REQUIRED');
    expect(() => setCleanupJobStatus(projDb, engineRun.jobId, 'READY')).toThrow(
      'ILLEGAL_TRANSITION:REVIEW_REQUIRED>READY',
    );

    // مهمة PENDING حقيقية عبر المخزن — الإلغاء من PENDING موثق وقانوني
    const pending = insertCleanupJob(projDb, {
      projectId: meta.id,
      pageId: page4.id,
      scope: 'page',
      regionIds: [],
      intent: 'manual-repair',
      method: 'manual',
      imageHash: page4.hash,
      request: { note: 'cancel-probe' },
    });
    expect(pending.status).toBe('PENDING');
    setCleanupJobStatus(projDb, pending.id, 'CANCELLED');
    const cancelled = getCleanupJob(projDb, pending.id, meta.id);
    expect(cancelled!.status).toBe('CANCELLED');
    expect(cancelled!.endedAt).not.toBeNull(); // المحطة تختم

    // جدول الانتقالات المجمد (model.ts): الإلغاء من كل حالة غير محطة؛ والمحطات
    // نهائية — لا إلغاء منها ولا إعادة (ACCEPTED/REJECTED/FAILED/CANCELLED)
    for (const s of ['PENDING', 'READY', 'RUNNING', 'CANDIDATE', 'REVIEW_REQUIRED'] as const) {
      expect(canTransition(s, 'CANCELLED'), `${s}→CANCELLED`).toBe(true);
    }
    for (const t of ['ACCEPTED', 'REJECTED', 'FAILED', 'CANCELLED'] as const) {
      expect(canTransition(t, 'CANCELLED'), `${t}→CANCELLED`).toBe(false);
    }
    expect(sha256File(page4.originalPath)).toBe(originalSha[3]);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (10) إعادة التشغيل = مهمة جديدة (عقيدة runtime — لا CANDIDATE_EXISTS)
  // ─────────────────────────────────────────────────────────────────────
  it('re-execution-new-job: نفس الطلب مرتين ⇒ معرّفا مهمتين مختلفان في مجلدين', async () => {
    const first = await runRepair(page1, [brushOp()], `${page1.id}:r1`);
    const second = await runRepair(page1, [brushOp()], `${page1.id}:r1`);
    expect(first.status).toBe('REVIEW_REQUIRED');
    expect(second.status).toBe('REVIEW_REQUIRED');
    expect(first.jobId).not.toBe(second.jobId);
    expect(first.artifactId).not.toBe(second.artifactId);
    // المرشّحان في مجلدين مستقلين — لا دهس ولا تصادم
    const path1 = `assets/cleanup/candidates/${first.jobId}/${page1.id}.png`;
    const path2 = `assets/cleanup/candidates/${second.jobId}/${page1.id}.png`;
    expect(path1).not.toBe(path2);
    expect(existsSync(join(meta.dirPath, path1))).toBe(true);
    expect(existsSync(join(meta.dirPath, path2))).toBe(true);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (11) الخناق مسلّح طوال البطارية + الأصول الأربعة لم تُمسّ (صفر شبكة 15-4)
  // ─────────────────────────────────────────────────────────────────────
  it('zero-network-and-originals-invariant: fetch لم يُستدعَ والأصول الأربعة ببصماتها ومراسيها', () => {
    // صفر نداء شبكي فعلي طوال البطارية — العدّاد لم يتحرك مرة واحدة
    expect(fetchCalls).toBe(0);
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
    expect(fetchCalls).toBe(1); // الاستدعاء الاستفزازي وحده
    // الأصول الأربعة: بصمة الملف وبصمة العمود (المرساة) لم تتغيرا بعد كل شيء
    const pages = [page1, page2, page3, page4];
    for (let i = 0; i < pages.length; i++) {
      expect(sha256File(pages[i]!.originalPath)).toBe(originalSha[i]);
      const row = projDb.prepare(`SELECT hash FROM pages WHERE id = ?`).get(pages[i]!.id) as { hash: string };
      expect(row.hash).toBe(pages[i]!.hash);
    }
  });
});
