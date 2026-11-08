// اختبارات معالجة Unicode والعناقيد المخطوطية — STAGE 04 · PHASE 06 (FR-T4-002)
// العناقيد لا تنكسر أبداً · W1/NSM شفافة · خريطة المنطقي←الأصل · سياسة الحبر المرئي.
import { describe, expect, it } from 'vitest';
import {
  segmentGraphemes,
  graphemeBoundaries,
  isMark,
  isFormatChar,
  isArabicDiacritic,
  isTatweel,
  hasVisibleInk,
  normalizeWithMap,
  resolveW1Classes,
} from '@shared/domain/unicode';import { normalizeTextSource } from '@shared/typesetting/model';
import { classifyText } from '@shared/domain/validation';
import { splitRuns, charTypeName } from '@main/services/typesetting/bidi';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';

describe('segmentGraphemes — عناقيد المخطوط بإزاحات UTF-16', () => {
  it('«سُلِّمَ» = 3 عناقيد (القاعدة + حركاتها) لا 6 محارف', () => {
    const gs = segmentGraphemes('سُلِّمَ');
    expect(gs.length).toBe(3);
    expect(gs.map((g) => g.text)).toEqual(['سُ', 'لِّ', 'مَ']);
    expect(gs[0]!.start).toBe(0);
    expect(gs[0]!.end).toBe(2);
    expect(gs[1]!.start).toBe(2);
    expect(gs[1]!.end).toBe(5); // ل + شدة + كسرة
    expect(gs[2]!.end).toBe(7);
  });
  it('عائلة الإيموجي (ZWJ) = عنقود واحد', () => {
    const gs = segmentGraphemes('👨‍👩‍👦');
    expect(gs.length).toBe(1);
    expect(gs[0]!.end - gs[0]!.start).toBe(8); // 3 محارف فلكية + واصلا ZWJ
  });
  it('المحرف الفلكي = عنقود واحد بوحدتي UTF-16', () => {
    const gs = segmentGraphemes('😀');
    expect(gs.length).toBe(1);
    expect(gs[0]!.start).toBe(0);
    expect(gs[0]!.end).toBe(2);
  });
  it('graphemeBoundaries: حركة المؤشر تقف على حدود العناقيد فقط (لا يكسر عنقوداً)', () => {
    const text = 'سُلِّمَ';
    const b = graphemeBoundaries(text);
    expect(b).toEqual([0, 2, 5, 7]);
    // محاكاة حذف عند المؤشر 2: يُحذف العنقود «لِّ» كاملاً (3 محارف) لا محرف واحد
    const del = text.substring(0, 2) + text.substring(5);
    expect(del).toBe('سُمَ');
    expect(b.every((x) => Number.isInteger(x))).toBe(true);
  });
});

describe('تصنيف المحارف', () => {
  it('isMark: الحركات العربية والشدة علامات؛ الحروف ليست علامات', () => {
    expect(isMark('\u064F')).toBe(true); // ضمة
    expect(isMark('\u0651')).toBe(true); // شدة
    expect(isMark('\u064B')).toBe(true); // تنوين فتح
    expect(isMark('س')).toBe(false);
    expect(isMark('a')).toBe(false);
    expect(isMark('1')).toBe(false);
  });
  it('isFormatChar: ZWJ/ZWNJ/ZWSP/BOM تنسيقية بلا حبر', () => {
    expect(isFormatChar('\u200D')).toBe(true);
    expect(isFormatChar('\u200C')).toBe(true);
    expect(isFormatChar('\u200B')).toBe(true);
    expect(isFormatChar('\uFEFF')).toBe(true);
    expect(isFormatChar('س')).toBe(false);
  });
  it('isArabicDiacritic وisTatweel: النطاقات الصحيحة', () => {
    expect(isArabicDiacritic(0x064b)).toBe(true); // تنوين فتح
    expect(isArabicDiacritic(0x0651)).toBe(true); // شدة
    expect(isArabicDiacritic(0x0652)).toBe(true); // سكون
    expect(isArabicDiacritic(0x0640)).toBe(false); // التطويل ليس حركة
    expect(isTatweel(0x0640)).toBe(true);
    expect(isArabicDiacritic(0x0633)).toBe(false); // س
  });
});

describe('hasVisibleInk — سياسة الحبر المرئي (إغلاق P05-A10 INFO-1)', () => {
  it('الفراغات فقط / تنسيقية فقط = بلا حبر', () => {
    expect(hasVisibleInk('')).toBe(false);
    expect(hasVisibleInk(' \n\t ')).toBe(false);
    expect(hasVisibleInk('\u200B\u200C\u200D\uFEFF')).toBe(false);
    expect(hasVisibleInk('\u200B \u200B')).toBe(false);
  });
  it('الحروف والأرقام والحركات (Mn) = حبر', () => {
    expect(hasVisibleInk('س')).toBe(true);
    expect(hasVisibleInk('سُ')).toBe(true); // الحركة حبر
    expect(hasVisibleInk('123')).toBe(true);
    expect(hasVisibleInk('،')).toBe(true);
  });
  it('classifyText: نص ZWSP فقط → empty (كان ok بغليف معدوم التقدم)', () => {
    expect(classifyText('\u200B').cls).toBe('empty');
    expect(classifyText('\u200B\u200C').cls).toBe('empty');
    expect(classifyText('\u200Bس').cls).toBe('ok'); // حرف حقيقي معها
  });
});

describe('resolveW1Classes — شفافية NSM (S4-009 جزئياً)', () => {
  it('العلامة ترث صنف سابقتها', () => {
    // a (L) ثم combining acute (N→L)
    const eff = resolveW1Classes(['a', '\u0301'], ['L', 'N'], 'rtl');
    expect(eff).toEqual(['L', 'L']);
    // ا (R) ثم ضمة (N→R)
    const eff2 = resolveW1Classes(['ا', '\u064F'], ['R', 'N'], 'rtl');
    expect(eff2).toEqual(['R', 'R']);
  });
  it('P06-A10/D1: سلسلة علامات متتالية ترث صنف القاعدة عبر السلسلة (لا الأولى فقط)', () => {
    // 'ab' + علامتان + 'ع': العلامتان يجب أن تبقيا مع run اللامrieden اللاتيني كليهما
    const runs = splitRuns('ab\u0301\u0301ع', 'rtl');
    const latinRun = runs.find((r) => r.dir === 'ltr')!;
    expect(latinRun.text).toContain('\u0301\u0301'); // العلامتان معاً مع قاعدتهما
    const eff = resolveW1Classes(['a', 'b', '\u0301', '\u0301'], ['L', 'L', 'N', 'N'], 'rtl');
    expect(eff).toEqual(['L', 'L', 'L', 'L']); // وراثة متسلسلة
  });
  it('P06-A10/D2: الحركات العربية NSM لا R — لا تعوم كـ run مستقل بعد قاعدة لاتينية', () => {
    expect(charTypeName('\u064F')).toBe('NSM'); // كانت R (تلتقطها كتلة 06xx) — حقيقة bidi-js: علامة
    const runs = splitRuns('c\u064Fabc', 'rtl');
    expect(runs.filter((r) => r.dir === 'rtl').length).toBe(0); // لا run عربي عائم
    const latinRun = runs.find((r) => r.dir === 'ltr')!;
    expect(latinRun.text).toContain('\u064F'); // الضمة مع قاعدتها اللاتينية
  });
  it('علامة بداية النص ترث اتجاه الفقرة (W1 عند sos)', () => {
    const eff = resolveW1Classes(['\u0301', 'a'], ['N', 'L'], 'rtl');
    expect(eff[0]).toBe('R');
    const eff2 = resolveW1Classes(['\u0301', 'a'], ['N', 'L'], 'ltr');
    expect(eff2[0]).toBe('L');
  });
  it('عبر splitRuns: علامة لاتينية لا تسقط في run عربي بعد قاعدتها (الانقسام القديم)', () => {
    // الحالة القاطعة: 'abc' + combining acute + ' ' + 'عربي' — كانت العلامة تنضم للـ run العربي
    const runs = splitRuns('abc\u0301 عربي', 'rtl');
    const latinRun = runs.find((r) => r.text.includes('abc'))!;
    expect(latinRun.dir).toBe('ltr');
    expect(latinRun.text).toContain('\u0301'); // العلامة مع قاعدتها اللاتينية
    const arabicRun = runs.find((r) => r.dir === 'rtl')!;
    expect(arabicRun.text).not.toContain('\u0301'); // لم تسقط هنا
  });
  it('عبر splitRuns: حركة عربية تبقى مع قاعدتها العربية قبل نص لاتيني', () => {
    const runs = splitRuns('اُbc', 'rtl');
    const arabicRun = runs.find((r) => r.dir === 'rtl')!;
    expect(arabicRun.text).toBe('اُ'); // الضمة مع الألف
  });
});

describe('normalizeWithMap — خريطة المنطقي←الأصل (السياسة غير المدمرة كاملة)', () => {
  it('NFD لاتيني: e + combining acute → é منطقية واحدة بنطاق أصلي [0,2)', () => {
    const { logical, logicalToOriginal } = normalizeWithMap('e\u0301');
    expect(logical).toBe('\u00E9');
    expect(logical.length).toBe(1);
    expect(logicalToOriginal).toEqual([[0, 2]]);
  });
  it('نص سليم: الخريطة تطابق الهوية وحدة بوحدة', () => {
    const text = 'سلام 123';
    const { logical, logicalToOriginal } = normalizeWithMap(text);
    expect(logical).toBe(text);
    expect(logicalToOriginal).toEqual(text.split('').map((_, i) => [i, i + 1]));
  });
  it('تركيب لكل عنقود = NFC للنص كاملاً (تكافؤ مُثبت على مدى البطارية)', () => {
    const battery = [
      'سلام أيها العالم',
      'سُلِّمَ بِفَتْحَةٍ وَضَمَّةٍ',
      'العربية 123 ABC',
      'e\u0301 x\u0301 café',
      'لا‌ زوج‍ه حرفـه',
      '👨‍👩‍👦 عائلة',
    ];
    for (const t of battery) {
      expect(normalizeWithMap(t).logical).toBe(t.normalize('NFC'));
    }
  });
  it('normalizeTextSource يحمل الخريطة والأصل معاً (طبقة النموذج)', () => {
    const s = normalizeTextSource('e\u0301');
    expect(s.original).toBe('e\u0301'); // الأصل لم يُمس
    expect(s.logical).toBe('\u00E9');
    expect(s.logicalToOriginal).toEqual([[0, 2]]);
  });
});

describe('التكامل مع المحرك — العلامات لا تضيع عبر التخطيط', () => {
  it('علامة عند حد اتجاهي: كل عنقود مخطوطي له غليف مرتكز (لا فقدان صامت)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'abc\u0301 عربي';
    const res = unwrapOk(await engine.layout(text, { w: 300, h: 60 }, { fontSize: 20, direction: 'rtl', align: 'center' }));
    const covered = new Set(res.lines.flatMap((l) => l.glyphs.map((g) => g.absCluster)));
    // التغطية على النص المنطقي (بعد NFC): a+◌́ تدمج إلى «ć» — غليف واحد حقيقي بالنسخ!
    // دقة العنقود (لا وحدة الكود): الحركات المركبة تدمج في غليف واحد بعنقود مرتكز واحد —
    // كل عنقود مخطوطي غير فراغي له غليف مرتكز (بحد عنقوده الأول في المنطقي)
    const logical = text.normalize('NFC');
    expect(logical).toBe('abć عربي'); // التركيب القانوني حدث فعلاً
    for (const g of segmentGraphemes(logical)) {
      if (g.text.trim().length === 0) continue;
      expect(covered.has(g.start), `العنقود «${g.text}» عند ${g.start} بلا غليف`).toBe(true);
    }
  });
  it('نص ZWSP فقط → ناتج empty من المحرك مباشرة (لا غليف معدوم التقدم)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = await engine.layout('\u200B\u200B', { w: 100, h: 50 }, { fontSize: 18 });
    expect(res.kind).toBe('empty');
  });
  it('حركات عربية كاملة عبر المحرك: التغطية شاملة والتقدمات للأقواعد (الحركات صفرية)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'مُدَرَّسَةٌ بِالْفُتْحِ';
    const res = unwrapOk(await engine.layout(text, { w: 400, h: 60 }, { fontSize: 22, direction: 'rtl' }));
    const covered = new Set(res.lines.flatMap((l) => l.glyphs.map((g) => g.absCluster)));
    // العربية بلا تركيب قانوني في NFC — المنطقي = الأصل؛ كل عنقود له غليف مرتكز
    for (const g of segmentGraphemes(text)) {
      if (g.text.trim().length === 0) continue;
      expect(covered.has(g.start), `العنقود «${g.text}» عند ${g.start} بلا غليف`).toBe(true);
    }
  });
});
