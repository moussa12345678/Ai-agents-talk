// EditorWorkspace — Canvas + Zoom/Pan + طبقات + خصائص + اختصارات (PHASE 16)
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import { LayersPanel } from '../editor/LayersPanel';
import { PropertiesPanel } from '../editor/PropertiesPanel';
// P16-E04 (FR-T4-013 · C05 §2-أ): سطح التحرير داخل الكانفس — يحل محل div.text-layer
// المضمّن (:182-234 سابقاً) داخل حلقة visibleBlocks — هبوط حاضنة D07 بتبعيات رسمية.
// عروض المعاينة (previewFontStack/effectsCss/textAlignOf/سياسة الأرقام والتقاطعات
// الموضعية) انتقلت مع الكتلة إلى المكون نفسه — هوية البت محفوظة هناك حرفياً.
import { TextLayerEditable } from '../editor/TextLayerEditable';
// P17-R2 (FR-T4-014 «تكامل العرض»): جسر المعاينة المرحلي — طبقة fx:v1 واحدة فوق
// تقريب CSS (FxPreviewLayer — الطبقة الشقيقة بلا مسّ للأصل) + تسجيل الخطوط
// المندفعة (fontLoader — قرار D5) + بوابة الحياد النقية من العقد المشترك.
import { FxPreviewLayer, type FxBridgeState } from '../editor/FxPreviewLayer';
// P18-R3 (D6 · NEW-15-B06-03): لوحة البحث والاستبدال — أول مستدعٍ للواجهة
// لقناتي text:find-replace/text:batch-format؛ مكوّن شقيق مستقل بنمط FxPreviewLayer.
import { FindReplacePanel } from '../editor/FindReplacePanel';
// P19-R3 (قائمة مراجعة المحرر — بند المصفوفة المؤجل من #11/#12/#13): تحذيرات
// الأنابيب من job_events تصل مساحة التحرير عبر jobs:events — شقيق ثالث بنمط
// FindReplacePanel (حالة محلية + منتقيات قراءة فقط + جسر Partial حارسي).
import { ReviewListPanel } from '../editor/ReviewListPanel';
// PHASE 16 (S5-006 · rows 17/18): لوحتا عائلة التنظيف — المراجعة (قبل/بعد +
// قبول/رفض مثبّت) ومحرّر الأقنعة؛ شقيقان رابع وخامس بنمط FindReplacePanel
// (حالة محلية + منتقيات قراءة فقط + جسر Partial حارسي — تحكيم 16-7).
import { CleanupReviewPanel } from '../editor/CleanupReviewPanel';
import { MaskEditorPanel } from '../editor/MaskEditorPanel';
import { ensureBundledFonts } from '@renderer/fonts/fontLoader';
import { isVisuallyNeutral } from '@shared/typesetting/effectsContract';

export function EditorWorkspace() {
  const s = useStore();
  const { locale, currentProject, pages, currentPageId, layers, textBlocks, zoom, setZoom, openPage, addTextLayer, nudgeSelected, deleteSelected, undo, redo, importImages, selectedLayerId } = s;
  const scrollRef = useRef<HTMLDivElement>(null);
  const page = pages.find((p) => p.id === currentPageId) ?? null;

  // P17-R2 (قرار D5): تسجيل الخطوط العربية المندفعة (eager) عند فتح المشروع —
  // fire-and-forget: التدهور/الفشل مصنّف داخل الخدمة (حراس jsdom بلا رمي) فلا
  // يوقف الواجهة ولا يظهر شيئاً في الشريط (fontsReady فقط عند تسجيل فعلي).
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    if (!currentProject) return; // لا مشروع ⇒ لا تسجيل (لوحة المحرر وحدها هنا)
    void ensureBundledFonts().then((r) => {
      setFontsReady(r.registered.length > 0);
    });
  }, [currentProject]);

  // P17-R2 (قرار D7 — الجسر المرحلي ب): الكتلة المحددة ذات كومة تأثيرات غير
  // محايدة تحصل على طبقة معاينة المحرك — الحياد من البوابة النقية نفسها
  // (isVisuallyNeutral — تعمل في الرندرر)؛ التحديد والحياد شرطا التركيب معاً.
  const [fxBridge, setFxBridge] = useState<FxBridgeState>('idle');
  // P18-R3 (D6): تبديل لوحة البحث والاستبدال — حالة عرض محلية (بلا متجر)
  const [showFindReplace, setShowFindReplace] = useState(false);
  // P19-R3: تبديل قائمة مراجعة المحرر — حالة عرض محلية (بلا متجر) بنمط showFindReplace
  const [showReviewList, setShowReviewList] = useState(false);
  // PHASE 16: تبديل لوحتي التنظيف — حالة عرض محلية (بلا متجر) بنمط showFindReplace
  const [showCleanup, setShowCleanup] = useState(false);
  const [showMaskEditor, setShowMaskEditor] = useState(false);
  const selectedFxBlock = useMemo(() => {
    if (!selectedLayerId || !currentProject || !currentPageId) return null;
    const block = textBlocks.find((b) => b.layerId === selectedLayerId);
    if (!block) return null;
    // effects ليست في TextStyle المعلن (تقاطع موضعي — نمط TextLayerEditable.tsx:72)
    if (isVisuallyNeutral((block.style as { effects?: unknown }).effects)) return null;
    return block;
  }, [selectedLayerId, textBlocks, currentProject, currentPageId]);
  const fxLayer = selectedFxBlock ? layers.find((l) => l.id === selectedFxBlock.layerId) : undefined;
  const fxBox = fxLayer?.bbox ?? null;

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
      // P16-C04 (§5-1 · توثيق الملكية — تعليق فقط، صفر تغيير سلوكي هنا): المتجر
      // يملك التراجع/الإعادة على كل أسطح التحرير (كل الحقول مكوّنة من المتجر فـ
      // store.undo() يحدّثها باتساق). فرع z أدناه يوجّه قبل حارس `typing` **بقرار
      // معلَن** (نمط Editors الكبرى). أثناء جلسة السطح الكانفسي لا يصله Ctrl+Z
      // أصلاً: TextLayerEditable يوقف الانتشار (stopPropagation) ويختم الجريان
      // (closeEditRun) قبل undo ثم يعيد زرع مسودته من المتجر المرجوع.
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
          {/* P18-R3 (D6): زر تبديل لوحة البحث والاستبدال */}
          <button data-testid="find-replace-toggle" onClick={() => setShowFindReplace((v) => !v)}>
            {t('editor.findReplace.toggle', locale)}
          </button>
          {/* P19-R3 (قائمة مراجعة المحرر): زر التبديل بجوار البحث والاستبدال — النمط نفسه */}
          <button data-testid="review-list-toggle" onClick={() => setShowReviewList((v) => !v)}>
            {t('editor.reviewList.toggle', locale)}
          </button>
          {/* PHASE 16 (S5-006): زرا تبديل لوحتي التنظيف — النمط نفسه */}
          <button data-testid="cleanup-toggle" onClick={() => setShowCleanup((v) => !v)}>
            {t('editor.cleanup.toggle', locale)}
          </button>
          <button data-testid="mask-editor-toggle" onClick={() => setShowMaskEditor((v) => !v)}>
            {t('editor.maskEditor.toggle', locale)}
          </button>
          <span className="badge gray">{Math.round(zoom * 100)}%</span>
          {/* P17-R2 (قرار D7): حالة جسر المحرك + الخطوط — مفاتيح i18n المهبوطة من R1؛
              ثلاثة مفاتيح فقط (fxBridgeActive/fxPreviewFallback/fontsReady) — الحد الأدنى غير الكاسب */}
          {fxBridge === 'active' && (
            <span className="badge gray" data-testid="fx-bridge-active">
              {t('editor.fxBridgeActive', locale)}
            </span>
          )}
          {fxBridge === 'fallback' && (
            <span className="badge gray" data-testid="fx-bridge-fallback">
              {t('editor.fxPreviewFallback', locale)}
            </span>
          )}
          {fontsReady && (
            <span className="badge gray" data-testid="fonts-status">
              {t('editor.fontsReady', locale)}
            </span>
          )}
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
        {/* P18-R3 (D6): اللوحة الشركية تحت شريط الأدوات مباشرة (نمط عرض FxPreviewLayer) */}
        {showFindReplace && <FindReplacePanel onClose={() => setShowFindReplace(false)} />}
        {/* P19-R3: قائمة المراجعة بجوار اللوحة الشريكة تحت الشريط مباشرة — النمط نفسه */}
        {showReviewList && <ReviewListPanel onClose={() => setShowReviewList(false)} />}
        {/* PHASE 16 (rows 17/18): لوحة مراجعة التنظيف بجوار إخوتها تحت الشريط */}
        {showCleanup && <CleanupReviewPanel onClose={() => setShowCleanup(false)} />}
        {showMaskEditor && <MaskEditorPanel onClose={() => setShowMaskEditor(false)} />}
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
                // P16-E04 (C05 §2-أ — هبوط D07): السطح القابل للتحرير بدل div المضمّن —
                // التفعيل dblclick فوق الكتلة (stopPropagation يغلق فجوة التفورق
                // A05-§7 مع معالج الإنشاء أعلاه) · العرض/المعاينة كما كانت بالبت
                // (نفس previewFontStack/effectsCss/textAlignOf/سياسة الأرقام داخل المكون).
                return (
                  <TextLayerEditable
                    key={b.id}
                    block={b}
                    layer={layer}
                    zoom={zoom}
                    locale={locale}
                  />
                );
              })}
              {/* P17-R2 (قرار D7): طبقة معاينة fx:v1 للكتلة المحددة ذات كومة غير
                  محايدة — داخل .page-canvas نفسه (سياق المواضع ×zoom) فتغطي صورة
                  المحرك فوق تقريب CSS بلا مسّ للأصل؛ pointer-events:none داخلها. */}
              {selectedFxBlock && fxBox && currentProject && currentPageId && (
                <FxPreviewLayer
                  blockId={selectedFxBlock.id}
                  fxRequest={{ projectId: currentProject.id, pageId: currentPageId, blockId: selectedFxBlock.id }}
                  box={fxBox}
                  zoom={zoom}
                  visible={true}
                  onResult={setFxBridge}
                />
              )}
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
