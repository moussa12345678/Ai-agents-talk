// ═══════════════════════════════════════════════════════════════════════════
// src/renderer/editor/ReviewListPanel.tsx — P19-R3 (قائمة مراجعة المحرر)
// ═══════════════════════════════════════════════════════════════════════════
// بند المصفوفة المؤجل من الصفوف #11/#12/#13 إلى المرحلة 19: تحذيرات الأنابيب
// (overflow/shape/effects/floor/digit-policy) التي كانت تسكن جدول job_events
// وحده بلا مستهلك بشري — أول مستدعٍ للواجهة لقناة jobs:events. مكوّن مستقل بنمط
// FindReplacePanel (P18-R3 — المكوّن الشقيق بلا جراحة متجر): حالة محلية، المتجر
// للقراءة فقط (currentProject/locale عبر منتقيات نحيلة)، والجسر عبر windowShim
// بوجه Partial حارسي (نمط TextLayerEditable.tsx:310 — موك jsdom/شجرة بلا جسر
// قد تفتقد العضو فلا رمي).
//
// قرارات:
//   • التحميل عند التركيب + زر تحديث يدوي — عدّاد seq (نمط FindReplacePanel)
//     يُبطل الرد المتأخر بعد تبدّل المشروع أو ضغطة أحدث؛ حارس busy يعطّل زر
//     التحديث أثناء الرحلة الجارية.
//   • data الحدث كما دُفعت وقت التنفيذ (runtime.ts): warnings مصفوفة سلاسل
//     حرفية (عربية أو بأكواد OVERFLOW_GEO:/SHAPE_INVALID:/…) فيُعرض كل سطر
//     صفّاً مستقلاً؛ وغيابها يعرض pageId خاماً (JSON-lite) إن وُجد.
//   • القارئ (projectService.listJobEvents) يعيد DESC (أحدثها أولاً) — لا
//     فرز هنا؛ kind شارة ملوّنة (warn/error/log) والوسم الرمادي للأجنبي.
//   • الحالة سطر inline بأسلوب i18n (لا toast — نمط fr-error)؛ لا لمس لملف
//     الأنماط (سطح الملفات مقيّد) — أصناف FindReplacePanel القائمة + نقطة
//     اللون inline وحدها الجديدة.
//
// P20-R3 (خيوط QC الكاملة — بند القبول #12 المؤجل): سطر ملخص رأس فوق
//   القائمة من aggregateQc النقي (@shared/qc/qcThreads) على أسطر تحذير كل
//   الأحداث — «مراجعة مطلوبة: N» + العدّ حسب الكود + المعلومة. الأسطر
//   الصفحية (صفحة N: …) ليست خيوطاً فتُهمل داخل الوحدة النقية؛ والملخص
//   يظهر عند وجود خيوط حصراً (أحداث بلا خيوط ⇒ لا سطر — بلا ضوضاء). لا
//   قناة جديدة ولا جسر إضافي — نفس أحداث jobs:events المقروءة أصلاً.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@renderer/state/store';
import { window as zenithWin } from '@renderer/windowShim';
import type { JobEventRecord, ZenithApi } from '@shared/contracts/ipc';
import { t } from '@shared/i18n/index';
import { aggregateQc } from '@shared/qc/qcThreads';

export interface ReviewListPanelProps {
  /** إغلاق اللوحة — يستهلكه زر الإغلاق فقط (التبديل يملكه EditorWorkspace) */
  onClose?: () => void;
}

/** الوجه الحرسي — موك jsdom قد يفتقد العضو (نمط FindReplacePanel.tsx:35) */
type JobsEventsBridge = Partial<Pick<ZenithApi, 'jobsEvents'>>;

/** سطور التحذير من data الحدث — warnings كما دُفعت وقت التنفيذ (runtime.ts) */
function warningLines(data: Record<string, unknown>): string[] {
  const w = data.warnings;
  return Array.isArray(w) ? w.filter((x): x is string => typeof x === 'string') : [];
}

/** JSON-lite لأحداث بلا warnings — pageId إن وُجد (سلاسل/أرقام فقط) */
function pageIdOf(data: Record<string, unknown>): string | null {
  const p = data.pageId;
  if (typeof p === 'string' && p !== '') return p;
  if (typeof p === 'number' && Number.isFinite(p)) return String(p);
  return null;
}

export function ReviewListPanel({ onClose }: ReviewListPanelProps) {
  // قراءة فقط — منتقيات نحيلة (نمط FindReplacePanel.tsx:47) بلا كتابة متجر
  const locale = useStore((s) => s.locale);
  const projectId = useStore((s) => s.currentProject?.id ?? null);

  const [events, setEvents] = useState<JobEventRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(0); // إبطال الردود المتجاوزة (تبدّل مشروع/ضغطة أحدث)

  const load = async (pid: string | null): Promise<void> => {
    const seq = ++seqRef.current; // كل فعل يبطل ما قبله أولاً
    if (pid === null) {
      // لا مشروع ⇒ تصفير بلا استدعاء ولا خطأ
      setEvents([]);
      setError(null);
      setLoading(false);
      return;
    }
    const fn = (zenithWin.zenith as JobsEventsBridge | undefined)?.jobsEvents;
    if (typeof fn !== 'function') {
      // لا قناة (موك jsdom/شجرة بلا جسر) — سطر i18n لا رمي
      setError(t('editor.reviewList.noChannel', locale));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fn(pid, { limit: 200 });
      if (seqRef.current !== seq) return; // رد متجاوز — فعل أحدث يملك الحالة
      setEvents(Array.isArray(res) ? res : []); // حرس دفاعي لرد شاذ
    } catch (e) {
      if (seqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      if (seqRef.current === seq) setLoading(false);
    }
  };

  // التحميل عند التركيب + عند تبدّل المشروع (واللغة — سلاسل الخطأ تُعاد
  // ترجمتها). (لا قاعدة exhaustive-deps في إعداد المستودع — نمط FxPreviewLayer.tsx:156)
  useEffect(() => {
    void load(projectId);
  }, [projectId, locale]);

  /** وسم kind — الثلاثة المعروفة بi18n، الأجنبي خاماً (كلمة مفتاحية تقنية) */
  const kindLabel = (kind: string): string =>
    kind === 'warn'
      ? t('editor.reviewList.kindWarn', locale)
      : kind === 'error'
        ? t('editor.reviewList.kindError', locale)
        : kind === 'log'
          ? t('editor.reviewList.kindLog', locale)
          : kind;

  /** نقطة الشارة — ألوان الجذر القائمة (styles.css) بلا لمس ملف الأنماط */
  const dotColor = (kind: string): string =>
    kind === 'warn' ? 'var(--accent)' : kind === 'error' ? 'var(--danger)' : 'var(--text-dim)';

  // P20-R3: تجميع خيوط QC على أسطر تحذير كل الأحداث — نقية حتمية (نفس
  // الأحداث ⇒ نفس الملخص)؛ الأسطر الصفحية/الضوضاء تُهمل داخل المجمّع.
  // مفاتيح counts بترتيب أول ظهور — عرض مستقر بلا فرز.
  const qc = aggregateQc(events.flatMap((ev) => warningLines(ev.data)));
  const qcCodes = Object.keys(qc.counts);

  return (
    <div className="find-replace-panel" data-testid="review-list-panel">
      <div className="find-replace-row">
        <h4>{t('editor.reviewList.title', locale)}</h4>
        <button data-testid="review-list-refresh" disabled={loading} onClick={() => void load(projectId)}>
          {t('editor.reviewList.refresh', locale)}
        </button>
        {onClose && (
          <button data-testid="review-list-close" onClick={onClose}>
            {t('common.close', locale)}
          </button>
        )}
      </div>

      {/* الحالة — سطر inline بأسلوب i18n (لا toast — نمط FindReplacePanel.tsx:204) */}
      {loading && (
        <div className="find-replace-result" data-testid="review-list-loading">
          {t('editor.reviewList.loading', locale)}
        </div>
      )}
      {error !== null && (
        <div className="find-replace-result error" data-testid="review-list-error">
          {t('editor.reviewList.error', locale)}: {error}
        </div>
      )}
      {!loading && error === null && events.length === 0 && (
        <div className="find-replace-result" data-testid="review-list-empty">
          {t('editor.reviewList.empty', locale)}
        </div>
      )}

      {/* P20-R3 — ملخص خيوط QC: سطر رأس واحد فوق القائمة — يظهر عند وجود
          خيوط حصراً (بلا خيوط ⇒ لا سطر: أحداث فارغة أو صفحية فقط)؛ الأكواد
          إنجليزية خاماً (معرّفات مستقرة) والتسميات i18n */}
      {qc.threads.length > 0 && (
        <div className="find-replace-result" data-testid="review-list-qc-summary">
          <span data-testid="review-list-qc-review">
            {t('editor.reviewList.qcTitle', locale)} — {t('editor.reviewList.qcSummary', locale)}: {qc.reviewCount}
          </span>
          {qcCodes.length > 0 && (
            <span data-testid="review-list-qc-counts">
              {' · '}{t('editor.reviewList.qcCounts', locale)}: {qcCodes.map((c) => `${c} ${qc.counts[c] ?? 0}`).join(' · ')}
            </span>
          )}
          {qc.infoCount > 0 && (
            <span data-testid="review-list-qc-info">
              {' · '}{t('editor.reviewList.qcInfo', locale)}: {qc.infoCount}
            </span>
          )}
        </div>
      )}

      {/* الأحداث — أحدثها أولاً (القارئ ORDER BY ts DESC بلا فرز هنا) */}
      {events.length > 0 && (
        <div data-testid="review-list-items" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {events.map((ev) => {
            const lines = warningLines(ev.data);
            const pageId = lines.length === 0 ? pageIdOf(ev.data) : null;
            return (
              <div
                key={ev.id}
                data-testid="review-item"
                style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
              >
                <div className="find-replace-row">
                  <span className="badge gray" data-testid="review-item-kind">
                    <span
                      style={{
                        display: 'inline-block',
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: dotColor(ev.kind),
                        marginInlineEnd: 4,
                      }}
                    />
                    {kindLabel(ev.kind)}
                  </span>
                  {ev.pipeline !== null && (
                    <span className="badge gray">
                      {t('editor.reviewList.pipeline', locale)}: {ev.pipeline}
                    </span>
                  )}
                  {ev.jobStatus !== null && (
                    <span className="badge gray">
                      {t('editor.reviewList.status', locale)}: {ev.jobStatus}
                    </span>
                  )}
                  <span className="find-replace-result">
                    {new Date(ev.ts).toLocaleString(locale === 'ar' ? 'ar' : 'en')}
                  </span>
                </div>
                {lines.map((w, i) => (
                  <div key={`${ev.id}-w${i}`} className="find-replace-result" data-testid="review-item-warning">
                    {w}
                  </div>
                ))}
                {pageId !== null && (
                  <div className="find-replace-result" data-testid="review-item-page">
                    pageId: {pageId}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
