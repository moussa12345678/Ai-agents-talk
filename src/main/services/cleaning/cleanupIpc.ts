// ═══════════════════════════════════════════════════════════════════════════
// src/main/services/cleaning/cleanupIpc.ts — STAGE 05 · PHASE 16
// ═══════════════════════════════════════════════════════════════════════════
// معالجات قنوات عائلة التنظيف الثلاث عشرة (11 للطور 16 · تحكيم 16-3
// + قناتا التراجع/الإعادة للطور 18 · تحكيم 18-8) — وحدة خالية من
// Electron قابلة للاختبار في Node مباشرة (نمط C06-§6 من computeTextLayout):
// كل معالج يأخذ (db, projectDir, [deps]) ويعيد مسقط العقد المشترك. التسجيل
// في ipc.ts يبقى رقيقاً: مدقق العقد النقي ← فتح المشروع ← نداء المعالج ←
// إغلاق. لا منطق أعمال هنا — كل الكتابة عبر المحركات/المتجر المجمدة
// (P05..P15) والقراءة عبر قرّائها؛ هذا الملف وصلٌ ومساقط حصراً.
//
// قوانين ملزمة (التحكيمات المجمدة docs/stage-05/ui/cleanup-workflow-adjudications.md):
//   16-1  المرشّح base64 بسقف + تحقق بصمة القرص مقابل بصمة الصف.
//   16-2  القبول = runCompositionAccept حصراً (بوابات P13 + بذر تاريخ داخل
//         معاملة المحرك)؛ الرفض = recordCleanupReview مباشرة.
//   16-4  cloudInpaintAllowed يُمرر true للطلب السحابي الصريح حصراً —
//         التقليدي لا يلمس registry/usage إطلاقاً (deps=undefined).
//   16-5  الأبعاد/البصمات تُشتق من صفحة الصفحة main-side (mask:create).
// ═══════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type Database from 'better-sqlite3';
import type { ProviderRegistry } from '../ai/providerRegistry';
import type { UsageStore } from '../ai/gateway';
import { newId } from '../../db/database';
import { isPathInside } from '../security/containment';
import type {
  CleanupCandidateImageRequest,
  CleanupCandidateImageResponse,
  CleanupPageStateRequest,
  CleanupPageStateResponse,
  CleanupReviewRequest,
  CleanupReviewResponse,
  CleanupRunRequest,
  CleanupRunResponse,
  CleanupUndoRedoRequest,
  CleanupUndoRedoResponse,
  CleanupWorkingImageRequest,
  CleanupWorkingImageResponse,
  MaskCreateRequest,
  MaskCreateResponse,
  MaskDocumentTargetRequest,
  MaskEditRequest,
  MaskEditResponse,
  MaskPreviewResponse,
  MaskStateResponse,
  RepairPreviewRequest,
  RepairPreviewResponse,
  RepairRunRequest,
  RepairRunResponse,
} from '@shared/contracts/cleanupChannels';
import {
  listCleanupArtifacts,
  listCleanupJobs,
  listCleanupReviews,
  readCleanupState,
  recordCleanupReview,
  getWorkingImage,
} from './cleanupStore';
import { runCompositionAccept } from './composition';
import { settleCleanupQueueRow } from '../queue/queueStore';
import type { CompositionHistorySeed } from './composition';
import { buildWorkingImage } from './workingImage';
import { runCleanupRedo, runCleanupUndo } from './cleanupUndo';
import type { CleanupUndoRedoOutcome } from './cleanupUndo';
import { createMaskDocument, applyMaskEdit, getMaskPreview, listMaskVersions, getMaskDocumentState } from './maskEditor';
import { runTextRemoval } from './textRemoval';
import { runBubbleCleanup } from './bubbleCleanup';
import { runBackgroundRestoration } from './backgroundRestoration';
import { previewManualRepair, runManualRepair } from './manualRepair';
import { encodeImagePng } from './traditionalEngine';
import type { RepairOpEnvelope } from '@shared/cleaning/manualRepair';

// ---- 1. السقوف المجمدة (مرآة cleanupChannels — لا اختراع ثانٍ) ----

/** سقف البايتات الخام قبل الترميز = floor(16 MiB) — الترميز يضيف ×4/3 */
const MAX_CANDIDATE_RAW_BYTES = 16 * 1024 * 1024;

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
}

function fromBase64(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

// ---- 2. cleanup:page-state — مساقط قراءة فقط ----

export function handleCleanupPageState(
  db: Database.Database,
  _projectDir: string,
  req: CleanupPageStateRequest,
): CleanupPageStateResponse {
  const state = readCleanupState(db, req.pageId, req.projectId);
  const reviewsByArtifact: CleanupPageStateResponse['reviewsByArtifact'] = {};
  for (const r of state.reviews) {
    (reviewsByArtifact[r.artifactId] ??= []).push({
      id: r.id,
      artifactId: r.artifactId,
      decision: r.decision,
      reviewer: r.reviewer,
      reason: r.reason,
      issues: (Array.isArray(r.issues) ? r.issues : []) as CleanupPageStateResponse['reviewsByArtifact'][string][number]['issues'],
      reviewedAt: r.reviewedAt,
    });
  }
  return {
    jobs: state.jobs.map((j) => ({
      id: j.id, scope: j.scope, regionIds: j.regionIds, intent: j.intent,
      method: j.method, status: j.status, providerId: j.providerId,
      costUsd: j.costUsd, error: j.error, createdAt: j.createdAt, updatedAt: j.updatedAt,
    })),
    artifacts: state.artifacts.map((a) => ({
      id: a.id, jobId: a.jobId, pageId: a.pageId, regionId: a.regionId,
      role: a.role, status: a.status, width: a.width, height: a.height,
      sha256: a.sha256, createdAt: a.createdAt, acceptedAt: a.acceptedAt,
      supersededBy: a.supersededBy,
    })),
    reviewsByArtifact,
  };
}

// ---- 3. cleanup:candidate-image — base64 محروس بالبصمة (تحكيم 16-1) ----

export function handleCleanupCandidateImage(
  db: Database.Database,
  projectDir: string,
  req: CleanupCandidateImageRequest,
): CleanupCandidateImageResponse {
  // الصف من قارئ المتجر الحي (تصفية صفحة+مشروع — لا SELECT خام هنا)
  const artifact = listCleanupArtifacts(db, req.pageId, req.projectId)
    .find((a) => a.id === req.artifactId);
  if (!artifact) throw new Error(`ARTIFACT_NOT_FOUND:${req.artifactId}`);
  const abs = join(projectDir, artifact.filePath);
  if (!existsSync(abs)) throw new Error(`CANDIDATE_FILE_MISSING:${req.artifactId}`);
  const st = statSync(abs);
  if (st.size > MAX_CANDIDATE_RAW_BYTES) {
    throw new Error(`CANDIDATE_TOO_LARGE:${st.size}>${MAX_CANDIDATE_RAW_BYTES}`);
  }
  const bytes = new Uint8Array(readFileSync(abs));
  const diskSha = sha256Hex(bytes);
  if (diskSha !== artifact.sha256) {
    // نقل مقاوم للتدويس — مرآة بوابة 5 في workingImage
    throw new Error(`CANDIDATE_SHA_MISMATCH:${req.artifactId}`);
  }
  const pngBase64 = toBase64(bytes);
  return { pngBase64, width: artifact.width, height: artifact.height, sha256: diskSha };
}

// ---- 4. cleanup:review — القبول المحروس / الرفض المباشر (تحكيم 16-2) ----

/** بذر التاريخ داخل معاملة المحرك — مرآة دلالات historyPush (ipc.ts) حرفياً */
function historyWriter(db: Database.Database, seed: CompositionHistorySeed): unknown {
  const rev = (db.prepare(`SELECT COALESCE(MAX(revision), 0) r FROM history`).get() as { r: number }).r;
  db.prepare(
    `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId('h'), seed.pageId, seed.kind,
    JSON.stringify(seed.payload), JSON.stringify(seed.inverse),
    seed.label, seed.actor, seed.providerId, seed.ts, rev + 1,
  );
  return undefined;
}

export function handleCleanupReview(
  db: Database.Database,
  projectDir: string,
  req: CleanupReviewRequest,
): CleanupReviewResponse {
  const issues = req.issues ?? [];
  if (req.decision === 'ACCEPTED') {
    // المسار المحروس حصراً — البوابات الست عشرة داخل معاملة واحدة (P13)
    runCompositionAccept(
      db, projectDir, req.artifactId,
      { reviewer: req.reviewer === 'editor' ? 'user' : req.reviewer, reason: req.reason ?? null, issues },
      { writeHistory: historyWriter },
    );
  } else {
    recordCleanupReview(db, projectDir, req.artifactId, {
      decision: 'REJECTED', reviewer: req.reviewer, reason: req.reason ?? null, issues,
    });
  }
  // STAGE 06 · PHASE 08 (FR-T6-012): حسم بند الطابور الموحد المرتبط بهذا
  // المصنوع — قرار اللوحة الأصلية يغلق بنده في الطابور أيضاً (لا زومبي بين
  // السطحين)؛ أفضل جهد (بند قديم ما قبل P08 قد لا يوجد)
  try {
    settleCleanupQueueRow(db, req.artifactId, req.decision === 'ACCEPTED' ? 'DECIDED' : 'DISMISSED');
  } catch {
    /* أفضل جهد — موثق */
  }
  // الحالة بعد القرار — قراءة صادقة من الصفوف (لا نجاح مزيف)
  const artifact = listCleanupArtifacts(db, req.pageId, req.projectId)
    .find((a) => a.id === req.artifactId);
  if (!artifact) throw new Error(`ARTIFACT_NOT_FOUND:${req.artifactId}`);
  const job = listCleanupJobs(db, req.pageId, req.projectId).find((j) => j.id === artifact.jobId);
  const reviewRow = listCleanupReviews(db, req.artifactId).at(-1) ?? null;
  if (!reviewRow) throw new Error(`REVIEW_ROW_MISSING:${req.artifactId}`);
  return {
    review: {
      id: reviewRow.id, artifactId: reviewRow.artifactId, decision: reviewRow.decision,
      reviewer: reviewRow.reviewer, reason: reviewRow.reason,
      issues: (Array.isArray(reviewRow.issues) ? reviewRow.issues : []) as CleanupReviewResponse['review']['issues'],
      reviewedAt: reviewRow.reviewedAt,
    },
    artifactStatus: artifact.status,
    jobStatus: job?.status ?? 'FAILED',
  };
}

// ---- 5. cleanup:run — الإرسال عبر المحركات الثلاثة (تحكيم 16-4) ----

export interface CleanupRunDeps {
  registry: ProviderRegistry;
  usage: UsageStore;
}

export async function handleCleanupRun(
  db: Database.Database,
  projectDir: string,
  req: CleanupRunRequest,
  deps: CleanupRunDeps,
): Promise<CleanupRunResponse> {
  // السحابي الصريح حصراً يلمس البوابة — التقليدي deps=undefined (قانون وضع
  // التحرير: صفر استدعاءات AI — يثبته اختبار القناة)
  const cloudDeps = req.method === 'cloud-inpainting'
    ? { registry: deps.registry, usage: deps.usage, cloudInpaintAllowed: () => true }
    : undefined;
  const meta = (req.requestMeta ?? undefined) as Record<string, unknown> | undefined;
  if (req.intent === 'text-removal') {
    const out = await runTextRemoval(db, projectDir, {
      projectId: req.projectId, pageId: req.pageId,
      regionId: req.regionId ?? null, maskDocumentId: req.maskDocumentId ?? null,
      method: req.method, requestMeta: meta as Record<string, string | number | boolean> | undefined,
    }, cloudDeps);
    return {
      jobId: out.jobId, status: out.status, intent: req.intent, method: req.method,
      artifactId: out.artifactId, error: out.error, affectedPx: out.affectedPx,
    };
  }
  if (req.intent === 'bubble-cleanup') {
    const out = await runBubbleCleanup(db, projectDir, req.pageId, {
      regionId: req.regionId!, maskDocumentId: req.maskDocumentId ?? undefined,
      method: req.method, requestMeta: meta,
    }, cloudDeps);
    return {
      jobId: out.jobId, status: out.status, intent: req.intent, method: req.method,
      artifactId: out.artifactId, error: out.error, affectedPx: out.affectedPx,
    };
  }
  const out = await runBackgroundRestoration(db, projectDir, req.pageId, {
    regionId: req.regionId!, maskDocumentId: req.maskDocumentId ?? undefined,
    method: req.method, requestMeta: meta,
  }, cloudDeps);
  return {
    jobId: out.jobId, status: out.status, intent: req.intent, method: req.method,
    artifactId: out.artifactId, error: out.error, affectedPx: out.affectedPx,
  };
}

// ---- 6. cleanup:working-image — القراءة أو إعادة البناء ----

export async function handleCleanupWorkingImage(
  db: Database.Database,
  projectDir: string,
  req: CleanupWorkingImageRequest,
): Promise<CleanupWorkingImageResponse> {
  if (req.rebuild === true) {
    const outcome = buildWorkingImage(db, projectDir, req.pageId);
    if (!outcome.ok) {
      return { ok: false, code: outcome.refusal.code, detail: outcome.refusal.detail };
    }
    const merged = outcome.result.mergedArtifacts;
    // إصلاح مركزي (اصطياد W1-هـ): result.data هو RGBA خام وليس PNG —
    // الترميز عبر encodeImagePng الموحّد قبل النقل (البصمة على القرص
    // محفوظة داخل buildWorkingImage نفسه؛ هنا مسقل نقل فقط).
    let pngBase64: string | null = null;
    if (merged > 0 && outcome.result.data.byteLength > 0) {
      const png = await encodeImagePng({
        width: outcome.result.width, height: outcome.result.height,
        rgba: outcome.result.data,
      });
      pngBase64 = toBase64(png);
    }
    return {
      ok: true, pageId: req.pageId, width: outcome.result.width,
      height: outcome.result.height, mergedArtifacts: merged, pngBase64,
    };
  }
  // قراءة الختم المخزن — صف واحد لكل صفحة (getWorkingImage)
  const row = getWorkingImage(db, req.pageId);
  if (row === null) {
    // لا ختم بعد: أبعاد الصفحة الصادقة + لا بايتات (الرندرر يعرض الأصل)
    const page = db
      .prepare(`SELECT width, height FROM pages WHERE id = ?`)
      .get(req.pageId) as { width: number; height: number } | undefined;
    if (!page) throw new Error(`PAGE_NOT_FOUND:${req.pageId}`);
    return {
      ok: true, pageId: req.pageId, width: page.width, height: page.height,
      mergedArtifacts: 0, pngBase64: null,
    };
  }
  const abs = join(projectDir, row.filePath);
  if (!existsSync(abs)) throw new Error(`WORKING_FILE_MISSING:${req.pageId}`);
  const bytes = new Uint8Array(readFileSync(abs));
  if (sha256Hex(bytes) !== row.sha256) throw new Error(`WORKING_SHA_MISMATCH:${req.pageId}`);
  return {
    ok: true, pageId: row.pageId, width: row.width, height: row.height,
    mergedArtifacts: row.liveArtifactIds.length, pngBase64: toBase64(bytes),
  };
}

// ---- 6-ج. cleanup:undo / cleanup:redo — قناتا التراجع/الإعادة (PHASE 18) ----

/**
 * مسقط النتيجة الموحدة إلى عقد القناة (تحكيم 18-8): الانتقال الناجح يرمّز
 * RGBA الخام لصورة العمل الجديدة عبر encodeImagePng الموحّد (مسقل نقل فقط —
 * البصمة على القرص ختمها buildWorkingImage داخل المحرك)؛ الرفض يمر كما هو.
 */
async function projectUndoRedoOutcome(
  outcome: CleanupUndoRedoOutcome,
): Promise<CleanupUndoRedoResponse> {
  if (!outcome.ok) {
    return { ok: false, code: outcome.refusal.code, detail: outcome.refusal.detail };
  }
  let pngBase64: string | null = null;
  if (outcome.workingImage !== null) {
    const png = await encodeImagePng({
      width: outcome.workingImage.width,
      height: outcome.workingImage.height,
      rgba: outcome.workingImage.data,
    });
    pngBase64 = toBase64(png);
  }
  return {
    ok: true,
    kind: outcome.kind,
    pageId: outcome.pageId,
    artifactId: outcome.artifactId,
    restoredArtifactId: outcome.restoredArtifactId,
    undoDepth: outcome.undoDepth,
    redoDepth: outcome.redoDepth,
    pngBase64,
    width: outcome.workingImage?.width ?? 0,
    height: outcome.workingImage?.height ?? 0,
    mergedArtifacts: outcome.workingImage?.mergedArtifacts ?? 0,
    workingImageRefusal: outcome.workingImageRefusal,
  };
}

export async function handleCleanupUndo(
  db: Database.Database,
  projectDir: string,
  req: CleanupUndoRedoRequest,
): Promise<CleanupUndoRedoResponse> {
  // projectDir يمر عبر محرك التراجع (قراءة بصمة الهدف/السابق وإعادة البناء)
  const outcome = runCleanupUndo(db, projectDir, req.pageId);
  return projectUndoRedoOutcome(outcome);
}

export async function handleCleanupRedo(
  db: Database.Database,
  projectDir: string,
  req: CleanupUndoRedoRequest,
): Promise<CleanupUndoRedoResponse> {
  const outcome = runCleanupRedo(db, projectDir, req.pageId);
  return projectUndoRedoOutcome(outcome);
}

// ---- 7. قنوات القناع — المراسي main-side (تحكيم 16-5) ----

export async function handleMaskCreate(
  db: Database.Database,
  projectDir: string,
  req: MaskCreateRequest,
): Promise<MaskCreateResponse> {
  // المرساة من صف الصفحة — الرندرر لا يرسل أبعاداً أبداً
  const page = db
    .prepare(`SELECT width, height, hash FROM pages WHERE id = ?`)
    .get(req.pageId) as { width: number; height: number; hash: string } | undefined;
  if (!page) throw new Error(`PAGE_NOT_FOUND:${req.pageId}`);
  const { document, version } = await createMaskDocument(db, projectDir, {
    pageId: req.pageId, regionId: req.regionId ?? null, kind: req.kind,
    imageHash: page.hash, width: page.width, height: page.height, actor: 'user',
  });
  return {
    document: {
      id: document.id, pageId: document.pageId, regionId: document.regionId,
      kind: document.kind, width: document.width, height: document.height,
      currentVersionId: document.currentVersionId,
      createdAt: document.createdAt, updatedAt: document.updatedAt,
    },
    version: {
      id: version.id, documentId: version.documentId, version: version.version,
      paintedPx: version.paintedPx, author: version.author, createdAt: version.createdAt,
    },
  };
}

export async function handleMaskEdit(
  db: Database.Database,
  projectDir: string,
  req: MaskEditRequest,
): Promise<MaskEditResponse> {
  const version = await applyMaskEdit(db, projectDir, req.documentId, req.edit, {
    actor: req.opts?.actor ?? 'user',
    protectDocumentId: req.opts?.protectDocumentId ?? null,
    overrideLocked: req.opts?.overrideLocked ?? false,
    rationale: req.opts?.rationale,
  });
  return {
    version: {
      id: version.id, documentId: version.documentId, version: version.version,
      paintedPx: version.paintedPx, author: version.actor, createdAt: version.createdAt,
    },
  };
}

export async function handleMaskPreview(
  db: Database.Database,
  _projectDir: string,
  req: MaskDocumentTargetRequest,
): Promise<MaskPreviewResponse> {
  const p = await getMaskPreview(db, _projectDir, req.documentId);
  if (p === null) throw new Error(`MASK_DOCUMENT_NOT_FOUND:${req.documentId}`);
  return {
    pngBase64: toBase64(p.png), version: p.version, paintedPx: p.paintedPx,
    width: p.width, height: p.height, contentHash: p.contentHash,
  };
}

export function handleMaskState(
  db: Database.Database,
  _projectDir: string,
  req: MaskDocumentTargetRequest,
): MaskStateResponse {
  const st = getMaskDocumentState(db, req.documentId);
  if (st === null) throw new Error(`MASK_DOCUMENT_NOT_FOUND:${req.documentId}`);
  const versions = listMaskVersions(db, req.documentId).map((v) => ({
    id: v.id, documentId: v.documentId, version: v.version,
    paintedPx: v.paintedPx, author: v.actor, createdAt: v.createdAt,
  }));
  return {
    document: {
      id: st.document.id, pageId: st.document.pageId, regionId: st.document.regionId,
      kind: st.document.kind, width: st.document.width, height: st.document.height,
      currentVersionId: st.document.currentVersionId,
      createdAt: st.document.createdAt, updatedAt: st.document.updatedAt,
    },
    activeVersionId: st.activeVersionId,
    regionLocked: st.regionLocked,
    versionCount: st.versionCount,
    versions,
  };
}

// ---- 8. قنوات الإصلاح اليدوي (P15 فوق IPC — تحكيم 16-10-ج) ----

function decodePatches(
  req: RepairPreviewRequest | RepairRunRequest,
): { ops: RepairOpEnvelope[]; patches: Map<string, Uint8Array> } {
  const ops = req.ops as RepairOpEnvelope[];
  const patches = new Map<string, Uint8Array>();
  for (const a of req.patchAssets ?? []) patches.set(a.patchAssetId, fromBase64(a.pngBase64));
  return { ops, patches };
}

function readPageOriginal(db: Database.Database, projectDir: string, pageId: string): Uint8Array {
  const page = db
    .prepare(`SELECT original_path FROM pages WHERE id = ?`)
    .get(pageId) as { original_path: string } | undefined;
  if (!page) throw new Error(`PAGE_NOT_FOUND:${pageId}`);
  // إصلاح مركزي (اصطياد W1-د): original_path قد يكون مطلقاً (ImportService
  // يخزن مطلقاً) — فرع isAbsolute + بوابة احتواء R-ANCHOR حرفياً من
  // workingImage.ts:246-250 (الأصل خارج المشروع لا يُقرأ أبداً عبر IPC).
  const abs = isAbsolute(page.original_path)
    ? page.original_path
    : join(projectDir, page.original_path);
  if (!isPathInside(projectDir, abs)) {
    throw new Error(`ORIGINAL_UNREADABLE:${pageId}:uncontained`);
  }
  try {
    return new Uint8Array(readFileSync(abs));
  } catch {
    throw new Error(`ORIGINAL_UNREADABLE:${pageId}`);
  }
}

export async function handleRepairPreview(
  db: Database.Database,
  projectDir: string,
  req: RepairPreviewRequest,
): Promise<RepairPreviewResponse> {
  const original = readPageOriginal(db, projectDir, req.pageId);
  const { ops, patches } = decodePatches(req);
  const p = await previewManualRepair(original, ops, patches);
  // الترميز الحتمي الموحّد للمستودع (encodeImagePng — نفس مسار المحركات)
  const png = await encodeImagePng(p.image);
  return {
    pngBase64: toBase64(png),
    width: p.image.width, height: p.image.height,
    opsApplied: p.opsApplied, affectedPx: p.affectedPx,
  };
}

export async function handleRepairRun(
  db: Database.Database,
  projectDir: string,
  req: RepairRunRequest,
): Promise<RepairRunResponse> {
  const { ops, patches } = decodePatches(req);
  const patchAssets = [...patches.entries()].map(([patchAssetId, png]) => ({ patchAssetId, png }));
  const out = await runManualRepair(
    db, projectDir,
    {
      projectId: req.projectId, pageId: req.pageId, regionId: req.regionId ?? null,
      ops, requestMeta: (req.requestMeta ?? undefined) as Record<string, unknown> | undefined,
    },
    patchAssets,
  );
  return {
    jobId: out.jobId, status: out.status, artifactId: out.artifactId,
    opsApplied: out.opsApplied, affectedPx: out.affectedPx,
    historyRevision: out.historyRevision,
  };
}
