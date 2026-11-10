// MaskOpsEngine — LAYER 2 · PHASE 16
// محرر أقنعة ومساحة إصلاح متقدم (المواصفة السلوكية المستقلة: docs/layer-2/research/BT_PERCEPTION_RE.md جدول 2):
// فرشاة/ممحاة/مستطيل/قطع ناقص/لاصو/مضلع/wand + عمليات (invert/merge/subtract/dilate/erode)
// + كشف الجوف المسطح (تعبئة تقليدية صفر-AI) + تخطيط تقطيع الإصلاح السحابي.
// قاعدة صارمة: المسارات التقليدية لا تستدعي أي API إطلاقاً (شرط المستخدم P16).

import type { BBox, SpeechBubble, TextRegion } from '@shared/domain/types';
import type { InpaintTilePlan, MaskCombineOp, MaskStroke } from '@shared/editor/ballon';

export interface MaskBuffer {
  width: number;
  height: number;
  /** 0 = خارج القناع، 255 = داخل — قناة واحدة */
  data: Uint8Array;
}

export function createMask(width: number, height: number): MaskBuffer {
  return { width, height, data: new Uint8Array(width * height) };
}

export function cloneMask(m: MaskBuffer): MaskBuffer {
  return { width: m.width, height: m.height, data: new Uint8Array(m.data) };
}

// ---------- أدوات الرسم ----------

export function stampCircle(m: MaskBuffer, cx: number, cy: number, r: number, on: boolean): void {
  if (r <= 0) return;
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(m.width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(m.height - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) m.data[y * m.width + x] = on ? 255 : 0;
    }
  }
}

/** خط فرشاة: أقراص متصلة بين النقاط (بلا ثغرات قطرية) */
export function stampStroke(m: MaskBuffer, points: { x: number; y: number }[], r: number, on: boolean): void {
  if (points.length === 0) return;
  if (points.length === 1) {
    stampCircle(m, points[0]!.x, points[0]!.y, r, on);
    return;
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(dist / Math.max(0.5, r / 2)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      stampCircle(m, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, r, on);
    }
  }
}

export function stampRect(m: MaskBuffer, box: BBox, on: boolean): void {
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(m.width - 1, Math.ceil(box.x + box.w) - 1);
  const y1 = Math.min(m.height - 1, Math.ceil(box.y + box.h) - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) m.data[y * m.width + x] = on ? 255 : 0;
  }
}

export function stampEllipse(m: MaskBuffer, box: BBox, on: boolean): void {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const rx = Math.max(0.5, box.w / 2);
  const ry = Math.max(0.5, box.h / 2);
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(m.width - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(m.height - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) m.data[y * m.width + x] = on ? 255 : 0;
    }
  }
}

/** تعبئة مضلع (scanline even-odd) — لللاصو والتحديد المضلع */
export function stampPolygon(m: MaskBuffer, polygon: number[][], on: boolean): void {
  if (polygon.length < 3) return;
  const ys = polygon.map((p) => p[1]!);
  const yStart = Math.max(0, Math.floor(Math.min(...ys)));
  const yEnd = Math.min(m.height - 1, Math.ceil(Math.max(...ys)));
  for (let y = yStart; y <= yEnd; y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const p1 = polygon[i]!;
      const p2 = polygon[(i + 1) % polygon.length]!;
      if (p1[1] === p2[1]) continue;
      const ymin = Math.min(p1[1]!, p2[1]!);
      const ymax = Math.max(p1[1]!, p2[1]!);
      if (yc < ymin || yc >= ymax) continue;
      xs.push(p1[0]! + ((yc - p1[1]!) / (p2[1]! - p1[1]!)) * (p2[0]! - p1[0]!));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.max(0, Math.round(xs[i]!));
      const xb = Math.min(m.width - 1, Math.round(xs[i + 1]!));
      for (let x = xa; x <= xb; x++) m.data[y * m.width + x] = on ? 255 : 0;
    }
  }
}

/** عصا سحرية: تعبئة فيضانية (scanline) على تشابه اللون من بذرة — تقليدية بالكامل */
export function magicWand(
  image: { width: number; height: number; rgba: Uint8Array },
  seed: { x: number; y: number },
  tolerance: number,
  into: MaskBuffer,
): { pixels: number } {
  const { width, height, rgba } = image;
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return { pixels: 0 };
  const base = sy * width + sx;
  const br = rgba[base * 4]!;
  const bg = rgba[base * 4 + 1]!;
  const bb = rgba[base * 4 + 2]!;
  const tolSq = tolerance * tolerance * 3;
  const visited = new Uint8Array(width * height);
  const stack: [number, number][] = [[sx, sy]];
  let count = 0;
  while (stack.length > 0) {
    const [x0, y0] = stack.pop()!;
    let x = x0;
    while (x >= 0 && !visited[y0 * width + x] && colorMatches(rgba, width, x, y0, br, bg, bb, tolSq)) x--;
    x++;
    let spanUp = false;
    let spanDown = false;
    while (x < width && !visited[y0 * width + x] && colorMatches(rgba, width, x, y0, br, bg, bb, tolSq)) {
      visited[y0 * width + x] = 1;
      into.data[y0 * width + x] = 255;
      count++;
      if (y0 > 0) {
        const up = !visited[(y0 - 1) * width + x] && colorMatches(rgba, width, x, y0 - 1, br, bg, bb, tolSq);
        if (up && !spanUp) {
          stack.push([x, y0 - 1]);
          spanUp = true;
        } else if (!up) spanUp = false;
      }
      if (y0 < height - 1) {
        const down = !visited[(y0 + 1) * width + x] && colorMatches(rgba, width, x, y0 + 1, br, bg, bb, tolSq);
        if (down && !spanDown) {
          stack.push([x, y0 + 1]);
          spanDown = true;
        } else if (!down) spanDown = false;
      }
      x++;
    }
  }
  return { pixels: count };
}

function colorMatches(
  rgba: Uint8Array,
  width: number,
  x: number,
  y: number,
  br: number,
  bg: number,
  bb: number,
  tolSq: number,
): boolean {
  const i = (y * width + x) * 4;
  const dr = rgba[i]! - br;
  const dg = rgba[i + 1]! - bg;
  const db = rgba[i + 2]! - bb;
  return dr * dr + dg * dg + db * db <= tolSq;
}

// ---------- عمليات التركيب ----------

export function combineMask(target: MaskBuffer, source: MaskBuffer, op: MaskCombineOp): MaskBuffer {
  if (source.width !== target.width || source.height !== target.height) {
    throw new Error(`mask dimension mismatch: ${source.width}x${source.height} vs ${target.width}x${target.height}`);
  }
  for (let i = 0; i < target.data.length; i++) {
    if (op === 'merge') target.data[i] = Math.max(target.data[i]!, source.data[i]!);
    else if (op === 'subtract') target.data[i] = source.data[i]! > 0 ? 0 : target.data[i]!;
    else target.data[i] = source.data[i]!;
  }
  return target;
}

export function invertMask(m: MaskBuffer): MaskBuffer {
  for (let i = 0; i < m.data.length; i++) m.data[i] = m.data[i]! > 0 ? 0 : 255;
  return m;
}

/** dilate/erode بصندوق قابل للفصل (مرور أفقي ثم عمودي) */
export function morphBox(m: MaskBuffer, radius: number, dilate: boolean): MaskBuffer {
  if (radius <= 0) return m;
  const { width: w, height: h } = m;
  // P20/PL3-117 (إصلاح كارثي): كانت النافذة الابتدائية تُقيّد المؤشرات الخارجة إلى الحواف
  // فتحتسب بكسل الحافة عدة مرات (أشباح) → dilate(نقطة واحدة) يملأ القناع كله،
  // و erode(قناع كامل) يترك 4 بكسل فقط. دلالات الحدود الآن مطابقة لـ OpenCV:
  // خارج الحدود محايد — يُحسب مضبوطاً لـ erode (لا تأكل الحواف) وصفراً لـ dilate (لا يمتد خارجها).
  const neutral = dilate ? 0 : 1;
  const tmp = new Uint8Array(m.data.length);
  // مرور أفقي: نافذة منزلقة تحسب المؤشرات داخل الحدود فقط + محايد للأطراف
  for (let y = 0; y < h; y++) {
    const row = y * w;
    // N20: كل النافذة افتراضية-محايدة ثم نُبدل الحقيقي الموجود (يعالج w/h أصغر من radius)
    let acc = neutral * (2 * radius + 1);
    for (let k = 0; k <= radius && k < w; k++) acc += (m.data[row + k]! > 0 ? 1 : 0) - neutral;
    for (let x = 0; x < w; x++) {
      tmp[row + x] = dilate ? (acc > 0 ? 255 : 0) : (acc >= 2 * radius + 1 ? 255 : 0);
      const outIdx = x - radius;
      acc -= outIdx < 0 ? neutral : m.data[row + outIdx]! > 0 ? 1 : 0;
      const inIdx = x + radius + 1;
      acc += inIdx >= w ? neutral : m.data[row + inIdx]! > 0 ? 1 : 0;
    }
  }
  // مرور عمودي بنفس الدلالات
  const out = new Uint8Array(m.data.length);
  for (let x = 0; x < w; x++) {
    let acc = neutral * (2 * radius + 1);
    for (let k = 0; k <= radius && k < h; k++) acc += (tmp[k * w + x]! > 0 ? 1 : 0) - neutral;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = dilate ? (acc > 0 ? 255 : 0) : (acc >= 2 * radius + 1 ? 255 : 0);
      const outIdx = y - radius;
      acc -= outIdx < 0 ? neutral : tmp[outIdx * w + x]! > 0 ? 1 : 0;
      const inIdx = y + radius + 1;
      acc += inIdx >= h ? neutral : tmp[inIdx * w + x]! > 0 ? 1 : 0;
    }
  }
  m.data.set(out);
  return m;
}

export function countMaskPixels(m: MaskBuffer): number {
  let n = 0;
  for (let i = 0; i < m.data.length; i++) if (m.data[i]! > 0) n++;
  return n;
}

// ---------- تطبيق سلسلة ضربات (خدمة موحّدة للمحرر والوكيل) ----------

export function applyStrokes(
  base: MaskBuffer,
  strokes: MaskStroke[],
  combine: MaskCombineOp,
  image?: { width: number; height: number; rgba: Uint8Array },
): MaskBuffer {
  const layer = cloneMask(base);
  const strokesMask = createMask(base.width, base.height);
  for (const s of strokes) {
    switch (s.tool) {
      case 'brush':
      case 'inpaint-brush':
        stampStroke(strokesMask, s.points, s.radius, true);
        break;
      case 'eraser':
        break; // تعالج أدناه كمحو من قناع الضربات
      case 'rect':
        if (s.box) stampRect(strokesMask, s.box, true);
        break;
      case 'ellipse':
        if (s.box) stampEllipse(strokesMask, s.box, true);
        break;
      case 'polygon':
      case 'lasso':
        if (s.polygon && s.polygon.length >= 3) stampPolygon(strokesMask, s.polygon, true);
        break;
      case 'wand':
        if (s.seed && image) magicWand(image, s.seed, s.tolerance ?? 24, strokesMask);
        break;
    }
  }
  for (const s of strokes) {
    if (s.tool === 'eraser') {
      const eraser = createMask(base.width, base.height);
      stampStroke(eraser, s.points, s.radius, true);
      combineMask(strokesMask, eraser, 'subtract');
    }
  }
  return combineMask(layer, strokesMask, combine);
}

// ---------- PNG serialization (عبر sharp) ----------

export async function maskToPng(m: MaskBuffer): Promise<Uint8Array> {
  const sharpMod = await import('sharp');
  const sharp = sharpMod.default;
  const rgba = Buffer.alloc(m.data.length * 4, 0);
  for (let i = 0; i < m.data.length; i++) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 255;
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = m.data[i]!;
  }
  const out = await sharp(rgba, { raw: { width: m.width, height: m.height, channels: 4 } }).png().toBuffer();
  return new Uint8Array(out);
}

export async function pngToRgba(png: Uint8Array): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  const sharpMod = await import('sharp');
  const sharp = sharpMod.default;
  const { data, info } = await sharp(Buffer.from(png)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

/**
 * maskFromPng — العكس القطبي-الآمن لـ maskToPng (STAGE 05 · PHASE 08 · G07):
 * maskToPng يرمّز بايت القناع في قناة ALPHA حصراً (R=G=B=255, A=maskByte)،
 * فقراءة القناة 0 تعيد 255 لكل بكسل = قناع يغطي الصورة كلها (فخ المحو الكامل).
 * هنا نقرأ rgba[i*4+3] فقط. عقد القطبية: بايت القناع 255 = المنطقة المطلوب تعديلها
 * ('alpha255-repaint')، 0 = تُترك كما هي — نفس عقد المحرك التقليدي.
 */
export async function maskFromPng(png: Uint8Array): Promise<MaskBuffer> {
  const { width, height, rgba } = await pngToRgba(png);
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4 + 3]!;
  return { width, height, data };
}

// ---------- كشف الجوف المسطح (مسار تقليدي — صفر AI) ----------

export interface FlatFillAnalysis {
  isFlat: boolean;
  fillColor: { r: number; g: number; b: number } | null;
  std: number;
  coverage: number;
  /** P08/G07 — تغذية بوابة flat-fill التكيفية: انحراف مجتمعي (÷n) لكل قناة حول
   *  وسيط القناة نفسه. اختيارية لأن مساري الرفض المبكر (لا بكسلات قناع / عينات <16)
   *  يعيدان الشكل التاريخي دونها — حقول التحليل القائمة بتّية غير متأثرة. */
  stdR?: number;
  stdG?: number;
  stdB?: number;
}

/**
 * مواصفة سلوكية (BT check_need_inpaint): إن كان جوف منطقة القناع لوناً شبه-موحد،
 * فالتعبئة اللونية كافية ولا حاجة لأي إصلاح. العتبة قابلة للضبط (الافتراضي 10).
 */
export function analyzeFlatFill(
  image: { width: number; height: number; rgba: Uint8Array },
  mask: MaskBuffer,
  maxStd = 10,
): FlatFillAnalysis {
  // P20/PL3-167 (إصلاح انعكاس دلالي): كان يجمع عينات من داخل القناع (الحبر/النص نفسه!)
  // فترفض الفقاعة المسطحة (std≈138) وتقترح لون النص كتعبئة (أسود).
  // الصحيح (سلوك BT check_need_inpaint): عيّن خلفية الفقاعة = داخل صندوق القناع وخارج القناع.
  let minX = -1;
  let minY = -1;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[y * mask.width + x]! > 0) {
        if (minX < 0 || x < minX) minX = x;
        if (minY < 0 || y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  const total = Math.max(1, countMaskPixels(mask));
  if (minX < 0) return { isFlat: false, fillColor: null, std: Infinity, coverage: 0 };
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const stride = image.width;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (mask.data[y * mask.width + x]! === 0 && x < stride && y < image.height) {
        const i = (y * stride + x) * 4;
        rs.push(image.rgba[i]!);
        gs.push(image.rgba[i + 1]!);
        bs.push(image.rgba[i + 2]!);
      }
    }
  }
  // عيّنات خلفية قليلة جداً = قرار غير موثوق
  if (rs.length < 16) return { isFlat: false, fillColor: null, std: Infinity, coverage: 0 };
  const med = (arr: number[]) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)]!;
  };
  const mr = med(rs);
  const mg = med(gs);
  const mb = med(bs);
  let variance = 0;
  // P08/G07: نفس الحلقة، مجموعات منفصلة لمربعات انحراف كل قناة (stdR/stdG/stdB) —
  // المجموع المدمج variance كما هو بتّياً، فالسلوك التاريخي (std/isFlat/fillColor/coverage)
  // مطابق للبايت.
  let sqR = 0;
  let sqG = 0;
  let sqB = 0;
  for (let i = 0; i < rs.length; i++) {
    const dr = rs[i]! - mr;
    const dg = gs[i]! - mg;
    const db = bs[i]! - mb;
    variance += dr * dr + dg * dg + db * db;
    sqR += dr * dr;
    sqG += dg * dg;
    sqB += db * db;
  }
  const std = Math.sqrt(variance / (rs.length * 3));
  const stdR = Math.sqrt(sqR / rs.length);
  const stdG = Math.sqrt(sqG / rs.length);
  const stdB = Math.sqrt(sqB / rs.length);
  return {
    isFlat: std < maxStd,
    fillColor: { r: mr, g: mg, b: mb },
    std,
    coverage: rs.length / total,
    stdR,
    stdG,
    stdB,
  };
}

// ---------- تخطيط تقطيع الإصلاح السحابي ----------

/**
 * مواصفة (نمط KŌMA الموثق في مصفوفة القدرات L1): أقسام ≤ maxSide بتداخل overlap —
 * لكل قسمة عدد بكسلات القناع (تُقدَّم الأغنى أولاً لتقليل الطلبات الفارغة).
 */
export function planInpaintTiles(
  mask: MaskBuffer,
  box: BBox,
  maxSide = 1800,
  overlap = 160,
): InpaintTilePlan[] {
  const tiles: InpaintTilePlan[] = [];
  const bw = Math.ceil(box.w);
  const bh = Math.ceil(box.h);
  if (bw <= 0 || bh <= 0) return tiles;
  const step = Math.max(1, maxSide - overlap);
  for (let ty = Math.floor(box.y); ty < Math.floor(box.y) + bh; ty += step) {
    for (let tx = Math.floor(box.x); tx < Math.floor(box.x) + bw; tx += step) {
      const w = Math.min(maxSide, Math.floor(box.x) + bw - tx);
      const h = Math.min(maxSide, Math.floor(box.y) + bh - ty);
      if (w <= 0 || h <= 0) continue;
      let px = 0;
      for (let y = ty; y < ty + h; y++) {
        for (let x = tx; x < tx + w; x++) {
          if (x >= 0 && y >= 0 && x < mask.width && y < mask.height && mask.data[y * mask.width + x]! > 0) px++;
        }
      }
      if (px > 0) tiles.push({ box: { x: tx, y: ty, w, h }, maskPixels: px });
    }
  }
  tiles.sort((a, b) => b.maskPixels - a.maskPixels);
  return tiles;
}

// P12-C07/G06 — مُرحَّلة من regionOps.ts (تقاعد المرحلة 12: صفر مستدعٍ إنتاجي بعد تقارن P11)
// هندسة فقاعة تقليدية صفر-AI؛ مرشحة للوصل في خطوة الكشف (PERCEPTION_PARITY A2/D1).

function polygonBBox(polygon: number[][]): BBox {
  const xs = polygon.map((p) => p[0]!);
  const ys = polygon.map((p) => p[1]!);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** نسبة تقاطع منطقة مع فقاعة (تطبيع على مساحة المنطقة — مواصفة سلوكية هندسية) */
export function coverageRatio(region: BBox, bubblePolygon: number[][]): number {
  const bb = polygonBBox(bubblePolygon);
  const ix = Math.max(0, Math.min(region.x + region.w, bb.x + bb.w) - Math.max(region.x, bb.x));
  const iy = Math.max(0, Math.min(region.y + region.h, bb.y + bb.h) - Math.max(region.y, bb.y));
  const inter = ix * iy;
  const regionArea = Math.max(1, region.w * region.h);
  return inter / regionArea;
}

/**
 * إسناد المناطق إلى أفضل فقاعة هندسياً.
 * يعيد خريطة regionId → bubbleId مع مراعاة عتبة تغطية دنيا (غير المطابقة تبقى بلا فقاعة).
 */
export function associateRegionsToBubbles(
  regions: Pick<TextRegion, 'id' | 'bbox' | 'bubbleId' | 'locked'>[],
  bubbles: SpeechBubble[],
  minCoverage = 0.4,
): Map<string, string | null> {
  const result = new Map<string, string | null>();
  for (const r of regions) {
    // القفل قرار مستخدم: لا يُمس (قاعدة أقفال المستخدم غير قابلة للتجاوز)
    if (r.locked) {
      result.set(r.id, r.bubbleId);
      continue;
    }
    let best: { id: string; ratio: number } | null = null;
    for (const b of bubbles) {
      const ratio = coverageRatio(r.bbox, b.polygon);
      if (!best || ratio > best.ratio) best = { id: b.id, ratio };
    }
    result.set(r.id, best && best.ratio >= minCoverage ? best.id : null);
  }
  return result;
}

/** استخراج منطقة فقاعة تقليدياً: أكبر جوف لون-موحد يحتوي نقطة البذرة (صفر AI) */
export function extractBubbleRegion(
  image: { width: number; height: number; rgba: Uint8Array },
  seed: { x: number; y: number },
  tolerance = 24,
): number[][] | null {
  const { width, height, rgba } = image;
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return null;
  const base = (sy * width + sx) * 4;
  const br = rgba[base]!;
  const bg = rgba[base + 1]!;
  const bb = rgba[base + 2]!;
  const tolSq = tolerance * tolerance * 3;
  const visited = new Uint8Array(width * height);
  const stack: [number, number][] = [[sx, sy]];
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
  let count = 0;
  while (stack.length > 0) {
    const [x, y] = stack.pop()!;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const idx = y * width + x;
    if (visited[idx]) continue;
    const i = idx * 4;
    const dr = rgba[i]! - br;
    const dg = rgba[i + 1]! - bg;
    const db = rgba[i + 2]! - bb;
    if (dr * dr + dg * dg + db * db > tolSq) continue;
    visited[idx] = 1;
    count++;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  if (count < 32) return null; // جوف ضئيل جداً — ليس فقاعة (عتبة سلوكية)
  return [
    [minX, minY],
    [maxX, minY],
    [maxX, maxY],
    [minX, maxY],
  ];
}

/** STAGE 04 · PHASE 13 — ثوابت المضلع الاصطناعي عند الكشف (H06: رقمان سحريان رُفعا):
 *  الكشف النصي (mock/openaiCompat) لا يعيد شكلاً (B02: عقد DetectedRegion بلا
 *  polygon) فتُشتق فقاعة تقديرية قطعية حول bbox في بكسل الصفحة مباشرة (بلا
 *  تحويل نسب — D05: المسار الحقيقي عبر extractBubbleRegion يكسر عزل خطوة
 *  الكشف النصية ويولّد مستطيلاً لا كنتوراً — قرار 13: تقدير أول موثق، الترقية
 *  عند كشف شكلي حقيقي في 14+). عامل 0.98 يترك هامش حبر آمن داخل المنحنى
 *  (J04: 0.995 يشتري +1.53% فقط ويكسر دبوس F05 — يبقى 0.98). */
export const DETECTION_POLYGON_VERTICES = 24;
export const DETECTION_POLYGON_SHRINK = 0.98;

/** مضلع فقاعة اصطناعي حول bbox (كشف 13): قطع ناقص بـ24 رأساً ببكسل الصفحة —
 *  يمر بوابة validatePolygon الكاملة عند الاستهلاك (bubbleShape) ويسقط
 *  bbox كنسياً إن غاب. حتمي بتّياً (زوايا ثابتة). */
export function deriveDetectionPolygon(bbox: BBox): number[][] {
  const cx = bbox.x + bbox.w / 2;
  const cy = bbox.y + bbox.h / 2;
  const rx = (bbox.w / 2) * DETECTION_POLYGON_SHRINK;
  const ry = (bbox.h / 2) * DETECTION_POLYGON_SHRINK;
  const pts: number[][] = [];
  for (let i = 0; i < DETECTION_POLYGON_VERTICES; i++) {
    const t = (2 * Math.PI * i) / DETECTION_POLYGON_VERTICES;
    pts.push([+(cx + rx * Math.cos(t)).toFixed(3), +(cy + ry * Math.sin(t)).toFixed(3)]);
  }
  return pts;
}
