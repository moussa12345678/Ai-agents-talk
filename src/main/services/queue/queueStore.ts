// ═══════════════════════════════════════════════════════════════════════════
// src/main/services/queue/queueStore.ts — STAGE 06 · PHASE 07 (FR-T6-010 · S6-M)
// ═══════════════════════════════════════════════════════════════════════════
// مخزن طابور المراجعة الموحد المثابر — جدول review_queue في قاعدة المشروع
// (هجرة v7). كل المنتجين يمرّون عبر enqueueReviewItem حصراً؛ والإسقاط
// AgentState.reviewQueue يُشتق من agentQueueProjection (لا مصفوفة RAM).
//
// قوانين ملزمة:
//   • dedup = فهرس فريد جزئي (family, page_id, region_id, reason_code) WHERE
//     status='OPEN' (نمط idx_cleanup_artifacts_live_accepted) — على الكود
//     المصنف المجمد لا النص الحر؛ العيب نفسه بعد DISMISS يفتح بنداً جديداً
//     (لا تكتيم دائماً — عقيدة «إعلان لا صمت»).
//   • دورة الحالة OPEN→DECIDED/DISMISSED أحادية الاتجاه؛ القرار بشري حصراً
//     (decided_by='user' — L5/FR-T6-015)؛ القرار المزدوج يُرفض مصنَّفاً
//     (سبق ILLEGAL_REVIEW_STATE) — لا idempotence صامت.
//   • بلا ON DELETE CASCADE عمداً (S6-Q): حذف المالك لا يبتلع البند — الفازة
//     08 تقرأه ORPHANED fail-visible.
//   • المعالجات نقية فوق اتصال مفتوح (نمط cleanupIpc — لا فتح لكل إدراج).
import type BetterSqlite3 from 'better-sqlite3';
import { newId } from '../../db/database';
import { MAX_AGENT_QUEUE_PROJECTION, MAX_QUEUE_REASON_CHARS, type QueueItemRecord } from '@shared/contracts/queueChannels';

/** اتحاد العائلات المجمد (FR-T6-010) — translation مسجلة بعقد ومنتجها التشغيلي dormant */
export type QueueFamily = 'qc' | 'cleanup' | 'needs-cloud' | 'chapter-budget' | 'translation';
export const QUEUE_FAMILIES: readonly QueueFamily[] = ['qc', 'cleanup', 'needs-cloud', 'chapter-budget', 'translation'] as const;

export interface EnqueueReviewInput {
  family: QueueFamily;
  pageId?: string | null;
  regionId?: string | null;
  reasonCode: string;
  reason: string;
}

/** إدراج بند مراجعة — true: أُدرج؛ false: dedup أصاب (بند OPEN قائم بنفس المفتاح) */
export function enqueueReviewItem(db: BetterSqlite3.Database, item: EnqueueReviewInput): boolean {
  const pageId = item.pageId ?? '';
  const regionId = item.regionId ?? '';
  // الدفاع الأخير: نص السبب يُقص عند الحد المسمّى (قوالب المنتجين محدودة أصلاً)
  const reason = item.reason.slice(0, MAX_QUEUE_REASON_CHARS);
  const reasonCode = item.reasonCode.slice(0, 128);
  const now = new Date().toISOString();
  try {
    db.prepare(
      `INSERT INTO review_queue (id, family, page_id, region_id, reason_code, reason, status, attempts, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'OPEN', 0, ?, ?)`,
    ).run(newId('rq'), item.family, pageId, regionId, reasonCode, reason, now, now);
    return true;
  } catch (e) {
    // الفهرس الفريد الجزئي: بند OPEN قائم بنفس (family, page, region, reason_code)
    if (e instanceof Error && /UNIQUE constraint failed/i.test(e.message)) return false;
    throw e;
  }
}

/** البنود المفتوحة بترتيب الإدراج (rowid) — بحد مسمّى */
export function listReviewQueue(db: BetterSqlite3.Database, limit: number): QueueItemRecord[] {
  return db
    .prepare(
      `SELECT id, family, page_id AS pageId, region_id AS regionId, reason_code AS reasonCode,
              reason, status, attempts, created_at AS createdAt, updated_at AS updatedAt
       FROM review_queue WHERE status = 'OPEN' ORDER BY rowid ASC LIMIT ?`,
    )
    .all(limit) as QueueItemRecord[];
}

export function countOpenReviewItems(db: BetterSqlite3.Database): number {
  return (db.prepare(`SELECT COUNT(*) AS c FROM review_queue WHERE status = 'OPEN'`).get() as { c: number }).c;
}

/** قرار بشري (L5) — أحادي الاتجاه مع رفض مصنَّف للقرار المزدوج واليتيم المجهول */
export function decideReviewItem(
  db: BetterSqlite3.Database,
  itemId: string,
  decision: 'DECIDED' | 'DISMISSED',
): 'ok' | 'QUEUE_NOT_FOUND' | 'QUEUE_ALREADY_DECIDED' {
  const r = db
    .prepare(
      `UPDATE review_queue SET status = ?, decided_by = 'user', decided_at = ?, updated_at = ?
       WHERE id = ? AND status = 'OPEN'`,
    )
    .run(decision, new Date().toISOString(), new Date().toISOString(), itemId);
  if (r.changes === 1) return 'ok';
  const row = db.prepare(`SELECT status FROM review_queue WHERE id = ?`).get(itemId) as { status: string } | undefined;
  return row ? 'QUEUE_ALREADY_DECIDED' : 'QUEUE_NOT_FOUND';
}

/** إسقاط AgentState.reviewQueue — بنود OPEN للمشروع بسقف مسمّى (البث لا يحمل الجدول كاملاً) */
export function agentQueueProjection(db: BetterSqlite3.Database): { pageId: string; reason: string }[] {
  return listReviewQueue(db, MAX_AGENT_QUEUE_PROJECTION).map((r) => ({ pageId: r.pageId, reason: r.reason }));
}
