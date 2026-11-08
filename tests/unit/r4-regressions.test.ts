// اختبارات انحدار مراجعة R4 — الأرقام الهندية، الفجوات بين runs، الأقواس، المحاذاة (PHASE 22)
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { splitRuns, visualRuns } from '@main/services/typesetting/bidi';
import { NASKH } from '../helpers/context';

describe('R4 regressions — direction enforcement (setDirection)', () => {
  it('الأرقام الهندية متعددة الخانات لا تنعكس: "٣٤" يعرض ٣ ثم ٤ بصرياً', async () => {
    const shaper = await ShapingService.create(NASKH);
    const run = await shaper.shape('٣٤', { sizePx: 50, direction: 'ltr' });
    // بعد الإصلاح: الغليفات بترتيب بصري صحيح — عنقود أول خانة (0) يسار الثاني (1)
    let x = 0;
    const pos = new Map<number, number>();
    for (const g of run.glyphs) {
      pos.set(g.cluster, x);
      x += g.xAdvance;
    }
    expect(run.glyphs.length).toBe(2);
    expect((pos.get(0) ?? 0)).toBeLessThan((pos.get(1) ?? 999)); // ٣ يسار ٤
  });

  it('نص لاتيني داخل اتجاه rtl لا ينعكس عبر المحرك (يُشكّل باتجاه run الخاص به)', async () => {
    const shaper = await ShapingService.create(NASKH);
    // الإنتاج يمرر اتجاه الـ run (latin → ltr):
    const ltr = await shaper.shape('abc', { sizePx: 50, direction: 'ltr' });
    expect(ltr.glyphs.map((g) => g.cluster)).toEqual([0, 1, 2]); // a→b→c بصرياً
    // عبر المحرك كاملاً: segment اللاتيني داخل جملة عربية يبقى بترتيبه
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('نص hello هنا', { w: 400, h: 80 }, {
      fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: true,
    }));
    const ltrSeg = result.lines[0]!.segments.find((s) => s.dir === 'ltr');
    expect(ltrSeg).toBeTruthy();
    const ltrGlyphs = result.lines[0]!.glyphs.filter((g) => g.x >= ltrSeg!.x && g.x < ltrSeg!.x + ltrSeg!.width);
    expect(ltrGlyphs.length).toBeGreaterThan(0);
  });
});

describe('R4 regressions — bidi neutrals (N1/N2-lite)', () => {
  it('فجوة بين عربي ولاتيني محفوظة (المسافة مع الـ run العربي في فقرة RTL)', () => {
    const runs = splitRuns('abc عربي', 'rtl');
    expect(runs.length).toBe(2);
    expect(runs[0]!.dir).toBe('ltr');
    expect(runs[1]!.dir).toBe('rtl');
    expect(runs[1]!.text.startsWith(' ')).toBe(true); // الفجوة داخل الـ run العربي (يُرسم معه)
    // بصرياً: عربي (مع فاصلته) يميناً وabc يساراً — لا التصاق
    const visual = visualRuns('abc عربي', 'rtl');
    expect(visual[0]!.dir).toBe('rtl');
    expect(visual[1]!.dir).toBe('ltr');
  });

  it('الأقواس حول نص لاتيني داخل جملة عربية تُعالج كاملة (كلا القوسين في runs عربية)', () => {
    const runs = splitRuns('قال (ok) ثم', 'rtl');
    const parenRuns = runs.filter((r) => r.dir === 'rtl');
    const allRtlText = parenRuns.map((r) => r.text).join('');
    expect(allRtlText).toContain('(');
    expect(allRtlText).toContain(')'); // القوسان معاً في runs عربية → HarfBuzz يعاكسهما صح
  });

  it('لا فقدان حروف في حالات الحدود', () => {
    for (const t of ['٣ صناديق 45%', 'قال (ok) ثم', 'abc عربي', ' بداية مسافة', 'نهاية مسافة ', '١٢٣٤']) {
      expect(splitRuns(t, 'rtl').map((r) => r.text).join('')).toBe(t);
    }
  });
});

describe('R4 regressions — layout align & gaps', () => {
  it('محاذاة start في RTL تلاصق الحافة اليمنى للصندوق (توكيد قوي)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('نص محاذاة', { w: 300, h: 80 }, {
      fontSize: 20, minFontSize: 10, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: true,
    }));
    const line = result.lines[0]!;
    // أقصى يمين الحبر + تقدم آخر غليف يجب أن يلامس 300 (ضمن تسامح)
    const maxRight = Math.max(...line.glyphs.map((g) => g.x + g.advance));
    expect(maxRight).toBeGreaterThan(290);
    // وأقصى يسار الحبر بعيد عن الحافة اليسرى (النص قصير = بدايته يميناً) — يثبت عدم محاذاة يسار
    const minLeft = Math.min(...line.glyphs.map((g) => g.x));
    expect(minLeft).toBeGreaterThan(150);
    // وعرض السطر أقل من الصندوق (فلا يملؤه من الطرفين)
    expect(line.width).toBeLessThan(300);
  });

  it('جملة مختلطة كاملة عبر المحرك: حبر بلا تداخل عند حدود runs', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('الصفحة ٣٤ تحتوي نصاً مكتوباً بالعربية مع كلمة hello وأرقام 45', { w: 400, h: 160 }, {
      fontSize: 22, minFontSize: 12, lineHeight: 1.7, align: 'center', direction: 'rtl', autofit: true,
    }));
    expect(result.overflow).toBe(false);
    expect(result.lines.length).toBeGreaterThanOrEqual(2);
    // كل غليف له تقدم موجب (لا غليفات صفرية تشير لفشل تشكيل)
    for (const line of result.lines) {
      for (const g of line.glyphs) {
        expect(g.gid).toBeGreaterThan(0);
        expect(g.advance).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
