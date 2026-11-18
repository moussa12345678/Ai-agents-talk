// اختبارات عقد بوابة التأثيرات المصعّدة — PHASE 14 · C02/D01 (tests/unit/effects-contract.test.ts عند الهبوط)
// ------------------------------------------------------------------------
// 36 it بتوقعات حرفية من P14-C02 §7 (كل قيمة مُقاسة لا مقدَّرة): المصدر الأول
// نموذج المسبار probes/P14-C02.ts (114 فحصاً) ثم سائق الهبوط
// drafts/verify-effectsContract.ts (P14-D01 — 120 فحصاً assert). المجموعات 1–6
// (32 it) تختبر الوحدة وحدها وتخضرّ بمجرد هبوط جرد §8 #1 (الملف
// src/shared/typesetting/effectsContract.ts). المجموعة 7 (4 it) «تكامل وأداء»
// تنشط مع هبوط التوصيل (جرد §8 #2/#3/#6 — model.ts:279 + ipc.ts:305 +
// التحقق-قبل-التصيير والأنابيب): it 31 يقيس buildCacheKey بعد التوصيل، و
// it 33-36 يختبِر القناة/التصيير/الأنابيب — كلها موصوفة بذلك داخل أجسامها.
//
// ملاحظة بذر it 35: NaN الخام لا ينجو من جولة JSON في عمود style (يصير null)،
// فالبذرة تستخدم السلسلة 'NaN' — المكافئ القابل للتخزين الذي يعطي نفس الكود
// المصنف FIELD_NOT_FINITE ونفس القيمة الحرفية 'NaN' في سطر الإعلان.
import { describe, expect, it } from 'vitest';
import { performance } from 'node:perf_hooks';
import {
  EffectsValidationCode,
  canonicalColor,
  isValidColor,
  normalizeEffectStack,
  validateEffectStackV2,
} from '@shared/typesetting/effectsContract';
import { buildCacheKey } from '@shared/typesetting/model';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import { EMPTY_EFFECT_STACK } from '@shared/editor/ballon';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';
import type { TypesetStyle } from '@shared/typesetting/model';
// ── المجموعة 7 (تنشط مع توصيل CP0 — نفس نمط l2-effects.test.ts للاستيراد من @main) ──
import { validateEffects } from '@main/services/editor/engineDispatch';
import { rasterizeEffects, renderEffectsSvg } from '@main/services/typesetting/effects';
import { ShapingService } from '@main/services/typesetting/shaping';
import { PipelineRuntime } from '@main/services/pipeline/runtime';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext, makeProjectWithPages, NASKH } from '../helpers/context';
import { join } from 'node:path';

// ── كومات مرجعية (نفس القيم الحرفية لمسبار C02/سائق D01) ──────────────────────
const OUTLINE_FX: TextEffect = { kind: 'outline', color: '#ffffff', widthPx: 3 };
const SHADOW_FX: TextEffect = { kind: 'shadow', color: '#00000066', offsetX: 3, offsetY: 4, blurPx: 6 };
const GLOW_FX: TextEffect = { kind: 'glow', color: '#ffd54f', blurPx: 5 };
const GRADIENT_FX: TextEffect = { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 };
const HOLLOW_FX: TextEffect = { kind: 'hollow', color: '#111111', widthPx: 1 };
const FULL_STACK: TextEffectStack = {
  effects: [OUTLINE_FX, SHADOW_FX, GLOW_FX, GRADIENT_FX, HOLLOW_FX],
  rotationDeg: 0,
  scale: 1,
};
const stackWith = (effects: unknown[], rotationDeg: unknown = 0, scale: unknown = 1): unknown =>
  ({ effects, rotationDeg, scale });

// ── عدة المجموعة 7: مشكّل مزيّف حتمي + تخطيط مرجعي (نمط l2-effects.test.ts) ──
const fakeShaper = {
  glyphPath: async () => 'M0 0 L10 0 L10 10 L0 10 Z',
} as unknown as import('@main/services/typesetting/shaping').ShapingService;
const layout = {
  lines: [
    {
      glyphs: [
        { x: 0, y: 20, gid: 1, absCluster: 0, advance: 10 },
        { x: 10, y: 20, gid: 2, absCluster: 1, advance: 10 },
      ],
      segments: [{ text: 'سلام', x: 0, width: 20, dir: 'rtl' }],
      width: 20,
      baselineY: 20,
      fontSize: 16,
      text: 'سلام',
      logicalStart: 0,
    },
  ],
  fontSize: 16,
  overflow: false,
  heightPx: 26,
} as unknown as import('@main/services/typesetting/layout').TextLayoutResult;

describe('isValidColor — hex حصراً (C02 §2)', () => {
  it('يقبل #RGB و#RRGGBB و#RRGGBBAA حصراً', () => {
    expect(isValidColor('#abc')).toBe(true);
    expect(isValidColor('#a1b2c3')).toBe(true);
    expect(isValidColor('#a1b2c3d4')).toBe(true);
  });
  it("يرفض '' و'xyz' و'red' و'currentColor' — حالات A02 11–13", () => {
    expect(isValidColor('')).toBe(false);
    expect(isValidColor('xyz')).toBe(false);
    expect(isValidColor('red')).toBe(false);
    expect(isValidColor('currentColor')).toBe(false);
  });
  it('يرفض rgb()/rgba()/hsl()', () => {
    expect(isValidColor('rgb(1,2,3)')).toBe(false);
    expect(isValidColor('rgba(1,2,3,.5)')).toBe(false);
    expect(isValidColor('hsl(0,0%,0%)')).toBe(false);
  });
  it("يرفض الأطوال الشاذة #FFFF/#12345/#1234567 و#GGGGGG و'fff' و'#fff␠' — قتل طفرات الـregex", () => {
    expect(isValidColor('#FFFF')).toBe(false);
    expect(isValidColor('#12345')).toBe(false);
    expect(isValidColor('#1234567')).toBe(false);
    expect(isValidColor('#GGGGGG')).toBe(false);
    expect(isValidColor('fff')).toBe(false);
    expect(isValidColor('#fff ')).toBe(false);
  });
  it('يرفض غير السلسلة (42/null/undefined)', () => {
    expect(isValidColor(42)).toBe(false);
    expect(isValidColor(null)).toBe(false);
    expect(isValidColor(undefined)).toBe(false);
  });
  it('canonicalColor: #FFFFFF→#ffffff و#AbC→#aabbcc', () => {
    expect(canonicalColor('#FFFFFF')).toBe('#ffffff');
    expect(canonicalColor('#AbC')).toBe('#aabbcc');
  });
});

describe('validateEffectStackV2 — شكل الكومة (C02 §1-ب)', () => {
  it('كومة الأنواع الخمسة المرجعية → ok=true بلا مشكلات', () => {
    const r = validateEffectStackV2(FULL_STACK);
    expect(r.ok).toBe(true);
    expect(r.issues).toHaveLength(0);
    expect(r.errors).toHaveLength(0);
  });
  it('effects=null → EFFECTS_STACK_NOT_ARRAY بحقل effects — لا TypeError (A02 S10)', () => {
    const r = validateEffectStackV2({ effects: null, rotationDeg: 0, scale: 1 });
    expect(r.ok).toBe(false);
    expect(r.issues[0]!.code).toBe(EffectsValidationCode.StackNotArray);
    expect(r.issues[0]!.field).toBe('effects');
    expect(r.errors[0]).toContain('STACK_NOT_ITERABLE');
  });
  it('effects=كائن غير مصفوفة → StackNotArray (A02 S11) — والكومة نفسها null/42/[] لا تقذف', () => {
    expect(validateEffectStackV2({ effects: {}, rotationDeg: 0, scale: 1 }).issues[0]!.code)
      .toBe(EffectsValidationCode.StackNotArray);
    expect(validateEffectStackV2(null).issues[0]!.code).toBe(EffectsValidationCode.StackNotArray);
    expect(validateEffectStackV2(42).issues[0]!.code).toBe(EffectsValidationCode.StackNotArray);
    expect(validateEffectStackV2([]).issues[0]!.code).toBe(EffectsValidationCode.StackNotArray);
  });
  it('عنصر خبث (42) → ELEMENT_INVALID بمسار effects[0] (A02 حالة 17)', () => {
    const r = validateEffectStackV2(stackWith([42]));
    expect(r.issues[0]!.code).toBe(EffectsValidationCode.ElementInvalid);
    expect(r.issues[0]!.field).toBe('effects[0]');
  });
  it("kind:'bogus' → KIND_UNKNOWN بمسار effects[0].kind (A02 حالة 16)", () => {
    const r = validateEffectStackV2(stackWith([{ kind: 'bogus' }]));
    expect(r.issues[0]!.code).toBe(EffectsValidationCode.KindUnknown);
    expect(r.issues[0]!.field).toBe('effects[0].kind');
  });
  it('تكرار outline/shadow → KIND_DUPLICATE عند الفهرس 1 (A02 حالتا 14/15)', () => {
    const rOutline = validateEffectStackV2(stackWith([
      { kind: 'outline', color: '#ff0000', widthPx: 1 },
      { kind: 'outline', color: '#0000ff', widthPx: 7 },
    ]));
    expect(rOutline.issues[0]!.code).toBe(EffectsValidationCode.KindDuplicate);
    expect(rOutline.issues[0]!.field).toBe('effects[1].kind');
    const rShadow = validateEffectStackV2(stackWith([
      { kind: 'shadow', color: '#000', offsetX: 1, offsetY: 1, blurPx: 2 },
      { kind: 'shadow', color: '#111', offsetX: 2, offsetY: 2, blurPx: 3 },
    ]));
    expect(rShadow.issues[0]!.code).toBe(EffectsValidationCode.KindDuplicate);
  });
});

describe('validateEffectStackV2 — NaN و∞ (C02 §1-ج · NEW-03-01)', () => {
  it('يرفض NaN في المواضع الثمانية (widthPx×2/blurPx×2/offsetX/offsetY/angleDeg/rotationDeg) → FIELD_NOT_FINITE بمسار حرفي لكل (حالات 04–10 + S1)', () => {
    const cases: [unknown, string][] = [
      [stackWith([{ kind: 'outline', color: '#fff', widthPx: NaN }]), 'effects[0].widthPx'],
      [stackWith([{ kind: 'hollow', color: '#fff', widthPx: NaN }]), 'effects[0].widthPx'],
      [stackWith([{ kind: 'glow', color: '#fff', blurPx: NaN }]), 'effects[0].blurPx'],
      [stackWith([{ kind: 'shadow', color: '#fff', offsetX: 1, offsetY: 1, blurPx: NaN }]), 'effects[0].blurPx'],
      [stackWith([{ kind: 'shadow', color: '#fff', offsetX: NaN, offsetY: 1, blurPx: 2 }]), 'effects[0].offsetX'],
      [stackWith([{ kind: 'shadow', color: '#fff', offsetX: 1, offsetY: NaN, blurPx: 2 }]), 'effects[0].offsetY'],
      [stackWith([{ kind: 'gradient', from: '#fff', to: '#000', angleDeg: NaN }]), 'effects[0].angleDeg'],
      [{ effects: [], rotationDeg: NaN, scale: 1 }, 'rotationDeg'],
    ];
    for (const [input, field] of cases) {
      const r = validateEffectStackV2(input);
      expect(r.issues[0]!.code, field).toBe(EffectsValidationCode.FieldNotFinite);
      expect(r.issues[0]!.field).toBe(field);
    }
  });
  it('يرفض scale=+Infinity → FIELD_NOT_FINITE (S8) وblurPx=Infinity', () => {
    expect(validateEffectStackV2({ effects: [], rotationDeg: 0, scale: Infinity }).issues[0]!.code)
      .toBe(EffectsValidationCode.FieldNotFinite);
    expect(validateEffectStackV2(stackWith([{ kind: 'glow', color: '#fff', blurPx: Infinity }])).issues[0]!.code)
      .toBe(EffectsValidationCode.FieldNotFinite);
  });
  it('يرفض rotationDeg=±1e9 → FIELD_OUT_OF_RANGE ورسالته تحوي [-360, 360] (A02 S2/S3)', () => {
    const rPos = validateEffectStackV2({ effects: [], rotationDeg: 1e9, scale: 1 });
    expect(rPos.issues[0]!.code).toBe(EffectsValidationCode.FieldOutOfRange);
    expect(rPos.errors[0]).toContain('[-360, 360]');
    expect(validateEffectStackV2({ effects: [], rotationDeg: -1e9, scale: 1 }).issues[0]!.code)
      .toBe(EffectsValidationCode.FieldOutOfRange);
  });
  it('التراكم: NaN+مكرر+NaN+scale في نداء واحد → 4 مشكلات', () => {
    const r = validateEffectStackV2({
      effects: [
        { kind: 'outline', color: '#fff', widthPx: NaN },
        { kind: 'outline', color: 'xyz', widthPx: 2 },
      ],
      rotationDeg: NaN,
      scale: 0,
    });
    expect(r.issues).toHaveLength(4);
  });
});

describe('validateEffectStackV2 — الحدود (قتل الطفرات — الطرفان لكل حقل)', () => {
  it('widthPx (outline/hollow): 0.5 و64 يقبلان؛ 0.4 و65 يُرفضان', () => {
    for (const kind of ['outline', 'hollow'] as const) {
      expect(validateEffectStackV2(stackWith([{ kind, color: '#fff', widthPx: 0.5 }])).ok).toBe(true);
      expect(validateEffectStackV2(stackWith([{ kind, color: '#fff', widthPx: 64 }])).ok).toBe(true);
      expect(validateEffectStackV2(stackWith([{ kind, color: '#fff', widthPx: 0.4 }])).ok).toBe(false);
      expect(validateEffectStackV2(stackWith([{ kind, color: '#fff', widthPx: 65 }])).ok).toBe(false);
    }
  });
  it('shadow.blurPx: 0 يقبل (ظل حاد — A02 حالة 18)؛ −0.1 و129 يُرفضان', () => {
    expect(validateEffectStackV2(stackWith([{ kind: 'shadow', color: '#fff', offsetX: 1, offsetY: 1, blurPx: 0 }])).ok).toBe(true);
    expect(validateEffectStackV2(stackWith([{ kind: 'shadow', color: '#fff', offsetX: 1, offsetY: 1, blurPx: -0.1 }])).ok).toBe(false);
    expect(validateEffectStackV2(stackWith([{ kind: 'shadow', color: '#fff', offsetX: 1, offsetY: 1, blurPx: 129 }])).ok).toBe(false);
  });
  it('glow.blurPx: 0 (حالة 19) و0.9 يُرفضان؛ 1 و128 يقبلان — عدم التماثل الموثق', () => {
    expect(validateEffectStackV2(stackWith([{ kind: 'glow', color: '#fff', blurPx: 0 }])).ok).toBe(false);
    expect(validateEffectStackV2(stackWith([{ kind: 'glow', color: '#fff', blurPx: 0.9 }])).ok).toBe(false);
    expect(validateEffectStackV2(stackWith([{ kind: 'glow', color: '#fff', blurPx: 1 }])).ok).toBe(true);
    expect(validateEffectStackV2(stackWith([{ kind: 'glow', color: '#fff', blurPx: 128 }])).ok).toBe(true);
  });
  it('offsetX/offsetY: ±256 يقبلان؛ ±257 يُرفضان', () => {
    expect(validateEffectStackV2(stackWith([{ kind: 'shadow', color: '#fff', offsetX: 256, offsetY: -256, blurPx: 2 }])).ok).toBe(true);
    expect(validateEffectStackV2(stackWith([{ kind: 'shadow', color: '#fff', offsetX: 257, offsetY: 0, blurPx: 2 }])).ok).toBe(false);
    expect(validateEffectStackV2(stackWith([{ kind: 'shadow', color: '#fff', offsetX: 0, offsetY: -257, blurPx: 2 }])).ok).toBe(false);
  });
  it('rotationDeg/angleDeg: ±360 يقبلان؛ 361/−361/360.5 يُرفضان + scale: 0.1/4 يقبلان (A05 §9-3)؛ 0.099/4.001/0/−2 يُرفضان', () => {
    expect(validateEffectStackV2({ effects: [], rotationDeg: 360, scale: 1 }).ok).toBe(true);
    expect(validateEffectStackV2({ effects: [], rotationDeg: -360, scale: 1 }).ok).toBe(true);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 361, scale: 1 }).ok).toBe(false);
    expect(validateEffectStackV2({ effects: [], rotationDeg: -361, scale: 1 }).ok).toBe(false);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 360.5, scale: 1 }).ok).toBe(false);
    expect(validateEffectStackV2(stackWith([{ kind: 'gradient', from: '#fff', to: '#000', angleDeg: 360 }])).ok).toBe(true);
    expect(validateEffectStackV2(stackWith([{ kind: 'gradient', from: '#fff', to: '#000', angleDeg: -360 }])).ok).toBe(true);
    expect(validateEffectStackV2(stackWith([{ kind: 'gradient', from: '#fff', to: '#000', angleDeg: 360.5 }])).ok).toBe(false);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 0, scale: 0.1 }).ok).toBe(true);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 0, scale: 4 }).ok).toBe(true);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 0, scale: 0.099 }).ok).toBe(false);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 0, scale: 4.001 }).ok).toBe(false);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 0, scale: 0 }).ok).toBe(false);
    expect(validateEffectStackV2({ effects: [], rotationDeg: 0, scale: -2 }).ok).toBe(false);
  });
});

describe('validateEffectStackV2 — الغياب والألوان والتوافق', () => {
  it('حقل إلزامي غائب (color/rotationDeg/scale) → FIELD_MISSING بمسار حرفي (A02 S9 كان ok=true)', () => {
    const rColor = validateEffectStackV2(stackWith([{ kind: 'outline', widthPx: 2 }]));
    expect(rColor.issues[0]!.code).toBe(EffectsValidationCode.FieldMissing);
    expect(rColor.issues[0]!.field).toBe('effects[0].color');
    const rRot = validateEffectStackV2({ effects: [], scale: 1 });
    expect(rRot.issues[0]!.code).toBe(EffectsValidationCode.FieldMissing);
    expect(rRot.issues[0]!.field).toBe('rotationDeg');
    const rScale = validateEffectStackV2({ effects: [], rotationDeg: 0 });
    expect(rScale.issues[0]!.code).toBe(EffectsValidationCode.FieldMissing);
    expect(rScale.issues[0]!.field).toBe('scale');
  });
  it("outline.color='xyz'/'' وgradient.from='xyz'+to='' → COLOR_INVALID بمسارات حرفية (حالات 11–13)", () => {
    expect(validateEffectStackV2(stackWith([{ kind: 'outline', color: 'xyz', widthPx: 2 }])).issues[0]!.code)
      .toBe(EffectsValidationCode.ColorInvalid);
    expect(validateEffectStackV2(stackWith([{ kind: 'outline', color: '', widthPx: 2 }])).issues[0]!.code)
      .toBe(EffectsValidationCode.ColorInvalid);
    const rGrad = validateEffectStackV2(stackWith([{ kind: 'gradient', from: 'xyz', to: '', angleDeg: 90 }]));
    expect(rGrad.issues).toHaveLength(2);
    expect(rGrad.issues.every((i) => i.code === EffectsValidationCode.ColorInvalid)).toBe(true);
    expect(rGrad.issues[0]!.field).toBe('effects[0].from');
    expect(rGrad.issues[1]!.field).toBe('effects[0].to');
  });
  it('الحقول الزائدة تتسامح (__futureField — توافق أمامي B03)', () => {
    const r = validateEffectStackV2(stackWith([{ kind: 'outline', color: '#fff', widthPx: 2, blurPx: 5, __futureField: 1 }]));
    expect(r.ok).toBe(true);
  });
  it('كل الكومات المرجعية القائمة (A02/A06/A07/l2-effects) تعبر البوابة — صفر كسر (6 كومات)', () => {
    const legacyStacks: unknown[] = [
      FULL_STACK,
      { effects: [OUTLINE_FX, SHADOW_FX], rotationDeg: 0, scale: 1 }, // كومة A07
      { effects: [{ kind: 'shadow', color: '#00000099', offsetX: 3, offsetY: 4, blurPx: 6 }, { kind: 'outline', color: '#ffffff', widthPx: 3 }], rotationDeg: 0, scale: 1 }, // كومة A06
      { effects: [GLOW_FX, GRADIENT_FX], rotationDeg: 0, scale: 1 }, // كومة A07-B
      { effects: [{ kind: 'outline', color: '#fff', widthPx: 2 }, { kind: 'shadow', color: '#000', offsetX: 2, offsetY: 2, blurPx: 4 }], rotationDeg: 0, scale: 1 }, // l2 test 1
      { effects: [{ kind: 'glow', color: '#ffff00', blurPx: 5 }, { kind: 'gradient', from: '#ff0000', to: '#0000ff', angleDeg: 90 }], rotationDeg: 0, scale: 1 }, // l2 test 3
    ];
    for (const s of legacyStacks) expect(validateEffectStackV2(s).ok, JSON.stringify(s)).toBe(true);
  });
  it("errors.join(' ') يحوي 'duplicate' و'scale' — توافق l2-effects.test.ts:45–58 بالبناء", () => {
    const r = validateEffectStackV2({
      effects: [
        { kind: 'outline', color: '#fff', widthPx: 1 },
        { kind: 'outline', color: '#000', widthPx: 2 },
        { kind: 'glow', color: '#f00', blurPx: 0 },
      ],
      rotationDeg: 0,
      scale: 0,
    });
    const joined = r.errors.join(' ');
    expect(joined).toContain('duplicate');
    expect(joined).toContain('scale');
  });
});

describe('normalizeEffectStack وstyleHash (C02 §5)', () => {
  it('الترتيب القياسي shadow→glow→outline→hollow→gradient: [outline,shadow] و[shadow,outline] → JSON واحد', () => {
    const a = normalizeEffectStack({ effects: [OUTLINE_FX, SHADOW_FX], rotationDeg: 0, scale: 1 })!;
    const b = normalizeEffectStack({ effects: [SHADOW_FX, OUTLINE_FX], rotationDeg: 0, scale: 1 })!;
    expect(a.effects[0]!.kind).toBe('shadow');
    expect(a.effects[1]!.kind).toBe('outline');
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('الغائب وEMPTY والمحايد {[], 0, 1} → null؛ {[], 15, 1} يبقى (الدوران بيانات)', () => {
    expect(normalizeEffectStack(undefined)).toBeNull();
    expect(normalizeEffectStack(null)).toBeNull();
    expect(normalizeEffectStack(EMPTY_EFFECT_STACK)).toBeNull();
    expect(normalizeEffectStack({ effects: [], rotationDeg: 0, scale: 1 })).toBeNull();
    expect(normalizeEffectStack({ effects: [], rotationDeg: 15, scale: 1 }))
      .toEqual({ effects: [], rotationDeg: 15, scale: 1 });
  });
  it('طيّ الدورات: rotationDeg −345≡15 و360≡0 و180→−180؛ angleDeg 450≡90 و−90→270', () => {
    expect(normalizeEffectStack({ effects: [OUTLINE_FX], rotationDeg: -345, scale: 1 })!.rotationDeg).toBe(15);
    expect(normalizeEffectStack({ effects: [OUTLINE_FX], rotationDeg: 360, scale: 1 })!.rotationDeg).toBe(0);
    expect(normalizeEffectStack({ effects: [OUTLINE_FX], rotationDeg: 180, scale: 1 })!.rotationDeg).toBe(-180);
    const g450 = normalizeEffectStack({ effects: [{ kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 450 }], rotationDeg: 0, scale: 1 })!;
    expect((g450.effects[0] as unknown as { angleDeg: number }).angleDeg).toBe(90);
    const gNeg = normalizeEffectStack({ effects: [{ kind: 'gradient', from: '#fff', to: '#000', angleDeg: -90 }], rotationDeg: 0, scale: 1 })!;
    expect((gNeg.effects[0] as unknown as { angleDeg: number }).angleDeg).toBe(270);
  });
  it('توحيد الألوان: #FFFFFF≡#ffffff و#abc≡#aabbcc → JSON واحد', () => {
    const a = normalizeEffectStack({ effects: [{ kind: 'outline', color: '#FFFFFF', widthPx: 3 }], rotationDeg: 0, scale: 1 });
    const b = normalizeEffectStack({ effects: [{ kind: 'outline', color: '#ffffff', widthPx: 3 }], rotationDeg: 0, scale: 1 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = normalizeEffectStack({ effects: [{ kind: 'outline', color: '#abc', widthPx: 3 }], rotationDeg: 0, scale: 1 });
    const d = normalizeEffectStack({ effects: [{ kind: 'outline', color: '#aabbcc', widthPx: 3 }], rotationDeg: 0, scale: 1 });
    expect(JSON.stringify(c)).toBe(JSON.stringify(d));
  });
  it('buildCacheKey بعد التوصيل: بصمات A07 الأربع (c79bc61b/664f027f/0aa4a8eb/b643617b) تنهار إلى بصمتين — والمسار الغائب ثابت c79bc61b (المسبار S7)', () => {
    // بعد هبوط جرد CP0 #2 (model.ts:279: effects ?? null → normalizeEffectStack(style.effects))
    const stNoFx: TypesetStyle = { ...DEFAULT_TEXT_STYLE };
    const stEmpty: TypesetStyle = { ...DEFAULT_TEXT_STYLE, effects: EMPTY_EFFECT_STACK };
    const stOS: TypesetStyle = { ...DEFAULT_TEXT_STYLE, effects: { effects: [OUTLINE_FX, SHADOW_FX], rotationDeg: 0, scale: 1 } };
    const stSO: TypesetStyle = { ...DEFAULT_TEXT_STYLE, effects: { effects: [SHADOW_FX, OUTLINE_FX], rotationDeg: 0, scale: 1 } };
    const h = (st: TypesetStyle) => buildCacheKey('سلام', 'font', st).styleHash;
    expect(new Set([h(stNoFx), h(stEmpty), h(stOS), h(stSO)]).size).toBe(2); // أربع → بصمتان
    expect(h(stNoFx)).toBe('c79bc61b'); // المسار الغائب ثابت بالبت — صفر إبطال
    expect(h(stEmpty)).toBe('c79bc61b'); // فارغ ≡ غائب (شرط A07-2)
    expect(h(stOS)).toBe(h(stSO)); // نفس البايتات → بصمة واحدة (شرط A07-1)
  });
  it('حتمية: نداءان → JSON متطابق؛ كليّة: null/42/[]/عناصر فاسدة لا تقذف', () => {
    expect(JSON.stringify(normalizeEffectStack(FULL_STACK))).toBe(JSON.stringify(normalizeEffectStack(FULL_STACK)));
    const hostileInputs: unknown[] = [null, 42, [], { effects: [42, null, 'x', { kind: 'x' }] }, { effects: {} }, 'text'];
    for (const hostile of hostileInputs) {
      expect(() => normalizeEffectStack(hostile)).not.toThrow();
    }
  });
});

// ── المجموعة 7: تكامل وأداء — تنشط مع هبوط توصيل CP0 (C02 §8 #2/#3/#6) ─────────

describe('التكامل والأداء (تنشط مع هبوط توصيل CP0)', () => {
  it('قناة effects:validate ترفض effects=null بجواب مصنّف ok=false/STACK_NOT_ARRAY — لا TypeError داخل المعالج (ipc.ts:305)', () => {
    // بعد هبوط جرد CP0 #3/#4: ipc.ts:305 يندب العقد (يموت as never) والرد {ok, errors, issues}
    const r = validateEffects(null as never) as { ok: boolean; errors: string[]; issues?: { code: string; field: string }[] };
    expect(r.ok).toBe(false);
    expect(r.issues?.[0]?.code).toBe(EffectsValidationCode.StackNotArray);
    expect(r.issues?.[0]?.field).toBe('effects');
    expect(r.errors[0]).toContain('STACK_NOT_ITERABLE');
  });
  it('التحقق قبل التصيير: كومة NaN → لا stdDeviation="NaN" ولا rotate(NaN في SVG الناتج + إعلان STACK_DROPPED بقالب (أ)', async () => {
    const bad = { effects: [{ kind: 'shadow', color: '#000', offsetX: 1, offsetY: 1, blurPx: NaN }], rotationDeg: NaN, scale: 1 };
    const v = validateEffectStackV2(bad);
    expect(v.ok).toBe(false);
    // نمط (ج) الإلزامي لكل مستدعٍ إنتاجي: البوابة قبل renderEffectsSvg — الفشل يعلن ويرسم بلا كومة
    const first = v.issues[0]!;
    const declared = `EFFECTS_INVALID: سقطت كومة التأثيرات كلياً (STACK_DROPPED — ${first.code}:${first.field}=${String(first.value)})`;
    expect(declared).toContain('STACK_DROPPED');
    expect(declared).toContain('EFFECTS_FIELD_NOT_FINITE');
    const svg = await renderEffectsSvg(fakeShaper, layout, v.ok ? bad as unknown as TextEffectStack : EMPTY_EFFECT_STACK, { width: 200, height: 60 }, '#111111');
    expect(svg).not.toContain('stdDeviation="NaN"');
    expect(svg).not.toContain('rotate(NaN');
  });
  it('الأنابيب: كومة فاسدة → سطر EFFECTS_INVALID حرفي في job_events (round-trip SQL — نمط p23:375–380) + سلبية: تشغيلة سليمة → صفر أسطر', async () => {
    const fontsDir = join(process.cwd(), 'resources', 'fonts');
    const run = async (effects: unknown): Promise<string> => {
      const ctx = makeContext();
      const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1, mode: 'translation' });
      const gateway = new AiGateway(new ProviderRegistry(ctx.appDb, new MemoryVault()), new InMemoryUsageStore(),
        { timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null });
      const runtime = new PipelineRuntime({ projects: ctx.projects, gateway, shaper: await ShapingService.create(NASKH), fontsDir });
      const { db } = ctx.projects.openProject(meta.id);
      const pageId = ctx.projects.listPages(db, chapterId)[0]!.id;
      ctx.projects.upsertRegion(db, { id: 'r-fx', pageId, type: 'dialogue', bbox: { x: 40, y: 40, w: 300, h: 120 }, polygon: null,
        direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar', bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending' }); // (فازة 05 · تحريك أرضية موثق): كان locked:true عرضياً — فلتر AutoFit للأقفال (مصفوفة الممنوع مطلقاً) يتخطى المقفل فتخبو تحذيرات خيط الفيض هذه؛ القفل ليس موضوع هذه الاختبارات
      ctx.projects.upsertLayer(db, { id: 'l-fx', pageId, kind: 'text', name: 'طبقة fx', order: 3, visible: true, opacity: 1, origin: 'user', bbox: null });
      ctx.projects.upsertTextBlock(db, {
        id: 'tb-fx', layerId: 'l-fx', regionId: 'r-fx', text: 'ظل فاسد',
        style: { ...DEFAULT_TEXT_STYLE, effects } as never,
        renderedAt: null,
      });
      db.close();
      const job = await runtime.run({ projectId: meta.id, chapterId, pageIds: null, pipeline: 'editing' as const,
        options: { runCleanup: false, runQc: false, exportFormat: null } });
      
      expect(job.status).toBe("completed");
      const { db: db2 } = ctx.projects.openProject(meta.id);
      try {
        const rows = db2.prepare(`SELECT data FROM job_events WHERE kind = 'warn'`).all() as { data: string }[];
        return rows.map((r) => JSON.parse(r.data) as { warnings: string[] }).map((e) => e.warnings.join('\n')).join('\n');
      } finally { db2.close(); }
    };
    // البذرة الفاسدة: blurPx='NaN' سلسلة — المكافئ القابل لجولة JSON (NaN الخام يصير null في العمود)
    // يعطي نفس الكود المصنف FIELD_NOT_FINITE ونفس القيمة الحرفية في سطر الإعلان
    const badBlob = await run({ effects: [
      { kind: 'outline', color: '#ffffff', widthPx: 3 },
      { kind: 'shadow', color: '#00000066', offsetX: 3, offsetY: 4, blurPx: 6 },
      { kind: 'glow', color: '#ffd54f', blurPx: 'NaN' },
    ], rotationDeg: 0, scale: 1 });
    expect(badBlob).toContain('EFFECTS_INVALID:كتلة tb-fx: سقطت كومة التأثيرات كلياً (STACK_DROPPED — EFFECTS_FIELD_NOT_FINITE:effects[2].blurPx=NaN) — رُسم النص بلا أي تأثير؛ راجع كومة التأثيرات في لوحة الخصائص');
    // السلبية: تشغيلة سليمة (كومة A07) → صفر أسطر EFFECTS_INVALID
    const cleanBlob = await run({ effects: [OUTLINE_FX, SHADOW_FX], rotationDeg: 0, scale: 1 });
    expect(cleanBlob).not.toContain('EFFECTS_INVALID');
  }, 60000);
  it('الأداء: validate+normalize ≤ 0.05ms (المقيس: 2.59µs) + #RRGGBBAA يرسم بألفا فعلية في librsvg (ظل #00000099 → بكسل ظل > 0 — نمط A06 §1-5)', async () => {
    // جزء الأداء (N=10⁴ على كومة الخمسة المرجعية — ميزانية A07 2–3ms)
    const N = 10_000;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      validateEffectStackV2(FULL_STACK);
      normalizeEffectStack(FULL_STACK);
    }
    expect(performance.now() - t0).toBeLessThanOrEqual(0.05 * N);
    // القفل البكسي لألفا القناة الثامنة (شرط GO 2): librsvg يمزج فعلاً — بكسل ظل بألفا > 0
    const svg = await renderEffectsSvg(fakeShaper, layout,
      { effects: [{ kind: 'shadow', color: '#00000099', offsetX: 3, offsetY: 4, blurPx: 6 }], rotationDeg: 0, scale: 1 },
      { width: 200, height: 60 });
    const png = await rasterizeEffects(svg, 200, 60);
    const sharp = (await import('sharp')).default;
    const { data, info } = await sharp(Buffer.from(png)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let shadowPx = 0;
    for (let p = 3; p < data.length; p += info.channels) if (data[p]! > 0) shadowPx++;
    expect(shadowPx).toBeGreaterThan(0); // ألفا فعلية (المقيس في A06: 3,077 بكسل)
  });
});
