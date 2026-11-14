// ═══════════════════════════════════════════════════════════════════════════
// تسلسلات دفعات التنظيف — الصف 20 من مصفوفة قبول المرحلة 05 (FR-T5-012)
// ============================================================================
// الغرض: إثبات صوت المعالجة الدفعية للتنظيف فوق المحركات الحقيقية عبر المتجر
// الفعلي: مشروع tmp حقيقي (makeContext + ImportService — نمط بطاريات مسار
// المتجر) يستورد صفحات PNG توليفية 64×48 (كتل حبر داكن على أبيض + بكسل
// بصمة مميز لكل صفحة — نمط fabricatePagePng في بطارية الإصلاح اليدوي،
// الهندسة معلنة هنا لأن الاختبار هو من يصنع الصفحات):
//
//   • اجتياح متعدد المناطق: المحرك الواحد (runTextRemoval traditional) فوق
//     3 مناطق في صفحة واحدة بتسلسل ⇒ 3 مهام مستقلة (معرفات مختلفة) و3
//     مصنوعات في مجلدات حصرية والأصل بتّياً لم يُمسّ.
//   • اجتياح متعدد الصفحات: 3 صفحات بمنطقة لكل منها ⇒ استقلال حالة كل
//     صفحة (قبول إحداها عبر الباب الأمامي لا يمسّ أخواتها).
//   • عزل الفشل: منطقة خلفيتها شبكة رقعة شطرنجية 2×2 تجعل مُقدِّر الحلقة
//     غير موثوق (rejectedFrac≈1 > ringMaxRejectFrac) ⇒ مهمة FAILED مصنَّفة
//     TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable بلا مصنوع — وأشقاء
//     المنطقة الفاشلة على صفحة أخرى يكتملون قبيلة الفشل وبعده دون أثر.
//   • شاهد نطاق batch على مستوى المتجر: الحرف 'batch' نوعيٌّ حصراً في
//     الشجرة (لا مُنتِج يستدعيه بعد — إدراج المستدعين scope 'region'/'page'
//     حصراً)، فتُدرج مهمة batch واحدة مباشرة عبر الباب الأمامي insertCleanupJob
//     وتُثبت ذهاباً وإياباً: region_ids يُخزَّن JSON ويُقرأ مصفوفة سليمة.
//   • محركات مختلطة على صفحة واحدة: إزالة نص (bbox) + تنظيف فقاعة (مضلع
//     ثماني — قانون الهندسة 11-2) ⇒ مهمتان بنيتين مستقلتين ومصنوعان
//     متساكنان لنفس الصفحة.
//   • عقيدة إعادة المحاولة: الفشل لا يُعاد تشغيله على الصف نفسه أبداً —
//     إعادة التشغيل مهمة جديدة، والصف FAILED محطة لا تُبعث (آلة الانتقال
//     المجمدة ترمي ILLEGAL_TRANSITION).
//   • صدق آلة الانتقال لصفوف batch: نفس الجدول المجمد حرفياً —
//     PENDING→CANCELLED قانوني، والسلسلة الأمامية كاملة قانونية، والإحياء
//     من المحطات محال.
//
// ما لا تغطيه (موثّق لا مسكوت عنه):
//   • المسار السحابي: صفر شبكة بالبنية — fetch مخنوق برمي صاخب طوال
//     البطارية بعدّاد (قانون الصف 33: قراءات السحاب مراجعة بشرية — مرحلة 21)
//     والاختبار الختامي يطالب بالصفر المطلق.
//   • مُنتِج batch فعلي (موزّع دفعات فوق المحركات): لا يوجد في الشجرة بعد —
//     الشاهد هنا على مستوى المتجر (إدراج مباشر + آلة الانتقال)، والتوزيع
//     الفعلي فوق المحركات يُثبَّت باجتياحات تسلسلية فوق مناطق/صفحات متعددة.
//   • المراحل اللاحقة للقبول (undo/redo وصورة العمل): ملك بطارياتها
//     (cleanup-undo-redo-store-path وcleanup-functional-regression).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta } from '@shared/domain/types';
import { runTextRemoval } from '@main/services/cleaning/textRemoval';
import type { TextRemovalOutcome } from '@main/services/cleaning/textRemoval';
import { runBubbleCleanup } from '@main/services/cleaning/bubbleCleanup';
import type { BubbleCleanupOutcome } from '@main/services/cleaning/bubbleCleanup';
import {
  getCleanupJob,
  insertCleanupJob,
  listCleanupArtifacts,
  listCleanupJobs,
  recordCleanupReview,
  setCleanupJobStatus,
} from '@main/services/cleaning/cleanupStore';
import { canTransition } from '@shared/cleaning/model';
import { encodeImagePng } from '@main/services/cleaning/traditionalEngine';
import { ImportService } from '@main/services/import/importService';
import { makeContext, type TestContext } from '../helpers/context';

// ── هندسة الصفحات التوليفية 64×48: أبيض (250) + كتل حبر داكن (30) ──
const W = 64;
const H = 48;
const BG_RGB: [number, number, number] = [250, 250, 250];
const INK_RGB: [number, number, number] = [30, 30, 30];
const CHECKER_RGB: [number, number, number] = [20, 20, 20];

// منطقة سعيدة (إزالة نص تقليدية): bbox بحلقة بيضاء 2px حول حبر داخلي —
// مُقدِّر الحلقة يرى مستوياً نقياً (span=0, rejectedFrac=0) ⇒ flat-fill.
const HAPPY_BBOX: BBox = { x: 2, y: 2, w: 24, h: 18 };
const HAPPY_INK: BBox = { x: 8, y: 7, w: 12, h: 8 };
const HAPPY_BBOX_2: BBox = { x: 36, y: 2, w: 24, h: 18 };
const HAPPY_INK_2: BBox = { x: 42, y: 7, w: 12, h: 8 };
const HAPPY_BBOX_3: BBox = { x: 2, y: 26, w: 24, h: 18 };
const HAPPY_INK_3: BBox = { x: 8, y: 31, w: 12, h: 8 };

// منطقة الفشل الصادق: شبكة رقعة شطرنجية 2×2 تملأ bbox كله — عينات الحلقة
// (حزام 2px داخل الحدود) متناوبة أبيض/داكن بتباعد ~115 > outlierTor=48 ⇒
// رفض شبه كامل ⇒ غير موثوق ⇒ مسار needs-cloud (رفض مصنَّف بلا مصنوع).
const CHECKER_BBOX: BBox = { x: 6, y: 6, w: 28, h: 22 };

// منطقة الفقاعة على الصفحة المختلطة: مضلع ثماني (قانون الهندسة 11-2 —
// bbox وحده يُرفض BUBBLE_GEOMETRY_INSUFFICIENT) بحبر صغير في الجوف؛ بعد
// حارس الحدود (تآكل 4px) يبقى جوف ≈300 بكسل والحبر 24 منها (≈8% < عتبة
// رفض الشواذ 40% وعتبة بقاء الأبيض في المرحلة الأولى ≈21.8%) ⇒ flat-fill.
const BC_POLYGON: number[][] = [
  [34, 22], [58, 22], [60, 24], [60, 44], [58, 46], [34, 46], [32, 44], [32, 24],
];
const BC_BBOX: BBox = { x: 32, y: 22, w: 29, h: 25 };
const BC_INK: BBox = { x: 43, y: 33, w: 6, h: 4 };

/** بصمة ملف على القرص. */
function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** صف منطقة خام (نمط cleaning-*-store-path) — polygon سلسلة JSON أو NULL. */
function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  bbox: BBox,
  polygon: number[][] | null,
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify(bbox), polygon === null ? null : JSON.stringify(polygon));
}

/** مواصفة صفحة توليفية واحدة: بصمة مميزة + كتل حبر + صندوق رقعة اختياري. */
interface PageSpec {
  file: string;
  sentinelBlue: number;
  inks: readonly BBox[];
  checker: BBox | null;
}

/** توليف صفحة PNG 64×48: أبيض + كتل حبر + رقعة شطرنجية اختيارية + بكسل
 *  بصمة مميز (63,47) لكل صفحة — يضمن بصمات مختلفة حتماً فلا اقتلاع للاستيراد. */
async function fabricatePagePng(spec: PageSpec): Promise<Uint8Array> {
  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const p = i * 4;
    const x = i % W;
    const y = Math.floor(i / W);
    let rgb: readonly [number, number, number] = BG_RGB;
    const c = spec.checker;
    if (
      c !== null && x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h
      && (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 1
    ) {
      rgb = CHECKER_RGB;
    }
    for (const ink of spec.inks) {
      if (x >= ink.x && x < ink.x + ink.w && y >= ink.y && y < ink.y + ink.h) rgb = INK_RGB;
    }
    rgba[p] = rgb[0];
    rgba[p + 1] = rgb[1];
    rgba[p + 2] = rgb[2];
    rgba[p + 3] = 255;
    if (x === W - 1 && y === H - 1) rgba[p + 2] = spec.sentinelBlue; // البصمة المميزة
  }
  return encodeImagePng({ width: W, height: H, rgba });
}

// الصفحات السبع: مضيف الاجتياح متعدد المناطق + ثلاث صفحات الاجتياح +
// صفحة الفشل + صفحة الأشقاء + الصفحة المختلطة (نص + فقاعة)
const PAGE_SPECS: readonly PageSpec[] = [
  { file: 'batch-multi.png', sentinelBlue: 201, inks: [HAPPY_INK, HAPPY_INK_2, HAPPY_INK_3], checker: null },
  { file: 'sweep-p1.png', sentinelBlue: 202, inks: [HAPPY_INK], checker: null },
  { file: 'sweep-p2.png', sentinelBlue: 203, inks: [HAPPY_INK], checker: null },
  { file: 'sweep-p3.png', sentinelBlue: 204, inks: [HAPPY_INK], checker: null },
  { file: 'fail-checker.png', sentinelBlue: 205, inks: [], checker: CHECKER_BBOX },
  { file: 'sibling-ok.png', sentinelBlue: 206, inks: [HAPPY_INK, HAPPY_INK_2], checker: null },
  { file: 'mixed-page.png', sentinelBlue: 207, inks: [HAPPY_INK, BC_INK], checker: null },
];

describe('التنظيف: تسلسلات الدفعات — اجتياح متعدد المناطق/الصفحات وعزل الفشل (صف 20 · FR-T5-012)', () => {
  // ── الحالة المشتركة (تُبنى مرة في beforeAll — كل اختبار يشغّل محركاته بنفسه) ──
  let ctx: TestContext;
  let meta: ProjectMeta;
  let projDb: Database.Database;
  let pgM: Page; // مضيف الاجتياح متعدد المناطق
  let pgP1: Page; // صفحات الاجتياح متعدد الصفحات
  let pgP2: Page;
  let pgP3: Page;
  let pgF: Page; // صفحة الفشل (الرقعة الشطرنجية)
  let pgS: Page; // صفحة أشقاء الفشل
  let pgX: Page; // الصفحة المختلطة (نص + فقاعة)
  let regM1 = '';
  let regM2 = '';
  let regM3 = '';
  let regP1 = '';
  let regP2 = '';
  let regP3 = '';
  let regBad = '';
  let regSib1 = '';
  let regSib2 = '';
  let regXTr = '';
  let regXBc = '';
  const originalSha = new Map<string, string>(); // pageId → بصمة الأصل قبل أي كتابة
  let allPages: Page[] = [];
  let fetchCalls = 0; // عدّاد نداءات الخناق — الختامي يطالب بالصفر المطلق

  /** تشغيل إزالة النص التقليدية على منطقة — غلاف موحّد بمعرّف المشروع الثابت. */
  function runTraditional(pageId: string, regionId: string): Promise<TextRemovalOutcome> {
    return runTextRemoval(projDb, meta.dirPath, {
      projectId: meta.id,
      pageId,
      regionId,
      method: 'traditional',
    });
  }

  /** تشغيل تنظيف الفقاعة التقليدي على منطقة (مضلع — قانون الهندسة 11-2). */
  function runBubble(pageId: string, regionId: string): Promise<BubbleCleanupOutcome> {
    return runBubbleCleanup(projDb, meta.dirPath, pageId, {
      regionId,
      method: 'traditional',
    });
  }

  /** شهادة عدم المساس: بصمة ملف الأصل على القرص ≡ مرجع التأسيس ومرساة pages.hash. */
  function expectOriginalPristine(page: Page): void {
    const ref = originalSha.get(page.id)!;
    expect(sha256File(page.originalPath), `أصل ${page.fileName}`).toBe(ref);
    const row = projDb.prepare(`SELECT hash FROM pages WHERE id = ?`).get(page.id) as { hash: string };
    expect(row.hash, `مرساة ${page.fileName}`).toBe(page.hash); // عقد الاستيراد لم يُمسّ
  }

  beforeAll(async () => {
    // الخناق العالمي أولاً: كل مسارات هذه البطارية تقليدية/قراءة ⇒ صفر شبكة
    // حصراً — أي شبكة حقيقية تُفشل البطارية بصوت عالٍ (صفر شبكة P08 §5).
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: batch sequences never hit real network');
    });

    ctx = makeContext();
    meta = ctx.projects.createProject('مشروع تسلسلات الدفعات', 'editing');
    const chapter = ctx.projects.addChapter(meta.id, 'فصل الدفعات');
    projDb = ctx.projects.openProject(meta.id).db;
    const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));

    // الصفحات السبع تولَّف ثم تستورد دفعة واحدة من مجلد مصدر واحد
    const src = join(ctx.root, 'src');
    mkdirSync(src, { recursive: true });
    for (const spec of PAGE_SPECS) {
      writeFileSync(join(src, spec.file), await fabricatePagePng(spec));
    }
    const report = await importer.importFolder(chapter.id, src);
    expect(report.imported).toHaveLength(PAGE_SPECS.length);
    expect(report.duplicates).toEqual([]);
    expect(report.rejected).toEqual([]);

    // مطابقة الصفحات بأسماء ملفاتها (لا بترتيبها — حتمية بلا افتراضات)
    const pages = ctx.projects.listPages(projDb, chapter.id);
    expect(pages).toHaveLength(PAGE_SPECS.length);
    const byFile = new Map(pages.map((p) => [p.fileName, p]));
    pgM = byFile.get('batch-multi.png')!;
    pgP1 = byFile.get('sweep-p1.png')!;
    pgP2 = byFile.get('sweep-p2.png')!;
    pgP3 = byFile.get('sweep-p3.png')!;
    pgF = byFile.get('fail-checker.png')!;
    pgS = byFile.get('sibling-ok.png')!;
    pgX = byFile.get('mixed-page.png')!;
    allPages = [pgM, pgP1, pgP2, pgP3, pgF, pgS, pgX];

    // مراسي التأسيس: الأبعاد المعلنة + بصمة الملف ≡ pages.hash (عقد الاستيراد)
    // + بصمات متمايزة (بكسل البصمة يؤدي دوره)
    for (const p of allPages) {
      expect(p.width, p.fileName).toBe(W);
      expect(p.height, p.fileName).toBe(H);
      expect(p.hash, p.fileName).toBe(sha256File(p.originalPath));
      originalSha.set(p.id, sha256File(p.originalPath));
    }
    expect(new Set(allPages.map((p) => p.hash)).size).toBe(allPages.length);

    // صفوف المناطق — الشكل `${pageId}:rN` (نمط runtime/store-path)
    regM1 = `${pgM.id}:r1`;
    regM2 = `${pgM.id}:r2`;
    regM3 = `${pgM.id}:r3`;
    regP1 = `${pgP1.id}:r1`;
    regP2 = `${pgP2.id}:r1`;
    regP3 = `${pgP3.id}:r1`;
    regBad = `${pgF.id}:r-bad`;
    regSib1 = `${pgS.id}:r-sib1`;
    regSib2 = `${pgS.id}:r-sib2`;
    regXTr = `${pgX.id}:r-tr`;
    regXBc = `${pgX.id}:r-bc`;
    insertRegion(projDb, regM1, pgM.id, HAPPY_BBOX, null);
    insertRegion(projDb, regM2, pgM.id, HAPPY_BBOX_2, null);
    insertRegion(projDb, regM3, pgM.id, HAPPY_BBOX_3, null);
    insertRegion(projDb, regP1, pgP1.id, HAPPY_BBOX, null);
    insertRegion(projDb, regP2, pgP2.id, HAPPY_BBOX, null);
    insertRegion(projDb, regP3, pgP3.id, HAPPY_BBOX, null);
    insertRegion(projDb, regBad, pgF.id, CHECKER_BBOX, null);
    insertRegion(projDb, regSib1, pgS.id, HAPPY_BBOX, null);
    insertRegion(projDb, regSib2, pgS.id, HAPPY_BBOX_2, null);
    insertRegion(projDb, regXTr, pgX.id, HAPPY_BBOX, null);
    insertRegion(projDb, regXBc, pgX.id, BC_BBOX, BC_POLYGON);
  }, 90000);

  afterAll(() => {
    projDb?.close();
    vi.unstubAllGlobals();
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1) اجتياح متعدد المناطق — المحرك الواحد فوق 3 مناطق بتسلسل
  // ─────────────────────────────────────────────────────────────────────
  it('multi-region-sweep: اجتياح ثلاث مناطق في صفحة واحدة بتسلسل ⇒ ثلاث مهام مستقلة وثلاثة مصنوعات حية والأصل بتّياً لم يُمسّ', async () => {
    const regionIds = [regM1, regM2, regM3];
    const outcomes: TextRemovalOutcome[] = [];
    for (const rid of regionIds) {
      const out = await runTraditional(pgM.id, rid);
      expect(out.status, rid).toBe('CANDIDATE');
      expect(out.route, rid).toBe('flat-fill');
      expect(out.error, rid).toBeNull();
      expect(out.artifactId, rid).not.toBeNull();
      expect(out.affectedPx, rid).toBeGreaterThan(0);
      outcomes.push(out);
    }

    // ثلاث مهام مستقلة تماماً: معرفات مختلفة ومجلدات مرشحين حصرية
    expect(new Set(outcomes.map((o) => o.jobId)).size).toBe(3);
    expect(new Set(outcomes.map((o) => o.artifactId)).size).toBe(3);
    expect(new Set(outcomes.map((o) => o.candidateRelPath)).size).toBe(3);

    // صف كل مهمة ومصنوعها: نطاق region بإشارة منطقته حصراً والأصل مرساةً
    for (let i = 0; i < outcomes.length; i++) {
      const out = outcomes[i]!;
      const rid = regionIds[i]!;
      const job = getCleanupJob(projDb, out.jobId, meta.id);
      expect(job, rid).not.toBeNull();
      expect(job!.status, rid).toBe('CANDIDATE');
      expect(job!.scope, rid).toBe('region');
      expect(job!.regionIds, rid).toEqual([rid]);
      expect(job!.intent, rid).toBe('text-removal');
      expect(job!.method, rid).toBe('traditional');
      expect(job!.imageHash, rid).toBe(pgM.hash);
      expect(job!.error, rid).toBeNull();
      expect(job!.startedAt, rid).toBeTruthy(); // RUNNING ختم البدء
      const arts = listCleanupArtifacts(projDb, pgM.id, meta.id);
      const art = arts.find((a) => a.id === out.artifactId);
      expect(art, rid).toBeDefined();
      expect(art!.regionId, rid).toBe(rid);
      expect(art!.role, rid).toBe('clean');
      expect(art!.status, rid).toBe('CANDIDATE');
      expect(art!.inputHash, rid).toBe(pgM.hash);
      expect(art!.sha256, rid).toBe(sha256File(join(meta.dirPath, art!.filePath)));
      expect(existsSync(join(meta.dirPath, art!.filePath)), rid).toBe(true);
    }

    // بالضبط ثلاثة مصنوعات على صفحة المضيف — لا أكثر ولا أقل
    expect(listCleanupArtifacts(projDb, pgM.id, meta.id)).toHaveLength(3);
    // الأصل بتّياً لم يُمسّ رغم الاجتياح كله (NFR-T5-001)
    expectOriginalPristine(pgM);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) اجتياح متعدد الصفحات — منطقة لكل صفحة واستقلال الحالة
  // ─────────────────────────────────────────────────────────────────────
  it('multi-page-sweep: ثلاث صفحات بمنطقة لكل منها ⇒ استقلال حالة كل صفحة (قبول إحداها لا يمسّ أخواتها) والأصول بكرٌ جميعاً', async () => {
    const targets: Array<{ page: Page; rid: string }> = [
      { page: pgP1, rid: regP1 },
      { page: pgP2, rid: regP2 },
      { page: pgP3, rid: regP3 },
    ];
    const outcomes: TextRemovalOutcome[] = [];
    for (const t of targets) {
      const out = await runTraditional(t.page.id, t.rid);
      expect(out.status, t.page.fileName).toBe('CANDIDATE');
      expect(out.route, t.page.fileName).toBe('flat-fill');
      outcomes.push(out);
    }

    // مهام مستقلة عبر الصفحات + مصنوع واحد لكل صفحة حصراً
    expect(new Set(outcomes.map((o) => o.jobId)).size).toBe(3);
    expect(new Set(outcomes.map((o) => o.artifactId)).size).toBe(3);
    for (const t of targets) {
      const jobs = listCleanupJobs(projDb, t.page.id, meta.id);
      expect(jobs, t.page.fileName).toHaveLength(1);
      expect(jobs[0]!.status, t.page.fileName).toBe('CANDIDATE');
      expect(jobs[0]!.regionIds, t.page.fileName).toEqual([t.rid]);
      expect(listCleanupArtifacts(projDb, t.page.id, meta.id), t.page.fileName).toHaveLength(1);
    }

    // استقلال الحالة: قبول صفحة P2 عبر الباب الأمامي (ترقية ثم قرار) لا يمسّ
    // مهمتي/مصنوعي P1 وP3 — كل صفحة جزيرة حالة قائمة بذاتها
    const acceptedJobId = outcomes[1]!.jobId;
    const acceptedArtifactId = outcomes[1]!.artifactId!;
    setCleanupJobStatus(projDb, acceptedJobId, 'REVIEW_REQUIRED');
    const review = recordCleanupReview(projDb, meta.dirPath, acceptedArtifactId, {
      decision: 'ACCEPTED',
      reviewer: 'user',
      reason: 'قبول اجتياح الصفحة الثانية — اختبار استقلال الحالة',
      issues: [],
    });
    expect(review.decision).toBe('ACCEPTED');
    expect(getCleanupJob(projDb, acceptedJobId, meta.id)!.status).toBe('ACCEPTED');
    const p2Arts = listCleanupArtifacts(projDb, pgP2.id, meta.id);
    expect(p2Arts[0]!.status).toBe('ACCEPTED');
    expect(p2Arts[0]!.acceptedAt).not.toBeNull();
    // الأخوات لم تتحرك من CANDIDATE إطلاقاً — لا مهمةً ولا مصنوعاً
    expect(getCleanupJob(projDb, outcomes[0]!.jobId, meta.id)!.status).toBe('CANDIDATE');
    expect(getCleanupJob(projDb, outcomes[2]!.jobId, meta.id)!.status).toBe('CANDIDATE');
    expect(listCleanupArtifacts(projDb, pgP1.id, meta.id)[0]!.status).toBe('CANDIDATE');
    expect(listCleanupArtifacts(projDb, pgP3.id, meta.id)[0]!.status).toBe('CANDIDATE');
    expect(listCleanupJobs(projDb, pgP1.id, meta.id)).toHaveLength(1);
    expect(listCleanupJobs(projDb, pgP3.id, meta.id)).toHaveLength(1);

    // الأصول الثلاثة بتّياً بكر بعد الاجتياح والقبول معاً
    expectOriginalPristine(pgP1);
    expectOriginalPristine(pgP2);
    expectOriginalPristine(pgP3);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) عزل الفشل — منطقة needs-cloud بين أشقاء مكتملين على صفحة أخرى
  // ─────────────────────────────────────────────────────────────────────
  it('failure-isolation: فشل منطقة needs-cloud لا يلوّث أشقاءها على صفحة أخرى — خطأ مصنَّف بلا مصنوع والأشقاء مكتملون', async () => {
    // شقيق مكتمل قبل الفشل — المتجر سليم قبيلة
    const okBefore = await runTraditional(pgS.id, regSib1);
    expect(okBefore.status).toBe('CANDIDATE');
    expect(okBefore.route).toBe('flat-fill');

    // المنطقة الفاشلة: الرقعة الشطرنجية تجعل حلقة الخلفية غير موثوقة
    const bad = await runTraditional(pgF.id, regBad);
    expect(bad.status).toBe('FAILED');
    expect(bad.route).toBe('needs-cloud');
    expect(bad.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(bad.artifactId).toBeNull();
    expect(bad.candidateRelPath).toBeNull();
    expect(bad.affectedPx).toBe(0);

    // صف المهمة الفاشلة: FAILED محطة بخطأها المصنَّف حرفياً
    const badJob = getCleanupJob(projDb, bad.jobId, meta.id);
    expect(badJob).not.toBeNull();
    expect(badJob!.status).toBe('FAILED');
    expect(badJob!.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(badJob!.endedAt).not.toBeNull(); // FAILED محطة
    // لا مصنوع للفشل إطلاقاً — صفحة الفشل كلها بلا مصنوعات
    expect(listCleanupArtifacts(projDb, pgF.id, meta.id)).toEqual([]);

    // شقيق مكتمل بعد الفشل — فشل منطقةٍ لم يلوّث المتجر ولا المحركات
    const okAfter = await runTraditional(pgS.id, regSib2);
    expect(okAfter.status).toBe('CANDIDATE');
    expect(okAfter.route).toBe('flat-fill');
    expect(okAfter.jobId).not.toBe(okBefore.jobId);
    expect(okAfter.artifactId).not.toBe(okBefore.artifactId);

    // الأشقاء: مهمتان CANDIDATE ومصنوعان اثنان على صفحتهما
    expect(getCleanupJob(projDb, okBefore.jobId, meta.id)!.status).toBe('CANDIDATE');
    expect(getCleanupJob(projDb, okAfter.jobId, meta.id)!.status).toBe('CANDIDATE');
    const sibArts = listCleanupArtifacts(projDb, pgS.id, meta.id);
    expect(sibArts).toHaveLength(2);
    for (const art of sibArts) {
      expect(art.status).toBe('CANDIDATE');
      expect(existsSync(join(meta.dirPath, art.filePath))).toBe(true);
    }
    // كلتا الصفحتين (الفاشلة والشقيقة) أصلهما بتّياً لم يُمسّ — الفشل لا يدمّر
    expectOriginalPristine(pgF);
    expectOriginalPristine(pgS);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) شاهد نطاق batch على مستوى المتجر — الحرف النوعي بلا مُنتِج
  // ─────────────────────────────────────────────────────────────────────
  it('batch-scope-store-roundtrip: مهمة نطاق batch عبر الباب الأمامي للمخزن ⇒ region_ids JSON يطابق ذهاباً وإياباً حرفياً', () => {
    // الحرف 'batch' نوعيٌّ في الشجرة (لا مُنتِج يستدعيه) — الإدراج المباشر عبر
    // الباب الأمامي للمخزن هو الشاهد الوحيد الممكن لهذا الطور
    const batch = insertCleanupJob(projDb, {
      projectId: meta.id,
      pageId: pgM.id,
      scope: 'batch',
      regionIds: [regM1, regM2, regM3],
      intent: 'text-removal',
      method: 'traditional',
      imageHash: pgM.hash,
      request: { note: 'batch-witness', source: 'integration-test', regions: 3 },
    });
    expect(batch.status).toBe('PENDING'); // الولادة PENDING — لم تُشغَّل بعد
    expect(batch.scope).toBe('batch');
    expect(batch.regionIds).toEqual([regM1, regM2, regM3]);

    // القراءة الراجعة عبر getCleanupJob: النطاق والمصفوفة سليمان حرفياً
    const readBack = getCleanupJob(projDb, batch.id, meta.id);
    expect(readBack).not.toBeNull();
    expect(readBack!.scope).toBe('batch');
    expect(readBack!.regionIds).toEqual([regM1, regM2, regM3]); // JSON ذهاباً وإياباً
    expect(readBack!.intent).toBe('text-removal');
    expect(readBack!.method).toBe('traditional');
    expect(readBack!.imageHash).toBe(pgM.hash);
    expect(readBack!.status).toBe('PENDING');
    expect(readBack!.startedAt).toBeNull(); // لم تبدأ
    expect(readBack!.endedAt).toBeNull();
    expect(readBack!.request).toMatchObject({ note: 'batch-witness', source: 'integration-test' });

    // شاهد العمود الخام: region_ids مخزَّن سلسلة JSON للمصفوفة نفسها
    const raw = projDb
      .prepare(`SELECT scope, region_ids FROM cleanup_jobs WHERE id = ?`)
      .get(batch.id) as { scope: string; region_ids: string };
    expect(raw.scope).toBe('batch');
    expect(JSON.parse(raw.region_ids)).toEqual([regM1, regM2, regM3]);

    // الصف يُعدّ ضمن مهام الصفحة في القارئ الجولة
    expect(listCleanupJobs(projDb, pgM.id, meta.id).map((j) => j.id)).toContain(batch.id);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) محركات مختلطة على صفحة واحدة — نص (bbox) + فقاعة (مضلع)
  // ─────────────────────────────────────────────────────────────────────
  it('mixed-engines-one-page: إزالة نص وتنظيف فقاعة على صفحة واحدة ⇒ مهمتان ومصنوعان متساكنان بنيتين مستقلتين', async () => {
    // محرك إزالة النص على منطقته (نمط bbox — حلقة بيضاء حول الحبر)
    const tr = await runTraditional(pgX.id, regXTr);
    expect(tr.status).toBe('CANDIDATE');
    expect(tr.route).toBe('flat-fill');
    expect(tr.error).toBeNull();

    // محرك تنظيف الفقاعة على منطقته (مضلع ثماني — قانون الهندسة 11-2)
    const bc = await runBubble(pgX.id, regXBc);
    expect(bc.status).toBe('CANDIDATE');
    expect(bc.route).toBe('flat-fill');
    expect(bc.error).toBeNull();
    expect(bc.artifactId).not.toBeNull();

    // مهمتان مستقلتان بمحركين مختلفين على الصفحة نفسها
    expect(tr.jobId).not.toBe(bc.jobId);
    expect(tr.artifactId).not.toBe(bc.artifactId);
    const trJob = getCleanupJob(projDb, tr.jobId, meta.id);
    const bcJob = getCleanupJob(projDb, bc.jobId, meta.id);
    expect(trJob!.intent).toBe('text-removal');
    expect(bcJob!.intent).toBe('bubble-cleanup');
    expect(trJob!.regionIds).toEqual([regXTr]);
    expect(bcJob!.regionIds).toEqual([regXBc]);
    expect(trJob!.status).toBe('CANDIDATE');
    expect(bcJob!.status).toBe('CANDIDATE');

    // المصنوعان متساكنان على الصفحة: دور clean لكليهما ومرساة الدخل نفسها
    const arts = listCleanupArtifacts(projDb, pgX.id, meta.id);
    expect(arts).toHaveLength(2);
    const trArt = arts.find((a) => a.id === tr.artifactId)!;
    const bcArt = arts.find((a) => a.id === bc.artifactId)!;
    expect(trArt.regionId).toBe(regXTr);
    expect(bcArt.regionId).toBe(regXBc);
    expect(trArt.role).toBe('clean');
    expect(bcArt.role).toBe('clean');
    expect(trArt.inputHash).toBe(pgX.hash);
    expect(bcArt.inputHash).toBe(pgX.hash);
    // كلٌّ في مجلد مهمته الحصري وعلى القرص حيّاً
    for (const art of [trArt, bcArt]) {
      expect(art.filePath).toBe(`assets/cleanup/candidates/${art.jobId}/${pgX.id}.png`);
      expect(existsSync(join(meta.dirPath, art.filePath))).toBe(true);
      expect(art.sha256).toBe(sha256File(join(meta.dirPath, art.filePath)));
    }
    expect(trArt.jobId).not.toBe(bcArt.jobId); // مجلدان منفصلان — لا دهس

    // الأصل بتّياً لم يمسه محركان معاً (NFR-T5-001)
    expectOriginalPristine(pgX);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) عقيدة إعادة المحاولة — الفشل يُعاد بمهمة جديدة أبداً لا ببعث الصف
  // ─────────────────────────────────────────────────────────────────────
  it('retry-new-job: إعادة تشغيل منطقة فاشلة ⇒ مهمة جديدة أبداً والصف القديم FAILED محطةً لا يُبعث', async () => {
    // المحاولة الأولى: فشل مصنَّف (الرقعة الشطرنجية ما تزال غير موثوقة)
    const first = await runTraditional(pgF.id, regBad);
    expect(first.status).toBe('FAILED');
    expect(first.route).toBe('needs-cloud');
    expect(first.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');

    // إعادة المحاولة: مهمة جديدة كلياً — لا إعادة تشغيل الصف نفسه أبداً
    const retry = await runTraditional(pgF.id, regBad);
    expect(retry.status).toBe('FAILED'); // المحتوى نفسه ⇒ التصنيف نفسه بصدق
    expect(retry.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(retry.jobId).not.toBe(first.jobId); // عقيدة runtime: retry = job جديد

    // الصف القديم بقي FAILED محطةً لم يتحرك — لا بعث ولا تعديل
    const firstJob = getCleanupJob(projDb, first.jobId, meta.id);
    expect(firstJob!.status).toBe('FAILED');
    expect(firstJob!.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(firstJob!.endedAt).not.toBeNull();
    // الإحياء محال بنيوياً: FAILED→READY يرفضه الجدول المجمد بصوت عالٍ
    expect(() => setCleanupJobStatus(projDb, first.jobId, 'READY')).toThrow(
      'ILLEGAL_TRANSITION:FAILED>READY',
    );
    // الصف الجديد FAILED محطةً كذلك بمساره الحصري
    const retryJob = getCleanupJob(projDb, retry.jobId, meta.id);
    expect(retryJob!.status).toBe('FAILED');
    expect(retryJob!.endedAt).not.toBeNull();

    // المحاولتان معاً لم تتركا مصنوعاً واحداً على صفحة الفشل
    expect(listCleanupArtifacts(projDb, pgF.id, meta.id)).toEqual([]);
    expectOriginalPristine(pgF);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) صدق آلة الانتقال لصفوف batch — الجدول المجمد نفسه بلا استثناء
  // ─────────────────────────────────────────────────────────────────────
  it('status-machine-batch-honesty: صفوف batch تخضع لآلة الانتقال المجمدة نفسها — PENDING→CANCELLED قانوني والإحياء محال', () => {
    // مرساة الجدول المجمد أولاً: الإلغاء من PENDING موثق وقانوني
    expect(canTransition('PENDING', 'CANCELLED')).toBe(true);
    // والإحياء الرجعي محال لكل الحالات (الأمامية حصراً)
    expect(canTransition('REVIEW_REQUIRED', 'READY')).toBe(false);
    expect(canTransition('RUNNING', 'PENDING')).toBe(false);
    for (const t of ['ACCEPTED', 'REJECTED', 'FAILED', 'CANCELLED'] as const) {
      expect(canTransition(t, 'CANCELLED'), `${t}→CANCELLED`).toBe(false); // المحطات نهائية
    }

    // صف batch حقيقي يُدار PENDING→CANCELLED عبر الباب الأمامي للمخزن
    const cancelledBatch = insertCleanupJob(projDb, {
      projectId: meta.id,
      pageId: pgM.id,
      scope: 'batch',
      regionIds: [regM1, regM2],
      intent: 'text-removal',
      method: 'traditional',
      imageHash: pgM.hash,
      request: { note: 'batch-cancel-probe' },
    });
    setCleanupJobStatus(projDb, cancelledBatch.id, 'CANCELLED'); // قانوني — لا رمي
    const cancelled = getCleanupJob(projDb, cancelledBatch.id, meta.id);
    expect(cancelled!.status).toBe('CANCELLED');
    expect(cancelled!.endedAt).not.toBeNull(); // المحطة تختم
    expect(cancelled!.scope).toBe('batch'); // النطاق والمناطق ناجون من الدفع
    expect(cancelled!.regionIds).toEqual([regM1, regM2]);
    // البعث من المحطة محال: CANCELLED→READY يرفض بصوت عالٍ
    expect(() => setCleanupJobStatus(projDb, cancelledBatch.id, 'READY')).toThrow(
      'ILLEGAL_TRANSITION:CANCELLED>READY',
    );

    // صف batch ثانٍ يعبر السلسلة الأمامية الكاملة حتى REVIEW_REQUIRED —
    // صفوف batch تتبع مسار الحياة نفسه حرفياً (لا مساراً خاصاً بها)
    const driven = insertCleanupJob(projDb, {
      projectId: meta.id,
      pageId: pgM.id,
      scope: 'batch',
      regionIds: [regM2, regM3],
      intent: 'bubble-cleanup',
      method: 'traditional',
      imageHash: pgM.hash,
      request: { note: 'batch-forward-chain' },
    });
    setCleanupJobStatus(projDb, driven.id, 'READY');
    setCleanupJobStatus(projDb, driven.id, 'RUNNING');
    const afterRun = getCleanupJob(projDb, driven.id, meta.id);
    expect(afterRun!.startedAt).not.toBeNull(); // RUNNING ختم البدء
    setCleanupJobStatus(projDb, driven.id, 'CANDIDATE');
    setCleanupJobStatus(projDb, driven.id, 'REVIEW_REQUIRED');
    expect(getCleanupJob(projDb, driven.id, meta.id)!.status).toBe('REVIEW_REQUIRED');
    // الرجوع من REVIEW_REQUIRED إلى READY محال (عقيدة إعادة التشغيل)
    expect(() => setCleanupJobStatus(projDb, driven.id, 'READY')).toThrow(
      'ILLEGAL_TRANSITION:REVIEW_REQUIRED>READY',
    );
    // والإلغاء متاح من كل حالة غير محطة — حتى REVIEW_REQUIRED
    setCleanupJobStatus(projDb, driven.id, 'CANCELLED');
    expect(getCleanupJob(projDb, driven.id, meta.id)!.status).toBe('CANCELLED');
    expect(getCleanupJob(projDb, driven.id, meta.id)!.endedAt).not.toBeNull();
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) الاجتياح الختامي — صفر شبكة وكل الأصول بتّياً كما وُلدت
  // ─────────────────────────────────────────────────────────────────────
  it('originals-invariant-final: صفر نداء شبكي طوال البطارية وكل الأصول بتّياً كما وُلدت — العرف الختامي الدائم', () => {
    // صفر نداء شبكي فعلي طوال البطارية كلها — العدّاد لم يتحرك مرة واحدة
    expect(fetchCalls).toBe(0);
    // الخناق ما يزال مسلّحاً — استفزاز يثبت فاعليته (النداء الوحيد المسجَّل)
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
    expect(fetchCalls).toBe(1);

    // الأصول السبعة كلها: بصمة الملف ≡ مرجع التأسيس ≡ مرساة pages.hash
    for (const p of allPages) {
      expect(sha256File(p.originalPath), p.fileName).toBe(originalSha.get(p.id)!);
      expectOriginalPristine(p);
    }

    // صفر حطام .tmp في المشروع كله (كل الكتابات write-once: tmp ثم rename)
    const debris: string[] = [];
    const walk = (rel: string): void => {
      for (const de of readdirSync(join(meta.dirPath, rel), { withFileTypes: true })) {
        const r = rel === '' ? de.name : `${rel}/${de.name}`;
        if (de.isDirectory()) walk(r);
        else if (de.name.endsWith('.tmp')) debris.push(r);
      }
    };
    walk('');
    expect(debris).toEqual([]);
  }, 30000);
});
