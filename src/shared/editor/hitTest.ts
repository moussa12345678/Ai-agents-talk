// ═══════════════════════════════════════════════════════════════════════════
// src/shared/editor/hitTest.ts — وحدة نقية (لوحة C · P16-C02 · المرحلة 16 · FR-T4-013)
// نقرة → موضع منطقي، وموضع منطقي → مستطيل المؤشر — فوق LayoutOutcome القائم كما هو.
//
// نسخة الحاضنة P16-D02 (hatchery/D02/hitTest.ts): مطابقة لعقد C02 حرفياً —
// وجهة الهبوط src/shared/editor/hitTest.ts كما هي (الوارد النوعي الوحيد أدناه
// بمساره الإنتاجي النسبي). البرهان الحي أن كل أرقام مسبار B06 تتكرر: driver.ts.
//
// العقد (C02-§1): hitTest(layout,x,y,opts?)→{offset,line,affinity,boundary} ·
// caretRectAt(layout,offset,affinity,opts?)→{x,y,w,h} ·
// opts={boxOrigin?,metrics?,caretWidth?} — نقية O(G)، بلا DOM/Date/DB/Intl.
// الخوارزمية (C02-§2): تثبيت رأسي (±∞) → منتصفات baselines → خلايا العنقود
// من absCluster (سلسلة القلم من segment.x — بلا إعادة bidi) → snap حواف بلا
// قصّ → خلية نصف مفتوحة → منتصف العنقود. وحدة الضرب = العنقود حصراً (ق4).
// ═══════════════════════════════════════════════════════════════════════════
import type { LayoutOutcome, LineLayout, FontMetrics } from '../typesetting/model';

/** التصاق الموضع منطقياً — مطابق TextAffinity في Blink/Flutter (B01-§4 · B06-§5) */
export type CaretAffinity = 'upstream' | 'downstream';
/** جهة الحد المنجذب إليه بالنسبة لوحدة الضرب (العنقود) في اتجاهها الكتابي */
export type CaretBoundary = 'leading' | 'trailing';

/** أصل الشريط الكتابي — يسدّ الفجوة الوحيدة (A03-§5/6: مرساة السطر الفارغ) */
export interface HitBoxOrigin {
  /** اتجاه الفقرة — يحدد حافة الكتابة */
  direction: 'rtl' | 'ltr';
  /** محاذاة الفقرة — غيابه = 'start' ('justify' مرفوض: المحرك يطويه إلى start — layout.ts:647) */
  align?: 'start' | 'center' | 'end';
  /** حافة الشريط اليسرى بإحداثيات التخطيط (= pad.left) */
  stripLeft: number;
  /** حافة الشريط اليمنى (= box.w − pad.right) */
  stripRight: number;
}

export interface HitTestOptions {
  /** موحّد العقد مع caretRectAt؛ استهلاكه الفعلي اليوم في caretRectAt حصراً (مرساة السطر الفارغ) */
  boxOrigin?: HitBoxOrigin;
}

export interface HitTestResult {
  /** إزاحة UTF-16 مطلقة في النص المنطقي (logical/NFC) */
  offset: number;
  /** فهرس السطر في layout.lines */
  line: number;
  affinity: CaretAffinity;
  boundary: CaretBoundary;
}

export interface CaretRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CaretRectOptions {
  boxOrigin?: HitBoxOrigin;
  /** مقاييس hhea للخط الأساسي — المصدر المعتمد لارتفاع المؤشر (ق1) */
  metrics?: FontMetrics;
  /** عرض المؤشر: 1 افتراضياً؛ 2 للمؤشر السميك — العقد الموثق [1,2]px (ق2) */
  caretWidth?: number;
}

/** نقرة (x,y) بإحداثيات التخطيط المطلقة (فضاء القلم — بلا قصّ، السالب يعمل §8)
 *  → موضع منطقي. y على إحداثيات المحرك (شأن المتصل تحويل clientX/Y — B06-§6). */
export function hitTest(
  layout: LayoutOutcome,
  x: number,
  y: number,
  opts?: HitTestOptions,
): HitTestResult {
  void opts; // (ق5) يقبل توحيداً للعقد — نتيجة hitTest بلا x لا يُحسم بأصله شيء
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError(`HITTEST_COORD_NOT_FINITE: x=${x}, y=${y}`);
  }
  const res = requireOk(layout);
  const lines = res.lines;
  const n = lines.length;
  const last = lines[n - 1]!;
  const totalLen = last.logicalStart + last.text.length;

  // ── (2.أ) التثبيت الرأسي عند أطراف الكتلة: «قبل أول / بعد آخر حد منطقي» ──
  // العتبة b∓fs وكيل متحفظ للصعود (ascPx≈1.069·fs ≥ fs) — فوق قمة الحبر المقدَّرة
  // حصراً فلا تبتلع نقرات داخل نطاق سطر (B06: y=20.38 عند baseline=21.38/fs=20 تحل بـx).
  if (y < lines[0]!.baselineY - lines[0]!.fontSize) {
    return { offset: 0, line: 0, affinity: 'downstream', boundary: 'leading' };
  }
  if (y > last.baselineY + last.fontSize) {
    return { offset: totalLen, line: n - 1, affinity: 'upstream', boundary: 'trailing' };
  }

  // ── (2.أ) منتصفات baselines — نصف مفتوح [lo,hi) والسطر 0 مغلق يساراً (المقيس §2ا) ──
  let li: number;
  if (n === 1) li = 0;
  else if (y <= (lines[0]!.baselineY + lines[1]!.baselineY) / 2) li = 0;
  else {
    li = n - 1;
    for (let k = 1; k < n; k++) {
      const lo = (lines[k - 1]!.baselineY + lines[k]!.baselineY) / 2;
      const hi = k + 1 < n ? (lines[k]!.baselineY + lines[k + 1]!.baselineY) / 2 : Infinity;
      if (y >= lo && y < hi) {
        li = k;
        break;
      }
    }
  }
  const L = lines[li]!;
  const cells = clusterCells(L);

  // ── (§3/1) السطر الفارغ: موضع وحيد أياً كان x — مرساته في caretRectAt من boxOrigin ──
  if (cells.glyphCells.length === 0) {
    return { offset: cells.lineStart, line: li, affinity: 'downstream', boundary: 'leading' };
  }

  // ── (2.ج) snap حواف السطر قبل/بعد — بلا قصّ (الإحداثيات السالبة تعمل — spill RTL) ──
  if (x <= cells.leftEdge + EPS) return edgeHit(cells, li, 'left');
  if (x >= cells.rightEdge - EPS) return edgeHit(cells, li, 'right');

  // ── (2.د-5) الخلية الحاينة: مسح خطي واحد، خلية نصف مفتوحة [pen,pen+adv) ──
  // (الخلايا الصفرية التقدم تُتخطى: العلامة تشارك خلية قاعدتها المجاورة)
  let ci = -1;
  for (let i = 0; i < cells.glyphCells.length; i++) {
    const c = cells.glyphCells[i]!;
    if (c.pen > x + EPS) break;
    if (c.adv > 0 && x < c.pen + c.adv) ci = i;
  }
  if (ci < 0) {
    // نقرة على رصة علامات صفريّة عند حافة قلم مشتركة — آخر خلية غير فارغة تبدأ عند ≤ x
    for (let i = 0; i < cells.glyphCells.length; i++) {
      const c = cells.glyphCells[i]!;
      if (c.adv > 0 && c.pen <= x + EPS) ci = i;
    }
    if (ci < 0) ci = 0;
  }
  const cell = cells.glyphCells[ci]!;
  const g = cells.clusters[cell.clusterIdx]!;

  // ── (2.د-6) منتصف العنقود (المنتصف شامل يساراً) — انجذاب أقرب حدّي العنقود ──
  // الإزاحة عند كل حد تتبع اتجاه العنقود: LTR: يسار↦abs · يمين↦abs+len؛ RTL معكوسه.
  if (x - g.leftPen <= (g.rightPen - g.leftPen) / 2) {
    return {
      offset: g.dir === 'ltr' ? g.abs : g.abs + g.len,
      line: li,
      affinity: g.dir === 'ltr' ? 'downstream' : 'upstream',
      boundary: g.dir === 'ltr' ? 'leading' : 'trailing',
    };
  }
  return {
    offset: g.dir === 'ltr' ? g.abs + g.len : g.abs,
    line: li,
    affinity: g.dir === 'ltr' ? 'upstream' : 'downstream',
    boundary: g.dir === 'ltr' ? 'trailing' : 'leading',
  };
}

/** موضع منطقي → مستطيل المؤشر بإحداثيات التخطيط (2.هـ) */
export function caretRectAt(
  layout: LayoutOutcome,
  offset: number,
  affinity: CaretAffinity,
  opts?: CaretRectOptions,
): CaretRect {
  if (!Number.isFinite(offset)) {
    throw new TypeError(`HITTEST_OFFSET_NOT_FINITE: ${offset}`);
  }
  if (!Number.isInteger(offset)) {
    throw new RangeError(`HITTEST_OFFSET_NOT_INTEGER: ${offset}`);
  }
  const res = requireOk(layout);
  const lines = res.lines;
  const n = lines.length;
  const last = lines[n - 1]!;
  const totalLen = last.logicalStart + last.text.length;
  if (offset < 0 || offset > totalLen) {
    throw new RangeError(`HITTEST_OFFSET_RANGE: ${offset} ∉ [0, ${totalLen}]`);
  }

  // ── (2.هـ-1) تحديد السطر: الأسطر ذات lineStart ≤ offset ≤ lineEnd ──
  let li = -1;
  for (let k = 0; k < n; k++) {
    const s = lines[k]!.logicalStart;
    const e = s + lines[k]!.text.length;
    if (offset < s || offset > e) continue;
    if (li === -1) {
      li = k;
      continue;
    }
    // ازدواج كسر السطر (offset = lineEnd(li) = lineStart(k)) — affinity يحسم (B01-§4):
    // upstream→التصاق نهاية الأعلى · downstream→بداية الأدنى
    li = affinity === 'upstream' ? li : k;
    break;
  }
  let swallowed = false;
  if (li === -1) {
    // (§3/12) هيّة مستهلكة (فراغات ذيل مبتلعة عند اللف): يعالَج كنهاية السطر المالك —
    // قصّ معلَن إلى مرساة lineEnd(k) لا مرساة ملفقة
    for (let k = n - 1; k >= 0; k--) {
      if (lines[k]!.logicalStart <= offset) {
        li = k;
        break;
      }
    }
    swallowed = true;
    // P16-CP1 (F01-a1 · P1): فراغات صدارة مبتلعة (NEW-16-F01-01 — المحرك القائم
    // layout.ts:741-743 يقفز وحدات الصدارة عديمة الحبر) ⟹ لا سطر يبدأ ≤ offset
    // فيبقى li=−1 (كان يقرأ lines[−1] داخل clusterCells ⟵ TypeError خام غير موثق) —
    // أول سطر هو المالك لوحدات ما قبل بدايته.
    if (li === -1) li = 0;
  }
  const L = lines[li]! // li ≥ 0: إما مالك swallowed أو fallback أول سطر (F01-a1 أعلاه)
  const cells = clusterCells(L);
  // P16-CP1 (F01-a1): قصّ رأس الفجوة إلى lineStart — مرآة قصّ الذيل القائم (lineEnd)
  // للفراغات المبتلعة عند الصدارة (قياس الرقعة: x=600.00 كمرساة off=lineStart).
  const effOff = swallowed ? (offset < cells.lineStart ? cells.lineStart : cells.lineEnd) : offset;

  // ── (2.هـ-2) المرساة الأفقية على السطر ──
  let anchorX: number;
  if (cells.glyphCells.length === 0) {
    // (ق5) السطر الفارغ — حافة الكتابة من opts.boxOrigin؛ بدونه فشل صريح (ق7)
    const bo = opts?.boxOrigin;
    if (!bo) throw new Error('HITTEST_BOX_ORIGIN_REQUIRED');
    anchorX = writingEdge(bo);
  } else if (affinity === 'upstream') {
    if (effOff === cells.lineStart) {
      anchorX = leadingAnchor(cells); // انحدار لdownstream — لا عنقود يختم عند بداية السطر
    } else {
      // العنقود الخاتم عند offset (abs+len = offset) → حده الختامي (LTR→rightPen · RTL→leftPen)
      const g = lastClusterEndingAt(cells, effOff);
      anchorX = g ? (g.dir === 'ltr' ? g.rightPen : g.leftPen) : trailingAnchor(cells);
    }
  } else {
    if (effOff === cells.lineEnd) {
      anchorX = trailingAnchor(cells); // انحدار لupstream — لا عنقود يبدأ عند نهاية السطر
    } else {
      // العنقود البادئ عند offset (abs = offset) → حده البادئ (LTR→leftPen · RTL→rightPen)
      const g = firstClusterStartingAt(cells, effOff);
      anchorX = g ? (g.dir === 'ltr' ? g.leftPen : g.rightPen) : leadingAnchor(cells);
    }
  }

  // ── (ق1/ق2) المستطيل: ارتفاع امتداد hhea عند توفر metrics، وإلا lineH موسَّطاً ──
  const w = opts?.caretWidth ?? 1;
  const fs = L.fontSize;
  const m = opts?.metrics;
  if (m) {
    const ascPx = (m.ascender / m.upem) * fs;
    const descPx = (-m.descender / m.upem) * fs;
    return { x: anchorX, y: L.baselineY - ascPx, w, h: ascPx + descPx };
  }
  const lineH = res.heightPx / n; // layout.ts:1032: heightPx = lines.length · lineH
  return { x: anchorX, y: L.baselineY - lineH / 2, w, h: lineH };
}

// ═════════════════ البنية الوسيطة (C02-§2.0 — تُشتق لكل نداء، بلا كاش §5) ═════════════════

const EPS = 1e-6; // سلسلة القلم مبرهنة ≤1e-9 (B06-§10) — هامش ألف ضعف

/** خلية غليف قلمية نصف مفتوحة [pen, pen+adv) — بصرية كما وردت من المحرك */
interface GlyphCell {
  pen: number;
  adv: number;
  abs: number;
  clusterIdx: number;
}

/** خلية عنقود (وحدة الضرب — ق4): امتداد قلمي متصل لكل غليفات absCluster الواحد */
interface ClusterCell {
  abs: number;
  len: number;
  dir: 'rtl' | 'ltr';
  leftPen: number;
  rightPen: number;
}

interface LineCells {
  /** بالترتيب البصري (leftPen تصاعدياً) */
  clusters: ClusterCell[];
  glyphCells: GlyphCell[];
  leftEdge: number;
  rightEdge: number;
  lineStart: number;
  lineEnd: number;
}

/** (2.ب) بناء خلايا العناقيد للسطر — O(glyphs) بمرور واحد
 *  pen₀ = segments[0].x (المصدر الوحيد لسلسلة القلم — PositionedGlyph.x حبرٌ لا قلم!)،
 *  الاتجاه من segments[].dir مباشرة (قرار C02-§2ب: لا إعادة bidi ولا تبعية main)،
 *  len من التبليط المتصاص للعناقيد (A03-§4د: متصاعدة متصاصة — التالي−abs). */
function clusterCells(L: LineLayout): LineCells {
  const lineStart = L.logicalStart;
  const lineEnd = L.logicalStart + L.text.length;
  const glyphCells: GlyphCell[] = [];
  if (L.glyphs.length === 0) {
    return { clusters: [], glyphCells, leftEdge: NaN, rightEdge: NaN, lineStart, lineEnd };
  }
  if (L.segments.length === 0) {
    // اختام مسبق (ق7): غليفات بلا مقاطع — مستحيل بنيوياً من المحرك
    throw new Error('HITTEST_INTERNAL_SEGMENTS_EMPTY');
  }
  let pen = L.segments[0]!.x;
  const byAbs = new Map<number, { leftPen: number; rightPen: number }>();
  const firstSeen: number[] = [];
  for (let gi = 0; gi < L.glyphs.length; gi++) {
    const g = L.glyphs[gi]!;
    const adv = g.advance;
    const abs = g.absCluster;
    glyphCells.push({ pen, adv, abs, clusterIdx: -1 });
    let e = byAbs.get(abs);
    if (e === undefined) {
      // عناقيد HarfBuzz متجاورة في الخرج (مقيس) — الدمج بالحدّين هنا تحوّط دفاعي
      e = { leftPen: pen, rightPen: pen + adv };
      byAbs.set(abs, e);
      firstSeen.push(abs);
    } else {
      if (pen < e.leftPen) e.leftPen = pen;
      if (pen + adv > e.rightPen) e.rightPen = pen + adv;
    }
    pen += adv;
  }
  // len: قيم abs المميزة تصاعدياً — التالي−abs، وللأخير lineEnd−abs (التبليط المتصاص)
  const absSorted = [...byAbs.keys()].sort((a, b) => a - b);
  const lenOf = new Map<number, number>();
  for (let i = 0; i < absSorted.length; i++) {
    const a = absSorted[i]!;
    const next = i + 1 < absSorted.length ? absSorted[i + 1]! : lineEnd;
    lenOf.set(a, next - a);
  }
  // dir: اتجاه المقطع الحاوي leftPen (نصف مفتوح — الحد المشترك للخلية اليمنى البادئة؛
  // المقاطع بصرية متصادة من المحرك — برهان C02-§2ب-3)
  const segDirOf = (x: number): 'rtl' | 'ltr' => {
    let dir: 'rtl' | 'ltr' = L.segments[0]!.dir;
    for (let si = 0; si < L.segments.length; si++) {
      const s = L.segments[si]!;
      if (x >= s.x - EPS) dir = s.dir;
      else break;
    }
    return dir;
  };
  const clusters: ClusterCell[] = firstSeen.map((abs) => {
    const e = byAbs.get(abs)!;
    return { abs, len: lenOf.get(abs)!, dir: segDirOf(e.leftPen), leftPen: e.leftPen, rightPen: e.rightPen };
  });
  // الترتيب البصري (تحوّط: أول ظهور ≡ ترتيب leftPen مقيساً)
  clusters.sort((a, b) => a.leftPen - b.leftPen || a.abs - b.abs);
  const finalIdx = new Map<number, number>();
  clusters.forEach((c, i) => finalIdx.set(c.abs, i));
  for (const gc of glyphCells) gc.clusterIdx = finalIdx.get(gc.abs)!;
  const lastG = glyphCells[glyphCells.length - 1]!;
  return {
    clusters,
    glyphCells,
    leftEdge: glyphCells[0]!.pen,
    rightEdge: lastG.pen + lastG.adv,
    lineStart,
    lineEnd,
  };
}

/** (2.ج) snap حافة — affinity/boundary من نوعية حد العنقود المتطرف (ق3):
 *  الحفاظ على caretRectAt(hitTest(x)) = x بالضبط (انحراف واعٍ عن affAtEdge
 *  غير المقيس في المسبار — C02-§2ج). عند تعدد المرشحين: أصغر إزاحة (≈ offs[0]). */
function edgeHit(cells: LineCells, li: number, side: 'left' | 'right'): HitTestResult {
  const ref = side === 'left' ? cells.leftEdge : cells.rightEdge;
  const candidates = cells.clusters.filter((g) =>
    Math.abs((side === 'left' ? g.leftPen : g.rightPen) - ref) <= EPS,
  );
  const pool = candidates.length
    ? candidates
    : [side === 'left' ? cells.clusters[0]! : cells.clusters[cells.clusters.length - 1]!];
  let best: HitTestResult | null = null;
  for (const g of pool) {
    const ltr = g.dir === 'ltr';
    const off = side === 'left' ? (ltr ? g.abs : g.abs + g.len) : ltr ? g.abs + g.len : g.abs;
    if (best === null || off < best.offset) {
      best = {
        offset: off,
        line: li,
        affinity: side === 'left' ? (ltr ? 'downstream' : 'upstream') : ltr ? 'upstream' : 'downstream',
        boundary: side === 'left' ? (ltr ? 'leading' : 'trailing') : ltr ? 'trailing' : 'leading',
      };
    }
  }
  return best!;
}

// ── مساعدات caretRectAt ──

/** (ق5) حافة الكتابة من أصل الشريط — الفجوة الوحيدة (مرساة السطر الفارغ) */
function writingEdge(bo: HitBoxOrigin): number {
  const align = bo.align ?? 'start';
  if (align === 'center') return (bo.stripLeft + bo.stripRight) / 2;
  const startEdge = bo.direction === 'rtl' ? bo.stripRight : bo.stripLeft;
  if (align === 'start') return startEdge;
  return bo.direction === 'rtl' ? bo.stripLeft : bo.stripRight;
}

function firstClusterStartingAt(cells: LineCells, off: number): ClusterCell | null {
  for (const c of cells.clusters) if (c.abs === off) return c;
  return null;
}

function lastClusterEndingAt(cells: LineCells, off: number): ClusterCell | null {
  let r: ClusterCell | null = null;
  for (const c of cells.clusters) if (c.abs + c.len === off) r = c;
  return r;
}

function leadingAnchor(cells: LineCells): number {
  const g = firstClusterStartingAt(cells, cells.lineStart);
  return g ? (g.dir === 'ltr' ? g.leftPen : g.rightPen) : cells.leftEdge;
}

function trailingAnchor(cells: LineCells): number {
  const g = lastClusterEndingAt(cells, cells.lineEnd);
  return g ? (g.dir === 'ltr' ? g.rightPen : g.leftPen) : cells.rightEdge;
}

/** (ق7) لا نجاح صامت — نمط unwrapOk (model.ts:281-285) */
function requireOk(layout: LayoutOutcome) {
  if (layout.kind === 'ok') {
    if (layout.lines.length === 0) throw new Error('HITTEST_INTERNAL_NO_LINES');
    return layout;
  }
  if (layout.kind === 'empty') throw new Error('LAYOUT_EMPTY');
  throw new Error(
    `LAYOUT_INVALID: ${layout.issues.map((i) => `${i.code}:${i.field}`).join(', ')}`,
  );
}
