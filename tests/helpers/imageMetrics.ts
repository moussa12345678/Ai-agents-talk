// مقاييس الصورة النقية لمحرك إزالة النص — STAGE 05 · PHASE 10 (FR-T5-001 · صف 10
// من مصفوفة القبول). دوال قياس فطرية صرفة فوق بايتات RGBA الخام + قناع 0/255:
// لا vitest ولا sharp ولا حالة ولا ساعة ولا شبكة (مرآة نمط tests/helpers/geometryProbes.ts).
// كل دالة تتحقق من الأطوال وترمي بصوت عالٍ عند أي عدم تطابق — قانون البيت: لا فشل صامت.
//
// المستهلكون: اختبارات إزالة النص فوق عطلة tests/fixtures/corpus/text-removal/
// (البصمات في manifest.json)، ومولّد الأدلة scripts/text-removal-evidence.mjs يعيد
// تنفيذ نفس الرياضيات داخل تقييم tsx المضمّن (المساعد هنا TS والمولّد mjs — يبقى
// التقييم ذاتيّ الاحتواء؛ أي تعديل هنا يستلزم مرآته هناك حرفياً).
//
// الدلالات (مجمدة بتعريف المهمة):
// - chebyshevPx: أقصى فرق بين قنوات RGB لبكسل واحد — لا يشمل ألفا.
// - countResidual: بكسلات داخل القناع (255) تتجاوز السماحية بين المخرج والمرجع النظيف.
// - countOutsideDiff: تطابق بتّي تام (RGBA كاملاً بشاملاً ألفا) خارج القناع (mask=0)
//   — المحرك لا يلمس إلا داخل منطقته.
// - maxChannelErr: أقصى خطأ قنوات داخل القناع (0 حين يكون القناع فارغاً).

export interface MaskLike {
  width: number;
  height: number;
  data: Uint8Array;
}

/** فشل بصوت عالٍ برسالة مفصّلة (نمط البيت — لا قيم عائدية كاذبة). */
function fail(fn: string, msg: string): never {
  throw new Error(`imageMetrics.${fn}: ${msg}`);
}

/** تحقق بافر RGBA بطول width*height*4. */
function requireRgba(fn: string, rgba: Uint8Array, width: number, height: number, label: string): void {
  if (!rgba) fail(fn, `${label} معدوم`);
  if (!(rgba instanceof Uint8Array)) fail(fn, `${label} ليس Uint8Array`);
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    fail(fn, `أبعاد غير صالحة ${width}×${height}`);
  }
  const expected = width * height * 4;
  if (rgba.length !== expected) {
    fail(fn, `${label}: الطول ${rgba.length} ≠ width*height*4 = ${expected} (${width}×${height})`);
  }
}

/** تحقق شكل القناع: data بطول width*height. */
function requireMask(fn: string, mask: MaskLike): void {
  if (!mask) fail(fn, 'mask معدوم');
  if (typeof mask !== 'object') fail(fn, 'mask ليس كائناً');
  if (!(mask.data instanceof Uint8Array)) fail(fn, 'mask.data ليس Uint8Array');
  const { width, height, data } = mask;
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    fail(fn, `أبعاد القناع غير صالحة ${width}×${height}`);
  }
  if (data.length !== width * height) {
    fail(fn, `mask.data: الطول ${data.length} ≠ width*height = ${width * height}`);
  }
}

/** الإضاءة Luma بتقسيم BT.601 (0.299r + 0.587g + 0.114b) — نفس عائلة عتبة
 *  التثنيت ≥128 في المحرك؛ تُستهلك لفحوص الحبر/الخلفية في الاختبارات. */
export function luma601(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** أقصى فرق قنوات RGB (شبيبشيف) عند فهرس البكسل i في البافرين. */
export function chebyshevPx(rgbaA: Uint8Array, rgbaB: Uint8Array, i: number): number {
  if (!Number.isInteger(i) || i < 0) fail('chebyshevPx', `فهرس بكسل غير صالح: ${i}`);
  const o = i * 4;
  if (o + 4 > rgbaA.length || o + 4 > rgbaB.length) {
    fail('chebyshevPx', `الفهرس ${i} خارج النطاق (أطوال ${rgbaA.length}/${rgbaB.length} بايت)`);
  }
  const dr = Math.abs(rgbaA[o]! - rgbaB[o]!);
  const dg = Math.abs(rgbaA[o + 1]! - rgbaB[o + 1]!);
  const db = Math.abs(rgbaA[o + 2]! - rgbaB[o + 2]!);
  return Math.max(dr, dg, db);
}

/** عدد البكسلات داخل القناع (255) حيث chebyshevPx(out, clean) > tol. */
export function countResidual(out: Uint8Array, clean: Uint8Array, mask: MaskLike, tol: number): number {
  requireMask('countResidual', mask);
  requireRgba('countResidual', out, mask.width, mask.height, 'out');
  requireRgba('countResidual', clean, mask.width, mask.height, 'clean');
  if (!Number.isInteger(tol) || tol < 0) fail('countResidual', `tol غير صالح: ${tol}`);
  let n = 0;
  const px = mask.width * mask.height;
  for (let p = 0; p < px; p++) {
    if (mask.data[p]! !== 255) continue;
    if (chebyshevPx(out, clean, p) > tol) n++;
  }
  return n;
}

/** عدد البكسلات خارج القناع (0) حيث يختلف أي من القنوات الأربع — تطابق بتّي تام. */
export function countOutsideDiff(out: Uint8Array, orig: Uint8Array, mask: MaskLike): number {
  requireMask('countOutsideDiff', mask);
  requireRgba('countOutsideDiff', out, mask.width, mask.height, 'out');
  requireRgba('countOutsideDiff', orig, mask.width, mask.height, 'orig');
  let n = 0;
  const px = mask.width * mask.height;
  for (let p = 0; p < px; p++) {
    if (mask.data[p]! !== 0) continue;
    const o = p * 4;
    if (out[o]! !== orig[o]! || out[o + 1]! !== orig[o + 1]! || out[o + 2]! !== orig[o + 2]! || out[o + 3]! !== orig[o + 3]!) {
      n++;
    }
  }
  return n;
}

/** أقصى chebyshevPx داخل القناع بين المخرج والمرجع النظيف (0 حين القناع فارغ). */
export function maxChannelErr(out: Uint8Array, clean: Uint8Array, mask: MaskLike): number {
  requireMask('maxChannelErr', mask);
  requireRgba('maxChannelErr', out, mask.width, mask.height, 'out');
  requireRgba('maxChannelErr', clean, mask.width, mask.height, 'clean');
  let m = 0;
  const px = mask.width * mask.height;
  for (let p = 0; p < px; p++) {
    if (mask.data[p]! !== 255) continue;
    const e = chebyshevPx(out, clean, p);
    if (e > m) m = e;
  }
  return m;
}
