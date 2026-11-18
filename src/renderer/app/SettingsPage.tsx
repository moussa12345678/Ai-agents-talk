// SettingsPage — عام + الميزانية + المزودون (PHASE 19)
// P23/PL3-158: المزودون قابلون للتهيئة كاملة من الواجهة — كانت الحقول spans
// للقراءة فقط وزر الإضافة يصلب api.openai.com/gpt-4o-mini (DeepSeek/Mistral/
// OpenRouter لا يمكن الوصول إليها من الواجهة رغم دعم مستوى IPC).
import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import { window as win } from '../windowShim';
import { ALL_CAPABILITIES, type AiCapability, type ProviderInfo } from '@shared/contracts/ai';
import { AUTONOMY_LEVELS, type AutonomyLevel } from '@shared/domain/types';

/** الأنواع المتاحة في الواجهة — تطابق KIND_FACTORIES في providerRegistry */
const PROVIDER_KINDS: { kind: string; label: string; defaultBaseUrl: string; defaultModel: string }[] = [
  { kind: 'openrouter', label: 'OpenRouter — مجمع النماذج', defaultBaseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'openai/gpt-4o-mini' },
  { kind: 'openai-compat', label: 'متوافق OpenAI (OpenAI/DeepSeek/Groq/Gemini-compat…)', defaultBaseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini' },
];

export function SettingsPage() {
  const { locale, settings, setLocale, toast } = useStore();
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [usage, setUsage] = useState<any[]>([]);
  const [budget, setBudget] = useState<string>(settings.budgetUsd?.toString() ?? '');
  const [maxReq, setMaxReq] = useState<string>(settings.maxRequestsPerRun?.toString() ?? '');
  // STAGE 06 · PHASE 06 (FR-T6-016): سقف ميزانية الفصل — null = الرفض الاحترازي
  // عند المزود الحقيقي (مرآة S5-003)
  const [chapterBudget, setChapterBudget] = useState<string>(settings.chapterBudgetUsd?.toString() ?? '');
  // P23/PL3-158: نموذج إضافة مزود حقيقي — نوع + عنوان + موديل قابلان للتحرير
  const [addOpen, setAddOpen] = useState(false);
  const [newKind, setNewKind] = useState(PROVIDER_KINDS[0]!.kind);
  const [newLabel, setNewLabel] = useState('');
  const [newBaseUrl, setNewBaseUrl] = useState(PROVIDER_KINDS[0]!.defaultBaseUrl);
  const [newModel, setNewModel] = useState(PROVIDER_KINDS[0]!.defaultModel);

  const refresh = async () => {
    setProviders(await win.zenith.providersList());
    setUsage(await win.zenith.usageList());
  };
  useEffect(() => {
    void refresh();
  }, []);

  // STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): هذا الصف هو **الافتراضي للمشاريع
  // الجديدة** حصراً (يستهلكه projectService عند الإنشاء) — مستوى كل مشروع
  // قائم يُضبط من لوحة الوكيل (قناة project:set-autonomy)؛ كان الصف يتوهم
  // التحكم بسلوك الوكيل ولا يصله شيء (S6-N: مخزّن في 3 مواضع منفّذ في صفر)
  const setAutonomy = async (autonomy: AutonomyLevel) => {
    // (W14-F/م10) حماية النداء — بنمط setDigitPolicy المجاورة (P15-F04):
    // فشل القناة يظهر توست خطأ لا وعداً مرفوضاً صامتاً
    try {
      await win.zenith.settingsSet({ autonomy });
      useStore.setState({ settings: { ...settings, autonomy } });
      toast('ok', 'تم التحديث');
    } catch (e: unknown) {
      toast('error', e instanceof Error ? e.message : String(e));
    }
  };

  // P15-C04 (§3 · B01 نقطة 11): سياسة الأرقام الافتراضية — تُستشار عند إنشاء
  // الكتل الجديدة فقط (عقد الأسبقية B01: لا ختم رجعي للقديم أبداً).
  // P15-F04 (الثغرة 1): حماية النداء — بوابة S07 ترمي AiError على القيمة الفاسدة
  // فالوعد المرفوض غير المعالَج يصمت أمام المستخدم؛ try/catch بنمط السابقة نفسها
  // في الملف (:294/:323 — toast('error', (e as Error).message)).
  const setDigitPolicy = async (digitPolicy: 'preserve' | 'arabic-indic' | 'western') => {
    try {
      await win.zenith.settingsSet({ digitPolicy });
      useStore.setState({ settings: { ...settings, digitPolicy } });
      toast('ok', 'تم التحديث');
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };

  const kindDefaults = (kind: string) => PROVIDER_KINDS.find((k) => k.kind === kind) ?? PROVIDER_KINDS[1]!;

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
        <label>{t('settings.autonomyDefault', locale)}:</label>
        <select value={settings.autonomy} onChange={(e) => void setAutonomy(e.target.value as AutonomyLevel)}>
          {AUTONOMY_LEVELS.map((lv) => (
            <option key={lv} value={lv}>{t(`agent.autonomy.${lv}`, locale)}</option>
          ))}
        </select>
      </div>
      {/* P15-C04 (§3 · FR-T4-011): صف سياسة الأرقام — بنمط صف autonomy حرفياً
          (المفاتيح المنقّطة — حسم C01-10/C05-2، لا المسطّحة B04/C04 الأصلية). */}
      <div className="row">
        <label>{t('settings.digitPolicy', locale)}:</label>
        <select value={settings.digitPolicy} onChange={(e) => void setDigitPolicy(e.target.value as 'preserve' | 'arabic-indic' | 'western')}>
          <option value="preserve">{t('settings.digitPolicy.preserve', locale)}</option>
          <option value="arabic-indic">{t('settings.digitPolicy.arabicIndic', locale)}</option>
          <option value="western">{t('settings.digitPolicy.western', locale)}</option>
        </select>
      </div>
      <div className="row">
        <label>{t('settings.budget', locale)}:</label>
        <input value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="مثال: 5" style={{ width: 120 }} />
        <label>{t('settings.maxRequests', locale)}:</label>
        <input value={maxReq} onChange={(e) => setMaxReq(e.target.value)} placeholder="مثال: 200" style={{ width: 120 }} />
        <label>{t('settings.chapterBudget', locale)}:</label>
        <input value={chapterBudget} onChange={(e) => setChapterBudget(e.target.value)} placeholder="مثال: 10" style={{ width: 120 }} />
        <button
          onClick={async () => {
            // STAGE 06 · PHASE 06 (FR-T6-016): سقف الفصل يُرفض صوتاً عند القيمة
            // الفاسدة (بوابة ipc) — try/catch + مزامنة المتجر بنمط autonomy/digitPolicy
            // (لا نمط budget القديم: بلا التقاط رفض وبلا مزامنة — الثغرتان الموثقتان W19-D)
            try {
              const next = await win.zenith.settingsSet({
                budgetUsd: budget.trim() === '' ? null : Number(budget),
                maxRequestsPerRun: maxReq.trim() === '' ? null : Number(maxReq),
                chapterBudgetUsd: chapterBudget.trim() === '' ? null : Number(chapterBudget),
              });
              useStore.setState({ settings: next });
              toast('ok', 'تم حفظ حدود الإنفاق');
            } catch (e) {
              toast('error', e instanceof Error ? e.message : String(e));
            }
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

      {/* P23/PL3-158: إضافة مزود بنموذج كامل — لا قيم مكسورة */}
      {addOpen ? (
        <div className="provider-card" style={{ border: '1px dashed var(--border)' }}>
          <div className="row">
            <label>{t('settings.provider.kind', locale)}:</label>
            <select
              value={newKind}
              onChange={(e) => {
                setNewKind(e.target.value);
                const d = kindDefaults(e.target.value);
                setNewBaseUrl(d.defaultBaseUrl);
                setNewModel(d.defaultModel);
              }}
            >
              {PROVIDER_KINDS.map((k) => (
                <option key={k.kind} value={k.kind}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>
          <div className="row">
            <label>{t('settings.provider.label', locale)}:</label>
            <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="مثال: OpenRouter الرئيسي" style={{ flex: 1 }} />
          </div>
          <div className="row">
            <label>{t('settings.provider.baseUrl', locale)}:</label>
            <input value={newBaseUrl} onChange={(e) => setNewBaseUrl(e.target.value)} style={{ flex: 1 }} dir="ltr" />
          </div>
          <div className="row">
            <label>{t('settings.provider.model', locale)}:</label>
            <input value={newModel} onChange={(e) => setNewModel(e.target.value)} style={{ flex: 1 }} dir="ltr" />
          </div>
          <div className="row">
            <button
              onClick={async () => {
                const id = `custom_${Date.now().toString(36)}`;
                await win.zenith.providerUpsert({
                  id,
                  label: newLabel.trim() || kindDefaults(newKind).label,
                  kind: newKind,
                  capabilities: ['translation', 'context'],
                  production: true,
                  enabled: false,
                  baseUrl: newBaseUrl.trim(),
                  model: newModel.trim(),
                });
                setAddOpen(false);
                setNewLabel('');
                await refresh();
                toast('ok', 'أُضيف المزود — فعّله وأدخل مفتاحك');
              }}
            >
              {t('common.add', locale)}
            </button>
            <button onClick={() => setAddOpen(false)}>{t('common.cancel', locale)}</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAddOpen(true)}>+ {t('settings.provider.add', locale)}</button>
      )}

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
  // P23/PL3-158: حقول قابلة للتحرير (كانت spans للقراءة فقط)
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(info.label);
  const [baseUrl, setBaseUrl] = useState(info.baseUrl ?? '');
  const [model, setModel] = useState(info.model ?? '');
  const [pricing, setPricing] = useState('');
  const [caps, setCaps] = useState<AiCapability[]>(info.capabilities);

  const toggleCap = (c: AiCapability) => {
    setCaps((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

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
        {info.production && (
          <button onClick={() => setEditing((v) => !v)}>{editing ? 'إغلاق التحرير' : 'تحرير'}</button>
        )}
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

      {editing && (
        <div style={{ marginTop: 8, display: 'grid', gap: 8 }}>
          <div className="row">
            <label>{t('settings.provider.label', locale)}:</label>
            <input value={label} onChange={(e) => setLabel(e.target.value)} style={{ flex: 1 }} />
          </div>
          <div className="row">
            <label>{t('settings.provider.baseUrl', locale)}:</label>
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} style={{ flex: 1 }} dir="ltr" />
          </div>
          <div className="row">
            <label>{t('settings.provider.model', locale)}:</label>
            <input value={model} onChange={(e) => setModel(e.target.value)} style={{ flex: 1 }} dir="ltr" />
          </div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <label>{t('settings.provider.capabilities', locale)}:</label>
            {ALL_CAPABILITIES.map((c) => (
              <label key={c} style={{ fontSize: '0.8rem' }}>
                <input type="checkbox" checked={caps.includes(c)} onChange={() => toggleCap(c)} /> {c}
              </label>
            ))}
          </div>
          <div className="row">
            <label>التسعير ($/نداء لكل قدرة، JSON):</label>
            <input
              value={pricing}
              onChange={(e) => setPricing(e.target.value)}
              placeholder='مثال: {"translation": 0.002} — يفعّل سقف الإنفاق النقدي'
              style={{ flex: 1 }}
              dir="ltr"
            />
          </div>
          <div className="row">
            <button
              onClick={async () => {
                try {
                  let parsedPricing: Record<string, number> | null = null;
                  if (pricing.trim() !== '') {
                    parsedPricing = JSON.parse(pricing) as Record<string, number>;
                    for (const v of Object.values(parsedPricing)) {
                      if (!Number.isFinite(v) || v < 0) throw new Error('BAD_PRICE');
                    }
                  }
                  await win.zenith.providerUpsert({
                    id: info.id,
                    label,
                    kind: info.kind,
                    capabilities: caps,
                    production: info.production,
                    enabled: info.enabled,
                    baseUrl: baseUrl.trim() || null,
                    model: model.trim() || null,
                    // P23/PL3-048: التسعير يُثبَّت فعلاً الآن (كان يُكتب NULL دائماً)
                    pricing: parsedPricing,
                  } as never);
                  setEditing(false);
                  onRefresh();
                  toast('ok', 'حُفظت إعدادات المزود');
                } catch (e) {
                  toast('error', `تعذر الحفظ: ${(e as Error).message}`);
                }
              }}
            >
              {t('common.save', locale)}
            </button>
          </div>
        </div>
      )}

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
                try {
                  await win.zenith.providerSetKey(info.id, key || null);
                  setKey('');
                  toast('ok', 'تم حفظ المفتاح بأمان');
                  onRefresh();
                } catch (e) {
                  // P23/PL3-069: أخطاء المخزن تظهر رسالة مفهومة — لا واجهة ميتة
                  toast('error', (e as Error).message);
                }
              }}
            >
              {t('common.save', locale)}
            </button>
          </>
        )}
        <button
          onClick={async () => {
            // P23/PL3-069: providerTest لا يفجر الواجهة — رد {ok,message} دائماً
            try {
              const r = await win.zenith.providerTest(info.id);
              setTestResult(r.message);
            } catch (e) {
              setTestResult(String((e as Error).message ?? e));
            }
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
        القدرات المدعومة: {ALL_CAPABILITIES.join(' · ')}
      </div>
    </div>
  );
}
