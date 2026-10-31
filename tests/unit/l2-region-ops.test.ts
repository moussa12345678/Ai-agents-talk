// L2 · P17 — اختبارات محرر الفقاعات والمناطق
import { describe, expect, it } from 'vitest';
import {
  associateRegionsToBubbles,
  coverageRatio,
  extractBubbleRegion,
  fitTextToBubble,
  planRegionEdit,
} from '@main/services/editor/regionOps';
import type { SpeechBubble, TextRegion } from '@shared/domain/types';

describe('تغطية هندسية وإسناد', () => {
  const bubble: SpeechBubble = { id: 'b1', pageId: 'p1', kind: 'speech', polygon: [[10, 10], [110, 10], [110, 90], [10, 90]] };
  it('نسبة التغطية داخل الفقاعة عالية وخارجها منعدمة', () => {
    expect(coverageRatio({ x: 20, y: 20, w: 60, h: 40 }, bubble.polygon)).toBeCloseTo(1, 2);
    expect(coverageRatio({ x: 200, y: 200, w: 50, h: 50 }, bubble.polygon)).toBe(0);
  });
  it('الإسناد: أفضل فقاعة فوق العتبة — والمنطقة المقفولة لا تُمس', () => {
    const regions: Pick<TextRegion, 'id' | 'bbox' | 'bubbleId' | 'locked'>[] = [
      { id: 'r1', bbox: { x: 20, y: 20, w: 60, h: 40 }, bubbleId: 'old', locked: false },
      { id: 'r2', bbox: { x: 500, y: 500, w: 40, h: 40 }, bubbleId: null, locked: false },
      { id: 'r3', bbox: { x: 20, y: 20, w: 60, h: 40 }, bubbleId: 'user-fixed', locked: true },
    ];
    const map = associateRegionsToBubbles(regions, [bubble], 0.4);
    expect(map.get('r1')).toBe('b1');
    expect(map.get('r2')).toBeNull();
    expect(map.get('r3')).toBe('user-fixed'); // القفل فاز
  });
});

describe('استخراج منطقة فقاعة تقليدياً (صفر AI)', () => {
  it('جوف موحد حول البذرة → مستطيل الفقاعة', () => {
    const w = 40;
    const h = 40;
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const inside = x >= 5 && x < 35 && y >= 8 && y < 32;
        const v = inside ? 255 : 0;
        const i = (y * w + x) * 4;
        rgba[i] = v;
        rgba[i + 1] = v;
        rgba[i + 2] = v;
        rgba[i + 3] = 255;
      }
    const poly = extractBubbleRegion({ width: w, height: h, rgba }, { x: 20, y: 20 }, 10);
    expect(poly).not.toBeNull();
    expect(poly![0]).toEqual([5, 8]);
    expect(poly![2]).toEqual([34, 31]);
  });
  it('بذرة صغيرة الحيز تُرفض', () => {
    const w = 10;
    const h = 10;
    const rgba = new Uint8Array(w * h * 4).fill(255);
    const poly = extractBubbleRegion({ width: w, height: h, rgba }, { x: 5, y: 5 }, 10);
    expect(poly).not.toBeNull(); // الصفحة كلها موحدة = منطقة كبيرة
    const tiny = extractBubbleRegion({ width: 4, height: 4, rgba: new Uint8Array(4 * 4 * 4).fill(255) }, { x: 1, y: 1 }, 10);
    expect(tiny).toBeNull(); // 16 بكسل فقط — أقل من عتبة الفقاعة
  });
});

describe('ملاءمة النص لصندوق الفقاعة (بحث ثنائي بمقاس محقون)', () => {
  /** قياس حتمي: عرض = أطول كلمة × الحجم × 0.6؛ ارتفاع = عدد أسطر × الحجم × 1.6 */
  const measure = async (text: string, size: number) => {
    // قياس حتمي واقعي: العرض يتناسب مع طول السطر كاملاً (يحاكي قياس الشكل الحقيقي)
    const width = [...text].length * size * 0.6;
    return { width, height: size * 1.6 };
  };
  it('نص قصير يتسع بأكبر حجم متاح', async () => {
    const r = await fitTextToBubble(measure, {
      text: 'سلام',
      box: { x: 0, y: 0, w: 200, h: 80 },
      minFontSize: 10,
      maxFontSize: 40,
      direction: 'rtl',
      margin: 6,
    });
    expect(r.fits).toBe(true);
    expect(r.fontSize).toBe(40);
    expect(r.requiredScale).toBe(1);
  });
  it('نص طويل يهبط بالحجم حتى يتسع — أو يقر بعدم التسع', async () => {
    const long = 'هذه جملة عربية طويلة جداً لاختبار الملاءمة التلقائية داخل فقاعة صغيرة';
    const r = await fitTextToBubble(measure, {
      text: long,
      box: { x: 0, y: 0, w: 120, h: 50 },
      minFontSize: 10,
      maxFontSize: 40,
      direction: 'rtl',
      margin: 4,
    });
    expect(r.fontSize).toBeLessThan(40);
    expect(r.lines.length).toBeGreaterThan(1);
  });
  it('صندوق ضئيل: requiredScale > 1 بلا تجاوز الحد الأدنى', async () => {
    const r = await fitTextToBubble(measure, {
      text: 'نص طويل جداً لا يمكن أن يتسع أبداً في صندوق بهذا الضآلة الشديدة مهما هبط الخط',
      box: { x: 0, y: 0, w: 30, h: 16 },
      minFontSize: 10,
      maxFontSize: 20,
      direction: 'rtl',
      margin: 2,
    });
    expect(r.fontSize).toBe(10);
    expect(r.requiredScale).toBeGreaterThan(1);
  });
});

describe('عمليات قابلة للتراجع (payload + inverse)', () => {
  const ctx = { regions: new Map() };
  it('move: عكسية بإشارة معاكسة', () => {
    const op = planRegionEdit({ kind: 'move', regionId: 'r1', dx: 5, dy: -3 }, ctx);
    expect(op!.kind).toBe('region-move');
    expect((op!.inverse as { dx: number }).dx).toBe(-5);
    expect((op!.inverse as { dy: number }).dy).toBe(3);
  });
  it('resize: العكس يتبادل before/after', () => {
    const before = { x: 0, y: 0, w: 10, h: 10 };
    const after = { x: 0, y: 0, w: 20, h: 20 };
    const op = planRegionEdit({ kind: 'resize', regionId: 'r1', before, after }, ctx);
    const inv = op!.inverse as { before: { w: number }; after: { w: number } };
    expect(inv.before.w).toBe(20);
    expect(inv.after.w).toBe(10);
  });
  it('rotate: عكسية بزاوية معاكسة', () => {
    const op = planRegionEdit({ kind: 'rotate', regionId: 'r1', deltaDeg: 12 }, ctx);
    expect((op!.inverse as { deltaDeg: number }).deltaDeg).toBe(-12);
  });
  it('associate: العكس يعيد الفقاعة السابقة', () => {
    const op = planRegionEdit({ kind: 'associate', regionId: 'r1', bubbleId: 'b2', previousBubbleId: 'b1' }, ctx);
    const inv = op!.inverse as { bubbleId: string | null; previousBubbleId: string | null };
    expect(inv.bubbleId).toBe('b1');
    expect(inv.previousBubbleId).toBe('b2');
  });
  it('lock: العكس يعكس حالة القفل', () => {
    const op = planRegionEdit({ kind: 'lock', payload: { regionIds: ['r1', 'r2'], locked: true } }, ctx);
    const inv = op!.inverse as { payload: { locked: boolean } };
    expect(inv.payload.locked).toBe(false);
  });
});
