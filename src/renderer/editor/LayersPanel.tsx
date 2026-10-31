// LayersPanel — لوحة الطبقات (PHASE 16)
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';

export function LayersPanel() {
  const { locale, layers, textBlocks, selectedLayerId, selectLayer, toggleVisible } = useStore();
  const sorted = [...layers].sort((a, b) => b.order - a.order);
  return (
    <div className="panel-section" style={{ flex: '0 0 auto', maxHeight: '45%', overflow: 'auto' }}>
      <h4>{t('editor.layers', locale)}</h4>
      {sorted.length === 0 && <div style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>—</div>}
      {sorted.map((l) => {
        const tb = textBlocks.find((b) => b.layerId === l.id);
        return (
          <div key={l.id} className={`layer-item ${selectedLayerId === l.id ? 'selected' : ''}`} onClick={() => selectLayer(l.id)}>
            <input
              type="checkbox"
              checked={l.visible}
              onClick={(e) => e.stopPropagation()}
              onChange={() => toggleVisible(l.id)}
            />
            <span className="name">{tb?.text?.slice(0, 18) || l.name}</span>
            {l.origin === 'agent' && <span className="agent-tag">AI</span>}
          </div>
        );
      })}
    </div>
  );
}
