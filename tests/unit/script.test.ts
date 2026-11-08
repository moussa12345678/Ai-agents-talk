// اختبارات وحدة scriptOf — خريطة لغة الكشف → سكربت المنطقة (FR-T4-011 · PHASE 15)
// موضع الهبوط: tests/unit/script.test.ts — هذا الملف صالح للهبوط كما هو: استيراداه
// عبر @shared يحلّهما إعداد المستودع vitest.config.ts نفسه بعد إنشاء
// src/shared/domain/script.ts (C05-S02). الحاضنة D02 تشغّله بإعداد محلي
// (hatchery/D02/vitest.config.ts) يوجّه @shared/domain/script إلى نسخة الحاضنة.
// المصادر المقروءة من القرص @ 1138e3c: types.ts:20 (TextLanguage — سبع قيم) ·
// types.ts:69 (اتحاد سكربت المنطقة مضمّن داخل TextRegion — بلا اسم مصدَّر) ·
// runtime.ts:253 = zenithAgent.ts:192 (الثلاثية المتطابقة حرفياً — خرق DRY الموثق
// B05-خطر-5) · تصميم C05-S02/S15 · B07 §ثانياً.
// العقد المختبر أدناه ثلاثي: (1) الجدول الكلي على القيم السبع؛ (2) التغيير
// السلوكي المقصود مقارنةً بالثلاثية القديمة — محصور في mixed/unknown (cjk→mixed)
// ومثبّت كتوقعات صريحة (لا مجرد توثيق)؛ (3) عقد المدخل خارج الاتحاد: دالة كلية
// لا ترمي أبداً — كل قيمة غريبة تُصفّى إلى 'mixed' (قرار D02 المبرر في الوحدة).
import { describe, expect, it } from 'vitest';
import type { TextLanguage } from '@shared/domain/types';
import type { ScriptTag } from '@shared/domain/script';
import { scriptOf } from '@shared/domain/script';

/** القيم السبع حرفياً من types.ts:20 (جرد يدوي موثق — أنواع TS لا تُشتق وقت التشغيل) */
const ALL_LANGUAGES: readonly TextLanguage[] = ['ja', 'ko', 'zh', 'en', 'ar', 'mixed', 'unknown'];

/** التوقع الكلي على السبع — Record<TextLanguage, …> يجبر اكتمال الجدول وقت التجميع */
const EXPECTED: Record<TextLanguage, ScriptTag> = {
  ja: 'cjk',
  ko: 'cjk',
  zh: 'cjk',
  en: 'latin',
  ar: 'arabic',
  mixed: 'mixed',
  unknown: 'mixed',
};

/** اتحاد types.ts:69 حرفياً (القيم الأربع) — صورة الدالة لا تتجاوزه أبداً */
const SCRIPT_TAGS: readonly ScriptTag[] = ['arabic', 'latin', 'cjk', 'mixed'];

/**
 * الثلاثية القديمة — المرجع الحي: منسوخة حرفياً من runtime.ts:253 (r.language →
 * معامل)؛ zenithAgent.ts:192 نفس التعبير بالبت (خرق DRY الموثق B05-خطر-5 —
 * المسبار hatchery/D02/script.probe.ts يثبت تطابق السطرين من القرص مباشرة).
 * دورها هنا: تثبيت التغيير السلوكي المقصود وحدوده — لا اختبار للقديم لذاته.
 */
const legacyTernary = (language: string): string =>
  language === 'ar' ? 'arabic' : language === 'en' ? 'latin' : 'cjk';

describe('scriptOf — الجدول الكلي على قيم TextLanguage السبع', () => {
  it("ar ⇒ 'arabic' (صحيح في القديم والجديد)", () => {
    expect(scriptOf('ar')).toBe('arabic');
    expect(scriptOf('ar')).toBe(EXPECTED.ar);
  });

  it("en ⇒ 'latin' (صحيح في القديم والجديد)", () => {
    expect(scriptOf('en')).toBe('latin');
    expect(scriptOf('en')).toBe(EXPECTED.en);
  });

  it("ja/zh/ko ⇒ 'cjk' (الثلاثة صنف CJK — صحيحة في القديم والجديد)", () => {
    expect(scriptOf('ja')).toBe('cjk');
    expect(scriptOf('zh')).toBe('cjk');
    expect(scriptOf('ko')).toBe('cjk');
  });

  it("mixed/unknown ⇒ 'mixed' — التغيير السلوكي المقصود (كانتا تسقطان 'cjk')", () => {
    expect(scriptOf('mixed')).toBe('mixed');
    expect(scriptOf('unknown')).toBe('mixed');
  });

  it('الكلية على السبع: كل مخرج ضمن اتحاد types.ts:69 (صورة الدالة ⊆ الاتحاد الرباعي)', () => {
    for (const language of ALL_LANGUAGES) {
      expect(SCRIPT_TAGS).toContain(scriptOf(language));
    }
  });

  it('صورة القيم السبع تغطي الاتحاد الرباعي كاملاً (كل قيمة من الأربع تُنتَج فعلاً)', () => {
    const produced = new Set<string>(ALL_LANGUAGES.map((language) => scriptOf(language)));
    for (const tag of SCRIPT_TAGS) {
      expect(produced.has(tag)).toBe(true);
    }
  });

  it('الحتمية الخالصة: نفس المدخل مرتين ⇒ نفس الناتج (صفر حالة داخل الوحدة)', () => {
    for (const language of ALL_LANGUAGES) {
      expect(scriptOf(language)).toBe(scriptOf(language));
    }
  });
});

describe('السطران الموحَّدان مقابل الثلاثية القديمة (runtime.ts:253 = zenithAgent.ts:192)', () => {
  it('التطابق التام على {ar, en, ja, zh, ko} — خمس القيم التي لم يتغير سلوكها', () => {
    for (const language of ['ar', 'en', 'ja', 'zh', 'ko'] as const) {
      expect(scriptOf(language)).toBe(legacyTernary(language));
    }
  });

  it("mixed: القديمة 'cjk' (مثبّتة) ⇒ الجديدة 'mixed' — الفرق مقصود ومثبّت صراحة", () => {
    expect(legacyTernary('mixed')).toBe('cjk');
    expect(scriptOf('mixed')).toBe('mixed');
    expect(scriptOf('mixed')).not.toBe(legacyTernary('mixed'));
  });

  it("unknown: القديمة 'cjk' (مثبّتة) ⇒ الجديدة 'mixed' — الفرق مقصود ومثبّت صراحة", () => {
    expect(legacyTernary('unknown')).toBe('cjk');
    expect(scriptOf('unknown')).toBe('mixed');
    expect(scriptOf('unknown')).not.toBe(legacyTernary('unknown'));
  });

  it('حدود الفرق محصورة: القيم المتطابقة خمس بالضبط، والمختلفة mixed/unknown بالضبط', () => {
    const unchanged = ALL_LANGUAGES.filter((language) => scriptOf(language) === legacyTernary(language));
    expect(unchanged).toEqual(['ja', 'ko', 'zh', 'en', 'ar']);
    const changed = ALL_LANGUAGES.filter((language) => scriptOf(language) !== legacyTernary(language));
    expect(changed).toEqual(['mixed', 'unknown']);
  });
});

describe('عقد المدخل خارج الاتحاد — دالة كلية لا ترمي أبداً (قرار D02)', () => {
  it('undefined ⇒ mixed (لا رمي)', () => {
    expect(scriptOf(undefined as unknown as TextLanguage)).toBe('mixed');
  });

  it("'fr' (لغة خارج الاتحاد — قائمة السماح المقلوبة كانت ستسقطها 'cjk') ⇒ mixed", () => {
    expect(scriptOf('fr' as unknown as TextLanguage)).toBe('mixed');
    expect(legacyTernary('fr')).toBe('cjk');
  });

  it("'' و 'AR' و 'ar ' (حالة الأحرف/فراغ زائد) ⇒ mixed — و'ar' الدقيقة تبقى 'arabic'", () => {
    expect(scriptOf('' as unknown as TextLanguage)).toBe('mixed');
    expect(scriptOf('AR' as unknown as TextLanguage)).toBe('mixed');
    expect(scriptOf('ar ' as unknown as TextLanguage)).toBe('mixed');
    expect(scriptOf('ar')).toBe('arabic');
  });

  it('null/42/{}/[] ⇒ mixed — كل قيمة غريبة تُصفّى بلا استثناء ولا رمي', () => {
    expect(scriptOf(null as unknown as TextLanguage)).toBe('mixed');
    expect(scriptOf(42 as unknown as TextLanguage)).toBe('mixed');
    expect(scriptOf({} as unknown as TextLanguage)).toBe('mixed');
    expect(scriptOf([] as unknown as TextLanguage)).toBe('mixed');
  });

  it('كل مخرج خارج-الاتحاد يظل ضمن اتحاد types.ts:69 (الكتابة إلى regions.script تبقى صحيحة العقد)', () => {
    const junk = [undefined, null, 42, '', 'fr', 'AR', 'ar ', {}, []] as unknown as TextLanguage[];
    for (const value of junk) {
      expect(SCRIPT_TAGS).toContain(scriptOf(value));
    }
  });

  it('الحتمية تمتد لخارج الاتحاد: نفس القيمة الغريبة مرتين ⇒ نفس الناتج', () => {
    const weird = 'fr' as unknown as TextLanguage;
    expect(scriptOf(weird)).toBe(scriptOf(weird));
    expect(scriptOf(weird)).toBe('mixed');
  });
});
