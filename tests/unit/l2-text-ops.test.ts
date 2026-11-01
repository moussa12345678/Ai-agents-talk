// L2 · P15 — اختبارات عمليات النص: بحث/استبدال + تنسيق جماعي + استيراد/تصدير
import { describe, expect, it } from 'vitest';
import {
  exportTextsJson,
  exportTextsTxt,
  importTextsJson,
  importTextsTxt,
  planBatchFormat,
  planFindReplace,
  transformCase,
} from '@main/services/editor/textOps';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';

const blocks = [
  { id: 'b1', regionId: 'r1', arabic: 'مرحبا بالعالم', source: 'Hello world' },
  { id: 'b2', regionId: 'r2', arabic: 'العالم كبير', source: 'World is big' },
  { id: 'b3', regionId: null, arabic: 'لا شيء هنا', source: '' },
];

describe('بحث واستبدال قابل للتراجع', () => {
  it('استبدال نصي بسيط في العربية', () => {
    const plan = planFindReplace(blocks, 'العالم', 'الكون', { scope: 'page', regex: false, caseSensitive: false, wholeWord: false, field: 'arabic' });
    expect(plan.matches).toHaveLength(2);
    expect(plan.matches[0]!.after).toBe('مرحبا بالكون');
    // العكس يعيد الأصل حرفياً
    expect(plan.inverse[0]!.before).toBe('مرحبا بالكون');
    expect(plan.inverse[0]!.after).toBe('مرحبا بالعالم');
    expect(plan.errors).toHaveLength(0);
  });
  it('البحث في المصدر الإنجليزي (غير حساس للحالة)', () => {
    const plan = planFindReplace(blocks, 'World', 'Planet', { scope: 'page', regex: false, caseSensitive: false, wholeWord: false, field: 'source' });
    expect(plan.matches).toHaveLength(2);
    expect(plan.matches[0]!.after).toBe('Hello Planet');
    expect(plan.matches[1]!.after).toBe('Planet is big');
  });
  it('regex فعّال مع مجموعات', () => {
    const plan = planFindReplace(
      [{ id: 'b9', regionId: null, arabic: 'فصل 1 وفصل 2', source: '' }],
      'فصل (\\d)',
      'قسم $1',
      { scope: 'page', regex: true, caseSensitive: false, wholeWord: false, field: 'arabic' },
    );
    expect(plan.matches[0]!.after).toBe('قسم 1 وقسم 2');
  });
  it('كلمة كاملة تمنع المطابقة الجزئية', () => {
    const plan = planFindReplace(blocks, 'عال', 'X', { scope: 'page', regex: false, caseSensitive: false, wholeWord: true, field: 'arabic' });
    expect(plan.matches).toHaveLength(0); // "عال" ليست كلمة كاملة
  });
  it('regex غير صالح يرجع خطأ دون استبدال', () => {
    const plan = planFindReplace(blocks, '([bad', 'x', { scope: 'page', regex: true, caseSensitive: false, wholeWord: false, field: 'arabic' });
    expect(plan.errors.length).toBeGreaterThan(0);
    expect(plan.matches).toHaveLength(0);
  });
  it('نطاق "both" يفحص الحقلين', () => {
    const plan = planFindReplace(blocks, 'world', 'أرض', { scope: 'project', regex: false, caseSensitive: false, wholeWord: false, field: 'both' });
    expect(plan.matches.length).toBeGreaterThanOrEqual(2);
  });
});

describe('تنسيق جماعي بأمر واحد', () => {
  it('يعيد قبل/بعد لكل كتلة — عملية واحدة قابلة للتراجع', () => {
    const styled = blocks.map((b) => ({ id: b.id, style: { ...DEFAULT_TEXT_STYLE, fontSize: 20 } }));
    const plan = planBatchFormat(styled, { style: { fontSize: 14, bold: true } }, DEFAULT_TEXT_STYLE);
    expect(plan.targets).toHaveLength(3);
    expect(plan.after.fontSize).toBe(14);
    expect(plan.after.bold).toBe(true);
    // كل هدف يحفظ نمطه قبل التعديل (عكس دقيق كتلة-بكتلة)
    expect(plan.inverse[0]!.before.fontSize).toBe(20);
  });
});

describe('استيراد/تصدير النصوص', () => {
  const entries = [
    { pageId: 'p1', regionId: 'r1', sourceText: 'こんにちは', arabicText: 'مرحبا\nبسطرين' },
    { pageId: 'p2', regionId: null, sourceText: 'SFX', arabicText: 'دووم' },
  ];
  it('txt ذهاب/عودة حرفي', () => {
    const txt = exportTextsTxt(entries);
    const back = importTextsTxt(txt);
    expect(back).toEqual(entries);
  });
  it('json ذهاب/عودة lossless', () => {
    const json = exportTextsJson(entries);
    const back = importTextsJson(json);
    expect(back).toEqual(entries);
  });
  it('json أجنبي يُرفض', () => {
    expect(() => importTextsJson('{"format":"other"}')).toThrow();
  });
});

describe('تحويل حالة الأحرف العربية', () => {
  it('capitalize: العربية بلا تغيير (لا حالات أحرف) واللاتينية تُكبّر أول حرف (P20/PL3-109b)', () => {
    // كانت تُلحق ألفاً بكل كلمة عربية («سلام»→«اسلام») — إفساد نص موثّق؛ أُصلح
    expect(transformCase('سلام', 'capitalize')).toBe('سلام');
    expect(transformCase('السلام', 'capitalize')).toBe('السلام');
    expect(transformCase('hello world', 'capitalize')).toBe('Hello World');
  });
  it('upper/lower', () => {
    expect(transformCase('HeLLo', 'upper')).toBe('HELLO');
    expect(transformCase('HeLLo', 'lower')).toBe('hello');
  });
});
