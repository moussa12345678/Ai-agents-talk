// جبر الفضاءات السبعة للإحداثيات (page/image/display/canvas/zoom/crop/provider) — STAGE 05 · PHASE 06 (FR-T5-006)
// كل تحويلات التنظيف الهندسية في وحدة واحدة: عرض/كانفس/قصّ/مزوّد/إعادة إرساء/تبليط.
// نقاء تام: دوال رياضية بلا حالة ولا ساعة ولا شبكة — بلا sharp ولا node: ولا استيراد
// validation (تكافؤ قيمي فقط)؛ تُترجم في العقدين main وrenderer ومخرجاتها أرقام/كائنات
// مجردة تُسلسل بأمان عبر structuredClone. لا تثبيت داخل التحويلات — القصّ والتقريب
// عند حدود التخزين/التنقيط حصراً (snapPixel/clipBoxToSource).

import type { BBox } from '../domain/types';
import type { ImageVersionRef, MaskGeometry, CoordinateSpace } from './model';

/** إصدار عقد هندسة الإحداثيات — يُرفق بالبيانات المثابة لضمان شكل الجبر. */
export const GEOMETRY_VERSION = 'coord:v1';

/** نقطة بإحداثيات عائمة في أي فضاء — بلا تثبيت. */
export interface Pt {
  x: number;
  y: number;
}

/** حالة إطار العرض: display = image·zoom + pan (الإزاحة بوحدات CSS px)؛
 *  canvas = display·dpr (بكسل الجهاز). */
export interface ViewportState {
  zoom: number;
  panX: number;
  panY: number;
  dpr: number;
}

// ---- الثوابت (تكافؤ قيمي مع المتجر/الاستيراد/التحقق — دون أي استيراد بينها) ----
/** أرضية تكبير المتجر — حرفياً من store.setZoom. */
export const ZOOM_MIN = 0.08;
/** سقف تكبير المتجر — حرفياً من store.setZoom. */
export const ZOOM_MAX = 4;
/** التكبير الافتراضي — حرفياً من القيمة الابتدائية للمتجر. */
export const ZOOM_DEFAULT = 0.6;
/** سماحية التثبيت عند حدود التنقيط — نصف بكسل. */
export const SNAP_EPS_PX = 0.5;
/** سماحية الجولة الكاملة عرض↔صورة للتكبيرات الكسرية. */
export const ROUNDTRIP_EPS_PX = 1;
/** سماحية حدود الهندسة مقابل المصدر — قيمة BBOX_BOUNDS_EPS_PX في validation حرفياً. */
export const GEOMETRY_BOUNDS_EPS_PX = 1;
/** أقصى ضلع صورة عند الاستيراد — حرفياً من importService.LIMITS.maxImageSidePx. */
export const MAX_IMAGE_SIDE_PX = 12000;

// ---- الفضاءات image ↔ display ↔ canvas (رياضيات عائمة صرفة — بلا تثبيت) ----

/** من فضاء الصورة إلى فضاء العرض (CSS px): display = image·zoom + pan. */
export function imageToDisplay(p: Pt, vp: ViewportState): Pt {
  return { x: p.x * vp.zoom + vp.panX, y: p.y * vp.zoom + vp.panY };
}

/** من فضاء العرض إلى فضاء الصورة: image = (display − pan) / zoom. */
export function displayToImage(p: Pt, vp: ViewportState): Pt {
  return { x: (p.x - vp.panX) / vp.zoom, y: (p.y - vp.panY) / vp.zoom };
}

/** صندوق من فضاء الصورة إلى فضاء العرض — التكبير موجب فترتيب المحاور محفوظ. */
export function imageToDisplayBox(b: BBox, vp: ViewportState): BBox {
  return {
    x: b.x * vp.zoom + vp.panX,
    y: b.y * vp.zoom + vp.panY,
    w: b.w * vp.zoom,
    h: b.h * vp.zoom,
  };
}

/** صندوق من فضاء العرض إلى فضاء الصورة. */
export function displayToImageBox(b: BBox, vp: ViewportState): BBox {
  return {
    x: (b.x - vp.panX) / vp.zoom,
    y: (b.y - vp.panY) / vp.zoom,
    w: b.w / vp.zoom,
    h: b.h / vp.zoom,
  };
}

/** من فضاء العرض إلى فضاء الكانفس (بكسل الجهاز): canvas = display·dpr. */
export function displayToCanvas(p: Pt, vp: ViewportState): Pt {
  return { x: p.x * vp.dpr, y: p.y * vp.dpr };
}

/** من فضاء الكانفس إلى فضاء العرض (CSS px). */
export function canvasToDisplay(p: Pt, vp: ViewportState): Pt {
  return { x: p.x / vp.dpr, y: p.y / vp.dpr };
}

/** صندوق من فضاء الصورة إلى فضاء الكانفس — مرّتان: صورة→عرض→كانفس. */
export function imageToCanvasBox(b: BBox, vp: ViewportState): BBox {
  return {
    x: (b.x * vp.zoom + vp.panX) * vp.dpr,
    y: (b.y * vp.zoom + vp.panY) * vp.dpr,
    w: b.w * vp.zoom * vp.dpr,
    h: b.h * vp.zoom * vp.dpr,
  };
}

/** صندوق من فضاء الكانفس إلى فضاء الصورة — عكس imageToCanvasBox تماماً. */
export function canvasToImageBox(b: BBox, vp: ViewportState): BBox {
  return {
    x: (b.x / vp.dpr - vp.panX) / vp.zoom,
    y: (b.y / vp.dpr - vp.panY) / vp.zoom,
    w: b.w / (vp.dpr * vp.zoom),
    h: b.h / (vp.dpr * vp.zoom),
  };
}

// ---- فضاء الصفحة ↔ فضاء الصورة (FR-T5-006) ----

/** علاقة نسخة مشتقة بمصدر الصفحة: هوية، أو قياس، أو قصّ. */
export type VersionTransform =
  | { kind: 'identity' }
  | { kind: 'resize'; sx: number; sy: number }
  | { kind: 'crop'; crop: BBox };

/** فضاء الصفحة = فضاء القناع المثابر المرساة بنقطية مصدر الصفحة؛ فضاء الصورة = فضاء
 *  نقطية مشتقة (نظيفة/مصلحة...) — يتطابقان حصراً حين lineage='original' && version=0
 *  ويفترقان لكل نسخة مشتقة، وحينها يجب تمرير tf الصريح وإلا ارتفع الخطأ بصوت عالٍ. */
function resolveVersionTransform(anchor: ImageVersionRef, tf?: VersionTransform): VersionTransform {
  if (tf !== undefined) return tf;
  if (anchor.lineage === 'original' && anchor.version === 0) return { kind: 'identity' };
  throw new Error('geometry: مرساة مشتقة بلا تحويل صريح — علاقة صفحة↔صورة غير قابلة للاستنتاج');
}

/** من فضاء الصفحة إلى فضاء الصورة (هوية للأصل البكر v0؛ قياس/قصّ للمشتق). */
export function pageToImage(p: Pt, anchor: ImageVersionRef, tf?: VersionTransform): Pt {
  const t = resolveVersionTransform(anchor, tf);
  switch (t.kind) {
    case 'identity':
      return { x: p.x, y: p.y };
    case 'resize':
      return { x: p.x * t.sx, y: p.y * t.sy };
    case 'crop':
      return { x: p.x - t.crop.x, y: p.y - t.crop.y };
  }
}

/** من فضاء الصورة إلى فضاء الصفحة — عكس pageToImage تماماً. */
export function imageToPage(p: Pt, anchor: ImageVersionRef, tf?: VersionTransform): Pt {
  const t = resolveVersionTransform(anchor, tf);
  switch (t.kind) {
    case 'identity':
      return { x: p.x, y: p.y };
    case 'resize':
      return { x: p.x / t.sx, y: p.y / t.sy };
    case 'crop':
      return { x: p.x + t.crop.x, y: p.y + t.crop.y };
  }
}

// ---- فضاء القصّ (إزاحة نقية بلا تغيير مقياس — دقيقة بلا تثبيت) ----

/** من فضاء الصورة إلى فضاء القصّ: إزاحة بأصل نافذة القصّ. */
export function imageToCrop(p: Pt, crop: BBox): Pt {
  return { x: p.x - crop.x, y: p.y - crop.y };
}

/** من فضاء القصّ إلى فضاء الصورة. */
export function cropToImage(p: Pt, crop: BBox): Pt {
  return { x: p.x + crop.x, y: p.y + crop.y };
}

/** صندوق من فضاء الصورة إلى فضاء القصّ — إزاحة فقط (القصّ للحدود مسؤولية المستدعي). */
export function imageBoxToCropBox(b: BBox, crop: BBox): BBox {
  return { x: b.x - crop.x, y: b.y - crop.y, w: b.w, h: b.h };
}

/** صندوق من فضاء القصّ إلى فضاء الصورة. */
export function cropBoxToImageBox(b: BBox, crop: BBox): BBox {
  return { x: b.x + crop.x, y: b.y + crop.y, w: b.w, h: b.h };
}

// ---- فضاء المزوّد (نسب مئوية 0-100 — تكافؤ كشف runtime القديم) ----

/** صندوق من فضاء الصورة إلى فضاء المزوّد: نسب مئوية من أبعاد الصفحة (w,h). */
export function imageBoxToProviderPercent(b: BBox, w: number, h: number): BBox {
  return { x: (b.x / w) * 100, y: (b.y / h) * 100, w: (b.w / w) * 100, h: (b.h / h) * 100 };
}

/** صندوق من فضاء المزوّد إلى فضاء الصورة — التقريب بsnapPixel على الجهة البكسلية،
 *  مطابق حرفياً لMath.round((r/100)*page.width) في runtime.ts:253-258. */
export function providerPercentToImageBox(b: BBox, w: number, h: number): BBox {
  return {
    x: snapPixel((b.x / 100) * w),
    y: snapPixel((b.y / 100) * h),
    w: snapPixel((b.w / 100) * w),
    h: snapPixel((b.h / 100) * h),
  };
}

// ---- سياسة التثبيت — عند حدود التخزين/التنقيط حصراً، أبداً داخل التحويلات ----

/** تثبيت بكسل: Math.floor(v + 0.5) — نصف البكسل فأعلى يذهب للأكبر. */
export function snapPixel(v: number): number {
  return Math.floor(v + 0.5);
}

/** تثبيت نقطة عند حدود التنقيط. */
export function snapPoint(p: Pt): Pt {
  return { x: snapPixel(p.x), y: snapPixel(p.y) };
}

/** تثبيت صندوق حقلاً حقلاً (x/y/w/h) — سياسة واحد لكل حقل بلا ربط الحواف. */
export function snapBox(b: BBox): BBox {
  return { x: snapPixel(b.x), y: snapPixel(b.y), w: snapPixel(b.w), h: snapPixel(b.h) };
}

// ---- المضلعات (رؤوس [x, y] — فردي-زوجي متسق مع مسح maskOps) ----

/** الصندوق المحيط بمضلع — المضلع الفارغ يعيد صندوقاً منعدماً عند الأصل. */
export function bboxFromPolygon(poly: number[][]): BBox {
  if (poly.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  let minX = poly[0]![0]!;
  let minY = poly[0]![1]!;
  let maxX = minX;
  let maxY = minY;
  for (const p of poly) {
    if (p[0]! < minX) minX = p[0]!;
    if (p[1]! < minY) minY = p[1]!;
    if (p[0]! > maxX) maxX = p[0]!;
    if (p[1]! > maxY) maxY = p[1]!;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** مضلع مستطيل من صندوق — الرؤوس بعكس عقارب الساعة (مساحة موجبة بصيغة الحذاء). */
export function polygonFromBBox(b: BBox): number[][] {
  return [
    [b.x, b.y],
    [b.x + b.w, b.y],
    [b.x + b.w, b.y + b.h],
    [b.x, b.y + b.h],
  ];
}

/** مساحة المضلع الموقّعة (الحذاء) — موجبة بعكس عقارب الساعة وسالبة معها؛ أقل من
 *  3 رؤوس يعيد صفراً. */
export function polygonArea(poly: number[][]): number {
  const n = poly.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    sum += a[0]! * b[1]! - b[0]! * a[1]!;
  }
  return sum / 2;
}

/** مركز ثقل المضلع بصيغة المساحة الموقّعة — المضلع المنحل يعيد متوسط رؤوسه. */
export function polygonCentroid(poly: number[][]): Pt {
  const n = poly.length;
  if (n === 0) return { x: 0, y: 0 };
  const a = polygonArea(poly);
  if (a === 0 || !Number.isFinite(a)) {
    let sx = 0;
    let sy = 0;
    for (const p of poly) {
      sx += p[0]!;
      sy += p[1]!;
    }
    return { x: sx / n, y: sy / n };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % n]!;
    const cross = p[0]! * q[1]! - q[0]! * p[1]!;
    cx += (p[0]! + q[0]!) * cross;
    cy += (p[1]! + q[1]!) * cross;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

/** إزاحة مضلع بمقدار (dx, dy) في فضائه ذاته. */
export function translatePolygon(poly: number[][], dx: number, dy: number): number[][] {
  return poly.map((p) => [p[0]! + dx, p[1]! + dy]);
}

/** تحجيم مضلع بعوامل (sx, sy) حول أصل الفضاء. */
export function scalePolygon(poly: number[][], sx: number, sy: number): number[][] {
  return poly.map((p) => [p[0]! * sx, p[1]! * sy]);
}

/** قصّ نصف مستوى محوري واحد (خطوة ساذرلاند-هودجمان) — داخلي؛ الرؤوس الناتجة نسخ جديدة. */
function clipAxis(poly: number[][], axis: 0 | 1, bound: number, keepGreater: boolean): number[][] {
  const out: number[][] = [];
  if (poly.length === 0) return out;
  const inside = (p: number[]): boolean => (keepGreater ? p[axis]! >= bound : p[axis]! <= bound);
  let prev = poly[poly.length - 1]!;
  let prevIn = inside(prev);
  for (const cur of poly) {
    const curIn = inside(cur);
    if (curIn !== prevIn) {
      const d = cur[axis]! - prev[axis]!;
      const t = d === 0 ? 0 : (bound - prev[axis]!) / d;
      out.push(
        axis === 0
          ? [bound, prev[1]! + t * (cur[1]! - prev[1]!)]
          : [prev[0]! + t * (cur[0]! - prev[0]!), bound],
      );
    }
    if (curIn) out.push([cur[0]!, cur[1]!]);
    prev = cur;
    prevIn = curIn;
  }
  return out;
}

/** قصّ مضلع بصندوق محوري (ساذرلاند-هودجمان على أربعة أنصاف مستويات) — قد يعيد []. */
export function clipPolygonToBBox(poly: number[][], box: BBox): number[][] {
  let out = poly.map((p) => [p[0]!, p[1]!]);
  out = clipAxis(out, 0, box.x, true);
  out = clipAxis(out, 0, box.x + box.w, false);
  out = clipAxis(out, 1, box.y, true);
  out = clipAxis(out, 1, box.y + box.h, false);
  return out;
}

/** انتماء نقطة لمضلع — إرسال شعاع فردي-زوجي متسق مع مسح maskOps حتى الإشارة. */
export function pointInPolygon(pt: Pt, poly: number[][]): boolean {
  if (poly.length === 0) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]![0]!;
    const yi = poly[i]![1]!;
    const xj = poly[j]![0]!;
    const yj = poly[j]![1]!;
    if ((yi > pt.y) !== (yj > pt.y) && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// ---- الحرّاس والمساعدات ----

/** تقاطع صندوقين محوريين — null حين التقاطع فارغ (داخلي). */
function clipBoxToBox(b: BBox, box: BBox): BBox | null {
  const x0 = Math.max(b.x, box.x);
  const y0 = Math.max(b.y, box.y);
  const x1 = Math.min(b.x + b.w, box.x + box.w);
  const y1 = Math.min(b.y + b.h, box.y + box.h);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** قصّ صندوق لحدود المصدر [0,w]×[0,h] — القصّ أولاً ثم يترجم المستدعي؛ null حين
 *  فارغ أو حين المدخلات غير محدودة/معادية. */
export function clipBoxToSource(b: BBox, w: number, h: number): BBox | null {
  if (!Number.isFinite(w) || !Number.isFinite(h) || !(w > 0) || !(h > 0)) return null;
  if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.w) || !Number.isFinite(b.h)) return null;
  return clipBoxToBox(b, { x: 0, y: 0, w, h });
}

/** حارس إطار العرض — يرفع خطأً عربياً. التحديد (NaN/Infinity) يُفحص قبل أي مقارنة
 *  حدّية وإلا تسرب NaN من Math.min(NaN, 4). ملاحظة: ZOOM_MIN قصّ سياسة في المتجر
 *  لا شرط صلاحية — الحارس يرفع المعدوم/المنتهي/فوق السقف فقط. */
export function assertValidViewport(vp: ViewportState): void {
  if (!Number.isFinite(vp.zoom) || vp.zoom <= 0 || vp.zoom > ZOOM_MAX) {
    throw new Error(`geometry: تكبير إطار عرض غير صالح (zoom=${String(vp.zoom)})`);
  }
  if (!Number.isFinite(vp.dpr) || vp.dpr <= 0) {
    throw new Error(`geometry: كثافة بكسل غير صالحة (dpr=${String(vp.dpr)})`);
  }
  if (!Number.isFinite(vp.panX) || !Number.isFinite(vp.panY)) {
    throw new Error('geometry: إزاحة إطار عرض غير محدودة (panX/panY)');
  }
}

/** هندسة القناع معروضة في فضاء الصورة تحت إطار معطى (داخلي): display/canvas يمرّان
 *  بالإطار؛ page/image/crop/provider/zoom مرسات بالنقطة المصدر فلا تتأثر بالإطار. */
function maskImageBox(geo: MaskGeometry, vp: ViewportState): BBox {
  if (geo.space === 'display') return displayToImageBox(geo.bbox, vp);
  if (geo.space === 'canvas') return canvasToImageBox(geo.bbox, vp);
  return geo.bbox;
}

function maskImagePolygon(geo: MaskGeometry, vp: ViewportState): number[][] | null {
  if (geo.polygon === null) return null;
  if (geo.space === 'display') {
    return geo.polygon.map((p) => {
      const q = displayToImage({ x: p[0]!, y: p[1]! }, vp);
      return [q.x, q.y];
    });
  }
  if (geo.space === 'canvas') {
    return geo.polygon.map((p) => {
      const q = displayToImage(canvasToDisplay({ x: p[0]!, y: p[1]! }, vp), vp);
      return [q.x, q.y];
    });
  }
  return geo.polygon;
}

/** هل الهندسة مثبتة ضد تغيّر التكبير؟ صندوق/مضلع فضاء الصورة متطابقان بايت-بايت
 *  تحت إطارين مختلفين — صحيح بنيوياً للقناع المثابر (فضاء الصفحة) لأنه لا يحمل
 *  إطار العرض أصلاً (مقارنة عميقة حرفية). */
export function isZoomInvariant(geo: MaskGeometry, vpA: ViewportState, vpB: ViewportState): boolean {
  const boxA = maskImageBox(geo, vpA);
  const boxB = maskImageBox(geo, vpB);
  if (boxA.x !== boxB.x || boxA.y !== boxB.y || boxA.w !== boxB.w || boxA.h !== boxB.h) return false;
  const polyA = maskImagePolygon(geo, vpA);
  const polyB = maskImagePolygon(geo, vpB);
  if (polyA === null || polyB === null) return polyA === null && polyB === null;
  if (polyA.length !== polyB.length) return false;
  for (let i = 0; i < polyA.length; i++) {
    const a = polyA[i]!;
    const b = polyB[i]!;
    if (a.length !== b.length || a[0]! !== b[0]! || a[1]! !== b[1]!) return false;
  }
  return true;
}

/** اتساق مستطيل (فضاء الصورة) مع إطار العرض وأبعاد الصورة: جولة كاملة
 *  image→display→image ضمن نصف بكسل، ووقوع المستطيل ضمن حدود الصورة بسماحية الحدود. */
export function assertDisplayImageConsistency(
  rect: BBox,
  vp: ViewportState,
  imageDims: { width: number; height: number },
): { ok: boolean; driftPx: number } {
  const rt = displayToImageBox(imageToDisplayBox(rect, vp), vp);
  const drift = Math.max(
    Math.abs(rt.x - rect.x),
    Math.abs(rt.y - rect.y),
    Math.abs(rt.w - rect.w),
    Math.abs(rt.h - rect.h),
  );
  const withinImage =
    rect.x >= -GEOMETRY_BOUNDS_EPS_PX &&
    rect.y >= -GEOMETRY_BOUNDS_EPS_PX &&
    rect.x + rect.w <= imageDims.width + GEOMETRY_BOUNDS_EPS_PX &&
    rect.y + rect.h <= imageDims.height + GEOMETRY_BOUNDS_EPS_PX;
  return { ok: Number.isFinite(drift) && drift <= SNAP_EPS_PX && withinImage, driftPx: drift };
}

// ---- إعادة الإرساء (استقرار FR-T5-006 عند إنشاء نسخة مشتقة جديدة) ----

/** إعادة إرساء قناع على نسخة محرّرة القياس: تحجيم نسبي للصندوق والمضلع وأخذ أبعاد
 *  المصدر من next. تتطلب مرساة جديدة كاملة — المستدعي يرفع version وcontentHash
 *  ولا يمسّ المرجع القديم أبداً. الفضاء يبقى كما هو ('page' للقناع المثابر). */
export function reAnchorOnResize(geo: MaskGeometry, next: ImageVersionRef, fx: number, fy: number): MaskGeometry {
  const space: CoordinateSpace = geo.space;
  return {
    bbox: { x: geo.bbox.x * fx, y: geo.bbox.y * fy, w: geo.bbox.w * fx, h: geo.bbox.h * fy },
    polygon: geo.polygon === null ? null : scalePolygon(geo.polygon, fx, fy),
    sourceWidth: next.width,
    sourceHeight: next.height,
    space,
  };
}

/** إعادة إرساء قناع على نسخة مقصوصة: قصّ الهندسة على crop∩المصدر أولاً ثم إزاحة
 *  (−crop.x، −crop.y)؛ null حين يقع القناع كلياً خارج القصّ (قصّ المضلع بclipPolygonToBBox).
 *  تتطلب مرساة جديدة كاملة — المستدعي يرفع version وcontentHash ولا يتحور المرجع
 *  القديم. الفضاء يبقى كما هو. */
export function reAnchorOnCrop(geo: MaskGeometry, next: ImageVersionRef, crop: BBox): MaskGeometry | null {
  const cropClip = clipBoxToSource(crop, geo.sourceWidth, geo.sourceHeight);
  if (cropClip === null) return null;
  const bboxClip = clipBoxToBox(geo.bbox, cropClip);
  if (bboxClip === null) return null;
  let polygon: number[][] | null = null;
  if (geo.polygon !== null) {
    const clipped = clipPolygonToBBox(geo.polygon, cropClip);
    if (clipped.length < 3) return null;
    polygon = translatePolygon(clipped, -crop.x, -crop.y);
  }
  return {
    bbox: { x: bboxClip.x - crop.x, y: bboxClip.y - crop.y, w: bboxClip.w, h: bboxClip.h },
    polygon,
    sourceWidth: next.width,
    sourceHeight: next.height,
    space: geo.space,
  };
}

// ---- مقسّم البلاطات (حرفية KŌMA — التحكيم المركزي للمرحلة 06) ----

interface AxisSpan {
  start: number;
  length: number;
}

/** نطاقات محور واحد: نطاق وحيد إن كان الامتداد ≤ maxSide؛ وإلا نطاقات طولها
 *  min(segment، extent−s) تتحرك بخطوة (segment−overlap) ويتوقف التسلسل حين يبلغ
 *  آخر نطاق نهاية الامتداد — تداخل النطاقات المتتالية overlap بالضبط ولا شرائح
 *  أضيق منها أبداً (خلافاً لمقسّم maskOps القديم). داخلي. */
function planAxisSpans(extent: number, segment: number, overlap: number, maxSide: number): AxisSpan[] {
  if (extent <= maxSide) return [{ start: 0, length: extent }];
  const step = segment - overlap;
  if (step <= 0) return [{ start: 0, length: extent }];
  const spans: AxisSpan[] = [];
  let s = 0;
  for (;;) {
    spans.push({ start: s, length: Math.min(segment, extent - s) });
    if (s + segment >= extent) break;
    s += step;
  }
  return spans;
}

/** خطة البلاطات: الصندوق كله إن كان كل ضلع ≤ maxSide؛ وإلا حاصل ضرب نطاقي
 *  المحورين (y خارجياً وx داخلياً — ترتيب القراءة). كل الأطر مطلوبة — سياسة
 *  الاستدعاء تمرر ثوابتها (segment ≤ maxSide مسؤولية السياسة). */
export function planTileGeometry(box: BBox, segment: number, overlap: number, maxSide: number): BBox[] {
  if (box.w <= maxSide && box.h <= maxSide) {
    return [{ x: box.x, y: box.y, w: box.w, h: box.h }];
  }
  const xSpans = planAxisSpans(box.w, segment, overlap, maxSide);
  const ySpans = planAxisSpans(box.h, segment, overlap, maxSide);
  const tiles: BBox[] = [];
  for (const ys of ySpans) {
    for (const xs of xSpans) {
      tiles.push({ x: box.x + xs.start, y: box.y + ys.start, w: xs.length, h: ys.length });
    }
  }
  return tiles;
}
