// WorkingImageEngine — STAGE 05 · PHASE 14 · FR-T5-005 (S5-005: استمرارية المشتقات)
// ============================================================================
// محرك بناء صورة العمل المحروس: يقرأ الأصل المرسّى (pages.original_path بعد
// احتواء isPathInside) والمقبولات الحيّة (**الطور 18 · تحكيم 18-1/18-2:
// الدوران clean وrepair معاً — نداءان على getLiveAcceptedArtifacts وترتيب
// رتبة-الدور-ثم-الزمن**؛ أدوار mask/diff تبقى مرفوضة ARTIFACT_ROLE_UNSUPPORTED)،
// يبني نطاق كل مصنوع من لقطة إرسال مهمته (نفس قانون اتحاد النطاق في محرك
// التركيب 13-4: مضلع اللقطة ∪ bbox اللقطة ∪ قناع نسخة المصنوع الثنائي)،
// يمزج بتّياً عبر workingImageCompose (المرجع الرياضي النقي)، ويختم النتيجة
// في working_images عبر upsertWorkingImage.
//
// علاقة الإطفاء: هذا المحرك هو الوريث الصريح لكتابة work/clean القديمة في
// مرحلة cleanup بالأنبوب (runtime.ts) — الكتابة القديمة أُطفئت برمي مبكر
// (PL3-085 المقلوب: لا كلفة سحاب قبل اكتمال شرط الكتابة) وصورة العمل تُبنى
// حصراً من مقبولات مراجَعة صريحة عبر هذا المحرك. التصدير القديم (ipc.ts)
// بقي يقرأ work/clean إن وُجد (توافقية رجعية قراءة-فقط) — إعادة بناء التصدير
// على صورة العمل موثّحة كتسليم مستقل للطور 16+ (سابقة S5-008 residue).
//
// القوانين الملزمة (نمط عائلة composition.ts المجمد):
//  (1) الواجهة العمومية متزامنة: buildWorkingImage(db, projectDir, pageId)
//      تُعيد WorkingImageOutcome — وكيل آخر يبني مولّداً ضد هذا التوقيع.
//  (2) الرفض = صفر كتابة: كل رفض Error('CODE:<detail>') مصنَّف من اتحاد
//      WorkingImageRefusalCode التسعة — لا صف working_images، لا ملف، لا
//      أثر. الفشل لا يترك حطاماً أبداً.
//  (3) الحتمية: نفس (الأصل، المقبولات الحيّة، إصدار المحرك) ⇒ نفس البايتات
//      حرفياً — المفك والمرجع النقي كلاهما حتمي؛ created_at/updated_at
//      وحدهما ساعة (ختم لا يدخل البايتات).
//  (4) الأصل لا يُمسّ أبداً (NFR-T5-001): يُقرأ ويُفك فقط؛ الكتابة الوحيدة
//      على القرص هي assets/working/<pageId>/v<N>.png (كتابة واحدة tmp+rename).
//  (5) عزل المحرك: لا استيراد من المحركات الثلاث ولا من محرك التركيب —
//      المفك المتزامن يُستورد من composition.ts (تصدير-فقط — انحراف معلَن
//      د-إ1: إعادة استعمال المفك المدقّق المثبت ≡sharp بتّياً أفضل من نسخه؛
//      صفر تعديل على منطق composition نفسه).
//  (6) بوابة الأدوار (تحكيم 18-1): دور المصنوع خارج اتحاد المزج
//      {clean, repair} ⇒ ARTIFACT_ROLE_UNSUPPORTED — أدوار mask/diff بلا
//      منتج في الشجرة كلها وتبقى مرفوضة (لا فتح تخميني).
//  (7) لا بناء من العدم: صفحة بلا مقبولات حيّة ⇒ صورة العمل = الأصل حرفياً
//      (مررَّر بلا كتابة ملف — لا ملف للأصل النقي؛ الصف يُكتب فقط عند مزج
//      فعلي). هذا ليس رفضاً: النتيجة ok مع merged=0 وfilePath فارغ الدلالة.
//  (8) أبعاد ثلاثية: مفكوك المصنوع = المسجل = الصفحة — لا تصغير أبداً
//      (S5-008)، بصمة بايتات المصنوع = المسجلة (تدويس = رفض WORKING_SHA_MISMATCH).
//  (9) ترتيب المزج حتمي (تحكيم 18-2): رتبة الدور أولاً (clean قبل repair —
//      WORKING_IMAGE_MERGE_ROLES بترتيبه) ثم created_at ASC, id ASC داخل
//      الدور (ترتيب getLiveAcceptedArtifacts) — «آخر مقبول يفوز» داخل الدور
//      (J8b الموروث موثّقاً)، وrepair يغلب clean في تقاطع النطاقات (الإصلاح
//      فوق التنظيف — مسوّغ 18-2 الدلالي). حدّ maxLiveArtifacts على المجموع.
//
// الانحرافات المعلنة (غير المعلن يفسد الطور):
//  (د1) التراجع الرشيق عند فشل قراءة/فك الأصل: بدل رفض الصفحة كلياً نرمي
//       ANCHOR_STALE-النمط؟ لا — الأصل هنا ليس مرساة قبول بل قاع مزج؛ رفض
//       صريح WORKING_DECODE_FAILED:<pageId> (الأصل غير المفكوك لا يُمزج فوقه
//       شيء أبداً — سلوك صامت خاطئ أسوأ من رفض صاخب).
//  (د2) الرفض الصريح عند بلا مقبولات حيّة: النتيجة ok (الأصل النقي) لا رفض —
//       الصفحة النظيفة صورتها = أصلها؛ الكتابة تُتجنب (لا ملف للأصل).
//  (د3) استيراد decodePngSync من composition.ts: تصدير-فقط أُضيف في هذا
//       الطور (سطر export واحد — صفر تعديل منطق)؛ البديل نسخ 400 سطر مفك
//       مدقّق ومثبت ≡sharp = مخاطرة بلا مكسب. موثّح هنا وفي ترويسة العقد.
// ============================================================================

import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { isPathInside } from '../security/containment';
import { decodePngSync } from './composition';
import type { RgbaImage } from '../../../shared/cleaning/composition';
import {
  WORKING_IMAGE_BOUNDS,
  WORKING_IMAGE_ENGINE_VERSION,
  WORKING_IMAGE_MERGE_ROLES,
  workingImageCompose,
} from '../../../shared/cleaning/workingImage';
import type {
  LiveArtifactRef,
  WorkingImageOutcome,
  WorkingImageRefusalCode,
  WorkingImageResult,
} from '../../../shared/cleaning/workingImage';
import {
  buildCompositionBand,
} from '../../../shared/cleaning/composition';
import { getLiveAcceptedArtifacts, upsertWorkingImage } from './cleanupStore';
import type { LiveAcceptedArtifactRow } from './cleanupStore';

// ---- الصفوف الخام (أعمدة المخطط كما تُقرأ — بلا SELECT * إطلاقاً) ----

interface PageAnchorRow {
  original_path: string;
  width: number;
  height: number;
  hash: string;
}

interface JobRequestRow {
  request: string;
}

// ---- مرايا خاصة (خاصة بوحدته — لا تُصدَّر) ----

/** مرآة sha256Hex العائلية. */
function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function refuse(code: WorkingImageRefusalCode, detail: string): WorkingImageOutcome {
  return { ok: false, refusal: { code, detail } };
}

/** هل الحاوية كائن مصفوفات-لا (شكل قارئ اللقطات — مرآة composition.ts). */
function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** لقطة الإعادة من cleanup_jobs.request — مرآة parseRequestSnapshot (composition.ts:670). */
interface RequestSnapshot {
  bbox: { x: number; y: number; w: number; h: number } | null;
  polygon: number[][] | null;
}

function parseRequestSnapshot(rawRequest: string): RequestSnapshot | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawRequest);
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  const bbox: unknown = parsed.bbox;
  let bboxOut: RequestSnapshot['bbox'] = null;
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
  return { bbox: bboxOut, polygon: polyOut };
}

/** تطبيع صندوق: Math.round لكل حقل — نفس قانون بوابة 9 في محرك التركيب. */
function canonicalBox(b: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) };
}

/** قراءة مسار أصل نسخة قناع (وجود فقط — مرآة بوابة 10 في التركيب). */
function maskVersionAssetPath(db: Database.Database, maskVersionId: string): string | null {
  const r = db
    .prepare(
      `SELECT a.file_path AS file_path FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id
       WHERE v.id = ?`,
    )
    .get(maskVersionId) as { file_path: string } | undefined;
  return r !== undefined ? r.file_path : null;
}

/** فك قناع النسخة إلى RGBA — مسار قراءة-فقط يعيد null عند أي فشل (الأبعاد يفحصها المنادى). */
function loadMaskRgba(
  db: Database.Database,
  projectDir: string,
  maskVersionId: string,
): RgbaImage | null {
  const rel = maskVersionAssetPath(db, maskVersionId);
  if (rel === null) return null;
  let raw: Uint8Array;
  try {
    raw = new Uint8Array(readFileSync(join(projectDir, rel)));
  } catch {
    return null;
  }
  try {
    return decodePngSync(raw);
  } catch {
    return null;
  }
}

// ---- القلب: البوابات التسع بالترتيب الملزم ----

/**
 * buildWorkingImage — بناء صورة العمل للصفحة. البوابات:
 *  (1) صف الصفحة ⇒ PAGE_NOT_FOUND (لا مرساة ولا أبعاد).
 *  (2) احتواء الأصل (isPathInside) ⇒ ANCHOR_STALE-النمط لكن كود الاتحاد:
 *      WORKING_DECODE_FAILED (الأصل خارج المشروع لا يُمزج أبداً — عقيدة
 *      R-ANCHOR من containment حرفياً).
 *  (3) فك الأصل ⇒ WORKING_DECODE_FAILED:<pageId> (د1).
 *  (4) لكل مقبول حيّ (created_at ASC, id ASC): صف مفقود ⇒ ARTIFACT_NOT_FOUND؛
 *      دور ≠ 'clean' ⇒ ARTIFACT_ROLE_UNSUPPORTED؛ أبعاد ≠ الصفحة ⇒
 *      WORKING_DIMS_MISMATCH (لا تصغير أبداً — S5-008).
 *  (5) بايتات المصنوع من القرص (file_path المسجل) وبصمتها ≠ المسجلة ⇒
 *      WORKING_SHA_MISMATCH (تدويس).
 *  (6) فك المصنوع ⇒ WORKING_DECODE_FAILED:<artifactId>.
 *  (7) نطاق المصنوع = اتحاد (13-4) من لقطة إرسال مهمته (مضلع ∪ bbox ∪ قناع
 *      نسخة ثنائي إن وُجد maskVersionId)؛ لقطة غير قابلة للإعادة ⇒ نطاق فارغ
 *      (مستحيل عملياً بعد قبول المحرك 13 — لكن الحتمية تقتضي القرار: نطاق
 *      فارغ يعني «لا يغيّر شيئاً» فيُتخطى بلا رفض — مرآة no-op المسموح).
 *  (8) عدد فوق الحد ⇒ WORKING_TOO_MANY_LIVE (قبل المزج — حراسة انفجار).
 *  (9) المزج النقي workingImageCompose ثم الختم upsertWorkingImage.
 * صفحة بلا مقبولات حيّة ⇒ ok بmerged=0 وunsigned ملف (د2 — الأصل النقي).
 */
export function buildWorkingImage(
  db: Database.Database,
  projectDir: string,
  pageId: string,
): WorkingImageOutcome {
  // ---- (1) صف الصفحة ----
  const page = db
    .prepare(`SELECT original_path, width, height, hash FROM pages WHERE id = ?`)
    .get(pageId) as PageAnchorRow | undefined;
  if (page === undefined) return refuse('PAGE_NOT_FOUND', pageId);
  const { width, height } = page;

  // ---- (2) المقبولات الحيّة (تحكيم 18-1: الدوران معاً بترتيب 18-2) ----
  const live: LiveAcceptedArtifactRow[] = [];
  for (const role of WORKING_IMAGE_MERGE_ROLES) {
    live.push(...getLiveAcceptedArtifacts(db, pageId, role));
  }
  if (live.length === 0) {
    // (د2) لا مقبولات حيّة: صورة العمل = الأصل النقي — نتيجة ok بلا كتابة ملف.
    return {
      ok: true,
      result: {
        engineVersion: WORKING_IMAGE_ENGINE_VERSION,
        pageId,
        width,
        height,
        data: new Uint8Array(0), // لا بايتات — المنادى يقرأ الأصل مباشرة
        mergedArtifacts: 0,
      },
    };
  }
  if (live.length > WORKING_IMAGE_BOUNDS.maxLiveArtifacts) {
    return refuse('WORKING_TOO_MANY_LIVE', String(live.length));
  }

  // ---- (3) الأصل: احتواء ثم قراءة ثم فك ----
  const resolvedOriginal = isAbsolute(page.original_path)
    ? page.original_path
    : join(projectDir, page.original_path);
  if (!isPathInside(projectDir, resolvedOriginal)) {
    return refuse('WORKING_DECODE_FAILED', `${pageId}:uncontained`);
  }
  let originalBytes: Uint8Array;
  try {
    originalBytes = new Uint8Array(readFileSync(resolvedOriginal));
  } catch {
    return refuse('WORKING_DECODE_FAILED', `${pageId}:unreadable`);
  }
  // (تحكيم 14-15 — دفعة الجلسة الثانية) بصمة الأصل = عمود pages.hash حرفياً:
  // قاع المزج مُرسّى بمعيار العائلة (بوابة ANCHOR في محرك 13: isPathInside +
  // sha256). الأصل المُزوَّر على القرص لا يُمزج فوقه شيء أبداً — رفض صاخب
  // WORKING_SHA_MISMATCH (نفس دلالة تدويس المصنوع: البايتات ≠ المسجلة).
  if (sha256Hex(originalBytes) !== page.hash.toLowerCase()) {
    return refuse('WORKING_SHA_MISMATCH', `${pageId}:original-anchor`);
  }
  let original: RgbaImage;
  try {
    original = decodePngSync(originalBytes);
  } catch {
    return refuse('WORKING_DECODE_FAILED', pageId);
  }
  if (original.width !== width || original.height !== height) {
    return refuse('WORKING_DIMS_MISMATCH', `${original.width}x${original.height}vs${width}x${height}`);
  }

  // ---- (4..7) المصنوعات الحيّة واحداً-واحداً بالترتيب الحتمي (18-2) ----
  const roleRank = new Map<string, number>(WORKING_IMAGE_MERGE_ROLES.map((r, i) => [r, i]));
  const ordered = [...live].sort((a, b) => {
    const ra = roleRank.get(a.role) ?? WORKING_IMAGE_MERGE_ROLES.length;
    const rb = roleRank.get(b.role) ?? WORKING_IMAGE_MERGE_ROLES.length;
    if (ra !== rb) return ra - rb; // رتبة الدور أولاً (clean قبل repair)
    return 0; // داخل الدور الواحد: ترتيب القراءة created_at ASC, id ASC محفوظ (فرز مستقر)
  });
  const artifacts: Array<LiveArtifactRef & { rgba: RgbaImage }> = [];
  for (const a of ordered as LiveAcceptedArtifactRow[]) {
    if (a.role !== 'clean' && a.role !== 'repair') {
      return refuse('ARTIFACT_ROLE_UNSUPPORTED', `${a.id}:${a.role}`);
    }
    if (a.width !== width || a.height !== height) {
      return refuse(
        'WORKING_DIMS_MISMATCH',
        `${a.width}x${a.height}vs${width}x${height}`,
      );
    }
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(readFileSync(join(projectDir, a.filePath)));
    } catch {
      return refuse('ARTIFACT_NOT_FOUND', `${a.id}:unreadable`);
    }
    if (sha256Hex(bytes) !== a.sha256.toLowerCase()) {
      return refuse('WORKING_SHA_MISMATCH', a.id);
    }
    let decoded: RgbaImage;
    try {
      decoded = decodePngSync(bytes);
    } catch {
      return refuse('WORKING_DECODE_FAILED', a.id);
    }
    if (decoded.width !== width || decoded.height !== height) {
      return refuse('WORKING_DIMS_MISMATCH', `${decoded.width}x${decoded.height}vs${width}x${height}`);
    }
    // ---- (7) نطاق الاتحاد من لقطة إرسال المهمة + قناع النسخة ----
    const job = db
      .prepare(`SELECT request FROM cleanup_jobs WHERE id = ?`)
      .get(a.jobId) as JobRequestRow | undefined;
    let band: Uint8Array;
    if (job === undefined) {
      // مهمة الملك مفقودة (حذف كاسكادي نظرياً محال بFK): نطاق فارغ — تخطٍّ موثّق
      band = new Uint8Array(width * height);
    } else {
      const snap = parseRequestSnapshot(job.request);
      let maskRgba: RgbaImage | null = null;
      if (a.maskVersionId !== null) {
        const candidateMask = loadMaskRgba(db, projectDir, a.maskVersionId);
        // أبعاد القناع ≠ الصفحة ⇒ قناع غير صالح للنطاق — يُتخطى (لا رفض:
        // بوابة 10 في التركيب كانت ترفض MASK_DIMS_MISMATCH؛ هنا القناع رافد
        // اتحاد اختياري والأساسيان [مضلع+bbox] كافيان — تخطٍّ موثّق لا صمت).
        if (candidateMask !== null && candidateMask.width === width && candidateMask.height === height) {
          maskRgba = candidateMask;
        }
      }
      band = buildCompositionBand(width, height, {
        polygon: snap !== null ? snap.polygon : null,
        bboxRect: snap !== null && snap.bbox !== null ? canonicalBox(snap.bbox) : null,
        maskRgba,
      });
    }
    artifacts.push({
      artifactId: a.id,
      role: a.role === 'repair' ? 'repair' : 'clean',
      sha256: a.sha256,
      width: a.width, height: a.height, band, rgba: decoded,
    });
  }

  // ---- (8)+(9) المزج النقي ثم الختم ----
  const anchor = {
    pageId,
    width,
    height,
    originalRgba: { width: original.width, height: original.height, data: original.data },
  };
  const { data, merged } = workingImageCompose(anchor, artifacts);

  // ترميز PNG للمخرج: مفكنا حصراً غير كافٍ — نرمز عبر encodePng المدمج أدناه
  // (مرشح 0 + أنواع 6/عمق 8 — حتمي بتّي، بلا ضغط متغير: stored deflate).
  const png = encodePngSync(data, width, height);
  const sha = sha256Hex(png);
  const row = upsertWorkingImage(db, projectDir, {
    pageId, width, height,
    engineVersion: WORKING_IMAGE_ENGINE_VERSION,
    originalHash: page.hash,
    liveArtifactIds: artifacts.map((a) => a.artifactId),
    sha256: sha,
    pngBytes: png,
  });
  const result: WorkingImageResult = {
    engineVersion: WORKING_IMAGE_ENGINE_VERSION,
    pageId,
    width,
    height,
    data,
    mergedArtifacts: merged,
  };
  void row; // الختم تمّ — الصف موجود للقراءة اللاحقة عبر getWorkingImage
  return { ok: true, result };
}

// ---- مرمّز PNG متزامن (الحتمية المطلقة: مرشح 0، نوع 6، عمق 8، stored deflate) ----

/** مرآة كتابة u32 كبير-النهاية (composition.ts:311). */
function writeU32BE(b: Uint8Array, off: number, v: number): void {
  b[off] = (v >>> 24) & 0xff;
  b[off + 1] = (v >>> 16) & 0xff;
  b[off + 2] = (v >>> 8) & 0xff;
  b[off + 3] = v & 0xff;
}

/** CRC32 (مرآة المعيار — الجدول يُبنى مرة). */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * ترميز PNG متزامن حتمي: RGBA (نوع 6، عمق 8)، مرشح 0 لكل صف، IDAT واحد
 * stored-deflate (مستوى 0 — بلا ضغط متغير ⇒ نفس البايتات دائماً لنفس
 * البكسلات). الحتمية البتّية للمخرج شرط الذهب: إعادة البناء على نفس
 * المدخلات يجب أن تطابق بصمة working_images.sha256 حرفياً.
 */
function encodePngSync(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const rowBytes = width * 4;
  const raw = new Uint8Array(height * (1 + rowBytes));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + rowBytes)] = 0; // مرشح None
    raw.set(rgba.subarray(y * rowBytes, (y + 1) * rowBytes), y * (1 + rowBytes) + 1);
  }
  // تخزين deflate: رأس zlib (0x78 0x01) + كتل stored (بحد 65535) + Adler-32
  const blocks: Uint8Array[] = [];
  const chunks = Math.ceil(raw.length / 65535) || 1;
  for (let i = 0; i < chunks; i++) {
    const start = i * 65535;
    const len = Math.min(65535, raw.length - start);
    const blk = new Uint8Array(5 + len);
    blk[0] = i === chunks - 1 ? 1 : 0; // BFINAL للتتمة
    blk[1] = len & 0xff;
    blk[2] = (len >> 8) & 0xff;
    blk[3] = (~len) & 0xff;
    blk[4] = ((~len) >> 8) & 0xff;
    blk.set(raw.subarray(start, start + len), 5);
    blocks.push(blk);
  }
  // Adler-32 ثنائي المرور (المعيار): s1 مجموع البايتات، s2 مجموع قيم s1 التراكمية
  let s1 = 1;
  let s2 = 0;
  for (let i = 0; i < raw.length; i++) {
    s1 = (s1 + raw[i]!) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = ((s2 << 16) | s1) >>> 0;
  const idatBody = new Uint8Array(2 + blocks.reduce((n, b) => n + b.length, 0) + 4);
  let off = 0;
  idatBody[off++] = 0x78;
  idatBody[off++] = 0x01;
  for (const b of blocks) {
    idatBody.set(b, off);
    off += b.length;
  }
  idatBody[off++] = (adler >>> 24) & 0xff;
  idatBody[off++] = (adler >>> 16) & 0xff;
  idatBody[off++] = (adler >>> 8) & 0xff;
  idatBody[off] = adler & 0xff;

  const ihdr = new Uint8Array(13);
  writeU32BE(ihdr, 0, width);
  writeU32BE(ihdr, 4, height);
  ihdr[8] = 8;  // عمق البت
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const PNG_SIG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  function chunk(type: string, body: Uint8Array): Uint8Array {
    const out = new Uint8Array(12 + body.length);
    writeU32BE(out, 0, body.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(body, 8);
    const crcInput = out.subarray(4, 8 + body.length);
    writeU32BE(out, 8 + body.length, crc32(crcInput));
    return out;
  }
  const cIhdr = chunk('IHDR', ihdr);
  const cIdat = chunk('IDAT', idatBody);
  const cIend = chunk('IEND', new Uint8Array(0));
  const png = new Uint8Array(PNG_SIG.length + cIhdr.length + cIdat.length + cIend.length);
  let p = 0;
  png.set(PNG_SIG, p); p += PNG_SIG.length;
  png.set(cIhdr, p); p += cIhdr.length;
  png.set(cIdat, p); p += cIdat.length;
  png.set(cIend, p);
  return png;
}
