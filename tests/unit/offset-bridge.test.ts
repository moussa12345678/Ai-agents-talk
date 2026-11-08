// offset-bridge.test.ts — اختبار الوحدة النقية src/shared/editor/offsetBridge.ts (هبوط P16-D05)
// المرحلة 16 · FR-T4-013 · P16-E05. كل التوقعات أرقام حرفية من probes/P16-D05.out.txt §2
// (T3-44/45/46 سياسة الأرقام · 168 نقطة مفحوصة · الرحلة المزدوجة · خاصية البادئة).
// نمط استدعاء المحرك حرفياً من tests/unit/cluster-map.test.ts وtypography-corpus.test.ts:
//   ShapingService.create(NASKH) → new TextLayoutEngine(shaper, NASKH) → engine.layout(text, box, style) → unwrapOk.
import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';
import { applyDigitPolicy, digitSystemCounts } from '@shared/domain/digits';
import { segmentGraphemes } from '@shared/domain/unicode';
import { buildOffsetBridge, toOriginal, toLogical, storedClusterStarts } from '@shared/editor/offsetBridge';
import type { OffsetBridge } from '@shared/editor/offsetBridge';

const corpus = JSON.parse(
  readFileSync(join(process.cwd(), 'tests', 'fixtures', 'typography-corpus', 'corpus.json'), 'utf8'),
) as { tier3Layout: Array<{ id: string; text: string; box: { w: number; h: number }; style: Record<string, unknown>; expect: { lines: string[] } }> };
const DIG_ENTRIES = corpus.tier3Layout.filter((e) => e.id === 'T3-44' || e.id === 'T3-45' || e.id === 'T3-46');
const E44 = DIG_ENTRIES.find((e) => e.id === 'T3-44')!;
const E45 = DIG_ENTRIES.find((e) => e.id === 'T3-45')!;
const E46 = DIG_ENTRIES.find((e) => e.id === 'T3-46')!;

let engine: TextLayoutEngine; // نمط runTier3 (بلا registry — كما في مسبار D05 §2)

beforeAll(async () => {
  const shaper = await ShapingService.create(NASKH);
  engine = new TextLayoutEngine(shaper, NASKH);
});

describe('offsetBridge — طول-حفاظ وسياسات الأرقام (T3-44/45/46)', () => {
  it('T3-44 (policy=preserve · |stored|=21 «السعر ١٢٣٫٤٥ / 123.45»): طول-حفاظ والنظامان معاً بلا تحويل', () => {
    const stored = E44.text;
    expect(stored.length).toBe(21);
    const policy = 'preserve' as const;
    const display = applyDigitPolicy(stored, policy);
    const cnt = digitSystemCounts(stored);
    expect(cnt).toMatchObject({ western: 5, arabicIndic: 5 });
    expect(display.length).toBe(stored.length); // |display| === |stored|
    expect(Math.abs(digitSystemCounts(display).western - cnt.western)).toBe(0); // محوّل فعليّ=0
    const br = buildOffsetBridge(stored, policy);
    expect(br.display).toBe(display);
    expect(br.policy).toBe('preserve');
    expect(br.stored).toBe(stored);
  });

  it('T3-45 (policy=arabic-indic · |stored|=16 «الإجابة 42 صحيحة»): محوّل فعليّ=2 والمعروض يحمل ٤٢ ويرتبط حياً بالمحرك', async () => {
    const stored = E45.text;
    expect(stored.length).toBe(16);
    const policy = 'arabic-indic' as const;
    const display = applyDigitPolicy(stored, policy);
    const cnt = digitSystemCounts(stored);
    expect(cnt).toMatchObject({ western: 2, arabicIndic: 0 });
    expect(display.length).toBe(stored.length);
    expect(Math.abs(digitSystemCounts(display).western - cnt.western)).toBe(2); // محوّل فعليّ=2
    const br = buildOffsetBridge(stored, policy);
    expect(br.display).toBe(display);
    // ربط حي بالمحرك: كل line.text شريحة من logical الجسر عند logicalStart
    const r = unwrapOk(await engine.layout(E45.text, E45.box, E45.style as never));
    for (const l of r.lines) {
      expect(l.text).toBe(br.source.logical.slice(l.logicalStart, l.logicalStart + l.text.length));
    }
    const joined = r.lines.map((l) => l.text).join('\n');
    expect(joined.includes('٤٢')).toBe(true);
    expect(joined.includes('42')).toBe(false);
    expect(r.lines.map((l) => l.text)).toEqual(E45.expect.lines);
  });

  it('T3-46 (policy=western · |stored|=16 «الإجابة ٤٢ صحيحة»): محوّل فعليّ=2 والمعروض يحمل 42', async () => {
    const stored = E46.text;
    expect(stored.length).toBe(16);
    const policy = 'western' as const;
    const display = applyDigitPolicy(stored, policy);
    const cnt = digitSystemCounts(stored);
    expect(cnt).toMatchObject({ western: 0, arabicIndic: 2 });
    expect(display.length).toBe(stored.length);
    expect(Math.abs(digitSystemCounts(display).western - cnt.western)).toBe(2);
    const br = buildOffsetBridge(stored, policy);
    const r = unwrapOk(await engine.layout(E46.text, E46.box, E46.style as never));
    for (const l of r.lines) {
      expect(l.text).toBe(br.source.logical.slice(l.logicalStart, l.logicalStart + l.text.length));
    }
    const joined = r.lines.map((l) => l.text).join('\n');
    expect(joined.includes('42')).toBe(true);
    expect(joined.includes('٤٢')).toBe(false);
    expect(r.lines.map((l) => l.text)).toEqual(E46.expect.lines);
  });

  it('بقعة الأرقام (T3-45): stored[8]=\'4\' · display[8]=\'٤\' · toLogical(8)=8 · toOriginal(8)=8 (نفس الموضع 1:1)', () => {
    const stored = E45.text;
    const br = buildOffsetBridge(stored, 'arabic-indic');
    expect(stored[8]).toBe('4');
    expect(br.display[8]).toBe('٤');
    expect(toLogical(br, 8)).toBe(8);
    expect(toOriginal(br, 8)).toBe(8);
  });
});

describe('offsetBridge — الرحلة المزدوجة والبادئة (168 نقطة مفحوصة)', () => {
  const bridges: Array<{ id: string; br: OffsetBridge; policy: 'preserve' | 'arabic-indic' | 'western' }> = [];

  beforeAll(() => {
    for (const e of DIG_ENTRIES) {
      const policy = (e.style.digitPolicy as 'preserve' | 'arabic-indic' | 'western') ?? 'preserve';
      bridges.push({ id: e.id, br: buildOffsetBridge(e.text, policy), policy });
    }
  });

  it('رحلة مزدوجة: toOriginal(toLogical(o)) = بداية عنقود o لكل o (أصلية=56 نقطة)', () => {
    let points = 0;
    for (const { br } of bridges) {
      const display = br.display;
      const clusters = segmentGraphemes(display); // مرجع مستقل (Intl.Segmenter)
      const clusterStartOf = (o: number): number => {
        if (o >= display.length) return display.length;
        for (const g of clusters) if (o >= g.start && o < g.end) return g.start;
        return display.length;
      };
      for (let o = 0; o <= br.stored.length; o++) {
        expect(toOriginal(br, toLogical(br, o))).toBe(clusterStartOf(o)); // قفز جرافيم صادق
        points++;
      }
    }
    expect(points).toBe(56); // 22+17+17
  });

  it('الرحلة المعكوسة: toLogical(toOriginal(L)) = أول وحدة لعنقود L لكل L (منطقية=56 نقطة) وحدود الجرافيم بالضبط', () => {
    let points = 0;
    for (const { br } of bridges) {
      const map = br.source.logicalToOriginal;
      const firstUnit = new Map<number, number>();
      for (let i = 0; i < map.length; i++) {
        if (!firstUnit.has(map[i]![0]!)) firstUnit.set(map[i]![0]!, i);
      }
      for (let L = 0; L <= br.stored.length; L++) {
        const o = toOriginal(br, L);
        expect(toLogical(br, o)).toBe(firstUnit.get(o) ?? map.length);
        points++;
      }
      // حدود الجرافيم: رحلة مزدوجة مطابقة بالضبط في الاتجاهين (حدود=56)
      const bounds = storedClusterStarts(br);
      expect(bounds[0]).toBe(0);
      expect(bounds[bounds.length - 1]).toBe(br.stored.length);
      for (const b of bounds) {
        expect(toOriginal(br, toLogical(br, b))).toBe(b);
      }
    }
    expect(points).toBe(56);
  });

  it('خاصية البادئة: جسر(stored[0..o2]).logical ≡ logical[0..L] لكل نقطة (الأقوى برهاناً على الصحة)', () => {
    for (const { br, policy } of bridges) {
      for (let o = 0; o <= br.stored.length; o++) {
        const L = toLogical(br, o);
        const o2 = toOriginal(br, L);
        const pre = buildOffsetBridge(br.stored.slice(0, o2), policy);
        expect(pre.source.logical).toBe(br.source.logical.slice(0, L));
      }
    }
  });
});
