// EditorWorkspace — Canvas + Zoom/Pan + طبقات + خصائص + اختصارات (PHASE 16)
import { useEffect, useMemo, useRef } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import { LayersPanel } from '../editor/LayersPanel';
import { PropertiesPanel } from '../editor/PropertiesPanel';
// P14-E05 (S21 · FR-T4-010 · C04 §6-ج): وحدة ترجمة كومة التأثيرات → CSS المعاينة
// (هبوط D03 كما هو: src/shared/typesetting/effectsCss.ts · fxcss:v1 — نقية: أنواع فقط).
import { effectsCss } from '@shared/typesetting/effectsCss';
// P15-C04 (§1 · FR-T4-011): كومة خطوط CSS للنص المختلط — نقية بمنوال effectsCss
// (المسكن src/shared/typesetting — قابل للاختبار في node وjsdom معاً).
import { previewFontStack } from '@shared/typesetting/previewFontStack';
// P15-C04 (§2): سياسة الأرقام في العرض فقط — نفس الوحدة النقية التي يستهلكها
// التصدير (layout.ts:902 عبر B01-10) — مصدر حقيقة واحد للتحويل. عرض لا كتابة.
import { applyDigitPolicy, type DigitPolicy } from '@shared/domain/digits';
import type { TextStyle } from '@shared/domain/types';
import type { TextEffectStack } from '@shared/editor/ballon';

/** P14-E05 (B06-أ): تقاطع موضعي لقراءة الكومة — بلا `any` وبلا مسّ domain/types.ts
 *  (توسعة TextStyle نفسه عقد المرحلة 16). التخصيص بلا cast مشروع بنيوياً: `effects`
 *  اختياري في التقاطع فالنمط الحالي يحققه كما هو. */
type TextStyleWithEffects = TextStyle & { effects?: TextEffectStack };
/** P15-C04: حقول TypesetStyle الاختيارية التي تقرؤها المعاينة — بلا `any` وبلا مسّ
 *  domain/types.ts (نفس نمط TextStyleWithEffects في P14). fallbacks · digitPolicy. */
type TextStyleWithMixed = TextStyle & { fallbacks?: string[]; digitPolicy?: unknown };

/** P14-E05 (NEW-03-04 — إصلاح :159 القائمة): محاذاة منطقية → فيزيائية محتَّمة لكل
 *  محركات CSS — بلا اعتماد على حلّ المحرك لقيم start/end المنطقية (قيم فيزيائية
 *  قابلة للتثبيت في jsdom). العلة القائمة كانت تسقط: start+LTR→'center' (الصواب
 *  'left') · end+LTR→'left' (الصواب 'right') · justify→'center' (الصواب 'justify').
 *  كل حالات RTL كما اليوم بالبت: start→'right' · end→'left' · center→'center'. */
const textAlignOf = (
  align: TextStyle['align'],
  direction: TextStyle['direction'],
): 'left' | 'right' | 'center' | 'justify' =>
  align === 'center'
    ? 'center'
    : align === 'justify'
      ? 'justify'
      : align === 'start'
        ? direction === 'rtl'
          ? 'right'
          : 'left'
        : direction === 'rtl'
          ? 'left'
          : 'right'; // 'end'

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
                // P14-E05 (S21): التقاطع الموضعي — بلا effects ⇒ undefined ⇒
                // effectsCss ⇒ {} ⇒ صفر مفاتيح فوق الأساس (هوية البت).
                const styleFx: TextStyleWithEffects = b.style;
                // P15-C04 (§1/§2): قراءة fallbacks/digitPolicy عبر التقاطع الموضعي
                const styleMix: TextStyleWithMixed = b.style;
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
                      // P15-C04 (§1): كومة CSS — العائلة الأساسية ثم fallbacks النمطية
                      // ثم ذيل CJK النظامي دائماً (pvfont:v1) — الخطوط خطوط نظام
                      // Chromium (انحراف معلن #18) لا خطوط HarfBuzz المضمّنة.
                      fontFamily: previewFontStack(styleMix),
                      fontSize: b.style.fontSize * zoom,
                      lineHeight: b.style.lineHeight,
                      // P14-E05 (NEW-03-04): start+LTR→'left' (كانت تسقط 'center') ·
                      // justify→'justify' (كانت تسقط 'center') · RTL كما اليوم بالبت.
                      textAlign: textAlignOf(b.style.align, b.style.direction),
                      color: b.style.color,
                      fontWeight: b.style.bold ? 700 : 400,
                      // P14-E05 (S21 · A05-D10 ونصف D09 عرضياً): المفتاحان الميتان
                      // يُعرضان — undefined يحذفهما React من DOM (styleValue != null)
                      // فتُحفظ هوية البت للكتل القديمة (false/0 = الغياب الرسمني).
                      fontStyle: b.style.italic ? 'italic' : undefined,
                      letterSpacing:
                        b.style.letterSpacing !== 0 ? `${b.style.letterSpacing}em` : undefined,
                      // P14-E05 (S21 · C01-4/C04-2): طبقة التأثيرات — انتشار واحد
                      // أخيراً فوق الأساس؛ {} للكتل بلا كومة (هوية D03: 56/56).
                      ...effectsCss(styleFx.effects),
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      s.selectLayer(b.layerId);
                    }}
                  >
                    {/* P15-C04 (§2): رؤية عرضية بسياسة الأرقام — b.text المخزن
                        لا يُمس (عقد A04/B01: خزن خاماً)؛ التحويل للعرض فقط،
                        الغياب ≡ preserve ≡ هوية بالبت للكتل القائمة. */}
                    {applyDigitPolicy(b.text, (styleMix as { digitPolicy?: DigitPolicy }).digitPolicy ?? 'preserve') ||
                      t('editor.textPlaceholder', locale)}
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
