// App — القشرة: تنقل RTL + أخطاء + تقدم + قائمة — PHASE 12/13
import React, { useEffect } from 'react';
import { useStore } from './state/store';
import { t } from '@shared/i18n/index';
import { Dashboard } from './app/Dashboard';
import { EditorWorkspace } from './app/EditorWorkspace';
import { SettingsPage } from './app/SettingsPage';
import { AgentDashboard } from './app/AgentDashboard';

class ErrorBoundary extends React.Component<{ children: React.ReactNode; onError: (s: string) => void }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(e: unknown) {
    this.props.onError(String(e));
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="empty" style={{ padding: 80 }}>
          <h2>حدث خطأ في الواجهة</h2>
          <p>أُعيد التحميل تلقائياً…</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const { ready, init, locale, tab, setTab, setLocale, toasts, job, currentProject, saveProject, undo, redo, historyLen, redoLen } = useStore();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
  }, [locale]);

  if (!ready) return <div className="empty">{t('common.loading', locale)}</div>;

  const nav: { id: typeof tab; label: string }[] = [
    { id: 'home', label: t('nav.home', locale) },
    { id: 'editor', label: t('nav.editor', locale) },
    { id: 'agent', label: t('nav.agent', locale) },
    { id: 'settings', label: t('nav.settings', locale) },
  ];

  const progressPct = job && job.progress.total > 0 ? Math.round((job.progress.done / job.progress.total) * 100) : 0;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">{t('app.name', locale)}</div>
        {nav.map((n) => (
          <button key={n.id} className={`nav-btn ${tab === n.id ? 'active' : ''}`} onClick={() => setTab(n.id)}>
            {n.label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <button onClick={() => void setLocale(locale === 'ar' ? 'en' : 'ar')}>
          {locale === 'ar' ? 'English' : 'العربية'}
        </button>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="badge">{currentProject ? currentProject.name : '—'}</span>
          {currentProject && (
            <span className={`badge ${currentProject.mode === 'editing' ? 'gray' : ''}`}>
              {currentProject.mode === 'editing' ? t('dashboard.modeEditing', locale) : t('dashboard.modeTranslation', locale)}
            </span>
          )}
          <div className="spacer" />
          <button onClick={() => undo()} disabled={historyLen === 0}>
            {t('common.undo', locale)}
          </button>
          <button onClick={() => redo()} disabled={redoLen === 0}>
            {t('common.redo', locale)}
          </button>
          <button className="primary" onClick={() => void saveProject()}>
            {t('common.save', locale)}
          </button>
        </header>
        <div className="progress-wrap">
          <div className="progress-bar" style={{ width: `${progressPct}%` }} />
        </div>
        <main className="content">
          <ErrorBoundary onError={(s) => useStore.getState().toast('error', s)}>
            {tab === 'home' && <Dashboard />}
            {tab === 'editor' && <EditorWorkspace />}
            {tab === 'agent' && <AgentDashboard />}
            {tab === 'settings' && <SettingsPage />}
          </ErrorBoundary>
        </main>
      </div>
      <div className="toasts">
        {toasts.map((tt) => (
          <div key={tt.id} className={`toast ${tt.kind}`}>
            {tt.text}
          </div>
        ))}
      </div>
    </div>
  );
}
