// توليد الأدلة البصرية بالتحليل البكسلي — للأرشفة في docs/reports/evidence (PHASE 21/22)
// يعمل عبر: npx vite-node scripts/visual-evidence.mjs
import { ShapingService } from '../src/main/services/typesetting/shaping.ts';
import { TextLayoutEngine, layoutToSvg } from '../src/main/services/typesetting/layout.ts';
import { ExportService } from '../src/main/services/export/exportService.ts';
import { generateSamplePage } from '../src/main/services/images/imageService.ts';
import sharp from 'sharp';
import { mkdirSync, writeFileSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const FONTS = 'resources/fonts';
const OUT = 'docs/reports/evidence';
mkdirSync(OUT, { recursive: true });

const report = [];

// ---------- 1) دليل التشكيل: أشكال متصلة + ترتيب RTL ----------
const shaper = await ShapingService.create(`${FONTS}/NotoNaskhArabic-VF.ttf`);
const isolatedSeen = (await shaper.shape('س', { sizePx: 100 })).glyphs[0]?.gid ?? 0;
const salam = await shaper.shape('سلام', { sizePx: 100 });
const seenJoined = salam.glyphs.find((g) => g.cluster === 0)?.gid ?? 0;
let x = 0;
const posByCluster = new Map();
for (const g of salam.glyphs) {
  posByCluster.set(g.cluster, x);
  x += g.xAdvance;
}
const rtlPixelProof = (posByCluster.get(0) ?? 0) > (posByCluster.get(3) ?? 0);
report.push({
  evidence: 'arabic-shaping',
  joinedFormGidDiffers: seenJoined !== isolatedSeen,
  seenIsolatedGid: isolatedSeen,
  seenJoinedGid: seenJoined,
  rtlVisualOrder: rtlPixelProof,
  xOfSeen: posByCluster.get(0),
  xOfMeem: posByCluster.get(3),
});
// ---------- 2) دليل التنضيد + التنقيط: نص عربي كامل داخل صندوق ----------
const engine = new TextLayoutEngine(shaper, `${FONTS}/NotoNaskhArabic-VF.ttf`);
const layout = await engine.layout('مرحباً بالعالم من استوديو زينيث للمانغا العربية', { w: 360, h: 150 }, {
  fontSize: 30, minFontSize: 12, lineHeight: 1.7, align: 'center', direction: 'rtl', autofit: true,
});
const svg = await layoutToSvg(shaper, layout, { x0: 15, y0: 15, color: '#000000' });
const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="180"><rect width="100%" height="100%" fill="#ffffff"/>${svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
const layoutPng = await sharp(Buffer.from(fullSvg)).png().toBuffer();
writeFileSync(`${OUT}/arabic-layout-proof.png`, layoutPng);
const layoutStats = await sharp(layoutPng).stats();
const { data, info } = await sharp(layoutPng).raw().toBuffer({ resolveWithObject: true });
let inkPixels = 0;
let minX = info.width, maxX = 0;
for (let i = 0; i < data.length; i += info.channels) {
  if ((data[i] ?? 255) < 128) {
    inkPixels++;
    const px = (i / info.channels) % info.width;
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
  }
}
report.push({
  evidence: 'arabic-layout-raster',
  fontSize: layout.fontSize,
  lines: layout.lines.length,
  overflow: layout.overflow,
  inkPixels,
  inkSpanPx: maxX - minX,
  inkRatio: +(inkPixels / (info.width * info.height)).toFixed(4),
  stdev: Number((layoutStats.channels[0]?.stdev ?? 0).toFixed(1)),
});

// ---------- 3) دليل التركيب: صفحة + طبقة نص عربي (كما في التصدير) ----------
const exporter = new ExportService(shaper, FONTS);
const original = await generateSamplePage(420, 620, 7);
const spec = {
  pageId: 'evidence', order: 0, originalBuffer: original, cleanBuffer: null, repairBuffers: [],
  textLayers: [{
    name: 'dialogue', text: 'قال البطل: سأقاتل من أجل العدالة!',
    box: { x: 30, y: 30, w: 340, h: 130 },
    style: { fontFamily: 'Noto Naskh Arabic', fontSize: 26, minFontSize: 12, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: true, color: '#111111' },
  }],
};
const composed = await exporter.composite(spec);
writeFileSync(`${OUT}/page-with-arabic-text.png`, composed);
const compStats = await sharp(composed).stats();
// حبر داخل مربع النص نفسه (يجب أن يكون غير أبيض بالكامل)
const region = await sharp(composed).extract({ left: 30, top: 30, width: 340, height: 130 }).raw().toBuffer({ resolveWithObject: true });
let darkInBox = 0;
for (let i = 0; i < region.data.length; i += region.info.channels) if ((region.data[i] ?? 255) < 100) darkInBox++;
report.push({
  evidence: 'composite-page-text',
  darkPixelsInTextBox: darkInBox,
  stdev: Number((compStats.channels[0]?.stdev ?? 0).toFixed(1)),
});

// ---------- 4) دليل PDF: ملف حقيقي يُرستر ----------
const pdfOut = join('tests', 'tmp', 'evidence-pdf');
await exporter.exportPages([spec, { ...spec, order: 1, originalBuffer: await generateSamplePage(420, 620, 8) }], 'pdf', pdfOut);
const pdfBytes = readFileSyncBytes(`${pdfOut}/chapter.pdf`);
const { PDFDocument } = await import('pdf-lib');
const doc = await PDFDocument.load(pdfBytes);
report.push({ evidence: 'pdf', pages: doc.getPageCount(), bytes: pdfBytes.length });
copyFileSync(`${pdfOut}/chapter.pdf`, `${OUT}/exported-chapter.pdf`);

function readFileSyncBytes(p) {
  // eslint-disable-next-line
  const { readFileSync: rf } = require('node:fs');
  return rf(p);
}

// ---------- 5) دليل PSD طبقات ----------
const psdOut = join('tests', 'tmp', 'evidence-psd');
await exporter.exportPages([spec], 'psd', psdOut);
const { readPsdLayers } = await import('../src/main/services/export/exportService.ts');
const psdLayers = readPsdLayers(readFileSyncBytes(`${psdOut}/0001.psd`));
report.push({ evidence: 'psd-layers', names: psdLayers.names, width: psdLayers.width, height: psdLayers.height });
copyFileSync(`${psdOut}/0001.psd`, `${OUT}/exported-layers.psd`);

writeFileSync(`${OUT}/evidence.json`, JSON.stringify(report, null, 2));
console.log('=== VISUAL EVIDENCE REPORT ===');
console.log(JSON.stringify(report, null, 2));

// تنظيف مجلدات الاختبار المؤقتة القديمة (نبقي دليلاً واحداً لكل صيغة)
for (const d of readdirSync('tests/tmp')) {
  if (/^export-(png|jpg|pdf|cbz|zip|psd)-\d+$/.test(d)) {
    try { rmSync(join('tests/tmp', d), { recursive: true }); } catch { /* ignore */ }
  }
}
