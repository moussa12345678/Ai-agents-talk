// L2 · P15 — اختبارات محرك تأثيرات النص على glyphs مُشكَّلة
import { describe, expect, it } from 'vitest';
import { validateEffectStack, renderEffectsSvg, rasterizeEffects, compositeEffects } from '@main/services/typesetting/effects';
import type { ShapingService } from '@main/services/typesetting/shaping';
import type { TextLayoutResult } from '@main/services/typesetting/layout';
import { EMPTY_EFFECT_STACK } from '@shared/editor/ballon';

/** شكل مزيّف حتمي: مسار مربع لكل غليف — لاختبار طبقات SVG بلا تحميل خطوط */
const fakeShaper = {
  glyphPath: async () => 'M0 0 L10 0 L10 10 L0 10 Z',
} as unknown as ShapingService;

const layout: TextLayoutResult = {
  lines: [
    {
      glyphs: [
        { x: 0, y: 20, gid: 1, absCluster: 0, advance: 10 },
        { x: 10, y: 20, gid: 2, absCluster: 1, advance: 10 },
      ],
      segments: [{ text: 'سلام', x: 0, width: 20, dir: 'rtl' }],
      width: 20,
      baselineY: 20,
      fontSize: 16,
      text: 'سلام',
      logicalStart: 0,
    },
  ],
  fontSize: 16,
  overflow: false,
  heightPx: 26,
};

describe('validateEffectStack', () => {
  it('يقبل كومة صالحة', () => {
    const r = validateEffectStack({
      effects: [
        { kind: 'outline', color: '#fff', widthPx: 2 },
        { kind: 'shadow', color: '#000', offsetX: 2, offsetY: 2, blurPx: 4 },
      ],
      rotationDeg: 0,
      scale: 1,
    });
    expect(r.ok).toBe(true);
  });
  it('يرفض النوع المكرر والقيم غير الموجبة', () => {
    const r = validateEffectStack({
      effects: [
        { kind: 'outline', color: '#fff', widthPx: 1 },
        { kind: 'outline', color: '#000', widthPx: 2 },
        { kind: 'glow', color: '#f00', blurPx: 0 },
      ],
      rotationDeg: 0,
      scale: 0,
    });
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toContain('duplicate');
    expect(r.errors.join(' ')).toContain('scale');
  });
});

describe('renderEffectsSvg', () => {
  it('يبني طبقة حدّ بترتيب رسم stroke-before-fill (paint-order)', async () => {
    const svg = await renderEffectsSvg(
      fakeShaper,
      layout,
      { effects: [{ kind: 'outline', color: '#ffffff', widthPx: 3 }], rotationDeg: 0, scale: 1 },
      { width: 200, height: 60 },
      '#111111',
    );
    expect(svg).toContain('paint-order="stroke fill"');
    expect(svg).toContain('stroke="#ffffff"');
    // مسارات حقيقية — لا عنصر <text> إطلاقاً (اتحاد التشكيل العربي بين الطبقات)
    expect(svg).toContain('<path d="M0 0');
    expect(svg).not.toContain('<text');
  });
  it('يبني مرشح تمويه للظل مع إزاحة', async () => {
    const svg = await renderEffectsSvg(
      fakeShaper,
      layout,
      { effects: [{ kind: 'shadow', color: '#00000055', offsetX: 3, offsetY: 4, blurPx: 6 }], rotationDeg: 0, scale: 1 },
      { width: 200, height: 60 },
    );
    expect(svg).toContain('feGaussianBlur');
    expect(svg).toContain('translate(3 4)');
  });
  it('يبني توهجاً وتعبئة متدرجة وفق ترتيب الطبقات', async () => {
    const svg = await renderEffectsSvg(
      fakeShaper,
      layout,
      {
        effects: [
          { kind: 'glow', color: '#ffff00', blurPx: 5 },
          { kind: 'gradient', from: '#ff0000', to: '#0000ff', angleDeg: 90 },
        ],
        rotationDeg: 0,
        scale: 1,
      },
      { width: 200, height: 60 },
    );
    expect(svg).toContain('zglow');
    expect(svg).toContain('linearGradient');
    expect(svg.indexOf('zglow')).toBeLessThan(svg.indexOf('linearGradient')); // التوهج خلف ال��عبئة
  });
  it('يطبّق تحويل الدوران حول المركز', async () => {
    const svg = await renderEffectsSvg(
      fakeShaper,
      layout,
      { ...EMPTY_EFFECT_STACK, rotationDeg: 15 },
      { width: 200, height: 60 },
    );
    expect(svg).toContain('rotate(-15');
  });
  it('كومة فارغة = SVG نظيف بلا طبقات', async () => {
    const svg = await renderEffectsSvg(fakeShaper, layout, EMPTY_EFFECT_STACK, { width: 100, height: 40 });
    expect(svg).not.toContain('filter');
    expect(svg).not.toContain('linearGradient');
  });
});

describe('تنقيط وتركيب عبر sharp', () => {
  it('ينقّط SVG إلى PNG فعلي بلا شفافية زائدة عند hollow', async () => {
    const svg = await renderEffectsSvg(
      fakeShaper,
      layout,
      { effects: [{ kind: 'outline', color: '#000', widthPx: 2 }], rotationDeg: 0, scale: 1 },
      { width: 120, height: 40 },
    );
    const png = await rasterizeEffects(svg, 120, 40);
    expect(png.byteLength).toBeGreaterThan(100);
    const sharp = (await import('sharp')).default;
    const meta = await sharp(Buffer.from(png)).metadata();
    expect(meta.width).toBe(120);
    expect(meta.format).toBe('png');
  });
  it('يركّب طبقة تأثيرات فوق صورة أساس دون تدمير الأصل (non-destructive)', async () => {
    const sharp = (await import('sharp')).default;
    const base = await sharp({ create: { width: 200, height: 60, channels: 4, background: '#ffffff' } }).png().toBuffer();
    const svg = await renderEffectsSvg(
      fakeShaper,
      layout,
      { effects: [{ kind: 'outline', color: '#000', widthPx: 2 }], rotationDeg: 0, scale: 1 },
      { width: 200, height: 60 },
    );
    const fx = await rasterizeEffects(svg, 200, 60);
    const out = await compositeEffects(new Uint8Array(base), fx, { x: 0, y: 0 });
    expect(out.byteLength).toBeGreaterThan(100);
    const stats = await sharp(Buffer.from(out)).stats();
    expect(stats.channels[0]!.min).toBeLessThan(255); // فيه حبر فعلي
  });
});
