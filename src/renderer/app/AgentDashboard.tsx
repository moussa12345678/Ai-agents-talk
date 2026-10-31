// AgentDashboard — لوحة الوكيل زينيث: حالة + أوامر طبيعية + إشراف (PHASE 20)
import { useState } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import { window as win } from '../windowShim';
import type { ParsedAgentCommand } from '@shared/contracts/ipc';

export function AgentDashboard() {
  const { locale, agent, currentProject, currentPageId, chapters, toast, job } = useStore();
  const [command, setCommand] = useState('حرر هذا الفصل بالكامل دون ترجمة');
  const [parsed, setParsed] = useState<ParsedAgentCommand | null>(null);

  if (!currentProject) return <div className="empty">{t('editor.noProject', locale)}</div>;

  const runCommand = async () => {
    try {
      const res = await win.zenith.agentCommand({
        projectId: currentProject.id,
        command,
        pageId: currentPageId,
        chapterId: chapters[0]?.id ?? null,
        regionId: null,
      });
      setParsed(res.parsed);
      toast('ok', `الأمر: ${res.parsed.intent} (${res.parsed.scope})`);
    } catch (e: any) {
      toast('error', String(e?.message ?? e));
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

      <div className="state-grid">
        {stateCell(t('agent.currentTask', locale), agent.running ? `${agent.task}${agent.paused ? ' (متوقف مؤقتاً)' : ''}` : t('agent.state.idle', locale))}
        {stateCell(t('agent.phase', locale), agent.phase ?? '—')}
        {stateCell(t('agent.currentPage', locale), agent.currentPageId?.slice(0, 10) ?? '—')}
        {stateCell(t('agent.detected', locale), agent.detectedRegions)}
        {stateCell(t('agent.ops', locale), `${agent.completedOps}/${agent.failedOps}/${agent.pendingOps}`)}
        {stateCell(t('agent.provider', locale), agent.providerId ?? '—')}
        {stateCell(t('agent.retry', locale), agent.retryCount)}
        {stateCell(
          t('agent.progress', locale),
          agent.chapterProgress.total > 0 ? `${agent.chapterProgress.done}/${agent.chapterProgress.total}` : '—',
        )}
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

      <h4>{t('agent.reviewQueue', locale)}</h4>
      {agent.reviewQueue.length === 0 ? (
        <div style={{ color: 'var(--text-dim)' }}>{t('agent.reviewEmpty', locale)}</div>
      ) : (
        agent.reviewQueue.map((q, i) => (
          <div className="queue-item" key={i}>
            {q.reason}
          </div>
        ))
      )}
    </div>
  );
}
