// ═══════════════════════════════════════════════════════════════════════════
// hatchery/D03/selection.ts — تنفيذ عقد التصميم P16-C03 (نموذج التحديد عبر
// runs مختلطة — FR-T4-013 «selection across mixed runs»)
// لوحة D (برهان الحاضنة قبل الهبوط) · المرحلة 16.
//
// وحدة نقية: لا store/DOM/IPC — قابلة للاختبار في vitest بنمط commandStack (B03).
// **استيراد أحادي الاتجاه**: selection ← caretModel فقط (moveVisual/moveVertical/
// homeEnd/wordBoundary/deriveStops + الأنواع) — caretModel لا يستورد selection
// ولا أياً من @main (عقد C01 §1.1 · C03 §2).
//
// عقد C03 المنفَّذ هنا: TextSelection{blockId,anchor,extent,granularity?} (§1.1) ·
// updateFromDrag/extendTo/extendByNav/selectAll/collapseTo/isCollapsed/isBackwards/
// logicalRange (§2) · selectionRects بمقاطع بصرية ودمج المتلامس داخل السطر (§3) ·
// wordAt (§4) · التحديد عبر الأسطر منطقي بحت (§5) · replacementRange (§6) · الحواف (§7).
// ═══════════════════════════════════════════════════════════════════════════
import type { TextLayoutResult, LineLayout } from '@shared/typesetting/model';
import { segmentGraphemes } from '@shared/domain/unicode';
import {
  deriveStops,
  moveVisual,
  moveVertical,
  homeEnd,
  wordBoundary,
} from './caretModel';
import type { CaretAffinity, CaretOptions, CaretStop } from './caretModel';
// P16-CP1 (F01-a3): نوع فقط — أصل الشريط الكتابي لتمييز الأسطر الفارغة في التحديد
import type { HitBoxOrigin } from './hitTest';

// ── الأنواع (C03 §1.1) ───────────────────────────────────────────────────────

/** نفس بنية affinity في caretModel (upstream=trailing · downstream=leading). */
export type Affinity = CaretAffinity;

export interface CaretPosition {
  offset: number; // إزاحة UTF-16 مطلقة في النص المنطقي NFC (عقد absCluster — B04 §4.1)
  affinity: Affinity; // ذات معنى عند حدود الاتجاه/اللف فقط؛ الافتراضي 'downstream'
}

export type SelectionGranularity = 'char' | 'word' | 'line';

export interface TextSelection {
  blockId: string; // التحديد يعيش في كتلة نص واحدة (tb:*)
  anchor: CaretPosition; // طرف بداية الإيماءة — يثبت أثناء التمديد
  extent: CaretPosition; // الطرف المتحرك — السحب/shift+click/الأسهم تحرّكه
  granularity?: SelectionGranularity; // جسيم آخر إيماءة تمديد (سحب كلمي بعد dblclick)
}

export interface HitResult {
  blockId: string;
  offset: number; // مقصوصة إلى أقرب حد جرافيم (عقد B01 §4 — وحدة hit-test)
  affinity: Affinity;
}

export interface WordRange { start: number; end: number }

export interface SelectionRect { line: number; x0: number; x1: number; y0: number; y1: number }

/** خيارات الرسم: صعود/هبوط hhea للخط الأساس عند fontSize (المصدر: shaper.fontMetrics
 *  عند الهبوط — عبر text:layout أو نمط الرندرر). الغياب ⇒ احتياط محايد موثق
 *  (0.8em/0.25em — نفس قيم shaping.ts:109 المحايدة) — انحراف توثيقي §5. */
export interface SelectionRectOptions {
  ascPx?: number;
  descPx?: number;
  eps?: number;
  /** P16-CP1 (F01-a3 · P1): أصل الشريط الكتابي — الأسطر الفارغة داخل التحديد تُبرز
   *  بمستطيل بعرض الشريط (سلوك Chromium/Docs). الغياب ⟹ لا تمييز للأسطر الفارغة
   *  (تدهور موثق — التوصيل جاهز: TextLayerEditable يحسب lay.boxOrigin أصلاً). */
  boxOrigin?: HitBoxOrigin;
}

/** عمليات الكلمة تحتاج النص المنطقي (لا يُشتق من layout — فواصل الأسطر المستهلَكة مجهولة). */
export interface SelectionTextOptions { text?: string }

export type NavDir = 'left' | 'right' | 'up' | 'down';

// ── العمليات الأساسية (C03 §2) ──────────────────────────────────────────────

/** اشتقاق min/max عند التقييم فقط — دالة اشتقاق لا تحوّل الحالة أبداً (§1.3). */
export function logicalRange(sel: TextSelection): { start: number; end: number } {
  return {
    start: Math.min(sel.anchor.offset, sel.extent.offset),
    end: Math.max(sel.anchor.offset, sel.extent.offset),
  };
}

/** دلالة منطقية — غير حسّاسة لـaffinity (§2). */
export function isCollapsed(sel: TextSelection): boolean {
  return sel.anchor.offset === sel.extent.offset;
}

export function isBackwards(sel: TextSelection): boolean {
  return sel.extent.offset < sel.anchor.offset;
}

/** منهار عند الموضع — الـaffinity تخدم رسم المؤشر المنهار (من extent — الطرف النشط). */
export function collapseTo(blockId: string, offset: number, affinity: Affinity = 'downstream'): TextSelection {
  return { blockId, anchor: { offset, affinity }, extent: { offset, affinity } }; // granularity تُمسح (§7-6)
}

/** anchor {0,downstream} وextent {len,upstream} — أقصى موضعين بصريين (§2). */
export function selectAll(blockId: string, len: number): TextSelection {
  return {
    blockId,
    anchor: { offset: 0, affinity: 'downstream' },
    extent: { offset: len, affinity: 'upstream' },
  };
}

function requireText(opts: SelectionTextOptions | undefined, op: string): string {
  if (!opts || typeof opts.text !== 'string') {
    // مدخل موثق صاخب: عمليات الكلمة تحتاج النص المنطقي (استدعاء المستوى الأعلى يملكه)
    throw new Error(`${op.toUpperCase()}_NEEDS_TEXT`);
  }
  return opts.text;
}

const pos = (hit: HitResult): CaretPosition => ({ offset: hit.offset, affinity: hit.affinity });

/**
 * updateFromDrag (§2): anchor = hitA (نقرة البدء)، extent = hitB (الماوس الآن) — بلا ترتيب.
 * granularity='word' (استمرار سحب بعد dblclick): يُمدّ الطرفان إلى حدود الكلمات (wordAt)
 * مع بقاء كلمة البداية مغطاة كاملة عند طرفها الأبعد (سلوك Chromium الكلمي).
 * hit من كتلة أخرى ⇒ تحديد منهار عند hit الجديد (§7-9 — المتجر يبدّل الكتلة أولاً).
 */
export function updateFromDrag(
  hitA: HitResult,
  hitB: HitResult,
  granularity?: SelectionGranularity,
  opts?: SelectionTextOptions,
): TextSelection {
  if (hitB.blockId !== hitA.blockId) {
    return { blockId: hitB.blockId, anchor: pos(hitB), extent: pos(hitB) };
  }
  if (granularity === 'word') {
    const text = requireText(opts, 'updateFromDrag');
    const wA = wordAt(text, hitA.offset);
    const wB = wordAt(text, hitB.offset);
    if (hitB.offset >= hitA.offset) {
      // سحب أمامي: anchor عند بداية كلمة البداية · extent عند نهاية كلمة الماوس
      return {
        blockId: hitA.blockId,
        anchor: { offset: wA.start, affinity: 'downstream' },
        extent: { offset: wB.end, affinity: 'upstream' },
        granularity: 'word',
      };
    }
    // سحب عكسي: anchor عند نهاية كلمة البداية (تظل مغطاة كاملة) · extent عند بداية كلمة الماوس
    return {
      blockId: hitA.blockId,
      anchor: { offset: wA.end, affinity: 'upstream' },
      extent: { offset: wB.start, affinity: 'downstream' },
      granularity: 'word',
    };
  }
  return { blockId: hitA.blockId, anchor: pos(hitA), extent: pos(hitB) };
}

/**
 * extendTo (shift+click — §2): extent = hit والـanchor لا يُمس؛ يجوز قلب الاتجاه
 * مروراً بالـanchor (§7-4). hit من كتلة أخرى ⇒ انهيار عند hit الجديد (§7-9).
 * granularity تُترك كما هي (shift+click موضعي مباشر — §4 عقد الاستمرار الكلمي للسحب).
 */
export function extendTo(sel: TextSelection, hit: HitResult): TextSelection {
  if (hit.blockId !== sel.blockId) {
    return { blockId: hit.blockId, anchor: pos(hit), extent: pos(hit) };
  }
  return { ...sel, extent: { offset: hit.offset, affinity: hit.affinity } };
}

/** سطر الموضع (تقاسم نهاية/بداية السطر يحسمه affinity — نفس قاعدة lineOfOffset في C01). */
function lineIndexOf(layout: TextLayoutResult, p: CaretPosition): number {
  const cands: number[] = [];
  for (let i = 0; i < layout.lines.length; i++) {
    const L = layout.lines[i]!;
    if (p.offset >= L.logicalStart && p.offset <= L.logicalStart + L.text.length) cands.push(i);
  }
  if (cands.length === 0) return -1;
  if (cands.length >= 2) return p.affinity === 'upstream' ? cands[0]! : cands[cands.length - 1]!;
  return cands[0]!;
}

/**
 * extendByNav (Shift+Arrows/Ctrl+Arrows/Shift+Home/End — §2): يحرّك **الـextent وحده**
 * عبر نواة الحركة نفسها للمؤشر الأعزل (B01 §1 «نفس نواة الحركة») — استيراد أحادي الاتجاه
 * من caretModel. 'word' يحتاج opts.text (النص المنطقي). تثبيت عند حدّ المستند (لا null
 * لمدخل صالح). sel.granularity تُحدَّث بجسيم الإيماءة (§7-6).
 */
export function extendByNav(
  layout: TextLayoutResult,
  sel: TextSelection,
  dir: NavDir,
  granularity: SelectionGranularity,
  // P16-CP1 (F01-a2): paragraphDir — اتجاه الفقرة لفرع 'word' (لا حقل اتجاه في
  // TextLayoutResult — model.ts — فالمستدعى الأعلى يملكه من style.direction).
  opts?: CaretOptions & SelectionTextOptions & { paragraphDir?: 'rtl' | 'ltr' },
): TextSelection {
  const ext = sel.extent;
  let next: CaretPosition;
  let g: SelectionGranularity = granularity;
  if (dir === 'up' || dir === 'down') {
    // أقرب حد أفقي بالسطر الهدف (مقيس B01 §4) — قد ينتج إزاحة غير رتيبة (جائز §5)
    const a = moveVertical(layout, ext.offset, dir, ext.affinity, opts);
    if (!a) return sel; // مدخل غير قابل للحل — no-op موثق
    next = { offset: a.offset, affinity: a.affinity };
    g = 'line';
  } else if (granularity === 'word') {
    const text = requireText(opts, 'extendByNav');
    // P16-CP1 (F01-a2 · P1): توحيد الدلالة البصرية — 'word' كان منطقياً خاماً
    // (wordBoundary) بينما 'char'/'line' بصريان: في فقرة RTL كان Ctrl+ArrowRight
    // يتحرك منطقياً للأمام (= بصرياً يساراً) معاكساً لـArrowRight بمفتاح واحد.
    // نعكس اتجاه الكلمة في RTL (paragraphDir من الخيارات؛ أساسه rtl كافتراض
    // التحرير العربي) فتصبح الحركة الكلمية بصرية كأختيها الحرفية/السطرية.
    const logicalDir: 'left' | 'right' =
      (opts?.paragraphDir ?? 'rtl') === 'rtl' ? (dir === 'right' ? 'left' : 'right') : dir;
    const nb = wordBoundary(text, ext.offset, logicalDir);
    // جهة الوصول البصرية: يمين ⇒ downstream (leading) · يسار ⇒ upstream (trailing)
    next = { offset: nb, affinity: logicalDir === 'right' ? 'downstream' : 'upstream' };
  } else if (granularity === 'line') {
    // Home/End بصريان مهما كان اتجاه الفقرة (B01 §1)
    const li = lineIndexOf(layout, ext);
    const a = li >= 0 ? homeEnd(layout, li, dir === 'left' ? 'home' : 'end', opts) : null;
    if (!a) return sel;
    next = { offset: a.offset, affinity: a.affinity };
  } else {
    // 'char': وقفة جرافيم بصرية (مشيا B01 المقيسين — قاعدة ENTRY/EXIT)
    const a = moveVisual(layout, ext.offset, dir, ext.affinity, opts);
    if (!a) return sel;
    next = { offset: a.offset, affinity: a.affinity };
  }
  return { ...sel, extent: next, granularity: g };
}

// ── wordAt: التحديد بالكلمة dblclick (C03 §4) ────────────────────────────────

let wordSegmenter: Intl.Segmenter | null = null; // مفردة كسولة (نمط unicode.ts:18)

interface WordSeg { start: number; end: number }

function wordSegments(text: string): WordSeg[] {
  if (typeof Intl.Segmenter === 'undefined') {
    // احتياط موثق (C03 §4): تقسيم على فراغات Unicode — الكلمات الملتصقة كلمة واحدة
    const out: WordSeg[] = [];
    let start = 0;
    let i = 0;
    const isSpace = (ch: string) => /\s/u.test(ch);
    while (i < text.length) {
      if (isSpace(text[i]!)) {
        if (i > start) out.push({ start, end: i });
        let j = i;
        while (j < text.length && isSpace(text[j]!)) j++;
        out.push({ start: i, end: j });
        start = j;
        i = j;
      } else i++;
    }
    if (start < text.length) out.push({ start, end: text.length });
    return out;
  }
  if (!wordSegmenter) wordSegmenter = new Intl.Segmenter('ar', { granularity: 'word' });
  const out: WordSeg[] = [];
  for (const s of wordSegmenter.segment(text)) out.push({ start: s.index, end: s.index + s.segment.length });
  return out;
}

/**
 * wordAt (§4): مقطع الكلمة/الفاصل الحاوي للعنقود الذي عند/حول الحد o — قاعدة
 * الأرقام الحرفية (T1-21): wordAt(0)={0,6} · wordAt(5)={0,6} · wordAt(6)={6,7} ·
 * wordAt(7)={7,8} · wordAt(8)={8,9} · wordAt(9)={9,15} · wordAt(14)={9,15} ·
 * wordAt(15)={9,15} — أي: العنقود الحاوي للوحدة clamp(o,0,len−1) (عند o=0 الأول،
 * وعند o=len الأخير). المقطع الفاصل يُعاد كما هو (dblclick على فراغ يحدد الفراغ).
 */
export function wordAt(text: string, offset: number): WordRange {
  if (text.length === 0) return { start: 0, end: 0 };
  const segs = wordSegments(text);
  const graphs = segmentGraphemes(text);
  const o = Math.max(0, Math.min(offset, text.length - 1));
  const g = graphs.find((gr) => gr.start <= o && o < gr.end) ?? graphs[graphs.length - 1]!;
  const seg = segs.find((s) => g.start >= s.start && g.start < s.end);
  if (seg) return { start: seg.start, end: seg.end };
  return g.start >= text.length
    ? { start: segs[segs.length - 1]!.start, end: segs[segs.length - 1]!.end }
    : { start: segs[0]!.start, end: segs[0]!.end };
}

// ── selectionRects: العرض المختلط بمقاطع بصرية متصلة (C03 §3) ───────────────

/** المقاطع المنطقية للسطر من segments+absCluster (C03 §3.3: segmentLogicalRange —
 *  نفس اشتقاق C01 §1.4-أ محلياً: البصري الأول لـrun LTR = بدايته المنطقية؛
 *  لـRTL = بداية آخر جرافيم − L). */
function segmentLogicalRanges(line: LineLayout): Array<{ start: number; end: number; segIndex: number }> {
  const glyphs = line.glyphs;
  const out: Array<{ start: number; end: number; segIndex: number }> = [];
  let g = 0;
  for (let i = 0; i < line.segments.length; i++) {
    const seg = line.segments[i]!;
    const L = seg.text.length;
    if (L === 0) continue;
    if (g >= glyphs.length) throw new Error('SELECTION_LAYOUT_INVARIANT: segment without glyphs');
    const c0 = glyphs[g]!.absCluster;
    let s: number;
    if (seg.dir === 'ltr') s = c0;
    else {
      const graphs = segmentGraphemes(seg.text);
      const glen = graphs.length ? graphs[graphs.length - 1]!.end - graphs[graphs.length - 1]!.start : 0;
      s = c0 + glen - L;
    }
    const from = g;
    while (g < glyphs.length && glyphs[g]!.absCluster >= s && glyphs[g]!.absCluster < s + L) g++;
    if (g === from) throw new Error('SELECTION_LAYOUT_INVARIANT: zero-glyph run');
    out.push({ start: s, end: s + L, segIndex: i });
  }
  if (g !== glyphs.length) throw new Error('SELECTION_LAYOUT_INVARIANT: unconsumed glyphs');
  return out;
}

/**
 * قاعدة §3.2 — مرساة الحد التابعة لذلك الـrun: q0 = بداية الـrun المنطقية ⇒ leadX
 * (مرساة داخل المقطع) · q1 = نهايته ⇒ trailX · داخلي ⇒ leadX≡trailX. حافّتا
 * المستطيل محصّلتان بنيوياً بلا استشارة affinity (منزوعة الغموض من العرض كلياً).
 */
function xOf(stopAt: Map<number, CaretStop>, off: number, run: { start: number; end: number }): number {
  const s = stopAt.get(off);
  if (!s) throw new Error(`SELECTION_STOP_MISSING:${off}`);
  if (off === run.end) {
    if (s.trailX === null) throw new Error(`SELECTION_ANCHOR_MISSING:trail@${off}`);
    return s.trailX;
  }
  if (off === run.start) {
    if (s.leadX === null) throw new Error(`SELECTION_ANCHOR_MISSING:lead@${off}`);
    return s.leadX;
  }
  const v = s.leadX ?? s.trailX;
  if (v === null) throw new Error(`SELECTION_ANCHOR_MISSING:inner@${off}`);
  return v;
}

/** دمج المتلامس داخل السطر فقط (EPS=0.02px من مسبار B01) — أبداً عبر أسطر. */
function mergeTouching(pieces: Array<{ x0: number; x1: number }>, eps: number): Array<{ x0: number; x1: number }> {
  const sorted = pieces.slice().sort((u, v) => u.x0 - v.x0 || u.x1 - v.x1);
  const out: Array<{ x0: number; x1: number }> = [];
  for (const p of sorted) {
    const last = out[out.length - 1];
    if (last && p.x0 <= last.x1 + eps) {
      if (p.x1 > last.x1) last.x1 = p.x1;
    } else out.push({ x0: p.x0, x1: p.x1 });
  }
  return out;
}

/** إفادة تصحيحية dev-grade (§7-10): حدود التحديد وقفات جرافيم حصراً — فشل صاخب. */
function assertGraphemeBoundary(layout: TextLayoutResult, off: number): void {
  for (let i = 0; i < layout.lines.length; i++) {
    const L = layout.lines[i]!;
    if (off >= L.logicalStart && off <= L.logicalStart + L.text.length) {
      if (!deriveStops(L, i).some((s) => s.off === off)) {
        throw new Error(`SELECTION_OFFSET_NOT_ON_GRAPHEME_BOUNDARY:${off}`);
      }
      return;
    }
  }
  throw new Error(`SELECTION_OFFSET_NOT_COVERED:${off}`);
}

/**
 * selectionRects (§3.3): مقاطع بصرية لكل run بتقاطع منطقي ومراسٍ داخل المقطع حصراً،
 * ثم دمج المتلامس داخل السطر — أبداً مستطيل واحد عبر أسطر. المنهار ⇒ [].
 * y من نطاق سطر المؤشر (hhea عند fontSize — عبر opts).
 */
export function selectionRects(
  layout: TextLayoutResult,
  sel: TextSelection,
  opts?: SelectionRectOptions,
): SelectionRect[] {
  if (isCollapsed(sel)) return [];
  const { start: a0, end: b0 } = logicalRange(sel);
  // P16-CP1 (F01-b · NEW-16-F01-01 التوافقي): قصّ المدى إلى المدى المغطى بالأسطر —
  // المحرك القائم (layout.ts:741-749/790-794 — P11، مسجل ولا يُلمس) يبتلع فراغات
  // الصدارة/الذيل/الكسر فلا يغطي [0..text.length): selectAll(len) كان يرمي
  // SELECTION_OFFSET_NOT_COVERED (الثلاثية CRASH-REAL في P16-F01). طرفا التغطية
  // وقفتا line-start/line-end بالبنية ⟹ التأكيد بعدهما لا يرمي.
  const coverStart = layout.lines[0]?.logicalStart ?? 0;
  const lastL = layout.lines[layout.lines.length - 1];
  const coverEnd = lastL ? lastL.logicalStart + lastL.text.length : 0;
  const a = Math.max(a0, coverStart);
  const b = Math.min(b0, coverEnd);
  if (a >= b) return [];
  assertGraphemeBoundary(layout, a);
  assertGraphemeBoundary(layout, b);
  const eps = opts?.eps ?? 0.02;
  const asc = opts?.ascPx ?? 0.8 * layout.fontSize; // احتياط محايد موثق — see SelectionRectOptions
  const desc = opts?.descPx ?? 0.25 * layout.fontSize;
  const out: SelectionRect[] = [];
  for (let i = 0; i < layout.lines.length; i++) {
    const L = layout.lines[i]!;
    const ls = L.logicalStart;
    const le = ls + L.text.length;
    const p0 = Math.max(a, ls);
    const p1 = Math.min(b, le);
    // P16-CP1 (F01-a3 · P1): السطر الفارغ داخل التحديد ⟹ مستطيل بعرض الشريط —
    // لا مقاطع له فكان يقفز صامتاً (selectAll عبر أسطر فارغة متتالية ⟵ مستطيلان
    // فقط — «انقطاع بصري كامل» مقيس P16-F01). بلا boxOrigin لا تمييز (تدهار موثق).
    if (L.text.length === 0) {
      if (a <= ls && b >= le && opts?.boxOrigin) {
        out.push({
          line: i,
          x0: opts.boxOrigin.stripLeft,
          x1: opts.boxOrigin.stripRight,
          y0: L.baselineY - asc,
          y1: L.baselineY + desc,
        });
      }
      continue;
    }
    if (p0 >= p1) continue; // السطر خارج التحديد
    const stops = deriveStops(L, i);
    const stopAt = new Map(stops.map((s) => [s.off, s] as const));
    const pieces: Array<{ x0: number; x1: number }> = [];
    for (const r of segmentLogicalRanges(L)) {
      const q0 = Math.max(p0, r.start);
      const q1 = Math.min(p1, r.end);
      if (q0 >= q1) continue;
      const xa = xOf(stopAt, q0, r);
      const xb = xOf(stopAt, q1, r);
      pieces.push({ x0: Math.min(xa, xb), x1: Math.max(xa, xb) });
    }
    // الأسطر الوسيطة الكاملة تُغطى بتقاطعها الكامل (§5) — بعرض المحتوى تلقائياً
    for (const m of mergeTouching(pieces, eps)) {
      out.push({ line: i, x0: m.x0, x1: m.x1, y0: L.baselineY - asc, y1: L.baselineY + desc });
    }
  }
  return out; // التكديس الرأسي بترتيب الأسطر
}

// ── تكامل IME والتحرير (C03 §6 — عقد B02) ──────────────────────────────────

/** null ⇔ isCollapsed (إدراج صرف عند anchor.offset) — وإلا فـlogicalRange(sel). */
export function replacementRange(sel: TextSelection): { start: number; end: number } | null {
  if (isCollapsed(sel)) return null;
  return logicalRange(sel);
}
