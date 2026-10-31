// PropertiesPanel — خصائص الطبقة النصية المحددة (PHASE 16/17)
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';

const ARABIC_FONTS = ['Noto Naskh Arabic', 'Noto Sans Arabic', 'Amiri', 'Cairo', 'Tajawal'];

export function PropertiesPanel() {
  const { locale, layers, textBlocks, selectedLayerId, updateTextBlock, runExport, importTexts } = useStore();
  const tb = textBlocks.find((b) => b.layerId === selectedLayerId) ?? null;
  const layer = layers.find((l) => l.id === selectedLayerId) ?? null;

  if (!tb || !layer) {
    return (
      <div className="panel-section" style={{ flex: 1 }}>
        <h4>{t('editor.properties', locale)}</h4>
        <div style={{ color: 'var(--text-dim)' }}>{t('editor.selectLayer', locale)}</div>
      </div>
    );
  }

  return (
    <div className="panel-section" style={{ flex: 1 }}>
      <h4>{t('editor.properties', locale)}</h4>
      <div className="prop-row">
        <label>{t('editor.textPlaceholder', locale)}</label>
        <textarea
          dir="rtl"
          rows={3}
          value={tb.text}
          onChange={(e) => updateTextBlock(tb.id, { text: e.target.value })}
        />
      </div>
      <div className="prop-row">
        <label>{t('editor.font', locale)}</label>
        <select value={tb.style.fontFamily} onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, fontFamily: e.target.value } })}>
          {ARABIC_FONTS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>
      <div className="prop-row">
        <label>{t('editor.fontSize', locale)}</label>
        <input
          type="number"
          min={8}
          max={96}
          value={tb.style.fontSize}
          onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, fontSize: Number(e.target.value) } })}
        />
      </div>
      <div className="prop-row">
        <label>{t('editor.align', locale)}</label>
        <select value={tb.style.align} onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, align: e.target.value as any } })}>
          <option value="start">بداية (يمين)</option>
          <option value="center">وسط</option>
          <option value="end">نهاية (يسار)</option>
        </select>
      </div>
      <div className="prop-row">
        <label>{t('editor.color', locale)}</label>
        <input type="color" value={tb.style.color} onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, color: e.target.value } })} />
      </div>
      <div className="prop-row">
        <label>{t('editor.autofit', locale)}</label>
        <input
          type="checkbox"
          checked={tb.style.autofit}
          onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, autofit: e.target.checked } })}
        />
      </div>
      <h4>{t('export.title', locale)}</h4>
      <div className="row">
        {(['png', 'jpg', 'pdf', 'cbz', 'zip', 'psd'] as const).map((f) => (
          <button key={f} onClick={() => void runExport(f)}>
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      <h4>{t('editor.importText', locale)}</h4>
      <input
        type="file"
        accept=".json"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const payload = JSON.parse(await file.text());
            await importTexts(payload.entries ?? payload);
          } catch {
            useStore.getState().toast('error', 'ملف نصوص غير صالح');
          }
        }}
      />
    </div>
  );
}
