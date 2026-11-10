// ═══════════════════════════════════════════════════════════════════════════
// المحرك التقليدي — بطارية التكامل الشاملة (STAGE 05 · PHASE 08 · FR-T5-008)
//
// تغطية هذه التشغيلة (17 اختباراً):
//  · اختبار القطبية (قلب القبول): قناع 5×5 عند إزاحة معلومة على صورة 64×64 —
//    كل بايت خارج الكتلة بتّياً كما دخل، وداخلها تغيّر فعلاً، لكل عمليات
//    التعبئة المقنَّسة (solid/sampled/gradient/masked-blend) + دورة
//    maskToPng→maskFromPng تحفظ بايتات القناع (قناة ألفا) حرفياً.
//  · كل فعل من الأفعال العشرة عبر الموزِّع runTraditionalOp مع meta
//    (op/affectedPx/engineVersion=1).
//  · حالات compositeRgba المرجعية الثلاث (حسم 08-11): مصدر معتم ⇒ استبدال
//    تام، شفاف تماماً ⇒ حفظ الوجهة بايت-ببايت، نصف شفافية على أساس معتم ⇒
//    المزج الكلاسيكي round((src·sa + dst·inv)/255) بحالة r=125.
//  · سلامة تداخل clone-stamp (قراءة من الأصل/كتابة في النسخة) وترتيب
//    applyPatches (لاحق يطغى) وcropRegion (أبعاد+محتوى) وبوابة flat-fill
//    التكيفية (uniform=10 / tight=7 / ضجيج) وfillFlatIfFlat.
//  · قانون عدم التخريب (NFR-T5-001): سجل مراقبة لكل مدخلات البطارية — لا
//    يُطفَّر أي مخزن مدخل أبداً (كل عملية تعيد مخزناً جديداً).
//  · صفر شبكة في زمن التشغيل: fetch مخنوق برمي صاخب طوال البطارية — أي
//    نداء شبكة يُفشل التشغيلة بصوت عالٍ (المحرك bytes→bytes نقية حصراً).
//  · مسار المخزن (معاينة FR-T5-009): مشروع حقيقي في tmp — مهمة تنظيف
//    method='traditional' عبر الآلة المجمدة (PENDING→READY→RUNNING→CANDIDATE)
//    ثم مصنوع CANDIDATE على القرص ببصمته في readCleanupState، والأصل لم
//    يُمسّ (sha256 قبل/بعد).
//  · الرفض المصنَّف: قانون الأبعاد (TRADITIONAL_DIMS_MISMATCH — أيضاً لقناع
//    غير معدوم مُمرَّر لعملية غير مقنَّنة) والقناع المعدوم للعمليات المقنَّنة
//    (OP_MALFORMED@mask) وأكواد المدقق النقي TRADITIONAL_OP_INVALID.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import {
  applyGradientFill,
  applyPatches,
  applySampledFill,
  applySolidFill,
  cloneStamp,
  compositeRgba,
  cropRegion,
  decodeImagePng,
  decideFlatFill,
  encodeImagePng,
  fillFlatIfFlat,
  maskedBlend,
  runTraditionalOp,
} from '@main/services/cleaning/traditionalEngine';
import {
  countMaskPixels,
  createMask,
  maskFromPng,
  maskToPng,
  stampEllipse,
  stampRect,
} from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import {
  insertCleanupJob,
  readCleanupState,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import type { ImagePatch, RectBox, RgbaImage, TraditionalOp } from '@shared/cleaning/traditional';

// ── بانيات تركيبية حتمية (mulberry32 بثوابت المستودع — بذرة مستقلة عن العطلة) ──
const SYNTH_SEED = 9901;
const LCG = Object.freeze([1814248701, 2654435761, 1, 0] as const);
function mulberry32(seed: number): () => number {
  let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
  return function next(): number {
    a = (a + LCG[0]) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** صورة RGBA تركيبية: قنوات RGB من LCG في [4..250] (تضمن تغيّراً تحت السطوع 0.5) وألفا 255. */
function synthImage(seed: number, w: number, h: number): RgbaImage {
  const rand = mulberry32(seed);
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i++) rgba[i] = 4 + Math.floor(rand() * 247);
  for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;
  return { width: w, height: h, rgba };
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
  const m = createMask(w, h);
  stampRect(m, { x: bx, y: by, w: bw, h: bh }, true);
  return m;
}
/** قناع مجوَّف: كتلة خارجية 255 وثقب داخلي 0 — عيّنات الخلفية = الثقب (بوابة flat-fill). */
function hollowMask(
  w: number, h: number, bx: number, by: number, bw: number, bh: number,
  ix: number, iy: number, iw: number, ih: number,
): MaskBuffer {
  const m = blockMask(w, h, bx, by, bw, bh);
  for (let y = iy; y < iy + ih; y++) for (let x = ix; x < ix + iw; x++) m.data[y * w + x] = 0;
  return m;
}
/** جوف ضجيجي: الثقب يُملأ بقيم LCG والخلفية ثابتة — غير مسطحة قطعاً. */
function noisyHoleImage(seed: number, baseR: number, baseG: number, baseB: number): RgbaImage {
  const image = constantImage(64, 64, baseR, baseG, baseB);
  const rand = mulberry32(seed);
  for (let y = 13; y < 27; y++) {
    for (let x = 13; x < 27; x++) {
      const p = (y * 64 + x) * 4;
      image.rgba[p] = Math.floor(rand() * 256);
      image.rgba[p + 1] = Math.floor(rand() * 256);
      image.rgba[p + 2] = Math.floor(rand() * 256);
    }
  }
  return image;
}
function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

// ── سجل قانون عدم التخريب (NFR-T5-001): لقطة لكل مخزن مدخل قبل العملية ──
const MUTATION_WATCH: Array<{ label: string; ref: Uint8Array; copy: Uint8Array }> = [];
function watchInput(label: string, bytes: Uint8Array): void {
  MUTATION_WATCH.push({ label, ref: bytes, copy: new Uint8Array(bytes) });
}

// ── محرّك اختبار القطبية: خارج الكتلة بتّياً كما دخل، وداخلها تغيّر فعلاً ──
function assertPolarity(input: RgbaImage, out: RgbaImage, bx: number, by: number, bw: number, bh: number): void {
  expect(out.width).toBe(input.width);
  expect(out.height).toBe(input.height);
  let insideChanged = 0;
  for (let y = 0; y < input.height; y++) {
    for (let x = 0; x < input.width; x++) {
      const inBlock = x >= bx && x < bx + bw && y >= by && y < by + bh;
      const p = (y * input.width + x) * 4;
      const same =
        out.rgba[p] === input.rgba[p] && out.rgba[p + 1] === input.rgba[p + 1]
        && out.rgba[p + 2] === input.rgba[p + 2] && out.rgba[p + 3] === input.rgba[p + 3];
      if (inBlock) {
        if (!same) insideChanged++;
      } else {
        expect(same, `بايت خارج الكتلة تغيّر عند (${x},${y})`).toBe(true);
      }
    }
  }
  expect(insideChanged, 'بكسلات الكتلة المتغيّرة').toBe(bw * bh);
}

/** محاكاة clone-stamp صحيحة (قراءة الأصل/كتابة النسخة) — مرجع التداخل. */
function simulateClone(input: RgbaImage, srcBox: RectBox, dstX: number, dstY: number): Uint8Array {
  const out = new Uint8Array(input.rgba);
  for (let j = 0; j < srcBox.h; j++) {
    for (let i = 0; i < srcBox.w; i++) {
      const s = ((srcBox.y + j) * input.width + srcBox.x + i) * 4;
      const d = ((dstY + j) * input.width + dstX + i) * 4;
      out[d] = input.rgba[s]!;
      out[d + 1] = input.rgba[s + 1]!;
      out[d + 2] = input.rgba[s + 2]!;
      out[d + 3] = input.rgba[s + 3]!;
    }
  }
  return out;
}

describe('التنظيف: المحرك التقليدي — تكامل شامل (FR-T5-008 · NFR-T5-001/002)', () => {
  // صفر شبكة طوال البطارية: أي fetch في أي عملية يُفشل التشغيلة بصوت عالٍ.
  beforeAll(() => {
    vi.stubGlobal('fetch', () => {
      throw new Error('ZERO-NETWORK: المحرك التقليدي bytes→bytes نقية — لا نداء شبكة في زمن التشغيل');
    });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  // ─────────────────────────────────────────────────────────────────────
  // (1) اختبار القطبية — قلب القبول
  // ─────────────────────────────────────────────────────────────────────
  it('polarity: قناع 5×5 عند (13,29) — خارج الكتلة بتّياً كما دخل وداخلها متغيّر لكل عمليات التعبئة المقنَّسة + دورة قناع PNG', async () => {
    const image = synthImage(SYNTH_SEED, 64, 64);
    const mask = blockMask(64, 64, 13, 29, 5, 5); // 25 بكسلاً
    watchInput('polarity.image', image.rgba);
    watchInput('polarity.mask', mask.data);

    const solid = applySolidFill(image, mask, { r: 200, g: 100, b: 50 });
    assertPolarity(image, solid, 13, 29, 5, 5);
    // ألفا 255 ⇒ التعبئة استبدال تام: بايتات الكتلة = اللون حرفياً
    expect(Array.from(solid.rgba.subarray((29 * 64 + 13) * 4, (29 * 64 + 13) * 4 + 4))).toEqual([200, 100, 50, 255]);

    const sampled = applySampledFill(image, mask, { sample: { x: 2, y: 2 } });
    assertPolarity(image, sampled, 13, 29, 5, 5);

    const gradientOut = applyGradientFill(image, mask, {
      from: { r: 0, g: 10, b: 20 }, to: { r: 255, g: 200, b: 100 }, a: { x: 0, y: 0 }, b: { x: 63, y: 63 },
    });
    assertPolarity(image, gradientOut, 13, 29, 5, 5);

    const patch: ImagePatch = synthImage(SYNTH_SEED + 1, 64, 64);
    watchInput('polarity.patch', patch.rgba);
    const blended = maskedBlend(image, patch, mask);
    assertPolarity(image, blended, 13, 29, 5, 5);

    // دورة القناع: maskToPng يرمّز في قناة ألفا وmaskFromPng يفكّها — بتّياً
    const richMask = createMask(9, 7);
    stampRect(richMask, { x: 2, y: 2, w: 4, h: 4 }, true);
    stampEllipse(richMask, { x: 1, y: 1, w: 6, h: 5 }, true);
    richMask.data[0] = 137; // قيمة ألفا وسيطة
    richMask.data[9] = 1;
    const png = await maskToPng(richMask);
    const back = await maskFromPng(png);
    expect(back.width).toBe(richMask.width);
    expect(back.height).toBe(richMask.height);
    expect(bytesEqual(back.data, richMask.data), 'دورة maskToPng→maskFromPng حفظت بايتات القناع').toBe(true);
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (2)-(5) كل فعل عبر الموزِّع الموحَّد مع meta
  // ─────────────────────────────────────────────────────────────────────
  it('dispatcher: عمليات التعبئة المقنَّسة (solid/sampled/gradient) عبر الموزِّع مع meta كامل', async () => {
    const image = synthImage(SYNTH_SEED + 2, 64, 64);
    const mask = blockMask(64, 64, 10, 10, 6, 6); // 36 بكسلاً
    watchInput('dispatcher-fills.image', image.rgba);
    watchInput('dispatcher-fills.mask', mask.data);
    const expectedPx = countMaskPixels(mask);
    expect(expectedPx).toBe(36);

    const solid = await runTraditionalOp(image, mask, { op: 'solid-fill', color: { r: 90, g: 160, b: 30 } });
    expect(solid.meta).toEqual({ op: 'solid-fill', affectedPx: 36, engineVersion: 1 });
    expect(solid.meta.engineVersion).toBe(TRADITIONAL_ENGINE_VERSION);
    expect(solid.image.rgba).not.toBe(image.rgba); // مخزن جديد دائماً
    assertPolarity(image, solid.image, 10, 10, 6, 6);

    const sampledPoint = await runTraditionalOp(image, mask, { op: 'sampled-fill', sample: { x: 3, y: 5 } });
    expect(sampledPoint.meta.op).toBe('sampled-fill');
    expect(sampledPoint.meta.affectedPx).toBe(expectedPx);
    expect(sampledPoint.meta.engineVersion).toBe(1);

    const sampledColor = await runTraditionalOp(image, mask, { op: 'sampled-fill', color: { r: 1, g: 2, b: 3 } });
    expect(sampledColor.meta.affectedPx).toBe(expectedPx);
    expect(sampledColor.meta.engineVersion).toBe(1);

    const gradient = await runTraditionalOp(image, mask, {
      op: 'gradient-fill',
      from: { r: 10, g: 20, b: 30 }, to: { r: 250, g: 240, b: 230 }, a: { x: 1, y: 1 }, b: { x: 62, y: 62 },
    });
    expect(gradient.meta.op).toBe('gradient-fill');
    expect(gradient.meta.affectedPx).toBe(expectedPx);
    expect(gradient.meta.engineVersion).toBe(1);
    assertPolarity(image, gradient.image, 10, 10, 6, 6);
  }, 90000);

  it('dispatcher: تصحيح اللون بقناع — خارج القناع بتّياً كما دخل؛ وبلا قناع — الصورة كلها تغيّرت', async () => {
    const image = synthImage(SYNTH_SEED + 3, 64, 64);
    watchInput('cc.image', image.rgba);
    const mask = blockMask(64, 64, 20, 16, 8, 8); // 64 بكسلاً
    watchInput('cc.mask', mask.data);

    // (أ) بقناع: alpha=0 ⇒ البايت كما دخل حرفياً؛ داخل القناع تغيّر كله (سطوع نصف)
    const withMask = await runTraditionalOp(image, mask, { op: 'color-correction', brightness: 0.5 });
    expect(withMask.meta).toEqual({ op: 'color-correction', affectedPx: 64, engineVersion: 1 });
    let insideChanged = 0;
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const p = (y * 64 + x) * 4;
        const inBlock = x >= 20 && x < 28 && y >= 16 && y < 24;
        const changed =
          withMask.image.rgba[p] !== image.rgba[p]
          || withMask.image.rgba[p + 1] !== image.rgba[p + 1]
          || withMask.image.rgba[p + 2] !== image.rgba[p + 2];
        if (inBlock) {
          if (changed) insideChanged++;
        } else {
          expect(
            withMask.image.rgba[p] === image.rgba[p]
            && withMask.image.rgba[p + 1] === image.rgba[p + 1]
            && withMask.image.rgba[p + 2] === image.rgba[p + 2]
            && withMask.image.rgba[p + 3] === image.rgba[p + 3],
            `خارج القناع تغيّر عند (${x},${y})`,
          ).toBe(true);
        }
      }
    }
    expect(insideChanged).toBe(64);

    // (ب) بلا قناع: كل بكسل تغيّر (القنوات ≥4 ⇒ السطوع النصف ينقصها جميعاً)
    const whole = await runTraditionalOp(image, null, { op: 'color-correction', brightness: 0.5 });
    expect(whole.meta.op).toBe('color-correction');
    expect(whole.meta.affectedPx).toBe(64 * 64);
    expect(whole.meta.engineVersion).toBe(1);
    let changedPx = 0;
    for (let i = 0; i < 64 * 64; i++) {
      const p = i * 4;
      const changed =
        whole.image.rgba[p] !== image.rgba[p]
        || whole.image.rgba[p + 1] !== image.rgba[p + 1]
        || whole.image.rgba[p + 2] !== image.rgba[p + 2];
      if (changed) changedPx++;
      expect(whole.image.rgba[p + 3]).toBe(255); // modulate لا يمسّ الألفا
    }
    expect(changedPx).toBe(64 * 64);
  }, 90000);

  it('dispatcher: alpha-composite وedge-blend عبر الموزِّع — meta وسلوك اللصق/التمويه', async () => {
    const base = synthImage(SYNTH_SEED + 4, 64, 64);
    watchInput('composite.base', base.rgba);
    const patch: ImagePatch = synthImage(SYNTH_SEED + 5, 12, 8);
    watchInput('composite.patch', patch.rgba);

    const comp = await runTraditionalOp(base, null, { op: 'alpha-composite', patch, left: 20, top: 40, opacity: 0.7 });
    expect(comp.meta).toEqual({ op: 'alpha-composite', affectedPx: 96, engineVersion: 1 });
    // خارج مستطيل الرقعة: بتّياً كما دخل؛ داخله: كل بكسل تغيّر (مزج 0.7)
    let insideChanged = 0;
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const p = (y * 64 + x) * 4;
        const inPatch = x >= 20 && x < 32 && y >= 40 && y < 48;
        const same =
          comp.image.rgba[p] === base.rgba[p] && comp.image.rgba[p + 1] === base.rgba[p + 1]
          && comp.image.rgba[p + 2] === base.rgba[p + 2] && comp.image.rgba[p + 3] === base.rgba[p + 3];
        if (inPatch) {
          if (!same) insideChanged++;
        } else {
          expect(same, `خارج الرقعة تغيّر عند (${x},${y})`).toBe(true);
        }
      }
    }
    expect(insideChanged).toBe(96);

    // edge-blend: رقعة full-surface — مركز البانوراما ألفا 255 ⇒ بايتات الرقعة
    // حرفياً؛ الحواف مريَّشة (تمويه صندوقي بامتداد صفري ⇒ ألفا الحدود < 255)
    const fullPatch: ImagePatch = synthImage(SYNTH_SEED + 6, 64, 64);
    watchInput('edge-blend.patch', fullPatch.rgba);
    const edge = await runTraditionalOp(base, null, { op: 'edge-blend', patch: fullPatch, featherRadius: 3 });
    expect(edge.meta).toEqual({ op: 'edge-blend', affectedPx: 4096, engineVersion: 1 });
    const center = (32 * 64 + 32) * 4;
    expect(Array.from(edge.image.rgba.subarray(center, center + 4))).toEqual(
      Array.from(fullPatch.rgba.subarray(center, center + 4)),
    );
    expect(
      edge.image.rgba[0] !== fullPatch.rgba[0] || edge.image.rgba[1] !== fullPatch.rgba[1],
      'الزاوية مريَّشة (ألفا < 255) لا لصقاً خاماً',
    ).toBe(true);
  }, 90000);

  it('dispatcher: clone-stamp وregion-crop وpatch وmasked-blend عبر الموزِّع', async () => {
    const image = synthImage(SYNTH_SEED + 7, 64, 64);
    watchInput('misc.image', image.rgba);

    const clone = await runTraditionalOp(image, null, {
      op: 'clone-stamp', srcBox: { x: 8, y: 8, w: 10, h: 10 }, dstX: 20, dstY: 26,
    });
    expect(clone.meta).toEqual({ op: 'clone-stamp', affectedPx: 100, engineVersion: 1 });
    for (let j = 0; j < 10; j++) {
      for (let i = 0; i < 10; i++) {
        const s = ((8 + j) * 64 + 8 + i) * 4;
        const d = ((26 + j) * 64 + 20 + i) * 4;
        expect(clone.image.rgba[d]).toBe(image.rgba[s]);
        expect(clone.image.rgba[d + 3]).toBe(image.rgba[s + 3]);
      }
    }

    const crop = await runTraditionalOp(image, null, { op: 'region-crop', box: { x: 5, y: 7, w: 30, h: 20 } });
    expect(crop.meta).toEqual({ op: 'region-crop', affectedPx: 600, engineVersion: 1 });
    expect(crop.image.width).toBe(30);
    expect(crop.image.height).toBe(20);
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 30; x++) {
        const p = (y * 30 + x) * 4;
        const q = ((7 + y) * 64 + 5 + x) * 4;
        expect(crop.image.rgba[p]).toBe(image.rgba[q]);
        expect(crop.image.rgba[p + 3]).toBe(image.rgba[q + 3]);
      }
    }

    const p1: ImagePatch = synthImage(SYNTH_SEED + 8, 8, 6);
    const p2: ImagePatch = synthImage(SYNTH_SEED + 9, 10, 4);
    watchInput('misc.p1', p1.rgba);
    watchInput('misc.p2', p2.rgba);
    const patchOp = await runTraditionalOp(image, null, {
      op: 'patch',
      patches: [{ patch: p1, left: 2, top: 3 }, { patch: p2, left: 40, top: 50 }],
    });
    expect(patchOp.meta).toEqual({ op: 'patch', affectedPx: 48 + 40, engineVersion: 1 });
    expect(Array.from(patchOp.image.rgba.subarray(3 * 64 * 4 + 2 * 4, 3 * 64 * 4 + 2 * 4 + 4))).toEqual(
      Array.from(p1.rgba.subarray(0, 4)),
    );

    const full: ImagePatch = synthImage(SYNTH_SEED + 10, 64, 64);
    watchInput('misc.full', full.rgba);
    const mask = blockMask(64, 64, 12, 12, 24, 24);
    watchInput('misc.mask', mask.data);
    const mb = await runTraditionalOp(image, mask, { op: 'masked-blend', patch: full, featherRadius: 2 });
    expect(mb.meta).toEqual({ op: 'masked-blend', affectedPx: 576, engineVersion: 1 });
    // مركز الكتلة: ألفا الداخل بعد التمويه تبقى 255 ⇒ مزج كامل نحو الرقعة
    const c = (24 * 64 + 24) * 4;
    expect(Array.from(mb.image.rgba.subarray(c, c + 4))).toEqual(Array.from(full.rgba.subarray(c, c + 4)));
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (6)-(9) الأفعال الخام مباشرة — الحالات المرجعية والسلامة
  // ─────────────────────────────────────────────────────────────────────
  it('compositeRgba: الحالات المرجعية الثلاث (08-11) — استبدال تام / حفظ الوجهة بايت-ببايت / المزج الكلاسيكي r=125', () => {
    const mkBase = (r: number, g: number, b: number): RgbaImage => {
      const rgba = new Uint8Array(2 * 2 * 4);
      for (let i = 0; i < 4; i++) {
        rgba[i * 4] = r;
        rgba[i * 4 + 1] = g;
        rgba[i * 4 + 2] = b;
        rgba[i * 4 + 3] = 255;
      }
      return { width: 2, height: 2, rgba };
    };
    const onePx = (r: number, g: number, b: number, a: number): ImagePatch => ({
      width: 1, height: 1, rgba: new Uint8Array([r, g, b, a]),
    });

    // (أ) مصدر معتم (opacity=1) ⇒ استبدال تام: out = src بايت-ببايت
    const baseA = mkBase(10, 20, 30);
    watchInput('composite-ref.baseA', baseA.rgba);
    const opaque = compositeRgba(baseA, onePx(240, 250, 60, 255), { left: 0, top: 0, opacity: 1 });
    expect(Array.from(opaque.rgba.subarray(0, 4))).toEqual([240, 250, 60, 255]);
    expect(Array.from(opaque.rgba.subarray(4, 8))).toEqual([10, 20, 30, 255]); // خارج الرقعة كما دخل

    // (ب) مصدر شفاف تماماً (ألفا 0) ⇒ الوجهة محفوظة بايت-ببايت: out = dst
    const baseB = mkBase(10, 20, 30);
    watchInput('composite-ref.baseB', baseB.rgba);
    const transparent = compositeRgba(baseB, onePx(240, 250, 60, 0), { left: 0, top: 0, opacity: 1 });
    expect(Array.from(transparent.rgba.subarray(0, 4))).toEqual([10, 20, 30, 255]);

    // (ج) نصف شفافية على أساس معتم ⇒ المزج الكلاسيكي:
    //     sa = round(255·0.5) = 128 · inv = 127 · r = round((240·128 + 10·127)/255) = 125
    const baseC = mkBase(10, 10, 10);
    watchInput('composite-ref.baseC', baseC.rgba);
    const half = compositeRgba(baseC, onePx(240, 240, 240, 255), { left: 0, top: 0, opacity: 0.5 });
    expect(Array.from(half.rgba.subarray(0, 4))).toEqual([125, 125, 125, 255]);
    expect(half.rgba[0]).toBe(Math.round((240 * 128 + 10 * 127) / 255)); // r=125 بصيغة الصيغة المجمدة
  });

  it('cloneStamp: سلامة التداخل — القراءة من الأصل والكتابة في النسخة (بلا تلطخ)', () => {
    const image = synthImage(SYNTH_SEED + 11, 64, 64);
    watchInput('clone-overlap.image', image.rgba);
    const srcBox: RectBox = { x: 10, y: 10, w: 20, h: 20 };
    const out = cloneStamp(image, { srcBox, dstX: 18, dstY: 18 }); // تداخل فعلي
    const expected = simulateClone(image, srcBox, 18, 18);
    expect(bytesEqual(out.rgba, expected), 'التداخل src/dst يقرأ الأصل لا مخرجه').toBe(true);
    // منطقة مصدرية خالصة (خارج المقصد) بقيت كما هي في المخرج
    const s = (12 * 64 + 12) * 4;
    expect(Array.from(out.rgba.subarray(s, s + 4))).toEqual(Array.from(image.rgba.subarray(s, s + 4)));
  });

  it('applyPatches: ترتيب المصفوفة هو ترتيب التطبيق — اللاحق يطغى على السابق عند التداخل', () => {
    const image = synthImage(SYNTH_SEED + 12, 64, 64);
    watchInput('patches.image', image.rgba);
    const colorPatch = (r: number, g: number, b: number, w: number, h: number): ImagePatch => {
      const rgba = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        rgba[i * 4] = r;
        rgba[i * 4 + 1] = g;
        rgba[i * 4 + 2] = b;
        rgba[i * 4 + 3] = 255;
      }
      return { width: w, height: h, rgba };
    };
    const first = colorPatch(10, 20, 30, 12, 12);
    const second = colorPatch(200, 100, 50, 12, 12);
    watchInput('patches.first', first.rgba);
    watchInput('patches.second', second.rgba);
    const out = applyPatches(image, [
      { patch: first, left: 4, top: 4 },
      { patch: second, left: 10, top: 10 },
    ]);
    // التداخل (10..15)²: لون الرقعة الثانية (اللاحقة) يطغى
    const overlap = (12 * 64 + 12) * 4;
    expect(Array.from(out.rgba.subarray(overlap, overlap + 4))).toEqual([200, 100, 50, 255]);
    // حصري للرقعة الأولى: لونها كما هو
    const onlyFirst = (5 * 64 + 5) * 4;
    expect(Array.from(out.rgba.subarray(onlyFirst, onlyFirst + 4))).toEqual([10, 20, 30, 255]);
    // حصري للثانية
    const onlySecond = (20 * 64 + 20) * 4;
    expect(Array.from(out.rgba.subarray(onlySecond, onlySecond + 4))).toEqual([200, 100, 50, 255]);
    // خارج الرقعتين: بتّياً كما دخل
    const outside = (40 * 64 + 40) * 4;
    expect(Array.from(out.rgba.subarray(outside, outside + 4))).toEqual(
      Array.from(image.rgba.subarray(outside, outside + 4)),
    );
  });

  it('cropRegion: الأبعاد والمحتوى — نسخ بايتي حرفي لمنطقة فرعية', () => {
    const image = synthImage(SYNTH_SEED + 13, 64, 64);
    watchInput('crop.image', image.rgba);
    const out = cropRegion(image, { x: 3, y: 5, w: 40, h: 50 });
    expect(out.width).toBe(40);
    expect(out.height).toBe(50);
    expect(out.rgba.length).toBe(40 * 50 * 4);
    for (let y = 0; y < 50; y++) {
      for (let x = 0; x < 40; x++) {
        const p = (y * 40 + x) * 4;
        const q = ((5 + y) * 64 + 3 + x) * 4;
        expect(out.rgba[p]).toBe(image.rgba[q]);
        expect(out.rgba[p + 1]).toBe(image.rgba[q + 1]);
        expect(out.rgba[p + 2]).toBe(image.rgba[q + 2]);
        expect(out.rgba[p + 3]).toBe(image.rgba[q + 3]);
      }
    }
    // قصعة كاملة الأبعاد ⇒ نسخة بتّية من الصورة (بمخزن جديد)
    const whole = cropRegion(image, { x: 0, y: 0, w: 64, h: 64 });
    expect(bytesEqual(whole.rgba, image.rgba)).toBe(true);
    expect(whole.rgba).not.toBe(image.rgba);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (10)-(14) بوابة flat-fill التكيفية + التوليفة
  // ─────────────────────────────────────────────────────────────────────
  it('decideFlatFill: خلفية موحّدة ⇒ مسطحة بالفرع uniform (عتبة 10) وfillColor = وسيط الخلفية', () => {
    const image = constantImage(64, 64, 220, 215, 210);
    const mask = hollowMask(64, 64, 10, 10, 20, 20, 13, 13, 14, 14); // الثقب 14×14 = 196 عيّنة
    watchInput('flat-uniform.image', image.rgba);
    watchInput('flat-uniform.mask', mask.data);
    const d = decideFlatFill(image, mask);
    expect(d.isFlat).toBe(true);
    expect(d.branch).toBe('uniform');
    expect(d.adaptiveThreshold).toBe(10);
    expect(d.std).toBe(0);
    expect(d.stdOfChannels).toBe(0);
    expect(d.fillColor).toEqual({ r: 220, g: 215, b: 210 }); // وسيط كل قناة = اللون الموحد
    expect(d.stdR).toBe(0);
    expect(d.stdG).toBe(0);
    expect(d.stdB).toBe(0);
  });

  it('decideFlatFill: جوف ضجيجي ⇒ غير مسطحة (std يتجاوز العتبة)', () => {
    const image = noisyHoleImage(4242, 160, 170, 180);
    const mask = hollowMask(64, 64, 10, 10, 20, 20, 13, 13, 14, 14);
    watchInput('flat-noisy.image', image.rgba);
    watchInput('flat-noisy.mask', mask.data);
    const d = decideFlatFill(image, mask);
    expect(d.isFlat).toBe(false);
    expect(d.std).toBeGreaterThan(d.adaptiveThreshold);
    expect(d.std).toBeGreaterThan(10);
  });

  it('decideFlatFill: تباين بين القنوات > 1 ⇒ الفرع tight بعتبة 7 (7-مقابل-10 مرصود)', () => {
    // الثقب: R يتناوب 204/210 وG/B ثابتان ⇒ stdR≈4.24 وstdG=stdB=0 ⇒
    // stdOfChannels=2 > 1 ⇒ tight/7؛ std≈2.45 < 7 ⇒ مسطحة تحت الفرع الضيّق
    const image = constantImage(64, 64, 200, 200, 200);
    for (let y = 13; y < 27; y++) {
      for (let x = 13; x < 27; x++) {
        image.rgba[(y * 64 + x) * 4] = (x + y) % 2 === 0 ? 204 : 210;
      }
    }
    const mask = hollowMask(64, 64, 10, 10, 20, 20, 13, 13, 14, 14);
    watchInput('flat-tight.image', image.rgba);
    watchInput('flat-tight.mask', mask.data);
    const d = decideFlatFill(image, mask);
    expect(d.stdR!).toBeGreaterThan(1);
    expect(d.stdR! - d.stdG!).toBeGreaterThan(1); // التباعد بين القنوات نفسها
    expect(d.stdOfChannels).toBeGreaterThan(1);
    expect(d.branch).toBe('tight');
    expect(d.adaptiveThreshold).toBe(7); // لا 10 — الفرع مرصود فعلاً
    expect(d.isFlat).toBe(true);
    // وسيط R: 98 عيّنة 204 و98 عيّنة 210 ⇒ الوسيط 210
    expect(d.fillColor).toEqual({ r: 210, g: 200, b: 200 });
  });

  it('fillFlatIfFlat: المسطحة ⇒ filled=true ومطابقة applySolidFill بلون القرار؛ وغير المسطحة ⇒ filled=false بمخزن جديد بتّياً مطابق', () => {
    const flat = constantImage(64, 64, 220, 215, 210);
    const hollow = hollowMask(64, 64, 10, 10, 20, 20, 13, 13, 14, 14);
    watchInput('fill-flat.image', flat.rgba);
    watchInput('fill-flat.mask', hollow.data);
    const res = fillFlatIfFlat(flat, hollow);
    expect(res.filled).toBe(true);
    expect(res.decision.isFlat).toBe(true);
    expect(res.decision.fillColor).toEqual({ r: 220, g: 215, b: 210 });
    const reference = applySolidFill(flat, hollow, res.decision.fillColor!);
    expect(bytesEqual(res.image.rgba, reference.rgba), 'التعبئة = solid-fill بلون الجوف').toBe(true);

    // غير المسطحة: filled=false، الصورة كما دخل بتّياً لكن بمخزن جديد (copy-on-write)
    const noisy = noisyHoleImage(5150, 160, 170, 180);
    watchInput('fill-noisy.image', noisy.rgba);
    const res2 = fillFlatIfFlat(noisy, hollow);
    expect(res2.filled).toBe(false);
    expect(res2.decision.isFlat).toBe(false);
    expect(bytesEqual(res2.image.rgba, noisy.rgba), 'غير المسطحة ⇒ الصورة كما دخل بتّياً').toBe(true);
    expect(res2.image.rgba).not.toBe(noisy.rgba); // مخزن جديد حتى عند عدم التغيير
  });

  // ─────────────────────────────────────────────────────────────────────
  // (15)-(16) قوانين المحرك العابرة للبطارية
  // ─────────────────────────────────────────────────────────────────────
  it('never-mutated: كل مدخلات البطارية (صور/أقنعة/رقع) لم تُطفَّر — NFR-T5-001', () => {
    expect(MUTATION_WATCH.length).toBeGreaterThanOrEqual(20); // السجل تغذّى فعلاً من البطارية
    for (const w of MUTATION_WATCH) {
      expect(bytesEqual(w.ref, w.copy), `المخزن المدخل "${w.label}" تطفَّر`).toBe(true);
    }
  });

  it('zero-network: الخناق مسلّح طوال نافذة البطارية — أي fetch يرمي بصوت عالٍ', () => {
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
  });

  // ─────────────────────────────────────────────────────────────────────
  // (17) مسار المخزن — FR-T5-009 (معاينة) على مشروع حقيقي
  // ─────────────────────────────────────────────────────────────────────
  it('store-path: مهمة traditional عبر الآلة المجمدة ⇒ مصنوع CANDIDATE ببصمته على القرص والأصل لم يُمسّ', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const beforeSha = sha256File(page.originalPath); // NFR-T5-001 — الأصل قبل أي كتابة

      // (1) إدراج المهمة: method='traditional' تُختم PENDING فوراً
      const job = insertCleanupJob(opened.db, {
        projectId: meta.id, pageId: page.id, scope: 'page', regionIds: [],
        intent: 'text-removal', method: 'traditional', imageHash: page.hash,
      });
      expect(job.method).toBe('traditional');
      expect(job.status).toBe('PENDING');
      expect(job.imageHash).toBe(page.hash);

      // (2) الآلة المجمدة: القفز المباشر PENDING→RUNNING مرفوض (الجدول هو
      //     الحكم) — المسار القانوني عبر READY ثم RUNNING
      expect(() => setCleanupJobStatus(opened.db, job.id, 'RUNNING')).toThrowError(/ILLEGAL_TRANSITION:PENDING>RUNNING/);
      setCleanupJobStatus(opened.db, job.id, 'READY');
      setCleanupJobStatus(opened.db, job.id, 'RUNNING');

      // (3) المحرك: فكّ الأصل الحقيقي ⇒ عملية solid-fill مقنَّنة ⇒ ترميز PNG
      const original = await decodeImagePng(new Uint8Array(readFileSync(page.originalPath)));
      expect(original.width).toBe(page.width);
      expect(original.height).toBe(page.height);
      watchInput('store.original', original.rgba);
      const mask = createMask(original.width, original.height);
      stampRect(mask, { x: 60, y: 80, w: 200, h: 150 }, true);
      watchInput('store.mask', mask.data);
      const result = await runTraditionalOp(original, mask, { op: 'solid-fill', color: { r: 250, g: 250, b: 250 } });
      expect(result.meta).toEqual({ op: 'solid-fill', affectedPx: 200 * 150, engineVersion: 1 });
      const png = await encodeImagePng(result.image);

      // (4) المصنوع: قرص + صف ببصمة واحدة (write-once)
      const artifact = storeCleanupArtifact(opened.db, projDir, {
        jobId: job.id, pageId: page.id, role: 'clean', png,
        width: result.image.width, height: result.image.height, inputHash: page.hash,
      });
      expect(artifact.status).toBe('CANDIDATE');
      const abs = join(projDir, artifact.filePath);
      expect(existsSync(abs)).toBe(true);
      expect(existsSync(`${abs}.tmp`)).toBe(false); // الكتابة الواحدة أزالت المؤقت
      expect(Buffer.from(readFileSync(abs)).equals(Buffer.from(png))).toBe(true);
      expect(artifact.sha256).toBe(createHash('sha256').update(png).digest('hex'));

      // (5) المهمة تصل CANDIDATE والحالة المقروءة تعرض المصنوع
      setCleanupJobStatus(opened.db, job.id, 'CANDIDATE');
      const state = readCleanupState(opened.db, page.id, meta.id);
      const jobRow = state.jobs.find((j) => j.id === job.id);
      expect(jobRow?.status).toBe('CANDIDATE');
      const artRow = state.artifacts.find((a) => a.id === artifact.id);
      expect(artRow).toBeDefined();
      expect(artRow?.status).toBe('CANDIDATE');
      expect(artRow?.sha256).toBe(artifact.sha256);
      expect(artRow?.filePath).toBe(artifact.filePath);
      expect(artRow?.role).toBe('clean');

      // (6) الأصل لم يُمسّ طوال المسار كله
      expect(sha256File(page.originalPath)).toBe(beforeSha);
    } finally {
      opened.db.close();
    }
  }, 90000);

  // ─────────────────────────────────────────────────────────────────────
  // (18) الرفض المصنَّف — قانون الأبعاد والقناع المعدوم وأكواد المدقق
  // ─────────────────────────────────────────────────────────────────────
  it('rejections: قانون الأبعاد + القناع المعدوم + المدقق النقي — رسائل مصنَّفة حرفياً', async () => {
    const image = synthImage(SYNTH_SEED + 14, 64, 64);
    const smallMask = blockMask(8, 8, 1, 1, 4, 4); // أبعاد مغايرة
    watchInput('rej.image', image.rgba);

    // (أ) قانون الأبعاد عبر الموزِّع: قناع 8×8 على صورة 64×64
    await expect(
      runTraditionalOp(image, smallMask, { op: 'solid-fill', color: { r: 1, g: 2, b: 3 } }),
    ).rejects.toThrow('TRADITIONAL_DIMS_MISMATCH:mask=8x8,image=64x64');

    // (ب) العمليات المقنَّنة ترفض القناع المعدوم (OP_MALFORMED@mask) — أربعها
    for (const op of [
      { op: 'solid-fill', color: { r: 1, g: 2, b: 3 } },
      { op: 'sampled-fill', color: { r: 1, g: 2, b: 3 } },
      { op: 'gradient-fill', from: { r: 0, g: 0, b: 0 }, to: { r: 1, g: 1, b: 1 }, a: { x: 0, y: 0 }, b: { x: 1, y: 1 } },
      { op: 'masked-blend', patch: image },
    ] as TraditionalOp[]) {
      await expect(runTraditionalOp(image, null, op)).rejects.toThrow('TRADITIONAL_OP_INVALID:OP_MALFORMED@mask');
    }

    // (ج) قناع غير معدوم لعملية غير مقنَّنة بأبعاد مغايرة ⇒ الصخب لا الصمت
    await expect(
      runTraditionalOp(image, smallMask, { op: 'clone-stamp', srcBox: { x: 2, y: 2, w: 4, h: 4 }, dstX: 8, dstY: 8 }),
    ).rejects.toThrow('TRADITIONAL_DIMS_MISMATCH:mask=8x8,image=64x64');
    // وبأبعاد مطابقة ⇒ مقبول (يُتجاهل بصمت قانوني — العملية غير مقنَّنة)
    const matchingMask = blockMask(64, 64, 1, 1, 2, 2);
    const okClone = await runTraditionalOp(image, matchingMask, {
      op: 'clone-stamp', srcBox: { x: 2, y: 2, w: 4, h: 4 }, dstX: 8, dstY: 8,
    });
    expect(okClone.meta.op).toBe('clone-stamp');

    // (د) قانون الأبعاد في الأفعال الخام: solid بقناع مغاير، maskedBlend برقعة مغايرة
    expect(() => applySolidFill(image, smallMask, { r: 1, g: 2, b: 3 })).toThrow('TRADITIONAL_DIMS_MISMATCH:mask=8x8,image=64x64');
    const smallPatch: ImagePatch = synthImage(SYNTH_SEED + 15, 8, 8);
    expect(() => maskedBlend(image, smallPatch, blockMask(64, 64, 0, 0, 2, 2))).toThrow('TRADITIONAL_DIMS_MISMATCH:patch=8x8,image=64x64');

    // (هـ) قانون بايتات الصورة: طول مغاير عن w·h·4
    const badBytes = { width: 64, height: 64, rgba: new Uint8Array(64 * 64 * 4 - 1) } as RgbaImage;
    await expect(
      runTraditionalOp(badBytes, null, { op: 'clone-stamp', srcBox: { x: 2, y: 2, w: 4, h: 4 }, dstX: 8, dstY: 8 }),
    ).rejects.toThrow(/TRADITIONAL_DIMS_MISMATCH:image\.rgba=\d+,expected=\d+/);

    // (و) المدقق النقي — أكواد مصنَّفة عبر الموزِّع (ترتيب deterministic)
    await expect(runTraditionalOp(image, null, { op: 'bogus' } as unknown as TraditionalOp)).rejects.toThrow('TRADITIONAL_OP_INVALID:OP_UNKNOWN@op');
    await expect(runTraditionalOp(image, null, {} as unknown as TraditionalOp)).rejects.toThrow('TRADITIONAL_OP_INVALID:OP_UNKNOWN@op');
    await expect(runTraditionalOp(image, null, { op: 'solid-fill' } as unknown as TraditionalOp)).rejects.toThrow('TRADITIONAL_OP_INVALID:OP_MALFORMED@color');
    await expect(runTraditionalOp(image, null, { op: 'solid-fill', color: { r: 300, g: 0, b: 0 } })).rejects.toThrow('TRADITIONAL_OP_INVALID:COLOR_INVALID@color');
    await expect(
      runTraditionalOp(image, null, { op: 'sampled-fill', sample: { x: 1, y: 1 }, color: { r: 2, g: 2, b: 2 } }),
    ).rejects.toThrow('TRADITIONAL_OP_INVALID:SAMPLE_ABSENT@sample');
    await expect(
      runTraditionalOp(image, null, {
        op: 'gradient-fill', from: { r: 0, g: 0, b: 0 }, to: { r: 1, g: 1, b: 1 }, a: { x: 5, y: 5 }, b: { x: 5, y: 5 },
      }),
    ).rejects.toThrow('TRADITIONAL_OP_INVALID:GRADIENT_DEGENERATE@b');
    await expect(runTraditionalOp(image, null, { op: 'color-correction' })).rejects.toThrow('TRADITIONAL_OP_INVALID:CORRECTION_ABSENT@correction');
    await expect(runTraditionalOp(image, null, { op: 'color-correction', hue: 999 })).rejects.toThrow('TRADITIONAL_OP_INVALID:CORRECTION_VALUE_INVALID@hue');
    const fullPatch: ImagePatch = synthImage(SYNTH_SEED + 16, 64, 64);
    await expect(
      runTraditionalOp(image, null, { op: 'alpha-composite', patch: fullPatch, left: 0, top: 0, opacity: 1.5 }),
    ).rejects.toThrow('TRADITIONAL_OP_INVALID:OPACITY_INVALID@opacity');
    await expect(
      runTraditionalOp(image, null, { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 4, h: 4 }, dstX: 61, dstY: 0 }),
    ).rejects.toThrow('TRADITIONAL_OP_INVALID:DST_OUT_OF_BOUNDS@dstX');
    await expect(
      runTraditionalOp(image, null, { op: 'region-crop', box: { x: 10, y: 10, w: 60, h: 60 } }),
    ).rejects.toThrow('TRADITIONAL_OP_INVALID:BOX_OUT_OF_BOUNDS@box');
    await expect(runTraditionalOp(image, null, { op: 'patch', patches: [] })).rejects.toThrow('TRADITIONAL_OP_INVALID:PATCHES_EMPTY@patches');
    await expect(
      runTraditionalOp(image, null, { op: 'edge-blend', patch: smallPatch, featherRadius: 2 }),
    ).rejects.toThrow('TRADITIONAL_OP_INVALID:PATCH_DIMS_INVALID@patch');
  }, 90000);
});
