// محرك الإصلاح اليدوي (FR-T5-010) — STAGE 05 · PHASE 15.
// تحكيمات 15-1..15-10 (docs/stage-05/cleaning/manual-repair-adjudications.md).
//
// قوانين الترويسة المجمدة:
//  1. القاعدة = الأصل المرسَّى حصراً (15-1): فك واحد pages.original_path بعد
//     isAbsolute/isPathInside + sha256 = pages.hash (عقيدة R-ANCHOR)؛ كل
//     العمليات تُطوى يساراً-يميناً على الكانفس الواحد (15-3: قانون التسلسل —
//     إعادة فك لكل عملية محرَّمة: مصدر الاستنساخ في العملية الثانية يجب أن يرى
//     ملءَ الأولى). المعاينة تستخدم القاعدة نفسها (preview ≡ apply بتّياً).
//  2. العمليات عديمة الحالة (15-8): كل عملية ترسّم قناعها من معاملاتها — لا
//     مستند قناع 'repair' يُنشأ هنا (S5-019 محترم بالاتجاه الصحيح).
//  3. الحماية قبل-لكل-عملية (15-5): بعد كل عملية، تُستعاد بكسلات الحماية من
//     كانفس ما-قبل-العملية عبر masked-blend (الأفعال غير المقنَّعة لا تُطرح
//     بعد-الواقعة — الطرح يستحيل؛ الاستعادة المقولبة ممكنة وحتمية).
//  4. المناطق المقفلة: عند scope='region' تُعاد قراءة الصف وقت التنفيذ (إغلاق
//     TOCTOU — مرآة 11-18)؛ منطقة مقفلة تتقاطع مع نطاق أي عملية ⇒ رفض مصنَّف
//     MANUAL_REPAIR_REGION_LOCKED قبل RUNNING (لا override هذا الطور —
//     المراجعة UI هي الطور 16).
//  5. الدورة = قالب P10 حرفياً (15-9): رفض نقي قبل إنشاء المهمة ⇒ PENDING →
//     READY → بوابات دلالية (كلٌّ = failJob لا رمي) → RUNNING → طي → ترميز →
//     storeCleanupArtifact(role='repair', kind='repair') → CANDIDATE → ترقية
//     REVIEW_REQUIRED (15-6 — recordCleanupReview يتطلبها) + بذرة التاريخ داخل
//     معاملة واحدة (15-2: kind='cleanup:manual-repair'، payload سلمي،
//     revision=COALESCE(MAX)+1 داخل المعاملة). لا رمي غير معالج بعد الإنشاء.
//  6. رقع البكسل أصول مكتوبة-مرة (15-2): patch-replacement يكتب أصول الرقع
//     تحت assets/repair/<jobId>/patch-<i>.png قبل إنشاء المهمة؛ العمليات تحمل
//     معرفات الأصول فقط — لا RGBA مضمّن في request أو history أبداً.
//  7. صفر شبكة بالبنية (FR-T5-016 الرائد): لا نداء سحابي في أي مسار —
//     المحرك تقليدي صرف فوق أفعال P08 المجمدة حصراً (15-4).

import type Database from 'better-sqlite3';
import { enqueueCleanupReviewQueueItem } from './cleanupStore';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type { BBox } from '../../../shared/domain/types';
import {
  MANUAL_REPAIR_ENGINE_VERSION,
  MAX_REPAIR_OPS_PER_REQUEST,
  validateRepairOps,
  repairOpsDigestInput,
  type ManualRepairIssue,
  type RepairOpEnvelope,
} from '../../../shared/cleaning/manualRepair';
import type { RgbaImage } from '../../../shared/cleaning/traditional';
import {
  decodeImagePng,
  encodeImagePng,
  runTraditionalOp,
} from './traditionalEngine';
import type { MaskBuffer } from '../editor/maskOps';
import { applyStrokes, cloneMask, countMaskPixels, createMask, maskFromPng } from '../editor/maskOps';
import { isPathInside } from '../security/containment';
import {
  insertCleanupJob,
  setCleanupJobError,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from './cleanupStore';
import type { CleanupJobRow } from './cleanupStore';

// ---- أنواع داخلية ----

interface PageRow {
  id: string;
  originalPath: string;
  width: number;
  height: number;
  hash: string;
}

interface RegionRow {
  id: string;
  pageId: string;
  type: string | null;
  bbox: BBox;
  polygon: number[][] | null;
  locked: number;
}

/** نتيجة التنفيذ الكاملة. */
export interface ManualRepairResult {
  jobId: string;
  status: CleanupJobRow['status'];
  artifactId: string;
  opsApplied: number;
  affectedPx: number;
  historyRevision: number;
}

/** معاينة نقية (15-7): صفر متجر/ملفات — بايتات المتقدم حصراً. */
export interface ManualRepairPreview {
  image: RgbaImage;
  opsApplied: number;
  affectedPx: number;
}

export interface ManualRepairParams {
  projectId: string;
  pageId: string;
  ops: RepairOpEnvelope[];
  regionId?: string | null;
  requestMeta?: Record<string, unknown>;
}

/** رقع البكسل الممرَّرة للعملية — تُكتب كأصول قبل إنشاء المهمة (قانون 6). */
export interface RepairPatchAsset {
  patchAssetId: string;
  png: Uint8Array;
}

const REPAIR_ASSETS_DIR = 'assets/repair';

// ---- مساعدات ----

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function loudLog(log: ((msg: string, data?: unknown) => void) | undefined, msg: string, data?: unknown): void {
  if (log !== undefined) log(`[manual-repair] ${msg}`, data);
}

function readPageRow(db: Database.Database, pageId: string): PageRow | null {
  const r = db
    .prepare(`SELECT id, original_path, width, height, hash FROM pages WHERE id = ?`)
    .get(pageId) as
    | { id: string; original_path: string; width: number; height: number; hash: string }
    | undefined;
  if (r === undefined) return null;
  return { id: r.id, originalPath: r.original_path, width: r.width, height: r.height, hash: r.hash };
}

function readRegionRow(db: Database.Database, regionId: string): RegionRow | null {
  const r = db
    .prepare(`SELECT id, page_id, type, bbox, polygon, locked FROM regions WHERE id = ?`)
    .get(regionId) as
    | { id: string; page_id: string; type: string | null; bbox: string; polygon: string | null; locked: number }
    | undefined;
  if (r === undefined) return null;
  let bbox: unknown;
  let polygon: unknown = null;
  try {
    bbox = JSON.parse(r.bbox) as unknown;
    if (r.polygon !== null) polygon = JSON.parse(r.polygon) as unknown;
  } catch {
    return null;
  }
  if (
    typeof bbox !== 'object' || bbox === null
    || typeof (bbox as Record<string, unknown>).x !== 'number'
    || typeof (bbox as Record<string, unknown>).y !== 'number'
    || typeof (bbox as Record<string, unknown>).w !== 'number'
    || typeof (bbox as Record<string, unknown>).h !== 'number'
  ) {
    return null;
  }
  // S5-023: المضلع يُقرأ بنفس قانون textRemoval.ts:592-613 — الصف المشوّه
  // البنية (مضلع غير مصفوفة/رؤوس ناقصة/لا نهائية) غير قابل للاستخدام
  // كمنطقة ⇒ null (يُصنَّف REGION_NOT_FOUND من المنادي).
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
  return { id: r.id, pageId: r.page_id, type: r.type, bbox: bbox as BBox, polygon: poly, locked: r.locked };
}

/**
 * صناديق كل المناطق المقفلة الأخرى على الصفحة (id ASC — أول جار متقاطع
 * بالترتيب؛ منطقة النطاق نفسها مستثناة — قفلها الذاتي حُسم في البوابة).
 * الصفوف المشوّهة البِنية تُتخطى بصمت (مرآة readRegionRow المتسامحة).
 */
function readLockedRegionBoxes(
  db: Database.Database,
  pageId: string,
  excludeRegionId: string | null,
): Array<{ id: string; box: BBox }> {
  const rows = db
    .prepare(`SELECT id, bbox FROM regions WHERE page_id = ? AND locked = 1 ORDER BY id ASC`)
    .all(pageId) as Array<{ id: string; bbox: string }>;
  const out: Array<{ id: string; box: BBox }> = [];
  for (const r of rows) {
    if (excludeRegionId !== null && r.id === excludeRegionId) continue;
    let bbox: unknown;
    try {
      bbox = JSON.parse(r.bbox) as unknown;
    } catch {
      continue;
    }
    if (
      typeof bbox !== 'object' || bbox === null
      || typeof (bbox as Record<string, unknown>).x !== 'number'
      || typeof (bbox as Record<string, unknown>).y !== 'number'
      || typeof (bbox as Record<string, unknown>).w !== 'number'
      || typeof (bbox as Record<string, unknown>).h !== 'number'
    ) {
      continue;
    }
    out.push({ id: r.id, box: bbox as BBox });
  }
  return out;
}

/** ثنينية القناع في مكانه (مرآة 10-9 الحرفية — textRemoval.ts:646). */
function binarizeInPlace(m: MaskBuffer): void {
  for (let i = 0; i < m.data.length; i++) m.data[i] = m.data[i]! >= 128 ? 255 : 0;
}

/** تحميل أقنعة الحماية غير المتزامن (maskFromPng async في maskOps). — نمط 10-9. */

/** فشل مصنَّف بعد إنشاء المهمة: خطأ + حالة FAILED — لا رمي أبداً. */
function failJob(db: Database.Database, jobId: string, error: string): ManualRepairResult {
  setCleanupJobError(db, jobId, error);
  setCleanupJobStatus(db, jobId, 'FAILED');
  return { jobId, status: 'FAILED', artifactId: '', opsApplied: 0, affectedPx: 0, historyRevision: 0 };
}

/** تحويل RepairStroke[] إلى قناع (رسومات نظيفة — أبعاد الصورة حرفياً). */
function strokesToMask(
  strokes: RepairOpEnvelope['params'] extends never ? never : Array<{
    tool: string;
    points: Array<{ x: number; y: number }>;
    radius: number;
    box?: { x: number; y: number; w: number; h: number };
    polygon?: number[][];
    seed?: { x: number; y: number };
    tolerance?: number;
  }>,
  dims: { width: number; height: number },
  image?: { width: number; height: number; rgba: Uint8Array },
): MaskBuffer {
  const mask = createMask(dims.width, dims.height);
  return applyStrokes(mask, strokes as never, 'replace', image);
}

/** تقاطع قناع مع مستطيل منطقة — قناع فرعي للبوابات. */
function maskIntersectsBox(m: MaskBuffer, box: BBox): boolean {
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(m.width - 1, Math.ceil(box.x + box.w) - 1);
  const y1 = Math.min(m.height - 1, Math.ceil(box.y + box.h) - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (m.data[y * m.width + x] !== 0) return true;
    }
  }
  return false;
}

/** استعادة الحماية بعد عملية: cur = maskedBlend(cur, preOp, protectUnion). */
async function restoreProtected(
  cur: RgbaImage,
  preOp: RgbaImage,
  protectUnion: MaskBuffer | null,
): Promise<RgbaImage> {
  if (protectUnion === null) return cur;
  if (countMaskPixels(protectUnion) === 0) return cur;
  return runTraditionalOp(cur, protectUnion, {
    op: 'masked-blend',
    patch: { width: preOp.width, height: preOp.height, rgba: preOp.rgba },
  }).then((r) => r.image);
}

// ---- المعاينة النقية (15-7) ----

/**
 * معاينة الإصلاح على بايتات ممرَّرة — صفر متجر. القاعدة = originalBytes
 * (نفس قانون 1). لا تكتب أي ملف: رقع patch-replacement تُمرَّر ببايتاتها هنا
 * (patchAssets) لأن المعاينة لا تملك مشروعاً تسأل عنه.
 */
export async function previewManualRepair(
  originalBytes: Uint8Array,
  ops: RepairOpEnvelope[],
  patchAssets: Map<string, Uint8Array>,
): Promise<ManualRepairPreview> {
  const image = await decodeImagePng(originalBytes);
  const issue = validateRepairOps(ops, { width: image.width, height: image.height });
  if (issue !== null) throw new Error(`MANUAL_REPAIR_INVALID:${issue.code}@${issue.field}`);
  // المعاينة نقية (15-7): لا متجر ⇒ لا أقفال جيران — قائمة فارغة حرفياً.
  const { image: out, opsApplied, affectedPx } = await foldOps(image, ops, null, patchAssets, []);
  return { image: out, opsApplied, affectedPx };
}

// ---- الطي (قانون التسلسل 15-3) ----

/**
 * حارس الأقفال الجارة داخل الطي (مرآة بوابة 13 NEIGHBOR_LOCKED في P13): قناع
 * العملية (أو صندوق وجهتها للنسخ/الرقع) يقاطع bbox منطقة مقفلة ⇒ رفض مصنَّف
 * يحمل معرّف المنطقة. القفل الذاتي (منطقة النطاق نفسها) ترفضه البوابة قبل
 * RUNNING — هذا الحارس للأقفال الأخرى على الصفحة (id ASC — أول جار متقاطع).
 */
function lockedHit(
  opMask: MaskBuffer | null,
  dstBox: BBox | null,
  lockedBoxes: Array<{ id: string; box: BBox }>,
): string | null {
  for (const lb of lockedBoxes) {
    if (opMask !== null && maskIntersectsBox(opMask, lb.box)) return lb.id;
    if (dstBox !== null && boxesIntersect(dstBox, lb.box)) return lb.id;
  }
  return null;
}

async function foldOps(
  base: RgbaImage,
  ops: RepairOpEnvelope[],
  protectUnion: MaskBuffer | null,
  patchAssets: Map<string, Uint8Array>,
  lockedBoxes: Array<{ id: string; box: BBox }>,
): Promise<{ image: RgbaImage; opsApplied: number; affectedPx: number }> {
  let cur = base;
  let opsApplied = 0;
  let affectedPx = 0;
  const original: RgbaImage = { width: base.width, height: base.height, rgba: base.rgba };
  for (const op of ops) {
    const preOp: RgbaImage = { width: cur.width, height: cur.height, rgba: cur.rgba };
    let opMask: MaskBuffer | null = null;
    switch (op.tool) {
      case 'repair-brush': {
        opMask = strokesToMask(op.params.strokes, { width: cur.width, height: cur.height }, cur);
        const hit = lockedHit(opMask, null, lockedBoxes);
        if (hit !== null) throw new Error(`MANUAL_REPAIR_REGION_LOCKED:${hit}`);
        const fill = op.params.fill;
        if (fill.kind === 'color') {
          const r = await runTraditionalOp(cur, opMask, { op: 'solid-fill', color: fill.color });
          cur = r.image;
          affectedPx += r.meta.affectedPx;
        } else {
          const r = await runTraditionalOp(cur, opMask, { op: 'sampled-fill', sample: fill.sample });
          cur = r.image;
          affectedPx += r.meta.affectedPx;
        }
        break;
      }
      case 'clone': {
        // نطاق الوجهة للبوابات: صندوق بنفس أبعاد srcBox عند (dstX,dstY).
        const dstBox: BBox = { x: op.params.dstX, y: op.params.dstY, w: op.params.srcBox.w, h: op.params.srcBox.h };
        const hit = lockedHit(null, dstBox, lockedBoxes);
        if (hit !== null) throw new Error(`MANUAL_REPAIR_REGION_LOCKED:${hit}`);
        const r = await runTraditionalOp(cur, null, {
          op: 'clone-stamp',
          srcBox: op.params.srcBox,
          dstX: op.params.dstX,
          dstY: op.params.dstY,
        });
        cur = r.image;
        affectedPx += r.meta.affectedPx;
        break;
      }
      case 'mask-eraser': {
        opMask = strokesToMask(op.params.strokes, { width: cur.width, height: cur.height }, cur);
        {
          const hit = lockedHit(opMask, null, lockedBoxes);
          if (hit !== null) throw new Error(`MANUAL_REPAIR_REGION_LOCKED:${hit}`);
        }
        const r = await runTraditionalOp(cur, opMask, {
          op: 'masked-blend',
          patch: { width: original.width, height: original.height, rgba: original.rgba },
          ...(op.params.featherRadius !== undefined ? { featherRadius: op.params.featherRadius } : {}),
        });
        cur = r.image;
        affectedPx += r.meta.affectedPx;
        break;
      }
      case 'color-sampling': {
        // قراءة لون فقط — لا تغيير بكسلات؛ العدد يستهلك لكن الأثر صفر.
        opsApplied++;
        continue;
      }
      case 'local-fill': {
        opMask = strokesToMask(op.params.strokes, { width: cur.width, height: cur.height }, cur);
        {
          const hit = lockedHit(opMask, null, lockedBoxes);
          if (hit !== null) throw new Error(`MANUAL_REPAIR_REGION_LOCKED:${hit}`);
        }
        const fill = op.params.fill;
        if (fill.kind === 'gradient') {
          const r = await runTraditionalOp(cur, opMask, {
            op: 'gradient-fill',
            from: fill.from,
            to: fill.to,
            a: fill.a,
            b: fill.b,
          });
          cur = r.image;
          affectedPx += r.meta.affectedPx;
        } else if (fill.kind === 'color') {
          const r = await runTraditionalOp(cur, opMask, { op: 'solid-fill', color: fill.color });
          cur = r.image;
          affectedPx += r.meta.affectedPx;
        } else {
          const r = await runTraditionalOp(cur, opMask, { op: 'sampled-fill', sample: fill.sample });
          cur = r.image;
          affectedPx += r.meta.affectedPx;
        }
        break;
      }
      case 'region-restore': {
        opMask = strokesToMask(op.params.strokes, { width: cur.width, height: cur.height }, cur);
        {
          const hit = lockedHit(opMask, null, lockedBoxes);
          if (hit !== null) throw new Error(`MANUAL_REPAIR_REGION_LOCKED:${hit}`);
        }
        const r = await runTraditionalOp(cur, opMask, {
          op: 'masked-blend',
          patch: { width: original.width, height: original.height, rgba: original.rgba },
          ...(op.params.featherRadius !== undefined ? { featherRadius: op.params.featherRadius } : {}),
        });
        cur = r.image;
        affectedPx += r.meta.affectedPx;
        break;
      }
      case 'patch-replacement': {
        // فك كل رقعة من أصولها الممرَّرة (بايتات في المعاينة؛ ملفات في التنفيذ).
        const patches: Array<{ patch: { width: number; height: number; rgba: Uint8Array }; left: number; top: number }> = [];
        for (const p of op.params.patches) {
          const bytes = patchAssets.get(p.patchAssetId);
          if (bytes === undefined) throw new Error(`MANUAL_REPAIR_PATCH_ASSET_MISSING:${p.patchAssetId}`);
          const decoded = await decodeImagePng(bytes);
          patches.push({ patch: decoded, left: p.left, top: p.top });
        }
        for (const p of patches) {
          const box: BBox = { x: p.left, y: p.top, w: p.patch.width, h: p.patch.height };
          const hit = lockedHit(null, box, lockedBoxes);
          if (hit !== null) throw new Error(`MANUAL_REPAIR_REGION_LOCKED:${hit}`);
        }
        const r = await runTraditionalOp(cur, null, { op: 'patch', patches });
        cur = r.image;
        affectedPx += r.meta.affectedPx;
        break;
      }
    }
    // قانون 3: استعادة الحماية بعد كل عملية (من كانفس ما-قبل-العملية).
    cur = await restoreProtected(cur, preOp, protectUnion);
    opsApplied++;
  }
  return { image: cur, opsApplied, affectedPx };
}

function boxesIntersect(a: BBox, b: BBox): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

// ---- التنفيذ الكامل (قالب P10 حرفياً) ----

/**
 * تشغيل الإصلاح اليدوي: الدورة الكاملة عبر المتجر الفعلي. رفض نقي قبل إنشاء
 * المهمة (MANUAL_REPAIR_INVALID)؛ بعده كل الفشل مصنَّف عبر failJob — لا رمي
 * غير معالج أبداً. رقع البكسل تُكتب كأصول قبل إنشاء المهمة (قانون 6) وتُمرَّر
 * هنا بمعرفاتها.
 */
export async function runManualRepair(
  db: Database.Database,
  projectDir: string,
  params: ManualRepairParams,
  patchAssets: RepairPatchAsset[],
  log?: (msg: string, data?: unknown) => void,
): Promise<ManualRepairResult> {
  // ---- (1) المدقق النقي قبل أي إنشاء ----
  const page = readPageRow(db, params.pageId);
  if (page === null) throw new Error(`PAGE_NOT_FOUND:${params.pageId}`);
  const issue: ManualRepairIssue | null = validateRepairOps(params.ops, { width: page.width, height: page.height });
  if (issue !== null) throw new Error(`MANUAL_REPAIR_INVALID:${issue.code}@${issue.field}`);
  // نطاق المنطقة يُقرأ مرة واحدة هنا (الصف الحامل للهندسة كاملة) — تُعاد
  // قراءته وقت التنفيذ للبوابة الدلالية أدناه (TOCTOU)، لكن اللقطة (3)
  // تحتاج bbox/polygon/locked/type من هذه القراءة الأولى.
  let scopeRegionRow: RegionRow | null = null;
  if (params.regionId !== undefined && params.regionId !== null) {
    const rr = readRegionRow(db, params.regionId);
    if (rr === null || rr.pageId !== params.pageId) throw new Error(`REGION_NOT_FOUND:${params.regionId}`);
    scopeRegionRow = rr;
  }

  // ---- (2) أصول الرقع: كتابة-مرة قبل إنشاء المهمة ----
  // المعرف يُولَّد هنا إن غاب — العملية تحمل المعرف النهائي (المتصل يمرر
  // patchAssets متطابقة المعرفات مع ops، أو فارغة المعرف لتوليدها).
  const assetBytes = new Map<string, Uint8Array>();
  {
    const declared = new Set<string>();
    for (const op of params.ops) {
      if (op.tool === 'patch-replacement') {
        for (const p of op.params.patches) declared.add(p.patchAssetId);
      }
    }
    for (const a of patchAssets) {
      if (!declared.has(a.patchAssetId)) throw new Error(`MANUAL_REPAIR_PATCH_ASSET_UNDECLARED:${a.patchAssetId}`);
    }
    for (const id of declared) {
      const found = patchAssets.find((a) => a.patchAssetId === id);
      if (found === undefined) throw new Error(`MANUAL_REPAIR_PATCH_ASSET_MISSING:${id}`);
      // فك مبكر: صلاحية الرقعة تُفحص قبل إنشاء المهمة (لا مهمات لأصول فاسدة).
      await decodeImagePng(found.png);
      assetBytes.set(id, found.png);
    }
  }

  // ---- (3) لقطة الطلب (15-2: العمليات الكاملة في request) ----
  // S5-023 (إغلاق المرحلة 21): لقطة نطاق المنطقة تحمل الهندسة كاملة — مرآة
  // بناة لقطات TR/BC/BG (textRemoval.ts buildRequestSnapshot حرفياً): bbox
  // خاماً كما كُتب (يُقرَّب عند الاستهلاك — قانون P10-12 في composition.ts)،
  // المضلع مقرَّب الرؤوس عند الكتابة، locked منطقياً. بدونها بوابة 9 في
  // runCompositionAccept ترى snapBox=null ⇒ boxEqual=false ⇒ رفض
  // REGION_CHANGED_AT_ACCEPT غير مشروط — إصلاح إصلاح نطاق-منطقة كان
  // مستحيلاً عبر الباب الأمامي الحارس (defect ledger S5-023). نطاق الصفحة
  // (regionId معدوم) لا يحمل الحقول: البوابة 9 نفسها تُتخطى (لا تغيير سلوك).
  const request: Record<string, unknown> = {
    ...(params.requestMeta ?? {}),
    zone: params.regionId != null ? 'region' : 'page',
    regionId: params.regionId ?? null,
    regionType: scopeRegionRow !== null ? scopeRegionRow.type : null,
    bbox:
      scopeRegionRow !== null
        ? { x: scopeRegionRow.bbox.x, y: scopeRegionRow.bbox.y, w: scopeRegionRow.bbox.w, h: scopeRegionRow.bbox.h }
        : null,
    polygon:
      scopeRegionRow !== null && scopeRegionRow.polygon !== null
        ? scopeRegionRow.polygon.map((p) => [Math.round(p[0]!), Math.round(p[1]!)])
        : null,
    locked: scopeRegionRow !== null ? scopeRegionRow.locked === 1 : null,
    ops: params.ops,
    opsDigest: repairOpsDigestInput(params.ops),
    bounds: {
      maxRepairOpsPerRequest: MAX_REPAIR_OPS_PER_REQUEST,
      engineVersion: MANUAL_REPAIR_ENGINE_VERSION,
    },
    engineVersion: MANUAL_REPAIR_ENGINE_VERSION,
    method: 'manual',
  };

  const job = insertCleanupJob(db, {
    projectId: params.projectId,
    pageId: params.pageId,
    scope: params.regionId != null ? 'region' : 'page',
    regionIds: params.regionId != null ? [params.regionId] : [],
    intent: 'manual-repair',
    method: 'manual',
    imageHash: page.hash,
    request,
  });
  const jobId = job.id;

  // ---- (4) كتابة أصول الرقع (بعد إنشاء المهمة — jobId معروف الآن) ----
  try {
    if (assetBytes.size > 0) {
      mkdirSync(join(projectDir, REPAIR_ASSETS_DIR, jobId), { recursive: true });
      for (const [id, bytes] of assetBytes) {
        writeFileSync(join(projectDir, REPAIR_ASSETS_DIR, jobId, `${id}.png`), bytes);
      }
    }
  } catch (e) {
    return failJob(db, jobId, `MANUAL_REPAIR_PATCH_ASSET_WRITE:${(e as Error).message}`);
  }

  try {
    setCleanupJobStatus(db, jobId, 'READY');

    // ---- (5) البوابات الدلالية ----
    // TOCTOU: إعادة قراءة المنطقة وقت التنفيذ (مرآة 11-18) — القفل الذاتي
    // لمنطقة النطاق يُرفض هنا؛ أقفال الجيران الأخرى يصطادها حارس الطي أدناه
    // (lockedHit — مرآة بوابة 13 NEIGHBOR_LOCKED) بأقنعة العمليات الفعلية.
    if (params.regionId != null) {
      const row = readRegionRow(db, params.regionId);
      if (row === null || row.pageId !== params.pageId) {
        return failJob(db, jobId, `REGION_NOT_FOUND:${params.regionId}`);
      }
      if (row.locked === 1) {
        return failJob(db, jobId, `MANUAL_REPAIR_REGION_LOCKED:${params.regionId}`);
      }
    }
    // كل مناطق الصفحة المقفلة الأخرى (id ASC — أول جار متقاطع بالترتيب):
    const lockedBoxes = readLockedRegionBoxes(db, params.pageId, params.regionId ?? null);

    // المرساة (R-ANCHOR).
    const resolvedPath = isAbsolute(page.originalPath) ? page.originalPath : join(projectDir, page.originalPath);
    if (!isPathInside(projectDir, resolvedPath)) {
      return failJob(db, jobId, `ANCHOR_STALE:${params.pageId}`);
    }
    let originalBytes: Uint8Array;
    try {
      originalBytes = new Uint8Array(readFileSync(resolvedPath));
    } catch {
      return failJob(db, jobId, `ANCHOR_STALE:${params.pageId}`);
    }
    if (sha256Hex(originalBytes) !== page.hash.toLowerCase()) {
      return failJob(db, jobId, `ANCHOR_STALE:${params.pageId}`);
    }
    let image: RgbaImage;
    try {
      image = await decodeImagePng(originalBytes);
    } catch {
      return failJob(db, jobId, `INPUT_DECODE_FAILED:${params.pageId}`);
    }
    if (image.width !== page.width || image.height !== page.height) {
      return failJob(db, jobId, `DIMS_MISMATCH:${image.width}x${image.height}vs${page.width}x${page.height}`);
    }

    // أصول الرقع من القرص (المسار الموثوق بعد الكتابة-مرة).
    const diskAssets = new Map<string, Uint8Array>();
    for (const [id] of assetBytes) {
      try {
        diskAssets.set(id, new Uint8Array(readFileSync(join(projectDir, REPAIR_ASSETS_DIR, jobId, `${id}.png`))));
      } catch {
        return failJob(db, jobId, `MANUAL_REPAIR_PATCH_ASSET_MISSING:${id}`);
      }
    }

    // الحماية: اتحاد أقنعة protect الحية (نمط 10-9) — اتحاد بكسلي مباشر.
    let protectUnion: MaskBuffer | null = null;
    {
      const masks = await loadProtectMasksAsync(db, projectDir, params.pageId, image.width, image.height, log);
      for (const m of masks) {
        if (protectUnion === null) {
          protectUnion = cloneMask(m);
        } else {
          for (let i = 0; i < protectUnion.data.length; i++) {
            if (m.data[i] !== 0) protectUnion.data[i] = 255;
          }
        }
      }
    }

    setCleanupJobStatus(db, jobId, 'RUNNING');

    // ---- (6) الطي (قانون التسلسل) ----
    const { image: out, opsApplied, affectedPx } = await foldOps(
      image,
      params.ops,
      protectUnion,
      diskAssets,
      lockedBoxes,
    );

    // مرشح مطابق بالكامل (أثر صفر عبر كل العمليات): مسموح ومسجَّل — مرآة
    // بوابة 16 في P13 (لا رفض). affectedPx/opsApplied يحملهما providerMeta.

    // ---- (7) المصنوع + الترقية + بذرة التاريخ في معاملة واحدة (15-2/15-6) ----
    const png = await encodeImagePng(out);
    const providerMeta: Record<string, unknown> = {
      engine: 'manual-repair',
      manualRepairEngineVersion: MANUAL_REPAIR_ENGINE_VERSION,
      opsApplied,
      affectedPx,
      opsDigest: repairOpsDigestInput(params.ops),
    };

    const artifact = storeCleanupArtifact(db, projectDir, {
      jobId,
      pageId: params.pageId,
      regionId: params.regionId ?? null,
      role: 'repair',
      png,
      width: out.width,
      height: out.height,
      inputHash: page.hash,
      maskVersionId: null,
      providerId: null,
      providerMeta,
      costUsd: null,
    });

    // بذرة التاريخ داخل معاملة (مرآة P13): revision داخل المعاملة حصراً.
    let historyRevision = 0;
    const seedHistory = db.transaction(() => {
      const revRow = db
        .prepare(`SELECT COALESCE(MAX(revision), 0) AS maxRev FROM history WHERE page_id = ?`)
        .get(params.pageId) as { maxRev: number };
      historyRevision = revRow.maxRev + 1;
      const ts = new Date().toISOString();
      db.prepare(
        `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      ).run(
        `h:${jobId}`,
        params.pageId,
        'cleanup:manual-repair',
        JSON.stringify({
          kind: 'cleanup:manual-repair',
          jobId,
          opsCount: params.ops.length,
          opsDigest: repairOpsDigestInput(params.ops),
        }),
        JSON.stringify({ kind: 'cleanup:manual-repair', jobId }),
        'manual repair candidate',
        'user',
        ts,
        historyRevision,
      );
    });
    seedHistory();

    setCleanupJobStatus(db, jobId, 'CANDIDATE');
    // الترقية (15-6): recordCleanupReview يتطلب REVIEW_REQUIRED قبل القبول —
    // المحرك يرقّي فور هبوط المصنوع (لا قبول تلقائي أبداً).
    setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
    // STAGE 06 · PHASE 08 (FR-T6-012): هبوط REVIEW_REQUIRED ⇒ بند طابور موحد
    enqueueCleanupReviewQueueItem(db, jobId, artifact.id, 'مصنوع إصلاح يدوي بانتظار مراجعتك (قبول/رفض)');

    log?.('manual-repair candidate', { jobId, opsApplied, affectedPx, artifactId: artifact.id });
    return {
      jobId,
      status: 'REVIEW_REQUIRED',
      artifactId: artifact.id,
      opsApplied,
      affectedPx,
      historyRevision,
    };
  } catch (e) {
    // المصيد الشامل: لا رمي غير معالج بعد الإنشاء أبداً.
    const msg = (e as Error).message ?? String(e);
    if (msg.startsWith('MANUAL_REPAIR_REGION_LOCKED')) {
      return failJob(db, jobId, msg);
    }
    return failJob(db, jobId, `MANUAL_REPAIR_ENGINE_ERROR:${msg}`);
  }
}

/** تحميل أقنعة الحماية غير المتزامن (maskFromPng async في maskOps). */
async function loadProtectMasksAsync(
  db: Database.Database,
  projectDir: string,
  pageId: string,
  width: number,
  height: number,
  log: ((msg: string, data?: unknown) => void) | undefined,
): Promise<MaskBuffer[]> {
  const rows = db
    .prepare(`SELECT id, current_version_id FROM mask_documents WHERE page_id = ? AND kind = 'protect'`)
    .all(pageId) as Array<{ id: string; current_version_id: string | null }>;
  const out: MaskBuffer[] = [];
  for (const doc of rows) {
    if (doc.current_version_id === null) {
      loudLog(log, 'protect document has no active version — skipped', { documentId: doc.id });
      continue;
    }
    const asset = db
      .prepare(`SELECT a.file_path FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id WHERE v.id = ?`)
      .get(doc.current_version_id) as { file_path: string } | undefined;
    if (asset === undefined) {
      loudLog(log, 'protect version asset missing — skipped', { documentId: doc.id });
      continue;
    }
    let raw: Uint8Array;
    try {
      raw = new Uint8Array(readFileSync(join(projectDir, asset.file_path)));
    } catch {
      loudLog(log, 'protect asset unreadable — skipped', { documentId: doc.id });
      continue;
    }
    let mask: MaskBuffer;
    try {
      mask = await maskFromPng(raw);
    } catch {
      loudLog(log, 'protect asset not decodable — skipped', { documentId: doc.id });
      continue;
    }
    if (mask.width !== width || mask.height !== height) {
      loudLog(log, 'protect document dims mismatch — skipped', {
        documentId: doc.id,
        dims: `${mask.width}x${mask.height}`,
        expected: `${width}x${height}`,
      });
      continue;
    }
    binarizeInPlace(mask);
    out.push(mask);
  }
  return out;
}
