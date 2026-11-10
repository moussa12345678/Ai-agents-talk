// مدقق أوامر المحرك التقليدي — STAGE 05 · PHASE 08 (FR-T5-008 · G08)
// عقد src/shared/cleaning/traditional.ts يُختبر حرفياً: البوابة (dims ثم الوسم) ثم
// الأعضاء العشرة واحداً واحداً — كل سلبي يطالب بكود مصنَّف {code, field} لا برسالة،
// وكل الحدود تُقارن بجداول مجمّدة (0..255 للألوان، 0..1 للعتامة، 0..100 للريش،
// 0.1..8 للسطوع، 0..8 للتشبع، -360..360 للصبغة). قاعدة الترتيب أول-مشكلة-تفوز
// مثبتة بتركيبات تحمل انتهاكين — الأسبق في ترتيب المدقق حصراً هو الذي يعود.
import { describe, expect, it } from 'vitest';
import {
  TRADITIONAL_ENGINE_VERSION,
  TRADITIONAL_BOUNDS,
  validateTraditionalOp,
  type ImagePatch,
  type Rgb,
  type TraditionalOp,
} from '@shared/cleaning/traditional';

/** أساس اختباري 4×4 — كل الاحتواءات تُفحص ضده (المؤشرات الصحيحة 0..3). */
const BASE = { width: 4, height: 4 };

/** لون سليم قاعدي — السلبيات تتفرع منه بحقل واحد معطوب حصراً. */
const COLOR: Rgb = { r: 12, g: 200, b: 255 };

/** رقعة RGBA بأبعادها — بايتات صفرية تكفي: المدقق يفحص الطول لا المحتوى. */
function patchOf(w: number, h: number): ImagePatch {
  return { width: w, height: h, rgba: new Uint8Array(w * h * 4) };
}

/** رفض متوقع — يضيق النتيجة إلى {code, field} ويفشل فوراً إن سلم الأمر. */
function rejection(op: unknown, dims: unknown = BASE): { code: string; field: string } {
  const res = validateTraditionalOp(op as TraditionalOp, dims as { width: number; height: number });
  if (res === null) throw new Error('expected rejection but the op passed validation');
  return { code: res.code, field: res.field };
}

/** قبول متوقع — null حرفياً (لا قيمة إرجاع أخرى في العقد). */
function acceptance(op: unknown, dims: unknown = BASE): void {
  const res = validateTraditionalOp(op as TraditionalOp, dims as { width: number; height: number });
  if (res !== null) throw new Error(`expected acceptance but got ${res.code}@${res.field}`);
}

// ---------- البوابة: الأبعاد ثم الوسم ----------
describe('مدقق المحرك التقليدي: بوابة الأبعاد والوسم', () => {
  it('dims-invalid: غير الكائن/الحقل الغائب والجدول الرقمي كله ⇒ DIMS_INVALID@dims — والحد 12000 شامل', () => {
    for (const dz of Object.freeze([null, 'nope', 42, [4, 4], {}, { width: 4 }, { height: 4 }])) {
      expect(rejection({ op: 'solid-fill', color: COLOR }, dz), `dims=${JSON.stringify(dz)}`).toEqual({ code: 'DIMS_INVALID', field: 'dims' });
    }
    // خط الحمل: 1e10 يمر Number.isInteger — فالسقف ≤12000 هو ما يمسكه:
    const BAD: readonly number[] = Object.freeze([0, -5, -0.5, NaN, 1.5, 12001, 2 ** 31, Infinity]);
    for (const v of BAD) {
      expect(rejection({ op: 'solid-fill', color: COLOR }, { width: v, height: 4 }).code, `width=${String(v)}`).toBe('DIMS_INVALID');
      expect(rejection({ op: 'solid-fill', color: COLOR }, { width: 4, height: v }).code, `height=${String(v)}`).toBe('DIMS_INVALID');
    }
    // الحدود الشاملة للطرفين: 1 وmaxSide كلاهما يمر (ضد العضو الأبسط):
    acceptance({ op: 'solid-fill', color: COLOR }, { width: 1, height: 1 });
    acceptance({ op: 'solid-fill', color: COLOR }, { width: TRADITIONAL_BOUNDS.maxSide, height: TRADITIONAL_BOUNDS.maxSide });
    expect(rejection({ op: 'solid-fill', color: COLOR }, { width: TRADITIONAL_BOUNDS.maxSide + 1, height: 4 }).code).toBe('DIMS_INVALID');
  });

  it('op-unknown: وسم مجهول/غائب/غير سلسلة والأمر غير الكائن ⇒ OP_UNKNOWN@op', () => {
    for (const bad of Object.freeze([null, 'str', 42, {}, { op: 7 }, { op: 'spray' }, { op: 'solid-fill ' }])) {
      expect(rejection(bad), `op=${JSON.stringify(bad)}`).toEqual({ code: 'OP_UNKNOWN', field: 'op' });
    }
  });

  it('ten-members-valid: الأعضاء العشرة كلهم سليمون ⇒ null — اتحاد مغلق حرفياً', () => {
    const TEN: readonly unknown[] = Object.freeze([
      { op: 'solid-fill', color: { r: 0, g: 128, b: 255 } },
      { op: 'sampled-fill', sample: { x: 3, y: 0 } },
      { op: 'gradient-fill', from: { r: 0, g: 0, b: 0 }, to: { r: 255, g: 255, b: 255 }, a: { x: 0, y: 0 }, b: { x: 3, y: 3 } },
      { op: 'color-correction', brightness: 1.2, saturation: 0.8, hue: -15, tint: COLOR },
      { op: 'alpha-composite', patch: patchOf(2, 2), left: 2, top: 2, opacity: 0.85 },
      { op: 'edge-blend', patch: patchOf(4, 4), featherRadius: 12 },
      { op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 2, h: 2 }, dstX: 2, dstY: 2 },
      { op: 'masked-blend', patch: patchOf(4, 4), featherRadius: 5 },
      { op: 'region-crop', box: { x: 1, y: 1, w: 3, h: 3 } },
      { op: 'patch', patches: [{ patch: patchOf(1, 1), left: 0, top: 0 }, { patch: patchOf(2, 2), left: 2, top: 1 }] },
    ]);
    for (const op of TEN) acceptance(op);
    expect(TEN).toHaveLength(10); // عشرة أعضاء حرفياً — إضافة/حذف كسر للعقد
  });

  it('engine-version-stamp: TRADITIONAL_ENGINE_VERSION === 1 حرفياً', () => {
    expect(TRADITIONAL_ENGINE_VERSION).toBe(1);
  });
});

// ---------- solid-fill وsampled-fill ----------
describe('مدقق المحرك التقليدي: solid-fill وsampled-fill', () => {
  it('solid-color-invalid: الحاوية الغائبة/الخاطئة ⇒ OP_MALFORMED@color والمكوّنات ⇒ COLOR_INVALID@color', () => {
    for (const color of Object.freeze([undefined, 42, null, []])) {
      expect(rejection({ op: 'solid-fill', color }).code, `color=${JSON.stringify(color) ?? 'undefined'}`).toBe('OP_MALFORMED');
      expect(rejection({ op: 'solid-fill', color })).toEqual({ code: 'OP_MALFORMED', field: 'color' });
    }
    for (const color of Object.freeze([{ r: -1, g: 0, b: 0 }, { r: 0, g: 256, b: 0 }, { r: 0, g: 0, b: 1.5 }, { r: NaN, g: 0, b: 0 }, { r: 1, g: 1 }])) {
      expect(rejection({ op: 'solid-fill', color })).toEqual({ code: 'COLOR_INVALID', field: 'color' });
    }
    acceptance({ op: 'solid-fill', color: { r: 0, g: 0, b: 0 } }); // الحدود الشاملة
    acceptance({ op: 'solid-fill', color: { r: 255, g: 255, b: 255 } });
  });

  it('sampled-exactly-one-of: الاثنان معاً أو لا أحد ⇒ SAMPLE_ABSENT@sample', () => {
    expect(rejection({ op: 'sampled-fill', sample: { x: 0, y: 0 }, color: COLOR })).toEqual({ code: 'SAMPLE_ABSENT', field: 'sample' });
    expect(rejection({ op: 'sampled-fill' })).toEqual({ code: 'SAMPLE_ABSENT', field: 'sample' });
    expect(rejection({ op: 'sampled-fill', sample: undefined, color: undefined }).code).toBe('SAMPLE_ABSENT');
  });

  it('sampled-leaf-negatives: الحاوية ⇒ OP_MALFORMED@sample والمؤشر ⇒ SAMPLE_OUT_OF_BOUNDS@sample واللون ⇒ COLOR_INVALID@color', () => {
    expect(rejection({ op: 'sampled-fill', sample: null })).toEqual({ code: 'OP_MALFORMED', field: 'sample' });
    expect(rejection({ op: 'sampled-fill', sample: 'nope' })).toEqual({ code: 'OP_MALFORMED', field: 'sample' });
    // سلوك هابط موثق: المكوّن الغائب من النقطة يُصنَّف بكود النقطة النوعي لا بالمالفورمد:
    for (const sample of Object.freeze([{ x: 4, y: 0 }, { x: 0, y: -1 }, { x: 0.5, y: 0 }, { x: 0, y: NaN }, { x: 1 }])) {
      expect(rejection({ op: 'sampled-fill', sample })).toEqual({ code: 'SAMPLE_OUT_OF_BOUNDS', field: 'sample' });
    }
    expect(rejection({ op: 'sampled-fill', color: { r: 999, g: 0, b: 0 } })).toEqual({ code: 'COLOR_INVALID', field: 'color' });
    acceptance({ op: 'sampled-fill', sample: { x: 3, y: 3 } }); // الزاوية الشاملة للطرفين
    acceptance({ op: 'sampled-fill', color: COLOR });
  });
});

// ---------- gradient-fill ----------
describe('مدقق المحرك التقليدي: gradient-fill', () => {
  const GRAD = { op: 'gradient-fill', from: COLOR, to: { r: 1, g: 2, b: 3 }, a: { x: 0, y: 0 }, b: { x: 3, y: 3 } };

  it('gradient-containers-colors: الحاويات الأربع ⇒ OP_MALFORMED@field واللونان ⇒ COLOR_INVALID@from/to', () => {
    expect(rejection({ ...GRAD, from: 5 })).toEqual({ code: 'OP_MALFORMED', field: 'from' });
    expect(rejection({ ...GRAD, to: null })).toEqual({ code: 'OP_MALFORMED', field: 'to' });
    expect(rejection({ ...GRAD, a: 'x' })).toEqual({ code: 'OP_MALFORMED', field: 'a' });
    expect(rejection({ ...GRAD, b: [] })).toEqual({ code: 'OP_MALFORMED', field: 'b' });
    expect(rejection({ ...GRAD, from: { r: -1, g: 0, b: 0 } })).toEqual({ code: 'COLOR_INVALID', field: 'from' });
    expect(rejection({ ...GRAD, to: { r: 0, g: 300, b: 0 } })).toEqual({ code: 'COLOR_INVALID', field: 'to' });
    acceptance(GRAD);
  });

  it('gradient-degenerate: a≡b ⇒ GRADIENT_DEGENERATE@b — ويُفحص قبل الاحتواء (نص القاعدة)', () => {
    expect(rejection({ ...GRAD, a: { x: 1, y: 1 }, b: { x: 1, y: 1 } })).toEqual({ code: 'GRADIENT_DEGENERATE', field: 'b' });
    // النقطتان خارج الأساس لكن التمايز أسبق في الترتيب — التمايز يفوز:
    expect(rejection({ ...GRAD, a: { x: 9, y: 9 }, b: { x: 9, y: 9 } })).toEqual({ code: 'GRADIENT_DEGENERATE', field: 'b' });
  });

  it('gradient-points-oob: a ثم b ⇒ GRADIENT_POINT_OUT_OF_BOUNDS@a/@b — والعشري/الغائب كذلك', () => {
    for (const a of Object.freeze([{ x: 4, y: 0 }, { x: 0, y: 4 }, { x: 0.5, y: 0 }, { x: 0, y: NaN }, { y: 0 }])) {
      expect(rejection({ ...GRAD, a })).toEqual({ code: 'GRADIENT_POINT_OUT_OF_BOUNDS', field: 'a' });
    }
    expect(rejection({ ...GRAD, b: { x: -1, y: 0 } })).toEqual({ code: 'GRADIENT_POINT_OUT_OF_BOUNDS', field: 'b' });
    expect(rejection({ ...GRAD, b: { x: 0, y: 3.5 } })).toEqual({ code: 'GRADIENT_POINT_OUT_OF_BOUNDS', field: 'b' });
    acceptance({ ...GRAD, b: { x: 3, y: 0 } }); // بعد إصلاح a/b داخل الأساس
  });
});

// ---------- color-correction ----------
describe('مدقق المحرك التقليدي: color-correction', () => {
  it('correction-absent-and-value-bounds: الغائب كلياً ⇒ CORRECTION_ABSENT — وكل نطاق ⇒ كوده النوعي على حقله', () => {
    expect(rejection({ op: 'color-correction' })).toEqual({ code: 'CORRECTION_ABSENT', field: 'correction' });
    expect(rejection({ op: 'color-correction', brightness: undefined, saturation: undefined, hue: undefined, tint: undefined }).code).toBe('CORRECTION_ABSENT');
    // brightness: [0.1, 8] شامل الطرفين — العشري خارج النطاق واللا-محدود كله مرفوض:
    for (const v of Object.freeze([0.09, 8.01, NaN, Infinity])) {
      expect(rejection({ op: 'color-correction', brightness: v })).toEqual({ code: 'CORRECTION_VALUE_INVALID', field: 'brightness' });
    }
    for (const v of Object.freeze([-0.01, 8.01, NaN])) {
      expect(rejection({ op: 'color-correction', saturation: v })).toEqual({ code: 'CORRECTION_VALUE_INVALID', field: 'saturation' });
    }
    for (const v of Object.freeze([-360.5, 360.5, NaN])) {
      expect(rejection({ op: 'color-correction', hue: v })).toEqual({ code: 'CORRECTION_VALUE_INVALID', field: 'hue' });
    }
    // تثبيت انحدار الحسم المركزي 08-12/G10-GOLD1: hue الكسري داخل النطاق كان يمر
    // المدقق النقي ثم يفجر بلا تصنيف داخل sharp ("Expected number for hue but
    // received 0.5") — الآن يُرفض مصنَّفاً عند البوابة نفسها (isIntegerInRange).
    for (const v of Object.freeze([0.5, -0.5, 179.25])) {
      expect(rejection({ op: 'color-correction', hue: v })).toEqual({ code: 'CORRECTION_VALUE_INVALID', field: 'hue' });
    }
    // الحدود الشاملة للطرفين الثلاثة:
    acceptance({ op: 'color-correction', brightness: 0.1 });
    acceptance({ op: 'color-correction', brightness: 8 });
    acceptance({ op: 'color-correction', saturation: 0 });
    acceptance({ op: 'color-correction', saturation: 8 });
    acceptance({ op: 'color-correction', hue: -360 });
    acceptance({ op: 'color-correction', hue: 360 });
  });

  it('correction-tint: الحاوية ⇒ OP_MALFORMED@tint والمكوّنات ⇒ COLOR_INVALID@tint — والأربعة معاً تمر', () => {
    expect(rejection({ op: 'color-correction', tint: 5 })).toEqual({ code: 'OP_MALFORMED', field: 'tint' });
    expect(rejection({ op: 'color-correction', tint: { r: 0, g: 0, b: 256 } })).toEqual({ code: 'COLOR_INVALID', field: 'tint' });
    acceptance({ op: 'color-correction', tint: COLOR });
    acceptance({ op: 'color-correction', brightness: 1, saturation: 1, hue: 0, tint: COLOR });
  });
});

// ---------- alpha-composite وpatch (آلية الرقع المشتركة) ----------
describe('مدقق المحرك التقليدي: alpha-composite وpatch', () => {
  const AC = { op: 'alpha-composite', patch: patchOf(2, 2), left: 0, top: 0 };

  it('alpha-malformed-and-patch-dims-bytes: الغياب ⇒ OP_MALFORMED — الأبعاد ⇒ PATCH_DIMS_INVALID والبايتات ⇒ PATCH_BYTES_INVALID@patch.rgba', () => {
    expect(rejection({ ...AC, left: undefined })).toEqual({ code: 'OP_MALFORMED', field: 'left' });
    expect(rejection({ ...AC, top: undefined })).toEqual({ code: 'OP_MALFORMED', field: 'top' });
    expect(rejection({ op: 'alpha-composite', left: 0, top: 0 })).toEqual({ code: 'OP_MALFORMED', field: 'patch' });
    expect(rejection({ ...AC, patch: 'nope' })).toEqual({ code: 'OP_MALFORMED', field: 'patch' });
    // الأبعاد: 0/عشري/فوق السقف — تُفحص قبل البايتات:
    for (const dims of Object.freeze([{ width: 0, height: 2, rgba: new Uint8Array(8) }, { width: 1.5, height: 1, rgba: new Uint8Array(6) }, { width: 12001, height: 1, rgba: new Uint8Array(4) }])) {
      expect(rejection({ ...AC, patch: dims })).toEqual({ code: 'PATCH_DIMS_INVALID', field: 'patch' });
    }
    // البايتات: الطول ≠ w*h*4 أو ليست رؤية ArrayBuffer (كائن مزوَّر بطول متطابق):
    expect(rejection({ ...AC, patch: { width: 2, height: 2 } })).toEqual({ code: 'PATCH_BYTES_INVALID', field: 'patch.rgba' });
    expect(rejection({ ...AC, patch: { width: 2, height: 2, rgba: new Uint8Array(15) } })).toEqual({ code: 'PATCH_BYTES_INVALID', field: 'patch.rgba' });
    expect(rejection({ ...AC, patch: { width: 2, height: 2, rgba: { length: 16 } } })).toEqual({ code: 'PATCH_BYTES_INVALID', field: 'patch.rgba' });
    expect(rejection({ ...AC, patch: { width: 2, height: 2, rgba: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } })).toEqual({ code: 'PATCH_BYTES_INVALID', field: 'patch.rgba' });
  });

  it('alpha-opacity-and-placement: النطاق [0,1] شامل ⇒ OPACITY_INVALID — والتموضع الكامل ⇒ PATCH_OUT_OF_BOUNDS@left/top', () => {
    for (const v of Object.freeze([-0.01, 1.01, NaN])) {
      expect(rejection({ ...AC, opacity: v })).toEqual({ code: 'OPACITY_INVALID', field: 'opacity' });
    }
    acceptance({ ...AC, opacity: 0 }); // شامل الطرفين
    acceptance({ ...AC, opacity: 1 });
    acceptance({ ...AC, opacity: 0.5 });
    // رقعة 2×2 على أساس 4×4: left/top ∈ 0..2 حصراً — 3 أو سالب أو عشري ⇒ خروج:
    expect(rejection({ ...AC, left: 3 })).toEqual({ code: 'PATCH_OUT_OF_BOUNDS', field: 'left' });
    expect(rejection({ ...AC, left: -1 })).toEqual({ code: 'PATCH_OUT_OF_BOUNDS', field: 'left' });
    expect(rejection({ ...AC, left: 0.5 })).toEqual({ code: 'PATCH_OUT_OF_BOUNDS', field: 'left' });
    expect(rejection({ ...AC, top: 3 })).toEqual({ code: 'PATCH_OUT_OF_BOUNDS', field: 'top' });
    acceptance({ ...AC, left: 2, top: 2 }); // الاحتواء الكامل الحدي: 2+2=4
    acceptance({ op: 'alpha-composite', patch: patchOf(4, 4), left: 0, top: 0, opacity: 0.85 });
  });

  it('patch-list-shape: ليس مصفوفة/فارغ/فوق السقف ⇒ OP_MALFORMED/PATCHES_EMPTY/PATCH_COUNT_EXCEEDED — والحد 64 شامل', () => {
    expect(rejection({ op: 'patch', patches: 'nope' })).toEqual({ code: 'OP_MALFORMED', field: 'patches' });
    expect(rejection({ op: 'patch' })).toEqual({ code: 'OP_MALFORMED', field: 'patches' });
    expect(rejection({ op: 'patch', patches: [] })).toEqual({ code: 'PATCHES_EMPTY', field: 'patches' });
    const entry = () => ({ patch: patchOf(1, 1), left: 0, top: 0 });
    const sixtyFour = Array.from({ length: TRADITIONAL_BOUNDS.patchCountMax }, entry);
    acceptance({ op: 'patch', patches: sixtyFour }); // السقف نفسه يمر
    expect(rejection({ op: 'patch', patches: [...sixtyFour, entry()] })).toEqual({ code: 'PATCH_COUNT_EXCEEDED', field: 'patches' }); // 65
  });

  it('patch-entry-indexed-fields: الغياب/الأبعاد/البايتات/التموضع بحقول مفهرسة حرفياً patches[i].*', () => {
    const good = { patch: patchOf(1, 1), left: 0, top: 0 };
    expect(rejection({ op: 'patch', patches: [null] })).toEqual({ code: 'OP_MALFORMED', field: 'patches[0]' });
    expect(rejection({ op: 'patch', patches: [{ left: 0, top: 0 }] })).toEqual({ code: 'OP_MALFORMED', field: 'patches[0].patch' });
    expect(rejection({ op: 'patch', patches: [{ patch: patchOf(1, 1), top: 0 }] })).toEqual({ code: 'OP_MALFORMED', field: 'patches[0].left' });
    expect(rejection({ op: 'patch', patches: [{ patch: patchOf(1, 1), left: 0 }] })).toEqual({ code: 'OP_MALFORMED', field: 'patches[0].top' });
    expect(rejection({ op: 'patch', patches: [good, { patch: { width: 0, height: 1, rgba: new Uint8Array(4) }, left: 0, top: 0 }] })).toEqual({ code: 'PATCH_DIMS_INVALID', field: 'patches[1].patch' });
    expect(rejection({ op: 'patch', patches: [good, { patch: { width: 1, height: 1, rgba: new Uint8Array(3) }, left: 0, top: 0 }] })).toEqual({ code: 'PATCH_BYTES_INVALID', field: 'patches[1].patch.rgba' });
    expect(rejection({ op: 'patch', patches: [good, good, { patch: patchOf(2, 2), left: 3, top: 0 }] })).toEqual({ code: 'PATCH_OUT_OF_BOUNDS', field: 'patches[2].left' });
    expect(rejection({ op: 'patch', patches: [good, good, { patch: patchOf(2, 2), left: 0, top: 3 }] })).toEqual({ code: 'PATCH_OUT_OF_BOUNDS', field: 'patches[2].top' });
    acceptance({ op: 'patch', patches: [good, { patch: patchOf(2, 2), left: 2, top: 2 }] });
  });
});

// ---------- edge-blend وmasked-blend (رقعة كاملة السطح) ----------
describe('مدقق المحرك التقليدي: edge-blend وmasked-blend', () => {
  it('edge-blend: الريش الغائب ⇒ OP_MALFORMED — والنطاق [0,100] صحيحاً ⇒ FEATHER_RADIUS_INVALID — والتساوي مع الأساس إلزامي', () => {
    expect(rejection({ op: 'edge-blend', patch: patchOf(4, 4) })).toEqual({ code: 'OP_MALFORMED', field: 'featherRadius' });
    // الريش يُفحص قبل الرقعة: كلاهما غائب ⇒ المالفورمد على الريش لا على الرقعة:
    expect(rejection({ op: 'edge-blend' })).toEqual({ code: 'OP_MALFORMED', field: 'featherRadius' });
    for (const v of Object.freeze([-1, 101, 2.5, NaN])) {
      expect(rejection({ op: 'edge-blend', patch: patchOf(4, 4), featherRadius: v })).toEqual({ code: 'FEATHER_RADIUS_INVALID', field: 'featherRadius' });
    }
    acceptance({ op: 'edge-blend', patch: patchOf(4, 4), featherRadius: 0 }); // شامل الطرفين
    acceptance({ op: 'edge-blend', patch: patchOf(4, 4), featherRadius: 100 });
    // متطلب التساوي حرفياً: PATCH_DIMS_INVALID@patch = الأبعاد يجب أن تساوي الأساس:
    expect(rejection({ op: 'edge-blend', patch: patchOf(3, 4), featherRadius: 5 })).toEqual({ code: 'PATCH_DIMS_INVALID', field: 'patch' });
    expect(rejection({ op: 'edge-blend', patch: patchOf(4, 3), featherRadius: 5 })).toEqual({ code: 'PATCH_DIMS_INVALID', field: 'patch' });
    expect(rejection({ op: 'edge-blend', patch: patchOf(2, 2), featherRadius: 5 })).toEqual({ code: 'PATCH_DIMS_INVALID', field: 'patch' });
    // البايتات تُفحص قبل التساوي:
    expect(rejection({ op: 'edge-blend', patch: { width: 4, height: 4, rgba: new Uint8Array(10) }, featherRadius: 5 })).toEqual({ code: 'PATCH_BYTES_INVALID', field: 'patch.rgba' });
  });

  it('masked-blend: الريش اختياري (الغائب يمر) — والحاضر يخضع لـ[0,100] — والتساوي مع الأساس كذلك إلزامي', () => {
    acceptance({ op: 'masked-blend', patch: patchOf(4, 4) }); // بلا ريش أصلاً
    acceptance({ op: 'masked-blend', patch: patchOf(4, 4), featherRadius: 0 });
    acceptance({ op: 'masked-blend', patch: patchOf(4, 4), featherRadius: 100 });
    expect(rejection({ op: 'masked-blend', patch: patchOf(4, 4), featherRadius: 101 })).toEqual({ code: 'FEATHER_RADIUS_INVALID', field: 'featherRadius' });
    expect(rejection({ op: 'masked-blend', patch: patchOf(4, 4), featherRadius: 2.5 })).toEqual({ code: 'FEATHER_RADIUS_INVALID', field: 'featherRadius' });
    expect(rejection({ op: 'masked-blend', patch: patchOf(3, 4), featherRadius: 5 })).toEqual({ code: 'PATCH_DIMS_INVALID', field: 'patch' });
    // الريش غير الملزم هنا: غياب الرقعة يظهر — لا حارس ريش قبلها:
    expect(rejection({ op: 'masked-blend' })).toEqual({ code: 'OP_MALFORMED', field: 'patch' });
  });
});

// ---------- clone-stamp وregion-crop ----------
describe('مدقق المحرك التقليدي: clone-stamp وregion-crop', () => {
  it('clone-stamp: الحاويات ⇒ OP_MALFORMED — الصندوق ⇒ BOX_INVALID/BOX_OUT_OF_BOUNDS — والمقصد ⇒ DST_OUT_OF_BOUNDS@dstX/dstY', () => {
    expect(rejection({ op: 'clone-stamp', dstX: 0, dstY: 0 })).toEqual({ code: 'OP_MALFORMED', field: 'srcBox' });
    expect(rejection({ op: 'clone-stamp', srcBox: null, dstX: 0, dstY: 0 })).toEqual({ code: 'OP_MALFORMED', field: 'srcBox' });
    expect(rejection({ op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 2, h: 2 }, dstY: 0 })).toEqual({ code: 'OP_MALFORMED', field: 'dstX' });
    expect(rejection({ op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 2, h: 2 }, dstX: 0 })).toEqual({ code: 'OP_MALFORMED', field: 'dstY' });
    for (const box of Object.freeze([{ x: -1, y: 0, w: 2, h: 2 }, { x: 0, y: -1, w: 2, h: 2 }, { x: 0, y: 0, w: 0, h: 2 }, { x: 0, y: 0, w: 2, h: 0 }, { x: 0.5, y: 0, w: 2, h: 2 }, { x: 0, y: 0, w: 2.5, h: 2 }])) {
      expect(rejection({ op: 'clone-stamp', srcBox: box, dstX: 0, dstY: 0 })).toEqual({ code: 'BOX_INVALID', field: 'srcBox' });
    }
    expect(rejection({ op: 'clone-stamp', srcBox: { x: 3, y: 0, w: 2, h: 2 }, dstX: 0, dstY: 0 })).toEqual({ code: 'BOX_OUT_OF_BOUNDS', field: 'srcBox' }); // 3+2=5>4
    expect(rejection({ op: 'clone-stamp', srcBox: { x: 0, y: 3, w: 2, h: 2 }, dstX: 0, dstY: 0 })).toEqual({ code: 'BOX_OUT_OF_BOUNDS', field: 'srcBox' });
    const box = { x: 0, y: 0, w: 2, h: 2 };
    expect(rejection({ op: 'clone-stamp', srcBox: box, dstX: 3, dstY: 0 })).toEqual({ code: 'DST_OUT_OF_BOUNDS', field: 'dstX' }); // 0..2
    expect(rejection({ op: 'clone-stamp', srcBox: box, dstX: -1, dstY: 0 })).toEqual({ code: 'DST_OUT_OF_BOUNDS', field: 'dstX' });
    expect(rejection({ op: 'clone-stamp', srcBox: box, dstX: 0.5, dstY: 0 })).toEqual({ code: 'DST_OUT_OF_BOUNDS', field: 'dstX' });
    expect(rejection({ op: 'clone-stamp', srcBox: box, dstX: 0, dstY: 3 })).toEqual({ code: 'DST_OUT_OF_BOUNDS', field: 'dstY' });
    acceptance({ op: 'clone-stamp', srcBox: box, dstX: 2, dstY: 2 }); // الحد الشامل
    acceptance({ op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 4, h: 4 }, dstX: 0, dstY: 0 }); // الصندوق الكامل
  });

  it('region-crop: الحاوية ⇒ OP_MALFORMED@box — والصندوق ⇒ BOX_INVALID ثم BOX_OUT_OF_BOUNDS — والاحتواء الشامل يمر', () => {
    expect(rejection({ op: 'region-crop' })).toEqual({ code: 'OP_MALFORMED', field: 'box' });
    expect(rejection({ op: 'region-crop', box: 'x' })).toEqual({ code: 'OP_MALFORMED', field: 'box' });
    for (const bad of Object.freeze([{ x: 0, y: 0, w: 0, h: 2 }, { x: 0, y: 0, w: 2, h: -1 }, { x: -1, y: 0, w: 2, h: 2 }, { x: 0, y: 1.5, w: 2, h: 2 }])) {
      expect(rejection({ op: 'region-crop', box: bad })).toEqual({ code: 'BOX_INVALID', field: 'box' });
    }
    expect(rejection({ op: 'region-crop', box: { x: 2, y: 0, w: 3, h: 2 } })).toEqual({ code: 'BOX_OUT_OF_BOUNDS', field: 'box' }); // 2+3=5>4
    expect(rejection({ op: 'region-crop', box: { x: 0, y: 2, w: 2, h: 3 } })).toEqual({ code: 'BOX_OUT_OF_BOUNDS', field: 'box' });
    acceptance({ op: 'region-crop', box: { x: 1, y: 1, w: 3, h: 3 } }); // 1+3=4 — شامل
    acceptance({ op: 'region-crop', box: { x: 0, y: 0, w: 4, h: 4 } });
  });
});

// ---------- أول مشكلة تفوز: الترتيب deterministic ----------
describe('مدقق المحرك التقليدي: أول مشكلة تفوز', () => {
  it('first-issue-wins: تركيبات انتهاكين — الأسبق في ترتيب المدقق حصراً هو الذي يعود', () => {
    // البوابة: الأبعاد قبل الوسم — حتى مع وسم مجهول:
    expect(rejection({ op: 'bogus' }, { width: 0, height: 4 })).toEqual({ code: 'DIMS_INVALID', field: 'dims' });
    // الوسم قبل الأوراق — حتى مع لون فاسد:
    expect(rejection({ op: 'nope', color: 5 })).toEqual({ code: 'OP_UNKNOWN', field: 'op' });
    // gradient: اللون قبل التمايز قبل الاحتواء:
    expect(rejection({ op: 'gradient-fill', from: { r: -1, g: 0, b: 0 }, to: COLOR, a: { x: 99, y: 99 }, b: { x: 0, y: 0 } })).toEqual({ code: 'COLOR_INVALID', field: 'from' });
    expect(rejection({ op: 'gradient-fill', from: COLOR, to: COLOR, a: { x: 99, y: 99 }, b: { x: 99, y: 99 } })).toEqual({ code: 'GRADIENT_DEGENERATE', field: 'b' });
    // color-correction: brightness قبل saturation:
    expect(rejection({ op: 'color-correction', brightness: 99, saturation: -5 })).toEqual({ code: 'CORRECTION_VALUE_INVALID', field: 'brightness' });
    // alpha-composite: البايتات قبل العتامة قبل التموضع:
    expect(rejection({ op: 'alpha-composite', patch: { width: 2, height: 2, rgba: new Uint8Array(4) }, left: 99, top: 99, opacity: 9 })).toEqual({ code: 'PATCH_BYTES_INVALID', field: 'patch.rgba' });
    expect(rejection({ op: 'alpha-composite', patch: patchOf(2, 2), left: 99, top: 99, opacity: 9 })).toEqual({ code: 'OPACITY_INVALID', field: 'opacity' });
    // clone-stamp: الصندوق قبل المقصد:
    expect(rejection({ op: 'clone-stamp', srcBox: { x: 0, y: 0, w: 0, h: 2 }, dstX: 99, dstY: 0 })).toEqual({ code: 'BOX_INVALID', field: 'srcBox' });
    // patch: العنصر الأسبق في القائمة يفوز:
    expect(rejection({ op: 'patch', patches: [{ patch: patchOf(2, 2), left: 3, top: 0 }, { left: 0, top: 0 }] })).toEqual({ code: 'PATCH_OUT_OF_BOUNDS', field: 'patches[0].left' });
  });
});
