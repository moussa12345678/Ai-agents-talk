// L2 · P18 — اختبارات محرك السياق الترجمي السحابي (برومبتات ZENITH المستقلة)
import { describe, expect, it } from 'vitest';
import {
  assembleContextualRequest,
  buildCompactionMessages,
  buildContextWindow,
  buildGlossaryContext,
  buildProofreadMessages,
  buildAlternativesReviewMessages,
  contextWindowIdentity,
  estimateMessagesTokens,
  estimateTokens,
  parseStrictTranslationPayload,
  slimContextWindowForRetry,
  ZENITH_TRANSLATION_CONTRACT_VERSION,
} from '@main/services/translation/contextEngine';
import type { PageFacts } from '@shared/editor/ballon';
import type { TranslationRequest } from '@shared/contracts/ai';

describe('مقدّر التوكنات الحتمي', () => {
  it('حرف عربي ≈ توكن واحد + رأس', () => {
    const t = estimateTokens('سلام');
    expect(t).toBeGreaterThanOrEqual(6);
  });
  it('ASCII يُقسم أرباعاً', () => {
    expect(estimateTokens('abcdefgh')).toBeLessThanOrEqual(4);
  });
  it('مجموع الرسائل', () => {
    const n = estimateMessagesTokens([{ role: 'user', content: 'سلام' }]);
    expect(n).toBeGreaterThan(0);
  });
});

describe('المسرد', () => {
  const entries = [
    { source: '勇者', targetAr: 'البطل' },
    { source: 'guild', targetAr: 'النقابة' },
  ];
  it('وضع المطابقة: المصطلحات الظاهرة نصياً فقط (توحيد همزات/تشكيل)', () => {
    const g = buildGlossaryContext([{ id: '1', text: '勇者 went to the guild' }], entries, 'matching');
    expect(g.matched).toHaveLength(2);
    const g2 = buildGlossaryContext([{ id: '1', text: 'لا مصطلحات ظاهرة هنا' }], entries, 'matching');
    expect(g2.matched).toHaveLength(0);
  });
  it('وضع الكل: كل المصطلحات', () => {
    const g = buildGlossaryContext([{ id: '1', text: 'x' }], entries, 'all');
    expect(g.matched).toHaveLength(2);
  });
});

describe('نافذة السياق بميزانية', () => {
  const page = (id: string, fully: boolean, summary: string | null): PageFacts => ({
    pageId: id,
    sourceTexts: fully ? ['نص طويل نسبياً لصفحة كاملة'.repeat(4)] : ['ناقص'],
    summary,
    fullyTranslated: fully,
  });
  it('الأهلية: المكتملة غير الفارغة فقط', () => {
    const pages = [page('a', true, null), page('b', false, null), page('c', true, 'ملخص ج')];
    const win = buildContextWindow(pages, { tokenBudget: 100000, lowWaterRatio: 0.5, rebuildIdentity: 'x' });
    expect(win.historyPages.map((p) => p.pageId)).toEqual(['a', 'c']);
  });
  it('التجاوز يسقط الصفحات ويعدّها', () => {
    const pages = Array.from({ length: 30 }, (_, i) => page(`p${i}`, true, null));
    const win = buildContextWindow(pages, { tokenBudget: 200, lowWaterRatio: 0.5, rebuildIdentity: 'x' });
    expect(win.historyPages.length).toBeLessThan(30);
    expect(win.droppedByBudget).toBeGreaterThan(0);
    expect(win.tokenEstimate).toBeLessThanOrEqual(400);
  });
  it('هوية النافذة تتغير بتغير الموديل/الميزانية/الذاكرة', () => {
    const a = contextWindowIdentity({ model: 'gpt-x', promptVersion: 1, tokenBudget: 1000, memoryHash: null });
    const b = contextWindowIdentity({ model: 'gpt-y', promptVersion: 1, tokenBudget: 1000, memoryHash: null });
    const c = contextWindowIdentity({ model: 'gpt-x', promptVersion: 1, tokenBudget: 2000, memoryHash: 'h1' });
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
  });
});

describe('طلب الضغط', () => {
  it('يغطي الصفحات القديمة + الجديدة (منع الإعادة)', () => {
    const prev = { version: 1 as const, text: 'ذاكرة سابقة', coveredPages: ['p1', 'p2'] };
    const r = buildCompactionMessages(prev, [{ pageId: 'p3', summary: 'أحداث جديدة' }], 'ar');
    expect(r.coveredPages).toContain('p1');
    expect(r.coveredPages).toContain('p3');
    expect(r.messages[0]!.content).toContain('مذكرة');
    expect(JSON.stringify(r.messages)).not.toContain('600 words'); // نص ZENITH — لا نسخ حرفي
  });
});

describe('تجميع طلب الترجمة السياقي', () => {
  const req: TranslationRequest = {
    segments: [
      { id: 'r1', text: 'こんにちは' },
      { id: 'r2', text: 'さようなら' },
    ],
    sourceLang: 'ja',
    targetLang: 'ar',
  };
  it('ترتيب الرسائل: عقد → مسرد كامل → ذاكرة → تاريخ → مستخدم (مواصفة مستقلة)', () => {
    const win = buildContextWindow(
      [
        { pageId: 'p1', sourceTexts: ['نص تاريخ'], summary: null, fullyTranslated: true },
      ],
      { tokenBudget: 100000, lowWaterRatio: 0.5, rebuildIdentity: 'x' },
    );
    const plan = assembleContextualRequest(
      req,
      win,
      { version: 1, text: 'ذاكرة', coveredPages: [] },
      { matched: [], all: [{ source: '勇者', targetAr: 'البطل' }], mode: 'all' },
      [{ name: 'سارة', speechStyle: 'رسمية' }],
      { wantsPageSummary: true },
    );
    const roles = plan.messages.map((m) => m.role);
    expect(roles[0]).toBe('system');
    expect(plan.messages[0]!.content).toContain(`v${ZENITH_TRANSLATION_CONTRACT_VERSION}`);
    const glossaryIdx = plan.messages.findIndex((m) => m.content.includes('مسرد ملزم'));
    const memoryIdx = plan.messages.findIndex((m) => m.content.includes('ذاكرة مشروع مضغوطة'));
    const userIdx = plan.messages.length - 1;
    expect(glossaryIdx).toBeGreaterThan(0);
    expect(memoryIdx).toBeGreaterThan(glossaryIdx);
    expect(userIdx).toBeGreaterThan(memoryIdx);
    expect(plan.messages[userIdx]!.content).toContain('سارة'); // ذاكرة شخصيات (فجوة BT مغطاة)
    expect(plan.expectedIds).toEqual(['r1', 'r2']);
    expect(plan.wantsPageSummary).toBe(true);
    expect(plan.tokenEstimate).toBeGreaterThan(0);
  });
});

describe('عقد الرد الصارم', () => {
  it('يقبل رداً كاملاً', () => {
    const p = parseStrictTranslationPayload(
      '{"page_summary":"ملخص","items":[{"id":"r1","text":"مرحبا","alternatives":["أهلا"]}]}',
      ['r1'],
      true,
    );
    expect(p.items[0]!.text).toBe('مرحبا');
    expect(p.pageSummary).toBe('ملخص');
  });
  it('يرفض معرفاً مفقوداً', () => {
    expect(() => parseStrictTranslationPayload('{"items":[{"id":"r1","text":"x"}]}', ['r1', 'r2'], false)).toThrow(
      /MISSING_IDS:r2/,
    );
  });
  it('يرفض معرفاً مكرراً', () => {
    expect(() =>
      parseStrictTranslationPayload('{"items":[{"id":"r1","text":"x"},{"id":"r1","text":"y"}]}', ['r1'], false),
    ).toThrow(/DUPLICATE_IDS:r1/);
  });
  it('يرفض غياب ملخص الصفحة عند طلبه', () => {
    expect(() => parseStrictTranslationPayload('{"items":[{"id":"r1","text":"x"}]}', ['r1'], true)).toThrow(
      /NO_PAGE_SUMMARY/,
    );
  });
  it('يفك JSON داخل سياج كود', () => {
    const p = parseStrictTranslationPayload('```json\n{"items":[{"id":"a","text":"ب"}]}\n```', ['a'], false);
    expect(p.items[0]!.text).toBe('ب');
  });
});

describe('استرداد السياق (خطأ طول — بلا استهلاك محاولات)', () => {
  it('يسقط الملخصات أولاً ثم التاريخ جزئياً', () => {
    const win = {
      historyPages: [
        { pageId: 'p1', sourceTexts: ['x'], summary: null, fullyTranslated: true },
        { pageId: 'p2', sourceTexts: ['y'], summary: null, fullyTranslated: true },
      ],
      summaries: [{ pageId: 'p9', summary: 'مهم' }],
      droppedByBudget: 0,
      tokenEstimate: 5000,
    };
    const opts = { tokenBudget: 10000, lowWaterRatio: 0.5, rebuildIdentity: 'x' };
    const slimmed = slimContextWindowForRetry(win, opts);
    expect(slimmed.summaries).toHaveLength(0); // الملخصات أولاً
    const slimmed2 = slimContextWindowForRetry(slimmed, opts);
    expect(slimmed2.historyPages.length).toBeLessThanOrEqual(1);
  });
});

describe('تدقيق لاحق وبدائل (فجوتا BT — جديد في Zenith)', () => {
  it('بناء رسائل التدقيق بمعرفات مطابقة', () => {
    const r = buildProofreadMessages([{ id: 'r1', source: 'こんにちは', arabic: 'مرحبا' }]);
    expect(r.messages[0]!.content).toContain('مدقق');
    expect(r.messages[1]!.content).toContain('r1');
  });
  it('بناء رسائل مراجعة البدائل', () => {
    const r = buildAlternativesReviewMessages([{ id: 'r1', arabic: 'مرحبا', alternatives: ['أهلا'] }]);
    expect(r.messages[0]!.content).toContain('"best"'); // عقد JSON صارم لاختيار الأفضل
  });
});
