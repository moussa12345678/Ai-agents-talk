// L2 · PHASE 15 — دليل بصري: تأثيرات (حدّ/ظل/تدرج) على نص عربي مشكول فعلاً عبر HarfBuzz
// يعمل مثل أدلة L1: npx vite-node scripts/l2-visual-evidence.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ShapingService } from '../src/main/services/typesetting/shaping.js';
import { TextLayoutEngine } from '../src/main/services/typesetting/layout.js';
import { renderEffectsSvg, rasterizeEffects } from '../src/main/services/typesetting/effects.js';

const FONT = join(process.cwd(), 'resources', 'fonts', 'NotoSansArabic-VF.ttf');
const OUT = join(process.cwd(), 'docs', 'layer-2', 'evidence');
mkdirSync(OUT, { recursive: true });

const shaper = await ShapingService.create(FONT);
const engine = new TextLayoutEngine(shaper, FONT);

const TEXT = 'سلام يا قارئ المانغا';
const BOX = { w: 560, h: 150 };
const layout = await engine.layout(TEXT, BOX, {
  fontSize: 44,
  minFontSize: 14,
  lineHeight: 1.6,
  align: 'center',
  direction: 'rtl',
  autofit: true,
});

const stack = {
  effects: [
    { kind: 'shadow', color: '#22222266', offsetX: 4, offsetY: 5, blurPx: 8 },
    { kind: 'outline', color: '#ffffff', widthPx: 4 },
    { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 },
  ],
  rotationDeg: 0,
  scale: 1,
};

const svg = await renderEffectsSvg(shaper, layout, stack, { width: 620, height: 200 }, '#111111');
const fxPng = await rasterizeEffects(svg, 620, 200);

const base = await sharp({ create: { width: 620, height: 200, channels: 4, background: '#2b4162' } }).png().toBuffer();
const composited = await sharp(Buffer.from(base))
  .composite([{ input: Buffer.from(fxPng), left: 0, top: 0 }])
  .png()
  .toBuffer();

writeFileSync(join(OUT, 'arabic-effects-proof.png'), composited);

// إحصاءات بكسلية كدليل قابل للتحقق
const { data } = await sharp(composited).raw().toBuffer({ resolveWithObject: true });
let ink = 0;
let warm = 0;
for (let i = 0; i < data.length; i += 4) {
  const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  if (r < 120 && g < 120 && b < 120) ink++;
  if (r > 140 && r > g + 30) warm++;
}
const evidence = {
  evidence: 'l2-arabic-text-effects',
  font: 'NotoSansArabic-VF.ttf',
  text: TEXT,
  lines: layout.lines.length,
  fontSize: layout.fontSize,
  overflow: layout.overflow,
  effects: stack.effects.map((e) => e.kind),
  width: 620,
  height: 200,
  darkInkPixels: ink,
  warmGradientPixels: warm,
};
writeFileSync(join(OUT, 'evidence-l2.json'), JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
