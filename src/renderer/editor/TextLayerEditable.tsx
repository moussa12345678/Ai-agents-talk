// ═══════════════════════════════════════════════════════════════════════════
// P16-E04 (FR-T4-013) — TextLayerEditable: سطح التحرير داخل الكانفس
// ═══════════════════════════════════════════════════════════════════════════
// **الأصل**: هبوط hatchery/D07/TextLayerEditable.tsx (المُبرهنة 14/14 — P16-D07.md)
// مع تصحيح التبعيات للشجرة الرسمية:
//  • useStore من '@renderer/state/store' (المتجر الرسمي بلقطات C04§3/C05§2-أ —
//    لا store.hatchery ولا commandStack.hatchery في الشجرة).
//  • عمليات المؤشر من '@shared/editor/caretModel' (هبوط P16-E04 من hatchery/D01 —
//    **من D01 لا من D07**: نسخة D07 كانت نموذجاً مصغّراً للحاضنة).
//  • hitTest/caretRectAt من '@shared/editor/hitTest' (هبوط من hatchery/D02).
//  • collapseTo/extendTo/extendByNav/updateFromDrag/selectionRects من
//    '@shared/editor/selection' (هبوط من hatchery/D03).
//  • النموذج المصغّر D07 (buildCaretMap المصغّرة) استُبدل هنا بـ«تخطيط مسودة»
//    تركيبي (buildDraftLayout أدناه) يُطعم النموذج الرسمي: نفس هندسة الحاضنة
//    (charW=8/وحدة · نفس تقسيم runs) — والخوارزميات (وقفات/مراسٍ/مشي ENTRY-EXIT/
//    hit-test منتصف العنقود/مقاطع التحديد) كلها من D01/D02/D03 حرفياً. عند
//    الجراحة المركزية يحل محله تخطيط قناة text:layout (عقد C06) — قاعدة C05 §7-أ:
//    «المؤشر من خريطة المحرك» (لا اشتقاق محلي لمواضع المؤشر في الإنتاج).
//
// **العقود المستهلكة** (C05 §0):
//  • C04 (فرق S3R في المتجر/النواة): كل كتابة عبر updateTextBlock الواحد →
//    applyCmd('text:update') → دمج الجريان؛ الفواصل: selectLayer/blur/Escape/
//    undo/closeEditRun (B03 §5-4).
//  • C6 ضد C7 (B02-§3/§4): textarea **غير متحككة** (defaultValue لا value) —
//    المسودة draft محلية؛ أثناء isComposing لا نداء store إطلاقاً؛ الدفعة
//    الواحدة عند compositionend. ممنوع ضبط .value برمجياً تحت تركيب حية (C3).
//  • undo ملكية المتجر (C04 §5): onBeforeInput (مستمع أصلي — يعمل حتمياً في
//    jsdom) يقتل inputType=historyUndo/Redo؛ واختصار Ctrl+Z على السطح:
//    preventDefault + stopPropagation (لا يصل لمعالج النافذة) ثم المتجر.
//  • المؤشر/التحديد تراكب pointer-events:none داخل الطبقة (A05-§6) — المواضع
//    من caretRectAt/selectionRects (D02/D03) ×zoom عند الرسم (C05 §4).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@renderer/state/store';
import { moveVisual, homeEnd } from '@shared/editor/caretModel';
import type { CaretOptions } from '@shared/editor/caretModel';
import { hitTest, caretRectAt } from '@shared/editor/hitTest';
import type { CaretRect, HitBoxOrigin } from '@shared/editor/hitTest';
import {
  collapseTo,
  extendTo,
  extendByNav,
  updateFromDrag,
  selectionRects as selectionRectsOf,
  logicalRange,
  isCollapsed,
} from '@shared/editor/selection';
import type { TextSelection, HitResult, SelectionRect } from '@shared/editor/selection';
import type { LayoutOutcome, LineLayout, PositionedGlyph, TextLayoutResult } from '@shared/typesetting/model';
import { graphemeBoundaries } from '@shared/domain/unicode';
// P16-CP1 (F06-3): حد طول القناة (TEXT_TOO_LONG عند طلب التخطيط) — حارس السطح
import { TEXT_MAX_LENGTH } from '@shared/domain/validation';
// نفس وحدات المستودع القائمة (عقد A05-§2 — هوية المعاينة بالبت):
import { previewFontStack } from '@shared/typesetting/previewFontStack';
import { effectsCss } from '@shared/typesetting/effectsCss';
import { applyDigitPolicy, type DigitPolicy } from '@shared/domain/digits';
import { t } from '@shared/i18n/index';
import type { TextBlock, Layer, TextStyle } from '@shared/domain/types';
import type { TextEffectStack } from '@shared/editor/ballon';

/** تقاطعات موضعية (نمط EditorWorkspace.tsx:22-25 — بلا مسّ domain/types.ts) */
type TextStyleWithEffects = TextStyle & { effects?: TextEffectStack };
type TextStyleWithMixed = TextStyle & { fallbacks?: string[]; digitPolicy?: unknown };

/** P14-E05 (NEW-03-04 — نسخة حرفية من EditorWorkspace.tsx:32-46): محاذاة منطقية →
 *  فيزيائية محتَّمة — قيم قابلة للتثبيت في jsdom */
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

// ── تخطيط المسودة التركيبي (jsdom-safe — مؤقت حتى قناة text:layout) ──────────
// هندسة مطابقة لحاضنة D07 (charW=8 لكل وحدة UTF-16 — «أنكورات خطية» عقد C05-§8
// للموك) لكن فوق بنية LineLayout الحقيقية: عنقود جرافيم واحد = غليف واحد
// (absCluster = بداية العنقود · advance = وحداته×8) · المقاطع بصرية متصاعدة
// L→R بسلسلة قلم متصلة — تُرضي ثوابرات D01 (I1..I5) بالبناء فتعمل خوارزمياته
// (deriveStops/visualAnchorGroups/moveVisual/homeEnd) وD02 (hitTest منتصف
// العنقود) وD03 (selectionRects بمقاطع runs) كما في براهينها الحرفية.

/** عرض تحليلي لكل وحدة UTF-16 (نموذج الحاضنة D07 — يُستبدل بأقلام المحرك) */
const CHAR_W = 8;

/** تصنيف قوي مصغّر (حرفي من hatchery/D07/caretModel.ts:70-83): عربي→R ·
 *  لاتيني→L · البقية محايد N — يعيد إنتاج runs الـcorpus المقيسة (T1-19..23). */
function charDir(ch: string): 'R' | 'L' | 'N' {
  const c = ch.codePointAt(0)!;
  if (
    (c >= 0x0600 && c <= 0x06ff) || // العربية + الأرقام العربية-الهندية (AN)
    (c >= 0x0750 && c <= 0x077f) ||
    (c >= 0x08a0 && c <= 0x08ff) ||
    (c >= 0xfb50 && c <= 0xfdff) ||
    (c >= 0xfe70 && c <= 0xfeff)
  ) {
    return 'R';
  }
  if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a)) return 'L';
  return 'N';
}

/** تقسيم runs منطقية بقرار المحايد N1/N2 (حرفي من hatchery/D07/caretModel.ts:86-124:
 *  بين قويين متحدين → اتجاههما؛ وإلا → أساس الفقرة). عند الجراحة المركزية
 *  يحل محله bidi المحرك الحقيقي — هذا التقسيم يجدد هندسة الحاضنة المُبرهنة فقط. */
function splitRuns(text: string, baseDir: 'rtl' | 'ltr'): Array<{ start: number; end: number; dir: 'rtl' | 'ltr' }> {
  const n = text.length;
  if (n === 0) return [];
  const cls: ('R' | 'L' | 'N')[] = [];
  for (const ch of text) cls.push(charDir(ch));
  const resolved: ('R' | 'L')[] = new Array(n);
  let i = 0;
  while (i < n) {
    if (cls[i] !== 'N') {
      resolved[i] = cls[i] as 'R' | 'L';
      i++;
      continue;
    }
    let j = i;
    while (j < n && cls[j] === 'N') j++;
    const prev = i > 0 ? resolved[i - 1] : null;
    let next: 'R' | 'L' | null = null;
    for (let k = j; k < n; k++) {
      if (cls[k] !== 'N') {
        next = cls[k] as 'R' | 'L';
        break;
      }
    }
    const dir: 'R' | 'L' = prev !== null && next !== null && prev === next ? prev : baseDir === 'rtl' ? 'R' : 'L';
    for (let k = i; k < j; k++) resolved[k] = dir;
    i = j;
  }
  const runs: Array<{ start: number; end: number; dir: 'rtl' | 'ltr' }> = [];
  let s = 0;
  for (let k = 1; k <= n; k++) {
    if (k === n || resolved[k] !== resolved[s]) {
      runs.push({ start: s, end: k, dir: resolved[s] === 'R' ? 'rtl' : 'ltr' });
      s = k;
    }
  }
  return runs;
}

/** حزمة تخطيط المسودة: outcome (لقوة D02) + res (لقوة D03) + خيارات المراسي */
interface DraftLayout {
  outcome: LayoutOutcome;
  res: TextLayoutResult;
  caretOpts: CaretOptions;
  boxOrigin: HitBoxOrigin;
  baselineY: number;
}

/** بناء تخطيط المسودة (سطر واحد — الحاضنة أحادية السطر الموثّقة):
 *  غليف لكل عنقود جرافيم (graphemeBoundaries — B04-§3: Intl.Segmenter ≡ HB)،
 *  المرآة البصرية للـruns عند rtl (مرآة UAX#9 L2 — B01-§3)، وسلسلة القلم من
 *  segments[0].x=0 — تُرضي ثوابط I1..I5 بالبناء (اختبار jsdom يثبت الأرقام). */
function buildDraftLayout(
  text: string,
  o: { baseDir: 'rtl' | 'ltr'; fontSize: number; lineHeight: number },
): DraftLayout {
  const lineHeightPx = o.fontSize * o.lineHeight;
  const runs = splitRuns(text, o.baseDir);
  const visRuns = o.baseDir === 'rtl' ? [...runs].reverse() : [...runs];
  const bounds = graphemeBoundaries(text); // [0, g1, …, len]
  const clusters: Array<{ start: number; end: number }> = [];
  for (let i = 0; i + 1 < bounds.length; i++) clusters.push({ start: bounds[i]!, end: bounds[i + 1]! });
  // كل عنقود يتبع run وحدته الأولى (يمنع شرخ عنقود عبر مقاطع — الدفاع أسفل)
  const runOfUnit: number[] = new Array(text.length).fill(-1);
  runs.forEach((r, ri) => {
    for (let u = r.start; u < r.end; u++) runOfUnit[u] = ri;
  });
  const clustersByRun: number[][] = runs.map(() => []);
  clusters.forEach((c, ci) => {
    const ri = runOfUnit[c.start]!;
    if (ri >= 0) clustersByRun[ri]!.push(ci);
  });
  const glyphs: PositionedGlyph[] = [];
  const segments: LineLayout['segments'] = [];
  let pen = 0;
  for (const vr of visRuns) {
    const ri = runs.indexOf(vr);
    const cis = ri >= 0 ? clustersByRun[ri]! : [];
    if (cis.length === 0) continue; // run بلا غليفات (شرخ نظري) — بلا مقطع
    const ordered = vr.dir === 'rtl' ? [...cis].reverse() : cis;
    const segX = pen;
    for (const ci of ordered) {
      const c = clusters[ci]!;
      const adv = (c.end - c.start) * CHAR_W;
      glyphs.push({ x: pen, y: 0, gid: 1, absCluster: c.start, advance: adv });
      pen += adv;
    }
    segments.push({ text: text.slice(vr.start, vr.end), x: segX, width: pen - segX, dir: vr.dir });
  }
  const line: LineLayout = {
    glyphs,
    segments,
    width: pen,
    baselineY: lineHeightPx,
    fontSize: o.fontSize,
    text,
    logicalStart: 0,
  };
  const res: TextLayoutResult = { lines: [line], fontSize: o.fontSize, overflow: false, heightPx: lineHeightPx };
  return {
    outcome: { ...res, kind: 'ok' },
    res,
    caretOpts: { stripOrigin: { writingEdgeX: o.baseDir === 'rtl' ? pen : 0 } },
    boxOrigin: { direction: o.baseDir, align: 'start', stripLeft: 0, stripRight: pen },
    baselineY: lineHeightPx,
  };
}

const ACCENT = 'var(--accent, #e0a83c)'; // لون صريح (A05-§6-4: لا وراثة قد تُبتلع)
const nativeSetValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;

interface Props {
  block: TextBlock;
  layer: Layer;
  zoom: number;
  locale: 'ar' | 'en';
}

export function TextLayerEditable({ block, layer, zoom, locale }: Props) {
  const s = useStore();
  const editing = s.editingTextBlockId === block.id;
  const selected = s.selectedLayerId === block.layerId;

  // ── الحالة المحلية (C05 §2-ب): عرض لحظي — لا يلوّث المتجر ──
  const [draft, setDraft] = useState(block.text); // مزروع من b.text عند التفعيل فقط
  const [sel, setSel] = useState<TextSelection>(() => collapseTo(block.id, 0));
  const [preedit, setPreedit] = useState<{ start: number; length: number } | null>(null);
  const composingRef = useRef(false); // حارس C6 (مصدر الحقيقة أثناء التركيب)
  const sessionRef = useRef(false);
  const lastPushedRef = useRef(block.text); // حارس التكافؤ: آخر نص دُفع للمتجر
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const initialDraftRef = useRef(block.text); // defaultValue ثابت طوال التركيب (حارس C7)
  const activationPendingRef = useRef<{ offset: number; affinity: 'upstream' | 'downstream' } | null>(null);
  const selRef = useRef(sel);
  selRef.current = sel;

  const styleFx: TextStyleWithEffects = block.style;
  const styleMix: TextStyleWithMixed = block.style;
  const lineHeightNum = typeof block.style.lineHeight === 'number' ? block.style.lineHeight : 1.6;

  // الخريطة (تخطيط المسودة — مؤقت حتى قناة text:layout عند الجراحة المركزية؛
  // الحركة تستهلك الحزم مباشرة — C05 §7-أ):
  const lay: DraftLayout | null = useMemo(
    () =>
      editing
        ? buildDraftLayout(draft, {
            baseDir: block.style.direction,
            fontSize: block.style.fontSize,
            lineHeight: lineHeightNum,
          })
        : null,
    [editing, draft, block.style.direction, block.style.fontSize, lineHeightNum],
  );
  const layRef = useRef<DraftLayout | null>(null);
  layRef.current = lay;

  const displayText = editing
    ? draft // المسودة تشمل preedit حياً (§6-1) — عرض واحد ومصدر واحد
    : applyDigitPolicy(block.text, (styleMix as { digitPolicy?: DigitPolicy }).digitPolicy ?? 'preserve') ||
      t('editor.textPlaceholder', locale);

  // ── أدوات الحالة ──
  const setSelBoth = (next: TextSelection) => {
    selRef.current = next;
    setSel(next);
  };

  /** إعادة زرع المسودة من نص المتجر (تفعيل/undo خارجي/Escape) — ضبط .value مشروع
   *  هنا (ليس تركيباً حياً — B02-§4 C3) مع clamp الإزاحة (C05 §1-ج) */
  const replantFrom = (text: string) => {
    const ta = taRef.current;
    if (ta) {
      nativeSetValue?.call(ta, text);
      const off = Math.min(selRef.current.extent.offset, text.length);
      ta.setSelectionRange(off, off);
      setSelBoth(collapseTo(block.id, off, selRef.current.extent.affinity));
    }
    setDraft(text);
    lastPushedRef.current = text;
  };

  // ── التفعيل: dblclick فوق الكتلة القائمة (C05 §2-ج-1 — إغلاق فجوة A05-§4/§10) ──
  const localLayoutX = (clientX: number): number => {
    // قيد jsdom الموثق (A05-§5): getBoundingClientRect أصفار — المسار الاحتياطي
    // bbox×zoom مطابق رياضياً (clientX بفضاء page-canvas كما مسبار A05-§7).
    // (bbox?. — طبقات بلا bbox محروسة أدناه: المكون لا يُركّب أصلاً)
    // P16-CP1 (F04-4 · P2): zoom يُقرأ لحظة الحدث من المتجر لا من رندر التسجيل —
    // مستمع window mousemove (useEffect [editing]) كان يحبس zoom القديم في closure
    // ⇒ تحديد فاسد [2,23) بدل [16,23) مقيسة بعد setZoom وسط الجلسة (عقد ح13).
    const z = useStore.getState().zoom;
    const el: HTMLElement | null = taRef.current ?? layerRef.current;
    let left = 0;
    if (el) {
      const rect = el.getBoundingClientRect();
      left = rect.width !== 0 ? rect.left : (layer.bbox?.x ?? 0) * z;
    }
    return (clientX - left) / z;
  };

  const onLayerDblClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (useStore.getState().editingTextBlockId === block.id) return; // الجلسة نفسها مفتوحة (dblclick داخلها = تحديد كلمة المتصفح)
    e.stopPropagation(); // يمنع وصوله لمعالج الإنشاء page-canvas (EditorWorkspace.tsx:167-172) — فجوة التفورق A05-§7
    const st = useStore.getState();
    st.selectLayer(block.layerId); // كما mousedown القائم — فاصل جريان C04-S6
    st.beginTextEdit(block.id); // يختم جريان أي كتلة أخرى عند التبديل (closeRun للأولى)
    const text = st.textBlocks.find((b) => b.id === block.id)?.text ?? block.text;
    initialDraftRef.current = text;
    lastPushedRef.current = text;
    setDraft(text);
    sessionRef.current = true;
    // sel من hitTest نقطة dblclick (D02 — منتصف العنقود) أو نهاية النص عند التعذّر
    const lay0 = buildDraftLayout(text, {
      baseDir: block.style.direction,
      fontSize: block.style.fontSize,
      lineHeight: lineHeightNum,
    });
    const hit = hitTest(lay0.outcome, localLayoutX(e.clientX), lay0.baselineY);
    activationPendingRef.current = { offset: hit.offset, affinity: hit.affinity };
  };

  const onLayerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (editing) return; // أثناء الجلسة المؤشر فوق textarea (inset:0) — لا مسار للطبقة
    e.stopPropagation();
    s.selectLayer(block.layerId); // سلوك اليوم (EditorWorkspace.tsx:222-225) + فاصل C04-S6
  };

  // ── التركيز + زرع التحديد الابتدائي بعد التركيب (C05 §2-ج-1) ──
  useEffect(() => {
    if (!editing) return;
    const ta = taRef.current;
    if (!ta) return;
    ta.focus();
    const p = activationPendingRef.current;
    if (p) {
      activationPendingRef.current = null;
      ta.setSelectionRange(p.offset, p.offset);
      setSelBoth(collapseTo(block.id, p.offset, p.affinity));
    }
  }, [editing]);

  // clamp التحديد بعد تغيّر التخطيط (نص/اتجاه — C05 §5: الترتيب البصري ينقلب؛
  // النموذج الرسمي يحل المراسي من الإزاحة+affinity كل مرة فلا فهرس بصري يُشتق)
  useEffect(() => {
    if (!editing || !lay) return;
    const len = draft.length;
    const off = selRef.current.extent.offset;
    if (off > len) {
      const ta = taRef.current;
      if (ta) ta.setSelectionRange(len, len);
      setSelBoth(collapseTo(block.id, len, selRef.current.extent.affinity));
    }
  }, [lay]);

  // ── مستمعان أصليان: beforeinput (قتل تراجع المتصفح — C04 §5-2) وselect ──
  // (jsdom: onSelect الاصطناعي لا يُطلق لمستمع React الموكّل — مستمع أصلي حتمي)
  useEffect(() => {
    if (!editing) return;
    const ta = taRef.current;
    if (!ta) return;
    const onBeforeInput = (ev: Event) => {
      const ie = ev as InputEvent;
      if (composingRef.current || ie.isComposing === true) return; // الحارس C6: تجاهل
      // P16-C04 (§5 · قتل مسار التراجع الأصلي عند المنبع — قائمة السياق/الإيماءات):
      if (ie.inputType === 'historyUndo' || ie.inputType === 'historyRedo') ev.preventDefault();
    };
    const onSelect = () => {
      // إشعار تحديد المستخدم (زرع المستوى الأعلى يزامن يدوياً — ح6): مدى منطقي
      setSelBoth({
        blockId: block.id,
        anchor: { offset: ta.selectionStart, affinity: 'downstream' },
        extent: { offset: ta.selectionEnd, affinity: 'downstream' },
      });
    };
    ta.addEventListener('beforeinput', onBeforeInput);
    ta.addEventListener('select', onSelect);
    return () => {
      ta.removeEventListener('beforeinput', onBeforeInput);
      ta.removeEventListener('select', onSelect);
    };
  }, [editing]);

  // ── اشتراك نص المتجر: تغيّر خارجي (undo/redo/وكيل) ⇒ إعادة زرع المسودة ──
  // (يمنع انفصال المسودة عن متجر رُجّع تحت قدميها — غاية C05 §2-ج، من دون
  //  إبطال الجلسة: مسار §1-ج/ح12 المعتمد — انظر التوثيق أعلى store.ts)
  const storeText = block.text;
  const prevStoreTextRef = useRef(storeText);
  useEffect(() => {
    if (!editing) {
      prevStoreTextRef.current = storeText;
      return;
    }
    if (storeText === prevStoreTextRef.current) return;
    prevStoreTextRef.current = storeText;
    if (composingRef.current) return; // B02-§4 C3: تُؤجَّل لما بعد التركيب
    if (storeText === lastPushedRef.current) return; // تغييرنا نحن (updateTextBlock)
    replantFrom(storeText);
  }, [storeText, editing]);

  /** P16-CP1 (F06-3 · P2): نقطة الالتزام الموحدة — حارس الطول (رفض معلََن
   *  بtoast مخنوق، لا دخولاً صامتاً فوق حد القناة 10000 — كان يُكتشف فقط عند
   *  طلب التخطيط لاحقاً) + حارس التكافؤ (القيمة المرجودة لا تدفع). */
  const lenWarnRef = useRef(0);
  const commitText = (v: string, label?: string): boolean => {
    if (v.length > TEXT_MAX_LENGTH) {
      const st = useStore.getState();
      if (Date.now() - lenWarnRef.current > 5000) {
        lenWarnRef.current = Date.now();
        st.toast('error', t('editor.textTooLong', locale));
      }
      return false; // رفض مصنَّف معلََن — المتجر يبقى عند آخر قيمة صالحة
    }
    if (v === lastPushedRef.current) return false;
    lastPushedRef.current = v;
    useStore.getState().updateTextBlock(block.id, { text: v }, label);
    return true;
  };

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value;
    setDraft(v); // المسودة تشمل preedit تلقائياً أثناء التركيب (§6-1)
    if (composingRef.current || (e.nativeEvent as InputEvent).isComposing === true) return; // الحارس C6
    commitText(v); // المسار الواحد (§3) — بحارسي الطول والتكافؤ (P16-CP1 · F06-3)
  };

  // ── التركيب (IME) — الحارس C6: مسودة محلية + دفعة واحدة عند compositionend ──
  const onCompositionStart = (e: React.CompositionEvent<HTMLTextAreaElement>) => {
    composingRef.current = true;
    setPreedit({ start: e.currentTarget.selectionStart ?? 0, length: 0 });
  };
  const onCompositionUpdate = (e: React.CompositionEvent<HTMLTextAreaElement>) => {
    setPreedit((p) => (p ? { ...p, length: (e.data ?? '').length } : p));
    const v = taRef.current?.value ?? draft;
    setDraft(v); // العرض يتقدم حول عنقود التركيب بلا رسم نص يدوي (§6-1)
  };
  const onCompositionEnd = (_e: React.CompositionEvent<HTMLTextAreaElement>) => {
    composingRef.current = false;
    setPreedit(null);
    const ta = taRef.current;
    const v = ta?.value ?? '';
    setDraft(v);
    // الدفعة الواحدة لجلسة التركيب كاملة (B02-C6: 1/1/1/1) — تنضم للجريان المفتوح
    // (C04 §1: التكديس لا يختم). إلغاء التركيب ⇒ v = آخر مدفوع ⇒ لا دفعة (لا أشباح).
    commitText(v, 'إدخال نص');
    // P16-CP1 (F06-1 · P2): مزامنة sel من textarea بعد الالتزام — مؤشر التراكب كان
    // يقفز رجوعاً (48→88px مقيسة) لأن sel بقي عند إزاحة ما قبل الجلسة
    // (تسلسل Chromium B02-C1 لا يطلق أحداث select خلال التركيب).
    setSelBoth(collapseTo(block.id, ta?.selectionStart ?? v.length, 'downstream'));
  };

  // ── الإغلاق (كل مسار يستدعي closeRun — فاصل الدمج B03-§5-4) ──
  const closeSession = () => {
    sessionRef.current = false;
    const st = useStore.getState();
    st.endTextEdit(); // حالة عرض فقط — textarea يُفكّك والعرض يعود لنص المتجر
    st.closeEditRun(); // ختم الجريان + تدفق المعلّق (C04 S7)
  };

  /** Escape: إلغاء الجلسة — المسودة غير-المدفوعة تُرمى محلياً، لا نداء store،
   *  صفر أوامر أشباح (C05 §3 + B02-§3) */
  const cancelSession = () => {
    sessionRef.current = false;
    setPreedit(null);
    composingRef.current = false;
    const st = useStore.getState();
    st.endTextEdit();
    st.closeEditRun();
  };

  const onBlur = (_e: React.FocusEvent<HTMLTextAreaElement>) => {
    if (!sessionRef.current) return;
    if (useStore.getState().editingTextBlockId !== block.id) return; // انتقلت/أُغلقت من مسار آخر
    // flush المعلّق: المتصفح يطلق compositionend ضمنياً قبل blur (B02-§1) — دفاعي:
    // P16-CP1 (F04-1 · P2): الدفع غير مشروط بالتركيب — input متأخر بisComposing=true
    // بعد الختام كان يُرمى صامتاً هنا (إعادة التفعيل تزرع من المتجر ⇕ ضياع نهائي)؛
    // حارسا التكافؤ/الطول في commitText يمنعان الأوامر الفارغة/الفجة أصلاً.
    composingRef.current = false;
    setPreedit(null);
    const ta = taRef.current;
    const v = ta?.value ?? '';
    commitText(v, 'إدخال نص');
    // P16-CP1 (F06-1): مزامنة sel في مسار الدفع الدفاعي كذلك (قناة التعافي الموثقة)
    setSelBoth(collapseTo(block.id, ta?.selectionStart ?? v.length, 'downstream'));
    closeSession();
  };

  // ── الحركة (B01: بصرياً بعنقود — عبر caretModel D01 لا سلوك textarea) ──
  /** تطبيق مرساة حركة (أو تمديد التحديد) على textarea + الحالة — واجهة موحدة */
  const applyAnchor = (off: number, aff: 'upstream' | 'downstream', extend: boolean) => {
    const ta = taRef.current;
    if (!ta) return;
    if (extend) {
      // shift+حركة: تمديد التحديد (D03 extendTo — anchor يثبت)
      const next = extendTo(selRef.current, { blockId: block.id, offset: off, affinity: aff });
      setSelBoth(next);
      const { start, end } = logicalRange(next);
      ta.setSelectionRange(start, end);
    } else {
      setSelBoth(collapseTo(block.id, off, aff));
      ta.setSelectionRange(off, off);
    }
  };

  /** حذف مدى (التحديد أو العنقود المجاور — جرافيماً واحداً: B04) بنداء واحد */
  const doDelete = (dir: -1 | 1) => {
    const ta = taRef.current;
    const l = layRef.current;
    if (!ta || !l) return;
    const v = ta.value;
    const cur = selRef.current.extent;
    let a = Math.min(selRef.current.anchor.offset, cur.offset);
    let b = Math.max(selRef.current.anchor.offset, cur.offset);
    if (isCollapsed(selRef.current)) {
      // العنقود المجاور بصرياً (D01 moveVisual — ENTRY/EXIT) جرافيماً واحداً
      const adj = moveVisual(l.outcome, cur.offset, dir === -1 ? 'left' : 'right', cur.affinity, l.caretOpts);
      if (!adj || adj.offset === cur.offset) return; // حدّ المستند — تثبيت
      a = Math.min(cur.offset, adj.offset);
      b = Math.max(cur.offset, adj.offset);
    }
    if (b <= a) return;
    const nv = v.slice(0, a) + v.slice(b);
    nativeSetValue?.call(ta, nv); // مشروع هنا — ليس تركيباً حياً (C05 §2-د)
    ta.setSelectionRange(a, a);
    setSelBoth(collapseTo(block.id, a));
    setDraft(nv);
    commitText(nv); // نداء واحد للمدى (P16-CP1 · F06-3)
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const composing = composingRef.current || (e.nativeEvent as { isComposing?: boolean }).isComposing === true;
    const key = e.key;
    const ctrl = e.ctrlKey || e.metaKey;
    const handled =
      (ctrl && (key.toLowerCase() === 'z' || key.toLowerCase() === 'y')) ||
      key === 'Escape' ||
      key === 'ArrowLeft' ||
      key === 'ArrowRight' ||
      key === 'ArrowUp' ||
      key === 'ArrowDown' ||
      key === 'Home' ||
      key === 'End' ||
      key === 'Backspace' ||
      key === 'Delete';
    if (composing) {
      // مصاص صامت (C05 §2-د): IME يملك لوحة المفاتيح أثناء التركيب —
      // لا undo ولا أسهم من عندنا. Ctrl+Z/Y يُمنعان (native undo يفسد الجلسة —
      // B02 C3/C8) ويُوقفان عن بلوغ معالج النافذة؛ البقية تمر للمتصفح/IME.
      if (ctrl && (key.toLowerCase() === 'z' || key.toLowerCase() === 'y')) {
        e.preventDefault();
        e.stopPropagation();
      } else if (handled && key !== 'Escape') {
        e.stopPropagation();
      }
      return;
    }
    // الملكية: المتجر يملك التراجع (C04 §5) — الاختصار يوجَّه هنا قبل حارس
    // الكتابة في النافذة (بقرار معلَن) ولا يصل إليها (stopPropagation):
    if (ctrl && key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      const st = useStore.getState();
      st.closeEditRun(); // undo يختم الجريان (النواة تختم داخلياً أيضاً — C04 C6)
      st.undo(); // إعادة زرع المسودة من المرجوع عبر اشتراك نص المتجر أعلاه (§1-ج)
      return;
    }
    if ((ctrl && key.toLowerCase() === 'y') || (ctrl && e.shiftKey && key.toLowerCase() === 'z')) {
      e.preventDefault();
      e.stopPropagation();
      const st = useStore.getState();
      st.closeEditRun();
      st.redo();
      return;
    }
    if (key === 'Escape') {
      // ثلاث طبقات (C05 §7-ب): (1) preedit عولج أعلاه (composing) — (2) هنا:
      // إلغاء الجلسة — (3) خارج الجلسة لا يصلنا أصلاً (لا اختطاف)
      e.preventDefault();
      cancelSession();
      return;
    }
    if (key === 'Tab') {
      // commit كـblur ثم **لا preventDefault** — التركيز يتقدم طبيعياً (§7-ب)
      if (taRef.current) commitText(taRef.current.value); // P16-CP1 (F06-3): نفس الحارسين
      closeSession();
      return;
    }
    const l = layRef.current;
    switch (key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        e.preventDefault(); // سلوك jsdom معدوم أصلاً — منطقنا النقي قابل للاختبار (C05 §2-د)
        if (!l) return;
        const dir = key === 'ArrowRight' ? 'right' : 'left';
        if (e.shiftKey) {
          // D03 extendByNav(char): نفس نواة حركة المؤشر الأعزل (B01 §1)
          setSelBoth(extendByNav(l.res, selRef.current, dir, 'char', l.caretOpts));
          const { start, end } = logicalRange(selRef.current);
          taRef.current?.setSelectionRange(start, end);
        } else {
          const a = moveVisual(l.outcome, selRef.current.extent.offset, dir, selRef.current.extent.affinity, l.caretOpts);
          if (a) applyAnchor(a.offset, a.affinity, false);
        }
        return;
      }
      case 'Home':
      case 'End': {
        e.preventDefault(); // حد السطر البصري أقصى يسار/يمين (B01-§1)
        if (!l) return;
        if (e.shiftKey) {
          // D03 extendByNav(line): Home/End بصريان مهما كان اتجاه الفقرة
          setSelBoth(extendByNav(l.res, selRef.current, key === 'Home' ? 'left' : 'right', 'line', l.caretOpts));
          const { start, end } = logicalRange(selRef.current);
          taRef.current?.setSelectionRange(start, end);
        } else {
          const a = homeEnd(l.outcome, 0, key === 'Home' ? 'home' : 'end', l.caretOpts);
          if (a) applyAnchor(a.offset, a.affinity, false);
        }
        return;
      }
      case 'ArrowUp':
      case 'ArrowDown': {
        e.preventDefault(); // الحاضنة أحادية السطر (موثّق) — moveVertical B01-§4 مع خريطة المحرك
        return;
      }
      case 'Backspace':
      case 'Delete': {
        e.preventDefault();
        doDelete(key === 'Backspace' ? -1 : 1);
        return;
      }
      default:
        return;
    }
  };

  // ── hitTest بالنقر داخل الجلسة (D02 — منتصف العنقود) + سحب التحديد (D03) ──
  const dragRef = useRef<{ anchorHit: HitResult } | null>(null);
  useEffect(() => {
    if (!editing) return;
    const onMove = (ev: MouseEvent) => {
      const d = dragRef.current;
      const l = layRef.current;
      if (!d || !l) return;
      // سطر واحد تقديري: y مثبَّت على خط أساس السطر (لا معلومة عمودية في نموذج
      // السطر الواحد — يمنع تثبيت hitTest الرأسي الطرفي من التدخل)
      const hit = hitTest(l.outcome, localLayoutX(ev.clientX), l.baselineY);
      const next = updateFromDrag(d.anchorHit, { blockId: block.id, offset: hit.offset, affinity: hit.affinity });
      setSelBoth(next);
      const { start, end } = logicalRange(next);
      taRef.current?.setSelectionRange(start, end);
    };
    const onUp = () => {
      if (dragRef.current) dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [editing]);

  const onTaMouseDown = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    if (composingRef.current) return; // الحارس C6: تجاهل
    e.preventDefault(); // لا سلوك متصفح — hitTest من D02 (C05 §2-د)
    e.stopPropagation(); // لا يصل لمعالج الطبقة (selectLayer) — الجريان لا ينفصل
    const l = layRef.current;
    if (!l) return;
    const hit = hitTest(l.outcome, localLayoutX(e.clientX), l.baselineY);
    const hr: HitResult = { blockId: block.id, offset: hit.offset, affinity: hit.affinity };
    dragRef.current = { anchorHit: hr };
    setSelBoth(collapseTo(block.id, hr.offset, hr.affinity));
    taRef.current?.setSelectionRange(hr.offset, hr.offset);
  };

  // ── زر الاتجاه (C05 §5/B07): كاتب واحد · أمر واحد · لا دمج (patch.style) ──
  const onDirToggle = () => {
    const st = useStore.getState();
    const tb = st.textBlocks.find((b) => b.id === block.id);
    if (!tb) return;
    const next = tb.style.direction === 'rtl' ? 'ltr' : 'rtl'; // تبديل ثنائي صريح (B07-§4-6)
    st.updateTextBlock(block.id, { style: { ...tb.style, direction: next } }, 'تبديل اتجاه الكتلة');
    // الخريطة تُعاد تلقائياً (useMemo على direction) + clamp التحديد (effect أعلاه)
  };

  // ── مشتقات الرسم (D02 caretRectAt · D03 selectionRects — ×zoom عند الرسم) ──
  const clampToBoundary = (text: string, off: number): number => {
    let best = 0;
    for (const b of graphemeBoundaries(text)) {
      if (b <= off) best = b;
      else break;
    }
    return best;
  };

  let caretRect: CaretRect | null = null;
  let selRects: SelectionRect[] = [];
  let preeditRects: SelectionRect[] = [];
  if (editing && lay) {
    try {
      if (preedit) {
        // المؤشر أثناء التركيب: نهاية عنقود التركيب بلا وميض (C05 §6-3)
        const endOff = clampToBoundary(draft, Math.min(preedit.start + preedit.length, draft.length));
        caretRect = caretRectAt(lay.outcome, endOff, 'downstream', { caretWidth: 2, boxOrigin: lay.boxOrigin });
      } else {
        // P16-CP1 (F01-b): قصَّ إلى نهاية التغطية (آخر سطر) لا draft.length —
        // يحصنُن المؤشر ضد فراغات الذيل المبتلعة عند التوصيل بمحرك قناة
        // text:layout (اليوم: تخطيط المسودة يغطي [0..draft.length) بالبنية — قصَّ محايد).
        const lastL = lay.res.lines[lay.res.lines.length - 1];
        const coverEnd = lastL ? lastL.logicalStart + lastL.text.length : 0;
        const off = Math.min(sel.extent.offset, coverEnd);
        caretRect = caretRectAt(lay.outcome, off, sel.extent.affinity, { caretWidth: 2, boxOrigin: lay.boxOrigin });
      }
    } catch {
      caretRect = null; // دفاعي: العرض فقط — لا حالة (عقد D02 الصاخب يبقى للنواة)
    }
    try {
      if (!isCollapsed(sel)) selRects = selectionRectsOf(lay.res, sel, { boxOrigin: lay.boxOrigin }); // P16-CP1 (F01-a3): توصيل أصل الشريط
      if (preedit && preedit.length > 0) {
        const st0 = clampToBoundary(draft, preedit.start);
        const en0 = clampToBoundary(draft, Math.min(preedit.start + preedit.length, draft.length));
        if (en0 > st0) {
          preeditRects = selectionRectsOf(lay.res, {
            blockId: block.id,
            anchor: { offset: st0, affinity: 'downstream' },
            extent: { offset: en0, affinity: 'downstream' },
          }, { boxOrigin: lay.boxOrigin }); // P16-CP1 (F01-a3)
        }
      }
    } catch {
      selRects = []; // دفاعي (شرخ عنقود نظري عبر runs): يُسقَط التراكب البصري فقط — لا تنهار الجلسة
      preeditRects = [];
    }
  }

  // نفس حراسة EditorWorkspace القائمة (:183): طبقات بلا bbox (مثل clean) لا تُعرض —
  // الحراسة هنا لا بعد كل الـhooks (ترتيبها لا يتقلّب)
  const bbox = layer.bbox;
  if (!bbox) return null;

  return (
    <div
      ref={layerRef}
      className={`text-layer ${selected ? 'selected' : ''}${editing ? ' editing' : ''}`}
      style={{
        left: bbox.x * zoom,
        top: bbox.y * zoom,
        width: bbox.w * zoom,
        minHeight: bbox.h * zoom,
        direction: block.style.direction,
        fontFamily: previewFontStack(styleMix),
        fontSize: block.style.fontSize * zoom,
        lineHeight: block.style.lineHeight,
        textAlign: textAlignOf(block.style.align, block.style.direction),
        color: block.style.color,
        fontWeight: block.style.bold ? 700 : 400,
        fontStyle: block.style.italic ? 'italic' : undefined,
        letterSpacing: block.style.letterSpacing !== 0 ? `${block.style.letterSpacing}em` : undefined,
        ...effectsCss(styleFx.effects),
        // C05 §2-أ: الاستثناء المعلن الوحيد — .text-layer.editing { z-index: 10 }
        // (inline هنا لأن styles.css لا يُحمَّل في jsdom — نفس القيمة عند الهبوط)
        ...(editing ? { zIndex: 10 } : {}),
      }}
      onMouseDown={onLayerMouseDown}
      onDoubleClick={onLayerDblClick}
    >
      {displayText}
      {caretRect && (
        <span
          className={`caret-rect${preedit ? ' caret-steady' : ''}`} // caret-steady: بلا وميض أثناء preedit (§6-3) — الوميض CSS صرف لا يُختبر
          aria-hidden="true"
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            left: caretRect.x * zoom,
            top: caretRect.y * zoom,
            height: caretRect.h * zoom,
            width: caretRect.w, // عرض ثابت 2px — عرف المحررات (C05 §4-1 · D02 caretWidth)
            background: ACCENT, // لون صريح (A05-§6-4)
          }}
        />
      )}
      {selRects.map((r, i) => (
        <span
          key={`sel-${i}`}
          className="sel-rect"
          aria-hidden="true"
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            left: r.x0 * zoom,
            top: r.y0 * zoom,
            width: (r.x1 - r.x0) * zoom,
            height: (r.y1 - r.y0) * zoom,
            background: 'rgba(224,168,60,0.25)', // عائلة .selected القائمة (C05 §4-2)
          }}
        />
      ))}
      {preeditRects.map((r, i) => (
        <span
          key={`pre-${i}`}
          className="preedit-underline"
          aria-hidden="true"
          data-start={preedit?.start}
          data-len={preedit?.length}
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            left: r.x0 * zoom,
            top: r.y1 * zoom, // أسفل خط الأساس — عرف IME (C05 §6-2): قاع مقطع التحديد
            width: (r.x1 - r.x0) * zoom,
            height: 0,
            borderBottom: `2px dotted ${ACCENT}`,
          }}
        />
      ))}
      {editing && (
        <textarea
          ref={taRef}
          className="edit-surface"
          defaultValue={initialDraftRef.current} // غير متحككة — حارس C7 (B02-§3)
          dir={block.style.direction}
          aria-label={t('editor.editSurface', locale)} // C07-§1-④ #14: بلا معامل اسم الطبقة
          spellCheck={false}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            outline: 'none',
            resize: 'none',
            border: 'none',
            background: 'transparent',
            overflow: 'hidden',
            color: 'transparent', // النص غير مرئي — العرض من text-layer تحت الشفاف (§1-ج)
            caretColor: 'transparent', // مؤشر المتصفح مخفي — المرسوم من الخريطة (§4)
            fontFamily: previewFontStack(styleMix),
            fontSize: block.style.fontSize * zoom,
            lineHeight: block.style.lineHeight,
            textAlign: textAlignOf(block.style.align, block.style.direction),
            whiteSpace: 'pre-wrap',
            zIndex: 1,
          }}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onCompositionStart={onCompositionStart}
          onCompositionUpdate={onCompositionUpdate}
          onCompositionEnd={onCompositionEnd}
          onBlur={onBlur}
          onMouseDown={onTaMouseDown}
        />
      )}
      {editing && (
        <button
          className="dir-toggle"
          type="button"
          aria-label={t('editor.direction.toggle', locale)}
          title={
            block.style.direction === 'rtl' ? t('editor.direction.rtl', locale) : t('editor.direction.ltr', locale)
          }
          onMouseDown={(e) => e.preventDefault()} // يمنع خطف التركيز ⇒ لا blur للجلسة
          onClick={onDirToggle}
          style={{
            position: 'absolute',
            top: -30,
            // inset-inline-end مكافئ فيزيائياً حسب الاتجاه (jsdom CSSOM)
            ...(block.style.direction === 'rtl' ? { left: 0 } : { right: 0 }),
            zIndex: 10,
          }}
        >
          ⇄
        </button>
      )}
    </div>
  );
}
