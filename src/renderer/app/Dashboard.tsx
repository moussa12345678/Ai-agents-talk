// Dashboard — إدارة المشاريع (PHASE 12)
import { useState } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import { window as win } from '../windowShim';

export function Dashboard() {
  const { locale, projects, createProject, openProject, toast } = useStore();
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'editing' | 'translation'>('editing');
  const [busy, setBusy] = useState(false);

  const onCreate = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await createProject(name.trim(), mode);
      toast('ok', 'تم إنشاء المشروع');
    } catch (e: any) {
      toast('error', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2>{t('dashboard.title', locale)}</h2>
      <div className="new-project">
        <div className="row">
          <input placeholder={t('dashboard.projectName', locale)} value={name} onChange={(e) => setName(e.target.value)} />
          <select value={mode} onChange={(e) => setMode(e.target.value as any)}>
            <option value="editing">{t('dashboard.modeEditing', locale)}</option>
            <option value="translation">{t('dashboard.modeTranslation', locale)}</option>
          </select>
          <button className="primary" disabled={busy} onClick={() => void onCreate()}>
            {t('dashboard.newProject', locale)}
          </button>
        </div>
      </div>
      {projects.length === 0 ? (
        <div className="empty">{t('dashboard.empty', locale)}</div>
      ) : (
        <div className="projects-grid">
          {projects.map((p) => (
            <div className="project-card" key={p.id}>
              <h3>{p.name}</h3>
              <div className="meta">
                {p.mode === 'editing' ? t('dashboard.modeEditing', locale) : t('dashboard.modeTranslation', locale)} ·{' '}
                {/* STAGE 06 · PHASE 05 (FR-T6-015 · W14-F/م8): مستوى استقلالية المشروع ظاهر في بطاقته — */}
                {/* مصدر الحقيقة الوحيد (project_index) لا مرآة الوكيل */}
                {t(`agent.autonomy.${p.autonomy}`, locale)} ·{' '}
                {new Date(p.updatedAt).toLocaleString(locale === 'ar' ? 'ar' : 'en')}
              </div>
              <div className="row">
                <button className="primary" onClick={() => void openProject(p.id)}>
                  {t('common.open', locale)}
                </button>
                <button
                  onClick={async () => {
                    try {
                      const r = await win.zenith.projectBackup(p.id);
                      toast('ok', `${t('dashboard.backup', locale)}: ${r.file.split(/[\\/]/).pop()}`);
                    } catch (e: any) {
                      toast('error', String(e?.message ?? e));
                    }
                  }}
                >
                  {t('dashboard.backup', locale)}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
