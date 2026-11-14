// ═══════════════════════════════════════════════════════════════════════════
// src/renderer/editor/MaskEditorPanel.tsx — PHASE 16 · محرك P07 فوق IPC
// ═══════════════════════════════════════════════════════════════════════════
// محرّر الأقنعة (S5-006): سطح الواجهة لمستندات/إصدارات محرك P07 عبر قنوات
// القناع الأربع المهبوطة من عقد المرحلة 16 (maskCreate/maskEdit/maskPreview/
// maskState) — خطوة «القناع» من سير FR-T5-011.
//
// تحكيمات ملزمة:
//   • 16-7 — لوحة شقيقة بلا جراحة متجر: حالة محلية حصراً، منتقيات نحيلة من
//     المتجر (currentProject/currentPageId/locale)، جسر windowShim بوجه
//     Partial حارسي (موك jsdom قد يفتقد العضو — سطر noChannel لا رمي)،
//     وعدّاد seq يبطل الردود المتأخرة (نمط ReviewListPanel حرفياً).
//   • 16-9 — تكافؤ i18n إلزامي: كل مفاتيح هذه اللوحة بالعربية والإنجليزية.
//   • 16-10-د — أدوات الرسم المعروضة: فرشاة/محو/مستطيل حصراً هذا التسليم؛
//     wand/lasso/polygon/feather يقبلها العقد كاملة وتنتظر سطحاً لاحقاً.
//   • الحدود المجمدة (جدار العقد مرآة P07): نصف القطر صحيح 1..500، نقاط
//     ≤ 4096، صندوق {x,y,w>0,h>0} — تُنقَّح قبل الإرسال (التحقق الموحد
//     main-side هو المصدر؛ الرندرر لا يرسل أبداً ما يخالف الحد).
//
// ملاحظة أحداث الرسم: اللوحة تربط مساري pointer وmouse بنفس دوال
// البدء/الحركة/النهاية (حارس drawingRef يمنع البدء المزدوج في متصفح حقيقي
// يطلق الحدثين معاً، ومنع النقطة المتطابقة المتتالية يمنع التضاعف) — حتى
// تغطي اختبارات jsdom كلا المسارين وتعمل في بيئات بلا PointerEvent.
// ═══════════════════════════════════════════════════════════════════════════
import { useRef, useState } from 'react';
import { useStore } from '@renderer/state/store';
import { window as zenithWin } from '@renderer/windowShim';
import type { ZenithApi } from '@shared/contracts/ipc';
import type { MaskPreviewResponse, MaskStateResponse } from '@shared/contracts/cleanupChannels';
import type { MaskStroke, MaskToolKind } from '@shared/editor/ballon';
import type { MaskDocumentKind } from '@shared/cleaning/model';
import type { BBox } from '@shared/domain/types';
import { t } from '@shared/i18n/index';
import type { MaskEditorPanelProps } from './cleanupPanelTypes';

/** الوجه الحرسي — موك jsdom قد يفتقد الأعضاء (نمط ReviewListPanel.tsx:45) */
type MaskBridge = Partial<Pick<ZenithApi, 'maskCreate' | 'maskEdit' | 'maskPreview' | 'maskState'>>;

/** أدوات هذه الجلسة حصراً (تحكيم 16-10-د) — مقصوصة من اتحاد P07 المجمد */
type PaintTool = Extract<MaskToolKind, 'brush' | 'eraser' | 'rect'>;
const PAINT_TOOLS: readonly PaintTool[] = ['brush', 'eraser', 'rect'];

/** أصناف مستندات القناع (عقد الإنشاء — 16 مجمدة) */
const MASK_KINDS: readonly MaskDocumentKind[] = ['clean', 'repair', 'inpaint', 'protect'];

/** سقف نقاط المسار الواحد (حد P07 المجمد عبر جدار العقد) */
const MAX_POINTS_PER_STROKE = 4096;

/** تنقيح نصف القطر — صحيح ضمن 1..500 حصراً (حد P07)؛ null عند فراغ/نص */
function clampRadius(raw: string): number | null {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return null;
  return Math.min(500, Math.max(1, n));
}

/** صندوق المستطيل من طرفي السحب — الأبعاد لا تقل عن 1 (w>0/h>0 حرفياً) */
function boxFromDrag(a: { x: number; y: number }, b: { x: number; y: number }): BBox {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.max(1, Math.abs(b.x - a.x)),
    h: Math.max(1, Math.abs(b.y - a.y)),
  };
}

export function MaskEditorPanel({ onClose }: MaskEditorPanelProps) {
  // قراءة فقط — منتقيات نحيلة (نمط ReviewListPanel.tsx:63) بلا كتابة متجر
  const locale = useStore((s) => s.locale);
  const projectId = useStore((s) => s.currentProject?.id ?? null);
  const currentPageId = useStore((s) => s.currentPageId);

  const [kind, setKind] = useState<MaskDocumentKind>('clean');
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [docState, setDocState] = useState<MaskStateResponse | null>(null);
  const [preview, setPreview] = useState<MaskPreviewResponse | null>(null);
  const [tool, setTool] = useState<PaintTool>('brush');
  const [radius, setRadius] = useState(8); // ضمن 1..500 صحيح دائماً (clampRadius)
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]);
  const [boxStart, setBoxStart] = useState<{ x: number; y: number } | null>(null);
  const [boxEnd, setBoxEnd] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastStroke, setLastStroke] = useState<MaskStroke | null>(null);
  const seqRef = useRef(0); // إبطال الردود المتأخرة (نمط FindReplacePanel)
  const padRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false); // حارس البدء المزدوج (pointer+mouse في متصفح حقيقي)

  /** تحديث الحالة + المعاينة بعد كل فعل ناجح (إنشاء/تحرير) — تحكيم 16-10-أ */
  const loadStateAndPreview = async (pid: string, docId: string): Promise<void> => {
    const bridge = zenithWin.zenith as MaskBridge | undefined;
    const stateFn = bridge?.maskState;
    const previewFn = bridge?.maskPreview;
    if (typeof stateFn !== 'function' || typeof previewFn !== 'function') {
      setError(t('editor.maskEditor.noChannel', locale));
      return;
    }
    const seq = ++seqRef.current;
    try {
      const [st, pv] = await Promise.all([
        stateFn({ projectId: pid, documentId: docId }),
        previewFn({ projectId: pid, documentId: docId }),
      ]);
      if (seqRef.current !== seq) return; // رد متجاوز — فعل أحدث يملك الحالة
      setDocState(st);
      setPreview(pv);
    } catch (e) {
      if (seqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    }
  };

  /** إنشاء مستند قناع جديد للصفحة الحالية بالصنف المختار */
  const onCreate = async (): Promise<void> => {
    if (projectId === null) return;
    if (currentPageId === null) {
      setError(t('editor.cleanup.noPage', locale));
      return;
    }
    const fn = (zenithWin.zenith as MaskBridge | undefined)?.maskCreate;
    if (typeof fn !== 'function') {
      setError(t('editor.maskEditor.noChannel', locale));
      return;
    }
    const seq = ++seqRef.current;
    setCreating(true);
    setError(null);
    try {
      const res = await fn({ projectId, pageId: currentPageId, kind });
      if (seqRef.current !== seq) return;
      const docId = res.document.id;
      setDocumentId(docId);
      setLastStroke(null); // مستند جديد — لا رسمة سابقة تُكرَّر
      setPoints([]);
      setBoxStart(null);
      setBoxEnd(null);
      setDocState(null);
      setPreview(null);
      await loadStateAndPreview(projectId, docId);
    } catch (e) {
      if (seqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      setCreating(false);
    }
  };

  /** بناء الرسمة الحالية — null حين لا شيء مرسوم بعد */
  const buildStroke = (): MaskStroke | null => {
    if (tool === 'rect') {
      if (boxStart === null || boxEnd === null) return null;
      return { tool: 'rect', points: [], radius, box: boxFromDrag(boxStart, boxEnd) };
    }
    if (points.length === 0) return null;
    return { tool, points, radius };
  };

  /** إرسال رسمة إلى المحرك: محو للأداة الممحية، ودمج merge لغيرها */
  const applyStroke = async (stroke: MaskStroke): Promise<void> => {
    if (documentId === null || projectId === null) return;
    const fn = (zenithWin.zenith as MaskBridge | undefined)?.maskEdit;
    if (typeof fn !== 'function') {
      setError(t('editor.maskEditor.noChannel', locale));
      return;
    }
    const seq = ++seqRef.current;
    setBusy(true);
    setError(null);
    try {
      await fn({
        projectId,
        documentId,
        edit:
          stroke.tool === 'eraser'
            ? { change: 'erase', params: { strokes: [stroke] } }
            : { change: 'stroke', params: { strokes: [stroke], combine: 'merge' } },
        opts: undefined,
      });
      if (seqRef.current !== seq) return;
      setLastStroke(stroke); // للزر «تكرار آخر رسمة»
      setPoints([]); // تصفير اللوحة بعد النجاح حصراً — الفشل يبقي الرسمة
      setBoxStart(null);
      setBoxEnd(null);
      await loadStateAndPreview(projectId, documentId);
    } catch (e) {
      if (seqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      setBusy(false);
    }
  };

  // ── مدخلات لوحة الرسم — إحداثيات نسبية إلى مستطيل اللوحة مقربة لأعداد
  //    صحيحة (getBoundingClientRect؛ jsdom يعيد أصفاراً فتكون النسبية = client)
  const pointFromEvent = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const rect = padRef.current?.getBoundingClientRect();
    return { x: Math.round(e.clientX - (rect?.left ?? 0)), y: Math.round(e.clientY - (rect?.top ?? 0)) };
  };

  const startStroke = (e: { clientX: number; clientY: number }): void => {
    if (documentId === null || drawingRef.current) return; // لا مستند/بدء مزدوج
    drawingRef.current = true;
    const p = pointFromEvent(e);
    if (tool === 'rect') {
      setBoxStart(p);
      setBoxEnd(p); // سحب بلا حركة ⇒ صندوق 1×1 (الحد الأدنى w>0/h>0)
      setPoints([]);
    } else {
      setPoints([p]);
    }
  };

  const moveStroke = (e: { clientX: number; clientY: number }): void => {
    if (!drawingRef.current) return;
    const p = pointFromEvent(e);
    if (tool === 'rect') {
      setBoxEnd(p);
      return;
    }
    setPoints((prev) => {
      if (prev.length >= MAX_POINTS_PER_STROKE) return prev; // سقف P07
      const last = prev[prev.length - 1];
      if (last && last.x === p.x && last.y === p.y) return prev; // منع تكرار pointermove+mousemove المتطابقين
      return [...prev, p];
    });
  };

  const endStroke = (): void => {
    drawingRef.current = false;
  };

  /** تسمية الأداة — t() يقبل مفاتيح حرفية فقط فالخريطة صريحة (نمط kindLabel) */
  const toolLabel = (tl: PaintTool): string =>
    tl === 'brush'
      ? t('editor.maskEditor.tool.brush', locale)
      : tl === 'eraser'
        ? t('editor.maskEditor.tool.eraser', locale)
        : t('editor.maskEditor.tool.rect', locale);

  const currentStroke = buildStroke();
  const canApply = documentId !== null && !busy && !creating && currentStroke !== null;

  return (
    <div className="find-replace-panel" data-testid="mask-editor-panel">
      <div className="find-replace-row">
        <h4>{t('editor.maskEditor.title', locale)}</h4>
        <label>
          {t('editor.maskEditor.kind', locale)}{' '}
          <select
            data-testid="mask-kind-select"
            value={kind}
            onChange={(e) => setKind(e.target.value as MaskDocumentKind)}
          >
            {MASK_KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <button
          data-testid="mask-create"
          disabled={creating || projectId === null}
          onClick={() => void onCreate()}
        >
          {creating ? t('editor.maskEditor.creating', locale) : t('editor.maskEditor.create', locale)}
        </button>
        {onClose && (
          <button data-testid="mask-editor-close" onClick={onClose}>
            {t('common.close', locale)}
          </button>
        )}
      </div>

      {/* الحالة — سطر inline بأسلوب i18n (لا toast — نمط fr-error) */}
      {error !== null && (
        <div className="find-replace-result error" data-testid="mask-editor-error">
          {t('editor.maskEditor.error', locale)}: {error}
        </div>
      )}

      {documentId === null ? (
        <div className="find-replace-result" data-testid="mask-no-document">
          {t('editor.maskEditor.noDocument', locale)}
        </div>
      ) : (
        <>
          <div className="find-replace-row">
            <label>
              {t('editor.maskEditor.tool', locale)}{' '}
              <select
                data-testid="mask-tool-select"
                value={tool}
                onChange={(e) => setTool(e.target.value as PaintTool)}
              >
                {PAINT_TOOLS.map((tl) => (
                  <option key={tl} value={tl}>
                    {toolLabel(tl)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('editor.maskEditor.radius', locale)}{' '}
              <input
                data-testid="radius-input"
                type="number"
                min={1}
                max={500}
                step={1}
                value={radius}
                onChange={(e) => {
                  const n = clampRadius(e.target.value);
                  if (n !== null) setRadius(n);
                }}
              />
            </label>
          </div>

          {/* لوحة الرسم — 280×200؛ في التطبيق الفعلي تحمل الصورة خلفها */}
          <div
            ref={padRef}
            data-testid="mask-pad"
            style={{
              width: 280,
              height: 200,
              position: 'relative',
              border: '1px dashed var(--text-dim)',
              background: 'rgba(127,127,127,0.12)',
              touchAction: 'none',
              userSelect: 'none',
            }}
            onPointerDown={(e) => startStroke(e)}
            onPointerMove={(e) => moveStroke(e)}
            onPointerUp={endStroke}
            onPointerLeave={endStroke}
            onMouseDown={(e) => startStroke(e)}
            onMouseMove={(e) => moveStroke(e)}
            onMouseUp={endStroke}
          >
            <span
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-dim)',
                pointerEvents: 'none',
              }}
            >
              {t('editor.maskEditor.paintHere', locale)}
            </span>
          </div>

          <div className="find-replace-row">
            <button
              data-testid="apply-stroke"
              disabled={!canApply}
              onClick={() => {
                if (currentStroke !== null) void applyStroke(currentStroke);
              }}
            >
              {t('editor.maskEditor.apply', locale)}
            </button>
            <button
              data-testid="repeat-stroke"
              disabled={busy || documentId === null || lastStroke === null}
              onClick={() => {
                if (lastStroke !== null) void applyStroke(lastStroke);
              }}
            >
              {t('editor.maskEditor.applyLast', locale)}
            </button>
          </div>

          {/* المعاينة — PNG القناع بعد آخر إصدار + عدّ البكسلات المرسومة */}
          {preview !== null && (
            <div data-testid="mask-preview-section">
              <div className="find-replace-row">
                <h4>{t('editor.maskEditor.preview', locale)}</h4>
              </div>
              <img
                data-testid="mask-preview-img"
                alt={t('editor.maskEditor.preview', locale)}
                style={{ maxWidth: 280, imageRendering: 'pixelated' }}
                src={`data:image/png;base64,${preview.pngBase64}`}
              />
              <div className="find-replace-result" data-testid="mask-preview-stats">
                {preview.paintedPx ?? 0} {t('editor.maskEditor.paintedPx', locale)} · v{preview.version}
              </div>
            </div>
          )}

          {/* الإصدارات — من maskState كما أعادها المحرك (بلا فرز هنا) */}
          {docState !== null && (
            <div>
              <div className="find-replace-row">
                <h4>{t('editor.maskEditor.versions', locale)}</h4>
              </div>
              {docState.versions.map((v) => (
                <div key={v.id} className="find-replace-result" data-testid="mask-version-item">
                  v{v.version} — {v.author} —{' '}
                  {new Date(v.createdAt).toLocaleString(locale === 'ar' ? 'ar' : 'en')} — {v.paintedPx ?? 0} px
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
