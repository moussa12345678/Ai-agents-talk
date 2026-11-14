// ═══════════════════════════════════════════════════════════════════════════
// بطارية الانحدار الوظيفي للتنظيف — الصف 26 من مصفوفة قبول المرحلة 05
// STAGE 05 · PHASE 20 · P20-D · التحكيم 20-9 (docs/stage-05/testing/
// golden-corpus-adjudications.md §20-9)
// ============================================================================
// الغرض: إثبات أن **مسار المتجر الكامل** يعمل وظيفياً عبر عائلات المحركات
// الثلاث فوق صفحات عطلة حقيقية (corpus TR/BC/BG): أصل الصفحة هو PNG الوسخ
// نفسه من العطلة يُنسخ إلى مشروع مؤقت (mkdtemp + schema.sql حرفياً — نمط
// cleaning-originals-invariant الأم)، والمحرك يعالجه ولا يمسه أبداً:
//
//   تشغيل المحرك (المسار المخزني) ← مرشّح CANDIDATE حي على القرص ← قبول
//   المراجعة عبر الباب الأمامي handleCleanupReview(ACCEPTED) ← إعادة بناء
//   صورة العمل buildWorkingImage تعكس المقبول الحي بتّياً ← تراجع
//   runCleanupUndo ← إعادة runCleanupRedo — وفي كل خطوة: (أ) بصمة ملف
//   الأصل بتّياً == حرّاس التأسيس (NFR-T5-001)، (ب) صفوف cleanup_reviews
//   إلحاقية لا تُمسّ، (ج) صفحة pages.hash == بصمة الملف (مرساة الاستيراد).
//
// ما تغطيه (تحكيم 20-9 حرفياً):
//   • ممثّل سعيد flat-fill لكل عائلة: TR-01 (نص · فئة 6) · BC-01 (فقاعة ·
//     فئة 1) · BG-01 (خلفية · فئة 10) — دورة الحياة الكاملة أعلاه في رابط
//     واحد لكل عائلة + إعادة تشغيل/بوابة قبول محرورة لعائلة النص.
//   • مسار فشل needs-cloud لكل عائلة: TR-07 · BC-10 · BG-05 (من expectRoute
//     في المبيّنات) — رفض مصنّف بلا مرشّح مكتوب ولا تغيير على صورة العمل
//     والأصل سليم.
//   • متعدد العائلات: صفحة مركّبة واحدة (أساس BC-01 + كتلة نص TR-01 ملصوقة
//     بتركيب sharp بإزاحة معلومة) بمنطقة نص ومنطقة فقاعة — محركا عائلتين
//     على صفحة واحدة، قبولان متتاليان عبر الباب الأمامي، وتراجع/إعادة
//     يعبران حدود العائلات (خفض قبول الفقاعة يستعيد قبول النص).
//   • «قبولان حيّان معاً في صورة عمل واحدة» بالصيغة التي تجمّدها الشجرة
//     فعلاً (تحكيم 18-1/18-2): الدوران clean+repair يُدمجان معاً merged=2
//     عبر الباب الأمامي (مرشّح الإصلاح عبر أبواب المتجر بلقطة تحمل bbox —
//     مرآة cleanup-undo-redo-store-path)، والإصلاح يُخفض بالتراجع ويعود
//     بالإعادة — clean قبل repair في الترتيب.
//
// ما لا تغطيه (موثّق لا مسكوت عنه):
//   • حالة CG (عطلة cleanup-golden): خارج نطاق هذه الموجة — تُضاف مركزياً
//     بعد هبوط عطلة CG في موجة لاحقة (نص التكليف P20-D).
//   • المسار السحابي: صفر شبكة بالبنية — fetch مخنوق برمي صاخب طوال
//     البطارية (قانون الصف 33: قراءات السحاب مراجعة بشرية — مرحلة 21).
//   • بصمات الجودة البصرية والعتبات: ملك العطلة الذهبية الموحّدة (الصف 25
//     · وكيل C) — هذه البطارية وظيفية ربط المحركات حصراً (الصف 26).
//
// ملاحظة هندسية ملزمة (فجوة بين نص التكليف والشجرة — موثّقة بتقرير الوكيل
// FINDINGS): «قبولان حيّان من دور clean معاً» مستحيل بنيوياً في الشجرة —
// الفهرس الفريد الجزئي idx_cleanup_artifacts_live_accepted (schema.sql)
// يضمن حيّاً واحداً لكل (صفحة، دور)، وrecordCleanupReview يُزيح المقبول الحيّ
// السابق لنفس الدور داخل معاملتها. صورة العمل v2 تدمج الأدوار (clean ثم
// repair — تحكيم 18-1/18-2) لا عائلات متعددة داخل الدور الواحد؛ لذا يُثبَت
// الجانبان بأمانة: سلسلة الإزاحة عبر العائلات (اختبارا multi-family) والدمج
// الثنائي للأدوار (اختبار multi-role) — بلا ادّعاء دمجٍ لا تدعمه الشجرة.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import type { BBox } from '@shared/domain/types';
import { WORKING_IMAGE_ENGINE_VERSION } from '@shared/cleaning/workingImage';
import { runTextRemoval } from '@main/services/cleaning/textRemoval';
import { runBubbleCleanup } from '@main/services/cleaning/bubbleCleanup';
import { runBackgroundRestoration } from '@main/services/cleaning/backgroundRestoration';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import { buildWorkingImage } from '@main/services/cleaning/workingImage';
import { runCleanupRedo, runCleanupUndo } from '@main/services/cleaning/cleanupUndo';
import {
  getLiveAcceptedArtifacts,
  getWorkingImage,
  insertCleanupJob,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';

const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');

// ── العطلات الثلاث (تُقرأ حرفياً — الهندسة والبصمات مصدرها المبيّن لا أرقام مثبتة) ──
const CORPUS_TR_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'text-removal');
const CORPUS_BC_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'bubble-cleanup');
const CORPUS_BG_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'background-restoration');

interface TrRegion {
  regionId: string;
  regionType: string;
  bbox: [number, number, number, number];
  polygon: number[][] | null;
  expectRoute: string;
}

interface TrCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  regions: TrRegion[];
}

interface TrManifest { version: number; caseCount: number; cases: TrCase[] }

interface BcBubble {
  bubbleId: string;
  regionType: string;
  bbox: [number, number, number, number];
  bubblePolygon: number[][];
  expectRoute: string;
}

interface BcCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  bubbles: BcBubble[];
}

interface BcManifest { version: number; caseCount: number; cases: BcCase[] }

interface BgRegion {
  regionId: string;
  regionType: string;
  bbox: { x: number; y: number; w: number; h: number };
  polygon: number[][];
  expectRoute: string;
  expectReason: string | null;
}

interface BgCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  regions: BgRegion[];
}

interface BgManifest { version: number; caseCount: number; cases: BgCase[] }

const TR_MANIFEST = JSON.parse(readFileSync(join(CORPUS_TR_DIR, 'manifest.json'), 'utf8')) as TrManifest;
const BC_MANIFEST = JSON.parse(readFileSync(join(CORPUS_BC_DIR, 'manifest.json'), 'utf8')) as BcManifest;
const BG_MANIFEST = JSON.parse(readFileSync(join(CORPUS_BG_DIR, 'manifest.json'), 'utf8')) as BgManifest;

// الممثّلات المجمدة في 20-9: سعيد flat-fill لكل عائلة + needs-cloud لكل عائلة
const CASE_TR01 = TR_MANIFEST.cases.find((c) => c.caseId === 'TR-01')!;
const CASE_TR07 = TR_MANIFEST.cases.find((c) => c.caseId === 'TR-07')!;
const CASE_BC01 = BC_MANIFEST.cases.find((c) => c.caseId === 'BC-01')!;
const CASE_BC10 = BC_MANIFEST.cases.find((c) => c.caseId === 'BC-10')!;
const CASE_BG01 = BG_MANIFEST.cases.find((c) => c.caseId === 'BG-01')!;
const CASE_BG05 = BG_MANIFEST.cases.find((c) => c.caseId === 'BG-05')!;
const REGION_TR01 = CASE_TR01.regions[0]!;
const REGION_TR07 = CASE_TR07.regions[0]!;
const BUBBLE_BC01 = CASE_BC01.bubbles[0]!;
const BUBBLE_BC10 = CASE_BC10.bubbles[0]!;
const REGION_BG01 = CASE_BG01.regions[0]!;
const REGION_BG05 = CASE_BG05.regions[0]!;

// ── لوحة العطلة الموحدة (كل الممثّلات 900×1200 — شرط تركيب الصفحة المركّبة) ──
const W = CASE_TR01.width;
const H = CASE_TR01.height;

/** bbox المبيّن بصيغة المصفوفة [x,y,w,h] ⇒ شكل عمود regions JSON. */
function bboxOfArray(b: [number, number, number, number]): BBox {
  return { x: b[0]!, y: b[1]!, w: b[2]!, h: b[3]! };
}

// ── هندسة الصفحة المركّبة (متعدد العائلات): أساس BC-01 + كتلة نص TR-01 ──
// لوح TR-01 الأبيض (حامل النص) يقاس من ملف العطلة: x∈[252,647] y∈[272,527]
// حول bbox منطقة النص [321,344,258,96]؛ نقصه بحاشية 20px ونلصقه أسفل الفقاعة
// (فقاعة BC-01 تنتهي عند y=513 والمنطقة تحتها مسطّحة #c8c8c8 نظيفة).
const MIX_CROP = { left: 232, top: 252, width: 436, height: 296 };
const MIX_PASTE_TOP = 700;
const MIX_DY = MIX_PASTE_TOP - MIX_CROP.top; // إزاحة اللصق العمودية (448)
const MIX_TR_BBOX: BBox = {
  x: REGION_TR01.bbox[0]!,
  y: REGION_TR01.bbox[1]! + MIX_DY,
  w: REGION_TR01.bbox[2]!,
  h: REGION_TR01.bbox[3]!,
};

// منطقة الإصلاح اليدوي على الصفحة المركّبة — يميناً من منطقة اللصق (x≤668)
// وفوقها نظيفة مسطّحة؛ الصندوق داخل bbox المنطقة بحاشية ≥20px.
const MIX_REPAIR_REGION: BBox = { x: 690, y: 820, w: 170, h: 80 };
const MIX_REPAIR_BOX: BBox = { x: 710, y: 840, w: 100, h: 40 };

// ── مسبّارات البكسل (مراكز المستطيلات الأولى في textRects للمبيّنات) ──
// TR-01 textRects[0] = [335,358,230,12] ⇒ المركز (450,364) — حبر داكن فوق اللوح الأبيض
const TR_TEXT_PROBE = { x: 450, y: 364 };
// BC-01 textRects[0] = [335,338,230,12] ⇒ المركز (450,344) — حبر داخل جوف الفقاعة
const BC_TEXT_PROBE = { x: 450, y: 344 };
// BG-01 textRects[0] = {x:360,y:466,w:180,h:16} ⇒ المركز (450,474) — حبر داخل منطقة الترميم
const BG_TEXT_PROBE = { x: 450, y: 474 };
// حبر النص على الصفحة المركّبة = مسبار TR مُزاحاً بإزاحة اللصق
const MIX_TR_TEXT_PROBE = { x: TR_TEXT_PROBE.x, y: TR_TEXT_PROBE.y + MIX_DY };
// مركز صندوق الإصلاح اليدوي
const MIX_REPAIR_PROBE = { x: 760, y: 860 };

/** لون رقع الإصلاح المميز (مرآة بطارية ثبات الأصول) — لا يشبه أي لون في العطلة. */
const REPAIR_RGB: [number, number, number] = [10, 200, 30];

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** فك PNG إلى RGBA خام عبر sharp (فك مستقل عن مرمّزات المحركات). */
async function decodeRgba(abs: string): Promise<Uint8Array> {
  const { data } = await sharp(abs).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return new Uint8Array(data);
}

/** صف منطقة خام (نمط cleaning-originals-invariant/p23) — polygon سلسلة JSON أو NULL. */
function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  type: string,
  bbox: BBox,
  polygon: number[][] | null,
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')`,
  ).run(id, pageId, type, JSON.stringify(bbox), polygon === null ? null : JSON.stringify(polygon));
}

describe('التنظيف: بطارية الانحدار الوظيفي — مسار المتجر الكامل عبر عائلات المحركات الثلاث (صف 26 · تحكيم 20-9)', () => {
  // ── الحالة المشتركة (تُبنى مرة — الاختبارات تتقدم بترتيب الإعلان) ──
  let projDb!: Database.Database;
  let projDir = '';
  let projectId = '';
  let pageTR = '';
  let pageBC = '';
  let pageBG = '';
  let pageTR07 = '';
  let pageBC10 = '';
  let pageBG05 = '';
  let pageMix = '';
  let regionTR = '';
  let regionBC = '';
  let regionBG = '';
  let regionTR07 = '';
  let regionBC10 = '';
  let regionBG05 = '';
  let regionMixTR = '';
  let regionMixBC = '';
  let regionMixMR = '';
  let pristine!: OriginalGuards;
  const originals = new Map<string, string>(); // pageId → المسار المطلق لملف الأصل
  let fetchCalls = 0;
  let allPages: string[] = [];

  // معرّفات تتقاسمها الاختبارات بترتيب إعلانها
  let trArt1 = '';
  let trJob1 = '';
  let trArt2 = '';
  let bcArt = '';
  let bgArt = '';
  let mixTRArt = '';
  let mixTRJob = '';
  let mixBCArt = '';
  let mixBCJob = '';
  let repairArt = '';

  // ---- الحرّاس الثلاثة (نمط بطارية ثبات الأصول حرفياً) ----

  interface OriginalGuards {
    fileSha: Record<string, string>;
    hash: Record<string, string>;
    pagesDirFingerprint: string;
  }

  function originalAbs(pageId: string): string {
    const abs = originals.get(pageId);
    if (abs === undefined) throw new Error(`ORIGINAL_MISSING:${pageId}`);
    return abs;
  }

  /** بصمة شجرة pages/ كاملة (كل ملفات الأصول). */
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

  /** الحرّاس الثلاثة كما تُقرأ لحظياً من القرص والقاعدة. */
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

  /** الشهادة الملزمة في كل خطوة من هذه البطارية: الأصل لم يُمسّ (NFR-T5-001). */
  function expectOriginalsUntouched(before: OriginalGuards): void {
    const after = originalGuards();
    expect(after.fileSha, 'بصمة ملفات الأصل على القرص').toEqual(before.fileSha);
    expect(after.hash, 'قيمة pages.hash من القاعدة').toEqual(before.hash);
    expect(after.pagesDirFingerprint, 'بصمة شجرة pages/ كاملة').toBe(before.pagesDirFingerprint);
  }

  /** مسار المرشّح على القرص (مرآة candidatePath المتجرية). */
  function candAbs(jobId: string, pageId: string): string {
    return join(projDir, 'assets', 'cleanup', 'candidates', jobId, `${pageId}.png`);
  }

  /** مسار المقبول على القرص (مرآة acceptedPath المتجرية). */
  function accAbs(pageId: string, artifactId: string): string {
    return join(projDir, 'assets', 'cleanup', 'accepted', pageId, `${artifactId}.png`);
  }

  // ---- قارئات التثبيت (قراءة فقط — لا SQL كتابة إطلاقاً) ----

  interface ArtifactRaw {
    id: string; job_id: string; page_id: string; region_id: string | null; role: string;
    status: string; file_path: string; sha256: string; width: number; height: number;
    superseded_by: string | null; input_hash: string; accepted_at: string | null;
  }

  function readArtifactRow(artifactId: string): ArtifactRaw {
    const r = projDb
      .prepare(
        `SELECT id, job_id, page_id, region_id, role, status, file_path, sha256, width, height, superseded_by, input_hash, accepted_at
         FROM cleanup_artifacts WHERE id = ?`,
      )
      .get(artifactId) as ArtifactRaw | undefined;
    if (r === undefined) throw new Error(`ARTIFACT_ROW_MISSING:${artifactId}`);
    return r;
  }

  function jobRowOf(jobId: string): { status: string; error: string | null; ended_at: string | null } {
    const r = projDb
      .prepare(`SELECT status, error, ended_at FROM cleanup_jobs WHERE id = ?`)
      .get(jobId) as { status: string; error: string | null; ended_at: string | null } | undefined;
    if (r === undefined) throw new Error(`JOB_ROW_MISSING:${jobId}`);
    return r;
  }

  function reviewCount(artifactId: string, decision: string): number {
    return (projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews WHERE artifact_id = ? AND decision = ?`)
      .get(artifactId, decision) as { c: number }).c;
  }

  function historyCountOf(pageId: string, kind: string): number {
    return (projDb
      .prepare(`SELECT COUNT(*) AS c FROM history WHERE page_id = ? AND kind = ?`)
      .get(pageId, kind) as { c: number }).c;
  }

  function artifactCountFor(pageId: string): number {
    return (projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_artifacts WHERE page_id = ?`)
      .get(pageId) as { c: number }).c;
  }

  // ---- مساعدات البكسل (إثباتات بتّية بفك مستقل عبر sharp) ----

  /** فك ملف صورة العمل الحالي لصفحة من القرص (الصف المخوم هو الحكم). */
  async function workingFileRgba(pageId: string): Promise<Uint8Array> {
    const row = getWorkingImage(projDb, pageId);
    expect(row, `صف صورة العمل لـ ${pageId}`).not.toBeNull();
    return decodeRgba(join(projDir, row!.filePath));
  }

  /** تساوي لوحتين بتّياً — أول اختلاف يُرمى برسالة بكسلٍ قابلة للتدقيق. */
  function expectCanvasEquals(actual: Uint8Array, expected: Uint8Array, label: string): void {
    expect(actual.length, `${label}: حجم اللوحة`).toBe(expected.length);
    for (let i = 0; i < actual.length; i++) {
      if (actual[i] !== expected[i]) {
        const idx = Math.floor(i / 4);
        throw new Error(
          `${label}: أول اختلاف عند البكسل (x=${idx % W}, y=${Math.floor(idx / W)}) قناة ${i % 4}: ${actual[i]} ≠ ${expected[i]}`,
        );
      }
    }
  }

  /** بكسل مسبار من لوحة فعلية == نظيره من لوحة متوقعة (تشخيص مقروء). */
  function expectPixelMatches(actual: Uint8Array, expected: Uint8Array, probe: { x: number; y: number }): void {
    const o = (probe.y * W + probe.x) * 4;
    expect([...actual.subarray(o, o + 4)], `بكسل المسبار (${probe.x},${probe.y})`).toEqual([
      ...expected.subarray(o, o + 4),
    ]);
  }

  /** رسم مستطيل بلون صريح فوق لوحة RGBA (لبناء مرشّح الإصلاح المتوقع). */
  function paintRect(data: Uint8Array, box: BBox, rgb: [number, number, number]): void {
    for (let y = box.y; y < box.y + box.h; y++) {
      for (let x = box.x; x < box.x + box.w; x++) {
        const o = (y * W + x) * 4;
        data[o] = rgb[0]!;
        data[o + 1] = rgb[1]!;
        data[o + 2] = rgb[2]!;
        data[o + 3] = 255;
      }
    }
  }

  /** مرشّح الإصلاح: الأصل + صندوق الإصلاح بلونه المميز — مرمّز PNG حياً. */
  async function repairCandidatePng(base: Uint8Array): Promise<Uint8Array> {
    const d = new Uint8Array(base);
    paintRect(d, MIX_REPAIR_BOX, REPAIR_RGB);
    return new Uint8Array(
      await sharp(Buffer.from(d), { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(),
    );
  }

  beforeAll(async () => {
    // الخناق العالمي أولاً: كل مسارات هذه البطارية تقليدية/قراءة ⇒ صفر شبكة
    // حصراً — أي شبكة حقيقية تُفشل البطارية بصوت عالٍ (صفر شبكة P08 §5).
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('ZERO-NETWORK: cleanup functional regression battery never hits real network');
    });

    // حرّاس المبيّنات (tripwire): الممثّلات كما جمّدها التحكيم 20-9
    expect(REGION_TR01.expectRoute, 'TR-01').toBe('flat-fill');
    expect(REGION_TR07.expectRoute, 'TR-07').toBe('needs-cloud');
    expect(BUBBLE_BC01.expectRoute, 'BC-01').toBe('flat-fill');
    expect(BUBBLE_BC10.expectRoute, 'BC-10').toBe('needs-cloud');
    expect(REGION_BG01.expectRoute, 'BG-01').toBe('flat-fill');
    expect(REGION_BG05.expectRoute, 'BG-05').toBe('needs-cloud');
    // لوحة موحدة 900×1200 — شرط تركيب الصفحة المركّبة
    for (const c of [CASE_BC01, CASE_BG01, CASE_TR07, CASE_BC10, CASE_BG05]) {
      expect(c.width, `${c.caseId}: العرض`).toBe(W);
      expect(c.height, `${c.caseId}: الارتفاع`).toBe(H);
    }

    // ── التأسيس الخام (مرآة cleaning-originals-invariant): schema.sql حرفياً ──
    projDir = mkdtempSync(join(tmpdir(), 'cfr-'));
    mkdirSync(join(projDir, 'pages'), { recursive: true });
    projDb = new Database(join(projDir, 'project.db'));
    projDb.exec(SCHEMA_SQL);
    // مرآة deriveProjectId: محركات العائلة تختم المشروع باسم مجلده
    projectId = basename(projDir);

    projDb
      .prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch-cfr', 'فصل بطارية الانحدار الوظيفي', 0, NULL)`)
      .run();

    // ── صفحات العطلات الست: نسخ PNG الوسخ أصلَ صفحةٍ (الأصل هو الوسخ نفسه) ──
    const corpusPages = [
      { id: 'pg-cfr-tr01', file: 'tr-01.png', src: join(CORPUS_TR_DIR, CASE_TR01.page), sha: CASE_TR01.pageSha256 },
      { id: 'pg-cfr-bc01', file: 'bc-01.png', src: join(CORPUS_BC_DIR, CASE_BC01.page), sha: CASE_BC01.pageSha256 },
      { id: 'pg-cfr-bg01', file: 'bg-01.png', src: join(CORPUS_BG_DIR, CASE_BG01.page), sha: CASE_BG01.pageSha256 },
      { id: 'pg-cfr-tr07', file: 'tr-07.png', src: join(CORPUS_TR_DIR, CASE_TR07.page), sha: CASE_TR07.pageSha256 },
      { id: 'pg-cfr-bc10', file: 'bc-10.png', src: join(CORPUS_BC_DIR, CASE_BC10.page), sha: CASE_BC10.pageSha256 },
      { id: 'pg-cfr-bg05', file: 'bg-05.png', src: join(CORPUS_BG_DIR, CASE_BG05.page), sha: CASE_BG05.pageSha256 },
    ] as const;
    for (let i = 0; i < corpusPages.length; i++) {
      const p = corpusPages[i]!;
      const rel = `pages/${p.file}`;
      copyFileSync(p.src, join(projDir, rel));
      const fileHash = sha256File(join(projDir, rel));
      // مرساة العطلة: بصمة الملف المنسوخ == بصمة المبيّن حرفياً
      expect(fileHash, `${p.id}: بصمة الملف ≡ بصمة المبيّن`).toBe(p.sha);
      projDb.prepare(
        `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
        `VALUES (?, 'ch-cfr', ?, ?, ?, ?, ?, ?, NULL, 'imported')`,
      ).run(p.id, i, p.file, rel, W, H, fileHash);
      originals.set(p.id, join(projDir, rel));
    }
    pageTR = 'pg-cfr-tr01';
    pageBC = 'pg-cfr-bc01';
    pageBG = 'pg-cfr-bg01';
    pageTR07 = 'pg-cfr-tr07';
    pageBC10 = 'pg-cfr-bc10';
    pageBG05 = 'pg-cfr-bg05';

    // ── الصفحة المركّبة (متعدد العائلات): أساس BC-01 + كتلة نص TR-01 ملصوقة ──
    const cropPng = await sharp(join(CORPUS_TR_DIR, CASE_TR01.page)).extract(MIX_CROP).png().toBuffer();
    const mixPng = await sharp(join(CORPUS_BC_DIR, CASE_BC01.page))
      .composite([{ input: cropPng, left: MIX_CROP.left, top: MIX_PASTE_TOP }])
      .png()
      .toBuffer();
    writeFileSync(join(projDir, 'pages', 'mix.png'), mixPng);
    const mixHash = sha256File(join(projDir, 'pages', 'mix.png'));
    projDb.prepare(
      `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
      `VALUES (?, 'ch-cfr', ?, ?, ?, ?, ?, ?, NULL, 'imported')`,
    ).run('pg-cfr-mix', corpusPages.length, 'mix.png', 'pages/mix.png', W, H, mixHash);
    originals.set('pg-cfr-mix', join(projDir, 'pages', 'mix.png'));
    pageMix = 'pg-cfr-mix';

    // ── صفوف المناطق من هندسة المبيّنات حرفياً — الشكل `${pageId}:rN` ──
    regionTR = `${pageTR}:r1`;
    regionBC = `${pageBC}:r1`;
    regionBG = `${pageBG}:r1`;
    regionTR07 = `${pageTR07}:r1`;
    regionBC10 = `${pageBC10}:r1`;
    regionBG05 = `${pageBG05}:r1`;
    regionMixTR = `${pageMix}:r-tr`;
    regionMixBC = `${pageMix}:r-bc`;
    regionMixMR = `${pageMix}:r-mr`;
    insertRegion(projDb, regionTR, pageTR, REGION_TR01.regionType, bboxOfArray(REGION_TR01.bbox), null);
    insertRegion(projDb, regionBC, pageBC, BUBBLE_BC01.regionType, bboxOfArray(BUBBLE_BC01.bbox), BUBBLE_BC01.bubblePolygon);
    insertRegion(projDb, regionBG, pageBG, REGION_BG01.regionType, REGION_BG01.bbox, REGION_BG01.polygon);
    insertRegion(projDb, regionTR07, pageTR07, REGION_TR07.regionType, bboxOfArray(REGION_TR07.bbox), null);
    insertRegion(projDb, regionBC10, pageBC10, BUBBLE_BC10.regionType, bboxOfArray(BUBBLE_BC10.bbox), BUBBLE_BC10.bubblePolygon);
    insertRegion(projDb, regionBG05, pageBG05, REGION_BG05.regionType, REGION_BG05.bbox, REGION_BG05.polygon);
    insertRegion(projDb, regionMixTR, pageMix, REGION_TR01.regionType, MIX_TR_BBOX, null);
    insertRegion(projDb, regionMixBC, pageMix, BUBBLE_BC01.regionType, bboxOfArray(BUBBLE_BC01.bbox), BUBBLE_BC01.bubblePolygon);
    insertRegion(projDb, regionMixMR, pageMix, 'dialogue', MIX_REPAIR_REGION, null);

    // ── المرجع البِكر: الحرّاس الثلاثة قبل أي كتابة تنظيفية ──
    pristine = originalGuards();
    allPages = [pageTR, pageBC, pageBG, pageTR07, pageBC10, pageBG05, pageMix];
    // مرساة التأسيس نفسها: pages.hash == بصمة الملف حرفياً (عقد الاستيراد)
    for (const p of allPages) {
      expect(pristine.fileSha[p]!, p).toBe(pristine.hash[p]!);
    }
  }, 90000);

  afterAll(() => {
    // شهادة ختامية داخل afterAll أيضاً (نمط العائلة) ثم الإغلاق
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
  it('fabrication-anchor: seven real corpus pages anchored (pages.hash == file sha) and the composite page carries both families ink', async () => {
    expect(Object.keys(pristine.fileSha).sort()).toEqual([...allPages].sort());
    for (const pageId of allPages) {
      expect(sha256File(originalAbs(pageId)), pageId).toBe(pristine.fileSha[pageId]!);
      expect(pristine.hash[pageId]!, pageId).toMatch(/^[0-9a-f]{64}$/);
      // المرساة الحرفية: بصمة الملف == صف القاعدة (عقد الاستيراد)
      expect(pristine.hash[pageId]!, pageId).toBe(pristine.fileSha[pageId]!);
    }
    // بصمات الصفحات السبع متمايزة
    expect(new Set(allPages.map((p) => pristine.fileSha[p])).size).toBe(allPages.length);
    // مرساة المبيّنات: بصمات الملفات المنسوخة == بصمات المبيّنات حرفياً
    expect(pristine.hash[pageTR]).toBe(CASE_TR01.pageSha256);
    expect(pristine.hash[pageBC]).toBe(CASE_BC01.pageSha256);
    expect(pristine.hash[pageBG]).toBe(CASE_BG01.pageSha256);
    expect(pristine.hash[pageTR07]).toBe(CASE_TR07.pageSha256);
    expect(pristine.hash[pageBC10]).toBe(CASE_BC10.pageSha256);
    expect(pristine.hash[pageBG05]).toBe(CASE_BG05.pageSha256);

    // الصفحة المركّبة: أبعاد العطلة + حبر الفقاعة بترتيبه الأصلي + حبر النص المُزاح
    const mix = await decodeRgba(originalAbs(pageMix));
    expect(mix.length).toBe(W * H * 4);
    const bcOrig = await decodeRgba(join(CORPUS_BC_DIR, CASE_BC01.page));
    const trOrig = await decodeRgba(join(CORPUS_TR_DIR, CASE_TR01.page));
    expectPixelMatches(mix, bcOrig, BC_TEXT_PROBE); // الفقاعة كما هي في عطلتها
    const mixInkO = (MIX_TR_TEXT_PROBE.y * W + MIX_TR_TEXT_PROBE.x) * 4;
    const trInkO = (TR_TEXT_PROBE.y * W + TR_TEXT_PROBE.x) * 4;
    expect([...mix.subarray(mixInkO, mixInkO + 4)], 'حبر النص المُزاح').toEqual([
      ...trOrig.subarray(trInkO, trInkO + 4),
    ]);
    // المسباران فوق حبرٍ داكن فعلاً (لا خلفية) — شهادة أن المسبارات معبّرة
    expect(mix[mixInkO]!, 'حبر النص داكن').toBeLessThan(60);
    expect(mix[(BC_TEXT_PROBE.y * W + BC_TEXT_PROBE.x) * 4]!, 'حبر الفقاعة داكن').toBeLessThan(60);
    // منطقة الإصلاح نظيفة مسطّحة قبل أي عملية (قاع الإصلاح اللاحق)
    const repairO = (MIX_REPAIR_PROBE.y * W + MIX_REPAIR_PROBE.x) * 4;
    expect(mix[repairO]!, 'منطقة الإصلاح فاتحة').toBeGreaterThan(150);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (1) إزالة النص — دورة حياة المتجر الكاملة في رابط واحد (TR-01 · flat-fill)
  // ─────────────────────────────────────────────────────────────────────
  it('tr-store-lifecycle: TR-01 run → CANDIDATE flat-fill → front-door ACCEPT → working image ≡ candidate → undo → redo — original bit-exact at every step', async () => {
    // (1) حرّاس ما قبل أي شيء: بصمة الملف == الصف == مرساة التأسيس
    expect(sha256File(originalAbs(pageTR))).toBe(pristine.fileSha[pageTR]!);
    expect(pristine.hash[pageTR]!).toBe(pristine.fileSha[pageTR]!);

    // (2) تشغيل المحرك — المسار المخزني ⇒ مرشّح حي على القرص
    const out = await runTextRemoval(projDb, projDir, {
      projectId, pageId: pageTR, regionId: regionTR, method: 'traditional',
    });
    expect(out.status).toBe('CANDIDATE');
    expect(out.route).toBe('flat-fill');
    expect(out.error).toBeNull();
    expect(out.artifactId).not.toBeNull();
    expect(out.affectedPx).toBeGreaterThan(0);
    expect(out.fillColor).not.toBeNull();
    expect(out.candidateRelPath).toBe(`assets/cleanup/candidates/${out.jobId}/${pageTR}.png`);
    expect(existsSync(join(projDir, out.candidateRelPath!))).toBe(true);
    expect(existsSync(`${join(projDir, out.candidateRelPath!)}.tmp`)).toBe(false);
    const row = readArtifactRow(out.artifactId!);
    expect(row.role).toBe('clean');
    expect(row.status).toBe('CANDIDATE');
    expect(row.input_hash).toBe(pristine.hash[pageTR]!); // مرساة الدخل = pages.hash
    expect(row.width).toBe(W);
    expect(row.height).toBe(H);
    expect(row.sha256).toBe(sha256File(join(projDir, row.file_path))); // بصمة القرص ≡ المسجلة
    expectOriginalsUntouched(pristine); // NFR-T5-001

    // الحبر أُزيل فعلاً: مسبار الحبر في المرشّح ≠ الأصل (قبول بلا أثر = خلل)
    const orig = await decodeRgba(originalAbs(pageTR));
    const cand = await decodeRgba(candAbs(out.jobId, pageTR));
    const o = (TR_TEXT_PROBE.y * W + TR_TEXT_PROBE.x) * 4;
    expect([...cand.subarray(o, o + 4)], 'مسبار الحبر تغيّر في المرشّح').not.toEqual([
      ...orig.subarray(o, o + 4),
    ]);

    // (3) القبول عبر الباب الأمامي: الترقية ثم handleCleanupReview(ACCEPTED)
    setCleanupJobStatus(projDb, out.jobId, 'REVIEW_REQUIRED');
    const review = handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageTR, artifactId: out.artifactId!,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول بطارية الانحدار — TR',
    });
    expect(review.review.decision).toBe('ACCEPTED');
    expect(review.artifactStatus).toBe('ACCEPTED');
    expect(review.jobStatus).toBe('ACCEPTED');
    const accRow = readArtifactRow(out.artifactId!);
    expect(accRow.status).toBe('ACCEPTED');
    expect(accRow.accepted_at).not.toBeNull();
    // المقبول حي على القرص ≡ المرشّح بتّياً (نسخة قرص مستقلة تحت accepted/)
    expect(existsSync(accAbs(pageTR, out.artifactId!))).toBe(true);
    expect(readFileSync(accAbs(pageTR, out.artifactId!)).equals(readFileSync(candAbs(out.jobId, pageTR)))).toBe(true);
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    // (4) إعادة بناء صورة العمل — تعكس المقبول الحي حصراً وببتّية كاملة
    const built = buildWorkingImage(projDb, projDir, pageTR);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(1);
    expect(built.result.width).toBe(W);
    expect(built.result.height).toBe(H);
    const wrow = getWorkingImage(projDb, pageTR);
    expect(wrow).not.toBeNull();
    expect(wrow!.liveArtifactIds).toEqual([out.artifactId]);
    expect(wrow!.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
    expect(wrow!.originalHash).toBe(pristine.hash[pageTR]!);
    expect(sha256File(join(projDir, wrow!.filePath))).toBe(wrow!.sha256);
    // فك مستقل: صورة العمل ≡ المرشّح بتّياً كامل اللوحة (المزج فوق الأصل = المرشّح)
    expectCanvasEquals(await workingFileRgba(pageTR), cand, 'صورة العمل تعكس المقبول');
    expectOriginalsUntouched(pristine);

    // (5) التراجع — القبول خُفّض وصورة العمل عادت أصلاً نقياً والمراجعات لم تُمسّ
    const undo = runCleanupUndo(projDb, projDir, pageTR);
    expect(undo.ok).toBe(true);
    if (!undo.ok) throw new Error(undo.refusal.code);
    expect(undo.kind).toBe('cleanup:undo-accept');
    expect(undo.artifactId).toBe(out.artifactId!);
    expect(undo.restoredArtifactId).toBeNull(); // لا سابق قبل هذا القبول
    expect(undo.workingImage).toBeNull(); // merged=0 — المنادى يقرأ الأصل مباشرة
    const demoted = readArtifactRow(out.artifactId!);
    expect(demoted.status).toBe('REVIEW_REQUIRED');
    expect(demoted.accepted_at).toBeNull();
    expect(jobRowOf(out.jobId).status).toBe('REVIEW_REQUIRED');
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1); // إلحاقية
    const rebuilt0 = buildWorkingImage(projDb, projDir, pageTR);
    expect(rebuilt0.ok).toBe(true);
    if (!rebuilt0.ok) throw new Error(rebuilt0.refusal.code);
    expect(rebuilt0.result.mergedArtifacts).toBe(0); // لا تعكس المقبول بعد الآن
    expectOriginalsUntouched(pristine);

    // (6) الإعادة — القبول عاد وصورة العمل تعكسه مجدداً
    const redo = runCleanupRedo(projDb, projDir, pageTR);
    expect(redo.ok).toBe(true);
    if (!redo.ok) throw new Error(redo.refusal.code);
    expect(redo.kind).toBe('cleanup:redo-accept');
    expect(redo.artifactId).toBe(out.artifactId!);
    expect(redo.workingImage!.mergedArtifacts).toBe(1);
    expect(readArtifactRow(out.artifactId!).status).toBe('ACCEPTED');
    expect(jobRowOf(out.jobId).status).toBe('ACCEPTED');
    expect(getWorkingImage(projDb, pageTR)!.liveArtifactIds).toEqual([out.artifactId]);
    expectCanvasEquals(await workingFileRgba(pageTR), cand, 'صورة العمل تعكس المقبول مجدداً');
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1); // ما تزال إلحاقية
    expectOriginalsUntouched(pristine);

    // تمرير الحالة للاختبارات التالية بترتيب الإعلان
    trArt1 = out.artifactId!;
    trJob1 = out.jobId;
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (1ب) إزالة النص — عقيدة إعادة التشغيل + بوابة القبول المحرورة + الإزاحة
  // ─────────────────────────────────────────────────────────────────────
  it('tr-rerun-and-gated-accept: rerun is a new job; accept before promotion ⇒ JOB_NOT_IN_REVIEW with zero reviews; second accept supersedes the first and undo restores it', async () => {
    // عقيدة إعادة التشغيل: نفس المنطقة ⇒ مهمة جديدة ومرشّح في مجلده الحصري
    const rerun = await runTextRemoval(projDb, projDir, {
      projectId, pageId: pageTR, regionId: regionTR, method: 'traditional',
    });
    expect(rerun.status).toBe('CANDIDATE');
    expect(rerun.route).toBe('flat-fill');
    expect(rerun.jobId).not.toBe(trJob1);
    expect(rerun.artifactId).not.toBe(trArt1);
    expect(existsSync(join(projDir, rerun.candidateRelPath!))).toBe(true);
    // التشغيل لا يمس القبولات: الأول ما يزال حيّاً كما خلفه الاختبار السابق
    expect(readArtifactRow(trArt1).status).toBe('ACCEPTED');
    expectOriginalsUntouched(pristine);

    // بوابة الباب الأمامي: المهمة ما تزال CANDIDATE ⇒ رفض محروس بصفر كتابة
    expect(() => handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageTR, artifactId: rerun.artifactId!,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول دون ترقية — يجب أن يُرفض',
    })).toThrow(/JOB_NOT_IN_REVIEW/);
    expect(reviewCount(rerun.artifactId!, 'ACCEPTED')).toBe(0); // صفر مراجعات
    expect(readArtifactRow(rerun.artifactId!).status).toBe('CANDIDATE'); // المصنوع لم يتحرك
    expect(readArtifactRow(trArt1).status).toBe('ACCEPTED'); // الحيّ لم يُمسّ
    expectOriginalsUntouched(pristine);

    // الترقية ثم القبول ⇒ يُزيح الأول (حيّ-واحد لكل (صفحة، دور) — J8b)
    setCleanupJobStatus(projDb, rerun.jobId, 'REVIEW_REQUIRED');
    const review = handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageTR, artifactId: rerun.artifactId!,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول بطارية الانحدار — TR الثاني',
    });
    expect(review.artifactStatus).toBe('ACCEPTED');
    expect(readArtifactRow(trArt1).superseded_by).toBe(rerun.artifactId);
    expect(getLiveAcceptedArtifacts(projDb, pageTR, 'clean').map((a) => a.id)).toEqual([rerun.artifactId]);
    const built = buildWorkingImage(projDb, projDir, pageTR);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(1);
    expect(getWorkingImage(projDb, pageTR)!.liveArtifactIds).toEqual([rerun.artifactId]);
    const cand2 = await decodeRgba(candAbs(rerun.jobId, pageTR));
    expectCanvasEquals(await workingFileRgba(pageTR), cand2, 'المرشّح الثاني حيّاً');
    expectOriginalsUntouched(pristine);

    // التراجع ⇒ يخفض الثاني ويستعيد الأول حيّاً (بذرة القبول هي الحقيقة التاريخية)
    const undo = runCleanupUndo(projDb, projDir, pageTR);
    expect(undo.ok).toBe(true);
    if (!undo.ok) throw new Error(undo.refusal.code);
    expect(undo.artifactId).toBe(rerun.artifactId);
    expect(undo.restoredArtifactId).toBe(trArt1);
    expect(readArtifactRow(rerun.artifactId!).status).toBe('REVIEW_REQUIRED');
    const restored = readArtifactRow(trArt1);
    expect(restored.status).toBe('ACCEPTED');
    expect(restored.superseded_by).toBeNull();
    expect(getLiveAcceptedArtifacts(projDb, pageTR, 'clean').map((a) => a.id)).toEqual([trArt1]);
    const cand1 = await decodeRgba(candAbs(trJob1, pageTR));
    expectCanvasEquals(await workingFileRgba(pageTR), cand1, 'المرشّح الأول مستعاراً');
    // المراجعات إلحاقية عبر الإزاحة والاستعادة كليهما
    expect(reviewCount(trArt1, 'ACCEPTED')).toBe(1);
    expect(reviewCount(rerun.artifactId!, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    trArt2 = rerun.artifactId!;
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (1ج) إزالة النص — مسار الفشل needs-cloud (TR-07 · النقش النقطي)
  // ─────────────────────────────────────────────────────────────────────
  it('tr-needs-cloud-refusal: TR-07 ⇒ FAILED TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable with no artifact and no working-image change — original intact', async () => {
    const out = await runTextRemoval(projDb, projDir, {
      projectId, pageId: pageTR07, regionId: regionTR07, method: 'traditional',
    });
    expect(out.status).toBe('FAILED');
    expect(out.route).toBe('needs-cloud');
    expect(out.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(out.artifactId).toBeNull();
    expect(out.candidateRelPath).toBeNull();
    expect(out.affectedPx).toBe(0);
    // المتجر: مهمة FAILED بخطأها المصنّف وصفر مصنوعات للصفحة
    const job = jobRowOf(out.jobId);
    expect(job.status).toBe('FAILED');
    expect(job.error).toBe('TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
    expect(job.ended_at).not.toBeNull(); // FAILED محطة
    expect(artifactCountFor(pageTR07)).toBe(0);
    // صورة العمل: لا تغيير — بلا مقبولات حيّة (ok بmerged=0) ولا صف مخوم
    const built = buildWorkingImage(projDb, projDir, pageTR07);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(0);
    expect(getWorkingImage(projDb, pageTR07)).toBeNull();
    // الرفض لا يُتلف الأصل أبداً (نص الصف 26 شاملاً الفشل)
    expectOriginalsUntouched(pristine);
    expect(sha256File(originalAbs(pageTR07))).toBe(pristine.hash[pageTR07]!);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (2) تنظيف الفقاعات — دورة حياة المتجر الكاملة (BC-01 · flat-fill)
  // ─────────────────────────────────────────────────────────────────────
  it('bc-store-lifecycle: BC-01 run → CANDIDATE flat-fill → front-door ACCEPT → working image ≡ candidate → undo → redo — original bit-exact at every step', async () => {
    expect(sha256File(originalAbs(pageBC))).toBe(pristine.fileSha[pageBC]!);

    // تشغيل المحرك عبر المضلع (قانون الهندسة 11-2)
    const out = await runBubbleCleanup(projDb, projDir, pageBC, {
      regionId: regionBC, method: 'traditional',
    });
    expect(out.status).toBe('CANDIDATE');
    expect(out.route).toBe('flat-fill');
    expect(out.error).toBeNull();
    expect(out.artifactId).not.toBeNull();
    expect(out.affectedPx).toBeGreaterThan(0);
    expect(out.fillColor).not.toBeNull();
    expect(out.textureGuard).not.toBeNull();
    expect(existsSync(join(projDir, out.candidateRelPath!))).toBe(true);
    const row = readArtifactRow(out.artifactId!);
    expect(row.role).toBe('clean');
    expect(row.status).toBe('CANDIDATE');
    expect(row.input_hash).toBe(pristine.hash[pageBC]!);
    expect(row.width).toBe(W);
    expect(row.height).toBe(H);
    expect(row.sha256).toBe(sha256File(join(projDir, row.file_path)));
    expectOriginalsUntouched(pristine);

    // حبر الجوف أُزيل فعلاً في المرشّح
    const orig = await decodeRgba(originalAbs(pageBC));
    const cand = await decodeRgba(candAbs(out.jobId, pageBC));
    const o = (BC_TEXT_PROBE.y * W + BC_TEXT_PROBE.x) * 4;
    expect([...cand.subarray(o, o + 4)], 'مسبار حبر الجوف تغيّر في المرشّح').not.toEqual([
      ...orig.subarray(o, o + 4),
    ]);

    // القبول عبر الباب الأمامي
    setCleanupJobStatus(projDb, out.jobId, 'REVIEW_REQUIRED');
    const review = handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageBC, artifactId: out.artifactId!,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول بطارية الانحدار — BC',
    });
    expect(review.artifactStatus).toBe('ACCEPTED');
    expect(readArtifactRow(out.artifactId!).status).toBe('ACCEPTED');
    expect(existsSync(accAbs(pageBC, out.artifactId!))).toBe(true);
    expect(readFileSync(accAbs(pageBC, out.artifactId!)).equals(readFileSync(candAbs(out.jobId, pageBC)))).toBe(true);
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    // صورة العمل تعكس المقبول بتّياً
    const built = buildWorkingImage(projDb, projDir, pageBC);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(1);
    const wrow = getWorkingImage(projDb, pageBC);
    expect(wrow!.liveArtifactIds).toEqual([out.artifactId]);
    expect(wrow!.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
    expect(wrow!.originalHash).toBe(pristine.hash[pageBC]!);
    expect(sha256File(join(projDir, wrow!.filePath))).toBe(wrow!.sha256);
    expectCanvasEquals(await workingFileRgba(pageBC), cand, 'صورة العمل تعكس المقبول');
    expectOriginalsUntouched(pristine);

    // التراجع ⇒ القبول خُفّض والصورة عادت أصلًا نقياً والمراجعة باقية
    const undo = runCleanupUndo(projDb, projDir, pageBC);
    expect(undo.ok).toBe(true);
    if (!undo.ok) throw new Error(undo.refusal.code);
    expect(undo.kind).toBe('cleanup:undo-accept');
    expect(undo.artifactId).toBe(out.artifactId!);
    expect(undo.workingImage).toBeNull(); // merged=0
    expect(readArtifactRow(out.artifactId!).status).toBe('REVIEW_REQUIRED');
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1); // إلحاقية
    const rebuilt0 = buildWorkingImage(projDb, projDir, pageBC);
    expect(rebuilt0.ok).toBe(true);
    if (!rebuilt0.ok) throw new Error(rebuilt0.refusal.code);
    expect(rebuilt0.result.mergedArtifacts).toBe(0);
    expectOriginalsUntouched(pristine);

    // الإعادة ⇒ القبول عاد والصورة تعكسه مجدداً
    const redo = runCleanupRedo(projDb, projDir, pageBC);
    expect(redo.ok).toBe(true);
    if (!redo.ok) throw new Error(redo.refusal.code);
    expect(redo.kind).toBe('cleanup:redo-accept');
    expect(redo.workingImage!.mergedArtifacts).toBe(1);
    expect(getWorkingImage(projDb, pageBC)!.liveArtifactIds).toEqual([out.artifactId]);
    expectCanvasEquals(await workingFileRgba(pageBC), cand, 'صورة العمل تعكس المقبول مجدداً');
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    bcArt = out.artifactId!;
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (2ب) تنظيف الفقاعات — مسار الفشل needs-cloud (BC-10 · الجوف المنقّط)
  // ─────────────────────────────────────────────────────────────────────
  it('bc-needs-cloud-refusal: BC-10 ⇒ FAILED BUBBLE_CLEANUP_NEEDS_CLOUD:interior-unreliable with no artifact and no working-image change — original intact', async () => {
    const out = await runBubbleCleanup(projDb, projDir, pageBC10, {
      regionId: regionBC10, method: 'traditional',
    });
    expect(out.status).toBe('FAILED');
    expect(out.route).toBe('needs-cloud');
    expect(out.error).toBe('BUBBLE_CLEANUP_NEEDS_CLOUD:interior-unreliable');
    expect(out.artifactId).toBeNull();
    expect(out.candidateRelPath).toBeNull();
    expect(out.affectedPx).toBe(0);
    const job = jobRowOf(out.jobId);
    expect(job.status).toBe('FAILED');
    expect(job.error).toBe('BUBBLE_CLEANUP_NEEDS_CLOUD:interior-unreliable');
    expect(job.ended_at).not.toBeNull();
    expect(artifactCountFor(pageBC10)).toBe(0);
    const built = buildWorkingImage(projDb, projDir, pageBC10);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(0);
    expect(getWorkingImage(projDb, pageBC10)).toBeNull();
    expectOriginalsUntouched(pristine);
    expect(sha256File(originalAbs(pageBC10))).toBe(pristine.hash[pageBC10]!);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (3) ترميم الخلفية — دورة حياة المتجر الكاملة (BG-01 · flat-fill)
  // ─────────────────────────────────────────────────────────────────────
  it('bg-store-lifecycle: BG-01 run → CANDIDATE flat-fill → front-door ACCEPT → working image ≡ candidate → undo → redo — original bit-exact at every step', async () => {
    expect(sha256File(originalAbs(pageBG))).toBe(pristine.fileSha[pageBG]!);

    // تشغيل المحرك عبر المضلع (قانون الهندسة 12-2)
    const out = await runBackgroundRestoration(projDb, projDir, pageBG, {
      regionId: regionBG, method: 'traditional',
    });
    expect(out.status).toBe('CANDIDATE');
    expect(out.route).toBe('flat-fill');
    expect(out.error).toBeNull();
    expect(out.artifactId).not.toBeNull();
    expect(out.affectedPx).toBeGreaterThan(0);
    expect(out.fillColor).not.toBeNull();
    expect(out.ring).not.toBeNull();
    expect(existsSync(join(projDir, out.candidateRelPath!))).toBe(true);
    const row = readArtifactRow(out.artifactId!);
    expect(row.role).toBe('clean');
    expect(row.status).toBe('CANDIDATE');
    expect(row.input_hash).toBe(pristine.hash[pageBG]!);
    expect(row.width).toBe(W);
    expect(row.height).toBe(H);
    expect(row.sha256).toBe(sha256File(join(projDir, row.file_path)));
    expectOriginalsUntouched(pristine);

    // حبر المنطقة أُزيل فعلاً في المرشّح
    const orig = await decodeRgba(originalAbs(pageBG));
    const cand = await decodeRgba(candAbs(out.jobId, pageBG));
    const o = (BG_TEXT_PROBE.y * W + BG_TEXT_PROBE.x) * 4;
    expect([...cand.subarray(o, o + 4)], 'مسبار حبر المنطقة تغيّر في المرشّح').not.toEqual([
      ...orig.subarray(o, o + 4),
    ]);

    // القبول عبر الباب الأمامي
    setCleanupJobStatus(projDb, out.jobId, 'REVIEW_REQUIRED');
    const review = handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageBG, artifactId: out.artifactId!,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول بطارية الانحدار — BG',
    });
    expect(review.artifactStatus).toBe('ACCEPTED');
    expect(readArtifactRow(out.artifactId!).status).toBe('ACCEPTED');
    expect(existsSync(accAbs(pageBG, out.artifactId!))).toBe(true);
    expect(readFileSync(accAbs(pageBG, out.artifactId!)).equals(readFileSync(candAbs(out.jobId, pageBG)))).toBe(true);
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    // صورة العمل تعكس المقبول بتّياً
    const built = buildWorkingImage(projDb, projDir, pageBG);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(1);
    const wrow = getWorkingImage(projDb, pageBG);
    expect(wrow!.liveArtifactIds).toEqual([out.artifactId]);
    expect(wrow!.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
    expect(wrow!.originalHash).toBe(pristine.hash[pageBG]!);
    expect(sha256File(join(projDir, wrow!.filePath))).toBe(wrow!.sha256);
    expectCanvasEquals(await workingFileRgba(pageBG), cand, 'صورة العمل تعكس المقبول');
    expectOriginalsUntouched(pristine);

    // التراجع ⇒ القبول خُفّض والصورة عادت أصلًا نقياً والمراجعة باقية
    const undo = runCleanupUndo(projDb, projDir, pageBG);
    expect(undo.ok).toBe(true);
    if (!undo.ok) throw new Error(undo.refusal.code);
    expect(undo.kind).toBe('cleanup:undo-accept');
    expect(undo.artifactId).toBe(out.artifactId!);
    expect(undo.workingImage).toBeNull(); // merged=0
    expect(readArtifactRow(out.artifactId!).status).toBe('REVIEW_REQUIRED');
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1); // إلحاقية
    const rebuilt0 = buildWorkingImage(projDb, projDir, pageBG);
    expect(rebuilt0.ok).toBe(true);
    if (!rebuilt0.ok) throw new Error(rebuilt0.refusal.code);
    expect(rebuilt0.result.mergedArtifacts).toBe(0);
    expectOriginalsUntouched(pristine);

    // الإعادة ⇒ القبول عاد والصورة تعكسه مجدداً
    const redo = runCleanupRedo(projDb, projDir, pageBG);
    expect(redo.ok).toBe(true);
    if (!redo.ok) throw new Error(redo.refusal.code);
    expect(redo.kind).toBe('cleanup:redo-accept');
    expect(redo.workingImage!.mergedArtifacts).toBe(1);
    expect(getWorkingImage(projDb, pageBG)!.liveArtifactIds).toEqual([out.artifactId]);
    expectCanvasEquals(await workingFileRgba(pageBG), cand, 'صورة العمل تعكس المقبول مجدداً');
    expect(reviewCount(out.artifactId!, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    bgArt = out.artifactId!;
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (3ب) ترميم الخلفية — مسار الفشل needs-cloud (BG-05 · الحلقة الشحيحة)
  // ─────────────────────────────────────────────────────────────────────
  it('bg-needs-cloud-refusal: BG-05 ⇒ FAILED BACKGROUND_RESTORATION_NEEDS_CLOUD:ring-insufficient with no artifact and no working-image change — original intact', async () => {
    const out = await runBackgroundRestoration(projDb, projDir, pageBG05, {
      regionId: regionBG05, method: 'traditional',
    });
    expect(out.status).toBe('FAILED');
    expect(out.route).toBe('needs-cloud');
    expect(out.error).toBe('BACKGROUND_RESTORATION_NEEDS_CLOUD:ring-insufficient');
    expect(out.artifactId).toBeNull();
    expect(out.candidateRelPath).toBeNull();
    expect(out.affectedPx).toBe(0);
    const job = jobRowOf(out.jobId);
    expect(job.status).toBe('FAILED');
    expect(job.error).toBe('BACKGROUND_RESTORATION_NEEDS_CLOUD:ring-insufficient');
    expect(job.ended_at).not.toBeNull();
    expect(artifactCountFor(pageBG05)).toBe(0);
    const built = buildWorkingImage(projDb, projDir, pageBG05);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(0);
    expect(getWorkingImage(projDb, pageBG05)).toBeNull();
    expectOriginalsUntouched(pristine);
    expect(sha256File(originalAbs(pageBG05))).toBe(pristine.hash[pageBG05]!);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (4) متعدد العائلات — محركا نص+فقاعة على صفحة مركّبة واحدة
  // ─────────────────────────────────────────────────────────────────────
  it('multi-family-two-engines-one-page: composite page runs TR and BC engines, two front-door accepts — second supersedes first within role clean, working image reflects the live one only', async () => {
    // (أ) محرك إزالة النص على منطقة النص المركّبة (المسبار مُزاح بإزاحة اللصق)
    const tr = await runTextRemoval(projDb, projDir, {
      projectId, pageId: pageMix, regionId: regionMixTR, method: 'traditional',
    });
    expect(tr.status).toBe('CANDIDATE');
    expect(tr.route).toBe('flat-fill');
    expect(tr.error).toBeNull();
    expect(existsSync(join(projDir, tr.candidateRelPath!))).toBe(true);

    // (ب) محرك تنظيف الفقاعات على فقاعة البيان نفسها في الصفحة المركّبة
    const bc = await runBubbleCleanup(projDb, projDir, pageMix, {
      regionId: regionMixBC, method: 'traditional',
    });
    expect(bc.status).toBe('CANDIDATE');
    expect(bc.route).toBe('flat-fill');
    expect(bc.error).toBeNull();
    expect(existsSync(join(projDir, bc.candidateRelPath!))).toBe(true);
    // مهمتان مستقلتان لمحركين مختلفين على صفحة واحدة
    expect(tr.jobId).not.toBe(bc.jobId);
    const trRow = readArtifactRow(tr.artifactId!);
    const bcRow = readArtifactRow(bc.artifactId!);
    expect(trRow.role).toBe('clean');
    expect(bcRow.role).toBe('clean');
    expect(trRow.input_hash).toBe(pristine.hash[pageMix]!);
    expect(bcRow.input_hash).toBe(pristine.hash[pageMix]!);
    expectOriginalsUntouched(pristine);

    // (ج) قبول النص أولاً عبر الباب الأمامي ⇒ الحيّ الوحيد وصورته تعكسه
    setCleanupJobStatus(projDb, tr.jobId, 'REVIEW_REQUIRED');
    const reviewTR = handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageMix, artifactId: tr.artifactId!,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول النص — الصفحة المركّبة',
    });
    expect(reviewTR.artifactStatus).toBe('ACCEPTED');
    const built1 = buildWorkingImage(projDb, projDir, pageMix);
    expect(built1.ok).toBe(true);
    if (!built1.ok) throw new Error(built1.refusal.code);
    expect(built1.result.mergedArtifacts).toBe(1);
    expect(getWorkingImage(projDb, pageMix)!.liveArtifactIds).toEqual([tr.artifactId]);
    const candTR = await decodeRgba(candAbs(tr.jobId, pageMix));
    expectCanvasEquals(await workingFileRgba(pageMix), candTR, 'قبول النص حيّاً وحيداً');

    // (د) قبول الفقاعة — حيّ-واحد لكل (صفحة، دور): تُزيح قبول النص (J8b)
    setCleanupJobStatus(projDb, bc.jobId, 'REVIEW_REQUIRED');
    const reviewBC = handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageMix, artifactId: bc.artifactId!,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'قبول الفقاعة — الصفحة المركّبة',
    });
    expect(reviewBC.artifactStatus).toBe('ACCEPTED');
    expect(readArtifactRow(tr.artifactId!).superseded_by).toBe(bc.artifactId);
    expect(getLiveAcceptedArtifacts(projDb, pageMix, 'clean').map((a) => a.id)).toEqual([bc.artifactId]);
    const built2 = buildWorkingImage(projDb, projDir, pageMix);
    expect(built2.ok).toBe(true);
    if (!built2.ok) throw new Error(built2.refusal.code);
    expect(built2.result.mergedArtifacts).toBe(1); // حيّ واحد حصراً — لا دمجَ داخل الدور
    expect(getWorkingImage(projDb, pageMix)!.liveArtifactIds).toEqual([bc.artifactId]);
    const candBC = await decodeRgba(candAbs(bc.jobId, pageMix));
    expectCanvasEquals(await workingFileRgba(pageMix), candBC, 'قبول الفقاعة حيّاً بعد الإزاحة');
    // مراجعتان إلحاقيتان — كل مصنوع بمراجعته المستقلة
    expect(reviewCount(tr.artifactId!, 'ACCEPTED')).toBe(1);
    expect(reviewCount(bc.artifactId!, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    mixTRArt = tr.artifactId!;
    mixTRJob = tr.jobId;
    mixBCArt = bc.artifactId!;
    mixBCJob = bc.jobId;
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (4ب) متعدد العائلات — التراجع/الإعادة يعبران حدود العائلتين
  // ─────────────────────────────────────────────────────────────────────
  it('multi-family-undo-redo: undo demotes the bubble accept and restores the text accept across family boundaries, redo returns it — bit-exact proof by decoding the working file', async () => {
    const orig = await decodeRgba(originalAbs(pageMix));
    const candTR = await decodeRgba(candAbs(mixTRJob, pageMix));
    const candBC = await decodeRgba(candAbs(mixBCJob, pageMix));

    // الحالة الراهنة (ختمها الاختبار السابق): الفقاعة حيّة — اللوحة ≡ مرشّحها
    let working = await workingFileRgba(pageMix);
    expectCanvasEquals(working, candBC, 'الفقاعة الحيّة');
    // نقرتان تشخيصيتان: حبر الجوف نظيف، وحبر النص الأصلي باقٍ (قبول النص مُزاح)
    expectPixelMatches(working, candBC, BC_TEXT_PROBE);
    expectPixelMatches(working, orig, MIX_TR_TEXT_PROBE);

    // التراجع — يعكس الأحدث قبولاً (الفقاعة) ويستعيد قبول النص عبر العائلتين
    const undo = runCleanupUndo(projDb, projDir, pageMix);
    expect(undo.ok).toBe(true);
    if (!undo.ok) throw new Error(undo.refusal.code);
    expect(undo.kind).toBe('cleanup:undo-accept');
    expect(undo.artifactId).toBe(mixBCArt);
    expect(undo.restoredArtifactId).toBe(mixTRArt); // الاستعادة عبر حدود العائلات
    expect(undo.workingImage!.mergedArtifacts).toBe(1);
    expect(readArtifactRow(mixBCArt).status).toBe('REVIEW_REQUIRED');
    const restored = readArtifactRow(mixTRArt);
    expect(restored.status).toBe('ACCEPTED');
    expect(restored.superseded_by).toBeNull();
    expect(getLiveAcceptedArtifacts(projDb, pageMix, 'clean').map((a) => a.id)).toEqual([mixTRArt]);
    working = await workingFileRgba(pageMix);
    expectCanvasEquals(working, candTR, 'قبول النص مستعاراً عبر العائلات');
    expectPixelMatches(working, candTR, MIX_TR_TEXT_PROBE); // النص نظيف الآن
    expectPixelMatches(working, orig, BC_TEXT_PROBE); // حبر الجوف عاد أصلاً
    // المراجعة إلحاقية: قبول الفقاعة باقٍ شاهداً رغم التراجع
    expect(reviewCount(mixBCArt, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    // الإعادة — الفقاعة تعود حيّة وتزيح قبول النص من جديد
    const redo = runCleanupRedo(projDb, projDir, pageMix);
    expect(redo.ok).toBe(true);
    if (!redo.ok) throw new Error(redo.refusal.code);
    expect(redo.kind).toBe('cleanup:redo-accept');
    expect(redo.artifactId).toBe(mixBCArt);
    expect(redo.workingImage!.mergedArtifacts).toBe(1);
    expect(readArtifactRow(mixBCArt).status).toBe('ACCEPTED');
    expect(readArtifactRow(mixTRArt).superseded_by).toBe(mixBCArt);
    working = await workingFileRgba(pageMix);
    expectCanvasEquals(working, candBC, 'الفقاعة حيّة بعد الإعادة');
    expectPixelMatches(working, orig, MIX_TR_TEXT_PROBE); // حبر النص عاد أصلاً
    expect(reviewCount(mixBCArt, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (5) القبولان الحيّان معاً في صورة عمل واحدة — بصيغة 18-1/18-2 (clean+repair)
  // ─────────────────────────────────────────────────────────────────────
  it('multi-role-working-image-merge: clean (bubble) + repair accepted together stay both live in ONE working image merged=2 (18-1/18-2) — undo drops repair alone, redo restores it', async () => {
    // مرشّح الإصلاح عبر أبواب المتجر بلقطة تحمل bbox (مرآة cleanup-undo-redo
    // -store-path): مصنوع محرك الإصلاح اليدوي نفسه لا يعبر الباب المحروس —
    // لقطة مهمته بلا هندسة (manualRepair.ts:479) فبوابة المنطقة في محرك
    // التركيب ترفضه REGION_CHANGED_AT_ACCEPT (فجوة موثّقة بتقرير الوكيل)
    const origMix = await decodeRgba(originalAbs(pageMix));
    const repairPng = await repairCandidatePng(origMix);
    const job = insertCleanupJob(projDb, {
      projectId, pageId: pageMix, scope: 'region', regionIds: [regionMixMR],
      intent: 'manual-repair', method: 'manual', imageHash: pristine.hash[pageMix]!,
      request: {
        zone: 'region', regionId: regionMixMR, regionType: 'dialogue',
        bbox: MIX_REPAIR_REGION, polygon: null, locked: false,
      },
    });
    setCleanupJobStatus(projDb, job.id, 'READY');
    setCleanupJobStatus(projDb, job.id, 'RUNNING');
    const art = storeCleanupArtifact(projDb, projDir, {
      jobId: job.id, pageId: pageMix, regionId: regionMixMR, role: 'repair',
      png: repairPng, width: W, height: H,
      inputHash: pristine.hash[pageMix]!, maskVersionId: null, providerId: null,
    });
    setCleanupJobStatus(projDb, job.id, 'CANDIDATE');
    setCleanupJobStatus(projDb, job.id, 'REVIEW_REQUIRED');
    expect(existsSync(candAbs(job.id, pageMix))).toBe(true);
    expectOriginalsUntouched(pristine);

    // القبول عبر الباب الأمامي — الإصلاح حيّ بجانب تنظيف الفقاعة الحيّ
    const review = handleCleanupReview(projDb, projDir, {
      projectId, pageId: pageMix, artifactId: art.id,
      decision: 'ACCEPTED', reviewer: 'user', reason: 'تركيب الأدوار — 18-1',
    });
    expect(review.artifactStatus).toBe('ACCEPTED');
    expect(readArtifactRow(art.id).role).toBe('repair');
    // الحيّان معاً: فهرس الحيّ-الواحد لكل دور — دوران مستقلان
    expect(getLiveAcceptedArtifacts(projDb, pageMix, 'clean').map((a) => a.id)).toEqual([mixBCArt]);
    expect(getLiveAcceptedArtifacts(projDb, pageMix, 'repair').map((a) => a.id)).toEqual([art.id]);
    // صورة عمل واحدة تدمج الاثنين — clean قبل repair (ترتيب 18-2)
    const built = buildWorkingImage(projDb, projDir, pageMix);
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.refusal.code);
    expect(built.result.mergedArtifacts).toBe(2);
    const wrow = getWorkingImage(projDb, pageMix);
    expect(wrow!.liveArtifactIds).toEqual([mixBCArt, art.id]);
    expect(wrow!.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
    // إثبات بتّي: اللوحة = مرشّح الفقاعة + صندوق الإصلاح بلونه المميز
    const candBC = await decodeRgba(candAbs(mixBCJob, pageMix));
    const expected = new Uint8Array(candBC);
    paintRect(expected, MIX_REPAIR_BOX, REPAIR_RGB);
    const working = await workingFileRgba(pageMix);
    expectCanvasEquals(working, expected, 'الدمج الثنائي clean+repair');
    expectPixelMatches(working, expected, MIX_REPAIR_PROBE);
    expectPixelMatches(working, candBC, BC_TEXT_PROBE); // التنظيف باقٍ تحت الإصلاح
    expectOriginalsUntouched(pristine);

    // التراجع: الأحدث قبولاً هو الإصلاح ⇒ يُخفض وحده وتبقى الفقاعة حيّة merged=1
    const undo = runCleanupUndo(projDb, projDir, pageMix);
    expect(undo.ok).toBe(true);
    if (!undo.ok) throw new Error(undo.refusal.code);
    expect(undo.artifactId).toBe(art.id);
    expect(undo.restoredArtifactId).toBeNull(); // لا سابق لنفس الدور (repair)
    expect(undo.workingImage!.mergedArtifacts).toBe(1);
    expect(readArtifactRow(art.id).status).toBe('REVIEW_REQUIRED');
    expect(getLiveAcceptedArtifacts(projDb, pageMix, 'repair')).toEqual([]);
    expect(getLiveAcceptedArtifacts(projDb, pageMix, 'clean').map((a) => a.id)).toEqual([mixBCArt]);
    const workingAfterUndo = await workingFileRgba(pageMix);
    expectCanvasEquals(workingAfterUndo, candBC, 'بعد تراجع الإصلاح — التنظيف وحده');
    expectPixelMatches(workingAfterUndo, origMix, MIX_REPAIR_PROBE); // الإصلاح زال
    expectOriginalsUntouched(pristine);

    // الإعادة: الإصلاح يعود ⇒ الدمج الثنائي مجدداً بنفس الترتيب
    const redo = runCleanupRedo(projDb, projDir, pageMix);
    expect(redo.ok).toBe(true);
    if (!redo.ok) throw new Error(redo.refusal.code);
    expect(redo.workingImage!.mergedArtifacts).toBe(2);
    expect(getWorkingImage(projDb, pageMix)!.liveArtifactIds).toEqual([mixBCArt, art.id]);
    const workingAfterRedo = await workingFileRgba(pageMix);
    expectCanvasEquals(workingAfterRedo, expected, 'بعد إعادة الإصلاح — الدمج الثنائي مجدداً');
    // المراجعات إلحاقية عبر الدورة كلها
    expect(reviewCount(art.id, 'ACCEPTED')).toBe(1);
    expect(reviewCount(mixBCArt, 'ACCEPTED')).toBe(1);
    expectOriginalsUntouched(pristine);

    repairArt = art.id;
  }, 60000);

  // ─────────────────────────────────────────────────────────────────────
  // (6) الاجتياح الإلحاقي — المراجعات وبذور التاريخ بأعدادها الدقيقة
  // ─────────────────────────────────────────────────────────────────────
  it('append-only-sweep: cleanup_reviews rows and history seeds survive all undo/redo churn with exact append-only counts', () => {
    // صفحات الحياة السعيدة: قبولات/تراجعات/إعادات بأعدادها الدقيقة من البطارية
    expect(historyCountOf(pageTR, 'cleanup:accept')).toBe(2); // art1 + إعادة التشغيل
    expect(historyCountOf(pageTR, 'cleanup:undo-accept')).toBe(2); // دورة الحياة + الإزاحة
    expect(historyCountOf(pageTR, 'cleanup:redo-accept')).toBe(1); // دورة الحياة وحدها
    expect(historyCountOf(pageBC, 'cleanup:accept')).toBe(1);
    expect(historyCountOf(pageBC, 'cleanup:undo-accept')).toBe(1);
    expect(historyCountOf(pageBC, 'cleanup:redo-accept')).toBe(1);
    expect(historyCountOf(pageBG, 'cleanup:accept')).toBe(1);
    expect(historyCountOf(pageBG, 'cleanup:undo-accept')).toBe(1);
    expect(historyCountOf(pageBG, 'cleanup:redo-accept')).toBe(1);
    expect(historyCountOf(pageMix, 'cleanup:accept')).toBe(3); // نص + فقاعة + إصلاح
    expect(historyCountOf(pageMix, 'cleanup:undo-accept')).toBe(2); // الفقاعة + الإصلاح
    expect(historyCountOf(pageMix, 'cleanup:redo-accept')).toBe(2); // الفقاعة + الإصلاح
    // صفحات الرفض: صفر بذور وصفر مصنوعات — الفشل لا يترك أثراً تنظيفياً
    for (const p of [pageTR07, pageBC10, pageBG05]) {
      expect(historyCountOf(p, 'cleanup:accept'), p).toBe(0);
      expect(artifactCountFor(p), p).toBe(0);
    }
    // المراجعات: سبع قبولات — واحدة لكل مصنوع قُبل، بلا حذف ولا تعديل ولا رفض
    const total = (projDb.prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews`).get() as { c: number }).c;
    expect(total).toBe(7);
    for (const artId of [trArt1, trArt2, bcArt, bgArt, mixTRArt, mixBCArt, repairArt]) {
      expect(reviewCount(artId, 'ACCEPTED'), artId).toBe(1);
    }
    const nonAccepted = (projDb
      .prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews WHERE decision <> 'ACCEPTED'`)
      .get() as { c: number }).c;
    expect(nonAccepted).toBe(0);
    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (7) الحالة الختامية لصفوف صورة العمل — ختم المحرك والمقبولات الحية
  // ─────────────────────────────────────────────────────────────────────
  it('working-images-final-state: working_images rows stamped with engine v2 and the correct live artifact per page — refusal pages hold no rows', async () => {
    const expectations: Array<{ pageId: string; live: string[] }> = [
      { pageId: pageTR, live: [trArt1] }, // التراجع الثاني استعاد الأول
      { pageId: pageBC, live: [bcArt] },
      { pageId: pageBG, live: [bgArt] },
      { pageId: pageMix, live: [mixBCArt, repairArt] }, // clean قبل repair (18-2)
    ];
    for (const e of expectations) {
      const row = getWorkingImage(projDb, e.pageId);
      expect(row, e.pageId).not.toBeNull();
      expect(row!.liveArtifactIds, e.pageId).toEqual(e.live);
      expect(row!.engineVersion, e.pageId).toBe(WORKING_IMAGE_ENGINE_VERSION);
      expect(row!.originalHash, e.pageId).toBe(pristine.hash[e.pageId]!);
      expect(row!.width, e.pageId).toBe(W);
      expect(row!.height, e.pageId).toBe(H);
      expect(sha256File(join(projDir, row!.filePath)), e.pageId).toBe(row!.sha256);
      const decoded = await decodeRgba(join(projDir, row!.filePath));
      expect(decoded.length, e.pageId).toBe(W * H * 4);
    }
    // صفحات الرفض: بلا صفوف صورة عمل إطلاقاً
    for (const p of [pageTR07, pageBC10, pageBG05]) {
      expect(getWorkingImage(projDb, p), p).toBeNull();
    }
    expectOriginalsUntouched(pristine);
  }, 30000);

  // ─────────────────────────────────────────────────────────────────────
  // (8) الاجتياح الختامي — نص الصف 26 بعد كل العمليات معاً
  // ─────────────────────────────────────────────────────────────────────
  it('final-sweep: all seven originals bit-exact pristine, zero network, zero .tmp debris across the whole project', () => {
    // الحرّاس الثلاثة الكاملة بعد كل العمليات معاً
    expectOriginalsUntouched(pristine);
    // المراسي ما تزال صادقة حرفياً: بصمة كل ملف أصل == صفه (عقد الاستيراد)
    for (const pageId of allPages) {
      expect(sha256File(originalAbs(pageId)), pageId).toBe(pristine.fileSha[pageId]!);
      expect(sha256File(originalAbs(pageId)), pageId).toBe(pristine.hash[pageId]!);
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
  }, 30000);
});
