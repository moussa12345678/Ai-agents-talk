// ═══════════════════════════════════════════════════════════════════════════
// مسار المتجر لمحرك التراجع/إعادة التنظيف — STAGE 05 · PHASE 18 · FR-T5-013
// ============================================================================
// الصف 19 من مصفوفة القبول حرفياً: «تراجع/إعادة متعدد الخطوات شاملاً عكس
// التنظيف المقبول» — فوق مشروع حقيقي (schema.sql حرفياً — نمط working-image
// -store-path): فصل+صفحة 24×18 (pages.hash = بصمة الملف) + أصل PNG حقيقي على
// القرص + دورة P05 كاملة لكل قبول عبر **الباب الأمامي الحقيقي حصراً**:
// insertCleanupJob (بلقطة إرسال تحمل bbox — نطاق مزج صورة العمل غير فارغ)
// → READY → RUNNING → storeCleanupArtifact → CANDIDATE → REVIEW_REQUIRED →
// handleCleanupReview ACCEPTED (تحكيم 16-2: القبول = runCompositionAccept
// حصراً عبر معالج القناة بمرآة historyWriter — يبذر صف cleanup:accept الذي
// يمشي عليه اشتقاق 18-6، وينفّذ إزاحة السابق ونسخة accepted/ المتجرية).
//
// يثبّت التحكيمين المجملدين 18-4 (دلالة التراجع: خفض الهدف + استعادة السابق
// المُزاح + بذرة cleanup:undo-accept بمراجعة MAX+1 + صفوف cleanup_reviews لا
// تُمسّ أبداً + الرفض صفر كتابة) و18-5 (دلالة الإعادة: حرس الطمأنينة —
// REVIEW_REQUIRED + البصمة + الأبعاد — ثم ترقية مباشرة تعيد اشتقاق «السابق»
// من الحالة الجارية + بذرة cleanup:redo-accept)؛ ومعهما 18-1/18-2 (التركيب
// متعدد الأدوار: clean+repair معاً بإصدار محرك 2 وrepair يغلب داخل التقاطع)
// والفصل الصادق 18-4/6 (ok:true مع workingImageRefusal منفصل حين يرفض إعادة
// بناء صورة العمل بعد انتقال التزم) وعقد CommandStack (قبول جديد يمحو فرع
// الإعادة). كل قبول يُمارَس عبر المتجر/المعالج الحي — لا SQL مباشر إلا قراءة
// صفوف للتثبيت.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { runCleanupRedo, runCleanupUndo } from '@main/services/cleaning/cleanupUndo';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import { buildWorkingImage } from '@main/services/cleaning/workingImage';
import {
  getLiveAcceptedArtifacts,
  getWorkingImage,
  insertCleanupJob,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { WORKING_IMAGE_ENGINE_VERSION } from '@shared/cleaning/workingImage';

const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');

function sha256Bytes(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex');
}
function sha256File(p: string): string {
  return sha256Bytes(new Uint8Array(readFileSync(p)));
}
function treeFingerprint(root: string): string {
  const entries: string[] = [];
  const walk = (rel: string): void => {
    for (const de of readdirSync(join(root, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${de.name}` : de.name;
      if (de.isDirectory()) walk(r);
      else entries.push(`${r}:${sha256File(join(root, r))}`);
    }
  };
  walk('');
  entries.sort();
  return entries.join('|');
}

// ── اللوحة: 24×18 RGBA مرمّز PNG عبر sharp (الترميز الحي — مرآة العائلة) ──
const PW = 24;
const PH = 18;

interface Zone { x: number; y: number; w: number; h: number }
type Rgba = [number, number, number, number];

const BLUE: Rgba = [30, 60, 220, 255];
const GREEN: Rgba = [30, 200, 60, 255];
const ORANGE: Rgba = [220, 120, 30, 255];

/** نطاقات الاختبار — كلها داخل اللوحة وبإحداثيات صحيحة (تطبيع round محايد). */
const ZONE: Zone = { x: 4, y: 3, w: 6, h: 6 };                              // أحادي الدور
const ZONE_CLEAN: Zone = { x: 2, y: 2, w: 6, h: 6 };                        // متعدد الأدوار: منفصل
const ZONE_REPAIR: Zone = { x: 15, y: 10, w: 6, h: 5 };                     // متعدد الأدوار: منفصل
const ZONE_C_OV: Zone = { x: 4, y: 3, w: 8, h: 6 };                         // تقاطع الأدوار: clean
const ZONE_R_OV: Zone = { x: 9, y: 5, w: 8, h: 6 };                         // تقاطع الأدوار: repair
// تقاطع ZONE_C_OV ∩ ZONE_R_OV = x∈[9,12) × y∈[5,9) — غير فارغ بالتصميم (18-2)

async function encodePng(rgba: Uint8Array, w: number, h: number): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

/** أصل حتمي: دورة لوح رباعية ثابتة (لا RNG ولا ساعة). */
const ORIG_PALETTE: readonly Rgba[] = [
  [200, 30, 30, 255], [240, 240, 240, 255], [70, 80, 90, 255], [100, 110, 120, 255],
];
function origPixel(x: number, y: number): Rgba {
  return ORIG_PALETTE[(y * PW + x) % 4]!;
}
function originalRgba(): Uint8Array {
  const d = new Uint8Array(PW * PH * 4);
  for (let i = 0; i < PW * PH; i++) {
    const c = origPixel(i % PW, Math.floor(i / PW));
    d[i * 4] = c[0]!; d[i * 4 + 1] = c[1]!; d[i * 4 + 2] = c[2]!; d[i * 4 + 3] = c[3]!;
  }
  return d;
}

/** مرشّح: الأصل لكن النطاق صار بلون — تغيير داخل النطاق حصراً (يعبر بوابات P13). */
function candRgba(zone: Zone, color: Rgba): Uint8Array {
  const d = originalRgba();
  for (let y = zone.y; y < zone.y + zone.h; y++) {
    for (let x = zone.x; x < zone.x + zone.w; x++) {
      const o = (y * PW + x) * 4;
      d[o] = color[0]!; d[o + 1] = color[1]!; d[o + 2] = color[2]!; d[o + 3] = color[3]!;
    }
  }
  return d;
}

function inZone(x: number, y: number, z: Zone): boolean {
  return x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h;
}

// ── التأسيس: مشروع حي + صفحة + صفوف مناطق (دخل مسار القبول — نمط cleanup-channels) ──

interface Fixture {
  db: Database.Database;
  projDir: string;
  pageId: string;
  pageHash: string;
  cleanup: () => void;
}

/** صف منطقة خام (مرآة insertRegion في cleanup-channels) — مفتوحة وبلا مضلع. */
function insertRegionRow(db: Database.Database, id: string, pageId: string, bbox: Zone): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify(bbox));
}

async function makeFixture(zones: Array<{ regionId: string; bbox: Zone }>): Promise<Fixture> {
  const projDir = mkdtempSync(join(tmpdir(), 'cu-store-'));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  const pageRel = 'pages/wi.png';
  const png = await encodePng(originalRgba(), PW, PH);
  writeFileSync(join(projDir, pageRel), png);
  const pageHash = sha256File(join(projDir, pageRel));
  const db = new Database(join(projDir, 'project.db'));
  db.exec(SCHEMA_SQL);
  db.prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch-cu', 'فصل التراجع', 0, NULL)`).run();
  const pageId = 'pg-cu-01';
  db.prepare(
    `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
    `VALUES (?, 'ch-cu', 0, 'wi.png', ?, ?, ?, ?, NULL, 'imported')`,
  ).run(pageId, pageRel, PW, PH, pageHash);
  for (const z of zones) insertRegionRow(db, z.regionId, pageId, z.bbox);
  return {
    db, projDir, pageId, pageHash,
    cleanup: () => { db.close(); rmSync(projDir, { recursive: true, force: true }); },
  };
}

/**
 * دورة القبول الكاملة عبر الباب الأمامي الحقيقي: مهمة بلقطة إرسال (bbox =
 * النطاق — نطاق مزج صورة العمل) → مرشّح → handleCleanupReview ACCEPTED،
 * أي runCompositionAccept (بوابات P13 السبع عشرة) + بذرة cleanup:accept
 * (مرآة historyWriter) + إزاحة السابق الحيّ ونسخة accepted/ المتجرية.
 */
async function acceptCandidate(
  fx: Fixture,
  jobId: string,
  role: 'clean' | 'repair',
  regionId: string,
  zone: Zone,
  color: Rgba,
): Promise<string> {
  insertCleanupJob(fx.db, {
    id: jobId, projectId: 'prj-cu', pageId: fx.pageId, scope: 'region', regionIds: [regionId],
    intent: 'background-restoration', method: 'traditional', imageHash: fx.pageHash,
    request: { zone: 'region', regionId, regionType: 'dialogue', bbox: zone, polygon: null, locked: false },
  });
  setCleanupJobStatus(fx.db, jobId, 'READY');
  setCleanupJobStatus(fx.db, jobId, 'RUNNING');
  const png = await encodePng(candRgba(zone, color), PW, PH);
  const art = storeCleanupArtifact(fx.db, fx.projDir, {
    jobId, pageId: fx.pageId, regionId, role,
    png, width: PW, height: PH, inputHash: fx.pageHash, maskVersionId: null, providerId: null,
  });
  setCleanupJobStatus(fx.db, jobId, 'CANDIDATE');
  setCleanupJobStatus(fx.db, jobId, 'REVIEW_REQUIRED');
  handleCleanupReview(fx.db, fx.projDir, {
    projectId: 'prj-cu', pageId: fx.pageId, artifactId: art.id,
    decision: 'ACCEPTED', reviewer: 'user', reason: 'cleanup-undo-store-path',
  });
  return art.id;
}

// ── قارئات التثبيت (قراءة فقط — لا SQL كتابة إطلاقاً) ──

interface ArtRow { status: string; accepted_at: string | null; superseded_by: string | null; file_path: string }
function artRow(fx: Fixture, id: string): ArtRow {
  return fx.db
    .prepare(`SELECT status, accepted_at, superseded_by, file_path FROM cleanup_artifacts WHERE id = ?`)
    .get(id) as ArtRow;
}
function jobStatus(fx: Fixture, id: string): string {
  return (fx.db.prepare(`SELECT status FROM cleanup_jobs WHERE id = ?`).get(id) as { status: string }).status;
}
function maxRevision(fx: Fixture): number {
  return (fx.db.prepare(`SELECT COALESCE(MAX(revision), 0) AS r FROM history`).get() as { r: number }).r;
}
interface HistorySeedRow { kind: string; payload: string; inverse: string; revision: number }
function historyRowsOfKind(fx: Fixture, kind: string): HistorySeedRow[] {
  return fx.db
    .prepare(`SELECT kind, payload, inverse, revision FROM history WHERE page_id = ? AND kind = ? ORDER BY rowid ASC`)
    .all(fx.pageId, kind) as HistorySeedRow[];
}
function reviewCount(fx: Fixture, artifactId: string, decision: string): number {
  return (fx.db
    .prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews WHERE artifact_id = ? AND decision = ?`)
    .get(artifactId, decision) as { c: number }).c;
}

/** لقطة صفر كتابة: بصمة ملف القاعدة + بصمة الشجرة كاملة. */
function zeroWriteSnapshot(fx: Fixture): { db: string; tree: string } {
  return { db: sha256File(join(fx.projDir, 'project.db')), tree: treeFingerprint(fx.projDir) };
}
function assertZeroWrites(fx: Fixture, before: { db: string; tree: string }): void {
  expect(sha256File(join(fx.projDir, 'project.db'))).toBe(before.db);
  expect(treeFingerprint(fx.projDir)).toBe(before.tree);
}

function assertPixel(data: Uint8Array, x: number, y: number, want: Rgba): void {
  const o = (y * PW + x) * 4;
  expect([data[o]!, data[o + 1]!, data[o + 2]!, data[o + 3]!]).toEqual(want);
}

/** فك ملف صورة العمل من القرص عبر sharp (فك مستقل عن مرمّز المحرك). */
async function decodeWorkingFile(fx: Fixture): Promise<Uint8Array> {
  const row = getWorkingImage(fx.db, fx.pageId);
  expect(row).not.toBeNull();
  const { data } = await sharp(join(fx.projDir, row!.filePath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return new Uint8Array(data);
}

describe('مسار المتجر للتراجع/إعادة التنظيف · الصف 19 (FR-T5-013 · Phase 18)', () => {
  it('صفحة بِكر: تراجع ⇒ UNDO_EMPTY وإعادة ⇒ REDO_EMPTY — صفر كتابة (قاعدة+شجرة)، والمفقودة ⇒ PAGE_NOT_FOUND', async () => {
    const fx = await makeFixture([{ regionId: 'reg-cu', bbox: ZONE }]);
    try {
      const before = zeroWriteSnapshot(fx);
      const undoOut = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(undoOut).toEqual({ ok: false, refusal: { code: 'UNDO_EMPTY', detail: fx.pageId } });
      const redoOut = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(redoOut).toEqual({ ok: false, refusal: { code: 'REDO_EMPTY', detail: fx.pageId } });
      assertZeroWrites(fx, before); // الرفض = صفر كتابة (نمط العائلة)
      // البوابة الأولى حرفياً: صفحة مفقودة
      expect(runCleanupUndo(fx.db, fx.projDir, 'pg-nope'))
        .toEqual({ ok: false, refusal: { code: 'PAGE_NOT_FOUND', detail: 'pg-nope' } });
      expect(runCleanupRedo(fx.db, fx.projDir, 'pg-nope'))
        .toEqual({ ok: false, refusal: { code: 'PAGE_NOT_FOUND', detail: 'pg-nope' } });
      assertZeroWrites(fx, before);
    } finally {
      fx.cleanup();
    }
  });

  it('متعدد الخطوات أحادي الدور: قبولان ⇒ تراجعان ⇒ إعادتان — الاستبدال والاستعادة وعمقا الكومتين والمراجعات الإلحاقية', async () => {
    const fx = await makeFixture([{ regionId: 'reg-cu', bbox: ZONE }]);
    try {
      // ---- قبولان عبر الباب الأمامي: A أزرق ثم B أخضر يزيحه ----
      const artA = await acceptCandidate(fx, 'cj-cu-a', 'clean', 'reg-cu', ZONE, BLUE);
      const artB = await acceptCandidate(fx, 'cj-cu-b', 'clean', 'reg-cu', ZONE, GREEN);
      expect(historyRowsOfKind(fx, 'cleanup:accept')).toHaveLength(2); // بذرتا القبول — طعام المشي
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'clean').map((a) => a.id)).toEqual([artB]);
      expect(artRow(fx, artA).superseded_by).toBe(artB); // الإزاحة المتجرية
      const built = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(built.ok).toBe(true);
      if (built.ok) expect(built.result.mergedArtifacts).toBe(1); // B وحيد حيّ

      // ---- التراجع الأول (تحكيم 18-4): عكس قبول B واستعادة السابق A ----
      const revBeforeUndo = maxRevision(fx);
      const u1 = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(u1.ok).toBe(true);
      if (!u1.ok) throw new Error(u1.refusal.code);
      expect(u1.kind).toBe('cleanup:undo-accept');
      expect(u1.pageId).toBe(fx.pageId);
      expect(u1.artifactId).toBe(artB);
      expect(u1.restoredArtifactId).toBe(artA); // السابق المُزاح من بذرة القبول
      expect(u1.undoDepth).toBe(1); // [A]
      expect(u1.redoDepth).toBe(1); // [B]
      expect(u1.workingImage).not.toBeNull();
      expect(u1.workingImage!.mergedArtifacts).toBe(1); // A حيّ مجدداً
      // الهدف خُفض: REVIEW_REQUIRED بلا accepted_at، ومهمته عادت للمراجعة
      expect(artRow(fx, artB).status).toBe('REVIEW_REQUIRED');
      expect(artRow(fx, artB).accepted_at).toBeNull();
      expect(jobStatus(fx, 'cj-cu-b')).toBe('REVIEW_REQUIRED');
      // السابق استعاد حيّيته: ACCEPTED + superseded_by NULL + accepted_at جارٍ
      const ra = artRow(fx, artA);
      expect(ra.status).toBe('ACCEPTED');
      expect(ra.superseded_by).toBeNull();
      expect(ra.accepted_at).not.toBeNull();
      // بذرة التاريخ: cleanup:undo-accept بمراجعة MAX+1 وبذرة/عكس كاملين (18-4/3)
      const uRows = historyRowsOfKind(fx, 'cleanup:undo-accept');
      expect(uRows).toHaveLength(1);
      expect(uRows[0]!.revision).toBe(revBeforeUndo + 1);
      expect(JSON.parse(uRows[0]!.payload)).toEqual({
        kind: 'cleanup:undo-accept', artifactId: artB, restoredArtifactId: artA, role: 'clean',
      });
      expect(JSON.parse(uRows[0]!.inverse)).toEqual({ kind: 'cleanup:redo-accept', artifactId: artB });
      // المراجعات إلحاقية: صف قبول B باقٍ شاهداً (تحكيم 18-4/4)
      expect(reviewCount(fx, artB, 'ACCEPTED')).toBe(1);
      // بكسل داخل النطاق من بيانات الرد الخام: أزرق A (الاستعادة فعلية بكسلياً)
      assertPixel(u1.workingImage!.data, 4, 3, BLUE);
      assertPixel(u1.workingImage!.data, 23, 0, origPixel(23, 0)); // خارج النطاق: أصل

      // ---- التراجع الثاني: A يُخفض أيضاً ⇒ الأصل النقي (د2 — merged=0) ----
      const u2 = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(u2.ok).toBe(true);
      if (!u2.ok) throw new Error(u2.refusal.code);
      expect(u2.artifactId).toBe(artA);
      expect(u2.restoredArtifactId).toBeNull(); // لا سابق قبل A
      expect(u2.undoDepth).toBe(0);
      expect(u2.redoDepth).toBe(2); // [B, A] — قمتها A (أقرب تراجع أولاً)
      expect(u2.workingImage).toBeNull(); // لا بايتات — المنادى يقرأ الأصل
      expect(artRow(fx, artA).status).toBe('REVIEW_REQUIRED');
      expect(artRow(fx, artA).accepted_at).toBeNull();
      expect(jobStatus(fx, 'cj-cu-a')).toBe('REVIEW_REQUIRED');
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'clean')).toEqual([]);
      // المراجعات إلحاقية عبر التراجعين كليهما
      expect(reviewCount(fx, artA, 'ACCEPTED')).toBe(1);
      expect(reviewCount(fx, artB, 'ACCEPTED')).toBe(1);

      // ---- الإعادة الأولى (تحكيم 18-5): A يعود حياً ----
      const r1 = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(r1.ok).toBe(true);
      if (!r1.ok) throw new Error(r1.refusal.code);
      expect(r1.kind).toBe('cleanup:redo-accept');
      expect(r1.artifactId).toBe(artA); // قمة الإعادة = أقرب تراجع (LIFO)
      expect(r1.restoredArtifactId).toBeNull();
      expect(r1.undoDepth).toBe(1); // [A]
      expect(r1.redoDepth).toBe(1); // [B]
      expect(r1.workingImage!.mergedArtifacts).toBe(1);
      expect(artRow(fx, artA).status).toBe('ACCEPTED');
      expect(artRow(fx, artA).accepted_at).not.toBeNull();
      expect(jobStatus(fx, 'cj-cu-a')).toBe('ACCEPTED'); // الانتقال الأمامي القانوني

      // ---- الإعادة الثانية: B يعود ويزيح A (إعادة اشتقاق السابق — 18-5) ----
      const revBeforeRedo2 = maxRevision(fx);
      const r2 = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(r2.ok).toBe(true);
      if (!r2.ok) throw new Error(r2.refusal.code);
      expect(r2.artifactId).toBe(artB);
      expect(r2.undoDepth).toBe(2); // [A, B]
      expect(r2.redoDepth).toBe(0);
      expect(r2.workingImage!.mergedArtifacts).toBe(1); // B حيّ وحيد
      expect(artRow(fx, artB).status).toBe('ACCEPTED');
      expect(artRow(fx, artB).accepted_at).not.toBeNull();
      expect(artRow(fx, artA).superseded_by).toBe(artB); // A مُزاح بالإعادة
      expect(jobStatus(fx, 'cj-cu-b')).toBe('ACCEPTED');
      expect(jobStatus(fx, 'cj-cu-a')).toBe('ACCEPTED'); // الإزاحة لا تلمس مهمة السابق
      const rRows = historyRowsOfKind(fx, 'cleanup:redo-accept');
      expect(rRows).toHaveLength(2);
      expect(rRows[1]!.revision).toBe(revBeforeRedo2 + 1); // MAX+1 على الجدول كله
      // الصورة النهائية: صف مخوم بإصدار المحرك الحي وبB وحيداً حياً
      const finalRow = getWorkingImage(fx.db, fx.pageId)!;
      expect(finalRow.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
      expect(finalRow.liveArtifactIds).toEqual([artB]);
      // فك الملف من القرص: داخل نطاق B مرشّحه الأخضر بتّياً، خارجه الأصل بتّياً
      const decoded = await decodeWorkingFile(fx);
      const greenCand = candRgba(ZONE, GREEN);
      for (let i = 0; i < PW * PH; i++) {
        const x = i % PW;
        const y = Math.floor(i / PW);
        const inBand = inZone(x, y, ZONE); // bbox اللقطة = النطاق حرفياً
        for (let c = 0; c < 4; c++) {
          const want = inBand ? greenCand[i * 4 + c]! : origPixel(x, y)[c]!;
          expect(decoded[i * 4 + c]).toBe(want);
        }
      }

      // ---- استهلاك الإعادة كلها: إعادة ثالثة ⇒ REDO_EMPTY بصفر كتابة ----
      const before = zeroWriteSnapshot(fx);
      const r3 = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(r3).toEqual({ ok: false, refusal: { code: 'REDO_EMPTY', detail: fx.pageId } });
      assertZeroWrites(fx, before);
    } finally {
      fx.cleanup();
    }
  }, 60000);

  it('تركيب متعدد الأدوار (18-1/18-2): clean+repair حيّان معاً ⇒ دمج اثنين بإصدار 2، والتراجع يعكس الأحدث قبولاً دوراً بدور', async () => {
    const fx = await makeFixture([
      { regionId: 'reg-clean', bbox: ZONE_CLEAN },
      { regionId: 'reg-repair', bbox: ZONE_REPAIR },
    ]);
    try {
      const artC = await acceptCandidate(fx, 'cj-mr-c', 'clean', 'reg-clean', ZONE_CLEAN, BLUE);
      const artR = await acceptCandidate(fx, 'cj-mr-r', 'repair', 'reg-repair', ZONE_REPAIR, GREEN);
      // فهرس الحيّ-الواحد لكل (صفحة، دور): كلا الدورين حيّان معاً (18-1)
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'clean').map((a) => a.id)).toEqual([artC]);
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'repair').map((a) => a.id)).toEqual([artR]);
      const built = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(built.ok).toBe(true);
      if (built.ok) expect(built.result.mergedArtifacts).toBe(2);
      const row = getWorkingImage(fx.db, fx.pageId)!;
      expect(row.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION); // = 2 (تحكيم 18-3)
      expect(row.liveArtifactIds).toEqual([artC, artR]); // clean قبل repair (18-2)
      // فك الملف: داخل نطاق التنظيف أزرق، داخل نطاق الإصلاح أخضر، خارجهما أصل
      const decoded = await decodeWorkingFile(fx);
      for (let i = 0; i < PW * PH; i++) {
        const x = i % PW;
        const y = Math.floor(i / PW);
        const want = inZone(x, y, ZONE_CLEAN) ? BLUE : inZone(x, y, ZONE_REPAIR) ? GREEN : origPixel(x, y);
        for (let c = 0; c < 4; c++) expect(decoded[i * 4 + c]).toBe(want[c]!);
      }

      // ---- التراجع الأول: الأحدث قبولاً هو الإصلاح R ⇒ يُخفض ويبقى C حياً ----
      const u1 = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(u1.ok).toBe(true);
      if (!u1.ok) throw new Error(u1.refusal.code);
      expect(u1.artifactId).toBe(artR);
      expect(u1.restoredArtifactId).toBeNull(); // لا سابق لنفس الدور (repair)
      expect(u1.undoDepth).toBe(1); // [C]
      expect(u1.redoDepth).toBe(1); // [R]
      expect(u1.workingImage!.mergedArtifacts).toBe(1); // C وحده حيّ
      expect(artRow(fx, artR).status).toBe('REVIEW_REQUIRED');
      expect(jobStatus(fx, 'cj-mr-r')).toBe('REVIEW_REQUIRED');
      expect(artRow(fx, artC).status).toBe('ACCEPTED');
      // من بيانات الرد الخام: نطاق الإصلاح عاد أصلاً، ونطاق التنظيف أزرق
      assertPixel(u1.workingImage!.data, 17, 12, origPixel(17, 12));
      assertPixel(u1.workingImage!.data, 4, 4, BLUE);

      // ---- التراجع الثاني: C يُخفض أيضاً ⇒ الأصل النقي ----
      const u2 = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(u2.ok).toBe(true);
      if (!u2.ok) throw new Error(u2.refusal.code);
      expect(u2.artifactId).toBe(artC);
      expect(u2.undoDepth).toBe(0);
      expect(u2.redoDepth).toBe(2);
      expect(u2.workingImage).toBeNull(); // merged=0 (د2)
      expect(artRow(fx, artC).status).toBe('REVIEW_REQUIRED');

      // ---- إعادة ×2: يعودان معاً بالترتيب الصحيح والبكسلات كما كانت ----
      const r1 = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(r1.ok).toBe(true);
      if (!r1.ok) throw new Error(r1.refusal.code);
      expect(r1.artifactId).toBe(artC); // أقرب تراجع أولاً
      expect(r1.workingImage!.mergedArtifacts).toBe(1);
      const r2 = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(r2.ok).toBe(true);
      if (!r2.ok) throw new Error(r2.refusal.code);
      expect(r2.artifactId).toBe(artR);
      expect(r2.undoDepth).toBe(2);
      expect(r2.redoDepth).toBe(0);
      expect(r2.workingImage!.mergedArtifacts).toBe(2); // الدوران معاً مجدداً
      const row2 = getWorkingImage(fx.db, fx.pageId)!;
      expect(row2.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
      expect(row2.liveArtifactIds).toEqual([artC, artR]);
      const decoded2 = await decodeWorkingFile(fx);
      for (let i = 0; i < PW * PH; i++) {
        const x = i % PW;
        const y = Math.floor(i / PW);
        const want = inZone(x, y, ZONE_CLEAN) ? BLUE : inZone(x, y, ZONE_REPAIR) ? GREEN : origPixel(x, y);
        for (let c = 0; c < 4; c++) expect(decoded2[i * 4 + c]).toBe(want[c]!);
      }
    } finally {
      fx.cleanup();
    }
  }, 60000);

  it('ترتيب المزج عبر الأدوار (18-2): داخل تقاطع النطاقات يغلب repair — إثبات بتّي بفك الملف', async () => {
    const fx = await makeFixture([
      { regionId: 'reg-cov', bbox: ZONE_C_OV },
      { regionId: 'reg-rov', bbox: ZONE_R_OV },
    ]);
    try {
      const artC = await acceptCandidate(fx, 'cj-ov-c', 'clean', 'reg-cov', ZONE_C_OV, BLUE);
      const artR = await acceptCandidate(fx, 'cj-ov-r', 'repair', 'reg-rov', ZONE_R_OV, GREEN);
      const built = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(built.ok).toBe(true);
      if (built.ok) expect(built.result.mergedArtifacts).toBe(2);
      expect(getWorkingImage(fx.db, fx.pageId)!.liveArtifactIds).toEqual([artC, artR]);
      const decoded = await decodeWorkingFile(fx);
      const repairCand = candRgba(ZONE_R_OV, GREEN);
      // التقاطع (x∈[9,12) × y∈[5,9)): بكسلات مرشّح الإصلاح حرفياً — repair
      // يُدمج بعد clean فيغلبه داخل التقاطع (المسوّغ الدلالي لتحكيم 18-2)
      for (let y = 5; y < 9; y++) {
        for (let x = 9; x < 12; x++) {
          const i = y * PW + x;
          for (let c = 0; c < 4; c++) {
            expect(decoded[i * 4 + c]).toBe(repairCand[i * 4 + c]!);
          }
        }
      }
      // حصري للتنظيف (خارج الإصلاح): أزرق clean
      assertPixel(decoded, 5, 4, BLUE);
      // حصري للإصلاح: أخضر repair
      assertPixel(decoded, 15, 7, GREEN);
      // خارج النطاقين: الأصل حرفياً
      assertPixel(decoded, 20, 1, origPixel(20, 1));
    } finally {
      fx.cleanup();
    }
  }, 60000);

  it('بوابة بصمة التراجع (18-4/5): تدويس ملف الهدف ⇒ UNDO_TARGET_STALE بصفر كتابة', async () => {
    const fx = await makeFixture([{ regionId: 'reg-cu', bbox: ZONE }]);
    try {
      const artA = await acceptCandidate(fx, 'cj-tamper-u', 'clean', 'reg-cu', ZONE, BLUE);
      // تدويس بايتات المصنوع المقبول على القرص (بصمة ≠ المسجلة)
      writeFileSync(join(fx.projDir, artRow(fx, artA).file_path), new Uint8Array([9, 9, 9]));
      const before = zeroWriteSnapshot(fx);
      const out = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.refusal.code).toBe('UNDO_TARGET_STALE');
      assertZeroWrites(fx, before); // الرفض قبل أي معاملة — قاعدة وشجرة كما هما
      // الحالة لم تتغير: الهدف ما يزال مقبولاً حياً ولا بذرة تراجع
      expect(artRow(fx, artA).status).toBe('ACCEPTED');
      expect(historyRowsOfKind(fx, 'cleanup:undo-accept')).toHaveLength(0);
    } finally {
      fx.cleanup();
    }
  });

  it('بوابة بصمة الإعادة (18-5): تدويس الملف بين التراجع والإعادة ⇒ REDO_TARGET_STALE بصفر كتابة', async () => {
    const fx = await makeFixture([{ regionId: 'reg-cu', bbox: ZONE }]);
    try {
      const artA = await acceptCandidate(fx, 'cj-tamper-r', 'clean', 'reg-cu', ZONE, BLUE);
      const u = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(u.ok).toBe(true);
      if (!u.ok) throw new Error(u.refusal.code);
      // العالم تغيّر بين التراجع والإعادة: تدويس ملف الهدف المعكوس
      writeFileSync(join(fx.projDir, artRow(fx, artA).file_path), new Uint8Array([8, 8, 8]));
      const before = zeroWriteSnapshot(fx);
      const out = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.refusal.code).toBe('REDO_TARGET_STALE');
      assertZeroWrites(fx, before); // حرس الطمأنينة رفض بصفر كتابة
      expect(artRow(fx, artA).status).toBe('REVIEW_REQUIRED'); // لم تُرقَّ
      expect(historyRowsOfKind(fx, 'cleanup:redo-accept')).toHaveLength(0);
    } finally {
      fx.cleanup();
    }
  });

  it('قبول جديد يمحو فرع الإعادة (عقد CommandStack — 18-6): بعده الإعادة ⇒ REDO_EMPTY بصفر كتابة', async () => {
    const fx = await makeFixture([{ regionId: 'reg-cu', bbox: ZONE }]);
    try {
      const artA = await acceptCandidate(fx, 'cj-inv-a', 'clean', 'reg-cu', ZONE, BLUE);
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'clean').map((a) => a.id)).toEqual([artA]);
      const u = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(u.ok).toBe(true);
      if (!u.ok) throw new Error(u.refusal.code);
      expect(u.redoDepth).toBe(1); // [A]
      // قبول جديد (مرشّح ثالث) — ينفّذ ويمحو فرع الإعادة في المشي
      const artC = await acceptCandidate(fx, 'cj-inv-c', 'clean', 'reg-cu', ZONE, ORANGE);
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'clean').map((a) => a.id)).toEqual([artC]);
      const before = zeroWriteSnapshot(fx);
      const out = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(out).toEqual({ ok: false, refusal: { code: 'REDO_EMPTY', detail: fx.pageId } });
      assertZeroWrites(fx, before); // المشي مسح الكومة — الرفض صفر كتابة
    } finally {
      fx.cleanup();
    }
  });

  it('الفصل الصادق (18-4/6): تدويس دورٍ آخر لا ينكر انتقالاً التزم — ok:true مع workingImageRefusal منفصل', async () => {
    const fx = await makeFixture([
      { regionId: 'reg-clean', bbox: ZONE_CLEAN },
      { regionId: 'reg-repair', bbox: ZONE_REPAIR },
    ]);
    try {
      // الإصلاح أولاً ثم التنظيف أخيراً — قمة كومة التراجع = قبول التنظيف
      const artR = await acceptCandidate(fx, 'cj-sep-r', 'repair', 'reg-repair', ZONE_REPAIR, GREEN);
      const artC = await acceptCandidate(fx, 'cj-sep-c', 'clean', 'reg-clean', ZONE_CLEAN, BLUE);
      // تدويس ملف الإصلاح (الدور الآخر — ليس هدف التراجع)
      writeFileSync(join(fx.projDir, artRow(fx, artR).file_path), new Uint8Array([1, 2, 3]));
      const u = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      // الانتقال التزم فعلاً — لا نجاح مزيف ولا إنكار انتقال وقع
      expect(u.ok).toBe(true);
      if (!u.ok) throw new Error(u.refusal.code);
      expect(u.kind).toBe('cleanup:undo-accept');
      expect(u.artifactId).toBe(artC); // هدف التراجع: التنظيف (سليم البصمة)
      expect(u.restoredArtifactId).toBeNull();
      expect(u.workingImage).toBeNull(); // البناء رفض — لا بايتات
      expect(u.workingImageRefusal).not.toBeNull();
      expect(u.workingImageRefusal!.code).toBe('WORKING_SHA_MISMATCH'); // رفض البناء وحده
      // الانتقال وقع فعلاً: C خُفض وبذرة التراجع مبذورة
      expect(artRow(fx, artC).status).toBe('REVIEW_REQUIRED');
      expect(jobStatus(fx, 'cj-sep-c')).toBe('REVIEW_REQUIRED');
      expect(historyRowsOfKind(fx, 'cleanup:undo-accept')).toHaveLength(1);
      // R باقٍ حياً (المتضرر من تدويسه هو البناء وحده — المراجعة اليدوية تصلحه)
      expect(artRow(fx, artR).status).toBe('ACCEPTED');
      expect(artRow(fx, artR).superseded_by).toBeNull();
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'repair').map((a) => a.id)).toEqual([artR]);
    } finally {
      fx.cleanup();
    }
  }, 60000);
});
