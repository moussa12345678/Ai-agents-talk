// MaskEditor — محرر أقنعة إصداريّ (STAGE 05 · PHASE 07 · FR-T5-007)
// محرك تعديل الأقنعة فوق cleanupStore/maskOps: كل عملية تُفكّ من النسخة النشطة ثم تُكتب
// كإصدار لاحق v<N> بكتابة واحدة عبر المخزن — الإصدارات write-once لا تُدهس أبداً.
// الانضباط الصارم: الأبعاد تُقاس على مرساة المستند حصراً (أي انحراف ⇒ IMAGE_DIMS_INVALID)،
// والأصول الأصلية تُقرأ فقط ولا تُكتب إطلاقاً، والمحرك لا يفتح/يغلق القاعدة ولا يكتب
// ملفاً بنفسه — كل كتابة تمرّ حصراً عبر المخزن (writeOnce داخل معاملة واحدة).

import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type { MaskCombineOp, MaskStroke } from '../../../shared/editor/ballon';
import { decodeEnvelope } from '../../../shared/cleaning/maskStrokes';
import type { MaskEditEnvelope } from '../../../shared/cleaning/maskStrokes';
import type { MaskDocumentKind, MaskVersion } from '../../../shared/cleaning/model';
import { insertMaskDocument, insertMaskVersion } from './cleanupStore';
import type { MaskDocumentRow, MaskVersionRow } from './cleanupStore';
import {
  applyStrokes,
  cloneMask,
  combineMask,
  createMask,
  invertMask,
  maskToPng,
  morphBox,
  pngToRgba,
} from '../editor/maskOps';
import type { MaskBuffer } from '../editor/maskOps';

// ---- مدخلات/مخرجات المحرك (مرآة ظرف v1 ناقص عضو create) ----

/** عملية تطبيق واحدة — تسع عمليات (الإنشاء يتم عبر createMaskDocument) */
export type MaskEditInput =
  | { change: 'stroke'; params: { strokes: MaskStroke[]; combine: MaskCombineOp } }
  | { change: 'invert'; params: Record<string, never> }
  | { change: 'merge'; params: { sourceDocumentId: string } }
  | { change: 'subtract'; params: { sourceDocumentId: string } }
  | { change: 'expand'; params: { radius: number } }
  | { change: 'shrink'; params: { radius: number } }
  | { change: 'feather'; params: { radius: number } }
  | { change: 'erase'; params: { strokes: MaskStroke[] } }
  | { change: 'restore'; params: { restoreFrom: number } };

export interface MaskEditOptions {
  actor: 'user' | 'agent';
  /** قناع حماية يُطرح من نتيجة كل عملية (عدا restore — تفرّع بايتي) */
  protectDocumentId?: string | null;
  /** تجاوز صريح لقفل المنطقة (لا يجدي مع invert أبداً) */
  overrideLocked?: boolean;
  /** مبرر إلزامي للتحرير المباشر لمستند kind='protect' */
  rationale?: string;
}

export interface CreateMaskDocumentInput {
  pageId: string;
  regionId?: string | null;
  kind: MaskDocumentKind;
  imageHash: string;
  width: number;
  height: number;
  actor: 'user' | 'agent';
}

export interface MaskPreview {
  png: Uint8Array;
  version: number;
  paintedPx: number | null;
  width: number;
  height: number;
  contentHash: string;
}

export interface MaskDocumentState {
  document: MaskDocumentRow;
  activeVersionId: string | null;
  regionLocked: boolean | null;
  versionCount: number;
}

// ---- صفوف خام (مرآة أعمدة المخطط) ----

interface DocumentRaw {
  id: string; page_id: string; region_id: string | null; kind: string;
  image_hash: string; width: number; height: number; current_version_id: string | null;
  created_at: string; updated_at: string;
}

interface ActiveVersionRaw {
  id: string; version: number; asset_id: string | null; painted_px: number | null;
  file_path: string; asset_width: number; asset_height: number;
}

interface VersionListRaw {
  id: string; document_id: string; version: number; asset_id: string | null;
  parent_version_id: string | null; strokes: unknown; painted_px: number | null;
  author: string; created_at: string;
}

// ---- أدوات داخلية ----

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function loadDocumentRow(db: Database.Database, documentId: string): MaskDocumentRow | undefined {
  const r = db
    .prepare(
      `SELECT id, page_id, region_id, kind, image_hash, width, height, current_version_id,
              created_at, updated_at
       FROM mask_documents WHERE id = ?`,
    )
    .get(documentId) as DocumentRaw | undefined;
  if (!r) return undefined;
  return {
    id: r.id, pageId: r.page_id, regionId: r.region_id, kind: r.kind as MaskDocumentKind,
    imageHash: r.image_hash, width: r.width, height: r.height,
    currentVersionId: r.current_version_id, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function loadActiveVersion(db: Database.Database, versionId: string): ActiveVersionRaw | undefined {
  return db
    .prepare(
      `SELECT v.id AS id, v.version AS version, v.asset_id AS asset_id, v.painted_px AS painted_px,
              a.file_path AS file_path, a.width AS asset_width, a.height AS asset_height
       FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id WHERE v.id = ?`,
    )
    .get(versionId) as ActiveVersionRaw | undefined;
}

function loadVersionByNumber(
  db: Database.Database,
  documentId: string,
  version: number,
): ActiveVersionRaw | undefined {
  return db
    .prepare(
      `SELECT v.id AS id, v.version AS version, v.asset_id AS asset_id, v.painted_px AS painted_px,
              a.file_path AS file_path, a.width AS asset_width, a.height AS asset_height
       FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id
       WHERE v.document_id = ? AND v.version = ?`,
    )
    .get(documentId, version) as ActiveVersionRaw | undefined;
}

/** قفل المنطقة: null حين لا منطقة أو صف المنطقة مفقود */
function readRegionLocked(db: Database.Database, regionId: string): boolean | null {
  const r = db.prepare('SELECT locked FROM regions WHERE id = ?').get(regionId) as
    | { locked: number }
    | undefined;
  return r === undefined ? null : r.locked === 1;
}

/** قراءة الأصل النشطة وفكّها إلى عرض ثنائي (ألفا ≥128 ⇒ 255 — الحدّ شامل) بأبعاد المرساة */
async function decodeBinaryRaster(
  projectDir: string,
  filePath: string,
  anchorW: number,
  anchorH: number,
): Promise<MaskBuffer> {
  const raw = new Uint8Array(readFileSync(join(projectDir, filePath)));
  const { width, height, rgba } = await pngToRgba(raw);
  if (width !== anchorW || height !== anchorH) {
    throw new Error(`IMAGE_DIMS_INVALID:${width}x${height}vs${anchorW}x${anchorH}`);
  }
  const buf = createMask(width, height);
  for (let i = 0; i < buf.data.length; i++) {
    buf.data[i] = rgba[i * 4 + 3]! >= 128 ? 255 : 0;
  }
  return buf;
}

/** النسخة النشطة لمستند آخر كعرض ثنائي بأبعاد المرساة (لمصادر الدمج وأقنعة الحماية) */
async function loadDocumentBinary(
  db: Database.Database,
  projectDir: string,
  documentId: string,
  anchorW: number,
  anchorH: number,
): Promise<MaskBuffer> {
  const doc = db
    .prepare('SELECT id, current_version_id FROM mask_documents WHERE id = ?')
    .get(documentId) as { id: string; current_version_id: string | null } | undefined;
  if (!doc) throw new Error(`MASK_DOCUMENT_NOT_FOUND:${documentId}`);
  if (!doc.current_version_id) throw new Error(`MASK_VERSION_NOT_FOUND:${documentId}`);
  const active = loadActiveVersion(db, doc.current_version_id);
  if (!active) throw new Error(`MASK_VERSION_NOT_FOUND:${doc.current_version_id}`);
  return decodeBinaryRaster(projectDir, active.file_path, anchorW, anchorH);
}

/** أصل الصفحة المرساة — قراءة فقط لضربات wand (لا يُكتب أبداً).
 *  الحسم المركزي 07-8: الاستيراد الحقيقي يخزّن original_path مطلقاً (importService.ts:215،
 *  وruntime.ts يقرؤه مباشرة) — فالضمّ مع مجلد المشروع كان يسبّب مساراً مزدوجاً يكسر wand
 *  على أي صفحة مستوردة فعلية. المسار المطلق يُستعمل كما هو، والنسبي يُضمّ كمّا كان. */
async function loadWandImage(
  db: Database.Database,
  projectDir: string,
  pageId: string,
): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  const page = db
    .prepare('SELECT original_path AS originalPath, width, height FROM pages WHERE id = ?')
    .get(pageId) as { originalPath: string; width: number; height: number } | undefined;
  if (!page) throw new Error(`MASK_ORIGINAL_NOT_FOUND:${pageId}`);
  const resolved = isAbsolute(page.originalPath) ? page.originalPath : join(projectDir, page.originalPath);
  try {
    return await pngToRgba(new Uint8Array(readFileSync(resolved)));
  } catch {
    // ملف الأصل مفقود أو غير قابل للفك ⇒ نفس الكود المصنَّف
    throw new Error(`MASK_ORIGINAL_NOT_FOUND:${pageId}`);
  }
}

/** نصف القطر صحيح ضمن 1..100 فقط */
function requireRadius(radius: number): void {
  if (!Number.isInteger(radius) || radius < 1 || radius > 100) {
    throw new Error(`MASK_RADIUS_INVALID:${radius}`);
  }
}

function countPainted(data: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < data.length; i++) if (data[i]! > 0) n++;
  return n;
}

function countAlphaPainted(data: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < data.length; i++) if (data[i]! >= 128) n++;
  return n;
}

function toEnvelope(edit: MaskEditInput): MaskEditEnvelope {
  // الإدخال مرآة الظرف ناقص حقل v — التوكيد النوعي يكفي (لا تحويل محتوى)
  return { v: 1, change: edit.change, params: edit.params } as MaskEditEnvelope;
}

function parseStrokes(raw: unknown): unknown[] {
  // العمود نصي JSON — الفساد يُعامل كمصفوفة فارغة (السقوط الآمن)
  try {
    const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * التنعيم المعتمد: E_0=B و E_k=morphBox(E_{k-1},1,false)؛ D_0=B و D_k=morphBox(D_{k-1},1,true).
 * العمق الموقّع s(p): داخل B ⇒ أكبر k بـ p∈E_k؛ خارج B داخل D_r ⇒ −(أصغر j≥1 بـ p∈D_j)؛
 * وإلا خارج النطاق (صفر). α(p)=25+round(205·(s+r)/(2r)) — مخزن ألفا رمادي 0..255.
 */
function featherMask(base: MaskBuffer, radius: number): MaskBuffer {
  const n = base.width * base.height;
  // سلسلة التآكل: depthE[i] = أكبر k بحيث p∈E_k (تبقى من E_0)
  const E = cloneMask(base);
  const depthE = new Int16Array(n);
  for (let k = 1; k <= radius; k++) {
    morphBox(E, 1, false);
    for (let i = 0; i < n; i++) if (E.data[i]! > 0) depthE[i] = k;
  }
  // سلسلة التمدد: depthD[i] = أصغر j≥1 بحيث p∈D_j (للبكسلات خارج B فقط)
  const D = cloneMask(base);
  const depthD = new Int16Array(n);
  for (let k = 1; k <= radius; k++) {
    morphBox(D, 1, true);
    for (let i = 0; i < n; i++) {
      if (base.data[i]! === 0 && depthD[i] === 0 && D.data[i]! > 0) depthD[i] = k;
    }
  }
  const alpha = createMask(base.width, base.height);
  for (let i = 0; i < n; i++) {
    let s: number | null = null;
    if (base.data[i]! > 0) s = depthE[i]!;
    else if (depthD[i]! > 0) s = -depthD[i]!;
    if (s === null) {
      alpha.data[i] = 0; // خارج نطاق التنعيم
      continue;
    }
    const a = 25 + Math.round((205 * (s + radius)) / (2 * radius));
    alpha.data[i] = Math.max(0, Math.min(255, a));
  }
  return alpha;
}

// ---- الواجهة العامة ----

/** إنشاء مستند قناع + بذر v1 فارغة (create) — كتابة واحدة للمخزن */
export async function createMaskDocument(
  db: Database.Database,
  projectDir: string,
  input: CreateMaskDocumentInput,
): Promise<{ document: MaskDocumentRow; version: MaskVersionRow }> {
  const document = insertMaskDocument(db, {
    pageId: input.pageId,
    regionId: input.regionId,
    kind: input.kind,
    imageHash: input.imageHash,
    width: input.width,
    height: input.height,
  });
  const png = await maskToPng(createMask(input.width, input.height));
  const version = insertMaskVersion(db, projectDir, {
    documentId: document.id,
    version: 1,
    png,
    width: input.width,
    height: input.height,
    sourceImageHash: input.imageHash,
    sourceWidth: input.width,
    sourceHeight: input.height,
    strokes: [{ v: 1, change: 'create', params: {} }],
    paintedPx: 0,
    author: input.actor,
    parentVersionId: null,
  });
  // رأس المستند صار يشير إلى v1 (حدّثه المخزن داخل معاملته) — نعيده صادقاً
  return { document: { ...document, currentVersionId: version.id }, version };
}

/** تطبيق عملية تعديل واحدة وترقيمها كإصدار لاحق — يعيد الكيان بتغيير صادق من الظرف */
export async function applyMaskEdit(
  db: Database.Database,
  projectDir: string,
  documentId: string,
  edit: MaskEditInput,
  opts: MaskEditOptions,
): Promise<MaskVersion> {
  // (1) صف المستند — المرساة (width/height/image_hash)
  const docRow = loadDocumentRow(db, documentId);
  if (!docRow) throw new Error(`MASK_DOCUMENT_NOT_FOUND:${documentId}`);
  const anchorW = docRow.width;
  const anchorH = docRow.height;

  // (2) النسخة النشطة عبر current_version_id (مضمومة مع مسار الأصل)
  if (!docRow.currentVersionId) throw new Error(`MASK_VERSION_NOT_FOUND:${documentId}`);
  const active = loadActiveVersion(db, docRow.currentVersionId);
  if (!active) throw new Error(`MASK_VERSION_NOT_FOUND:${docRow.currentVersionId}`);

  // (3)+(4) فكّ النسخة النشطة إلى عرض ثنائي في MaskBuffer جديد (ألفا ≥128 شاملة)
  const buf = await decodeBinaryRaster(projectDir, active.file_path, anchorW, anchorH);

  // (5) قفل المنطقة: invert مرفوض دائماً (لا تجاوز)، restore مسموح، البقية بتجاوز صريح
  if (docRow.regionId !== null) {
    const locked = readRegionLocked(db, docRow.regionId);
    if (locked === true) {
      const code = `MASK_REGION_LOCKED:${docRow.regionId}`;
      if (edit.change === 'invert') throw new Error(code);
      if (edit.change !== 'restore' && opts.overrideLocked !== true) throw new Error(code);
    }
  }

  // (6)+(7) تنفيذ العملية — feather تستبدل المخزن بمنحدر ألفا؛ restore تتفرّع بايتياً
  let result: MaskBuffer = buf;
  let restoreBytes: Uint8Array | null = null;
  let paintedPx: number | null = null;
  switch (edit.change) {
    case 'stroke': {
      const needsOriginal = edit.params.strokes.some((s) => s.tool === 'wand' && s.seed !== undefined);
      const wandImage = needsOriginal ? await loadWandImage(db, projectDir, docRow.pageId) : undefined;
      // applyStrokes يرجع مخزناً جديداً (يعمل على نسخة) — النتيجة هي المرجع الجديد
      result = applyStrokes(buf, edit.params.strokes, edit.params.combine, wandImage);
      break;
    }
    case 'erase': {
      if (edit.params.strokes.some((s) => s.tool === 'eraser')) {
        throw new Error('MASK_ERASE_TOOL_INVALID');
      }
      result = applyStrokes(buf, edit.params.strokes, 'subtract');
      break;
    }
    case 'invert': {
      invertMask(buf);
      break;
    }
    case 'merge':
    case 'subtract': {
      const srcDoc = db
        .prepare('SELECT id, page_id, current_version_id FROM mask_documents WHERE id = ?')
        .get(edit.params.sourceDocumentId) as
        | { id: string; page_id: string; current_version_id: string | null }
        | undefined;
      if (!srcDoc) throw new Error(`MASK_DOCUMENT_NOT_FOUND:${edit.params.sourceDocumentId}`);
      if (srcDoc.page_id !== docRow.pageId) {
        throw new Error(`MASK_SOURCE_PAGE_MISMATCH:${srcDoc.page_id}:${docRow.pageId}`);
      }
      if (!srcDoc.current_version_id) {
        throw new Error(`MASK_VERSION_NOT_FOUND:${edit.params.sourceDocumentId}`);
      }
      const srcActive = loadActiveVersion(db, srcDoc.current_version_id);
      if (!srcActive) throw new Error(`MASK_VERSION_NOT_FOUND:${srcDoc.current_version_id}`);
      const src = await decodeBinaryRaster(projectDir, srcActive.file_path, anchorW, anchorH);
      combineMask(buf, src, edit.change);
      break;
    }
    case 'expand': {
      requireRadius(edit.params.radius);
      morphBox(buf, edit.params.radius, true);
      break;
    }
    case 'shrink': {
      requireRadius(edit.params.radius);
      morphBox(buf, edit.params.radius, false);
      break;
    }
    case 'feather': {
      requireRadius(edit.params.radius);
      result = featherMask(buf, edit.params.radius);
      break;
    }
    case 'restore': {
      const k = edit.params.restoreFrom;
      if (!Number.isInteger(k) || k < 1 || k > active.version || k === active.version) {
        throw new Error(`MASK_RESTORE_NOOP:${k}`);
      }
      const old = loadVersionByNumber(db, documentId, k);
      if (!old) throw new Error(`MASK_VERSION_NOT_FOUND:${documentId}:${k}`);
      // (9) للتفرّع البايتي: الأبعاد من عمودي الأصل المسجلين
      if (old.asset_width !== anchorW || old.asset_height !== anchorH) {
        throw new Error(`IMAGE_DIMS_INVALID:${old.asset_width}x${old.asset_height}vs${anchorW}x${anchorH}`);
      }
      // تفرّع بايتي: البايتات كما هي — لا فك/ترميز ولا قصّ حماية؛ painted_px كما هو
      restoreBytes = new Uint8Array(readFileSync(join(projectDir, old.file_path)));
      paintedPx = old.painted_px;
      break;
    }
  }

  // (8) قصّ الحماية — يطرح قناع الحماية من النتيجة (لـ feather يطرح من قيم ألفا نفسها)
  if (edit.change !== 'restore' && opts.protectDocumentId) {
    const protect = await loadDocumentBinary(db, projectDir, opts.protectDocumentId, anchorW, anchorH);
    combineMask(result, protect, 'subtract');
  }

  // (9) تأكيد أبعاد المرساة (دفاعي — كل المسارات أعلاه مفروض عليها)
  if (result.width !== anchorW || result.height !== anchorH) {
    throw new Error(`IMAGE_DIMS_INVALID:${result.width}x${result.height}vs${anchorW}x${anchorH}`);
  }

  // (10) paintedPx: data>0 — عدا feather (عرض α≥128) وrestore (القيمة القديمة كما هي)
  if (edit.change === 'feather') paintedPx = countAlphaPainted(result.data);
  else if (edit.change !== 'restore') paintedPx = countPainted(result.data);

  // (11) التحرير المباشر لمستند حماية يستلزم مبرراً صريحاً غير فارغ
  if (
    docRow.kind === 'protect' &&
    (edit.change === 'stroke' ||
      edit.change === 'erase' ||
      edit.change === 'expand' ||
      edit.change === 'shrink' ||
      edit.change === 'feather') &&
    (opts.rationale ?? '').trim().length === 0
  ) {
    throw new Error('MASK_PROTECT_RATIONALE_REQUIRED');
  }

  // (12) ترميز النتيجة (restore يمرّر بايتاته كما هي) ثم كتابة النسخة عبر المخزن
  const png: Uint8Array = restoreBytes !== null ? restoreBytes : await maskToPng(result);
  const envelope = toEnvelope(edit);
  const versionRow = insertMaskVersion(db, projectDir, {
    documentId,
    version: active.version + 1,
    png,
    width: anchorW,
    height: anchorH,
    sourceImageHash: docRow.imageHash,
    sourceWidth: anchorW,
    sourceHeight: anchorH,
    strokes: [envelope],
    paintedPx,
    author: opts.actor,
    parentVersionId: active.id,
  });

  // (13) تحقق دفاعي: السلسلة تقدّمت نسخة واحدة والرأس يشير إلى الجديدة
  const verifyRow = db
    .prepare('SELECT version FROM mask_versions WHERE id = ?')
    .get(versionRow.id) as { version: number } | undefined;
  const headRow = db
    .prepare('SELECT current_version_id FROM mask_documents WHERE id = ?')
    .get(documentId) as { current_version_id: string | null } | undefined;
  if (
    !verifyRow ||
    verifyRow.version !== active.version + 1 ||
    !headRow ||
    headRow.current_version_id !== versionRow.id
  ) {
    throw new Error('MASK_CHAIN_DIVERGED');
  }

  // (14) الكيان بتغيير صادق من الظرف المخزّن
  return {
    id: versionRow.id,
    documentId: versionRow.documentId,
    version: versionRow.version,
    assetId: versionRow.assetId ?? '',
    change: envelope.change,
    strokes: versionRow.strokes,
    paintedPx: versionRow.paintedPx,
    actor: opts.actor,
    parentVersionId: versionRow.parentVersionId,
    createdAt: versionRow.createdAt,
  };
}

/** معاينة النسخة النشطة: البايتات كما هي (لا عتبة — منحدرات feather تمر كما هي) */
export async function getMaskPreview(
  db: Database.Database,
  projectDir: string,
  documentId: string,
): Promise<MaskPreview | null> {
  const document = loadDocumentRow(db, documentId);
  if (!document || !document.currentVersionId) return null;
  const active = loadActiveVersion(db, document.currentVersionId);
  if (!active) return null;
  const png = new Uint8Array(readFileSync(join(projectDir, active.file_path)));
  return {
    png,
    version: active.version,
    paintedPx: active.painted_px,
    width: active.asset_width,
    height: active.asset_height,
    contentHash: sha256Hex(png),
  };
}

/** كل إصدارات المستند تصاعدياً — التغيير من فكّ الظرف (السقوط الآمن create) */
export function listMaskVersions(db: Database.Database, documentId: string): MaskVersion[] {
  const rows = db
    .prepare(
      `SELECT id, document_id, version, asset_id, parent_version_id, strokes, painted_px,
              author, created_at
       FROM mask_versions WHERE document_id = ? ORDER BY version ASC`,
    )
    .all(documentId) as VersionListRaw[];
  return rows.map((r) => {
    const strokes = parseStrokes(r.strokes);
    const { change } = decodeEnvelope(strokes);
    return {
      id: r.id,
      documentId: r.document_id,
      version: r.version,
      assetId: r.asset_id ?? '',
      change,
      strokes,
      paintedPx: r.painted_px,
      actor: r.author as MaskVersion['actor'],
      parentVersionId: r.parent_version_id,
      createdAt: r.created_at,
    };
  });
}

/** حالة المستند: الصف + رأس السلسلة + قفل المنطقة + عدد الإصدارات */
export function getMaskDocumentState(
  db: Database.Database,
  documentId: string,
): MaskDocumentState | null {
  const document = loadDocumentRow(db, documentId);
  if (!document) return null;
  const regionLocked = document.regionId === null ? null : readRegionLocked(db, document.regionId);
  const countRow = db
    .prepare('SELECT COUNT(*) AS n FROM mask_versions WHERE document_id = ?')
    .get(documentId) as { n: number };
  return {
    document,
    activeVersionId: document.currentVersionId,
    regionLocked,
    versionCount: countRow.n,
  };
}
