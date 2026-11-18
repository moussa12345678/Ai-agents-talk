// AgentDashboard — لوحة الوكيل زينيث: حالة + أوامر طبيعية + إشراف (PHASE 20)
import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { t, type MessageKey } from '@shared/i18n/index';
import { window as win } from '../windowShim';
import type { ParsedAgentCommand } from '@shared/contracts/ipc';
import { AUTONOMY_LEVELS, type AutonomyLevel } from '@shared/domain/types';
import { retrySuggestionCode, type QueueItemRecord } from '@shared/contracts/queueChannels';

export function AgentDashboard() {
  const { locale, agent, currentProject, currentPageId, chapters, pages, toast, job } = useStore();
  const [command, setCommand] = useState('حرر هذا الفصل بالكامل دون ترجمة');
  const [parsed, setParsed] = useState<ParsedAgentCommand | null>(null);
  // STAGE 06 · PHASE 08 (FR-T6-012): لقطة الطابور — كل الخطافات قبل أي عودة
  // مبكرة (قانون الخطافات). الإسقاط في حالة الوكيل إشعار لا مصدر قائمة
  // (صيد W21-D/V8 — قرار مصدر الحقيقة الواحد: لقطة + تحديث يدوي + بعد كل قرار)
  const [queueItems, setQueueItems] = useState<QueueItemRecord[]>([]);
  const [queueBusy, setQueueBusy] = useState(false);
  useEffect(() => {
    const pid = currentProject?.id;
    if (!pid) return;
    void (async () => {
      setQueueBusy(true);
      try {
        setQueueItems(await win.zenith.queueList({ projectId: pid, limit: 50 }));
      } catch (e: unknown) {
        useStore.getState().toast('error', e instanceof Error ? e.message : String(e));
      } finally {
        setQueueBusy(false);
      }
    })();
    // (deps مقصودة: لقطة عند تبديل المشروع حصراً — لا قاعدة react-hooks في إعداد eslint هذا)
  }, [currentProject?.id]);

  if (!currentProject) return <div className="empty">{t('editor.noProject', locale)}</div>;

  // STAGE 06 · PHASE 04 (FR-T6-003 · S6-C): استهداف الفصل المعروض — فصل الصفحة
  // المفتوحة حالياً، لا تخمين الفصل الأول إطلاقاً (كان يُخمّن دائماً فتعالج
  // اللوحة فصلاً خاطئاً في المشاريع متعددة الفصول). لا صفحة مفتوحة ⇒ null —
  // الوكيل يرفض التخمين أميناً («لن أخمّن الفصل الأول») بدل معالجة الأول
  const displayedChapterId = pages.find((p) => p.id === currentPageId)?.chapterId ?? null;
  const chaptersCount = chapters.length;
  // (W9-F/م8 + W10-F/N5): لاحقة العدد بلغة الواجهة وبصيغة محايدة نحوياً —
  // «عدد الفصول: N» تتجنب قواعد الجمع العربية (فصل/فصلان/فصول) كلياً
  const chaptersLabel = locale === 'ar' ? `عدد الفصول: ${chaptersCount}` : `Chapters: ${chaptersCount}`;

  const runCommand = async () => {
    try {
      const res = await win.zenith.agentCommand({
        projectId: currentProject.id,
        command,
        pageId: currentPageId,
        chapterId: displayedChapterId,
        regionId: null,
      });
      setParsed(res.parsed);
      // STAGE 06 · PHASE 04 (W12-E): ملاحظة الوكيل الأمينة (رفض/توجيه/نتيجة)
      // تُعرض كما هي — كانت تسقط في الطبقة الرئيسية فلا يرى المستخدم رفض الأمر
      toast('ok', res.note ?? `الأمر: ${res.parsed.intent} (${res.parsed.scope})`);
    } catch (e: any) {
      toast('error', String(e?.message ?? e));
    }
  };

  // STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): محدد مستوى استقلالية المشروع —
  // مصدر الحقيقة الوحيد صف المشروع (project:set-autonomy)؛ القيمة المعروضة
  // من ProjectMeta الحي لا من مرآة الوكيل (المرآة تُحدَّث عند بدء الجولة)
  const setProjectAutonomy = async (level: AutonomyLevel) => {
    try {
      const meta = await win.zenith.projectSetAutonomy(currentProject.id, level);
      useStore.setState({ currentProject: meta, projects: useStore.getState().projects.map((p) => (p.id === meta.id ? meta : p)) });
      toast('ok', t(`agent.autonomy.${level}`, locale));
    } catch (e: unknown) {
      // (لا any جديد — دبوس lint): الرسالة من خطأ حقيقي أو أي قيمة رميت
      toast('error', e instanceof Error ? e.message : String(e));
    }
  };

  // STAGE 06 · PHASE 08 (FR-T6-012/014): أفعال اللوحة عبر القنوات القائمة
  // حصراً — لا زر تنفيذ من الطابور أبداً (الاقتراح نص إرشادي)
  const refreshQueue = async () => {
    setQueueBusy(true);
    try {
      setQueueItems(await win.zenith.queueList({ projectId: currentProject.id, limit: 50 }));
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : String(e));
    } finally {
      setQueueBusy(false);
    }
  };
  const decideQueueItem = async (item: QueueItemRecord, decision: 'DECIDED' | 'DISMISSED') => {
    try {
      await win.zenith.queueDecide({ projectId: currentProject.id, itemId: item.id, decision });
      await refreshQueue();
    } catch (e: unknown) {
      // الرفض المصنَّف يعبر كاملاً (يتيم/محسوم/غير موجود) — لا ابتلاع صامت
      toast('error', e instanceof Error ? e.message : String(e));
    }
  };

  const stateCell = (k: string, v: string | number) => (
    <div className="state-cell" key={k}>
      <div className="k">{k}</div>
      <div className="v">{v}</div>
    </div>
  );

  return (
    <div className="agent">
      <h3>{t('agent.title', locale)}</h3>
      <div className="row">
        <input
          style={{ flex: 1 }}
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder={t('agent.commandPlaceholder', locale)}
          onKeyDown={(e) => e.key === 'Enter' && void runCommand()}
        />
        <button className="primary" onClick={() => void runCommand()}>
          {t('agent.run', locale)}
        </button>
      </div>
      {parsed && (
        <div className="state-cell" style={{ marginTop: 10 }}>
          <div className="k">{t('agent.parsed', locale)}</div>
          <div className="v">
            {parsed.intent} · النطاق: {parsed.scope}
          </div>
        </div>
      )}

      <div className="row" style={{ alignItems: 'center', gap: 8 }}>
        <label style={{ margin: 0 }}>{t('agent.autonomy.level', locale)}:</label>
        <select
          data-testid="autonomy-select"
          value={currentProject.autonomy}
          onChange={(e) => void setProjectAutonomy(e.target.value as AutonomyLevel)}
        >
          {AUTONOMY_LEVELS.map((lv) => (
            <option key={lv} value={lv}>{t(`agent.autonomy.${lv}`, locale)}</option>
          ))}
        </select>
      </div>

      {/* STAGE 06 · PHASE 05 (FR-T6-015 · L1): فعل موقوف بانتظار تأكيد بشري —
          نفّذ عبر agentControl('confirm') أو ألغِ عبر discard؛ لا تنفيذ
          ضمني بالنقر على الأمر مجدداً (كل أمر جديد يستبدل المعلق بقرار مسجل).
          (W15-A/م1) أثناء بوابة صفحة حية (L2) يُعطّل زر التنفيذ: قناة confirm
          واحدة تخدم البطاقتين وأولويتها للبوابة الحية — تعطيل الزر يمنع
          ابتلاع نقرة المعلق لصالح صفحة لم يعتمدها المستخدم من هذه البطاقة */}
      {agent.pendingApproval && (
        <div className="row" data-testid="pending-approval" style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
          <label style={{ margin: 0 }}>{t('agent.pending.title', locale)}:</label>
          <button
            className="primary"
            disabled={agent.awaitingPageConfirm !== null}
            title={agent.awaitingPageConfirm ? t('agent.pending.blockedByPage', locale) : undefined}
            onClick={() =>
              void win.zenith.agentControl('confirm').then((res) => {
                // (W14-A/م2): ملاحظة الموافقة تعبر — رفض حرس أو هبوط مستوى لا يختفي
                if (res?.note) toast('ok', res.note);
              })
            }
          >
            {t('agent.pending.confirm', locale)}
          </button>
          <button
            onClick={() =>
              void win.zenith.agentControl('discard').then((res) => {
                if (res?.note) toast('ok', res.note);
              })
            }
          >
            {t('agent.pending.discard', locale)}
          </button>
          <span style={{ color: 'var(--text-dim)' }}>{agent.pendingApproval.command}</span>
        </div>
      )}

      {/* STAGE 06 · PHASE 05 (FR-T6-015 · L2): بوابة تأكيد الصفحة الحية —
          الحلقة واقفة عند صفحة k من N ولا تلتقطها إلا بموافقتك */}
      {agent.awaitingPageConfirm && (
        <div className="state-cell" data-testid="page-confirm" style={{ marginTop: 10 }}>
          <div className="k">{t('agent.pageConfirm.title', locale)}</div>
          <div className="v">
            {agent.awaitingPageConfirm.index}/{agent.awaitingPageConfirm.total} — {agent.awaitingPageConfirm.pageId.slice(0, 12)}
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <button className="primary" onClick={() => void win.zenith.agentControl('confirm')}>
              {t('agent.pageConfirm.approve', locale)}
            </button>
          </div>
        </div>
      )}

      <div className="state-grid">
        {stateCell(t('agent.currentTask', locale), agent.running ? `${agent.task}${agent.paused ? ' (متوقف مؤقتاً)' : ''}` : t('agent.state.idle', locale))}
        {stateCell(t('agent.phase', locale), agent.phase ?? '—')}
        {stateCell(t('agent.currentPage', locale), agent.currentPageId?.slice(0, 10) ?? '—')}
        {/* STAGE 06 · PHASE 04 (FR-T6-003 · S6-A): المهمة الحية معروضة أثناء
            التشغيل — كانت تظهر فقط بعد اكتمال المهمة فلا معنى للإشراف */}
        {stateCell(t('agent.currentJob', locale), agent.currentJobId?.slice(0, 18) ?? '—')}
        {stateCell(t('agent.detected', locale), agent.detectedRegions)}
        {stateCell(t('agent.ops', locale), `${agent.completedOps}/${agent.failedOps}/${agent.pendingOps}`)}
        {stateCell(t('agent.provider', locale), agent.providerId ?? '—')}
        {stateCell(t('agent.retry', locale), agent.retryCount)}
        {stateCell(
          t('agent.progress', locale),
          agent.chapterProgress.total > 0 ? `${agent.chapterProgress.done}/${agent.chapterProgress.total}` : '—',
        )}
        {/* شاهد استهداف الفصل المعروض (FR-T6-003/S6-C): عدد الفصول مع الفصل
            المستهدف — في المشروع متعدد الفصول يظهر أن الاستهداف يتبع المعروض */}
        {stateCell(t('agent.targetChapter', locale), displayedChapterId ? `${displayedChapterId.slice(0, 10)}… (${chaptersLabel})` : `— (${chaptersLabel})`)}
      </div>

      {job && (
        <div className="state-cell">
          <div className="k">آخر مهمة ({job.pipeline})</div>
          <div className="v">
            {job.status} — {job.currentStep ?? ''} {job.progress.total > 0 && `(${job.progress.done}/${job.progress.total})`}
          </div>
        </div>
      )}

      <div className="row" style={{ margin: '12px 0' }}>
        <button onClick={() => void win.zenith.agentControl('pause').then(useStore.getState().toast.bind(null, 'ok', 'إيقاف مؤقت'))}>
          {t('agent.pause', locale)}
        </button>
        <button onClick={() => void win.zenith.agentControl('resume').then(useStore.getState().toast.bind(null, 'ok', 'استئناف'))}>
          {t('agent.resume', locale)}
        </button>
        <button className="danger" onClick={() => void win.zenith.agentControl('stop')}>
          {t('agent.stop', locale)}
        </button>
      </div>

      {/* STAGE 06 · PHASE 08 (FR-T6-012/013/014): لوحة الطابور الموحد — لقطة
          بتحديث يدوي وزر تحديث؛ شارات العائلات، عدّاد تكرار العيب، وسم اليتيم،
          اقتراح الإعادة نصاً، أفعال موصولة بqueue:decide، وتنقل للمالك عبر
          openPage القائمة. البند اليتيم: قرار القبول يُرفض رئيسياً (fail-visible)
          والاستبعاد البشري متاح (لا خلود) */}
      <div className="row" style={{ alignItems: 'center', gap: 8, margin: '12px 0 4px' }}>
        <h4 style={{ margin: 0 }}>{t('agent.reviewQueue', locale)}</h4>
        <button disabled={queueBusy} onClick={() => void refreshQueue()}>
          {t('agent.queue.refresh', locale)}
        </button>
      </div>
      {queueItems.length === 0 ? (
        <div style={{ color: 'var(--text-dim)' }}>{t('agent.reviewEmpty', locale)}</div>
      ) : (
        <>
          {queueItems.map((item) => (
            <div className="queue-item" key={item.id} data-testid={`queue-item-${item.id}`}>
              <span className={`badge badge-${item.family}`}>{t(`agent.queue.family.${item.family}` as MessageKey, locale)}</span>
              {item.orphaned && <span className="badge badge-orphaned">{t('agent.queue.orphaned', locale)}</span>}
              {item.attempts > 1 && <span style={{ color: 'var(--text-dim)' }}>{`${t('agent.queue.occurrences', locale)}: ${item.attempts}`}</span>}
              <span>{item.reason}</span>
              {retrySuggestionCode(item) !== null && (
                <div style={{ color: 'var(--text-dim)' }}>↪ {t(retrySuggestionCode(item)! as MessageKey, locale)}</div>
              )}
              <div className="row" style={{ gap: 6, marginTop: 4 }}>
                <button className="primary" data-testid={`queue-accept-${item.id}`} onClick={() => void decideQueueItem(item, 'DECIDED')}>
                  {t('agent.queue.accept', locale)}
                </button>
                <button data-testid={`queue-dismiss-${item.id}`} onClick={() => void decideQueueItem(item, 'DISMISSED')}>
                  {t('agent.queue.dismiss', locale)}
                </button>
                {item.pageId !== '' && !item.orphaned && (
                  <button data-testid={`queue-navigate-${item.id}`} onClick={() => void useStore.getState().openPage(item.pageId)}>
                    {t('agent.queue.navigate', locale)}
                  </button>
                )}
              </div>
            </div>
          ))}
          {queueItems.length >= 50 && <div style={{ color: 'var(--text-dim)' }}>{t('agent.queue.truncated', locale)}</div>}
        </>
      )}
    </div>
  );
}
