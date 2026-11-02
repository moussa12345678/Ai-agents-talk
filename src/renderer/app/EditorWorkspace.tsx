// EditorWorkspace — Canvas + Zoom/Pan + طبقات + خصائص + اختصارات (PHASE 16)
import { useEffect, useMemo, useRef } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import { LayersPanel } from '../editor/LayersPanel';
import { PropertiesPanel } from '../editor/PropertiesPanel';

export function EditorWorkspace() {
  const s = useStore();
  const { locale, currentProject, pages, currentPageId, layers, textBlocks, zoom, setZoom, openPage, addTextLayer, nudgeSelected, deleteSelected, undo, redo, importImages } = s;
  const scrollRef = useRef<HTMLDivElement>(null);
  const page = pages.find((p) => p.id === currentPageId) ?? null;

  // اختصارات لوحة المفاتيح
  useEffect(() => {
    // P20/PL3-065: منع الإسقاط الافتراضي (Drop-to-Navigate) — إسقاط ملف محلي كان يُنقل النافذة إليه
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => e.preventDefault();
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      // P20/PL3-113: Ctrl+Shift+Z كان يُنفّذ تراجعاً بدل إعادة
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        redo();
      } else if (typing) {
        return;
      } else if (e.key === '+' || e.key === '=') {
        setZoom(zoom * 1.2);
      } else if (e.key === '-') {
        setZoom(zoom / 1.2);
      } else if (e.key === 'ArrowLeft') {
        nudgeSelected(-8, 0);
      } else if (e.key === 'ArrowRight') {
        nudgeSelected(8, 0);
      } else if (e.key === 'ArrowUp') {
        nudgeSelected(0, -8);
      } else if (e.key === 'ArrowDown') {
        nudgeSelected(0, 8);
      } else if (e.key === 'Delete') {
        void deleteSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [zoom, setZoom, undo, redo, nudgeSelected, deleteSelected]);

  const visibleBlocks = useMemo(() => {
    const visibleLayerIds = new Set(layers.filter((l) => l.visible && l.kind === 'text').map((l) => l.id));
    return textBlocks.filter((b) => visibleLayerIds.has(b.layerId));
  }, [layers, textBlocks]);

  if (!currentProject) return <div className="empty">{t('editor.noProject', locale)}</div>;

  return (
    <div className="editor" style={{ height: '100%' }}>
      <div className="canvas-area">
        <div className="canvas-toolbar">
          <button onClick={() => setZoom(zoom * 1.2)}>{t('editor.zoomIn', locale)}</button>
          <button onClick={() => setZoom(zoom / 1.2)}>{t('editor.zoomOut', locale)}</button>
          <button onClick={() => page && setZoom(Math.min(1, (scrollRef.current?.clientWidth ?? 800) / page.width))}>
            {t('editor.fit', locale)}
          </button>
          <span className="badge gray">{Math.round(zoom * 100)}%</span>
          <span style={{ flex: 1 }} />
          {/* P23/PL3-001: مسار استيراد الصور — كان بلا زر ولا قناة */}
          <button
            onClick={() => {
              const path = window.prompt('مسار مجلد الصور أو ملف ZIP/CBZ:', '');
              if (path && path.trim()) void importImages({ kind: 'folder', path: path.trim() });
            }}
            title="اختر مجلد صور"
          >
            استيراد مجلد
          </button>
          <button
            onClick={() => {
              const path = window.prompt('مسار ملف الأرشيف (ZIP/CBZ):', '');
              if (path && path.trim()) void importImages({ kind: 'archive', path: path.trim() });
            }}
            title="اختر أرشيف ZIP/CBZ"
          >
            استيراد أرشيف
          </button>
          <button
            disabled={pages.findIndex((p) => p.id === currentPageId) <= 0}
            onClick={() => {
              const i = pages.findIndex((p) => p.id === currentPageId);
              if (i > 0) void openPage(pages[i - 1]!.id);
            }}
          >
            {t('editor.prevPage', locale)}
          </button>
          <span className="badge gray">
            {page ? page.order + 1 : '—'} / {pages.length}
          </span>
          <button
            disabled={pages.findIndex((p) => p.id === currentPageId) >= pages.length - 1}
            onClick={() => {
              const i = pages.findIndex((p) => p.id === currentPageId);
              if (i >= 0 && i < pages.length - 1) void openPage(pages[i + 1]!.id);
            }}
          >
            {t('editor.nextPage', locale)}
          </button>
          <button className="primary" onClick={() => void addTextLayer()} disabled={!page}>
            + {t('editor.addTextLayer', locale)}
          </button>
        </div>
        <div className="canvas-scroll" ref={scrollRef}>
          {page ? (
            <div
              className="page-canvas"
              style={{ width: page.width * zoom, height: page.height * zoom }}
              onDoubleClick={(e) => {
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const x = ((e.clientX - rect.left) / zoom) | 0;
                const y = ((e.clientY - rect.top) / zoom) | 0;
                void addTextLayer(x, y);
              }}
            >
              <img
                className="page"
                src={`file://${page.originalPath}`}
                width={page.width * zoom}
                height={page.height * zoom}
                alt=""
                draggable={false}
              />
              {visibleBlocks.map((b) => {
                const layer = layers.find((l) => l.id === b.layerId);
                if (!layer?.bbox) return null;
                const selected = s.selectedLayerId === b.layerId;
                return (
                  <div
                    key={b.id}
                    className={`text-layer ${selected ? 'selected' : ''}`}
                    style={{
                      left: layer.bbox.x * zoom,
                      top: layer.bbox.y * zoom,
                      width: layer.bbox.w * zoom,
                      minHeight: layer.bbox.h * zoom,
                      direction: b.style.direction,
                      fontFamily: b.style.fontFamily,
                      fontSize: b.style.fontSize * zoom,
                      lineHeight: b.style.lineHeight,
                      textAlign: b.style.align === 'start' && b.style.direction === 'rtl' ? 'right' : b.style.align === 'end' ? 'left' : 'center',
                      color: b.style.color,
                      fontWeight: b.style.bold ? 700 : 400,
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      s.selectLayer(b.layerId);
                    }}
                  >
                    {b.text || t('editor.textPlaceholder', locale)}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty">{t('editor.noProject', locale)}</div>
          )}
        </div>
      </div>
      <div className="side-panel">
        <LayersPanel />
        <PropertiesPanel />
      </div>
    </div>
  );
}
