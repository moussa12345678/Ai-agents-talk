// ═══════════════════════════════════════════════════════════════════════════
// قوانين بايت محوّل قناع الترميم + العطلة الذهبية — STAGE 05 · PHASE 09
// (FR-T5-004 · حسم مركزي 09-17 — لوحة الاختبارات H08/9-8)
//
// النطاق: المحوّل وحده (inpaintMaskConverter.ts — نقاء P08 كامل). لا اختبارات
// مهايئات/منسّق هنا (H09 يملكها) — هذا الملف يثبت رياضيات البايت الخام حصراً.
//
// ⚟ انضباط الصف 33 (§20): هذه العطلة تثبت الجانب المحلي فقط من مسبار V2 —
// «الذهاب والإياب البايتي» عبر المحوّل الحي. كل نتيجة هنا موسومة محلياً ولا
// تُستشهد كنجاح مزود حقيقي أبداً (لا مفاتيح، لا شبكة، لا ادعاء توافر).
//
// قانون البصمات (P08): sha256 فوق بايتات RGBA الخام للمخرج المفكوك —
// حاوية PNG لا تدخل الحساب أبداً (الفقد صفري لأن PNG بلا فقد)؛ البصمة إذن
// تثبت الرياضيات البحتة عابرة المنصات، لا ترميز zlib الخاص بالمنصة.
//
// ⚠ الانضباط المرآتي: بانيات الأقنعة والمواصفات أدناه منسوخة حرفياً من
// scripts/gen-inpaint-golden.mjs (نفس بذرة SEED=20261210، نفس ثوابت mulberry32
// الأربعة، نفس ترتيب استهلاك LCG) — أي انزياح بايت واحد يكسر البصمات كلها.
// الفروق التجميلية الوحيدة عن نص المولّد (JS): تعليقات الأنواع وشرطة `_`
// لمعاملات غير مقروءة — كلاهما بلا أي أثر زمن تشغيل.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INPAINT_MASK_SPECS } from '@main/services/ai/providers/providerCapabilities';
import {
  convertMaskToProvider,
  zenithMaskConverter,
  MASK_CONVERTER_VERSION,
} from '@main/services/ai/providers/inpaintMaskConverter';
import { pngToRgba } from '@main/services/editor/maskOps';
import type { MaskConversionSpec } from '@shared/contracts/cleaning';

// ── العطلة ──
const FIXTURE_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'inpaint-golden.json');
const GOLDEN = JSON.parse(readFileSync(FIXTURE_PATH, 'utf8')) as {
  version: number;
  generatedAt: string;
  sharpVersion: string;
  vipsVersion: string;
  converterVersion: string;
  seed: number;
  lcg: number[];
  caseCount: number;
  note: string;
  cases: Array<{ caseId: string; op: string; spec: string; width: number; height: number; sha256: string }>;
};

/** بذرة المولّد الموثّقة — مطابقة حرفياً لـ scripts/gen-inpaint-golden.mjs. */
const SEED = 20261210;
const LCG = Object.freeze([1814248701, 2654435761, 1, 0]) as readonly [number, number, number, number];
const CASE_ID_RE = /^(?:Q-0[1-4]|R-0[1-2]|L-01|D-01|S-0[1-2]|B-0[1-2]|H-01|N-01|G-0[1-5][ab])$/;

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

// ── المواصفات: الخمس الحقيقية من السجل الحي + اصطناعيتان (مرآة المولّد) ──
const REAL = INPAINT_MASK_SPECS as Readonly<Record<string, MaskConversionSpec>>;
const SPECS: Readonly<Record<string, MaskConversionSpec>> = {
  'openai-images-edits': REAL['openai-images-edits']!,
  'stability-edit-inpaint': REAL['stability-edit-inpaint']!,
  'replicate-allenhooo-lama': REAL['replicate-allenhooo-lama']!,
  'replicate-flux-fill-dev': REAL['replicate-flux-fill-dev']!,
  'clipdrop-cleanup': REAL['clipdrop-cleanup']!,
  'synth:invert-luminance': { from: 'alpha255-repaint', to: 'black-edits', conversion: 'invert-luminance', declaration: { semantics: 'black-edits', provenance: 'documented', versionPin: null, evidenceRef: 'synthetic golden spec — SD-inpainting @ e5a34f91 family' }, antiAlias: 'threshold-resmooth', dimsMismatch: 'reject', maxMaskBytes: 10485760 },
  'synth:identity': { from: 'alpha255-repaint', to: 'alpha255-repaint', conversion: 'identity', declaration: { semantics: 'alpha255-repaint', provenance: 'documented', versionPin: null, evidenceRef: 'synthetic golden spec — mock identity family' }, antiAlias: 'threshold-resmooth', dimsMismatch: 'reject', maxMaskBytes: 10485760 },
};

/** مواصفة اصطناعية لقانون الأبعاد فقط (خارج العطلة عمداً — مسار resize لا يُبصم). */
const SYNTH_THRESHOLD_RESIZE: MaskConversionSpec = {
  from: 'alpha255-repaint',
  to: 'white-edits',
  conversion: 'alpha-to-luminance',
  declaration: { semantics: 'white-edits', provenance: 'documented', versionPin: null, evidenceRef: 'synthetic law spec: threshold-resmooth × resize-to-image' },
  antiAlias: 'threshold-resmooth',
  dimsMismatch: 'resize-to-image',
  maxMaskBytes: 10485760,
};

// ── بناء PNG بصيغة ZENITH (R=G=B=255، A=بايت القناع) — نفس مسار maskToPng ──
async function buildZenithPng(
  width: number,
  height: number,
  maskFn: (x: number, y: number) => number,
): Promise<Uint8Array> {
  const rgba = Buffer.alloc(width * height * 4, 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      rgba[i * 4] = 255;
      rgba[i * 4 + 1] = 255;
      rgba[i * 4 + 2] = 255;
      rgba[i * 4 + 3] = maskFn(x, y);
    }
  }
  const sharp = (await import('sharp')).default;
  return new Uint8Array(await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer());
}

/** PNG بترميز خاطئ عمداً (القناع في RGB والألفا 255) — فخ المسح الكامل (درس P08). */
async function buildWrongPolarityPng(
  width: number,
  height: number,
  maskFn: (x: number, y: number) => number,
): Promise<Uint8Array> {
  const rgba = Buffer.alloc(width * height * 4, 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const m = maskFn(x, y);
      rgba[i * 4] = m;
      rgba[i * 4 + 1] = m;
      rgba[i * 4 + 2] = m;
      rgba[i * 4 + 3] = 255;
    }
  }
  const sharp = (await import('sharp')).default;
  return new Uint8Array(await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer());
}

/** قراءة قناة الألفا حصراً من RGBA مفكوك. */
function alphaOf(rgba: Uint8Array, i: number): number {
  return rgba[i * 4 + 3]!;
}
function redOf(rgba: Uint8Array, i: number): number {
  return rgba[i * 4]!;
}

// ── شكل حالة العطلة (مرآة المولّد) ──
interface GoldenCase {
  caseId: string;
  spec: string;
  width: number;
  height: number;
  mask: (x: number, y: number) => number;
  op: string;
}

/** بطارية الحالات (24) — استهلاك LCG بالترتيب الحرفي (مرآة حرفية للمولّد). */
function buildGoldenCases(): GoldenCase[] {
  const rand = mulberry32(SEED);
  const cases: GoldenCase[] = [];
  const quad = (x: number, w: number): number => (x < (w >> 1) ? 255 : 0);

  cases.push({ caseId: 'Q-01', spec: 'openai-images-edits', width: 8, height: 8, mask: (x) => quad(x, 8), op: 'quad 8x8 · invert-alpha · threshold-resmooth (openai)' });
  cases.push({ caseId: 'Q-02', spec: 'replicate-allenhooo-lama', width: 8, height: 8, mask: (x) => quad(x, 8), op: 'quad 8x8 · alpha-to-luminance · threshold-resmooth (lama)' });
  cases.push({ caseId: 'Q-03', spec: 'synth:invert-luminance', width: 8, height: 8, mask: (x) => quad(x, 8), op: 'quad 8x8 · invert-luminance · threshold-resmooth (synth)' });
  cases.push({ caseId: 'Q-04', spec: 'synth:identity', width: 8, height: 8, mask: (x) => quad(x, 8), op: 'quad 8x8 · identity · threshold-resmooth (synth)' });

  cases.push({ caseId: 'R-01', spec: 'replicate-allenhooo-lama', width: 16, height: 1, mask: (x) => (x * 16 + 7) % 256, op: 'ramp 16x1 (x*16+7) · luminance · threshold-resmooth' });
  cases.push({ caseId: 'R-02', spec: 'stability-edit-inpaint', width: 16, height: 1, mask: (x) => (x * 16 + 7) % 256, op: 'ramp 16x1 (x*16+7) · luminance · passthrough' });

  cases.push({ caseId: 'L-01', spec: 'replicate-allenhooo-lama', width: 32, height: 32, mask: (_x, y) => (y === 16 ? 255 : 0), op: '1px-line 32x32 y=16 · luminance · threshold-resmooth — حسم 09-4 (H05 A2-1) golden pin' });
  cases.push({ caseId: 'D-01', spec: 'replicate-allenhooo-lama', width: 16, height: 16, mask: (x, y) => (x === 5 && y === 7 ? 255 : 0), op: 'dust-speck 16x16 @(5,7) · luminance · threshold-resmooth' });

  cases.push({ caseId: 'S-01', spec: 'replicate-allenhooo-lama', width: 24, height: 3, mask: (_x, y) => (y === 1 ? 200 : 0), op: 'soft-line 24x3 y=1 a=200 (>=128) · survives as 255' });
  cases.push({ caseId: 'S-02', spec: 'replicate-allenhooo-lama', width: 24, height: 3, mask: (_x, y) => (y === 1 ? 100 : 0), op: 'soft-line 24x3 y=1 a=100 (<128) · erased to 0' });

  cases.push({ caseId: 'B-01', spec: 'openai-images-edits', width: 10, height: 10, mask: () => 255, op: 'all-255 10x10 · invert-alpha' });
  cases.push({ caseId: 'B-02', spec: 'replicate-allenhooo-lama', width: 10, height: 10, mask: () => 0, op: 'all-0 10x10 · luminance' });

  cases.push({ caseId: 'H-01', spec: 'replicate-allenhooo-lama', width: 20, height: 20, mask: (x, y) => (x === 0 || y === 0 || x === 19 || y === 19 ? 255 : 0), op: 'hollow border-ring 20x20 · luminance · threshold-resmooth' });
  cases.push({ caseId: 'N-01', spec: 'replicate-allenhooo-lama', width: 37, height: 13, mask: (x) => quad(x, 37), op: 'non-square 37x13 quad · luminance · threshold-resmooth' });

  // ---- G-01..G-05: أقنعة LCG مزروعة — كل قناع عبر تحويلين متتاليين في الترتيب ----
  const g1w = 40, g1h = 30;
  const g1 = new Uint8Array(g1w * g1h);
  for (let i = 0; i < g1.length; i++) g1[i] = rand() < 0.5 ? 0 : 255;
  cases.push({ caseId: 'G-01a', spec: 'openai-images-edits', width: g1w, height: g1h, mask: (x, y) => g1[y * g1w + x]!, op: 'lcg-binary 40x30 · invert-alpha' });
  cases.push({ caseId: 'G-01b', spec: 'replicate-allenhooo-lama', width: g1w, height: g1h, mask: (x, y) => g1[y * g1w + x]!, op: 'lcg-binary 40x30 · luminance' });

  const g2w = 24, g2h = 24;
  const g2 = new Uint8Array(g2w * g2h);
  for (let i = 0; i < g2.length; i++) g2[i] = Math.floor(rand() * 256);
  cases.push({ caseId: 'G-02a', spec: 'openai-images-edits', width: g2w, height: g2h, mask: (x, y) => g2[y * g2w + x]!, op: 'lcg-graded 24x24 · invert-alpha' });
  cases.push({ caseId: 'G-02b', spec: 'replicate-allenhooo-lama', width: g2w, height: g2h, mask: (x, y) => g2[y * g2w + x]!, op: 'lcg-graded 24x24 · luminance' });

  const g3w = 50, g3h = 50;
  const g3 = new Uint8Array(g3w * g3h);
  for (let i = 0; i < g3.length; i++) g3[i] = rand() < 0.02 ? 255 : 0;
  cases.push({ caseId: 'G-03a', spec: 'openai-images-edits', width: g3w, height: g3h, mask: (x, y) => g3[y * g3w + x]!, op: 'lcg-sparse-specks 50x50 (2%) · invert-alpha' });
  cases.push({ caseId: 'G-03b', spec: 'replicate-allenhooo-lama', width: g3w, height: g3h, mask: (x, y) => g3[y * g3w + x]!, op: 'lcg-sparse-specks 50x50 (2%) · luminance' });

  const g4w = 17, g4h = 29;
  const phase = Math.floor(rand() * 6);
  cases.push({ caseId: 'G-04a', spec: 'openai-images-edits', width: g4w, height: g4h, mask: (x, y) => ((x + y + phase) % 5 < 2 ? 255 : 0), op: 'lcg-striped 17x29 (phase=' + phase + ') · invert-alpha' });
  cases.push({ caseId: 'G-04b', spec: 'replicate-allenhooo-lama', width: g4w, height: g4h, mask: (x, y) => ((x + y + phase) % 5 < 2 ? 255 : 0), op: 'lcg-striped 17x29 (phase=' + phase + ') · luminance' });

  const g5w = 64, g5h = 64;
  const g5 = new Uint8Array(g5w * g5h);
  for (let i = 0; i < g5.length; i++) g5[i] = (i % g5w) < 32 ? Math.floor(rand() * 256) : (rand() < 0.5 ? 0 : 255);
  cases.push({ caseId: 'G-05a', spec: 'openai-images-edits', width: g5w, height: g5h, mask: (x, y) => g5[y * g5w + x]!, op: 'lcg-graded+binary-mix 64x64 (left graded / right binary) · invert-alpha' });
  cases.push({ caseId: 'G-05b', spec: 'replicate-allenhooo-lama', width: g5w, height: g5h, mask: (x, y) => g5[y * g5w + x]!, op: 'lcg-graded+binary-mix 64x64 (left graded / right binary) · luminance' });

  return cases;
}

/** تشغيل الحالة عبر المحوّل الحي حرفياً ثم البصمة فوق RGBA الخام المفكوك (مرآة المولّد). */
async function runGoldenCase(c: GoldenCase): Promise<string> {
  const zenithPng = await buildZenithPng(c.width, c.height, c.mask);
  const out = await convertMaskToProvider(zenithPng, SPECS[c.spec]!, { width: c.width, height: c.height });
  const decoded = await pngToRgba(out);
  if (decoded.width !== c.width || decoded.height !== c.height) {
    throw new Error(`GOLDEN_DIMS_DRIFT:${c.caseId} ${decoded.width}x${decoded.height}`);
  }
  return createHash('sha256').update(decoded.rgba).digest('hex');
}

// ═══════════════ قوانين البايت الأربعة + العتبة + النجاة ═══════════════
describe('محوّل القناع: قوانين البايت (FR-T5-004 · حسم 09-4/09-5)', () => {
  it('invert-alpha-quad: النصف الأيسر 255 → ألفا الخرج 0 (تكامل حرفي) وRGB كله 255 — عقد alpha0-edits (OpenAI)', async () => {
    const png = await buildZenithPng(8, 8, (x) => (x < 4 ? 255 : 0));
    const out = await convertMaskToProvider(png, SPECS['openai-images-edits']!, { width: 8, height: 8 });
    const { rgba } = await pngToRgba(out);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i = y * 8 + x;
        expect(alphaOf(rgba, i), `alpha(${x},${y})`).toBe(x < 4 ? 0 : 255);
        expect(redOf(rgba, i), `red(${x},${y})`).toBe(255);
      }
    }
  }, 90000);

  it('alpha-to-luminance-quad: RGB الخرج = بايت القناع (يسار 255/يمين 0) والألفا 255 دائماً — عقد white-edits (lama)', async () => {
    const png = await buildZenithPng(8, 8, (x) => (x < 4 ? 255 : 0));
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 8, height: 8 });
    const { rgba } = await pngToRgba(out);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i = y * 8 + x;
        expect(redOf(rgba, i), `red(${x},${y})`).toBe(x < 4 ? 255 : 0);
        expect(rgba[i * 4]!, `r(${x},${y})`).toBe(rgba[i * 4 + 1]!); // رمادي معتم
        expect(rgba[i * 4 + 1]!, `g(${x},${y})`).toBe(rgba[i * 4 + 2]!);
        expect(alphaOf(rgba, i), `alpha(${x},${y})`).toBe(255);
      }
    }
  }, 90000);

  it('invert-luminance-quad: RGB الخرج = 255 − بايت القناع — عقد black-edits (اصطناعية، SD-inpainting مرفوض هذا الطور)', async () => {
    const png = await buildZenithPng(8, 8, (x) => (x < 4 ? 255 : 0));
    const out = await convertMaskToProvider(png, SPECS['synth:invert-luminance']!, { width: 8, height: 8 });
    const { rgba } = await pngToRgba(out);
    for (let i = 0; i < 64; i++) {
      expect(redOf(rgba, i), `red(${i})`).toBe(i % 8 < 4 ? 0 : 255); // 255−255=0 يساراً و255−0=255 يميناً
      expect(alphaOf(rgba, i), `alpha(${i})`).toBe(255);
    }
  }, 90000);

  it('identity-quad: ألفا الخرج = بايت القناع حرفياً (RGB=255) — دلالة Zenith نفسها (mock فقط)', async () => {
    const png = await buildZenithPng(8, 8, (x) => (x < 4 ? 255 : 0));
    const out = await convertMaskToProvider(png, SPECS['synth:identity']!, { width: 8, height: 8 });
    const { rgba } = await pngToRgba(out);
    for (let i = 0; i < 64; i++) {
      expect(alphaOf(rgba, i), `alpha(${i})`).toBe(i % 8 < 4 ? 255 : 0);
      expect(redOf(rgba, i), `red(${i})`).toBe(255);
    }
  }, 90000);

  it('threshold-ramp: منحدر 16×1 (x*16+7) بعد العتبة — x≤7 (≤119) → 0 وx≥8 (≥135) → 255، بلا أي تنعيم', async () => {
    const png = await buildZenithPng(16, 1, (x) => (x * 16 + 7) % 256);
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 16, height: 1 });
    const { rgba } = await pngToRgba(out);
    for (let x = 0; x < 16; x++) {
      expect(redOf(rgba, x), `red(${x}) input=${(x * 16 + 7) % 256}`).toBe(x <= 7 ? 0 : 255);
    }
  }, 90000);

  it('threshold-boundary-127-128: 127 → 0 و128 → 255 بالضبط — الحد الشامل ≥128 (لا صدف 127)', async () => {
    const png = await buildZenithPng(2, 1, (x) => (x === 0 ? 127 : 128));
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 2, height: 1 });
    const { rgba } = await pngToRgba(out);
    expect(redOf(rgba, 0), '127 must binarize to 0').toBe(0);
    expect(redOf(rgba, 1), '128 must binarize to 255').toBe(255);
  }, 90000);

  it('passthrough-preserves-grayscale: المنحدر نفسه عبر passthrough (Stability) → RGB الخرج = بايتات المنحدر حرفياً (لا تثنيناً)', async () => {
    const png = await buildZenithPng(16, 1, (x) => (x * 16 + 7) % 256);
    const out = await convertMaskToProvider(png, SPECS['stability-edit-inpaint']!, { width: 16, height: 1 });
    const { rgba } = await pngToRgba(out);
    for (let x = 0; x < 16; x++) {
      expect(redOf(rgba, x), `red(${x})`).toBe((x * 16 + 7) % 256);
    }
    // قوة التدرج موثقة لدى Stability — البايتات حرفية (حسم 09-4 قانون 3)
  }, 90000);

  it('1px-line-survival: خط أفقي 1px في 32×32 ينجو بتّياً — 32 بكسل 255 فقط (حسم 09-4 · H05 A2-1: لا تنعيم مورفولوجي)', async () => {
    const png = await buildZenithPng(32, 32, (_x, y) => (y === 16 ? 255 : 0));
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 32, height: 32 });
    const { rgba } = await pngToRgba(out);
    let count255 = 0;
    for (let i = 0; i < 32 * 32; i++) {
      const v = redOf(rgba, i);
      if (v === 255) count255++;
      else expect(v, `pixel(${i % 32},${Math.floor(i / 32)})`).toBe(0);
      expect(alphaOf(rgba, i), `alpha(${i})`).toBe(255);
    }
    expect(count255, 'خط 1px كامل العرض = 32 بكسل بالضبط').toBe(32);
  }, 90000);

  it('dust-speck-survival: بكسل واحد 255 في 16×16 ينجو منفرداً — بقعة الغبار لا تُمحى (H05 A2-1)', async () => {
    const png = await buildZenithPng(16, 16, (x, y) => (x === 5 && y === 7 ? 255 : 0));
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 16, height: 16 });
    const { rgba } = await pngToRgba(out);
    let count255 = 0;
    for (let i = 0; i < 16 * 16; i++) {
      const v = redOf(rgba, i);
      if (v === 255) count255++;
      else expect(v).toBe(0);
    }
    expect(count255).toBe(1);
    expect(redOf(rgba, 7 * 16 + 5), 'البقعة في موضعها (5,7)').toBe(255);
  }, 90000);

  it('soft-line-ge128-survives: خط ناعم a=200 (≥128) → ينجو كـ 255 كاملاً', async () => {
    const png = await buildZenithPng(24, 3, (_x, y) => (y === 1 ? 200 : 0));
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 24, height: 3 });
    const { rgba } = await pngToRgba(out);
    let count255 = 0;
    for (let i = 0; i < 24 * 3; i++) {
      const v = redOf(rgba, i);
      if (v === 255) count255++;
      else expect(v).toBe(0);
    }
    expect(count255, 'الخط الناعم فوق العتبة = 24 بكسل').toBe(24);
  }, 90000);

  it('soft-line-lt128-erased: خط ناعم a=100 (<128) → يُمحى كلياً (صفر بكسل 255)', async () => {
    const png = await buildZenithPng(24, 3, (_x, y) => (y === 1 ? 100 : 0));
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 24, height: 3 });
    const { rgba } = await pngToRgba(out);
    for (let i = 0; i < 24 * 3; i++) {
      expect(redOf(rgba, i), `pixel(${i % 24},${Math.floor(i / 24)})`).toBe(0);
    }
  }, 90000);

  it('rgb-white-trap: قناع في RGB وألفا 255 (ترميز خاطئ) → المحوّل يقرأ الألفا حصراً → قناع كامل 255 — لا انهيار (الألفا هي العقد)', async () => {
    // فخ المسح الكامل (درس P08): قراءة أي قناة غير الألفا تعطي 255 لكل بكسل.
    // نبني PNG خاطئ القطبية (quad في RGB، ألفا 255) — الخرج أبيض كامل لا شكل رباعياً:
    const png = await buildWrongPolarityPng(8, 8, (x) => (x < 4 ? 255 : 0));
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 8, height: 8 });
    const { rgba } = await pngToRgba(out);
    for (let i = 0; i < 64; i++) {
      expect(redOf(rgba, i), `red(${i}) — الألفا 255 في كل مكان ⇒ قناع كامل`).toBe(255);
      expect(alphaOf(rgba, i)).toBe(255);
    }
  }, 90000);

  it('no-alpha-png: PNG بلا قناة ألفا (3 قنوات) → ensureAlpha يمنح 255 → قناع كامل — سلوك موثق لا صمت', async () => {
    const w = 8, h = 8;
    const rgb3 = Buffer.alloc(w * h * 3, 0);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const m = x < 4 ? 255 : 0; // quad في RGB — لا وزن له عند الفك
        rgb3[i * 3] = m;
        rgb3[i * 3 + 1] = m;
        rgb3[i * 3 + 2] = m;
      }
    }
    const sharp = (await import('sharp')).default;
    const png = new Uint8Array(await sharp(rgb3, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer());
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: w, height: h });
    const { rgba } = await pngToRgba(out);
    for (let i = 0; i < w * h; i++) {
      expect(redOf(rgba, i), `red(${i})`).toBe(255);
    }
  }, 90000);

  it('binary-idempotence: قناع ثنائي عبر threshold-resmooth → خرج بتّياً مطابق للمدخل (العتبة لا تغير الثنائي)', async () => {
    const png = await buildZenithPng(8, 8, (x) => (x < 4 ? 255 : 0));
    const inAlpha: number[] = [];
    {
      const { rgba } = await pngToRgba(png);
      for (let i = 0; i < 64; i++) inAlpha.push(alphaOf(rgba, i));
    }
    const out = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 8, height: 8 });
    const { rgba } = await pngToRgba(out);
    for (let i = 0; i < 64; i++) {
      expect(redOf(rgba, i), `pixel(${i % 8},${Math.floor(i / 8)})`).toBe(inAlpha[i]);
    }
  }, 90000);

  it('double-invert-identity-binary: invert-alpha مرتين (OpenAI) ⇒ ألفا الجولة الثانية = بايتات القناع الأصلي (ثنائي)', async () => {
    const png = await buildZenithPng(8, 8, (x) => (x < 4 ? 255 : 0));
    const spec = SPECS['openai-images-edits']!;
    // الجولة الأولى: خرج RGB=255 وألفا معكوسة — وهو نفسه شكل zenith الصالح مدخلاً
    const out1 = await convertMaskToProvider(png, spec, { width: 8, height: 8 });
    const out2 = await convertMaskToProvider(out1, spec, { width: 8, height: 8 });
    const { rgba } = await pngToRgba(out2);
    for (let i = 0; i < 64; i++) {
      expect(alphaOf(rgba, i), `alpha(${i}) بعد جولتين`).toBe(i % 8 < 4 ? 255 : 0);
    }
  }, 90000);
});

// ═══════════════ عقد الأبعاد + عقد المواصفة + الفشل المصنَّف ═══════════════
describe('محوّل القناع: الأبعاد وعقد المواصفة والفشل المصنَّف (حسم 09-5/09-6)', () => {
  it('dims-reject: تباين الأبعاد مع dimsMismatch=reject → MASK_DIMS_MISMATCH بالصيغة الحرفية 8x8≠8x9', async () => {
    const png = await buildZenithPng(8, 8, (x) => (x < 4 ? 255 : 0));
    await expect(
      convertMaskToProvider(png, SPECS['openai-images-edits']!, { width: 8, height: 9 }),
    ).rejects.toThrow('MASK_DIMS_MISMATCH:8x8≠8x9');
  }, 90000);

  it('dims-resize-to-image: قناع 6×9 عبر resize-to-image (Stability) إلى 12×18 → الخرج يُفك على 12×18 بلا رمي', async () => {
    const png = await buildZenithPng(6, 9, (x, y) => (3 * x + 5 * y) % 256); // متدرج — إعادة القياس تستوفي قيماً
    const out = await convertMaskToProvider(png, SPECS['stability-edit-inpaint']!, { width: 12, height: 18 });
    const decoded = await pngToRgba(out);
    expect(decoded.width, 'أبعاد الطلب بعد الخطة — لا المصدر (حسم 09-5)').toBe(12);
    expect(decoded.height).toBe(18);
    expect(decoded.rgba.length).toBe(12 * 18 * 4);
  }, 90000);

  it('resize-then-rethreshold: 6×9 ثنائي → 12×18 عبر عتبة → الخرج ثنائي خالص {0,255} (الرمادي المستحدث يُعاد عقبه)', async () => {
    const png = await buildZenithPng(6, 9, (x) => (x < 3 ? 255 : 0));
    const out = await convertMaskToProvider(png, SYNTH_THRESHOLD_RESIZE, { width: 12, height: 18 });
    const { rgba, width, height } = await pngToRgba(out);
    expect(width).toBe(12);
    expect(height).toBe(18);
    for (let i = 0; i < 12 * 18; i++) {
      const v = redOf(rgba, i);
      expect(v === 0 || v === 255, `pixel(${i % 12},${Math.floor(i / 12)})=${v} — يجب ثنائياً`).toBe(true);
      expect(alphaOf(rgba, i)).toBe(255);
    }
  }, 90000);

  it('spec-from-invalid: from غير alpha255-repaint → MASK_SPEC_FROM_INVALID قبل أي فك (الإدخال الفارغ لا يصله)', async () => {
    const bad: MaskConversionSpec = { ...SPECS['replicate-allenhooo-lama']!, from: 'white-edits' };
    await expect(
      convertMaskToProvider(new Uint8Array(0), bad, { width: 4, height: 4 }),
    ).rejects.toThrow('MASK_SPEC_FROM_INVALID:white-edits');
  });

  it('spec-semantics-mismatch: declaration.semantics ≠ to → MASK_SPEC_SEMANTICS_MISMATCH قبل أي فك (مدخل فاسد لا يصله)', async () => {
    const bad: MaskConversionSpec = {
      ...SPECS['openai-images-edits']!,
      to: 'alpha0-edits',
      declaration: { semantics: 'white-edits', provenance: 'documented', versionPin: null, evidenceRef: 'mismatch by construction' },
    };
    const corrupt = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
    await expect(
      convertMaskToProvider(corrupt, bad, { width: 4, height: 4 }),
    ).rejects.toThrow('MASK_SPEC_SEMANTICS_MISMATCH:alpha0-edits≠white-edits');
  });

  it('decode-empty: مدخل فارغ → MASK_DECODE_FAILED:empty حرفياً', async () => {
    await expect(
      convertMaskToProvider(new Uint8Array(0), SPECS['replicate-allenhooo-lama']!, { width: 4, height: 4 }),
    ).rejects.toThrow('MASK_DECODE_FAILED:empty');
  });

  it('decode-corrupt: بايتات ليست PNG (توقيع PNG + أصفار) → بادئة MASK_DECODE_FAILED مصنَّفة', async () => {
    const corrupt = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // توقيع PNG صحيح
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, // ثم قطع فاسدة
    ]);
    await expect(
      convertMaskToProvider(corrupt, SPECS['replicate-allenhooo-lama']!, { width: 4, height: 4 }),
    ).rejects.toThrow(/^MASK_DECODE_FAILED:/);
  });

  it('version-and-reference: MASK_CONVERTER_VERSION=mask-conv:v1 وzenithMaskConverter.convert === convertMaskToProvider حرفياً', () => {
    expect(MASK_CONVERTER_VERSION).toBe('mask-conv:v1');
    expect(zenithMaskConverter.convert).toBe(convertMaskToProvider); // تساوي مرجعي — عقد P05
  });

  it('per-run-determinism: نفس المدخل والمواصفة مرتين ⇒ بايتات PNG متطابقة بتّياً (استقرار داخل التشغيلة)', async () => {
    const png = await buildZenithPng(12, 7, (x, y) => ((x * 7 + y * 13) % 256));
    const a = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 12, height: 7 });
    const b = await convertMaskToProvider(png, SPECS['replicate-allenhooo-lama']!, { width: 12, height: 7 });
    expect(Buffer.compare(Buffer.from(a), Buffer.from(b))).toBe(0);
  }, 90000);
});

// ═══════════════ العطلة الذهبية (حسم 09-17) ═══════════════
describe('محوّل القناع: العطلة الذهبية — بصمات RGBA خام + حتمية (النصف المحلي من مسبار V2)', () => {
  it('fixture-shape-and-live-stamps: البنية والبذرة والإصدارات — تطابق حرفي مع القيم الحية بلا تخطٍّ', async () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.seed).toBe(SEED);
    expect(GOLDEN.lcg).toEqual([...LCG]);
    expect(GOLDEN.caseCount).toBe(24);
    expect(GOLDEN.cases).toHaveLength(24);
    expect(GOLDEN.generatedAt).toBe('P09 fixed-stamp (deterministic — no live clock)');
    expect(GOLDEN.converterVersion).toBe(MASK_CONVERTER_VERSION);
    expect(GOLDEN.converterVersion).toBe('mask-conv:v1');
    // عقد الصدق في متن العطلة نفسها (قانون P08 + §20/صف 33)
    expect(GOLDEN.note).toContain('RGBA الخام');
    expect(GOLDEN.note).toContain('ليس حاوية PNG');
    for (const c of GOLDEN.cases) {
      expect(c.caseId, c.caseId).toMatch(CASE_ID_RE);
      expect(c.op, c.caseId).toBeTruthy();
      expect(c.spec, c.caseId).toBeTruthy();
      expect(c.width, c.caseId).toBeGreaterThan(0);
      expect(c.height, c.caseId).toBeGreaterThan(0);
      expect(c.sha256, c.caseId).toMatch(/^[0-9a-f]{64}$/);
    }
    // اتساق العطلة مع الإصدارات الحية (خطّاف القيمة الحرفية يسكن اختبار الوحدة)
    const sharp = (await import('sharp')).default;
    expect(GOLDEN.sharpVersion, 'sharpVersion drift — أعد توليد العطلة').toBe(sharp.versions.sharp);
    expect(GOLDEN.vipsVersion, 'vipsVersion drift — أعد توليد العطلة').toBe(sharp.versions.vips);
  }, 90000);

  it('golden-hashes: كل حالة تُعاد حسابها عبر المحوّل الحي ⇒ بصمة sha256 مطابقة للعطلة (بالترتيب الحرفي)', async () => {
    const cases = buildGoldenCases();
    expect(cases).toHaveLength(GOLDEN.cases.length);
    for (let i = 0; i < cases.length; i++) {
      const c = cases[i]!;
      const expected = GOLDEN.cases[i]!;
      expect(c.caseId, `index ${i}`).toBe(expected.caseId);
      expect(c.op, expected.caseId).toBe(expected.op);
      expect(c.spec, expected.caseId).toBe(expected.spec);
      expect(c.width, expected.caseId).toBe(expected.width);
      expect(c.height, expected.caseId).toBe(expected.height);
      const digest = await runGoldenCase(c);
      expect(digest, `${expected.caseId} · ${expected.op}`).toBe(expected.sha256);
    }
  }, 90000);

  it('golden-two-run-determinism: 3 حالات ممثلة (L-01, R-01, G-02b) — تشغيلتان ⇒ PNG بتّياً متطابق', async () => {
    const all = buildGoldenCases();
    const byId = new Map(all.map((c) => [c.caseId, c] as const));
    for (const id of ['L-01', 'R-01', 'G-02b']) {
      const c = byId.get(id)!;
      const png = await buildZenithPng(c.width, c.height, c.mask);
      const outA = await convertMaskToProvider(png, SPECS[c.spec]!, { width: c.width, height: c.height });
      const outB = await convertMaskToProvider(png, SPECS[c.spec]!, { width: c.width, height: c.height });
      expect(Buffer.compare(Buffer.from(outA), Buffer.from(outB)), id).toBe(0);
    }
  }, 90000);
});
