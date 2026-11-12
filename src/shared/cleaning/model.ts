// نموذج بيانات التنظيف الموحد — STAGE 05 · PHASE 05 (FR-T5-005/006)
// بيانات خالصة لا عمليات — قابلة للتسلسل الكامل (عقد structuredClone لأمر التراجع).
import type { Actor, BBox, HistoryEntry, RegionType } from '../domain/types';

export const CLEANUP_MODEL_VERSION = 'clean:v1';

// ---- سلسلة الحالات المجمدة حرفياً (FR-T5-005) ----
export type CleanupStatus =
  | 'PENDING' | 'READY' | 'RUNNING' | 'CANDIDATE'
  | 'REVIEW_REQUIRED' | 'ACCEPTED' | 'REJECTED' | 'FAILED' | 'CANCELLED';

export const CLEANUP_STATUSES: readonly CleanupStatus[] = [
  'PENDING', 'READY', 'RUNNING', 'CANDIDATE',
  'REVIEW_REQUIRED', 'ACCEPTED', 'REJECTED', 'FAILED', 'CANCELLED',
];

/** الانتقالات القانونية. الإلغاء من أي حالة (نمط Orchestrator). المحطات نهائية —
 *  الإعادة محتالة إلا بمهمة جديدة (عقيدة runtime: retry = job جديد). */
export const STATUS_TRANSITIONS: Readonly<Record<CleanupStatus, readonly CleanupStatus[]>> = {
  PENDING: ['READY', 'CANCELLED'],
  READY: ['RUNNING', 'FAILED', 'CANCELLED'],
  RUNNING: ['CANDIDATE', 'FAILED', 'CANCELLED'],
  CANDIDATE: ['REVIEW_REQUIRED', 'FAILED', 'CANCELLED'],
  REVIEW_REQUIRED: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: [], REJECTED: [], FAILED: [], CANCELLED: [],
};

/** حارس نوع الحالة — العضوية تُفحص في جدول الانتقالات ذاته (المصدر الوحيد للحقيقة):
 *  typeof string ثم hasOwnProperty مباشرة على الجدول؛ أي سلسلة ليست مفتاحاً فيه ليست حالة تنظيف. */
export function isCleanupStatus(v: unknown): v is CleanupStatus {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(STATUS_TRANSITIONS, v);
}

/** هل الانتقال from → to قانوني؟ الخريطة المجمدة حرفياً هي الحكم الوحيد. */
export function canTransition(from: CleanupStatus, to: CleanupStatus): boolean {
  return STATUS_TRANSITIONS[from]?.includes(to) === true;
}

/** المحطات: حالات بلا مخرجات — جدول انتقالاتها فارغ (length === 0). */
export function isTerminalCleanupStatus(s: CleanupStatus): boolean {
  return STATUS_TRANSITIONS[s].length === 0;
}

// ---- فضاءات الإحداثيات السبعة (FR-T5-006 حرفياً) ----
export type CoordinateSpace = 'page' | 'image' | 'display' | 'canvas' | 'zoom' | 'crop' | 'provider';

export type ImageLineage = 'original' | 'clean' | 'repair' | 'text' | 'mask-overlay';

/** مرساة كل قناع/مصنوع ببكسلات المصدر ونسخته (FR-T5-006). */
export interface ImageVersionRef {
  pageId: string;
  lineage: ImageLineage;
  version: number;         // 0 = الاستيراد البكر؛ يرتفع مع كل كتابة نقطية مثابرة
  contentHash: string;     // بصمة sha16/hex للنقطية بالضبط
  width: number;
  height: number;
}

export interface MaskGeometry {
  bbox: BBox;
  polygon: number[][] | null;   // ≥3 رؤوس غير منحلة؛ null ⇒ مستطيل الـbbox
  sourceWidth: number;
  sourceHeight: number;
  space: CoordinateSpace;       // القناع المثابر يجب أن يكون 'page'
}

// ---- كيان Region (مرجع + لقطة) ----
export interface RegionRef {
  pageId: string;
  regionId: string;             // الصيغة المستقرة `${pageId}:${id}`
  version: number;
  regionType: RegionType;       // لقطة من أنواع المناطق الثمانية
  locked: boolean;              // FR-T5-001: المقفلة لا تُمس دون فعل مستخدم صريح
}

// ---- كيان Intent ----
export type CleanupIntent = 'text-removal' | 'bubble-cleanup' | 'background-restoration' | 'manual-repair';
export type CleanupTier = 'simple' | 'pattern' | 'texture' | 'line-art' | 'complex' | 'large'; // FR-T5-003
export type ProtectedAspect =
  | 'bubble-border' | 'tail' | 'shading' | 'texture' | 'screentone'
  | 'face' | 'hair' | 'clothing' | 'shadow';
export type CleanupMethod = 'traditional' | 'cloud-inpainting' | 'manual';

export interface CleanupIntentEntity {
  id: string;
  kind: CleanupIntent;
  region: RegionRef;
  method: CleanupMethod;
  tier: CleanupTier | null;
  protectedAspects: ProtectedAspect[];
  notes: string | null;
  createdAt: string;            // ISO-8601
}

// ---- كيانات القناع: MaskDocument / MaskAsset / MaskVersion ----
export type MaskDocumentKind = 'clean' | 'repair' | 'inpaint' | 'protect';

export interface MaskDocument {
  id: string;
  pageId: string;
  regionId: string | null;
  kind: MaskDocumentKind;
  imageVersion: ImageVersionRef;   // المرساة (FR-T5-006)
  activeVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface MaskAsset {       // نقطية غير قابلة للتعديل على القرص — مسار فقط، أبداً base64 (FR-T5-005)
  id: string;
  documentId: string;
  version: number;
  path: string;                    // مسار POSIX نسبي لمجلد المشروع
  width: number;
  height: number;
  contentHash: string;
  bytes: number;
  createdAt: string;
}

export type MaskVersionChange =
  | 'create' | 'stroke' | 'invert' | 'merge' | 'subtract'
  | 'expand' | 'shrink' | 'feather' | 'erase' | 'restore';

export interface MaskVersion {
  id: string;
  documentId: string;
  version: number;
  assetId: string;
  change: MaskVersionChange;
  strokes: unknown[];              // بيانات خام قابلة للتسلسل
  paintedPx: number | null;
  actor: Actor;
  parentVersionId: string | null;
  createdAt: string;
}

// ---- ProviderMetadata (مرجع فقط — الشكل الكامل في contracts/cleaning.ts) ----
export interface ProviderMetadataRef {
  providerId: string;
  model: string | null;
}

// ---- InpaintingRequest / Result ----
export interface InpaintingRequestEntity {
  id: string;
  jobId: string;
  intentId: string | null;
  imageVersion: ImageVersionRef;
  maskAssetId: string;
  method: CleanupMethod;
  provider: ProviderMetadataRef;
  params: Record<string, string | number | boolean>;
  estimatedCostUsd: number;
  idempotencyKey: string;          // `${runId}:${pageId}:${regionId|'-'}`
  requestedAt: string;
  dispatchedAt: string | null;
}

export type ArtifactMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

export interface InpaintingResultEntity {
  id: string;
  requestId: string;
  provider: ProviderMetadataRef;
  image: { path: string; width: number; height: number; mimeType: ArtifactMimeType };
  warnings: string[];
  usage: { costUsd: number | null; latencyMs: number; segments: number };
  dimsMatch: boolean | null;       // حارس الأبعاد FR-T5-006؛ null = لم يُفحص
  receivedAt: string;
}

// ---- Artifact ----
export type ArtifactKind = 'clean' | 'repair' | 'mask' | 'diff';

export interface Artifact {
  id: string;
  kind: ArtifactKind;
  jobId: string;
  regionId: string | null;
  path: string;                    // ملف على القرص — أبداً base64 (FR-T5-005)
  width: number;
  height: number;
  mimeType: ArtifactMimeType;
  parentArtifactId: string | null;
  resultId: string | null;
  createdAt: string;
}

// ---- Review ----
export type ReviewDecision = 'ACCEPTED' | 'REJECTED';

export type CleanupIssueKind =
  | 'incomplete-removal' | 'artifact' | 'damaged-line-art' | 'damaged-border'
  | 'color-mismatch' | 'texture-mismatch' | 'edge-artifact'
  | 'outside-region-change' | 'wrong-dims' | 'invalid-output';

export interface Review {
  id: string;
  jobId: string;
  artifactId: string;
  decision: ReviewDecision;
  reviewer: Actor;
  issues: { kind: CleanupIssueKind; severity: 'info' | 'warning' | 'error'; note: string | null }[];
  notes: string | null;
  reviewedAt: string;
}

// ---- History (تكامل أنواع فقط — CommandStack لا يُمسّ هذا الطور) ----
export type CleanupCommandKind =
  | 'cleanup:accept' | 'cleanup:reject' | 'cleanup:retry'
  | 'cleanup:mask-edit' | 'cleanup:mask-restore' | 'cleanup:manual-repair'
  | 'working-image:build';

export type CleanupCommandPayload =
  | { kind: 'cleanup:accept'; jobId: string; artifactId: string }
  | { kind: 'cleanup:reject'; jobId: string; artifactId: string; reviewId: string }
  | { kind: 'cleanup:retry'; jobId: string }
  | { kind: 'cleanup:mask-edit'; documentId: string; version: number }
  | { kind: 'cleanup:mask-restore'; documentId: string; version: number }
  | { kind: 'cleanup:manual-repair'; jobId: string; ops: Record<string, string | number | boolean>[] }
  | { kind: 'working-image:build'; pageId: string; liveArtifactIds: string[] };

export type CleanupCommandInverse =
  | { kind: 'cleanup:accept'; jobId: string; previousAcceptedArtifactId: string | null }
  | { kind: 'cleanup:reject'; jobId: string }
  | { kind: 'cleanup:retry'; jobId: string }
  | { kind: 'cleanup:mask-edit'; documentId: string; version: number }
  | { kind: 'cleanup:mask-restore'; documentId: string; version: number }
  | { kind: 'cleanup:manual-repair'; jobId: string }
  | { kind: 'working-image:build'; pageId: string };

/** HistoryEntry مضيّق على أوامر التنظيف (types.ts HistoryEntry يقيّد kind). */
export interface CleanupHistoryEntry extends HistoryEntry { kind: CleanupCommandKind; }

// ---- CleanupJob ----
export type CleanupScope = 'region' | 'page' | 'batch';

export interface CleanupJob {
  id: string;                      // صيغة newId('cj')
  projectId: string;
  pageId: string;
  scope: CleanupScope;
  status: CleanupStatus;
  regions: RegionRef[];            // ≥1 عندما scope='region'
  intentId: string | null;
  maskDocumentId: string | null;
  candidateArtifactId: string | null;
  acceptedArtifactId: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  endedAt: string | null;
}
