// CompositionEngine — STAGE 05 · PHASE 13 · FR-T5-009 (قبول المصفوفة صف 15)
// محرك التركيب/القبول المحروس فوق مخزن التنظيف: القبول اليوم نسخ بايتات
// (recordCleanupReview في cleanupStore.ts:533-593) — هذا المحرك يبني فوق ذلك
// السطح تحققاً كاملاً قبل السماح به: نطاق عمل من هندسة الإرسال (اتحاد 13-4)،
// فروق بتّية رباعية القنوات شاملة alpha، حراسة الحماية والجيران المقفلة
// والخروج من النطاق وهوية الدمج، ثم قبول ذرّي بمعاملة واحدة يفتحها المحرك
// (سجل تاريخ + recordCleanupReview المتجرية نفسها).
//
// القوانين الملزمة لهذا الملف (التحكيمات المركزية 13-1..13-17، وتراث العائلة):
//
//  (1) الواجهة العمومية المجمدة حرفياً: الدالتان العموميتان متزامنتان
//      (verifyCompositionCandidate / runCompositionAccept) — وكيل آخر يبني
//      مولّداً ضد هذه التواقيع؛ تحريفها كسر للعقد مهما كان الثمن.
//  (2) الرفض = صفر كتابة: كل رفض يُرمى Error('CODE:<detail>') مصنَّفاً من
//      اتحاد السبعة عشر المجمد — لا صف مراجعة، لا خطأ مهمة، لا كتابة ملف؛
//      المرشح يبقى كما هو تماماً. verifyCompositionCandidate لا تكتب إطلاقاً
//      (قراءة فقط)؛ runCompositionAccept لا تكتب إلا داخل معاملة القبول
//      الناجحة حصراً.
//  (3) لا قبول تلقائي (بنيوياً): المحرك لا يرقّي CANDIDATE→REVIEW_REQUIRED
//      أبداً — الترقية فعل منادٍ مستقل خارج هذا الملف؛ وآلة الانتقال المجمدة
//      (STATUS_TRANSITIONS: CANDIDATE→ACCEPTED مستحيلة) تجعل معاملة المتجر
//      كلها تتراجع لو تُركت، فالبوابة 2 (حالة المهمة = REVIEW_REQUIRED) هي
//      الحكم الأول.
//  (4) الذرّية: القبول معاملة واحدة يفتحها المحرك — deps.writeHistory ثم
//      recordCleanupReview؛ تعشيش معاملات better-sqlite3 = savepoint تلقائي
//      (معاملة المتجر الداخلية نقطة حفظ داخل معاملتنا: كله أو لا شيء).
//      صفر تعديلات على cleanupStore.ts (سابقة P11/P12).
//  (5) عزل المحرك: لا استيراد من المحركات الثلاث (textRemoval/bubbleCleanup/
//      backgroundRestoration) ولا استدعى منها — فحص ساكن لاحقاً يثبته.
//  (6) الترتيب الحتمي في كل تعداد: created_at ASC ثم id ASC حيث العمود موجود
//      (وثائق القناع، المصنوعات)؛ جدول regions بلا عمود created_at في المخطط
//      v3 — تعداد الجيران يقتصر على id ASC وحده (انحراف معلَن أدناه).
//  (7) التقرير خالٍ من الطوابع الزمنية حفاظاً على الحتمية؛ Date.now مرة
//      واحدة في سطر سجل القبول (ts) لا غير.
//  (8) المفك المتزامن (انحراف معلَن): التواقيع المجمدة متزامنة وsharp لا
//      يقدم أي مسار فك متزامن — فالفك هنا بمفك PNG مكتمل داخل هذا الملف
//      (حاوية + مرشحات + أنواع ألوان 0/2/3/6 بأعماق 1..16) على inflateSync
//      من node:zlib (نفس معيار zlib الذي يعمل تحت sharp/libvips). أكواد
//      الرفض وترتيبها وتفاصيلها مطابقة للعقد في كل مسار؛ أصل غير PNG يُرفض
//      بـCOMPOSITION_DECODE_FAILED (قيد الطور الموثق في ترويسات P10/P11/P12:
//      «الأصل PNG فقط هذا الطور»).
//
// ---- الانحرافات المعلنة عن نص العقد (كل واحدة بمبررها — غير المعلن يفسد الطور) ----
//  (د1) استيراد node:zlib (inflateSync): قائمة الواردات العقدية ذكرت
//       fs/path/crypto — zlib إضافة معلَنة؛ البديل (تنفيذ inflate يدوي بمئات
//       الأسطر) مخاطرة أكبر بلا مكسب: node:zlib مدمج بلا اعتماد جديد وهو
//       نفس معيار الضغط الذي يكتب به sharp ملفات PNG في هذا الخط كله.
//  (د2) استيراد isPathInside من security/containment: نص البوابة 7 يفرض
//       دلالة isPathInside حرفياً («عقيدة R-ANCHREQ من إخوتك حرفياً») وقائمة
//       الواردات أغفلته سهواً؛ استيراد الوحدة الأمنية المدققة أفضل من تكرار
//       منطق أمني (realpath/احتواء) يدوياً.
//  (د3) المفك المتزامن بدل sharp (قانون 8 أعلاه): التواقيع المجمدة (قانون 1)
//       لا تقبل انتظار وعود؛ العبرة للسلوك المرصود: نفس الأكواد بنفس الترتيب
//       والتفاصيل. أصل JPEG/WebP (نسخ الاستيراد الحرفية) يُرفض عند بوابة 12
//       بـCOMPOSITION_DECODE_FAILED:<pageId> — إعادة استعمال معلَنة لكود
//       البوابة 4 بتفصيل pageId لأن الاتحاد المجمد (17) مغلق ولا يجوز اختراع
//       كود مستقل؛ كل بايتات هذا الخط محرَّسة بـsha256 (البوابات 3/7) فليس
//       هناك مسار بلا بصمة.
//  (د4) تعداد جيران القفل بترتيب id ASC وحده: جدول regions في المخطط v3 بلا
//       عمود created_at — «created_at ASC, id ASC» يستحيل نصاً؛ id ASC تام
//       التحديد وحده (التطابق التام المضمون بلا تسويات).
//  (د5) استعلام المقبول الحيّ السابق أُغلق بـORDER BY created_at ASC, id ASC
//       LIMIT 1: نص العقد أعطى WHERE فقط؛ الإغلاق الحتمي تعزيز إضافي (الفهرس
//       الفريد الجزئي يجعله صفّاً واحداً أصلاً — belt and braces).
//  (د6) قارنات البصمات تُسوى إلى الحالة الصغرى (toLowerCase) قبل المقارنة —
//       مرآة حرفية لسلوك المرساة في إخوة المحرك (anchorSha !== page.hash
//       .toLowerCase())؛ الكتاب يكتبون سداسياً صغيراً والسوي مضمون.
//
// اصطلاحات الأخطاء المصنَّفة (كل كود بصيغته الحرفية — التفاصيل بين قوسين):
// ARTIFACT_NOT_FOUND:<artifactId> / JOB_NOT_IN_REVIEW:<jobId>:<status> /
// CANDIDATE_TAMPERED:<artifactId> (قراءة فاشلة = غير سليم بامتياز) /
// COMPOSITION_DECODE_FAILED:<artifactId أو pageId> /
// COMPOSITION_FORMAT_INVALID:<mime> /
// COMPOSITION_DIMS_MISMATCH:<w>x<h>vs<W>x<H> (المفكوك ضد المصنوع أولاً ثم
// المصنوع ضد الصفحة) / ANCHOR_STALE:<pageId> (صفحة مفقودة = مرساة متقادمة —
// حارس صدق دفاعي) / INPUT_EVOLVED:<pageId> / REGION_NOT_FOUND:<regionId> /
// REGION_CHANGED_AT_ACCEPT:<regionId> (لقطة غير قابلة للإعادة = غير مطابقة
// بامتياز) / REGION_LOCKED:<regionId> / MASK_VERSION_NOT_FOUND:<maskVersionId> /
// MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H> / PROTECTED_TOUCHED:<px> /
// NEIGHBOR_LOCKED:<regionId>:<px> / COMPOSITION_OUT_OF_SCOPE:<px> /
// COMPOSITE_IDENTITY_BROKEN:<firstDiffPx>؛ ومدخل فاسد يُرمى قبل أي بوابة
// بـCOMPOSITION_INVALID:<code>@<field> (مرآة عائلة INVALID في P10/P11/P12 —
// خارج اتحاد السبعة عشر بامتياز، تصنيف مستوى المدخل). حالة المصنوع نفسها
// يحرسها المتجر داخل المعاملة (ILLEGAL_REVIEW_STATE) — التراجع تلقائي كامل؛
// لا تكرار لها في بوابات المحرك.
//
// عقيدة المصادر (13-4/13-5): نطاق العمل = اتحاد (لا تقاطع) مضلع لقطة الإعادة
// (لا صف المنطقة إن غابت اللقطة) ∪ مستطيل bbox اللقطة (Math.round لكل حقل —
// نفس تطبيع بوابة 9) ∪ قناع نسخة المصنوع الثنائي (alpha≥128)؛ كلاهما معدوم
// ⇒ نطاق فارغ (موثق: أي تغيير يُرفض ببوابة الخروج من النطاق، والمرشح المطابق
// تماماً يُقبل بأثر صفري). بصمة الصفحة = عمود pages.hash حرفياً (تحكيم 13-5/
// N05) — لا «صورة عمل». نسخة القناع: وجود فقط — لا يُشترط أن تكون النسخة
// الحالية (موثق). حماية unloadable تُتخطى بسطر صاخب (مرآة إخوة المحرك في
// loadProtectMasks: «الحماية السيئة لا توقف التنظيف») — والرفض الصارم بلا
// override (بوابة 12) تحصين مقصود؛ التجاوز ملك واجهة المراجعة الطور 16.

import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { isPathInside } from '../security/containment';
import {
  COMPOSITION_BOUNDS,
  COMPOSITION_ENGINE_VERSION,
  buildCompositionBand,
  compositeBand,
  computeCompositionDiff,
  validateCompositionParams,
} from '../../../shared/cleaning/composition';
import type {
  CompositionRefusalCode,
  CompositionReport,
  RgbaImage,
} from '../../../shared/cleaning/composition';
import { recordCleanupReview } from './cleanupStore';
import type { CleanupReviewRow } from './cleanupStore';
import { getMaskDocumentState } from './maskEditor';

// ---- الواجهة العمومية المجمدة (لا تحرفها — وكيل آخر يبني مولّداً ضد هذه التواقيع) ----

export type CompositionVerification =
  | { ok: true; report: CompositionReport }
  | { ok: false; code: CompositionRefusalCode; detail: string };

/** تحقق قراءة-فقط من مرشح مصنوع: البوابات كاملة بلا أي كتابة (المرشح يبقى كما هو). */
export function verifyCompositionCandidate(
  db: Database.Database,
  projectDir: string,
  artifactId: string,
): CompositionVerification {
  return verifyInternal(db, projectDir, artifactId);
}

export interface AcceptCompositionInput {
  reviewer: 'user' | 'agent' | 'editor';
  reason?: string | null;
  issues?: { kind: string; severity: 'info' | 'warning' | 'error'; note: string | null }[];
}

export interface AcceptCompositionDeps {
  writeHistory: (db: Database.Database, entry: CompositionHistorySeed) => unknown;
}

export interface CompositionHistorySeed {
  pageId: string;
  kind: 'cleanup:accept';
  payload: Record<string, unknown>;
  inverse: Record<string, unknown>;
  label: string;
  actor: string;
  providerId: null;
  ts: number;
  revision: number;
}

/**
 * قبول محروس: بوابات التحقق كاملة ثم — عند اجتيازها كلها — معاملة واحدة
 * (سجل تاريخ cleanup:accept + recordCleanupReview المتجرية). الرفض مصنَّف
 * Error('CODE:<detail>') بصفر كتابة. issues صف المراجعة ملك المراجع حصراً —
 * المحرك لا يخترع issues أبداً.
 */
export function runCompositionAccept(
  db: Database.Database,
  projectDir: string,
  artifactId: string,
  input: AcceptCompositionInput,
  deps: AcceptCompositionDeps,
): { review: CleanupReviewRow; report: CompositionReport; previousAcceptedArtifactId: string | null } {
  // بوابة الدخول — مدخل فاسد لا يلمس القاعدة أبداً (مرآة عائلة INVALID).
  const entryIssue = validateCompositionParams({
    artifactId,
    reviewer: input.reviewer,
    reason: input.reason ?? null,
    issues: input.issues ?? [],
  });
  if (entryIssue !== null) {
    throw new Error(`COMPOSITION_INVALID:${entryIssue.code}@${entryIssue.field}`);
  }
  // البوابات 1..16 — أول اشتعال يفوز، صفر كتابة عند الرفض.
  const verification = verifyInternal(db, projectDir, artifactId);
  if (!verification.ok) {
    throw new Error(`${verification.code}:${verification.detail}`);
  }
  const report = verification.report;

  // ---- القبول الذرّي (بعد نجاح البوابات) — معاملة واحدة يفتحها المحرك ----
  // المقبول الحيّ السابق (قبل إزاحته داخل معاملة المتجر) — تحديد حتمي (د5).
  const artifactRow = readArtifactRow(db, artifactId);
  // مستحيل العدم بعد البوابات (الصف قرأ في البوابة 1) — حارس صدق للنوع فقط.
  if (artifactRow === null) throw new Error(`ARTIFACT_NOT_FOUND:${artifactId}`);
  const previousRow = db
    .prepare(
      `SELECT id FROM cleanup_artifacts
       WHERE page_id = ? AND role = ? AND UPPER(status) = 'ACCEPTED'
         AND superseded_by IS NULL AND id <> ?
       ORDER BY created_at ASC, id ASC LIMIT 1`,
    )
    .get(artifactRow.pageId, artifactRow.role, artifactId) as { id: string } | undefined;
  const previousAcceptedArtifactId: string | null = previousRow !== undefined ? previousRow.id : null;

  const ts = Date.now(); // الاستدعاء الوحيد للساعة — سطر السجل وحده (قانون 7).
  let reviewOut: CleanupReviewRow | undefined;
  const tx = db.transaction(() => {
    // المراجعة داخل المعاملة: COALESCE(MAX(revision),0)+1 من جدول history
    // (مرآة nextRevision في engineDispatch.ts:39 — الجدول كله، لا صفحة بعينها).
    const revisionRow = db
      .prepare(`SELECT COALESCE(MAX(revision), 0) AS r FROM history`)
      .get() as { r: number };
    deps.writeHistory(db, {
      pageId: artifactRow.pageId,
      kind: 'cleanup:accept',
      payload: { kind: 'cleanup:accept', jobId: artifactRow.jobId, artifactId, report },
      inverse: { kind: 'cleanup:accept', jobId: artifactRow.jobId, previousAcceptedArtifactId },
      label: 'قبول تنظيف (تركيب محروس)',
      actor: input.reviewer,
      providerId: null,
      ts,
      revision: revisionRow.r + 1,
    });
    // معاملة المتجر تصبح savepoint داخل معاملتنا (تعشيش better-sqlite3) —
    // issues المراجع كما جاءت حرفياً؛ المحرك لا يخترع issues أبداً.
    reviewOut = recordCleanupReview(db, projectDir, artifactId, {
      decision: 'ACCEPTED',
      reviewer: input.reviewer,
      reason: input.reason ?? null,
      issues: input.issues ?? [],
    });
  });
  tx();
  if (reviewOut === undefined) {
    // مستحيل بعد tx() ناجحة — حارس صدق للنقل الضيق.
    throw new Error('COMPOSITION_ACCEPT_INCOMPLETE');
  }
  return { review: reviewOut, report, previousAcceptedArtifactId };
}

// ---- الصفوف الخام (أعمدة المخطط كما تُقرأ — بلا SELECT * إطلاقاً) ----

interface ArtifactRow {
  id: string;
  jobId: string;
  pageId: string;
  regionId: string | null;
  role: string;
  status: string;
  sha256: string;
  width: number;
  height: number;
  mime: string;
  inputHash: string;
  maskVersionId: string | null;
}

interface JobStatusRequestRow {
  status: string;
  request: string;
}

interface PageRow {
  originalPath: string;
  width: number;
  height: number;
  hash: string;
}

interface RegionRow {
  id: string;
  bbox: { x: number; y: number; w: number; h: number };
  polygon: number[][] | null;
  locked: number;
}

/** لقطة الإعادة (مرآة buildRequestSnapshot في textRemoval.ts:730-756). */
interface RequestSnapshot {
  bbox: { x: number; y: number; w: number; h: number } | null;
  polygon: number[][] | null;
  locked: boolean | null;
}

// ---- مرايا مسارات المتجر الخاصة (خاصة بوحدته — لا تُصدَّر؛ النسخ الحرفي
//      المعلَّق الإحالة هو القناة العائلية الشرعية الوحيدة) ----

/** مرآة CANDIDATES_DIR/candidatePath في cleanupStore.ts:131-143 حرفياً. */
const CANDIDATES_DIR = 'assets/cleanup/candidates';
function candidateRelPath(jobId: string, pageId: string): string {
  return `${CANDIDATES_DIR}/${jobId}/${pageId}.png`;
}

/** هل الحاوية كائن مصفوفات-لا (شكل قارئ اللقطات). */
function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** سطر سجل صاخب (مرآة loudLog في إخوة المحرك — التخطي لا يصمت أبداً). */
function loudLog(msg: string, data?: unknown): void {
  console.warn(`[composition] ${msg}`, data ?? '');
}

/** sha256 سداسي صغير (مرآة sha256Hex المتجرية). */
function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

// ---- المفك المتزامن (PNG → RgbaImage) — قانون 8/انحراف د3 ----

/** توقيع PNG الثماني (مرآة المعيار). */
const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

/** قراءة u32 كبير-النهاية بمجموع موجب دائماً (لا انقلاب إشارة). */
function readU32BE(b: Uint8Array, off: number): number {
  return b[off]! * 0x1000000 + b[off + 1]! * 0x10000 + b[off + 2]! * 0x100 + b[off + 3]!;
}

/** متنبئ Paeth (مرآة المعيار — الترتيب: a، ثم b، ثم c). */
function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * فك PNG متزامن: الحاوية (توقيع/قطع/طول) ثم inflateSync على IDAT ثم فك
 * المرشحات الخمسة (0..4) ثم توسيع الأنواع 0/2/3/6 بأعماق 1/2/4/8/16 إلى
 * RGBA (16-بت يُقتطع لبايته الأعلى — مرآة تحويل libvips 16→8) مع tRNS
 * (مفتاح رمادي/ملون وجدول لوح). CRC القطع لا يُتحقق منه (موثق): كل مسارات
 * هذا المحرك محرَّسة بـsha256 قبل الفك (البوابات 3/7) فالسلامة مضمونة
 * أعلى في السلسلة. Interlace (Adam7) مرفوض (قيد مفك هذا الطور — مدخلات
 * الخط كله غير مبلَّلة أصلاً). أي خلل يرمى PNG_DECODE:<سبب> والنداء
 * المصنِّف أعلى في السلسلة.
 *
 * PHASE 14 (د3 معلَنة): صُدِّرت حرفياً (كلمة export وحدها — صفر تعديل منطق)
 * لمحرك صورة العمل (workingImage.ts) الذي يعيد استعمال المفك المدقّق
 * المثبت ≡sharp بتّياً بدل نسخ 400 سطر — نفس مبرر zlib في الترويسة.
 */
export function decodePngSync(png: Uint8Array): RgbaImage {
  if (png.length < 8) throw new Error('PNG_DECODE:SHORT');
  for (let i = 0; i < 8; i++) {
    if (png[i] !== PNG_SIGNATURE[i]) throw new Error('PNG_DECODE:SIGNATURE');
  }
  let pos = 8;
  let sawIhdr = false;
  let sawIend = false;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette: Uint8Array | null = null;
  let trns: Uint8Array | null = null;
  const idatChunks: Uint8Array[] = [];
  while (pos + 8 <= png.length) {
    const length = readU32BE(png, pos);
    const type = String.fromCharCode(png[pos + 4]!, png[pos + 5]!, png[pos + 6]!, png[pos + 7]!);
    const dataStart = pos + 8;
    if (dataStart + length + 4 > png.length) throw new Error('PNG_DECODE:TRUNCATED');
    if (type === 'IHDR') {
      if (length < 13) throw new Error('PNG_DECODE:IHDR');
      width = readU32BE(png, dataStart);
      height = readU32BE(png, dataStart + 4);
      bitDepth = png[dataStart + 8]!;
      colorType = png[dataStart + 9]!;
      if (png[dataStart + 10]! !== 0 || png[dataStart + 11]! !== 0) {
        throw new Error('PNG_DECODE:IHDR_METHOD'); // compression/filter يجب صفراً (المعيار).
      }
      interlace = png[dataStart + 12]!;
      if (width === 0 || height === 0) throw new Error('PNG_DECODE:DIMS');
      sawIhdr = true;
    } else if (type === 'PLTE') {
      if (length === 0 || length % 3 !== 0) throw new Error('PNG_DECODE:PLTE');
      palette = png.subarray(dataStart, dataStart + length);
    } else if (type === 'tRNS') {
      trns = png.subarray(dataStart, dataStart + length);
    } else if (type === 'IDAT') {
      idatChunks.push(png.subarray(dataStart, dataStart + length));
    } else if (type === 'IEND') {
      sawIend = true;
    }
    // CRC (4 بايت) يُقفز دون تحقق (موثق أعلاه) — موضع الطول يشمله ضمناً.
    pos = dataStart + length + 4;
    if (sawIend) break;
  }
  if (!sawIhdr) throw new Error('PNG_DECODE:NO_IHDR');
  if (!sawIend) throw new Error('PNG_DECODE:NO_IEND');
  if (idatChunks.length === 0) throw new Error('PNG_DECODE:NO_IDAT');
  if (interlace !== 0) throw new Error('PNG_DECODE:INTERLACE');
  // تحقق تركيبات العمق/النوع (المعيار) — صاخب دائماً.
  if (colorType === 0) {
    if (bitDepth !== 1 && bitDepth !== 2 && bitDepth !== 4 && bitDepth !== 8 && bitDepth !== 16) {
      throw new Error('PNG_DECODE:DEPTH');
    }
  } else if (colorType === 2 || colorType === 6) {
    if (bitDepth !== 8 && bitDepth !== 16) throw new Error('PNG_DECODE:DEPTH');
  } else if (colorType === 3) {
    if (bitDepth !== 1 && bitDepth !== 2 && bitDepth !== 4 && bitDepth !== 8) {
      throw new Error('PNG_DECODE:DEPTH');
    }
    if (palette === null) throw new Error('PNG_DECODE:PLTE_MISSING');
  } else {
    throw new Error('PNG_DECODE:COLOR_TYPE');
  }
  const filterChannels = colorType === 6 ? 4 : colorType === 2 ? 3 : 1; // لوح/رمادي = قناة واحدة.
  const rowBytes = Math.ceil((width * filterChannels * bitDepth) / 8);
  const bpp = Math.max(1, (filterChannels * bitDepth) >> 3); // بايتات البكسل للمرشح (المعيار).
  // تجميع IDAT ثم فك الضغط — الطول المتوقع معروف مسبقاً (حراسة الحجم).
  let idatLen = 0;
  for (const c of idatChunks) idatLen += c.length;
  const idat = new Uint8Array(idatLen);
  let copyOff = 0;
  for (const c of idatChunks) {
    idat.set(c, copyOff);
    copyOff += c.length;
  }
  const expectedRaw = height * (1 + rowBytes);
  let raw: Uint8Array;
  try {
    raw = inflateSync(idat);
  } catch {
    throw new Error('PNG_DECODE:IDAT');
  }
  if (raw.length !== expectedRaw) throw new Error('PNG_DECODE:SIZE');
  // فك المرشحات — البكسلات الخام بترتيب المسح.
  const pixels = new Uint8Array(height * rowBytes);
  const stride = 1 + rowBytes;
  for (let y = 0; y < height; y++) {
    const f = raw[y * stride]!;
    const srcRow = y * stride + 1;
    const dstRow = y * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const cur = raw[srcRow + x]!;
      const left = x >= bpp ? pixels[dstRow + x - bpp]! : 0;
      const up = y > 0 ? pixels[dstRow - rowBytes + x]! : 0;
      const upLeft = y > 0 && x >= bpp ? pixels[dstRow - rowBytes + x - bpp]! : 0;
      let v: number;
      if (f === 0) v = cur;
      else if (f === 1) v = cur + left;
      else if (f === 2) v = cur + up;
      else if (f === 3) v = cur + ((left + up) >> 1); // floor((left+up)/2) — موجبة دائماً.
      else if (f === 4) v = cur + paethPredictor(left, up, upLeft);
      else throw new Error('PNG_DECODE:FILTER');
      pixels[dstRow + x] = v & 0xff;
    }
  }
  const data = expandScanlinesToRgba(pixels, width, height, rowBytes, bitDepth, colorType, palette, trns);
  return { width, height, data };
}

/** توسيع صفوف البكسل الخام إلى RGBA — أنواع 0/2/3/6 بأعماقها + مفاتيح tRNS. */
function expandScanlinesToRgba(
  pixels: Uint8Array,
  width: number,
  height: number,
  rowBytes: number,
  bitDepth: number,
  colorType: number,
  palette: Uint8Array | null,
  trns: Uint8Array | null,
): Uint8Array {
  const out = new Uint8Array(width * height * 4);
  const palLen = palette !== null ? palette.length / 3 : 0;
  // مفاتيح tRNS كقيم 16-بت كما كُتبت في القطعة (للأعماق الأصغر تكون البايتة
  // العليا صفراً فالمقارنة بالقيمة الكاملة صحيحة على كل الأعماق).
  const grayKey: number | null = trns !== null && trns.length >= 2 ? trns[0]! * 256 + trns[1]! : null;
  const rgbKey: [number, number, number] | null =
    trns !== null && trns.length >= 6
      ? [trns[0]! * 256 + trns[1]!, trns[2]! * 256 + trns[3]!, trns[4]! * 256 + trns[5]!]
      : null;
  for (let y = 0; y < height; y++) {
    const row = y * rowBytes;
    const oRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const o = oRow + x * 4;
      if (colorType === 6) {
        if (bitDepth === 8) {
          const p = row + x * 4;
          out[o] = pixels[p]!;
          out[o + 1] = pixels[p + 1]!;
          out[o + 2] = pixels[p + 2]!;
          out[o + 3] = pixels[p + 3]!;
        } else {
          const p = row + x * 8; // 16-بت: بايتة العليا لكل قناة (اقتطاع libvips).
          out[o] = pixels[p]!;
          out[o + 1] = pixels[p + 2]!;
          out[o + 2] = pixels[p + 4]!;
          out[o + 3] = pixels[p + 6]!;
        }
      } else if (colorType === 2) {
        let r: number; // بايت العليا — الناتج.
        let g: number;
        let b: number;
        let r16: number; // القيم الكاملة (16-بت) للمقارنة بمفتاح tRNS.
        let g16: number;
        let b16: number;
        if (bitDepth === 8) {
          const p = row + x * 3;
          r = pixels[p]!;
          g = pixels[p + 1]!;
          b = pixels[p + 2]!;
          r16 = r;
          g16 = g;
          b16 = b;
        } else {
          const p = row + x * 6;
          r = pixels[p]!;
          g = pixels[p + 2]!;
          b = pixels[p + 4]!;
          r16 = pixels[p]! * 256 + pixels[p + 1]!;
          g16 = pixels[p + 2]! * 256 + pixels[p + 3]!;
          b16 = pixels[p + 4]! * 256 + pixels[p + 5]!;
        }
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] =
          rgbKey !== null && r16 === rgbKey[0] && g16 === rgbKey[1] && b16 === rgbKey[2] ? 0 : 255;
      } else if (colorType === 0) {
        // رمادي: القيم دون البايت تُمدَّد إلى 8-بت بمعامل 255/(2^d−1)
        // (مرآة توسيع libvips: 1-بت ⇒ 0/255، 2-بت ⇒ مضاعفات 85، 4-بت ⇒ 17) —
        // بدونه يتفاوت الأساس الفرعي-العمق مع مرشحات sharp الثمانية فيُحسب
        // كل أبيض فرقاً وهمياً؛ المقارنة بمفتاح tRNS تبقى على القيمة الخام.
        let v: number; // القيمة الخام (بايت العليا عند 16-بت).
        let v16: number; // القيمة الكاملة للمقارنة بمفتاح tRNS.
        let out8: number; // بايت الناتج الثماني.
        if (bitDepth === 16) {
          const p = row + x * 2;
          v = pixels[p]!;
          v16 = pixels[p]! * 256 + pixels[p + 1]!;
          out8 = v;
        } else if (bitDepth === 8) {
          v = pixels[row + x]!;
          v16 = v;
          out8 = v;
        } else {
          const bitOff = x * bitDepth;
          const shift = 8 - bitDepth - (bitOff & 7);
          v = (pixels[row + (bitOff >> 3)]! >> shift) & ((1 << bitDepth) - 1);
          v16 = v;
          out8 = bitDepth === 1 ? v * 255 : bitDepth === 2 ? v * 85 : v * 17;
        }
        out[o] = out8;
        out[o + 1] = out8;
        out[o + 2] = out8;
        out[o + 3] = grayKey !== null && v16 === grayKey ? 0 : 255;
      } else {
        // colorType === 3 — لوح.
        let idx: number;
        if (bitDepth === 8) {
          idx = pixels[row + x]!;
        } else {
          const bitOff = x * bitDepth;
          const shift = 8 - bitDepth - (bitOff & 7);
          idx = (pixels[row + (bitOff >> 3)]! >> shift) & ((1 << bitDepth) - 1);
        }
        if (palette === null || idx >= palLen) throw new Error('PNG_DECODE:PLTE_RANGE');
        const p = idx * 3;
        out[o] = palette[p]!;
        out[o + 1] = palette[p + 1]!;
        out[o + 2] = palette[p + 2]!;
        out[o + 3] = trns !== null && idx < trns.length ? trns[idx]! : 255;
      }
    }
  }
  return out;
}

// ---- قارئات الصفوف والتطبيعات ----

function readArtifactRow(db: Database.Database, artifactId: string): ArtifactRow | null {
  const r = db
    .prepare(
      `SELECT id, job_id, page_id, region_id, role, status, sha256, width, height, mime,
              input_hash, mask_version_id
       FROM cleanup_artifacts WHERE id = ?`,
    )
    .get(artifactId) as
    | {
      id: string; job_id: string; page_id: string; region_id: string | null; role: string;
      status: string; sha256: string; width: number; height: number; mime: string;
      input_hash: string; mask_version_id: string | null;
    }
    | undefined;
  if (r === undefined) return null;
  return {
    id: r.id,
    jobId: r.job_id,
    pageId: r.page_id,
    regionId: r.region_id,
    role: r.role,
    status: r.status,
    sha256: r.sha256,
    width: r.width,
    height: r.height,
    mime: r.mime,
    inputHash: r.input_hash,
    maskVersionId: r.mask_version_id,
  };
}

function readJobStatusRequest(db: Database.Database, jobId: string): JobStatusRequestRow | null {
  const r = db
    .prepare(`SELECT status, request FROM cleanup_jobs WHERE id = ?`)
    .get(jobId) as { status: string; request: string } | undefined;
  return r ?? null;
}

function readPageRow(db: Database.Database, pageId: string): PageRow | null {
  const r = db
    .prepare(`SELECT original_path, width, height, hash FROM pages WHERE id = ?`)
    .get(pageId) as { original_path: string; width: number; height: number; hash: string } | undefined;
  if (r === undefined) return null;
  return { originalPath: r.original_path, width: r.width, height: r.height, hash: r.hash };
}

/** فك هندسة صف منطقة (bbox إلزامي + polygon اختياري) — مرآة readRegionRow في P10:570-614. */
function parseRegionGeometry(
  rawBbox: string,
  rawPolygon: string | null,
): { bbox: { x: number; y: number; w: number; h: number }; polygon: number[][] | null } | null {
  let bbox: unknown;
  let polygon: unknown = null;
  try {
    bbox = JSON.parse(rawBbox);
    if (rawPolygon !== null) polygon = JSON.parse(rawPolygon);
  } catch {
    return null;
  }
  if (
    !isPlainObject(bbox)
    || typeof bbox.x !== 'number' || !Number.isFinite(bbox.x)
    || typeof bbox.y !== 'number' || !Number.isFinite(bbox.y)
    || typeof bbox.w !== 'number' || !Number.isFinite(bbox.w)
    || typeof bbox.h !== 'number' || !Number.isFinite(bbox.h)
  ) {
    return null;
  }
  let poly: number[][] | null = null;
  if (polygon !== null) {
    if (!Array.isArray(polygon)) return null;
    poly = [];
    for (const v of polygon) {
      if (!Array.isArray(v) || v.length < 2) return null;
      const x = v[0];
      const y = v[1];
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
        return null;
      }
      poly.push([x, y]);
    }
  }
  return { bbox: { x: bbox.x, y: bbox.y, w: bbox.w, h: bbox.h }, polygon: poly };
}

function readRegionRow(db: Database.Database, regionId: string): RegionRow | null {
  const r = db
    .prepare(`SELECT id, bbox, polygon, locked FROM regions WHERE id = ?`)
    .get(regionId) as { id: string; bbox: string; polygon: string | null; locked: number } | undefined;
  if (r === undefined) return null;
  const geo = parseRegionGeometry(r.bbox, r.polygon);
  if (geo === null) return null;
  return { id: r.id, bbox: geo.bbox, polygon: geo.polygon, locked: r.locked };
}

/**
 * لقطة الإعادة من cleanup_jobs.request (JSON.parse) — الشكل كما كتبه
 * buildRequestSnapshot في المحركات الثلاث (textRemoval.ts:730-756): bbox
 * خام كما كُتب (يُقرَّب عند الاستهلاك)، polygon مقرَّب رؤوساً عند الكتابة،
 * locked منطقي أو معدوم. حقول zone/regionId/regionType إعلامية لا تدخل
 * بوابات هذا المحرك (موثق). أي سوء شكل ⇒ null (لقطة غير قابلة للإعادة).
 */
export function parseRequestSnapshot(rawRequest: string): RequestSnapshot | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawRequest);
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  const bbox: unknown = parsed.bbox;
  let bboxOut: { x: number; y: number; w: number; h: number } | null = null;
  if (bbox !== null && bbox !== undefined) {
    if (
      !isPlainObject(bbox)
      || typeof bbox.x !== 'number' || !Number.isFinite(bbox.x)
      || typeof bbox.y !== 'number' || !Number.isFinite(bbox.y)
      || typeof bbox.w !== 'number' || !Number.isFinite(bbox.w)
      || typeof bbox.h !== 'number' || !Number.isFinite(bbox.h)
    ) {
      return null;
    }
    bboxOut = { x: bbox.x, y: bbox.y, w: bbox.w, h: bbox.h };
  }
  const polygon: unknown = parsed.polygon;
  let polyOut: number[][] | null = null;
  if (polygon !== null && polygon !== undefined) {
    if (!Array.isArray(polygon)) return null;
    polyOut = [];
    for (const v of polygon) {
      if (!Array.isArray(v) || v.length < 2) return null;
      const x = v[0];
      const y = v[1];
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
        return null;
      }
      polyOut.push([x, y]);
    }
  }
  const locked: unknown = parsed.locked;
  if (locked !== undefined && locked !== null && typeof locked !== 'boolean') return null;
  return { bbox: bboxOut, polygon: polyOut, locked: locked === undefined ? null : locked };
}

/** تطبيع صندوق: Math.round لكل حقل — نفس قانون بوابة 9 (تحكيم التطبيع المتماثل). */
export function canonicalBox(b: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) };
}

/** تطبيع مضلع: Math.round لكل رأس — مرآة buildRequestSnapshot عند الكتابة. */
export function roundedPolygon(poly: number[][] | null): number[][] | null {
  return poly === null ? null : poly.map((p) => [Math.round(p[0]!), Math.round(p[1]!)]);
}

/** مساواة مضلعين قيمية (مرآة samePolygon في P10/P11/P12): معدوم ⇔ معدوم حصراً. */
export function samePolygonValues(a: number[][] | null, b: number[][] | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const va = a[i]!;
    const vb = b[i]!;
    if (va[0] !== vb[0] || va[1] !== vb[1]) return false;
  }
  return true;
}

/** مساواة صندوقين قيمية (أربعة حقول). */
export function sameBoxValues(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

// ---- أقنعة الحماية الحية (مرآة loadProtectMasks في إخوة المحرك — بلا extraIds) ----

/** أصل النسخة النشطة (بمعرف صف النسخة) — مرآة loadActiveVersionAsset (أعمدة مطلوبة فقط). */
function loadActiveVersionAssetPath(db: Database.Database, versionId: string): string | null {
  const r = db
    .prepare(
      `SELECT a.file_path AS file_path FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id
       WHERE v.id = ?`,
    )
    .get(versionId) as { file_path: string } | undefined;
  return r !== undefined ? r.file_path : null;
}

/**
 * اتحاد أقنعة الحماية الحية: كل مستند kind='protect' لهذه الصفحة (ترتيب حتمي
 * created_at ASC, id ASC) بنسخته النشطة — فك متزامن ثم ثنينة alpha≥128
 * (COMPOSITION_BOUNDS.maskAlphaThreshold — قانون P07/A1-1). كل فشل فردي
 * (مستند/نسخة/أصل/قراءة/فك/أبعاد) تخطٍّ بسطر صاخب لا رمي — مرآة إخوة
 * المحرك حرفياً: «الحماية السيئة لا توقف التنظيف». الناتج تراكب w*h
 * (1 داخل الحماية) أو null عند صفر مستندات محمَّلة.
 */
function loadProtectUnion(
  db: Database.Database,
  projectDir: string,
  pageId: string,
  width: number,
  height: number,
): Uint8Array | null {
  const rows = db
    .prepare(
      `SELECT id FROM mask_documents WHERE page_id = ? AND kind = 'protect' ORDER BY created_at ASC, id ASC`,
    )
    .all(pageId) as Array<{ id: string }>;
  const union = new Uint8Array(width * height);
  let loaded = 0;
  for (const row of rows) {
    const id = row.id;
    const state = getMaskDocumentState(db, id);
    if (state === null) {
      loudLog('protect document not found — skipped', { documentId: id });
      continue;
    }
    if (state.activeVersionId === null) {
      loudLog('protect document has no active version — skipped', { documentId: id });
      continue;
    }
    const filePath = loadActiveVersionAssetPath(db, state.activeVersionId);
    if (filePath === null) {
      loudLog('protect version asset missing — skipped', { documentId: id });
      continue;
    }
    let raw: Uint8Array;
    try {
      raw = new Uint8Array(readFileSync(join(projectDir, filePath)));
    } catch {
      loudLog('protect asset unreadable — skipped', { documentId: id, file: filePath });
      continue;
    }
    let decoded: RgbaImage;
    try {
      decoded = decodePngSync(raw);
    } catch {
      loudLog('protect asset not decodable — skipped', { documentId: id, file: filePath });
      continue;
    }
    if (decoded.width !== width || decoded.height !== height) {
      loudLog('protect document dims mismatch — skipped', {
        documentId: id,
        dims: `${decoded.width}x${decoded.height}`,
        expected: `${width}x${height}`,
      });
      continue;
    }
    // ثنينة alpha≥128 — قناة alpha حصراً (نمط maskFromPng).
    for (let i = 0; i < width * height; i++) {
      if (decoded.data[i * 4 + 3]! >= COMPOSITION_BOUNDS.maskAlphaThreshold) union[i] = 1;
    }
    loaded++;
  }
  return loaded > 0 ? union : null;
}

// ---- قلب التحقق: البوابات 1..16 بالترتيب الملزم (أول اشتعال يفوز) ----

/** رفض جاهز (داخلي — يتحول إلى رمي في runCompositionAccept). */
function refuse(code: CompositionRefusalCode, detail: string): CompositionVerification {
  return { ok: false, code, detail };
}

/**
 * verifyInternal — البوابات كاملة، قراءة فقط، صفر كتابة. الترتيب حرفياً:
 *  (1) صف المصنوع ⇒ ARTIFACT_NOT_FOUND.
 *  (2) حالة المهمة ≠ REVIEW_REQUIRED ⇒ JOB_NOT_IN_REVIEW (لا قبول تلقائي —
 *      قانون 3 في الترويسة).
 *  (3) بايتات المرشح من candidates/<jobId>/<pageId>.png (المسار الذي ينسخ
 *      منه المتجر حرفياً — ليس file_path)؛ sha256 ≠ المسجل ⇒ CANDIDATE_TAMPERED
 *      (قراءة فاشلة = غير سليم بامتياز).
 *  (4) فك المرشح ⇒ COMPOSITION_DECODE_FAILED.
 *  (5) mime ≠ image/png ⇒ COMPOSITION_FORMAT_INVALID.
 *  (6) الأبعاد الثلاثية (مفكوك/مصنوع/صفحة) ⇒ COMPOSITION_DIMS_MISMATCH —
 *      لا تصغير أبداً (S5-008).
 *  (7) مرساة الصفحة (isAbsolute/isPathInside + sha256 = pages.hash) ⇒
 *      ANCHOR_STALE (عقيدة R-ANCHOR حرفياً).
 *  (8) input_hash ≠ pages.hash ⇒ INPUT_EVOLVED (بصمة الصفحة = عمود pages.hash).
 *  (9) المنطقة (عند regionId): صف مفقود ⇒ REGION_NOT_FOUND؛ الهندسة الحية
 *      (تطبيع Math.round للجانبين — الحي واللقطة) ≠ لقطة الإعادة ⇒
 *      REGION_CHANGED_AT_ACCEPT؛ locked الحي ⇒ REGION_LOCKED.
 * (10) القناع (عند maskVersionId): نسخة/أصل مفقود أو غير قابل للفك ⇒
 *      MASK_VERSION_NOT_FOUND (وجود فقط — لا يُشترط أن تكون الحالية)؛
 *      أبعاد النسخة ≠ الصفحة ⇒ MASK_DIMS_MISMATCH (القياس على المفكوك).
 * (11) النطاق = اتحاد (13-4): مضلع اللقطة (لا صف المنطقة إن غابت) ∪
 *      مستطيل bbox اللقطة (Math.round) ∪ قناع النسخة الثنائي.
 * (12) فك الأساس (ملف الصفحة) ⇒ COMPOSITION_DECODE_FAILED:<pageId> (د3)؛
 *      الفروق ∩ اتحاد الحماية ≠ ∅ ⇒ PROTECTED_TOUCHED (رفض صارم بلا override).
 * (13) الفروق ∩ هندسة المناطق الأخرى المقفلة (id ASC — د4) ≠ ∅ ⇒
 *      NEIGHBOR_LOCKED (أول جار متداخل بالترتيب).
 * (14) outsidePx > 0 ⇒ COMPOSITION_OUT_OF_SCOPE (بتّية 4 قنوات؛ guardPx=0).
 * (15) compositeBand ≡ candidate بتّياً وإلا COMPOSITE_IDENTITY_BROKEN
 *      (backstop دفاعي — غير متوقع الوصول).
 * (16) affectedPx = 0 (مرشح مطابق تماماً): مسموح ومسجَّل — لا رفض.
 */
function verifyInternal(
  db: Database.Database,
  projectDir: string,
  artifactId: string,
): CompositionVerification {
  // ---- (1) صف المصنوع ----
  const artifact = readArtifactRow(db, artifactId);
  if (artifact === null) return refuse('ARTIFACT_NOT_FOUND', artifactId);

  // ---- (2) حالة المهمة ≠ REVIEW_REQUIRED (لا قبول تلقائي) ----
  const job = readJobStatusRequest(db, artifact.jobId);
  if (job === null) {
    // صف غير موجود ليس في REVIEW_REQUIRED بامتياز — حارس صدق دفاعي (موثق).
    return refuse('JOB_NOT_IN_REVIEW', `${artifact.jobId}:MISSING`);
  }
  const jobStatus = String(job.status).toUpperCase();
  if (jobStatus !== 'REVIEW_REQUIRED') {
    return refuse('JOB_NOT_IN_REVIEW', `${artifact.jobId}:${job.status}`);
  }

  // ---- (3) بايتات المرشح من مسار النسخ الحرفي (لا file_path) + البصمة ----
  const candidatePath = candidateRelPath(artifact.jobId, artifact.pageId);
  let candidateBytes: Uint8Array;
  try {
    candidateBytes = new Uint8Array(readFileSync(join(projectDir, candidatePath)));
  } catch {
    // قراءة فاشلة = غير سليم بامتياز (مدوَّس أو مفقود — لا فرق في الحراسة).
    return refuse('CANDIDATE_TAMPERED', artifact.id);
  }
  if (sha256Hex(candidateBytes) !== artifact.sha256.toLowerCase()) {
    return refuse('CANDIDATE_TAMPERED', artifact.id);
  }

  // ---- (4) فك المرشح ----
  let candidate: RgbaImage;
  try {
    candidate = decodePngSync(candidateBytes);
  } catch {
    return refuse('COMPOSITION_DECODE_FAILED', artifact.id);
  }

  // ---- (5) الصيغة ----
  if (artifact.mime !== 'image/png') {
    return refuse('COMPOSITION_FORMAT_INVALID', artifact.mime);
  }

  // ---- (6) الأبعاد الثلاثية — لا تصغير أبداً ----
  // الصفحة تُقرأ هنا (مرساة الأبعاد) — غيابها مرساة متقادمة (حارس دفاعي).
  const page = readPageRow(db, artifact.pageId);
  if (page === null) {
    return refuse('ANCHOR_STALE', artifact.pageId);
  }
  if (candidate.width !== artifact.width || candidate.height !== artifact.height) {
    return refuse(
      'COMPOSITION_DIMS_MISMATCH',
      `${candidate.width}x${candidate.height}vs${artifact.width}x${artifact.height}`,
    );
  }
  if (artifact.width !== page.width || artifact.height !== page.height) {
    return refuse(
      'COMPOSITION_DIMS_MISMATCH',
      `${artifact.width}x${artifact.height}vs${page.width}x${page.height}`,
    );
  }

  // ---- (7) مرساة الصفحة (R-ANCHOR: احتواء ثم بايتات ثم بصمة — لا فك هنا) ----
  const resolvedOriginal = isAbsolute(page.originalPath)
    ? page.originalPath
    : join(projectDir, page.originalPath);
  if (!isPathInside(projectDir, resolvedOriginal)) {
    return refuse('ANCHOR_STALE', artifact.pageId);
  }
  let anchorBytes: Uint8Array;
  try {
    anchorBytes = new Uint8Array(readFileSync(resolvedOriginal));
  } catch {
    return refuse('ANCHOR_STALE', artifact.pageId);
  }
  if (sha256Hex(anchorBytes) !== page.hash.toLowerCase()) {
    return refuse('ANCHOR_STALE', artifact.pageId);
  }

  // ---- (8) بصمة الدخل = عمود pages.hash حرفياً (تحكيم 13-5/N05) ----
  if (artifact.inputHash !== page.hash) {
    return refuse('INPUT_EVOLVED', artifact.pageId);
  }

  // ---- (9) المنطقة الهدف (عند regionId غير معدوم) ----
  if (artifact.regionId !== null) {
    const live = readRegionRow(db, artifact.regionId);
    if (live === null) {
      return refuse('REGION_NOT_FOUND', artifact.regionId);
    }
    const snap = parseRequestSnapshot(job.request);
    // لقطة غير قابلة للإعادة = لا يمكن إثبات الثبات = غير مطابقة بامتياز.
    if (snap === null) {
      return refuse('REGION_CHANGED_AT_ACCEPT', artifact.regionId);
    }
    // تطبيع متماثل للجانبين: الحي واللقطة بنفس قانون Math.round (لقطة P10-12
    // كتبت المضلع مقرَّباً وbbox خاماً فتُقرَّب هنا أيضاً) — المنطقة الساكنة
    // تجتاز دائماً، والتغيير الفعلي (≥ عتبة التقريب) يشتعل.
    const liveBox = canonicalBox(live.bbox);
    const snapBox = snap.bbox !== null ? canonicalBox(snap.bbox) : null;
    const livePoly = roundedPolygon(live.polygon);
    const snapPoly = roundedPolygon(snap.polygon);
    const liveLocked = live.locked === 1;
    const boxEqual = snapBox !== null && sameBoxValues(liveBox, snapBox);
    const polyEqual = samePolygonValues(livePoly, snapPoly);
    const lockEqual = snap.locked === liveLocked;
    if (!boxEqual || !polyEqual || !lockEqual) {
      return refuse('REGION_CHANGED_AT_ACCEPT', artifact.regionId);
    }
    if (liveLocked) {
      return refuse('REGION_LOCKED', artifact.regionId);
    }
  }

  // ---- (10) قناع نسخة المصنوع (عند maskVersionId غير معدوم — وجود فقط) ----
  let maskRgba: RgbaImage | null = null;
  if (artifact.maskVersionId !== null) {
    const versionRow = db
      .prepare(
        `SELECT a.file_path AS file_path FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id
         WHERE v.id = ?`,
      )
      .get(artifact.maskVersionId) as { file_path: string } | undefined;
    if (versionRow === undefined) {
      return refuse('MASK_VERSION_NOT_FOUND', artifact.maskVersionId);
    }
    let maskBytes: Uint8Array;
    try {
      maskBytes = new Uint8Array(readFileSync(join(projectDir, versionRow.file_path)));
    } catch {
      return refuse('MASK_VERSION_NOT_FOUND', artifact.maskVersionId);
    }
    let decodedMask: RgbaImage;
    try {
      decodedMask = decodePngSync(maskBytes);
    } catch {
      return refuse('MASK_VERSION_NOT_FOUND', artifact.maskVersionId);
    }
    if (decodedMask.width !== page.width || decodedMask.height !== page.height) {
      return refuse(
        'MASK_DIMS_MISMATCH',
        `${decodedMask.width}x${decodedMask.height}vs${page.width}x${page.height}`,
      );
    }
    maskRgba = decodedMask;
  }

  // ---- (11) نطاق الاتحاد (13-4) من لقطة الإعادة (لا صف المنطقة إن غابت) ----
  const snapForBand = parseRequestSnapshot(job.request);
  const bandPolygon = snapForBand !== null ? snapForBand.polygon : null;
  const bandBBoxRect =
    snapForBand !== null && snapForBand.bbox !== null ? canonicalBox(snapForBand.bbox) : null;
  const band = buildCompositionBand(page.width, page.height, {
    polygon: bandPolygon,
    bboxRect: bandBBoxRect,
    maskRgba,
  });

  // ---- (12) فك الأساس + خريطة الفروق + حماية ----
  let base: RgbaImage;
  try {
    base = decodePngSync(anchorBytes);
  } catch {
    // د3: قيد الطور (أصل PNG — ترويسات P10/P11/P12)؛ غير القابل للفك يُرفض
    // بإعادة استعمال كود البوابة 4 بتفصيل pageId (الاتحاد المغلق يمنع كوداً مستقلاً).
    return refuse('COMPOSITION_DECODE_FAILED', artifact.pageId);
  }
  // حارس دفاعي لا يُبلغ (بعد بوابة 6 الأبعاد الثلاثية متطابقة بنيوياً).
  if (base.width !== candidate.width || base.height !== candidate.height) {
    return refuse(
      'COMPOSITION_DIMS_MISMATCH',
      `${base.width}x${base.height}vs${candidate.width}x${candidate.height}`,
    );
  }
  // خريطة الفروق البتّية (4 قنوات شاملة alpha) — نفس قانون computeCompositionDiff
  // (المصدر النقي لمقاييس التقرير؛ هذه الخريطة تقود بوابات الرفض هنا).
  const n = page.width * page.height;
  const changed = new Uint8Array(n);
  const bd = base.data;
  const cd = candidate.data;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (
      bd[o] !== cd[o]
      || bd[o + 1] !== cd[o + 1]
      || bd[o + 2] !== cd[o + 2]
      || bd[o + 3] !== cd[o + 3]
    ) {
      changed[i] = 1;
    }
  }
  // اتحاد الحماية الحية — رفض صارم بلا override (تحصين مقصود).
  const protectUnion = loadProtectUnion(db, projectDir, artifact.pageId, page.width, page.height);
  let protectOverlapPx = 0;
  if (protectUnion !== null) {
    for (let i = 0; i < n; i++) {
      if (changed[i] !== 0 && protectUnion[i] !== 0) protectOverlapPx++;
    }
  }
  if (protectOverlapPx > 0) {
    return refuse('PROTECTED_TOUCHED', String(protectOverlapPx));
  }

  // ---- (13) الجيران المقفلون (مناطق أخرى، locked=1، id ASC — د4) ----
  const neighborRows = db
    .prepare(`SELECT id, bbox, polygon FROM regions WHERE page_id = ? AND locked = 1 ORDER BY id ASC`)
    .all(artifact.pageId) as Array<{ id: string; bbox: string; polygon: string | null }>;
  const neighborMasks: Array<{ regionId: string; mask: Uint8Array }> = [];
  let neighborRefusal: { regionId: string; px: number } | null = null;
  for (const row of neighborRows) {
    if (row.id === artifact.regionId) continue; // «غير الهدف» حرفياً.
    const geo = parseRegionGeometry(row.bbox, row.polygon);
    if (geo === null) {
      // هندسة غير قابلة للقراءة: لا يمكن فحص تداخلها — سطر صاخب لا رفض
      // (فساد بيانات لا يوقف القبول؛ بقية الحرّاس تعمل).
      loudLog('locked neighbor geometry unreadable — skipped', { regionId: row.id });
      continue;
    }
    const nbBand = buildCompositionBand(page.width, page.height, {
      polygon: roundedPolygon(geo.polygon),
      bboxRect: canonicalBox(geo.bbox),
      maskRgba: null,
    });
    let px = 0;
    for (let i = 0; i < n; i++) {
      if (changed[i] !== 0 && nbBand[i] !== 0) px++;
    }
    neighborMasks.push({ regionId: row.id, mask: nbBand });
    if (px > 0 && neighborRefusal === null) {
      neighborRefusal = { regionId: row.id, px }; // أول جار متداخل بالترتيب الحتمي.
    }
  }
  if (neighborRefusal !== null) {
    return refuse('NEIGHBOR_LOCKED', `${neighborRefusal.regionId}:${neighborRefusal.px}`);
  }

  // ---- المقاييس النقية (تقرير القبول) — الفروق مع أقنعة الجيران ----
  const metrics = computeCompositionDiff(base, candidate, band, page.width, page.height, neighborMasks);

  // ---- (14) الخروج من النطاق ----
  if (metrics.outsidePx > 0) {
    return refuse('COMPOSITION_OUT_OF_SCOPE', String(metrics.outsidePx));
  }

  // ---- (15) هوية الدمج (backstop دفاعي) ----
  const merged = compositeBand(base, candidate, band, page.width, page.height);
  const md = merged.data;
  for (let i = 0; i < n * 4; i++) {
    if (md[i] !== cd[i]) {
      return refuse('COMPOSITE_IDENTITY_BROKEN', String(Math.floor(i / 4)));
    }
  }

  // ---- (16) مرشح مطابق تماماً: مسموح ومسجَّل — لا رفض. التقرير خالٍ من
  //      الطوابع (قانون 7)؛ protectOverlapPx يملؤه المحرك (قياس البوابة 12).
  const report: CompositionReport = {
    engineVersion: COMPOSITION_ENGINE_VERSION,
    artifactId: artifact.id,
    jobId: artifact.jobId,
    pageId: artifact.pageId,
    regionId: artifact.regionId,
    bandPx: metrics.bandPx,
    affectedPx: metrics.affectedPx,
    outsidePx: metrics.outsidePx,
    maxChannelErr: metrics.maxChannelErr,
    changedBbox: metrics.changedBbox,
    protectOverlapPx,
    neighborOverlap: metrics.neighborOverlap,
    identityProven: true,
  };
  return { ok: true, report };
}
