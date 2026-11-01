// TextLayoutEngine — اللف + المحاذاة + AutoFit (بحث ثنائي — نمط Koharu) + تنقيط SVG (PHASE 17)
import { ShapingService, type ShapedRun } from './shaping';
import { visualRuns } from './bidi';

export interface LayoutBox {
  w: number;
  h: number;
}

export interface LayoutStyle {
  fontSize: number;
  minFontSize: number;
  lineHeight: number; // معامل (مثال 1.6)
  align: 'start' | 'center' | 'end';
  direction: 'rtl' | 'ltr';
  autofit: boolean;
}

export interface PositionedGlyph {
  x: number; // يسار الصندوق
  y: number; // خط الأساس
  gid: number;
  cluster: number;
  advance: number;
}

export interface LineLayout {
  glyphs: PositionedGlyph[];
  segments: { text: string; x: number; width: number; dir: 'rtl' | 'ltr' }[];
  width: number;
  baselineY: number;
  fontSize: number;
}

export interface TextLayoutResult {
  lines: LineLayout[];
  fontSize: number;
  overflow: boolean;
  heightPx: number;
}

export class TextLayoutEngine {
  constructor(
    private shaper: ShapingService,
    private fontPath: string,
  ) {}

  private async measure(text: string, size: number): Promise<number> {
    const run = await this.shaper.shape(text, { sizePx: size, fontPath: this.fontPath });
    return run.width;
  }

  /** تخطيط سطر واحد: runs بصرية ← تشكيل ← مواضع L→R + محاذاة داخل الصندوق */
  private async layoutLine(
    line: string,
    box: LayoutBox,
    style: LayoutStyle,
    size: number,
    baselineY: number,
  ): Promise<LineLayout> {
    const vRuns = visualRuns(line, style.direction);
    const shaped: { run: ShapedRun; startText: string }[] = [];
    for (const r of vRuns) {
      shaped.push({ run: await this.shaper.shape(r.text, { sizePx: size, fontPath: this.fontPath, direction: r.dir }), startText: r.text });
    }
    const lineWidth = shaped.reduce((s, x) => s + x.run.width, 0);
    // المحاذاة المنطقية: start = يمين للـ RTL / يسار للـ LTR
    let x = 0;
    if (style.direction === 'rtl') {
      x = style.align === 'start' ? Math.max(0, box.w - lineWidth) : style.align === 'center' ? Math.max(0, (box.w - lineWidth) / 2) : 0;
    } else {
      x = style.align === 'start' ? 0 : style.align === 'center' ? Math.max(0, (box.w - lineWidth) / 2) : Math.max(0, box.w - lineWidth);
    }
    const glyphs: PositionedGlyph[] = [];
    const segments: LineLayout['segments'] = [];
    for (const { run } of shaped) {
      segments.push({ text: run.text, x, width: run.width, dir: run.direction });
      let gx = x;
      for (const g of run.glyphs) {
        glyphs.push({ x: gx + g.xOffset, y: baselineY, gid: g.gid, cluster: g.cluster, advance: g.xAdvance });
        gx += g.xAdvance;
      }
      x += run.width;
    }
    return { glyphs, segments, width: lineWidth, baselineY, fontSize: size };
  }

  /** التخطيط الكامل مع AutoFit ثنائي البحث (أكبر حجم يلائم الصندوق) */
  async layout(text: string, box: LayoutBox, style: LayoutStyle): Promise<TextLayoutResult> {
    const trySize = async (size: number) => {
      // لف فعلي بالقياس الحقيقي (لف منطقي على المسافات — UAX#14 للعربية)
      const out: string[] = [];
      let current = '';
      for (const w of text.split(/\s+/).filter(Boolean)) {
        const cand = current ? `${current} ${w}` : w;
        if ((await this.measure(cand, size)) <= box.w || !current) current = cand;
        else {
          out.push(current);
          current = w;
        }
      }
      if (current) out.push(current);
      return out;
    };

    let size = style.fontSize;
    let lines = await trySize(size);
    const fits = (ls: string[], sz: number) => {
      const height = ls.length * sz * style.lineHeight;
      return height <= box.h && ls.length > 0;
    };
    if (style.autofit && !fits(lines, size)) {
      // بحث ثنائي [minFontSize .. fontSize]
      let lo = Math.max(4, Math.min(style.minFontSize, style.fontSize));
      let hi = style.fontSize;
      let best = lo;
      let bestLines: string[] | null = null;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        const ls = await trySize(mid);
        if (fits(ls, mid)) {
          best = mid;
          bestLines = ls;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      size = best;
      lines = bestLines ?? (await trySize(best));
    }
    const lineH = size * style.lineHeight;
    const laid: LineLayout[] = [];
    for (let i = 0; i < lines.length; i++) {
      laid.push(await this.layoutLine(lines[i]!, box, style, size, (i + 0.8) * lineH));
    }
    const heightPx = lines.length * lineH;
    return { lines: laid, fontSize: size, overflow: heightPx > box.h || laid.some((l) => l.width > box.w), heightPx };
  }
}

/** تنقيط النص المتشكل إلى SVG (مسارات غليفات حقيقية) — للأدلة البصرية والتصدير
 *  المسارات تعود بوحدات بكسل عند line.fontSize (glyphToPath يلتزم setScale) →
 *  التحويل: إزاحة فقط + قلب محور Y (وحدات الخط لأعلى).
 */
export async function layoutToSvg(
  shaper: ShapingService,
  result: TextLayoutResult,
  opts: { x0?: number; y0?: number; color?: string; scale?: number } = {},
): Promise<string> {
  const { x0 = 0, y0 = 0, color = '#111111' } = opts;
  const paths: string[] = [];
  for (const line of result.lines) {
    for (const g of line.glyphs) {
      const d = await shaper.glyphPath(undefined, g.gid, line.fontSize);
      if (!d) continue;
      const x = x0 + g.x;
      const y = y0 + g.y;
      paths.push(
        `<path d="${escapeXml(d)}" fill="${escapeXml(color)}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(1 -1)"/>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg">${paths.join('')}</svg>`;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
