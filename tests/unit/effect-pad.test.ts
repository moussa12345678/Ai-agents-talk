// اختبارات وحدة حشية التأثير — PHASE 14 · C03/D02 (tests/unit/effect-pad.test.ts عند الهبوط)
// ------------------------------------------------------------------------
// مسودة P14-D02 (حاضنة drafts/): 12 it بقيم حرفية من P14-C03 §7 — نفس أرقام
// سائق drafts/verify-effectPad.ts حرفياً (تسامح ±3/±5 = تقدير شبكة الراستر؛
// الشاهد المرجعي للهوية: drafts/verify-effectPad.out.txt — PASS 23/23).
// تخضرّ بمجرد هبوط جرد الوحدة (src/shared/typesetting/effectPad.ts بجرة
// استيرادها الأولى — بقية الاستيرادات @shared جاهزة أصلاً). نمط
// bubbleShape.test.ts: Math فقط — بلا ShapingService/WASM/خطوط.
// lean: counterTransform بقيت خاصة (تكليف D02 يسرد effectPadOf/mergePad/
// effectAwareQuad) فاختبارات C03 §7-10/11/13/15/16 تُغطى عملياً عبر
// effectAwareQuad — دوران الشريط وتقديره في it 12 (raster لا يعتمد على
// كشف داخلي للتحويل).
import { describe, expect, it } from 'vitest';
import { effectAwareQuad, effectPadOf, mergePad } from '@shared/typesetting/effectPad';
import { EMPTY_EFFECT_STACK } from '@shared/editor/ballon';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';
import type { Padding } from '@shared/typesetting/model';
import type { BBox } from '@shared/domain/types';
import type { WritableShape } from '@shared/typesetting/bubbleShape';

// ── كومات مرجعية (نفس القيم الحرفية لسائق D02) ───────────────────────────────
const outline = (widthPx: number): TextEffect => ({ kind: 'outline', color: '#000000', widthPx });
const hollowFx = (widthPx: number): TextEffect => ({ kind: 'hollow', color: '#000000', widthPx });
const glowFx = (blurPx: number): TextEffect => ({ kind: 'glow', color: '#000000', blurPx });
const shadowFx = (offsetX: number, offsetY: number, blurPx: number): TextEffect =>
  ({ kind: 'shadow', color: '#000000', offsetX, offsetY, blurPx });
const gradientFx = (): TextEffect => ({ kind: 'gradient', from: '#111111', to: '#eeeeee', angleDeg: 90 });
const mkStack = (effects: TextEffect[], rotationDeg = 0, scale = 1): TextEffectStack =>
  ({ effects, rotationDeg, scale });

const ZERO: Padding = { top: 0, right: 0, bottom: 0, left: 0 };
const pad = (top: number, right: number, bottom: number, left: number): Padding =>
  ({ top, right, bottom, left });
const BBOX: BBox = { x: 0, y: 0, w: 200, h: 100 };
const RECT: WritableShape = { kind: 'rect', w: 200, h: 100 };
const stripW = (p: Padding): number => BBOX.w - p.left - p.right;
const stripH = (p: Padding): number => BBOX.h - p.top - p.bottom;

describe('effectPad — عقد C03: حشية التأثير + التناظر المضاد (مسودة D02)', () => {
  it('١ · بلا كومة (null/undefined/EMPTY_EFFECT_STACK) ⇒ {0,0,0,0}', () => {
    expect(effectPadOf(null)).toStrictEqual(ZERO);
    expect(effectPadOf(undefined)).toStrictEqual(ZERO);
    expect(effectPadOf(EMPTY_EFFECT_STACK)).toStrictEqual(ZERO);
  });

  it('٢ · outline w=4/8/12 ⇒ {2,2,2,2}/{4,4,4,4}/{6,6,6,6}', () => {
    expect(effectPadOf(mkStack([outline(4)]))).toStrictEqual(pad(2, 2, 2, 2));
    expect(effectPadOf(mkStack([outline(8)]))).toStrictEqual(pad(4, 4, 4, 4));
    expect(effectPadOf(mkStack([outline(12)]))).toStrictEqual(pad(6, 6, 6, 6));
  });

  it('٣ · hollow w=4 ⇒ {2,2,2,2} — تصحيح الحقيقة المؤسِّسة IMPH-14-2', () => {
    expect(effectPadOf(mkStack([hollowFx(4)]))).toStrictEqual(pad(2, 2, 2, 2));
  });

  it('٤ · shadow(3,3)+blur6 ⇒ {T:6,R:9,B:9,L:6}', () => {
    expect(effectPadOf(mkStack([shadowFx(3, 3, 6)]))).toStrictEqual(pad(6, 9, 9, 6));
  });

  it('٥ · shadow(8,8)+blur12 ⇒ {T:12,R:20,B:20,L:12}', () => {
    expect(effectPadOf(mkStack([shadowFx(8, 8, 12)]))).toStrictEqual(pad(12, 20, 20, 12));
  });

  it('٦ · glow blur6/12 ⇒ منتظم {6,6,6,6}/{12,12,12,12}', () => {
    expect(effectPadOf(mkStack([glowFx(6)]))).toStrictEqual(pad(6, 6, 6, 6));
    expect(effectPadOf(mkStack([glowFx(12)]))).toStrictEqual(pad(12, 12, 12, 12));
  });

  it('٧ · gradient ⇒ {0,0,0,0} (المقيس 0/0/0/0 بالبت — R3)', () => {
    expect(effectPadOf(mkStack([gradientFx()]))).toStrictEqual(ZERO);
  });

  it('٨ · تكرار النوع ⇒ last-wins (byKind.set — effects.ts:103)', () => {
    expect(effectPadOf(mkStack([outline(12), outline(4)]))).toStrictEqual(pad(2, 2, 2, 2));
  });

  it('٩ · طبقات فاسدة (NaN/≤0/∞) ⇒ مساهمة 0 — بوابات المصيّر حرفياً', () => {
    expect(effectPadOf(mkStack([outline(NaN), glowFx(0)]))).toStrictEqual(ZERO);
    expect(effectPadOf(mkStack([outline(0), outline(-4), glowFx(NaN)]))).toStrictEqual(ZERO);
    expect(effectPadOf(mkStack([outline(Infinity)]))).toStrictEqual(ZERO);
  });

  it('١٠ · mergePad جهوي: {1,2,3,4}⊕{3,1,2,5} ⇒ {3,2,3,5} + لا-op مرجعي', () => {
    expect(mergePad(pad(1, 2, 3, 4), pad(3, 1, 2, 5))).toStrictEqual(pad(3, 2, 3, 5));
    const u: Padding = pad(4, 7, 2, 5);
    expect(mergePad(u, effectPadOf(null))).toBe(u); // هوية max(x,0)=x
  });

  it('١١ · الهوية: بلا كومة/EMPTY ⇒ نفس مرجع userPad (toBe — R1/R2)', () => {
    const userPad: Padding = pad(3, 5, 4, 2);
    expect(effectAwareQuad(null, BBOX, userPad, undefined)).toBe(userPad);
    expect(effectAwareQuad(null, BBOX, userPad, null)).toBe(userPad);
    expect(effectAwareQuad(null, BBOX, userPad, EMPTY_EFFECT_STACK)).toBe(userPad);
  });

  it('١٢ · التناظر المضاد: rect200×100@15 ⇒ شريط inscribed ≈193×52 (±3) · scale1.3 ⇒ ≈154×77 (±5)', () => {
    // stack=[gradient] ⇒ fx=0 فالهندسة نقية (rot/scale يُمتصان في الشكل):
    const q15 = effectAwareQuad(RECT, BBOX, ZERO, mkStack([gradientFx()], 15, 1));
    expect(Math.abs(stripW(q15) - 193)).toBeLessThanOrEqual(3);
    expect(Math.abs(stripH(q15) - 52)).toBeLessThanOrEqual(3);
    const q13 = effectAwareQuad(RECT, BBOX, ZERO, mkStack([gradientFx()], 0, 1.3));
    expect(Math.abs(stripW(q13) - 154)).toBeLessThanOrEqual(5);
    expect(Math.abs(stripH(q13) - 77)).toBeLessThanOrEqual(5);
  });
});
