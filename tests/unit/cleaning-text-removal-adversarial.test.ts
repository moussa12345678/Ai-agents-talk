// ═══════════════════════════════════════════════════════════════════════════
// I10 — ADVERSARIAL VERIFIER + FULL BATTERY — STAGE 05 · PHASE 10 · FR-T5-001
// (acceptance-matrix row 10, panel agent 10 of 10 — the attacker, after the
// G10/H10 differential/totality-fuzz lineage of P08/P09).
//
// Mission: try to BREAK the landed text-removal engine and its pins. Attack
// classes (each = one describe block; every outcome cited in the report):
//   A1 totality fuzz over runTextRemovalCore — 320 seeded iterations (random
//      flat/gradient/noisy/dot backgrounds, random ink incl. NEAR-BACKGROUND
//      colors straddling inkTau=32, random/degenerate zones) with invariants
//      asserted EVERY iteration: route vocabulary, byte-identity outside
//      fillMask / everywhere on needs-cloud, fillMask ⊆ zone, determinism
//      (every 7th re-run), non-mutation of the input image AND zone buffers,
//      no unclassified throw; plus deliberate classified-throw iterations
//      (MASK_DIMS_MISMATCH / MASK_EMPTY) and degenerate-shape probes (0x0
//      canvas, 1x1 zone, 1px-wide collinear ring, full-canvas zone).
//   A2 pattern-blindness regression — the ruling-10-24 gold: 36 seeded
//      dot-pattern iterations (pitch 6..20, dotR 1.5..3.5, coverage 8..25%,
//      ink present, zone origin phase-locked to the grid so the ring crosses
//      dots by construction) ⇒ needs-cloud EVERY time, in BOTH fill modes
//      (a single flat-fill over a pattern = the fabricated-candidate
//      regression that the first evidence run caught on TR-07).
//   A3 AA-halo regression — A2-1: anti-aliased bar edges with hand-computed
//      25/50/75% partial-coverage pixels; the 25%-coverage pixel is
//      sub-inkTau (Chebyshev 25 < 32 ⇒ NOT ink) and sits 3px from the fully
//      inked core — ONLY the +1px dilation can cover it; assert it is covered
//      and filled back to the background (residual 0). Companion pin: a
//      low-contrast ramp (all partial pixels sub-inkTau, only the core
//      detected) beyond the +1px dilation SURVIVES untouched — the honest
//      bounded limitation of ruling 10-5 (deviations < inkTau are background).
//   A4 the A3-1 ban — static scan of the engine source at test time: the
//      strings 'edge-blend' and 'featherRadius' never appear in CODE
//      (comments stripped; the raw source is additionally pinned free of
//      'featherRadius' entirely), 'solid-fill' and 'gradient-fill' DO appear,
//      every `op: '…'` literal in code is exactly one of those two, and zero
//      fetch(/http/gateway/require( network surface strings.
//   A5 golden mutation-verification — recompute TR-01/TR-05/TR-07/TR-10/
//      TR-14:r1 via the live engine (oracle passes), then prove the pins
//      BITE: a single flipped hex char in the expected sha is detected, a
//      tampered residualCount (0→1) fails the manifest band, and a flipped
//      TR-07 route ('needs-cloud'→'flat-fill') fails the route pin.
//   A6 cross-artifact consistency — docs/stage-05/cleaning/evidence/
//      evidence.json vs tests/fixtures/cleaning/text-removal-golden.json vs
//      the corpus manifest: route/affectedPx/residualCount/outsideDiffCount
//      agree for every region present in both (two independent generators).
//   A7 bounds-tamper tripwire — TEXT_REMOVAL_BOUNDS frozen literally,
//      including the three ruling-10-24 constants (patternGuardRejectFrac
//      0.05 / interiorStdTau 10 / interiorResidualTau 8); drift fails loudly.
//   A8 zero-network strangler — global fetch throws for the WHOLE file;
//      closing assertion proves it is still armed after the last engine call.
//   A9 lifecycle race — two CONCURRENT runTextRemoval runs on the same
//      region over a real project: both settle, no unhandled rejection, the
//      store stays consistent (artifact rows ↔ candidate files on disk).
//
// RNG — mulberry32 with the repo-frozen constants [1814248701, 2654435761,
// 1, 0] (mirror of tests/unit/cleaning-inpaint-adversarial.test.ts and the
// golden generators — no Math.random anywhere in this file):
//   SEED_MAIN    = 20261215  (A1 totality stream)
//   SEED_PATTERN = 20261216  (A2 dotted-pattern stream)
// Iteration counts: A1 = 320 fuzz iterations (+ a re-run every 7th ⇒ 45
// determinism re-runs ⇒ 365 core invocations) + 6 deliberate classified
// throws + 4 degenerate-shape probes; A2 = 36 iterations × 2 fill modes = 72
// core invocations. Synthetic buffers only — no fonts, no network.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type Database from 'better-sqlite3';
import type { BBox, RegionType } from '@shared/domain/types';
import { runTextRemoval, runTextRemovalCore, buildZoneMaskFromGeometry } from '@main/services/cleaning/textRemoval';
import type { TextRemovalOutcome } from '@main/services/cleaning/textRemoval';
import { cloneMask, countMaskPixels, createMask, morphBox, stampRect } from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import {
  TEXT_REMOVAL_BOUNDS,
  TEXT_REMOVAL_ENGINE_VERSION,
  fitBackgroundPlane,
} from '@shared/cleaning/textRemoval';
import type { RingSample } from '@shared/cleaning/textRemoval';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import type { RgbaImage } from '@shared/cleaning/traditional';
import { listCleanupArtifacts } from '@main/services/cleaning/cleanupStore';
import { ImportService } from '@main/services/import/importService';
import { countOutsideDiff, countResidual, maxChannelErr } from '../helpers/imageMetrics';
import { makeContext } from '../helpers/context';

// ── documented RNG (mulberry32, repo-frozen constants — no Math.random) ──

const LCG = Object.freeze([1814248701, 2654435761, 1, 0]) as readonly [number, number, number, number];
const SEED_MAIN = 20261215;
const SEED_PATTERN = 20261216;

function mulberry32(seed: number): () => number {
  let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
  return function next(): number {
    a = (a + LCG[0]) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randInt(rand: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rand() * (hi - lo + 1));
}
function pick<T>(rand: () => number, arr: readonly T[]): T {
  return arr[randInt(rand, 0, arr.length - 1)]!;
}

// ── zero-network strangler: armed before the first it, disarmed after the last ──

let strangleCalls = 0;
beforeAll(() => {
  vi.stubGlobal('fetch', (..._args: unknown[]) => {
    strangleCalls++;
    throw new Error('I10-NETWORK-STRANGLE: the text-removal engine must never touch the network');
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

// ── tiny shared helpers (pure Uint8Array math — no sharp, no PNG in A1..A3/A7) ──

type Rgb3 = readonly [number, number, number];

const clampB = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}
function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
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
function setPx(image: RgbaImage, x: number, y: number, color: Rgb3): void {
  const p = (y * image.width + x) * 4;
  image.rgba[p] = color[0];
  image.rgba[p + 1] = color[1];
  image.rgba[p + 2] = color[2];
}
function pxAt(image: RgbaImage, x: number, y: number): [number, number, number, number] {
  const p = (y * image.width + x) * 4;
  return [image.rgba[p]!, image.rgba[p + 1]!, image.rgba[p + 2]!, image.rgba[p + 3]!];
}
function rectZone(canvasW: number, canvasH: number, x: number, y: number, w: number, h: number): MaskBuffer {
  const mask = createMask(canvasW, canvasH);
  stampRect(mask, { x, y, w, h }, true);
  return mask;
}
function maskAt(mask: MaskBuffer, x: number, y: number): number {
  return mask.data[y * mask.width + x]!;
}
/** Every pixel where mask=0 must be byte-identical (all four channels) — returns violations. */
function outsideViolations(input: RgbaImage, out: RgbaImage, mask: MaskBuffer): string[] {
  const dirty: string[] = [];
  for (let i = 0; i < mask.data.length; i++) {
    if (mask.data[i]! !== 0) continue;
    for (let k = 0; k < 4; k++) {
      if (out.rgba[i * 4 + k] !== input.rgba[i * 4 + k]) {
        dirty.push(`px#${i}.ch${k}: ${input.rgba[i * 4 + k]!}->${out.rgba[i * 4 + k]!}`);
        break;
      }
    }
    if (dirty.length >= 5) break;
  }
  return dirty;
}
/** fillMask ⊆ zone, literally: no 255 outside the zone — returns violator indices. */
function subsetViolations(fillMask: MaskBuffer, zone: MaskBuffer): number[] {
  const violators: number[] = [];
  for (let i = 0; i < fillMask.data.length; i++) {
    if (fillMask.data[i] === 255 && zone.data[i] !== 255) violators.push(i);
    if (violators.length >= 5) break;
  }
  return violators;
}
/** The engine's ring, mirrored exactly: erode(ringPx) then XOR (header-documented). */
function ringSamplesOf(image: RgbaImage, zone: MaskBuffer): RingSample[] {
  const eroded = cloneMask(zone);
  morphBox(eroded, TEXT_REMOVAL_BOUNDS.ringPx, false);
  const out: RingSample[] = [];
  for (let y = 0; y < zone.height; y++) {
    for (let x = 0; x < zone.width; x++) {
      const i = y * zone.width + x;
      if (zone.data[i]! === 255 && eroded.data[i]! === 0) {
        out.push({ x, y, r: image.rgba[i * 4]!, g: image.rgba[i * 4 + 1]!, b: image.rgba[i * 4 + 2]! });
      }
    }
  }
  return out;
}

// ── A1 · synthetic fuzz-case generator ─────────────────────────────────────

interface FuzzCase {
  label: string;
  image: RgbaImage;
  zone: MaskBuffer;
  fillMode: 'ink' | 'zone';
}

function buildFuzzCase(rand: () => number): FuzzCase {
  const w = randInt(rand, 60, 200);
  const h = randInt(rand, 60, 200);
  const kind = pick(rand, ['flat', 'gradient', 'noisy', 'dots'] as const);
  const base: Rgb3 = [randInt(rand, 20, 235), randInt(rand, 20, 235), randInt(rand, 20, 235)];
  const gA: Rgb3 = [randInt(rand, 40, 190), randInt(rand, 40, 190), randInt(rand, 40, 190)];
  const gB: Rgb3 = [(rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9];
  const gG: Rgb3 = [(rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9];
  const pitch = randInt(rand, 6, 16);
  const block = randInt(rand, 2, 4);
  const dotCol: Rgb3 = [clampB(base[0] - randInt(rand, 120, 190)), clampB(base[1] - randInt(rand, 120, 190)), clampB(base[2] - randInt(rand, 120, 190))];
  const noiseAmp = randInt(rand, 4, 40);
  const randomAlpha = rand() < 0.3;

  // zone first (degenerate variants included) — ink blobs are placed inside it
  const roll = rand();
  let zr: { x: number; y: number; w: number; h: number };
  if (roll < 0.08) {
    // 1px-wide column strip (collinear ring — the leastSquaresPlane axis-drop path)
    const zx = randInt(rand, 4, w - 5);
    const zy = randInt(rand, 4, Math.max(5, h - 30));
    zr = { x: zx, y: zy, w: 1, h: randInt(rand, 24, h - zy - 4) };
  } else if (roll < 0.16) {
    zr = { x: 0, y: 0, w, h }; // full canvas (ring = the 2px image border)
  } else if (roll < 0.24) {
    // tiny 6x6 (ring = 32 samples — the ringMinSamples boundary neighborhood)
    zr = { x: randInt(rand, 4, w - 10), y: randInt(rand, 4, h - 10), w: 6, h: 6 };
  } else {
    const zw = randInt(rand, 24, w - 8);
    const zh = randInt(rand, 24, h - 8);
    zr = { x: randInt(rand, 4, w - zw - 4), y: randInt(rand, 4, h - zh - 4), w: zw, h: zh };
  }
  const zone = rectZone(w, h, zr.x, zr.y, zr.w, zr.h);

  const image = { width: w, height: h, rgba: new Uint8Array(w * h * 4) };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let c: Rgb3;
      if (kind === 'flat') {
        c = base;
      } else if (kind === 'gradient') {
        c = [clampB(gA[0] + gB[0]! * x + gG[0]! * y), clampB(gA[1] + gB[1]! * x + gG[1]! * y), clampB(gA[2] + gB[2]! * x + gG[2]! * y)];
      } else if (kind === 'noisy') {
        c = [
          clampB(base[0] + randInt(rand, -noiseAmp, noiseAmp)),
          clampB(base[1] + randInt(rand, -noiseAmp, noiseAmp)),
          clampB(base[2] + randInt(rand, -noiseAmp, noiseAmp)),
        ];
      } else {
        c = x % pitch < block && y % pitch < block ? dotCol : base;
      }
      image.rgba[i * 4] = c[0];
      image.rgba[i * 4 + 1] = c[1];
      image.rgba[i * 4 + 2] = c[2];
      image.rgba[i * 4 + 3] = randomAlpha ? randInt(rand, 0, 255) : 255;
    }
  }

  // random ink blobs — dark, bright, or NEAR-BACKGROUND straddling inkTau=32
  const blobs = randInt(rand, 0, 3);
  for (let bi = 0; bi < blobs; bi++) {
    const maxBw = Math.max(1, Math.min(zr.w - 2, 30));
    const maxBh = Math.max(1, Math.min(zr.h - 2, 12));
    let bw: number;
    let bh: number;
    let bx: number;
    let by: number;
    if (rand() < 0.5) {
      // horizontal text-like bar spanning most of the zone width
      bw = Math.max(1, zr.w - 2);
      bh = randInt(rand, 2, Math.min(4, maxBh));
      bx = zr.x + 1;
      by = randInt(rand, zr.y + 1, zr.y + zr.h - bh - 1);
    } else {
      bw = randInt(rand, 1, maxBw);
      bh = randInt(rand, 1, maxBh);
      bx = randInt(rand, zr.x, zr.x + zr.w - bw);
      by = randInt(rand, zr.y, zr.y + zr.h - bh);
    }
    let col: Rgb3;
    const ck = rand();
    if (ck < 0.4) {
      col = [clampB(base[0] - randInt(rand, 120, 200)), clampB(base[1] - randInt(rand, 120, 200)), clampB(base[2] - randInt(rand, 120, 200))];
    } else if (ck < 0.65) {
      col = [clampB(base[0] + randInt(rand, 80, 150)), clampB(base[1] + randInt(rand, 80, 150)), clampB(base[2] + randInt(rand, 80, 150))];
    } else {
      // one shared delta for all channels ⇒ Chebyshev distance from the plane
      // is exactly delta ∈ [26, 38] — straddling inkTau = 32 on purpose
      const delta = randInt(rand, 26, 38);
      const sign = rand() < 0.5 ? -1 : 1;
      col = [clampB(base[0] + sign * delta), clampB(base[1] + sign * delta), clampB(base[2] + sign * delta)];
    }
    for (let y = by; y < by + bh; y++) {
      for (let x = bx; x < bx + bw; x++) setPx(image, x, y, col);
    }
  }

  const fillMode: 'ink' | 'zone' = rand() < 0.7 ? 'ink' : 'zone';
  return { label: `${kind}/${fillMode}/zone=${zr.w}x${zr.h}`, image, zone, fillMode };
}

// ═══════════════════════════════════════════════════════════════════════════
// A1 — TOTALITY FUZZ OVER THE CORE
// ═══════════════════════════════════════════════════════════════════════════

const FUZZ_ITERS = 320;
const ROUTES: ReadonlySet<string> = new Set(['flat-fill', 'gradient-fill', 'needs-cloud']);

describe('A1 · totality fuzz over runTextRemovalCore (I10 · FR-T5-001)', () => {
  it('fuzz-totality: 320 seeded iterations — route vocabulary, byte-identity, subset, determinism, non-mutation, no-throw all hold every iteration', async () => {
    const rand = mulberry32(SEED_MAIN);
    const violations: string[] = [];
    const record = (msg: string): void => {
      if (violations.length < 25) violations.push(msg);
    };
    const routeCounts: Record<string, number> = { 'flat-fill': 0, 'gradient-fill': 0, 'needs-cloud': 0 };
    let reruns = 0;
    let noInkFills = 0;

    for (let iter = 1; iter <= FUZZ_ITERS; iter++) {
      const { label, image, zone, fillMode } = buildFuzzCase(rand);
      const imgSnap = new Uint8Array(image.rgba);
      const zoneSnap = new Uint8Array(zone.data);

      let res: Awaited<ReturnType<typeof runTextRemovalCore>>;
      try {
        res = await runTextRemovalCore({ image, zone, fillMode, regionType: 'dialogue' });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        record(`iter ${iter} [${label}]: VALID input threw: ${msg}`);
        continue;
      }

      // (a) route vocabulary
      if (!ROUTES.has(res.route)) record(`iter ${iter} [${label}]: route outside the union: ${String(res.route)}`);
      else routeCounts[res.route]!++;

      // (f) the INPUT image and zone buffers are never mutated
      if (!bytesEqual(image.rgba, imgSnap)) record(`iter ${iter} [${label}]: input image buffer was MUTATED`);
      if (!bytesEqual(zone.data, zoneSnap)) record(`iter ${iter} [${label}]: input zone buffer was MUTATED`);

      // out dims
      if (res.out.width !== image.width || res.out.height !== image.height) {
        record(`iter ${iter} [${label}]: out dims ${res.out.width}x${res.out.height} != input ${image.width}x${image.height}`);
        continue;
      }

      if (res.route === 'needs-cloud') {
        // (c) needs-cloud ⇒ byte-identical EVERYWHERE + the refusal contract
        if (!bytesEqual(res.out.rgba, imgSnap)) record(`iter ${iter} [${label}]: needs-cloud output differs from the input`);
        if (res.fillMask !== null) record(`iter ${iter} [${label}]: needs-cloud fillMask must be null`);
        if (res.affectedPx !== 0) record(`iter ${iter} [${label}]: needs-cloud affectedPx must be 0, got ${res.affectedPx}`);
        if (res.fillColor !== null || res.gradient !== null) record(`iter ${iter} [${label}]: needs-cloud descriptors must be null`);
        // mutation isolation: the returned clone is a FRESH buffer
        if (res.out.rgba === image.rgba) record(`iter ${iter} [${label}]: needs-cloud out is the INPUT buffer (no clone)`);
      } else {
        // (h) fill route with an empty fill mask is legal at CORE level (ink
        // mode, no ink) — counted, and covered by the (b) invariants below.
        const fillMask = res.fillMask;
        if (fillMask === null) {
          record(`iter ${iter} [${label}]: fill route ${res.route} has a NULL fillMask`);
          continue;
        }
        if (countMaskPixels(fillMask) === 0) noInkFills++;
        // (b) byte-identity outside fillMask (4 channels)
        const dirty = outsideViolations(image, res.out, fillMask);
        if (dirty.length > 0) record(`iter ${iter} [${label}]: ${dirty.length}+ px changed OUTSIDE fillMask (first: ${dirty[0]})`);
        // (d) fillMask ⊆ zone
        const subs = subsetViolations(fillMask, zone);
        if (subs.length > 0) record(`iter ${iter} [${label}]: fillMask escapes the zone (first px#${subs[0]})`);
        // affectedPx mirrors the fill mask exactly
        if (res.affectedPx !== countMaskPixels(fillMask)) {
          record(`iter ${iter} [${label}]: affectedPx ${res.affectedPx} != fillMask px ${countMaskPixels(fillMask)}`);
        }
        // result-shape contract: flat ⇒ fillColor only; gradient ⇒ gradient only
        if (res.route === 'flat-fill' && (res.fillColor === null || res.gradient !== null)) {
          record(`iter ${iter} [${label}]: flat-fill descriptors wrong (fillColor=${String(res.fillColor)}, gradient=${String(res.gradient)})`);
        }
        if (res.route === 'gradient-fill' && (res.gradient === null || res.fillColor !== null)) {
          record(`iter ${iter} [${label}]: gradient-fill descriptors wrong`);
        }
      }

      // (e) determinism — every 7th iteration: fresh clones, full re-run
      if (iter % 7 === 0) {
        reruns++;
        const image2 = { width: image.width, height: image.height, rgba: new Uint8Array(imgSnap) };
        const zone2 = { width: zone.width, height: zone.height, data: new Uint8Array(zoneSnap) };
        const res2 = await runTextRemovalCore({ image: image2, zone: zone2, fillMode, regionType: 'dialogue' });
        if (res2.route !== res.route) record(`iter ${iter} [${label}]: re-run route ${res2.route} != ${res.route}`);
        if (res2.affectedPx !== res.affectedPx) record(`iter ${iter} [${label}]: re-run affectedPx ${res2.affectedPx} != ${res.affectedPx}`);
        if (sha256Hex(res2.out.rgba) !== sha256Hex(res.out.rgba)) {
          record(`iter ${iter} [${label}]: re-run sha256 drifted (${sha256Hex(res2.out.rgba).slice(0, 12)}… vs ${sha256Hex(res.out.rgba).slice(0, 12)}…)`);
        }
        if (res2.fillMask !== null && res.fillMask !== null) {
          if (sha256Hex(res2.fillMask.data) !== sha256Hex(res.fillMask.data)) {
            record(`iter ${iter} [${label}]: re-run fillMask sha256 drifted`);
          }
        } else if (res2.fillMask !== res.fillMask) {
          record(`iter ${iter} [${label}]: re-run fillMask nullness differs`);
        }
      }
    }

    expect(violations, `totality fuzz violations (first: ${violations[0] ?? 'none'})`).toEqual([]);
    // coverage honesty: the stream must have exercised all three routes and
    // the no-ink fill corner (affectedPx 0 + route fill at CORE level).
    expect(routeCounts['flat-fill']).toBeGreaterThan(0);
    expect(routeCounts['gradient-fill']).toBeGreaterThan(0);
    expect(routeCounts['needs-cloud']).toBeGreaterThan(0);
    // the affectedPx-0 + fill-route corner (ink mode, no ink) was exercised
    // and held through invariants (b)/(d) — legal at CORE level by design:
    expect(noInkFills).toBeGreaterThan(0);
    expect(reruns).toBe(45);
    console.log(
      `[I10-A1] ${FUZZ_ITERS} iterations (+${reruns} re-runs): flat=${routeCounts['flat-fill']} gradient=${routeCounts['gradient-fill']} needs-cloud=${routeCounts['needs-cloud']} noInkFills=${noInkFills}`,
    );
  }, 90000);

  it('classified-throws-only: deliberate dims/bytes/empty attacks throw exactly the two classified core codes — nothing else escapes', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    // zone w/h mismatch — width and height variants, no silent resize
    await expect(
      runTextRemovalCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runTextRemovalCore({ image, zone: rectZone(8, 5, 0, 0, 8, 5), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:8x5vs8x6$/);
    // zone bytes law
    const shortZone: MaskBuffer = { width: 8, height: 6, data: new Uint8Array(47) };
    await expect(
      runTextRemovalCore({ image, zone: shortZone, fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:zone\.data=47,expected=48$/);
    // image bytes law
    const badImage: RgbaImage = { width: 8, height: 6, rgba: new Uint8Array(100) };
    await expect(
      runTextRemovalCore({ image: badImage, zone: rectZone(8, 6, 0, 0, 8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:image\.rgba=100,expected=192$/);
    // empty zone (valid dims)
    await expect(
      runTextRemovalCore({ image, zone: createMask(8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
    // zone-mode variants of the same two codes
    await expect(
      runTextRemovalCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), fillMode: 'zone', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runTextRemovalCore({ image, zone: createMask(8, 6), fillMode: 'zone', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
  }, 90000);

  it('degenerate-shapes: 0x0 canvas, 1x1 zone, 1px-wide collinear ring on an exact gradient, full-canvas zone — no unclassified throw, valid routes, exact behavior', async () => {
    // (1) 0x0 canvas + 0x0 zone: dims laws are vacuously satisfied, the empty
    // painted-bounds defense fires MASK_EMPTY (no hang, no other throw).
    await expect(
      runTextRemovalCore({
        image: { width: 0, height: 0, rgba: new Uint8Array(0) },
        zone: { width: 0, height: 0, data: new Uint8Array(0) },
        fillMode: 'ink',
        regionType: 'dialogue',
      }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);

    // (2) 1x1 zone on a flat pixel: ring = 1 sample < ringMinSamples 16 ⇒ the
    // plane is unreliable ⇒ needs-cloud (tiny zones always refuse honestly).
    const tiny = solidImage(6, 6, [120, 120, 120]);
    const tinyRes = await runTextRemovalCore({
      image: tiny,
      zone: rectZone(6, 6, 2, 2, 1, 1),
      fillMode: 'ink',
      regionType: 'dialogue',
    });
    expect(tinyRes.route).toBe('needs-cloud');
    expect(bytesEqual(tinyRes.out.rgba, tiny.rgba)).toBe(true);
    expect(tinyRes.affectedPx).toBe(0);

    // (3) 1px-wide zone (collinear ring — the leastSquaresPlane axis-drop
    // path) on an exact vertical gradient + one dark pixel: the collinear fit
    // must stay finite and produce a gradient-fill within 2/channel of the
    // true plane; the dark pixel is filled; nothing else changes.
    const w = 40;
    const h = 80;
    const grad = solidImage(w, h, [80, 80, 80]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = Math.round(80 + 0.8 * y);
        setPx(grad, x, y, [v, v, v]);
      }
    }
    setPx(grad, 10, 35, [20, 20, 20]); // Chebyshev ~108 from the plane ⇒ ink
    const colZone = rectZone(w, h, 10, 5, 1, 60);
    const colRes = await runTextRemovalCore({ image: grad, zone: colZone, fillMode: 'ink', regionType: 'dialogue' });
    expect(colRes.route).toBe('gradient-fill');
    expect(colRes.affectedPx).toBe(3); // 1 ink px + 1px vertical dilation, clipped to the 1px zone
    const colMask = colRes.fillMask!;
    expect(maskAt(colMask, 10, 34)).toBe(255);
    expect(maskAt(colMask, 10, 35)).toBe(255);
    expect(maskAt(colMask, 10, 36)).toBe(255);
    expect(maskAt(colMask, 10, 33)).toBe(0);
    expect(outsideViolations(grad, colRes.out, colMask)).toEqual([]);
    expect(subsetViolations(colMask, colZone)).toEqual([]);
    // the filled pixels land on the true plane within 2/channel (no NaN leakage
    // from the collinear fit — NaN would floor to 0 and blow this bound)
    for (const y of [34, 35, 36]) {
      const expected = Math.round(80 + 0.8 * y);
      const got = pxAt(colRes.out, 10, y);
      for (let k = 0; k < 3; k++) {
        expect(Math.abs(got[k]! - expected), `collinear fill at y=${y} ch${k}`).toBeLessThanOrEqual(2);
      }
    }

    // (4) full-canvas zone on a flat page + one ink bar: the ring is EMPTY —
    // morphBox's out-of-bounds is ERODE-neutral at canvas borders, so a
    // canvas-filling zone erodes to itself and erode-XOR yields zero ring
    // samples ⇒ fitBackgroundPlane sees 0 samples ⇒ unreliable ⇒ the engine
    // HONESTLY refuses needs-cloud (a whole-page region has no surrounding
    // background in-canvas to sample — nothing outside it exists). Discovered
    // by this probe; pinned as spec-expected.
    const full = solidImage(60, 50, [200, 200, 200]);
    for (let x = 20; x <= 39; x++) for (const y of [24, 25, 26]) setPx(full, x, y, [40, 40, 40]);
    const fullZone = rectZone(60, 50, 0, 0, 60, 50);
    const fullRes = await runTextRemovalCore({ image: full, zone: fullZone, fillMode: 'ink', regionType: 'dialogue' });
    expect(fullRes.route).toBe('needs-cloud');
    expect(fullRes.affectedPx).toBe(0);
    expect(fullRes.fillMask).toBeNull();
    expect(bytesEqual(fullRes.out.rgba, full.rgba)).toBe(true);

    // (5) a zone touching canvas EDGES but not filling it still fills: the
    // bottom edge erodes in-canvas (rows 44..45 become the ring — 120 samples
    // of clean background) ⇒ flat-fill of the bar with the usual laws.
    const edge = solidImage(60, 50, [200, 200, 200]);
    for (let x = 20; x <= 39; x++) for (const y of [20, 21, 22]) setPx(edge, x, y, [40, 40, 40]);
    const edgeZone = rectZone(60, 50, 0, 0, 60, 46);
    const edgeRes = await runTextRemovalCore({ image: edge, zone: edgeZone, fillMode: 'ink', regionType: 'dialogue' });
    expect(edgeRes.route).toBe('flat-fill');
    expect(edgeRes.affectedPx).toBe(22 * 5); // 20x3 bar + 1px dilation all around
    expect(outsideViolations(edge, edgeRes.out, edgeRes.fillMask!)).toEqual([]);
    expect(subsetViolations(edgeRes.fillMask!, edgeZone)).toEqual([]);
    expect(pxAt(edgeRes.out, 30, 21)).toEqual([200, 200, 200, 255]);
  }, 90000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A2 — PATTERN-BLINDNESS REGRESSION (the ruling-10-24 gold)
// ═══════════════════════════════════════════════════════════════════════════

const PATTERN_ITERS = 36;

/** One seeded dotted-page case: pitch 6..20, dotR 1.5..3.5, coverage 8..25%. */
function buildDottedCase(rand: () => number): {
  image: RgbaImage;
  zone: MaskBuffer;
  pitch: number;
  block: number;
  coverage: number;
} {
  const block = randInt(rand, 3, 7); // dot block side (dotR ≈ block/2 ∈ 1.5..3.5)
  const pitch = randInt(rand, 2 * block, Math.min(20, Math.floor(3.5 * block))); // coverage (block/pitch)² ∈ [8.2%, 25%]
  const w = Math.min(220, Math.max(100, pitch * 9));
  const h = Math.min(200, Math.max(90, pitch * 9));
  const base = randInt(rand, 220, 250);
  const dot = Math.max(0, base - randInt(rand, 140, 190));
  const image = solidImage(w, h, [base, base, base]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x % pitch < block && y % pitch < block) setPx(image, x, y, [dot, dot, dot]);
    }
  }
  // zone origin phase-locked to the grid: the ring's top/left 2px bands ARE
  // dot rows/columns by construction (block >= 3 > ringPx 2), so the ring
  // crosses dots on every iteration — no lucky-miss escape.
  const zx = pitch;
  const zy = pitch;
  const zw = pitch * randInt(rand, 5, 7);
  const zh = pitch * randInt(rand, 5, 7);
  const zone = rectZone(w, h, zx, zy, zw, zh);
  // ink present: 1-2 solid text-like bars well inside the zone (never on the ring)
  const bars = randInt(rand, 1, 2);
  for (let b = 0; b < bars; b++) {
    const bh = randInt(rand, 2, 3);
    const by = zy + randInt(rand, 4, zh - bh - 5);
    const bx = zx + 4;
    const bw = zw - 8;
    for (let y = by; y < by + bh; y++) {
      for (let x = bx; x < bx + bw; x++) setPx(image, x, y, [Math.max(0, base - 190), Math.max(0, base - 190), Math.max(0, base - 190)]);
    }
  }
  return { image, zone, pitch, block, coverage: (block / pitch) ** 2 };
}

describe('A2 · pattern-blindness regression — ruling 10-24 (I10)', () => {
  it('pattern-fuzz-ink-mode: 36 seeded dotted iterations (ink present) => needs-cloud EVERY time — a single flat-fill over a pattern is the fabricated-candidate regression', async () => {
    const rand = mulberry32(SEED_PATTERN);
    const offenders: string[] = [];
    let patternGuardFired = 0;
    let unreliablePlane = 0;
    for (let i = 0; i < PATTERN_ITERS; i++) {
      const { image, zone, pitch, coverage } = buildDottedCase(rand);
      const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
      if (res.route !== 'needs-cloud') {
        offenders.push(`iter ${i} (pitch=${pitch}, cov=${(coverage * 100).toFixed(1)}%): route ${res.route} over a dotted background`);
        continue;
      }
      if (!bytesEqual(res.out.rgba, image.rgba)) offenders.push(`iter ${i}: needs-cloud output differs from input`);
      if (res.affectedPx !== 0) offenders.push(`iter ${i}: needs-cloud affectedPx ${res.affectedPx}`);
      // honesty telemetry: which gate refused — the pattern guard (plane
      // reliable but ring rejection >= 5%) or the unreliable-plane gate.
      const plane = fitBackgroundPlane(ringSamplesOf(image, zone));
      if (plane.ok && plane.rejectedFrac >= TEXT_REMOVAL_BOUNDS.patternGuardRejectFrac) patternGuardFired++;
      else unreliablePlane++;
    }
    expect(offenders, `pattern-blindness violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    expect(patternGuardFired + unreliablePlane).toBe(PATTERN_ITERS);
    console.log(`[I10-A2/ink] ${PATTERN_ITERS} iterations: patternGuard=${patternGuardFired} unreliablePlane=${unreliablePlane} — all needs-cloud`);
  }, 90000);

  it('pattern-fuzz-zone-mode: the dotted ring refuses even with fillMode zone (user mask authoritative) — the pattern guard applies in both modes', async () => {
    const rand = mulberry32(SEED_PATTERN); // same cases as the ink-mode run
    const offenders: string[] = [];
    let patternGuardFired = 0;
    let unreliablePlane = 0;
    for (let i = 0; i < PATTERN_ITERS; i++) {
      const { image, zone, pitch, coverage } = buildDottedCase(rand);
      const res = await runTextRemovalCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
      if (res.route !== 'needs-cloud') {
        offenders.push(`iter ${i} (pitch=${pitch}, cov=${(coverage * 100).toFixed(1)}%): zone-mode route ${res.route} over a dotted ring`);
        continue;
      }
      if (!bytesEqual(res.out.rgba, image.rgba)) offenders.push(`iter ${i}: needs-cloud output differs from input`);
      if (res.fillMask !== null) offenders.push(`iter ${i}: zone-mode needs-cloud fillMask not null`);
      const plane = fitBackgroundPlane(ringSamplesOf(image, zone));
      if (plane.ok && plane.rejectedFrac >= TEXT_REMOVAL_BOUNDS.patternGuardRejectFrac) patternGuardFired++;
      else unreliablePlane++;
    }
    expect(offenders, `zone-mode pattern violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    expect(patternGuardFired + unreliablePlane).toBe(PATTERN_ITERS);
    console.log(`[I10-A2/zone] ${PATTERN_ITERS} iterations: patternGuard=${patternGuardFired} unreliablePlane=${unreliablePlane} — all needs-cloud`);
  }, 90000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A3 — AA-HALO REGRESSION (A2-1)
// ═══════════════════════════════════════════════════════════════════════════

describe('A3 · AA-halo regression — A2-1 (I10)', () => {
  it('aa-halo-covered-by-dilation: a 25%-coverage edge pixel (Chebyshev 25 < inkTau 32, 3px from the inked core) is covered by the +1px dilation and filled back to the background — zero residual', async () => {
    // Hand-computed anti-aliased bar on a flat 240 background with ink at 140
    // (contrast 100): partial-coverage rows are exact blends —
    //   25% => 240 - 25 = 215 (Chebyshev 25 < 32 ⇒ NOT ink-detectable)
    //   50% => 240 - 50 = 190 (Chebyshev 50 > 32 ⇒ ink)
    //   75% => 240 - 75 = 165 (Chebyshev 75 > 32 ⇒ ink)
    const BG = 240;
    const INK = 140;
    const image = solidImage(120, 90, [BG, BG, BG]);
    const blend = (coverage: number): Rgb3 => {
      const v = Math.round(BG + coverage * (INK - BG));
      return [v, v, v];
    };
    const ramp25 = blend(0.25);
    const ramp50 = blend(0.5);
    const ramp75 = blend(0.75);
    expect(ramp25[0]).toBe(215); // hand-computed pin: round(240 - 0.25*100)
    expect(ramp50[0]).toBe(190);
    expect(ramp75[0]).toBe(165);
    // bar: cols 30..89, core rows 40..47, AA ramps above/below
    for (let x = 30; x <= 89; x++) {
      for (const y of [40, 41, 42, 43, 44, 45, 46, 47]) setPx(image, x, y, [INK, INK, INK]);
      setPx(image, x, 39, ramp75);
      setPx(image, x, 38, ramp50);
      setPx(image, x, 37, ramp25); // the halo row under attack
      setPx(image, x, 48, ramp75);
      setPx(image, x, 49, ramp50);
      setPx(image, x, 50, ramp25);
    }
    const zone = rectZone(120, 90, 20, 28, 80, 34); // ring stays pure background
    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });

    // pre-conditions of the attack: the halo row is sub-threshold (its own
    // deviation cannot detect it) and sits 3 rows from the fully-inked core —
    // ONLY the +1px dilation from the adjacent detected 50% row can save it.
    const halo = pxAt(image, 60, 37);
    expect(halo).toEqual([215, 215, 215, 255]);
    expect(Math.abs(215 - BG)).toBe(25);
    expect(Math.abs(215 - BG) < TEXT_REMOVAL_BOUNDS.inkTau).toBe(true);
    expect(pxAt(image, 60, 38)).toEqual([190, 190, 190, 255]); // detected ink at distance 50
    expect(pxAt(image, 60, 40)).toEqual([140, 140, 140, 255]); // the core, 3 rows away

    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: BG, g: BG, b: BG }); // ring median (the A4 gate bails: zero bbox background)
    expect(res.affectedPx).toBe(62 * 14); // ink rows 38..49 + 1px dilation => rows 37..50 x cols 29..90
    const fillMask = res.fillMask!;

    // THE assertion: the halo row is inside the dilated fillMask and thus
    // filled to the background — residual 0, no AA halo survives.
    expect(maskAt(fillMask, 60, 37)).toBe(255);
    expect(pxAt(res.out, 60, 37)).toEqual([BG, BG, BG, 255]);
    expect(pxAt(res.out, 60, 50)).toEqual([BG, BG, BG, 255]); // bottom halo row too
    // the bar core is gone and the row 2px beyond the dilation is untouched bg:
    expect(pxAt(res.out, 60, 43)).toEqual([BG, BG, BG, 255]);
    expect(maskAt(fillMask, 60, 36)).toBe(0);
    expect(pxAt(res.out, 60, 36)).toEqual([BG, BG, BG, 255]);
    // totality: nothing outside the fill mask changed, fillMask ⊆ zone
    expect(outsideViolations(image, res.out, fillMask)).toEqual([]);
    expect(subsetViolations(fillMask, zone)).toEqual([]);
  }, 90000);

  it('aa-bounded-limitation-pin: a LOW-contrast ramp (all partial pixels sub-inkTau, only the core detected) — the +1px dilation covers the adjacent 75% row; the 50%/25% rows beyond it SURVIVE untouched (deviations < inkTau are background by ruling 10-5)', async () => {
    // contrast 40: core Chebyshev 40 > 32 ⇒ detected; 75% => 30, 50% => 20,
    // 25% => 10 — all sub-threshold, NOT ink. Only the core is detected, so
    // the dilation reaches exactly 1 row past it (the 75% rows); the 50%/25%
    // rows are 2-3px from detected ink and survive — the honest boundary of
    // the adjudicated design (inkTau 32 + inkDilatePx 1), pinned as-is.
    const BG = 240;
    const INK = 200;
    const image = solidImage(120, 90, [BG, BG, BG]);
    for (let x = 40; x <= 79; x++) {
      for (const y of [40, 41, 42, 43, 44, 45]) setPx(image, x, y, [INK, INK, INK]);
      setPx(image, x, 39, [210, 210, 210]); // 75%: |210-240| = 30 < 32, 1px from the core
      setPx(image, x, 38, [220, 220, 220]); // 50%: 20 < 32, 2px from the core
      setPx(image, x, 37, [230, 230, 230]); // 25%: 10 < 32, 3px from the core
      setPx(image, x, 46, [210, 210, 210]);
      setPx(image, x, 47, [220, 220, 220]);
      setPx(image, x, 48, [230, 230, 230]);
    }
    const zone = rectZone(120, 90, 30, 28, 60, 34);
    const res = await runTextRemovalCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    const fillMask = res.fillMask!;
    // core + its 1px dilation (the 75% rows) are filled back to the background
    expect(maskAt(fillMask, 60, 39)).toBe(255);
    expect(pxAt(res.out, 60, 39)).toEqual([BG, BG, BG, 255]);
    expect(pxAt(res.out, 60, 42)).toEqual([BG, BG, BG, 255]);
    // the 50%/25% rows are beyond the +1px dilation and sub-inkTau ⇒ they
    // SURVIVE byte-identical (current spec-expected behavior — reported as a
    // bounded limitation, not a defect: deviations < inkTau are background).
    expect(maskAt(fillMask, 60, 38)).toBe(0);
    expect(pxAt(res.out, 60, 38)).toEqual([220, 220, 220, 255]);
    expect(pxAt(res.out, 60, 37)).toEqual([230, 230, 230, 255]);
    expect(outsideViolations(image, res.out, fillMask)).toEqual([]);
    expect(subsetViolations(fillMask, zone)).toEqual([]);
  }, 90000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A4 — THE A3-1 BAN: edge-blend / feather can never appear (static scan)
// ═══════════════════════════════════════════════════════════════════════════

const ENGINE_PATH = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'textRemoval.ts');
const CONTRACT_PATH = join(process.cwd(), 'src', 'shared', 'cleaning', 'textRemoval.ts');
const ENGINE_SRC = readFileSync(ENGINE_PATH, 'utf8');
const CONTRACT_SRC = readFileSync(CONTRACT_PATH, 'utf8');

/**
 * Strip line comments (//) and block comments, respecting string
 * literals (the engine uses only quoted string literals — no regex literals,
 * no template literals; documented limitation of the scanner). Mirrors the
 * static-scan precedent of cleaning-traditional-offline.test.ts.
 */
function stripTsComments(src: string): string {
  const out: string[] = [];
  let inBlock = false;
  for (const line of src.split('\n')) {
    let code = '';
    let i = 0;
    let inStr: '"' | "'" | '`' | null = null;
    while (i < line.length) {
      const ch = line[i]!;
      const next = line[i + 1];
      if (inStr !== null) {
        code += ch;
        if (ch === '\\' && next !== undefined) {
          code += next;
          i += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
        i += 1;
        continue;
      }
      if (!inBlock && (ch === '"' || ch === "'" || ch === '`')) {
        inStr = ch;
        code += ch;
        i += 1;
        continue;
      }
      if (!inBlock && ch === '/' && next === '/') break; // rest of the line is a comment
      if (!inBlock && ch === '/' && next === '*') {
        inBlock = true;
        i += 2;
        continue;
      }
      if (inBlock && ch === '*' && next === '/') {
        inBlock = false;
        i += 2;
        continue;
      }
      if (!inBlock) code += ch;
      i += 1;
    }
    out.push(code);
  }
  return out.join('\n');
}

const ENGINE_CODE = stripTsComments(ENGINE_SRC);
const CONTRACT_CODE = stripTsComments(CONTRACT_SRC);

describe('A4 · forbidden-op ban and zero-network source pins — A3-1 (I10)', () => {
  it('op-ban-static-scan: the engine CODE contains no edge-blend and no featherRadius; the raw source contains no featherRadius at all — the forbidden ops cannot be invoked', () => {
    // The ban (A3-1): fills go through runTraditionalOp solid-fill/
    // gradient-fill ONLY. The op union member names would have to appear
    // literally in code if used — comments do not count.
    expect(ENGINE_CODE.includes('edge-blend'), 'engine code must never reference the forbidden edge-blend op').toBe(false);
    expect(ENGINE_CODE.includes('featherRadius'), 'engine code must never reference featherRadius').toBe(false);
    // extra-strong: the identifier does not appear even inside comments
    expect(ENGINE_SRC.includes('featherRadius'), 'the raw engine source must not contain featherRadius anywhere').toBe(false);
    expect(CONTRACT_CODE.includes('edge-blend')).toBe(false);
    expect(CONTRACT_CODE.includes('featherRadius')).toBe(false);
    // the two allowed fill ops DO appear in code:
    expect(ENGINE_CODE.includes("'solid-fill'")).toBe(true);
    expect(ENGINE_CODE.includes("'gradient-fill'")).toBe(true);
  });

  it('op-literal-allowlist: every `op: …` literal in engine code is exactly solid-fill or gradient-fill — no other traditional op is reachable', () => {
    const ops = [...ENGINE_CODE.matchAll(/\bop:\s*'([a-z-]+)'/g)].map((m) => m[1] ?? '');
    expect(ops.length).toBeGreaterThanOrEqual(4); // two core call sites + two protect-reapply sites
    const unique = [...new Set(ops)].sort();
    expect(unique, `offending op literals: ${JSON.stringify(unique)}`).toEqual(['gradient-fill', 'solid-fill']);
  });

  it('zero-network-strings: no fetch( / http / gateway / require( / WebSocket surface in either source (code, comments stripped)', () => {
    for (const [name, code] of [['engine', ENGINE_CODE], ['contract', CONTRACT_CODE]] as const) {
      expect(code.includes('fetch('), `${name}: fetch( must not appear`).toBe(false);
      expect(code.includes('http'), `${name}: http must not appear`).toBe(false);
      expect(code.includes('gateway'), `${name}: gateway must not appear`).toBe(false);
      expect(code.includes('require('), `${name}: require( must not appear`).toBe(false);
      expect(code.includes('WebSocket'), `${name}: WebSocket must not appear`).toBe(false);
      expect(code.includes('XMLHttpRequest'), `${name}: XMLHttpRequest must not appear`).toBe(false);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A5 — GOLDEN MUTATION-VERIFICATION (the pins must bite)
// ═══════════════════════════════════════════════════════════════════════════

const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'text-removal');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'text-removal-golden.json');
const EVIDENCE_PATH = join(process.cwd(), 'docs', 'stage-05', 'cleaning', 'evidence', 'evidence.json');

interface CorpusRegion {
  regionId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  polygon: number[][] | null;
  locked: boolean;
  expectRoute: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  asserts: { residualTol: number | null; residualMaxCount: number | null; gradientResidualMaxFrac: number | null };
}
interface CorpusCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
  regions: CorpusRegion[];
}
interface GoldenRegion {
  regionId: string;
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  outRgbaSha256: string;
  affectedPx: number;
  residualCount: number;
  outsideDiffCount: number;
  maxChannelErr: number;
  deterministic: boolean;
}
interface Golden {
  engineVersion: number;
  traditionalEngineVersion: number;
  caseCount: number;
  regionCount: number;
  cases: Array<{ caseId: string; regions: GoldenRegion[] }>;
}
interface EvidenceRegion {
  caseId: string;
  regionId: string;
  route: string;
  affectedPx?: number;
  residualCount?: number;
  outsideDiffCount?: number;
  maxChannelErr?: number;
  deterministicTwoRun?: boolean;
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as { version: number; caseCount: number; cases: CorpusCase[] };
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;
const EVIDENCE = JSON.parse(readFileSync(EVIDENCE_PATH, 'utf8')) as { version: number; engineVersion: number; cases: EvidenceRegion[] };

/** Flatten golden regions: regionId => { caseId, region }. */
function goldenIndex(): Map<string, { caseId: string; region: GoldenRegion }> {
  const idx = new Map<string, { caseId: string; region: GoldenRegion }>();
  for (const c of GOLDEN.cases) for (const r of c.regions) idx.set(r.regionId, { caseId: c.caseId, region: r });
  return idx;
}

/** Decode a corpus PNG to raw RGBA — the golden generator's exact path. */
async function decodeRgba(abs: string): Promise<RgbaImage> {
  const { data, info } = await sharp(readFileSync(abs)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(4);
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

interface RecomputedRegion {
  route: string;
  outRgbaSha256: string;
  affectedPx: number;
  residualCount: number;
  outsideDiffCount: number;
  maxChannelErr: number;
}

const RECOMPUTE_TARGETS = new Set(['TR-01', 'TR-05', 'TR-07', 'TR-10', 'TR-14']);
let recomputeCache: Map<string, RecomputedRegion> | null = null;

/** Recompute the r1 regions of the target cases via the LIVE engine core. */
async function recomputeTargets(): Promise<Map<string, RecomputedRegion>> {
  if (recomputeCache !== null) return recomputeCache;
  const out = new Map<string, RecomputedRegion>();
  for (const c of MANIFEST.cases) {
    if (!RECOMPUTE_TARGETS.has(c.caseId)) continue;
    const region = c.regions[0]!;
    const dirty = await decodeRgba(join(CORPUS_DIR, c.page));
    const clean = await decodeRgba(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png')));
    expect(dirty.width).toBe(c.width);
    expect(dirty.height).toBe(c.height);
    const zone = buildZoneMaskFromGeometry(
      {
        regionId: region.regionId,
        regionType: region.regionType,
        bbox: { x: region.bbox[0]!, y: region.bbox[1]!, w: region.bbox[2]!, h: region.bbox[3]! },
        polygon: region.polygon,
        locked: region.locked,
      },
      dirty.width,
      dirty.height,
    );
    const input = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };
    const res = await runTextRemovalCore({ image: input, zone, fillMode: 'ink', regionType: region.regionType });
    const tol = region.asserts.residualTol === null ? 8 : region.asserts.residualTol;
    out.set(region.regionId, {
      route: res.route,
      outRgbaSha256: sha256Hex(new Uint8Array(res.out.rgba)),
      affectedPx: res.affectedPx,
      residualCount: countResidual(new Uint8Array(res.out.rgba), clean.rgba, zone, tol),
      outsideDiffCount: countOutsideDiff(new Uint8Array(res.out.rgba), input.rgba, zone),
      maxChannelErr: maxChannelErr(new Uint8Array(res.out.rgba), clean.rgba, zone),
    });
  }
  recomputeCache = out;
  return out;
}

/** Flip exactly one hex character of a sha (position 0) — single-char drift. */
function flipOneHexChar(sha: string): string {
  const chars = sha.split('');
  chars[0] = chars[0] === '0' ? '1' : '0';
  return chars.join('');
}

describe('A5 · golden mutation-verification — the pins must bite (I10)', () => {
  it('live-recompute-matches-golden: TR-01/TR-05/TR-10/TR-14:r1 recomputed via the live engine equal the pinned shas/routes/counts; TR-07 refuses needs-cloud with the input hash', async () => {
    const recomputed = await recomputeTargets();
    expect(recomputed.size).toBe(5);
    const idx = goldenIndex();
    for (const regionId of ['TR-01:r1', 'TR-05:r1', 'TR-07:r1', 'TR-10:r1', 'TR-14:r1']) {
      const live = recomputed.get(regionId)!;
      const pinned = idx.get(regionId)!.region;
      expect(live.route, `${regionId} route`).toBe(pinned.route);
      expect(live.outRgbaSha256, `${regionId} outRgbaSha256`).toBe(pinned.outRgbaSha256);
      expect(live.affectedPx, `${regionId} affectedPx`).toBe(pinned.affectedPx);
      expect(live.residualCount, `${regionId} residualCount`).toBe(pinned.residualCount);
      expect(live.outsideDiffCount, `${regionId} outsideDiffCount`).toBe(pinned.outsideDiffCount);
      expect(live.maxChannelErr, `${regionId} maxChannelErr`).toBe(pinned.maxChannelErr);
    }
    // the honest refusal is byte-pinned: TR-07's output hash == its dirty input hash
    const tr07Case = MANIFEST.cases.find((c) => c.caseId === 'TR-07')!;
    const tr07Dirty = await decodeRgba(join(CORPUS_DIR, tr07Case.page));
    expect(recomputed.get('TR-07:r1')!.outRgbaSha256).toBe(sha256Hex(tr07Dirty.rgba));
  }, 90000);

  it('tamper-detection: a single flipped hex char in the expected sha, a 0→1 residualCount, and a TR-07 route flip are ALL caught by the inline comparisons (the oracle detects drift, not just passes)', async () => {
    const recomputed = await recomputeTargets();
    const idx = goldenIndex();

    // (1) single-hex-char sha tamper on TR-01 — the byte-pin detects it
    const tr01Live = recomputed.get('TR-01:r1')!;
    const tr01Golden = idx.get('TR-01:r1')!.region;
    const tamperedSha = flipOneHexChar(tr01Golden.outRgbaSha256);
    expect(tamperedSha).toMatch(/^[0-9a-f]{64}$/);
    let hamming = 0;
    for (let i = 0; i < 64; i++) if (tamperedSha[i] !== tr01Golden.outRgbaSha256[i]) hamming++;
    expect(hamming).toBe(1); // exactly one character drifted
    // the honest comparison passes…
    expect(tr01Live.outRgbaSha256 === tr01Golden.outRgbaSha256).toBe(true);
    // …and the tampered comparison FAILS (this is what the golden pin asserts):
    expect(tr01Live.outRgbaSha256 === tamperedSha).toBe(false);

    // (2) residualCount tamper 0→1 on TR-01 — the manifest band catches it
    const tr01Manifest = MANIFEST.cases.find((c) => c.caseId === 'TR-01')!.regions[0]!;
    const tamperedResidual = tr01Golden.residualCount + 1; // 0 -> 1
    expect(tamperedResidual).toBe(1);
    expect(tr01Manifest.asserts.residualMaxCount).toBe(0);
    // the honest band holds…
    expect(tr01Live.residualCount <= tr01Manifest.asserts.residualMaxCount!).toBe(true);
    expect(tr01Live.residualCount === tr01Golden.residualCount).toBe(true);
    // …and the tampered band/equality FAIL:
    expect(tamperedResidual <= tr01Manifest.asserts.residualMaxCount!).toBe(false);
    expect(tr01Live.residualCount === tamperedResidual).toBe(false);

    // (3) TR-07 route tamper 'needs-cloud' -> 'flat-fill' — the route pin catches it
    const tr07Live = recomputed.get('TR-07:r1')!;
    const tr07Golden = idx.get('TR-07:r1')!.region;
    expect(tr07Golden.route).toBe('needs-cloud');
    const tamperedRoute = 'flat-fill';
    expect(tr07Live.route === tr07Golden.route).toBe(true); // honest passes
    expect(tr07Live.route === tamperedRoute).toBe(false); // tampered fails
    // and the refusal keeps its certificate: ink left measurable in the zone
    expect(tr07Golden.residualCount).toBeGreaterThan(0);
    expect(tr07Live.affectedPx).toBe(0);
  }, 90000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A6 — CROSS-ARTIFACT CONSISTENCY (evidence vs golden vs manifest)
// ═══════════════════════════════════════════════════════════════════════════

describe('A6 · cross-artifact consistency — two independent generators, one truth (I10)', () => {
  it('evidence-vs-golden: every region present in both agrees on route/affectedPx/residualCount/outsideDiffCount/maxChannelErr — drift would mean a generator lied', () => {
    const idx = goldenIndex();
    expect(EVIDENCE.cases).toHaveLength(31);
    expect(GOLDEN.regionCount).toBe(31);
    let compared = 0;
    const offenders: string[] = [];
    for (const ev of EVIDENCE.cases) {
      const hit = idx.get(ev.regionId);
      if (hit === undefined) {
        offenders.push(`evidence region ${ev.regionId} missing from the golden fixture`);
        continue;
      }
      if (ev.route !== hit.region.route) offenders.push(`${ev.regionId}: route ${ev.route} vs golden ${hit.region.route}`);
      if (ev.affectedPx !== undefined && ev.affectedPx !== hit.region.affectedPx) {
        offenders.push(`${ev.regionId}: affectedPx ${ev.affectedPx} vs golden ${hit.region.affectedPx}`);
      }
      if (ev.residualCount !== undefined && ev.residualCount !== hit.region.residualCount) {
        offenders.push(`${ev.regionId}: residualCount ${ev.residualCount} vs golden ${hit.region.residualCount}`);
      }
      if (ev.outsideDiffCount !== undefined && ev.outsideDiffCount !== hit.region.outsideDiffCount) {
        offenders.push(`${ev.regionId}: outsideDiffCount ${ev.outsideDiffCount} vs golden ${hit.region.outsideDiffCount}`);
      }
      if (ev.maxChannelErr !== undefined && ev.maxChannelErr !== hit.region.maxChannelErr) {
        offenders.push(`${ev.regionId}: maxChannelErr ${ev.maxChannelErr} vs golden ${hit.region.maxChannelErr}`);
      }
      if (ev.affectedPx !== undefined) compared++;
    }
    // every golden region is covered by the evidence run (31 = 31)
    const evidenceIds = new Set(EVIDENCE.cases.map((c) => c.regionId));
    for (const regionId of idx.keys()) {
      if (!evidenceIds.has(regionId)) offenders.push(`golden region ${regionId} missing from evidence.json`);
    }
    expect(offenders, `cross-artifact drift (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    expect(compared).toBe(30); // TR-07 carries route only (honest refusal, no measurements)
    expect(EVIDENCE.engineVersion).toBe(GOLDEN.engineVersion);
  });

  it('manifest-route-agreement: the corpus manifest expectRoute equals the golden route for all 31 regions (three artifacts, one route table)', () => {
    const idx = goldenIndex();
    let regions = 0;
    const offenders: string[] = [];
    for (const c of MANIFEST.cases) {
      for (const r of c.regions) {
        regions++;
        const hit = idx.get(r.regionId);
        if (hit === undefined) {
          offenders.push(`manifest region ${r.regionId} missing from golden`);
          continue;
        }
        if (r.expectRoute !== hit.region.route) {
          offenders.push(`${r.regionId}: manifest ${r.expectRoute} vs golden ${hit.region.route}`);
        }
      }
    }
    expect(offenders).toEqual([]);
    expect(regions).toBe(31);
    expect(MANIFEST.caseCount).toBe(14);
    expect(GOLDEN.caseCount).toBe(14);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A7 — BOUNDS-TAMPER TRIPWIRE (the 10-24 constants)
// ═══════════════════════════════════════════════════════════════════════════

describe('A7 · bounds-tamper tripwire — the ruling-10-24 constants (I10)', () => {
  it('bounds-frozen-literal-set: TEXT_REMOVAL_BOUNDS equals the engineVersion-1 set literally — patternGuardRejectFrac 0.05 / interiorStdTau 10 / interiorResidualTau 8 pinned by name', () => {
    // the full frozen set (any drift here breaks the golden baselines and the
    // guard semantics — the loud tripwire):
    expect({ ...TEXT_REMOVAL_BOUNDS }).toEqual({
      ringPx: 2,
      outlierTau: 48,
      ringMaxRejectFrac: 0.4,
      ringMinSamples: 16,
      flatSpanTau: 4,
      gradientResTau: 4,
      inkTau: 32,
      inkDilatePx: 1,
      thoughtErodePx: 4,
      residualTol: 8,
      gradientResidualMaxFrac: 0.005,
      interiorStdTau: 10,
      interiorResidualTau: 8,
      patternGuardRejectFrac: 0.05,
      maxSide: 12000,
    });
    // the three ruling-10-24 constants, by name, so a grep finds the pin:
    expect(TEXT_REMOVAL_BOUNDS.patternGuardRejectFrac).toBe(0.05);
    expect(TEXT_REMOVAL_BOUNDS.interiorStdTau).toBe(10);
    expect(TEXT_REMOVAL_BOUNDS.interiorResidualTau).toBe(8);
    // engineVersion consistency with the golden fixture (the set the golden
    // was generated under):
    expect(TEXT_REMOVAL_ENGINE_VERSION).toBe(1);
    expect(GOLDEN.engineVersion).toBe(TEXT_REMOVAL_ENGINE_VERSION);
    expect(GOLDEN.traditionalEngineVersion).toBe(TRADITIONAL_ENGINE_VERSION);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A9 — LIFECYCLE RACE: two concurrent runTextRemoval on the same region
// ═══════════════════════════════════════════════════════════════════════════

/** Mirror of the store-path test's raw region row insert. */
function insertRegion(db: Database.Database, id: string, pageId: string, type: string, bbox: BBox, locked: 0 | 1): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, ?, ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, type, JSON.stringify(bbox), locked);
}

describe('A9 · lifecycle race — concurrent runTextRemoval on the same region (I10)', () => {
  it('concurrent-same-region: two simultaneous runs both settle CANDIDATE with distinct jobs/artifacts, the store stays consistent, no unhandled rejection, the original is untouched', async () => {
    const ctx = makeContext();
    let projDb: Database.Database | null = null;
    try {
      const meta = ctx.projects.createProject('i10-race', 'editing');
      const chapter = ctx.projects.addChapter(meta.id, 'chapter-1');
      projDb = ctx.projects.openProject(meta.id).db;
      const src = join(ctx.root, 'src');
      mkdirSync(src, { recursive: true });
      const caseTr01 = MANIFEST.cases.find((c) => c.caseId === 'TR-01')!;
      const regionTr01 = caseTr01.regions[0]!;
      copyFileSync(join(CORPUS_DIR, caseTr01.page), join(src, caseTr01.page));
      const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));
      const report = await importer.importFolder(chapter.id, src);
      expect(report.imported).toEqual([caseTr01.page]);
      const page = ctx.projects.listPages(projDb, chapter.id)[0]!;
      expect(page.hash).toBe(caseTr01.pageSha256);
      const originalSha = createHash('sha256').update(readFileSync(page.originalPath)).digest('hex');
      const regionId = `${page.id}:r1`;
      insertRegion(
        projDb,
        regionId,
        page.id,
        regionTr01.regionType,
        { x: regionTr01.bbox[0]!, y: regionTr01.bbox[1]!, w: regionTr01.bbox[2]!, h: regionTr01.bbox[3]! },
        0,
      );

      const run = (): Promise<TextRemovalOutcome> =>
        runTextRemoval(projDb!, meta.dirPath, { projectId: meta.id, pageId: page.id, regionId, method: 'traditional' });

      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      let outcomes: TextRemovalOutcome[];
      try {
        outcomes = await Promise.all([run(), run()]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
      expect(unhandled, 'no unhandled rejection may escape the concurrent lifecycle').toEqual([]);

      const a = outcomes[0]!;
      const b = outcomes[1]!;
      for (const o of outcomes) {
        // both settle: CANDIDATE, or FAILED with a CLASSIFIED code (loud throw
        // acceptable, silent corruption is not) — then pin the deterministic
        // expectation for this corpus region: two clean CANDIDATEs.
        expect(['CANDIDATE', 'FAILED']).toContain(o.status);
        if (o.status === 'FAILED') expect(o.error).toMatch(/^[A-Z][A-Z_]+:/);
      }
      expect(a.status).toBe('CANDIDATE');
      expect(b.status).toBe('CANDIDATE');
      expect(a.route).toBe('flat-fill');
      expect(b.route).toBe('flat-fill');
      // the same region ⇒ the same core measurement as the golden pin:
      expect(a.affectedPx).toBe(8876);
      expect(b.affectedPx).toBe(8876);
      expect(a.jobId).not.toBe(b.jobId); // write-once domains are per-job — no collision
      expect(a.artifactId).not.toBe(b.artifactId);
      expect(a.candidateRelPath).not.toBe(b.candidateRelPath);

      // store consistency: both artifact rows exist, both candidate files are
      // on disk, and every CANDIDATE row for this page has its file present.
      const artifacts = listCleanupArtifacts(projDb, page.id, meta.id);
      const byId = new Set(artifacts.map((r) => r.id));
      expect(byId.has(a.artifactId!)).toBe(true);
      expect(byId.has(b.artifactId!)).toBe(true);
      const candidates = artifacts.filter((r) => r.status === 'CANDIDATE');
      expect(candidates.length).toBeGreaterThanOrEqual(2);
      for (const row of candidates) {
        expect(existsSync(join(meta.dirPath, row.filePath)), `candidate file missing: ${row.filePath}`).toBe(true);
      }
      for (const o of outcomes) {
        expect(existsSync(join(meta.dirPath, o.candidateRelPath!))).toBe(true);
        expect(existsSync(`${join(meta.dirPath, o.candidateRelPath!)}.tmp`)).toBe(false); // no temp litter
      }
      // NFR-T5-001 under concurrency: the original page is untouched
      expect(createHash('sha256').update(readFileSync(page.originalPath)).digest('hex')).toBe(originalSha);
    } finally {
      projDb?.close();
    }
  }, 90000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A8 — ZERO-NETWORK STRANGLER (closing assertion)
// ═══════════════════════════════════════════════════════════════════════════

describe('A8 · zero-network strangler (I10)', () => {
  it('strangler-armed-closing: after every engine call above, globalThis.fetch still throws I10-NETWORK-STRANGLE — the traditional path never touched the network', () => {
    expect(strangleCalls).toBe(0); // and it was never even attempted
    expect(() => globalThis.fetch('https://never.example/i10')).toThrow(/I10-NETWORK-STRANGLE/);
  });
});
