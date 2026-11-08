// اختبارات سياسة نظام الأرقام عند التنضيد — PHASE 15 · D01 (tests/unit/digits.test.ts عند الهبوط)
// --------------------------------------------------------------------------------
// المصدر: مسبار الحاضنة P15-C02 (hatchery/digits.probe.ts — 211/211 PASS · EXIT=0)
// بعد تقسيمه إلى عائلاته المنطقية وفق تكليف D01. التغطية: فحوص §1-§12 من المسبار
// = 164 فحصاً (البوابة/preserve/النواتج الحرفية/الخريطة/النطاق/الطول/الثبات/
// Idempotence/العكسية/الجرد/عدم-المس/بصمات styleHash) + فحص اشتقاق بصمات إضافي
// مقيس في حاضنة D01. المستبعدان الموثقان: §13 قياس bidi الحي (45 فحصاً — مؤجل
// بقرار C02 المعلن إلى إدخالات الكوربوس الذهبي T3-45/46 عند الهبوط — حرس سياقي
// لا يخص اختبار الوحدة النقية) و§14 فحصا قراءة نص المصدر (مسار نسبي يختلف بين
// الحاضنة والهبوط؛ صادرات الوحدة مثبتة بذاتها بنجاح الاستيراد أدناه، وعزل
// صفر-الاستيرادات مقيس في C02 §14 ويُعاد توثيقه عند الهبوط).
//
// الاستيرادات (نمط tests/unit القائم — انظر unicode-normalization.test.ts:4):
// '@shared/domain/digits' + '@shared/typesetting/model' + '@shared/domain/types'.
// fnv1a: غير مصدَّرة من model.ts (الاستيراد المباشر يعطي undefined — مقيساً في
// حاضنة D01: trial-imports.out.txt) فنُسخت مع الاستشهاد (model.ts:266-273) —
// الحل الموثق في تكليف D01 («فانسخ مع الاستشهاد ووثّق»).
//
// درس C02 المنهجي المحفوظ: سلاسل أنظمة الأرقام المتشابهة مرئياً (٠ هندية/۰
// فارسية/０ عرض-كامل) تُبنى برمجياً من نقاط الكود (digitsOf أدناه) — لا تُكتب
// يدوياً؛ وكل قيمة متوقعة أدناه واقعة مستقلة من قياس C02 الحي أو من قياس D01،
// لا اشتقاقاً من الخوارزمية المختبرة نفسها.
import { describe, expect, it } from 'vitest';
import { DIGIT_POLICIES, applyDigitPolicy, digitSystemCounts, isDigitPolicy } from '@shared/domain/digits';
import { buildCacheKey } from '@shared/typesetting/model';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';

// ── البنّاء البرمجي لأنظمة الأرقام (المرجع الحتمي — من نقاط الكود لا الكتابة اليدوية) ──
const digitsOf = (zero: number, n: number): string =>
  String.fromCharCode(...Array.from({ length: n }, (_, d) => zero + d));
const AR4 = digitsOf(0x0660, 4); // ٤ محارف هندية أولى
const AR1 = digitsOf(0x0661, 1);
const FA10 = digitsOf(0x06f0, 10); // الفارسية الممتدة كاملة ۰-۹
const FA1 = digitsOf(0x06f0, 1);
const FA3 = digitsOf(0x06f2, 1);
const FW10 = digitsOf(0xff10, 10); // العرض الكامل كاملاً ０-９
const FW2_ASCII_3 = digitsOf(0xff10, 2) + '3';
const FW2_AR_3 = digitsOf(0xff10, 2) + '\u0663';

// ── عينات إضافية (هندسة مقيسة في C02 §6: أطوال 14/4/3600 وحدة) ──
const ASTRAL = '🎉 عربي 123 🚀';
const SURROGATE = 'a\uD800b1';
const LONG = ('اب١23' + '٫' + '456').repeat(400); // 9 وحدات × 400 = 3600
const NON_DIGIT_SAMPLE =
  'سلام Abc 你好 ٫٬٪ .,%/!?—«» () \u0640\u200B\u200C\u200D\n\t ' + FA10.slice(0, 4) + ' ' + FW10.slice(0, 4) + ' ﷼';

// ── النصوص المرجعية (مصفوفة القيم الثلاث) — القيم المتوقعة واقات مستقلة من قياس C02 ──
const REFS: ReadonlyArray<{ id: string; text: string; ar: string; wn: string }> = [
  { id: 'عربي خالص', text: 'السعر خمسون درهماً', ar: 'السعر خمسون درهماً', wn: 'السعر خمسون درهماً' },
  { id: 'لاتيني خالص', text: 'Hello World', ar: 'Hello World', wn: 'Hello World' },
  { id: 'مختلط (نمط T1-13)', text: 'السعر ١٢٣٫٤٥ / 123.45 دولار', ar: 'السعر ١٢٣٫٤٥ / ١٢٣.٤٥ دولار', wn: 'السعر 123٫45 / 123.45 دولار' },
  { id: 'ورم مختلط ١٢٣456', text: '١٢٣456', ar: '١٢٣٤٥٦', wn: '123456' },
  { id: 'CJK', text: 'عربي 你好世界 123 ٤٥', ar: 'عربي 你好世界 ١٢٣ ٤٥', wn: 'عربي 你好世界 123 45' },
  { id: 'فارغ', text: '', ar: '', wn: '' },
  { id: 'رموز', text: '?!…—«» () [] {}', ar: '?!…—«» () [] {}', wn: '?!…—«» () [] {}' },
  { id: 'أرقام غربية خالصة', text: '0123456789', ar: '٠١٢٣٤٥٦٧٨٩', wn: '0123456789' },
  { id: 'أرقام هندية خالصة', text: '٠١٢٣٤٥٦٧٨٩', ar: '٠١٢٣٤٥٦٧٨٩', wn: '0123456789' },
  { id: 'الأنظمة الأربعة معاً', text: '0123 ' + AR4 + ' ' + digitsOf(0x06f0, 4) + ' ' + digitsOf(0xff10, 4), ar: digitsOf(0x0660, 4) + ' ' + AR4 + ' ' + digitsOf(0x06f0, 4) + ' ' + digitsOf(0xff10, 4), wn: '0123 0123 ' + digitsOf(0x06f0, 4) + ' ' + digitsOf(0xff10, 4) },
  { id: 'فواصل مختلطة', text: '١.٥, 2/3-4 ٥٪', ar: '١.٥, ٢/٣-٤ ٥٪', wn: '1.5, 2/3-4 5٪' },
];
const REFS_NO_DIGITS = [REFS[0]!, REFS[1]!, REFS[5]!, REFS[6]!]; // عربي/لاتيني/فارغ/رموز — لا أرقام فيها
const REFS_NUMERIC = [REFS[2]!, REFS[3]!, REFS[4]!, REFS[7]!, REFS[8]!, REFS[9]!, REFS[10]!]; // السبع الرقمية
const A04_TEXT = '١٢٣ 456 ٧٨٩'; // نص مسبار A04 — الجرد {3,6,0,0} مقيساً
// خلط الأنظمة الأربعة حرفاً-بحرف — مبنى من هروبات نقاط الكود حصراً (درس C02: «۹»
// الفارسية و«９» العرض-الكامل متشابهان مرئياً؛ النسخ اليدوي أخطأ فعلاً في الجولة
// الأولى لهذه الحاضنة فاستُبدل بالهروب — البايتات نفسها مقيسة في C02 §10).
const MIXED_PER_CHAR = 'a1ب\u0662y\u06F3\uFF19z';
const STABILITY = [REFS[2]!.text, REFS[3]!.text, REFS[9]!.text]; // مختلط/ورم/أنظمة أربعة
const IDEMPOTENCE = [REFS[2]!.text, REFS[3]!.text, REFS[9]!.text, REFS[10]!.text, ASTRAL];
const CONVERTIBLE_TEXTS = [REFS[2]!.text, REFS[3]!.text, REFS[9]!.text, ASTRAL, SURROGATE];

// ── fnv1a — نسخة حرفية مع الاستشهاد: src/shared/typesetting/model.ts:266-273 (المستودع @1138e3c) ──
// الدالة خاصة بوحدة model.ts (غير مصدَّرة) والاستيراد المباشر يعطي undefined (مقيساً
// في حاضنة D01) — فالنسخ مع الاستشهاد هو الحل الموثق. تُستخدم حصراً لفحص اشتقاق
// بصمات styleHash أدناه (تثبيت البدائية والحمولة معاً).
function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// ── §1 (22 فحصاً) ────────────────────────────────────────────────────────────
describe('بوابة القيمة isDigitPolicy وDIGIT_POLICIES — صف DB/IPC غير موثوق', () => {
  it('DIGIT_POLICIES: ثلاث قيم بالضبط، والمحتوى والترتيب حرفياً ["preserve","arabic-indic","western"]', () => {
    expect(DIGIT_POLICIES).toHaveLength(3);
    expect(JSON.stringify(DIGIT_POLICIES)).toBe('["preserve","arabic-indic","western"]');
  });
  it('كل عضو في DIGIT_POLICIES يجتاز البوابة، والقيم الثلاث مقبولة فردياً', () => {
    for (const p of DIGIT_POLICIES) expect(isDigitPolicy(p)).toBe(true);
    expect(isDigitPolicy('preserve')).toBe(true);
    expect(isDigitPolicy('arabic-indic')).toBe(true);
    expect(isDigitPolicy('western')).toBe(true);
  });
  it('يرفض السلاسل المشوهة: كلمة غريبة/فارغ/حالة أحرف/فراغ زائد/شرطة سفلية', () => {
    expect(isDigitPolicy('roman')).toBe(false);
    expect(isDigitPolicy('')).toBe(false);
    expect(isDigitPolicy('PRESERVE')).toBe(false); // حساسة لحالة الأحرف
    expect(isDigitPolicy('preserve ')).toBe(false); // فراغ زائد
    expect(isDigitPolicy(' preserve')).toBe(false);
    expect(isDigitPolicy('preserve-')).toBe(false);
    expect(isDigitPolicy('arabic_indic')).toBe(false); // شرطة سفلية بدل الشرطة
  });
  it('يرفض غير السلاسل: undefined/null/أرقام/منطقي/كائن/مصفوفة/رمز/NaN', () => {
    expect(isDigitPolicy(undefined)).toBe(false);
    expect(isDigitPolicy(null)).toBe(false);
    expect(isDigitPolicy(1)).toBe(false);
    expect(isDigitPolicy(0)).toBe(false);
    expect(isDigitPolicy(true)).toBe(false);
    expect(isDigitPolicy({})).toBe(false);
    expect(isDigitPolicy(['preserve'])).toBe(false);
    expect(isDigitPolicy(Symbol('preserve'))).toBe(false);
    expect(isDigitPolicy(Number.NaN)).toBe(false);
  });
});

// ── §2 (13 فحصاً) ────────────────────────────────────────────────────────────
describe('سياسة preserve — هوية بالبت (الغياب = امتناع عن التحويل)', () => {
  it('هوية بالبت على النصوص المرجعية الأحد عشر (عربي/لاتيني/مختلط/ورم/CJK/فارغ/رموز/أرقام/أنظمة/فواصل)', () => {
    for (const r of REFS) expect(applyDigitPolicy(r.text, 'preserve')).toBe(r.text);
  });
  it('هوية بالبت على النص الفضائي (زوجان astral) والنص الطويل (3600 وحدة)', () => {
    expect(applyDigitPolicy(ASTRAL, 'preserve')).toBe(ASTRAL);
    expect(applyDigitPolicy(LONG, 'preserve')).toBe(LONG);
    expect(LONG).toHaveLength(3600); // هندسة العينة نفسها (طول مقيس في C02 §6)
  });
});

// ── §3 (26 فحصاً) ────────────────────────────────────────────────────────────
describe('النواتج الحرفية بالبت — مصفوفة القيم × النصوص المرجعية', () => {
  it('arabic-indic × النصوص بلا أرقام غربية (عربي/لاتيني/فارغ/رموز) ⇒ هوية بالبت', () => {
    for (const r of REFS_NO_DIGITS) expect(applyDigitPolicy(r.text, 'arabic-indic')).toBe(r.ar);
  });
  it('arabic-indic × النصوص الرقمية السبع (مختلط/ورم/CJK/غربية/هندية/أنظمة-أربعة/فواصل) ⇒ النواتج المقيسة حرفياً', () => {
    for (const r of REFS_NUMERIC) expect(applyDigitPolicy(r.text, 'arabic-indic')).toBe(r.ar);
  });
  it('western × النصوص بلا أرقام هندية (عربي/لاتيني/فارغ/رموز) ⇒ هوية بالبت', () => {
    for (const r of REFS_NO_DIGITS) expect(applyDigitPolicy(r.text, 'western')).toBe(r.wn);
  });
  it('western × النصوص الرقمية السبع ⇒ النواتج المقيسة حرفياً («١٢٣٫٤٥»⇒«123٫45» هجين معلن)', () => {
    for (const r of REFS_NUMERIC) expect(applyDigitPolicy(r.text, 'western')).toBe(r.wn);
  });
  it('الفضائي (astral): الزوجان الفضائيان لم يُمسا و«123» تحوّلت — طول 14 وحدة محفوظاً', () => {
    expect(applyDigitPolicy(ASTRAL, 'arabic-indic')).toBe('🎉 عربي ' + digitsOf(0x0661, 3) + ' 🚀');
    expect(applyDigitPolicy(ASTRAL, 'western')).toBe(ASTRAL); // لا أرقام هندية فيه
  });
  it('البديل المفرد (وحدة معطوبة): تعبر كما هي، والغربية وحدها تتحول', () => {
    expect(applyDigitPolicy(SURROGATE, 'arabic-indic')).toBe('a\uD800b' + AR1);
    expect(applyDigitPolicy(SURROGATE, 'western')).toBe(SURROGATE);
  });
});

// ── §4 (24 فحصاً) ────────────────────────────────────────────────────────────
describe('الخريطة حرفاً-بحرف (10+10) — الأساس المستقل للنواتج الحرفية أعلاه', () => {
  it('arabic-indic: كل محرف ASCII 0-9 ⇒ نقطة الكود U+0660+d المقابلة حرفاً-بحرف', () => {
    for (let d = 0; d <= 9; d++) {
      expect(applyDigitPolicy(String(d), 'arabic-indic')).toBe(String.fromCharCode(0x0660 + d));
    }
  });
  it('western: كل محرف U+0660-0669 ⇒ محرف ASCII المقابل حرفاً-بحرف', () => {
    for (let d = 0; d <= 9; d++) {
      expect(applyDigitPolicy(String.fromCharCode(0x0660 + d), 'western')).toBe(String(d));
    }
  });
  it('السلسلتان الكاملتان: «0123456789» ⇒ «٠١٢٣٤٥٦٧٨٩» والعكس بالبت', () => {
    expect(applyDigitPolicy('0123456789', 'arabic-indic')).toBe(digitsOf(0x0660, 10));
    expect(applyDigitPolicy(digitsOf(0x0660, 10), 'western')).toBe('0123456789');
  });
  it('الهدف الموجود أصلاً ⇒ هوية (توحيد لا تكرار) في الاتجاهين', () => {
    expect(applyDigitPolicy(digitsOf(0x0660, 10), 'arabic-indic')).toBe(digitsOf(0x0660, 10));
    expect(applyDigitPolicy('0123456789', 'western')).toBe('0123456789');
  });
});

// ── §5 (11 فحصاً) ────────────────────────────────────────────────────────────
describe('الأنظمة خارج النطاق والفواصل — فارسية ۰-۹ · عرض كامل ０-۹ · ٫٬٪', () => {
  it('الفارسية الممتدة (U+06F0-06F9): هوية تحت السياستين المحوّلتين', () => {
    expect(applyDigitPolicy(FA10, 'arabic-indic')).toBe(FA10);
    expect(applyDigitPolicy(FA10, 'western')).toBe(FA10);
  });
  it('مزيج فارسية+غربية: الغربية وحدها تتحول والفارسيتان هويتان', () => {
    expect(applyDigitPolicy(FA1 + '1' + FA3, 'arabic-indic')).toBe(FA1 + AR1 + FA3);
  });
  it('العرض الكامل (U+FF10-FF19): هوية تحت السياستين المحوّلتين', () => {
    expect(applyDigitPolicy(FW10, 'arabic-indic')).toBe(FW10);
    expect(applyDigitPolicy(FW10, 'western')).toBe(FW10);
  });
  it('مزيج عرض-كامل+ASCII: «3» وحدها تتحول بين محرفي عرض-كامل', () => {
    expect(applyDigitPolicy(FW2_ASCII_3, 'arabic-indic')).toBe(FW2_AR_3);
  });
  it('الفواصل لا تُحوَّل أبداً: ٫٬٪ هوية × السياستين وASCII كذلك — والانحرافان الهجينان المعلنان', () => {
    expect(applyDigitPolicy('٫٬٪', 'arabic-indic')).toBe('٫٬٪'); // ٫ U+066B · ٬ U+066C · ٪ U+066A
    expect(applyDigitPolicy('٫٬٪', 'western')).toBe('٫٬٪');
    expect(applyDigitPolicy('١٬٢٣٤٪', 'western')).toBe('1٬234٪'); // الأرقام تتحول والفواصل تبقى
    expect(applyDigitPolicy('. , % / - ; :', 'arabic-indic')).toBe('. , % / - ; :');
    expect(applyDigitPolicy('1.5', 'arabic-indic')).toBe('١.٥'); // النقطة العشرية ASCII تبقى
  });
});

// ── §6 (14 فحصاً) ────────────────────────────────────────────────────────────
describe('حفظ الطول — السياستان المحوّلتان (وحدة-بوحدة في نفس المواضع)', () => {
  it('طول الناتج = طول المدخل على النصوص المرجعية الأحد عشر للسياستين معاً', () => {
    for (const r of REFS) {
      expect(applyDigitPolicy(r.text, 'arabic-indic')).toHaveLength(r.text.length);
      expect(applyDigitPolicy(r.text, 'western')).toHaveLength(r.text.length);
    }
  });
  it('طول الناتج = طول المدخل على الفضائي (14) والبديل المفرد (4) والطويل (3600)', () => {
    for (const t of [ASTRAL, SURROGATE, LONG]) {
      expect(applyDigitPolicy(t, 'arabic-indic')).toHaveLength(t.length);
      expect(applyDigitPolicy(t, 'western')).toHaveLength(t.length);
    }
  });
});

// ── §7 (6 فحوص) ─────────────────────────────────────────────────────────────
describe('الثبات — حتمية خالصة (نفس المدخل مرتين = نفس الناتج بالبت)', () => {
  it('الثبات × arabic-indic على الحالات الثلاث (مختلط/ورم/أنظمة أربعة)', () => {
    for (const t of STABILITY) expect(applyDigitPolicy(t, 'arabic-indic')).toBe(applyDigitPolicy(t, 'arabic-indic'));
  });
  it('الثبات × western على الحالات الثلاث نفسها', () => {
    for (const t of STABILITY) expect(applyDigitPolicy(t, 'western')).toBe(applyDigitPolicy(t, 'western'));
  });
});

// ── §8 (10 فحوص) ────────────────────────────────────────────────────────────
describe('Idempotence — إعادة تطبيق نفس السياسة هوية (مدايا النظامين منفصلتان)', () => {
  it('arabic-indic: إعادة التطبيق = التطبيق (خمس عينات: مختلط/ورم/أنظمة/فواصل/فضائي)', () => {
    for (const t of IDEMPOTENCE) {
      expect(applyDigitPolicy(applyDigitPolicy(t, 'arabic-indic'), 'arabic-indic')).toBe(applyDigitPolicy(t, 'arabic-indic'));
    }
  });
  it('western: إعادة التطبيق = التطبيق (العينات الخمس نفسها)', () => {
    for (const t of IDEMPOTENCE) {
      expect(applyDigitPolicy(applyDigitPolicy(t, 'western'), 'western')).toBe(applyDigitPolicy(t, 'western'));
    }
  });
});

// ── §9 (8 فحوص) ─────────────────────────────────────────────────────────────
describe('العكسية الجزئية للأرقام حصراً — الدورة بين النظامين', () => {
  it('السلسلتان الكاملتان: هندي→western→arabic-indic = الأصل، وغربي→arabic-indic→western = الأصل بالبت', () => {
    expect(applyDigitPolicy(applyDigitPolicy(digitsOf(0x0660, 10), 'western'), 'arabic-indic')).toBe(digitsOf(0x0660, 10));
    expect(applyDigitPolicy(applyDigitPolicy('0123456789', 'arabic-indic'), 'western')).toBe('0123456789');
  });
  it('نص بنظام واحد: الدورة تعيد الأصل حرفياً في الاتجاهين (الفواصل لم تُمس أصلاً)', () => {
    expect(applyDigitPolicy(applyDigitPolicy('السعر ١٢٣٫٤٥ دولار', 'western'), 'arabic-indic')).toBe('السعر ١٢٣٫٤٥ دولار');
    expect(applyDigitPolicy(applyDigitPolicy('السعر 123.45 دولار', 'arabic-indic'), 'western')).toBe('السعر 123.45 دولار');
  });
  it('نص بنظامين: الدورة توحّد إلى نظام السياسة الثانية — خاصية معلنة لا عيب (الاتجاهان)', () => {
    expect(applyDigitPolicy(applyDigitPolicy('١٢٣ 456', 'western'), 'arabic-indic')).toBe('١٢٣ ٤٥٦');
    expect(applyDigitPolicy(applyDigitPolicy('١٢٣ 456', 'arabic-indic'), 'western')).toBe('123 456');
  });
  it('غير الأرقام ينجو من الدورة كاملة، وكل رقم هندي يدور western→arabic-indic إلى نفسه (تناظر 10×10)', () => {
    expect(applyDigitPolicy(applyDigitPolicy('٫٬٪.,-/', 'arabic-indic'), 'western')).toBe('٫٬٪.,-/');
    for (let d = 0; d <= 9; d++) {
      const ar = String.fromCharCode(0x0660 + d);
      expect(applyDigitPolicy(applyDigitPolicy(ar, 'western'), 'arabic-indic')).toBe(ar);
    }
  });
});

// ── §10 (15 فحصاً) ───────────────────────────────────────────────────────────
describe('digitSystemCounts — جرد الأنظمة الأربعة (للQC/الإعلان، لا تحويل)', () => {
  it('الفارغ والأنظمة الخالصة: أصفار أربعة · {3,0,0,0} · {0,4,0,0} · {0,0,4,0} · {0,0,0,4}', () => {
    expect(digitSystemCounts('')).toStrictEqual({ western: 0, arabicIndic: 0, extended: 0, fullWidth: 0 });
    expect(digitSystemCounts('123')).toStrictEqual({ western: 3, arabicIndic: 0, extended: 0, fullWidth: 0 });
    expect(digitSystemCounts(AR4)).toStrictEqual({ western: 0, arabicIndic: 4, extended: 0, fullWidth: 0 });
    expect(digitSystemCounts(digitsOf(0x06f0, 4))).toStrictEqual({ western: 0, arabicIndic: 0, extended: 4, fullWidth: 0 });
    expect(digitSystemCounts(digitsOf(0xff10, 4))).toStrictEqual({ western: 0, arabicIndic: 0, extended: 0, fullWidth: 4 });
  });
  it('النصوص المركبة: A04 «١٢٣ 456 ٧٨٩» {3,6,0,0} · T1-13 {5,5,0,0} (الفواصل ./٫ لا تُعد) · الأنظمة الأربعة {4,4,4,4}', () => {
    expect(digitSystemCounts(A04_TEXT)).toStrictEqual({ western: 3, arabicIndic: 6, extended: 0, fullWidth: 0 });
    expect(digitSystemCounts(REFS[2]!.text)).toStrictEqual({ western: 5, arabicIndic: 5, extended: 0, fullWidth: 0 });
    expect(digitSystemCounts(REFS[9]!.text)).toStrictEqual({ western: 4, arabicIndic: 4, extended: 4, fullWidth: 4 });
  });
  it('الخلط حرفاً-بحرف {1,1,1,1} (الحروف لا تُعد) · الفواصل كلها أصفار · وحدات astral لا تُساء قراءتها {1,1,0,0}', () => {
    expect(digitSystemCounts(MIXED_PER_CHAR)).toStrictEqual({ western: 1, arabicIndic: 1, extended: 1, fullWidth: 1 });
    expect(digitSystemCounts('٫٬٪.,-/%')).toStrictEqual({ western: 0, arabicIndic: 0, extended: 0, fullWidth: 0 });
    expect(digitSystemCounts('🎉1٠🚀')).toStrictEqual({ western: 1, arabicIndic: 1, extended: 0, fullWidth: 0 });
  });
  it('العينة غير الرقمية: {0,0,4,4} — فارسية وعرض-كامل فقط (تثبيت نقاء العينة)', () => {
    expect(digitSystemCounts(NON_DIGIT_SAMPLE)).toStrictEqual({ western: 0, arabicIndic: 0, extended: 4, fullWidth: 4 });
  });
  it('preserve لا يغيّر الجرد إطلاقاً', () => {
    expect(digitSystemCounts(applyDigitPolicy(REFS[2]!.text, 'preserve'))).toStrictEqual(digitSystemCounts(REFS[2]!.text));
  });
  it('الجرد بعد التحويل يشتق علم DIGIT_POLICY_APPLIED: «0123 456»⇒arabic-indic {0,7,0,0} · «٠١٢ ٣٤٥»⇒western {6,0,0,0}', () => {
    expect(digitSystemCounts(applyDigitPolicy('0123 456', 'arabic-indic'))).toStrictEqual({ western: 0, arabicIndic: 7, extended: 0, fullWidth: 0 });
    expect(digitSystemCounts(applyDigitPolicy('٠١٢ ٣٤٥', 'western'))).toStrictEqual({ western: 6, arabicIndic: 0, extended: 0, fullWidth: 0 });
  });
});

// ── §11 (4 فحوص) ────────────────────────────────────────────────────────────
describe('كل محرف غير رقمي لا يُمس أبداً — القرار (د) حرفاً-بحرف', () => {
  const isWesternDigit = (ch: string): boolean => ch >= '0' && ch <= '9';
  const isArabicIndicDigit = (ch: string): boolean => ch >= '٠' && ch <= '٩';
  const assertOnlyConvertibleChanged = (policy: 'arabic-indic' | 'western'): void => {
    const isConvertible = policy === 'arabic-indic' ? isWesternDigit : isArabicIndicDigit;
    for (const t of CONVERTIBLE_TEXTS) {
      const o = applyDigitPolicy(t, policy);
      expect(o).toHaveLength(t.length);
      for (let i = 0; i < t.length; i++) {
        if (o[i] !== t[i]) expect(isConvertible(t[i]!)).toBe(true); // كل موضع اختلف = رقم مصدر قابل للتحويل حصراً
      }
    }
  };
  it('عينة غير-رقمية شاملة (حروف/فراغات/رموز/علامات/Cf/فارسية/عرض-كامل): هوية تحت السياستين', () => {
    expect(applyDigitPolicy(NON_DIGIT_SAMPLE, 'arabic-indic')).toBe(NON_DIGIT_SAMPLE);
    expect(applyDigitPolicy(NON_DIGIT_SAMPLE, 'western')).toBe(NON_DIGIT_SAMPLE);
  });
  it('الفحص الموضعي الشامل تحت arabic-indic: كل موضع اختلف هو رقم غربي قابل للتحويل حصراً', () => {
    assertOnlyConvertibleChanged('arabic-indic');
  });
  it('الفحص الموضعي الشامل تحت western: كل موضع اختلف هو رقم هندي قابل للتحويل حصراً', () => {
    assertOnlyConvertibleChanged('western');
  });
});

// ── §12 (11 فحصاً + فحص الاشتقاق) ───────────────────────────────────────────
describe('بصمات styleHash — كناريات buildCacheKey (إعادة إنتاج قياسات P15-B03 حرفياً)', () => {
  // نفس منهجية B03: buildCacheKey('سلام','font', style) — styleHash مستقل عن النص/الخط
  const h = (st: object): string => buildCacheKey('سلام', 'font', st as never).styleHash;
  const hAbsent = h({ ...DEFAULT_TEXT_STYLE });
  const hPreserve = h({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'preserve' });
  const hArabic = h({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'arabic-indic' });
  const hWestern = h({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'western' });

  it('الحقل الغائب = c79bc61b (بصمة كل الكتل القائمة)، وundefined صريح ≡ الغائب بالبت (JSON.stringify يسقط undefined)', () => {
    expect(hAbsent).toBe('c79bc61b');
    expect(h({ ...DEFAULT_TEXT_STYLE, digitPolicy: undefined })).toBe('c79bc61b');
  });
  it("'preserve' المجسَّد = 52cfbe4c — والفخ الحاسم: ≠ الغائب (الافتراض غياب لا قيمة، والختم شرطي إلزاماً)", () => {
    expect(hPreserve).toBe('52cfbe4c');
    expect(hAbsent).not.toBe(hPreserve);
  });
  it("'arabic-indic' = e341531c و'western' = 882b2bec — مطابقة B03 بالبت", () => {
    expect(hArabic).toBe('e341531c');
    expect(hWestern).toBe('882b2bec');
  });
  it('القيم الثلاث بصمات متمايزة زوجياً (تمايز مخرجات الرسم)', () => {
    expect(hPreserve).not.toBe(hArabic);
    expect(hArabic).not.toBe(hWestern);
    expect(hWestern).not.toBe(hPreserve);
  });
  it('الغائب ≡ undefined بالبت في JSON.stringify نفسه (مصدر تساوي البصمتين)', () => {
    expect(JSON.stringify({ ...DEFAULT_TEXT_STYLE, digitPolicy: undefined })).toBe(JSON.stringify(DEFAULT_TEXT_STYLE));
  });
  it('styleHash مستقل عن (text, fontKey) — الهوية النمطية مكتفية', () => {
    expect(buildCacheKey('نص آخر', 'خط آخر', { ...DEFAULT_TEXT_STYLE, digitPolicy: 'western' } as never).styleHash).toBe(hWestern);
  });
  it('roundtrip JSON (عمود style) يحفظ الحقل', () => {
    expect((JSON.parse(JSON.stringify({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'western' })) as Record<string, unknown>).digitPolicy).toBe('western');
  });
  it('قراءة صف قديم بنمط {...DEFAULT_TEXT_STYLE, ...jsonParse(style,{})}: بصمة c79bc61b (التوافق الرجعي للكتل القائمة)', () => {
    expect(h({ ...DEFAULT_TEXT_STYLE, ...JSON.parse('{}') })).toBe(hAbsent);
  });
  it('اشتقاق البصمات من الحملة نفسها عبر fnv1a المنسوخة (مع الاستشهاد): [core,null,null,null] تعيد إنتاج الأربع حرفياً', () => {
    // حمولة styleHash كما في buildCacheKey (model.ts:275-287): core = النمط كاملاً
    // (لا padding/effects/fallbacks) وnormalizeEffectStack(undefined) = null (effectsContract.ts:251-252)
    // — البصمات الأربع أعلاه مقيسة من هذا الاشتقاق نفسه في حاضنة D01.
    const payload = (st: object): string => JSON.stringify([st, null, null, null]);
    expect(fnv1a(payload(DEFAULT_TEXT_STYLE))).toBe('c79bc61b');
    expect(fnv1a(payload({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'preserve' }))).toBe('52cfbe4c');
    expect(fnv1a(payload({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'arabic-indic' }))).toBe('e341531c');
    expect(fnv1a(payload({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'western' }))).toBe('882b2bec');
  });
});
