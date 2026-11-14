// Text-removal engine core — OFFLINE proofs — STAGE 05 · PHASE 10 (FR-T5-001, row 10).
//
// runTextRemovalCore + buildZoneMaskFromGeometry (src/main/services/cleaning/textRemoval.ts)
// are exercised here on synthetic RgbaImage/MaskBuffer buffers only — zero network, zero
// database, zero PNG codec. Covered, in order:
//   (1) the dims law (zone w/h vs image, zone.data length, image.rgba length — all throw the
//       classified MASK_DIMS_MISMATCH) and the empty-zone MASK_EMPTY defense;
//   (2) the flat route happy path: ring plane, ink detection vs the plane, +1px dilation,
//       fillMask ⊆ zone, byte-identity outside the fill mask, fillColor from the A4 gate;
//   (3) the inkTau boundary pin: Chebyshev distance exactly 32 is NOT ink (strict >), 33 is;
//   (4) the gradient route: exact diagonal plane recovered, out within <=2/channel of the
//       mathematically reconstructed clean gradient inside the fill mask;
//   (5) BOTH 10-24 guards: the pattern guard (periodic dark dots crossing the ring => the
//       ring plane itself stays reliable yet needs-cloud) in both fill modes, and the
//       interior-structure guard (clean ring + structured zone interior => needs-cloud) for
//       both route shapes (flat std > interiorStdTau, gradient mean residual >
//       interiorResidualTau), plus the trust-ring law (<16 visible background px => the
//       interior guard is skipped and a tiny zone still flat-fills);
//   (6) zone fill mode: the user mask is authoritative (whole zone filled, no ink
//       re-detection, no interior guard) while the pattern guard still applies;
//   (7) the needs-cloud result contract: fresh clone (mutation-isolated), fillMask null,
//       affectedPx 0, fillColor/gradient null — for the unreliable plane and both guards;
//   (8) buildZoneMaskFromGeometry: edge clipping (never throwing), fully-outside => empty,
//       polygonal zones (concave notch NOT painted), thought erosion (4px), all 8 region
//       types;
//   (9) double-run determinism via sha256 (node:crypto);
//  (10) the zero-network strangler: globalThis.fetch is stubbed to throw ZERO-NETWORK for
//       the WHOLE file (every it below runs under it), a static zero-fetch source scan, the
//       sharp/libvips version tripwire, and a closing assertion that the strangler is still
//       armed after the last engine call.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildZoneMaskFromGeometry, runTextRemovalCore } from '@main/services/cleaning/textRemoval';
import type { RegionGeometryInput } from '@main/services/cleaning/textRemoval';
import { cloneMask, countMaskPixels, createMask, morphBox, stampRect } from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import { fitBackgroundPlane, TEXT_REMOVAL_BOUNDS } from '@shared/cleaning/textRemoval';
import type { RingSample } from '@shared/cleaning/textRemoval';
import type { RgbaImage } from '@shared/cleaning/traditional';
import type { RegionType } from '@shared/domain/types';

// ---------- the strangler: armed before the first it, disarmed after the last ----------

beforeAll(() => {
  // Any network call — deliberate or accidental — throws immediately and fails the test loudly.
  vi.stubGlobal('fetch', () => {
    throw new Error('ZERO-NETWORK: text-removal traditional path never hits the network');
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

// ---------- synthetic builders (pure Uint8Array writers — no sharp, no PNG) ----------

type Rgb3 = readonly [number, number, number];

const BG: Rgb3 = [240, 240, 240]; // flat page background
const INK: Rgb3 = [32, 32, 32]; // text bars

/** A fully opaque solid-color image. */
function solidImage(width: number, height: number, color: Rgb3): RgbaImage {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = color[0];
    rgba[i * 4 + 1] = color[1];
    rgba[i * 4 + 2] = color[2];
    rgba[i * 4 + 3] = 255;
  }
  return { width, height, rgba };
}

/** Overwrite the RGB bytes of one pixel (alpha untouched — builders keep it 255). */
function setPx(image: RgbaImage, x: number, y: number, color: Rgb3): void {
  const p = (y * image.width + x) * 4;
  image.rgba[p] = color[0];
  image.rgba[p + 1] = color[1];
  image.rgba[p + 2] = color[2];
}

/** Read one pixel as [r, g, b, a]. */
function pxAt(image: RgbaImage, x: number, y: number): [number, number, number, number] {
  const p = (y * image.width + x) * 4;
  return [image.rgba[p]!, image.rgba[p + 1]!, image.rgba[p + 2]!, image.rgba[p + 3]!];
}

/** A rectangular zone mask (255 inside the rect, 0 outside). */
function rectZone(canvasW: number, canvasH: number, x: number, y: number, w: number, h: number): MaskBuffer {
  const mask = createMask(canvasW, canvasH);
  stampRect(mask, { x, y, w, h }, true);
  return mask;
}

function maskAt(mask: MaskBuffer, x: number, y: number): number {
  return mask.data[y * mask.width + x]!;
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function maskEquals(a: MaskBuffer, b: MaskBuffer): boolean {
  return a.width === b.width && a.height === b.height && bytesEqual(a.data, b.data);
}

/** The ring of a zone, exactly as the engine header documents it: erode(ringPx) then XOR. */
function erodedCopy(zone: MaskBuffer): MaskBuffer {
  const eroded = cloneMask(zone);
  morphBox(eroded, TEXT_REMOVAL_BOUNDS.ringPx, false);
  return eroded;
}

function ringSamplesOf(image: RgbaImage, zone: MaskBuffer): RingSample[] {
  const eroded = erodedCopy(zone);
  const samples: RingSample[] = [];
  for (let y = 0; y < zone.height; y++) {
    for (let x = 0; x < zone.width; x++) {
      const i = y * zone.width + x;
      if (zone.data[i]! === 255 && eroded.data[i]! === 0) {
        samples.push({ x, y, r: image.rgba[i * 4]!, g: image.rgba[i * 4 + 1]!, b: image.rgba[i * 4 + 2]! });
      }
    }
  }
  return samples;
}

/** Paint exactly the ring band of a zone (the mirror of ringSamplesOf). */
function paintRingBand(image: RgbaImage, zone: MaskBuffer, color: Rgb3): void {
  const eroded = erodedCopy(zone);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const i = y * image.width + x;
      if (zone.data[i]! === 255 && eroded.data[i]! === 0) setPx(image, x, y, color);
    }
  }
}

/** Every pixel outside the mask must be byte-identical (all four channels). */
function expectUntouchedOutsideMask(input: RgbaImage, out: RgbaImage, mask: MaskBuffer): void {
  const dirty: string[] = [];
  for (let i = 0; i < mask.data.length; i++) {
    if (mask.data[i]! !== 0) continue;
    for (let k = 0; k < 4; k++) {
      if (out.rgba[i * 4 + k] !== input.rgba[i * 4 + k]) {
        dirty.push(`px#${i}(x=${i % mask.width},y=${Math.floor(i / mask.width)}).ch${k}: ${input.rgba[i * 4 + k]!}->${out.rgba[i * 4 + k]!}`);
      }
    }
  }
  expect(dirty, `pixels outside the fill mask must stay byte-identical — ${dirty.length} dirty (first: ${dirty[0] ?? 'none'})`).toEqual([]);
}

/** fillMask ⊆ zone, literally: no 255 outside the zone. */
function expectMaskInsideZone(fillMask: MaskBuffer, zone: MaskBuffer): void {
  const violators: number[] = [];
  for (let i = 0; i < fillMask.data.length; i++) {
    if (fillMask.data[i] === 255 && zone.data[i] !== 255) violators.push(i);
  }
  expect(violators, `fillMask must be a subset of the zone — ${violators.length} px outside (first: ${violators[0] ?? 'none'})`).toEqual([]);
}

// ---------- fixtures (each returns a fresh {image, zone}; every value probed against the engine) ----------

/** 120x90 flat #f0f0f0 page + three dark text bars; zone = bar bbox with padding. */
function flatBarsFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, BG);
  for (const y of [40, 41, 42, 43, 50, 51, 52, 53, 60, 61, 62, 63]) {
    for (let x = 30; x <= 89; x++) setPx(image, x, y, INK);
  }
  return { image, zone: rectZone(120, 90, 20, 30, 80, 44) };
}

/** 120x90 exact diagonal plane c = round(60 + 0.5x + 0.25y) + the same dark bars. */
function gradientBarsFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, BG);
  for (let y = 0; y < 90; y++) {
    for (let x = 0; x < 120; x++) {
      const v = Math.round(60 + 0.5 * x + 0.25 * y);
      setPx(image, x, y, [v, v, v]);
    }
  }
  for (const y of [40, 41, 42, 43, 50, 51, 52, 53, 60, 61, 62, 63]) {
    for (let x = 30; x <= 89; x++) setPx(image, x, y, INK);
  }
  return { image, zone: rectZone(120, 90, 20, 30, 80, 44) };
}

/** Flat page + periodic dark dot grid (3x3 dots every 10px); the zone ring crosses the grid. */
function dottedFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, BG);
  for (let y = 0; y < 90; y++) {
    for (let x = 0; x < 120; x++) {
      if (x % 10 < 3 && y % 10 < 3) setPx(image, x, y, INK);
    }
  }
  return { image, zone: rectZone(120, 90, 20, 32, 80, 43) };
}

/** Clean flat 240 ring + checkerboard interior (225/255, std ~11.2 > interiorStdTau 10). */
function checkerboardInteriorFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, BG);
  for (let y = 16; y <= 43; y++) {
    for (let x = 16; x <= 63; x++) setPx(image, x, y, (x + y) % 2 === 0 ? [255, 255, 255] : [225, 225, 225]);
  }
  return { image, zone: rectZone(120, 90, 10, 10, 60, 40) };
}

/** Clean gradient ring + interior checkerboarded +/-20 around the plane (mean residual ~11 > 8). */
function gradientCheckerboardInteriorFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, BG);
  for (let y = 0; y < 90; y++) {
    for (let x = 0; x < 120; x++) {
      const v = Math.round(60 + 0.5 * x + 0.25 * y);
      setPx(image, x, y, [v, v, v]);
    }
  }
  for (let y = 16; y <= 43; y++) {
    for (let x = 16; x <= 63; x++) {
      const v = Math.round(60 + 0.5 * x + 0.25 * y) + ((x + y) % 2 === 0 ? -20 : 20);
      setPx(image, x, y, [v, v, v]);
    }
  }
  return { image, zone: rectZone(120, 90, 10, 10, 60, 40) };
}

/** Ring painted 250, interior stays 240, one 3x3 dark bar at the zone center. */
function ringMedianFallbackFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, [240, 240, 240]);
  const zone = rectZone(120, 90, 10, 10, 40, 30);
  paintRingBand(image, zone, [250, 250, 250]);
  for (let y = 24; y <= 26; y++) {
    for (let x = 28; x <= 30; x++) setPx(image, x, y, INK);
  }
  return { image, zone };
}

/** Ring 250 + interior 240 + a big dark bar — zone mode must fill the WHOLE zone with 250. */
function zoneAuthorityFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, [240, 240, 240]);
  const zone = rectZone(120, 90, 10, 10, 40, 30);
  paintRingBand(image, zone, [250, 250, 250]);
  for (let y = 20; y <= 29; y++) {
    for (let x = 20; x <= 39; x++) setPx(image, x, y, INK);
  }
  return { image, zone };
}

/** 7x3 zone on a flat page with ONE dark pixel at the zone center (ring = the whole zone). */
function tinyZoneFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(40, 30, [240, 240, 240]);
  setPx(image, 13, 11, INK); // exact zone center: (10..16, 10..12) -> centroid (13, 11)
  return { image, zone: rectZone(40, 30, 10, 10, 7, 3) };
}

/** Ring band is a 200/255 chessboard (residual 27.5 > gradientResTau 4) => unreliable plane. */
function unreliableRingFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(120, 90, [240, 240, 240]);
  const zone = rectZone(120, 90, 10, 10, 60, 40);
  const eroded = erodedCopy(zone);
  for (let y = 0; y < 90; y++) {
    for (let x = 0; x < 120; x++) {
      const i = y * 120 + x;
      if (zone.data[i]! === 255 && eroded.data[i]! === 0) {
        setPx(image, x, y, (x + y) % 2 === 0 ? [255, 255, 255] : [200, 200, 200]);
      }
    }
  }
  return { image, zone };
}

// ---------- (1) dims law + empty zone ----------

describe('text-removal engine core offline: dims law and empty zone', () => {
  it('zone-dims-mismatch: zone width/height different from the image throws the classified code — width and height variants, no silent resize', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    await expect(
      runTextRemovalCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runTextRemovalCore({ image, zone: rectZone(8, 5, 0, 0, 8, 5), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:8x5vs8x6$/);
  });

  it('zone-bytes-law: zone.data length != width*height throws MASK_DIMS_MISMATCH:zone.data=<len>,expected=<w*h>', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    const shortZone: MaskBuffer = { width: 8, height: 6, data: new Uint8Array(47) };
    await expect(
      runTextRemovalCore({ image, zone: shortZone, fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:zone\.data=47,expected=48$/);
  });

  it('image-bytes-law: image.rgba length != width*height*4 throws MASK_DIMS_MISMATCH:image.rgba=<len>,expected=<w*h*4>', async () => {
    const badImage: RgbaImage = { width: 8, height: 6, rgba: new Uint8Array(100) };
    await expect(
      runTextRemovalCore({ image: badImage, zone: rectZone(8, 6, 0, 0, 8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:image\.rgba=100,expected=192$/);
  });

  it('mask-empty: a valid-dims all-zero zone throws MASK_EMPTY:zone', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    await expect(
      runTextRemovalCore({ image, zone: createMask(8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
  });
});

// ---------- (2) flat route ----------

describe('text-removal engine core offline: flat route (fillMode ink)', () => {
  it('flat-happy: flat #f0f0f0 page + dark bars => flat-fill #f0f0f0, bars gone, byte-identical outside fillMask, fillMask ⊆ zone with the exact +1px dilation', async () => {
    const { image, zone } = flatBarsFixture();
    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: 240, g: 240, b: 240 }); // A4 gate on the fill-mask bbox
    expect(res.gradient).toBeNull();
    expect(res.affectedPx).toBeGreaterThan(0);
    expect(res.fillMask).not.toBeNull();
    const fillMask = res.fillMask!;

    // bars + 1px dilation = 3 bars x 62 x 6 = 1116 px, and affectedPx mirrors the mask count:
    expect(countMaskPixels(fillMask)).toBe(1116);
    expect(res.affectedPx).toBe(countMaskPixels(fillMask));

    // byte-identity outside the fill mask — every channel of every pixel:
    expectUntouchedOutsideMask(image, res.out, fillMask);

    // inside the fill mask the output is exactly the fill color (opaque solid-fill):
    const wrong: string[] = [];
    for (let i = 0; i < fillMask.data.length; i++) {
      if (fillMask.data[i]! !== 255) continue;
      for (let k = 0; k < 3; k++) {
        if (res.out.rgba[i * 4 + k] !== 240) wrong.push(`px#${i}.ch${k}=${res.out.rgba[i * 4 + k]!}`);
      }
      if (res.out.rgba[i * 4 + 3]! !== 255) wrong.push(`px#${i}.alpha=${res.out.rgba[i * 4 + 3]!}`);
    }
    expect(wrong, `inside the fill mask the output must be the fill color — first: ${wrong[0] ?? 'none'}`).toEqual([]);

    // the bars are gone (a bar core pixel is now background):
    expect(pxAt(res.out, 60, 41)).toEqual([240, 240, 240, 255]);

    // fillMask ⊆ zone:
    expectMaskInsideZone(fillMask, zone);

    // the +1px dilation ring: background pixels directly above / left of a bar are IN the
    // fill mask (dilation), while 2px above is NOT — the dilation is exactly inkDilatePx:
    expect(maskAt(fillMask, 30, 39)).toBe(255); // 1px above bar row y=40, background color
    expect(maskAt(fillMask, 29, 40)).toBe(255); // 1px left of bar edge x=30, background color
    expect(maskAt(fillMask, 30, 38)).toBe(0); // 2px above — outside the 1px dilation
    expect(pxAt(image, 30, 39)).toEqual([240, 240, 240, 255]); // that px is bg — captured by dilation only
  }, 90000);

  it('ink-threshold-boundary: Chebyshev distance exactly inkTau (32) from the plane is NOT ink; 33 IS — the comparison is strict', async () => {
    const image = solidImage(80, 60, [100, 100, 100]);
    setPx(image, 20, 20, [132, 132, 132]); // |132-100| = 32 — exactly inkTau
    setPx(image, 50, 35, [133, 133, 133]); // |133-100| = 33 — one past
    const zone = rectZone(80, 60, 10, 10, 60, 40);
    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: 100, g: 100, b: 100 }); // ring median fallback (tiny ink bbox)
    const fillMask = res.fillMask!;
    expect(maskAt(fillMask, 20, 20)).toBe(0); // distance 32 => not ink
    expect(maskAt(fillMask, 21, 20)).toBe(0); // ...and its neighborhood is not dilated either
    expect(maskAt(fillMask, 50, 35)).toBe(255); // distance 33 => ink
    expect(maskAt(fillMask, 49, 34)).toBe(255); // diagonal neighbor captured by the +1px dilation
    expect(pxAt(res.out, 20, 20)).toEqual([132, 132, 132, 255]); // untouched — outside fillMask
    expect(pxAt(res.out, 50, 35)).toEqual([100, 100, 100, 255]); // filled back to the plane color
  }, 90000);

  it('a4-gate-ring-median-fallback: tiny 3x3 ink => analyzeFlatFill early-bails (bbox background < 16) and the RING median wins — fillColor is the ring color, not the interior color', async () => {
    const { image, zone } = ringMedianFallbackFixture();
    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    // ring is 250, interior background is 240: the A4 gate bails (the 5x5 dilated-ink bbox has
    // ZERO background samples), so the fill color is the ring-median 250 — visibly NOT 240:
    expect(res.fillColor).toEqual({ r: 250, g: 250, b: 250 });
    expect(res.affectedPx).toBe(25); // 3x3 ink dilated by 1 => 5x5
    expect(pxAt(res.out, 29, 25)).toEqual([250, 250, 250, 255]); // bar core filled with the ring color
    expect(pxAt(res.out, 20, 20)).toEqual([240, 240, 240, 255]); // interior bg outside fillMask untouched
    expect(pxAt(res.out, 10, 10)).toEqual([250, 250, 250, 255]); // ring pixel untouched (byte-identical anyway)
    expectUntouchedOutsideMask(image, res.out, res.fillMask!);
  }, 90000);
});

// ---------- (4) gradient route ----------

describe('text-removal engine core offline: gradient route', () => {
  it('gradient-happy: exact diagonal plane c = 60 + 0.5x + 0.25y + dark bars => gradient-fill; out within 2/channel of the reconstructed clean gradient inside fillMask, byte-identical outside', async () => {
    const { image, zone } = gradientBarsFixture();
    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('gradient-fill');
    expect(res.fillColor).toBeNull();
    expect(res.gradient).not.toBeNull();
    // dominant direction (0.5, 0.25): a/b are the painted-bounds corners with min/max projection:
    expect(res.gradient!.a).toEqual({ x: 20, y: 30 });
    expect(res.gradient!.b).toEqual({ x: 99, y: 73 });
    // from/to = plane at those corners, rounded: 60+10+7.5 = 77.5 -> 78; 60+49.5+18.25 = 127.75 -> 128:
    expect(res.gradient!.from).toEqual({ r: 78, g: 78, b: 78 });
    expect(res.gradient!.to).toEqual({ r: 128, g: 128, b: 128 });
    expect(res.affectedPx).toBe(countMaskPixels(res.fillMask!));

    // byte-identity outside the fill mask:
    expectUntouchedOutsideMask(image, res.out, res.fillMask!);
    expectMaskInsideZone(res.fillMask!, zone);

    // inside the fill mask: the frozen gradient-fill axis interpolation approximates the true
    // diagonal plane — the deviation is bounded (measured max on this fixture: 1):
    let maxDev = 0;
    const offenders: string[] = [];
    const fillMask = res.fillMask!;
    for (let y = 0; y < 90; y++) {
      for (let x = 0; x < 120; x++) {
        const i = y * 120 + x;
        if (fillMask.data[i]! !== 255) continue;
        const expected = Math.round(60 + 0.5 * x + 0.25 * y);
        for (let k = 0; k < 3; k++) {
          const dev = Math.abs(res.out.rgba[i * 4 + k]! - expected);
          if (dev > maxDev) maxDev = dev;
          if (dev > 2) offenders.push(`(x=${x},y=${y}).ch${k}: ${res.out.rgba[i * 4 + k]!} vs ${expected}`);
        }
      }
    }
    expect(offenders, `gradient fill must stay within 2/channel of the clean plane — first: ${offenders[0] ?? 'none'}`).toEqual([]);
    expect(maxDev).toBeLessThanOrEqual(2);
    expect(maxDev).toBe(1); // measured pin — the axis approximation error on this fixture
  }, 90000);
});

// ---------- (5) the 10-24 guards ----------

describe('text-removal engine core offline: the 10-24 guards', () => {
  it('pattern-guard-ink-mode: periodic dark dots crossing the ring => needs-cloud with a byte-identical clone — the ring plane itself stays RELIABLE (the guard fires, not the unreliable gate)', async () => {
    const { image, zone } = dottedFixture();
    // The ring plane is reliable and flat — the rejection fraction is what trips the 10-24 guard:
    const plane = fitBackgroundPlane(ringSamplesOf(image, zone));
    expect(plane.ok, 'the ring plane must be reliable here — needs-cloud must come from the pattern guard').toBe(true);
    expect(plane.kind).toBe('flat');
    expect(plane.sampleCount).toBe(399); // 399 of 476 ring samples survive
    expect(plane.rejectedFrac!).toBeGreaterThanOrEqual(TEXT_REMOVAL_BOUNDS.patternGuardRejectFrac); // >= 0.05
    expect(plane.rejectedFrac!).toBeLessThanOrEqual(TEXT_REMOVAL_BOUNDS.ringMaxRejectFrac); // <= 0.4
    expect(plane.rejectedFrac).toBeCloseTo(0.162, 2); // 77/476 — the TR-07 dotted-pattern signature (~0.139 measured live)

    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(bytesEqual(res.out.rgba, image.rgba), 'needs-cloud out must be a byte-identical clone of the input').toBe(true);
    expect(res.fillMask).toBeNull();
    expect(res.affectedPx).toBe(0);
  }, 90000);

  it('pattern-guard-zone-mode: the pattern guard applies in zone mode too — dotted ring => needs-cloud even when the user mask is authoritative', async () => {
    const { image, zone } = dottedFixture();
    const res = await runTextRemovalCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
    expect(res.fillMask).toBeNull();
    expect(res.affectedPx).toBe(0);
  }, 90000);

  it('interior-guard-flat: clean flat ring + checkerboard interior (std ~11.2 > interiorStdTau 10, deviations 15 <= inkTau so nothing is ink) => needs-cloud', async () => {
    const { image, zone } = checkerboardInteriorFixture();
    const plane = fitBackgroundPlane(ringSamplesOf(image, zone));
    expect(plane.ok).toBe(true); // the ring itself is a perfectly clean flat plane
    expect(plane.kind).toBe('flat');
    expect(plane.rejectedFrac).toBe(0);

    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud'); // the fill would be a weird patch over a dotted interior — honest refusal
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);

  it('interior-guard-gradient: clean gradient ring + interior checkerboarded +/-20 (mean residual ~11 > interiorResidualTau 8, deviations 20 <= inkTau) => needs-cloud', async () => {
    const { image, zone } = gradientCheckerboardInteriorFixture();
    const plane = fitBackgroundPlane(ringSamplesOf(image, zone));
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('gradient'); // the route would be gradient-fill — the interior does not match the plane
    expect(plane.rejectedFrac).toBe(0);

    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);

  it('trust-ring-tiny-zone: 7x3 zone with one dark pixel — visible background (zone AND NOT fillMask) is 12 px < ringMinSamples 16, so the interior guard is SKIPPED and the zone still flat-fills', async () => {
    const { image, zone } = tinyZoneFixture();
    // The ring is the whole zone (erode(2) of 7x3 is empty): 21 samples, 1 outlier rejected —
    // rejectedFrac 1/21 ~ 0.0476 stays UNDER patternGuardRejectFrac, so the plane is trusted:
    const samples = ringSamplesOf(image, zone);
    expect(samples).toHaveLength(21);
    const plane = fitBackgroundPlane(samples);
    expect(plane.ok).toBe(true);
    expect(plane.kind).toBe('flat');
    expect(plane.sampleCount).toBe(20);
    expect(plane.rejectedFrac!).toBeLessThan(TEXT_REMOVAL_BOUNDS.patternGuardRejectFrac);

    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill'); // NOT needs-cloud — the trust-ring law (ruling 10-24)
    expect(res.fillColor).toEqual({ r: 240, g: 240, b: 240 });
    expect(res.affectedPx).toBe(9); // the single ink pixel dilated to 3x3

    // the trust-ring trigger itself: zone minus fillMask = 12 px < 16:
    const visible = countMaskPixels(zone) - countMaskPixels(res.fillMask!);
    expect(visible).toBe(12);
    expect(visible).toBeLessThan(TEXT_REMOVAL_BOUNDS.ringMinSamples);

    // the dark pixel is gone (filled with the ring median):
    expect(pxAt(res.out, 13, 11)).toEqual([240, 240, 240, 255]);
    expectUntouchedOutsideMask(image, res.out, res.fillMask!);
  }, 90000);
});

// ---------- (6) zone fill mode ----------

describe('text-removal engine core offline: zone fill mode (user mask authoritative)', () => {
  it('zone-mode-fills-whole-zone: no ink re-detection — the ENTIRE zone (background included) is filled with the flat color, affectedPx = zone px, outside byte-identical', async () => {
    const { image, zone } = zoneAuthorityFixture();
    const res = await runTextRemovalCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    // analyzeFlatFill bails on a full-rect zone (zero bbox background samples) => ring median 250:
    expect(res.fillColor).toEqual({ r: 250, g: 250, b: 250 });
    expect(res.affectedPx).toBe(countMaskPixels(zone)); // the whole zone, not just the bar
    expect(res.affectedPx).toBe(1200);
    // fillMask is a clone of the zone itself:
    expect(maskEquals(res.fillMask!, zone)).toBe(true);
    // interior BACKGROUND pixels (240, untouched by any ink) are repainted to 250 — the
    // user mask is authoritative, there is no ink re-detection:
    expect(pxAt(res.out, 15, 15)).toEqual([250, 250, 250, 255]);
    expect(pxAt(res.out, 30, 25)).toEqual([250, 250, 250, 255]); // bar core
    // outside the zone: byte-identical (a pixel just left of the zone keeps the page color):
    expect(pxAt(res.out, 9, 20)).toEqual([240, 240, 240, 255]);
    expectUntouchedOutsideMask(image, res.out, res.fillMask!);
  }, 90000);

  it('zone-mode-no-interior-guard: structured (checkerboard) interior that means-cloud in ink mode STILL flat-fills in zone mode — the interior guard is ink-mode only', async () => {
    const { image, zone } = checkerboardInteriorFixture();
    const res = await runTextRemovalCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill'); // contrast with the same fixture in ink mode => needs-cloud
    expect(res.affectedPx).toBe(2400); // the entire 60x40 zone
    // the checkerboard is obliterated by the flat fill (ring median 240):
    expect(pxAt(res.out, 30, 30)).toEqual([240, 240, 240, 255]); // was 255 (checkerboard light)
    expect(pxAt(res.out, 31, 30)).toEqual([240, 240, 240, 255]); // was 225 (checkerboard dark)
    expectUntouchedOutsideMask(image, res.out, res.fillMask!);
  }, 90000);
});

// ---------- (7) needs-cloud result contract ----------

describe('text-removal engine core offline: needs-cloud result contract', () => {
  it('unreliable-plane: chessboard ring (residual 27.5 > gradientResTau 4) => needs-cloud before any fill is attempted', async () => {
    const { image, zone } = unreliableRingFixture();
    const plane = fitBackgroundPlane(ringSamplesOf(image, zone));
    expect(plane.ok).toBe(false);
    expect(plane.kind).toBe('unreliable');
    expect(plane.residual).toBeCloseTo(27.5, 10);
    expect(plane.rejectedFrac).toBe(0); // nothing exceeds outlierTau — the residual gate fires
    expect(plane.sampleCount).toBe(384);

    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);

  it('needs-cloud-shape: for the unreliable plane AND both 10-24 guards — out is a fresh mutation-isolated clone, fillMask null, affectedPx 0, fillColor and gradient null', async () => {
    const cases: readonly (readonly [string, () => { image: RgbaImage; zone: MaskBuffer }])[] = [
      ['unreliable-ring', unreliableRingFixture],
      ['pattern-guard', dottedFixture],
      ['interior-flat-guard', checkerboardInteriorFixture],
      ['interior-gradient-guard', gradientCheckerboardInteriorFixture],
    ];
    for (const [name, build] of cases) {
      const { image, zone } = build();
      const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
      expect(res.route, `${name}: route`).toBe('needs-cloud');
      expect(res.fillMask, `${name}: fillMask`).toBeNull();
      expect(res.affectedPx, `${name}: affectedPx`).toBe(0);
      expect(res.fillColor, `${name}: fillColor`).toBeNull();
      expect(res.gradient, `${name}: gradient`).toBeNull();
      expect(bytesEqual(res.out.rgba, image.rgba), `${name}: out must equal the input byte-for-byte`).toBe(true);
      expect(res.out.rgba, `${name}: out must not be the input buffer`).not.toBe(image.rgba);
      // mutation isolation: writing into the returned clone never touches the input:
      const before = image.rgba[0]!;
      res.out.rgba[0] = 77;
      expect(image.rgba[0]!, `${name}: mutating out.rgba must not affect the input`).toBe(before);
    }
  }, 90000);
});

// ---------- (8) buildZoneMaskFromGeometry ----------

describe('text-removal engine core offline: buildZoneMaskFromGeometry', () => {
  function geo(over: Partial<RegionGeometryInput> = {}): RegionGeometryInput {
    return {
      regionId: 'reg-1',
      regionType: 'dialogue',
      bbox: { x: 5, y: 5, w: 20, h: 20 },
      polygon: null,
      locked: false,
      ...over,
    };
  }

  it('bbox-rect-clipped-at-edge: a bbox partially outside the canvas is CLIPPED (never thrown) — positive and negative origins', () => {
    // right/bottom overflow on a 20x20 canvas => exactly the in-canvas part (5x8 = 40 px):
    const clipped = buildZoneMaskFromGeometry(geo({ bbox: { x: 15, y: 12, w: 10, h: 10 } }), 20, 20);
    expect(countMaskPixels(clipped)).toBe(40);
    expect(maskAt(clipped, 15, 12)).toBe(255); // in-canvas corner
    expect(maskAt(clipped, 19, 19)).toBe(255); // clipped far corner = canvas corner
    expect(maskAt(clipped, 14, 12)).toBe(0); // left of the bbox
    expect(maskAt(clipped, 15, 11)).toBe(0); // above the bbox
    // negative origin => clipped to the canvas from the top-left:
    const neg = buildZoneMaskFromGeometry(geo({ bbox: { x: -5, y: -5, w: 10, h: 8 } }), 20, 20);
    expect(countMaskPixels(neg)).toBe(15); // 5x3
    expect(maskAt(neg, 0, 0)).toBe(255);
    expect(maskAt(neg, 4, 2)).toBe(255);
    expect(maskAt(neg, 5, 3)).toBe(0);
  });

  it('bbox-fully-outside: a bbox with no canvas overlap yields an EMPTY mask (0 px) — right side and negative side, no throw', () => {
    expect(countMaskPixels(buildZoneMaskFromGeometry(geo({ bbox: { x: 30, y: 0, w: 5, h: 5 } }), 20, 20))).toBe(0);
    expect(countMaskPixels(buildZoneMaskFromGeometry(geo({ bbox: { x: -10, y: -10, w: 5, h: 5 } }), 20, 20))).toBe(0);
  });

  it('polygon-zone: >=3 vertices => polygonal stamp — a concave polygon notch is NOT painted while the body is', () => {
    // square (0,0)-(10,10) with a V notch cut from the bottom edge up to (5,5):
    const mask = buildZoneMaskFromGeometry(geo({ polygon: [[0, 0], [10, 0], [10, 10], [5, 5], [0, 10]] }), 20, 20);
    expect(countMaskPixels(mask)).toBe(90);
    expect(maskAt(mask, 5, 2)).toBe(255); // inside the body
    expect(maskAt(mask, 1, 9)).toBe(255); // inside the bottom-left wing
    expect(maskAt(mask, 10, 9)).toBe(255); // inside the bottom-right wing
    expect(maskAt(mask, 5, 9)).toBe(0); // inside the bbox, inside the notch — NOT painted
    expect(maskAt(mask, 12, 5)).toBe(0); // outside the polygon
  });

  it('thought-erosion: regionType thought erodes the zone by thoughtErodePx (4) vs dialogue — the 4px border band is removed', () => {
    const dialogue = buildZoneMaskFromGeometry(geo({ regionType: 'dialogue' }), 40, 40);
    const thought = buildZoneMaskFromGeometry(geo({ regionType: 'thought' }), 40, 40);
    expect(countMaskPixels(dialogue)).toBe(400); // full 20x20 rect
    expect(countMaskPixels(thought)).toBe(144); // 12x12 = (20-2*4)^2
    // a pixel 2px inside the rect edge: painted for dialogue, NOT for thought:
    expect(maskAt(dialogue, 7, 15)).toBe(255);
    expect(maskAt(thought, 7, 15)).toBe(0);
    expect(maskAt(dialogue, 15, 7)).toBe(255);
    expect(maskAt(thought, 15, 7)).toBe(0);
    // the corner (5,5) is in the removed band for thought as well:
    expect(maskAt(dialogue, 5, 5)).toBe(255);
    expect(maskAt(thought, 5, 5)).toBe(0);
    // deep interior is painted for both:
    expect(maskAt(dialogue, 10, 10)).toBe(255);
    expect(maskAt(thought, 10, 10)).toBe(255);
  });

  it.each([
    ['dialogue'],
    ['narration'],
    ['caption'],
    ['thought'],
    ['sfx'],
    ['small-text'],
    ['outside-bubble'],
    ['signature'],
  ] as const)('region-type %s: builds a zone from the same rect geometry without rejection', (regionType) => {
    const mask = buildZoneMaskFromGeometry(geo({ regionType }), 40, 40);
    expect(countMaskPixels(mask)).toBeGreaterThan(0);
  });

  it('eight-region-types-equality: the 7 non-thought types produce byte-identical zones for the same geometry; thought alone differs (eroded)', () => {
    const types: readonly RegionType[] = ['dialogue', 'narration', 'caption', 'thought', 'sfx', 'small-text', 'outside-bubble', 'signature'];
    expect(types).toHaveLength(8);
    const dialogueMask = buildZoneMaskFromGeometry(geo({ regionType: 'dialogue' }), 40, 40);
    for (const regionType of types) {
      if (regionType === 'thought') continue;
      const mask = buildZoneMaskFromGeometry(geo({ regionType }), 40, 40);
      expect(maskEquals(mask, dialogueMask), `${regionType} must equal the dialogue zone for the same geometry`).toBe(true);
    }
    const thoughtMask = buildZoneMaskFromGeometry(geo({ regionType: 'thought' }), 40, 40);
    expect(maskEquals(thoughtMask, dialogueMask)).toBe(false);
    expect(countMaskPixels(thoughtMask)).toBeLessThan(countMaskPixels(dialogueMask));
  });
});

// ---------- (9) determinism ----------

describe('text-removal engine core offline: determinism', () => {
  it('double-run-sha256: the same fixture built twice => identical out.rgba sha256, identical fillMask sha256, identical descriptors — flat, gradient and needs-cloud paths', async () => {
    // flat route:
    const flatA = await runTextRemovalCore({ ...flatBarsFixture(), fillMode: 'ink', regionType: 'dialogue' });
    const flatB = await runTextRemovalCore({ ...flatBarsFixture(), fillMode: 'ink', regionType: 'dialogue' });
    expect(sha256Hex(flatA.out.rgba)).toBe(sha256Hex(flatB.out.rgba));
    expect(sha256Hex(flatA.fillMask!.data)).toBe(sha256Hex(flatB.fillMask!.data));
    expect(flatA.route).toBe(flatB.route);
    expect(flatA.affectedPx).toBe(flatB.affectedPx);
    expect(flatA.fillColor).toEqual(flatB.fillColor);

    // gradient route:
    const gradA = await runTextRemovalCore({ ...gradientBarsFixture(), fillMode: 'ink', regionType: 'dialogue' });
    const gradB = await runTextRemovalCore({ ...gradientBarsFixture(), fillMode: 'ink', regionType: 'dialogue' });
    expect(sha256Hex(gradA.out.rgba)).toBe(sha256Hex(gradB.out.rgba));
    expect(gradA.gradient).toEqual(gradB.gradient);

    // needs-cloud clone path:
    const cloudA = await runTextRemovalCore({ ...dottedFixture(), fillMode: 'ink', regionType: 'dialogue' });
    const cloudB = await runTextRemovalCore({ ...dottedFixture(), fillMode: 'ink', regionType: 'dialogue' });
    expect(sha256Hex(cloudA.out.rgba)).toBe(sha256Hex(cloudB.out.rgba));
  }, 90000);
});

// ---------- (10) zero-network strangler + static proofs ----------

const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'textRemoval.ts');
const CONTRACT_SOURCE = join(process.cwd(), 'src', 'shared', 'cleaning', 'textRemoval.ts');
const ENGINE_SRC = readFileSync(ENGINE_SOURCE, 'utf8');
const CONTRACT_SRC = readFileSync(CONTRACT_SOURCE, 'utf8');

describe('text-removal engine core offline: zero-network proofs', () => {
  it('zero-fetch-source-scan: neither the engine nor the contract source contains a fetch( call — the traditional path has no network surface', () => {
    expect(ENGINE_SRC.includes('fetch('), 'src/main/services/cleaning/textRemoval.ts must not call fetch(').toBe(false);
    expect(CONTRACT_SRC.includes('fetch('), 'src/shared/cleaning/textRemoval.ts must not call fetch(').toBe(false);
  });

  it('sharp-version-tripwire: sharp 0.35.5 / libvips 8.18.7 — drift regenerates the golden baselines and re-verifies determinism claims', async () => {
    // The core pins libvips (ensureDeterministicSharp) on its first traditional op — the
    // runtime the whole file above ran under. Read the two version fields only:
    const sharpModule = (await import('sharp')).default as unknown as { versions: { sharp: string; vips: string } };
    const frozen: readonly (readonly [string, string, string])[] = [
      ['sharp', sharpModule.versions.sharp, '0.35.5'],
      ['vips', sharpModule.versions.vips, '8.18.7'],
    ];
    for (const [name, actual, literal] of frozen) {
      expect(
        actual,
        `${name}=${String(actual)} — sharp/libvips version drifted — regenerate the golden fixtures and re-verify determinism claims`,
      ).toBe(literal);
    }
    expect(frozen).toHaveLength(2);
  }, 90000);

  it('strangler-armed-closing: after every engine call above, globalThis.fetch still throws ZERO-NETWORK — the traditional path never hit the network', () => {
    expect(() => globalThis.fetch('https://never.example/zenith')).toThrow(
      /ZERO-NETWORK: text-removal traditional path never hits the network/,
    );
  });
});
