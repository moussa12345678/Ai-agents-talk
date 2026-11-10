// ═══════════════════════════════════════════════════════════════════════════
// G10 — THE ADVERSARIAL / FUZZ BATTERY OVER THE TRADITIONAL ENGINE
// STAGE 05 · PHASE 08 · FR-T5-008 (panel agent 10 of 10 — the attacker).
//
// Mission: try to BREAK the eight adjudicated laws of the phase:
//   L1 polarity (mask 255 = modify; outside-mask bytes frozen; PNG round-trip)
//   L2 dims (any dims mismatch ⇒ TRADITIONAL_DIMS_MISMATCH; null-mask rules)
//   L3 non-mutation of every input buffer (NFR-T5-001)
//   L4 determinism (raw ops unconditionally byte-identical)
//   L5 zero network (engine graph cannot reach services/ai/**; no fetch)
//   L6 validator first-issue-wins, closed 21-code vocabulary
//   L7 affectedPx meta + engineVersion correctness
//   L8 GPL-cleanliness of the two new source files
//
// RNG — documented seeded LCG (Numerical-Recipes constants, 32-bit):
//   s ← (1664525·s + 1013904223) mod 2³² ;  u = s / 2³²
//   main fuzz stream seed  = 0x00C0FFEE (12648430)
//   invalid-op stream seed = 0x00C0FFEE ⊕ 0x9E3779B9 (golden-ratio mix)
// Iteration counts: FUZZ_ITERS = 800 valid random dispatcher runs (plus a
// double-run every 5th ⇒ 960 dispatcher invocations), INVALID_ITERS = 360
// one-field-corrupted invalid ops, plus the targeted its below.
//
// Differential oracles: for every raw-math op the fuzz recomputes the ENTIRE
// expected output byte-for-byte from the frozen documented formulas (lerp255,
// gradient t-projection, Porter-Duff-over 08-11, feather box-kernel
// [1×(2r+1)]/[(2r+1)×1] ×2 iterations with zero extension, defensive clipping)
// and requires byte equality — a mirrored second implementation, not a re-run.
//
// Raw-call findings surfaced by this agent's probes — ALL FOUR FIXED by the
// central adjudication 08-12 (coordinator, post-G10) and pinned below at the
// CLASSIFIED-BEHAVIOR level (was: totality-only while awaiting adjudication):
//   G10-UV1 (FIXED): applySampledFill with a NaN sample coordinate now fires
//   TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample (Number.isFinite
//   pre-check) — was silently zero-filling.
//   G10-UV2 (FIXED): a MaskBuffer whose data.length ≠ width·height with
//   matching declared dims now fires TRADITIONAL_DIMS_MISMATCH:mask.data=…
//   (assertSameDims extended with the mask-bytes law) — short masks can no
//   longer partially fill nor inflate affectedPx.
//   G10-UV3 (FIXED): raw cloneStamp loops are O(clipped area) — a 1e9×1e9
//   direct-call box took ~11.8 s before; loop ranges now intersect with the
//   canvas first.
//
// G10-GOLD1 (real defect FOUND BY THIS FUZZ — FIXED by central adjudication
// 08-12): the pure contract validated `hue` as a CONTINUOUS range [-360,360]
// (isNumberInRange), but sharp's modulate() only accepts INTEGER hue — so
// `runTraditionalOp(image, null, { op: 'color-correction', hue: 0.5 })` passed
// the validator and then threw sharp's UNCLASSIFIED "Expected number for hue
// but received 0.5 of type number" — the dispatcher was not total over its own
// validated input space. FIX CHOSEN: contract tightening (isIntegerInRange for
// hue, mirroring featherRadius) + regression pin in
// cleaning-traditional-contract.test.ts. The fuzz below generates integer hue
// (the engine's actual executable domain — now also the contract's domain).
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyGradientFill,
  applyPatches,
  applySampledFill,
  applySolidFill,
  blendEdges,
  cloneStamp,
  compositeRgba,
  cropRegion,
  decideFlatFill,
  decodeImagePng,
  encodeImagePng,
  fillFlatIfFlat,
  maskedBlend,
  runTraditionalOp,
} from '@main/services/cleaning/traditionalEngine';
import {
  createMask,
  maskFromPng,
  maskToPng,
  stampEllipse,
  stampPolygon,
  stampRect,
} from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import {
  TRADITIONAL_BOUNDS,
  TRADITIONAL_ENGINE_VERSION,
  validateTraditionalOp,
} from '@shared/cleaning/traditional';
import type { ImagePatch, RgbaImage, TraditionalIssueCode, TraditionalOp } from '@shared/cleaning/traditional';

// ── documented RNG ─────────────────────────────────────────────────────────
const SEED = 0x00c0ffee;
const FUZZ_ITERS = 800;
const INVALID_ITERS = 360;

function makeLcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function randInt(rand: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rand() * (hi - lo + 1));
}
function randColor(rand: () => number): { r: number; g: number; b: number } {
  return { r: randInt(rand, 0, 255), g: randInt(rand, 0, 255), b: randInt(rand, 0, 255) };
}
function randBytes(rand: () => number, n: number): Uint8Array {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.floor(rand() * 256);
  return out;
}

// ── tiny helpers ───────────────────────────────────────────────────────────
function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function firstByteDiff(a: Uint8Array, b: Uint8Array): string {
  if (a.length !== b.length) return `length ${a.length} vs ${b.length}`;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return `byte[${i}] got ${a[i]} want ${b[i]}`;
  }
  return 'none';
}
function popcountGT0(mask: MaskBuffer): number {
  let n = 0;
  for (let i = 0; i < mask.data.length; i++) if (mask.data[i]! > 0) n++;
  return n;
}
function asOp(x: unknown): TraditionalOp {
  return x as TraditionalOp;
}
/** The closed 21-code rejection vocabulary of the pure validator. */
const ISSUE_CODES = new Set<string>([
  'OP_UNKNOWN', 'OP_MALFORMED', 'DIMS_INVALID', 'COLOR_INVALID', 'SAMPLE_ABSENT',
  'SAMPLE_OUT_OF_BOUNDS', 'GRADIENT_DEGENERATE', 'GRADIENT_POINT_OUT_OF_BOUNDS',
  'CORRECTION_ABSENT', 'CORRECTION_VALUE_INVALID', 'PATCH_DIMS_INVALID',
  'PATCH_BYTES_INVALID', 'PATCH_OUT_OF_BOUNDS', 'OPACITY_INVALID',
  'FEATHER_RADIUS_INVALID', 'BOX_INVALID', 'BOX_OUT_OF_BOUNDS', 'DST_OUT_OF_BOUNDS',
  'PATCHES_EMPTY', 'PATCH_COUNT_EXCEEDED', 'DIMS_MISMATCH',
]);

// ── synthetic inputs ───────────────────────────────────────────────────────
function synthImage(w: number, h: number, rand: () => number): RgbaImage {
  return { width: w, height: h, rgba: randBytes(rand, w * h * 4) };
}
/** Random mask built from rect/ellipse/polygon stamps plus punched holes. */
function randomMask(w: number, h: number, rand: () => number): MaskBuffer {
  const m = createMask(w, h);
  const stamps = randInt(rand, 1, 4);
  for (let s = 0; s < stamps; s++) {
    const bw = randInt(rand, 1, w);
    const bh = randInt(rand, 1, h);
    const box = { x: randInt(rand, 0, w - bw), y: randInt(rand, 0, h - bh), w: bw, h: bh };
    const shape = randInt(rand, 0, 2);
    if (shape === 0) stampRect(m, box, true);
    else if (shape === 1) stampEllipse(m, box, true);
    else {
      const k = randInt(rand, 3, 6);
      const pts: Array<[number, number]> = [];
      for (let v = 0; v < k; v++) pts.push([randInt(rand, 0, w - 1), randInt(rand, 0, h - 1)]);
      stampPolygon(m, pts, true);
    }
  }
  if (rand() < 0.35) {
    // punch a hole with direct byte writes — non-rectangular coverage shapes
    const hw = randInt(rand, 1, Math.max(1, w - 2));
    const hh = randInt(rand, 1, Math.max(1, h - 2));
    const hx = randInt(rand, 0, w - hw);
    const hy = randInt(rand, 0, h - hh);
    for (let y = hy; y < hy + hh; y++) for (let x = hx; x < hx + hw; x++) m.data[y * w + x] = 0;
  }
  return m;
}

// ── valid random op generator (guaranteed to pass the validator) ──────────
interface ValidCase {
  op: TraditionalOp;
  needsMask: boolean;
  /** true when the dispatcher must ignore the mask (independence law). */
  ignoresMask: boolean;
}
function randomValidOp(w: number, h: number, rand: () => number): ValidCase {
  switch (randInt(rand, 0, 9)) {
    case 0:
      return { op: { op: 'solid-fill', color: randColor(rand) }, needsMask: true, ignoresMask: false };
    case 1: {
      if (rand() < 0.5) {
        return {
          op: { op: 'sampled-fill', sample: { x: randInt(rand, 0, w - 1), y: randInt(rand, 0, h - 1) } },
          needsMask: true,
          ignoresMask: false,
        };
      }
      return { op: { op: 'sampled-fill', color: randColor(rand) }, needsMask: true, ignoresMask: false };
    }
    case 2: {
      let ax = 0; let ay = 0; let bx = 0; let by = 0;
      do {
        ax = randInt(rand, 0, w - 1); ay = randInt(rand, 0, h - 1);
        bx = randInt(rand, 0, w - 1); by = randInt(rand, 0, h - 1);
      } while (ax === bx && ay === by);
      return {
        op: {
          op: 'gradient-fill', from: randColor(rand), to: randColor(rand),
          a: { x: ax, y: ay }, b: { x: bx, y: by },
        },
        needsMask: true,
        ignoresMask: false,
      };
    }
    case 3: {
      const p: Record<string, unknown> = { op: 'color-correction' };
      p.brightness = 0.1 + rand() * 7.9;
      if (rand() < 0.6) p.saturation = rand() * 8;
      // integer hue — fractional hue is contract-valid but sharp-rejected (G10-GOLD1)
      if (rand() < 0.5) p.hue = randInt(rand, -360, 360);
      if (rand() < 0.4) p.tint = randColor(rand);
      return { op: p as unknown as TraditionalOp, needsMask: false, ignoresMask: false };
    }
    case 4: {
      const pw = randInt(rand, 1, w);
      const ph = randInt(rand, 1, h);
      const patch: ImagePatch = { width: pw, height: ph, rgba: randBytes(rand, pw * ph * 4) };
      const left = randInt(rand, 0, w - pw);
      const top = randInt(rand, 0, h - ph);
      const op = rand() < 0.5
        ? { op: 'alpha-composite' as const, patch, left, top }
        : { op: 'alpha-composite' as const, patch, left, top, opacity: rand() };
      return { op, needsMask: false, ignoresMask: true };
    }
    case 5: {
      const patch: ImagePatch = { width: w, height: h, rgba: randBytes(rand, w * h * 4) };
      return { op: { op: 'edge-blend', patch, featherRadius: randInt(rand, 0, 100) }, needsMask: false, ignoresMask: true };
    }
    case 6: {
      const sw = randInt(rand, 1, w);
      const sh = randInt(rand, 1, h);
      return {
        op: {
          op: 'clone-stamp',
          srcBox: { x: randInt(rand, 0, w - sw), y: randInt(rand, 0, h - sh), w: sw, h: sh },
          dstX: randInt(rand, 0, w - sw),
          dstY: randInt(rand, 0, h - sh),
        },
        needsMask: false,
        ignoresMask: true,
      };
    }
    case 7: {
      const patch: ImagePatch = { width: w, height: h, rgba: randBytes(rand, w * h * 4) };
      const feather =
        rand() < 0.4 ? undefined : rand() < 0.5 ? 0 : randInt(rand, 1, 100);
      const op = feather === undefined
        ? { op: 'masked-blend' as const, patch }
        : { op: 'masked-blend' as const, patch, featherRadius: feather };
      return { op, needsMask: true, ignoresMask: false };
    }
    case 8: {
      const bw = randInt(rand, 1, w);
      const bh = randInt(rand, 1, h);
      return {
        op: { op: 'region-crop', box: { x: randInt(rand, 0, w - bw), y: randInt(rand, 0, h - bh), w: bw, h: bh } },
        needsMask: false,
        ignoresMask: true,
      };
    }
    default: {
      const n = randInt(rand, 1, 5);
      const patches: Array<{ patch: ImagePatch; left: number; top: number }> = [];
      for (let e = 0; e < n; e++) {
        const pw = randInt(rand, 1, w);
        const ph = randInt(rand, 1, h);
        patches.push({
          patch: { width: pw, height: ph, rgba: randBytes(rand, pw * ph * 4) },
          left: randInt(rand, 0, w - pw),
          top: randInt(rand, 0, h - ph),
        });
      }
      return { op: { op: 'patch', patches }, needsMask: false, ignoresMask: true };
    }
  }
}

// ── differential oracle — the frozen formulas, re-implemented ──────────────
const FEATHER_PASSES = 2; // documented kernel: two box-blur iterations

function refLerp(dst: number, src: number, a: number): number {
  return Math.round(dst + ((src - dst) * a) / 255);
}
function refBoxAxis(src: Uint8Array, w: number, h: number, r: number, horizontal: boolean): Uint8Array {
  const out = new Uint8Array(src.length);
  const win = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) {
        if (horizontal) {
          const xx = x + k;
          if (xx >= 0 && xx < w) sum += src[y * w + xx]!;
        } else {
          const yy = y + k;
          if (yy >= 0 && yy < h) sum += src[yy * w + x]!;
        }
      }
      out[y * w + x] = Math.round(sum / win);
    }
  }
  return out;
}
function refFeather(mask: MaskBuffer, radius: number): Uint8Array {
  const r = Math.min(100, Math.max(0, Math.round(radius)));
  if (r === 0) return new Uint8Array(mask.data);
  let buf: Uint8Array = new Uint8Array(mask.data);
  for (let p = 0; p < FEATHER_PASSES; p++) {
    buf = refBoxAxis(buf, mask.width, mask.height, r, true);
    buf = refBoxAxis(buf, mask.width, mask.height, r, false);
  }
  return buf;
}
function refSolidFill(image: RgbaImage, mask: MaskBuffer, color: { r: number; g: number; b: number }): Uint8Array {
  const out = new Uint8Array(image.rgba);
  for (let i = 0; i < mask.data.length; i++) {
    const a = mask.data[i]!;
    if (a === 0) continue;
    const p = i * 4;
    out[p] = refLerp(image.rgba[p]!, color.r, a);
    out[p + 1] = refLerp(image.rgba[p + 1]!, color.g, a);
    out[p + 2] = refLerp(image.rgba[p + 2]!, color.b, a);
    out[p + 3] = refLerp(image.rgba[p + 3]!, 255, a);
  }
  return out;
}
function refBlendOverlay(base: RgbaImage, overlay: Uint8Array, alpha: Uint8Array): Uint8Array {
  const out = new Uint8Array(base.rgba);
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i]!;
    if (a === 0) continue;
    const p = i * 4;
    for (let c = 0; c < 4; c++) out[p + c] = refLerp(base.rgba[p + c]!, overlay[p + c]!, a);
  }
  return out;
}
function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}
/**
 * Recompute the expected output of a VALID op from the frozen formulas.
 * Returns null for sharp-routed color-correction (no byte oracle possible —
 * determinism/outside-mask/meta laws still apply to it).
 */
function oracleFor(op: TraditionalOp, image: RgbaImage, mask: MaskBuffer | null): Uint8Array | null {
  const w = image.width;
  const h = image.height;
  switch (op.op) {
    case 'solid-fill':
      return refSolidFill(image, mask as MaskBuffer, op.color);
    case 'sampled-fill': {
      if (op.sample !== undefined) {
        const sx = Math.round(op.sample.x);
        const sy = Math.round(op.sample.y);
        const p = (sy * w + sx) * 4;
        return refSolidFill(image, mask as MaskBuffer, { r: image.rgba[p]!, g: image.rgba[p + 1]!, b: image.rgba[p + 2]! });
      }
      return refSolidFill(image, mask as MaskBuffer, op.color!);
    }
    case 'gradient-fill': {
      const out = new Uint8Array(image.rgba);
      const ax = Math.round(op.a.x); const ay = Math.round(op.a.y);
      const abx = Math.round(op.b.x) - ax; const aby = Math.round(op.b.y) - ay;
      const ab2 = abx * abx + aby * aby;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const a = (mask as MaskBuffer).data[i]!;
          if (a === 0) continue;
          const t = ab2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * abx + (y - ay) * aby) / ab2));
          const p = i * 4;
          const cr = Math.round(op.from.r + (op.to.r - op.from.r) * t);
          const cg = Math.round(op.from.g + (op.to.g - op.from.g) * t);
          const cb = Math.round(op.from.b + (op.to.b - op.from.b) * t);
          out[p] = refLerp(image.rgba[p]!, cr, a);
          out[p + 1] = refLerp(image.rgba[p + 1]!, cg, a);
          out[p + 2] = refLerp(image.rgba[p + 2]!, cb, a);
          out[p + 3] = refLerp(image.rgba[p + 3]!, 255, a);
        }
      }
      return out;
    }
    case 'alpha-composite': {
      const opacity = Math.min(1, Math.max(0, op.opacity ?? 1));
      const out = new Uint8Array(image.rgba);
      const yEnd = Math.min(h, op.top + op.patch.height);
      const xEnd = Math.min(w, op.left + op.patch.width);
      for (let y = Math.max(0, op.top); y < yEnd; y++) {
        for (let x = Math.max(0, op.left); x < xEnd; x++) {
          const dst = (y * w + x) * 4;
          const src = ((y - op.top) * op.patch.width + (x - op.left)) * 4;
          const sa = clamp255(Math.round(op.patch.rgba[src + 3]! * opacity));
          const inv = 255 - sa;
          const outA = clamp255(sa + Math.round((image.rgba[dst + 3]! * inv) / 255));
          out[dst + 3] = outA;
          if (outA === 0) {
            out[dst] = 0; out[dst + 1] = 0; out[dst + 2] = 0;
            continue;
          }
          for (let c = 0; c < 3; c++) {
            const srcC = op.patch.rgba[src + c]!;
            const dstC = image.rgba[dst + c]!;
            const dstA = image.rgba[dst + 3]!;
            const dstTerm = Math.round((dstC * dstA * inv) / 255);
            out[dst + c] = clamp255(Math.round((srcC * sa + dstTerm) / outA));
          }
        }
      }
      return out;
    }
    case 'edge-blend': {
      const m: MaskBuffer = { width: w, height: h, data: new Uint8Array(w * h) };
      const pw = Math.min(op.patch.width, w);
      const ph = Math.min(op.patch.height, h);
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) m.data[y * w + x] = 255;
      const alpha = refFeather(m, op.featherRadius);
      const out = new Uint8Array(image.rgba);
      for (let y = 0; y < ph; y++) {
        for (let x = 0; x < pw; x++) {
          const i = y * w + x;
          const a = alpha[i]!;
          if (a === 0) continue;
          const p = i * 4;
          const q = (y * op.patch.width + x) * 4;
          for (let c = 0; c < 4; c++) out[p + c] = refLerp(image.rgba[p + c]!, op.patch.rgba[q + c]!, a);
        }
      }
      return out;
    }
    case 'clone-stamp': {
      const out = new Uint8Array(image.rgba);
      for (let j = 0; j < op.srcBox.h; j++) {
        const sy = op.srcBox.y + j;
        const dy = op.dstY + j;
        if (sy < 0 || sy >= h || dy < 0 || dy >= h) continue;
        for (let i = 0; i < op.srcBox.w; i++) {
          const sx = op.srcBox.x + i;
          const dx = op.dstX + i;
          if (sx < 0 || sx >= w || dx < 0 || dx >= w) continue;
          const dst = (dy * w + dx) * 4;
          const src = (sy * w + sx) * 4;
          for (let c = 0; c < 4; c++) out[dst + c] = image.rgba[src + c]!;
        }
      }
      return out;
    }
    case 'masked-blend': {
      const m = mask as MaskBuffer;
      const alpha = op.featherRadius !== undefined && op.featherRadius > 0
        ? refFeather(m, op.featherRadius)
        : m.data;
      return refBlendOverlay(image, op.patch.rgba, alpha);
    }
    case 'region-crop': {
      const x0 = Math.max(0, Math.floor(op.box.x));
      const y0 = Math.max(0, Math.floor(op.box.y));
      const x1 = Math.min(w, Math.ceil(op.box.x + op.box.w));
      const y1 = Math.min(h, Math.ceil(op.box.y + op.box.h));
      const cw = Math.max(0, x1 - x0);
      const ch = Math.max(0, y1 - y0);
      const out = new Uint8Array(cw * ch * 4);
      for (let y = 0; y < ch; y++) {
        const s = ((y0 + y) * w + x0) * 4;
        out.set(image.rgba.subarray(s, s + cw * 4), y * cw * 4);
      }
      return out;
    }
    case 'patch': {
      const out = new Uint8Array(image.rgba);
      for (const { patch, left, top } of op.patches) {
        const xEnd = Math.min(w, left + patch.width);
        const yEnd = Math.min(h, top + patch.height);
        for (let y = Math.max(0, top); y < yEnd; y++) {
          for (let x = Math.max(0, left); x < xEnd; x++) {
            const dst = (y * w + x) * 4;
            const src = ((y - top) * patch.width + (x - left)) * 4;
            for (let c = 0; c < 4; c++) out[dst + c] = patch.rgba[src + c]!;
          }
        }
      }
      return out;
    }
    default:
      return null; // color-correction — sharp internals, no byte oracle
  }
}

function expectedAffectedPx(op: TraditionalOp, mask: MaskBuffer | null, w: number, h: number): number {
  switch (op.op) {
    case 'solid-fill': case 'sampled-fill': case 'gradient-fill': case 'masked-blend':
      return popcountGT0(mask as MaskBuffer);
    case 'color-correction':
      return mask !== null ? popcountGT0(mask) : w * h;
    case 'alpha-composite': case 'edge-blend':
      return op.patch.width * op.patch.height;
    case 'clone-stamp':
      return op.srcBox.w * op.srcBox.h;
    case 'region-crop':
      return op.box.w * op.box.h;
    case 'patch': {
      let n = 0;
      for (const e of op.patches) n += e.patch.width * e.patch.height;
      return n;
    }
  }
}
function expectedDims(op: TraditionalOp, w: number, h: number): { w: number; h: number } {
  if (op.op === 'region-crop') return { w: op.box.w, h: op.box.h };
  return { w, h };
}
function opBuffers(op: TraditionalOp): Array<{ label: string; buf: Uint8Array }> {
  switch (op.op) {
    case 'alpha-composite': case 'edge-blend': case 'masked-blend':
      return [{ label: `${op.op}.patch.rgba`, buf: op.patch.rgba }];
    case 'patch':
      return op.patches.map((e, i) => ({ label: `patches[${i}].patch.rgba`, buf: e.patch.rgba }));
    default:
      return [];
  }
}

// ── network strangle (L5) — active for the ENTIRE file ─────────────────────
let fetchStrangleCalls = 0;
beforeAll(() => {
  vi.stubGlobal('fetch', (..._args: unknown[]) => {
    fetchStrangleCalls++;
    throw new Error('G10-NETWORK-STRANGLE: the traditional engine must never touch the network');
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

describe('cleaning-traditional-adversarial (G10 · FR-T5-008)', () => {
  it('FUZZ-PROPERTY: 800 seeded valid-op runs — L1/L2/L3/L4/L7 all hold byte-for-byte', async () => {
    const rand = makeLcg(SEED);
    const violations: string[] = [];
    const record = (msg: string) => {
      if (violations.length < 30) violations.push(msg);
    };
    for (let iter = 1; iter <= FUZZ_ITERS; iter++) {
      const w = randInt(rand, 8, 40);
      const h = randInt(rand, 8, 40);
      const image = synthImage(w, h, rand);
      const vcase = randomValidOp(w, h, rand);
      const mask: MaskBuffer | null = vcase.needsMask || rand() < 0.45 ? randomMask(w, h, rand) : null;

      // L3 snapshots — image, mask, and every patch buffer inside the op
      const imgSnap = new Uint8Array(image.rgba);
      const maskSnap = mask !== null ? new Uint8Array(mask.data) : null;
      const bufSnaps = opBuffers(vcase.op).map((b) => ({ label: b.label, snap: new Uint8Array(b.buf) }));

      let result: Awaited<ReturnType<typeof runTraditionalOp>>;
      try {
        result = await runTraditionalOp(image, mask, vcase.op);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        record(`iter ${iter} [${vcase.op.op}]: VALID op threw: ${msg}`);
        if (!/^TRADITIONAL_(OP_INVALID|DIMS_MISMATCH)/.test(msg)) {
          record(`iter ${iter} [${vcase.op.op}]: throw is UNCLASSIFIED`);
        }
        continue;
      }

      // L3 — non-mutation of every input buffer
      if (!bytesEqual(imgSnap, image.rgba)) record(`iter ${iter} [${vcase.op.op}]: image.rgba MUTATED`);
      if (maskSnap !== null && mask !== null && !bytesEqual(maskSnap, mask.data)) {
        record(`iter ${iter} [${vcase.op.op}]: mask.data MUTATED`);
      }
      for (const b of opBuffers(vcase.op)) {
        const snap = bufSnaps.find((s) => s.label === b.label);
        if (snap && !bytesEqual(snap.snap, b.buf)) record(`iter ${iter} [${vcase.op.op}]: ${b.label} MUTATED`);
      }

      // L7 — meta law
      const wantPx = expectedAffectedPx(vcase.op, mask, w, h);
      if (result.meta.op !== vcase.op.op) record(`iter ${iter}: meta.op ${result.meta.op}`);
      if (result.meta.affectedPx !== wantPx) {
        record(`iter ${iter} [${vcase.op.op}]: affectedPx ${result.meta.affectedPx} want ${wantPx}`);
      }
      if (result.meta.engineVersion !== TRADITIONAL_ENGINE_VERSION) {
        record(`iter ${iter}: engineVersion ${result.meta.engineVersion}`);
      }

      // dims sanity (c)
      const dims = expectedDims(vcase.op, w, h);
      if (result.image.width !== dims.w || result.image.height !== dims.h) {
        record(`iter ${iter} [${vcase.op.op}]: dims ${result.image.width}x${result.image.height} want ${dims.w}x${dims.h}`);
      }
      if (result.image.rgba.length !== result.image.width * result.image.height * 4) {
        record(`iter ${iter} [${vcase.op.op}]: rgba length ${result.image.rgba.length}`);
      }

      // L1 — outside-mask byte identity + full differential oracle
      const oracle = oracleFor(vcase.op, image, mask);
      if (vcase.op.op === 'color-correction') {
        if (mask !== null) {
          for (let i = 0; i < mask.data.length; i++) {
            if (mask.data[i] !== 0) continue;
            for (let c = 0; c < 4; c++) {
              if (result.image.rgba[i * 4 + c] !== imgSnap[i * 4 + c]) {
                record(`iter ${iter} [color-correction]: outside-mask byte changed at px ${i} ch ${c}`);
                break;
              }
            }
          }
        }
      } else if (oracle !== null) {
        if (!bytesEqual(oracle, result.image.rgba)) {
          record(`iter ${iter} [${vcase.op.op}]: ORACLE mismatch — ${firstByteDiff(result.image.rgba, oracle)}`);
        }
      }

      // L4 — double-run byte identity (every 5th case) incl. meta
      if (iter % 5 === 0) {
        const second = await runTraditionalOp(image, mask, vcase.op);
        if (!bytesEqual(second.image.rgba, result.image.rgba)) {
          record(`iter ${iter} [${vcase.op.op}]: double-run NOT byte-identical`);
        }
        if (second.meta.affectedPx !== result.meta.affectedPx) {
          record(`iter ${iter} [${vcase.op.op}]: double-run affectedPx differs`);
        }
      }

      // L2-independence — mask-ignoring ops must not see the mask at all
      if (vcase.ignoresMask && mask !== null && iter % 11 === 0) {
        const nomask = await runTraditionalOp(image, null, vcase.op);
        if (!bytesEqual(nomask.image.rgba, result.image.rgba)) {
          record(`iter ${iter} [${vcase.op.op}]: output differs with mask vs null mask (mask must be ignored)`);
        }
      }

      // L1 — maskToPng → maskFromPng round-trip preserves bytes (every 4th)
      if (mask !== null && iter % 4 === 0) {
        const png = await maskToPng(mask);
        const back = await maskFromPng(png);
        if (back.width !== mask.width || back.height !== mask.height) {
          record(`iter ${iter}: mask PNG round-trip dims ${back.width}x${back.height}`);
        }
        if (!bytesEqual(back.data, maskSnap!)) {
          record(`iter ${iter}: mask PNG round-trip bytes differ`);
        }
      }
    }
    expect(violations, violations.join('\n')).toEqual([]);
  }, 180000);

  it('INVALID-FUZZ: 360 one-field corruptions — every rejection classified, 21-code union, no TypeError/RangeError leak', async () => {
    const rand = makeLcg(SEED ^ 0x9e3779b9);
    const w = 24;
    const h = 18;
    const image = synthImage(w, h, rand);
    const mask = randomMask(w, h, rand);
    const violations: string[] = [];
    const record = (msg: string) => {
      if (violations.length < 30) violations.push(msg);
    };
    const fullPatch = (len: number): ImagePatch => ({ width: w, height: h, rgba: randBytes(rand, len) });
    const smallPatch = (): ImagePatch => {
      const pw = 3; const ph = 2;
      return { width: pw, height: ph, rgba: randBytes(rand, pw * ph * 4) };
    };
    const badColor = (): { r: number; g: number; b: number } => {
      const v = [256, -1, 1.5, NaN][randInt(rand, 0, 3)]!;
      return { r: v, g: 0, b: 0 };
    };

    for (let iter = 1; iter <= INVALID_ITERS; iter++) {
      const tag = randInt(rand, 0, 10);
      let label = '';
      let op: unknown;
      if (tag === 0) {
        const kind = randInt(rand, 0, 2);
        label = `solid-fill color kind${kind}`;
        op = kind === 0 ? { op: 'solid-fill', color: badColor() }
          : kind === 1 ? { op: 'solid-fill' }
            : { op: 'solid-fill', color: 42 };
      } else if (tag === 1) {
        const kind = randInt(rand, 0, 5);
        label = `sampled-fill kind${kind}`;
        const badSampleVals = [{ x: w, y: 0 }, { x: -1, y: 0 }, { x: 1.5, y: 0 }, { x: NaN, y: 0 }];
        op = kind === 0 ? { op: 'sampled-fill', sample: badSampleVals[randInt(rand, 0, 3)] }
          : kind === 1 ? { op: 'sampled-fill', sample: { x: 1, y: 1 }, color: { r: 1, g: 2, b: 3 } }
            : kind === 2 ? { op: 'sampled-fill' }
              : kind === 3 ? { op: 'sampled-fill', color: badColor() }
                : kind === 4 ? { op: 'sampled-fill', sample: { x: 1 } }
                  : { op: 'sampled-fill', color: 'blue' };
      } else if (tag === 2) {
        const kind = randInt(rand, 0, 5);
        label = `gradient-fill kind${kind}`;
        const good = randColor(rand);
        op = kind === 0 ? { op: 'gradient-fill', from: badColor(), to: good, a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }
          : kind === 1 ? { op: 'gradient-fill', from: good, to: badColor(), a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }
            : kind === 2 ? { op: 'gradient-fill', from: good, to: { ...good }, a: { x: 3, y: 3 }, b: { x: 3, y: 3 } }
              : kind === 3 ? { op: 'gradient-fill', from: good, to: good, a: { x: w, y: 0 }, b: { x: 1, y: 1 } }
                : kind === 4 ? { op: 'gradient-fill', from: good, to: good, a: { x: 0, y: 0 }, b: { x: -1, y: 0 } }
                  : { op: 'gradient-fill', from: good, to: good, b: { x: 1, y: 1 } };
      } else if (tag === 3) {
        const kind = randInt(rand, 0, 4);
        label = `color-correction kind${kind}`;
        op = kind === 0 ? { op: 'color-correction' }
          : kind === 1 ? { op: 'color-correction', brightness: [8.01, 0.09, NaN][randInt(rand, 0, 2)] }
            : kind === 2 ? { op: 'color-correction', brightness: 1, saturation: -0.01 }
              : kind === 3 ? { op: 'color-correction', brightness: 1, hue: [360.5, -360.5][randInt(rand, 0, 1)] }
                : { op: 'color-correction', brightness: 1, tint: badColor() };
      } else if (tag === 4) {
        const kind = randInt(rand, 0, 6);
        label = `alpha-composite kind${kind}`;
        const patch = smallPatch();
        op = kind === 0 ? { op: 'alpha-composite', patch: { width: 3, height: 2, rgba: randBytes(rand, 3 * 2 * 4 + (rand() < 0.5 ? 1 : -1)) }, left: 0, top: 0 }
          : kind === 1 ? { op: 'alpha-composite', patch: { width: 3, height: 2, rgba: new Array<number>(24).fill(255) }, left: 0, top: 0 }
            : kind === 2 ? { op: 'alpha-composite', patch, left: w - 3 + 1, top: 0 }
              : kind === 3 ? { op: 'alpha-composite', patch, left: 0, top: h - 2 + 1 }
                : kind === 4 ? { op: 'alpha-composite', patch, left: 0, top: 0, opacity: [1.01, -0.01, NaN][randInt(rand, 0, 2)] }
                  : kind === 5 ? { op: 'alpha-composite', patch, top: 0 }
                    : { op: 'alpha-composite', patch: { width: 0, height: 2, rgba: randBytes(rand, 8) }, left: 0, top: 0 };
      } else if (tag === 5) {
        const kind = randInt(rand, 0, 3);
        label = `edge-blend kind${kind}`;
        op = kind === 0 ? { op: 'edge-blend', patch: fullPatch(w * h * 4), featherRadius: [101, -1, 1.5, NaN][randInt(rand, 0, 3)] }
          : kind === 1 ? { op: 'edge-blend', patch: fullPatch(w * h * 4) }
            : kind === 2 ? { op: 'edge-blend', patch: { width: w - 1, height: h, rgba: randBytes(rand, (w - 1) * h * 4) }, featherRadius: 5 }
              : { op: 'edge-blend', patch: { width: w, height: h, rgba: randBytes(rand, w * h * 4 + 1) }, featherRadius: 5 };
      } else if (tag === 6) {
        const kind = randInt(rand, 0, 5);
        label = `clone-stamp kind${kind}`;
        const sw = 4; const sh = 3;
        op = kind === 0 ? { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: w + 1, h: 1 }, dstX: 0, dstY: 0 }
          : kind === 1 ? { op: 'clone-stamp', srcBox: { x: -1, y: 0, w: 2, h: 2 }, dstX: 0, dstY: 0 }
            : kind === 2 ? { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 0, h: 2 }, dstX: 0, dstY: 0 }
              : kind === 3 ? { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: sw, h: sh }, dstX: w - sw + 1, dstY: 0 }
                : kind === 4 ? { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: sw, h: sh }, dstX: 0, dstY: -1 }
                  : { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: sw, h: sh }, dstX: 0 };
      } else if (tag === 7) {
        const kind = randInt(rand, 0, 2);
        label = `masked-blend kind${kind}`;
        op = kind === 0 ? { op: 'masked-blend', patch: { width: w - 2, height: h, rgba: randBytes(rand, (w - 2) * h * 4) } }
          : kind === 1 ? { op: 'masked-blend', patch: { width: w, height: h, rgba: randBytes(rand, w * h * 4 + 1) } }
            : { op: 'masked-blend', patch: fullPatch(w * h * 4), featherRadius: 101 };
      } else if (tag === 8) {
        const kind = randInt(rand, 0, 3);
        label = `region-crop kind${kind}`;
        op = kind === 0 ? { op: 'region-crop', box: { x: 0, y: 0, w: w + 1, h: 1 } }
          : kind === 1 ? { op: 'region-crop', box: { x: -1, y: 0, w: 2, h: 2 } }
            : kind === 2 ? { op: 'region-crop', box: { x: 0, y: 0, w: 2, h: 0 } }
              : { op: 'region-crop' };
      } else if (tag === 9) {
        const kind = randInt(rand, 0, 4);
        label = `patch kind${kind}`;
        const goodEntry = { patch: { width: 2, height: 2, rgba: randBytes(rand, 16) }, left: 0, top: 0 };
        op = kind === 0 ? { op: 'patch', patches: [] }
          : kind === 1 ? { op: 'patch', patches: new Array(65).fill(goodEntry) }
            : kind === 2 ? { op: 'patch', patches: [{ ...goodEntry, left: w - 2 + 1 }] }
              : kind === 3 ? { op: 'patch', patches: [{ patch: { width: 2, height: 2, rgba: randBytes(rand, 17) }, left: 0, top: 0 }] }
                : { op: 'patch', patches: { length: 1 } };
      } else {
        const kind = randInt(rand, 0, 2);
        label = `op-tag kind${kind}`;
        op = kind === 0 ? { op: 'solid-fillz', color: { r: 1, g: 2, b: 3 } }
          : kind === 1 ? { op: 42 }
            : { color: { r: 1, g: 2, b: 3 } };
      }

      let err: unknown = null;
      let threw = true;
      try {
        await runTraditionalOp(image, mask, asOp(op));
        threw = false;
      } catch (e) {
        err = e;
      }
      if (!threw) {
        record(`iter ${iter} [${label}]: did NOT throw`);
        continue;
      }
      if (!(err instanceof Error)) {
        record(`iter ${iter} [${label}]: threw non-Error ${typeof err}`);
        continue;
      }
      if (err.name !== 'Error') {
        record(`iter ${iter} [${label}]: leaked ${err.name} — ${err.message}`);
        continue;
      }
      const m = /^TRADITIONAL_OP_INVALID:([A-Z_]+)@(.+)$/.exec(err.message);
      if (m === null) {
        record(`iter ${iter} [${label}]: UNCLASSIFIED message: ${err.message}`);
        continue;
      }
      if (!ISSUE_CODES.has(m[1]!)) {
        record(`iter ${iter} [${label}]: code ${m[1]} outside the 21-code union`);
      }
    }
    expect(violations, violations.join('\n')).toEqual([]);
  }, 60000);

  it('L6 first-issue-wins: multi-defect ops resolve to the exact documented first issue', async () => {
    const dims = { width: 24, height: 18 };
    const good = { r: 10, g: 20, b: 30 };
    const cases: Array<{ label: string; op: unknown; dims?: { width: number; height: number }; code: TraditionalIssueCode; field: string }> = [
      { label: 'dims beats op-tag', op: { op: 'nonsense' }, dims: { width: 0, height: 5 }, code: 'DIMS_INVALID', field: 'dims' },
      { label: 'dims beats everything', op: { no: 'tag' }, dims: { width: 3, height: -1 }, code: 'DIMS_INVALID', field: 'dims' },
      { label: 'unknown tag with valid dims', op: { op: 'solid-fillz' }, code: 'OP_UNKNOWN', field: 'op' },
      { label: 'non-string tag', op: { op: 42 }, code: 'OP_UNKNOWN', field: 'op' },
      // gradient-fill: containers → colors → degeneracy → containment (a then b)
      { label: 'gradient: a-container beats from-color', op: { op: 'gradient-fill', from: { r: 256, g: 0, b: 0 }, to: good, a: 7, b: { x: 1, y: 1 } }, code: 'OP_MALFORMED', field: 'a' },
      { label: 'gradient: from-color beats degeneracy+oob', op: { op: 'gradient-fill', from: { r: 256, g: 0, b: 0 }, to: good, a: { x: 3, y: 3 }, b: { x: 3, y: 3 } }, code: 'COLOR_INVALID', field: 'from' },
      { label: 'gradient: degeneracy beats b-containment', op: { op: 'gradient-fill', from: good, to: good, a: { x: 3, y: 3 }, b: { x: 3, y: 3 } }, code: 'GRADIENT_DEGENERATE', field: 'b' },
      { label: 'gradient: a-containment beats b-containment', op: { op: 'gradient-fill', from: good, to: good, a: { x: 24, y: 0 }, b: { x: -1, y: 0 } }, code: 'GRADIENT_POINT_OUT_OF_BOUNDS', field: 'a' },
      // alpha-composite: left-presence → top-presence → patch → opacity → containment
      { label: 'composite: left-presence beats top-presence', op: { op: 'alpha-composite', patch: { width: 1, height: 1, rgba: new Uint8Array(4) } }, code: 'OP_MALFORMED', field: 'left' },
      { label: 'composite: top-presence beats patch-bytes', op: { op: 'alpha-composite', patch: { width: 1, height: 1, rgba: new Uint8Array(3) }, left: 0 }, code: 'OP_MALFORMED', field: 'top' },
      { label: 'composite: patch-bytes beats opacity', op: { op: 'alpha-composite', patch: { width: 1, height: 1, rgba: new Uint8Array(3) }, left: 0, top: 0, opacity: 2 }, code: 'PATCH_BYTES_INVALID', field: 'patch.rgba' },
      { label: 'composite: opacity beats containment', op: { op: 'alpha-composite', patch: { width: 1, height: 1, rgba: new Uint8Array(4) }, left: 24, top: 0, opacity: 2 }, code: 'OPACITY_INVALID', field: 'opacity' },
      { label: 'composite: left-containment beats top-containment', op: { op: 'alpha-composite', patch: { width: 1, height: 1, rgba: new Uint8Array(4) }, left: 24, top: 18 }, code: 'PATCH_OUT_OF_BOUNDS', field: 'left' },
      // clone-stamp: srcBox-container → dstX-presence → dstY-presence → box-validity → containment → dst ranges
      { label: 'clone: dstY-presence beats box-invalid', op: { op: 'clone-stamp', srcBox: { x: -1, y: 0, w: 2, h: 2 }, dstX: 0 }, code: 'OP_MALFORMED', field: 'dstY' },
      { label: 'clone: box-invalid beats dst-oob', op: { op: 'clone-stamp', srcBox: { x: -1, y: 0, w: 2, h: 2 }, dstX: 99, dstY: 99 }, code: 'BOX_INVALID', field: 'srcBox' },
      { label: 'clone: box-oob beats dst-oob', op: { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 25, h: 1 }, dstX: 99, dstY: 0 }, code: 'BOX_OUT_OF_BOUNDS', field: 'srcBox' },
      { label: 'clone: dstX-range beats dstY-range', op: { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 2, h: 2 }, dstX: 99, dstY: 99 }, code: 'DST_OUT_OF_BOUNDS', field: 'dstX' },
      // patch: array → empty → count → per-entry
      { label: 'patch-op: count beats entry defect', op: { op: 'patch', patches: new Array(65).fill({ patch: { width: 1, height: 1, rgba: new Uint8Array(4) }, left: 99, top: 0 }) }, code: 'PATCH_COUNT_EXCEEDED', field: 'patches' },
      { label: 'patch-op: empty beats everything', op: { op: 'patch', patches: [] }, code: 'PATCHES_EMPTY', field: 'patches' },
      { label: 'patch-op: entry-container first', op: { op: 'patch', patches: [42] }, code: 'OP_MALFORMED', field: 'patches[0]' },
      // sampled-fill: exactly-one rule beats leaf validity
      { label: 'sampled: both-present beats sample-oob', op: { op: 'sampled-fill', sample: { x: 99, y: 0 }, color: good }, code: 'SAMPLE_ABSENT', field: 'sample' },
      { label: 'sampled: neither-present', op: { op: 'sampled-fill' }, code: 'SAMPLE_ABSENT', field: 'sample' },
      // color-correction: absent → brightness → saturation → hue → tint
      { label: 'correction: brightness beats saturation', op: { op: 'color-correction', brightness: NaN, saturation: 9 }, code: 'CORRECTION_VALUE_INVALID', field: 'brightness' },
      { label: 'correction: saturation beats hue', op: { op: 'color-correction', saturation: -1, hue: 999 }, code: 'CORRECTION_VALUE_INVALID', field: 'saturation' },
      { label: 'correction: hue beats tint', op: { op: 'color-correction', hue: 999, tint: { r: 999, g: 0, b: 0 } }, code: 'CORRECTION_VALUE_INVALID', field: 'hue' },
      // edge-blend: required feather beats patch dims; masked-blend: patch beats feather range
      { label: 'edge: feather-presence beats patch-dims', op: { op: 'edge-blend', patch: { width: 2, height: 2, rgba: new Uint8Array(16) } }, code: 'OP_MALFORMED', field: 'featherRadius' },
      { label: 'masked-blend: patch-dims beats feather-range', op: { op: 'masked-blend', patch: { width: 2, height: 2, rgba: new Uint8Array(16) }, featherRadius: 5 }, code: 'PATCH_DIMS_INVALID', field: 'patch' },
      { label: 'edge: feather-range with good patch', op: { op: 'edge-blend', patch: { width: 24, height: 18, rgba: new Uint8Array(24 * 18 * 4) }, featherRadius: 999 }, code: 'FEATHER_RADIUS_INVALID', field: 'featherRadius' },
    ];
    for (const c of cases) {
      const issue = validateTraditionalOp(asOp(c.op), c.dims ?? dims);
      expect(issue, `${c.label}: expected ${c.code}@${c.field}, got ${JSON.stringify(issue)}`).toEqual({
        code: c.code,
        field: c.field,
      });
    }
    // the same classification must surface through the dispatcher verbatim
    const image: RgbaImage = { width: 24, height: 18, rgba: new Uint8Array(24 * 18 * 4) };
    const dispatcherPins: Array<{ op: unknown; message: string }> = [
      { op: { op: 'gradient-fill', from: { r: 256, g: 0, b: 0 }, to: good, a: { x: 3, y: 3 }, b: { x: 3, y: 3 } }, message: 'TRADITIONAL_OP_INVALID:COLOR_INVALID@from' },
      { op: { op: 'patch', patches: new Array(65).fill({ patch: { width: 1, height: 1, rgba: new Uint8Array(4) }, left: 0, top: 0 }) }, message: 'TRADITIONAL_OP_INVALID:PATCH_COUNT_EXCEEDED@patches' },
      { op: { op: 'clone-stamp', srcBox: { x: -1, y: 0, w: 2, h: 2 }, dstX: 0 }, message: 'TRADITIONAL_OP_INVALID:OP_MALFORMED@dstY' },
    ];
    for (const p of dispatcherPins) {
      await expect(runTraditionalOp(image, null, asOp(p.op))).rejects.toThrow(p.message);
    }
  });

  it('L2 dims law: mismatched mask rejected for ALL ten tags (even unmasked); null-mask rules; image-bytes law beats the validator', async () => {
    const w = 16;
    const h = 12;
    const image: RgbaImage = { width: w, height: h, rgba: new Uint8Array(w * h * 4).fill(120) };
    const full = new Uint8Array(w * h * 4).fill(9);
    const ops: TraditionalOp[] = [
      { op: 'solid-fill', color: { r: 1, g: 2, b: 3 } },
      { op: 'sampled-fill', sample: { x: 1, y: 1 } },
      { op: 'gradient-fill', from: { r: 0, g: 0, b: 0 }, to: { r: 255, g: 255, b: 255 }, a: { x: 0, y: 0 }, b: { x: 15, y: 11 } },
      { op: 'color-correction', brightness: 1.5 },
      { op: 'alpha-composite', patch: { width: 2, height: 2, rgba: new Uint8Array(16) }, left: 0, top: 0 },
      { op: 'edge-blend', patch: { width: w, height: h, rgba: full }, featherRadius: 4 },
      { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 3, h: 3 }, dstX: 1, dstY: 1 },
      { op: 'masked-blend', patch: { width: w, height: h, rgba: full } },
      { op: 'region-crop', box: { x: 1, y: 1, w: 5, h: 5 } },
      { op: 'patch', patches: [{ patch: { width: 1, height: 1, rgba: new Uint8Array(4) }, left: 2, top: 2 }] },
    ];
    // any non-null mask with wrong dims ⇒ classified rejection, for every tag
    for (const op of ops) {
      for (const bad of [{ width: w + 1, height: h }, { width: w, height: h + 1 }]) {
        const mask: MaskBuffer = { width: bad.width, height: bad.height, data: new Uint8Array(bad.width * bad.height) };
        await expect(runTraditionalOp(image, mask, op), `op ${op.op} + mask ${bad.width}x${bad.height}`).rejects.toThrow(
          /^TRADITIONAL_DIMS_MISMATCH:mask=/,
        );
      }
    }
    // masked ops reject a null mask with the classified OP_MALFORMED@mask
    const maskedTags = ['solid-fill', 'sampled-fill', 'gradient-fill', 'masked-blend'];
    for (const op of ops) {
      if (!maskedTags.includes(op.op)) continue;
      await expect(runTraditionalOp(image, null, op), `masked op ${op.op} + null mask`).rejects.toThrow(
        'TRADITIONAL_OP_INVALID:OP_MALFORMED@mask',
      );
    }
    // unmasked ops accept a null mask and still produce sane dims
    for (const op of ops) {
      if (maskedTags.includes(op.op)) continue;
      const r = await runTraditionalOp(image, null, op);
      expect(r.image.rgba.length, `op ${op.op}`).toBe(r.image.width * r.image.height * 4);
    }
    // image bytes length law — and it fires BEFORE the validator (gate order)
    const lying: RgbaImage = { width: 4, height: 4, rgba: new Uint8Array(15) };
    await expect(runTraditionalOp(lying, null, ops[0]!)).rejects.toThrow(/^TRADITIONAL_DIMS_MISMATCH:image\.rgba=15,expected=64$/);
    await expect(
      runTraditionalOp(lying, null, asOp({ op: 'solid-fill', color: { r: 999, g: 0, b: 0 } })),
      'bytes law must beat the validator even when the op is also invalid',
    ).rejects.toThrow(/^TRADITIONAL_DIMS_MISMATCH:image\.rgba=/);
  });

  it('DIRECT-CALL BYPASS: raw exported functions fire classified guards on malformed mask/image/patch input', () => {
    const w = 12;
    const h = 9;
    const image: RgbaImage = { width: w, height: h, rgba: new Uint8Array(w * h * 4).fill(77) };
    const mask: MaskBuffer = { width: w, height: h, data: new Uint8Array(w * h) };
    mask.data[5] = 255;
    const wrongDims: MaskBuffer = { width: 3, height: 3, data: new Uint8Array(9) };
    const lyingImage: RgbaImage = { width: w, height: h, rgba: new Uint8Array(11) };
    const full = new Uint8Array(w * h * 4).fill(5);
    const color = { r: 9, g: 8, b: 7 };
    const guards: Array<{ label: string; fn: () => unknown; match: RegExp }> = [
      { label: 'applySolidFill mask dims', fn: () => applySolidFill(image, wrongDims, color), match: /^TRADITIONAL_DIMS_MISMATCH:mask=3x3,image=12x9$/ },
      { label: 'applySolidFill image bytes lie', fn: () => applySolidFill(lyingImage, mask, color), match: /^TRADITIONAL_DIMS_MISMATCH:image\.rgba=11,expected=432$/ },
      { label: 'applyGradientFill mask dims', fn: () => applyGradientFill(image, wrongDims, { from: color, to: color, a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }), match: /^TRADITIONAL_DIMS_MISMATCH:mask=/ },
      { label: 'applyGradientFill image bytes lie', fn: () => applyGradientFill(lyingImage, mask, { from: color, to: color, a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }), match: /^TRADITIONAL_DIMS_MISMATCH:image\.rgba=/ },
      { label: 'applySampledFill OOB sample', fn: () => applySampledFill(image, mask, { sample: { x: w, y: 0 } }), match: /^TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample$/ },
      { label: 'applySampledFill negative sample', fn: () => applySampledFill(image, mask, { sample: { x: 0, y: -1 } }), match: /^TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample$/ },
      { label: 'maskedBlend patch dims', fn: () => maskedBlend(image, { width: 3, height: 3, rgba: new Uint8Array(36) }, mask), match: /^TRADITIONAL_DIMS_MISMATCH:patch=3x3,image=12x9$/ },
      { label: 'maskedBlend mask dims', fn: () => maskedBlend(image, { width: w, height: h, rgba: full }, wrongDims), match: /^TRADITIONAL_DIMS_MISMATCH:mask=/ },
      { label: 'maskedBlend patch bytes lie', fn: () => maskedBlend(image, { width: w, height: h, rgba: new Uint8Array(9) }, mask), match: /^TRADITIONAL_DIMS_MISMATCH:patch\.rgba=9,expected=432$/ },
      { label: 'compositeRgba patch bytes lie', fn: () => compositeRgba(image, { width: 2, height: 2, rgba: new Uint8Array(17) }, { left: 0, top: 0, opacity: 1 }), match: /^TRADITIONAL_DIMS_MISMATCH:patch\.rgba=17,expected=16$/ },
      { label: 'compositeRgba base bytes lie', fn: () => compositeRgba(lyingImage, { width: 2, height: 2, rgba: new Uint8Array(16) }, { left: 0, top: 0, opacity: 1 }), match: /^TRADITIONAL_DIMS_MISMATCH:base\.rgba=11,expected=432$/ },
      { label: 'applyPatches patch bytes lie', fn: () => applyPatches(image, [{ patch: { width: 2, height: 2, rgba: new Uint8Array(15) }, left: 0, top: 0 }]), match: /^TRADITIONAL_DIMS_MISMATCH:patch\.rgba=15,expected=16$/ },
      { label: 'blendEdges patch bytes lie', fn: () => blendEdges(image, { width: w, height: h, rgba: new Uint8Array(9) }, 3), match: /^TRADITIONAL_DIMS_MISMATCH:patch\.rgba=9,expected=432$/ },
      { label: 'blendEdges base bytes lie', fn: () => blendEdges(lyingImage, { width: w, height: h, rgba: full }, 3), match: /^TRADITIONAL_DIMS_MISMATCH:base\.rgba=/ },
    ];
    for (const g of guards) {
      let err: unknown = null;
      try {
        g.fn();
      } catch (e) {
        err = e;
      }
      expect(err, `${g.label}: expected a classified throw`).toBeInstanceOf(Error);
      const e = err as Error;
      expect(e.name, `${g.label}: must be a plain Error, not ${e.name}`).toBe('Error');
      expect(e.message, `${g.label}: message not classified`).toMatch(g.match);
    }
  });

  it('DIRECT-CALL BYPASS: cloneStamp partial-outside + cropRegion negative/huge boxes stay total (no crash, dims ≥ 0, exact clipped bytes)', () => {
    const w = 10;
    const h = 8;
    const image: RgbaImage = { width: w, height: h, rgba: new Uint8Array(w * h * 4) };
    for (let i = 0; i < image.rgba.length; i++) image.rgba[i] = (i * 7) % 256;
    const snap = new Uint8Array(image.rgba);

    // cloneStamp with the src box hanging off the right/bottom and dst at (-2,-2):
    // documented defensive clipping — copy only where BOTH src and dst are in bounds.
    const out = cloneStamp(image, { srcBox: { x: 6, y: 5, w: 5, h: 5 }, dstX: -2, dstY: -2 });
    expect(out.width).toBe(w);
    expect(out.height).toBe(h);
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 5; i++) {
        const sx = 6 + i; const sy = 5 + j; const dx = -2 + i; const dy = -2 + j;
        const dst = (dy * w + dx) * 4;
        const src = (sy * w + sx) * 4;
        const bothInside = sx >= 0 && sx < w && sy >= 0 && sy < h && dx >= 0 && dx < w && dy >= 0 && dy < h;
        for (let c = 0; c < 4; c++) {
          const want = bothInside ? image.rgba[src + c]! : snap[dst + c]!;
          expect(out.rgba[dst + c]!, `cloneStamp clipped byte j=${j} i=${i} c=${c}`).toBe(want);
        }
      }
    }
    expect(bytesEqual(snap, image.rgba)).toBe(true); // L3 even on the bypass path

    // cropRegion: negative origin + huge extent clamps to the full canvas
    const full = cropRegion(image, { x: -5, y: -5, w: 1000, h: 1000 });
    expect(full.width).toBe(w);
    expect(full.height).toBe(h);
    expect(bytesEqual(full.rgba, snap)).toBe(true);

    // cropRegion: fully outside ⇒ 0×0 with an empty buffer (dims ≥ 0 law)
    const empty1 = cropRegion(image, { x: -10, y: -10, w: 5, h: 5 });
    expect(empty1.width).toBe(0);
    expect(empty1.height).toBe(0);
    expect(empty1.rgba.length).toBe(0);
    const empty2 = cropRegion(image, { x: 1e9, y: 1e9, w: 1e9, h: 1e9 });
    expect(empty2.width).toBe(0);
    expect(empty2.height).toBe(0);
    expect(empty2.rgba.length).toBe(0);

    // cropRegion: fractional box uses the documented floor/ceil clipping
    const frac = cropRegion(image, { x: 1.2, y: 1.7, w: 3.6, h: 2.3 });
    expect(frac.width).toBe(4); // x0=1, x1=ceil(4.8)=5
    expect(frac.height).toBe(3); // y0=1, y1=ceil(4.0)... floor/ceil of the sum
    for (let y = 0; y < frac.height; y++) {
      for (let x = 0; x < frac.width; x++) {
        const p = (y * frac.width + x) * 4;
        const q = ((1 + y) * w + (1 + x)) * 4;
        expect(frac.rgba[p]!, `frac crop byte y=${y} x=${x}`).toBe(snap[q]!);
      }
    }

    // G10-UV1 — FIXED by central adjudication 08-12: a NaN sample coordinate now
    // fires the classified guard (Number.isFinite pre-check) instead of silently
    // zero-filling. The totality/no-mutation law still holds around the throw.
    expect(() => applySampledFill(image, maskOf(w, h), { sample: { x: NaN, y: 2 } })).toThrowError(
      /TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample/,
    );
    expect(bytesEqual(snap, image.rgba)).toBe(true);
    expect(() => applySampledFill(image, maskOf(w, h), { sample: { x: 2, y: Infinity } })).toThrowError(
      /TRADITIONAL_OP_INVALID:SAMPLE_OUT_OF_BOUNDS@sample/,
    );
    expect(bytesEqual(snap, image.rgba)).toBe(true);

    // G10-UV2 — FIXED by central adjudication 08-12: a mask whose declared dims
    // match but whose byte length lies now fires the classified mask-bytes law
    // (assertSameDims extended) — short masks can no longer partially fill nor
    // inflate affectedPx; long masks are rejected identically.
    const lyingMask: MaskBuffer = { width: w, height: h, data: new Uint8Array(20).fill(255) };
    const lyingSnap = new Uint8Array(lyingMask.data);
    expect(() => applySolidFill(image, lyingMask, { r: 3, g: 4, b: 5 })).toThrowError(
      new RegExp(`TRADITIONAL_DIMS_MISMATCH:mask\\.data=20,expected=${w * h}`),
    );
    expect(bytesEqual(snap, image.rgba)).toBe(true);
    expect(bytesEqual(lyingSnap, lyingMask.data)).toBe(true);
    const longMask: MaskBuffer = { width: w, height: h, data: new Uint8Array(w * h + 7).fill(255) };
    expect(() => applySolidFill(image, longMask, { r: 3, g: 4, b: 5 })).toThrowError(
      new RegExp(`TRADITIONAL_DIMS_MISMATCH:mask\\.data=${w * h + 7},expected=${w * h}`),
    );
    expect(bytesEqual(snap, image.rgba)).toBe(true);
  });

  it('L4 determinism attack: gradient double-runs, key-order-swapped params, distinct buffer instances, interleaved foreign ops', () => {
    const w = 20;
    const h = 15;
    const rand = makeLcg(SEED + 7);
    const image = synthImage(w, h, rand);
    const mask = randomMask(w, h, rand);
    const params = {
      from: { r: 250, g: 10, b: 90 },
      to: { r: 5, g: 200, b: 30 },
      a: { x: 2, y: 3 },
      b: { x: 18, y: 12 },
    };
    // same values, keys constructed in the opposite order, distinct instances
    const swappedKeys = {
      b: { y: 12, x: 18 },
      a: { y: 3, x: 2 },
      to: { b: 30, g: 200, r: 5 },
      from: { b: 90, g: 10, r: 250 },
    };
    const run1 = applyGradientFill(image, mask, params);
    const run2 = applyGradientFill(image, mask, swappedKeys);
    expect(bytesEqual(run1.rgba, run2.rgba)).toBe(true);

    // structurally-equal but DISTINCT buffer instances (no identity/cache tricks)
    const image2: RgbaImage = { width: w, height: h, rgba: new Uint8Array(image.rgba) };
    const mask2: MaskBuffer = { width: w, height: h, data: new Uint8Array(mask.data) };
    const run3 = applyGradientFill(image2, mask2, params);
    expect(bytesEqual(run1.rgba, run3.rgba)).toBe(true);

    // interleave foreign ops between two identical runs — no hidden state may leak
    const foreign = applySolidFill(image, mask, { r: 1, g: 250, b: 60 });
    void foreign;
    const run4 = applyGradientFill(image, mask, params);
    expect(bytesEqual(run1.rgba, run4.rgba)).toBe(true);

    // raw double-run byte identity for the other cheap raw ops as well
    const full = new Uint8Array(w * h * 4);
    for (let i = 0; i < full.length; i++) full[i] = (i * 13) % 256;
    const patch: ImagePatch = { width: w, height: h, rgba: full };
    expect(bytesEqual(maskedBlend(image, patch, mask, 0).rgba, maskedBlend(image, patch, mask, 0).rgba)).toBe(true);
    expect(bytesEqual(applyPatches(image, [{ patch, left: 0, top: 0 }]).rgba, applyPatches(image, [{ patch, left: 0, top: 0 }]).rgba)).toBe(true);
    expect(
      bytesEqual(cloneStamp(image, { srcBox: { x: 1, y: 1, w: 6, h: 6 }, dstX: 9, dstY: 8 }).rgba,
        cloneStamp(image, { srcBox: { x: 1, y: 1, w: 6, h: 6 }, dstX: 9, dstY: 8 }).rgba),
    ).toBe(true);
  });

  it('L4 feather boundary values 0/1/100: byte-stable, radius clamping on direct calls, radius 0 ≡ no feather', () => {
    const w = 18;
    const h = 14;
    const rand = makeLcg(SEED + 11);
    const image = synthImage(w, h, rand);
    const mask = randomMask(w, h, rand);
    const patch: ImagePatch = { width: w, height: h, rgba: randBytes(rand, w * h * 4) };
    for (const r of [0, 1, 100]) {
      const a1 = maskedBlend(image, patch, mask, r);
      const a2 = maskedBlend(image, patch, mask, r);
      expect(bytesEqual(a1.rgba, a2.rgba), `maskedBlend r=${r} double-run`).toBe(true);
      const b1 = blendEdges(image, patch, r);
      const b2 = blendEdges(image, patch, r);
      expect(bytesEqual(b1.rgba, b2.rgba), `blendEdges r=${r} double-run`).toBe(true);
    }
    // radius 0 and absent feather are byte-identical (r=0 ⇒ literal copy path)
    expect(bytesEqual(maskedBlend(image, patch, mask, 0).rgba, maskedBlend(image, patch, mask).rgba)).toBe(true);
    // direct-call radius clamping: 250 clamps to 100; -7 clamps to 0 (≡ no feather)
    expect(bytesEqual(maskedBlend(image, patch, mask, 250).rgba, maskedBlend(image, patch, mask, 100).rgba)).toBe(true);
    expect(bytesEqual(maskedBlend(image, patch, mask, -7).rgba, maskedBlend(image, patch, mask).rgba)).toBe(true);
    // boundary constants are the frozen contract values
    expect(TRADITIONAL_BOUNDS.featherRadius).toEqual([0, 100]);
  });

  it('L4 sharp-routed ops: per-run byte stability for color-correction and PNG codec round-trips', async () => {
    const w = 16;
    const h = 12;
    const rand = makeLcg(SEED + 13);
    const image = synthImage(w, h, rand);
    const mask = randomMask(w, h, rand);
    const combos: Array<{ brightness?: number; saturation?: number; hue?: number; tint?: { r: number; g: number; b: number } }> = [
      { brightness: 1.4 },
      { saturation: 0.6, hue: 90 },
      { tint: { r: 230, g: 20, b: 20 } },
      { brightness: 0.5, saturation: 1.7, hue: -45, tint: { r: 10, g: 200, b: 120 } },
    ];
    for (const params of combos) {
      const a = await runTraditionalOp(image, mask, { op: 'color-correction', ...params });
      const b = await runTraditionalOp(image, mask, { op: 'color-correction', ...params });
      expect(bytesEqual(a.image.rgba, b.image.rgba), `color-correction ${JSON.stringify(params)}`).toBe(true);
      // L1/L3 hold on the sharp path too
      const snap = new Uint8Array(image.rgba);
      for (let i = 0; i < mask.data.length; i++) {
        if (mask.data[i] !== 0) continue;
        for (let c = 0; c < 4; c++) {
          expect(a.image.rgba[i * 4 + c], `outside-mask byte px=${i} ch=${c}`).toBe(snap[i * 4 + c]!);
        }
      }
    }
    // PNG codec: encode→decode round-trip preserves bytes and dims; encode is per-run stable
    const png1 = await encodeImagePng(image);
    const png2 = await encodeImagePng(image);
    expect(bytesEqual(png1, png2)).toBe(true);
    const back = await decodeImagePng(png1);
    expect(back.width).toBe(w);
    expect(back.height).toBe(h);
    expect(bytesEqual(back.rgba, image.rgba)).toBe(true);
  });

  it('L1 polarity edge: intermediate mask alphas {0,1,137,254,255} — outside-mask bytes frozen, PNG round-trip preserves every byte value, frozen feather kernel verified end-to-end', async () => {
    const w = 9;
    const h = 9;
    const vals = [0, 1, 137, 254, 255];
    const image = synthImage(w, h, makeLcg(SEED + 17));
    const snap = new Uint8Array(image.rgba);
    const mask: MaskBuffer = { width: w, height: h, data: new Uint8Array(w * h) };
    for (let i = 0; i < w * h; i++) mask.data[i] = vals[(i + Math.floor(i / w)) % vals.length]!;

    // every masked op leaves alpha-0 pixels byte-identical
    const fill = await runTraditionalOp(image, mask, { op: 'solid-fill', color: { r: 200, g: 10, b: 10 } });
    const grad = await runTraditionalOp(image, mask, {
      op: 'gradient-fill', from: { r: 0, g: 0, b: 0 }, to: { r: 255, g: 255, b: 255 },
      a: { x: 0, y: 0 }, b: { x: 8, y: 8 },
    });
    const sampled = await runTraditionalOp(image, mask, { op: 'sampled-fill', color: { r: 90, g: 90, b: 90 } });
    const blended = await runTraditionalOp(image, mask, { op: 'masked-blend', patch: { width: w, height: h, rgba: randBytes(makeLcg(SEED + 19), w * h * 4) } });
    const corrected = await runTraditionalOp(image, mask, { op: 'color-correction', brightness: 1.8, saturation: 0.4 });
    for (const r of [fill, grad, sampled, blended, corrected]) {
      for (let i = 0; i < mask.data.length; i++) {
        if (mask.data[i] !== 0) continue;
        for (let c = 0; c < 4; c++) {
          expect(r.image.rgba[i * 4 + c], `outside-mask byte px=${i} ch=${c}`).toBe(snap[i * 4 + c]!);
        }
      }
    }
    expect(bytesEqual(snap, image.rgba)).toBe(true);

    // PNG round-trip must preserve EVERY byte value incl. the intermediate ones
    const png = await maskToPng(mask);
    const back = await maskFromPng(png);
    expect(back.width).toBe(w);
    expect(back.height).toBe(h);
    expect(bytesEqual(back.data, mask.data)).toBe(true);
    const seen = new Set<number>(Array.from(back.data));
    for (const v of vals) expect(seen.has(v), `round-trip lost alpha value ${v}`).toBe(true);

    // frozen feather kernel end-to-end: maskedBlend(r=1) must equal the documented
    // box-blur (two iterations, separable, zero extension) followed by lerp blending
    const patch: ImagePatch = { width: w, height: h, rgba: randBytes(makeLcg(SEED + 23), w * h * 4) };
    const got = maskedBlend(image, patch, mask, 1);
    const alpha = refFeather(mask, 1);
    const want = refBlendOverlay(image, patch.rgba, alpha);
    expect(bytesEqual(got.rgba, want)).toBe(true);
  });

  it('flat-fill gate edge: full-canvas 255 mask ⇒ coverage 0, std=Infinity, isFlat=false, fillColor stays null (no NaN leak)', () => {
    const w = 20;
    const h = 20;
    const image: RgbaImage = { width: w, height: h, rgba: new Uint8Array(w * h * 4).fill(128) };
    const fullMask: MaskBuffer = { width: w, height: h, data: new Uint8Array(w * h).fill(255) };
    const snap = new Uint8Array(image.rgba);
    const decision = decideFlatFill(image, fullMask);
    expect(decision.isFlat).toBe(false);
    expect(decision.std).toBe(Infinity);
    expect(decision.stdOfChannels).toBe(Infinity);
    expect(decision.adaptiveThreshold).toBe(7);
    expect(decision.branch).toBe('tight');
    expect(decision.fillColor).toBeNull(); // no NaN can leak into a null fillColor
    expect(Number.isNaN(decision.std)).toBe(false);
    const res = fillFlatIfFlat(image, fullMask);
    expect(res.filled).toBe(false);
    expect(bytesEqual(res.image.rgba, snap)).toBe(true);
    expect(res.image.rgba).not.toBe(image.rgba); // copy-on-write: fresh buffer even when unchanged
    expect(bytesEqual(snap, image.rgba)).toBe(true);

    // near-full mask with <16 background samples inside the bbox ⇒ same early-reject shape
    const nearFull: MaskBuffer = { width: w, height: h, data: new Uint8Array(w * h).fill(255) };
    nearFull.data[0] = 0; nearFull.data[1] = 0; nearFull.data[2] = 0;
    const d2 = decideFlatFill(image, nearFull);
    expect(d2.isFlat).toBe(false);
    expect(d2.std).toBe(Infinity);
    expect(d2.fillColor).toBeNull();
  });

  it('L7 meta law: affectedPx = popcount for masked ops, area sums for paste ops; engineVersion === TRADITIONAL_ENGINE_VERSION === 1', async () => {
    const w = 12;
    const h = 10;
    const image = synthImage(w, h, makeLcg(SEED + 29));
    const mask = createMask(w, h);
    stampRect(mask, { x: 1, y: 1, w: 4, h: 5 }, true); // 20
    stampRect(mask, { x: 8, y: 6, w: 3, h: 3 }, true); // +9 (disjoint)
    const pop = popcountGT0(mask);
    expect(pop).toBe(29);
    const full = new Uint8Array(w * h * 4);
    for (let i = 0; i < full.length; i++) full[i] = (i * 11) % 256;

    const masked: TraditionalOp[] = [
      { op: 'solid-fill', color: { r: 1, g: 2, b: 3 } },
      { op: 'sampled-fill', sample: { x: 0, y: 0 } },
      { op: 'gradient-fill', from: { r: 0, g: 0, b: 0 }, to: { r: 9, g: 9, b: 9 }, a: { x: 0, y: 0 }, b: { x: 11, y: 9 } },
      { op: 'masked-blend', patch: { width: w, height: h, rgba: full } },
    ];
    for (const op of masked) {
      const r = await runTraditionalOp(image, mask, op);
      expect(r.meta.affectedPx, `masked op ${op.op}`).toBe(pop);
    }
    const correctedMasked = await runTraditionalOp(image, mask, { op: 'color-correction', brightness: 1.2 });
    expect(correctedMasked.meta.affectedPx).toBe(pop);
    const correctedBare = await runTraditionalOp(image, null, { op: 'color-correction', brightness: 1.2 });
    expect(correctedBare.meta.affectedPx).toBe(w * h);

    const area: Array<{ op: TraditionalOp; want: number }> = [
      { op: { op: 'alpha-composite', patch: { width: 3, height: 4, rgba: new Uint8Array(48) }, left: 2, top: 2 }, want: 12 },
      { op: { op: 'edge-blend', patch: { width: w, height: h, rgba: full }, featherRadius: 3 }, want: w * h },
      { op: { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 5, h: 4 }, dstX: 7, dstY: 6 }, want: 20 },
      { op: { op: 'region-crop', box: { x: 3, y: 3, w: 6, h: 5 } }, want: 30 },
      {
        op: {
          op: 'patch',
          patches: [
            { patch: { width: 2, height: 3, rgba: new Uint8Array(24) }, left: 0, top: 0 },
            { patch: { width: 4, height: 2, rgba: new Uint8Array(32) }, left: 8, top: 8 },
          ],
        },
        want: 6 + 8,
      },
    ];
    for (const { op, want } of area) {
      const r = await runTraditionalOp(image, null, op);
      expect(r.meta.affectedPx, `area op ${op.op}`).toBe(want);
    }
    // engineVersion is the shared contract constant and is exactly 1
    expect(TRADITIONAL_ENGINE_VERSION).toBe(1);
    for (const { op } of area) {
      const r = await runTraditionalOp(image, null, op);
      expect(r.meta.engineVersion, `op ${op.op}`).toBe(TRADITIONAL_ENGINE_VERSION);
    }
  });

  it('L8 GPL-clean sweep: the two new source files cite the clean-room reference analysis, never BT source paths', () => {
    const here = fileURLToPath(new URL('.', import.meta.url));
    const engineSrc = readFileSync(join(here, '../../src/main/services/cleaning/traditionalEngine.ts'), 'utf8');
    const contractSrc = readFileSync(join(here, '../../src/shared/cleaning/traditional.ts'), 'utf8');
    for (const [name, src] of [['traditionalEngine.ts', engineSrc], ['traditional.ts', contractSrc]] as const) {
      expect(src.includes('ballons'), `${name}: ballons reference`).toBe(false);
      expect(/ballonstranslator/i.test(src), `${name}: BallonsTranslator reference`).toBe(false);
      expect(src.includes('pre-layer-3'), `${name}: pre-layer-3 path reference`).toBe(false);
    }
    // the adopted constants are documented as clean-room facts from the P04 reference analysis
    expect(engineSrc.includes('reference-analysis'), 'engine must cite the reference-analysis doc').toBe(true);
  });

  it('secrets/placeholder sweep: the phase files carry no key material and no unfinished-work markers', () => {
    const here = fileURLToPath(new URL('.', import.meta.url));
    const phaseFiles = [
      'src/shared/cleaning/traditional.ts',
      'src/main/services/cleaning/traditionalEngine.ts',
      'src/main/services/editor/maskOps.ts',
      'tests/integration/cleaning-traditional-engine.test.ts',
      'tests/integration/cleaning-traditional-golden.test.ts',
      'tests/unit/cleaning-traditional-contract.test.ts',
      'tests/unit/cleaning-traditional-offline.test.ts',
      'scripts/gen-traditional-golden.mjs',
    ];
    const markers = ['sk-', 'TODO', 'XXX', 'FIXME', '【'];
    for (const rel of phaseFiles) {
      const src = readFileSync(join(here, '../..', rel), 'utf8');
      for (const marker of markers) {
        expect(src.includes(marker), `${rel} contains marker "${marker}"`).toBe(false);
      }
    }
  });

  it('L5 zero network: engine graph has no services/ai or http import; the strangled fetch was never called during this battery', () => {
    const here = fileURLToPath(new URL('.', import.meta.url));
    const graphFiles = [
      'src/main/services/cleaning/traditionalEngine.ts',
      'src/shared/cleaning/traditional.ts',
      'src/main/services/editor/maskOps.ts', // the only main-process import of the engine
    ];
    for (const rel of graphFiles) {
      const src = readFileSync(join(here, '../..', rel), 'utf8');
      expect(src.includes('services/ai'), `${rel}: engine graph reaches services/ai`).toBe(false);
      expect(src.includes('node:http'), `${rel}: http import`).toBe(false);
      expect(src.includes('node:https'), `${rel}: https import`).toBe(false);
      expect(src.includes('fetch'), `${rel}: fetch reference`).toBe(false);
    }
    // runs after the fuzz its above — every dispatcher call in this file executed
    // with globalThis.fetch replaced by a loud throwing trap.
    expect(fetchStrangleCalls, 'the engine attempted a network call').toBe(0);
  });
});

/** tiny local mask builder (avoids depending on stamp semantics for totality probes) */
function maskOf(w: number, h: number): MaskBuffer {
  const m = createMask(w, h);
  for (let i = 0; i < m.data.length; i += 3) m.data[i] = 255;
  return m;
}
