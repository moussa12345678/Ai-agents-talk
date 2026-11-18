// ═══════════════════════════════════════════════════════════════════════════
// src/main/services/pipeline/correctLoop.ts — STAGE 06 · PHASE 10 (FR-T6-008/009)
// ═══════════════════════════════════════════════════════════════════════════
// حلقة INSPECT→CORRECT المحدودة + سلم التصعيد المجمّد:
//   فحص محلي (نتائج المفتش المحلي من الفازة 09) → (سحاب اختياري موافق عليه —
//   ليس في هذه الحلقة: L7) → تصحيح (مهمة جديدة فقط) → سقف → طابور.
//
// القوانين المجمدة المطبقة حرفياً:
//   • L1 سقف المحاولات: cap لكل (صفحة، فئة) — الافتراضي 2 (=MAX_OP_RETRIES)؛
//     العدّ المثابر = عمود review_queue.attempts (مفتاح family/page/region/
//     reason_code) — السقف يعبر الجلسات: استنفاد سابق ⇒ صفر مهام جديدة.
//   • L2 invariant الأصول: مهام CORRECT أنابيب typesetting+qc حصراً — لا مسّ
//     للأصول؛ البصمة قبل/بعد يشهد عليها الاختبار (بطارية الحلقة العدوانية).
//   • L3/L4 اتحاد مغلق وحظر الفحص الفارغ: الحلقة لا تُصدر «نظيفة» أبداً —
//     اتحاد النواتج لا يحوي 'clean' أصلاً؛ الغيابُ دليلًا إيجابياً حصراً:
//     'corrected' يتطلب حدث qc موجوداً للصفحة لا يحمل الكود؛ لا حدث ⇒
//     'unprovable' (لا passed من فراغ مهما كان مصدره).
//   • L5 لا قبول تلقائي: CORRECT يعيد التنضيد فقط؛ القرار البشري يبقى عبر
//     بند الطابور OPEN (لا ترقية آلية لأي شيء داخل الحلقة).
//   • L8 سجل حتمي: كل محاولة = سجل وظيفة كامل (JobRecord جديد) + عدّ الطابور
//     — قابل لإعادة الاشتقاق من jobs/job_events/review_queue وحدها.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type BetterSqlite3 from 'better-sqlite3';
import type { JobRecord } from '@shared/domain/types';
import type { JobEventRecord } from '@shared/contracts/ipc';
import { enqueueReviewItem } from '../queue/queueStore';
import { LOCAL_INSPECT_CODES, type InspectFinding, type LocalInspectCode } from './localInspect';

export const CORRECT_LOOP_VERSION = 'correct-loop:v1';

/** قانون L1 المجمد: سقف مهام التصحيح لكل (صفحة، فئة) — الافتراضي 2 (=MAX_OP_RETRIES) */
export const DEFAULT_CORRECT_CAP = 2;

/** FR-T6-009: الفئات المعلنة needs-cloud (الخطوط من نتائج المفتش المحلي) —
 *  لا تصحيح محلي لها (إعادة التنضيد لا تصلح خطوطاً): تُدرج بعائلة needs-cloud
 *  فوراً؛ الفئتان المعلنتان الأخريان (نمط/نسيج) تسلكان مسار التنظيف القائم
 *  (عائلة cleanup) وليستا من نتائج المفتش المحلي — موثق بالدفتر */
export const NEEDS_CLOUD_CODES: readonly LocalInspectCode[] = ['TOFU'];

/** أكواد مستهدفة بمنطقة (targetId = منطقة) — البقية كتل: regionId فارغ بمفتاح الديدب */
const REGION_SCOPED_CODES = new Set<LocalInspectCode>([
  'SHAPE_INVALID', 'REGION_NO_TEXT', 'RTL_MISMATCH', 'COMPOSITION_REGION_DRIFT',
]);

export type LoopOutcome = 'corrected' | 'exhausted' | 'needs-cloud' | 'unprovable';

export interface LoopCategoryResult {
  pageId: string;
  code: LocalInspectCode;
  outcome: LoopOutcome;
  occurrences: number;
  correctTasks: number;
  queueAttempts: number;
}

export interface CorrectLoopReport {
  version: string;
  results: LoopCategoryResult[];
  queueEnqueued: number;
  inspectedPages: number;
  unprovablePages: number;
}

export interface CorrectTaskRequest {
  projectId: string;
  chapterId: string | null;
  pageIds: string[] | null;
  pipeline: 'editing' | 'translation';
  options: { runCleanup: boolean; runQc: boolean; exportFormat: string | null };
}

export interface CorrectLoopDeps {
  /** غلاف المهام الجديدة — كل استدعاء = JobRecord جديد (CORRECT مهمة جديدة فقط) */
  runTask(req: CorrectTaskRequest): Promise<JobRecord>;
  projects: {
    openProject(projectId: string): { db: BetterSqlite3.Database };
    listJobEvents(projectId: string, opts?: { limit?: number }): JobEventRecord[];
  };
}

export interface CorrectLoopInput {
  projectId: string;
  chapterId: string | null;
  /** سجل وظيفة الفحص المكتملة — نطاق صفحاتها هو نطاق الحلقة */
  inspectJob: JobRecord;
  cap?: number;
}

/** كود السبب الثابت — يطابق normalizeReasonCode (اتحاد مغلق، لا مفتاح ديدب حر) */
export function loopReasonCode(code: LocalInspectCode): string {
  return `QC_LOOP_${code}`;
}

function isInspectFinding(v: unknown): v is InspectFinding {
  if (typeof v !== 'object' || v === null) return false;
  const code = (v as { code?: unknown }).code;
  return typeof code === 'string' && (LOCAL_INSPECT_CODES as readonly string[]).includes(code);
}

/** نتائج المفتش من أحداث وظيفة بعينها — دليل إيجابي حصراً (L4): لا حدث ⇒ لا إثبات */
function findingsByJob(deps: CorrectLoopDeps, projectId: string, jobId: string): Map<string, InspectFinding[]> {
  const events = deps.projects.listJobEvents(projectId, { limit: 1000 });
  const map = new Map<string, InspectFinding[]>();
  for (const e of events) {
    // L4: الدليل الإيجابي حصراً من حدث qc-report (يصدر دائماً لكل صفحة فُحصت)
    if (e.jobId !== jobId || e.kind !== 'qc-report') continue;
    const data = e.data as { pageId?: unknown; findings?: unknown };
    if (typeof data.pageId !== 'string' || !Array.isArray(data.findings)) continue;
    const findings = data.findings.filter(isInspectFinding);
    map.set(data.pageId, [...(map.get(data.pageId) ?? []), ...findings]);
  }
  return map;
}

/** عدّاد التكرار المثابر للمفتاح (يعبر كل الصفوف بما فيها المقرة — مرآة enqueueReviewItem) */
function queueAttemptsOf(db: BetterSqlite3.Database, family: string, pageId: string, regionId: string, reasonCode: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(attempts), 0) AS a FROM review_queue
       WHERE family = ? AND page_id = ? AND region_id = ? AND reason_code = ?`,
    )
    .get(family, pageId, regionId, reasonCode) as { a: number };
  return row.a;
}

/** الحلقة المحدودة — لا ساعة ولا عشوائية في التقرير (L8: قابل لإعادة الاشتقاق) */
export async function runBoundedCorrectLoop(deps: CorrectLoopDeps, input: CorrectLoopInput): Promise<CorrectLoopReport> {
  const cap = input.cap ?? DEFAULT_CORRECT_CAP;
  const results: LoopCategoryResult[] = [];
  let queueEnqueued = 0;
  const findingsMap = findingsByJob(deps, input.projectId, input.inspectJob.id);
  const pages = input.inspectJob.pageIds;

  for (const pageId of pages) {
    if (!findingsMap.has(pageId)) {
      // L4: لا حدث فحص للصفحة ⇒ غير مثبتة — ليست نظيفة أبداً ولا تُصحَّح عمياء
      continue;
    }
    const findings = findingsMap.get(pageId) ?? [];
    const byCode = new Map<LocalInspectCode, InspectFinding[]>();
    for (const f of findings) {
      byCode.set(f.code, [...(byCode.get(f.code) ?? []), f]);
    }
    for (const [code, group] of byCode) {
      const regionId = REGION_SCOPED_CODES.has(code) ? (group[0]?.targetId ?? '') : '';
      const family = NEEDS_CLOUD_CODES.includes(code) ? 'needs-cloud' : 'qc';
      const reasonCode = loopReasonCode(code);
      const enqueue = (occurrence: number): number => {
        const { db } = deps.projects.openProject(input.projectId);
        try {
          enqueueReviewItem(db, {
            family: family as never,
            pageId,
            regionId: regionId === '' ? null : regionId,
            reasonCode,
            reason: `حلقة التصحيح المحدودة (FR-T6-008): العيب ${code} ظهر على الصفحة — التكرار ${occurrence} — بانتظار قرار بشري (سقف L1 = ${cap})`,
          });
          queueEnqueued += 1;
          return queueAttemptsOf(db, family, pageId, regionId, reasonCode);
        } finally {
          db.close();
        }
      };

      if (family === 'needs-cloud') {
        // سلم FR-T6-009: فئة معلنة تحتاج سحاباً موافقاً عليه — السحاب ليس في
        // هذه الحلقة (L7) ⇒ الطابور مباشرة بلا مهام تصحيح محلية
        const attempts = enqueue(1);
        results.push({ pageId, code, outcome: 'needs-cloud', occurrences: 1, correctTasks: 0, queueAttempts: attempts });
        continue;
      }

      let occurrences = 1;
      let correctTasks = 0;
      let outcome: LoopOutcome = 'exhausted';
      let attempts = enqueue(occurrences);
      while (attempts <= cap) {
        // CORRECT = مهمة جديدة فقط: سجل وظيفة كامل لكل محاولة (L8) — إعادة
        // تنضيد للصفحة (لا مسّ أصول، لا قبول — L2/L5)
        const job = await deps.runTask({
          projectId: input.projectId,
          chapterId: input.chapterId,
          pageIds: [pageId],
          pipeline: 'editing',
          options: { runCleanup: false, runQc: true, exportFormat: null },
        });
        correctTasks += 1;
        if (job.status !== 'completed' && job.status !== 'completed-with-failures') {
          // L4: فشل المهمة ⇒ لا إثبات — ليس نظيفاً ولا مصححاً؛ العدّ المثابر يبقى
          outcome = 'unprovable';
          break;
        }
        const after = findingsByJob(deps, input.projectId, job.id);
        const afterFindings = after.get(pageId);
        if (afterFindings === undefined) {
          // L4: لا حدث qc للصفحة في مهمة التصحيح ⇒ فراغ لا يُنتج passed
          outcome = 'unprovable';
          break;
        }
        if (!afterFindings.some((f) => f.code === code)) {
          // دليل إيجابي على الزوال: حدث فحص موجود والكود غاب عنه
          outcome = 'corrected';
          break;
        }
        occurrences += 1;
        attempts = enqueue(occurrences);
      }
      results.push({ pageId, code, outcome, occurrences, correctTasks, queueAttempts: attempts });
    }
  }

  const unprovablePages = pages.filter((p) => !findingsMap.has(p)).length;
  return { version: CORRECT_LOOP_VERSION, results, queueEnqueued, inspectedPages: pages.length, unprovablePages };
}

/** بصمة الأصول للشهود (L2): صفوف pages + بايتات كل أصل — قبل = بعد في كل دورة */
export function assetsFingerprint(
  projects: CorrectLoopDeps['projects'],
  projectId: string,
  projectRoot: string,
): string {
  const { db } = projects.openProject(projectId);
  try {
    const rows = db.prepare(`SELECT id, original_path, hash FROM pages ORDER BY id`).all() as {
      id: string; original_path: string; hash: string;
    }[];
    const parts: string[] = [];
    for (const r of rows) {
      let fileSha = 'MISSING';
      try {
        const abs = r.original_path.startsWith('/') ? r.original_path : join(projectRoot, r.original_path);
        fileSha = createHash('sha256').update(readFileSync(abs)).digest('hex');
      } catch {
        /* الأصل غائب — يظهر في البصمة فوراً */
      }
      parts.push(`${r.id}|${r.hash}|${fileSha}`);
    }
    return createHash('sha256').update(parts.join('\n')).digest('hex');
  } finally {
    db.close();
  }
}
