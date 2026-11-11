// tests/helpers/backgroundZones.ts — STAGE 05 · PHASE 12 (FR-T5-003 · صف 12)
// ============================================================================
// التوأم القياسي (مرآة bubbleZones.ts من P11): رياضيات المناطق والحلقات
// والأشرطة ذاتية الاحتواء لاستهلاك اختبارات الصف 12 — نسخ معاد حرفياً،
// لا استيراد من المحرك ولا من المولّد (عقيدة «القديم لا يُمسّ»: كل وحدة
// مكتملة بنفسها). كل الحسابات حتمية بتّياً — مرآة عقد P12 المجمد:
// src/shared/cleaning/backgroundRestoration.ts (BOUNDS الـ18) لكن دون
// استيرادها: التوثيق المتقاطع يلتقطه اختبار العقد نفسه.
// ============================================================================

export interface TwinZoneRect { x: number; y: number; w: number; h: number; }

export interface TwinRingSample { x: number; y: number; r: number; g: number; b: number; }

/** مرآة الحدود المستعملة في التوائم (القيم الحرفية — عقد P12:73-92). */
export const TWIN_BOUNDS = {
  ringOuterPx: 3,
  ringInnerPx: 1,
  outlierTau: 48,
  ringMinSamples: 16,
  flatSpanTau: 4,
  gradientResTau: 4,
  patternGuardRejectFrac: 0.05,
  interiorStdTau: 10,
  interiorResidualTau: 8,
  residualTol: 8,
  periodicMinLag: 12,
  periodicMaxLag: 64,
  periodicThreshold: 0.75,
  periodicVisibilityFloor: 8,
} as const;

/** مضلع مستطيل بإحداثيات بكسل مغلقة [x, x+w) — 4 رؤوس ≥3 (قانون 11-2). */
export function twinRectPolygon(r: TwinZoneRect): number[][] {
  // قاع عند y+h (اصطلاح stampPolygon النصف-صحيح النصف-مفتوح — الختم = w×h بالضبط).
  return [
    [r.x, r.y],
    [r.x + r.w - 1, r.y],
    [r.x + r.w - 1, r.y + r.h],
    [r.x, r.y + r.h],
  ];
}

/** نقطة داخل مضلع (فردي-زوجي) — مرآة مسح maskOps/geometry المتسق. */
export function twinPointInPolygon(px: number, py: number, poly: number[][]): boolean {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    // تفكيك مؤشَّر صريح بلا «possibly undefined» تحت noUncheckedIndexedAccess
    // (درس M10: الاستيراد كان سيسقط بوابة tsc الصفرية).
    const xi = poly[i]![0]!;
    const yi = poly[i]![1]!;
    const xj = poly[j]![0]!;
    const yj = poly[j]![1]!;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** بكسلات نطاق المنطقة [x, x+w)×[y, y+h). */
export function twinZonePixels(w: number, h: number, rect: TwinZoneRect): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let y = Math.max(0, rect.y); y < Math.min(h, rect.y + rect.h); y++) {
    for (let x = Math.max(0, rect.x); x < Math.min(w, rect.x + rect.w); x++) out.push([x, y]);
  }
  return out;
}

/**
 * بكسلات الحلقة الخارجية (dilate(zone,3) ∖ dilate(zone,1)) لمنطقة مستطيلة —
 * شريط بعرض 2px يبدأ بإزاحة 1px عن الحافة (قانون 12-2: تحييد هالة AA
 * المقابلة لقانون A2-1 من P10) مقصوص على حدود الصورة.
 */
export function twinRingBand(w: number, h: number, rect: TwinZoneRect): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const x0 = rect.x, y0 = rect.y, x1 = rect.x + rect.w, y1 = rect.y + rect.h;
  const inHalo1 = (x: number, y: number) =>
    x >= x0 - TWIN_BOUNDS.ringInnerPx && x < x1 + TWIN_BOUNDS.ringInnerPx
    && y >= y0 - TWIN_BOUNDS.ringInnerPx && y < y1 + TWIN_BOUNDS.ringInnerPx;
  const inHalo3 = (x: number, y: number) =>
    x >= x0 - TWIN_BOUNDS.ringOuterPx && x < x1 + TWIN_BOUNDS.ringOuterPx
    && y >= y0 - TWIN_BOUNDS.ringOuterPx && y < y1 + TWIN_BOUNDS.ringOuterPx;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (inHalo3(x, y) && !inHalo1(x, y)) out.push([x, y]);
    }
  }
  return out;
}

/** عينات الحلقة من بايتات RGBA الخام (متتالية r,g,b عند أول 4 بايتات لكل بكسل). */
export function twinRingSamples(
  rgba: Uint8Array | Buffer,
  w: number,
  h: number,
  rect: TwinZoneRect,
): TwinRingSample[] {
  const out: TwinRingSample[] = [];
  for (const [x, y] of twinRingBand(w, h, rect)) {
    const p = (y * w + x) * 4;
    out.push({ x, y, r: rgba[p]!, g: rgba[p + 1]!, b: rgba[p + 2]! });
  }
  return out;
}

/** وسيط كل قناة على مجموعة عينات (مرآة لون التعبئة المسطحة في المحرك). */
export function twinMedianColor(samples: TwinRingSample[]): [number, number, number] {
  const pick = (ch: 'r' | 'g' | 'b') => {
    const vals = samples.map((s) => s[ch]).sort((a, b) => a - b);
    return vals[Math.floor(vals.length / 2)]!;
  };
  return [pick('r'), pick('g'), pick('b')];
}

/** انحراف تشيبيشيف لعينة عن مرجع لوني (أقصى قناة). */
export function twinChebyshevDev(
  s: TwinRingSample,
  ref: [number, number, number],
): number {
  return Math.max(Math.abs(s.r - ref[0]), Math.abs(s.g - ref[1]), Math.abs(s.b - ref[2]));
}

/**
 * فرق الزوج النظيف (مرآة بوابة المولّد): داخل = بكسلات مختلفة داخل هذه
 * المنطقة (>0 مطلوب)؛ خارج الاتحاد = مختلفة خارج اتحاد مناطق الحالة كلها
 * (===0 مطلوب).
 */
export function twinDiffCounts(
  dirty: Uint8Array | Buffer,
  clean: Uint8Array | Buffer,
  w: number,
  h: number,
  rects: TwinZoneRect[],
): { perRegion: number[]; outsideUnion: number } {
  const perRegion = rects.map(() => 0);
  let outsideUnion = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (
        dirty[p] === clean[p] && dirty[p + 1] === clean[p + 1] && dirty[p + 2] === clean[p + 2]
      ) continue;
      let covered = false;
      rects.forEach((r, i) => {
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
          perRegion[i] = perRegion[i]! + 1;
          covered = true;
        }
      });
      if (!covered) outsideUnion++;
    }
  }
  return { perRegion, outsideUnion };
}

/** عدد البكسلات المتبقية داخل نطاق بعد استبدال ما حلّ عليه قناع (لقياس residual). */
export function twinResidualCount(
  out: Uint8Array | Buffer,
  reference: Uint8Array | Buffer,
  w: number,
  h: number,
  rect: TwinZoneRect,
  tol: number = TWIN_BOUNDS.residualTol,
): number {
  let count = 0;
  for (let y = Math.max(0, rect.y); y < Math.min(h, rect.y + rect.h); y++) {
    for (let x = Math.max(0, rect.x); x < Math.min(w, rect.x + rect.w); x++) {
      const p = (y * w + x) * 4;
      const dev = Math.max(
        Math.abs(out[p]! - reference[p]!),
        Math.abs(out[p + 1]! - reference[p + 1]!),
        Math.abs(out[p + 2]! - reference[p + 2]!),
      );
      if (dev > tol) count++;
    }
  }
  return count;
}

/** بكسلات مختلفة خارج اتحاد النطاقات (حارس الخارج=0 — صف 15/النطاق C). */
export function twinOutsideDiffCount(
  a: Uint8Array | Buffer,
  b: Uint8Array | Buffer,
  w: number,
  h: number,
  rects: TwinZoneRect[],
): number {
  let count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (a[p] === b[p] && a[p + 1] === b[p + 1] && a[p + 2] === b[p + 2]) continue;
      const insideAny = rects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      if (!insideAny) count++;
    }
  }
  return count;
}
