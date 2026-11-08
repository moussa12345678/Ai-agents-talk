// STAGE 04 · PHASE 13 — هندسة الفقاعة النقية (FR-T4-009 · S4-007 · ADR-0015)
// ------------------------------------------------------------------------
// مصدر حقيقة «المنطقة القابلة للكتابة» من هندسة inscribed: كل شكل (مضلع/
// قطع ناقص/مستطيل) يُشتق منه مستطيل داخلي يُعبر عنه **حشية رباعية محسوبة**
// داخل bbox (قرار C01-1: box=bbox يبقى والمحرك صفر تعديل — برهان E01 57/57:
// padding يدخل layout() منذ P12 فالأسطر تزاح ذاتياً داخل inscribed والتصدير
// يرسي عند bbox فالنص يقع هندسياً داخل الشكل — مصدر واحد بلا انزياح).
//
// نقاء الوحدة عقد: بلا خطوط/WASM/DOM/async — Math فقط (نمط kashida.ts) —
// فتُختبر بلا ShapingService إطلاقاً (bubbleShape.test.ts — 64 it).
//
// سلسلة السقوط (C07): polygon فاسد/غائب ⇒ null (لا-op — مسار P12 بالبت
// والبصمة c79bc61b لا تتحرك — F02) · انهيار التآكل (a≤p أو منطقة أضيق من
// 2p) ⇒ مجاميع رباعية تساوي الأبعاد ⇒ ww=0/wh=0 ⇒ بوابة PADDING_EXCEEDS_BOX
// القائمة (validation.ts:278 — المساواة بالضبط l+r>=w) تشتعل ذاتياً وتعود
// kind:'invalid' من layout() — حارس غير مدمّر (لا كتابة، إعلان فقط).
//
// التصنيف عمياء للنوع (D04): لا فرع ellipse من التصنيف — الطبيعية تصل من
// الكشف مضلعاً 24 رأساً (deriveDetectionPolygon في maskOps — D05/E04)؛
// المستطيل-الفعل يُعترض rect قبل الراستر (هوية {0,0,0,0} بالبت — F07 أ-٢).
//
// الكاش (F04): insc:v1 على مستوى الوحدة — سقف 1024 إدخالاً FIFO
// (≈123KB) + Object.freeze عند الإدراج (عقد === بلا طفرة تسرب) — fontSize
// محظور من المفتاح عمداً (0 إصابة لو دخل — A07). الحتمية بتّية (D07: fnv
// متطابق عبر العمليات).
import type { Padding } from './model';
import type { BBox } from '../domain/types';

/** الشكل القابل للكتابة المشتق من المنطقة (D01 §1 — التوقيع الشكل-أول). */
export type WritableShape =
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'ellipse'; a: number; b: number; cx: number; cy: number }
  | { kind: 'polygon'; pts: ReadonlyArray<readonly [number, number]> };

/** خيارات الاشتقاق: حشية المستخدم (تُدمج بالأقصى) + خطوة الشبكة الاختيارية. */
export interface InscribedOptions { userPad?: Padding; grid?: number }

/** مستطيل داخلي (وحدة إحداثيات الصفحة — بكسل مطلق). */
export interface Rect { x: number; y: number; w: number; h: number }

/** أرضية القراءة (C03 §7): أقل حجم خط مقبول لملاءمة الفقاعة — يغلق فجوة
 *  fit@8/export@10 (S4-018: طبقة شفافة تُسقط النص من التصدير) ويُحقن في
 *  bubble-fit/typesetting بدل 8 الصمّاء. القيمة عقد مقفل (it ط-١). */
export const MIN_READABLE_FONT_PX = 10;

/** سقف خطوة الترصيع الافتراضية (A03/A07: 4px كافية — Δ(2px)=0.000% مقيسة). */
export const INSCRIBED_GRID_CEILING_PX = 4;

/** سقف رؤوس المضلع المقبولة (H04: 2000 رأس = 126-198ms مقيسة — البوابة في
 *  validatePolygon تحرس الأداء قبل الراستر؛ الكشف الحقيقي يبسّط بDP لاحقاً). */
export const INSCRIBED_MAX_POLYGON_VERTICES = 512;

/** إصدار كاش الهندسة (A07: مفتاح insc:v1:{shapeHash}:{bbox}:{pad}:{grid}). */
export const INSCRIBED_CACHE_VERSION = 'insc:v1';

const INSCRIBED_CACHE_MAX_ENTRIES = 1024; // F04 §3 (يرفع 512 — جلسة 100 فقاعة × تحريرات)

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

/** بصمة الشكل (حتمية — تدخل مفتاح الكاش؛ A07). */
export function shapeHash(shape: WritableShape): string {
  switch (shape.kind) {
    case 'rect': return fnv1a(`rect|${shape.w}|${shape.h}`);
    case 'ellipse': return fnv1a(`ellipse|${shape.a}|${shape.b}|${shape.cx}|${shape.cy}`);
    case 'polygon': return fnv1a(`polygon|${shape.pts.length}|${shape.pts.map((p) => `${p[0]},${p[1]}`).join(';')}`);
  }
}

/** خطوة الترصيع المحسومة (D01: clamp(minDim/64, 1, ceiling) — t-١: ≥256 ⇒ 4px بالبت). */
export function boundedGrid(minDim: number, grid?: number): number {
  if (grid !== undefined) return Math.min(Math.max(grid, 1), 64);
  return Math.min(Math.max(minDim / 64, 1), INSCRIBED_GRID_CEILING_PX);
}

/** بوابة صحة المضلع (D04 §4): ≥3 رؤوس · إحداثيات منتهية · مساحة shoelace
 *  غير معدومة · ≤512 رأساً (H04). الفساد يُعلن لا يرمي — والمتصل يسقط bbox. */
export function validatePolygon(
  pts: ReadonlyArray<readonly number[]>,
): { ok: true } | { ok: false; code: 'SHAPE_INVALID'; reason: string } {
  if (pts.length < 3) return { ok: false, code: 'SHAPE_INVALID', reason: `TOO_FEW_VERTICES — ${pts.length} < 3 رؤوس مفيدة` };
  if (pts.length > INSCRIBED_MAX_POLYGON_VERTICES)
    return { ok: false, code: 'SHAPE_INVALID', reason: `TOO_MANY_VERTICES — ${pts.length} > ${INSCRIBED_MAX_POLYGON_VERTICES} (H04: سقف الأداء)` };
  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p === undefined || p.length !== 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]))
      return { ok: false, code: 'SHAPE_INVALID', reason: 'NaN_COORD — رأس ليس زوج إحداثيات منتهية' };
    const q = pts[(i + 1) % pts.length]!;
    area2 += p[0]! * q[1]! - q[0]! * p[1]!;
  }
  if (Math.abs(area2) <= 1e-9) return { ok: false, code: 'SHAPE_INVALID', reason: 'DEGENERATE — مساحة shoelace صفرية (رؤوس على خط)' };
  return { ok: true };
}

function pairsFrom(rows: number[][]): ReadonlyArray<readonly [number, number]> | null {
  const out: Array<readonly [number, number]> = [];
  for (const row of rows) {
    if (row.length !== 2 || !Number.isFinite(row[0]!) || !Number.isFinite(row[1]!)) return null;
    out.push([row[0]!, row[1]!]);
  }
  return out;
}

/** تصنيف المنطقة إلى شكل قابل للكتابة (D04): polygon فاسد/غائب ⇒ null (لا-op —
 *  هوية P12)؛ مستطيل-الفعل (رؤوس على زوايا bbox ضمن EPS=0.5) ⇒ rect؛ وإلا
 *  polygon (السحابة/النجمة/القطع المضلّع تمر بالراستر العام — A04). */
export function classifyRegionShape(region: { bbox: BBox; polygon: number[][] | null }): WritableShape | null {
  if (region.polygon === null) return null;
  const pts = pairsFrom(region.polygon);
  if (pts === null || !validatePolygon(pts).ok) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const EPS = 0.5;
  const isCorner = pts.every(([x, y]) =>
    (Math.abs(x - minX) <= EPS || Math.abs(x - maxX) <= EPS) &&
    (Math.abs(y - minY) <= EPS || Math.abs(y - maxY) <= EPS));
  const fw = Math.max(0, Math.min(maxX, region.bbox.x + region.bbox.w) - Math.max(minX, region.bbox.x));
  const fh = Math.max(0, Math.min(maxY, region.bbox.y + region.bbox.h) - Math.max(minY, region.bbox.y));
  if (isCorner && fw > 0 && fh > 0) return { kind: 'rect', w: fw, h: fh };
  return { kind: 'polygon', pts };
}

/** مستطيل ⇒ حشية رباعية داخل bbox (C01 §1: left=x−X … — التقابل واحد-لواحد). */
export function rectToPadding(r: Rect, bbox: BBox): Padding {
  return { left: r.x - bbox.x, right: bbox.x + bbox.w - (r.x + r.w), top: r.y - bbox.y, bottom: bbox.y + bbox.h - (r.y + r.h) };
}

function clipRect(r: Rect, bbox: BBox): Rect {
  const x1 = Math.max(r.x, bbox.x), y1 = Math.max(r.y, bbox.y);
  const x2 = Math.min(r.x + r.w, bbox.x + bbox.w), y2 = Math.min(r.y + r.h, bbox.y + bbox.h);
  if (x2 <= x1 || y2 <= y1) return { x: bbox.x + bbox.w / 2, y: bbox.y + bbox.h / 2, w: 0, h: 0 };
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

function erodeRect(r: Rect, pad: Padding): Rect {
  const w = r.w - pad.left - pad.right, h = r.h - pad.top - pad.bottom;
  if (w <= 0 || h <= 0) return { x: r.x + r.w / 2, y: r.y + r.h / 2, w: 0, h: 0 };
  return { x: r.x + pad.left, y: r.y + pad.top, w, h };
}

// ══ D03 §1 — الراستر: قناع متآكل → مسح أحادي O(W·H) → بذور×تنقيق ثنائي ═══════
// (0.000ppm على المغلق: معيّن 110×110 · L 50×120 — Liang–Barsky قبل التعداد
//  وإلا قفز المستطيل وهمياً — اكتشاف D03 الحاسم)
const EPSQ = 1e-9;
type PolyPt = readonly [number, number];

function pip(x: number, y: number, poly: ReadonlyArray<PolyPt>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]![0], yi = poly[i]![1], xj = poly[j]![0], yj = poly[j]![1];
    if ((yi > y) !== (yj > y) && x < xi + ((y - yi) * (xj - xi)) / (yj - yi)) inside = !inside;
  }
  return inside;
}

function ptSeg2(px: number, py: number, a: PolyPt, b: PolyPt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  let t = L2 > 0 ? ((px - a[0]) * dx + (py - a[1]) * dy) / L2 : 0; if (t < 0) t = 0; else if (t > 1) t = 1;
  return (px - a[0] - t * dx) ** 2 + (py - a[1] - t * dy) ** 2;
}

function segMeetsBox(r: Rect, a: PolyPt, b: PolyPt): boolean {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  const P = [-dx, dx, -dy, dy], Q = [a[0] - r.x, r.x + r.w - a[0], a[1] - r.y, r.y + r.h - a[1]];
  for (let i = 0; i < 4; i++) {
    const p = P[i]!, q = Q[i]!;
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}

function rectEdgeDist(r: Rect, a: PolyPt, b: PolyPt): number {
  if (segMeetsBox(r, a, b)) return 0;
  const x2 = r.x + r.w, y2 = r.y + r.h;
  let d2 = Math.min(ptSeg2(r.x, r.y, a, b), ptSeg2(x2, r.y, a, b), ptSeg2(r.x, y2, a, b), ptSeg2(x2, y2, a, b));
  for (const [px, py] of [a, b]) {
    const dx = Math.max(r.x - px, px - x2, 0), dy = Math.max(r.y - py, py - y2, 0);
    d2 = Math.min(d2, dx * dx + dy * dy);
  }
  return Math.sqrt(d2);
}

function rectClear(r: Rect, poly: ReadonlyArray<PolyPt>, pMin: number): boolean {
  if (r.w < 0 || r.h < 0) return false;
  if (!pip(r.x + r.w / 2, r.y + r.h / 2, poly)) return false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    if (rectEdgeDist(r, poly[j]!, poly[i]!) < pMin - EPSQ) return false;
  return true;
}

function polygonInscribedPadding(pts: ReadonlyArray<PolyPt>, bbox: BBox, userPad: Padding, grid = 4): Padding {
  let step = Math.min(16, Math.max(1, grid));
  const collapse = (): Padding => ({ left: bbox.w / 2, right: bbox.w / 2, top: bbox.h / 2, bottom: bbox.h / 2 });
  const pEff = Math.max(0, userPad.left, userPad.right, userPad.top, userPad.bottom), pMin = Math.max(pEff, 1e-6);
  let bx = Infinity, by = Infinity, mx = -Infinity, my = -Infinity;
  for (const p of pts) { if (p[0] < bx) bx = p[0]; if (p[0] > mx) mx = p[0]; if (p[1] < by) by = p[1]; if (p[1] > my) my = p[1]; }
  // P13-V06 (إغلاق D-1): حدود الراستر = تقاطع حدود المضلع مع bbox — الناتج يُعبر
  // حشيةً داخل bbox فكل ما خارجه غير ذي أثر، فالمضلع ذو الامتداد الهائل (1e9)
  // يُختزل إلى نافذة bbox قبل أي تخصيص — لا RangeError ممكن بعد اليوم.
  bx = Math.max(bx, bbox.x); by = Math.max(by, bbox.y);
  mx = Math.min(mx, bbox.x + bbox.w); my = Math.min(my, bbox.y + bbox.h);
  if (!(mx > bx) || !(my > by)) return collapse(); // المضلع خارج bbox كلياً — انهيار
  // P13-V06: سقف خلايا مطلق (250k خلية ≈ 250KB قناع) — يوسّع الخطوة عند
  // المناطق الضخمة المشروعة بدل أي تخصيص مفتوح.
  let GW = Math.max(1, Math.ceil((mx - bx) / step)), GH = Math.max(1, Math.ceil((my - by) / step));
  const CELL_CAP = 250_000;
  if (GW * GH > CELL_CAP) {
    const scale = Math.sqrt((GW * GH) / CELL_CAP);
    step = Math.min(16, step * scale);
    GW = Math.max(1, Math.ceil((mx - bx) / step));
    GH = Math.max(1, Math.ceil((my - by) / step));
  }
  const free = new Uint8Array(GW * GH); let nFree = 0;
  for (let j = 0; j < GH; j++) {
    const y = by + (j + 0.5) * step;
    for (let i = 0; i < GW; i++) {
      const x = bx + (i + 0.5) * step;
      if (!pip(x, y, pts)) continue;
      let ok = true;
      for (let e = 0, f = pts.length - 1; e < pts.length; f = e++)
        if (ptSeg2(x, y, pts[f]!, pts[e]!) < (pMin - EPSQ) ** 2) { ok = false; break; }
      if (ok) { free[j * GW + i] = 1; nFree++; }
    }
  }
  if (nFree === 0) return collapse();
  const h = new Int32Array(GW), st: number[] = []; let bestA = -1, X0 = 0, Y0 = 0, X1 = -1, Y1 = -1;
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) h[i] = free[j * GW + i] ? h[i]! + 1 : 0;
    st.length = 0;
    for (let i = 0; i <= GW; i++) {
      const cur = i === GW ? 0 : h[i]!;
      while (st.length > 0 && h[st[st.length - 1]!]! >= cur) {
        const hh = h[st.pop()!]!, l = st.length ? st[st.length - 1]! + 1 : 0, rr = i - 1;
        if (hh * (rr - l + 1) > bestA) { bestA = hh * (rr - l + 1); X0 = l; Y0 = j - hh + 1; X1 = rr; Y1 = j; }
      }
      st.push(i);
    }
  }
  const coreOf = (x0: number, x1: number, y0: number, y1: number): Rect =>
    ({ x: bx + (x0 + 0.5) * step, y: by + (y0 + 0.5) * step, w: (x1 - x0) * step, h: (y1 - y0) * step });
  const bw = X1 - X0 + 1, bh = Y1 - Y0 + 1;
  const seeds: Rect[] = [coreOf(X0, X1, Y0, Y1)];
  { const k = Math.min(bw, bh), ox = Math.round((bw - k) / 2), oy = Math.round((bh - k) / 2);
    seeds.push(coreOf(X0 + ox, X0 + ox + k - 1, Y0 + oy, Y0 + oy + k - 1)); }
  { const kw = Math.max(1, bw >> 1), kh = Math.max(1, bh >> 1), ox = Math.round((bw - kw) / 2), oy = Math.round((bh - kh) / 2);
    seeds.push(coreOf(X0 + ox, X0 + ox + kw - 1, Y0 + oy, Y0 + oy + kh - 1)); }
  const grow = (r: Rect, s: 'l' | 'r' | 't' | 'b', t: number): Rect =>
    s === 'l' ? { x: r.x - t, y: r.y, w: r.w + t, h: r.h } : s === 'r' ? { x: r.x, y: r.y, w: r.w + t, h: r.h }
      : s === 't' ? { x: r.x, y: r.y - t, w: r.w, h: r.h + t } : { x: r.x, y: r.y, w: r.w, h: r.h + t };
  const growIso = (r: Rect, t: number): Rect => ({ x: r.x - t, y: r.y - t, w: r.w + 2 * t, h: r.h + 2 * t });
  const bisect = (valid: (t: number) => boolean, range: number): number => {
    if (valid(range)) return range;
    let lo = 0, hi = range;
    // P13-V09: 12 تكراراً تكفي — الدقة 8/4096≈0.002px أدنى بكثير من تكميم
    // الشبكة نفسها (step≥1px) فال32 السابقة كانت حرارة بلا فائدة (جذر تجاوز
    // سقوف H04 — 1.30ms باردة) — القتل موثق بـت-۳ (حزام 16 مع خطوة 64).
    for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (valid(mid)) lo = mid; else hi = mid; }
    return lo;
  };
  const refine = (seed: Rect, iso: boolean): Rect => {
    let r = seed;
    if (!rectClear(r, pts, pMin)) {
      const t = Math.min(step / 2, r.w / 2, r.h / 2);
      if (t > 0) r = { x: r.x + t, y: r.y + t, w: r.w - 2 * t, h: r.h - 2 * t };
      if (!rectClear(r, pts, pMin)) r = { x: bx + (((X0 + X1) >> 1) + 0.5) * step, y: by + (((Y0 + Y1) >> 1) + 0.5) * step, w: 0, h: 0 };
    }
    for (let round = 0; round < 8; round++) {
      const range = round === 0 ? 2 * step : 0.5 * step;
      let grew = 0;
      if (iso) { const t = bisect((u) => rectClear(growIso(r, u), pts, pMin), range);
        if (t > 1e-9) { r = growIso(r, t); grew += 4 * t; } }
      for (const s of ['l', 'r', 't', 'b'] as const) {
        const t = bisect((u) => rectClear(grow(r, s, u), pts, pMin), range);
        if (t > 1e-9) { r = grow(r, s, t); grew += t; }
      }
      if (grew <= 1e-9) break;
    }
    return r;
  };
  let best: Rect | null = null;
  for (const seed of seeds) for (const iso of [false, true]) {
    const r = refine(seed, iso);
    if (rectClear(r, pts, pMin) && (!best || r.w * r.h > best.w * best.h + 1e-9)) best = r;
  }
  if (!best || best.w < 1 || best.h < 1) return collapse();
  const raw = { left: best.x - bbox.x, right: bbox.x + bbox.w - (best.x + best.w), top: best.y - bbox.y, bottom: bbox.y + bbox.h - (best.y + best.h) };
  if (raw.left < -EPSQ || raw.right < -EPSQ || raw.top < -EPSQ || raw.bottom < -EPSQ) return collapse();
  return { left: Math.max(raw.left, userPad.left), right: Math.max(raw.right, userPad.right),
    top: Math.max(raw.top, userPad.top), bottom: Math.max(raw.bottom, userPad.bottom) };
}

// ══ الكاش insc:v1 (D01 §5 + F04: سقف 1024 + FIFO + تجميد عند الإدراج) ═════════
const cacheStore: Map<string, Padding> = new Map();
/** عرض القراءة فقط للكاش (F04 §6: inscribedCache.size هو العرض الرسمي). */
export const inscribedCache: ReadonlyMap<string, Padding> = cacheStore;

function inscribedCacheKey(shape: WritableShape, bbox: BBox, pad: Padding, grid: number): string {
  return `${INSCRIBED_CACHE_VERSION}:${shapeHash(shape)}:${bbox.x},${bbox.y},${bbox.w},${bbox.h}:t${pad.top}r${pad.right}b${pad.bottom}l${pad.left}:${grid}`;
}

function cacheSet(key: string, value: Padding): void {
  if (cacheStore.size >= INSCRIBED_CACHE_MAX_ENTRIES) {
    const oldest = cacheStore.keys().next().value;
    if (oldest !== undefined) cacheStore.delete(oldest);
  }
  cacheStore.set(key, Object.freeze(value)); // F04 §5: تجميد — عقد === بلا طفرة تسرب
}

/** إخلاء الكاش (لاختبارات الحتمية والعزل). */
export function clearInscribedCache(): void { cacheStore.clear(); }

// ══ مسار ellipse: رياضيات D02 (التآكل الناظمي الدقيق عند θ=π/4) ═══════════════
function ellipseMerged(a: number, b: number, cx: number, cy: number, bbox: BBox, userPad: Padding): Padding {
  const pEff = Math.max(userPad.left, userPad.right, userPad.top, userPad.bottom);
  const n = Math.hypot(a, b);
  const a1 = a - Math.SQRT2 * pEff * (b / n);
  const b1 = b - Math.SQRT2 * pEff * (a / n);
  if (a1 <= 0 || b1 <= 0) return { left: bbox.w / 2, right: bbox.w / 2, top: bbox.h / 2, bottom: bbox.h / 2 };
  const w = Math.SQRT2 * a1, h = Math.SQRT2 * b1;
  const r = clipRect({ x: cx - w / 2, y: cy - h / 2, w, h }, bbox);
  const p = rectToPadding(r, bbox);
  return { left: Math.max(userPad.left, p.left), right: Math.max(userPad.right, p.right),
    top: Math.max(userPad.top, p.top), bottom: Math.max(userPad.bottom, p.bottom) };
}

// ══ STAGE 04 · PHASE 20 — widthAtY: الشريط القابل للكتابة عند y (عقد A06/C02 · ADR-0022) ══
// الدلالة (min-ink حصراً — ADR-0015 §الخاتمة): منبع العرض هو **هندسة الشكل عند
// خط السطر** لا حشية رباعية موحّدة؛ المحرك يطبّق الحشيات (user ⊕ effect) على
// الفاصل بعديّاً (قرصٌ خطي — مقايضة معلنة مقابل تآكل inscribed الناظمي: الأفق
// يُسترد سطراً-سطراً 77.9–83.6% مقابل 64.4% — A06 §4.5). المضلع: أوسع فاصل
// متصل عند y (مضلع مقعّر يُلف داخل أعرض جولة — قرار موثق). بوابات اللا-انتهاء
// بنمط effectPad.ts: مدخل غير منتهٍ ⇒ فاصل صفري عند مركز الصندوق (طبقة فاسدة
// تسقط ذاتياً — لا نشر NaN). نقية حتمية بلا كاش (O(1) rect/ellipse · O(V)
// مضلع — الميزانية تقاس في بطارية R1؛ كاش wty يُؤجَّل ل21 مع glyph-cache إن
// لزم الأداء).

/** فاصل قابل للكتابة عند y — إحداثيات نسبية للصندوق الممرر (P20/ADR-0022). */
export interface WritableInterval { x0: number; x1: number }

/** سقف مسابر المسح الهابط (عقد C02 §2 المسجَّل في التجميد:137 — مسح −1px). */
export const AUTOFIT_MAX_PROBES = 64;

function fin(x: number): number { return Number.isFinite(x) ? x : 0; }

function zeroInterval(x: number): WritableInterval {
  const c = fin(x);
  return { x0: c, x1: c };
}

/** فاصل الشكل القابل للكتابة عند y — نقية، حتمية، بلا حالة.
 *  rect: مستطيل موسّط في الصندوق (إحداثيات ضمنية — لا مصدر مطلق) · خارج مداه
 *  الرأسي ⇒ صفري عند مركز الصندوق · ellipse: وتر الدائرة/القطع المغلق (|dy|≥b ⇒
 *  صفري عند cx) · polygon: scanline even-odd ⇒ أوسع زوج تقاطعات متصل.
 *  القيم غير المنتهية تسقط بفاصل صفري (لا نشر NaN — عقد بوابة اللا-انتهاء). */
export function widthAtY(shape: WritableShape, y: number, box: { w: number; h: number }): WritableInterval {
  const bw = fin(box.w), bh = fin(box.h);
  if (!Number.isFinite(y)) return zeroInterval(bw / 2);
  switch (shape.kind) {
    case 'rect': {
      const w = fin(shape.w), h = fin(shape.h);
      if (w <= 0 || h <= 0) return zeroInterval(bw / 2);
      const x0 = (bw - w) / 2;
      const top = (bh - h) / 2;
      if (y < top || y > top + h) return zeroInterval(bw / 2);
      return { x0, x1: x0 + w };
    }
    case 'ellipse': {
      const a = fin(shape.a), b = fin(shape.b), cx = fin(shape.cx), cy = fin(shape.cy);
      if (a <= 0 || b <= 0) return zeroInterval(bw / 2);
      const dy = y - cy;
      const r = Math.abs(dy) / b;
      if (r >= 1) return zeroInterval(cx);
      const half = a * Math.sqrt(1 - r * r);
      return { x0: cx - half, x1: cx + half };
    }
    case 'polygon': {
      const pts = shape.pts;
      if (pts.length < 3) return zeroInterval(bw / 2);
      const xs: number[] = [];
      let minX = Infinity, maxX = -Infinity;
      let bad = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = fin(pts[i]![0]), yi = fin(pts[i]![1]);
        const xj = fin(pts[j]![0]), yj = fin(pts[j]![1]);
        if (xi < minX) minX = xi; if (xi > maxX) maxX = xi;
        if ((yi > y) !== (yj > y)) {
          const cross = xi + ((y - yi) * (xj - xi)) / (yj - yi);
          if (!Number.isFinite(cross)) { bad = true; break; }
          xs.push(cross);
        }
      }
      if (bad || xs.length < 2) return zeroInterval((minX + maxX) / 2);
      xs.sort((a, b) => a - b);
      let bx0 = xs[0]!, bx1 = xs[1]!;
      for (let k = 2; k + 1 < xs.length; k += 2) {
        if (xs[k + 1]! - xs[k]! > bx1 - bx0) { bx0 = xs[k]!; bx1 = xs[k + 1]!; }
      }
      return { x0: bx0, x1: bx1 };
    }
  }
}

/** تقاطع فاصلي فترة (P20): سطرٌ يلزم أن يلائم عند **كل** y ضمن نطاقه الرأسي —
 *  الفاصل الحاكم = تقاطع العينات [max(x0), min(x1)] (محافظ داخل السطر، كريم
 *  عبر الأسطر — دلالة min-ink). عينات الشبكة شبكية-المحاذاة (قابلة للتأطير
 *  لاحقاً) وتشمل الطرفين حصراً — عدد محدود حتمي. */
export function bandInterval(
  shape: WritableShape,
  yTop: number,
  yBottom: number,
  box: { w: number; h: number },
  grid: number,
): WritableInterval {
  const step = Math.max(1, fin(grid));
  const span = yBottom - yTop;
  if (!(span > 0)) {
    const one = widthAtY(shape, yTop, box);
    return one;
  }
  const n = Math.max(2, Math.ceil(span / step));
  let x0 = -Infinity, x1 = Infinity;
  for (let j = 0; j < n; j++) {
    const y = yTop + (span * j) / (n - 1); // الطرفان مشمولان حصراً
    const iv = widthAtY(shape, y, box);
    if (iv.x0 > x0) x0 = iv.x0;
    if (iv.x1 < x1) x1 = iv.x1;
  }
  if (!Number.isFinite(x0) || !Number.isFinite(x1) || x1 < x0) {
    // الفاصل ينهار (السطر خارج الشكل رأسياً) — صفري عند منتصف الفترة
    return { x0: (x0 === -Infinity ? 0 : x0), x1: (x0 === -Infinity ? 0 : x0) };
  }
  return { x0, x1 };
}

/**
 * الحشية الرباعية المشتقة من الشكل داخل bbox (C01 §1 — العقد الجامع):
 * rect ⇒ هوية userPad بعد التآكل · ellipse ⇒ صيغة D02 المغلقة · polygon ⇒
 * راستر D03 (بالكاش) — الفيض يقاس على ww/wh الضيقة فيعلن صدقاً (قبول #12).
 */
export function inscribedPadding(shape: WritableShape, bbox: BBox, opts?: InscribedOptions): Padding {
  const pad: Padding = opts?.userPad ?? { top: 0, right: 0, bottom: 0, left: 0 };
  switch (shape.kind) {
    case 'rect': {
      const r = clipRect({ x: bbox.x + (bbox.w - shape.w) / 2, y: bbox.y + (bbox.h - shape.h) / 2, w: shape.w, h: shape.h }, bbox);
      return rectToPadding(erodeRect(r, pad), bbox);
    }
    case 'ellipse': return ellipseMerged(shape.a, shape.b, shape.cx, shape.cy, bbox, pad);
    case 'polygon': {
      const grid = boundedGrid(Math.min(bbox.w, bbox.h), opts?.grid);
      const key = inscribedCacheKey(shape, bbox, pad, grid);
      const hit = cacheStore.get(key);
      if (hit !== undefined) return hit;
      const out = polygonInscribedPadding(shape.pts, bbox, pad, grid);
      cacheSet(key, out);
      return out;
    }
  }
}
