// TextLayoutEngine — اللف + المحاذاة + AutoFit (بحث ثنائي — نمط Koharu) + تنقيط SVG (PHASE 17)
//
// STAGE 04 · PHASE 05 (النموذج الموحد — ADR-0008):
//  · النمط: TypesetStyle (Partial في الدخول يُدمج بالافتراضيات — صفوف قواعد البيانات القديمة
//    والاستدعاءات الجزئية تعمل بلا مفاجآت، والقيم الموجودة الفاسدة تُرفض لا تُصالح صامتة).
//  · الناتج: LayoutOutcome مصنَّف — ok / empty / invalid. المدخل الفارغ لا يمر عبر autofit
//    فيُصغَّر ويُحفظ (NEW-03-02)، والهندسة NaN/المعدومة تُرفض بصوت عالٍ (NEW-03-01/03).
//  · العناقيد: absCluster = BidiRun.start المطلق + عنقود الغليف — خريطة نص↔غليف كاملة
//    للمؤشر/الاختبار (S4-005).
//  · yOffset: يُحترم الآن (y = baselineY − yOffset) — إغلاق مبكر لـ S4-002 كان يُسقط
//    إزاحة العلامات فتضيع 40% من الغليفات المُشكَّلة (الشدّة/الفتحة ونقاط الحروف).
//  · اللف: على مقتطفات أصلية (بلا إعادة بناء بفراغات مفردة) مع إزاحات UTF-16 مطلقة،
//    والأسطر الجديدة تفاصل فقرات (بداية إغلاق S4-011 — الانهيار متعدد الفقرات).
//  · التطبيع: NFC على الحدود والأصل محفوظ (FR-T4-002)؛ cacheKey حتمي (NFR-T4-001).
import { ShapingService, type ShapeFeatureSpec } from './shaping';
import { visualRuns, splitRuns } from './bidi';
import {
  DEFAULT_TYPESET_STYLE,
  buildCacheKey,
  firstBaselineOffset,
  normalizeTextSource,
  type LayoutBox,
  type TypesetStyle,
  type LineLayout,
  type PositionedGlyph,
  type TextLayoutResult,
  type LayoutOutcome,
  type ShapedRun,
} from '@shared/typesetting/model';
import { validateTextBox, validateStyleFields, classifyText, type ValidationIssue } from '@shared/domain/validation';

// إعادة تصدير الأنواع من النموذج الموحد — توافق مواقع الاستيراد القديمة
export type {
  LayoutBox,
  TypesetStyle,
  LineLayout,
  PositionedGlyph,
  TextLayoutResult,
  LayoutOutcome,
} from '@shared/typesetting/model';
export { unwrapOk, ENGINE_VERSION, buildCacheKey } from '@shared/typesetting/model';

interface WrapLine {
  /** نص السطر — مقتطع من المنطقي كما هو */
  text: string;
  /** بدايته — إزاحة UTF-16 مطلقة في النص المنطقي */
  offset: number;
}

export class TextLayoutEngine {
  constructor(
    private shaper: ShapingService,
    private fontPath: string,
  ) {}

  /** P23/PL3-095: القياس لكل run اتجاهي على حدة ثم الجمع — تشكيل النص المختلط في
   *  مخزن واحد الاتجاه كان يعطي أشكال غليفات خاطئة وعرضاً أعلى بـ ~7% فيفشد autofit.
   *  (layoutLine كان يشكّل كل run باتجاهه أصلاً — القياس وحده كان يتجاوز نموذج الـ runs) */
  private async measure(
    text: string,
    size: number,
    dir: 'rtl' | 'ltr' = 'rtl',
    features?: ShapeFeatureSpec,
  ): Promise<number> {
    let width = 0;
    for (const r of splitRuns(text, dir)) {
      width += (
        await this.shaper.shape(r.text, { sizePx: size, fontPath: this.fontPath, direction: r.dir, features })
      ).width;
    }
    return width;
  }

  /** تخطيط سطر واحد: runs بصرية ← تشكيل ← مواضع L→R + محاذاة داخل الصندوق.
   *  lineOffset: إزاحة السطر المطلقة — تجعل كل absCluster فهرساً مطلقاً في النص المنطقي. */
  private async layoutLine(
    line: string,
    lineOffset: number,
    box: LayoutBox,
    style: TypesetStyle,
    size: number,
    baselineY: number,
  ): Promise<LineLayout> {
    const vRuns = visualRuns(line, style.direction, lineOffset);
    const shaped: { run: ShapedRun; runStart: number }[] = [];
    for (const r of vRuns) {
      shaped.push({
        run: await this.shaper.shape(r.text, {
          sizePx: size,
          fontPath: this.fontPath,
          direction: r.dir,
          features: style.features,
        }),
        runStart: r.start,
      });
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
    for (const { run, runStart } of shaped) {
      segments.push({ text: run.text, x, width: run.width, dir: run.direction });
      let gx = x;
      for (const g of run.glyphs) {
        // S4-002 (إغلاق مبكر — كان من نصيب PHASE 08): yOffset يُحترم —
        // الإزاحة الرأسية للعلامة (فوق خط الأساس في فضاء الخط) تنزل من baselineY.
        glyphs.push({
          x: gx + g.xOffset,
          y: baselineY - g.yOffset,
          gid: g.gid,
          absCluster: runStart + g.cluster,
          advance: g.xAdvance,
        });
        gx += g.xAdvance;
      }
      x += run.width;
    }
    return { glyphs, segments, width: lineWidth, baselineY, fontSize: size, text: line, logicalStart: lineOffset };
  }

  /** اللف بكلمات أصلية مع إزاحات مطلقة — الفقرات تفصلها '\n' (بداية إغلاق S4-011) */
  private async tryWrap(
    text: string,
    maxWidth: number,
    dir: 'rtl' | 'ltr',
    size: number,
    features?: ShapeFeatureSpec,
  ): Promise<{ lines: WrapLine[]; maxW: number }> {
    const lines: WrapLine[] = [];
    let maxW = 0;
    let paraOffset = 0;
    for (const para of text.split('\n')) {
      // رموز الكلمات بمواضعها UTF-16 الأصلية — السطر مقتطع من الأصل فلا انحراف قياس
      const tokens = [...para.matchAll(/\S+/g)].map((m) => ({ w: m[0]!, s: m.index! }));
      if (tokens.length === 0) {
        lines.push({ text: '', offset: paraOffset });
      } else {
        let i = 0;
        while (i < tokens.length) {
          let j = i;
          while (j + 1 < tokens.length) {
            const cand = para.substring(tokens[i]!.s, tokens[j + 1]!.s + tokens[j + 1]!.w.length);
            if ((await this.measure(cand, size, dir, features)) <= maxWidth) j++;
            else break;
          }
          const slice = para.substring(tokens[i]!.s, tokens[j]!.s + tokens[j]!.w.length);
          const w = await this.measure(slice, size, dir, features);
          lines.push({ text: slice, offset: paraOffset + tokens[i]!.s });
          maxW = Math.max(maxW, w);
          i = j + 1;
        }
      }
      paraOffset += para.length + 1; // +1 للمحرف '\n' المستهلك في التقسيم
    }
    return { lines, maxW };
  }

  /**
   * التخطيط الكامل مع AutoFit ثنائي البحث (أكبر حجم يلائم الصندوق).
   * الناتج LayoutOutcome: المدخل غير الصالح/الفارغ لا يعود «نجاحاً» صامتاً أبداً.
   */
  async layout(text: string, box: LayoutBox, style: Partial<TypesetStyle> = {}): Promise<LayoutOutcome> {
    // P05-A10 ملاحظة 2: نص غير نصي (null/رقم عبر IPC فوضوي) → رفض مصنَّف لا TypeError بلا تصنيف
    if (typeof text !== 'string') {
      return { kind: 'invalid', issues: [{ code: 'TEXT_NOT_STRING', field: 'text' }] };
    }
    // 1) دمج الافتراضيات ثم التحقق الموحد (NEW-03-01/03) — الغائب يأخذ الافتراضي،
    //    والحاضر الفاسد (NaN/صفر/سالب) يُرفض بكود مصنَّف لا «نجاحاً» منحرفاً.
    const st: TypesetStyle = { ...DEFAULT_TYPESET_STYLE, ...style };
    const issues: ValidationIssue[] = [...validateTextBox(box), ...validateStyleFields(st)];
    if (issues.length > 0) return { kind: 'invalid', issues };

    // 2) الأصل محفوظ؛ المنطقي = تعقيم حدود + NFC (FR-T4-002 — بداية إغلاق S4-012)
    const src = normalizeTextSource(text);
    const cls = classifyText(src.logical);
    if (cls.cls === 'empty') {
      // NEW-03-02: نص فارغ/فراغات فقط → ناتج معلن، حجم الخط كما هو (لا autofit، لا حفظ تصغير)
      return { kind: 'empty', fontSize: st.fontSize };
    }
    if (cls.cls === 'invalid') return { kind: 'invalid', issues: cls.issues };

    // PHASE 09: الميزات تُخيط عبر اللف/القياس أيضاً — قياس autofit يجب أن يرى
    // نفس هندسة الميزات التي سيرسمها layoutLine وإلا انحرف البحث الثنائي.
    const trySize = async (size: number) => this.tryWrap(src.logical, box.w, st.direction, size, st.features);

    let size = st.fontSize;
    const firstAttempt = await trySize(size);
    let lines = firstAttempt.lines;
    const maxW = firstAttempt.maxW;
    // P23/PL3-094: fits كان أعمى عن العرض — كان يقبل حجماً كلماته أعرض من الصندوق
    // (fs33 في صندوق لا يتسع إلا لـ 8-10). الآن العرض الفعلي الأقصى شرط أيضاً.
    const fits = (ls: WrapLine[], mw: number, sz: number) => {
      const height = ls.length * sz * st.lineHeight;
      return height <= box.h && ls.length > 0 && mw <= box.w + 0.001;
    };
    if (st.autofit && !fits(lines, maxW, size)) {
      // بحث ثنائي [minFontSize .. fontSize]
      let lo = Math.max(4, Math.min(st.minFontSize, st.fontSize));
      let hi = st.fontSize;
      let best = lo;
      let bestLines: WrapLine[] | null = null;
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
    const lineH = size * st.lineHeight;
    // STAGE 04 · PHASE 08 (إغلاق نصف S4-013): خط الأساس مقياسي — صعود الخط من
    // hhea (hExtents عند التحميل) عبر firstBaselineOffset بنمط CSS half-leading
    // مع تحوّط. كان الثابت السحري 0.8×lineH أعمى عن الخط: يضع النسخ ~0.09em تحت
    // صعوده الحقيقي (1.374em) ويغرق خط الأساس ~0.21em تحت صعود النسخ (1.069em). الأسطر التالية تضيف lineH كما هو.
    const metrics = await this.shaper.fontMetrics(this.fontPath);
    const firstBaseline = firstBaselineOffset(metrics, size, lineH);
    const laid: LineLayout[] = [];
    for (let i = 0; i < lines.length; i++) {
      laid.push(await this.layoutLine(lines[i]!.text, lines[i]!.offset, box, st, size, firstBaseline + i * lineH));
    }
    const heightPx = lines.length * lineH;
    const overflow = heightPx > box.h || laid.some((l) => l.width > box.w);
    return {
      kind: 'ok',
      lines: laid,
      fontSize: size,
      overflow,
      heightPx,
      cacheKey: buildCacheKey(src.logical, this.fontPath, st),
    };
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
