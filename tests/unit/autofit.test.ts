// اختبار AutoFit — بحث ثنائي يقلص الحجم حتى الملاءمة (PHASE 21)
// STAGE 04 · PHASE 05: layout يعيد LayoutOutcome — unwrapOk يفك الناتج الناجح
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';

describe('AutoFit (binary search)', () => {
  it('autofit-shrinks-to-fit: نص طويل في صندوق صغير → حجم أصغر دون فيض', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const longText =
      'هذا نص عربي طويل جداً لاختبار خاصية الملاءمة التلقائية داخل فقاعة حوار صغيرة نسبياً مقارنة بمحتوى النص الكامل.';
    const result = unwrapOk(await engine.layout(longText, { w: 180, h: 90 }, {
      fontSize: 30,
      minFontSize: 8,
      lineHeight: 1.5,
      align: 'center',
      direction: 'rtl',
      autofit: true,
    }));
    expect(result.fontSize).toBeLessThan(30); // قلص
    expect(result.fontSize).toBeGreaterThanOrEqual(8);
    expect(result.overflow).toBe(false); // ملائم
    expect(result.heightPx).toBeLessThanOrEqual(90 + 0.001);
    for (const line of result.lines) expect(line.width).toBeLessThanOrEqual(180 + 0.001);
  });

  it('نص قصير يبقى بأصغر تصغير ممكن (لا تصغير غير ضروري)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('سلام', { w: 300, h: 120 }, {
      fontSize: 24,
      minFontSize: 10,
      lineHeight: 1.6,
      align: 'center',
      direction: 'rtl',
      autofit: true,
    }));
    expect(result.fontSize).toBe(24); // لا حاجة للتصغير
    expect(result.lines.length).toBe(1);
  });

  it('فيض معلن عند استحالة الملاءمة حتى بالحد الأدنى', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('كلمة واحدة طويلة جداااااااااااااااااااااااااااااااااا', { w: 20, h: 12 }, {
      fontSize: 20,
      minFontSize: 14,
      lineHeight: 1.4,
      align: 'center',
      direction: 'rtl',
      autofit: true,
    }));
    expect(result.overflow).toBe(true);
  });

  it('multiple lines wrap correctly with RTL alignment (start = يمين)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('مرحبا بالعالم من استوديو زينيث للمانغا العربية', { w: 200, h: 220 }, {
      fontSize: 18,
      minFontSize: 10,
      lineHeight: 1.7,
      align: 'start',
      direction: 'rtl',
      autofit: true,
    }));
    expect(result.lines.length).toBeGreaterThan(1);
    for (const line of result.lines) {
      // align start مع rtl: المحتوى يبدأ من اليمين → أقصى يمين السطر له محتوى
      const maxGlyphX = Math.max(...line.glyphs.map((g) => g.x));
      expect(maxGlyphX).toBeGreaterThan(0);
      expect(maxGlyphX).toBeLessThanOrEqual(200 + 0.001);
    }
  });
});
