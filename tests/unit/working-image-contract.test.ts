// ═══════════════════════════════════════════════════════════════════════════
// عقد صورة العمل — STAGE 05 · PHASE 14 · FR-T5-005 (S5-005 · الجلسة الثانية)
// ============================================================================
// اختبار العقد النقي src/shared/cleaning/workingImage.ts: حورية العقد صفر
// استيرادات (يستورد الاختبار العقد لذاته فقط — النقاء يُمسح ستاتيكياً في
// العدائي)، اتحاد أكواد الرفض التسعة حرفياً، الحدود المجمدة، مدقق المدخلات
// validateWorkingImageInput بوابة-بوابة (كل حقل فاسد ⇒ رمز الحقل الصحيح —
// لا انفجار أبداً)، workingImageCompose قانون «آخر مقبول يفوز داخل النطاق»
// وreplaceWithinBand الهوية البتّية (داخل النطاق = المرشح حرفياً، خارجه =
// القاع حرفياً، شامل alpha)، والحتمية النقية (نفس المدخلات ⇒ نفس البايتات).
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import {
  WORKING_IMAGE_BOUNDS,
  WORKING_IMAGE_ENGINE_VERSION,
  isBinaryBand,
  replaceWithinBand,
  validateWorkingImageInput,
  workingImageCompose,
} from '@shared/cleaning/workingImage';
import type {
  LiveArtifactRef,
  WorkingImagePageAnchor,
  WorkingImageRefusalCode,
} from '@shared/cleaning/workingImage';

// ── اللوحة المثبتة (لا RNG ولا ساعة — مرآة نمط العائلة) ──
const W = 8;
const H = 6;

/** لوحة أصل حتمية: بكسل (x,y) لون من أربع قيم دورية. */
function flatOriginal(w = W, h = H): Uint8Array<ArrayBuffer> {
  const d = new Uint8Array(new ArrayBuffer(w * h * 4));
  const palette = [[10, 20, 30, 255], [40, 50, 60, 255], [70, 80, 90, 255], [100, 110, 120, 255]];
  for (let i = 0; i < w * h; i++) {
    const c = palette[i % 4]!;
    d[i * 4] = c[0]!; d[i * 4 + 1] = c[1]!; d[i * 4 + 2] = c[2]!; d[i * 4 + 3] = c[3]!;
  }
  return d;
}

function anchor(data = flatOriginal()): WorkingImagePageAnchor {
  return { pageId: 'pg:test-01', width: W, height: H, originalRgba: { width: W, height: H, data } };
}

function artifact(
  artifactId: string,
  band: Uint8Array,
  rgba: Uint8Array,
): LiveArtifactRef & { rgba: { width: number; height: number; data: Uint8Array } } {
  return {
    artifactId, role: 'clean', sha256: 'a'.repeat(64), width: W, height: H, band,
    rgba: { width: W, height: H, data: rgba },
  };
}

// ── اتحاد الأكواد التسعة (المجمّد — الترتيب ترتيب بوابات المحرك) ──
const NINE_CODES: readonly WorkingImageRefusalCode[] = [
  'PAGE_NOT_FOUND', 'ARTIFACT_NOT_FOUND', 'ARTIFACT_NOT_LIVE', 'ARTIFACT_ROLE_UNSUPPORTED',
  'WORKING_DECODE_FAILED', 'WORKING_DIMS_MISMATCH', 'WORKING_SHA_MISMATCH',
  'WORKING_TOO_MANY_LIVE', 'WORKING_BOUNDS_INVALID',
];

describe('working-image contract · FR-T5-005 (S5-005 · Phase 14)', () => {
  it('يثبّت إصدار المحرك والحدود المجمدة', () => {
    // الطور 18 (تحكيم 18-3): 1 ← 2 — قانون المزج دخله بُعد ترتيب الأدوار
    // (رتبة الدور ثم created_at/id داخل الدور — 18-2)؛ الهوية الرجعية على
    // نطاق v1 (clean حصراً) مثبتة في الذهب (backwardIdentity — 8 نداءات
    // clean-only مطابقة بتّياً).
    expect(WORKING_IMAGE_ENGINE_VERSION).toBe(2);
    expect(WORKING_IMAGE_BOUNDS).toEqual({
      maskAlphaThreshold: 128,
      maxLiveArtifacts: 16,
      maxImageSidePx: 12000,
    });
  });

  it('اتحاد أكواد الرفض مغلق — تسعة حرفياً بالترتيب الملزم', () => {
    // كل كود فريد ولا كود خارج التسعة معلن (الاغلاق البنيوي للعقد)
    expect(new Set(NINE_CODES).size).toBe(9);
    expect(NINE_CODES).toContain('WORKING_SHA_MISMATCH');
    expect(NINE_CODES).not.toContain('SOMETHING_ELSE' as WorkingImageRefusalCode);
  });

  describe('validateWorkingImageInput — بوابة 9 المقدمة', () => {
    const good = { anchor: anchor(), liveArtifacts: [] as unknown[] };

    it('يقبل المدخل السليم (null = لا مشكلة)', () => {
      expect(validateWorkingImageInput(good)).toBeNull();
    });

    it('يرفض غير-الكائن وanchor المفقود', () => {
      expect(validateWorkingImageInput(null)).toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'input' });
      expect(validateWorkingImageInput(42)).toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'input' });
      expect(validateWorkingImageInput({ liveArtifacts: [] })).toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'anchor' });
    });

    it('يرفض pageId الفاسد', () => {
      const bad = { anchor: { ...anchor(), pageId: 'bad id!' }, liveArtifacts: [] };
      expect(validateWorkingImageInput(bad)).toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'anchor.pageId' });
    });

    it('يرفض الأبعاد غير الصحيحة والمتجاوزة للسقف', () => {
      for (const [field, value] of [['anchor.width', 0], ['anchor.width', 4.5], ['anchor.width', 12001]] as const) {
        const bad = { anchor: { ...anchor(), width: value as number }, liveArtifacts: [] };
        expect(validateWorkingImageInput(bad)).toEqual({ code: 'WORKING_BOUNDS_INVALID', field });
      }
      const badH = { anchor: { ...anchor(), height: -1 }, liveArtifacts: [] };
      expect(validateWorkingImageInput(badH)).toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'anchor.height' });
    });

    it('يرفض RGBA بأبعاد/طول لا يطابق', () => {
      const dimsBad = {
        anchor: { ...anchor(), originalRgba: { width: W + 1, height: H, data: flatOriginal() } },
        liveArtifacts: [],
      };
      expect(validateWorkingImageInput(dimsBad)).toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'anchor.originalRgba.dims' });
      const lenBad = {
        anchor: { ...anchor(), originalRgba: { width: W, height: H, data: new Uint8Array(7) } },
        liveArtifacts: [],
      };
      expect(validateWorkingImageInput(lenBad)).toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'anchor.originalRgba.data' });
    });

    it('يرفض liveArtifacts غير المصفوفة وفوق السقف', () => {
      expect(validateWorkingImageInput({ anchor: anchor(), liveArtifacts: 'no' }))
        .toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'liveArtifacts' });
      const tooMany = Array.from({ length: WORKING_IMAGE_BOUNDS.maxLiveArtifacts + 1 }, (_, i) => ({
        artifactId: `cart:${i}`, role: 'clean', sha256: 'a'.repeat(64),
        width: W, height: H, band: new Uint8Array(W * H),
      }));
      expect(validateWorkingImageInput({ anchor: anchor(), liveArtifacts: tooMany }))
        .toEqual({ code: 'WORKING_TOO_MANY_LIVE', field: 'liveArtifacts' });
    });

    it('يرفض المصنوع الفاسد حقل-حقل (id/role/sha/dims/band)', () => {
      const mk = (patch: Record<string, unknown>, idx = 0) => ({
        anchor: anchor(),
        liveArtifacts: [Object.assign(
          { artifactId: `cart:${idx}`, role: 'clean', sha256: 'a'.repeat(64), width: W, height: H, band: new Uint8Array(W * H) },
          patch,
        )],
      });
      expect(validateWorkingImageInput(mk({ artifactId: 'x y' })))
        .toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'liveArtifacts[0].artifactId' });
      // الطور 18 (تحكيم 18-1): دور repair صار داخل اتحاد المزج — الرفض
      // يثبّت الآن للأدوار الخارجة حصراً (mask/diff بلا منتج في الشجرة)
      expect(validateWorkingImageInput(mk({ role: 'mask' })))
        .toEqual({ code: 'ARTIFACT_ROLE_UNSUPPORTED', field: 'liveArtifacts[0].role' });
      expect(validateWorkingImageInput(mk({ role: 'diff' })))
        .toEqual({ code: 'ARTIFACT_ROLE_UNSUPPORTED', field: 'liveArtifacts[0].role' });
      // وrepair مقبول الآن (تحكيم 18-1 — المزج متعدد الأدوار)
      expect(validateWorkingImageInput(mk({ role: 'repair' }))).toBeNull();
      expect(validateWorkingImageInput(mk({ sha256: 'zz' })))
        .toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'liveArtifacts[0].sha256' });
      expect(validateWorkingImageInput(mk({ width: 1.5 })))
        .toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'liveArtifacts[0].dims' });
      expect(validateWorkingImageInput(mk({ band: new Uint8Array(3) })))
        .toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'liveArtifacts[0].band' });
      expect(validateWorkingImageInput({ anchor: anchor(), liveArtifacts: [17] }))
        .toEqual({ code: 'WORKING_BOUNDS_INVALID', field: 'liveArtifacts[0]' });
    });
  });

  describe('isBinaryBand', () => {
    it('يقبل الثنائي الصرف ويرفض أي قيمة أخرى', () => {
      expect(isBinaryBand(new Uint8Array([0, 1, 1, 0]))).toBe(true);
      expect(isBinaryBand(new Uint8Array([0, 2]))).toBe(false);
      expect(isBinaryBand(new Uint8Array([255]))).toBe(false);
    });
  });

  describe('replaceWithinBand — الهوية البتّية', () => {
    it('داخل النطاق = المرشح حرفياً (4 قنوات شاملة alpha)، خارجه = القاع حرفياً', () => {
      const base = flatOriginal();
      const cand = new Uint8Array(new ArrayBuffer(base.length));
      for (let i = 0; i < cand.length; i++) cand[i] = (i * 7) % 256;
      const band = new Uint8Array(new ArrayBuffer(W * H));
      band[0] = 1; band[5] = 1; band[W * H - 1] = 1; // ثلاثة بكسلات داخل
      const out = replaceWithinBand(base, cand, band);
      // الثلاثة الداخل: المرشح بتّياً
      for (const p of [0, 5, W * H - 1]) {
        for (let c = 0; c < 4; c++) {
          expect(out[p * 4 + c]).toBe(cand[p * 4 + c]);
        }
      }
      // كل الآخرين: القاع بتّياً
      for (let i = 0; i < W * H; i++) {
        if (band[i] !== 0) continue;
        for (let c = 0; c < 4; c++) {
          expect(out[i * 4 + c]).toBe(base[i * 4 + c]);
        }
      }
      // القاع لم يُمس (النسخ الداخلية)
      expect(base[0]).toBe(flatOriginal()[0]);
    });

    it('نطاق كامل ⇒ المرشح بأكمله', () => {
      const base = flatOriginal();
      const cand = new Uint8Array(new ArrayBuffer(base.length)).fill(9);
      const all = new Uint8Array(new ArrayBuffer(W * H)).fill(1);
      const out = replaceWithinBand(base, cand, all);
      expect(Array.from(out)).toEqual(Array.from(cand));
    });

    it('نطاق فارغ ⇒ القاع بأكمله (مرآة no-op المسموح)', () => {
      const base = flatOriginal();
      const out = replaceWithinBand(
        base,
        new Uint8Array(new ArrayBuffer(base.length)).fill(9),
        new Uint8Array(new ArrayBuffer(W * H)),
      );
      expect(Array.from(out)).toEqual(Array.from(base));
    });
  });

  describe('workingImageCompose — قانون المزج', () => {
    it('merged يعدّ كل مصنوع، والمخرج يتطابق مع الاستبدال المتسلسل', () => {
      const base = flatOriginal();
      const b1 = new Uint8Array(W * H); b1[1] = 1; b1[2] = 1;
      const b2 = new Uint8Array(W * H); b2[2] = 1; b2[3] = 1;
      const r1 = new Uint8Array(base.length).fill(1);
      const r2 = new Uint8Array(base.length).fill(2);
      const { data, merged } = workingImageCompose(anchor(base), [
        artifact('cart:a', b1, r1),
        artifact('cart:b', b2, r2),
      ]);
      expect(merged).toBe(2);
      // بكسل 1: b1 فقط ⇒ r1؛ بكسل 2: كلاهما ⇒ الأخير يفوز (r2)؛ بكسل 3: b2 فقط ⇒ r2
      expect(data[1 * 4]).toBe(1);
      expect(data[2 * 4]).toBe(2);
      expect(data[3 * 4]).toBe(2);
      expect(data[0 * 4]).toBe(base[0]);
    });

    it('حتمية نقية: نفس المدخلات ⇒ نفس البايتات (مرتين)', () => {
      const base = flatOriginal();
      const band = new Uint8Array(W * H); band[7] = 1;
      const r = new Uint8Array(base.length).fill(200);
      const a1 = workingImageCompose(anchor(base), [artifact('cart:x', band, r)]);
      const a2 = workingImageCompose(anchor(base), [artifact('cart:x', band, r)]);
      expect(a1.merged).toBe(a2.merged);
      expect(a1.data.length).toBe(a2.data.length);
      for (let i = 0; i < a1.data.length; i++) expect(a1.data[i]).toBe(a2.data[i]);
    });

    it('قائمة فارغة ⇒ الأصل حرفياً مع merged=0 (د2 — لا بناء من العدم)', () => {
      const base = flatOriginal();
      const { data, merged } = workingImageCompose(anchor(base), []);
      expect(merged).toBe(0);
      expect(Array.from(data)).toEqual(Array.from(base));
    });
  });
});
