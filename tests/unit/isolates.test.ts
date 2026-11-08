// isolates.test.ts — اختبار الوحدة النقية src/shared/domain/isolates.ts (هبوط P16-D06)
// المرحلة 16 · NEW-15-C01-01 · FR-T4-013 · P16-E05. كل التوقعات أرقام حرفية من
// probes/P16-D06.out.txt (الحالات السبع من B07-§6 · تقاطع T1-24 · T2-31 advisory-لا-rejection).
// نمط استدعاء المحرك حرفياً من tests/unit/cluster-map.test.ts:
//   ShapingService.create(NASKH) → new TextLayoutEngine(shaper, NASKH) / shaper.shape(...)
import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { ShapingService } from '@main/services/typesetting/shaping';
import { splitRuns } from '@main/services/typesetting/bidi';
import bidiFactory from 'bidi-js';
import { NASKH } from '../helpers/context';
import { isolateBalance, LRI, RLI, FSI, PDI } from '@shared/domain/isolates';

const corpus = JSON.parse(
  readFileSync(join(process.cwd(), 'tests', 'fixtures', 'typography-corpus', 'corpus.json'), 'utf8'),
) as {
  tier1Bidi: Array<{ id: string; text: string; expectStarts: number[]; expectRuns: Array<[string, string]> }>;
  tier2Shaping: Array<{ id: string; kind: string; text: string; text2?: string; size: number }>;
};

// ── تنبؤات B07-§6 الحرفية (التسلسل والقيم الأربع والحكم) — منقولة من مسبار D06 ──
const SEVEN: Array<{ n: number; text: string; depthAt: number[]; fd: number; md: number; xd: number; verdict: 'صمت' | 'إعلان' }> = [
  { n: 1, text: `كلمة ${LRI}LTR!${PDI} كلمة`,
    depthAt: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], fd: 0, md: 0, xd: 1, verdict: 'صمت' },
  { n: 2, text: `نهاية ${RLI}LTR!`,
    depthAt: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1], fd: 1, md: 0, xd: 1, verdict: 'إعلان' },
  { n: 3, text: `نص ${PDI} ذيل`,
    depthAt: [0, 0, 0, -1, -1, -1, -1, -1], fd: -1, md: -1, xd: 0, verdict: 'إعلان' },
  { n: 4, text: `١٢٣ ${RLI}٧٨٩ ${LRI}456${PDI}${PDI}`,
    depthAt: [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 1, 0], fd: 0, md: 0, xd: 2, verdict: 'صمت' },
  { n: 5, text: `نص ${FSI}mixed${PDI} نص`,
    depthAt: [0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0], fd: 0, md: 0, xd: 1, verdict: 'صمت' },
  { n: 6, text: `${LRI}a${PDI} ${LRI}b${PDI} عربي ${LRI}c${PDI} ${LRI}d${PDI}`,
    depthAt: [1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 0], fd: 0, md: 0, xd: 1, verdict: 'صمت' },
  { n: 7, text: 'سلام abc 123',
    depthAt: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], fd: 0, md: 0, xd: 0, verdict: 'صمت' },
];

describe('isolates — الحالات السبع من B07-§6 (تنبؤاً بمقاساً)', () => {
  it('حالة 1 · متوازن بسيط (LRI…PDI مغلقة): depthAt حرفياً وfd=0 md=0 xd=1 وصمت', () => {
    const c = SEVEN[0]!;
    const r = isolateBalance(c.text);
    expect(r.depthAt).toEqual(c.depthAt);
    expect(r.finalDepth).toBe(c.fd);
    expect(r.minDepth).toBe(c.md);
    expect(r.maxDepth).toBe(c.xd);
    expect(r.balanced).toBe(true);
    expect(r.advisories).toBeUndefined();
    expect(r.ok).toBe(true);
  });

  it('حالة 2 · غير متوازن (RLI بلا PDI — X9a): fd=1 ⇒ advisory غير حاجب وok:true', () => {
    const c = SEVEN[1]!;
    const r = isolateBalance(c.text);
    expect(r.depthAt).toEqual(c.depthAt);
    expect(r.finalDepth).toBe(1);
    expect(r.minDepth).toBe(0);
    expect(r.maxDepth).toBe(1);
    expect(r.balanced).toBe(false);
    expect(r.advisories).toBeDefined();
    expect(r.advisories!.length).toBe(1);
    expect(r.advisories![0]!.code).toBe('TEXT_UNBALANCED_ISOLATES');
    expect(r.advisories![0]!.field).toBe('text');
    expect(r.advisories![0]!.message).toContain('العمق النهائي 1');
    expect(r.ok).toBe(true); // advisory لا rejection
  });

  it('حالة 3 · PDI وحيد (عمق سالب يبقى سالباً عبر الذيل): fd=-1 md=-1 ⇒ advisory', () => {
    const c = SEVEN[2]!;
    const r = isolateBalance(c.text);
    expect(r.depthAt).toEqual(c.depthAt);
    expect(r.finalDepth).toBe(-1);
    expect(r.minDepth).toBe(-1);
    expect(r.maxDepth).toBe(0);
    expect(r.balanced).toBe(false);
    expect(r.advisories!.length).toBe(1);
    expect(r.advisories![0]!.message).toContain('-1');
    expect(r.ok).toBe(true);
  });

  it('حالة 4 · متداخل مستويات 1..4 (T1-24 بنية): xd=2 وصمت', () => {
    const c = SEVEN[3]!;
    const r = isolateBalance(c.text);
    expect(r.depthAt).toEqual(c.depthAt);
    expect(r.finalDepth).toBe(0);
    expect(r.minDepth).toBe(0);
    expect(r.maxDepth).toBe(2);
    expect(r.balanced).toBe(true);
    expect(r.advisories).toBeUndefined();
  });

  it('حالات 5-7 · FSI مغلقة وعوازل متكررة ونص خالٍ: كلها متوازنة بصمت', () => {
    for (const c of SEVEN.slice(4)) {
      const r = isolateBalance(c.text);
      expect(r.depthAt).toEqual(c.depthAt);
      expect(r.finalDepth).toBe(c.fd);
      expect(r.minDepth).toBe(c.md);
      expect(r.maxDepth).toBe(c.xd);
      expect(r.balanced).toBe(true);
      expect(r.advisories).toBeUndefined();
      expect(r.ok).toBe(true);
    }
  });

  it('الثوابت المصدَّرة: LRI=U+2066 · RLI=U+2067 · FSI=U+2068 · PDI=U+2069', () => {
    expect(LRI.codePointAt(0)).toBe(0x2066);
    expect(RLI.codePointAt(0)).toBe(0x2067);
    expect(FSI.codePointAt(0)).toBe(0x2068);
    expect(PDI.codePointAt(0)).toBe(0x2069);
  });
});

describe('isolates — تقاطع الكوربوس (T1-24) وadvisory-لا-rejection (T2-31)', () => {
  let shaper: Awaited<ReturnType<typeof ShapingService.create>>;

  beforeAll(async () => {
    shaper = await ShapingService.create(NASKH);
  });

  it('T1-24: متوازن بلا advisory (ok:true) وsplitRuns ≡ توقعات الكوربوس starts=[0,3,5,8,10,13] والمستويات 1..4', () => {
    const e = corpus.tier1Bidi.find((x) => x.id === 'T1-24')!;
    const r = isolateBalance(e.text);
    expect(r.balanced).toBe(true);
    expect(r.advisories).toBeUndefined();
    expect(r.ok).toBe(true);
    expect(r.maxDepth).toBe(2);
    const runs = splitRuns(e.text, 'rtl');
    expect(runs.map((x) => x.start)).toEqual(e.expectStarts);
    expect(runs.map((x) => x.dir)).toEqual(e.expectRuns.map((x) => x[1]));
    expect(e.expectStarts).toEqual([0, 3, 5, 8, 10, 13]); // الحرفي من المسبار
    // مستويات bidi-js الخام — إعادة إنتاج B07-B5
    const rawBidi = bidiFactory();
    const { levels } = rawBidi.getEmbeddingLevels(e.text, 'rtl');
    expect([...levels]).toEqual([2, 2, 2, 1, 1, 4, 4, 4, 3, 3, 4, 4, 4, 1, 1]);
  });

  it('T2-31 (isolateZeroAdvance): النص غير متوازن (fd=1 ⇒ advisory · ok:true) وتوقعات T2-31 القائمة تبقى خضراء كلها', async () => {
    const e = corpus.tier2Shaping.find((x) => x.id === 'T2-31')!;
    const r = isolateBalance(e.text);
    // ⚠ انحراف موثق (لا يُخفى): نص T2-31 «مرحبا⁦» يحمل LRI بلا PDI ⇒ fd=1 ⇒ advisory
    expect(r.finalDepth).toBe(1);
    expect(r.ok).toBe(true); // الإعلان استشاري غير حاجب — عقد X9a
    expect(r.advisories!.length).toBe(1);
    // text2 «مرحبا»: متوازن نظيف بلا advisory
    const r2 = isolateBalance(e.text2!);
    expect(r2.balanced).toBe(true);
    expect(r2.advisories).toBeUndefined();
    // توقعات T2-31 القائمة (تبقى خضراء رغم الadvisory — بلا rejection):
    const runs = splitRuns(e.text, 'rtl');
    expect(runs.map((x) => x.dir)).toEqual(['rtl']); // run RTL واحد — العازلة داخله
    const rShaped = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
    const bare = await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
    const iso = rShaped.glyphs.find((g) => g.cluster === e.text.length - 1);
    expect(iso).toBeDefined();
    expect(iso!.cluster).toBe(5);
    expect(iso!.gid).toBe(3); // غليف العازل وصل مشكّلاً
    expect(iso!.gid).not.toBe(0);
    expect(iso!.xAdvance).toBe(0); // صفر التقدم المقيس
    expect(Math.abs(rShaped.width - bare.width)).toBeLessThanOrEqual(0.1); // ≡ النظيف ±0.1
    expect(Math.round(rShaped.width * 100) / 100).toBe(49.00);
    expect(Math.round(bare.width * 100) / 100).toBe(49.00);
  });
});

describe('isolates — الحتمية بالبت والنقاء التشغيلي', () => {
  it('الحتمية بالبت: بطارية 23 نصاً × 5 تكرارات — بصمة SHA-256 مستقرة وok:true دائماً', () => {
    const battery: Array<[string, string]> = [
      ['فارغ', ''],
      ...SEVEN.map((c) => [`حالة${c.n}`, c.text] as [string, string]),
      ['مهمة', `نهاية LTR!${RLI}`],
      ['شبيه', `نهاية LTR!${LRI}`],
      ['متوازن', `نهاية ${LRI}LTR!${PDI}`],
      ['غير-متوازن', `نهاية ${RLI}LTR!`],
      ['نظيف', 'نهاية LTR!'],
      ['T1-24', corpus.tier1Bidi.find((x) => x.id === 'T1-24')!.text],
      ['T2-31نص', corpus.tier2Shaping.find((x) => x.id === 'T2-31')!.text],
      ['T2-31نص2', corpus.tier2Shaping.find((x) => x.id === 'T2-31')!.text2!],
      ['PDI-وحيد', PDI],
      ['LRI-وحيد', LRI],
      ['فتح×4', LRI + LRI + RLI + FSI],
      ['إغلاق×4', PDI + PDI + PDI + PDI],
      ['مختلط-معكوس', RLI + FSI + LRI + PDI + PDI + PDI],
      ['فضائي-مختلط', `🙂${LRI}x${PDI}🙂`],
      ['طويل-حتمي', Array.from({ length: 500 }, (_, i) => [LRI, 'ا', PDI, 'b', RLI, PDI, PDI][i % 7]!).join('')],
    ];
    expect(battery.length).toBe(23);
    const serialize = () => JSON.stringify(battery.map(([id, t]) => ({ id, r: isolateBalance(t) })));
    const runs5 = Array.from({ length: 5 }, () => serialize());
    expect(runs5.every((s) => s === runs5[0])).toBe(true); // متطابق حرفياً عبر 5 تكرارات
    const digests = runs5.map((s) => createHash('sha256').update(s, 'utf8').digest('hex'));
    expect(digests.every((d) => d === digests[0])).toBe(true); // بصمة مستقرة ×5
    expect(battery.every(([, t]) => isolateBalance(t).ok === true)).toBe(true); // advisory لا rejection
  });

  it('الزوج الفضائي: إدخال واحد لكل محرف (طول UTF-16=7 ⇒ depthAt بخمسة إدخالات [0,1,1,0,0])', () => {
    const cp = isolateBalance(`🙂${LRI}x${PDI}🙂`);
    expect(`🙂${LRI}x${PDI}🙂`.length).toBe(7); // وحدتا UTF-16 للزوج الفضائي
    expect(cp.depthAt).toEqual([0, 1, 1, 0, 0]); // 5 إدخالات لـ5 محارف
    expect(cp.finalDepth).toBe(0);
    expect(cp.balanced).toBe(true);
  });
});
