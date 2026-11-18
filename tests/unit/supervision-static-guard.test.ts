// STAGE 06 · PHASE 04 — حارس معماري ثابت (نمط presence-pin المستودع:
// egress-translation-pipeline-static-guard + دبوس ipc في pipeline-crash-resume:298):
//  1) مرشح الأحداث الحية في ipc يحمل توسيع الإشراف (10 أنواع) ويُستهلك فعلاً —
//     الإحكام (W9-F/م7 + W10-F/N1): الأنواع تُستخرج من كتلة Set الفعلية بـregex
//     **بعد تجريد التعليقات** — فتعليق داخل الكتلة لا يخدع الدبوس، وحذف عضو
//     حقيقي يكسره فوراً (لا ادعاء استحالة أوسع من ذلك).
//  2) لا عودة لتخمين الفصل الأول (S6-C): استعلام الفصل بترتيب sort_order لا
//     يسكن الوكيل ولا الأنبوب، والوكيل لا يلمس جدول chapters إطلاقاً (استعلامات
//     الفصل عبر listPages بمعرف صريح حصراً) — عودته تعني معالجة فصول خاطئة.
//  3) لوحة الوكيل تستهدف فصل الصفحة المعروضة (لا وصول مفهرس لمصفوفة chapters).
// قراءة مصدر فقط — لا استيراد إلكترون.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..');

function src(...parts: string[]): string {
  return readFileSync(join(REPO_ROOT, 'src', ...parts), 'utf8');
}

/** استخراج أعضاء Set نصية من كتلة تعريف فعلية — بعد تجريد التعليقات
 *  (السطرية والكتلية — W11-F/هامش) كي لا يمر عضو معلَّق */
function setMembersOf(source: string, setName: string): string[] {
  const m = new RegExp(`const ${setName} = new Set\\(\\[([\\s\\S]*?)\\]\\);`).exec(source);
  if (!m) return [];
  const noComments = m[1]!.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  return [...noComments.matchAll(/'([^']+)'/g)].map((x) => x[1]!);
}

describe('STAGE 06 · PHASE 04 — حارس الإشراف الحي الثابت (FR-T6-003/004)', () => {
  it('مرشح ipc الحي: التوسيع الإشرافي العشري كاملاً في كتلة Set فعلية ومستهلك', () => {
    const ipcSrc = src('main', 'ipc.ts');
    // المرشح يستهلك الثابت (لا سلسلة شرطية ميتة)
    expect(ipcSrc).toContain('LIVE_JOB_EVENT_KINDS.has(kind)');
    // (W9-F/م7): الأعضاء من الكتلة الفعلية — تعليق مطابق لا يخدع الدبوس
    const kinds = setMembersOf(ipcSrc, 'LIVE_JOB_EVENT_KINDS');
    expect(kinds).toEqual([
      'progress',
      'job-started',
      'job-completed',
      'job-failed',
      'job-paused',
      'job-resumed',
      'job-cancelled',
      'page-started',
      'page-done',
      'page-failed',
    ]);
    // job-interrupted غائب عمداً (W9-F/م2): مصدره مسح الإقلاع فقط — لا بث حياً
    expect(kinds).not.toContain('job-interrupted');
    expect(ipcSrc).toContain('يُستثنى عمداً');
  });

  it('لا عودة لتخمين الفصل الأول: استعلام الترتيب غائب عن الوكيل والأنبوب والوكيل لا يلمس جدول chapters', () => {
    const agentSrc = src('main', 'services', 'agent', 'zenithAgent.ts');
    const runtimeSrc = src('main', 'services', 'pipeline', 'runtime.ts');
    // الاستعلام الحرفي للاحتياط المحذوف (بترتيب sort_order وأخذ الأول)
    const firstChapterQuery = 'ORDER BY sort_order LIMIT 1';
    expect(agentSrc).not.toContain(firstChapterQuery);
    expect(runtimeSrc).not.toContain(firstChapterQuery);
    // (W9-D/م4) تحصين أوسع: أي وصول لمصفوفة/جدول الفصول في الوكيل ممنوع —
    // الفصل يأتي صريحاً من السياق والصفحات عبر listPages(chapterId) حصراً
    expect(agentSrc).not.toContain('chapters[');
    expect(agentSrc).not.toContain('FROM chapters');
    // والرفض المصنّف حاضر في الأنبوب
    expect(runtimeSrc).toContain('CHAPTER_TARGET_REQUIRED');
  });

  it('لوحة الوكيل: الاستهداف من فصل الصفحة المعروضة لا وصول مفهرس لمصفوفة الفصول', () => {
    const dashSrc = src('renderer', 'app', 'AgentDashboard.tsx');
    expect(dashSrc).toContain('pages.find((p) => p.id === currentPageId)?.chapterId ?? null');
    // (W9-D/م4 + W10-F/N4): نفي أي وصول مفهرس — chapters[0/chapters[1]/chapters[i]
    // كلها تلتقطها البادئة (اللوحة تستهلك chapters.length حصراً لعرض العدد)
    expect(dashSrc).not.toContain('chapters[');
  });

  it('خطافات الإشراف موصولة في الوكيل: onJobId يبث currentJobId وonEvent يبني التقدم', () => {
    const agentSrc = src('main', 'services', 'agent', 'zenithAgent.ts');
    expect(agentSrc).toContain('onJobId: (jobId) =>');
    expect(agentSrc).toContain('this.patch({ currentJobId: jobId })');
    // (فازة 05 · تحريك دبوس موثق — W17-F/ع1): الدبوس القديم كان يثبّت المرور
    // الحرفي غير المحروس «onEvent: (kind, data) => this.onJobEvent(kind, data)»
    // — الفازة أغلقت نزيف أحداث الجولات الملغاة داخل عدادات الجولة الجديدة
    // (خطوة export فوق sharp تكتمل بعد الإلغاء وتبث أحداثها): المرور اليوم
    // محروس بملكية الجولة (myJobId === this.currentJobId) في موضعي الخطافين
    expect(agentSrc).toContain('onEvent: (kind, data) => {');
    expect(agentSrc.match(/if \(myJobId === null \|\| this\.currentJobId !== myJobId\) return;\s*\n\s*this\.onJobEvent\(kind, data\);/g)?.length).toBe(2);
    // توكن الإلغاء يبلغ البوابة في نداء الكشف (S6-D)
    expect(agentSrc).toContain('runId: `agent:${projectId}`');
    expect(agentSrc).toContain('signal: token.signal');
    // STAGE 06 · PHASE 06 (FR-T6-016): النداء الفصلي صار متعدد الأسطر بحقل budgetScope — الحارس يطابق الشكل الجديد
    // حارس الأمر الواحد حاضر (W9-A/م1 · W9-B/م2): busy يمنع التداخل
    expect(agentSrc).toContain('if (this.busy) return null;');
    expect(agentSrc).toContain('if (!token) return');
  });
});
