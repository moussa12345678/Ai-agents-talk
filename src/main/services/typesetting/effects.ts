// TextEffectsEngine — LAYER 2 · PHASE 15
// تأثيرات على glyphs مُشكَّلة فعلاً (المواصفة السلوكية المستقلة في docs/layer-2/research/BT_EDITOR_RE.md §6):
// outline/shadow/glow/gradient/hollow + دوران/تحجيم — تُبنى فوق مسارات HarfBuzz الراسخة.
// التنفيذ: طبقات SVG مركّبة (paint-order للحدود + فلاتر feGaussianBlur للظلال/التوهج)
// ثم تنقيط عبر sharp — لا محرك نص ثانٍ ولا تكرار للتنضيد الموجود.
import type { ShapingService } from './shaping';
import type { TextLayoutResult } from './layout';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';

export interface EffectRenderOptions {
  x0?: number;
  y0?: number;
  width: number;
  height: number;
  /** مركز الدوران */
  rotateAround?: { x: number; y: number };
}

interface GlyphPlacement {
  d: string;
  x: number;
  y: number;
}

function esc(s: string): string {
  return s.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"');
}

function normalizeAngle(deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

function gradientCoords(angleDeg: number, w: number, h: number): { x1: string; y1: string; x2: string; y2: string } {
  // نقطتا نهاية على محيط صندوق التدرج باتجاه الزاوية (نمط CSS linear-gradient)
  const dir = normalizeAngle(angleDeg);
  const half = Math.min(w, h) / 2;
  const cx = w / 2;
  const cy = h / 2;
  const x1 = (cx - dir.x * half).toFixed(2);
  const y1 = (cy - dir.y * half).toFixed(2);
  const x2 = (cx + dir.x * half).toFixed(2);
  const y2 = (cy + dir.y * half).toFixed(2);
  return { x1, y1, x2, y2 };
}

/**
 * يجمع مسارات غليفات كل الأسطر مرة واحدة (تُرجَع بوحدات بكسل عند حجم السطر).
 * مواصفة السلوك: المسار وحده أساس كل الطبقات (لا عنصر <text> إطلاقاً —
 * لضمان اتحاد التشكيل العربي بين طبقات التأثير والنص النهائي).
 */
async function collectGlyphPlacements(
  shaper: ShapingService,
  result: TextLayoutResult,
  x0: number,
  y0: number,
): Promise<GlyphPlacement[]> {
  const out: GlyphPlacement[] = [];
  for (const line of result.lines) {
    for (const g of line.glyphs) {
      const d = await shaper.glyphPath(undefined, g.gid, line.fontSize);
      if (!d) continue;
      out.push({ d, x: x0 + g.x, y: y0 + g.y });
    }
  }
  return out;
}

function glyphPath(p: GlyphPlacement): string {
  return `<path d="${esc(p.d)}" transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(1 -1)"/>`;
}

/**
 * يبني SVG كامل التأثيرات لكتلة نص واحدة.
 * ترتيب الرسم (من الخلف للأمام):
 *   1) shadow (نسخة مموّهة مزاحة)
 *   2) glow (نسخة مموّهة خلف النص)
 *   3) outline (حدّ بخاصية paint-order="stroke fill")
 *   4) hollow (تفريغ: حدّ فقط بلا تعبئة)
 *   5) fill (متدرج) — عند غياب hollow/outline
 * ثم دوران/تحجيم الكتلة كاملة حول المركز المحدد.
 */
export async function renderEffectsSvg(
  shaper: ShapingService,
  layout: TextLayoutResult,
  stack: TextEffectStack,
  opts: EffectRenderOptions,
  fillColor = '#111111',
): Promise<string> {
  const x0 = opts.x0 ?? 0;
  const y0 = opts.y0 ?? 0;
  const glyphs = await collectGlyphPlacements(shaper, layout, x0, y0);
  if (glyphs.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}"></svg>`;
  }

  const defs: string[] = [];
  const layers: string[] = [];
  const byKind = new Map<TextEffect['kind'], TextEffect>();
  for (const e of stack.effects) byKind.set(e.kind, e);

  const shadow = byKind.get('shadow');
  if (shadow && shadow.kind === 'shadow') {
    defs.push(
      `<filter id="zshadow" x="-50%" y="-50%" width="200%" height="200%">` +
        `<feGaussianBlur in="SourceGraphic" stdDeviation="${Math.max(0.1, shadow.blurPx / 2)}"/></filter>`,
    );
    layers.push(
      `<g fill="${esc(shadow.color)}" filter="url(#zshadow)" opacity="0.85" transform="translate(${shadow.offsetX} ${shadow.offsetY})">` +
        glyphs.map(glyphPath).join('') +
        `</g>`,
    );
  }

  const glow = byKind.get('glow');
  if (glow && glow.kind === 'glow' && glow.blurPx > 0) {
    defs.push(
      `<filter id="zglow" x="-50%" y="-50%" width="200%" height="200%">` +
        `<feGaussianBlur in="SourceGraphic" stdDeviation="${glow.blurPx / 2}" result="b"/>` +
        `<feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>` +
        `</filter>`,
    );
    layers.push(`<g fill="${esc(glow.color)}" filter="url(#zglow)">${glyphs.map(glyphPath).join('')}</g>`);
  }

  const outline = byKind.get('outline');
  if (outline && outline.kind === 'outline' && outline.widthPx > 0) {
    layers.push(
      `<g fill="${esc(fillColor)}" stroke="${esc(outline.color)}" stroke-width="${outline.widthPx}" ` +
        `stroke-linejoin="round" paint-order="stroke fill">` +
        glyphs.map(glyphPath).join('') +
        `</g>`,
    );
  }

  const hollow = byKind.get('hollow');
  if (hollow && hollow.kind === 'hollow' && hollow.widthPx > 0) {
    layers.push(
      `<g fill="none" stroke="${esc(hollow.color)}" stroke-width="${hollow.widthPx}" stroke-linejoin="round">` +
        glyphs.map(glyphPath).join('') +
        `</g>`,
    );
  }

  const gradient = byKind.get('gradient');
  if (!hollow && gradient && gradient.kind === 'gradient') {
    const c = gradientCoords(gradient.angleDeg, opts.width, opts.height);
    defs.push(
      `<linearGradient id="zgrad" x1="${c.x1}" y1="${c.y1}" x2="${c.x2}" y2="${c.y2}">` +
        `<stop offset="0" stop-color="${esc(gradient.from)}"/><stop offset="1" stop-color="${esc(gradient.to)}"/>` +
        `</linearGradient>`,
    );
    layers.push(`<g fill="url(#zgrad)">${glyphs.map(glyphPath).join('')}</g>`);
  } else if (!outline && !hollow && (shadow || glow)) {
    // لا تأثير أمامي: نرسم التعبئة الصلبة كي يعمل الظل/التوهج وحده
    layers.push(`<g fill="${esc(fillColor)}">${glyphs.map(glyphPath).join('')}</g>`);
  }

  const rotate = stack.rotationDeg ?? 0;
  const scale = stack.scale && stack.scale > 0 ? stack.scale : 1;
  const cx = opts.rotateAround?.x ?? opts.width / 2;
  const cy = opts.rotateAround?.y ?? opts.height / 2;
  const groupTransform =
    rotate !== 0 || scale !== 1
      ? ` transform="rotate(${(-rotate).toFixed(3)} ${cx.toFixed(2)} ${cy.toFixed(2)}) translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})"`
      : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}">` +
    (defs.length ? `<defs>${defs.join('')}</defs>` : '') +
    `<g${groupTransform}>${layers.join('')}</g>` +
    `</svg>`
  );
}

/** ينقّط طبقة تأثيرات (SVG → PNG) بأبعاد محددة */
export async function rasterizeEffects(svg: string, width: number, height: number): Promise<Uint8Array> {
  const sharpMod = await import('sharp');
  const sharp = sharpMod.default;
  const buf = Buffer.from(svg, 'utf8');
  const out = await sharp(buf, { density: 96 }).resize(width, height, { fit: 'fill' }).png().toBuffer();
  return new Uint8Array(out);
}

/**
 * يركّب طبقة تأثيرات شفافة فوق صورة أساس — non-destructive (الأصل لا يُعدّل).
 */
export async function compositeEffects(
  basePng: Uint8Array,
  effectsPng: Uint8Array,
  box: { x: number; y: number },
): Promise<Uint8Array> {
  const sharpMod = await import('sharp');
  const sharp = sharpMod.default;
  const out = await sharp(Buffer.from(basePng))
    .composite([{ input: Buffer.from(effectsPng), left: Math.max(0, Math.round(box.x)), top: Math.max(0, Math.round(box.y)) }])
    .png()
    .toBuffer();
  return new Uint8Array(out);
}

/** تحقق بنيوي: كومة صالحة (لا نوع مكرر، قيم موجبة) */
export function validateEffectStack(stack: TextEffectStack): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const e of stack.effects) {
    if (seen.has(e.kind)) errors.push(`duplicate effect kind: ${e.kind}`);
    seen.add(e.kind);
    if (e.kind === 'outline' && e.widthPx <= 0) errors.push('outline width must be > 0');
    if (e.kind === 'hollow' && e.widthPx <= 0) errors.push('hollow width must be > 0');
    if (e.kind === 'shadow' && e.blurPx < 0) errors.push('shadow blur must be >= 0');
    if (e.kind === 'glow' && e.blurPx <= 0) errors.push('glow blur must be > 0');
  }
  if (!stack.scale || stack.scale <= 0) errors.push('scale must be > 0');
  return { ok: errors.length === 0, errors };
}
