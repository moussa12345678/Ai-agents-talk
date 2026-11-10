// ═══════════════════════════════════════════════════════════════════════════
// العطلة الذهبية للمحرك التقليدي — NFR-T5-002 (STAGE 05 · PHASE 08 · G09)
//
// البنية: tests/fixtures/cleaning/traditional-golden.json تحمل 28 بصمة sha256
// فوق بايتات RGBA الخام للمخرجات (قبل أي ترميز — أمان عابر للمنصات) لعمليات
// الرياضات الخام حصراً، مولَّدة بتمريرتين متطابقتين بتّياً (scripts/gen-
// traditional-golden.mjs). هذه التشغيلة تعيد بناء الحالات نفسها بنفس البذرة
// الموثّقة (SEED=20261208 · ثوابت mulberry32 المجمدة الأربعة) عبر المحرك الحي
// وتطالب بتطابق كل بصمة، ثم تثبت الحتمية المزدوجة (بناء مستقل × تشغيلتان ⇒
// بايت-ببايت) لكل حالة خام.
//
// ⚠ ملاحظة الاستثناء الموثّقة (صدق الحتمية — مرجع §5 docs/stage-05/references/
// reference-analysis.md): عمليات مسار sharp (تصحيح اللون modulate/tint، ترميز/
// فك PNG) مستثناة من بصمات العطلة عمداً — استقرار بتّي عابر للمنصات غير
// مُدَّعى لها (إصدار/منصة SIMD في libvips)؛ تغطيتها هنا بالتشغيلة المزدوجة
// (استقرار بتّي داخل التشغيلة الواحدة — قرار 08-6 بتثبيت vips) وتأكيدات
// المدى حصراً. حارس إصدار المكتبات (tripwire === '8.18.7') يسكن اختبار
// الوحدة؛ هنا نطالب باتساق العطلة مع القيم الحية بلا أي تخطٍّ (skip-less).
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as ENGINE from '@main/services/cleaning/traditionalEngine';
import { decodeImagePng, encodeImagePng } from '@main/services/cleaning/traditionalEngine';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import type { ImagePatch, PixelPoint, RectBox, Rgb, RgbaImage } from '@shared/cleaning/traditional';
import type { MaskBuffer } from '@main/services/editor/maskOps';

// ── العطلة ──
const FIXTURE_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'traditional-golden.json');
const GOLDEN = JSON.parse(readFileSync(FIXTURE_PATH, 'utf8')) as {
  version: number;
  generatedAt: string;
  sharpVersion: string;
  vipsVersion: string;
  engineVersion: number;
  seed: number;
  lcg: number[];
  caseCount: number;
  note: string;
  cases: Array<{ caseId: string; op: string; sha256: string }>;
};

/** بذرة المولّد الموثّقة — مطابقة حرفياً لـ scripts/gen-traditional-golden.mjs. */
const SEED = 20261208;
const LCG = Object.freeze([1814248701, 2654435761, 1, 0]) as readonly [number, number, number, number];

// ── mulberry32 بثوابت المستودع الأربعة (مرآة المولّد) — حتمي بتّياً ──
function mulberry32(seed: number): () => number {
  let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
  return function next(): number {
    a = (a + LCG[0]) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── بانيات تركيبية حتمية (مرآة حرفية للمولّد — انزياح أي بايت يكسر البصمات) ──
function lcgBytes(rand: () => number, n: number, lo: number, hi: number): Uint8Array {
  const span = hi - lo + 1;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = lo + Math.floor(rand() * span);
  return out;
}
function lcgImageOpaque(rand: () => number, w: number, h: number, lo: number, hi: number): RgbaImage {
  const rgba = lcgBytes(rand, w * h * 4, lo, hi);
  for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;
  return { width: w, height: h, rgba };
}
function lcgImageAlpha(rand: () => number, w: number, h: number): RgbaImage {
  return { width: w, height: h, rgba: lcgBytes(rand, w * h * 4, 0, 255) };
}
function constantImage(w: number, h: number, r: number, g: number, b: number): RgbaImage {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = 255;
  }
  return { width: w, height: h, rgba };
}
function blockMask(w: number, h: number, bx: number, by: number, bw: number, bh: number): MaskBuffer {
  const data = new Uint8Array(w * h);
  for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) data[y * w + x] = 255;
  return { width: w, height: h, data };
}
function gradedMask(w: number, h: number, bx: number, by: number, bw: number, bh: number): MaskBuffer {
  const data = new Uint8Array(w * h);
  for (let y = by; y < by + bh; y++)
    for (let x = bx; x < bx + bw; x++) data[y * w + x] = (3 * (x - bx) + 5 * (y - by)) % 256;
  return { width: w, height: h, data };
}
function hollowMask(
  w: number, h: number, bx: number, by: number, bw: number, bh: number,
  ix: number, iy: number, iw: number, ih: number,
): MaskBuffer {
  const m = blockMask(w, h, bx, by, bw, bh);
  for (let y = iy; y < iy + ih; y++) for (let x = ix; x < ix + iw; x++) m.data[y * w + x] = 0;
  return m;
}
function holeRippleImage(
  w: number, h: number, baseR: number, baseG: number, baseB: number,
  hx: number, hy: number, hw: number, hh: number, rLow: number, rHigh: number,
): RgbaImage {
  const img = constantImage(w, h, baseR, baseG, baseB);
  for (let y = hy; y < hy + hh; y++)
    for (let x = hx; x < hx + hw; x++) img.rgba[(y * w + x) * 4] = ((x + y) % 2 === 0) ? rLow : rHigh;
  return img;
}
function holeNoiseImage(
  rand: () => number, w: number, h: number, baseR: number, baseG: number, baseB: number,
  hx: number, hy: number, hw: number, hh: number,
): RgbaImage {
  const img = constantImage(w, h, baseR, baseG, baseB);
  for (let y = hy; y < hy + hh; y++) {
    for (let x = hx; x < hx + hw; x++) {
      const i = (y * w + x) * 4;
      img.rgba[i] = Math.floor(rand() * 256);
      img.rgba[i + 1] = Math.floor(rand() * 256);
      img.rgba[i + 2] = Math.floor(rand() * 256);
    }
  }
  return img;
}

// ── شكل حالة العطلة (مرآة المولّد) ──
type GoldenCase =
  | { caseId: string; kind: 'solid-fill'; image: RgbaImage; mask: MaskBuffer; color: Rgb }
  | { caseId: string; kind: 'sampled-fill'; image: RgbaImage; mask: MaskBuffer; source: { sample: PixelPoint } | { color: Rgb } }
  | { caseId: string; kind: 'gradient-fill'; image: RgbaImage; mask: MaskBuffer; grad: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } }
  | { caseId: string; kind: 'composite'; base: RgbaImage; patch: ImagePatch; opts: { left: number; top: number; opacity: number } }
  | { caseId: string; kind: 'clone'; image: RgbaImage; params: { srcBox: RectBox; dstX: number; dstY: number } }
  | { caseId: string; kind: 'masked-blend'; base: RgbaImage; patch: ImagePatch; mask: MaskBuffer; featherRadius: number | undefined }
  | { caseId: string; kind: 'crop'; image: RgbaImage; box: RectBox }
  | { caseId: string; kind: 'patches'; image: RgbaImage; entries: Array<{ patch: ImagePatch; left: number; top: number }> }
  | { caseId: string; kind: 'edge-blend'; base: RgbaImage; patch: ImagePatch; featherRadius: number }
  | { caseId: string; kind: 'flat-image'; image: RgbaImage; mask: MaskBuffer }
  | { caseId: string; kind: 'flat-decision'; image: RgbaImage; mask: MaskBuffer };

/** بطارية الحالات T-01..T-28 — استهلاك LCG بالترتيب الحرفي (مرآة المولّد). */
function buildGoldenCases(): GoldenCase[] {
  const rand = mulberry32(SEED);
  const cases: GoldenCase[] = [];

  cases.push({ caseId: 'T-01', kind: 'solid-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 13, 29, 5, 5), color: { r: 200, g: 100, b: 50 } });
  cases.push({ caseId: 'T-02', kind: 'solid-fill', image: lcgImageOpaque(rand, 48, 48, 4, 250), mask: gradedMask(48, 48, 7, 11, 12, 16), color: { r: 190, g: 90, b: 60 } });
  const twin = blockMask(64, 64, 3, 4, 10, 10);
  for (let y = 50; y < 56; y++) for (let x = 40; x < 52; x++) twin.data[y * 64 + x] = 255;
  cases.push({ caseId: 'T-03', kind: 'solid-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: twin, color: { r: 20, g: 200, b: 240 } });

  cases.push({ caseId: 'T-04', kind: 'sampled-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 20, 20, 8, 8), source: { sample: { x: 60, y: 3 } } });
  cases.push({ caseId: 'T-05', kind: 'sampled-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 9, 40, 14, 9), source: { color: { r: 17, g: 234, b: 90 } } });

  cases.push({ caseId: 'T-06', kind: 'gradient-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 2, 2, 60, 60), grad: { from: { r: 0, g: 0, b: 0 }, to: { r: 255, g: 255, b: 255 }, a: { x: 4, y: 4 }, b: { x: 59, y: 4 } } });
  cases.push({ caseId: 'T-07', kind: 'gradient-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 10, 10, 44, 44), grad: { from: { r: 255, g: 0, b: 128 }, to: { r: 0, g: 255, b: 32 }, a: { x: 0, y: 63 }, b: { x: 63, y: 0 } } });
  cases.push({ caseId: 'T-08', kind: 'gradient-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: gradedMask(64, 64, 5, 5, 54, 54), grad: { from: { r: 10, g: 200, b: 30 }, to: { r: 240, g: 20, b: 200 }, a: { x: 30, y: 30 }, b: { x: 34, y: 30 } } });

  const base09 = lcgImageOpaque(rand, 64, 64, 4, 250);
  const patch09 = lcgImageOpaque(rand, 12, 16, 4, 250);
  cases.push({ caseId: 'T-09', kind: 'composite', base: base09, patch: patch09, opts: { left: 20, top: 30, opacity: 1 } });
  cases.push({ caseId: 'T-10', kind: 'composite', base: base09, patch: patch09, opts: { left: 20, top: 30, opacity: 0.5 } });
  const base11 = lcgImageAlpha(rand, 32, 24);
  const patch11 = lcgImageAlpha(rand, 24, 12);
  cases.push({ caseId: 'T-11', kind: 'composite', base: base11, patch: patch11, opts: { left: 4, top: 6, opacity: 0.75 } });

  cases.push({ caseId: 'T-12', kind: 'clone', image: lcgImageOpaque(rand, 64, 64, 4, 250), params: { srcBox: { x: 10, y: 10, w: 20, h: 20 }, dstX: 18, dstY: 18 } });
  cases.push({ caseId: 'T-13', kind: 'clone', image: lcgImageOpaque(rand, 64, 64, 4, 250), params: { srcBox: { x: 2, y: 50, w: 10, h: 10 }, dstX: 40, dstY: 4 } });

  const base14 = lcgImageOpaque(rand, 64, 64, 4, 250);
  const patch14 = lcgImageOpaque(rand, 64, 64, 4, 250);
  cases.push({ caseId: 'T-14', kind: 'masked-blend', base: base14, patch: patch14, mask: blockMask(64, 64, 15, 15, 20, 20), featherRadius: undefined });
  const base15 = lcgImageOpaque(rand, 64, 64, 4, 250);
  const patch15 = lcgImageOpaque(rand, 64, 64, 4, 250);
  cases.push({ caseId: 'T-15', kind: 'masked-blend', base: base15, patch: patch15, mask: gradedMask(64, 64, 9, 6, 30, 40), featherRadius: undefined });
  const base16 = lcgImageOpaque(rand, 64, 64, 4, 250);
  const patch16 = lcgImageOpaque(rand, 64, 64, 4, 250);
  cases.push({ caseId: 'T-16', kind: 'masked-blend', base: base16, patch: patch16, mask: blockMask(64, 64, 12, 12, 24, 24), featherRadius: 3 });

  cases.push({ caseId: 'T-17', kind: 'crop', image: lcgImageOpaque(rand, 64, 64, 4, 250), box: { x: 3, y: 5, w: 40, h: 50 } });
  cases.push({ caseId: 'T-18', kind: 'crop', image: lcgImageOpaque(rand, 64, 64, 4, 250), box: { x: 31, y: 31, w: 2, h: 2 } });

  const pA = lcgImageOpaque(rand, 20, 20, 4, 250);
  const pB = lcgImageOpaque(rand, 20, 20, 4, 250);
  cases.push({ caseId: 'T-19', kind: 'patches', image: lcgImageOpaque(rand, 64, 64, 4, 250), entries: [{ patch: pA, left: 5, top: 5 }, { patch: pB, left: 15, top: 15 }] });
  const p1 = lcgImageOpaque(rand, 10, 8, 4, 250);
  const p2 = lcgImageOpaque(rand, 12, 6, 4, 250);
  const p3 = lcgImageOpaque(rand, 6, 6, 4, 250);
  cases.push({ caseId: 'T-20', kind: 'patches', image: lcgImageOpaque(rand, 64, 64, 4, 250), entries: [{ patch: p1, left: 2, top: 3 }, { patch: p2, left: 40, top: 50 }, { patch: p3, left: 50, top: 10 }] });

  cases.push({ caseId: 'T-21', kind: 'edge-blend', base: lcgImageOpaque(rand, 64, 64, 4, 250), patch: lcgImageOpaque(rand, 64, 64, 4, 250), featherRadius: 4 });
  cases.push({ caseId: 'T-22', kind: 'edge-blend', base: lcgImageOpaque(rand, 64, 64, 4, 250), patch: lcgImageOpaque(rand, 64, 64, 4, 250), featherRadius: 0 });

  const hollowU = hollowMask(64, 64, 10, 10, 20, 20, 13, 13, 14, 14);
  const flatUniform = constantImage(64, 64, 210, 205, 200);
  cases.push({ caseId: 'T-23', kind: 'flat-image', image: flatUniform, mask: hollowU });
  cases.push({ caseId: 'T-24', kind: 'flat-decision', image: flatUniform, mask: hollowU });
  const tightImg = holeRippleImage(64, 64, 200, 200, 200, 13, 13, 14, 14, 204, 210);
  cases.push({ caseId: 'T-25', kind: 'flat-decision', image: tightImg, mask: hollowU });
  const noisyImg = holeNoiseImage(rand, 64, 64, 160, 170, 180, 13, 13, 14, 14);
  cases.push({ caseId: 'T-26', kind: 'flat-image', image: noisyImg, mask: hollowU });
  cases.push({ caseId: 'T-27', kind: 'flat-decision', image: noisyImg, mask: hollowU });
  cases.push({ caseId: 'T-28', kind: 'flat-image', image: tightImg, mask: hollowU });

  return cases;
}

/** قرار البوابة بصيغة قياسية (مفاتيح بترتيب ثابت، أعداد مقربة إلى 9) — مرآة المولّد. */
function round9(v: number): number {
  return Math.round(v * 1e9) / 1e9;
}
function canonicalDecision(d: ENGINE.FlatFillDecision): string {
  return JSON.stringify({
    isFlat: d.isFlat,
    fillColor: d.fillColor,
    std: round9(d.std),
    stdOfChannels: round9(d.stdOfChannels),
    adaptiveThreshold: d.adaptiveThreshold,
    branch: d.branch,
    stdR: d.stdR === undefined ? null : round9(d.stdR),
    stdG: d.stdG === undefined ? null : round9(d.stdG),
    stdB: d.stdB === undefined ? null : round9(d.stdB),
  });
}

/** تشغيل الحالة عبر أفعال المحرك الحي حرفياً — مرآة المولّد. */
function runGoldenCase(c: GoldenCase): RgbaImage | string {
  switch (c.kind) {
    case 'solid-fill': return ENGINE.applySolidFill(c.image, c.mask, c.color);
    case 'sampled-fill': return ENGINE.applySampledFill(c.image, c.mask, c.source);
    case 'gradient-fill': return ENGINE.applyGradientFill(c.image, c.mask, c.grad);
    case 'composite': return ENGINE.compositeRgba(c.base, c.patch, c.opts);
    case 'clone': return ENGINE.cloneStamp(c.image, c.params);
    case 'masked-blend': return ENGINE.maskedBlend(c.base, c.patch, c.mask, c.featherRadius);
    case 'crop': return ENGINE.cropRegion(c.image, c.box);
    case 'patches': return ENGINE.applyPatches(c.image, c.entries);
    case 'edge-blend': return ENGINE.blendEdges(c.base, c.patch, c.featherRadius);
    case 'flat-image': return ENGINE.fillFlatIfFlat(c.image, c.mask).image;
    case 'flat-decision': return canonicalDecision(ENGINE.decideFlatFill(c.image, c.mask));
  }
}

/** البصمة: sha256 فوق بايتات RGBA الخام للمخرج (أو سلسلة القرار القياسية). */
function digestOf(result: RgbaImage | string): string {
  if (typeof result === 'string') {
    return createHash('sha256').update(Buffer.from(result, 'utf8')).digest('hex');
  }
  return createHash('sha256').update(result.rgba).digest('hex');
}

/** مقارنة بتّية لمخرجين من نفس النوع. */
function outputsByteEqual(a: RgbaImage | string, b: RgbaImage | string): boolean {
  if (typeof a === 'string' || typeof b === 'string') return a === b;
  if (a.width !== b.width || a.height !== b.height) return false;
  for (let i = 0; i < a.rgba.length; i++) if (a.rgba[i] !== b.rgba[i]) return false;
  return true;
}

describe('التنظيف: عطلة المحرك التقليدي الذهبية — بصمات خام + حتمية مزدوجة (NFR-T5-002)', () => {
  it('fixture-shape-and-live-stamps: البنية والبذرة والإصدارات — تطابق حرفي مع القيم الحية بلا تخطٍّ', async () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.seed).toBe(SEED);
    expect(GOLDEN.lcg).toEqual([...LCG]);
    expect(GOLDEN.caseCount).toBe(28);
    expect(GOLDEN.generatedAt).toBe('P08 fixed-stamp (deterministic — no live clock)');
    expect(GOLDEN.cases).toHaveLength(28);
    for (const c of GOLDEN.cases) {
      expect(c.caseId, c.caseId).toMatch(/^T-\d{2}$/);
      expect(c.op, c.caseId).toBeTruthy();
      expect(c.sha256, c.caseId).toMatch(/^[0-9a-f]{64}$/);
    }
    // ملاحظة الاستثناء الموثّقة في العطلة نفسها (عقد صدق لا نصّ رخو)
    expect(GOLDEN.note).toContain('EXCLUDED from golden hashes');
    expect(GOLDEN.note).toContain('color-correction');
    // اتساق العطلة مع الإصدارات الحية (حارس القيمة الحرفية يسكن اختبار الوحدة)
    expect(GOLDEN.engineVersion).toBe(TRADITIONAL_ENGINE_VERSION);
    expect(GOLDEN.engineVersion).toBe(1);
    const sharp = (await import('sharp')).default;
    expect(GOLDEN.sharpVersion).toBe(sharp.versions.sharp);
    expect(GOLDEN.vipsVersion).toBe(sharp.versions.vips);
  }, 90000);

  it('raw-math-golden-hashes: كل حالة تُعاد حسابها عبر المحرك الحي ⇒ بصمة sha256 مطابقة للعطلة', () => {
    const cases = buildGoldenCases();
    expect(cases).toHaveLength(GOLDEN.cases.length);
    for (let i = 0; i < cases.length; i++) {
      const c = cases[i]!;
      const expected = GOLDEN.cases[i]!;
      expect(c.caseId, expected.caseId).toBe(expected.caseId);
      const digest = digestOf(runGoldenCase(c));
      expect(digest, expected.caseId + ' ' + expected.op).toBe(expected.sha256);
    }
  }, 90000);

  it('double-run-determinism-raw: بناء مستقل × تشغيلتان ⇒ مخرجات متطابقة بتّياً لكل الحالات الخام', () => {
    const first = buildGoldenCases();
    const second = buildGoldenCases();
    expect(first.length).toBe(second.length);
    for (let i = 0; i < first.length; i++) {
      const outA = runGoldenCase(first[i]!);
      const outB = runGoldenCase(second[i]!);
      expect(outputsByteEqual(outA, outB), first[i]!.caseId).toBe(true);
    }
  }, 90000);

  // ⚠ عمليات مسار sharp — مستثناة من بصمات العطلة عمداً (استقرار عابر للمنصات
  // غير مُدَّعى)؛ التغطية: تشغيلة مزدوجة + تأكيدات مدى حصراً.
  it('sharp-routed-color-correction: تشغيلة مزدوجة بتّية + مدى — مستثناة من البصمات بتصميم', async () => {
    const rand = mulberry32(770317);
    const image = lcgImageOpaque(rand, 48, 40, 4, 250);
    const mask = blockMask(48, 40, 8, 12, 20, 16);
    // (أ) بلا قناع — مرتان بتّياً
    const ccA = await ENGINE.applyColorCorrection(image, null, { brightness: 0.5, saturation: 0.8 });
    const ccB = await ENGINE.applyColorCorrection(image, null, { brightness: 0.5, saturation: 0.8 });
    expect(outputsByteEqual(ccA, ccB)).toBe(true);
    // (ب) بقناع — مرتان بتّياً
    const cmA = await ENGINE.applyColorCorrection(image, mask, { hue: 120 });
    const cmB = await ENGINE.applyColorCorrection(image, mask, { hue: 120 });
    expect(outputsByteEqual(cmA, cmB)).toBe(true);
    // (ج) مدى: الأبعاد والطول باقيان، البايتات داخل [0,255] بطبيعتها، والسطوع
    // النصف تحويل رتيب في الضوء الخطي ⇒ كل قناة RGB لا تتجاوز مدخلها، وألفا محفوظة
    expect(ccA.width).toBe(image.width);
    expect(ccA.height).toBe(image.height);
    expect(ccA.rgba.length).toBe(image.rgba.length);
    let strictlyLower = 0;
    for (let i = 0; i < image.rgba.length; i += 4) {
      for (let ch = 0; ch < 4; ch++) {
        expect(ccA.rgba[i + ch]).toBeLessThanOrEqual(255);
      }
      for (let ch = 0; ch < 3; ch++) {
        expect(ccA.rgba[i + ch]).toBeLessThanOrEqual(image.rgba[i + ch]!);
        if (ccA.rgba[i + ch]! < image.rgba[i + ch]!) strictlyLower++;
      }
      expect(ccA.rgba[i + 3]!).toBe(255); // modulate لا يمسّ الألفا
    }
    expect(strictlyLower).toBeGreaterThan(0); // الصورة كلها تغيّرت فعلاً
  }, 90000);

  it('png-codec-per-run-stability: ترميز مرتين بتّي + فك(ترميز(x)) يعيد بايتات RGBA حرفياً (PNG بلا فقد)', async () => {
    const rand = mulberry32(580211);
    const image = lcgImageOpaque(rand, 33, 21, 0, 255);
    const pngA = await encodeImagePng(image);
    const pngB = await encodeImagePng(image);
    expect(Buffer.from(pngA).equals(Buffer.from(pngB))).toBe(true); // استقرار داخل التشغيلة
    const decoded = await decodeImagePng(pngA);
    expect(decoded.width).toBe(image.width);
    expect(decoded.height).toBe(image.height);
    expect(Buffer.from(decoded.rgba).equals(Buffer.from(image.rgba))).toBe(true); // بلا فقد
  }, 90000);

  it('flat-fill-gate-semantics: فروع البوابة الثلاثة داخل البطارية — uniform=10 / tight=7 / غير مسطحة', () => {
    const cases = buildGoldenCases();
    const byId = new Map(cases.map((c) => [c.caseId, c] as const));
    // T-24: خلفية موحّدة تماماً ⇒ الفرع uniform بعتبة 10 ومسطحة بلون الوسيط
    const d24 = ENGINE.decideFlatFill((byId.get('T-24') as Extract<GoldenCase, { kind: 'flat-decision' }>).image, (byId.get('T-24') as Extract<GoldenCase, { kind: 'flat-decision' }>).mask);
    expect(d24.branch).toBe('uniform');
    expect(d24.adaptiveThreshold).toBe(10);
    expect(d24.isFlat).toBe(true);
    expect(d24.fillColor).toEqual({ r: 210, g: 205, b: 200 }); // وسيط الخلفية الموحدة
    expect(d24.stdR).toBe(0);
    // T-25: تباين بين القنوات (stdR مقابل stdG/stdB) > 1 ⇒ الفرع tight بعتبة 7
    const d25 = ENGINE.decideFlatFill((byId.get('T-25') as Extract<GoldenCase, { kind: 'flat-decision' }>).image, (byId.get('T-25') as Extract<GoldenCase, { kind: 'flat-decision' }>).mask);
    expect(d25.branch).toBe('tight');
    expect(d25.adaptiveThreshold).toBe(7);
    expect(d25.stdOfChannels).toBeGreaterThan(1);
    expect(d25.isFlat).toBe(true); // std≈2.45 < 7 — مسطحة تحت الفرع الضيّق
    // T-27: جوف ضجيجي ⇒ غير مسطحة إطلاقاً
    const d27 = ENGINE.decideFlatFill((byId.get('T-27') as Extract<GoldenCase, { kind: 'flat-decision' }>).image, (byId.get('T-27') as Extract<GoldenCase, { kind: 'flat-decision' }>).mask);
    expect(d27.isFlat).toBe(false);
    expect(d27.std).toBeGreaterThan(d27.adaptiveThreshold);
  });
});
