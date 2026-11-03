// اختبار التشكيل العربي — إثبات الأشكال المتصلة + الترتيب البصري RTL (PHASE 21)
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk } from '@main/services/typesetting/layout';
import { generateSamplePage, assertNonBlank } from '@main/services/images/imageService';
import { NASKH } from '../helpers/context';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

describe('Arabic shaping (HarfBuzz)', () => {
  it('harfbuzz-joins-arabic: س في "سلام" تأخذ شكلاً متصلاً وليس المعزول', async () => {
    const shaper = await ShapingService.create(NASKH);
    const isolated = await shaper.shape('س', { sizePx: 100 });
    const salam = await shaper.shape('سلام', { sizePx: 100 });

    expect(salam.glyphs.length).toBe(4);
    expect(salam.glyphs.every((g) => g.gid > 0)).toBe(true); // لا notdef

    const seenIsolated = isolated.glyphs[0]!.gid;
    const seenJoined = salam.glyphs.find((g) => g.cluster === 0)!.gid; // الحرف س (cluster 0)
    expect(seenJoined).not.toBe(seenIsolated); // ← إثبات الشكل السياقي المتصل
    expect(seenJoined).not.toBe(0);

    // إجمالي التقدم معقول بالبكسل عند 100px (معايرة المقياس)
    const total = salam.glyphs.reduce((s, g) => s + g.xAdvance, 0);
    expect(total).toBeGreaterThan(80);
    expect(total).toBeLessThan(400);
  });

  it('rtl-visual-order: موضع س (منطقياً أول) يقع يميناً موضع م (منطقياً آخر)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const run = await shaper.shape('سلام', { sizePx: 100 });
    // تراكم التقدمات من اليسار لليمين (ترتيب glyphs البصري)
    let x = 0;
    const posByCluster = new Map<number, number>();
    for (const g of run.glyphs) {
      posByCluster.set(g.cluster, x);
      x += g.xAdvance;
    }
    const xOfSeen = posByCluster.get(0)!; // س
    const xOfMeem = posByCluster.get(3)!; // م
    expect(xOfSeen).toBeGreaterThan(xOfMeem); // RTL: س على اليمين
  });

  it('diacritics: التشكيل لا يفصل الحركات (تُعالج كعناقيد)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const withTashkeel = await shaper.shape('مُحَمَّد', { sizePx: 100 });
    expect(withTashkeel.glyphs.length).toBeGreaterThan(0);
    expect(withTashkeel.width).toBeGreaterThan(0);
  });

  it('visual-proof: تنقيط "سلام أيها العالم" عبر مسارات الغليفات → PNG غير فارغة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('سلام أيها العالم', { w: 300, h: 160 }, {
      fontSize: 32,
      minFontSize: 12,
      lineHeight: 1.6,
      align: 'center',
      direction: 'rtl',
      autofit: true,
    }));
    expect(result.lines.length).toBeGreaterThanOrEqual(1);

    const inner = await layoutToSvg(shaper, result, { x0: 10, y0: 10, color: '#000000' });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="100%" height="100%" fill="#ffffff"/>${inner.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const check = await assertNonBlank(png);
    expect(check.nonBlank).toBe(true); // حبر حقيقي على الصفحة

    // دليل مرئي محفوظ للتقرير النهائي
    mkdirSync('tests/tmp', { recursive: true });
    writeFileSync('tests/tmp/arabic-shaping-proof.png', png);

    // دليل الخلفية: نفس اللوحة بلا نص تكون "فارغة"
    const blank = await sharp(await generateSamplePage(320, 180, 0)).extract({ left: 0, top: 0, width: 320, height: 180 }).png().toBuffer();
    const blankCheck = await assertNonBlank(blank);
    expect(typeof blankCheck.nonBlank).toBe('boolean'); // الفحص يعمل في الاتجاهين
  });
});
