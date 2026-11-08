// اختبارات حدود التحقق للنموذج الموحد — STAGE 04 · PHASE 05
// كل فحص من مواصفة التحقق يقابله توكيد رافض بكود مصنَّف — لا toThrow عامة.
// يغلق اختبارياً: NEW-03-01 (NaN)، NEW-03-02 (فارغ)، NEW-03-03 (قيم معدومة).
import { describe, expect, it } from 'vitest';
import {
  validateTextBox,
  validateStyleFields,
  classifyText,
  sanitizeText,
  stripControlChars,
  validateTextBlock,
} from '@shared/domain/validation';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';
// P15 (S04 · C01-9): بوابتا enum الجديدتان + كناري بصمات الغرس — D03 additions.
import { buildCacheKey } from '@shared/typesetting/model';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';

describe('validateTextBox — هندسة الصندوق (NEW-03-01)', () => {
  it('يرفض NaN وInfinity لكل بعد بكود BOX_NOT_FINITE', () => {
    expect(validateTextBox({ w: NaN, h: 100 })).toEqual([{ code: 'BOX_NOT_FINITE', field: 'w' }]);
    expect(validateTextBox({ w: 100, h: NaN })).toEqual([{ code: 'BOX_NOT_FINITE', field: 'h' }]);
    expect(validateTextBox({ w: Infinity, h: 100 })[0]!.code).toBe('BOX_NOT_FINITE');
    expect(validateTextBox({ w: -Infinity, h: 100 })[0]!.code).toBe('BOX_NOT_FINITE');
  });
  it('يرفض الأبعاد المعدومة/السالبة بكود BOX_NON_POSITIVE', () => {
    expect(validateTextBox({ w: 0, h: 100 })).toEqual([{ code: 'BOX_NON_POSITIVE', field: 'w' }]);
    expect(validateTextBox({ w: 100, h: 0 })).toEqual([{ code: 'BOX_NON_POSITIVE', field: 'h' }]);
    expect(validateTextBox({ w: -5, h: 100 })[0]!.code).toBe('BOX_NON_POSITIVE');
  });
  it('يرفض الأبعاد فوق السقف بكود BOX_TOO_LARGE', () => {
    expect(validateTextBox({ w: 20001, h: 100 })[0]!.code).toBe('BOX_TOO_LARGE');
    expect(validateTextBox({ w: 100, h: 999999 })[0]!.code).toBe('BOX_TOO_LARGE');
  });
  it('يقبل الهندسة السليمة بلا مشكلات', () => {
    expect(validateTextBox({ w: 300, h: 120 })).toEqual([]);
    expect(validateTextBox({ w: 0.5, h: 0.5 })).toEqual([]);
  });
});

describe('validateStyleFields — نمط التنضيد (NEW-03-03)', () => {
  const ok = { fontFamily: 'Noto Naskh Arabic', fontSize: 18, minFontSize: 10, lineHeight: 1.6 };
  it('يرفض fontSize معدوماً/NaN/خارج المدى', () => {
    expect(validateStyleFields({ ...ok, fontSize: 0 })[0]!.code).toBe('FONT_SIZE_NON_POSITIVE');
    expect(validateStyleFields({ ...ok, fontSize: NaN })[0]!.code).toBe('FONT_SIZE_NON_POSITIVE');
    expect(validateStyleFields({ ...ok, fontSize: 600 })[0]!.code).toBe('FONT_SIZE_OUT_OF_RANGE');
    expect(validateStyleFields({ ...ok, fontSize: 0.5 })[0]!.code).toBe('FONT_SIZE_OUT_OF_RANGE');
  });
  it('يرفض lineHeight معدوماً/خارج المدى', () => {
    expect(validateStyleFields({ ...ok, lineHeight: 0 })[0]!.code).toBe('LINE_HEIGHT_NON_POSITIVE');
    expect(validateStyleFields({ ...ok, lineHeight: -1 })[0]!.code).toBe('LINE_HEIGHT_NON_POSITIVE');
    expect(validateStyleFields({ ...ok, lineHeight: 9 })[0]!.code).toBe('LINE_HEIGHT_OUT_OF_RANGE');
    expect(validateStyleFields({ ...ok, lineHeight: 0.2 })[0]!.code).toBe('LINE_HEIGHT_OUT_OF_RANGE');
  });
  it('يرفض minFontSize تحت الأرضية أو فوق fontSize', () => {
    expect(validateStyleFields({ ...ok, minFontSize: 2 })[0]!.code).toBe('MIN_FONT_SIZE_OUT_OF_RANGE');
    expect(validateStyleFields({ ...ok, minFontSize: 20 })[0]!.code).toBe('MIN_GT_FONT_SIZE');
  });
  it('يرفض fontFamily فارغاً أو بمسار اجتياز', () => {
    expect(validateStyleFields({ ...ok, fontFamily: '' })[0]!.code).toBe('FONT_FAMILY_INVALID');
    expect(validateStyleFields({ ...ok, fontFamily: '../../etc/passwd' })[0]!.code).toBe('FONT_FAMILY_INVALID');
    expect(validateStyleFields({ ...ok, fontFamily: 'a/b' })[0]!.code).toBe('FONT_FAMILY_INVALID');
    expect(validateStyleFields({ fontFamily: 123 as unknown as string, fontSize: 18, minFontSize: 10, lineHeight: 1.6 })[0]!.code).toBe('FONT_FAMILY_INVALID');
  });
  it('يقبل النمط السليم بلا مشكلات', () => {
    expect(validateStyleFields(ok)).toEqual([]);
  });
});

describe('classifyText — تصنيف المحتوى (NEW-03-02)', () => {
  const invalidCodes = (t: string): string[] => {
    const c = classifyText(t);
    return c.cls === 'invalid' ? c.issues.map((i) => i.code) : [];
  };
  it('الفارغ والفراغات فقط = empty — لا invalid ولا ok', () => {
    expect(classifyText('')).toEqual({ cls: 'empty' });
    expect(classifyText('   ')).toEqual({ cls: 'empty' });
    expect(classifyText('\n\t\n')).toEqual({ cls: 'empty' });
  });
  it('النص السليم = ok', () => {
    expect(classifyText('سلام')).toEqual({ cls: 'ok' });
    expect(classifyText('مرحبا بالعالم\nسطر ثانٍ')).toEqual({ cls: 'ok' });
  });
  it('محارف التحكم الممنوعة → TEXT_CONTROL_CHARS (\n و\t مسموحان)', () => {
    expect(invalidCodes('سل\u0000ام')[0]).toBe('TEXT_CONTROL_CHARS');
    expect(invalidCodes('سل\u0007ام')[0]).toBe('TEXT_CONTROL_CHARS');
    expect(invalidCodes('سل\u009Fام')[0]).toBe('TEXT_CONTROL_CHARS');
    // \n و\t ليسا تحكماً ممنوعاً — النص متعدد الأسطر سليم
    expect(classifyText('a\tb\nc').cls).toBe('ok');
  });
  it('تجاوز سقف الطول → TEXT_TOO_LONG', () => {
    expect(invalidCodes('a'.repeat(10001))[0]).toBe('TEXT_TOO_LONG');
    expect(classifyText('a'.repeat(10000)).cls).toBe('ok'); // الحد نفسه مقبول
  });
});

describe('sanitizeText — تعقيم الحدود', () => {
  it('يوحد نهايات الأسطر CRLF/CR → LF', () => {
    expect(sanitizeText('a\r\nb')).toBe('a\nb');
    expect(sanitizeText('a\rb')).toBe('a\nb');
  });
  it('يستبدل البدائل المفردة بـ U+FFFD (لا كسر ترميز لاحقاً)', () => {
    expect(sanitizeText('a\uD800b')).toBe('a\uFFFDb');
    expect(sanitizeText('a\uDC00b')).toBe('a\uFFFDb');
    expect(sanitizeText('a😀b')).toBe('a😀b'); // الزوج السليم يبقى
  });
  it('stripControlChars يزيل المحارف الممنوعة لمدخلات الاستيراد', () => {
    expect(stripControlChars('سل\u0000\u0007ام')).toBe('سلام');
  });
});

describe('validateTextBlock — التحقق الكامل للكتلة', () => {
  it('يقبل الكتلة السليمة ويعيد قيمتها', () => {
    const v = validateTextBlock({ text: 'سلام', box: { w: 100, h: 50 }, style: { fontFamily: 'Noto Naskh Arabic', fontSize: 18, minFontSize: 10, lineHeight: 1.6 } });
    expect(v.ok).toBe(true);
    expect(v.value!.text).toBe('سلام');
    expect(v.issues).toEqual([]);
  });
  it('يجمع مشكلات الصندوق والنمط والنص معاً (لا يكفي رفض صامت)', () => {
    const v = validateTextBlock({ text: 'سل\u0000ام', box: { w: NaN, h: 0 }, style: { fontSize: 0 } as never });
    expect(v.ok).toBe(false);
    const codes = v.issues.map((i) => i.code);
    expect(codes).toContain('BOX_NOT_FINITE');
    expect(codes).toContain('BOX_NON_POSITIVE');
    expect(codes).toContain('FONT_SIZE_NON_POSITIVE');
    expect(codes).toContain('FONT_FAMILY_INVALID');
    expect(codes).toContain('TEXT_CONTROL_CHARS');
  });
});

describe('engine.layout — الناتج المصنَّف على الحدود (تكامل التحقيق بالمحرك)', () => {
  it('هندسة NaN → invalid (كان: overflow=false كذباً + مواضع NaN — NEW-03-01)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = await engine.layout('سلام', { w: NaN, h: 100 }, { fontSize: 18 });
    expect(res.kind).toBe('invalid');
    expect(res.kind === 'invalid' && res.issues.some((i) => i.code === 'BOX_NOT_FINITE')).toBe(true);
  });
  it('نص فارغ → empty وحجم الخط كما هو (لا تصغير autofit — NEW-03-02)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = await engine.layout('', { w: 100, h: 50 }, { fontSize: 24, minFontSize: 8, autofit: true });
    expect(res.kind).toBe('empty');
    expect(res.kind === 'empty' && res.fontSize).toBe(24); // لم يُصغَّر إلى 8
    const ws = await engine.layout('   \n\t ', { w: 100, h: 50 }, { fontSize: 24, minFontSize: 8, autofit: true });
    expect(ws.kind).toBe('empty');
    expect(ws.kind === 'empty' && ws.fontSize).toBe(24);
  });
  it('fontSize=0 / lineHeight=0 → invalid (كان: «نجاح» منحرف — NEW-03-03)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const a = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 0 });
    expect(a.kind).toBe('invalid');
    const b = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, lineHeight: 0 });
    expect(b.kind).toBe('invalid');
  });
  it('نمط جزئي → يُدمج بالافتراضيات وينجح (توافق صفوف قواعد البيانات القديمة)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20 });
    expect(res.kind).toBe('ok');
    if (res.kind === 'ok') {
      expect(res.lines.length).toBe(1);
      expect(res.cacheKey).toBeDefined();
      // PHASE 11→20: الترقية stage4-1.6.0 — مسار widthAtY يغيّر هندسة نفس المفتاح (إعادة قفل P20)
      expect(res.cacheKey!.engineVersion).toBe('stage4-1.6.0');
    }
  });
  it('نص بمحارف تحكم ممنوعة → invalid بمشكلة مصنفة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = await engine.layout('سل\u0000ام', { w: 100, h: 50 }, { fontSize: 18 });
    expect(res.kind).toBe('invalid');
    expect(res.kind === 'invalid' && res.issues.some((i) => i.code === 'TEXT_CONTROL_CHARS')).toBe(true);
  });
  it('شروط المراجعين (P05-A08/A10): letterSpacing NaN وalign/direction غير تعداديين ونص غير نصي → رفض', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const ls = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, letterSpacing: NaN });
    expect(ls.kind).toBe('invalid');
    expect(ls.kind === 'invalid' && ls.issues.some((i) => i.code === 'LETTER_SPACING_INVALID')).toBe(true);
    const al = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, align: 'middle' as never });
    expect(al.kind === 'invalid' && al.issues.some((i) => i.code === 'ALIGN_INVALID')).toBe(true);
    const dr = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, direction: 'ttb' as never });
    expect(dr.kind === 'invalid' && dr.issues.some((i) => i.code === 'DIRECTION_INVALID')).toBe(true);
    const notStr = await engine.layout(null as unknown as string, { w: 100, h: 50 }, { fontSize: 18 });
    expect(notStr.kind === 'invalid' && notStr.issues.some((i) => i.code === 'TEXT_NOT_STRING')).toBe(true);
  });

  it('PHASE 09 (FR-T4-005): بوابات features — غير كائن/وسم فاسد/قيمة غير صحيحة → رفض مصنَّف', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // ليس كائناً
    const arr = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, features: ['kern'] as never });
    expect(arr.kind === 'invalid' && arr.issues.some((i) => i.code === 'FEATURES_INVALID')).toBe(true);
    // وسم أطول من 4 محارف
    const tag = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, features: { toolong: 0 } });
    expect(tag.kind === 'invalid' && tag.issues.some((i) => i.code === 'FEATURE_TAG_INVALID')).toBe(true);
    // قيمة غير صحيحة / سالبة
    const val = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, features: { kern: 1.5 } });
    expect(val.kind === 'invalid' && val.issues.some((i) => i.code === 'FEATURE_VALUE_INVALID')).toBe(true);
    const neg = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, features: { kern: -1 } });
    expect(neg.kind === 'invalid' && neg.issues.some((i) => i.code === 'FEATURE_VALUE_INVALID')).toBe(true);
    // والصالح يمر (kern=0 ميزة مشروعة)
    const ok = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, features: { kern: 0 } });
    expect(ok.kind).toBe('ok');
  });

  it('PHASE 12 (V07): بوابات كاشيدات الضبط — kashidaMaxPerWord/Line خارج [1..8]/[1..64] → KASHIDA_FIELDS_INVALID', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    for (const bad of [0, 9, 2.5, NaN]) {
      const res = await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20, align: 'justify', kashidaMaxPerWord: bad });
      expect(res.kind).toBe('invalid');
      if (res.kind === 'invalid') expect(res.issues.some((i) => i.code === 'KASHIDA_FIELDS_INVALID')).toBe(true);
    }
    for (const bad of [0, 65, '2' as unknown as number]) {
      const res = await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20, align: 'justify', kashidaMaxPerLine: bad });
      expect(res.kind).toBe('invalid');
      if (res.kind === 'invalid') expect(res.issues.some((i) => i.code === 'KASHIDA_FIELDS_INVALID')).toBe(true);
    }
    // القبول: الحدود الدنيا والعليا (هوية الغائب ضمن اختبارات 51/599 القائمة)
    for (const ok of [1, 8]) {
      const res = await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20, align: 'justify', kashidaMaxPerWord: ok });
      expect(res.kind).toBe('ok');
    }
    const okLine = await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20, align: 'justify', kashidaMaxPerLine: 64 });
    expect(okLine.kind).toBe('ok');
  });

  it('PHASE 15 (S04 · C01-9): بوابة digitPolicy — قيمة غير تعدادية → DIGIT_POLICY_INVALID مصنَّفاً (رفض لا سقوط)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // الحالة الحرفية من S04: 'roman' — إعلان واحد {code, field} بلا إضافات (سقوط قالب B04-ب(1) بحسم C01-9)
    const dp = await engine.layout('السعر 123.45 دولار', { w: 300, h: 100 }, { fontSize: 18, digitPolicy: 'roman' as never });
    expect(dp.kind).toBe('invalid');
    expect(dp.kind === 'invalid' && dp.issues).toEqual([{ code: 'DIGIT_POLICY_INVALID', field: 'digitPolicy' }]);
    // قيم فاسدة أخرى بنفس الصنف — نمط تعدد القيم في it واحد (:180-183)
    const latin = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, digitPolicy: 'latin' as never });
    expect(latin.kind === 'invalid' && latin.issues.some((i) => i.code === 'DIGIT_POLICY_INVALID')).toBe(true);
    const num = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, digitPolicy: 42 as never });
    expect(num.kind === 'invalid' && num.issues.some((i) => i.code === 'DIGIT_POLICY_INVALID')).toBe(true);
    const nullable = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, digitPolicy: null as never });
    expect(nullable.kind === 'invalid' && nullable.issues.some((i) => i.code === 'DIGIT_POLICY_INVALID')).toBe(true);
  });

  it('PHASE 15 (S04 · C01-7): بوابة orientation — قيمة غير تعدادية → ORIENTATION_INVALID مصنَّفاً', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // الحالة الحرفية من S04: 'diagonal' — إعلان واحد {code, field}
    const or = await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 18, orientation: 'diagonal' as never });
    expect(or.kind).toBe('invalid');
    expect(or.kind === 'invalid' && or.issues).toEqual([{ code: 'ORIENTATION_INVALID', field: 'orientation' }]);
    // حساسية حالة الأحرف والمصنفات الأخرى — نمط :180-183
    const mixed = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, orientation: 'Vertical' as never });
    expect(mixed.kind === 'invalid' && mixed.issues.some((i) => i.code === 'ORIENTATION_INVALID')).toBe(true);
    const num = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, orientation: 42 as never });
    expect(num.kind === 'invalid' && num.issues.some((i) => i.code === 'ORIENTATION_INVALID')).toBe(true);
  });

  it('PHASE 15 (S04): القيم الصالحة الثلاث والاثنتان تمر — والغياب يمر بهوية بصمة c79bc61b (لا انزياح كاش)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // حلقة القيم الصالحة — نمط :221-226 (القبول عند الحدود)
    for (const policy of ['preserve', 'arabic-indic', 'western'] as const) {
      const res = await engine.layout('السعر 123.45 دولار', { w: 300, h: 100 }, { fontSize: 20, digitPolicy: policy });
      expect(res.kind).toBe('ok');
    }
    for (const orientation of ['horizontal', 'vertical'] as const) {
      const res = await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20, orientation });
      expect(res.kind).toBe('ok');
    }
    const both = await engine.layout('السعر 123.45 دولار', { w: 300, h: 100 }, { fontSize: 20, digitPolicy: 'western', orientation: 'vertical' });
    expect(both.kind).toBe('ok');
    // الغياب: هوية الكتل القائمة — النمط الفارغ يدمج DEFAULT_TYPESET_STYLE بالبت
    // (fontSize 18 لا 20!) فبصمة styleHash تبقى c79bc61b كما قبل المرحلة (S03: صفر
    // تعديل كود على buildCacheKey — مُقيس حياً: النمط الفارغ ⇒ c79bc61b، {fontSize:20} ⇒ c4239bdc)
    const absent = await engine.layout('السعر 123.45 دولار', { w: 300, h: 100 }, {});
    expect(absent.kind).toBe('ok');
    if (absent.kind === 'ok') expect(absent.cacheKey!.styleHash).toBe('c79bc61b');
  });

  it('PHASE 15 (S04): التقاء البوابتين ببوابات قائمة — إعلانات متجمعة بلا حجب (نمط :117-126)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const a = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 18, direction: 'ttb' as never, digitPolicy: 'roman' as never });
    expect(a.kind).toBe('invalid');
    if (a.kind === 'invalid') {
      expect(a.issues.map((i) => i.code)).toEqual(['DIRECTION_INVALID', 'DIGIT_POLICY_INVALID']); // ترتيب الكود الحرفي
    }
    const b = await engine.layout('سلام', { w: 100, h: 50 }, { fontSize: 0, orientation: 'diagonal' as never });
    expect(b.kind).toBe('invalid');
    if (b.kind === 'invalid') {
      expect(b.issues.map((i) => i.code)).toEqual(['FONT_SIZE_NON_POSITIVE', 'ORIENTATION_INVALID']);
    }
  });
});

// ── P15 (S04 · D03-ب): كناري buildCacheKey — بصمة الغائب c79bc61b لا تنزاح بالغرس ──
describe('PHASE 15 (S04): كناري buildCacheKey — بصمة الغائب c79bc61b لا تنزاح بالغرس', () => {
  it('الغائب ≡ undefined الصريح ≡ صف DB قديم ⇒ c79bc61b بالبت (قبل الغرس = بعده)', () => {
    // نمط effects-contract.test.ts:342 حرفياً — S03: صفر تعديل كود على المعادلة؛
    // JSON.stringify يسقط undefined فالغياب لا يدخل core — البصمة كما كانت قبل المرحلة.
    const h = (st: object): string => buildCacheKey('سلام', 'font', st as never).styleHash;
    expect(h({ ...DEFAULT_TEXT_STYLE })).toBe('c79bc61b'); // بصمة كل الكتل القائمة — الثابت الجوهري
    expect(h({ ...DEFAULT_TEXT_STYLE, digitPolicy: undefined, orientation: undefined })).toBe('c79bc61b');
    // قراءة صف قديم بقناة projectService.ts:324: {...DEFAULT_TEXT_STYLE, ...jsonParse(r.style, {})}
    expect(h({ ...DEFAULT_TEXT_STYLE, ...JSON.parse('{}') })).toBe('c79bc61b');
  });

  it('القيم المجسَّدة بصماتها المقيسة (B03 §2/§3 · مسبار P15-D03 §6) — تحرك البصمة ⇒ تحرك الرسم', () => {
    const h = (st: object): string => buildCacheKey('سلام', 'font', st as never).styleHash;
    expect(h({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'preserve' })).toBe('52cfbe4c'); // الفخ الحاسم: المجسَّد ≠ الغائب
    expect(h({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'arabic-indic' })).toBe('e341531c');
    expect(h({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'western' })).toBe('882b2bec');
    expect(h({ ...DEFAULT_TEXT_STYLE, orientation: 'horizontal' })).toBe('39ef7023');
    expect(h({ ...DEFAULT_TEXT_STYLE, orientation: 'vertical' })).toBe('d8bd74bd');
    expect(h({ ...DEFAULT_TEXT_STYLE, digitPolicy: 'western', orientation: 'vertical' })).toBe('86544e88'); // قياس P15-D03 §6
    const five = ['52cfbe4c', 'e341531c', '882b2bec', '39ef7023', 'd8bd74bd'];
    expect(new Set(five).size).toBe(5); // تمايز زوجي كامل — بصمات رسم متمايزة
  });
});
