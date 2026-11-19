// CleanupUndoEngine — STAGE 05 · PHASE 18 · FR-T5-013 (row 19: تراجع/إعادة متعدد
// الخطوات شاملاً عكس التنظيف المقبول)
// ============================================================================
// المحرك المحروس للتراجع/الإعادة فوق جدول history الملزم (تحكيمات 18-4..18-6):
// الكومتان دالة نقية في الصفوف وحدها (deriveCleanupUndoState — لا حالة خارج
// السجل: تعافٍ من الانهيار بلا حالة إضافية)، والانتقالان معاملتان موحدتان
// مع بذرة history داخل كل منهما، والرفض = صفر كتابة دائماً (نمط العائلة).
//
// العلاقة مع مسار الطور 16 (تحكيم 18-9): runCompositionAccept وrecordCleanupReview
// وcleanup:review لا يُمسّان — هذا المحرك يؤلّف معها: يقرأ صفوفها (cleanup:accept
// وبذورها) ويعكس آثارها عبر انتقالات المتجر المسمّاة (18-10). الإعادة لا تمرّ
// عبر runCompositionAccept (تحكيم 18-5: تمييز الصفوف + البوابات تحرس قراراً
// جديداً لا آلية استرجاع) — حرسها حرس الطمأنينة: الحالة والبصمة والأبعاد.
//
// القوانين الملزمة:
//  (1) الواجهة متزامنة: runCleanupUndo / runCleanupRedo تعيدان
//      CleanupUndoRedoOutcome — المعالجات (cleanupIpc.ts) بلا Electron فوقهما.
//  (2) الرفض = صفر كتابة: كل بوابة قبل المعاملة؛ اتحاد الأكواد مغلق في
//      العقد المشترك (CleanupUndoRedoRefusalCode السبعة).
//  (3) المعاملة الواحدة: انتقالات الحالة + بذرة history داخل db.transaction
//      واحدة (مرآة runCompositionAccept) — revision = MAX(revision)+1 على
//      الجدول كله (قانون historyWriter — مسار تسجيل P13/P16).
//  (4) صفوف cleanup_reviews لا تُمسّ أبداً (سجل تدقيق إلحاقي — تحكيم 18-4/4).
//  (5) بعد كل انتقال ناجح: إعادة بناء صورة العمل داخل النداء نفسه (حتمية
//      من الحيّ) — الرد يحملها مع عمقَي الكومتين الجديدين.
//  (6) الأصل لا يُمسّ أبداً (NFR-T5-001): لا مسار كتابة هنا يلمس original_path.
// ============================================================================

import type Database from 'better-sqlite3';
import { appendMemoryDecision } from '../memory/memoryEngine';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CLEANUP_UNDO_HISTORY_KINDS,
  deriveCleanupUndoState,
} from '../../../shared/cleaning/cleanupUndo';
import type { CleanupHistoryEntry, CleanupUndoRedoRefusalCode } from '../../../shared/cleaning/cleanupUndo';
import type { WorkingImageRefusalCode } from '../../../shared/cleaning/workingImage';
import { buildWorkingImage } from './workingImage';
import {
  demoteAcceptedArtifact,
  promoteArtifactToAccepted,
  restoreAcceptedArtifact,
} from './cleanupStore';

// ---- النتيجة الموحدة ----

/** صورة العمل الجديدة بعد الانتقال (مدمجة في الرد — تحكيم 18-4/6). */
export interface CleanupUndoRedoWorkingImage {
  width: number;
  height: number;
  mergedArtifacts: number;
  /** RGBA الخام للمزج (>0 عند دمج فعلي) — المعالج يرمّزها للنقل. */
  data: Uint8Array;
}

export type CleanupUndoRedoOutcome =
  | {
    ok: true;
    kind: 'cleanup:undo-accept' | 'cleanup:redo-accept';
    pageId: string;
    artifactId: string;
    restoredArtifactId: string | null;
    undoDepth: number; // عمق التراجع المتبقي بعد الانتقال
    redoDepth: number; // عمق الإعادة المتبقي بعد الانتقال
    workingImage: CleanupUndoRedoWorkingImage | null; // null عند الأصل النقي (merged=0)
    /** رفض إعادة بناء صورة العمل بعد انتقال ناجح — صادق منفصل: الانتقال
     *  التزم فعلاً (ok:true) والرفض يخص البناء وحده (مثلاً تدويس مصنوع
     *  للدور الآخر)؛ لا نجاح مزيف ولا إنكار انتقال وقع. */
    workingImageRefusal: { code: WorkingImageRefusalCode; detail: string } | null;
  }
  | {
    ok: false;
    refusal: { code: CleanupUndoRedoRefusalCode; detail: string };
  };

// ---- مرايا خاصة ----

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function refuse(code: CleanupUndoRedoRefusalCode, detail: string): CleanupUndoRedoOutcome {
  return { ok: false, refusal: { code, detail } };
}

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

// ---- قراءة السجل والاشتقاق ----

interface HistoryRawRow {
  kind: string;
  payload: string;
  inverse: string;
}

/** قراءة صفوف المشي للصفحة بترتيب الإدراج (rowid — تحكيم 18-6) وتحويلها
 *  إلى كيانات العقد؛ الصفوف غير القابلة للفك تُتخطى توثيقاً لا صمتاً
 *  (نفس قانون deriveCleanupUndoState: السجل المصاب لا يمنع التراجع السليم). */
function readWalkRows(db: Database.Database, pageId: string): CleanupHistoryEntry[] {
  const placeholders = CLEANUP_UNDO_HISTORY_KINDS.map(() => '?').join(', ');
  const rows = db
    .prepare(
      `SELECT kind, payload, inverse FROM history
       WHERE page_id = ? AND kind IN (${placeholders})
       ORDER BY rowid ASC`,
    )
    .all(pageId, ...CLEANUP_UNDO_HISTORY_KINDS) as HistoryRawRow[];
  const out: CleanupHistoryEntry[] = [];
  for (const r of rows) {
    try {
      const payload = JSON.parse(r.payload);
      const inverse = JSON.parse(r.inverse);
      if (!isPlainObject(payload) || !isPlainObject(inverse)) continue;
      out.push({ kind: r.kind, payload, inverse });
    } catch {
      continue; // صف تالفة بذرته — تجاوز موثّق (تحكيم 18-6)
    }
  }
  return out;
}

/** أحدث صف قبول لمصنوع بعينه — inverse.previousAcceptedArtifactId هو السابق
 *  المسجل وقت القبول (الحقيقة التاريخية — تحكيم 18-4/2). null عند عدم الوجود. */
function latestAcceptEntry(
  entries: readonly CleanupHistoryEntry[],
  artifactId: string,
): { previousAcceptedArtifactId: string | null } | null {
  let found: { previousAcceptedArtifactId: string | null } | null = null;
  for (const e of entries) {
    if (e.kind !== 'cleanup:accept') continue;
    if (e.payload.artifactId !== artifactId) continue;
    const prev = e.inverse.previousAcceptedArtifactId;
    found = {
      previousAcceptedArtifactId:
        typeof prev === 'string' && prev.length > 0 ? prev : null,
    };
  }
  return found; // الأحدث يفوز (قبولات متكررة لنفس المصنوع عبر المراجعة)
}

// ---- بذرة history (قانون historyWriter حرفياً — مسار P13/P16) ----

interface SeedInput {
  pageId: string;
  kind: 'cleanup:undo-accept' | 'cleanup:redo-accept';
  payload: Record<string, unknown>;
  inverse: Record<string, unknown>;
  label: string;
}

function seedHistory(db: Database.Database, seed: SeedInput): void {
  const revRow = db
    .prepare(`SELECT COALESCE(MAX(revision), 0) AS r FROM history`)
    .get() as { r: number };
  db.prepare(
    `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
  ).run(
    `h:undo:${seed.pageId}:${revRow.r + 1}`,
    seed.pageId, seed.kind,
    JSON.stringify(seed.payload), JSON.stringify(seed.inverse),
    seed.label, 'user', Date.now(), revRow.r + 1,
  );
}

// ---- صفوف خام ----

interface PageDimsRow { width: number; height: number }

interface ArtifactGateRow {
  id: string;
  status: string;
  superseded_by: string | null;
  file_path: string;
  sha256: string;
  width: number;
  height: number;
  role: string;
  job_id: string;
  provider_id: string | null;
}

function readArtifact(db: Database.Database, artifactId: string): ArtifactGateRow | null {
  const r = db
    .prepare(
      `SELECT id, status, superseded_by, file_path, sha256, width, height, role, job_id, provider_id
       FROM cleanup_artifacts WHERE id = ?`,
    )
    .get(artifactId) as ArtifactGateRow | undefined;
  return r ?? null;
}

/** صف الذاكرة لقرار UNDO/redo-ACCEPT — يُدخل دوماً داخل معاملة المتصل (حارس المحرك يُحكم). */
function appendUndoRedoMemory(
  db: Database.Database,
  outcome: 'ACCEPTED' | 'UNDO',
  artifact: ArtifactGateRow,
  pageId: string,
  extraRefs: { undoOf?: string; restoredArtifactId?: string | null; redoOf?: string; redo?: boolean },
): void {
  const job = db
    .prepare(`SELECT intent, method FROM cleanup_jobs WHERE id = ?`)
    .get(artifact.job_id) as { intent: string; method: string } | undefined;
  if (!job) throw new Error(`MEMORY_JOB_MISSING:${artifact.job_id}`);
  appendMemoryDecision(db, {
    family: job.intent,
    engine: job.method,
    path: artifact.provider_id ?? 'local-engine',
    outcome,
    refs: {
      jobId: artifact.job_id, artifactId: artifact.id, pageId,
      regionId: null, role: artifact.role, ...extraRefs,
    },
    reviewer: 'user',
  });
}

// ---- القلب 1: التراجع (تحكيم 18-4) ----

/**
 * runCleanupUndo — العكس المحروس لآخر قبول غير معكوس:
 * بوابات (صفحة ← اشتقاق ← حيّ ← بصمة) كلها قبل المعاملة (صفر كتابة عند
 * الرفض)؛ ثم معاملة واحدة: خفض الهدف (demoteAcceptedArtifact) + استعادة
 * السابق المُزاح إن وُجد (restoreAcceptedArtifact) + بذرة
 * cleanup:undo-accept؛ ثم إعادة بناء صورة العمل داخل النداء.
 */
export function runCleanupUndo(
  db: Database.Database,
  projectDir: string,
  pageId: string,
): CleanupUndoRedoOutcome {
  // (1) الصفحة
  const page = db
    .prepare(`SELECT width, height FROM pages WHERE id = ?`)
    .get(pageId) as PageDimsRow | undefined;
  if (page === undefined) return refuse('PAGE_NOT_FOUND', pageId);

  // (2) الاشتقاق النقي
  const entries = readWalkRows(db, pageId);
  const state = deriveCleanupUndoState(entries);
  const target = state.undoStack[state.undoStack.length - 1] ?? null;
  if (target === null) return refuse('UNDO_EMPTY', pageId);

  // (3) الهدف حيّ (دفاعي — الاشتقاق يضمنه على السجل السليم)
  const artifact = readArtifact(db, target);
  if (artifact === null) return refuse('UNDO_TARGET_NOT_LIVE', `${target}:missing`);
  if (artifact.status.toUpperCase() !== 'ACCEPTED' || artifact.superseded_by !== null) {
    return refuse('UNDO_TARGET_NOT_LIVE', `${target}:${artifact.status}`);
  }

  // (4) بوابة البصمة — تدويس الملف بين القبول والتراجع يمنع العكس الصامت
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(readFileSync(join(projectDir, artifact.file_path)));
  } catch {
    return refuse('UNDO_TARGET_STALE', `${target}:unreadable`);
  }
  if (sha256Hex(bytes) !== artifact.sha256.toLowerCase()) {
    return refuse('UNDO_TARGET_STALE', target);
  }

  // (5) السابق المُزاح من بذرة القبول الأحدث للهدف (الحقيقة التاريخية)
  const accept = latestAcceptEntry(entries, target);
  if (accept === null) return refuse('UNDO_TARGET_NOT_LIVE', `${target}:no-accept-row`);
  const previous = accept.previousAcceptedArtifactId;
  if (previous !== null) {
    const prevRow = readArtifact(db, previous);
    if (prevRow === null || prevRow.status.toUpperCase() !== 'ACCEPTED' || prevRow.superseded_by === null) {
      // السابق المسجل ليس مُزاحاً حيّاً — السجل والحالة تعارضا (إصلاح خارجي؟)
      // رفض صاخب لا ترقيع صامت (تحكيم 18-4/5).
      return refuse('UNDO_TARGET_NOT_LIVE', `${target}:previous:${previous}`);
    }
  }

  // (6) المعاملة الواحدة
  const tx = db.transaction(() => {
    demoteAcceptedArtifact(db, target);
    if (previous !== null) restoreAcceptedArtifact(db, previous);
    appendUndoRedoMemory(db, 'UNDO', artifact, pageId, {
      undoOf: target, restoredArtifactId: previous,
    });
    seedHistory(db, {
      pageId,
      kind: 'cleanup:undo-accept',
      payload: { kind: 'cleanup:undo-accept', artifactId: target, restoredArtifactId: previous, role: artifact.role },
      inverse: { kind: 'cleanup:redo-accept', artifactId: target },
      label: 'تراجع عن قبول تنظيف',
    });
  });
  tx();

  return postTransition(db, projectDir, pageId, 'cleanup:undo-accept', target, previous);
}

// ---- القلب 2: الإعادة (تحكيم 18-5) ----

/**
 * runCleanupRedo — إعادة تطبيق آخر تراجع غير مُعاد: حرس الطمأنينة (الحالة
 * REVIEW_REQUIRED + البصمة + الأبعاد) ثم معاملة واحدة: إزاحة الحيّ الجاري
 * لنفس (الصفحة، الدور) (إعادة اشتقاق «السابق» من الحالة الجارية — 18-5) +
 * ترقية الهدف (promoteArtifactToAccepted) + بذرة cleanup:redo-accept؛ ثم
 * إعادة بناء صورة العمل.
 */
export function runCleanupRedo(
  db: Database.Database,
  projectDir: string,
  pageId: string,
): CleanupUndoRedoOutcome {
  // (1) الصفحة
  const page = db
    .prepare(`SELECT width, height FROM pages WHERE id = ?`)
    .get(pageId) as PageDimsRow | undefined;
  if (page === undefined) return refuse('PAGE_NOT_FOUND', pageId);

  // (2) الاشتقاق النقي
  const entries = readWalkRows(db, pageId);
  const state = deriveCleanupUndoState(entries);
  const target = state.redoStack[state.redoStack.length - 1] ?? null;
  if (target === null) return refuse('REDO_EMPTY', pageId);

  // (3) حرس الطمأنينة 1: الحالة
  const artifact = readArtifact(db, target);
  if (artifact === null) return refuse('REDO_TARGET_NOT_REVIEWABLE', `${target}:missing`);
  if (artifact.status.toUpperCase() !== 'REVIEW_REQUIRED') {
    return refuse('REDO_TARGET_NOT_REVIEWABLE', `${target}:${artifact.status}`);
  }

  // (4) حرس الطمأنينة 2+3: البصمة والأبعاد (العالم لم يتغير بينهما)
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(readFileSync(join(projectDir, artifact.file_path)));
  } catch {
    return refuse('REDO_TARGET_STALE', `${target}:unreadable`);
  }
  if (sha256Hex(bytes) !== artifact.sha256.toLowerCase()) {
    return refuse('REDO_TARGET_STALE', target);
  }
  if (artifact.width !== page.width || artifact.height !== page.height) {
    return refuse('REDO_TARGET_STALE', `${target}:${artifact.width}x${artifact.height}`);
  }

  // (5) «السابق» الجاري (إعادة الاشتقاق — تحكيم 18-5): الحيّ الحالي لنفس
  // الدور غير الهدف هو من سيُزاح داخل معاملة الترقية.
  const tx = db.transaction(() => {
    promoteArtifactToAccepted(db, target);
    appendUndoRedoMemory(db, 'ACCEPTED', artifact, pageId, {
      redoOf: target, redo: true,
    });
    seedHistory(db, {
      pageId,
      kind: 'cleanup:redo-accept',
      payload: { kind: 'cleanup:redo-accept', artifactId: target, role: artifact.role },
      inverse: { kind: 'cleanup:undo-accept', artifactId: target },
      label: 'إعادة قبول تنظيف معكوس',
    });
  });
  tx();

  return postTransition(db, projectDir, pageId, 'cleanup:redo-accept', target, null);
}

// ---- ما بعد الانتقال: الاشتقاق الجديد + إعادة بناء صورة العمل ----

function postTransition(
  db: Database.Database,
  projectDir: string,
  pageId: string,
  kind: 'cleanup:undo-accept' | 'cleanup:redo-accept',
  artifactId: string,
  restoredArtifactId: string | null,
): CleanupUndoRedoOutcome {
  const state = deriveCleanupUndoState(readWalkRows(db, pageId));
  const build = buildWorkingImage(db, projectDir, pageId);
  if (!build.ok) {
    // الانتقال التزم والبناء رفض — الفصل الصادق (تحكيم 18-4/6): الرد
    // ok:true + workingImageRefusal منفصل؛ الرفض يخص البناء وحده (مثلاً
    // تدويس مصنوع للدور الآخر) — المراجعة اليدوية تصلحه وإعادة البناء
    // تعمل حينها. لا نجاح مزيف ولا إنكار انتقال وقع.
    return {
      ok: true,
      kind,
      pageId,
      artifactId,
      restoredArtifactId,
      undoDepth: state.undoStack.length,
      redoDepth: state.redoStack.length,
      workingImage: null,
      workingImageRefusal: { code: build.refusal.code, detail: build.refusal.detail },
    };
  }
  const merged = build.result.mergedArtifacts;
  return {
    ok: true,
    kind,
    pageId,
    artifactId,
    restoredArtifactId,
    undoDepth: state.undoStack.length,
    redoDepth: state.redoStack.length,
    workingImage:
      merged > 0 && build.result.data.byteLength > 0
        ? {
          width: build.result.width,
          height: build.result.height,
          mergedArtifacts: merged,
          data: build.result.data,
        }
        : null,
    workingImageRefusal: null,
  };
}
