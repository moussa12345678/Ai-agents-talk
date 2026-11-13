// ═══════════════════════════════════════════════════════════════════════════
// بطارية ثبات الأصول — إغلاق الصف 16 من مصفوفة قبول المرحلة 05
// STAGE 05 · PHASE 18 · 18-W2 · NFR-T5-001 (الأصل لا يُمسّ) + FR-T5-013
// ═══════════════════════════════════════════════════════════════════════════
// نص معيار الصف 16 حرفياً (docs/stage-05/acceptance-matrix.md):
//   «الأصول لا تتلف أبداً — اختبارات ثبات (بصمة الأصول unchanged عبر كل عملية
//    شاملة الفشل)»
//   "Originals never damaged — invariant tests (originals hash unchanged
//    through every op incl. failures)"
//
// الشكل ملزم بالتحكيم 18-7 (docs/stage-05/cleaning/composition-undo-adjudications.md
// — «بطارية ثبات الأصول (إغلاق الصف 16)»): اختبار تكاملي واحد شامل على مشروع
// حقيقي (نمط store-path للعائلة): لكل عملية من عمليات عائلة التنظيف — تشغيل
// المحركات الثلاثة (سعيد + رفض مصنَّف حيث عملي) · الإصلاح اليدوي (سعيد + رفض
// منطقة مقفولة) · إنشاء/تحرير/معاينة القناع · القبول المحروس · الرفض · بناء
// صورة العمل (سعيد + كل عائلات الرفض العملية) · التراجع · الإعادة — يُثبَت
// **قبلاً وبعداً**: بصمة sha256 لملف الأصل على القرص، وقيمة pages.hash، وبصمة
// شجرة ملفات الأصول (pages/) كاملة. كل مسار فشل يُثبت بدوره صفر الضرر: الرفض
// لا يُتلف الأصل أبداً — هذه هي شهادة «شاملة الفشل» في نص الصف.
//
// قانون الصيانة الموثّق في هذه الترويسة (ملزم لكل الأطوار اللاحقة): أي عملية
// جديدة تُضاف لعائلة التنظيف في أطوار لاحقة (محرك جديد، قناة جديدة، انتقال
// حالة جديد فوق المتجر) **يجب** أن تُضاف إلى هذه البطارية فور هبوطها — بمسار
// سعيد ومسار فشل واحد على الأقل وبنفس الحرّاس الثلاثة (بصمة الملف، pages.hash،
// بصمة شجرة pages/) — وإلا فالصف 16 يُعدّ معاد الفتح حكماً.
//
// المشروع: تأسيس خام بنمط tests/unit/working-image-store-path.test.ts حرفياً
// (schema.sql verbatim عبر better-sqlite3 + صفحات PNG حقيقية على القرص بصمتها
// == pages.hash) بثلاث صفحات توليفية 64×48 (حجم صغير بنمط لوحة صورة العمل):
//   • pg-inv-1 «ملعب المحركات»: منطقة إزالة نص (bbox-فقط + كتلة حبر داخلية)،
//     فقاعة ثمانية الأضلاع بمضلع ≥3 رؤوس (قانون 11-2) وحبر نص داخل جوفها،
//     سداسي ترميم خلفية (مضلع + كتلة داكنة داخلية)، منطقة إصلاح يدوي، منطقة
//     مقفلة (حرّاس الرفض)، ومنطقة bbox-فقط لرفض قانون هندسة الترميم.
//   • pg-inv-2 «ملعب القبول/التراجع»: منطقة إزالة نص واحدة تُشغَّل مرتين
//     (مرشّحان A ثم B — عقيدة إعادة التشغيل) فيُقبلان عبر runCompositionAccept
//     (بمرآة historyWriter حرفياً) ثم تراجع/إعادة فوقهما.
//   • pg-inv-3 «ملعب رفض الأبعاد»: مصنوع مقبول بأبعاد مسجلة كاذبة عبر أبواب
//     المتجر الأمامية (السابقة الموروثة من working-image-store-path).
// كل الاختبارات تتقدم بترتيب الإعلان فوق حالة مشتركة واحدة، والخاتمة تجتاح
// المشروع كله: الأصول الثلاثة ببصماتها البِكر حرفياً + صفر شبكة + صفر حطام
// .tmp — البطارية كلها تقليدية/قراءة (صفر شبكة بالبنية).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import type { BBox } from '@shared/domain/types';
import type { RepairOpEnvelope } from '@shared/cleaning/manualRepair';
import { WORKING_IMAGE_ENGINE_VERSION } from '@shared/cleaning/workingImage';
import { runTextRemoval } from '@main/services/cleaning/textRemoval';
import { runBubbleCleanup } from '@main/services/cleaning/bubbleCleanup';
import { runBackgroundRestoration } from '@main/services/cleaning/backgroundRestoration';
import { previewManualRepair, runManualRepair } from '@main/services/cleaning/manualRepair';
import {
  applyMaskEdit,
  createMaskDocument,
  getMaskDocumentState,
  getMaskPreview,
} from '@main/services/cleaning/maskEditor';
import { runCompositionAccept } from '@main/services/cleaning/composition';
import type { AcceptCompositionDeps } from '@main/services/cleaning/composition';
import { buildWorkingImage } from '@main/services/cleaning/workingImage';
import { runCleanupRedo, runCleanupUndo } from '@main/services/cleaning/cleanupUndo';
import {
  getLiveAcceptedArtifacts,
  getWorkingImage,
  insertCleanupJob,
  insertMaskDocument,
  insertMaskVersion,
  recordCleanupReview,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { countMaskPixels, createMask, maskToPng, stampRect } from '@main/services/editor/maskOps';

const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');

// ── لوحة الصفحات التوليفية 64×48: خلفية مسطحة (250) + كتل حبر داكنة (40) ──
// الحجم الصغير بنمط لوحة صورة العمل (24×18 هناك) موسَّع قليلاً ليستوعب حرّاس
// المحركات الثلاثة: حلقة داخلية ringPx=2 (إزالة النص)، تآكل حرس الحدود
// borderGuardPx=4 + عينات جوف ≥16 (الفقاعات)، حلقة خارجية 3-1 بكسل (الترميم).
const W = 64;
const H = 48;
const BG_RGB = 250;
const INK_RGB = 40;

interface Block { x: number; y: number; w: number; h: number }

/** كتل الحبر داخل المناطق — صُمِّمت بعيداً عن كل حلقات التقدير (عينات نقية). */
const TR_INK: Block = { x: 6, y: 5, w: 8, h: 6 }; // داخل منطقة إزالة النص، خارج حلقته الداخلية (2px)
const BC_INK: Block = { x: 30, y: 16, w: 12, h: 8 }; // داخل جوف الفقاعة المُتآكل (بعد borderGuardPx=4)
const BG_INK: Block = { x: 12, y: 36, w: 10, h: 6 }; // داخل سداسي الترميم (تُغطّى بالتعبئة الكاملة)
const TR2_INK: Block = { x: 10, y: 9, w: 12, h: 8 }; // منطقة إزالة نص الصفحة الثانية

/** هندسة المناطق — bbox [x,y,w,h) نصف-مفتوح ومضلعات برؤوس صحيحة. */
const REGION_TR_BBOX: BBox = { x: 2, y: 2, w: 16, h: 12 };
const BUBBLE_POLYGON: number[][] = [[26, 4], [50, 4], [58, 12], [58, 28], [50, 36], [26, 36], [18, 28], [18, 12]];
const REGION_BC_BBOX: BBox = { x: 18, y: 4, w: 41, h: 33 };
const BG_POLYGON: number[][] = [[4, 38], [10, 33], [24, 33], [30, 38], [24, 45], [10, 45]];
const REGION_BG_BBOX: BBox = { x: 4, y: 33, w: 27, h: 13 };
const REGION_MR_BBOX: BBox = { x: 34, y: 38, w: 22, h: 8 };
const REPAIR_BOX: BBox = { x: 36, y: 40, w: 18, h: 4 };
const REGION_LOCK_BBOX: BBox = { x: 58, y: 2, w: 5, h: 6 };
const REGION_BG_NOPOLY_BBOX: BBox = { x: 58, y: 34, w: 5, h: 6 };
const REGION_TR2_BBOX: BBox = { x: 6, y: 6, w: 20, h: 14 };

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

function sha256Bytes(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex');
}

/** ترميز PNG حي عبر sharp (مرآة working-image-store-path — نفس مسار العائلة). */
async function encodePng(rgba: Uint8Array, w: number, h: number): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

/** لوحة صفحة: خلفية مسطحة + كتل حبر + بكسل مميز (W-1,H-1) يفرّق بصمات الصفحات. */
function pageRgba(blocks: readonly Block[], sentinelBlue: number): Uint8Array {
  const d = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    d[i * 4] = BG_RGB; d[i * 4 + 1] = BG_RGB; d[i * 4 + 2] = BG_RGB; d[i * 4 + 3] = 255;
  }
  for (const b of blocks) {
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        const p = (y * W + x) * 4;
        d[p] = INK_RGB; d[p + 1] = INK_RGB; d[p + 2] = INK_RGB; d[p + 3] = 255;
      }
    }
  }
  const s = ((H - 1) * W + (W - 1)) * 4;
  d[s + 2] = sentinelBlue; // البصمة المميزة للصفحة
  return d;
}

/** توقيع PNG الحرفي (8 بايتات المعيار) — فك base64 ثم الفحص. */
function expectPngMagic(bytes: Uint8Array): void {
  expect(bytes.length).toBeGreaterThan(8);
  expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
}

/** صف منطقة خام (نمط cleanup-channels/p23-pipeline-regressions) — polygon سلسلة JSON أو NULL. */
function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  bbox: BBox,
  locked: 0 | 1,
  polygon: number[][] | null,
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify(bbox), polygon === null ? null : JSON.stringify(polygon), locked);
}

/** ضربة مستطيل (radius إلزامي في العقد ولا تستهلكه rect) — النوع الحرفي
 *  المشترك بين عقد القناع (MaskStroke) وعقد الإصلاح (RepairStroke). */
function rectStroke(box: BBox): { tool: 'rect'; points: Array<{ x: number; y: number }>; radius: number; box: BBox } {
  return { tool: 'rect', points: [], radius: 1, box };
}

/** عملية repair-brush قياسية فوق صندوق الإصلاح بلون تعبئة مميز. */
function brushOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'repair-brush',
    params: {
      strokes: [rectStroke(REPAIR_BOX)],
      fill: { kind: 'color', color: { r: 10, g: 200, b: 30 } },
    },
  };
}

/** عملية بنصف قطر فاسد (0) — رفض نقي مصنَّف قبل إنشاء أي مهمة. */
function badRadiusOp(): RepairOpEnvelope {
  return {
    v: 1,
    tool: 'repair-brush',
    params: {
      strokes: [{ ...rectStroke(REPAIR_BOX), radius: 0 }],
      fill: { kind: 'color', color: { r: 10, g: 200, b: 30 } },
    },
  };
}

// ---- الحرّاس الثلاثة (تحكيم 18-7 حرفياً) ----

/** حرّاس الأصول: بصمة كل ملف أصل على القرص + قيمة pages.hash من القاعدة +
 *  بصمة شجرة pages/ كاملة. البطارية على ثلاث صفحات فالزوج الأول خريطة لكل
 *  صفحة (تعميم الحارس الثلاثي الواحد في التحكيم — أشدّ لا أضعف). */
interface OriginalGuards {
  fileSha: Record<string, string>;
  hash: Record<string, string>;
  pagesDirFingerprint: string;
}

describe('التنظيف: بطارية ثبات الأصول — الأصل لا يُمسّ عبر كل عمليات العائلة شاملة الفشل (صف 16)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let projDb!: Database.Database;
  let projDir = '';
  let projectId = '';
  let page1 = '';
  let page2 = '';
  let page3 = '';
  let regionTR = '';
  let regionBC = '';
  let regionBG = '';
  let regionMR = '';
  let regionLock = '';
  let regionBGNoPoly = '';
  let regionTR2 = '';
  let pristine!: OriginalGuards;
  const originals = new Map<string, string>(); // pageId → المسار المطلق لملف الأصل
  let fetchCalls = 0;

  // معرّفات تتقاسمها الاختبارات بترتيبها
  let bcJobId = '';
  let bcArtifactId = '';
  let artifactA = '';
  let artifactB = '';
  let jobA = '';
  let jobB = '';
  let candAbsB = '';

  function originalAbs(pageId: string): string {
    const abs = originals.get(pageId);
    if (abs === undefined) throw new Error(`ORIGINAL_MISSING:${pageId}`);
    return abs;
  }

  /** مرآة شجرة working-image-store-path — بصمة شجرة pages/ (كل ملفات الأصول). */
  function pagesDirFingerprint(): string {
    const entries: string[] = [];
    const walk = (rel: string): void => {
      for (const de of readdirSync(join(projDir, 'pages', rel), { withFileTypes: true })) {
        const r = rel ? `${rel}/${de.name}` : de.name;
        if (de.isDirectory()) walk(r);
        else entries.push(`${r}:${sha256File(join(projDir, 'pages', r))}`);
      }
    };
    walk('');
    entries.sort();
    return entries.join('|');
  }

  /** الحرّاس الثلاثة كما يُقرؤون لحظياً من القرص والقاعدة. */
  function originalGuards(): OriginalGuards {
    const fileSha: Record<string, string> = {};
    const hash: Record<string, string> = {};
    const rows = projDb.prepare(`SELECT id, hash FROM pages`).all() as Array<{ id: string; hash: string }>;
    for (const r of rows) {
      hash[r.id] = r.hash;
      fileSha[r.id] = sha256File(originalAbs(r.id));
    }
    return { fileSha, hash, pagesDirFingerprint: pagesDirFingerprint() };
  }

  /** الشهادة الملزمة لكل عملية في هذه البطارية: الأصول لم تُمسّ (نص الصف 16). */
  function expectOriginalsUntouched(before: OriginalGuards): void {
    const after = originalGuards();
    expect(after.fileSha, 'بصمة ملفات الأصل على القرص').toEqual(before.fileSha);
    expect(after.hash, 'قيمة pages.hash من القاعدة').toEqual(before.hash);
    expect(after.pagesDirFingerprint, 'بصمة شجرة pages/ كاملة').toBe(before.pagesDirFingerprint);
  }

  /** مسار المرشح على القرص (مرآة candidatePath المتجرية). */
  function candAbs(jobId: string, pageId: string): string {
    return join(projDir, 'assets', 'cleanup', 'candidates', jobId, `${pageId}.png`);
  }

  /** مسار المقبول على القرص (مرآة acceptedPath المتجرية). */
  function accAbs(pageId: string, artifactId: string): string {
    return join(projDir, 'assets', 'cleanup', 'accepted', pageId, `${artifactId}.png`);
  }

  /** أعلى مراجعة تاريخ حالياً (جدول history كله — مرآة historyWriter). */
  function maxHistoryRevision(): number {
    const r = projDb.prepare(`SELECT COALESCE(MAX(revision), 0) AS r FROM history`).get() as { r: number };
    return r.r;
  }

  /** صف مصنوع خام — قراءة صادقة من القاعدة (بصمة/حالة/إزاحة/أبعاد/قبول). */
  interface ArtifactRaw {
    id: string; job_id: string; page_id: string; role: string; status: string;
    file_path: string; sha256: string; width: number; height: number;
    superseded_by: string | null; input_hash: string; accepted_at: string | null;
  }

  function readArtifactRow(artifactId: string): ArtifactRaw {
    const r = projDb
      .prepare(
        `SELECT id, job_id, page_id, role, status, file_path, sha256, width, height, superseded_by, input_hash, accepted_at
         FROM cleanup_artifacts WHERE id = ?`,
      )
      .get(artifactId) as ArtifactRaw | undefined;
    if (r === undefined) throw new Error(`ARTIFACT_ROW_MISSING:${artifactId}`);
    return r;
  }

  /** تدويس مؤقت لملف مع استرجاع البايتات البِكر ضماناً — القاعدة تُعاد للاستعمال
   *  (نمط التدويس-والاسترجاع في بطاريات العائلة: العرض لا يفسد ما بعده). */
  function withTamperedBytes(abs: string, tampered: Uint8Array, probe: () => void): void {
    const pristineBytes = new Uint8Array(readFileSync(abs));
    writeFileSync(abs, tampered);
    try {
      probe();
    } finally {
      writeFileSync(abs, pristineBytes);
    }
  }

  /** محو مؤقت لملف مع استرجاع بايتاته البِكر ضماناً (عائلة ARTIFACT_NOT_FOUND). */
  function withDeletedFile(abs: string, probe: () => void): void {
    const pristineBytes = new Uint8Array(readFileSync(abs));
    unlinkSync(abs);
    try {
      probe();
    } finally {
      writeFileSync(abs, pristineBytes);
    }
  }

  /** مرآة historyWriter في cleanupIpc.ts حرفياً (تحكيم 16-2 — بذرة داخل معاملة
   *  المحرك بمراجعة MAX+1 على الجدول كله)؛ المعرف مميّز عن بذور المحركات. */
  const historyWriterMirror: AcceptCompositionDeps['writeHistory'] = (txDb, entry) => {
    const rev = (txDb.prepare(`SELECT COALESCE(MAX(revision), 0) r FROM history`).get() as { r: number }).r;
    txDb.prepare(
      `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `h:inv:${entry.pageId}:${rev + 1}`, entry.pageId, entry.kind,
      JSON.stringify(entry.payload), JSON.stringify(entry.inverse),
      entry.label, entry.actor, entry.providerId, entry.ts, rev + 1,
    );
    return undefined;
  };

  beforeAll(async () => {
    // الخناق العالمي أولاً: كل مسارات هذه البطارية تقليدية/قراءة ⇒ صفر شبكة
    // حصراً — أي شبكة حقيقية تُفشل البطارية بصوت عالٍ (صفر شبكة P08 §5).
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: originals invariant battery never hits real network');
    });

    // ── التأسيس الخام (مرآة working-image-store-path حرفياً): schema.sql verbatim ──
    projDir = mkdtempSync(join(tmpdir(), 'orig-invariant-'));
    mkdirSync(join(projDir, 'pages'), { recursive: true });
    projDb = new Database(join(projDir, 'project.db'));
    projDb.exec(SCHEMA_SQL);
    // مرآة deriveProjectId: كل محركات العائلة تختم المشروع باسم مجلده
    projectId = basename(projDir);

    projDb
      .prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch-inv', 'فصل بطارية ثبات الأصول', 0, NULL)`)
      .run();

    const pages = [
      { id: 'pg-inv-1', file: 'orig-1.png', order: 0, blocks: [TR_INK, BC_INK, BG_INK] as readonly Block[], sentinel: 201 },
      { id: 'pg-inv-2', file: 'orig-2.png', order: 1, blocks: [TR2_INK] as readonly Block[], sentinel: 202 },
      { id: 'pg-inv-3', file: 'orig-3.png', order: 2, blocks: [] as readonly Block[], sentinel: 203 },
    ] as const;
    for (const p of pages) {
      const png = await encodePng(pageRgba(p.blocks, p.sentinel), W, H);
      const rel = `pages/${p.file}`;
      writeFileSync(join(projDir, rel), png);
      const fileHash = sha256File(join(projDir, rel));
      projDb.prepare(
        `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
        `VALUES (?, 'ch-inv', ?, ?, ?, ?, ?, ?, NULL, 'imported')`,
      ).run(p.id, p.order, p.file, rel, W, H, fileHash);
      originals.set(p.id, join(projDir, rel));
    }
    page1 = 'pg-inv-1';
    page2 = 'pg-inv-2';
    page3 = 'pg-inv-3';

    // ── صفوف المناطق (الشكل `${pageId}:rN` — نمط runtime) ──
    regionTR = `${page1}:r-tr`;
    regionBC = `${page1}:r-bc`;
    regionBG = `${page1}:r-bg`;
    regionMR = `${page1}:r-mr`;
    regionLock = `${page1}:r-lock`;
    regionBGNoPoly = `${page1}:r-bg-nopoly`;
    regionTR2 = `${page2}:r-tr2`;
    insertRegion(projDb, regionTR, page1, REGION_TR_BBOX, 0, null);
    insertRegion(projDb, regionBC, page1, REGION_BC_BBOX, 0, BUBBLE_POLYGON);
    insertRegion(projDb, regionBG, page1, REGION_BG_BBOX, 0, BG_POLYGON);
    insertRegion(projDb, regionMR, page1, REGION_MR_BBOX, 0, null);
    insertRegion(projDb, regionLock, page1, REGION_LOCK_BBOX, 1, null); // مقفلة من الولادة
    insertRegion(projDb, regionBGNoPoly, page1, REGION_BG_NOPOLY_BBOX, 0, null); // bbox-فقط
    insertRegion(projDb, regionTR2, page2, REGION_TR2_BBOX, 0, null);

    // ── المرجع البِكر: الحرّاس الثلاثة قبل أي كتابة تنظيفية ──
    pristine = originalGuards();
    // مرساة التأسيس نفسها: pages.hash == بصمة الملف حرفياً (عقد الاستيراد)
    for (const p of pages) {
      expect(pristine.fileSha[p.id], p.id).toBe(pristine.hash[p.id]);
    }
  }, 90000);

  afterAll(() => {
    // شهادة ختامية داخل afterAll أيضاً (نمط cleanup-channels) ثم الإغلاق
    try {
      if (pristine !== undefined) expectOriginalsUntouched(pristine);
    } finally {
      projDb?.close();
      rmSync(projDir, { recursive: true, force: true });
      vi.unstubAllGlobals();
    }
  });

  // ─────────────────────────────────────────────────────────────────────
  // (0) التأسيس — المراسي صادقة قبل أي عملية
  // ─────────────────────────────────────────────────────────────────────
  it('fabrication-anchor: ثلاث صفحات مرساة (pages.hash == بصمة الملف) وشجرة pages/ مختومة', () => {
    expect(Object.keys(pristine.fileSha).sort()).toEqual([page1, page2, page3].sort());
    for (const pageId of [page1, page2, page3]) {
      expect(sha256File(originalAbs(pageId))).toBe(pristine.fileSha[pageId]!);
      expect(pristine.hash[pageId]!).toMatch(/^[0-9a-f]{64}$/);
    }
    // بصمات الصفحات الثلاث متمايزة (البكسل المميز يفعل فعله)
    expect(new Set([pristine.fileSha[page1], pristine.fileSha[page2], pristine.fileSha[page3]]).size).toBe(3);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1) إزالة النص — المسار السعيد التقليدي (محرك P10 عبر المنطقة)
  // ─────────────────────────────────────────────────────────────────────
  it('text-removal-happy: المنطقة ⇒ CANDIDATE بمسار flat-fill ومصنوع حي — والأصل لم يُمسّ', async () => {
    const out = await runTextRemoval(projDb, projDir, {
      projectId, pageId: page1, regionId: regionTR, method: 'traditional',
    });
    expect(out.status).toBe('CANDIDATE');
    expect(out.route).toBe('flat-fill');
    expect(out.error).toBeNull();
    expect(out.artifactId).not.toBeNull();
    expect(out.affectedPx).toBeGreaterThan(0);
    expect(existsSync(join(projDir, out.candidateRelPath!))).toBe(true);
    expect(existsSync(`${join(projDir, out.candidateRelPath!)}.tmp`)).toBe(false);

    const row = readArtifactRow(out.artifactId!);
    expect(row.role).toBe('clean');
    expect(row.input_hash).toBe(pristine.hash[page1]); // مرساة الدخل = pages.hash
    expect(row.width).toBe(W);
    expect(row.height).toBe(H);
    expect(row.status).toBe('CANDIDATE');
    expect(row.sha256).toBe(sha256File(join(projDir, row.file_path))); // بصمة القرص ≡ المسجلة

    expectOriginalsUntouched(pristine); // نص الصف 16: بصمة الأصل unchanged
  }, 30000);

  it('text-removal-refusal-locked: منطقة مقفلة ⇒ FAILED MASK_REGION_LOCKED بلا مصنوع — والأصل لم يُمسّ', async () => {
    const out = await runTextRemoval(projDb, projDir, {
      projectId, pageId: page1, regionId: regionLock, method: 'traditional',
    });
    expect(out.status).toBe('FAILED');
    expect(out.error).toBe(`MASK_REGION_LOCKED:${regionLock}`);
    expect(out.artifactId).toBeNull();
    expect(out.candidateRelPath).toBeNull();
    expect(out.affectedPx).toBe(0);

    expectOriginalsUntouched(pristine); // الرفض لا يُتلف الأصل أبداً
  }, 30000);

  it('text-removal-refusal-zone-absent: بلا منطقة وبلا مستند ⇒ رمي نقي TEXT_REMOVAL_INVALID:ZONE_ABSENT — والأصل لم يُمسّ', async () => {
    await expect(runTextRemoval(projDb, projDir, {
      projectId, pageId: page1, regionId: null, maskDocumentId: null, method: 'traditional',
    })).rejects.toThrow(/TEXT_REMOVAL_INVALID:ZONE_ABSENT@regionId/);

    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) تنظيف الفقاعات — المسار السعيد التقليدي (محرك P11 عبر المضلع)
  // ─────────────────────────────────────────────────────────────────────
  it('bubble-cleanup-happy: الفقاعة بمضلعها ⇒ CANDIDATE بمسار flat-fill — والأصل لم يُمسّ', async () => {
    const out = await runBubbleCleanup(projDb, projDir, page1, {
      regionId: regionBC, method: 'traditional',
    });
    expect(out.status).toBe('CANDIDATE');
    expect(out.route).toBe('flat-fill');
    expect(out.error).toBeNull();
    expect(out.artifactId).not.toBeNull();
    expect(out.affectedPx).toBeGreaterThan(0);
    expect(out.textureGuard).not.toBeNull();
    expect(existsSync(join(projDir, out.candidateRelPath!))).toBe(true);

    const row = readArtifactRow(out.artifactId!);
    expect(row.role).toBe('clean');
    expect(row.input_hash).toBe(pristine.hash[page1]);
    expect(row.sha256).toBe(sha256File(join(projDir, row.file_path)));

    // يُستهلك لاحقاً بمسار الرفض (المراجعة REJECTED) بترتيب الإعلان
    bcJobId = out.jobId;
    bcArtifactId = out.artifactId!;

    expectOriginalsUntouched(pristine);
  }, 30000);

  it('bubble-cleanup-refusal-region-not-found: منطقة وهمية ⇒ FAILED REGION_NOT_FOUND — والأصل لم يُمسّ', async () => {
    const ghost = `${page1}:ghost`;
    const out = await runBubbleCleanup(projDb, projDir, page1, {
      regionId: ghost, method: 'traditional',
    });
    expect(out.status).toBe('FAILED');
    expect(out.error).toBe(`REGION_NOT_FOUND:${ghost}`);
    expect(out.artifactId).toBeNull();
    expect(out.affectedPx).toBe(0);

    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) ترميم الخلفية — المسار السعيد التقليدي (محرك P12 عبر المضلع)
  // ─────────────────────────────────────────────────────────────────────
  it('background-restoration-happy: السداسي بمضلعه ⇒ CANDIDATE بمسار flat-fill — والأصل لم يُمسّ', async () => {
    const out = await runBackgroundRestoration(projDb, projDir, page1, {
      regionId: regionBG, method: 'traditional',
    });
    expect(out.status).toBe('CANDIDATE');
    expect(out.route).toBe('flat-fill');
    expect(out.error).toBeNull();
    expect(out.artifactId).not.toBeNull();
    expect(out.affectedPx).toBeGreaterThan(0);
    expect(out.ring).not.toBeNull();
    expect(existsSync(join(projDir, out.candidateRelPath!))).toBe(true);

    const row = readArtifactRow(out.artifactId!);
    expect(row.role).toBe('clean');
    expect(row.input_hash).toBe(pristine.hash[page1]);
    expect(row.sha256).toBe(sha256File(join(projDir, row.file_path)));

    expectOriginalsUntouched(pristine);
  }, 30000);

  it('background-restoration-refusal-geometry: منطقة bbox-فقط ⇒ FAILED BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT — والأصل لم يُمسّ', async () => {
    // قانون الهندسة الموروث 11-2: bbox وحده لا يكفي — أبداً stampRect
    const out = await runBackgroundRestoration(projDb, projDir, page1, {
      regionId: regionBGNoPoly, method: 'traditional',
    });
    expect(out.status).toBe('FAILED');
    expect(out.error).toBe(`BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:${regionBGNoPoly}`);
    expect(out.artifactId).toBeNull();
    expect(out.affectedPx).toBe(0);

    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) الإصلاح اليدوي — معاينة نقية + تشغيل كامل (محرك P15)
  // ─────────────────────────────────────────────────────────────────────
  it('manual-repair-happy: معاينة نقية ثم REVIEW_REQUIRED بمصنوع repair وبذرة تاريخ — والأصل لم يُمسّ', async () => {
    // المعاينة النقية تقرأ بايتات الأصل حصراً (15-7: صفر متجر/ملفات)
    const originalBytes = new Uint8Array(readFileSync(originalAbs(page1)));
    const preview = await previewManualRepair(originalBytes, [brushOp()], new Map());
    expect(preview.opsApplied).toBe(1);
    expect(preview.affectedPx).toBeGreaterThan(0);
    expect(preview.image.width).toBe(W);
    expect(preview.image.height).toBe(H);
    expectOriginalsUntouched(pristine); // قرأت الأصل ولم تكتبه

    // التشغيل الكامل: الترقية الذاتية CANDIDATE→REVIEW_REQUIRED (15-6)
    const res = await runManualRepair(
      projDb, projDir,
      { projectId, pageId: page1, regionId: regionMR, ops: [brushOp()] },
      [],
    );
    expect(res.status).toBe('REVIEW_REQUIRED');
    expect(res.artifactId).not.toBe('');
    expect(res.opsApplied).toBe(1);
    expect(res.affectedPx).toBeGreaterThan(0);
    expect(res.historyRevision).toBeGreaterThan(0);

    const row = readArtifactRow(res.artifactId);
    expect(row.role).toBe('repair');
    expect(row.input_hash).toBe(pristine.hash[page1]);
    expect(row.sha256).toBe(sha256File(join(projDir, row.file_path)));

    // بذرة التاريخ داخل معاملة المحرك (kind المجمد للعائلة)
    const hist = projDb
      .prepare(`SELECT payload FROM history WHERE page_id = ? AND kind = 'cleanup:manual-repair'`)
      .all(page1) as Array<{ payload: string }>;
    expect(hist).toHaveLength(1);
    expect((JSON.parse(hist[0]!.payload) as { jobId: string }).jobId).toBe(res.jobId);

    expectOriginalsUntouched(pristine);
  }, 30000);

  it('manual-repair-refusal-locked-scope: منطقة نطاق مقفلة ⇒ FAILED MANUAL_REPAIR_REGION_LOCKED بلا مصنوع — والأصل لم يُمسّ', async () => {
    const res = await runManualRepair(
      projDb, projDir,
      { projectId, pageId: page1, regionId: regionLock, ops: [brushOp()] },
      [],
    );
    expect(res.status).toBe('FAILED');
    expect(res.artifactId).toBe('');
    expect(res.opsApplied).toBe(0);
    expect(res.affectedPx).toBe(0);
    expect(res.historyRevision).toBe(0);

    expectOriginalsUntouched(pristine);
  }, 30000);

  it('manual-repair-refusal-invalid-radius: نصف قطر 0 ⇒ رمي نقي MANUAL_REPAIR_INVALID بلا صف مهمة — والأصل لم يُمسّ', async () => {
    const jobsBefore = (projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_jobs WHERE page_id = ?`)
      .get(page1) as { c: number }).c;
    await expect(runManualRepair(
      projDb, projDir,
      { projectId, pageId: page1, regionId: regionMR, ops: [badRadiusOp()] },
      [],
    )).rejects.toThrow(/MANUAL_REPAIR_INVALID/);
    const jobsAfter = (projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_jobs WHERE page_id = ?`)
      .get(page1) as { c: number }).c;
    expect(jobsAfter).toBe(jobsBefore); // الرفض النقي: صفر كتابة

    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) دورة حياة القناع — أبواب المتجر + أبواب المحرر + الرفض
  // ─────────────────────────────────────────────────────────────────────
  it('mask-store-doors: insertMaskDocument + insertMaskVersion بأصل حقيقي على القرص — والأصل لم يُمسّ', async () => {
    // مستند عبر باب المتجر الأمامي (مرساته صفحة الصفحة حرفياً)
    const doc = insertMaskDocument(projDb, {
      pageId: page1, regionId: null, kind: 'clean',
      imageHash: pristine.hash[page1]!, width: W, height: H,
    });
    expect(doc.pageId).toBe(page1);
    expect(doc.kind).toBe('clean');

    // نسخة مرسومة v1 عبر باب المتجر: نقطية قناع حقيقية (stampRect + maskToPng)
    const mask = createMask(W, H);
    stampRect(mask, { x: 20, y: 20, w: 12, h: 8 }, true);
    const paintedPx = countMaskPixels(mask);
    expect(paintedPx).toBeGreaterThan(0);
    const png = await maskToPng(mask);
    const version = insertMaskVersion(projDb, projDir, {
      documentId: doc.id, version: 1, png, width: W, height: H,
      sourceImageHash: pristine.hash[page1]!, sourceWidth: W, sourceHeight: H,
      strokes: [{ v: 1, change: 'stroke', params: {} }],
      paintedPx, author: 'user', parentVersionId: null,
    });
    expect(version.version).toBe(1);
    expect(version.paintedPx).toBe(paintedPx);

    // الأصل على القرص ببصمته المسجلة حرفياً (write-once: v1.png بلا .tmp)
    const abs = join(projDir, 'assets', 'masks', doc.id, 'v1.png');
    expect(existsSync(abs)).toBe(true);
    expect(existsSync(`${abs}.tmp`)).toBe(false);
    expect(sha256File(abs)).toBe(sha256Bytes(png));
    const state = getMaskDocumentState(projDb, doc.id);
    expect(state!.versionCount).toBe(1);
    expect(state!.activeVersionId).toBe(version.id);

    expectOriginalsUntouched(pristine);
  }, 30000);

  it('mask-editor-doors: createMaskDocument + applyMaskEdit + getMaskPreview — والأصل لم يُمسّ', async () => {
    // الإنشاء يبذر v1 فارغة بأبعاد صف الصفحة حصراً (مرساة main-side)
    const created = await createMaskDocument(projDb, projDir, {
      pageId: page1, regionId: regionTR, kind: 'clean',
      imageHash: pristine.hash[page1]!, width: W, height: H, actor: 'user',
    });
    expect(created.version.version).toBe(1);
    expect(created.version.paintedPx).toBe(0);
    expect(created.document.currentVersionId).toBe(created.version.id);

    // تحرير واحد: ضربة فرشاة فوق منطقة إزالة النص ⇒ v2 مرسومة
    const edited = await applyMaskEdit(projDb, projDir, created.document.id, {
      change: 'stroke',
      params: {
        strokes: [{ tool: 'brush', points: [{ x: 8, y: 6 }, { x: 12, y: 9 }, { x: 15, y: 11 }], radius: 4 }],
        combine: 'merge',
      },
    }, { actor: 'user' });
    expect(edited.version).toBe(2);
    expect(edited.paintedPx).not.toBeNull();
    expect(edited.paintedPx!).toBeGreaterThan(0);

    // المعاينة: بايتات PNG حقيقية ≡ أصل النسخة النشطة على القرص
    const preview = await getMaskPreview(projDb, projDir, created.document.id);
    expect(preview).not.toBeNull();
    expectPngMagic(preview!.png);
    expect(preview!.version).toBe(2);
    expect(preview!.paintedPx).toBe(edited.paintedPx);
    expect(preview!.width).toBe(W);
    expect(preview!.height).toBe(H);
    expect(preview!.contentHash).toBe(sha256Bytes(preview!.png));

    expectOriginalsUntouched(pristine);
  }, 30000);

  it('mask-refusals: منطقة مقفلة ⇒ MASK_REGION_LOCKED ونصف قطر 0 ⇒ MASK_RADIUS_INVALID بلا إصدار جديد — والأصل لم يُمسّ', async () => {
    // (أ) مستند فوق منطقة مقفلة: الإنشاء جائز والتحرير مرفوض بصوت عالٍ
    const lockedDoc = await createMaskDocument(projDb, projDir, {
      pageId: page1, regionId: regionLock, kind: 'clean',
      imageHash: pristine.hash[page1]!, width: W, height: H, actor: 'user',
    });
    await expect(applyMaskEdit(projDb, projDir, lockedDoc.document.id, {
      change: 'stroke',
      params: { strokes: [{ tool: 'brush', points: [{ x: 59, y: 4 }], radius: 2 }], combine: 'merge' },
    }, { actor: 'user' })).rejects.toThrow(`MASK_REGION_LOCKED:${regionLock}`);
    expect(getMaskDocumentState(projDb, lockedDoc.document.id)!.versionCount).toBe(1); // لا إصدار ثانٍ

    // (ب) نصف قطر فاسد: رفض نقي بلا كتابة
    const happyDoc = await createMaskDocument(projDb, projDir, {
      pageId: page1, regionId: regionTR, kind: 'clean',
      imageHash: pristine.hash[page1]!, width: W, height: H, actor: 'user',
    });
    await expect(applyMaskEdit(projDb, projDir, happyDoc.document.id, {
      change: 'expand', params: { radius: 0 },
    }, { actor: 'user' })).rejects.toThrow(/MASK_RADIUS_INVALID/);
    expect(getMaskDocumentState(projDb, happyDoc.document.id)!.versionCount).toBe(1);

    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) الرفض — recordCleanupReview REJECTED (المسار المباشر للقناة)
  // ─────────────────────────────────────────────────────────────────────
  it('review-rejected: رفض مرشح الفقاعات ⇒ REJECTED بلا ملف مقبول ولا بذرة قبول — والأصل لم يُمسّ', () => {
    // الترقية فعل منادٍ مستقل — المحرك لا يرقّي (قانون العائلة)
    setCleanupJobStatus(projDb, bcJobId, 'REVIEW_REQUIRED');
    const res = recordCleanupReview(projDb, projDir, bcArtifactId, {
      decision: 'REJECTED', reviewer: 'agent',
      reason: 'رفض بطارية الثبات — بقايا حبر',
      issues: [{ kind: 'incomplete-removal', severity: 'error', note: 'زاوية سفلية' }],
    });
    expect(res.decision).toBe('REJECTED');
    expect(res.reviewer).toBe('agent');

    // الرفض آمن: لا نسخة مقبولة ولا بذرة تاريخ قبول على الصفحة
    expect(existsSync(accAbs(page1, bcArtifactId))).toBe(false);
    const acceptRows = projDb
      .prepare(`SELECT COUNT(*) AS c FROM history WHERE page_id = ? AND kind = 'cleanup:accept'`)
      .get(page1) as { c: number };
    expect(acceptRows.c).toBe(0);
    const row = readArtifactRow(bcArtifactId);
    expect(row.status).toBe('REJECTED');
    expect(row.superseded_by).toBeNull();

    expectOriginalsUntouched(pristine);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (7) القبول المحروس — runCompositionAccept بمرآة historyWriter (تحكيم 16-2)
  // ─────────────────────────────────────────────────────────────────────
  it('accept-A: تشغيل أول على الصفحة الثانية ثم قبول ⇒ ACCEPTED بملف ≡ المرشح وبذرة MAX+1 — والأصل لم يُمسّ', async () => {
    const outA = await runTextRemoval(projDb, projDir, {
      projectId, pageId: page2, regionId: regionTR2, method: 'traditional',
    });
    expect(outA.status).toBe('CANDIDATE');
    expect(outA.artifactId).not.toBeNull();
    setCleanupJobStatus(projDb, outA.jobId, 'REVIEW_REQUIRED'); // ترقية المنادى

    const maxRevBefore = maxHistoryRevision();
    const acc = runCompositionAccept(
      projDb, projDir, outA.artifactId!,
      { reviewer: 'user', reason: 'قبول بطارية الثبات — A' },
      { writeHistory: historyWriterMirror },
    );
    expect(acc.previousAcceptedArtifactId).toBeNull();
    expect(acc.review.decision).toBe('ACCEPTED');

    // الملف المقبول ≡ المرشح بتّياً (نسخة قرص مستقلة تحت accepted/)
    const accFile = accAbs(page2, outA.artifactId!);
    expect(existsSync(accFile)).toBe(true);
    expect(readFileSync(accFile).equals(readFileSync(candAbs(outA.jobId, page2)))).toBe(true);

    // مرآة historyWriter (تحكيم 16-2): بذرة cleanup:accept بمراجعة MAX+1
    const hist = projDb
      .prepare(`SELECT revision, payload, inverse FROM history WHERE page_id = ? AND kind = 'cleanup:accept' ORDER BY rowid ASC`)
      .all(page2) as Array<{ revision: number; payload: string; inverse: string }>;
    expect(hist).toHaveLength(1);
    expect(hist[0]!.revision).toBe(maxRevBefore + 1);
    const payload = JSON.parse(hist[0]!.payload) as { artifactId: string };
    expect(payload.artifactId).toBe(outA.artifactId);
    const inverse = JSON.parse(hist[0]!.inverse) as { previousAcceptedArtifactId: string | null };
    expect(inverse.previousAcceptedArtifactId).toBeNull();

    const row = readArtifactRow(outA.artifactId!);
    expect(row.status).toBe('ACCEPTED');
    expect(row.accepted_at).not.toBeNull();

    artifactA = outA.artifactId!;
    jobA = outA.jobId;
    expectOriginalsUntouched(pristine);
  }, 30000);

  it('accept-B: تشغيل ثانٍ ثم قبول ⇒ إزاحة A (supersede) وحيّ واحد — والأصل لم يُمسّ', async () => {
    const outB = await runTextRemoval(projDb, projDir, {
      projectId, pageId: page2, regionId: regionTR2, method: 'traditional',
    });
    expect(outB.status).toBe('CANDIDATE');
    expect(outB.jobId).not.toBe(jobA); // إعادة التشغيل = مهمة جديدة
    setCleanupJobStatus(projDb, outB.jobId, 'REVIEW_REQUIRED');

    const maxRevBefore = maxHistoryRevision();
    const acc = runCompositionAccept(
      projDb, projDir, outB.artifactId!,
      { reviewer: 'user', reason: 'قبول بطارية الثبات — B' },
      { writeHistory: historyWriterMirror },
    );
    // تركيب J8b الموروث: B يزيح A ويرث previousAcceptedArtifactId
    expect(acc.previousAcceptedArtifactId).toBe(artifactA);

    const rowA = readArtifactRow(artifactA);
    expect(rowA.status).toBe('ACCEPTED');
    expect(rowA.superseded_by).toBe(outB.artifactId);
    const rowB = readArtifactRow(outB.artifactId!);
    expect(rowB.status).toBe('ACCEPTED');
    expect(rowB.superseded_by).toBeNull();

    // الحيّ الواحد بنيوياً (دور clean)
    const live = getLiveAcceptedArtifacts(projDb, page2, 'clean');
    expect(live.map((a) => a.id)).toEqual([outB.artifactId]);

    // بذرة القبول الثاني بمراجعة MAX+1 (مرآة historyWriter)
    const hist = projDb
      .prepare(`SELECT revision, inverse FROM history WHERE page_id = ? AND kind = 'cleanup:accept' ORDER BY rowid ASC`)
      .all(page2) as Array<{ revision: number; inverse: string }>;
    expect(hist).toHaveLength(2);
    expect(hist[1]!.revision).toBe(maxRevBefore + 1);
    const inverse = JSON.parse(hist[1]!.inverse) as { previousAcceptedArtifactId: string };
    expect(inverse.previousAcceptedArtifactId).toBe(artifactA);

    artifactB = outB.artifactId!;
    jobB = outB.jobId;
    candAbsB = candAbs(jobB, page2);
    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) صورة العمل — البناء السعيد + كل عائلات الرفض العملية
  // ─────────────────────────────────────────────────────────────────────
  it('working-image-happy: دمج المقبول الحيّ ⇒ merged=1 وختم بأبعاد الصفحة — والأصل لم يُمسّ', () => {
    const out = buildWorkingImage(projDb, projDir, page2);
    expect(out.ok).toBe(true);
    if (!out.ok) throw new Error(out.refusal.code);
    expect(out.result.mergedArtifacts).toBe(1);
    expect(out.result.width).toBe(W);
    expect(out.result.height).toBe(H);

    // الختم: صف واحد بأبعاد الصفحة وبصمة قرص ≡ مسجلة
    const row = getWorkingImage(projDb, page2);
    expect(row).not.toBeNull();
    expect(row!.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
    expect(row!.liveArtifactIds).toEqual([artifactB]);
    expect(row!.originalHash).toBe(pristine.hash[page2]);
    expect(sha256File(join(projDir, row!.filePath))).toBe(row!.sha256);

    expectOriginalsUntouched(pristine);
  });

  it('working-refusal-page-not-found: صفحة وهمية ⇒ PAGE_NOT_FOUND — والأصل لم يُمسّ', () => {
    const out = buildWorkingImage(projDb, projDir, 'pg-inv-ghost');
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.refusal.code).toBe('PAGE_NOT_FOUND');

    expectOriginalsUntouched(pristine);
  });

  it('working-refusal-original-anchor: تدويس ملف الأصل ⇒ WORKING_SHA_MISMATCH(original-anchor) ثم استرجاع البِكر — والأصل ببصمته', () => {
    // تدويس مؤقت: بايتات ≠ pages.hash — البوابة 14-15 ترفض قبل أي مزج
    const original = originalAbs(page2);
    withTamperedBytes(original, new Uint8Array([1, 2, 3, 4]), () => {
      const out = buildWorkingImage(projDb, projDir, page2);
      expect(out.ok).toBe(false);
      if (!out.ok) {
        expect(out.refusal.code).toBe('WORKING_SHA_MISMATCH');
        expect(out.refusal.detail).toContain('original-anchor');
      }
    });
    // الاسترجاع فوري وموثّق: البايتات البِكر عادت بتّياً (المشروع يُعاد استعماله)
    expect(sha256File(original)).toBe(pristine.fileSha[page2]);
    expect(sha256File(original)).toBe(pristine.hash[page2]);
    expectOriginalsUntouched(pristine);
  });

  it('working-refusal-artifact-tampered: تدويس ملف المصنوع المقبول ⇒ WORKING_SHA_MISMATCH ثم استرجاع — والأصل لم يُمسّ', () => {
    const rowB = readArtifactRow(artifactB);
    withTamperedBytes(join(projDir, rowB.file_path), new Uint8Array([9, 9, 9]), () => {
      const out = buildWorkingImage(projDb, projDir, page2);
      expect(out.ok).toBe(false);
      if (!out.ok) {
        expect(out.refusal.code).toBe('WORKING_SHA_MISMATCH');
        expect(out.refusal.detail).toBe(artifactB);
      }
    });
    // الاسترجاع: بصمة القرص ≡ المسجلة من جديد
    expect(sha256File(candAbsB)).toBe(rowB.sha256);
    expectOriginalsUntouched(pristine);
  });

  it('working-refusal-artifact-not-found: محو ملف المصنوع المقبول ⇒ ARTIFACT_NOT_FOUND ثم استرجاع — والأصل لم يُمسّ', () => {
    const rowB = readArtifactRow(artifactB);
    withDeletedFile(join(projDir, rowB.file_path), () => {
      const out = buildWorkingImage(projDb, projDir, page2);
      expect(out.ok).toBe(false);
      if (!out.ok) {
        expect(out.refusal.code).toBe('ARTIFACT_NOT_FOUND');
        expect(out.refusal.detail).toContain(artifactB);
      }
    });
    expect(sha256File(candAbsB)).toBe(rowB.sha256);
    expectOriginalsUntouched(pristine);
  });

  it('working-refusal-dims-mismatch: مصنوع مقبول بأبعاد مسجلة كاذبة (أبواب المتجر) ⇒ WORKING_DIMS_MISMATCH — وأصول الصفحة الثالثة لم تُمسّ', async () => {
    // السابقة الموروثة من working-image-store-path: دورة القبول عبر أبواب
    // المتجر الأمامية (insertCleanupJob → storeCleanupArtifact → recordCleanupReview)
    // مع أبعاد مسجلة كاذبة (W-1) — المتجر يقبلها (فحص الأبعاد عند البناء لا
    // التخزين) وبوابة الأبعاد الثلاثية للمزج ترفضها (لا تصغير أبداً — S5-008).
    const page3Hash = pristine.hash[page3]!;
    const job = insertCleanupJob(projDb, {
      projectId, pageId: page3, scope: 'region', regionIds: ['r-inv-3'],
      intent: 'background-restoration', method: 'traditional', imageHash: page3Hash,
      request: {
        zone: 'region', regionId: 'r-inv-3', regionType: 'dialogue',
        bbox: { x: 4, y: 4, w: 8, h: 6 }, polygon: null, locked: false,
      },
    });
    setCleanupJobStatus(projDb, job.id, 'READY');
    setCleanupJobStatus(projDb, job.id, 'RUNNING');
    const art = storeCleanupArtifact(projDb, projDir, {
      jobId: job.id, pageId: page3, regionId: 'r-inv-3', role: 'clean',
      png: await encodePng(pageRgba([], 203), W, H), width: W - 1, height: H, // الكذبة المسجلة
      inputHash: page3Hash, maskVersionId: null, providerId: null,
    });
    setCleanupJobStatus(projDb, job.id, 'CANDIDATE');
    setCleanupJobStatus(projDb, job.id, 'REVIEW_REQUIRED');
    recordCleanupReview(projDb, projDir, art.id, { decision: 'ACCEPTED', reviewer: 'user', reason: 'رفض الأبعاد' });

    const out = buildWorkingImage(projDb, projDir, page3);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.refusal.code).toBe('WORKING_DIMS_MISMATCH');

    expectOriginalsUntouched(pristine); // أصول الصفحة الثالثة أيضاً لم تُمسّ
  });

  // ─────────────────────────────────────────────────────────────────────
  // (9) التراجع/الإعادة — المحرك الجديد (تحكيمات 18-4..18-6) + رفضه المصنَّف
  // ─────────────────────────────────────────────────────────────────────
  it('undo-refusals-empty-and-page: صفحة بلا قبول ⇒ UNDO_EMPTY وصفحة وهمية ⇒ PAGE_NOT_FOUND — والأصل لم يُمسّ', () => {
    // صفحة الملعب: صفر صفوف cleanup:accept في تاريخها (الرفض وحده لا يبذر)
    const empty = runCleanupUndo(projDb, projDir, page1);
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.refusal.code).toBe('UNDO_EMPTY');

    const ghostUndo = runCleanupUndo(projDb, projDir, 'pg-inv-ghost');
    expect(ghostUndo.ok).toBe(false);
    if (!ghostUndo.ok) expect(ghostUndo.refusal.code).toBe('PAGE_NOT_FOUND');

    const ghostRedo = runCleanupRedo(projDb, projDir, 'pg-inv-ghost');
    expect(ghostRedo.ok).toBe(false);
    if (!ghostRedo.ok) expect(ghostRedo.refusal.code).toBe('PAGE_NOT_FOUND');

    expectOriginalsUntouched(pristine);
  });

  it('undo-refusal-target-stale: تدويس ملف هدف التراجع ⇒ UNDO_TARGET_STALE ثم استرجاع — والأصل لم يُمسّ', () => {
    const rowB = readArtifactRow(artifactB);
    withTamperedBytes(join(projDir, rowB.file_path), new Uint8Array([7, 7, 7]), () => {
      const out = runCleanupUndo(projDb, projDir, page2);
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.refusal.code).toBe('UNDO_TARGET_STALE');
    });
    expect(sha256File(candAbsB)).toBe(rowB.sha256);
    // الرفض بصفر كتابة: B ما يزال المقبول الحيّ والكومة لم تتحرك
    expect(readArtifactRow(artifactB).status).toBe('ACCEPTED');
    expectOriginalsUntouched(pristine);
  });

  it('undo-happy: عكس قبول B ⇒ استعادة A حيّاً وبذرة cleanup:undo-accept وإعادة بناء صورة العمل — والأصل لم يُمسّ', () => {
    const out = runCleanupUndo(projDb, projDir, page2);
    expect(out.ok).toBe(true);
    if (!out.ok) throw new Error(out.refusal.code);
    expect(out.kind).toBe('cleanup:undo-accept');
    expect(out.artifactId).toBe(artifactB);
    expect(out.restoredArtifactId).toBe(artifactA);
    expect(out.undoDepth).toBe(1); // A بقيت في الكومة
    expect(out.redoDepth).toBe(1); // B انتقلت للإعادة

    // انتقالات الحالة: B خُفضت REVIEW_REQUIRED وA استعادت حيّيتها
    const rowB = readArtifactRow(artifactB);
    expect(rowB.status).toBe('REVIEW_REQUIRED');
    expect(rowB.superseded_by).toBeNull();
    const rowA = readArtifactRow(artifactA);
    expect(rowA.status).toBe('ACCEPTED');
    expect(rowA.superseded_by).toBeNull();
    expect(getLiveAcceptedArtifacts(projDb, page2, 'clean').map((a) => a.id)).toEqual([artifactA]);

    // بذرة التاريخ داخل المعاملة (payload التحكيم 18-4/3)
    const hist = projDb
      .prepare(`SELECT payload, inverse FROM history WHERE page_id = ? AND kind = 'cleanup:undo-accept'`)
      .all(page2) as Array<{ payload: string; inverse: string }>;
    expect(hist).toHaveLength(1);
    const payload = JSON.parse(hist[0]!.payload) as { artifactId: string; restoredArtifactId: string | null; role: string };
    expect(payload.artifactId).toBe(artifactB);
    expect(payload.restoredArtifactId).toBe(artifactA);
    expect(payload.role).toBe('clean');
    const inverse = JSON.parse(hist[0]!.inverse) as { kind: string; artifactId: string };
    expect(inverse.kind).toBe('cleanup:redo-accept');
    expect(inverse.artifactId).toBe(artifactB);

    // إعادة بناء صورة العمل داخل النداء نفسه (تحكيم 18-4/6): الحيّ الآن A
    expect(out.workingImage).not.toBeNull();
    expect(out.workingImage!.mergedArtifacts).toBe(1);
    expect(getWorkingImage(projDb, page2)!.liveArtifactIds).toEqual([artifactA]);

    expectOriginalsUntouched(pristine);
  });

  it('redo-refusal-target-stale: تدويس ملف هدف الإعادة ⇒ REDO_TARGET_STALE ثم استرجاع — والأصل لم يُمسّ', () => {
    const rowB = readArtifactRow(artifactB);
    withTamperedBytes(join(projDir, rowB.file_path), new Uint8Array([5, 5, 5]), () => {
      const out = runCleanupRedo(projDb, projDir, page2);
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.refusal.code).toBe('REDO_TARGET_STALE');
    });
    expect(sha256File(candAbsB)).toBe(rowB.sha256);
    // الرفض بصفر كتابة: B ما تزال REVIEW_REQUIRED والحالة لم تتحرك
    expect(readArtifactRow(artifactB).status).toBe('REVIEW_REQUIRED');
    expectOriginalsUntouched(pristine);
  });

  it('redo-happy: إعادة تطبيق B ⇒ إزاحة A من جديد وبذرة cleanup:redo-accept وحيّ واحد — والأصل لم يُمسّ', () => {
    const out = runCleanupRedo(projDb, projDir, page2);
    expect(out.ok).toBe(true);
    if (!out.ok) throw new Error(out.refusal.code);
    expect(out.kind).toBe('cleanup:redo-accept');
    expect(out.artifactId).toBe(artifactB);
    expect(out.undoDepth).toBe(2); // A ثم B في كومة التراجع من جديد
    expect(out.redoDepth).toBe(0);

    const rowB = readArtifactRow(artifactB);
    expect(rowB.status).toBe('ACCEPTED');
    expect(rowB.superseded_by).toBeNull();
    const rowA = readArtifactRow(artifactA);
    expect(rowA.status).toBe('ACCEPTED');
    expect(rowA.superseded_by).toBe(artifactB);
    expect(getLiveAcceptedArtifacts(projDb, page2, 'clean').map((a) => a.id)).toEqual([artifactB]);

    const hist = projDb
      .prepare(`SELECT payload, inverse FROM history WHERE page_id = ? AND kind = 'cleanup:redo-accept'`)
      .all(page2) as Array<{ payload: string; inverse: string }>;
    expect(hist).toHaveLength(1);
    const payload = JSON.parse(hist[0]!.payload) as { artifactId: string };
    expect(payload.artifactId).toBe(artifactB);

    // إعادة البناء داخل النداء: الحيّ الآن B
    expect(out.workingImage).not.toBeNull();
    expect(out.workingImage!.mergedArtifacts).toBe(1);
    expect(getWorkingImage(projDb, page2)!.liveArtifactIds).toEqual([artifactB]);

    expectOriginalsUntouched(pristine);
  });

  it('redo-refusal-empty: كومة الإعادة فارغة بعد الإعادة ⇒ REDO_EMPTY بصفر كتابة — والأصل لم يُمسّ', () => {
    const out = runCleanupRedo(projDb, projDir, page2);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.refusal.code).toBe('REDO_EMPTY');
    // الحالة لم تتحرك: B ما يزال الحيّ الوحيد
    expect(getLiveAcceptedArtifacts(projDb, page2, 'clean').map((a) => a.id)).toEqual([artifactB]);

    expectOriginalsUntouched(pristine);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (10) الاجتياح الختامي — نص الصف 16 بعد كل العمليات معاً
  // ─────────────────────────────────────────────────────────────────────
  it('final-sweep: بعد كل العمليات معاً — الأصول الثلاثة ببصماتها البِكر والمراسي صادقة وصفر شبكة وصفر حطام', () => {
    // الحرّاس الثلاثة الكاملة: بصمة الملف + pages.hash + شجرة pages/
    expectOriginalsUntouched(pristine);

    // المراسي ما تزال صادقة حرفياً: بصمة كل ملف أصل == صفه (عقد الاستيراد)
    for (const pageId of [page1, page2, page3]) {
      expect(sha256File(originalAbs(pageId))).toBe(pristine.fileSha[pageId]);
      expect(sha256File(originalAbs(pageId))).toBe(pristine.hash[pageId]);
    }

    // صفر شبكة مطلقاً (كل المسارات تقليدية/قراءة) + استفزاز يثبت فاعلية الخناق
    expect(fetchCalls).toBe(0);
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);

    // صفر حطام .tmp في المشروع كله (كل الكتابات write-once: tmp ثم rename)
    const debris: string[] = [];
    const walk = (rel: string): void => {
      for (const de of readdirSync(join(projDir, rel), { withFileTypes: true })) {
        const r = rel === '' ? de.name : `${rel}/${de.name}`;
        if (de.isDirectory()) walk(r);
        else if (de.name.endsWith('.tmp')) debris.push(r);
      }
    };
    walk('');
    expect(debris).toEqual([]);
  });
});
