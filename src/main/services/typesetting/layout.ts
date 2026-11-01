// TextLayoutEngine — اللف + المحاذاة + AutoFit (بحث ثنائي — نمط Koharu) + تنقيط SVG (PHASE 17)
import { ShapingService, type ShapedRun } from './shaping';
import { visualRuns, splitRuns } from './bidi';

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

  /** P23/PL3-095: القياس لكل run اتجاهي على حدة ثم الجمع — تشكيل النص المختلط في
   *  مخزن واحد الاتجاه كان يعطي أشكال غليفات خاطئة وعرضاً أعلى بـ ~7% فيفشد autofit.
   *  (layoutLine كان يشكّل كل run باتجاهه أصلاً — القياس وحده كان يتجاوز نموذج الـ runs) */
  private async measure(text: string, size: number, dir: 'rtl' | 'ltr' = 'rtl'): Promise<number> {
    let width = 0;
    for (const r of splitRuns(text, dir)) {
      width += (await this.shaper.shape(r.text, { sizePx: size, fontPath: this.fontPath, direction: r.dir })).width;
    }
    return width;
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
    // P23/PL3-094: رفع التقييد Math.max(0,…) — السطر الأعرض من الصندوق يجب أن يفيض
    // من طرفه «المنطقي» (يسار لسطر RTL مبدوء من اليمين) لا أن يُدفع كله يميناً
    let x = 0;
    if (style.direction === 'rtl') {
      x = style.align === 'start' ? box.w - lineWidth : style.align === 'center' ? (box.w - lineWidth) / 2 : 0;
    } else {
      x = style.align === 'start' ? 0 : style.align === 'center' ? (box.w - lineWidth) / 2 : box.w - lineWidth;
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
      let currentW = 0;
      let maxW = 0; // P23/PL3-094: أعرض سطر فعلي — كلمة لا تُكسر يجب كشف عرضها
      for (const w of text.split(/\s+/).filter(Boolean)) {
        const cand = current ? `${current} ${w}` : w;
        const cw = await this.measure(cand, size, style.direction);
        if (cw <= box.w || !current) {
          current = cand;
          currentW = cw;
        } else {
          out.push(current);
          maxW = Math.max(maxW, currentW);
          current = w;
          currentW = await this.measure(w, size, style.direction);
        }
      }
      if (current) {
        out.push(current);
        maxW = Math.max(maxW, currentW);
      }
      return { lines: out, maxW };
    };

    let size = style.fontSize;
    const firstAttempt = await trySize(size);
    let lines = firstAttempt.lines;
    const maxW = firstAttempt.maxW;
    // P23/PL3-094: fits كان أعمى عن العرض — كان يقبل حجماً كلماته أعرض من الصندوق
    // (fs33 في صندوق لا يتسع إلا لـ 8-10). الآن العرض الفعلي الأقصى شرط أيضاً.
    const fits = (ls: string[], mw: number, sz: number) => {
      const height = ls.length * sz * style.lineHeight;
      return height <= box.h && ls.length > 0 && mw <= box.w + 0.001;
    };
    if (style.autofit && !fits(lines, maxW, size)) {
      // بحث ثنائي [minFontSize .. fontSize]
      let lo = Math.max(4, Math.min(style.minFontSize, style.fontSize));
      let hi = style.fontSize;
      let best = lo;
      let bestLines: string[] | null = null;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        const attempt = await trySize(mid);
        if (fits(attempt.lines, attempt.maxW, mid)) {
          best = mid;
          bestLines = attempt.lines;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      size = best;
      const fallback = await trySize(best);
      lines = bestLines ?? fallback.lines;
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
  opts: { x0?: number; y0?: number; color?: string; scale?: number; clip?: { w: number; h: number } } = {},
): Promise<string> {
  const { x0 = 0, y0 = 0, color = '#111111' } = opts;
  const paths: string[] = [];
  // P23/PL3-094: الفائض كان يُرسم خارج حدود الصندوق في التصدير بلا قص —
  // عند وجود clip تُغلّف المسارات بـ clipPath (منطقة الصندوق: x0,y0,w,h)
  let clipId: string | null = null;
  if (opts.clip) {
    clipId = `zc${layoutToSvgClipCounter++}`;
    paths.push(
      `<clipPath id="${clipId}"><rect x="${x0}" y="${y0}" width="${opts.clip.w}" height="${opts.clip.h}"/></clipPath>`,
    );
  }
  for (const line of result.lines) {
    for (const g of line.glyphs) {
      const d = await shaper.glyphPath(undefined, g.gid, line.fontSize);
      if (!d) continue;
      const x = x0 + g.x;
      const y = y0 + g.y;
      paths.push(
        `<path d="${escapeXml(d)}" fill="${escapeXml(color)}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(1 -1)"${clipId ? ` clip-path="url(#${clipId})"` : ''}/>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg">${paths.join('')}</svg>`;
}

let layoutToSvgClipCounter = 0;

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
