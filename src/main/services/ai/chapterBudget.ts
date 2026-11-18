// ChapterBudgetAuthority — سقف ميزانية الفصل fail-closed المجمّع
// STAGE 06 · PHASE 06 (FR-T6-016 · L10 · سدّ S6-O): التجميع يعبر كل runIds الفصل
// (job:* + agent:*) بما فيها تقديرات pending؛ إعادة فحص قبل كل محاولة مدفوعة؛
// لا إعادة محاولة عمياء على timeout قابل للفوترة (FR-T5-011 — مرآة cleaningInpaint).
// القانون الحرفي (مرآة S5-003): مزود حقيقي + سقف فصل null ⇒ رفض قبل الشبكة.
//
// مصدر الحقيقة الوحيد لربط runId↔(project, chapter): جدول chapter_budget_runs —
// يُكتب عند إنشاء التشغيل حصراً (registerRun) لا من المستدعي الحر. التجميع =
// settled (api_usage عبر ربط الجدول) + pending (حجوزات طائرة) + unsettled (مهلات
// قابلة للفوترة — ديون دائمة). الحجز (authorizeAndReserve) متزامن ذرّي في معاملة
// واحدة قبل أي await — سدّ سباق check-then-act بسابقة S6-AA (runtime.ts P03).
//
// الثبات: الجداول تسكن قاعدة التطبيق (appDb) وتُنشأ CREATE IF NOT EXISTS بسابقة
// api_usage نفسها (ipc.ts ينشئها كذلك عند البناء — appDb بلا مشغّل هجرات).
import type BetterSqlite3 from 'better-sqlite3';
import { AiError } from './errors';

export interface RunScope {
  projectId: string;
  chapterId: string;
  capUsd: number | null;
}

/** تقدير معلق أقدم من ذلك = عملية ميتة (انهيار/إعادة تشغيل) ⇒ يُحتسب ديناً دائماً
 *  تحفظاً — وللخنق مخرج محدود: التحويل مرة واحدة ثم يستقر، لا قفل أبدي بلا فاعل. */
const PENDING_TTL_MS = 15 * 60 * 1000;

export class ChapterBudgetAuthority {
  constructor(
    private appDb: BetterSqlite3.Database,
    private getCapUsd: () => number | null,
  ) {
    // إنشاء دفاعي idempotent — مرآة DDL api_usage في ipc.ts (الجدول قد يُنشأ
    // لاحقاً هناك؛ CREATE IF NOT EXISTS يجعل الترتيب غير ذي بال)
    this.appDb.exec(`
      CREATE TABLE IF NOT EXISTS api_usage (
        id TEXT PRIMARY KEY, run_id TEXT NOT NULL, provider_id TEXT NOT NULL, capability TEXT NOT NULL,
        status TEXT NOT NULL, latency_ms INTEGER NOT NULL, segments INTEGER NOT NULL DEFAULT 0,
        in_tokens INTEGER, out_tokens INTEGER, images INTEGER NOT NULL DEFAULT 0,
        cost_usd REAL, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS chapter_budget_runs (
        run_id TEXT NOT NULL, project_id TEXT NOT NULL, chapter_id TEXT NOT NULL,
        cap_usd REAL, created_at TEXT NOT NULL, PRIMARY KEY (run_id, chapter_id));
      CREATE TABLE IF NOT EXISTS chapter_budget_pending (
        id TEXT PRIMARY KEY, run_id TEXT NOT NULL, capability TEXT NOT NULL,
        estimated_usd REAL NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS chapter_budget_unsettled (
        id TEXT PRIMARY KEY, run_id TEXT NOT NULL, capability TEXT NOT NULL,
        estimated_usd REAL NOT NULL, created_at TEXT NOT NULL);
    `);
    this.sweepStalePending();
  }

  /** تسجيل تشغيل بنطاق فصوله عند الإنشاء حصراً. refreshCap=false (الأنبوب): التشغيلة
   *  القائمة تحتفظ بسقفها المجمد (مرآة L9 — تعديل الإعداد يسري على التشغيلات
   *  المستقبلية لا الجارية)؛ refreshCap=true (الوكيل): جولة جديدة بنفس runId
   *  (أمر جديد) تعيد أخذ اللقطة عند مدخل الأمر. */
  registerRun(runId: string, projectId: string, chapterIds: string[], opts: { refreshCap?: boolean } = {}): void {
    if (chapterIds.length === 0) return;
    const cap = this.getCapUsd();
    if (cap !== null && (!Number.isFinite(cap) || cap <= 0)) {
      throw new AiError('AI_BUDGET_EXCEEDED', 'قيم ميزانية فصل غير صالحة (غير منتهية/سالب)', false);
    }
    const now = new Date().toISOString();
    const upsertRefresh = this.appDb.prepare(
      `INSERT INTO chapter_budget_runs (run_id, project_id, chapter_id, cap_usd, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(run_id, chapter_id) DO UPDATE SET cap_usd = excluded.cap_usd`,
    );
    const insertFrozen = this.appDb.prepare(
      `INSERT INTO chapter_budget_runs (run_id, project_id, chapter_id, cap_usd, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(run_id, chapter_id) DO NOTHING`,
    );
    const tx = this.appDb.transaction(() => {
      for (const chapterId of chapterIds) {
        if (opts.refreshCap) upsertRefresh.run(runId, projectId, chapterId, cap, now);
        else insertFrozen.run(runId, projectId, chapterId, cap, now);
      }
    });
    tx();
  }

  scopesOf(runId: string): RunScope[] {
    return this.appDb
      .prepare(`SELECT project_id AS projectId, chapter_id AS chapterId, cap_usd AS capUsd FROM chapter_budget_runs WHERE run_id = ?`)
      .all(runId) as RunScope[];
  }

  /** تجميع صرف الفصل: settled (صفوف الاستخدام المستقرة لكل runIds الفصل) + pending + unsettled */
  aggregate(projectId: string, chapterId: string): number {
    const settled = this.appDb
      .prepare(
        `SELECT COALESCE(SUM(u.cost_usd), 0) AS c FROM api_usage u
         JOIN chapter_budget_runs r ON u.run_id = r.run_id
         WHERE r.project_id = ? AND r.chapter_id = ?`,
      )
      .get(projectId, chapterId) as { c: number };
    const pending = this.appDb
      .prepare(
        `SELECT COALESCE(SUM(p.estimated_usd), 0) AS c FROM chapter_budget_pending p
         JOIN chapter_budget_runs r ON p.run_id = r.run_id
         WHERE r.project_id = ? AND r.chapter_id = ?`,
      )
      .get(projectId, chapterId) as { c: number };
    const unsettled = this.appDb
      .prepare(
        `SELECT COALESCE(SUM(n.estimated_usd), 0) AS c FROM chapter_budget_unsettled n
         JOIN chapter_budget_runs r ON n.run_id = r.run_id
         WHERE r.project_id = ? AND r.chapter_id = ?`,
      )
      .get(projectId, chapterId) as { c: number };
    return settled.c + pending.c + unsettled.c;
  }

  /** الحجز الذرّي المتزامن — فحص كل نطاقات الفصل ثم إدراج التقدير في معاملة واحدة.
   *  يرمي AiError('AI_BUDGET_EXCEEDED') مصنّفاً: تشغيل غير مسجل / سقف null (مرآة
   *  S5-003) / سقف مستهلك (صرف+تقدير>سقف) / قيم غير صالحة. */
  authorizeAndReserve(runId: string, capability: string, estimateUsd: number): string {
    if (!Number.isFinite(estimateUsd) || estimateUsd < 0) {
      throw new AiError('AI_BUDGET_EXCEEDED', 'قيم ميزانية غير صالحة (تقدير غير منتهٍ/سالب)', false);
    }
    this.sweepStalePending();
    const scopes = this.scopesOf(runId);
    if (scopes.length === 0) {
      throw new AiError('AI_BUDGET_EXCEEDED', `تشغيل غير مسجل بميزانية فصل (${runId}) — الرفض قبل الشبكة (FR-T6-016)`, false);
    }
    const id = `cbr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    const insertPending = this.appDb.prepare(
      `INSERT INTO chapter_budget_pending (id, run_id, capability, estimated_usd, created_at) VALUES (?, ?, ?, ?, ?)`,
    );
    const tx = this.appDb.transaction(() => {
      for (const s of scopes) {
        if (s.capUsd === null) {
          throw new AiError('AI_BUDGET_EXCEEDED', 'لا سقف ميزانية فصل مضبوط — الرفض الاحترازي (مرآة S5-003 · FR-T6-016)', false);
        }
        if (!Number.isFinite(s.capUsd) || s.capUsd <= 0) {
          throw new AiError('AI_BUDGET_EXCEEDED', 'قيم ميزانية فصل غير صالحة', false);
        }
        const spent = this.aggregate(s.projectId, s.chapterId);
        if (spent + estimateUsd > s.capUsd) {
          throw new AiError(
            'AI_BUDGET_EXCEEDED',
            `سقف الفصل ${s.capUsd}$ مستهلك (صرف=${spent.toFixed(2)}+تقدير=${estimateUsd.toFixed(2)}) — الشبكة متوقفة عند الرفض`,
            false,
          );
        }
      }
      insertPending.run(id, runId, capability, estimateUsd, now);
    });
    tx();
    return id;
  }

  /** التسوية: نجاح/خطأ/إلغاء ⇒ إخلاء (الإخفاقات غير محاسَبة — بروتوكول §3)؛
   *  مهلة ⇒ الحجز يتحول ديناً دائماً (قابل للفوترة — مرآة settled-timeout-unsettled). */
  settle(reservationId: string, outcome: 'release' | 'charge-timeout'): void {
    try {
      const row = this.appDb
        .prepare(`SELECT run_id, capability, estimated_usd FROM chapter_budget_pending WHERE id = ?`)
        .get(reservationId) as { run_id: string; capability: string; estimated_usd: number } | undefined;
      if (!row) return;
      const insertUnsettled = this.appDb.prepare(
        `INSERT OR REPLACE INTO chapter_budget_unsettled (id, run_id, capability, estimated_usd, created_at) VALUES (?, ?, ?, ?, ?)`,
      );
      const deletePending = this.appDb.prepare(`DELETE FROM chapter_budget_pending WHERE id = ?`);
      const tx = this.appDb.transaction(() => {
        if (outcome === 'charge-timeout') {
          insertUnsettled.run(reservationId, row.run_id, row.capability, row.estimated_usd, new Date().toISOString());
        }
        deletePending.run(reservationId);
      });
      tx();
    } catch {
      /* fail-soft: حجز يتيم يستقر ديناً عبر TTL */
    }
  }

  /** pending أقدم من TTL ⇒ دين دائم تحفظاً (انهيار عملية لا يفتح السقف من جديد) */
  private sweepStalePending(): void {
    try {
      const cutoff = new Date(Date.now() - PENDING_TTL_MS).toISOString();
      const stale = this.appDb
        .prepare(`SELECT id, run_id, capability, estimated_usd FROM chapter_budget_pending WHERE created_at < ?`)
        .all(cutoff) as Array<{ id: string; run_id: string; capability: string; estimated_usd: number }>;
      if (stale.length === 0) return;
      const insertUnsettled = this.appDb.prepare(
        `INSERT OR REPLACE INTO chapter_budget_unsettled (id, run_id, capability, estimated_usd, created_at) VALUES (?, ?, ?, ?, ?)`,
      );
      const deletePending = this.appDb.prepare(`DELETE FROM chapter_budget_pending WHERE id = ?`);
      const tx = this.appDb.transaction(() => {
        for (const row of stale) {
          insertUnsettled.run(row.id, row.run_id, row.capability, row.estimated_usd, new Date().toISOString());
          deletePending.run(row.id);
        }
      });
      tx();
    } catch {
      /* أفضل جهد */
    }
  }
}
