// Verification script: harfbuzzjs shaping (Arabic joining forms) + scale calibration + ag-psd round-trip.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const FONT = 'resources/fonts/NotoNaskhArabic-VF.ttf';

// ---- 1) harfbuzzjs shaping ----
const hb = await import('harfbuzzjs');
console.log('hb versionString:', hb.versionString);

const fontData = readFileSync(FONT);
const blob = new hb.Blob(new Uint8Array(fontData));
const face = new hb.Face(blob);
const font = new hb.Font(face);
console.log('upem:', face.unitsPerEm);

function shape(text, sizePx) {
  font.setScale(sizePx, sizePx);
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(font, buf);
  return {
    infos: buf.getGlyphInfos(),
    pos: buf.getGlyphPositions(),
    direction: buf.direction,
    script: buf.script,
  };
}

// isolated single letters -> their glyph ids (baseline for "isolated forms")
const isolatedSeen = shape('س', 100).infos[0].codepoint;
const isolatedMeem = shape('م', 100).infos[0].codepoint;

// "سلام" = س ل ا م (salam): expect joined forms
const salam = shape('سلام', 100);
console.log('salam glyphs:', salam.infos.map((g) => g.codepoint).join(','), 'direction:', salam.direction, 'script:', salam.script);
console.log('salam advances (x):', salam.pos.map((p) => p.xAdvance).join(','));

const seenInSalam = salam.infos[0].codepoint; // first char س should be in INITIAL form (joined to ل)
const meemInSalam = salam.infos[salam.infos.length - 1].codepoint; // م after alef = isolated form
console.log({ isolatedSeen, seenInSalam, isolatedMeem, meemInSalam });
console.log(
  'JOINING FORMS PROOF:',
  seenInSalam !== isolatedSeen && seenInSalam !== 0 ? '✅ س takes a JOINED (initial) form' : '❌',
  meemInSalam === isolatedMeem ? '✅ م after ا stays isolated (alef non-joining forward)' : '⚠️ م form differs',
);

// scale calibration: total advance of سلام at 100px
const total = salam.pos.reduce((s, p) => s + p.xAdvance, 0);
console.log('total xAdvance @100px:', total, '=> pixels-per-advance unit ≈', (total / 100).toFixed(2), 'em-units/char avg');

// mixed text
const mixed = shape('قال hello 123', 100);
console.log('mixed direction:', mixed.direction, 'glyph count:', mixed.infos.length);

// ---- 2) ag-psd round trip with imageData layers (no canvas needed) ----
const psd = await import('ag-psd');
console.log('ag-psd writePsd:', typeof psd.writePsdBuffer, 'readPsd:', typeof psd.readPsdBuffer);

function makeRGBA(w, h, val) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = val;
    data[i + 1] = 255 - val;
    data[i + 2] = 128;
    data[i + 3] = 255;
  }
  return { width: w, height: h, data };
}

const doc = {
  width: 64,
  height: 64,
  children: [
    { name: 'background', imageData: makeRGBA(64, 64, 40) },
    { name: 'clean', imageData: makeRGBA(64, 64, 90) },
    { name: 'arabic-text', imageData: makeRGBA(64, 64, 200) },
  ],
};
const buf2 = psd.writePsdBuffer(doc);
mkdirSync('tests/tmp', { recursive: true });
writeFileSync('tests/tmp/roundtrip.psd', buf2);
const back = psd.readPsdBuffer(buf2, { useImageData: true });
console.log(
  'PSD round-trip:',
  back.width === 64 && back.height === 64 ? '✅ size' : '❌ size',
  JSON.stringify((back.children || []).map((c) => c.name)),
  'layer imageDatas:',
  (back.children || []).filter((c) => c.imageData).length,
);

// ---- 3) pdf-lib ----
const { PDFDocument, rgb } = await import('pdf-lib');
const pdf = await PDFDocument.create();
const page = pdf.addPage([200, 300]);
page.drawText('Zenith PDF probe', { x: 20, y: 260, size: 12, color: rgb(0, 0, 0) });
const pdfBytes = await pdf.save();
writeFileSync('tests/tmp/probe.pdf', pdfBytes);
console.log('pdf-lib OK:', pdfBytes.length, 'bytes');
