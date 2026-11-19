// شبكة أحكام الصفحات + القياس الموسوم — STAGE 06 · PHASE 11 (FR-T6-023/024)
// ─────────────────────────────────────────────────────────────────────────────
// FR-T6-023: لكل صفحة حكم واحد بالضبط (pass / refuse(سبب) / review) مستمد من
// حالة الصفحة لا من حالة المهمة: الدليل الإيجابي فقط من أحداث job_pages —
// «page-failed» (عزل FR-T6-001) و«qc-report» (تقريب المُفشِّس المحلي P09 الذي
// يُصدَر دائماً لكل صفحة فُحصت). غياب الدليل ليس مَديحاً: صفحة بلا roundedتقرير
// ولا فشل = refuse(NO_QC_REPORT) — قانون L4 (غياب الدليل ليس دليل غياب).
// التقرير الكلي يحفظ الصفوف الفردية — لا وسط تجميعي يبتلع صفحة فاشلة (كناري).
//
// FR-T6-024: Precision/Recall على الكوربوس الاصطناعي بمصدر حتمي موسوم صراحة —
// الأرضية الحتمية هي مبيّن كرسي الفصل (بذور عيوب مرمّزة، بصمات sha256)، والوسم
// صريح: هذا قياس المُفشِّس المحلي على بذور معلومة، وليس جودة مزود، ولا ادعاء
// 100% على أي شيء حقيقي (§10.5).
import type { ProjectService } from '@main/services/projects/projectService';
import type { InspectFinding, LocalInspectCode } from '@main/services/pipeline/localInspect';
import { NEEDS_CLOUD_CODES } from '@main/services/pipeline/correctLoop';

export type PageVerdict =
  | { verdict: 'pass' }
  | { verdict: 'refuse'; reason: string }
  | { verdict: 'review'; reason: string };

export interface PageVerdictRow {
  pageId: string;
  verdict: PageVerdict;
}

export type PageVerdictClass = 'pass' | 'refuse' | 'review';

export function verdictClass(v: PageVerdict): PageVerdictClass {
  return v.verdict;
}


function findingCodes(findings: InspectFinding[]): LocalInspectCode[] {
  return [...new Set(findings.map((f) => f.code))];
}

/**
 * شبكة الأحكام من أحداث مهمة بعينها (jobId) — الحكم من حالة الصفحة:
 *  1) حدث page-failed مسجَّل للصفحة (عزل FR-T6-001 — الصفحة وحدها فشلت) → refuse(السبب المُوثَّق)
 *  2) تقريب qc-report: أي كود needs-cloud معلن (NEEDS_CLOUD_CODES) → refuse(needs-cloud:الكود)
 *     — نفس سلَّم FR-T6-009 (غير قابل للتصحيح محلياً)
 *  3) ملاحظات أخرى → review(الأكواد مرتبة)
 *  4) تقريب بملاحظات صفرية → pass
 *  5) لا تقريب ولا فشل — L4: NO_QC_REPORT refuse (الغياب ليس نجاحاً)
 * يعيد صفاً واحداً بالضبط لكل pageId مطلوب.
 */
export function computePageVerdictGrid(
  projects: Pick<ProjectService, 'listJobEvents'>,
  projectId: string,
  jobId: string,
  pageIds: readonly string[],
): PageVerdictRow[] {
  const events = projects.listJobEvents(projectId, { limit: 1000 });
  const pageFailed = new Map<string, string>();
  const reports = new Map<string, InspectFinding[]>();
  for (const e of events) {
    if (e.jobId !== jobId) continue;
    const data = e.data as { pageId?: unknown; error?: unknown; step?: unknown; findings?: unknown };
    if (e.kind === 'page-failed' && typeof data.pageId === 'string') {
      const reason = `page-failed:${typeof data.step === 'string' ? data.step : '?'}:${typeof data.error === 'string' ? data.error : 'unknown'}`;
      pageFailed.set(data.pageId, reason);
    }
    if (e.kind === 'qc-report' && typeof data.pageId === 'string' && Array.isArray(data.findings)) {
      const findings = data.findings.filter(
        (f): f is InspectFinding =>
          typeof f === 'object' && f !== null && typeof (f as { code?: unknown }).code === 'string',
      );
      // الدليل الإيجابي يُجمَّع عبر تكرارات التقريب لنفس الصفحة في هذه المهمة
      reports.set(data.pageId, [...(reports.get(data.pageId) ?? []), ...findings]);
    }
  }

  const rows: PageVerdictRow[] = [];
  for (const pageId of pageIds) {
    const verdict: PageVerdict = (() => {
      const failed = pageFailed.get(pageId);
      if (failed) return { verdict: 'refuse', reason: failed } as const;
      const findings = reports.get(pageId);
      if (!findings) return { verdict: 'refuse', reason: 'NO_QC_REPORT' } as const;
      const codes = findingCodes(findings);
      const cloud = codes.filter((c) => (NEEDS_CLOUD_CODES as readonly LocalInspectCode[]).includes(c));
      if (cloud.length > 0) return { verdict: 'refuse', reason: `needs-cloud:${cloud.join(',')}` } as const;
      if (codes.length > 0) return { verdict: 'review', reason: codes.sort().join(',') } as const;
      return { verdict: 'pass' } as const;
    })();
    rows.push({ pageId, verdict });
  }
  // عقد الصفحة-الواحدة: صف لكل صفحة، لا صف بلا صفحة (مساواة الشبكة بالمبيّن)
  if (rows.length !== pageIds.length) {
    throw new Error(`page-verdicts: الشبكة ${rows.length} ≠ المطلوب ${pageIds.length}`);
  }
  return rows;
}

/** تقرير تقريب افتراضي — «أملك هذا الفصل» كتقرير صفوف لا متوسط */
export function summaryOfGrid(rows: PageVerdictRow[]): Record<PageVerdictClass, number> {
  const summary: Record<PageVerdictClass, number> = { pass: 0, refuse: 0, review: 0 };
  for (const r of rows) summary[verdictClass(r.verdict)]++;
  return summary;
}

/** وسم المصدر الحتمي — حضوره إلزامي في أي تقرير مقاييس (اختبار حضور الوسم) */
export const DETECTION_METRICS_SOURCE_LABEL =
  'deterministic-bench:chapter-bench:seeded-defect-manifest:sha256-pinned — قياس المُفشِّس المحلي على بذور عيوب معلومة، وليس جودة مزود (§10.5) ولا ادعاء 100% على محتوى حقيقي';

export interface DetectionMetricsReport {
  /** الحد من عدم الادعاء: المصدر موسوم صراحة */
  sourceLabel: string;
  groundTruth: string;
  confusion: { tp: number; fp: number; fn: number; tn: number };
  /** null عند قسمة صفر/صفر — لا ادعاء، لا رقم مُخترع */
  precision: number | null;
  recall: number | null;
  /** الصفوف الفردية — لا وسط يبتلع صفحة (مرآة FR-T6-023) */
  rows: { pageId: string; expected: 'clean' | 'defective'; actual: PageVerdictClass; fp: boolean; fn: boolean; tp: boolean; tn: boolean }[];
}

/** Precision/Recall لمُكتشَف العيوب: الموجب المطلوب = صفحة معيبة في المبيّن،
 *  الموجب المكتشف = حكمها غير pass (review أو refuse). */
export function detectionMetrics(
  expected: ReadonlyMap<string, 'clean' | 'defective'>,
  actual: readonly PageVerdictRow[],
): DetectionMetricsReport {
  const rows: DetectionMetricsReport['rows'] = [];
  const confusion = { tp: 0, fp: 0, fn: 0, tn: 0 };
  for (const r of actual) {
    const exp = expected.get(r.pageId) ?? 'clean';
    const act = verdictClass(r.verdict);
    const isPositive = act !== 'pass';
    const tp = exp === 'defective' && isPositive;
    const fp = exp === 'clean' && isPositive;
    const fn = exp === 'defective' && !isPositive;
    const tn = exp === 'clean' && !isPositive;
    if (tp) confusion.tp++;
    if (fp) confusion.fp++;
    if (fn) confusion.fn++;
    if (tn) confusion.tn++;
    rows.push({ pageId: r.pageId, expected: exp, actual: act, fp, fn, tp, tn });
  }
  const precision = confusion.tp + confusion.fp === 0 ? null : confusion.tp / (confusion.tp + confusion.fp);
  const recall = confusion.tp + confusion.fn === 0 ? null : confusion.tp / (confusion.tp + confusion.fn);
  return {
    sourceLabel: DETECTION_METRICS_SOURCE_LABEL,
    groundTruth: 'seeded-defect-manifest (بذور عيوب حتمية بصمات sha256 — chapter-bench:v1)',
    confusion,
    precision,
    recall,
    rows,
  };
}
