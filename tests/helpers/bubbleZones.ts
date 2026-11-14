// مناطق قياس فقاعات الحوار — STAGE 05 · PHASE 11 (FR-T5-002 · صف 11 من مصفوفة
// القبول). التوءم TS النقي لرياضيات مناطق القياس المجمدة في التحكيمين المركزيين
// 11-15/11-16: دوال فطرية صرفة فوق هندسة المضلعات + شبكة البكسل — لا vitest ولا
// sharp ولا حالة ولا ساعة (مرآة نمط tests/helpers/imageMetrics.ts وgeometryProbes.ts).
//
// الرياضيات المجمدة (مطابقة بتّياً لما في scripts/gen-bubble-cleanup-corpus.mjs
// ولتقييمات tsx المضمّنة في scripts/gen-bubble-cleanup-golden.mjs و
// scripts/bubble-cleanup-evidence.mjs — أربع مرايا لرياضيات واحدة؛ أي تعديل هنا
// يستلزم مرآته في الثلاثة الأخرى حرفياً):
// - convention مركز البكسل: كل بكسل (x, y) يُقيَّم عند c = (x+0.5, y+0.5).
// - inside_b = pointInPolygon(bubblePolygon) — رمي شعاعي قياسي.
// - edgeDist_b = أدنى مسافة من c إلى حواف المضلع (خط مركز الحد).
// - AA_TOL = 1: الحلقة R_b = inside ∧ edgeDist ≤ borderWidth/2 + AA_TOL
//   (سماكة الحد المركّزة + التنعيم)؛ الجوف الخام I_b^raw = inside ∧ edgeDist >
//   borderWidth/2 + AA_TOL.
// - T_b = tailPolygon ? pointInPolygon(tailPolygon) : ∅.
// - الأولوية T > R > I: الذيل يُطرح من الحلقة والجوف (بكسل الذيل لا ينتمي
//   إليهما أبداً مهما كان موقعه من مضلع الفقاعة).
// - fillZone = ∪ I_b؛ exterior = الصفحة ∖ fillZone. هذه الدالة تقيس فقاعة
//   واحدة فتُعيد exterior = الصفحة ∖ I_b لفقاعتها؛ اتحاد الفقاعات المتعددة
//   (BC-02) يركّبه المستهلك: exterior_الحالة = ∩ exterior_b أو الصفحة ∖ ∪I_b.
//
// المستهلكون: اختبارات تنظيف الفقاعات (Wave-3) فوق عطلة
// tests/fixtures/corpus/bubble-cleanup/ — تُقارن مناطق المقياس ضد مخرج المحرك:
// الجوف ضد الزوج النظيف (بقايا التعبئة)، والحلقة/الذيل/الخارجية ضد المدخول
// بتّياً 4 قنوات (11-15: المحرك لا يلمس إلا جوفه).

/** أرضية حقيقة الفقاعة كما في بيان العطلة (manifest.json → bubbles[]). */
export interface BubbleGroundTruth {
  /** مضلع خط مركز الحد — رؤوس [x, y] (كثيف: معاينة القطع الناقص أو حدود الاتحاد
   *  للصدفات أو الرؤوس الصريحة لنجيمة/تموّج). */
  bubblePolygon: number[][];
  /** سماكة حد الفقاعة (يتركّز حول المضلع — نصفه داخل ونصفه خارجه). */
  borderWidth: number;
  /** مضلع الذيل إن وُجد (يُرسم فوق الفقاعة — قانون الطبقات 11-16) أو null. */
  tailPolygon: number[][] | null;
}

/** مناطق القياس الأربع — بايت لكل بكسل (255 = داخل المنطقة، 0 = خارجها). */
export interface BubbleZones {
  /** R_b: حلقة الحد (داخل الفقاعة قرب خط المركز) مطروحاً منها الذيل. */
  ring: Uint8Array;
  /** I_b: جوف القياس (التعبئة تقاس هنا ضد الزوج النظيف) مطروحاً منه الذيل. */
  interior: Uint8Array;
  /** T_b: كامل مضلع الذيل (يُقارن ضد المدخول بتّياً — صفر فرق دائماً). */
  tail: Uint8Array;
  /** الصفحة ∖ I_b لهذه الفقاعة (11-15: خارج منطقة التعبئة — صفر فرق دائماً). */
  exterior: Uint8Array;
}

/** سماحية التنعيم لمنطقة الحد (مجمدة — 11-15). */
const AA_TOL = 1;

/** فشل بصوت عالٍ برسالة مفصّلة (نمط البيت — لا فشل صامت ولا قيم عائدية كاذبة). */
function fail(fn: string, msg: string): never {
  throw new Error(`bubbleZones.${fn}: ${msg}`);
}

/** تحقق شكل مضلع: ≥ 3 رؤوس، كل رأس زوج أعداد منتهية. */
function requirePolygon(fn: string, poly: unknown, label: string): void {
  if (!Array.isArray(poly)) fail(fn, `${label} ليس مصفوفة`);
  if (poly.length < 3) fail(fn, `${label}: ${poly.length} رؤوس < 3 — الهندسة تتطلب مضلعاً (11-2)`);
  for (const v of poly) {
    if (!Array.isArray(v) || v.length !== 2) fail(fn, `${label}: رأس ليس زوجاً [x, y]`);
    const x = (v as unknown[])[0];
    const y = (v as unknown[])[1];
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
      fail(fn, `${label}: رأس بإحداثيات غير عددية/منتهية`);
    }
  }
}

/** تحقق أبعاد الصفحة: عددان صحيحان موجبان. */
function requireDims(fn: string, width: number, height: number): void {
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    fail(fn, `أبعاد غير صالحة ${width}×${height}`);
  }
}

/** نقطة داخل مضلع؟ (رمي شعاعي قياسي — البكسلات تُقيَّم عند مراكزها). */
function pointInPolygon(x: number, y: number, poly: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]![0]!;
    const yi = poly[i]![1]!;
    const xj = poly[j]![0]!;
    const yj = poly[j]![1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** مسافة نقطة إلى قطعة مستقيمة (أقرب نقطة على القطعة). */
function distPointToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** أدنى مسافة من نقطة إلى حواف المضلع (خط مركز الحد). */
function polygonEdgeMinDist(x: number, y: number, poly: number[][]): number {
  let m = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distPointToSegment(x, y, poly[j]![0]!, poly[j]![1]!, poly[i]![0]!, poly[i]![1]!);
    if (d < m) m = d;
  }
  return m;
}

/** غلاف هُللي [minX, minY, maxX, maxY] لاتحاد قوائم رؤوس. */
function polygonHull(polys: number[][][]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const poly of polys) {
    for (const v of poly) {
      if (v[0]! < x0) x0 = v[0]!;
      if (v[1]! < y0) y0 = v[1]!;
      if (v[0]! > x1) x1 = v[0]!;
      if (v[1]! > y1) y1 = v[1]!;
    }
  }
  return [x0, y0, x1, y1];
}

/**
 * حساب مناطق القياس لفقاعة واحدة فوق صفحة width×height.
 *
 * النتيجة أربع مصفوفات بطول width*height (255 = داخل المنطقة): ring/interior/tail
 * وexterior = الصفحة ∖ I_b. الحساب مقيّد داخلياً بصندوق غلاف (المضلع ∪ الذيل)
 * + هامش 1px — المناطق الثلاث الأولى محتواة فيه حتماً والبقية أصفار/خارجية
 * بحكم التعريف (النتيجة مطابقة بتّياً للمسح الكامل للصفحة).
 */
export function computeBubbleZones(gt: BubbleGroundTruth, width: number, height: number): BubbleZones {
  const fn = 'computeBubbleZones';
  if (!gt || typeof gt !== 'object') fail(fn, 'أرضية الحقيقة معدومة');
  requirePolygon(fn, gt.bubblePolygon, 'bubblePolygon');
  if (typeof gt.borderWidth !== 'number' || !Number.isFinite(gt.borderWidth) || gt.borderWidth <= 0) {
    fail(fn, `borderWidth غير صالح: ${String(gt.borderWidth)}`);
  }
  if (gt.tailPolygon !== null && gt.tailPolygon !== undefined) {
    requirePolygon(fn, gt.tailPolygon, 'tailPolygon');
  }
  requireDims(fn, width, height);

  const px = width * height;
  const ring = new Uint8Array(px);
  const interior = new Uint8Array(px);
  const tail = new Uint8Array(px);
  const tailPoly = gt.tailPolygon ?? null;

  // صندوق العمل: غلاف المضلع ∪ الذيل + هامش 1px (مقصوص إلى الصفحة)
  const hull = polygonHull(tailPoly ? [gt.bubblePolygon, tailPoly] : [gt.bubblePolygon]);
  const xStart = Math.max(0, Math.floor(hull[0]) - 1);
  const yStart = Math.max(0, Math.floor(hull[1]) - 1);
  const xEnd = Math.min(width - 1, Math.ceil(hull[2]) + 1);
  const yEnd = Math.min(height - 1, Math.ceil(hull[3]) + 1);
  const ringReach = gt.borderWidth / 2 + AA_TOL;

  for (let y = yStart; y <= yEnd; y++) {
    const cy = y + 0.5;
    for (let x = xStart; x <= xEnd; x++) {
      const cx = x + 0.5;
      const idx = y * width + x;
      // الأولوية T > R > I (11-15): الذيل أولاً ثم يُطرح من الحلقة والجوف
      const inTail = tailPoly ? pointInPolygon(cx, cy, tailPoly) : false;
      if (inTail) tail[idx] = 255;
      if (!pointInPolygon(cx, cy, gt.bubblePolygon)) continue;
      const d = polygonEdgeMinDist(cx, cy, gt.bubblePolygon);
      if (d <= ringReach) {
        if (!inTail) ring[idx] = 255;
      } else if (!inTail) {
        interior[idx] = 255;
      }
    }
  }

  // exterior = الصفحة ∖ fillZone؛ لفقاعة واحدة fillZone = I_b
  const exterior = new Uint8Array(px);
  for (let p = 0; p < px; p++) exterior[p] = interior[p] === 255 ? 0 : 255;
  return { ring, interior, tail, exterior };
}

/** عدد بكسلات المنطقة (القيمة 255) — مع تحقق النوع. */
export function countZonePixels(z: Uint8Array): number {
  if (!(z instanceof Uint8Array)) fail('countZonePixels', 'المدخل ليس Uint8Array');
  let n = 0;
  for (let i = 0; i < z.length; i++) if (z[i] === 255) n++;
  return n;
}
