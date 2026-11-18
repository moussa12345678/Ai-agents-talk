// ═══════════════════════════════════════════════════════════════════════════
// src/main/services/queue/queueStore.ts — STAGE 06 · PHASE 07+08 (FR-T6-010/013/014 · S6-M/S6-Q)
// ═══════════════════════════════════════════════════════════════════════════
// مخزن طابور المراجعة الموحد المثابر — جدول review_queue في قاعدة المشروع
// (هجرة v7 + فهرس عدّاد v8). كل المنتجين يمرّون عبر enqueueReviewItem حصراً؛
// والإسقاط AgentState.reviewQueue يُشتق من agentQueueProjection (لا مصفوفة RAM).
//
// قوانين الفازة 08 الملزمة (تدقيق W21-A/D):
//   • اليتيم (FR-T6-013): بلا CASCADE عمداً — حذف الصفحة/المصنوع لا يبتلع
//     البند؛ يُقرأ orphaned=true (LEFT JOIN pages + cleanup_artifacts لعائلة
//     cleanup). قرار DECIDED على يتيم ⇒ رفض مصنّف QUEUE_ORPHANED (لا تنفيذ
//     على مالك ميت)؛ الاستبعاد البشري DISMISSED مسموح — لا خلود: اليتامى
//     الخالدون كانوا سيملؤون سقف الإسقاط 50 ويخرجون البنود الحية صامتين
//     (حسم تصميمي موثق بالدفتر — fail-visible لا fail-immortal).
//   • العدّاد (FR-T6-014): مترولوجيا «مرات تكرار العيب» لا «محاولات المحرك»
//     — حارس الحلقة هو L1/withRetry. الإدراج الأول attempts=1؛ ارتطام الديدب
//     ببند OPEN ⇒ attempts+1 وتحديث النص (بند واحد يتضخم — «استنفاد ثانٍ ⇒
//     بند exhausted لا إعادة إدراج»)؛ إعادة الفتح بعد DISMISS ترث MAX عبر
//     كل الصفوف (فهرس v8 يجعلها seek لا مسحاً).
//   • هوية الفصل (صيد W21-A/ث3): منتجو chapter-budget يمررون chapterId في
//     regionId — مفتاح الديدب يميز الفصول فلا يُبتلع فصل بفصل آخر.
//   • الديدب المصنّف (صيد W21-A/ث5): البلع يقبل حصراً خرق الفهرس الجزئي
//     (رسالة تسمّي reason_code) — خرق PK أو أي فهرس آخر يُعاد رميه.
//   • الحسم (FR-T6-012): settleCleanupQueueRow يغلق بند المصنوع من مسار
//     cleanup:review نفسه — لا زومبي بين لوحة المصنوع والطابور؛ وقرار
//     الطابور غير cleanup يسلك decideReviewItem (رفض مزدوج/يتيم مصنّف).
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

export type DecideVerdict = 'ok' | 'QUEUE_NOT_FOUND' | 'QUEUE_ALREADY_DECIDED' | 'QUEUE_ORPHANED';

/** الكود المصنف المجمد الشكل — كل ما خرج عنه يُختم UNCLASSIFIED (لا مفتاح ديدب حر) */
function normalizeReasonCode(code: string): string {
  return /^[A-Z][A-Z0-9_]{0,63}$/.test(code) ? code : 'UNCLASSIFIED';
}

/** إدراج بند مراجعة — true: أُدرج؛ false: ديدب ضخّم بنداً مفتوحاً قائماً (عدّاده +1) */
export function enqueueReviewItem(db: BetterSqlite3.Database, item: EnqueueReviewInput): boolean {
  const pageId = item.pageId ?? '';
  const regionId = item.regionId ?? '';
  const reason = item.reason.slice(0, MAX_QUEUE_REASON_CHARS);
  const reasonCode = normalizeReasonCode(item.reasonCode);
  const now = new Date().toISOString();
  try {
    // العدّاد المثابر: الإدراج الأول 1، وإعادة الفتح ترث أقصى تكرار سابق للمفتاح
    db.prepare(
      `INSERT INTO review_queue (id, family, page_id, region_id, reason_code, reason, status, attempts, created_at, updated_at)
       SELECT ?, ?, ?, ?, ?, ?, 'OPEN',
              1 + COALESCE((SELECT MAX(attempts) FROM review_queue
                            WHERE family = ? AND page_id = ? AND region_id = ? AND reason_code = ?), 0),
              ?, ?`,
    ).run(newId('rq'), item.family, pageId, regionId, reasonCode, reason, item.family, pageId, regionId, reasonCode, now, now);
    return true;
  } catch (e) {
    // حصراً خرق الفهرس الفريد الجزئي (الرسالة تسمّي أعمدة المفتاح) — خرق PK
    // أو أي قيد آخر يُعاد رميه صوتاً (صيد W21-A/ث5: لا بلع أعمى)
    if (e instanceof Error && /UNIQUE constraint failed/i.test(e.message) && e.message.includes('reason_code')) {
      db.prepare(
        `UPDATE review_queue SET attempts = attempts + 1, reason = ?, updated_at = ?
         WHERE family = ? AND page_id = ? AND region_id = ? AND reason_code = ? AND status = 'OPEN'`,
      ).run(reason, now, item.family, pageId, regionId, reasonCode);
      return false;
    }
    throw e;
  }
}

/** البنود المفتوحة بترتيب الإدراج (rowid) — مع كشف اليُتم (FR-T6-013):
 *  صفحة مذكورة ومحذوفة، أو مصنوع cleanup (region_id) محذوف/متسلسل */
export function listReviewQueue(db: BetterSqlite3.Database, limit: number): QueueItemRecord[] {
  const rows = db
    .prepare(
      `SELECT q.id, q.family, q.page_id AS pageId, q.region_id AS regionId, q.reason_code AS reasonCode,
              q.reason, q.status, q.attempts, q.created_at AS createdAt, q.updated_at AS updatedAt,
              CASE WHEN (q.page_id != '' AND p.id IS NULL)
                    OR (q.family = 'cleanup' AND q.region_id != '' AND ca.id IS NULL)
                   THEN 1 ELSE 0 END AS orphaned
       FROM review_queue q
       LEFT JOIN pages p ON p.id = q.page_id
       LEFT JOIN cleanup_artifacts ca ON q.family = 'cleanup' AND ca.id = q.region_id
       WHERE q.status = 'OPEN' ORDER BY q.rowid ASC LIMIT ?`,
    )
    .all(limit) as (Omit<QueueItemRecord, 'orphaned'> & { orphaned: number })[];
  return rows.map((r) => ({ ...r, orphaned: r.orphaned === 1 }));
}

export function countOpenReviewItems(db: BetterSqlite3.Database): number {
  return (db.prepare(`SELECT COUNT(*) AS c FROM review_queue WHERE status = 'OPEN'`).get() as { c: number }).c;
}

/** بند مفتوح بمعرفه — للتوجيه في ipc (عائلة cleanup تسلك مسار القبول المحروس) */
export function getOpenReviewItem(db: BetterSqlite3.Database, id: string): QueueItemRecord | null {
  return listReviewQueue(db, 1000).find((i) => i.id === id) ?? null;
}

/** تسوية خام داخل معاملة — UPDATE أحادي الاتجاه بلا منطق يتيم (للمسارات
 *  التي حسمتها المحركات نفسها: cleanup:review / فك القبول) */
export function settleReviewItem(
  db: BetterSqlite3.Database,
  itemId: string,
  decision: 'DECIDED' | 'DISMISSED',
): 'ok' | 'QUEUE_NOT_FOUND' | 'QUEUE_ALREADY_DECIDED' {
  const run = db.transaction(() => {
    const r = db
      .prepare(
        `UPDATE review_queue SET status = ?, decided_by = 'user', decided_at = ?, updated_at = ?
         WHERE id = ? AND status = 'OPEN'`,
      )
      .run(decision, new Date().toISOString(), new Date().toISOString(), itemId);
    if (r.changes === 1) return 'ok' as const;
    const row = db.prepare(`SELECT status FROM review_queue WHERE id = ?`).get(itemId) as { status: string } | undefined;
    return row ? ('QUEUE_ALREADY_DECIDED' as const) : ('QUEUE_NOT_FOUND' as const);
  });
  return run();
}

/** قرار بشري (L5) على بنود غير cleanup — أحادي الاتجاه، رفض مزدوج مصنَّف،
 *  ويُتم مصنَّف: DECIDED على يتيم مرفوض (لا تنفيذ على مالك ميت)؛ DISMISSED
 *  مسموح (تنظيف بشري — لا خلود) */
export function decideReviewItem(db: BetterSqlite3.Database, itemId: string, decision: 'DECIDED' | 'DISMISSED'): DecideVerdict {
  const item = getOpenReviewItem(db, itemId);
  if (!item) {
    const row = db.prepare(`SELECT status FROM review_queue WHERE id = ?`).get(itemId) as { status: string } | undefined;
    return row ? 'QUEUE_ALREADY_DECIDED' : 'QUEUE_NOT_FOUND';
  }
  if (item.orphaned && decision === 'DECIDED') return 'QUEUE_ORPHANED';
  return settleReviewItem(db, itemId, decision);
}

/** حسم بند المصنوع المرتبط من مسار cleanup:review نفسه (FR-T6-012 — لا زومبي
 *  بين السطحين): يغلق كل بند cleanup مفتوح يشير للمصنوع */
export function settleCleanupQueueRow(db: BetterSqlite3.Database, artifactId: string, decision: 'DECIDED' | 'DISMISSED'): number {
  const r = db
    .prepare(
      `UPDATE review_queue SET status = ?, decided_by = 'user', decided_at = ?, updated_at = ?
       WHERE family = 'cleanup' AND region_id = ? AND status = 'OPEN'`,
    )
    .run(decision, new Date().toISOString(), new Date().toISOString(), artifactId);
  return r.changes;
}

/** إسقاط AgentState.reviewQueue — بنود OPEN للمشروع بسقف مسمّى (البث لا يحمل الجدول كاملاً) */
export function agentQueueProjection(db: BetterSqlite3.Database): { pageId: string; reason: string }[] {
  return listReviewQueue(db, MAX_AGENT_QUEUE_PROJECTION).map((r) => ({ pageId: r.pageId, reason: r.reason }));
}
