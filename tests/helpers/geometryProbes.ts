// مسبارات المحاذاة الذهبية display↔image↔provider — دوال فطرية صرفة بلا vitest ولا
// حالة ولا ساعة ولا شبكة (P06-E08 · صف 6 من مصفوفة القبول STAGE 05/PHASE 06).
// كل مسبار يعيد حكماً كاملاً ProbeVerdict يستهلكه أي عقد اختباري: assertProbeVerdict
// يرمي بتفريغ المخالفات كلها فلا فشل صامت، وassertGoldenCase/assertGoldenDeep يحكمان
// مطابقة العطلة بالسماحية المصرّحة (exact / math / snap-1px) مع مسار كل قيمة.
import {
  canvasToDisplay,
  canvasToImageBox,
  clipBoxToSource,
  clipPolygonToBBox,
  displayToCanvas,
  displayToImage,
  displayToImageBox,
  imageToCanvasBox,
  imageToDisplay,
  imageToDisplayBox,
  isZoomInvariant,
  planTileGeometry,
  polygonArea,
  reAnchorOnCrop,
  reAnchorOnResize,
  translatePolygon,
} from '@shared/cleaning/geometry';
import type { ImageVersionRef, MaskGeometry } from '@shared/cleaning/model';
import {
  deriveProviderDimsPlan,
  KOMA_MAX_TILE_DIM,
  KOMA_OVERLAP_PX,
  KOMA_SEGMENT,
  STABILITY_AREA_MP_TOLERANCE,
  STABILITY_ASPECT_TOLERANCE,
  STABILITY_FIXED_MP,
  validateProviderResultDims,
  validateResizedBackDims,
} from '@shared/cleaning/providerSpace';
import type { ProviderDimsPolicy, ProviderDimsPlan } from '@shared/cleaning/providerSpace';

// ---- الأشكال الفطرية (تكافؤ بنائي مع BBox/ViewportState بلا استيراد عقد إضافي) ----
export interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
  dpr: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Geom {
  bbox: Rect;
  polygon: number[][] | null;
}
export type TolKind = 'exact' | 'math' | 'snap-1px';

/** سماحيات المسبارات: math للكسور الناعمة، snap-1px لجولات التثبيت البكسلية. */
export const GEOMETRY_EPS = { mathAbs: 2e-9, mathRel: 1e-9, perChainHop: 1e-9, snapPx: 1 } as const;

/** حكم مسبار كامل — يُفرَّغ بأكمله عند الرمي (probe/caseId/ops/السلسلة/الأخطاء). */
export interface ProbeVerdict {
  probe: string;
  caseId: string;
  op: string;
  spaces: string[];
  chain: number;
  tolerance: { kind: TolKind; epsAbs: number; epsRel: number };
  maxAbsErr: number;
  maxRelErr: number;
  ok: boolean;
  violations: string[];
}

// ---- أدوات داخلية ----
function finish(
  probe: string,
  caseId: string,
  op: string,
  spaces: string[],
  chain: number,
  kind: TolKind,
  maxAbsErr: number,
  maxRelErr: number,
  violations: string[],
): ProbeVerdict {
  const epsAbs = kind === 'math' ? GEOMETRY_EPS.mathAbs : kind === 'snap-1px' ? GEOMETRY_EPS.snapPx : 0;
  const epsRel = kind === 'math' ? GEOMETRY_EPS.mathRel : 0;
  return {
    probe,
    caseId,
    op,
    spaces,
    chain,
    tolerance: { kind, epsAbs, epsRel },
    maxAbsErr,
    maxRelErr,
    ok: violations.length === 0,
    violations,
  };
}

function boxAbsErr(a: Rect, b: Rect): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h));
}

function relOf(abs: number, mag: number): number {
  return abs / Math.max(1, Math.abs(mag));
}

function boxMag(b: Rect): number {
  return Math.max(Math.abs(b.x), Math.abs(b.y), Math.abs(b.w), Math.abs(b.h), Math.abs(b.x + b.w), Math.abs(b.y + b.h));
}

function maskGeom(g: Geom, width: number, height: number, space: 'page' | 'display'): MaskGeometry {
  return { bbox: g.bbox, polygon: g.polygon, sourceWidth: width, sourceHeight: height, space };
}

function intersectBoxes(a: Rect, b: Rect): Rect | null {
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// ---- مسبار 1: جولة كاملة image→display→image و image→canvas→image (ε لكل قفزة) ----
export function probeRoundTrip(g: Geom, vp: Viewport, caseId = ''): ProbeVerdict {
  const chain = 2;
  const violations: string[] = [];
  const viaDisplay = displayToImageBox(imageToDisplayBox(g.bbox, vp), vp);
  const viaCanvas = canvasToImageBox(imageToCanvasBox(g.bbox, vp), vp);
  let maxAbs = Math.max(boxAbsErr(g.bbox, viaDisplay), boxAbsErr(g.bbox, viaCanvas));
  if (g.polygon !== null) {
    for (const p of g.polygon) {
      const src = { x: p[0]!, y: p[1]! };
      const a = displayToImage(imageToDisplay(src, vp), vp);
      const b = displayToImage(canvasToDisplay(displayToCanvas(imageToDisplay(src, vp), vp), vp), vp);
      maxAbs = Math.max(maxAbs, Math.abs(a.x - src.x), Math.abs(a.y - src.y), Math.abs(b.x - src.x), Math.abs(b.y - src.y));
    }
  }
  const eps = GEOMETRY_EPS.perChainHop * chain;
  if (maxAbs > eps) violations.push(`جولة كاملة خارج ε السلسلة (${chain} قفزات): ${maxAbs} > ${eps}`);
  return finish('round-trip', caseId, 'identity', ['image', 'display', 'canvas'], chain, 'math', maxAbs, relOf(maxAbs, boxMag(g.bbox)), violations);
}

// ---- مسبار 2: ثبات القناع المثابر تحت إطارات مختلفة (isZoomInvariant) + عزل مضاد ----
export function probeStabilityUnderViewport(g: Geom, vps: Viewport[], srcDims?: { width: number; height: number }, caseId = ''): ProbeVerdict {
  const violations: string[] = [];
  const src = srcDims ?? { width: Math.max(1, g.bbox.x + g.bbox.w), height: Math.max(1, g.bbox.y + g.bbox.h) };
  const pageGeo = maskGeom(g, src.width, src.height, 'page');
  for (let i = 0; i < vps.length; i++) {
    for (let j = i + 1; j < vps.length; j++) {
      const a = vps[i]!;
      const b = vps[j]!;
      if (!isZoomInvariant(pageGeo, a, b)) violations.push(`قناع page فقد الثبات تحت الإطارين ${i}/${j}`);
      // عزل مضاد: توأم display-space يجب أن يُنكشف تحت إطارين مختلفين حين تختلف صورته فعلاً
      const imgA = displayToImageBox(g.bbox, a);
      const imgB = displayToImageBox(g.bbox, b);
      if (boxAbsErr(imgA, imgB) > GEOMETRY_EPS.mathAbs && isZoomInvariant(maskGeom(g, src.width, src.height, 'display'), a, b)) {
        violations.push(`توأم display بقي ثابتاً زائفاً تحت الإطارين ${i}/${j}`);
      }
    }
  }
  return finish('stability', caseId, 'zoom', ['image', 'display', 'page'], 1, 'math', 0, 0, violations);
}

// ---- مسبار 3: المزوّد لا يرى أرقام الواجهة أبداً — الخطة من بكسل الصورة حصراً ----
export function probeProviderNeverUi(
  imageDims: { width: number; height: number },
  displayCase: { bbox: Rect },
  vp: Viewport,
  policy: ProviderDimsPolicy,
  maskPngBytes: number | null = null,
  caseId = '',
): ProbeVerdict {
  const violations: string[] = [];
  const planA = deriveProviderDimsPlan({ sourceWidth: imageDims.width, sourceHeight: imageDims.height, maskPngBytes, policy });
  // اضطراب مشتق من العرض حيّ تحت الإطار — يعيش ويُسلسل لكنه لا يدخل النداء أبداً
  const perturbed = imageToDisplayBox(displayCase.bbox, vp);
  const noise = JSON.stringify({ display: perturbed, viewport: vp });
  if (noise.length === 0) violations.push('اضطراب العرض تسلسل فارغاً — المسبار مكسور');
  const planB = deriveProviderDimsPlan({ sourceWidth: imageDims.width, sourceHeight: imageDims.height, maskPngBytes, policy });
  if (JSON.stringify(planA) !== JSON.stringify(planB)) violations.push('الخطة انحرفت بمجرد وجود أرقام العرض');
  // أبعاد الطلب مرساة ببكسل الصورة حصراً: لا تنمو فوق المصدر أبداً (الكبس أرضاً/الاحتواء
  // يصغّران)، وتطابق المصدر بالضبط في المسارين المباشر والمقطّع.
  if (planB.requestWidth > imageDims.width || planB.requestHeight > imageDims.height) {
    violations.push(`أبعاد الطلب ${planB.requestWidth}×${planB.requestHeight} تنمو فوق بكسل الصورة ${imageDims.width}×${imageDims.height}`);
  }
  if ((planB.strategy === 'tiled' || planB.strategy === 'direct') && (planB.requestWidth !== imageDims.width || planB.requestHeight !== imageDims.height)) {
    violations.push(`أبعاد الطلب في المسار ${planB.strategy} ليست بكسل الصورة ${imageDims.width}×${imageDims.height}`);
  }
  return finish('provider-never-ui', caseId, 'provider-dims', ['image', 'display', 'provider'], 1, 'exact', 0, 0, violations);
}

// ---- مسبار 4: إعادة إرساء القياس + حد المساحة |A'−A·fx·fy| ≤ wf+hf+1 ----
export function probeResizeReanchor(
  src: { width: number; height: number; ref: ImageVersionRef },
  dst: { width: number; height: number; ref: ImageVersionRef },
  g: Geom,
  caseId = '',
): ProbeVerdict {
  const violations: string[] = [];
  const fx = dst.width / src.width;
  const fy = dst.height / src.height;
  const snapshot = JSON.stringify(src.ref);
  const out = reAnchorOnResize(maskGeom(g, src.width, src.height, 'page'), dst.ref, fx, fy);
  if (JSON.stringify(src.ref) !== snapshot) violations.push('مرساة المصدر تحوّرت (نقاء المرجع مكسور)');
  let maxAbs = Math.max(
    Math.abs(out.bbox.x - g.bbox.x * fx),
    Math.abs(out.bbox.y - g.bbox.y * fy),
    Math.abs(out.bbox.w - g.bbox.w * fx),
    Math.abs(out.bbox.h - g.bbox.h * fy),
  );
  if (g.polygon !== null && out.polygon !== null) {
    if (out.polygon.length !== g.polygon.length) violations.push('عدد رؤوس المضلع تغيّر');
    for (let i = 0; i < Math.min(out.polygon.length, g.polygon.length); i++) {
      maxAbs = Math.max(maxAbs, Math.abs(out.polygon[i]![0]! - g.polygon[i]![0]! * fx), Math.abs(out.polygon[i]![1]! - g.polygon[i]![1]! * fy));
    }
  } else if ((g.polygon === null) !== (out.polygon === null)) {
    violations.push('شكل المضلع انقلب بين null وقيمة');
  }
  if (out.sourceWidth !== dst.width || out.sourceHeight !== dst.height) violations.push('أبعاد المصدر الجديدة في المرساة خاطئة');
  if (out.space !== 'page') violations.push('الفضاء تغيّر عند إعادة الإرساء');
  const areaErr = Math.abs(out.bbox.w * out.bbox.h - g.bbox.w * g.bbox.h * fx * fy);
  const areaBound = g.bbox.w * fx + g.bbox.h * fy + 1; // wf+hf+1 بصيغة الحرف للتكبير الموحد
  if (areaErr > areaBound) violations.push(`حد المساحة مكسور: ${areaErr} > ${areaBound}`);
  if (maxAbs > GEOMETRY_EPS.mathAbs) violations.push(`تحجيم إعادة الإرساء خارج ε: ${maxAbs}`);
  return finish('resize-reanchor', caseId, 'resize', ['image', 'page'], 1, 'math', maxAbs, relOf(maxAbs, boxMag(g.bbox)), violations);
}

// ---- مسبار 5: إعادة إرساء القصّ — كلي الدخول / جزئي / null (خارج أو منحل) ----
export function probeCropReanchor(
  crop: Rect,
  g: Geom,
  src: { width: number; height: number; ref: ImageVersionRef; nextRef?: ImageVersionRef },
  caseId = '',
): ProbeVerdict {
  const violations: string[] = [];
  const clipped = clipBoxToSource(crop, src.width, src.height);
  const next: ImageVersionRef =
    src.nextRef ?? { ...src.ref, version: src.ref.version + 1, width: clipped?.w ?? 0, height: clipped?.h ?? 0 };
  const snapshot = JSON.stringify(src.ref);
  const out = reAnchorOnCrop(maskGeom(g, src.width, src.height, 'page'), next, crop);
  if (JSON.stringify(src.ref) !== snapshot) violations.push('مرساة المصدر تحوّرت (نقاء المرجع مكسور)');
  const inter = clipped === null ? null : intersectBoxes(g.bbox, clipped);
  const expectedPoly = g.polygon === null || clipped === null ? null : clipPolygonToBBox(g.polygon, clipped);
  const expectNull = inter === null || (expectedPoly !== null && expectedPoly.length < 3);
  let maxAbs = 0;
  if (expectNull) {
    if (out !== null) violations.push('توقّع null (خارج القصّ أو مضلع منحل) لكن أُعيدت هندسة');
  } else if (out === null) {
    violations.push('توقّع هندسة معاد إرساؤها لكن أُعيد null');
  } else {
    const want = inter!;
    maxAbs = Math.max(Math.abs(out.bbox.x - (want.x - crop.x)), Math.abs(out.bbox.y - (want.y - crop.y)), Math.abs(out.bbox.w - want.w), Math.abs(out.bbox.h - want.h));
    if (maxAbs > GEOMETRY_EPS.mathAbs) violations.push(`صندوق إعادة الإرساء خارج ε: ${maxAbs}`);
    if (out.sourceWidth !== next.width || out.sourceHeight !== next.height) violations.push('أبعاد المصدر الجديدة في المرساة خاطئة');
    if (out.space !== 'page') violations.push('الفضاء تغيّر عند إعادة الإرساء');
    if (g.polygon === null) {
      if (out.polygon !== null) violations.push('قناع bbox-only اكتسب مضلعاً');
    } else if (out.polygon === null) {
      violations.push('المضلع ضاع عند إعادة الإرساء');
    } else {
      if (want.w === g.bbox.w && want.h === g.bbox.h && expectedPoly !== null) {
        const shifted = translatePolygon(expectedPoly, -crop.x, -crop.y);
        const drift = out.polygon.reduce((m, p, i) => Math.max(m, Math.abs(p[0]! - shifted[i]![0]!), Math.abs(p[1]! - shifted[i]![1]!)), 0);
        maxAbs = Math.max(maxAbs, drift);
        if (drift > GEOMETRY_EPS.mathAbs) violations.push('الحالة الكلية الداخلية ليست إزاحة نقية بالضبط');
      }
      for (const p of out.polygon) {
        if (p[0]! < -GEOMETRY_EPS.mathAbs || p[1]! < -GEOMETRY_EPS.mathAbs || p[0]! > out.sourceWidth + GEOMETRY_EPS.mathAbs || p[1]! > out.sourceHeight + GEOMETRY_EPS.mathAbs) {
          violations.push('رأس مضلع خارج نافذة القصّ');
        }
      }
      if (Math.abs(polygonArea(out.polygon)) > Math.abs(polygonArea(g.polygon)) + GEOMETRY_EPS.mathAbs) {
        violations.push('مساحة المضلع كبرت بعد القصّ (القصّ لا يزيد مساحة أبداً)');
      }
    }
  }
  return finish('crop-reanchor', caseId, 'crop', ['image', 'crop', 'page'], 1, 'math', maxAbs, relOf(maxAbs, boxMag(g.bbox)), violations);
}

// ---- مسبار 6: التقطيع — أضلاع ≤ السقف الفعّال، تداخل متتالٍ 160، اتحاد ⊇ الإقليم ----
function axisCoverage(tiles: Rect[], axis: 'x' | 'y', region: Rect, label: string, violations: string[]): void {
  const startOf = (t: Rect): number => (axis === 'x' ? t.x : t.y);
  const endOf = (t: Rect): number => (axis === 'x' ? t.x + t.w : t.y + t.h);
  const near = axis === 'x' ? region.x : region.y;
  const far = axis === 'x' ? region.x + region.w : region.y + region.h;
  const starts = [...new Set(tiles.map((t) => startOf(t)))].sort((p, q) => p - q);
  if (starts[0] !== near) violations.push(`${label}: محور ${axis} يبدأ عند ${String(starts[0])} لا عند ${near}`);
  if (starts.length > 1) {
    for (const t of tiles) {
      const extent = endOf(t) - startOf(t);
      if (extent > KOMA_SEGMENT + GEOMETRY_EPS.mathAbs) violations.push(`${label}: قسمة محور ${axis} بطول ${extent} تتجاوز ${KOMA_SEGMENT}`);
    }
    for (let i = 1; i < starts.length; i++) {
      const prevEnd = Math.max(...tiles.filter((t) => startOf(t) === starts[i - 1]).map((t) => endOf(t)));
      const overlap = prevEnd - (starts[i] as number);
      if (Math.abs(overlap - KOMA_OVERLAP_PX) > GEOMETRY_EPS.mathAbs) violations.push(`${label}: تداخل محور ${axis} = ${overlap} ≠ ${KOMA_OVERLAP_PX}`);
    }
  }
  const last = starts[starts.length - 1] as number;
  const lastEnd = Math.max(...tiles.filter((t) => startOf(t) === last).map((t) => endOf(t)));
  if (Math.abs(lastEnd - far) > GEOMETRY_EPS.mathAbs) violations.push(`${label}: محور ${axis} ينتهي عند ${lastEnd} لا عند ${far}`);
}

function checkTileFamily(tiles: Rect[], region: Rect, cap: number, label: string, violations: string[]): void {
  if (tiles.length === 0) {
    violations.push(`${label}: صفر بلاطات`);
    return;
  }
  for (const t of tiles) {
    if (!(t.w > 0) || !(t.h > 0)) violations.push(`${label}: بلاطة منعدمة ${t.w}×${t.h}`);
    if (t.w > cap || t.h > cap) violations.push(`${label}: ضلع بلاطة ${Math.max(t.w, t.h)} يتجاوز السقف الفعّال ${cap}`);
    if (t.x < region.x - GEOMETRY_EPS.mathAbs || t.y < region.y - GEOMETRY_EPS.mathAbs || t.x + t.w > region.x + region.w + GEOMETRY_EPS.mathAbs || t.y + t.h > region.y + region.h + GEOMETRY_EPS.mathAbs) {
      violations.push(`${label}: بلاطة خارج الإقليم`);
    }
  }
  axisCoverage(tiles, 'x', region, label, violations);
  axisCoverage(tiles, 'y', region, label, violations);
}

export function probeProviderTiling(g: Geom, srcDims: { width: number; height: number }, policy: ProviderDimsPolicy, caseId = ''): ProbeVerdict {
  const violations: string[] = [];
  const cap = policy.maxInputSide !== null ? Math.min(KOMA_MAX_TILE_DIM, policy.maxInputSide) : KOMA_MAX_TILE_DIM;
  const plan = deriveProviderDimsPlan({ sourceWidth: srcDims.width, sourceHeight: srcDims.height, maskPngBytes: null, policy });
  if (Math.max(srcDims.width, srcDims.height) > KOMA_MAX_TILE_DIM) {
    if (plan.strategy !== 'tiled') violations.push('أكبر ضلع > 1800 دون تقطيع');
    if (plan.tiles.length < 2) violations.push('توقّع بلاطتين فأكثر');
  }
  if (plan.strategy === 'tiled') {
    checkTileFamily(plan.tiles.map((t) => t.box), { x: 0, y: 0, w: srcDims.width, h: srcDims.height }, cap, 'خطة', violations);
    for (const t of plan.tiles) {
      if (t.requestWidth > t.box.w || t.requestHeight > t.box.h) violations.push('أبعاد طلب القسمة تتجاوز القسمة (الكبس أرضاً مكسور)');
    }
  }
  checkTileFamily(planTileGeometry(g.bbox, KOMA_SEGMENT, KOMA_OVERLAP_PX, cap), g.bbox, cap, 'قناع', violations);
  return finish('provider-tiling', caseId, 'provider-tile', ['image', 'provider'], 1, 'exact', 0, 0, violations);
}

// ---- مسبار 7: حرّاس أبعاد الردّ والإياب — أحكامهم مطابقة لرياضيات الخطة ----
export function probeDimsGuard(
  plan: ProviderDimsPlan,
  policy: ProviderDimsPolicy,
  resultDims: { width: number; height: number },
  resizedDims: { width: number; height: number },
  caseId = '',
): ProbeVerdict {
  const violations: string[] = [];
  const vr = validateProviderResultDims(resultDims, plan, policy);
  const vrb = validateResizedBackDims(resizedDims, plan);
  const reqMatch = resultDims.width === plan.requestWidth && resultDims.height === plan.requestHeight;
  const tgtMatch = resizedDims.width === plan.targetWidth && resizedDims.height === plan.targetHeight;
  if (vr.dimsMatch !== reqMatch) violations.push('dimsMatch للردّ لا يطابق مقارنة أبعاد الطلب');
  if (vrb.dimsMatch !== tgtMatch) violations.push('dimsMatch للإياب لا يطابق مقارنة الهدف');
  let expectedOk = reqMatch;
  if (policy.outputDims === 'fixed-mp') {
    const targetAspect = plan.targetWidth / plan.targetHeight;
    const areaMp = (resultDims.width * resultDims.height) / 1e6;
    expectedOk =
      Math.abs(resultDims.width / resultDims.height - targetAspect) <= STABILITY_ASPECT_TOLERANCE * targetAspect &&
      areaMp >= STABILITY_FIXED_MP - STABILITY_AREA_MP_TOLERANCE &&
      areaMp <= STABILITY_FIXED_MP + STABILITY_AREA_MP_TOLERANCE;
  }
  if (vr.ok !== expectedOk) violations.push(`حارس الردّ حكم ${String(vr.ok)} والمتوقع ${String(expectedOk)} (${vr.reason})`);
  if (vrb.ok !== tgtMatch) violations.push(`حارس الإياب حكم ${String(vrb.ok)} والمتوقع ${String(tgtMatch)} (${vrb.reason})`);
  return finish('dims-guard', caseId, 'provider-dims', ['image', 'provider'], 1, 'exact', 0, 0, violations);
}

// ---- الأحكام: رمي بتفريغ كامل + مطابقة العطلة بالسماحية ----
export function assertProbeVerdict(v: ProbeVerdict): void {
  if (!v.ok) {
    throw new Error(
      `مسبار ${v.probe} [${v.caseId}] (${v.op} · ${v.spaces.join('↔')} · chain=${v.chain} · tol=${v.tolerance.kind}/${v.tolerance.epsAbs}) فشل — ` +
        `maxAbsErr=${v.maxAbsErr} maxRelErr=${v.maxRelErr}\nالمخالفات (${v.violations.length}):\n- ${v.violations.join('\n- ')}`,
    );
  }
}

export function assertGoldenCase(expected: number, actual: number, tolerance: TolKind): void {
  const diff = Math.abs(actual - expected);
  let ok = false;
  if (tolerance === 'exact') ok = expected === actual;
  else if (tolerance === 'math') ok = diff <= GEOMETRY_EPS.mathAbs || diff <= GEOMETRY_EPS.mathRel * Math.abs(expected);
  else ok = Number.isInteger(actual) && diff <= GEOMETRY_EPS.snapPx; // snap-1px: الجهة المثبتة صحيحة وضمن بكسل
  if (!ok) throw new Error(`حالة ذهبية (${tolerance}) عند المسار المذكور: expected=${expected} actual=${actual} Δ=${diff}`);
}

export function assertGoldenDeep(expected: unknown, actual: unknown, tolerance: TolKind, path = '$'): void {
  if (expected === null || actual === null) {
    if (expected !== actual) throw new Error(`${path}: انقلاب null (${String(expected)} ≠ ${String(actual)})`);
    return;
  }
  if (typeof expected === 'number' || typeof actual === 'number') {
    if (typeof expected !== 'number' || typeof actual !== 'number') throw new Error(`${path}: نوع عددي مختلف`);
    assertGoldenCase(expected, actual, tolerance);
    return;
  }
  if (Array.isArray(expected) || Array.isArray(actual)) {
    if (!Array.isArray(expected) || !Array.isArray(actual) || expected.length !== actual.length) throw new Error(`${path}: شكل المصفوفة مختلف`);
    for (let i = 0; i < expected.length; i++) assertGoldenDeep(expected[i], actual[i], tolerance, `${path}[${i}]`);
    return;
  }
  if (typeof expected === 'object' && typeof actual === 'object') {
    const ek = Object.keys(expected);
    const ak = Object.keys(actual);
    if (JSON.stringify(ek) !== JSON.stringify(ak)) throw new Error(`${path}: مفاتيح مختلفة ${JSON.stringify(ek)} ≠ ${JSON.stringify(ak)}`);
    for (const k of ek) assertGoldenDeep((expected as Record<string, unknown>)[k], (actual as Record<string, unknown>)[k], tolerance, `${path}.${k}`);
    return;
  }
  if (expected !== actual) throw new Error(`${path}: قيمة غير عددية مختلفة (${String(expected)} ≠ ${String(actual)})`);
}
