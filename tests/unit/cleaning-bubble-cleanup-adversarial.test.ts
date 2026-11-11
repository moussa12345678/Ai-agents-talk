// ═══════════════════════════════════════════════════════════════════════════
// K10 — ADVERSARIAL VERIFIER + FULL BATTERY — STAGE 05 · PHASE 11 · FR-T5-002
// (acceptance-matrix row 11, panel agent 10 of 10 — the attacker, mirroring the
// I10/P10 text-removal battery onto the bubble-cleanup engine 1:1).
//
// Mission: try to BREAK the landed bubble-cleanup engine, its contract and its
// golden pins. Attack classes (each = one describe block; every outcome cited
// in the report):
//   A1 totality fuzz over runBubbleCleanupCore — 320 seeded iterations (random
//      200..500 canvases, random ellipse/star bubble polygons, random interior
//      flat/gradient/dense-dot/sparse-dot, random 0..4 text blocks some flush
//      against the zone border, random ink/zone fill mode) with invariants
//      asserted EVERY iteration: (a) no throw on valid input, (b) route
//      vocabulary, (c) out dims, (d) byte-identity outside the ZONE — the
//      11-15 anti-flattening law (plus the stronger outside-fillMask identity
//      on fill routes), (e) fillMask ⊆ zone, (f) determinism (every 7th
//      iteration re-run on fresh deep copies), (g) non-mutation of the input
//      image AND zone buffers, (h) needs-cloud ⇒ affectedPx 0 + out
//      byte-equal to the input + reason inside the frozen 4-value catalog
//      (the both-ways law). Plus deliberate classified-throw iterations
//      (MASK_DIMS_MISMATCH three shapes / MASK_EMPTY incl. the 0x0 canvas).
//   A2 pattern-blindness regression — the 10-24 lineage on bubbles:
//      (i) DENSE dotted interiors like BC-10 (dot coverage 10..20% PLUS
//          BC-10-style text bars pushing total dark to 26..44%): the pass-0
//          fit collapses — the background itself becomes an outlier ⇒ the
//          engine refuses needs-cloud with reason 'interior-unreliable',
//          inkPx 0, textureGuard null (the pass-0 fingerprint) in BOTH fill
//          modes — 22 seeded iterations × 2 modes;
//     (ii) SPARSE dotted interiors (12..30 dots, < 3% coverage): the texture
//          guard fires — reason 'interior-texture', inkPx === dotPx,
//          textureGuard.smallBlobs === the dot count, both modes — 22
//          iterations;
//    (iii) NEVER a fabricated flat-fill over any dotted interior: a split-band
//          stream (12 iterations under the pass-0 flip at coverage 3..15% ⇒
//          'interior-texture', 12 above it at 32..38% ⇒ 'interior-unreliable')
//          — every single iteration refuses needs-cloud; a flat/gradient fill
//          over visible dots would be the fabricated-candidate regression.
//   A3 AA-halo law — the A2-1 lineage: a hand-computed 25/50/75% AA ramp
//      around a text block; the 25% ring (Chebyshev 25 < inkTau 32, 3px from
//      the inked core) is sub-detection and is saved ONLY by the +1px ink
//      dilation from the adjacent 50% row — pinned covered + filled back to
//      the background (residual 0). Companion bounded-limitation pin: a
//      low-contrast ramp (core dev 40 > 32; 30/20/10 rows sub-threshold at
//      1/2/3px) — the +1px dilation covers the 30-dev row; the 20/10-dev rows
//      beyond it SURVIVE byte-identical (deviations < inkTau are background —
//      the honest boundary of the adjudicated design, pinned as-landed).
//   A4 forbidden-op static scan — the A3-1/A3-3 bans: every `op:` literal in
//      engine CODE ∈ {'solid-fill','gradient-fill'}; 'edge-blend' and
//      'featherRadius' NEVER appear in engine code (featherRadius not even in
//      the RAW source); 'fetch(' never appears; the import surface is frozen
//      to the 17-specifier allowlist whose ONLY network-capable member is the
//      sanctioned static runCleaningInpaint import (plus the pure AiError
//      class module) — mirror-scanned on the shared contract too.
//   A5 bounds-tamper tripwire — BUBBLE_CLEANUP_BOUNDS frozen literally as the
//      15-member object (borderGuardPx 4 … maxSide 12000), the engineVersion 1
//      stamp chained to the golden fixture and the corpus manifest version —
//      any legit change forces golden regeneration (the tripwire doctrine).
//   A6 geometry edge cases (bubble-specific adversarial):
//      (i) a 32-vertex burst-spike bubble (8 spikes 6px wide at their base,
//          tips 120px out): the 4px border guard deletes the spike interiors
//          — the zone is a small central blob of exactly 2020 px, every pixel
//          within radius 29 of the hub center, NON-empty (MASK_EMPTY is the
//          CALLER's call) — the raw stamp proves the spikes existed first;
//     (ii) a tiny 8x8 bubble polygon: erodes to a non-null mask with 0 painted
//          px — and the core then classifies the caller gate MASK_EMPTY:zone;
//    (iii) a self-intersecting figure-8 polygon: even-odd rasterization
//          semantics pinned as-landed — exactly 378 px in TWO disjoint
//          components (189 + 189), the crossing band emptied by the guard;
//     (iv) a FULL-CANVAS bubble polygon with text: the engine CLEANS it
//          (flat-fill 336 px) — the interior-sampling design removes P10's
//          full-canvas ring limitation, a deliberate Phase-11 improvement
//          pinned as behavior;
//      (v) a polygon with float vertices: no crash, byte-deterministic double
//          build, and a deterministic flat-fill through the core.
//   A7 concurrency race — mirror of P10 A9: two and then three CONCURRENT
//      runBubbleCleanup calls on the SAME region over a real tmp project
//      (real corpus page + manifest region): all settle (CANDIDATE or FAILED
//      with a classified code — never an unhandled rejection), distinct
//      jobIds/artifacts per job (CANDIDATE_EXISTS is per-job-per-page so
//      concurrent same-region runs cannot collide), store rows consistent,
//      candidates on disk, originals untouched (NFR-T5-001).
//   A8 zero-network strangler — global fetch throws for the WHOLE file;
//      closing assertion proves it is still armed after the last engine call.
//
// RNG — mulberry32 with the repo-frozen constants [1814248701, 2654435761,
// 1, 0] (mirror of the P10 battery and the golden generators — no
// Math.random anywhere in this file):
//   SEED_MAIN   = 20261217  (A1 totality stream)
//   SEED_DENSE  = 20261218  (A2(i) dense dotted stream — re-run per mode)
//   SEED_SPARSE = 20261219  (A2(ii) sparse dotted stream)
//   SEED_SPLIT  = 20261220  (A2(iii) split-band stream)
// Iteration counts: A1 = 320 fuzz iterations (+45 every-7th determinism
// re-runs ⇒ 365 core invocations) + 9 deliberate classified throws; A2(i) =
// 22 × 2 modes; A2(ii) = 22 × 2 modes; A2(iii) = 24 × 2 modes. Synthetic
// buffers only — no fonts, no PNG codecs, no network. A7 alone builds a real
// tmp project over the real corpus page.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta, RegionType } from '@shared/domain/types';
import { buildBubbleZoneMask, runBubbleCleanup, runBubbleCleanupCore } from '@main/services/cleaning/bubbleCleanup';
import type { BubbleCleanupOutcome, BubbleGeometryInput } from '@main/services/cleaning/bubbleCleanup';
import { countMaskPixels, createMask, stampPolygon, stampRect } from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import {
  BUBBLE_CLEANUP_BOUNDS,
  BUBBLE_CLEANUP_ENGINE_VERSION,
} from '@shared/cleaning/bubbleCleanup';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import type { RgbaImage } from '@shared/cleaning/traditional';
import { getCleanupJob, listCleanupArtifacts } from '@main/services/cleaning/cleanupStore';
import { ImportService } from '@main/services/import/importService';
import { makeContext } from '../helpers/context';

// ── documented RNG (mulberry32, repo-frozen constants — no Math.random) ──

const LCG = Object.freeze([1814248701, 2654435761, 1, 0]) as readonly [number, number, number, number];
const SEED_MAIN = 20261217;
const SEED_DENSE = 20261218;
const SEED_SPARSE = 20261219;
const SEED_SPLIT = 20261220;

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

// ── zero-network strangler: armed before the first it, asserted after the last ──

let strangleCalls = 0;
beforeAll(() => {
  vi.stubGlobal('fetch', (..._args: unknown[]) => {
    strangleCalls++;
    throw new Error('K10-NETWORK-STRANGLE: the bubble-cleanup battery must never touch the network');
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

// ── tiny shared helpers (pure Uint8Array math — no sharp, no PNG in A1..A6) ──

type Rgb3 = readonly [number, number, number];

const REGION_TYPES: readonly RegionType[] = [
  'dialogue', 'narration', 'caption', 'thought', 'sfx', 'small-text', 'outside-bubble', 'signature',
];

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
function geoOf(polygon: number[][] | null, regionType: RegionType = 'dialogue'): BubbleGeometryInput {
  return { regionId: 'k10-geo', regionType, bbox: { x: 5, y: 5, w: 40, h: 40 }, polygon, locked: false };
}
/** Corpus-style dense ellipse polygon (rounded integer vertices). */
function ellipsePoly(cx: number, cy: number, rx: number, ry: number, n: number): number[][] {
  const pts: number[][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 2 * Math.PI;
    pts.push([Math.round(cx + rx * Math.cos(t)), Math.round(cy + ry * Math.sin(t))]);
  }
  return pts;
}
/** Convex-ish star polygon: per-vertex radius jitter ±20% on both axes. */
function starPoly(cx: number, cy: number, rx: number, ry: number, nVerts: number, rand: () => number): number[][] {
  const pts: number[][] = [];
  for (let i = 0; i < nVerts; i++) {
    const t = (i / nVerts) * 2 * Math.PI;
    const jx = 0.8 + 0.4 * rand();
    const jy = 0.8 + 0.4 * rand();
    pts.push([Math.round(cx + rx * jx * Math.cos(t)), Math.round(cy + ry * jy * Math.sin(t))]);
  }
  return pts;
}
interface PaintedBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
function paintedBoundsOf(m: MaskBuffer): PaintedBounds {
  let minX = -1;
  let minY = -1;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < m.height; y++) {
    const row = y * m.width;
    for (let x = 0; x < m.width; x++) {
      if (m.data[row + x]! > 0) {
        if (minX < 0 || x < minX) minX = x;
        if (minY < 0 || y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX < 0) throw new Error('k10: paintedBoundsOf on an empty mask');
  return { minX, minY, maxX, maxY };
}
function rowExtents(zone: MaskBuffer, y: number): [number, number] | null {
  let xL = -1;
  let xR = -1;
  for (let x = 0; x < zone.width; x++) {
    if (zone.data[y * zone.width + x]! > 0) {
      if (xL < 0) xL = x;
      xR = x;
    }
  }
  return xL < 0 ? null : [xL, xR];
}
function bboxInsideZone(zone: MaskBuffer, x0: number, y0: number, w: number, h: number): boolean {
  if (x0 < 0 || y0 < 0 || x0 + w > zone.width || y0 + h > zone.height) return false;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (zone.data[y * zone.width + x] !== 255) return false;
    }
  }
  return true;
}
/** Every pixel where mask=0 must be byte-identical (all four channels). */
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
/** fillMask ⊆ zone, literally: no 255 outside the zone. */
function subsetViolations(fillMask: MaskBuffer, zone: MaskBuffer): number[] {
  const violators: number[] = [];
  for (let i = 0; i < fillMask.data.length; i++) {
    if (fillMask.data[i] === 255 && zone.data[i] !== 255) violators.push(i);
    if (violators.length >= 5) break;
  }
  return violators;
}
/** Count in-zone pixels whose red channel is below 128 (the dark-ink measure). */
function countDarkInZone(zone: MaskBuffer, image: RgbaImage): number {
  let n = 0;
  for (let i = 0; i < zone.data.length; i++) {
    if (zone.data[i] === 255 && image.rgba[i * 4]! < 128) n++;
  }
  return n;
}

// ── shared dot-grid stampers (A1 dense/sparse + A2) ──

/**
 * Grid-locked dot pattern (the BC-10 screentone recipe): pitch×pitch cells,
 * block×block dots, stamped only where the whole dot bbox is inside the zone
 * (keeps every dot a separate ≤8px small blob). Returns the stamped dot px.
 */
function stampDotGrid(zone: MaskBuffer, image: RgbaImage, pitch: number, block: number, color: Rgb3): number {
  const b0 = paintedBoundsOf(zone);
  let stamped = 0;
  for (let gy = b0.minY; gy + block <= b0.maxY + 1; gy += pitch) {
    for (let gx = b0.minX; gx + block <= b0.maxX + 1; gx += pitch) {
      if (!bboxInsideZone(zone, gx, gy, block, block)) continue;
      for (let y = gy; y < gy + block; y++) {
        for (let x = gx; x < gx + block; x++) setPx(image, x, y, color);
      }
      stamped += block * block;
    }
  }
  return stamped;
}
/** Randomly placed sparse dots with clearance — returns the placed count. */
function stampSparseDots(
  rand: () => number,
  zone: MaskBuffer,
  image: RgbaImage,
  nDots: number,
  block: number,
  color: Rgb3,
): number {
  const b0 = paintedBoundsOf(zone);
  const placed: Array<[number, number]> = [];
  for (let i = 0; i < nDots; i++) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const x = randInt(rand, b0.minX, b0.maxX - block + 1);
      const y = randInt(rand, b0.minY, b0.maxY - block + 1);
      if (!bboxInsideZone(zone, x, y, block, block)) continue;
      let clear = true;
      for (const [px0, py0] of placed) {
        if (Math.max(Math.abs(px0 - x), Math.abs(py0 - y)) < block + 4) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      for (let dy = 0; dy < block; dy++) {
        for (let dx = 0; dx < block; dx++) setPx(image, x + dx, y + dy, color);
      }
      placed.push([x, y]);
      break;
    }
  }
  return placed.length;
}
/**
 * BC-10-style text bars for the dense stream: stacked around the zone middle,
 * sized so the TOTAL dark fraction (dots + bars) lands in 26..44% (target
 * 32..40% minus the bar-height rounding) — the
 * recipe that collapses the pass-0 fit (the background itself becomes an
 * outlier: pass-1 lands 55..85 below the background, every dot/bar is 100+
 * away, survivors ≈ 0 ⇒ rejectedFrac > maxRejectFrac ⇒ 'interior-unreliable').
 */
function stampDenseTextBars(
  rand: () => number,
  zone: MaskBuffer,
  image: RgbaImage,
  zonePx: number,
  dotPx: number,
  barCol: Rgb3,
): void {
  const target = Math.round(zonePx * (0.32 + 0.08 * rand()));
  const barPx = Math.max(Math.round(zonePx * 0.08), target - dotPx);
  const nBars = randInt(rand, 3, 5);
  const perBar = Math.round(barPx / nBars);
  const b0 = paintedBoundsOf(zone);
  const zh = b0.maxY - b0.minY + 1;
  const lo = b0.minY + Math.round(zh * 0.35);
  const hi = b0.maxY - Math.round(zh * 0.35);
  let maxRowW = 0;
  for (let y = lo; y <= hi; y++) {
    const e = rowExtents(zone, y);
    if (e !== null) maxRowW = Math.max(maxRowW, e[1] - e[0] + 1);
  }
  const bw = Math.max(40, Math.round(maxRowW * 0.7));
  const hBar = Math.max(4, Math.min(22, Math.round(perBar / bw)));
  const stackH = nBars * hBar + (nBars - 1) * 6;
  const yTop0 = b0.minY + Math.round((zh - stackH) / 2);
  const x0 = Math.round((b0.minX + b0.maxX + 1 - bw) / 2);
  for (let i = 0; i < nBars; i++) {
    const yTop = yTop0 + i * (hBar + 6);
    for (let y = yTop; y < yTop + hBar; y++) {
      for (let x = x0; x < x0 + bw; x++) {
        // self-limiting: only in-zone pixels are stamped (bars never leave the
        // zone ⇒ ink stays inside ⇒ the measurement counts exactly what the
        // core will see)
        if (zone.data[y * zone.width + x] === 255) setPx(image, x, y, barCol);
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// A1 — TOTALITY FUZZ OVER THE CORE
// ═══════════════════════════════════════════════════════════════════════════

const FUZZ_ITERS = 320;
const ROUTES: ReadonlySet<string> = new Set(['flat-fill', 'gradient-fill', 'needs-cloud']);
const REASONS: ReadonlySet<string> = new Set(['interior-unreliable', 'interior-texture', 'interior-structured', 'gradient-degenerate']);

type InteriorKind = 'flat' | 'gradient' | 'dense-dot' | 'sparse-dot';

interface FuzzCase {
  label: string;
  image: RgbaImage;
  zone: MaskBuffer;
  fillMode: 'ink' | 'zone';
  regionType: RegionType;
}

function buildFuzzCase(rand: () => number): FuzzCase {
  const w = randInt(rand, 200, 500);
  const h = randInt(rand, 200, 500);
  const cxx = randInt(rand, Math.floor(w / 2) - 20, Math.floor(w / 2) + 20);
  const cyy = randInt(rand, Math.floor(h / 2) - 20, Math.floor(h / 2) + 20);
  const maxR = Math.min(
    150,
    Math.floor(Math.min(w, h) / 2) - 50,
    cxx - 30,
    w - 30 - cxx,
    cyy - 30,
    h - 30 - cyy,
  ); // ≥ 50 on a 200px canvas — always ≥ 40
  const shape = pick(rand, ['ellipse', 'star'] as const);
  let polygon: number[][];
  if (shape === 'ellipse') {
    polygon = ellipsePoly(cxx, cyy, randInt(rand, 40, maxR), randInt(rand, 40, maxR), randInt(rand, 48, 96));
  } else {
    polygon = starPoly(cxx, cyy, randInt(rand, 40, maxR), randInt(rand, 40, maxR), randInt(rand, 6, 24), rand);
  }
  const regionType = pick(rand, REGION_TYPES);
  const zone = buildBubbleZoneMask(geoOf(polygon, regionType), w, h);
  if (zone === null) throw new Error(`k10 fuzz: buildBubbleZoneMask returned null for a ${polygon.length}-vertex polygon`);
  const zonePx = countMaskPixels(zone);
  const kind = pick(rand, ['flat', 'gradient', 'dense-dot', 'sparse-dot'] as const) as InteriorKind;

  const image = solidImage(w, h, [0, 0, 0]);
  if (kind === 'flat') {
    const base: Rgb3 = [randInt(rand, 232, 255), randInt(rand, 232, 255), randInt(rand, 232, 255)];
    for (let i = 0; i < w * h; i++) {
      image.rgba[i * 4] = base[0];
      image.rgba[i * 4 + 1] = base[1];
      image.rgba[i * 4 + 2] = base[2];
      image.rgba[i * 4 + 3] = 255;
    }
  } else if (kind === 'gradient') {
    // exact linear plane, never clipped inside the zone: from ∈ [120,132],
    // channel-0 slope magnitude 70..140 (the zone value range then spans
    // ≥ 5.6 even for the smallest 40px bubble on a 500px canvas — comfortably
    // past flatSpanTau 4), other channels 0..60. t is normalized along the
    // chosen direction: value = from + d·t, so the LSQ recovers the plane to
    // <0.5/px and the residual gates see an exact gradient.
    const from: Rgb3 = [randInt(rand, 120, 132), randInt(rand, 120, 132), randInt(rand, 120, 132)];
    const s0 = rand() < 0.5 ? -1 : 1;
    const d: Rgb3 = [
      s0 * randInt(rand, 70, 140),
      (rand() < 0.5 ? -1 : 1) * randInt(rand, 0, 60),
      (rand() < 0.5 ? -1 : 1) * randInt(rand, 0, 60),
    ];
    const dir = pick(rand, [[1, 0], [0, 1], [1, 1], [1, -1]] as const);
    const denom = dir[0] * dir[0] * (w - 1) + dir[1] * dir[1] * (h - 1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = (dir[0] * x + dir[1] * y) / denom;
        setPx(image, x, y, [
          clampB(from[0] + d[0] * t),
          clampB(from[1] + d[1] * t),
          clampB(from[2] + d[2] * t),
        ]);
      }
    }
  }

  // content: dot grids directly; text bars only on flat/gradient interiors
  if (kind === 'dense-dot') {
    // pure-dot dense band (above the pass-0 flip): dots 25..40 on bg 248..255
    const dotCol: Rgb3 = [randInt(rand, 25, 40), randInt(rand, 25, 40), randInt(rand, 25, 40)];
    for (let i = 0; i < w * h; i++) {
      const bgv = randInt(rand, 248, 255);
      image.rgba[i * 4] = bgv;
      image.rgba[i * 4 + 1] = bgv;
      image.rgba[i * 4 + 2] = bgv;
      image.rgba[i * 4 + 3] = 255;
    }
    const c = 0.3 + 0.06 * rand();
    const p = randInt(rand, 8, 14);
    const b = Math.max(2, Math.min(8, Math.round(p * Math.sqrt(c))));
    stampDotGrid(zone, image, p, b, dotCol);
  } else if (kind === 'sparse-dot') {
    // texture band: 12..26 separated small dots, pass-0 stays reliable ⇒ the
    // 11-5 guard fires ⇒ needs-cloud 'interior-texture'
    const dotCol: Rgb3 = [randInt(rand, 40, 70), randInt(rand, 40, 70), randInt(rand, 40, 70)];
    for (let i = 0; i < w * h; i++) {
      const bgv = randInt(rand, 240, 255);
      image.rgba[i * 4] = bgv;
      image.rgba[i * 4 + 1] = bgv;
      image.rgba[i * 4 + 2] = bgv;
      image.rgba[i * 4 + 3] = 255;
    }
    const nDots = randInt(rand, 12, 26);
    const b = Math.max(1, Math.min(7, Math.round(Math.sqrt((0.028 * zonePx) / nDots))));
    stampSparseDots(rand, zone, image, nDots, b, dotCol);
  } else {
    // flat / gradient: 0..4 dark text blocks, total ink ≤ 12% of the zone —
    // deep outliers are dropped by the 2-pass rejection ⇒ flat/gradient routes
    const barCol: Rgb3 = [randInt(rand, 20, 80), randInt(rand, 20, 80), randInt(rand, 20, 80)];
    const nBars = randInt(rand, 0, 4);
    if (nBars > 0) {
      const totalBarPx = Math.max(8, Math.round(zonePx * (0.03 + 0.09 * rand())));
      const perBar = Math.max(2, Math.round(totalBarPx / nBars));
      const b0 = paintedBoundsOf(zone);
      const zh = b0.maxY - b0.minY + 1;
      for (let i = 0; i < nBars; i++) {
        // 60% in the middle band, 40% flush near the top/bottom zone border
        let yBar: number;
        if (rand() < 0.6) {
          yBar = randInt(rand, b0.minY + Math.round(zh * 0.35), b0.maxY - Math.round(zh * 0.35));
        } else if (rand() < 0.5) {
          yBar = randInt(rand, b0.minY + 2, b0.minY + Math.max(2, Math.round(zh * 0.18)));
        } else {
          yBar = randInt(rand, b0.maxY - Math.max(2, Math.round(zh * 0.18)), b0.maxY - 2);
        }
        const ext = rowExtents(zone, yBar) ?? [b0.minX, b0.maxX];
        const rowW = ext[1] - ext[0] + 1;
        const bw = Math.max(4, Math.round(rowW * (0.25 + 0.5 * rand())));
        const hBar = Math.max(2, Math.min(12, Math.round(perBar / bw)));
        const anchor = pick(rand, ['left', 'center', 'right'] as const);
        let x0: number;
        if (anchor === 'left') x0 = ext[0] + 1;
        else if (anchor === 'right') x0 = ext[1] - bw;
        else x0 = ext[0] + Math.round((rowW - bw) / 2);
        for (let y = yBar; y < yBar + hBar; y++) {
          for (let x = x0; x < x0 + bw; x++) {
            if (zone.data[y * zone.width + x] === 255) setPx(image, x, y, barCol);
          }
        }
      }
    }
  }

  const fillMode: 'ink' | 'zone' = rand() < 0.7 ? 'ink' : 'zone';
  const b0 = paintedBoundsOf(zone);
  return {
    label: `${shape}/${kind}/${fillMode}/${regionType}/zone=${b0.maxX - b0.minX + 1}x${b0.maxY - b0.minY + 1}@${b0.minX},${b0.minY}`,
    image,
    zone,
    fillMode,
    regionType,
  };
}

describe('A1 · totality fuzz over runBubbleCleanupCore (K10 · FR-T5-002)', () => {
  it('fuzz-totality: 320 seeded iterations — route vocabulary, zone byte-identity (11-15), subset, determinism, non-mutation, both-ways law — all hold every iteration', async () => {
    const rand = mulberry32(SEED_MAIN);
    const violations: string[] = [];
    const record = (msg: string): void => {
      if (violations.length < 25) violations.push(msg);
    };
    const routeCounts: Record<string, number> = { 'flat-fill': 0, 'gradient-fill': 0, 'needs-cloud': 0 };
    const reasonCounts: Record<string, number> = {
      'interior-unreliable': 0,
      'interior-texture': 0,
      'interior-structured': 0,
      'gradient-degenerate': 0,
    };
    let reruns = 0;
    let noInkFills = 0;

    for (let iter = 1; iter <= FUZZ_ITERS; iter++) {
      const { label, image, zone, fillMode, regionType } = buildFuzzCase(rand);
      const imgSnap = new Uint8Array(image.rgba);
      const zoneSnap = new Uint8Array(zone.data);

      let res: Awaited<ReturnType<typeof runBubbleCleanupCore>>;
      try {
        res = await runBubbleCleanupCore({ image, zone, fillMode, regionType });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        record(`iter ${iter} [${label}]: VALID input threw: ${msg}`);
        continue;
      }

      // (b) route vocabulary
      if (!ROUTES.has(res.route)) record(`iter ${iter} [${label}]: route outside the union: ${String(res.route)}`);
      else routeCounts[res.route]!++;

      // (g) the INPUT image and zone buffers are never mutated
      if (!bytesEqual(image.rgba, imgSnap)) record(`iter ${iter} [${label}]: input image buffer was MUTATED`);
      if (!bytesEqual(zone.data, zoneSnap)) record(`iter ${iter} [${label}]: input zone buffer was MUTATED`);

      // (c) out dims === input dims
      if (res.out.width !== image.width || res.out.height !== image.height) {
        record(`iter ${iter} [${label}]: out dims ${res.out.width}x${res.out.height} != input ${image.width}x${image.height}`);
        continue;
      }

      // (d) byte-identity outside the ZONE — the 11-15 anti-flattening law
      const zoneDirty = outsideViolations(image, res.out, zone);
      if (zoneDirty.length > 0) {
        record(`iter ${iter} [${label}]: ${zoneDirty.length}+ px changed OUTSIDE the zone (first: ${zoneDirty[0]})`);
      }

      if (res.route === 'needs-cloud') {
        // (h) the both-ways law: refusal ⇒ byte-equal EVERYWHERE + the contract shape
        if (!bytesEqual(res.out.rgba, imgSnap)) record(`iter ${iter} [${label}]: needs-cloud output differs from the input`);
        if (res.fillMask !== null) record(`iter ${iter} [${label}]: needs-cloud fillMask must be null`);
        if (res.affectedPx !== 0) record(`iter ${iter} [${label}]: needs-cloud affectedPx must be 0, got ${res.affectedPx}`);
        if (res.fillColor !== null || res.gradient !== null) record(`iter ${iter} [${label}]: needs-cloud descriptors must be null`);
        if (res.reason === null || !REASONS.has(res.reason)) {
          record(`iter ${iter} [${label}]: needs-cloud reason outside the frozen catalog: ${String(res.reason)}`);
        } else reasonCounts[res.reason]!++;
        // mutation isolation: the returned clone is a FRESH buffer
        if (res.out.rgba === image.rgba) record(`iter ${iter} [${label}]: needs-cloud out is the INPUT buffer (no clone)`);
      } else {
        const fillMask = res.fillMask;
        if (fillMask === null) {
          record(`iter ${iter} [${label}]: fill route ${res.route} has a NULL fillMask`);
          continue;
        }
        if (countMaskPixels(fillMask) === 0) noInkFills++;
        // the stronger P10 law: byte-identity outside fillMask itself
        const dirty = outsideViolations(image, res.out, fillMask);
        if (dirty.length > 0) record(`iter ${iter} [${label}]: ${dirty.length}+ px changed OUTSIDE fillMask (first: ${dirty[0]})`);
        // (e) fillMask ⊆ zone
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

      // (f) determinism — every 7th iteration: fresh deep copies, full re-run
      if (iter % 7 === 0) {
        reruns++;
        const image2 = { width: image.width, height: image.height, rgba: new Uint8Array(imgSnap) };
        const zone2 = { width: zone.width, height: zone.height, data: new Uint8Array(zoneSnap) };
        const res2 = await runBubbleCleanupCore({ image: image2, zone: zone2, fillMode, regionType });
        if (res2.route !== res.route) record(`iter ${iter} [${label}]: re-run route ${res2.route} != ${res.route}`);
        if (res2.affectedPx !== res.affectedPx) record(`iter ${iter} [${label}]: re-run affectedPx ${res2.affectedPx} != ${res.affectedPx}`);
        if (sha256Hex(res2.out.rgba) !== sha256Hex(res.out.rgba)) {
          record(`iter ${iter} [${label}]: re-run out sha256 drifted`);
        }
        if (res2.fillMask !== null && res.fillMask !== null) {
          if (sha256Hex(res2.fillMask.data) !== sha256Hex(res.fillMask.data)) {
            record(`iter ${iter} [${label}]: re-run fillMask sha256 drifted`);
          }
        } else if (res2.fillMask !== res.fillMask) {
          record(`iter ${iter} [${label}]: re-run fillMask nullness differs`);
        }
        if (res2.reason !== res.reason) record(`iter ${iter} [${label}]: re-run reason ${String(res2.reason)} != ${String(res.reason)}`);
      }
    }

    expect(violations, `totality fuzz violations (first: ${violations[0] ?? 'none'})`).toEqual([]);
    // coverage honesty: all three routes and all four refusal reasons were
    // exercised (or pinned absent by construction), and the empty-fill corner
    // (ink mode, no ink) was exercised and held through the invariants.
    expect(routeCounts['flat-fill']).toBeGreaterThan(0);
    expect(routeCounts['gradient-fill']).toBeGreaterThan(0);
    expect(routeCounts['needs-cloud']).toBeGreaterThan(0);
    expect(Object.values(reasonCounts).reduce((a, b) => a + b, 0)).toBe(routeCounts['needs-cloud']!);
    expect(noInkFills).toBeGreaterThan(0);
    expect(reruns).toBe(45);
    console.log(
      `[K10-A1] ${FUZZ_ITERS} iterations (+${reruns} re-runs): flat=${routeCounts['flat-fill']} gradient=${routeCounts['gradient-fill']} needs-cloud=${routeCounts['needs-cloud']} (unreliable=${reasonCounts['interior-unreliable']} texture=${reasonCounts['interior-texture']} structured=${reasonCounts['interior-structured']} degenerate=${reasonCounts['gradient-degenerate']}) noInkFills=${noInkFills}`,
    );
  }, 120000);

  it('classified-throws-only: deliberate dims/bytes/empty attacks throw exactly the two classified core codes — nothing else escapes', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    // zone w/h mismatch — width and height variants, no silent resize
    await expect(
      runBubbleCleanupCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runBubbleCleanupCore({ image, zone: rectZone(8, 5, 0, 0, 8, 5), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:8x5vs8x6$/);
    // zone bytes law
    const shortZone: MaskBuffer = { width: 8, height: 6, data: new Uint8Array(47) };
    await expect(
      runBubbleCleanupCore({ image, zone: shortZone, fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:zone\.data=47,expected=48$/);
    // image bytes law
    const badImage: RgbaImage = { width: 8, height: 6, rgba: new Uint8Array(100) };
    await expect(
      runBubbleCleanupCore({ image: badImage, zone: rectZone(8, 6, 0, 0, 8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:image\.rgba=100,expected=192$/);
    // empty zone (valid dims)
    await expect(
      runBubbleCleanupCore({ image, zone: createMask(8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
    // zone-mode variants of the same two codes
    await expect(
      runBubbleCleanupCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), fillMode: 'zone', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runBubbleCleanupCore({ image, zone: createMask(8, 6), fillMode: 'zone', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
    // 0x0 canvas: dims laws vacuously satisfied, the painted-bounds defense fires
    await expect(
      runBubbleCleanupCore({
        image: { width: 0, height: 0, rgba: new Uint8Array(0) },
        zone: { width: 0, height: 0, data: new Uint8Array(0) },
        fillMode: 'ink',
        regionType: 'dialogue',
      }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A2 — PATTERN-BLINDNESS REGRESSION (the 10-24 lineage, on bubbles)
// ═══════════════════════════════════════════════════════════════════════════

/** One dense dotted case (BC-10 recipe): big ellipse zone (rx,ry 105..150),
 *  grid dots at 10..20% coverage + text bars pushing TOTAL dark to 26..44%. */
function buildDenseCase(rand: () => number): {
  label: string;
  image: RgbaImage;
  zone: MaskBuffer;
  dotCoverage: number;
  darkFrac: number;
} {
  const rx = randInt(rand, 105, 150);
  const ry = randInt(rand, 105, 150);
  const W = 2 * rx + 60;
  const H = 2 * ry + 60;
  const polygon = ellipsePoly(W / 2, H / 2, rx, ry, 64);
  const zone = buildBubbleZoneMask(geoOf(polygon), W, H)!;
  const zonePx = countMaskPixels(zone);
  const bg = randInt(rand, 240, 255);
  const image = solidImage(W, H, [bg, bg, bg]);
  // dots: grid pitch 9..14, block sized for (b/p)² ∈ 0.10..0.18
  const c = 0.1 + 0.08 * rand();
  const p = randInt(rand, 9, 14);
  const b = Math.max(2, Math.min(8, Math.round(p * Math.sqrt(c))));
  const dotCol: Rgb3 = [randInt(rand, 40, 70), randInt(rand, 40, 70), randInt(rand, 40, 70)];
  const dotPx = stampDotGrid(zone, image, p, b, dotCol);
  // BC-10's text bars: total dark (dots + bars) to 32..40% target
  const barCol: Rgb3 = [randInt(rand, 30, 60), randInt(rand, 30, 60), randInt(rand, 30, 60)];
  stampDenseTextBars(rand, zone, image, zonePx, dotPx, barCol);
  const dark = countDarkInZone(zone, image);
  return {
    label: `dense(p=${p},b=${b})`,
    image,
    zone,
    dotCoverage: dotPx / zonePx,
    darkFrac: dark / zonePx,
  };
}

/** One sparse dotted case: 12..26 separated dots at <3% coverage. */
function buildSparseCase(rand: () => number): {
  label: string;
  image: RgbaImage;
  zone: MaskBuffer;
  nDots: number;
  block: number;
  coverage: number;
} {
  const rx = randInt(rand, 105, 150);
  const ry = randInt(rand, 105, 150);
  const W = 2 * rx + 60;
  const H = 2 * ry + 60;
  const polygon = ellipsePoly(W / 2, H / 2, rx, ry, 64);
  const zone = buildBubbleZoneMask(geoOf(polygon), W, H)!;
  const zonePx = countMaskPixels(zone);
  const bg = randInt(rand, 240, 255);
  const image = solidImage(W, H, [bg, bg, bg]);
  const nDots = randInt(rand, 12, 26);
  const block = randInt(rand, 3, 5);
  const dotCol: Rgb3 = [randInt(rand, 40, 70), randInt(rand, 40, 70), randInt(rand, 40, 70)];
  const placed = stampSparseDots(rand, zone, image, nDots, block, dotCol);
  return {
    label: `sparse(n=${placed}/${nDots},b=${block})`,
    image,
    zone,
    nDots: placed,
    block,
    coverage: (placed * block * block) / zonePx,
  };
}

/** One split-band dot-only case: coverage under / over the pass-0 flip. */
function buildSplitCase(rand: () => number, band: 'texture' | 'unreliable'): {
  label: string;
  image: RgbaImage;
  zone: MaskBuffer;
  coverage: number;
} {
  const rx = randInt(rand, 105, 150);
  const ry = randInt(rand, 105, 150);
  const W = 2 * rx + 60;
  const H = 2 * ry + 60;
  const polygon = ellipsePoly(W / 2, H / 2, rx, ry, 64);
  const zone = buildBubbleZoneMask(geoOf(polygon), W, H)!;
  const zonePx = countMaskPixels(zone);
  const image = solidImage(W, H, [250, 250, 250]);
  const c = band === 'texture' ? 0.03 + 0.12 * rand() : 0.32 + 0.06 * rand();
  const p = randInt(rand, 8, 14);
  const b = Math.max(2, Math.min(8, Math.round(p * Math.sqrt(c))));
  const dotPx = stampDotGrid(zone, image, p, b, [35, 35, 35]);
  return { label: `split(${band},p=${p},b=${b})`, image, zone, coverage: dotPx / zonePx };
}

describe('A2 · pattern-blindness regression — the 10-24 lineage on bubbles (K10)', () => {
  it('dense-dotted ink-mode: 22 seeded BC-10-like iterations (dots 10..20% + text bars, total dark 26..44%) ⇒ needs-cloud with reason interior-unreliable, inkPx 0, textureGuard null — the pass-0 fingerprint', async () => {
    const rand = mulberry32(SEED_DENSE);
    const offenders: string[] = [];
    for (let i = 0; i < 22; i++) {
      const { label, image, zone, dotCoverage, darkFrac } = buildDenseCase(rand);
      if (dotCoverage < 0.08 || dotCoverage > 0.22) {
        offenders.push(`iter ${i} [${label}]: dot coverage ${(dotCoverage * 100).toFixed(1)}% outside the 8..22% band`);
      }
      if (darkFrac < 0.26 || darkFrac > 0.44) {
        offenders.push(`iter ${i} [${label}]: total dark ${(darkFrac * 100).toFixed(1)}% outside the 26..44% band`);
      }
      const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
      if (res.route !== 'needs-cloud') {
        offenders.push(`iter ${i} [${label}]: route ${res.route} over a dense dotted interior — fabrication`);
        continue;
      }
      if (res.reason !== 'interior-unreliable') {
        offenders.push(`iter ${i} [${label}]: reason ${String(res.reason)} != interior-unreliable (the pass-0 path)`);
      }
      if (res.inkPx !== 0) offenders.push(`iter ${i} [${label}]: inkPx ${res.inkPx} != 0 (pass-0 refused BEFORE ink was computed)`);
      if (res.textureGuard !== null) offenders.push(`iter ${i} [${label}]: textureGuard ${JSON.stringify(res.textureGuard)} != null`);
      if (res.affectedPx !== 0) offenders.push(`iter ${i} [${label}]: affectedPx ${res.affectedPx}`);
      if (res.fillMask !== null) offenders.push(`iter ${i} [${label}]: fillMask not null`);
      if (!bytesEqual(res.out.rgba, image.rgba)) offenders.push(`iter ${i} [${label}]: needs-cloud output differs from the input`);
    }
    expect(offenders, `dense ink-mode violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
  }, 120000);

  it('dense-dotted zone-mode: the SAME 22 cases (re-seeded stream) refuse identically in zone mode — pass-0 precedes any fill-mode branching', async () => {
    const rand = mulberry32(SEED_DENSE);
    const offenders: string[] = [];
    for (let i = 0; i < 22; i++) {
      const { label, image, zone } = buildDenseCase(rand);
      const res = await runBubbleCleanupCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
      if (res.route !== 'needs-cloud') {
        offenders.push(`iter ${i} [${label}]: zone-mode route ${res.route} over a dense dotted interior`);
        continue;
      }
      if (res.reason !== 'interior-unreliable') {
        offenders.push(`iter ${i} [${label}]: zone-mode reason ${String(res.reason)} != interior-unreliable`);
      }
      if (res.inkPx !== 0 || res.textureGuard !== null) {
        offenders.push(`iter ${i} [${label}]: zone-mode inkPx/textureGuard not the pass-0 zeros`);
      }
      if (res.affectedPx !== 0 || res.fillMask !== null) {
        offenders.push(`iter ${i} [${label}]: zone-mode refusal is not the both-ways zero shape`);
      }
      if (!bytesEqual(res.out.rgba, image.rgba)) offenders.push(`iter ${i} [${label}]: needs-cloud output differs from the input`);
    }
    expect(offenders, `dense zone-mode violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
  }, 120000);

  it('sparse-dotted both-modes: 22 seeded iterations (12..26 dots, <3% coverage) ⇒ needs-cloud with reason interior-texture, inkPx === dotPx, textureGuard.smallBlobs === the dot count', async () => {
    const rand = mulberry32(SEED_SPARSE);
    const offenders: string[] = [];
    for (let i = 0; i < 22; i++) {
      const { label, image, zone, nDots, block, coverage } = buildSparseCase(rand);
      if (coverage >= 0.03) offenders.push(`iter ${i} [${label}]: coverage ${(coverage * 100).toFixed(2)}% not < 3%`);
      if (nDots < 12) offenders.push(`iter ${i} [${label}]: only ${nDots} dots placed (< 12 — construction failure)`);
      const expectedInkPx = nDots * block * block;
      for (const mode of ['ink', 'zone'] as const) {
        const res = await runBubbleCleanupCore({ image, zone, fillMode: mode, regionType: 'dialogue' });
        if (res.route !== 'needs-cloud') {
          offenders.push(`iter ${i} [${label}] ${mode}: route ${res.route} over a sparse dotted interior — fabrication`);
          continue;
        }
        if (res.reason !== 'interior-texture') {
          offenders.push(`iter ${i} [${label}] ${mode}: reason ${String(res.reason)} != interior-texture (the 11-5 guard)`);
        }
        if (res.inkPx !== expectedInkPx) {
          offenders.push(`iter ${i} [${label}] ${mode}: inkPx ${res.inkPx} != ${expectedInkPx} (the raw dot px)`);
        }
        if (res.textureGuard === null || res.textureGuard.smallBlobs !== nDots) {
          offenders.push(`iter ${i} [${label}] ${mode}: textureGuard ${JSON.stringify(res.textureGuard)} != {smallBlobs:${nDots}}`);
        }
        if (res.affectedPx !== 0 || res.fillMask !== null) {
          offenders.push(`iter ${i} [${label}] ${mode}: refusal is not the both-ways zero shape`);
        }
        if (!bytesEqual(res.out.rgba, image.rgba)) {
          offenders.push(`iter ${i} [${label}] ${mode}: needs-cloud output differs from the input`);
        }
      }
    }
    expect(offenders, `sparse dotted violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
  }, 120000);

  it('never-a-fabricated-flat-fill: a 24-iteration split-band stream (12 under the pass-0 flip ⇒ interior-texture, 12 above it ⇒ interior-unreliable) refuses needs-cloud EVERY time in BOTH modes — no dotted interior is ever flattened', async () => {
    const rand = mulberry32(SEED_SPLIT);
    const offenders: string[] = [];
    let textureCount = 0;
    let unreliableCount = 0;
    for (let i = 0; i < 24; i++) {
      const band = i % 2 === 0 ? 'texture' : 'unreliable';
      const { label, image, zone, coverage } = buildSplitCase(rand, band);
      const bandOk =
        band === 'texture'
          ? coverage >= 0.02 && coverage <= 0.19
          : coverage >= 0.24 && coverage <= 0.45;
      if (!bandOk) offenders.push(`iter ${i} [${label}]: coverage ${(coverage * 100).toFixed(1)}% outside the ${band} band`);
      for (const mode of ['ink', 'zone'] as const) {
        const res = await runBubbleCleanupCore({ image, zone, fillMode: mode, regionType: 'dialogue' });
        // THE honest-resolution assertion: for visible dot densities the
        // design ALWAYS refuses — a flat/gradient fill over dots would be the
        // fabricated candidate (the 10-24 regression).
        if (res.route !== 'needs-cloud') {
          offenders.push(`iter ${i} [${label}] ${mode}: route ${res.route} over a dotted interior — FABRICATION`);
          continue;
        }
        if (band === 'texture') {
          if (res.reason !== 'interior-texture') {
            offenders.push(`iter ${i} [${label}] ${mode}: reason ${String(res.reason)} != interior-texture`);
          }
          if (res.inkPx <= 0) offenders.push(`iter ${i} [${label}] ${mode}: texture-band inkPx ${res.inkPx} must be > 0`);
          if (res.textureGuard === null || res.textureGuard.smallBlobs < 12) {
            offenders.push(`iter ${i} [${label}] ${mode}: texture-band guard ${JSON.stringify(res.textureGuard)} < 12 blobs`);
          }
        } else {
          if (res.reason !== 'interior-unreliable') {
            offenders.push(`iter ${i} [${label}] ${mode}: reason ${String(res.reason)} != interior-unreliable`);
          }
          if (res.inkPx !== 0) offenders.push(`iter ${i} [${label}] ${mode}: unreliable-band inkPx ${res.inkPx} != 0`);
          if (res.textureGuard !== null) {
            offenders.push(`iter ${i} [${label}] ${mode}: unreliable-band textureGuard ${JSON.stringify(res.textureGuard)} != null`);
          }
        }
        if (res.affectedPx !== 0 || res.fillMask !== null) {
          offenders.push(`iter ${i} [${label}] ${mode}: refusal is not the both-ways zero shape`);
        }
        if (!bytesEqual(res.out.rgba, image.rgba)) {
          offenders.push(`iter ${i} [${label}] ${mode}: needs-cloud output differs from the input`);
        }
      }
      if (band === 'texture') textureCount++;
      else unreliableCount++;
    }
    expect(offenders, `split-band violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    expect(textureCount).toBe(12);
    expect(unreliableCount).toBe(12);
  }, 120000);

  // ─── إضافة مركزية 11-19 (المُلتزم — مسبار مركزي قياسي، ليس من لوحة K10) ───
  // قيد موثَّق مقيس: النقش الخشن (كتل > smallBlobMaxDim=8) بتغطية معتدلة لا
  // يصطاده أي حارس — blob أكبر من 8 ليس «كتلة صغيرة»، والتغطية المعتدلة (~13%)
  // تُبقي مرحلة-صفر موثوقة (ناجون 84% ≫، مرفوض ~16% ≪ 0.4) ⇒ flat-fill يدهس
  // النقاط كأنها حبر. عتبة التغطية لا تستطيع الفصل: نص BC-08 الكثيف 11.3%
  // مقابل نقش خشن 13.6% — النطاقان متقاطعان فلا حارس مقاييس-مجمدة ممكن.
  // التمييز الخشن ساحة السحابة (نسل 10-1) وقرار طور لاحق. هذا الاختبار
  // يثبِّت القيد بتدبيل قياسي (نمط A3 bounded-limitation في P10) — لا يقرّه.
  it('coarse-screentone bounded-limitation pin (11-19 central): 12×12 blocks (> smallBlobMaxDim 8) at ~12% coverage pass BOTH guards and are flat-filled as ink — the measured limitation, byte-pinned, NOT endorsed', async () => {
    const W = 320;
    const H = 260;
    const polygon = ellipsePoly(160, 130, 130, 100, 72);
    const zone = buildBubbleZoneMask(geoOf(polygon), W, H)!;
    const zonePx = countMaskPixels(zone);
    expect(zonePx).toBeGreaterThan(0);
    const image = solidImage(W, H, [255, 255, 255]);
    // نقش خشن: كتل مربعة 12×12 (bbox > 8 ⇒ ليست «صغيرة») على شبكة 34px
    const dotPx = stampDotGrid(zone, image, 34, 12, [58, 58, 58]);
    // شريط نص 50×14 حول المركز (داخل الجوف المقصوص حتماً)
    let textPx = 0;
    for (let y = 120; y < 134; y++) {
      for (let x = 130; x < 180; x++) {
        setPx(image, x, y, [17, 17, 17]);
        textPx++;
      }
    }
    const coverage = (dotPx + textPx) / zonePx;
    expect(coverage).toBeGreaterThan(0.08);
    expect(coverage).toBeLessThan(0.2); // النطاق المعتدل — مرحلة-صفر تبقى موثوقة
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    // التثبيت: المسار الحالي flat-fill والحرسان أعميان عن الكتل الخشنة
    expect(res.route).toBe('flat-fill');
    expect(res.textureGuard?.smallBlobs ?? 0).toBeLessThan(12);
    // نقطة مركز نقعة داخل الجوف: صارت بيضاء (58 → 255) — القيد مقيساً بالبايت
    const probeZone = 110 * W + 150;
    expect(zone.data[probeZone]).toBe(255); // سليمة العقل: المسبار داخل الجوف فعلاً
    const probeRgba = probeZone * 4;
    expect(res.out.rgba[probeRgba]).toBe(255);
    expect(res.out.rgba[probeRgba + 1]).toBe(255);
    expect(res.out.rgba[probeRgba + 2]).toBe(255);
    // …وثبات الخارج ما زال قائماً (الدهس محصور داخل الجوف حرفياً):
    const outsideZone = 40 * W + 40;
    expect(zone.data[outsideZone]).toBe(0);
    const outsideRgba = outsideZone * 4;
    expect(res.out.rgba[outsideRgba]).toBe(image.rgba[outsideRgba]);
    expect(res.out.rgba[outsideRgba + 1]).toBe(image.rgba[outsideRgba + 1]);
    expect(res.out.rgba[outsideRgba + 2]).toBe(image.rgba[outsideRgba + 2]);
  }, 120000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A3 — AA-HALO LAW (the A2-1 lineage)
// ═══════════════════════════════════════════════════════════════════════════

describe('A3 · AA-halo law — the A2-1 lineage (K10)', () => {
  it('aa-halo-covered-by-dilation: the 25% ramp row (Chebyshev 25 < inkTau 32, 3px from the inked core) is covered by the +1px dilation and filled back to the background — zero residual, no AA halo survives', async () => {
    // Hand-computed anti-aliased text block on a flat 240 background with ink
    // at 140 (contrast 100): partial-coverage rows are exact blends —
    //   25% => 215 (Chebyshev 25 < 32 ⇒ NOT ink-detectable by deviation)
    //   50% => 190 (Chebyshev 50 > 32 ⇒ ink)
    //   75% => 165 (Chebyshev 75 > 32 ⇒ ink)
    const BG = 240;
    const INK = 140;
    const image = solidImage(160, 120, [BG, BG, BG]);
    const blend = (coverage: number): Rgb3 => {
      const v = Math.round(BG + coverage * (INK - BG));
      return [v, v, v];
    };
    const ramp75 = blend(0.75);
    const ramp50 = blend(0.5);
    const ramp25 = blend(0.25);
    expect(ramp75[0]).toBe(165); // hand-computed pins: round(240 - 0.75*100)
    expect(ramp50[0]).toBe(190);
    expect(ramp25[0]).toBe(215);
    // block: cols 40..119, core rows 50..57, AA ramps above/below
    for (let x = 40; x <= 119; x++) {
      for (const y of [50, 51, 52, 53, 54, 55, 56, 57]) setPx(image, x, y, [INK, INK, INK]);
      setPx(image, x, 49, ramp75);
      setPx(image, x, 48, ramp50);
      setPx(image, x, 47, ramp25); // the halo row under attack
      setPx(image, x, 58, ramp75);
      setPx(image, x, 59, ramp50);
      setPx(image, x, 60, ramp25);
    }
    const zone = buildBubbleZoneMask(geoOf(ellipsePoly(80, 54, 70, 52, 64)), 160, 120)!;
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });

    // pre-conditions of the attack: the halo row is sub-threshold (its own
    // deviation cannot detect it) and sits 3 rows from the fully-inked core —
    // ONLY the +1px dilation from the adjacent detected 50% row can save it.
    expect(pxAt(image, 80, 47)).toEqual([215, 215, 215, 255]);
    expect(Math.abs(215 - BG)).toBe(25);
    expect(Math.abs(215 - BG) < BUBBLE_CLEANUP_BOUNDS.inkTau).toBe(true);
    expect(pxAt(image, 80, 48)).toEqual([190, 190, 190, 255]); // detected ink at deviation 50
    expect(pxAt(image, 80, 50)).toEqual([140, 140, 140, 255]); // the core, 3 rows away

    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: BG, g: BG, b: BG }); // 11-9: median of S
    expect(res.affectedPx).toBe(1148); // 80x12 detected ink + 1px dilation = 82x14, unclipped by the zone
    expect(res.inkPx).toBe(960); // 80x12 detected (the 25% rows are NOT ink)
    expect(res.textureGuard).toEqual({ smallBlobs: 0 }); // one huge blob — not a texture
    const fillMask = res.fillMask!;

    // THE assertion: the sub-threshold halo rows are inside the dilated
    // fillMask and thus filled back to the background — residual 0.
    expect(maskAt(fillMask, 80, 47)).toBe(255);
    expect(pxAt(res.out, 80, 47)).toEqual([BG, BG, BG, 255]);
    expect(maskAt(fillMask, 80, 60)).toBe(255);
    expect(pxAt(res.out, 80, 60)).toEqual([BG, BG, BG, 255]);
    // the core is gone and 1px beyond the dilation is untouched background:
    expect(pxAt(res.out, 80, 52)).toEqual([BG, BG, BG, 255]);
    expect(maskAt(fillMask, 80, 46)).toBe(0);
    expect(pxAt(res.out, 80, 46)).toEqual([BG, BG, BG, 255]);
    // totality: nothing outside the fill mask / the zone changed, fillMask ⊆ zone
    expect(outsideViolations(image, res.out, fillMask)).toEqual([]);
    expect(outsideViolations(image, res.out, zone)).toEqual([]);
    expect(subsetViolations(fillMask, zone)).toEqual([]);
  });

  it('aa-bounded-limitation-pin: a LOW-contrast ramp (core dev 40 > 32; 30/20/10-dev rows at 1/2/3px) — the +1px dilation covers the adjacent 30-dev row; the 20/10-dev rows beyond it SURVIVE byte-identical (deviations < inkTau are background)', async () => {
    // Honest bounded limitation, mirror of P10 A3: only the core (deviation
    // 40 > 32) is detected; the dilation reaches exactly 1 row past it (the
    // 210 row, dev 30 < 32); the 220/230 rows are 2-3px from detected ink and
    // survive — the adjudicated boundary (inkTau 32 + inkDilatePx 1), pinned
    // as current spec-expected behavior, not hidden.
    const BG = 240;
    const CORE = 200;
    const image = solidImage(160, 120, [BG, BG, BG]);
    for (let x = 65; x <= 94; x++) {
      for (const y of [50, 51, 52, 53, 54]) setPx(image, x, y, [CORE, CORE, CORE]);
      setPx(image, x, 49, [210, 210, 210]); // dev 30 < 32, 1px from the core
      setPx(image, x, 48, [220, 220, 220]); // dev 20 < 32, 2px from the core
      setPx(image, x, 47, [230, 230, 230]); // dev 10 < 32, 3px from the core
      setPx(image, x, 55, [210, 210, 210]);
      setPx(image, x, 56, [220, 220, 220]);
      setPx(image, x, 57, [230, 230, 230]);
    }
    const zone = buildBubbleZoneMask(geoOf(ellipsePoly(80, 53, 66, 48, 64)), 160, 120)!;
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: BG, g: BG, b: BG });
    expect(res.affectedPx).toBe(224); // 30x5 core + 1px dilation = 32x7, unclipped
    expect(res.inkPx).toBe(150); // the 30x5 core ONLY — the ramps are sub-threshold
    expect(res.textureGuard).toEqual({ smallBlobs: 0 });
    const fillMask = res.fillMask!;
    // core + its 1px dilation (the 210 rows) are filled back to the background
    expect(maskAt(fillMask, 80, 49)).toBe(255);
    expect(pxAt(res.out, 80, 49)).toEqual([BG, BG, BG, 255]);
    expect(maskAt(fillMask, 80, 55)).toBe(255);
    expect(pxAt(res.out, 80, 55)).toEqual([BG, BG, BG, 255]);
    expect(pxAt(res.out, 80, 52)).toEqual([BG, BG, BG, 255]); // the core is gone
    // the 220/230 rows are beyond the +1px dilation and sub-inkTau ⇒ they
    // SURVIVE byte-identical (documented current behavior):
    expect(maskAt(fillMask, 80, 48)).toBe(0);
    expect(pxAt(res.out, 80, 48)).toEqual([220, 220, 220, 255]);
    expect(maskAt(fillMask, 80, 56)).toBe(0);
    expect(pxAt(res.out, 80, 56)).toEqual([220, 220, 220, 255]);
    expect(pxAt(res.out, 80, 47)).toEqual([230, 230, 230, 255]);
    expect(pxAt(res.out, 80, 57)).toEqual([230, 230, 230, 255]);
    // and the pure background beyond the ramp is untouched:
    expect(pxAt(res.out, 80, 60)).toEqual([BG, BG, BG, 255]);
    expect(outsideViolations(image, res.out, fillMask)).toEqual([]);
    expect(outsideViolations(image, res.out, zone)).toEqual([]);
    expect(subsetViolations(fillMask, zone)).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A4 — FORBIDDEN-OP STATIC SCAN + ZERO-NETWORK IMPORT SURFACE
// ═══════════════════════════════════════════════════════════════════════════

const ENGINE_PATH = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'bubbleCleanup.ts');
const CONTRACT_PATH = join(process.cwd(), 'src', 'shared', 'cleaning', 'bubbleCleanup.ts');
const ENGINE_SRC = readFileSync(ENGINE_PATH, 'utf8');
const CONTRACT_SRC = readFileSync(CONTRACT_PATH, 'utf8');

/**
 * Strip line comments (//) and block comments, respecting string literals
 * (the engine uses only quoted string literals — no regex literals, no
 * template literals; documented limitation of the scanner). Mirrors the
 * static-scan precedent of the P10 battery.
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

describe('A4 · forbidden-op static scan — the A3-1/A3-3 bans (K10)', () => {
  it('op-ban-static-scan: the engine CODE contains no edge-blend and no featherRadius; the RAW source contains no featherRadius at all — the forbidden ops cannot be invoked', () => {
    // The ban (A3-1/A3-3): fills go through runTraditionalOp solid-fill/
    // gradient-fill ONLY. The forbidden op member names would have to appear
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

  it('op-literal-allowlist + zero-network import surface: every `op:` literal is exactly solid-fill or gradient-fill; no fetch(/http surface in either source; the import surface is frozen to the 17-specifier allowlist whose ONLY network-capable member is the sanctioned runCleaningInpaint static import', () => {
    const ops = [...ENGINE_CODE.matchAll(/\bop:\s*'([a-z-]+)'/g)].map((m) => m[1] ?? '');
    expect(ops.length).toBeGreaterThanOrEqual(4); // two core call sites + two protect-reclip sites
    const unique = [...new Set(ops)].sort();
    expect(unique, `offending op literals: ${JSON.stringify(unique)}`).toEqual(['gradient-fill', 'solid-fill']);

    // zero-network strings (code, comments stripped) on BOTH sources
    for (const [name, code] of [['engine', ENGINE_CODE], ['contract', CONTRACT_CODE]] as const) {
      expect(code.includes('fetch('), `${name}: fetch( must not appear`).toBe(false);
      expect(code.includes('http'), `${name}: http must not appear`).toBe(false);
      expect(code.includes('require('), `${name}: require( must not appear`).toBe(false);
      expect(code.includes('WebSocket'), `${name}: WebSocket must not appear`).toBe(false);
      expect(code.includes('XMLHttpRequest'), `${name}: XMLHttpRequest must not appear`).toBe(false);
    }
    expect(ENGINE_SRC.includes('fetch('), 'raw engine source must not contain fetch(').toBe(false);

    // the sanctioned network-capable import — the static runCleaningInpaint
    // line, literally (the cloud path only; the traditional path never
    // touches it, and the only other ai/ import is the pure AiError class):
    expect(ENGINE_CODE.includes("import { runCleaningInpaint } from '../ai/cleaningInpaint';")).toBe(true);

    // the frozen import-surface tripwire: ANY new import (a network module,
    // a codec, anything) changes this set and fails loudly.
    const specifiers = [...new Set([...ENGINE_CODE.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] ?? ''))].sort();
    expect(specifiers, `engine import surface drifted: ${JSON.stringify(specifiers)}`).toEqual([
      '../../../shared/cleaning/bubbleCleanup',
      '../../../shared/cleaning/geometry',
      '../../../shared/cleaning/providerSpace',
      '../../../shared/cleaning/traditional',
      '../../../shared/contracts/cleaning',
      '../../../shared/domain/types',
      '../ai/cleaningInpaint',
      '../ai/errors',
      '../editor/maskOps',
      '../security/containment',
      './cleanupStore',
      './maskEditor',
      './traditionalEngine',
      'better-sqlite3',
      'node:crypto',
      'node:fs',
      'node:path',
    ]);
    // and none of them is a network module (belt over the allowlist):
    for (const s of specifiers) {
      expect(/(^|\/)(http|https|net|tls|ws|undici|dns)(\/|$)/.test(s), `network import: ${s}`).toBe(false);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A5 — BOUNDS-TAMPER TRIPWIRE (the frozen 15-member set + version stamp chain)
// ═══════════════════════════════════════════════════════════════════════════

const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'bubble-cleanup');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'bubble-cleanup-golden.json');

interface CorpusBubbleForA5 {
  bubbleId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  bubblePolygon: number[][];
}
interface CorpusCaseForA5 {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
  bubbles: CorpusBubbleForA5[];
}
interface CorpusManifestForA5 {
  version: number;
  caseCount: number;
  bubbleCount: number;
  cases: CorpusCaseForA5[];
}
const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifestForA5;
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as {
  engineVersion: number;
  traditionalEngineVersion: number;
  corpusManifestVersion: number;
  caseCount: number;
  bubbleCount: number;
};

describe('A5 · bounds-tamper tripwire — the 15-member frozen set (K10)', () => {
  it('bounds-frozen-literal-set: BUBBLE_CLEANUP_BOUNDS equals the engineVersion-1 set literally, and the version stamp chains to the golden fixture and the corpus manifest — any legit change forces golden regeneration', () => {
    // the full frozen set — any drift here breaks the golden baselines and
    // the guard semantics (the loud tripwire):
    expect({ ...BUBBLE_CLEANUP_BOUNDS }).toEqual({
      borderGuardPx: 4,
      inkTau: 32,
      inkDilatePx: 1,
      smallBlobMaxDim: 8,
      textureBlobMinCount: 12,
      flatSpanTau: 4,
      gradientResTau: 4,
      outlierTau: 48,
      maxRejectFrac: 0.4,
      minSamples: 16,
      interiorStdTau: 10,
      interiorResidualTau: 8,
      residualTol: 8,
      gradientResidualMaxFrac: 0.005,
      maxSide: 12000,
    });
    // the 11-3/11-5 constants, by name, so a grep finds the pin:
    expect(BUBBLE_CLEANUP_BOUNDS.borderGuardPx).toBe(4);
    expect(BUBBLE_CLEANUP_BOUNDS.textureBlobMinCount).toBe(12);
    expect(BUBBLE_CLEANUP_BOUNDS.smallBlobMaxDim).toBe(8);
    expect(BUBBLE_CLEANUP_BOUNDS.inkTau).toBe(32);
    // the tripwire doctrine: the engine version stamp must equal the golden
    // fixture's stamp (the set the golden was generated under) and the
    // manifest version chain must agree — a legit bounds change bumps the
    // version and forces golden regeneration.
    expect(BUBBLE_CLEANUP_ENGINE_VERSION).toBe(1);
    expect(GOLDEN.engineVersion).toBe(BUBBLE_CLEANUP_ENGINE_VERSION);
    expect(GOLDEN.traditionalEngineVersion).toBe(TRADITIONAL_ENGINE_VERSION);
    expect(GOLDEN.corpusManifestVersion).toBe(MANIFEST.version);
    expect(GOLDEN.caseCount).toBe(MANIFEST.caseCount);
    expect(GOLDEN.caseCount).toBe(10);
    expect(GOLDEN.bubbleCount).toBe(MANIFEST.bubbleCount);
    expect(GOLDEN.bubbleCount).toBe(11);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A6 — GEOMETRY EDGE CASES (bubble-specific adversarial)
// ═══════════════════════════════════════════════════════════════════════════

/** 4-connected components of a zone — {minY, maxY, px} per component. */
function connectedComponents(zone: MaskBuffer): Array<{ minY: number; maxY: number; px: number }> {
  const seen = new Uint8Array(zone.data.length);
  const comps: Array<{ minY: number; maxY: number; px: number }> = [];
  for (let y = 0; y < zone.height; y++) {
    for (let x = 0; x < zone.width; x++) {
      const i = y * zone.width + x;
      if (zone.data[i] !== 255 || seen[i] === 1) continue;
      const stack: number[] = [i];
      let px = 0;
      let minY = y;
      let maxY = y;
      while (stack.length > 0) {
        const j = stack.pop()!;
        if (seen[j] === 1) continue;
        seen[j] = 1;
        px++;
        const jy = Math.floor(j / zone.width);
        const jx = j % zone.width;
        if (jy < minY) minY = jy;
        if (jy > maxY) maxY = jy;
        for (const d of [-1, 1, -zone.width, zone.width]) {
          const k = j + d;
          if (k < 0 || k >= zone.data.length) continue;
          if (d === -1 && jx === 0) continue;
          if (d === 1 && jx === zone.width - 1) continue;
          if (zone.data[k] === 255 && seen[k] === 0) stack.push(k);
        }
      }
      comps.push({ minY, maxY, px });
    }
  }
  return comps;
}

describe('A6 · geometry edge cases — burst spikes / tiny / figure-8 / full-canvas / floats (K10)', () => {
  it('burst-spike-and-tiny: an 8-spike burst (6px-wide spike bases, tips 120px out) erodes to a small central NON-empty blob of exactly 2020 px with every pixel within radius 29 of the hub; an 8x8 bubble erodes to a non-null mask with 0 painted px and the CORE then classifies MASK_EMPTY:zone — MASK_EMPTY stays the caller gate', async () => {
    // (i) burst-spike: hub octagon circumradius 30 (vertices at 22.5+45k),
    // spikes: base 6px wide at radius 30, tips at radius 120 — 32 vertices.
    const cx = 140;
    const cy = 140;
    const verts: number[][] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k * 45 * Math.PI) / 180;
      const aL = a - Math.atan(3 / 30);
      const aR = a + Math.atan(3 / 30);
      const hubA = a + (22.5 * Math.PI) / 180;
      // per spike: base-left at r=30, tip at r=120, base-right at r=30 (a 6px
      // base chord), then the shared hub octagon vertex at 22.5+45k — 4 verts
      // per spike, angular order ⇒ a simple polygon.
      verts.push([cx + 30 * Math.cos(aL), cy + 30 * Math.sin(aL)]);
      verts.push([cx + 120 * Math.cos(a), cy + 120 * Math.sin(a)]);
      verts.push([cx + 30 * Math.cos(aR), cy + 30 * Math.sin(aR)]);
      verts.push([cx + 30 * Math.cos(hubA), cy + 30 * Math.sin(hubA)]);
    }
    const spikePoly = verts.map(([vx, vy]) => [Math.round(vx! * 100) / 100, Math.round(vy! * 100) / 100]);
    expect(spikePoly.length).toBe(32);
    const zone = buildBubbleZoneMask(geoOf(spikePoly), 280, 280);
    expect(zone).not.toBeNull();
    // the spikes EXISTED in the raw stamp (pre-erosion) — measured from a
    // first-principles raster, then deleted by the guard:
    const raw = createMask(280, 280);
    stampPolygon(raw, spikePoly, true);
    let rawMaxR = 0;
    for (let y = 0; y < 280; y++) {
      for (let x = 0; x < 280; x++) {
        if (raw.data[y * 280 + x]! > 0) rawMaxR = Math.max(rawMaxR, Math.hypot(x - cx, y - cy));
      }
    }
    expect(rawMaxR).toBeGreaterThan(100); // the spike tips reached ~120
    // the eroded zone: NON-empty, small central blob — exact measured pin:
    const n = countMaskPixels(zone!);
    expect(n).toBe(2020);
    let maxR = 0;
    for (let y = 0; y < 280; y++) {
      for (let x = 0; x < 280; x++) {
        if (zone!.data[y * 280 + x]! > 0) maxR = Math.max(maxR, Math.hypot(x - cx, y - cy));
      }
    }
    expect(maxR).toBeLessThanOrEqual(29); // every surviving pixel is hub-only — the spike interiors were deleted
    expect(n).toBeGreaterThan(0); // NOT empty — MASK_EMPTY is the caller's call
    // determinism of the geometry itself:
    const zone2 = buildBubbleZoneMask(geoOf(spikePoly), 280, 280);
    expect(bytesEqual(zone!.data, zone2!.data)).toBe(true);

    // (ii) a tiny 8x8 bubble polygon: non-null mask, 0 painted px (the
    // 9-wide x 8-tall stamp cannot survive the 9x9 erosion window), and the
    // CORE then throws the classified caller gate:
    const tiny = buildBubbleZoneMask(geoOf([[12, 12], [20, 12], [20, 20], [12, 20]]), 40, 40);
    expect(tiny).not.toBeNull();
    expect(countMaskPixels(tiny!)).toBe(0);
    const tinyImage = solidImage(40, 40, [100, 100, 100]);
    await expect(
      runBubbleCleanupCore({ image: tinyImage, zone: tiny!, fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
    await expect(
      runBubbleCleanupCore({ image: tinyImage, zone: tiny!, fillMode: 'zone', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
  });

  it('figure-8-even-odd: a self-intersecting bowtie polygon rasterizes under even-odd semantics as-landed — exactly 378 px in TWO disjoint components (189 + 189), the crossing band emptied by the guard, deterministic, no crash', () => {
    // A(30,15) B(75,15) C(30,70) D(75,70) in order: the two diagonals cross
    // at (52.5, 42.5) — even-odd fill = two triangles touching at the crossing.
    const poly = [[30, 15], [75, 15], [30, 70], [75, 70]];
    const z1 = buildBubbleZoneMask(geoOf(poly), 110, 90)!;
    const z2 = buildBubbleZoneMask(geoOf(poly), 110, 90)!;
    expect(bytesEqual(z1.data, z2.data)).toBe(true); // deterministic
    expect(countMaskPixels(z1)).toBe(378);
    const comps = connectedComponents(z1);
    expect(comps.length).toBe(2);
    expect(comps[0]).toEqual({ minY: 19, maxY: 33, px: 189 });
    expect(comps[1]).toEqual({ minY: 51, maxY: 65, px: 189 });
    // the crossing band (rows 37..48 around y=42.5) is EMPTY — the 4px guard
    // ate the pinch where the two loops meet:
    let inBand = 0;
    for (let y = 37; y <= 48; y++) {
      for (let x = 0; x < 110; x++) if (z1.data[y * 110 + x]! > 0) inBand++;
    }
    expect(inBand).toBe(0);
  });

  it(`full-canvas-bubble-cleans + float-vertices: a polygon covering the whole page cleans through the interior-sampling design (flat-fill — the deliberate Phase-11 improvement over the P10 ring limitation); float-vertex polygons are byte-deterministic and clean too`, async () => {
    // (iv) FULL-CANVAS bubble: P10's equivalent probe honestly refused
    // needs-cloud (a whole-page zone has NO surrounding ring to sample);
    // Phase-11 samples the interior itself, so a full-canvas bubble with text
    // CLEANS — pinned as the deliberate improvement:
    const W = 160;
    const H = 140;
    const fullZone = buildBubbleZoneMask(geoOf([[0, 0], [W, 0], [W, H], [0, H]]), W, H)!;
    expect(countMaskPixels(fullZone)).toBe(W * H); // erode is border-neutral ⇒ the whole canvas
    const image = solidImage(W, H, [200, 200, 200]);
    for (let y = 50; y <= 55; y++) {
      for (let x = 60; x <= 99; x++) setPx(image, x, y, [40, 40, 40]);
    }
    const snap = new Uint8Array(image.rgba);
    const res = await runBubbleCleanupCore({ image, zone: fullZone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill'); // CLEANS — not the P10 refusal
    expect(res.fillColor).toEqual({ r: 200, g: 200, b: 200 });
    expect(res.inkPx).toBe(240); // the 40x6 text block
    expect(res.affectedPx).toBe(336); // 42x8 = text + 1px dilation, ⊆ zone
    expect(res.affectedPx).toBe(countMaskPixels(res.fillMask!));
    expect(pxAt(res.out, 80, 52)).toEqual([200, 200, 200, 255]); // the text core is GONE
    expect(maskAt(res.fillMask!, 80, 58)).toBe(0); // 2px past the dilation — untouched
    expect(pxAt(res.out, 80, 58)).toEqual([200, 200, 200, 255]);
    // 11-15 holds vacuously (the exterior is empty) — assert it anyway:
    expect(outsideViolations({ ...image, rgba: snap } as RgbaImage, res.out, fullZone)).toEqual([]);
    expect(subsetViolations(res.fillMask!, fullZone)).toEqual([]);

    // (v) float vertices (unrounded 2-decimal ellipse): no crash, byte-
    // deterministic double build, deterministic flat-fill through the core.
    const floatPoly: number[][] = [];
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * 2 * Math.PI;
      floatPoly.push([150.7 + 95.3 * Math.cos(t), 120.2 + 75.6 * Math.sin(t)]);
    }
    const fz1 = buildBubbleZoneMask(geoOf(floatPoly), 300, 260)!;
    const fz2 = buildBubbleZoneMask(geoOf(floatPoly), 300, 260)!;
    expect(bytesEqual(fz1.data, fz2.data)).toBe(true);
    expect(countMaskPixels(fz1)).toBe(20042);
    const fimg = solidImage(300, 260, [250, 250, 250]);
    for (let y = 60; y <= 71; y++) {
      for (let x = 110; x <= 189; x++) setPx(fimg, x, y, [60, 60, 60]);
    }
    const fsnap = new Uint8Array(fimg.rgba);
    const fr1 = await runBubbleCleanupCore({
      image: { width: 300, height: 260, rgba: new Uint8Array(fsnap) },
      zone: fz1,
      fillMode: 'ink',
      regionType: 'dialogue',
    });
    const fr2 = await runBubbleCleanupCore({
      image: { width: 300, height: 260, rgba: new Uint8Array(fsnap) },
      zone: fz1,
      fillMode: 'ink',
      regionType: 'dialogue',
    });
    expect(fr1.route).toBe('flat-fill');
    expect(fr1.inkPx).toBe(960); // 80x12
    expect(fr1.affectedPx).toBe(1148); // 82x14
    expect(bytesEqual(fr1.out.rgba, fr2.out.rgba)).toBe(true);
    expect(outsideViolations({ ...fimg, rgba: fsnap } as RgbaImage, fr1.out, fz1)).toEqual([]);
    expect(subsetViolations(fr1.fillMask!, fz1)).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A7 — CONCURRENCY RACE (mirror of P10 A9, bubble flavor)
// ═══════════════════════════════════════════════════════════════════════════

function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  type: string,
  bbox: BBox,
  locked: 0 | 1,
  polygon: number[][] | null,
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, type, JSON.stringify(bbox), polygon === null ? null : JSON.stringify(polygon), locked);
}

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** Shared assertions for a concurrent same-region batch (pair or triple). */
function assertConcurrentOutcomes(
  outcomes: BubbleCleanupOutcome[],
  projectDir: string,
  page: Page,
  originalSha: string,
): void {
  expect(outcomes.length).toBeGreaterThan(1);
  const jobIds = new Set<string>();
  const artifactIds = new Set<string>();
  const paths = new Set<string>();
  for (const o of outcomes) {
    // every run settles: CANDIDATE, or FAILED with a CLASSIFIED code (a loud
    // classified failure is acceptable, silent corruption is not):
    expect(['CANDIDATE', 'FAILED']).toContain(o.status);
    if (o.status === 'FAILED') expect(o.error).toMatch(/^[A-Z][A-Z_]+:/);
    jobIds.add(o.jobId);
    if (o.artifactId !== null) artifactIds.add(o.artifactId);
    if (o.candidateRelPath !== null) paths.add(o.candidateRelPath);
  }
  // the deterministic pin for this corpus region (BC-01:b1): every run is a
  // clean CANDIDATE — CANDIDATE_EXISTS is per-job-per-page (each job owns its
  // own candidates/<jobId>/ folder), so concurrent same-region runs CANNOT
  // collide; at most a classified failure could appear, never a collision.
  for (const o of outcomes) {
    expect(o.status).toBe('CANDIDATE');
    expect(o.route).toBe('flat-fill');
    expect(o.affectedPx).toBe(8876); // the golden BC-01:b1 measurement
    expect(o.error).toBeNull();
    expect(o.candidateRelPath).toBe(`assets/cleanup/candidates/${o.jobId}/${page.id}.png`);
    expect(existsSync(join(projectDir, o.candidateRelPath!))).toBe(true);
    expect(existsSync(`${join(projectDir, o.candidateRelPath!)}.tmp`)).toBe(false); // no temp litter
  }
  // separate jobs: distinct jobIds, distinct artifacts, distinct files
  expect(jobIds.size).toBe(outcomes.length);
  expect(artifactIds.size).toBe(outcomes.length);
  expect(paths.size).toBe(outcomes.length);
  // the ORIGINAL page is untouched (NFR-T5-001 under concurrency)
  expect(sha256File(page.originalPath)).toBe(originalSha);
}

describe('A7 · concurrency race — concurrent runBubbleCleanup on the same region (K10)', () => {
  it('concurrent-pair: two simultaneous runs on BC-01:b1 both settle CANDIDATE with distinct jobs/artifacts, consistent store rows, no unhandled rejection, the original untouched', async () => {
    const ctx = makeContext();
    let projDb: Database.Database | null = null;
    try {
      const meta: ProjectMeta = ctx.projects.createProject('k10-race-pair', 'editing');
      const chapter = ctx.projects.addChapter(meta.id, 'chapter-1');
      projDb = ctx.projects.openProject(meta.id).db;
      const src = join(ctx.root, 'src');
      mkdirSync(src, { recursive: true });
      const caseBc01 = MANIFEST.cases.find((c) => c.caseId === 'BC-01')!;
      const bubble = caseBc01.bubbles[0]!;
      copyFileSync(join(CORPUS_DIR, caseBc01.page), join(src, caseBc01.page));
      const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));
      const report = await importer.importFolder(chapter.id, src);
      expect(report.imported).toEqual([caseBc01.page]);
      const page = ctx.projects.listPages(projDb, chapter.id)[0]!;
      expect(page.hash).toBe(caseBc01.pageSha256);
      const originalSha = sha256File(page.originalPath);
      const regionId = `${page.id}:r1`;
      insertRegion(
        projDb,
        regionId,
        page.id,
        bubble.regionType,
        { x: bubble.bbox[0]!, y: bubble.bbox[1]!, w: bubble.bbox[2]!, h: bubble.bbox[3]! },
        0,
        bubble.bubblePolygon,
      );

      const run = (): Promise<BubbleCleanupOutcome> =>
        runBubbleCleanup(projDb!, meta.dirPath, page.id, { regionId, method: 'traditional' });

      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      let outcomes: BubbleCleanupOutcome[];
      try {
        outcomes = await Promise.all([run(), run()]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
      expect(unhandled, 'no unhandled rejection may escape the concurrent lifecycle').toEqual([]);

      assertConcurrentOutcomes(outcomes, meta.dirPath, page, originalSha);
      // store rows: both job rows CANDIDATE with null errors
      for (const o of outcomes) {
        const jobRow = getCleanupJob(projDb!, o.jobId, meta.id);
        expect(jobRow).not.toBeNull();
        expect(jobRow!.status).toBe('CANDIDATE');
        expect(jobRow!.error).toBeNull();
      }
      const artifacts = listCleanupArtifacts(projDb!, page.id, meta.id);
      const byId = new Set(artifacts.map((r) => r.id));
      for (const o of outcomes) expect(byId.has(o.artifactId!)).toBe(true);
      const candidates = artifacts.filter((r) => r.status === 'CANDIDATE');
      expect(candidates.length).toBeGreaterThanOrEqual(2);
      for (const row of candidates) {
        expect(existsSync(join(meta.dirPath, row.filePath)), `candidate file missing: ${row.filePath}`).toBe(true);
      }
    } finally {
      projDb?.close();
    }
  }, 90000);

  it('concurrent-triple: three simultaneous runs on the SAME region — same assertions, three distinct jobs, all CANDIDATE', async () => {
    const ctx = makeContext();
    let projDb: Database.Database | null = null;
    try {
      const meta: ProjectMeta = ctx.projects.createProject('k10-race-triple', 'editing');
      const chapter = ctx.projects.addChapter(meta.id, 'chapter-1');
      projDb = ctx.projects.openProject(meta.id).db;
      const src = join(ctx.root, 'src');
      mkdirSync(src, { recursive: true });
      const caseBc01 = MANIFEST.cases.find((c) => c.caseId === 'BC-01')!;
      const bubble = caseBc01.bubbles[0]!;
      copyFileSync(join(CORPUS_DIR, caseBc01.page), join(src, caseBc01.page));
      const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));
      const report = await importer.importFolder(chapter.id, src);
      expect(report.imported).toEqual([caseBc01.page]);
      const page = ctx.projects.listPages(projDb, chapter.id)[0]!;
      expect(page.hash).toBe(caseBc01.pageSha256);
      const originalSha = sha256File(page.originalPath);
      const regionId = `${page.id}:r1`;
      insertRegion(
        projDb,
        regionId,
        page.id,
        bubble.regionType,
        { x: bubble.bbox[0]!, y: bubble.bbox[1]!, w: bubble.bbox[2]!, h: bubble.bbox[3]! },
        0,
        bubble.bubblePolygon,
      );

      const run = (): Promise<BubbleCleanupOutcome> =>
        runBubbleCleanup(projDb!, meta.dirPath, page.id, { regionId, method: 'traditional' });

      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      let outcomes: BubbleCleanupOutcome[];
      try {
        outcomes = await Promise.all([run(), run(), run()]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
      expect(unhandled, 'no unhandled rejection may escape the concurrent lifecycle').toEqual([]);

      assertConcurrentOutcomes(outcomes, meta.dirPath, page, originalSha);
      for (const o of outcomes) {
        const jobRow = getCleanupJob(projDb!, o.jobId, meta.id);
        expect(jobRow).not.toBeNull();
        expect(jobRow!.status).toBe('CANDIDATE');
        expect(jobRow!.error).toBeNull();
      }
      const artifacts = listCleanupArtifacts(projDb!, page.id, meta.id);
      expect(artifacts.filter((r) => r.status === 'CANDIDATE').length).toBeGreaterThanOrEqual(3);
      for (const row of artifacts) {
        if (row.status === 'CANDIDATE') {
          expect(existsSync(join(meta.dirPath, row.filePath)), `candidate file missing: ${row.filePath}`).toBe(true);
        }
      }
    } finally {
      projDb?.close();
    }
  }, 90000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A8 — ZERO-NETWORK STRANGLER (closing assertion)
// ═══════════════════════════════════════════════════════════════════════════

describe('A8 · zero-network strangler (K10)', () => {
  it('strangler-armed-closing: after every engine call above, globalThis.fetch still throws K10-NETWORK-STRANGLE — the battery never touched the network', () => {
    expect(strangleCalls).toBe(0); // and it was never even attempted
    expect(() => globalThis.fetch('https://never.example/k10')).toThrow(/K10-NETWORK-STRANGLE/);
  });
});
