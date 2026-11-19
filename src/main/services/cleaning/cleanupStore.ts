// CleanupStore — مخزن نموذج بيانات التنظيف الموحد (STAGE 05 · PHASE 05 · FR-T5-005/006)
// دوال حرّة db-first (نمط projectService — لا إلكترون: تُختبر في Node مباشرة): كل مدخل
// يمرّ على مدقّقات shared/cleaning/validation قبل لمس القرص/القاعدة، والفساد يُرفض
// بصوت عالٍ بأكواد مصنَّفة (INVALID_INPUT:CODE@field,…)؛ النقطيات تُكتب <file>.tmp ثم
// rename (كتابة واحدة — لا دهس لملف قائم ولا OR REPLACE ولا base64 إطلاقاً)؛
// المسارات POSIX نسبية تُبنى حصراً من مقاطع معرفات مُحرَّسة ([\w:.-]) تحت مجلد
// المشروع؛ والحالات تتبع آلة الانتقال المجمدة حرفياً (آخر حرّيس للحقيقة).
import type Database from 'better-sqlite3';
import { appendMemoryDecision } from '../memory/memoryEngine';
import { enqueueReviewItem } from '../queue/queueStore';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { jsonParse, newId } from '../../db/database';
import type {
  Artifact,
  CleanupIntent,
  CleanupIntentEntity,
  CleanupJob,
  CleanupMethod,
  CleanupStatus,
  MaskDocument,
  MaskDocumentKind,
  MaskVersion,
  RegionRef,
  Review,
} from '../../../shared/cleaning/model';
import { canTransition, isTerminalCleanupStatus } from '../../../shared/cleaning/model';
import type { CleanupValidationIssue } from '../../../shared/cleaning/validation';
import {
  validateArtifact,
  validateCleanupJob,
  validateImageVersionRef,
  validateIntent,
  validateMaskDocument,
  validateMaskVersion,
  validateReview,
} from '../../../shared/cleaning/validation';

// ---- الصفوف (camelCase — مرآة جداول المخطط v3؛ projectId يُحقن عند القراءة
//      كنمط listHistory/listFontProfiles: لا عمود project_id في قاعدة لكل مشروع) ----

export interface CleanupJobRow {
  id: string; projectId: string; pageId: string;
  scope: 'region' | 'page' | 'batch';
  regionIds: string[]; intent: CleanupIntent; method: CleanupMethod; status: CleanupStatus;
  imageHash: string; request: Record<string, unknown>;
  providerId: string | null; providerMeta: Record<string, unknown>; costUsd: number | null;
  error: string | null;
  createdAt: string; updatedAt: string; startedAt: string | null; endedAt: string | null;
}

export interface MaskDocumentRow {
  id: string; pageId: string; regionId: string | null; kind: MaskDocumentKind;
  imageHash: string; width: number; height: number; currentVersionId: string | null;
  createdAt: string; updatedAt: string;
}

export interface MaskAssetRow {
  id: string; pageId: string; filePath: string; sha256: string;
  width: number; height: number; mime: string; bytes: number; createdAt: string;
}

export interface MaskVersionRow {
  id: string; documentId: string; version: number; assetId: string | null;
  parentVersionId: string | null; sourceImageHash: string;
  sourceWidth: number; sourceHeight: number;
  strokes: unknown[]; paintedPx: number | null; author: string; createdAt: string;
}

export interface CleanupArtifactRow {
  id: string; jobId: string; pageId: string; regionId: string | null;
  role: 'clean' | 'repair' | 'mask' | 'diff';
  status: 'CANDIDATE' | 'REVIEW_REQUIRED' | 'ACCEPTED' | 'REJECTED' | 'FAILED';
  filePath: string; sha256: string; width: number; height: number; mime: string;
  inputHash: string; maskVersionId: string | null; providerId: string | null;
  providerMeta: Record<string, unknown>; costUsd: number | null;
  createdAt: string; acceptedAt: string | null; supersededBy: string | null;
}

export interface CleanupReviewRow {
  id: string; artifactId: string; decision: 'ACCEPTED' | 'REJECTED';
  reason: string | null; issues: unknown[]; reviewer: string; reviewedAt: string;
}

export interface CleanupState {
  jobs: CleanupJobRow[]; maskDocuments: MaskDocumentRow[]; maskAssets: MaskAssetRow[];
  maskVersions: MaskVersionRow[]; artifacts: CleanupArtifactRow[]; reviews: CleanupReviewRow[];
}

// ---- مدخلات الإدراج (المعرف اختياري → newId عند غيابه) ----

export interface CleanupJobInsert {
  id?: string; projectId: string; pageId: string;
  scope: CleanupJobRow['scope']; regionIds: string[];
  intent: CleanupIntent; method: CleanupMethod; imageHash: string;
  request?: Record<string, unknown>; providerId?: string | null;
  providerMeta?: Record<string, unknown>; costUsd?: number | null;
}

export interface MaskDocumentInsert {
  id?: string; pageId: string; regionId?: string | null; kind: MaskDocumentKind;
  imageHash: string; width: number; height: number;
}

export interface MaskVersionInsert {
  documentId: string; version: number; png: Uint8Array;
  width: number; height: number;
  sourceImageHash: string; sourceWidth: number; sourceHeight: number;
  strokes?: unknown[]; paintedPx?: number | null;
  author: 'user' | 'agent'; parentVersionId?: string | null;
}

export interface CleanupArtifactInsert {
  jobId: string; pageId: string; regionId?: string | null; role: CleanupArtifactRow['role'];
  png: Uint8Array; width: number; height: number; inputHash: string;
  maskVersionId?: string | null; providerId?: string | null;
  providerMeta?: Record<string, unknown>; costUsd?: number | null;
}

export interface CleanupReviewInsert {
  decision: 'ACCEPTED' | 'REJECTED'; reviewer: 'user' | 'agent' | 'editor';
  reason?: string | null; issues?: unknown[];
}

// ---- أدوات داخلية (لا تُصدَّر) ----

/** مرآة ID_RE المجمد في validation.ts (خاص بالوحدة هناك) — محارف المعرفات [\w:.-] */
const ID_SEGMENT_RE = /^[\w:.-]{1,128}$/;
/** مرآة HASH_RE المجمد — بصمات سداسية عشرية بطول [8..128] */
const HASH_RE = /^[0-9a-f]{8,128}$/i;

const MASKS_DIR = 'assets/masks';
const CANDIDATES_DIR = 'assets/cleanup/candidates';
const ACCEPTED_DIR = 'assets/cleanup/accepted';

function maskAssetPath(documentId: string, version: number): string {
  return `${MASKS_DIR}/${documentId}/v${version}.png`;
}
function candidatePath(jobId: string, pageId: string): string {
  return `${CANDIDATES_DIR}/${jobId}/${pageId}.png`;
}
function acceptedPath(pageId: string, artifactId: string): string {
  return `${ACCEPTED_DIR}/${pageId}/${artifactId}.png`;
}

function issuesText(issues: CleanupValidationIssue[]): string {
  return issues.map((i) => `${i.code}@${i.field}`).join(',');
}

function requireValid(issues: CleanupValidationIssue[]): void {
  if (issues.length > 0) throw new Error(`INVALID_INPUT:${issuesText(issues)}`);
}

/** فحص محارف معرف واحد بنفس مجموعة الأكواد المجمدة (ID_INVALID) */
function idIssues(v: unknown, field: string): CleanupValidationIssue[] {
  return typeof v === 'string' && ID_SEGMENT_RE.test(v) ? [] : [{ code: 'ID_INVALID', field }];
}

function requireValidId(v: unknown, field: string): void {
  requireValid(idIssues(v, field));
}

function hashIssues(v: unknown, field: string): CleanupValidationIssue[] {
  return typeof v === 'string' && HASH_RE.test(v) ? [] : [{ code: 'HASH_INVALID', field }];
}

/** كلفة منتهية غير سالبة أو null — نفس دلالة COST_INVALID المجمدة */
function costIssues(v: unknown, field: string): CleanupValidationIssue[] {
  if (v === null || v === undefined) return [];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? [] : [{ code: 'COST_INVALID', field }];
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** كتابة واحدة: <file>.tmp ثم rename — التصادم يُرفض قبل النداء (يحرسه المنادون) */
function writeOnce(absPath: string, bytes: Uint8Array): void {
  const tmp = `${absPath}.tmp`;
  writeFileSync(tmp, bytes);
  renameSync(tmp, absPath);
}

// ---- الصفوف الخام (snake_case كما تُقرأ من القاعدة) + المُخطِّطات ----

interface CleanupJobRaw {
  id: string; page_id: string; scope: string; region_ids: string; intent: string;
  method: string; status: string; image_hash: string; request: string;
  provider_id: string | null; provider_meta: string; cost_usd: number | null;
  error: string | null; created_at: string; updated_at: string;
  started_at: string | null; ended_at: string | null;
}
interface MaskDocumentRaw {
  id: string; page_id: string; region_id: string | null; kind: string; image_hash: string;
  width: number; height: number; current_version_id: string | null;
  created_at: string; updated_at: string;
}
interface MaskAssetRaw {
  id: string; page_id: string; file_path: string; sha256: string; width: number;
  height: number; mime: string; bytes: number; created_at: string;
}
interface MaskVersionRaw {
  id: string; document_id: string; version: number; asset_id: string | null;
  parent_version_id: string | null; source_image_hash: string; source_width: number;
  source_height: number; strokes: string; painted_px: number | null; author: string;
  created_at: string;
}
interface CleanupArtifactRaw {
  id: string; job_id: string; page_id: string; region_id: string | null; role: string;
  status: string; file_path: string; sha256: string; width: number; height: number;
  mime: string; input_hash: string; mask_version_id: string | null; provider_id: string | null;
  provider_meta: string; cost_usd: number | null; created_at: string;
  accepted_at: string | null; superseded_by: string | null;
}
interface CleanupReviewRaw {
  id: string; artifact_id: string; decision: string; reason: string | null;
  issues: string; reviewer: string; reviewed_at: string;
}

function mapCleanupJob(r: CleanupJobRaw, projectId: string): CleanupJobRow {
  return {
    id: r.id, projectId, pageId: r.page_id, scope: r.scope as CleanupJobRow['scope'],
    regionIds: jsonParse<string[]>(r.region_ids, []),
    intent: r.intent as CleanupIntent, method: r.method as CleanupMethod,
    status: r.status as CleanupStatus, imageHash: r.image_hash,
    request: jsonParse<Record<string, unknown>>(r.request, {}),
    providerId: r.provider_id, providerMeta: jsonParse<Record<string, unknown>>(r.provider_meta, {}),
    costUsd: r.cost_usd, error: r.error,
    createdAt: r.created_at, updatedAt: r.updated_at, startedAt: r.started_at, endedAt: r.ended_at,
  };
}
function mapMaskDocument(r: MaskDocumentRaw): MaskDocumentRow {
  return {
    id: r.id, pageId: r.page_id, regionId: r.region_id, kind: r.kind as MaskDocumentKind,
    imageHash: r.image_hash, width: r.width, height: r.height,
    currentVersionId: r.current_version_id, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
function mapMaskAsset(r: MaskAssetRaw): MaskAssetRow {
  return {
    id: r.id, pageId: r.page_id, filePath: r.file_path, sha256: r.sha256,
    width: r.width, height: r.height, mime: r.mime, bytes: r.bytes, createdAt: r.created_at,
  };
}
function mapMaskVersion(r: MaskVersionRaw): MaskVersionRow {
  return {
    id: r.id, documentId: r.document_id, version: r.version, assetId: r.asset_id,
    parentVersionId: r.parent_version_id, sourceImageHash: r.source_image_hash,
    sourceWidth: r.source_width, sourceHeight: r.source_height,
    strokes: jsonParse<unknown[]>(r.strokes, []), paintedPx: r.painted_px,
    author: r.author, createdAt: r.created_at,
  };
}
function mapCleanupArtifact(r: CleanupArtifactRaw): CleanupArtifactRow {
  return {
    id: r.id, jobId: r.job_id, pageId: r.page_id, regionId: r.region_id,
    role: r.role as CleanupArtifactRow['role'], status: r.status as CleanupArtifactRow['status'],
    filePath: r.file_path, sha256: r.sha256, width: r.width, height: r.height, mime: r.mime,
    inputHash: r.input_hash, maskVersionId: r.mask_version_id, providerId: r.provider_id,
    providerMeta: jsonParse<Record<string, unknown>>(r.provider_meta, {}), costUsd: r.cost_usd,
    createdAt: r.created_at, acceptedAt: r.accepted_at, supersededBy: r.superseded_by,
  };
}
function mapCleanupReview(r: CleanupReviewRaw): CleanupReviewRow {
  return {
    id: r.id, artifactId: r.artifact_id, decision: r.decision as CleanupReviewRow['decision'],
    reason: r.reason, issues: jsonParse<unknown[]>(r.issues, []),
    reviewer: r.reviewer, reviewedAt: r.reviewed_at,
  };
}

// ---- مهمات التنظيف ----

/** إدراج مهمة: حرّيس كامل قبل الكتابة (كيان المهمة المشترك + كيان النية بمنطقة
 *  محايدة — الصف يحمل معرفات المناطق فقط) ثم مرساة البصمة بأبعاد الصفحة الحقيقية
 *  من جدول pages (FR-T5-006)؛ غياب الصفحة يُرفض رسماً قبل أن تتكلم القاعدة. */
export function insertCleanupJob(db: Database.Database, input: CleanupJobInsert): CleanupJobRow {
  const id = input.id ?? newId('cj');
  const now = new Date().toISOString();
  const regionStubs: RegionRef[] = (Array.isArray(input.regionIds) ? input.regionIds : []).map(
    (regionId) => ({
      pageId: input.pageId, regionId, version: 0, regionType: 'dialogue', locked: false,
    }),
  );
  const issues: CleanupValidationIssue[] = [];
  const jobEntity: CleanupJob = {
    id, projectId: input.projectId, pageId: input.pageId, scope: input.scope, status: 'PENDING',
    regions: regionStubs, intentId: null, maskDocumentId: null,
    candidateArtifactId: null, acceptedArtifactId: null, error: null,
    createdAt: now, updatedAt: now, startedAt: null, endedAt: null,
  };
  issues.push(...validateCleanupJob(jobEntity).issues);
  if (!Array.isArray(input.regionIds)) {
    issues.push({ code: 'REGIONS_EMPTY_FOR_SCOPE', field: 'regionIds' });
  }
  // النية/الطريقة لا يحملهما كيان المهمة المشترك — منطقة محايدة ('-' صالح محارفياً)
  const intentEntity: CleanupIntentEntity = {
    id, kind: input.intent, method: input.method, tier: null, protectedAspects: [],
    notes: null, createdAt: now,
    region:
      regionStubs[0] ?? {
        pageId: input.pageId, regionId: '-', version: 0, regionType: 'dialogue', locked: false,
      },
  };
  issues.push(...validateIntent(intentEntity).issues);
  issues.push(...costIssues(input.costUsd ?? null, 'costUsd'));
  requireValid(issues); // فساد المدخل أولاً — بأكواد مصنَّفة قبل أي وصول للقاعدة
  const page = db
    .prepare(`SELECT width, height FROM pages WHERE id = ?`)
    .get(input.pageId) as { width: number; height: number } | undefined;
  if (!page) throw new Error(`PAGE_NOT_FOUND:${input.pageId}`);
  requireValid(
    validateImageVersionRef({
      pageId: input.pageId, lineage: 'original', version: 0, contentHash: input.imageHash,
      width: page.width, height: page.height,
    }),
  );
  const row: CleanupJobRow = {
    id, projectId: input.projectId, pageId: input.pageId, scope: input.scope,
    regionIds: input.regionIds, intent: input.intent, method: input.method,
    status: 'PENDING', imageHash: input.imageHash,
    request: input.request ?? {}, providerId: input.providerId ?? null,
    providerMeta: input.providerMeta ?? {}, costUsd: input.costUsd ?? null, error: null,
    createdAt: now, updatedAt: now, startedAt: null, endedAt: null,
  };
  db.prepare(
    `INSERT INTO cleanup_jobs (id, page_id, scope, region_ids, intent, method, status, image_hash,
       request, provider_id, provider_meta, cost_usd, error, created_at, updated_at, started_at, ended_at)
     VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, NULL, ?, ?, NULL, NULL)`,
  ).run(
    row.id, row.pageId, row.scope, JSON.stringify(row.regionIds), row.intent, row.method,
    row.imageHash, JSON.stringify(row.request), row.providerId, JSON.stringify(row.providerMeta),
    row.costUsd, row.createdAt, row.updatedAt,
  );
  return row;
}

export function getCleanupJob(db: Database.Database, id: string, projectId: string): CleanupJobRow | null {
  requireValidId(projectId, 'projectId');
  const r = db.prepare(`SELECT * FROM cleanup_jobs WHERE id = ?`).get(id) as CleanupJobRaw | undefined;
  return r ? mapCleanupJob(r, projectId) : null;
}

export function listCleanupJobs(db: Database.Database, pageId: string, projectId: string): CleanupJobRow[] {
  requireValidId(projectId, 'projectId');
  const rows = db
    .prepare(`SELECT * FROM cleanup_jobs WHERE page_id = ? ORDER BY created_at ASC, id ASC`)
    .all(pageId) as CleanupJobRaw[];
  return rows.map((r) => mapCleanupJob(r, projectId));
}

/** دفع حالة المهمة عبر الآلة المجمدة — الانتقال غير القانوني يُرفض بصوت عالٍ؛
 *  RUNNING يختم started_at إن كان فارغاً، والمحطات تختم ended_at. */
export function setCleanupJobStatus(db: Database.Database, id: string, to: CleanupStatus): void {
  const r = db
    .prepare(`SELECT status, started_at, ended_at FROM cleanup_jobs WHERE id = ?`)
    .get(id) as Pick<CleanupJobRaw, 'status' | 'started_at' | 'ended_at'> | undefined;
  if (!r) throw new Error(`JOB_NOT_FOUND:${id}`);
  const current = r.status as CleanupStatus;
  if (!canTransition(current, to)) throw new Error(`ILLEGAL_TRANSITION:${current}>${to}`);
  const now = new Date().toISOString();
  db.prepare(`UPDATE cleanup_jobs SET status = ?, updated_at = ?, started_at = ?, ended_at = ? WHERE id = ?`).run(
    to, now,
    to === 'RUNNING' && r.started_at === null ? now : r.started_at,
    isTerminalCleanupStatus(to) ? now : r.ended_at,
    id,
  );
}

// ---- وثائق/نسخ/أصول القناع ----

export function insertMaskDocument(db: Database.Database, input: MaskDocumentInsert): MaskDocumentRow {
  const id = input.id ?? newId('mdoc');
  const now = new Date().toISOString();
  // مرساة المستند هي حقول الإدخال ذاتها (بكر original v0 بأبعاد معلنة)
  const entity: MaskDocument = {
    id, pageId: input.pageId, regionId: input.regionId ?? null, kind: input.kind,
    imageVersion: {
      pageId: input.pageId, lineage: 'original', version: 0, contentHash: input.imageHash,
      width: input.width, height: input.height,
    },
    activeVersion: 0, createdAt: now, updatedAt: now,
  };
  requireValid(validateMaskDocument(entity).issues);
  const row: MaskDocumentRow = {
    id, pageId: input.pageId, regionId: input.regionId ?? null, kind: input.kind,
    imageHash: input.imageHash, width: input.width, height: input.height,
    currentVersionId: null, createdAt: now, updatedAt: now,
  };
  db.prepare(
    `INSERT INTO mask_documents (id, page_id, region_id, kind, image_hash, width, height,
       current_version_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
  ).run(row.id, row.pageId, row.regionId, row.kind, row.imageHash, row.width, row.height, row.createdAt, row.updatedAt);
  return row;
}

/** كتابة نسخة قناع: النقطية تُكتب مرة واحدة v<N>.png (تصادم الإصدار يُرفض قبل لمس
 *  القرص)؛ الأصل + النسخة + تحديث رأس المستند داخل معاملة واحدة؛ الإصدار صحيح ≥ 1
 *  (VERSION_NEGATIVE)؛ والمرساتان (مصدر original + نقطية القناع ببصمتها المحسوبة
 *  على سلالة mask-overlay) ورقيتان حقيقيتان لا حشو فيهما. */
export function insertMaskVersion(
  db: Database.Database,
  projectDir: string,
  input: MaskVersionInsert,
): MaskVersionRow {
  requireValidId(input.documentId, 'documentId');
  const doc = db
    .prepare(`SELECT id, page_id FROM mask_documents WHERE id = ?`)
    .get(input.documentId) as { id: string; page_id: string } | undefined;
  if (!doc) throw new Error(`MASK_DOCUMENT_NOT_FOUND:${input.documentId}`);
  const versionId = newId('mver');
  const assetId = newId('masset');
  const now = new Date().toISOString();
  const sha = sha256Hex(input.png);
  const issues: CleanupValidationIssue[] = [];
  // change محايد (الصف لا يحمل عمود change — قيمة صالحة لعبور الحرّيس فقط)
  const versionEntity: MaskVersion = {
    id: versionId, documentId: input.documentId, assetId, version: input.version,
    change: 'create', strokes: input.strokes ?? [], paintedPx: input.paintedPx ?? null,
    actor: input.author, parentVersionId: input.parentVersionId ?? null, createdAt: now,
  };
  issues.push(...validateMaskVersion(versionEntity).issues);
  issues.push(
    ...validateImageVersionRef({
      pageId: doc.page_id, lineage: 'original', version: 0, contentHash: input.sourceImageHash,
      width: input.sourceWidth, height: input.sourceHeight,
    }),
  );
  issues.push(
    ...validateImageVersionRef({
      pageId: doc.page_id, lineage: 'mask-overlay', version: input.version, contentHash: sha,
      width: input.width, height: input.height,
    }),
  );
  requireValid(issues);
  const rel = maskAssetPath(input.documentId, input.version);
  const abs = join(projectDir, rel);
  if (existsSync(abs)) throw new Error(`MASK_VERSION_EXISTS:${input.documentId}:${input.version}`);
  mkdirSync(join(projectDir, MASKS_DIR, input.documentId), { recursive: true });
  writeOnce(abs, input.png);
  const row: MaskVersionRow = {
    id: versionId, documentId: input.documentId, version: input.version, assetId,
    parentVersionId: input.parentVersionId ?? null, sourceImageHash: input.sourceImageHash,
    sourceWidth: input.sourceWidth, sourceHeight: input.sourceHeight,
    strokes: input.strokes ?? [], paintedPx: input.paintedPx ?? null,
    author: input.author, createdAt: now,
  };
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO mask_assets (id, page_id, file_path, sha256, width, height, mime, bytes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'image/png', ?, ?)`,
    ).run(assetId, doc.page_id, rel, sha, input.width, input.height, input.png.byteLength, row.createdAt);
    db.prepare(
      `INSERT INTO mask_versions (id, document_id, version, asset_id, parent_version_id, source_image_hash,
         source_width, source_height, strokes, painted_px, author, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      row.id, row.documentId, row.version, row.assetId, row.parentVersionId,
      row.sourceImageHash, row.sourceWidth, row.sourceHeight, JSON.stringify(row.strokes),
      row.paintedPx, row.author, row.createdAt,
    );
    db.prepare(`UPDATE mask_documents SET current_version_id = ?, updated_at = ? WHERE id = ?`).run(
      row.id, now, input.documentId,
    );
  });
  tx();
  return row;
}

// ---- مصنوعات التنظيف ومراجعاتها ----

/** تخزين مرشّح: مساره يُبنى من مقاطع المعرفات ويُحرَّس ضمن مدقق المصنوع المشترك
 *  (path/dims/mime/ids)؛ بصمة الدخل والكلفة بمرايا الأكواد المجمدة؛ والتصادم
 *  (نفس المهمة+الصفحة) يُرفض قبل لمس القرص (CANDIDATE_EXISTS). */
export function storeCleanupArtifact(
  db: Database.Database,
  projectDir: string,
  input: CleanupArtifactInsert,
): CleanupArtifactRow {
  requireValidId(input.jobId, 'jobId');
  requireValidId(input.pageId, 'pageId');
  const id = newId('cart');
  const now = new Date().toISOString();
  const sha = sha256Hex(input.png);
  const rel = candidatePath(input.jobId, input.pageId);
  const issues: CleanupValidationIssue[] = [];
  const artifactEntity: Artifact = {
    id, kind: input.role, jobId: input.jobId, regionId: input.regionId ?? null,
    path: rel, width: input.width, height: input.height, mimeType: 'image/png',
    parentArtifactId: null, resultId: null, createdAt: now,
  };
  issues.push(...validateArtifact(artifactEntity).issues);
  issues.push(...hashIssues(input.inputHash, 'inputHash'));
  issues.push(...costIssues(input.costUsd ?? null, 'costUsd'));
  if (input.maskVersionId != null) issues.push(...idIssues(input.maskVersionId, 'maskVersionId'));
  if (input.providerId != null) issues.push(...idIssues(input.providerId, 'providerId'));
  requireValid(issues);
  const abs = join(projectDir, rel);
  if (existsSync(abs)) throw new Error(`CANDIDATE_EXISTS:${input.jobId}:${input.pageId}`);
  mkdirSync(join(projectDir, CANDIDATES_DIR, input.jobId), { recursive: true });
  writeOnce(abs, input.png);
  const row: CleanupArtifactRow = {
    id, jobId: input.jobId, pageId: input.pageId, regionId: input.regionId ?? null,
    role: input.role, status: 'CANDIDATE', filePath: rel, sha256: sha,
    width: input.width, height: input.height, mime: 'image/png', inputHash: input.inputHash,
    maskVersionId: input.maskVersionId ?? null, providerId: input.providerId ?? null,
    providerMeta: input.providerMeta ?? {}, costUsd: input.costUsd ?? null,
    createdAt: now, acceptedAt: null, supersededBy: null,
  };
  db.prepare(
    `INSERT INTO cleanup_artifacts (id, job_id, page_id, region_id, role, status, file_path, sha256,
       width, height, mime, input_hash, mask_version_id, provider_id, provider_meta, cost_usd,
       created_at, accepted_at, superseded_by)
     VALUES (?, ?, ?, ?, ?, 'CANDIDATE', ?, ?, ?, ?, 'image/png', ?, ?, ?, ?, ?, ?, NULL, NULL)`,
  ).run(
    row.id, row.jobId, row.pageId, row.regionId, row.role, row.filePath, row.sha256,
    row.width, row.height, row.inputHash, row.maskVersionId, row.providerId,
    JSON.stringify(row.providerMeta), row.costUsd, row.createdAt,
  );
  return row;
}

/** تسجيل مراجعة: المرشّح يجب أن يكون CANDIDATE/REVIEW_REQUIRED؛ القبول (بترتيب
 *  المواصفة) يُزيح المقبول الحيّ السابق، ينسخ بايتات المرشّح إلى نسخة قرص مستقلة
 *  تحت accepted/، ثم يختم المصنوع مقبولاً؛ والرفض يختم rejected فقط. بعدها تُدفع
 *  مهمة الملك — يجب أن تكون REVIEW_REQUIRED سلفاً وشرعية انتقالها هي الحكم (رمي
 *  مقصود). حالة المصنوع تُخزَّن بالحروف الكبيرة (اتحاد الصف المجمد + افتراض المخطط
 *  'CANDIDATE') وفهرس المخطط الجزئي الحيّ-الواحد يطابقها بحالة 'ACCEPTED' كبيرة
 *  (تصحيح مركزي بعد أن وُلد بصيغة صغيرة خاملة) — فالحيّ الواحد مضمون مزدوجاً:
 *  بالفهرس الفريد الجزئي وبإزاحة المعاملة هنا. مقارنات القراءة تتسامح مع الحالتين.
 *  'editor' خارج جدول ACTORS المجمد (user/agent) لكنه ضمن اتحاد المواصفة — يُستبدل
 *  بالمحايد 'user' للتحقق المشترك وأي قيمة أخرى تُرفض بصوت عالٍ (ACTOR_INVALID). */
export function recordCleanupReview(
  db: Database.Database,
  projectDir: string,
  artifactId: string,
  input: CleanupReviewInsert,
): CleanupReviewRow {
  requireValidId(artifactId, 'artifactId');
  const artifact = db
    .prepare(`SELECT * FROM cleanup_artifacts WHERE id = ?`)
    .get(artifactId) as CleanupArtifactRaw | undefined;
  if (!artifact) throw new Error(`ARTIFACT_NOT_FOUND:${artifactId}`);
  const st = artifact.status.toUpperCase();
  if (st !== 'CANDIDATE' && st !== 'REVIEW_REQUIRED') {
    throw new Error(`ILLEGAL_REVIEW_STATE:${artifact.status}`);
  }
  requireValidId(artifact.page_id, 'pageId');
  requireValidId(artifact.job_id, 'jobId');
  const id = newId('crev');
  const now = new Date().toISOString();
  const sharedReviewer = input.reviewer === 'editor' ? 'user' : input.reviewer;
  const reviewEntity: Review = {
    id, jobId: artifact.job_id, artifactId, decision: input.decision, reviewer: sharedReviewer,
    issues: (input.issues ?? []) as Review['issues'], notes: input.reason ?? null, reviewedAt: now,
  };
  requireValid(validateReview(reviewEntity).issues);
  const row: CleanupReviewRow = {
    id, artifactId, decision: input.decision, reason: input.reason ?? null,
    issues: input.issues ?? [], reviewer: input.reviewer, reviewedAt: now,
  };
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO cleanup_reviews (id, artifact_id, decision, reason, issues, reviewer, reviewed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      row.id, row.artifactId, row.decision, row.reason,
      JSON.stringify(row.issues), row.reviewer, row.reviewedAt,
    );
    if (row.decision === 'ACCEPTED') {
      // (أ) إزاحة المقبول الحيّ السابق — superseded_by يشير إلى الوافد الجديد
      db.prepare(
        `UPDATE cleanup_artifacts SET superseded_by = ?
         WHERE page_id = ? AND role = ? AND UPPER(status) = 'ACCEPTED' AND superseded_by IS NULL AND id <> ?`,
      ).run(artifactId, artifact.page_id, artifact.role, artifactId);
      // (ب) نسخ بايتات المرشّح إلى المقبول — نسخة قرص مستقلة عن المرشّح
      const target = join(projectDir, acceptedPath(artifact.page_id, artifactId));
      mkdirSync(join(projectDir, ACCEPTED_DIR, artifact.page_id), { recursive: true });
      if (existsSync(target)) {
        // STAGE 06 · PHASE 15 (S6-T): بايتات المصنوع نفسه على المسار تعني محاولة قبول
        // مرتدَّة (نجاة ملف من معاملة فشلت — النسخ ليس ذرّياً مع القاعدة) أو إعادة
        // قبول مشروعة لمصنوع مُخفَّض — شريحة مطابقة معرفياً، النسخ آمن. أما بايتات
        // غريبة فتعني تعارضاً حقيقياً — يبقى fail-visible (لن يُبتلع أبداً).
        const staleSha = sha256Hex(new Uint8Array(readFileSync(target)));
        if (staleSha !== artifact.sha256.toLowerCase()) {
          throw new Error(`ACCEPTED_EXISTS:${artifactId}`);
        }
      }
      copyFileSync(join(projectDir, candidatePath(artifact.job_id, artifact.page_id)), target);
      // (ج) المصنوع مقبول الآن
      db.prepare(`UPDATE cleanup_artifacts SET status = 'ACCEPTED', accepted_at = ? WHERE id = ?`).run(
        now, artifactId,
      );
    } else {
      db.prepare(`UPDATE cleanup_artifacts SET status = 'REJECTED' WHERE id = ?`).run(artifactId);
    }
    // دفع مهمة الملك — شرعية الانتقال (REVIEW_REQUIRED ⇒ قرار) هي الحكم الأخير
    setCleanupJobStatus(db, artifact.job_id, row.decision === 'ACCEPTED' ? 'ACCEPTED' : 'REJECTED');
    // STAGE 06 · PHASE 15 (FR-T6-018 · S6-R): صف الذاكرة داخل معاملة القرار نفسها —
    // لا مصنوع مقبول بلا صف سجل؛ فشل الإدخال يتراجع بالقرار معاً.
    const memoryJob = db
      .prepare(`SELECT intent, method FROM cleanup_jobs WHERE id = ?`)
      .get(artifact.job_id) as { intent: string; method: string } | undefined;
    if (!memoryJob) throw new Error(`MEMORY_JOB_MISSING:${artifact.job_id}`);
    appendMemoryDecision(db, {
      family: memoryJob.intent,
      engine: memoryJob.method,
      path: artifact.provider_id ?? 'local-engine',
      outcome: row.decision,
      refs: {
        jobId: artifact.job_id, artifactId, reviewId: id,
        pageId: artifact.page_id, regionId: artifact.region_id ?? null, role: artifact.role,
      },
      reviewer: sharedReviewer,
    });
  });
  tx();
  return row;
}

export function listCleanupArtifacts(
  db: Database.Database,
  pageId: string,
  projectId: string,
  filter?: { role?: string; status?: string },
): CleanupArtifactRow[] {
  requireValidId(projectId, 'projectId');
  // مرشّح الحالة غير حسّاس لحالة الأحرف (المواصفة خلطت 'accepted'/'ACCEPTED') — الدور مطابق تام
  let sql = `SELECT * FROM cleanup_artifacts WHERE page_id = ?`;
  const params: unknown[] = [pageId];
  if (filter?.role) {
    sql += ` AND role = ?`;
    params.push(filter.role);
  }
  if (filter?.status) {
    sql += ` AND UPPER(status) = UPPER(?)`;
    params.push(filter.status);
  }
  sql += ` ORDER BY created_at ASC, id ASC`;
  const rows = db.prepare(sql).all(...params) as CleanupArtifactRaw[];
  return rows.map(mapCleanupArtifact);
}

export function listCleanupReviews(db: Database.Database, artifactId: string): CleanupReviewRow[] {
  const rows = db
    .prepare(`SELECT * FROM cleanup_reviews WHERE artifact_id = ? ORDER BY reviewed_at ASC, id ASC`)
    .all(artifactId) as CleanupReviewRaw[];
  return rows.map(mapCleanupReview);
}

// ---- القارئ الجولة (round-trip) — ترتيب حتمي: created_at ثم id لكل مجموعة ----

export function readCleanupState(db: Database.Database, pageId: string, projectId: string): CleanupState {
  return {
    jobs: listCleanupJobs(db, pageId, projectId),
    maskDocuments: (
      db
        .prepare(`SELECT * FROM mask_documents WHERE page_id = ? ORDER BY created_at ASC, id ASC`)
        .all(pageId) as MaskDocumentRaw[]
    ).map(mapMaskDocument),
    maskAssets: (
      db
        .prepare(`SELECT * FROM mask_assets WHERE page_id = ? ORDER BY created_at ASC, id ASC`)
        .all(pageId) as MaskAssetRaw[]
    ).map(mapMaskAsset),
    maskVersions: (
      db
        .prepare(
          `SELECT mv.* FROM mask_versions mv
           WHERE mv.document_id IN (SELECT id FROM mask_documents WHERE page_id = ?)
           ORDER BY mv.created_at ASC, mv.id ASC`,
        )
        .all(pageId) as MaskVersionRaw[]
    ).map(mapMaskVersion),
    artifacts: listCleanupArtifacts(db, pageId, projectId),
    reviews: (
      db
        .prepare(
          `SELECT cr.* FROM cleanup_reviews cr
           WHERE cr.artifact_id IN (SELECT id FROM cleanup_artifacts WHERE page_id = ?)
           ORDER BY cr.reviewed_at ASC, cr.id ASC`,
        )
        .all(pageId) as CleanupReviewRaw[]
    ).map(mapCleanupReview),
  };
}

// ---- ختم الأخطاء (إضافة PHASE 10 · R-ERR — السماحية الإضافية الوحيدة للطور) ----

/**
 * setCleanupJobError — ختم نص الخطأ المصنَّف على المهمة: كان المخزن بلا كاتب
 * خطأ أصلاً (setCleanupJobStatus يختم started_at/ended_at فقط — خطأ المهمة
 * يبقى NULL عبر الفشل كله)، فدورة حياة إزالة النص (10-11/10-12) كانت ستخسر
 * تصنيف الفشل. الدالة إضافية نقية: تحديث عمودَي error/updated_at فقط، بلا أي
 * مساس بآلة الانتقال (دفع الحالة تبقى مسؤولية المنادي عبر setCleanupJobStatus)؛
 * والمهمة المفقودة تُرفض بصوت عالٍ JOB_NOT_FOUND (نمط المخزن الصاخب).
 */
export function setCleanupJobError(db: Database.Database, id: string, error: string): void {
  const r = db
    .prepare(`UPDATE cleanup_jobs SET error = ?, updated_at = ? WHERE id = ?`)
    .run(error, new Date().toISOString(), id);
  if (r.changes === 0) throw new Error(`JOB_NOT_FOUND:${id}`);
  // STAGE 06 · PHASE 07 (FR-T6-010): منتج «needs-cloud» — فشل مهمة تنظيف
  // بمسار تقليدي يحتاج السحاب يدرج بنداً في الطابور الموحد (كتالوج السبب
  // من بادئة الخطأ المجمدة للمحركات الثلاثة لا صياغة ثانية)؛ dedup بمفتاح
  // (family, page, region, reason_code) — مهمات متكررة لا تكدّس.
  if (error.includes('NEEDS_CLOUD')) {
    try {
      const job = db.prepare(`SELECT page_id, region_ids FROM cleanup_jobs WHERE id = ?`).get(id) as
        | { page_id: string; region_ids: string | null }
        | undefined;
      if (job) {
        enqueueReviewItem(db, {
          family: 'needs-cloud',
          pageId: job.page_id,
          regionId: job.region_ids ? String(job.region_ids).slice(0, 64) : '',
          reasonCode: error.split(':')[0] || 'NEEDS_CLOUD',
          reason: `مهمة تنظيف تطلبت مساراً سحابياً (فشلت محلياً أميناً): ${error.slice(0, 500)}`,
        });
      }
    } catch {
      /* أفضل جهد — خطأ المهمة موثق أصلاً في عمود error */
    }
  }
}

/** STAGE 06 · PHASE 08 (FR-T6-012): إدراج بند مراجعة تنظيف في الطابور الموحد —
 *  يُستدعى عند هبوط مهمة في REVIEW_REQUIRED (إصلاح يدوي / فك قبول). region_id
 *  يحمل معرف المصنوع (المالك الفعلي للقرار): قبوله من الطابور يسلك
 *  runCompositionAccept نفسه حصراً عبر handleCleanupReview (يمنعه الحارس
 *  الثابت) — لا تنفيذ قبول ثانٍ أبداً. أفضل جهد: فشل الإدراج لا يكسر مسار
 *  التنظيف (المراجعة الأصلية قائمة في cleanup_reviews)؛ والديدب يضخم لا يكرر. */
export function enqueueCleanupReviewQueueItem(db: Database.Database, jobId: string, artifactId: string, note: string): void {
  try {
    const job = db.prepare(`SELECT page_id FROM cleanup_jobs WHERE id = ?`).get(jobId) as
      | { page_id: string }
      | undefined;
    if (job) {
      enqueueReviewItem(db, {
        family: 'cleanup',
        pageId: job.page_id,
        regionId: artifactId,
        reasonCode: 'REVIEW_REQUIRED',
        reason: note.slice(0, 500),
      });
    }
  } catch {
    /* أفضل جهد — موثق أعلاه */
  }
}

// ---- مقاعد صورة العمل (إضافة PHASE 14 · S5-005 — إضافية نقية فوق السطح المجمد) ----

/** صف المقبول الحيّ الذي يدخل مزج صورة العمل — القراءة فقط، بلا آثار جانبية. */
export interface LiveAcceptedArtifactRow {
  id: string; jobId: string; pageId: string; regionId: string | null;
  role: string; status: string; maskVersionId: string | null;
  filePath: string; sha256: string; width: number; height: number;
  supersededBy: string | null;
}

/**
 * getLiveAcceptedArtifacts — المقبولات الحيّة لصفحة (دور 'clean' حصراً هذا
 * الطور): UPPER(status)='ACCEPTED' AND superseded_by IS NULL — نفس شرط الحيّ
 * الذي يحرسه الفهرس الفريد الجزئي idx_cleanup_artifacts_live_accepted وفهرس
 * إزاحة المتجر (recordCleanupReview). واحد لكل (صفحة، دور) بنيوياً؛ يُعاد
 * الترتيب الحتمي created_at ASC, id ASC (قانون التعداد الموحد للعائلة).
 * jobId/maskVersionId/regionId يصحبان الصف لأن بناء نطاق المزج (محرك صورة
 * العمل) يقرأ لقطة إرسال المهمة وقناع نسخة المصنوع — عمودان محايدان هنا.
 */
export function getLiveAcceptedArtifacts(
  db: Database.Database,
  pageId: string,
  role: string = 'clean',
): LiveAcceptedArtifactRow[] {
  requireValidId(pageId, 'pageId');
  const rows = db
    .prepare(
      `SELECT id, job_id, page_id, region_id, role, status, mask_version_id, file_path, sha256,
              width, height, superseded_by
       FROM cleanup_artifacts
       WHERE page_id = ? AND role = ? AND UPPER(status) = 'ACCEPTED' AND superseded_by IS NULL
       ORDER BY created_at ASC, id ASC`,
    )
    .all(pageId, role) as Array<{
    id: string; job_id: string; page_id: string; region_id: string | null;
    role: string; status: string; mask_version_id: string | null;
    file_path: string; sha256: string; width: number; height: number;
    superseded_by: string | null;
  }>;
  return rows.map((r) => ({
    id: r.id, jobId: r.job_id, pageId: r.page_id, regionId: r.region_id,
    role: r.role, status: r.status, maskVersionId: r.mask_version_id,
    filePath: r.file_path, sha256: r.sha256, width: r.width, height: r.height,
    supersededBy: r.superseded_by,
  }));
}

/** صف صورة العمل كما يُقرأ من القاعدة (snake_case → camelCase كعائلة المخزن). */
export interface WorkingImageRow {
  id: string; pageId: string;
  width: number; height: number; engineVersion: number;
  originalHash: string; liveArtifactIds: string[];
  sha256: string; filePath: string;
  createdAt: string; updatedAt: string;
}

/** مدخل upsert صورة العمل — كل الحقول المطلوبة يحددها المحرك بعد البناء الناجح. */
export interface WorkingImageUpsertInput {
  pageId: string;
  width: number; height: number; engineVersion: number;
  originalHash: string; liveArtifactIds: string[];
  sha256: string;
  /** البايتات المكتوبة من المحرك إلى file_path قبل النداء (المخزن لا يلمس القرص هنا). */
  pngBytes?: Uint8Array;
}

const WORKING_IMAGES_DIR = 'assets/working';

function workingImagePath(pageId: string, engineVersion: number): string {
  return `${WORKING_IMAGES_DIR}/${pageId}/v${engineVersion}.png`;
}

/**
 * upsertWorkingImage — ختم صورة العمل المبنية: صف واحد لكل صفحة (id ثابت
 * `wi:<pageId>` — upsert بمعنى تحديث الصف الواحد، لا تكديس تاريخ). البايتات
 * تُكتب كتابة واحدة <file>.tmp ثم rename إن قُدمت (نمط writeOnce) والتصادم
 * على الملف ليس خطأً — الاستبدال المتعمد (المصدر تغيّر ⇒ إعادة بناء). فخ
 * الأشباح مقفول: صف يعيد بايتات لا يطابق بصمتها المدخلة يُرفض بصوت عالٍ
 * WORKING_SHA_MISMATCH — لا ختم فاسد أبداً (نمط CANDIDATE_TAMPERED).
 */
export function upsertWorkingImage(
  db: Database.Database,
  projectDir: string,
  input: WorkingImageUpsertInput,
): WorkingImageRow {
  requireValidId(input.pageId, 'pageId');
  const issues: CleanupValidationIssue[] = [];
  if (!Number.isInteger(input.width) || input.width <= 0) {
    issues.push({ code: 'ID_INVALID', field: 'width' });
  }
  if (!Number.isInteger(input.height) || input.height <= 0) {
    issues.push({ code: 'ID_INVALID', field: 'height' });
  }
  if (!Number.isInteger(input.engineVersion) || input.engineVersion <= 0) {
    issues.push({ code: 'ID_INVALID', field: 'engineVersion' });
  }
  if (!HASH_RE.test(input.originalHash ?? '')) {
    issues.push({ code: 'HASH_INVALID', field: 'originalHash' });
  }
  if (!HASH_RE.test(input.sha256 ?? '')) {
    issues.push({ code: 'HASH_INVALID', field: 'sha256' });
  }
  if (!Array.isArray(input.liveArtifactIds)) {
    issues.push({ code: 'ID_INVALID', field: 'liveArtifactIds' });
  } else {
    for (const aid of input.liveArtifactIds) {
      if (typeof aid !== 'string' || !ID_SEGMENT_RE.test(aid)) {
        issues.push({ code: 'ID_INVALID', field: 'liveArtifactIds' });
        break;
      }
    }
  }
  requireValid(issues);
  const now = new Date().toISOString();
  const id = `wi:${input.pageId}`;
  const rel = workingImagePath(input.pageId, input.engineVersion);
  if (input.pngBytes !== undefined) {
    // فخ الأشباح (تحكيم 14-16 — دفعة الجلسة الثانية): بايتات قرص قائمة لا
    // تطابق بصمة الصف المسجلة = أشباح فاسدة تُرفض قبل الكتابة (لا دهس صامت
    // لملف سليم). المقارنة ببصمة الوافد الجديد وحدها كانت تكسر كل استبدال
    // مشروع (زوج الإزاحة WI-06: الصورة الجديدة تختلف حتماً عن القديمة) —
    // الشاهد الآن هو ازدواج: (أ) الملف يطابق بصمة الصف المسجلة (صورة العمل
    // القائمة نفسها) ⇒ دهس حتمي مشروع، أو (ب) الملف يطابق بصمة الوافد
    // (إعادة كتابة فوق النتيجة نفسها) ⇒ لا-عملية؛ غير ذلك ⇒ شبح فاسد.
    const abs = join(projectDir, rel);
    if (existsSync(abs)) {
      const diskSha = sha256Hex(new Uint8Array(readFileSync(abs)));
      const existingRow = db
        .prepare(`SELECT sha256 FROM working_images WHERE id = ?`)
        .get(id) as { sha256: string } | undefined;
      const rowSha = existingRow !== undefined ? existingRow.sha256.toLowerCase() : null;
      const matchesRow = rowSha !== null && diskSha === rowSha;
      const matchesIncoming = diskSha === input.sha256.toLowerCase();
      if (!matchesRow && !matchesIncoming) {
        throw new Error(`WORKING_SHA_MISMATCH:${input.pageId}:stale-ghost`);
      }
    }
    mkdirSync(join(projectDir, WORKING_IMAGES_DIR, input.pageId), { recursive: true });
    writeOnce(abs, input.pngBytes);
  }
  const row: WorkingImageRow = {
    id, pageId: input.pageId,
    width: input.width, height: input.height, engineVersion: input.engineVersion,
    originalHash: input.originalHash, liveArtifactIds: input.liveArtifactIds,
    sha256: input.sha256, filePath: rel,
    createdAt: now, updatedAt: now,
  };
  db.prepare(
    `INSERT INTO working_images (id, page_id, width, height, engine_version, original_hash,
       live_artifact_ids, sha256, file_path, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       width = excluded.width, height = excluded.height,
       engine_version = excluded.engine_version, original_hash = excluded.original_hash,
       live_artifact_ids = excluded.live_artifact_ids, sha256 = excluded.sha256,
       file_path = excluded.file_path, updated_at = excluded.updated_at`,
  ).run(
    row.id, row.pageId, row.width, row.height, row.engineVersion, row.originalHash,
    JSON.stringify(row.liveArtifactIds), row.sha256, row.filePath, row.createdAt, row.updatedAt,
  );
  return row;
}

/** قراءة صف صورة العمل للصفحة — null عند غيابه (بلا حاجة، محرك الطور 14 يبنيها). */
export function getWorkingImage(
  db: Database.Database,
  pageId: string,
): WorkingImageRow | null {
  requireValidId(pageId, 'pageId');
  const r = db
    .prepare(`SELECT * FROM working_images WHERE page_id = ?`)
    .get(pageId) as
    | {
      id: string; page_id: string; width: number; height: number; engine_version: number;
      original_hash: string; live_artifact_ids: string; sha256: string; file_path: string;
      created_at: string; updated_at: string;
    }
    | undefined;
  if (r === undefined) return null;
  return {
    id: r.id, pageId: r.page_id, width: r.width, height: r.height,
    engineVersion: r.engine_version, originalHash: r.original_hash,
    liveArtifactIds: jsonParse<string[]>(r.live_artifact_ids, []),
    sha256: r.sha256, filePath: r.file_path, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

// ---- STAGE 05 · PHASE 18 (تحكيم 18-10): انتقالا التراجع/الإعادة المصغّران ----
// إضافات المتجر الوحيدة للطور: انتقالان صريحان مسمّيان (لا SQL مبعثر في
// المحرك) بنتميط أخطاء العائلة. كلاهما يُستدعى داخل معاملة المنادى
// (محرك cleanupUndo.ts) فتصبح معاملته الداخلية savepoint (تعشيش
// better-sqlite3 — نفس سابقة recordCleanupReview داخل runCompositionAccept).
// صفوف cleanup_reviews لا تُمسّ أبداً (تحكيم 18-4/4 — سجل تدقيق إلحاقي)؛
// نسخة القرص المقبولة (assets/cleanup/accepted/...) تبقى أثراً كذلك.

/**
 * demoteAcceptedArtifact — خفض مصنوع مقبول حيّ إلى REVIEW_REQUIRED (عكس
 * القبول — تحكيم 18-4/1): status وaccepted_at فقط؛ superseded_by يبقى NULL
 * (المقبول الحيّ لا يُزاح أبداً). مهمة الملك تُردّ بدورها إلى REVIEW_REQUIRED
 * (قرارها عُكس — تنتظر قراراً جديداً) **كتابة مباشرة موثّقة** (انحراف 18-12):
 * آلة الانتقال المجمدة للطور 05 أمامية حصراً (ACCEPTED: []) ولا تحوي حواف
 * رجعية بالتصميم — العكس ليس انتقالاً أمامياً بل بُعدُ التراجعِ الذي يملكه
 * هذا الانتقال المسمّى حصراً؛ وكتابتها عبر setCleanupJobStatus ترمي
 * ILLEGAL_TRANSITION حتماً. الشرط UPPER(status)='ACCEPTED' يحرس الكتابة
 * (مهمة بغير ACCEPTED تُترك كما هي — توثيقاً لا صمتاً).
 */
export function demoteAcceptedArtifact(db: Database.Database, artifactId: string): void {
  requireValidId(artifactId, 'artifactId');
  const artifact = db
    .prepare(`SELECT id, job_id, status, superseded_by FROM cleanup_artifacts WHERE id = ?`)
    .get(artifactId) as
    | { id: string; job_id: string; status: string; superseded_by: string | null }
    | undefined;
  if (!artifact) throw new Error(`ARTIFACT_NOT_FOUND:${artifactId}`);
  if (artifact.status.toUpperCase() !== 'ACCEPTED' || artifact.superseded_by !== null) {
    throw new Error(`UNDO_TARGET_NOT_LIVE:${artifact.status}:${artifact.superseded_by ?? '-'}`);
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE cleanup_artifacts SET status = 'REVIEW_REQUIRED', accepted_at = NULL WHERE id = ?`,
  ).run(artifactId);
  db.prepare(
    `UPDATE cleanup_jobs SET status = 'REVIEW_REQUIRED', updated_at = ?, ended_at = NULL
     WHERE id = ? AND UPPER(status) = 'ACCEPTED'`,
  ).run(now, artifact.job_id);
  // STAGE 06 · PHASE 08 (FR-T6-012): فك القبول يعيد المراجعة ⇒ بند طابور موحد
  // (الديدب يضخم بنداً مفتوحاً قائماً بدل تكراره)
  enqueueCleanupReviewQueueItem(db, artifact.job_id, artifactId, 'فُك قبول مصنوع التنظيف — بانتظار قرار جديد');
}

/**
 * restoreAcceptedArtifact — استعادة حيّية مصنوع مُزاح (تحكيم 18-4/2): كان
 * ACCEPTED حيّاً فأزيح (superseded_by ≠ NULL) عند قبول الوافد — التراجع عن
 * الوافد يعيده حيّاً: superseded_by ← NULL (status يبقى ACCEPTED كما هو —
 * الإزاحة لا تغيّر الحالة). accepted_at يُجدَّد إلى الآن (ختم عرض جارٍ أصدق
 * من قيمة ميتة — تحكيم 18-4/2). يرفض غير المُزاح المقبول.
 */
export function restoreAcceptedArtifact(db: Database.Database, artifactId: string): void {
  requireValidId(artifactId, 'artifactId');
  const artifact = db
    .prepare(`SELECT id, job_id, status, superseded_by FROM cleanup_artifacts WHERE id = ?`)
    .get(artifactId) as
    | { id: string; job_id: string; status: string; superseded_by: string | null }
    | undefined;
  if (!artifact) throw new Error(`ARTIFACT_NOT_FOUND:${artifactId}`);
  if (artifact.status.toUpperCase() !== 'ACCEPTED' || artifact.superseded_by === null) {
    throw new Error(`RESTORE_TARGET_NOT_SUPERSEDED:${artifact.status}:${artifact.superseded_by ?? '-'}`);
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE cleanup_artifacts SET superseded_by = NULL, accepted_at = ? WHERE id = ?`,
  ).run(now, artifactId);
}

/**
 * promoteArtifactToAccepted — الترقية المباشرة لإعادة التطبيق (تحكيم 18-5):
 * المصنوع REVIEW_REQUIRED (خُفض بالتراجع) يعود ACCEPTED حيّاً: إزاحة الحيّ
 * الجاري لنفس (الصفحة، الدور) غير الهدف (إعادة اشتقاق «السابق» من الحالة
 * الجارية — تحكيم 18-5) ثم status/accepted_at. نسخة القرص المقبولة للهدف
 * قائمة من القبول الأول والبصمة حُرست قبلها (REDO_TARGET_STALE) — لا نسخ
 * جديداً ولا ACCEPTED_EXISTS (المسار لا يمرّ عبر recordCleanupReview).
 */
export function promoteArtifactToAccepted(db: Database.Database, artifactId: string): void {
  requireValidId(artifactId, 'artifactId');
  const artifact = db
    .prepare(`SELECT id, job_id, page_id, role, status FROM cleanup_artifacts WHERE id = ?`)
    .get(artifactId) as
    | { id: string; job_id: string; page_id: string; role: string; status: string }
    | undefined;
  if (!artifact) throw new Error(`ARTIFACT_NOT_FOUND:${artifactId}`);
  if (artifact.status.toUpperCase() !== 'REVIEW_REQUIRED') {
    throw new Error(`REDO_TARGET_NOT_REVIEWABLE:${artifact.status}`);
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE cleanup_artifacts SET superseded_by = ?
     WHERE page_id = ? AND role = ? AND UPPER(status) = 'ACCEPTED' AND superseded_by IS NULL AND id <> ?`,
  ).run(artifactId, artifact.page_id, artifact.role, artifactId);
  db.prepare(
    `UPDATE cleanup_artifacts SET status = 'ACCEPTED', accepted_at = ? WHERE id = ?`,
  ).run(now, artifactId);
  setCleanupJobStatus(db, artifact.job_id, 'ACCEPTED');
}
