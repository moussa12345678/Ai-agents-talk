// L2 · PHASE 11 — مولّد مجموعة الاختبار السلوكية (Golden Corpus)
// صفحات اصطناعية مملوكة للمشروع بالكامل (توليد برمجي حتمي — لا مواد محمية بحقوق).
// التصميم: فقاعات حوار بيضاء على خلفيات (مسطحة/مركّبة) + صناديق سرد + SFX + صفحة webtoon طويلة.
// الاستخدام: node scripts/gen-corpus.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const OUT = 'tests/fixtures/corpus';

function textLines(x, y, w, count, lineH) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const lw = w * (i % 2 === 0 ? 0.82 : 0.6);
    parts.push(
      `<rect x="${x + (w - lw) / 2}" y="${y + i * lineH}" width="${lw}" height="${Math.max(4, lineH * 0.42)}" fill="#111"/>`,
    );
  }
  return parts.join('');
}

function bubble(cx, cy, rx, ry, lines) {
  return (
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#ffffff" stroke="#222" stroke-width="3"/>` +
    textLines(cx - rx * 0.7, cy - lines.length * 14, rx * 1.4, lines.length, 28)
  );
}

function pageSvg(w, h, background, bodies) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#8fa5c0"/><stop offset="1" stop-color="#f0d8a8"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="${background}"/>
    ${bodies}
  </svg>`;
}

async function render(name, svg) {
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  writeFileSync(join(OUT, `${name}.png`), buf);
  return buf.byteLength;
}

mkdirSync(OUT, { recursive: true });

// ---- الصفحة 1: مانغا كلاسيكية — خلفية مسطحة + فقاعتا حوار + صندوق سرد + SFX
const sfx = `<path d="M 880 1350 l 60 -30 l 10 40 l 55 -25 l 5 45 l 50 -18 l 0 40 l -170 0 z" fill="#ffe14d" stroke="#a33" stroke-width="4"/>` +
  textLines(895, 1360, 120, 2, 24);
const p1 = pageSvg(
  1200,
  1800,
  '#c8c8c8',
  bubble(320, 300, 190, 120, ['l1', 'l2', 'l3']) +
    bubble(850, 760, 210, 130, ['l1', 'l2', 'l3', 'l4']) +
    `<rect x="70" y="1500" width="360" height="170" fill="#ffffff" stroke="#111" stroke-width="4"/>` +
    textLines(95, 1525, 310, 4, 32) +
    sfx,
);

// ---- الصفحة 2: خلفية مركّبة (متدرجة) + فقاعة واحدة بيضاء
const p2 = pageSvg(
  1200,
  1800,
  'url(#g)',
  bubble(600, 900, 240, 150, ['l1', 'l2', 'l3']),
);

// ---- الصفحة 3: webtoon طويل — 3 فقاعات متتابعة عمودياً
const p3 = pageSvg(
  800,
  2400,
  '#dcd2c2',
  bubble(400, 300, 180, 110, ['l1', 'l2']) +
    bubble(400, 1200, 200, 130, ['l1', 'l2', 'l3']) +
    bubble(400, 2100, 170, 100, ['l1', 'l2']),
);

const sizes = {
  mangaFlat: await render('manga-flat', p1),
  complexBg: await render('complex-bg', p2),
  webtoonTall: await render('webtoon-tall', p3),
};

const golden = {
  version: 1,
  owned: true,
  pages: {
    'manga-flat': {
      size: { width: 1200, height: 1800 },
      bytes: sizes.mangaFlat,
      backgroundFlat: { color: '#c8c8c8' },
      bubbles: [
        // بذرة → حدود الفقاعة المستخرجة المتوقعة (تقليدياً عبر extractBubbleRegion)
        { seed: [320, 300], expectPolygon: [[130, 180], [510, 180], [510, 420], [130, 420]], flatFill: '#ffffff' },
        { seed: [850, 760], expectPolygon: [[640, 630], [1060, 630], [1060, 890], [640, 890]], flatFill: '#ffffff' },
      ],
      narrationBox: { seed: [100, 1530], flatFill: '#ffffff' },
      sfx: { at: [900, 1360] },
      wandOnBackground: { seed: [10, 10], tolerance: 12 },
    },
    'complex-bg': {
      size: { width: 1200, height: 1800 },
      bytes: sizes.complexBg,
      backgroundFlat: null,
      bubbles: [{ seed: [600, 900], expectPolygon: [[360, 750], [840, 750], [840, 1050], [360, 1050]], flatFill: '#ffffff' }],
    },
    'webtoon-tall': {
      size: { width: 800, height: 2400 },
      bytes: sizes.webtoonTall,
      backgroundFlat: { color: '#dcd2c2' },
      bubbles: [
        { seed: [400, 300], expectPolygon: [[220, 190], [580, 190], [580, 410], [220, 410]], flatFill: '#ffffff' },
        { seed: [400, 2100], expectPolygon: [[230, 2000], [570, 2000], [570, 2200], [230, 2200]], flatFill: '#ffffff' },
      ],
      tiling: { maxSide: 1800, overlap: 160, expectMinTiles: 2 },
    },
  },
};

writeFileSync(join(OUT, 'golden.json'), JSON.stringify(golden, null, 2));
console.log(`corpus generated at ${OUT}: 3 pages + golden.json`);
