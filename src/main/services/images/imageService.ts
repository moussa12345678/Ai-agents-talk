// ImageService — تركيب/تحويل/فحص عبر sharp + مولد صفحات اختبار (PHASE 14/21)
import sharp from 'sharp';

export interface ComposeLayer {
  buffer: Buffer | Uint8Array;
  left?: number;
  top?: number;
}

export async function decodeMeta(pathOrBuffer: string | Buffer): Promise<{ width: number; height: number; format: string }> {
  const meta = await sharp(pathOrBuffer).metadata();
  return { width: meta.width ?? 0, height: meta.height ?? 0, format: meta.format ?? 'unknown' };
}

export async function toPng(input: string | Buffer | Uint8Array): Promise<Buffer> {
  return sharp(Buffer.isBuffer(input) || input instanceof Uint8Array ? Buffer.from(input) : input).png().toBuffer();
}

export async function toJpg(input: string | Buffer | Uint8Array, quality = 92): Promise<Buffer> {
  return sharp(Buffer.isBuffer(input) || input instanceof Uint8Array ? Buffer.from(input) : input).jpeg({ quality }).toBuffer();
}

export async function resize(input: string | Buffer, width: number): Promise<Buffer> {
  return sharp(Buffer.isBuffer(input) ? input : input).resize({ width }).png().toBuffer();
}

export async function compose(base: string | Buffer, overlays: ComposeLayer[]): Promise<Buffer> {
  const img = sharp(Buffer.isBuffer(base) ? base : base);
  if (overlays.length === 0) return img.png().toBuffer();
  const compositeDefs = [];
  for (const o of overlays) {
    compositeDefs.push({ input: Buffer.from(o.buffer), left: o.left ?? 0, top: o.top ?? 0 });
  }
  return img.composite(compositeDefs).png().toBuffer();
}

/** فحص "غير فارغة": متوسط وانحراف البكسلات يدلان على محتوى حقيقي */
export async function assertNonBlank(buffer: Buffer | Uint8Array): Promise<{ nonBlank: boolean; channels: number[] }> {
  const stats = await sharp(Buffer.from(buffer)).stats();
  const chans = stats.channels.map((c) => c.stdev);
  const nonBlank = chans.some((s) => s > 1.5);
  return { nonBlank, channels: chans };
}

/** مولد صفحة مانغا اختبارية: خلفية بيضاء + إطارات لوحات + فقاعة حوار بيضاء بحدود */
export async function generateSamplePage(
  width: number,
  height: number,
  seed: number,
): Promise<Buffer> {
  const panels = [
    { x: 20, y: 20, w: width - 40, h: (height - 60) / 2 },
    { x: 20, y: (height - 60) / 2 + 40, w: (width - 60) / 2, h: (height - 60) / 2 },
    { x: (width - 60) / 2 + 40, y: (height - 60) / 2 + 40, w: (width - 60) / 2, h: (height - 60) / 2 },
  ];
  const bubble = { cx: width * 0.7, cy: height * 0.25, rx: width * 0.16, ry: height * 0.07 };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#ffffff"/>
    ${panels
      .map((p) => `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="#f2f2f2" stroke="#222222" stroke-width="3"/>`)
      .join('')}
    <ellipse cx="${bubble.cx}" cy="${bubble.cy}" rx="${bubble.rx}" ry="${bubble.ry}" fill="#ffffff" stroke="#111111" stroke-width="3"/>
    <text x="${bubble.cx - 60}" y="${bubble.cy + 8}" font-size="28" fill="#333">SEED ${seed}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
