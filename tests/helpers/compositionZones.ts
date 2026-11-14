// tests/helpers/compositionZones.ts — STAGE 05 · PHASE 13 (FR-T5-009 · صف 15)
// ============================================================================
// التوأم القياسي لمحرك التركيب غير الإتلافي (مرآة backgroundZones.ts من P12
// وbubbleZones.ts من P11): هندسة النطاق والفرق البتّي ذاتية الاحتواء لاستهلاك
// اختبارات الصف 15 — نسخ معاد حرفياً، لا استيراد من المحرك
// (src/main/services/cleaning/composition.ts) ولا من العقد
// (src/shared/cleaning/composition.ts) ولا من المولّدات
// (scripts/gen-composition-{corpus,golden}.mjs · scripts/composition-evidence.mjs).
// عقيدة «القديم لا يُمسّ»: كل وحدة مكتملة بنفسها؛ التوثيق المتقاطع يلتقطه
// اختبار العقد نفسه. أي تعديل هنا يستلزم المرايا الأربع (عقد/محرك/مولّد/توأم)
// — هذه هي خريطة الإحالة الموثقة أدناه.
//
// الاصطلاحات المنقولة حرفياً (موثقة بالإحالة):
//  - stampPolygon (src/main/services/editor/maskOps.ts:91-115): مسح خطي فردي-
//    زوجي عند مراكز نصف-صحيحة yc=y+0.5؛ النطاق الرأسي نصف-مفتوح [ymin,ymax)
//    (yc>=ymin ∧ yc<ymax — الحواف الأفقية تُتخطى)؛ الفترة الأفقية لكل زوج
//    [Math.round(xa)..Math.round(xb)] شاملة، مقصوصة على حدود اللوحة؛ النطاق
//    الرأسي الكلي [floor(min ys)..ceil(max ys)] شامل؛ مضلع <3 رؤوس = لا عملية
//    (يعيد قناعاً صفرياً — مرآة أمينة لا فشل صامت: هكذا تتصرف الدالة الأصلية).
//  - stampRect (maskOps.ts:63-73): بكسلات [x,x+w)×[y,y+h) — floor/ceil شاملة.
//  - الاتحاد (عقد التركيب المجمد): polygon ∪ bboxRect ∪ ثنينة قناع النسخة
//    عند ≥128 (TWIN_BOUNDS.maskAlphaThreshold) بلا أي تمدد — guardPx=0 بحكم
//    العقد: لا dilate إطلاقاً (مرآة COMPOSITION_BOUNDS حرفياً).
//  - الفرق بتّي 4 قنوات شامل alpha: البكسل «متغيّر» iff اختلفت أي قناة من
//    RGBA الأربع؛ maxChannelErr = أقصى |فرق قناة| فوق المتغيّر حصراً (0 عند
//    الانعدام)؛ outsideCount = المتغيّر خارج النطاق (band≠255).
// ============================================================================

/** مرآة الحرف المستعملة في التوائم — القيم الحرفية من عقد التركيب المجمد
 *  (COMPOSITION_BOUNDS: src/shared/cleaning/composition.ts — نسخ، لا استيراد). */
export const TWIN_BOUNDS = {
  maskAlphaThreshold: 128,
  guardPx: 0,
  maxNeighborsReported: 8,
} as const;

export interface TwinZoneRect { x: number; y: number; w: number; h: number; }

export interface TwinChangedStats {
  count: number;
  outsideCount: number;
  bbox: { x: number; y: number; w: number; h: number } | null;
  maxChannelErr: number;
}

/** فشل صاخب برسالة مفصّلة (نمط imageMetrics.ts — لا فشل صامت أبداً). */
function fail(fn: string, msg: string): never {
  throw new Error(`compositionZones.${fn}: ${msg}`);
}

/** تحقق أبعاد لوحة صحيحة. */
function requireDims(fn: string, width: number, height: number): void {
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    fail(fn, `أبعاد غير صالحة ${width}×${height}`);
  }
}

/** تحقق مضلع: مصفوفة رؤوس ثنائية بأرقام منتهية. */
function requirePolygon(fn: string, polygon: unknown): asserts polygon is number[][] {
  if (!Array.isArray(polygon)) fail(fn, 'المضلع ليس مصفوفة');
  if (polygon.length < 3) fail(fn, `المضلع بـ${polygon.length} رأس — لا عملية (مرآة stampPolygon)`);
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i];
    if (!Array.isArray(p) || p.length !== 2) fail(fn, `الرأس ${i} ليس زوجاً [x,y]`);
    const x = p[0] as unknown;
    const y = p[1] as unknown;
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
      fail(fn, `الرأس ${i} ليس أرقاماً منتهية`);
    }
  }
}

/** تحقق مستطيل نطاق صحيح. */
function requireRect(fn: string, r: unknown): asserts r is TwinZoneRect {
  if (!r || typeof r !== 'object') fail(fn, 'المستطيل معدوم');
  const rr = r as Record<string, unknown>;
  const x = rr.x;
  const y = rr.y;
  const w = rr.w;
  const h = rr.h;
  if (
    typeof x !== 'number' || typeof y !== 'number'
    || typeof w !== 'number' || typeof h !== 'number'
    || !Number.isInteger(x) || !Number.isInteger(y)
    || !Number.isInteger(w) || !Number.isInteger(h)
    || w <= 0 || h <= 0 || x < 0 || y < 0
  ) {
    fail(fn, `مستطيل غير صالح ${JSON.stringify(r)}`);
  }
}

/** تحقق بافر RGBA بطول width*height*4. */
function requireRgba(fn: string, rgba: Uint8Array, width: number, height: number, label: string): void {
  if (!rgba) fail(fn, `${label} معدوم`);
  if (!(rgba instanceof Uint8Array)) fail(fn, `${label} ليس Uint8Array`);
  const expected = width * height * 4;
  if (rgba.length !== expected) {
    fail(fn, `${label}: الطول ${rgba.length} ≠ width*height*4 = ${expected} (${width}×${height})`);
  }
}

/** مضلع مستطيل بإحداثيات بكسل بقاع y+h (اصطلاح stampPolygon — درس P12:
 *  الختم الناتج = w×h بالضبط: صفوف [y..y+h-1] مراكزها y+0.5..y+h-0.5 كلها
 *  < ymax=y+h، فالقاع عند y+h يُبقي الصف الأخير داخل المسح). */
export function twinPixelRectPolygon(r: TwinZoneRect): number[][] {
  requireRect('twinPixelRectPolygon', r);
  return [
    [r.x, r.y],
    [r.x + r.w - 1, r.y],
    [r.x + r.w - 1, r.y + r.h],
    [r.x, r.y + r.h],
  ];
}

/** ختم مضلع 0/255 — توأم stampPolygon الحرفي (الإحالة maskOps.ts:91-115):
 *  مراكز نصف-صحيحة yc=y+0.5، نطاق رأسي نصف-مفتوح [ymin,ymax)، تخطي الحواف
 *  الأفقية، فترات أفقية Math.round شاملة مقصوصة على اللوحة. */
export function twinStampPolygon(width: number, height: number, polygon: number[][]): Uint8Array {
  requireDims('twinStampPolygon', width, height);
  requirePolygon('twinStampPolygon', polygon);
  const data = new Uint8Array(width * height);
  const ys = polygon.map((p) => p[1]!);
  const yStart = Math.max(0, Math.floor(Math.min(...ys)));
  const yEnd = Math.min(height - 1, Math.ceil(Math.max(...ys)));
  for (let y = yStart; y <= yEnd; y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const p1 = polygon[i]!;
      const p2 = polygon[(i + 1) % polygon.length]!;
      if (p1[1] === p2[1]) continue; // حافة أفقية — لا تقاطع
      const ymin = Math.min(p1[1]!, p2[1]!);
      const ymax = Math.max(p1[1]!, p2[1]!);
      if (yc < ymin || yc >= ymax) continue; // نصف-مفتوح: ymax مستبعد
      xs.push(p1[0]! + ((yc - p1[1]!) / (p2[1]! - p1[1]!)) * (p2[0]! - p1[0]!));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.max(0, Math.round(xs[i]!));
      const xb = Math.min(width - 1, Math.round(xs[i + 1]!));
      for (let x = xa; x <= xb; x++) data[y * width + x] = 255;
    }
  }
  return data;
}

/** ختم مستطيل 0/255 — توأم stampRect الحرفي (maskOps.ts:63-73):
 *  بكسلات [x,x+w)×[y,y+h) شاملة مقصوصة على اللوحة. */
export function twinStampRect(width: number, height: number, r: TwinZoneRect): Uint8Array {
  requireDims('twinStampRect', width, height);
  requireRect('twinStampRect', r);
  const data = new Uint8Array(width * height);
  const x0 = Math.max(0, Math.floor(r.x));
  const y0 = Math.max(0, Math.floor(r.y));
  const x1 = Math.min(width - 1, Math.ceil(r.x + r.w) - 1);
  const y1 = Math.min(height - 1, Math.ceil(r.y + r.h) - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) data[y * width + x] = 255;
  }
  return data;
}

/** نطاق التركيب = polygon ∪ bboxRect ∪ ثنينة القناع ≥128 — بلا تمدد
 *  (TWIN_BOUNDS.guardPx=0 بحكم العقد: لا dilate قبل الاتحاد ولا بعده).
 *  كل مصدر معدوم/فارغ يُتخطى بصدق؛ الاتحاد دائماً 0/255. */
export function twinBand(
  width: number,
  height: number,
  parts: {
    polygon?: number[][] | null;
    bboxRect?: TwinZoneRect | null;
    maskAlpha?: Uint8Array | null;
  },
): Uint8Array {
  requireDims('twinBand', width, height);
  const out = new Uint8Array(width * height);
  if (parts.polygon) {
    requirePolygon('twinBand', parts.polygon);
    const m = twinStampPolygon(width, height, parts.polygon);
    for (let i = 0; i < out.length; i++) if (m[i] === 255) out[i] = 255;
  }
  if (parts.bboxRect) {
    requireRect('twinBand', parts.bboxRect);
    const m = twinStampRect(width, height, parts.bboxRect);
    for (let i = 0; i < out.length; i++) if (m[i] === 255) out[i] = 255;
  }
  if (parts.maskAlpha) {
    if (!(parts.maskAlpha instanceof Uint8Array)) fail('twinBand', 'maskAlpha ليس Uint8Array');
    if (parts.maskAlpha.length !== width * height) {
      fail('twinBand', `maskAlpha: الطول ${parts.maskAlpha.length} ≠ width*height = ${width * height}`);
    }
    for (let i = 0; i < out.length; i++) {
      if (parts.maskAlpha[i]! >= TWIN_BOUNDS.maskAlphaThreshold) out[i] = 255;
    }
  }
  return out;
}

/** الفرق البتّي 4 قنوات شامل alpha بين أساس ومرشح فوق نطاق معلوم:
 *  count = المتغيّر كلياً؛ outsideCount = المتغيّر حيث band≠255؛ bbox = غلاف
 *  المتغيّر (null عند الانعدام)؛ maxChannelErr = أقصى |فرق قناة| فوق
 *  المتغيّر حصراً (0 عند الانعدام — بكسلات التطابق لا تخفض القيمة ولا ترفعها). */
export function twinChangedPixels(
  base: Uint8Array,
  candidate: Uint8Array,
  width: number,
  height: number,
  band: Uint8Array,
): TwinChangedStats {
  requireDims('twinChangedPixels', width, height);
  requireRgba('twinChangedPixels', base, width, height, 'base');
  requireRgba('twinChangedPixels', candidate, width, height, 'candidate');
  if (!band) fail('twinChangedPixels', 'band معدوم');
  if (!(band instanceof Uint8Array)) fail('twinChangedPixels', 'band ليس Uint8Array');
  if (band.length !== width * height) {
    fail('twinChangedPixels', `band: الطول ${band.length} ≠ width*height = ${width * height}`);
  }
  let count = 0;
  let outsideCount = 0;
  let maxChannelErr = 0;
  let minX = -1;
  let minY = -1;
  let maxX = -1;
  let maxY = -1;
  const px = width * height;
  for (let p = 0; p < px; p++) {
    const o = p * 4;
    const dr = Math.abs(base[o]! - candidate[o]!);
    const dg = Math.abs(base[o + 1]! - candidate[o + 1]!);
    const db = Math.abs(base[o + 2]! - candidate[o + 2]!);
    const da = Math.abs(base[o + 3]! - candidate[o + 3]!);
    if (dr === 0 && dg === 0 && db === 0 && da === 0) continue;
    count++;
    const err = Math.max(dr, dg, db, da);
    if (err > maxChannelErr) maxChannelErr = err;
    if (band[p] !== 255) outsideCount++;
    const x = p % width;
    const y = (p - x) / width;
    if (minX < 0 || x < minX) minX = x;
    if (minY < 0 || y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const bbox = count > 0
    ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
    : null;
  return { count, outsideCount, bbox, maxChannelErr };
}
