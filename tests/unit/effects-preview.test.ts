// اختبارات وحدة معاينة التأثيرات — PHASE 14 · D03 (tests/unit/effects-preview.test.ts عند الهبوط)
// ------------------------------------------------------------------------
// المقرر من C04 §10: **8 its هنا** (بيئة node — سبب المسكن C04-1: tsconfig.node.json
// يفحص src/shared + tests/unit دون src/renderer) + اختبارا jsdom (البوابة + الإعلان على
// div) يهبطان داخل tests/ui/app.test.tsx القائم بعد إضافة effectsValidate إلى mock
// الواجهة (C04 §8-ب3) — **ليسا هنا** (مسودة D03 تحديداً بلا jsdom).
//
// فلسفة الفحص: سلاسل نصية حرفية (إعلانات style) لا بكسل — التنقيط عقد لوحة التصدير
// (درس B07 §4). كل حرفي من جدول C04 §3-أ/§3-ب/§5 وحزمة القيم الفارغة §5.
// التعديل الموثق الوحيد على C04-§10 it-7: opacity سلسلة ('0.4') لا رقم — توقيع
// التكليف D03 Record<string, string>.
//
// الاستيرادان (نمط @shared — كلاهما يعملان وقت التشغيل عبر vitest.config.ts):
//   '@shared/typesetting/effectsCss' (fxcss:v1) · '@shared/editor/ballon' (EMPTY_EFFECT_STACK)
import { describe, expect, it } from 'vitest';
import { EFFECTS_CSS_VERSION, effectsCss } from '@shared/typesetting/effectsCss';
import { EMPTY_EFFECT_STACK } from '@shared/editor/ballon';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';

// ── الأوتاد الحرفية (قيم C04 §7-أ FX_DEFAULTS نفسها — مصدر واحد للأرقام) ──────
const OUTLINE: TextEffect = { kind: 'outline', color: '#ffffff', widthPx: 3 };
const SHADOW: TextEffect = { kind: 'shadow', color: '#000000aa', offsetX: 3, offsetY: 4, blurPx: 6 };
const GLOW: TextEffect = { kind: 'glow', color: '#00e5ff', blurPx: 8 };
const GRADIENT: TextEffect = { kind: 'gradient', from: '#ffd54f', to: '#e65100', angleDeg: 90 };
const HOLLOW: TextEffect = { kind: 'hollow', color: '#111111', widthPx: 2 };
const grad = (angleDeg: number): TextEffect => ({ kind: 'gradient', from: '#111111', to: '#eeeeee', angleDeg });

const stack = (effects: TextEffect[], extra: Record<string, unknown> = {}): TextEffectStack =>
  ({ effects, rotationDeg: 0, scale: 1, ...extra }) as TextEffectStack;

describe('effectsCss — ترجمة كومة التأثيرات إلى إعلانات CSS للمعاينة (fxcss:v1)', () => {
  it('يترجم كل نوع تأثير إلى إعلانه CSS', () => {
    expect(effectsCss(stack([OUTLINE]))).toStrictEqual({ WebkitTextStroke: '3px #ffffff', paintOrder: 'stroke fill' });
    expect(effectsCss(stack([SHADOW]))).toStrictEqual({ textShadow: '3px 4px 6px #000000aa' });
    expect(effectsCss(stack([GLOW]))).toStrictEqual({ textShadow: '0 0 8px #00e5ff, 0 0 8px #00e5ff' });
    expect(effectsCss(stack([GRADIENT]))).toStrictEqual({
      backgroundImage: 'linear-gradient(180deg, #ffd54f, #e65100)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
    });
    expect(effectsCss(stack([HOLLOW]))).toStrictEqual({
      WebkitTextStroke: '2px #111111',
      WebkitTextFillColor: 'transparent',
      paintOrder: 'stroke fill',
    });
    expect(effectsCss(stack([], { rotationDeg: 15, scale: 1.3 }))).toStrictEqual({
      transform: 'rotate(-15deg) scale(1.3)',
      transformOrigin: '50% 50%',
    });
    expect(EFFECTS_CSS_VERSION).toBe('fxcss:v1'); // هوية سلوك الجدول (C04 §2)
  });

  it('الهوية الفارغة: بلا كومة ≡ كومة فارغة ≡ محايدة ⇒ {} بلا مفاتيح', () => {
    for (const neutral of [undefined, null, EMPTY_EFFECT_STACK, stack([], { opacity: 1 })]) {
      const css = effectsCss(neutral);
      expect(css).toStrictEqual({});
      expect(Object.keys(css)).toHaveLength(0); // هوية بالبت — Z13: كتلة قديمة بلا effects ⇒ صفر DOM فوق اليوم
    }
  });

  it('تسلسل طبقات الظلال: glow فوق shadow كما يرسم المحرك', () => {
    const expected = '0 0 8px #00e5ff, 0 0 8px #00e5ff, 3px 4px 6px #000000aa';
    const ts = effectsCss(stack([SHADOW, GLOW])).textShadow ?? '';
    expect(ts).toBe(expected); // الأول=الأعلى = ترتيب shadow<glow المحرك (effects.ts:105–127)
    expect(ts.indexOf('0 0 8px')).toBeLessThan(ts.indexOf('3px 4px'));
    // ترتيب-اللامعنى (C04 §2): المصفوفة المعكوسة تعطي نفس الخرج بالضبط
    expect(effectsCss(stack([GLOW, SHADOW])).textShadow).toBe(expected);
  });

  it('الدوران والتحجيم: إشارة المحرك (موجب=CCW) ومركز box', () => {
    expect(effectsCss(stack([], { rotationDeg: 15 })).transform).toBe('rotate(-15deg)'); // لا 'rotate(15deg)'
    expect(effectsCss(stack([], { scale: 1.3 })).transform).toBe('scale(1.3)');
    expect('transform' in effectsCss(stack([OUTLINE]))).toBe(false); // المحايد ⇒ لا مفتاح إطلاقاً
    // عند وجوده: المركز مركز box إلزامياً (A05-D03 · هندسة-ب C01)
    expect(effectsCss(stack([], { rotationDeg: 15 })).transformOrigin).toBe('50% 50%');
    expect(effectsCss(stack([], { scale: 1.3 })).transformOrigin).toBe('50% 50%');
    expect(effectsCss(stack([], { rotationDeg: 15, scale: 1.3 })).transformOrigin).toBe('50% 50%');
  });

  it('زاوية التدرج: تحويل محرك→CSS (+90 mod 360) — انحراف الهندسة معلن بالاسم', () => {
    expect(effectsCss(stack([grad(0)])).backgroundImage).toBe('linear-gradient(90deg, #111111, #eeeeee)'); // 0=يمين
    expect(effectsCss(stack([grad(90)])).backgroundImage).toBe('linear-gradient(180deg, #111111, #eeeeee)'); // 90=أسفل
    expect(effectsCss(stack([grad(-90)])).backgroundImage).toBe('linear-gradient(0deg, #111111, #eeeeee)'); // التطبيع السالب
    // عقد موثق: انحراف هندسة المسار معلن بالاسم في #18 (صندوق النص لا كانفس الصفحة
    // effects.ts:35-46) — غير قابل للاختبار من السلسلة؛ المثبت هنا: معادلة التحويل وحدها.
  });

  it('hollow×gradient يُرسمان معاً (أصدق)؛ hollow تفوز بخانة الحد مع outline', () => {
    const both = effectsCss(stack([GRADIENT, HOLLOW]));
    expect(both.backgroundImage).toBe('linear-gradient(180deg, #ffd54f, #e65100)'); // كلاهما مرئي معاً
    expect(both.WebkitTextStroke).toBe('2px #111111'); // زاوية «أصدق من المحرك» الموثقة (B01 §7-2 — S3)
    expect(effectsCss(stack([OUTLINE, HOLLOW])).WebkitTextStroke).toBe('2px #111111'); // لا '3px #ffffff' — قاعدة الأسبقية مقفلة
  });

  it('opacity: الغياب/1 هوية؛ القيمة تمر كما هي', () => {
    expect('opacity' in effectsCss(stack([GLOW]))).toBe(false); // بلا الحقل ⇒ لا مفتاح
    expect('opacity' in effectsCss(stack([GLOW], { opacity: 1 }))).toBe(false); // 1 ⇒ لا مفتاح
    expect(effectsCss(stack([], { opacity: 0.4 })).opacity).toBe('0.4'); // سلسلة — تعديل D03 الموثق (C04-§2 قال number)
  });

  it('التدهور الآمن: أشكال غير متوقعة لا تقذف — تجاهل يعادل byKind المحرك', () => {
    expect(() => effectsCss({ effects: 'nope' } as unknown as TextEffectStack)).not.toThrow(); // لا استثناء أبداً
    expect(effectsCss({ effects: 'nope' } as unknown as TextEffectStack)).toStrictEqual({}); // ليست مصفوفة ⇒ {}
    // كومة بها نوع مجهول + shadow صالح ⇒ خصائص shadow وحدها (المجهول يُتجاهل كما يتجاهله
    // byKind المحرك الذي لا يرسم له فرعاً)
    const unknownKind = { kind: 'explode', color: '#ffffff', widthPx: 9 } as unknown as TextEffect;
    expect(effectsCss(stack([unknownKind, SHADOW]))).toStrictEqual({ textShadow: '3px 4px 6px #000000aa' });
    // تكليف D03: قيم غير منتهية/فاسدة ⇒ إسقاط مفتاح ذلك النوع (تدهور آمن — تعادل byKind)
    const badOutline = { kind: 'outline', color: '#ffffff', widthPx: Number.NaN } as unknown as TextEffect;
    expect(effectsCss(stack([badOutline]))).toStrictEqual({});
    expect(effectsCss(stack([], { rotationDeg: Number.NaN, scale: 1.3 }))).toStrictEqual({
      transform: 'scale(1.3)',
      transformOrigin: '50% 50%',
    });
  });
});
