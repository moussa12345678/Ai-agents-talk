// P23 — اختبارات انحدار textOps (بوابة ما قبل الطبقة 3)
// PL3-175: فاحص الأنماط الكارثية البنيوي (المجموعات المتداخلة كانت تتجاوز [^()]*)
// PL3-109c: ذهاب/عودة txt بدون فقدان (الهروب المتماثل + تقسيم مرتكز)
// PL3-183/M8: تغطية رفض R3 ReDoS (طفرات نجت في P21-10)
import { describe, it, expect } from 'vitest';
import { planFindReplace, exportTextsTxt, importTextsTxt, type FindReplaceOptions, type TextExportEntry } from '@main/services/editor/textOps';

const RE_OPT: FindReplaceOptions = { scope: 'page', regex: true, caseSensitive: true, wholeWord: false, field: 'arabic' };

describe('P23/PL3-175 + PL3-183/M8: رفض الأنماط الكارثية المتداخلة', () => {
  it('البصمات الكارثية تُرفض — بما فيها المتداخلة التي كانت تتخطى الفاحص القديم', () => {
    // كل نمط هنا كان يتجاوز فحص [^()]* ويعلق العملية 8-12 ثانية على نص 5k (P21-07)
    const catastrophic = ['((a|a)b*)*c', '(a+)+b', '(a|a)*b', '(\\w+)+b', '((a+)+)+c', '(a|aa)+$', '^(a|a)*$', '(a{1,})+b'];
    for (const pat of catastrophic) {
      const plan = planFindReplace(
        [{ id: 'b1', regionId: null, arabic: 'a'.repeat(5000), source: '' }],
        pat,
        'x',
        RE_OPT,
      );
      expect(plan.errors, `النمط ${pat} كان يجب رفضه`).toContain('نمط regex غير صالح');
      expect(plan.matches).toHaveLength(0);
    }
  });

  it('الأنماط الاعتيادية تمر — لا فرط في الرفض', () => {
    const benign: [string, FindReplaceOptions['field']][] = [
      ['(الصفحة|صفحة)\\s*(\\d+)', 'both'],
      ['["«]([^"»]+)["»]', 'arabic'],
      ['(\\p{L}+)\\s+(\\d{4})', 'both'],
      ['^(?:TODO|FIX):?(.+)$', 'source'],
    ];
    for (const [pat, field] of benign) {
      const plan = planFindReplace(
        [{ id: 'b1', regionId: null, arabic: 'صفحة 12 «مقتبس»', source: 'TODO: fix issue 2024' }],
        pat,
        'X',
        { ...RE_OPT, field },
      );
      expect(plan.errors, `النمط ${pat} سليم ولا يجب رفضه`).not.toContain('نمط regex غير صالح');
    }
  });

  it('الوضع الحرفي (regex=false) لا يمس فاحص الأنماط أصلاً', () => {
    const plan = planFindReplace(
      [{ id: 'b1', regionId: null, arabic: 'مرحبا', source: '' }],
      '((a|a)b*)*c',
      'x',
      { ...RE_OPT, regex: false },
    );
    expect(plan.errors).toHaveLength(0);
    expect(plan.matches).toHaveLength(0); // لا تطابق — لكن لا رفض
  });
});

describe('P23/PL3-109c: ذهاب/عودة txt بدون فقدان', () => {
  it('نص يحوي شرطة مائلة حرفية قبل n يرجع كما هو (كان يتحول لسطر جديد!)', () => {
    const entries: TextExportEntry[] = [
      {
        pageId: 'p1',
        regionId: null,
        sourceText: 'path C:\\new\\folder \\',
        arabicText: 'مسار س\\ن جديد \\',
      },
    ];
    const back = importTextsTxt(exportTextsTxt(entries));
    expect(back).toHaveLength(1);
    expect(back[0]!.sourceText).toBe(entries[0]!.sourceText);
    expect(back[0]!.arabicText).toBe(entries[0]!.arabicText);
  });

  it('أسطر جديدة حقيقية تُهرَّب وتُستعاد', () => {
    const entries: TextExportEntry[] = [
      { pageId: 'p2', regionId: 'r1', sourceText: 'line1\nline2', arabicText: 'سطر\nسطران' },
    ];
    const back = importTextsTxt(exportTextsTxt(entries));
    expect(back[0]!.sourceText).toBe('line1\nline2');
    expect(back[0]!.arabicText).toBe('سطر\nسطران');
    expect(back[0]!.regionId).toBe('r1');
  });

  it('«@@page» داخل نص المستخدم لا يقطع السجل (التقسيم مرتكز على بداية السطر)', () => {
    const entries: TextExportEntry[] = [
      { pageId: 'p3', regionId: null, sourceText: 'fake @@page x @@region -', arabicText: 'نص' },
    ];
    const back = importTextsTxt(exportTextsTxt(entries));
    expect(back).toHaveLength(1);
    expect(back[0]!.sourceText).toBe('fake @@page x @@region -');
  });
});
