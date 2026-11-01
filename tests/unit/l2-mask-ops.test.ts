// L2 · P16 — اختبارات محرك الأقنعة: فرشاة/مستطيل/مضلع/wand + عمليات + كشف مسطح + تقطيع
import { describe, expect, it } from 'vitest';
import {
  applyStrokes,
  analyzeFlatFill,
  combineMask,
  countMaskPixels,
  createMask,
  invertMask,
  magicWand,
  morphBox,
  planInpaintTiles,
  stampEllipse,
  stampPolygon,
  stampRect,
  stampStroke,
  maskToPng,
} from '@main/services/editor/maskOps';

describe('أدوات الرسم', () => {
  it('فرشاة دائرية وخيط متصل بلا ثغرات', () => {
    const m = createMask(50, 50);
    stampStroke(m, [{ x: 10, y: 10 }, { x: 30, y: 10 }], 4, true);
    // منتصف الخط مغطى
    expect(m.data[10 * 50 + 20]).toBe(255);
    expect(countMaskPixels(m)).toBeGreaterThan(60);
  });
  it('مستطيل وقطع ناقص يملآن داخل الحدود فقط', () => {
    const m = createMask(60, 40);
    stampRect(m, { x: 5, y: 5, w: 10, h: 10 }, true);
    expect(m.data[10 * 60 + 10]).toBe(255);
    expect(m.data[2 * 60 + 2]).toBe(0);
    stampEllipse(m, { x: 30, y: 10, w: 20, h: 16 }, true);
    expect(m.data[18 * 60 + 40]).toBe(255); // قلب القطع
    expect(m.data[10 * 60 + 31]).toBe(0); // خارج منحنى القطع
  });
  it('مضلع (لاصو) scanline even-odd', () => {
    const m = createMask(40, 40);
    stampPolygon(m, [[5, 5], [35, 5], [35, 25], [5, 25]], true);
    expect(m.data[15 * 40 + 20]).toBe(255);
    expect(m.data[30 * 40 + 20]).toBe(0);
  });
  it('عصا سحرية: فيضان على لون موحد ويتوقف عند حد اللون', () => {
    const w = 20;
    const h = 20;
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const white = i < 10 * w; // النصف الأعلى أبيض والأسفل أسود
      rgba[i * 4] = white ? 255 : 0;
      rgba[i * 4 + 1] = white ? 255 : 0;
      rgba[i * 4 + 2] = white ? 255 : 0;
      rgba[i * 4 + 3] = 255;
    }
    const m = createMask(w, h);
    const r = magicWand({ width: w, height: h, rgba }, { x: 2, y: 2 }, 8, m);
    expect(r.pixels).toBe(10 * w); // النصف الأبيض كله
    expect(m.data[15 * w + 5]).toBe(0); // الأسود خارج
  });
});

describe('عمليات التركيب والمورفولوجيا', () => {
  it('merge/subtract/replace دقيقة', () => {
    const a = createMask(10, 10);
    const b = createMask(10, 10);
    stampRect(a, { x: 0, y: 0, w: 5, h: 10 }, true);
    stampRect(b, { x: 3, y: 0, w: 5, h: 10 }, true);
    combineMask(a, b, 'merge');
    expect(countMaskPixels(a)).toBe(80); // 0..7 = 8 أعمدة
    const c = createMask(10, 10);
    stampRect(c, { x: 2, y: 0, w: 4, h: 10 }, true);
    combineMask(a, c, 'subtract');
    expect(countMaskPixels(a)).toBe(40); // عمودان متبقيان فقط
  });
  it('invert يعكس', () => {
    const m = createMask(4, 4);
    stampRect(m, { x: 0, y: 0, w: 2, h: 4 }, true);
    invertMask(m);
    expect(m.data[0]).toBe(0);
    expect(m.data[2]).toBe(255);
  });
  it('dilate يوسّع وerode يقلّص (صندوق قابل للفصل)', () => {
    const m = createMask(20, 20);
    stampRect(m, { x: 8, y: 8, w: 4, h: 4 }, true);
    const before = countMaskPixels(m);
    morphBox(m, 2, true);
    expect(countMaskPixels(m)).toBeGreaterThan(before);
    morphBox(m, 2, false);
    expect(countMaskPixels(m)).toBeLessThanOrEqual(before);
  });
});

describe('applyStrokes — عملية واحدة قابلة للتراجع', () => {
  it('يركّب ضربات متعددة في نتيجة واحدة (فرشاة + مستطيل - ممحاة)', () => {
    const base = createMask(60, 60);
    const out = applyStrokes(
      base,
      [
        { tool: 'brush', points: [{ x: 5, y: 5 }, { x: 15, y: 5 }], radius: 3 },
        { tool: 'rect', points: [], radius: 0, box: { x: 40, y: 40, w: 10, h: 10 } },
        { tool: 'eraser', points: [{ x: 10, y: 5 }, { x: 12, y: 5 }], radius: 4 },
      ],
      'merge',
    );
    expect(countMaskPixels(out)).toBeGreaterThan(0);
    // الممحاة أزالت جزء خط الفرشاة
    expect(out.data[5 * 60 + 11]).toBe(0);
    // المستطيل باقٍ
    expect(out.data[45 * 60 + 45]).toBe(255);
    // القاعدة لم تُعدَّل (non-destructive)
    expect(countMaskPixels(base)).toBe(0);
  });
});

describe('كشف الجوف المسطح (مسار صفر-AI)', () => {
  const w = 30;
  const h = 30;
  function makeImage(fill: (x: number, y: number) => [number, number, number]) {
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [r, g, b] = fill(x, y);
        const i = (y * w + x) * 4;
        rgba[i] = r;
        rgba[i + 1] = g;
        rgba[i + 2] = b;
        rgba[i + 3] = 255;
      }
    return { width: w, height: h, rgba };
  }
  it('جوف موحد → isFlat مع لون التعبئة الصحيح (لا حاجة لأي AI)', () => {
    const img = makeImage(() => [240, 240, 235]);
    const m = createMask(w, h);
    stampEllipse(m, { x: 5, y: 5, w: 20, h: 20 }, true);
    const a = analyzeFlatFill(img, m, 10);
    expect(a.isFlat).toBe(true);
    expect(a.fillColor).toEqual({ r: 240, g: 240, b: 235 });
  });
  it('خلفية معقدة → ليست مسطحة', () => {
    const img = makeImage((x) => [x * 8 % 256, 40, 200]);
    const m = createMask(w, h);
    stampEllipse(m, { x: 5, y: 5, w: 20, h: 20 }, true);
    const a = analyzeFlatFill(img, m, 10);
    expect(a.isFlat).toBe(false);
  });
});

describe('تخطيط تقطيع الإصلاح السحابي', () => {
  it('أقسام ≤ maxSide بتداخل — والقسمة الفارغة تُسقط', () => {
    const m = createMask(4000, 2400);
    // حبر في الربع الأعلى فقط
    stampRect(m, { x: 0, y: 0, w: 1700, h: 1200 }, true);
    const tiles = planInpaintTiles(m, { x: 0, y: 0, w: 4000, h: 2400 }, 1800, 160);
    expect(tiles.length).toBeGreaterThan(0);
    for (const t of tiles) {
      expect(t.box.w).toBeLessThanOrEqual(1800);
      expect(t.box.h).toBeLessThanOrEqual(1800);
      expect(t.maskPixels).toBeGreaterThan(0);
    }
    expect(tiles[0]!.maskPixels).toBeGreaterThanOrEqual(tiles[tiles.length - 1]!.maskPixels); // الأغنى أولاً
  });
});

describe('تسلسل PNG للأقنعة (استمرارية القناع بين الجلسات)', () => {
  it('maskToPng يعيد PNG صالح بأبعاد القناع', async () => {
    const m = createMask(16, 8);
    stampRect(m, { x: 0, y: 0, w: 8, h: 8 }, true);
    const png = await maskToPng(m);
    const sharp = (await import('sharp')).default;
    const meta = await sharp(Buffer.from(png)).metadata();
    expect(meta.width).toBe(16);
    expect(meta.height).toBe(8);
    expect(png.byteLength).toBeGreaterThan(50);
  });
});
