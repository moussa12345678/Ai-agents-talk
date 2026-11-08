// caretModel.ts — نموذج المؤشر (caret model) النقي — FR-T4-013 · PHASE 16
// تنفيذ حرفي لتصميم P16-C01 (لوحة C) · الحاضنة P16-D01 (لوحة D — برهان ما قبل الهبوط).
//
// العقد المعماري (C01 §1.1):
//  · نقية حتمية: استيرادات @shared فقط (أنواع model.ts + دوال unicode.ts) — تعمل في
//    node والرندرر والاختبارات بلا تكيف؛ لا استيراد من جهة main إطلاقاً. اتجاهات الخلايا
//    تُشتق من segments[].dir وحده (قرار C02-§2ب: لا إعادة bidi ولا تبعية main) —
//    يغلق فجوة A03 §5/2 «segments بلا start منطقي» بلا أي تعديل على المحرك.
//  · سياسة الوقوف (UAX#29) من graphemeBoundaries حصراً؛ الهندسة (أين يقع الموقف على
//    المحور) من «خلايا القلم» — النموذج المساوي تماماً لمسبارَي B01/B06 (chainErr
//    ≤ 1e-9 مقيساً) والمُبرهن 526/526 في حاضنة D02 (hitTest.ts clusterCells).
//  · affinity ≡ جانب الحد: upstream=trailing (ختام الـrun/السطر السابق منطقياً) ·
//    downstream=leading (افتتاح اللاحق) — بنية Chromium/Flutter TextAffinity موحَّدة
//    بين حدود الاتجاه داخل السطر وكسور الأسطر بينها (C01 §2.1).
//  · كل الإزاحات منطقية مطلقة (وحدات UTF-16 في النص المنطقي NFC — عقد absCluster/S4-005)؛
//    جسر الأصل↔المنطقي (TextSource.logicalToOriginal) خارج الوحدة. كل قيم x في فضاء
//    القلم نفسه الذي تعيشه PositionedGlyph.x/segment.x (سالب جائز — فيض بلا قصّ: القصّ
//    شأن العرض لا النموذج).
//  · المدخل الخارجي الوحيد غير القابل للاشتقاق: أصل الشريط الكتابي StripOrigin (B06 §7)
//    — يُمرَّر معاملاً صريحاً، لا يُشتق ولا يُخمَّن ولا يُخزَّن (C01 §5).
//  · عقود null موثقة حتمية + رمي واحد فقط: CARET_LAYOUT_INVARIANT عند خرق ثوابت
//    المحرك (فشل صاخب لا صامت — نمط unwrapOk · C01 §1.3 «رمي واحد فقط»).
//
// ── طبقة الاشتقاق الداخلية (نسخة الحاضنة D01 المُصلَحة — منهج D02 المُبرهن) ──
// الإصلاح الجذري (عيب runIntervalsOf القديم): صيغة «s = c0 + glen − L» كانت تفترض
// أن segments[i].text.length = الطول المنطقي للـrun (I4 القديم) — وهذا كذبه الضبط
// بالكاشيدا (P12-C01/D05: run.text يُوسَّع بمحارف U+0640 — مقيس: 19 وحدة نصية مقابل
// 15 منطقية، و«بسـم اللـه الرحـمـن» أنتجت s=−4). المنهج البديل (D02/hitTest.ts:282
// — 526/526 فحصاً مع كاشيدا وليغاتور وحركات): **لا نستعمل نص المقطع في المنطقي قط** —
// بل سلسلة قلم واحدة pen₀ = segments[0].x ثم Σ advance، وخريطة byAbs (leftPen/rightPen
// لكل absCluster)، و**التبليط المتصاص** للمدى المنطقي (القيم المميزة تصاعدياً:
// ce(abs_i) = abs_{i+1}، والأخير lineEnd)، والاتجاه من المقطع الحاوي لـleftPen.
// الثوابت المفترضة عن المحرك (كلها مقيسة 422/422 سطراً فوق الـ110 إدخالات — خرقها =
// CARET_LAYOUT_INVARIANT):
//  I1: glyphs بالترتيب البصري L→R وsegments بالترتيب نفسه متجاورة بلا فجوات/تداخلات
//      (layout.ts:667/697: x += spacedRunW لكل مقطع)، وامتياد سلسلة القلم ≡ امتياد
//      المقاطع (مقطع بلا غليفات أو غليفات خارج مقاطعها يكسر المساواة).
//  I2: كل absCluster ∈ [logicalStart, logicalStart+len) (عقد S4-005/A03 — layout.ts:689).
//  I3: التبليط بعد الفرز يغطي [lineStart,lineEnd) تمتداً (أول قيمة مميزة = lineStart
//      — قياس A03 §4د 33/33 + الفحص الشامل للحاضنة: 422/422).
//  I4: pen₀ = segments[0].x وpen_{k+1} = pen_k + advance_k (B06 §10: chainErr ≤ 1e-9).
//  I5: حواف الـruns ⊆ وقفات الجرافيم (W1 يمنع انفصال علامة عن قاعدتها — B04 §6).
import type { LayoutOutcome, LineLayout, TextLayoutResult } from '../typesetting/model';
import { graphemeBoundaries, hasVisibleInk } from '../domain/unicode';

// ─────────────────────────── الأنواع المصدَّرة (C01 §1.2 — حرفياً) ───────────────────────────

/** انتماء الحد عند الازدواج — بنية Chromium/Flutter TextAffinity.
 *  upstream  = الحد «خلفيّ» منطقياً (ختام الـrun/السطر السابق) ≡ جانب trailing
 *  downstream = الحد «أماميّ» منطقياً (افتتاح الـrun/السطر اللاحق) ≡ جانب leading */
export type CaretAffinity = 'upstream' | 'downstream';

/** الجانب الهندسي للحد: خلفي = حافة ختام عنقود off−1 · أمامي = حافة افتتاح عنقود off */
export type BoundarySide = 'trailing' | 'leading';

export type MoveDirection = 'left' | 'right';
export type VerticalDirection = 'up' | 'down';

/** تصنيف الوقفة — كل قيمة مقيسة أو مبرهنة (شجرة القرار أدناه) */
export type StopKind =
  | 'line-start'          // off = logicalStart (أمامي فقط)
  | 'line-end'            // off = logicalStart+len (خلفي فقط)
  | 'intra-run'           // مرساتا الحد تتطابقان هندسياً (≤EPS)
  | 'direction-junction'  // مرساة الخلفية ≠ الأمامية — حد اتجاه (dual)
  | 'intra-cluster'       // وقفة داخل عنقود HB دامج لجرافيمين — استيفاء ليغاتوري
  | 'inkless'             // وقفة جرافيم بلا حبر داخل خلية (ignorable أسقطها HB)
  | 'edge-fallback'       // لا خلايا أصلاً — حافة الـrun المنطقي/أصل الشريط
  | 'empty-line';         // سطر فارغ (خلايا=0)

/** أصل الشريط الكتابي — المدخل الوحيد غير القابل للاشتقاق من LineLayout (B06 §7):
 *  x حافة بدء الكتابة (RTL: يمين الشريط = box.w−pad.right · LTR: pad.left) — يحسبه المستدعي */
export interface StripOrigin { writingEdgeX: number }

export interface CaretOptions { stripOrigin?: StripOrigin; eps?: number }

/** سجل وقفة واحدة في جدول الحدود */
export interface CaretStop {
  off: number;               // إزاحة UTF-16 منطقية مطلقة (حد جرافيم حصراً)
  trailX: number | null;     // مرساة خلفية — حافة ختام عنقود off−1 (تتبع اتجاه run العنقود)
  leadX: number | null;      // مرساة أمامية — حافة افتتاح عنقود off
  dual: boolean;             // trailX≠leadX بفارق > EPS — حد اتجاه (حالة affinity)
  x: number;                 // مرساة الافتراضي downstream: leadX ?? trailX ?? fallback (NaN لو تعذّر كلاهما)
  kind: StopKind;
}

/** موضع مؤشر كامل — قيمة الإرجاع الموحدة لكل الدوال الموضعية */
export interface CaretAnchor {
  offset: number;
  affinity: CaretAffinity;   // بعد التقييد إلى الجانب المتاح
  boundary: BoundarySide;    // trailing|leading — المرادف الهندسي لـaffinity
  x: number;                 // فضاء القلم (سالب جائز — spill)
  line: number;              // فهرس السطر
  baselineY: number;         // من LineLayout.baselineY (NaN للمستند الفارغ فقط)
}

/** عضو مجموعة مراسٍ (لمشي الأسهم وhit-test — B06) */
export interface AnchorMember { off: number; side: BoundarySide; edge: 'L' | 'R' }

/** مجموعة مراسٍ متشاركة x (تصادم/التصاق) — مرتبة L→R */
export interface AnchorGroup { x: number; members: AnchorMember[] }

/** مدخل التخطيط: ناتج المحرك الصالح أو المغلَّف بـkind:'ok' */
export type CaretLayoutInput = TextLayoutResult | LayoutOutcome;

/** تفريق عائم موثق (نفس مقياس المسبار B01: EPS=0.02px) */
export const CARET_EPS = 0.02;

// ─────────────────────────── البنى الداخلية (غير مصدَّرة) ───────────────────────────

/** خلية قلم عنقود واحد (نموذج B06 §10/D02-clusterCells):
 *  cs = absCluster · [cs,ce) = مداه المنطقي بالتبليط المتصاص (يبتلع وحدات الحركات/
 *  الكاشيدا/الignorable الممتصة — لا مفتاح لها) · [L,R] = صندوق قلمه على محور السطر */
interface ClusterCell { cs: number; ce: number; L: number; R: number; dir: 'rtl' | 'ltr' }

/** مقطع run-زائف مشتق من الخلايا (مجموعة خلايا متصاعدة بصرياً بنفس الاتجاه):
 *  مداه المنطقي [min(abs), max(abs)+len(maxAbs)) وامتداده القلمي [minL, maxR) —
 *  يُستعمل لحافة fallback الدفاعية عند غياب الخلايا (C01 §1.4-ج) */
interface RunInterval { start: number; end: number; dir: 'rtl' | 'ltr'; L: number; R: number }

/** نموذج السطر المشتق كاملاً — يُبنى مرة لكل نداء (ذاكرة عابرة O(G+U) — C01 §7) */
interface LineModel {
  line: LineLayout;
  start: number;
  end: number;
  runs: RunInterval[];
  cells: ClusterCell[];
  /** خلية كل وحدة سطر (فهرس نسبي لبداية السطر) — undefined = وحدة بلا خلية (دفاعي) */
  unitToCell: Array<ClusterCell | undefined>;
  stops: CaretStop[];
}

/** رمي الثابت الوحيد — خرق I1–I5 (C01 §1.3/§1.4): فشل صاخب لا صامت.
 *  الرسالة بالاسم الحرفي CARET_LAYOUT_INVARIANT فقط («رمي واحد فقط» — عقد C01 §1.3
 *  وفحص المسبار §8 بمطابقة تامة)؛ تمييز المواقع في تعليقاتها لا في نصها. */
function invariant(): never {
  throw new Error('CARET_LAYOUT_INVARIANT');
}

/** تفريق سلسلة القلم/المقاطع (السلسلة مبرهنة ≤1e-9 — B06 §10 — هامش ألف ضعف) */
const CHAIN_EPS = 1e-6;

// ─────────────────────────── (أ) clusterCellsOf — خلايا القلم (C01 §1.4-ب · منهج D02) ───────────────────────────

/** اتجاه المقطع الحاوي للقلم x (نصف مفتوح — الحد المشترك ملك الخلية البادئة يميناً):
 *  المقاطع بصرية تصاعدية من المحرك (I1) — برهان C02-§2ب-3 */
function segDirOf(line: LineLayout, x: number): 'rtl' | 'ltr' {
  let dir: 'rtl' | 'ltr' = line.segments[0]!.dir;
  for (let si = 0; si < line.segments.length; si++) {
    const s = line.segments[si]!;
    if (x >= s.x - CHAIN_EPS) dir = s.dir;
    else break;
  }
  return dir;
}

/** بناء خلايا عناقيد السطر — O(G + K·logK) بمرور واحد (G غليفات · K عناقيد):
 *  pen₀ = segments[0].x (المصدر الوحيد لسلسلة القلم — PositionedGlyph.x حبرٌ لا قلم!)،
 *  الخريطة byAbs تمدّد [L,R] بكل غليفات العنقود (الكاشيدا/النقاط/الحركات الصفرية)،
 *  المدى المنطقي من التبليط المتصاص للقيم المميزة (A03 §4د — المقيس 422/422)،
 *  والاتجاه من المقطع الحاوي لـleftPen. الرميات: I1 (تعاقب/امتداد المقاطع، غليفات
 *  بلا مقاطع أو مقاطع بلا غليفات) · I2 (abs خارج السطر) · I3 (التغطية الكاملة). */
function clusterCellsOf(line: LineLayout): ClusterCell[] {
  const glyphs = line.glyphs;
  if (glyphs.length === 0) {
    // مقاطع بلا غليفات أيّاً كان عرضها = خرق I1 الصاخب («run صفري-الغليفات» — C01 §1.4-أ)؛
    // لا مقاطع ولا غليفات = سطر بلا خلايا (فارغ أو نص أسقطه المشكّل كله) — وقفات fallback
    if (line.segments.length > 0) invariant();
    return [];
  }
  if (line.segments.length === 0) invariant(); // غليفات بلا مقاطع — مستحيل بنيوياً (I1)
  const lineStart = line.logicalStart;
  const lineEnd = lineStart + line.text.length;

  // سلسلة القلم الواحدة (I4) + خريطة العناقيد + حراسة المدى (I2)
  let pen = line.segments[0]!.x;
  let totalAdv = 0;
  const byAbs = new Map<number, { L: number; R: number }>();
  const firstSeen: number[] = [];
  for (let gi = 0; gi < glyphs.length; gi++) {
    const g = glyphs[gi]!;
    const adv = g.advance;
    const abs = g.absCluster;
    if (abs < lineStart || abs >= lineEnd) invariant(); // I2
    let e = byAbs.get(abs);
    if (e === undefined) {
      // عناقيد HarfBuzz متجاورة في الخرج (مقيس) — التمديد بالحدّين هنا تحوّط دفاعي
      e = { L: pen, R: pen + adv };
      byAbs.set(abs, e);
      firstSeen.push(abs);
    } else {
      if (pen < e.L) e.L = pen;
      if (pen + adv > e.R) e.R = pen + adv;
    }
    pen += adv;
    totalAdv += adv;
  }

  // I1: المقاطع بصرية متجاورة L→R وامتياد سلسلة القلم ≡ امتياد المقاطع —
  // مقطع بلا غليفات (يوسّع الامتياد بلا قلم) أو غليفات خارج مقاطعها يكسر المساواة
  let spanEnd = line.segments[0]!.x;
  for (let si = 0; si < line.segments.length; si++) {
    const s = line.segments[si]!;
    if (Math.abs(s.x - spanEnd) > CHAIN_EPS) invariant();
    spanEnd = s.x + s.width;
  }
  if (Math.abs(line.segments[0]!.x + totalAdv - spanEnd) > CHAIN_EPS) invariant();

  // التبليط المتصاص (A03 §4د/D02): القيم المميزة تصاعدياً — ce(abs_i) = abs_{i+1}
  // والأخير lineEnd−abs (يبتلع الذيل: حركات ممتصة · ZWSP · كاشيدا الرقعة).
  // التغطية (I3): المجموع يجب أن يغطي [lineStart,lineEnd) — أول قيمة = lineStart
  const absSorted = [...byAbs.keys()].sort((a, b) => a - b);
  if (absSorted[0]! !== lineStart) invariant();
  const cells: ClusterCell[] = [];
  for (let i = 0; i < absSorted.length; i++) {
    const a = absSorted[i]!;
    const ce = i + 1 < absSorted.length ? absSorted[i + 1]! : lineEnd;
    const e = byAbs.get(a)!;
    cells.push({ cs: a, ce, L: e.L, R: e.R, dir: segDirOf(line, e.L) });
  }
  cells.sort((a, b) => a.L - b.L || a.cs - b.cs); // الترتيب البصري L→R (أول ظهور ≡ leftPen مقيساً)
  return cells;
}

// ─────────────────────────── (ب) runIntervalsOf — runs-الزائفة من الخلايا (C01 §1.4-أ المُصلَحة) ───────────────────────────

/** اشتقاق مقاطع الـruns من الخلايا وحدها (بلا visualRuns وبلا نص المقاطع — جذر إصلاح
 *  الكاشيدا): مجموعات خلايا متصاعدة بصرياً بنفس الاتجاه؛ مداها المنطقي [min(abs),
 *  max(abs)+len(maxAbs)) وامتدادها القلمي [minL, maxR). خدمة حافة fallback الدفاعية. */
function runIntervalsOf(cells: ClusterCell[]): RunInterval[] {
  const runs: RunInterval[] = [];
  for (const c of cells) {
    const last = runs[runs.length - 1];
    if (last !== undefined && last.dir === c.dir) {
      if (c.cs < last.start) last.start = c.cs;
      if (c.ce > last.end) last.end = c.ce;
      if (c.L < last.L) last.L = c.L;
      if (c.R > last.R) last.R = c.R;
    } else {
      runs.push({ start: c.cs, end: c.ce, dir: c.dir, L: c.L, R: c.R });
    }
  }
  return runs;
}

/** خريطة الوحدة→الخلية (O(U)) — أساس تفرّق وقفة-داخل-خلية عن حد-بين-خليتين.
 *  مع التغطية الصارمة (I3) كل وحدة داخل [lineStart,lineEnd) تجد خليتها؛ الوحدات
 *  خارج مدى الخلايا (لا تقع مع محرك صالح) تبقى undefined — دفاعي. */
function buildUnitToCell(line: LineLayout, cells: ClusterCell[]): Array<ClusterCell | undefined> {
  const start = line.logicalStart;
  const u2c: Array<ClusterCell | undefined> = new Array(line.text.length);
  for (const c of cells) {
    for (let u = c.cs; u < c.ce; u++) {
      const idx = u - start;
      if (idx >= 0 && idx < u2c.length) u2c[idx] = c;
    }
  }
  return u2c;
}

// ─────────────────────────── (ج) شجرة قرار الوقفة (C01 §1.4-ج — قلب deriveStops) ───────────────────────────

/** حافة fallback عند غياب الخلايا (دفاعي — I3 يمنع وقوعه مع المحرك الحقيقي):
 *  حافة آخر run منطقي المواجهة للأمام إن كانت الوقفة تلي نهايته، وإلا حافة أول run
 *  المواجهة للخلف (من امتياد الـrun-الزائف القلمي). لا runs وأصل شريط ⟵ writingEdgeX ·
 *  وإلا null (x=NaN عند المستدعي). */
function runEdgeFallback(runs: RunInterval[], off: number, opts?: CaretOptions): number | null {
  if (runs.length === 0) return opts?.stripOrigin ? opts.stripOrigin.writingEdgeX : null;
  const byStart = [...runs].sort((a, b) => a.start - b.start || a.end - b.end);
  let prev: RunInterval | null = null;
  for (const r of byStart) if (r.end <= off) prev = r;
  if (prev !== null) return prev.dir === 'rtl' ? prev.L : prev.R; // الحافة المواجهة للأمام المنطقي
  const first = byStart[0]!;
  return first.dir === 'rtl' ? first.R : first.L; // الحافة المواجهة للخلف المنطقي
}

/** بناء نموذج السطر كاملاً (وقفات + خلايا + runs) — مشترك بين كل الدوال */
function buildLineModel(line: LineLayout, opts?: CaretOptions): LineModel {
  const eps = opts?.eps ?? CARET_EPS;
  const start = line.logicalStart;
  const end = start + line.text.length;
  const cells = clusterCellsOf(line);
  const runs = runIntervalsOf(cells);
  const unitToCell = buildUnitToCell(line, cells);

  // السطر الفارغ (لا خلايا ولا مقاطع): وقفة وحيدة عند أصل حافة الكتابة (B06 §7)
  if (line.text.length === 0) {
    const x = opts?.stripOrigin ? opts.stripOrigin.writingEdgeX : NaN;
    return { line, start, end, runs, cells, unitToCell, stops: [{ off: start, trailX: null, leadX: null, dual: false, x, kind: 'empty-line' }] };
  }

  // السياسة: قائمة الوقفات = graphemeBoundaries حصراً (UAX#29 — B04 §4.1)؛
  // absCluster/خلايا HB = الهندسة حصراً — لا نستشير HB في الوقفات قط (حدود HB-فقط
  // كZWNJ تُتجاوز مجاناً بالبنية).
  const stops: CaretStop[] = [];
  for (const b of graphemeBoundaries(line.text)) {
    const off = b + start;
    const cA = off < end ? unitToCell[off - start] : undefined; // خلية الوحدة off
    const cB = off > start ? unitToCell[off - 1 - start] : undefined; // خلية الوحدة off−1

    if (cA !== undefined && cA === cB) {
      // ── فرع 1: وقفة داخل خلية (عنقود HB واحد يبتلع حد جرافيمين) ──
      const slice = line.text.slice(off - start, cA.ce - start);
      let x: number;
      let kind: StopKind;
      if (!hasVisibleInk(slice)) {
        x = cA.dir === 'ltr' ? cA.R : cA.L; // الحافة الأمامية للخلية الحاضنة (ZWSP ذيلية: T2-27@4)
        kind = 'inkless';
      } else {
        // استيفاء ليغاتوري خطي — عين صيغة Chromium XPositionForOffset (B04 §4.3)
        const span = cA.ce - cA.cs;
        x = span > 0 ? cA.L + ((off - cA.cs) / span) * (cA.R - cA.L) : cA.L;
        kind = 'intra-cluster';
      }
      stops.push({ off, trailX: x, leadX: x, dual: false, x, kind });
      continue;
    }

    // ── فرع 2: حد بين خليتين (أو طرف سطر) ──
    const trailX = cB !== undefined ? (cB.dir === 'ltr' ? cB.R : cB.L) : null; // ختام off−1 المواجه للأمام المنطقي
    const leadX = cA !== undefined ? (cA.dir === 'ltr' ? cA.L : cA.R) : null; // افتتاح off المواجه للخلف المنطقي
    let kind: StopKind;
    if (off === start) kind = 'line-start';
    else if (off === end) kind = 'line-end';
    else if (trailX !== null && leadX !== null) kind = Math.abs(leadX - trailX) <= eps ? 'intra-run' : 'direction-junction';
    else kind = 'edge-fallback';
    const fb = trailX === null && leadX === null ? runEdgeFallback(runs, off, opts) : null;
    const x = leadX ?? trailX ?? fb ?? NaN;
    stops.push({ off, trailX, leadX, dual: kind === 'direction-junction', x, kind });
  }
  return { line, start, end, runs, cells, unitToCell, stops };
}

// ─────────────────────────── (د) visualAnchorGroups — تجميع المراسي (C01 §1.4-د) ───────────────────────────

/** الجانب البصري (حافة الخلية) الذي أتت منه المرساة — قاعدة walkPick لمشي الأسهم */
function memberEdge(cell: ClusterCell | undefined, side: BoundarySide): 'L' | 'R' {
  const ltr = cell !== undefined && cell.dir === 'ltr';
  if (side === 'trailing') return ltr ? 'R' : 'L'; // ختام LTR=يمين · ختام RTL=يسار
  return ltr ? 'L' : 'R'; // افتتاح LTR=يسار · افتتاح RTL=يمين
}

// ─────────────────────────── العقد المصدَّر (C01 §1.3 — التوقيعات حرفياً) ───────────────────────────

/** جدول حدود السطر (وقفات UAX#29 + مراسي القلم) — O(glyphs+units).
 *  lineIndex مقبول لتوازي مواقع الاستدعاء (الوقفات محلية للسطر لا تعتمد عليه). */
export function deriveStops(line: LineLayout, lineIndex: number, opts?: CaretOptions): CaretStop[] {
  void lineIndex;
  return buildLineModel(line, opts).stops;
}

/** مجموعات المراسي البصرية L→R (لاختبارات جداول B01 وhit-test لوحة B06 ومشي الأسهم):
 *  لكل وقفة مرساتان محتملتان {off, side, x}؛ تُرتَّب بـ(x, off, sideRank: trailing<leading)
 *  ثم تُجمَّع المتقاربات ≤eps في AnchorGroup واحدة (تصادم/التصاق حدّين عند نفس x). */
export function visualAnchorGroups(line: LineLayout, opts?: CaretOptions): AnchorGroup[] {
  const eps = opts?.eps ?? CARET_EPS;
  const m = buildLineModel(line, opts);
  interface Entry { x: number; off: number; side: BoundarySide; edge: 'L' | 'R' }
  const entries: Entry[] = [];
  for (const s of m.stops) {
    if (s.kind === 'empty-line') {
      if (Number.isFinite(s.x)) entries.push({ x: s.x, off: s.off, side: 'leading', edge: 'R' });
      continue;
    }
    if (s.trailX !== null) {
      entries.push({ x: s.trailX, off: s.off, side: 'trailing', edge: memberEdge(m.unitToCell[s.off - 1 - m.start], 'trailing') });
    }
    if (s.leadX !== null) {
      entries.push({ x: s.leadX, off: s.off, side: 'leading', edge: memberEdge(m.unitToCell[s.off - m.start], 'leading') });
    }
    if (s.trailX === null && s.leadX === null && Number.isFinite(s.x)) {
      entries.push({ x: s.x, off: s.off, side: 'leading', edge: 'R' }); // edge-fallback — عضو وحيد
    }
  }
  entries.sort((a, b) => a.x - b.x || a.off - b.off || (a.side === 'trailing' ? 0 : 1) - (b.side === 'trailing' ? 0 : 1));
  const groups: AnchorGroup[] = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last !== undefined && Math.abs(last.x - e.x) <= eps) last.members.push({ off: e.off, side: e.side, edge: e.edge });
    else groups.push({ x: e.x, members: [{ off: e.off, side: e.side, edge: e.edge }] });
  }
  return groups;
}

/** فك مدخل التخطيط إلى أسطر (TextLayoutResult المجرد ≡ kind:'ok' ضمناً) */
function linesOfLayout(layout: CaretLayoutInput): LineLayout[] | 'empty' | 'invalid' {
  if ('kind' in layout) {
    if (layout.kind === 'ok') return (layout as TextLayoutResult).lines;
    return layout.kind; // 'empty' | 'invalid'
  }
  return (layout as TextLayoutResult).lines;
}

/** (هـ) البحث عن السطر (C01 §1.4-هـ): مرشح واحد ⟵ هو · مرشحان متجاوران ⟵ affinity
 *  (upstream→الأول/downstream→الثاني) · صفر/أكثر ⟵ null (دفاعياً). */
function findLine(lines: LineLayout[], offset: number, affinity: CaretAffinity): number | null {
  const cand: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i]!;
    if (offset >= L.logicalStart && offset <= L.logicalStart + L.text.length) cand.push(i);
  }
  if (cand.length === 1) return cand[0]!;
  if (cand.length === 2 && cand[1] === cand[0]! + 1) return affinity === 'upstream' ? cand[0]! : cand[1]!;
  return null;
}

/** مرساة من عضو مجموعة — affinity مشتقة من side (trailing→upstream · leading→downstream) */
function anchorOfMember(lines: LineLayout[], li: number, group: AnchorGroup, m: AnchorMember): CaretAnchor {
  return {
    offset: m.off,
    affinity: m.side === 'trailing' ? 'upstream' : 'downstream',
    boundary: m.side,
    x: group.x,
    line: li,
    baselineY: lines[li]!.baselineY,
  };
}

/** مرساة موضع (offset[, affinity]) → إحداثيات الرسم — null للأخطاء الموثقة:
 *  مدخل invalid · offset خارج [0,len] · offset ليس وقفة جرافيم (داخل عنقود) ·
 *  سطر فارغ/مستند فارغ بلا opts.stripOrigin · مرساة غير قابلة للحل هندسياً (NaN). */
export function caretAnchor(
  layout: CaretLayoutInput, offset: number, affinity?: CaretAffinity, opts?: CaretOptions,
): CaretAnchor | null {
  const lines = linesOfLayout(layout);
  const aff = affinity ?? 'downstream'; // عرف Chromium لـPosition غير المحدد (C01 §2.2)
  if (lines === 'invalid') return null;
  if (lines === 'empty') {
    if (offset !== 0) return null;
    const x = opts?.stripOrigin ? opts.stripOrigin.writingEdgeX : null;
    if (x === null) return null;
    const boundary: BoundarySide = aff === 'upstream' ? 'trailing' : 'leading';
    return { offset: 0, affinity: aff, boundary, x, line: 0, baselineY: NaN };
  }
  const li = findLine(lines, offset, aff);
  if (li === null) return null;
  const line = lines[li]!;
  const stops = buildLineModel(line, opts).stops;
  const stop = stops.find((s) => s.off === offset);
  if (stop === undefined) return null; // داخل جرافيم — «الوحدات داخل الجرافيم ليست مواقف مؤشر» (B01 §س)

  let side: BoundarySide;
  let x: number;
  if (stop.kind === 'line-start') {
    side = 'leading'; // طرفا السطر يفرضان جانبهما (C01 §2.2)
    x = stop.leadX ?? stop.x;
  } else if (stop.kind === 'line-end') {
    side = 'trailing';
    x = stop.trailX ?? stop.x;
  } else if (stop.kind === 'empty-line') {
    const ox = opts?.stripOrigin ? opts.stripOrigin.writingEdgeX : null;
    if (ox === null) return null;
    side = 'leading';
    x = ox;
  } else {
    side = aff === 'upstream' ? 'trailing' : 'leading';
    x = side === 'trailing' ? (stop.trailX ?? stop.leadX ?? stop.x) : (stop.leadX ?? stop.trailX ?? stop.x);
  }
  if (!Number.isFinite(x)) return null;
  return {
    offset,
    affinity: side === 'trailing' ? 'upstream' : 'downstream',
    boundary: side,
    x,
    line: li,
    baselineY: line.baselineY,
  };
}

/** (و) اختيار عضو الحافة عند المشي (C01 §1.4-و): عند تجمّع x مشترك أصدِر مرساة الكتلة
 *  الخارِجة حصراً — R عند المشي يميناً وL يساراً (ENTRY/EXIT — visual_caret_movement.cc). */
function walkPick(group: AnchorGroup, dir: MoveDirection): AnchorMember {
  const want = dir === 'right' ? 'R' : 'L';
  return group.members.find((mem) => mem.edge === want) ?? group.members[0]!; // تعادل أحادي العضو
}

/** حركة بصرية بمقدار عنقود (ArrowLeft/Right) — قاعدة ENTRY/EXIT المقيسة؛ تثبيت عند حدّ
 *  المستند (إعادة الموضع الحالي — idempotent). null لمدخل غير قابل للحل فقط. */
export function moveVisual(
  layout: CaretLayoutInput, offset: number, dir: MoveDirection, affinity?: CaretAffinity, opts?: CaretOptions,
): CaretAnchor | null {
  const cur = caretAnchor(layout, offset, affinity, opts);
  if (cur === null) return null;
  const lines = linesOfLayout(layout);
  if (lines === 'invalid' || lines === 'empty') return cur; // مستند فارغ — تثبيت

  const groups = visualAnchorGroups(lines[cur.line]!, opts);
  const step = dir === 'right' ? 1 : -1;
  // حلّ الموضع الحالي إلى (groupIndex): عضو الجانب المطلوب، وإلا أي عضو للإزاحة (دفاعي)
  let gi = -1;
  for (let i = 0; i < groups.length; i++) {
    if (groups[i]!.members.some((mem) => mem.off === offset && mem.side === cur.boundary)) { gi = i; break; }
  }
  if (gi < 0) {
    for (let i = 0; i < groups.length; i++) {
      if (groups[i]!.members.some((mem) => mem.off === offset)) { gi = i; break; }
    }
  }
  if (gi < 0) return null; // دفاعي — المرساة حُلّت لكن لا مجموعة تحملها

  const target = gi + step;
  if (target >= 0 && target < groups.length) {
    const g = groups[target]!;
    return anchorOfMember(lines, cur.line, g, walkPick(g, dir));
  }
  // عند حافة السطر: انتقل إلى السطر المجاور — مجموعته القصوى المقابلة (الأولى عند
  // right/الأخيرة عند left) بنفس walkPick؛ لا مجاور ⟵ تثبيت (حدّ المستند)
  const nli = cur.line + step;
  if (nli < 0 || nli >= lines.length) return cur;
  const ngroups = visualAnchorGroups(lines[nli]!, opts);
  if (ngroups.length === 0) return cur; // سطر فارغ بلا أصل — لا مراسٍ للهبوط
  const tgroup = step === 1 ? ngroups[0]! : ngroups[ngroups.length - 1]!;
  return anchorOfMember(lines, nli, tgroup, walkPick(tgroup, dir));
}

/** حركة عمودية (ArrowUp/Down) — أقرب حد أفقي بالسطر الهدف (مقيس B01 §4):
 *  المرشحون كل مراسٍ (وقفة×جانب) للسطر الهدف ذات x محدد (سطر فارغ بلا أصل ⟵ تثبيت)؛
 *  التعادل: (|Δx|، |off−offset|، off، side). */
export function moveVertical(
  layout: CaretLayoutInput, offset: number, dir: VerticalDirection, affinity?: CaretAffinity, opts?: CaretOptions,
): CaretAnchor | null {
  const cur = caretAnchor(layout, offset, affinity, opts);
  if (cur === null) return null;
  const lines = linesOfLayout(layout);
  if (lines === 'invalid' || lines === 'empty') return cur;

  const nli = cur.line + (dir === 'down' ? 1 : -1);
  if (nli < 0 || nli >= lines.length) return cur; // تثبيت عند حدّ المستند رأسياً
  const groups = visualAnchorGroups(lines[nli]!, opts);
  let best: { g: AnchorGroup; m: AnchorMember } | null = null;
  let bestKey: number[] | null = null;
  for (const g of groups) {
    if (!Number.isFinite(g.x)) continue;
    for (const m of g.members) {
      const key = [Math.abs(g.x - cur.x), Math.abs(m.off - offset), m.off, m.side === 'trailing' ? 0 : 1];
      if (bestKey === null || key[0]! < bestKey[0]! || (key[0]! === bestKey[0]! && (
        key[1]! < bestKey[1]! || (key[1]! === bestKey[1]! && (
          key[2]! < bestKey[2]! || (key[2]! === bestKey[2]! && key[3]! < bestKey[3]!)
        ))
      ))) {
        best = { g, m };
        bestKey = key;
      }
    }
  }
  if (best === null) return cur; // سطر الهدف بلا مراسٍ (فارغ بلا أصل) — تثبيت
  return anchorOfMember(lines, nli, best.g, best.m);
}

/** Home/End — الحدان البصريان القصويان للسطر مهما كان اتجاه الفقرة (B01 §1):
 *  home = طرف مشي ArrowLeft · end = طرف مشي ArrowRight. سطر فارغ: كلاهما مرساة أصل
 *  الشريط (boundary='leading'، affinity='downstream'). null لفهرس خارج النطاق أو
 *  سطر فارغ بلا أصل. */
export function homeEnd(
  layout: CaretLayoutInput, line: number, which: 'home' | 'end', opts?: CaretOptions,
): CaretAnchor | null {
  const lines = linesOfLayout(layout);
  if (lines === 'invalid') return null;
  if (lines === 'empty') return line === 0 ? caretAnchor(layout, 0, 'downstream', opts) : null;
  if (line < 0 || line >= lines.length) return null;
  const groups = visualAnchorGroups(lines[line]!, opts);
  if (groups.length === 0) return null; // سطر فارغ بلا أصل شريط
  const g = which === 'home' ? groups[0]! : groups[groups.length - 1]!;
  return anchorOfMember(lines, line, g, walkPick(g, which === 'home' ? 'left' : 'right'));
}

// ─────────────────────────── (ط) wordBoundary — حدود الكلمات UAX#29 (C01 §1.4-ط) ───────────────────────────

/** Intl.Segmenter('ar', word) كسولةً مفردةً (نمط unicode.ts:18) — الحالة الوحيدة على
 *  مستوى الوحدة؛ حتميتها مرهونة بإصدار ICU (مثبت في CI) — ولهذا تُختبر السياسة ضد
 *  Intl لا ضد لقطات HB (الحارس B04 §5.6). */
let wordSegmenter: Intl.Segmenter | null = null;

interface WordSeg { index: number; len: number; isWordLike: boolean }

function segmentWords(text: string): WordSeg[] {
  if (text.length === 0) return [];
  if (typeof Intl.Segmenter === 'undefined') {
    return []; // احتياط موثق منقوص التكافؤ — يُعالج في wordBoundary مباشرة
  }
  if (wordSegmenter === null) wordSegmenter = new Intl.Segmenter('ar', { granularity: 'word' });
  const out: WordSeg[] = [];
  for (const s of wordSegmenter.segment(text)) {
    out.push({ index: s.index, len: s.segment.length, isWordLike: s.isWordLike === true });
  }
  return out;
}

function isWs(ch: string | undefined): boolean {
  return ch !== undefined && /\s/u.test(ch);
}

/** حدود الكلمات (Ctrl+Arrows) — بدائية نصية نقية بلا تخطيط؛ الإزاحات منطقية والكلمة
 *  قد تعبر حدود runs (B01 §1). raw: أصغر/أكبر حد بعد/قبل offset (تثبيت عند الطرفين).
 *  skipSeparators:true يرشّح الأهداف اتجاهياً إلى حدود الكلمات: يميناً بدايات مقاطع
 *  isWordLike (الهبوط على بداية الكلمة التالية متخطياً الفواصل) ويساراً نهاياتها.
 *  احتياط غياب Intl.Segmenter: حدود عند مسارات الفراغات — موثق منقوص التكافؤ. */
export function wordBoundary(
  text: string, offset: number, dir: MoveDirection, opts?: { skipSeparators?: boolean },
): number {
  const len = text.length;
  if (len === 0) return 0;
  const off = Math.min(Math.max(offset, 0), len);
  const skip = opts?.skipSeparators === true;
  const segs = segmentWords(text);
  let targets: number[];

  if (segs.length > 0) {
    // الحدود = {0} ∪ نهايات المقاطع
    const bounds = [0, ...segs.map((s) => s.index + s.len)];
    if (!skip) {
      targets = [...new Set(bounds)].sort((a, b) => a - b);
    } else {
      const t = new Set<number>();
      for (const s of segs) {
        if (!s.isWordLike) continue;
        t.add(dir === 'right' ? s.index : s.index + s.len); // يميناً بدايات · يساراً نهايات
      }
      targets = [...t].sort((a, b) => a - b);
    }
  } else {
    // احتياط موثق: حدود عند انتقالات الفراغ/الحرف (منقوص التكافؤ — بلا isWordLike)
    const t: number[] = [0];
    for (let b = 1; b <= len; b++) {
      if (isWs(text[b - 1]) !== isWs(text[b])) t.push(b);
    }
    if (!t.includes(len)) t.push(len);
    targets = [...new Set(t)].sort((a, b) => a - b);
    if (skip) {
      targets = targets.filter((b) => (dir === 'right' ? !isWs(text[b]) : !isWs(text[b - 1])));
      if (targets.length === 0) targets = [dir === 'right' ? len : 0];
    }
  }

  if (dir === 'right') {
    for (const t of targets) if (t > off) return t;
    return len; // تثبيت عند الطرف
  }
  for (let i = targets.length - 1; i >= 0; i--) {
    if (targets[i]! < off) return targets[i]!;
  }
  return 0; // تثبيت عند الطرف
}
