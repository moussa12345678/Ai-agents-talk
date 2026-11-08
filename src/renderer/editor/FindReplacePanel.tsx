// ═══════════════════════════════════════════════════════════════════════════
// src/renderer/editor/FindReplacePanel.tsx — P18-R3 (D6 «واجهة find-replace»)
// ═══════════════════════════════════════════════════════════════════════════
// أول مستدعٍ للواجهة لقناتي text:find-replace وtext:batch-format (عيب
// NEW-15-B06-03): القناتان موجودتان ومطبقتان main-side منذ P23 (ipc.ts:53-54
// + preload.ts:44-45) لكن بلا مستدعٍ واحد في الواجهة. مكوّن مستقل بنمط
// FxPreviewLayer (P17 — المكوّن الشقيق بلا جراحة متجر): حالة محلية، المتجر
// للقراءة فقط (currentProject/currentPageId/locale عبر منتقيات نحيلة)،
// والجسر عبر windowShim بوجه Partial حارسي (نمط TextLayerEditable.tsx:310 —
// موك jsdom/شجرة بلا جسر قد تفتقد العضو فلا رمي).
//
// قرارات:
//   • الإلغاء المزدوج للطلبات المتأخرة: عدّاد seq (نمط chanSeqRef في
//     TextLayerEditable) + حارس busy — الرد المتأخر بعد فعل أحدث يُتجاهل.
//   • رقع batch-format: الحقول الفارغة لا تدخل الرقعة إطلاقاً (fontSize
//     يُحلَّل رقماً — غير الرقمي/الناقص يسقط)؛ الرقعة الفارغة تعطّل الزر.
//   • النتيجة سطر inline بأسلوب i18n (لا toast — لا قذف منبثق لكل ضغطة،
//     نمط fxError في PropertiesPanel.tsx:91)؛ النص المركَّب نصّي بلا معامِلات
//     تنسيق (آلية t() في الملف بحث خالص — لا نمط معامِلات قائم).
//   • قيم خيارات select (start/center/end/justify · rtl/ltr/auto) كلمات مفتاحية
//     تقنية للحمولة تُعرض خاماً — ليس نثراً يُترجم (الملصقات كلها i18n).
// ═══════════════════════════════════════════════════════════════════════════
import { useRef, useState } from 'react';
import { useStore } from '@renderer/state/store';
import { window as zenithWin } from '@renderer/windowShim';
import type { BatchFormatRequest, FindReplaceRequest, ZenithApi } from '@shared/contracts/ipc';
import { t } from '@shared/i18n/index';

export interface FindReplacePanelProps {
  /** إغلاق اللوحة — يستهلكه زر الإغلاق فقط (التبديل يملكه EditorWorkspace) */
  onClose?: () => void;
}

/** الوجه الحرسي — موك jsdom قد يفتقد العضوين (نمط TextLayerEditable.tsx:310) */
type TextOpsBridge = Partial<Pick<ZenithApi, 'textFindReplace' | 'textBatchFormat'>>;

/** حقل الهدف — عقد FindReplaceRequest.options.field حرفياً */
type FindField = FindReplaceRequest['options']['field'];

/** نتيجة الفعلين — تمييز بنيوي بـkind (نمط اتحادات العقود المشتركة) */
type OpResult =
  | { kind: 'find'; applied: number; matches: number; errors: string[] }
  | { kind: 'batch'; applied: number };

export function FindReplacePanel({ onClose }: FindReplacePanelProps) {
  // قراءة فقط — ثلاث منتقيات نحيلة (نمط FxPreviewLayer.tsx:82) بلا كتابة متجر
  const locale = useStore((s) => s.locale);
  const projectId = useStore((s) => s.currentProject?.id ?? null);
  const pageId = useStore((s) => s.currentPageId);

  // ── قسم find/replace ──
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [regex, setRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [field, setField] = useState<FindField>('arabic');

  // ── قسم batch-format — كلها اختيارية: الفارغ لا يدخل الرقعة ──
  const [fontSize, setFontSize] = useState('');
  const [fontFamily, setFontFamily] = useState('');
  const [align, setAlign] = useState('');
  const [direction, setDirection] = useState('');

  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<OpResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(0); // إبطال الردود المتجاوزة (سباق الفعلين)

  const ready = projectId !== null && pageId !== null;
  const canFind = !busy && ready && find.trim() !== '';

  /** الرقعة تُبنى من الحقول غير الفارغة فقط ( '' ⇔ لم يدخل ) */
  const patch: Record<string, unknown> = {};
  if (fontSize.trim() !== '' && Number.isFinite(Number(fontSize))) patch.fontSize = Number(fontSize);
  if (fontFamily.trim() !== '') patch.fontFamily = fontFamily.trim();
  if (align !== '') patch.align = align;
  if (direction !== '') patch.direction = direction;
  const canBatch = !busy && ready && Object.keys(patch).length > 0;

  const runFind = async () => {
    if (!canFind) return;
    const fn = (zenithWin.zenith as TextOpsBridge | undefined)?.textFindReplace;
    if (typeof fn !== 'function') {
      setError(t('editor.findReplace.noChannel', locale));
      return;
    }
    const seq = ++seqRef.current;
    setBusy(true);
    setError(null);
    setResult(null);
    const req: FindReplaceRequest = {
      projectId: projectId!,
      pageId: pageId!,
      find,
      replace,
      options: { regex, caseSensitive, wholeWord, field },
    };
    try {
      const res = await fn(req);
      if (seqRef.current !== seq) return; // رد متجاوز — فعل أحدث يملك الحالة
      setResult({ kind: 'find', applied: res.applied, matches: res.matches, errors: res.errors });
    } catch (e) {
      if (seqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      if (seqRef.current === seq) setBusy(false);
    }
  };

  const runBatch = async () => {
    if (!canBatch) return;
    const fn = (zenithWin.zenith as TextOpsBridge | undefined)?.textBatchFormat;
    if (typeof fn !== 'function') {
      setError(t('editor.findReplace.noChannel', locale));
      return;
    }
    const seq = ++seqRef.current;
    setBusy(true);
    setError(null);
    setResult(null);
    const req: BatchFormatRequest = { projectId: projectId!, pageId: pageId!, patch };
    try {
      const res = await fn(req);
      if (seqRef.current !== seq) return; // رد متجاوز — فعل أحدث يملك الحالة
      setResult({ kind: 'batch', applied: res.applied });
    } catch (e) {
      if (seqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      if (seqRef.current === seq) setBusy(false);
    }
  };

  return (
    <div className="find-replace-panel" data-testid="find-replace-panel">
      <div className="find-replace-row">
        <h4>{t('editor.findReplace.title', locale)}</h4>
        {onClose && (
          <button data-testid="find-replace-close" onClick={onClose}>
            {t('common.close', locale)}
          </button>
        )}
      </div>

      {/* ── قسم find/replace ── */}
      <div className="find-replace-row">
        <label htmlFor="fr-find">{t('editor.findReplace.find', locale)}</label>
        <input id="fr-find" data-testid="fr-find" value={find} onChange={(e) => setFind(e.target.value)} />
        <label htmlFor="fr-replace">{t('editor.findReplace.replace', locale)}</label>
        <input id="fr-replace" data-testid="fr-replace" value={replace} onChange={(e) => setReplace(e.target.value)} />
      </div>
      <div className="find-replace-row">
        <label>
          <input type="checkbox" data-testid="fr-regex" checked={regex} onChange={(e) => setRegex(e.target.checked)} />
          {t('editor.findReplace.regex', locale)}
        </label>
        <label>
          <input type="checkbox" data-testid="fr-case" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
          {t('editor.findReplace.caseSensitive', locale)}
        </label>
        <label>
          <input type="checkbox" data-testid="fr-word" checked={wholeWord} onChange={(e) => setWholeWord(e.target.checked)} />
          {t('editor.findReplace.wholeWord', locale)}
        </label>
        <label htmlFor="fr-field">{t('editor.findReplace.field', locale)}</label>
        <select id="fr-field" data-testid="fr-field" value={field} onChange={(e) => setField(e.target.value as FindField)}>
          <option value="arabic">{t('editor.findReplace.fieldArabic', locale)}</option>
          <option value="source">{t('editor.findReplace.fieldSource', locale)}</option>
          <option value="both">{t('editor.findReplace.fieldBoth', locale)}</option>
        </select>
        <button className="primary" data-testid="fr-apply" disabled={!canFind} onClick={() => void runFind()}>
          {t('editor.findReplace.apply', locale)}
        </button>
      </div>

      {/* ── قسم batch-format ── */}
      <h4>{t('editor.findReplace.batchTitle', locale)}</h4>
      <div className="find-replace-row">
        <label htmlFor="fr-size">{t('editor.findReplace.fontSize', locale)}</label>
        <input id="fr-size" data-testid="fr-size" type="number" value={fontSize} onChange={(e) => setFontSize(e.target.value)} />
        <label htmlFor="fr-family">{t('editor.findReplace.fontFamily', locale)}</label>
        <input id="fr-family" data-testid="fr-family" value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} />
        <label htmlFor="fr-align">{t('editor.findReplace.align', locale)}</label>
        <select id="fr-align" data-testid="fr-align" value={align} onChange={(e) => setAlign(e.target.value)}>
          <option value="">—</option>
          <option value="start">start</option>
          <option value="center">center</option>
          <option value="end">end</option>
          <option value="justify">justify</option>
        </select>
        <label htmlFor="fr-dir">{t('editor.findReplace.direction', locale)}</label>
        <select id="fr-dir" data-testid="fr-dir" value={direction} onChange={(e) => setDirection(e.target.value)}>
          <option value="">—</option>
          <option value="rtl">rtl</option>
          <option value="ltr">ltr</option>
          <option value="auto">auto</option>
        </select>
        <button data-testid="fr-apply-batch" disabled={!canBatch} onClick={() => void runBatch()}>
          {t('editor.findReplace.applyBatch', locale)}
        </button>
      </div>

      {/* ── النتيجة/الخطأ — سطر inline بأسلوب i18n (لا toast) ── */}
      {result?.kind === 'find' && (
        <div className="find-replace-result" data-testid="fr-result">
          {t('editor.findReplace.result', locale)}: {result.applied} / {result.matches}
          {result.errors.length > 0 && (
            <div className="find-replace-result error" data-testid="fr-errors">
              {t('editor.findReplace.errors', locale)}: {result.errors.join(' · ')}
            </div>
          )}
        </div>
      )}
      {result?.kind === 'batch' && (
        <div className="find-replace-result" data-testid="fr-batch-result">
          {t('editor.findReplace.batchResult', locale)}: {result.applied}
        </div>
      )}
      {error !== null && (
        <div className="find-replace-result error" data-testid="fr-error">
          {error}
        </div>
      )}
    </div>
  );
}
