// SettingsPage — عام + الميزانية + المزودون (PHASE 19)
import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import { window as win } from '../windowShim';
import { ALL_CAPABILITIES, type ProviderInfo } from '@shared/contracts/ai';

export function SettingsPage() {
  const { locale, settings, setLocale, toast } = useStore();
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [usage, setUsage] = useState<any[]>([]);
  const [budget, setBudget] = useState<string>(settings.budgetUsd?.toString() ?? '');
  const [maxReq, setMaxReq] = useState<string>(settings.maxRequestsPerRun?.toString() ?? '');

  const refresh = async () => {
    setProviders(await win.zenith.providersList());
    const projects = await win.zenith.projectsList();
    if (projects[0]) setUsage(await win.zenith.usageList(projects[0].id));
  };
  useEffect(() => {
    void refresh();
  }, []);

  const setAutonomy = async (autonomy: 'full-auto' | 'ai-assisted' | 'manual') => {
    await win.zenith.settingsSet({ autonomy });
    useStore.setState({ settings: { ...settings, autonomy } });
    toast('ok', 'تم التحديث');
  };

  return (
    <div className="settings">
      <h2>{t('settings.title', locale)}</h2>

      <h3>{t('settings.general', locale)}</h3>
      <div className="row">
        <label>{t('common.language', locale)}:</label>
        <select value={locale} onChange={(e) => void setLocale(e.target.value as 'ar' | 'en')}>
          <option value="ar">العربية (RTL)</option>
          <option value="en">English (LTR)</option>
        </select>
      </div>
      <div className="row">
        <label>{t('settings.autonomy', locale)}:</label>
        <select value={settings.autonomy} onChange={(e) => void setAutonomy(e.target.value as any)}>
          <option value="full-auto">{t('settings.autonomy.full', locale)}</option>
          <option value="ai-assisted">{t('settings.autonomy.assisted', locale)}</option>
          <option value="manual">{t('settings.autonomy.manual', locale)}</option>
        </select>
      </div>
      <div className="row">
        <label>{t('settings.budget', locale)}:</label>
        <input value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="مثال: 5" style={{ width: 120 }} />
        <label>{t('settings.maxRequests', locale)}:</label>
        <input value={maxReq} onChange={(e) => setMaxReq(e.target.value)} placeholder="مثال: 200" style={{ width: 120 }} />
        <button
          onClick={async () => {
            await win.zenith.settingsSet({
              budgetUsd: budget.trim() === '' ? null : Number(budget),
              maxRequestsPerRun: maxReq.trim() === '' ? null : Number(maxReq),
            });
            toast('ok', 'تم حفظ حدود الإنفاق');
          }}
        >
          {t('common.save', locale)}
        </button>
      </div>

      <h3>{t('settings.providers', locale)}</h3>
      {providers.some((p) => p.id === 'mock' && p.enabled) && <div className="mock-banner">{t('settings.mockBanner', locale)}</div>}
      {providers.map((p) => (
        <ProviderCard key={p.id} info={p} onRefresh={refresh} />
      ))}
      <button
        onClick={() => {
          const id = `custom_${Date.now().toString(36)}`;
          void (async () => {
            await win.zenith.providerUpsert({
              id,
              label: 'مزود جديد (OpenAI-compatible)',
              kind: 'openai-compat',
              capabilities: ['translation', 'context'],
              production: true,
              enabled: false,
              baseUrl: 'https://api.openai.com/v1',
              model: 'gpt-4o-mini',
            });
            await refresh();
          })();
        }}
      >
        + {t('settings.provider.add', locale)}
      </button>

      <h3>{t('agent.usage', locale)}</h3>
      <table className="usage">
        <thead>
          <tr>
            <th>الوقت</th>
            <th>المزود</th>
            <th>القدرة</th>
            <th>الحالة</th>
            <th>الزمن (ms)</th>
            <th>التكلفة</th>
          </tr>
        </thead>
        <tbody>
          {usage.slice(0, 30).map((u) => (
            <tr key={u.id}>
              <td>{new Date(u.createdAt).toLocaleTimeString('ar')}</td>
              <td>{u.providerId}</td>
              <td>{u.capability}</td>
              <td>{u.status === 'ok' ? '✓' : u.status}</td>
              <td>{u.latencyMs}</td>
              <td>{u.costUsd == null ? '—' : `$${u.costUsd.toFixed(4)}`}</td>
            </tr>
          ))}
          {usage.length === 0 && (
            <tr>
              <td colSpan={6} style={{ color: 'var(--text-dim)' }}>
                لا استهلاك بعد
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function ProviderCard({ info, onRefresh }: { info: ProviderInfo; onRefresh: () => void }) {
  const { locale, toast } = useStore();
  const [key, setKey] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);
  return (
    <div className="provider-card">
      <div className="row">
        <strong>{info.label}</strong>
        {info.production ? <span className="badge">حقيقي</span> : <span className="badge gray">وهمي — للاختبار</span>}
        <span style={{ flex: 1 }} />
        <label>
          <input
            type="checkbox"
            checked={info.enabled}
            onChange={async (e) => {
              await win.zenith.providerUpsert({ ...info, enabled: e.target.checked });
              onRefresh();
            }}
          />{' '}
          {t('settings.provider.enabled', locale)}
        </label>
      </div>
      <div className="caps">
        {info.capabilities.map((c) => (
          <span className="cap" key={c}>
            {c}
          </span>
        ))}
        {info.baseUrl && <span className="cap">{info.baseUrl}</span>}
        {info.model && <span className="cap">{info.model}</span>}
      </div>
      <div className="row">
        {info.production && (
          <>
            <input
              type="password"
              placeholder={info.hasKey ? t('settings.provider.keySet', locale) : t('settings.provider.key', locale)}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              style={{ flex: 1 }}
            />
            <button
              onClick={async () => {
                await win.zenith.providerSetKey(info.id, key || null);
                setKey('');
                toast('ok', 'تم حفظ المفتاح بأمان');
                onRefresh();
              }}
            >
              {t('common.save', locale)}
            </button>
          </>
        )}
        <button
          onClick={async () => {
            const r = await win.zenith.providerTest(info.id);
            setTestResult(r.message);
          }}
        >
          {t('settings.provider.test', locale)}
        </button>
        {info.production && (
          <button
            className="danger"
            onClick={async () => {
              await win.zenith.providerDelete(info.id);
              onRefresh();
            }}
          >
            {t('common.delete', locale)}
          </button>
        )}
      </div>
      {testResult && <div style={{ marginTop: 8, color: 'var(--text-dim)' }}>{testResult}</div>}
      <div style={{ marginTop: 6, fontSize: '0.75rem', color: 'var(--text-dim)' }}>
        القدرات المدعومة في Layer 1: {ALL_CAPABILITIES.join(' · ')}
      </div>
    </div>
  );
}
