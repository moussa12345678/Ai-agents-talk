// L2 · P11+P21 — اختبار Golden Corpus السلوكي
// الصفحات اصطناعية مملوكة للمشروع (توليد برمجي حتمي) — تختبر المحركات التقليدية
// (استخراج فقاعة، تعبئة مسطحة، wand، تقطيع، إسناد) على مواد واقعية الشكل.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  analyzeFlatFill,
  createMask,
  magicWand,
  planInpaintTiles,
  stampStroke,
} from '@main/services/editor/maskOps';
import { extractBubbleRegion, associateRegionsToBubbles } from '@main/services/editor/regionOps';
import type { SpeechBubble } from '@shared/domain/types';

const DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus');
const golden = JSON.parse(readFileSync(join(DIR, 'golden.json'), 'utf8')) as {
  pages: Record<string, {
    size: { width: number; height: number };
    bytes: number;
    backgroundFlat: { color: string } | null;
    bubbles: { seed: number[]; expectPolygon: number[][]; flatFill: string }[];
    tiling?: { maxSide: number; overlap: number; expectMinTiles: number };
  }>;
};

async function loadPage(name: string) {
  const buf = readFileSync(join(DIR, `${name}.png`));
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { bytes: buf.byteLength, width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

void function hexToRgbUnused() {} // (أزيلت — لم تعد مستخدمة بعد تصحيح دلالة PL3-167)

describe('Golden corpus — سلامة التوليد', () => {
  it('أحجام الملفات الفعلية تطابق golden.json (توليد حتمي)', async () => {
    for (const [name, g] of Object.entries(golden.pages)) {
      const page = await loadPage(name);
      expect(page.bytes).toBe(g.bytes);
      expect(page.width).toBe(g.size.width);
      expect(page.height).toBe(g.size.height);
    }
  });
});

describe('Golden corpus — كشف الخلفية المسطحة (check-need-inpaint التقليدي)', () => {
  it('مدينة flat: قناع نص داخل فقاعة مسطحة → خلفية موحدة → تعبئة بلا AI (P20/PL3-167)', async () => {
    const page = await loadPage('manga-flat');
    // P20/PL3-167: الصحيح هو معاينة خلفية الفقاعة (حول النص) لا الحبر نفسه.
    // قناع غليفي: البكسلات الداكنة فقط داخل منطقة سطور النص للفقاعة الأولى (صندوق 130..510 × 180..420)
    const mask = createMask(1200, 1800);
    for (let y = 240; y < 360; y++) {
      for (let x = 160; x < 480; x++) {
        const i = (y * 1200 + x) * 4;
        if (page.rgba[i]! < 128) mask.data[y * 1200 + x] = 255;
      }
    }
    const a = analyzeFlatFill(page, mask, 10);
    expect(a.isFlat).toBe(true);
    // التعبئة = لون جوف الفقاعة (أبيض) — لا لون الحبر الداكن ولا خلفية الصفحة
    expect(a.fillColor!.r).toBeGreaterThan(240);
    expect(a.fillColor!.g).toBeGreaterThan(240);
    expect(a.fillColor!.b).toBeGreaterThan(240);
  });
  it('خلفية متدرجة (complex-bg): قناع نص → خلفية غير موحدة → يلزم الإصلاح السحابي (P20/PL3-167)', async () => {
    const page = await loadPage('complex-bg');
    // قناع غليفي متناثر فوق منطقة التدرج مباشرة (خارج الفقاعات):
    // الحلقة داخل bbox = التدرج القطري (143→240) → ليست مسطحة → يلزم الإصلاح السحابي
    const mask = createMask(1200, 1800);
    for (let y = 600; y < 1700; y++) {
      for (let x = 50; x < 1150; x++) {
        if ((x + y) % 7 === 0) mask.data[y * 1200 + x] = 255;
      }
    }
    const a = analyzeFlatFill(page, mask, 10);
    expect(a.isFlat).toBe(false);
    expect(a.std).toBeGreaterThan(10);
  });
});

describe('Golden corpus — استخراج الفقاعة تقليدياً من بذرة', () => {
  it('polygon مستخرج يحوي البذرة ويقع داخل حدود الفقاعة (تسامح 4px)', async () => {
    const page = await loadPage('manga-flat');
    for (const b of golden.pages['manga-flat']!.bubbles) {
      const [sx, sy] = b.seed as [number, number];
      const poly = extractBubbleRegion(page, { x: sx, y: sy + 80 }, 14); // بذرة في الهامش الأبيض أسفل النص
      expect(poly).not.toBeNull();
      const xs = poly!.map((p) => p[0]!);
      const ys = poly!.map((p) => p[1]!);
      const [ex, ey] = b.expectPolygon[0] as [number, number];
      const [ex2, ey2] = b.expectPolygon[2] as [number, number];
      // يحوي البذرة
      expect(Math.min(...xs)).toBeLessThanOrEqual(sx);
      expect(Math.max(...xs)).toBeGreaterThanOrEqual(sx);
      // ضمن حدود الفقاعة ±4
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(ex - 4);
      expect(Math.max(...xs)).toBeLessThanOrEqual(ex2 + 4);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(ey - 4);
      expect(Math.max(...ys)).toBeLessThanOrEqual(ey2 + 4);
      // جوف ذو مساحة معتبرة (فقاعة حقيقية لا بقع)
      expect((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))).toBeGreaterThan(20000);
    }
  });
  it('جوف الفقاعة الأبيض (المنطقة الفيضية) مسطح — وصندوقها المحيط بالنص ليس كذلك', async () => {
    const page = await loadPage('manga-flat');
    // 1) P20/PL3-167: قناع النص (صندوق الفقاعة ناقص الفيضان الأبيض) → الحلقة = الجوف الأبيض → مسطح
    const wandMask = createMask(1200, 1800);
    const wand = magicWand(page, { x: 320, y: 380 }, 14, wandMask);
    expect(wand.pixels).toBeGreaterThan(5000);
    const poly0 = extractBubbleRegion(page, { x: 320, y: 380 }, 14);
    expect(poly0).not.toBeNull();
    const textMask = createMask(1200, 1800);
    const xs0 = poly0!.map((q) => q[0]!);
    const ys0 = poly0!.map((q) => q[1]!);
    for (let y = Math.min(...ys0); y <= Math.max(...ys0); y++)
      for (let x = Math.min(...xs0); x <= Math.max(...xs0); x++)
        textMask.data[y * 1200 + x] = wandMask.data[y * 1200 + x]! > 0 ? 0 : 255;
    const flatInside = analyzeFlatFill(page, textMask, 12);
    expect(flatInside.isFlat).toBe(true);
    expect(flatInside.fillColor!.g).toBeGreaterThan(240);
    // 2) صندوق الفقاعة كاملاً يشمل سطور النص الداكنة → ليس مسطاً (يلزم إصلاح) — سلوك check-need-inpaint
    const poly = extractBubbleRegion(page, { x: 320, y: 380 }, 14);
    expect(poly).not.toBeNull();
    const bboxMask = createMask(1200, 1800);
    const xs = poly!.map((q) => q[0]!);
    const ys = poly!.map((q) => q[1]!);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++)
      for (let x = Math.min(...xs); x <= Math.max(...xs); x++) bboxMask.data[y * 1200 + x] = 255;
    const withText = analyzeFlatFill(page, bboxMask, 12);
    expect(withText.isFlat).toBe(false);
  });
});

describe('Golden corpus — العصا السحرية على الخلفية', () => {
  it('فيضان على خلفية موحدة يمسح مساحة واسعة متصلة', async () => {
    const page = await loadPage('manga-flat');
    const mask = createMask(1200, 1800);
    const r = magicWand(page, { x: 10, y: 10 }, 12, mask);
    expect(r.pixels).toBeGreaterThan(500000); // معظم خلفية الصفحة متصلة حول الفقاعات
  });
});

describe('Golden corpus — تقطيع webtoon طويل', () => {
  it('صفحة 800x2400 تُقسَّم لقسمتين على الأقل بأقسام ≤ maxSide', async () => {
    const page = await loadPage('webtoon-tall');
    const t = golden.pages['webtoon-tall']!.tiling!;
    const mask = createMask(page.width, page.height);
    // حبر قناع عند مواضع الفقاعات الثلاث (فرشاة خفيفة)
    for (const [sy] of [[300], [1200], [2100]] as [number][]) {
      stampStroke(mask, [{ x: 400, y: sy }, { x: 420, y: sy + 8 }], 6, true);
    }
    const tiles = planInpaintTiles(mask, { x: 0, y: 0, w: page.width, h: page.height }, t.maxSide, t.overlap);
    expect(tiles.length).toBeGreaterThanOrEqual(t.expectMinTiles);
    for (const tile of tiles) {
      expect(tile.box.w).toBeLessThanOrEqual(t.maxSide);
      expect(tile.box.h).toBeLessThanOrEqual(t.maxSide);
      expect(tile.maskPixels).toBeGreaterThan(0);
    }
  });
});

describe('Golden corpus — إسناد مناطق لفقاعات محددة هندسياً', () => {
  it('منطقة داخل فقاعة تُسنّ إليها، ومنطقة بعيدة تبقى حرة', () => {
    const bubbles: SpeechBubble[] = [
      { id: 'b1', pageId: 'p', kind: 'speech', polygon: [[130, 180], [510, 180], [510, 420], [130, 420]] },
      { id: 'b2', pageId: 'p', kind: 'speech', polygon: [[640, 630], [1060, 630], [1060, 890], [640, 890]] },
    ];
    const map = associateRegionsToBubbles(
      [
        { id: 'in1', bbox: { x: 200, y: 250, w: 150, h: 80 }, bubbleId: null, locked: false },
        { id: 'in2', bbox: { x: 700, y: 700, w: 160, h: 90 }, bubbleId: null, locked: false },
        { id: 'far', bbox: { x: 100, y: 1500, w: 200, h: 80 }, bubbleId: null, locked: false },
      ],
      bubbles,
      0.4,
    );
    expect(map.get('in1')).toBe('b1');
    expect(map.get('in2')).toBe('b2');
    expect(map.get('far')).toBeNull();
  });
});
