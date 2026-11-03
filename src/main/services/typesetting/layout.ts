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
import { ShapingService, type ShapeFeatureSpec, type ShapeVariationSpec } from './shaping';
import type { FontRegistry } from './fontRegistry';
import { visualRuns, splitRuns } from './bidi';
import { computeBreaks, isZeroInkAt, type BreakSet } from './linebreak';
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
  type TofuReport,
} from '@shared/typesetting/model';
import { validateTextBox, validateStyleFields, classifyText, type ValidationIssue } from '@shared/domain/validation';
import { segmentGraphemes } from '@shared/domain/unicode';

/** كنشوك الطوارئ (قرار A03/A05-D1): علامات لا تبدأ بها الأسطر (،؛؟!»… ومثلها
 *  ASCII — أصناف IS/EX/CL/CP/QU-الإغلاق في UAX#14) ولا تختمها (فتح القوس/التنصيص). */
const LINE_START_FORBIDDEN = /[،؛؟!»)\]}….,;:!?]/;
const LINE_END_FORBIDDEN = /[«(\[{]/;

/** زمعة رقمية (غراء LB25 في الطوارئ): أرقام عربية/أوروبية وفواصلها ونسبها —
 *  لا يكسر الطوارئ داخل «٣٫١٤» أو «١٬٢٣٤» أو «٥٠٪». */
const NUMERIC_GLUE = /[0-9٠-٩٫٬.%٪]/;

/** كشف وجود عربية لنصيحة التباعد (S4-011 — النصيحة لا المنع: حرية المستخدم) */
const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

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

/** محارف تنسيقية Cf تُدمج بما بعدها عند عدّ حدود التباعد (PHASE 11 · S4-011):
 *  عنقود ذو حبر صفري ومحرفه Cf (ZWJ/ZWNJ/ZWSP/علامات آية…) لا يضاعف الحدود —
 *  CSS Text 3 §7.2 «يتجاهل التباعدُ محارفَ التنسيق الصفرية». مجموعة تحرّية
 *  موثقة (ليست جدول Cf كاملاً — تغطي مدخلات مجالنا). */
const MERGE_CF = new Set<number>([
  0x200b, 0x200c, 0x200d, 0x200e, 0x200f,
  0x202a, 0x202b, 0x202c, 0x202d, 0x202e,
  0x2060, 0x2061, 0x2062, 0x2063, 0x2064,
  0x2066, 0x2067, 0x2068, 0x2069,
  0x0600, 0x0601, 0x0602, 0x0603, 0x0604, 0x0605, 0x06dd,
  0xfeff, 0xfff9, 0xfffa, 0xfffb,
]);

/** هل حدٌّ تباعدي قبل الغليف i؟ (انتقال عنقود غير مدموج) — مستخدم من القياس
 *  والتخطيط معاً فيتطابقان حتماً (ثابت autofit يرى ما يرسمه المحرك). */
/** حدود العناقيد المخطوطية لـ run — مجموعة بدايات العناقيد (لتباعد الحروف) */
function graphemeBoundarySet(text: string): Set<number> {
  return new Set(segmentGraphemes(text).map((g) => g.start));
}

function isSpacingBoundary(run: ShapedRun, i: number, bounds: Set<number>): boolean {
  if (i <= 0 || i >= run.glyphs.length) return false;
  const c = run.glyphs[i]!.cluster;
  const prevC = run.glyphs[i - 1]!.cluster;
  if (prevC === c) return false;
  // المرشّح الجرافيمي (P11 — اكتشاف اختبار لام-ألف): انتقالات HB داخل وحدة
  // مخطوطية واحدة (زوج rlig المفكك لـ ل+ا) ليست حدوداً — العنقود المخطوطي هو
  // وحدة CSS Text 3 «typographic character unit»
  if (!bounds.has(c)) return false;
  const cp = run.text.codePointAt(c);
  if (cp !== undefined && MERGE_CF.has(cp) && run.glyphs[i]!.xAdvance === 0) return false;
  // لام-ألف (اكتشاف اختبار P11): زوج rlig مفكك بمجموعتين عنقوديتين — الحد بين
  // نصفي الحرف المركب داخل وحدة بصرية واحدة (الكاشيدا لا تدخل لام-ألف) فليس
  // حداً تباعدياً مهما قال الانتقال العنقودي. الفحص ثنائي الاتجاه: ترتيب
  // الغليفات بصري (RTL معكوس) فيقع «الألف» قبل «اللام» في المصفوفة
  if (Math.abs(c - prevC) === 1) {
    const lo = run.text.codePointAt(Math.min(prevC, c));
    const hi = run.text.codePointAt(Math.max(prevC, c));
    if (lo === 0x0644 && hi !== undefined && isAlefCp(hi)) return false;
  }
  // توسيع P11-A09/F2: لام + حركات + ألف («لَا»/«لْا») — الفارق العنقودي 2 لا 1
  // فتفلت من الفحص أعلاه؛ النمط المقطعي يذكرها (الحركات بين نصفي الحرف المركب)
  if (LAM_MARKS_ALEF.test(run.text.slice(Math.min(prevC, c), Math.max(prevC, c) + 1))) return false;
  return true;
}

/** ألف ومشتقاتها (لام-ألف: لا لأ لإ لآ والألف المدوّرة) */
function isAlefCp(cp: number): boolean {
  return cp === 0x0627 || cp === 0x0623 || cp === 0x0625 || cp === 0x0622 || cp === 0x0671;
}

/** لام + حركات اختيارية + ألف — نص الحرف المركب كاملاً (شرط P11-A09/F2) */
const LAM_MARKS_ALEF = /^\u0644[\u064B-\u0652\u0670]*[\u0627\u0623\u0625\u0622\u0671]$/u;

/** انتقالات العناقيد داخل run — عدد حدود التباعد (بين العناقيد فقط: الحركات
 *  عنقود قاعدتها فلا تتباعد أبداً، ولام-ألف عنقود واحد فلا انفصال داخلها). */
function clusterTransitions(run: ShapedRun): number {
  const bounds = graphemeBoundarySet(run.text);
  let n = 0;
  for (let i = 1; i < run.glyphs.length; i++) if (isSpacingBoundary(run, i, bounds)) n++;
  return n;
}

/** ناتج حل خط النمط — يُحسب مرة في layout() ويُخيط عبر اللف/القياس/التخطيط */
interface ResolvedShaping {
  /** مسار الخط المحلول من fontFamily (أو مسار المُنشئ عند غياب التسجيل) */
  path: string;
  features?: ShapeFeatureSpec;
  /** المحاور الفعلية: variations الصريحة > fontWeight > bold→700 (تحقق P10-A04) */
  variations?: ShapeVariationSpec;
  /** تحذير الإحلال إن حلَّت عائلة غير معروفة على الافتراضي (معلَن لا صامت) */
  fontWarning: string | null;
}

/** جامع توفو وتحذيرات الخط عبر الأسطر — يمتلئ في layoutLine ويُحصد في layout() */
interface TofuCollector {
  count: number;
  codepoints: Set<number>;
  fontTried: Set<string>;
  fellBack: boolean;
  /** تحذيرات حل الخط: عائلات احتياط مجهولة (تُتخطى بإعلان) — شرط P10-A09 */
  warnings: string[];
}

export class TextLayoutEngine {
  constructor(
    private shaper: ShapingService,
    private fontPath: string,
    /** سجل الخطوط (PHASE 10 — S4-003): غيابه = سلوك ما قبل المرحلة بالبايت
     *  (مسار المُنشئ هو الحقيقة) — حراس عدم الانحدار يثبتونه. */
    private registry?: FontRegistry,
  ) {}

  /** حل خط النمط: fontFamily ← مسار عبر التسجيل (رحيم عند العرض — إحلال معلَن)
   *  + دمج المحاور الفعلية (variations الصريحة تغلب fontWeight تغلب bold). */
  private resolveShaping(st: TypesetStyle): ResolvedShaping {
    let path = this.fontPath;
    let fontWarning: string | null = null;
    if (this.registry) {
      const r = this.registry.resolveOrDefault(st.fontFamily);
      path = r.path;
      fontWarning = r.warning;
    }
    let variations: Record<string, number> | undefined =
      st.variations != null ? { ...st.variations } : undefined;
    if (variations == null || variations.wght == null) {
      const w = st.fontWeight ?? (st.bold ? 700 : undefined);
      if (w != null) {
        (variations ??= {}).wght = w;
      }
    }
    return {
      path,
      features: st.features,
      variations: variations && Object.keys(variations).length > 0 ? variations : undefined,
      fontWarning,
    };
  }

  /** P23/PL3-095: القياس لكل run اتجاهي على حدة ثم الجمع — تشكيل النص المختلط في
   *  مخزن واحد الاتجاه كان يعطي أشكال غليفات خاطئة وعرضاً أعلى بـ ~7% فيفشد autofit.
   *  (layoutLine كان يشكّل كل run باتجاهه أصلاً — القياس وحده كان يتجاوز نموذج الـ runs)
   *  PHASE 11 (S4-011): التباعد letterSpacing (كسر em من الحجم) يُستهلك هنا أيضاً —
   *  الصيغة المغلقة: Σ عروض الـruns + تباعد×(انتقالات + وصلات بين الـruns) —
   *  نفس ما يحسبه layoutLine للمواضع (لا حاشية بداية/نهاية — CSS Text 3 §7.2). */
  private async measure(
    text: string,
    size: number,
    dir: 'rtl' | 'ltr' = 'rtl',
    resolved?: ResolvedShaping,
    lsEm = 0,
  ): Promise<number> {
    let width = 0;
    let transitions = 0;
    let runCount = 0;
    for (const r of splitRuns(text, dir)) {
      const shaped = await this.shaper.shape(r.text, {
        sizePx: size,
        fontPath: resolved?.path ?? this.fontPath,
        direction: r.dir,
        features: resolved?.features,
        variations: resolved?.variations,
      });
      width += shaped.width;
      if (lsEm !== 0) {
        transitions += clusterTransitions(shaped);
        runCount++;
      }
    }
    return lsEm === 0 ? width : width + lsEm * size * (transitions + Math.max(0, runCount - 1));
  }

  /** تشكيل run واحد مع السلسلة الاحتياطية (PHASE 10 — S4-004): التشكيل بالأساسي
   *  ثم كشف gid-0 (الحقيقة الأرضية — كاشف cmap يعطي إيجابيات كاذبة على ما يفكّه
   *  HarfBuzz مثل ŭ/ĝ، تحقق P10-A06). عند توفو: إعادة تشكيل الـrun كاملاً بكل
   *  خط في style.fallbacks بالترتيب حتى صفر gid-0. أول محاولة نظيفة تفوز؛
   *  وإلا تبقى الأخيرة وتُسجَّل محارفها في جامع التوفو — لا توفو صامتاً أبداً.
   *  قيد موثَّق: لا تشكيل مركّب لكل غليف في harfbuzzjs — الـrun كله بخط واحد. */
  private async shapeRun(
    run: { text: string; dir: 'rtl' | 'ltr'; start: number },
    size: number,
    resolved: ResolvedShaping,
    style: TypesetStyle,
    tofu?: TofuCollector,
  ): Promise<ShapedRun> {
    const tryFont = async (path: string): Promise<ShapedRun> =>
      this.shaper.shape(run.text, {
        sizePx: size,
        fontPath: path,
        direction: run.dir,
        features: resolved.features,
        variations: resolved.variations,
      });
    let current = await tryFont(resolved.path);
    if (tofu) tofu.fontTried.add(resolved.path);
    const zeros = () => current.glyphs.filter((g) => g.gid === 0);
    if (zeros().length === 0) return current;
    // السلسلة الاحتياطية: عائلة مجهولة تُتخطى بتحذير معلَن (لا تُستبدل
    // بالافتراضي صامتة — كانت 'Amiri' كاحتياط لسطر سنس تجرب النسخ خطأً — P10-A09)
    for (const family of style.fallbacks ?? []) {
      let fbPath: string | null = null;
      if (this.registry) {
        if (!this.registry.has(family)) {
          if (tofu) tofu.warnings.push(`FALLBACK_FAMILY_UNKNOWN:${family}`);
          continue; // تخطٍّ صادق — لا محاولة بخط لم يطلبها المستخدم
        }
        fbPath = this.registry.resolve(family).path;
      } else if (family.endsWith('.ttf') || family.endsWith('.otf')) {
        fbPath = family; // توافق مباشر بالمسار (اختبارات بلا تسجيل)
      }
      if (!fbPath || fbPath === resolved.path) continue;
      const attempt = await tryFont(fbPath);
      if (tofu) tofu.fontTried.add(fbPath);
      if (attempt.glyphs.every((g) => g.gid !== 0)) {
        if (tofu) tofu.fellBack = true;
        return attempt; // أول محاولة نظيفة تفوز
      }
      current = attempt; // تبقى الأخيرة (موثقة ADR-0012 §3) — والمسح النهائي عليها
    }
    // سجّل توفو المحاولة النهائية (المحارف عبر codePointAt على نص الـrun — واعٍ بالفضائيات)
    if (tofu) {
      for (const g of current.glyphs) {
        if (g.gid !== 0) continue;
        tofu.count++;
        const cp = run.text.codePointAt(g.cluster);
        if (cp !== undefined) tofu.codepoints.add(cp);
      }
    }
    return current;
  }

  /** تخطيط سطر واحد: runs بصرية ← تشكيل (بسلسلة احتياطية) ← مواضع L→R + محاذاة.
   *  lineOffset: إزاحة السطر المطلقة — تجعل كل absCluster فهرساً مطلقاً في النص المنطقي.
   *  PHASE 11 (S4-011): التباعد letterSpacing يُستهلك هنا — المصدر الوحيد لدخوله
   *  الهندسة: بين العناقيد فقط (نفس حارس isSpacingBoundary في measure — autofit
   *  يرى ما يرسمه المحرك حرفياً)، وعند وصلات الـruns، وبلا حاشية بداية/نهاية
   *  السطر (CSS Text 3 §7.2 — المحاذاة المركزية تبقى بصرية بلا كتلة زائدة). */
  private async layoutLine(
    line: string,
    lineOffset: number,
    box: LayoutBox,
    style: TypesetStyle,
    size: number,
    baselineY: number,
    resolved: ResolvedShaping,
    tofu?: TofuCollector,
  ): Promise<LineLayout> {
    const lsPx = (style.letterSpacing ?? 0) * size;
    const vRuns = visualRuns(line, style.direction, lineOffset);
    const shaped: { run: ShapedRun; runStart: number }[] = [];
    for (const r of vRuns) {
      shaped.push({
        run: await this.shapeRun(r, size, resolved, style, tofu),
        runStart: r.start,
      });
    }
    // العرض المتباعد: Σ (عرض run + تباعد انتقالاته) + تباعد الوصلات بين الـruns
    let lineWidth = 0;
    if (lsPx === 0) {
      for (const { run } of shaped) lineWidth += run.width;
    } else {
      for (let ri = 0; ri < shaped.length; ri++) {
        lineWidth += shaped[ri]!.run.width + lsPx * clusterTransitions(shaped[ri]!.run);
        if (ri < shaped.length - 1) lineWidth += lsPx; // وصلة بين run وآخر
      }
    }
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
    for (let ri = 0; ri < shaped.length; ri++) {
      const { run, runStart } = shaped[ri]!;
      // x = البداية البصرية لهذا run (الوصلة أُضيفت أسفل في الدور السابق)
      const bounds = graphemeBoundarySet(run.text);
      const spacedRunW = lsPx === 0 ? run.width : run.width + lsPx * clusterTransitions(run);
      segments.push({ text: run.text, x, width: spacedRunW, dir: run.direction });
      let gx = x;
      let lastPushed: PositionedGlyph | null = null;
      for (let gi = 0; gi < run.glyphs.length; gi++) {
        const g = run.glyphs[gi]!;
        // التباعد عند حد العنقود — يُنسب للتقدم الفعلي للغليف السابق (x_i + advance_i = x_{i+1})
        if (lsPx !== 0 && isSpacingBoundary(run, gi, bounds)) {
          if (lastPushed) lastPushed.advance += lsPx;
          gx += lsPx;
        }
        // S4-002 (إغلاق مبكر — كان من نصيب PHASE 08): yOffset يُحترم —
        // الإزاحة الرأسية للعلامة (فوق خط الأساس في فضاء الخط) تنزل من baselineY.
        // PHASE 10 (S4-003/S4-004): fontPath يُختم دائماً — layoutToSvg يستخرج
        // مسار الغليف من الخط الذي شكَّله فعلاً (وإلا رسم run احتياطي بمخط النسخ).
        const pg: PositionedGlyph = {
          x: gx + g.xOffset,
          y: baselineY - g.yOffset,
          gid: g.gid,
          absCluster: runStart + g.cluster,
          advance: g.xAdvance,
          fontPath: run.fontPath,
        };
        glyphs.push(pg);
        lastPushed = pg;
        gx += g.xAdvance;
      }
      x += spacedRunW;
      if (lsPx !== 0 && ri < shaped.length - 1) {
        // وصلة الـrun التالي (شرط P11-A09/F3): تُنسب لتقدم آخر غليف هنا —
        // Σ التقدم عبر السطر = عرض السطر تماماً حتى عبر الوصلات
        if (lastPushed) lastPushed.advance += lsPx;
        x += lsPx;
      }
    }
    return { glyphs, segments, width: lineWidth, baselineY, fontSize: size, text: line, logicalStart: lineOffset };
  }

  /** اللف على فرص UAX#14 (PHASE 11 — معيار القبول #10): الفقرات تفصلها الفواصل
   *  الإلزامية ('\n' بعد التعقيم + U+2028/U+2029 — محرف الفاصل يُستهلك ولا يدخل
   *  نص أي سطر؛ U+2028/29 يشكَّلان gid-0)، والجشع يعبّئ الأسطر بين مواضع الكسر
   *  الرخوة بقياس مقتطعي دقيق. ذيل السطر من SP/ZWSP يُستهلك — اكتشاف P11-A04
   *  الحاسم: ZWSP شفافة للوصل في HarfBuzz («سلام\u200Bعليكم» يوصل عبرها!) فاستهلاكها
   *  عند الكسر يعيد للحرف الختامي شكله غير الموصول.
   *  الطوارئ (قرار A03/A05 — shrink-first): الجزء المفرد الأعرض من السطر يُكسر
   *  عند حدود العناقيد المخطوطية بعلم صادق emergencyBreaks — لا يُفعَّل في بحث
   *  autofit (التصغير أولاً) بل في التخطيط عند الحضيض أو المسار الثابت. */
  private async tryWrap(
    text: string,
    maxWidth: number,
    dir: 'rtl' | 'ltr',
    size: number,
    resolved: ResolvedShaping | undefined,
    breaks: BreakSet,
    lsEm: number,
    emergency: boolean,
  ): Promise<{ lines: WrapLine[]; maxW: number; emergencyBreaks: boolean }> {
    const lines: WrapLine[] = [];
    let maxW = 0;
    let emergencyBreaks = false;

    // الفقرات: [بداية، نهاية) — الفاصل الإلزامي عند r−1 يُستهلك (حساب إزاحات مطلق)
    const paras: { start: number; end: number }[] = [];
    let prev = 0;
    for (const r of breaks.required) {
      paras.push({ start: prev, end: Math.max(prev, r - 1) });
      prev = r;
    }
    paras.push({ start: prev, end: text.length });

    for (const para of paras) {
      let ink = para.start;
      while (ink < para.end && isZeroInkAt(text, ink)) ink++;
      if (ink >= para.end) {
        // فقرة بلا حبر — سطر فارغ معلَن (يحفظ فقرة '\n\n' الوسطية — تثبيت M3)
        lines.push({ text: '', offset: para.start });
        continue;
      }
      let e = para.end;
      while (e > ink && isZeroInkAt(text, e - 1)) e--;
      const opps = breaks.soft.filter((p) => p > ink && p < e);
      const res = await this.wrapRange(text, ink, e, opps, maxWidth, dir, size, resolved, lsEm, emergency);
      for (const p of res.pieces) {
        if (p.end <= p.start) continue; // حارس (لا يحدث عملياً — ذيل صفري)
        lines.push({ text: text.slice(p.start, p.end), offset: p.start });
        maxW = Math.max(maxW, p.w);
      }
      if (res.emergencyUsed) emergencyBreaks = true;
    }
    return { lines, maxW, emergencyBreaks };
  }

  /** جشع نطاق [s، e) على نقاط كسر معطاة: أوسع امتداد متصل يلائم maxWidth.
   *  القرار بتراكم حسابي (مذكرة أجزاء لكل نداء — تكلفة خطية: حارس الأداء
   *  العدائي 10K-ZWSP من P11-A07)، والقبول يُتحقق بقياس المقتطف الفعلي —
   *  العرض المرجعي (المحاذاة/الفيض) substring-exact كما كان، فلا انحراف عن
   *  سلوك /\S+/ القديم على النصوص المفصولة بالفراغات (كناري عدم الانحدار).
   *  عند تباعد ≠ 0: قياس مقتطعي دقيق لكل امتداد (مسار نادر — صحة بلا تقريب). */
  private async wrapRange(
    text: string,
    s: number,
    e: number,
    bps: number[],
    maxWidth: number,
    dir: 'rtl' | 'ltr',
    size: number,
    resolved: ResolvedShaping | undefined,
    lsEm: number,
    emergency: boolean,
  ): Promise<{ pieces: { start: number; end: number; w: number }[]; emergencyUsed: boolean }> {
    const cuts = [s, ...bps, e];
    const trimBack = (from: number, end: number): number => {
      let te = end;
      while (te > from && isZeroInkAt(text, te - 1)) te--;
      return te;
    };
    // مذكرة أجزاء النداء (مفهرسة بالقطع k — لا تصادم مفاتيح ممكن)
    const cache: ({ full: number; trim: number; trimEnd: number } | undefined)[] = [];
    const atom = async (k: number) => {
      let m = cache[k];
      if (!m) {
        const start = cuts[k]!;
        const end = cuts[k + 1]!;
        const trimEnd = trimBack(start, end);
        m = {
          full: await this.measure(text.slice(start, end), size, dir, resolved, lsEm),
          trim: await this.measure(text.slice(start, trimEnd), size, dir, resolved, lsEm),
          trimEnd,
        };
        cache[k] = m;
      }
      return m;
    };
    const pieces: { start: number; end: number; w: number }[] = [];
    let emergencyUsed = false;
    let i = 0;
    while (i < cuts.length - 1) {
      let best = -1;
      let bestW = 0;
      if (lsEm === 0) {
        // تراكم حسابي: امتداد(j) = Σ كامل الأجزاء السابقة + مقلَّم الأخير
        let acc = 0;
        let j = i;
        while (j < cuts.length - 1) {
          const a = await atom(j);
          if (acc + a.trim > maxWidth) break;
          best = j;
          acc += a.full;
          j++;
        }
        // تحقق مقتطعي نهائي — المرجع (شذوذ kern عبر الوصلات: تراجع جزء، محدود عملياً)
        while (best >= 0) {
          const a = await atom(best);
          const exact = best === i ? a.trim : await this.measure(text.slice(cuts[i]!, a.trimEnd), size, dir, resolved, 0);
          bestW = exact;
          if (exact <= maxWidth || best === i) break;
          best--;
        }
      } else {
        let j = i;
        while (j < cuts.length - 1) {
          const a = await atom(j);
          const cand = await this.measure(text.slice(cuts[i]!, a.trimEnd), size, dir, resolved, lsEm);
          if (cand > maxWidth) break;
          best = j;
          bestW = cand;
          j++;
        }
      }
      if (best < 0) {
        // الجزء المفرد أعرض من السطر: طوارئ العناقيد أو فيض صادق (سلوك ما قبل المرحلة)
        const a = await atom(i);
        const bps = emergency ? this.emergencyBoundaries(text, cuts[i]!, a.trimEnd) : [];
        if (bps.length > 0) {
          // العلم يُرفع عند شطر فعلي فقط — لا حدود (عنقود واحد/غراء كامل) = فيض صادق بلا علم
          const sub = await this.wrapRange(text, cuts[i]!, a.trimEnd, bps, maxWidth, dir, size, resolved, lsEm, false);
          pieces.push(...sub.pieces);
          emergencyUsed = sub.pieces.length > 1;
        } else {
          pieces.push({ start: cuts[i]!, end: a.trimEnd, w: a.trim });
        }
        i++;
        continue;
      }
      const a = await atom(best);
      pieces.push({ start: cuts[i]!, end: a.trimEnd, w: bestW });
      i = best + 1;
    }
    return { pieces, emergencyUsed };
  }

  /** حدود كسر الطوارئ داخل جزء: حدود العناقيد المخطوطية (لا يكسر عنقوداً ولا
   *  يفصل حركة عن قاعدتها أبداً) مرشَّحة بثلاثة قيود (قرارات A03/A05):
   *  1) الكنشوك (D1): الشطر لا يبدأ بعلامة لا تبدأ بها الأسطر (،؛؟!»… ومثلها
   *     ASCII) ولا ينتهي بفتح قوس/تنصيص — العلامة تبقى ملتصقة بقاعدتها.
   *  2) غراء NBSP/NNBSP: من ألصق «٥ كجم» بلا انكسار لا يُعاقَب بكسرها طارئاً —
   *     الغراء معنى المستخدم حتى في آخر وسيلة.
   *  3) غراء الزمر الرقمية (LB25): لا كسر داخل رقم أو بين رقم وفاصله/نسبته.
   *  عنقود مفرد أعرض من السطر يفيض بصدق (لا يوجد ما تحته). */
  private emergencyBoundaries(text: string, start: number, end: number): number[] {
    const bps: number[] = [];
    for (const g of segmentGraphemes(text.slice(start, end))) {
      const b = start + g.start;
      if (b === start) continue;
      if (LINE_START_FORBIDDEN.test(text.slice(b, b + 1))) continue;
      if (LINE_END_FORBIDDEN.test(text.slice(b - 1, b))) continue;
      const before = text.slice(b - 1, b);
      const at = text.slice(b, b + 1);
      if (before === '\u00a0' || at === '\u00a0' || before === '\u202f' || at === '\u202f') continue;
      if (NUMERIC_GLUE.test(before) && NUMERIC_GLUE.test(at)) continue;
      bps.push(b);
    }
    return bps;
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

    // PHASE 10 (S4-003): حل الخط مرة واحدة من fontFamily — autofit يرى نفس
    // الخط/الميزات/المحاور التي سيرسمها layoutLine (وإلا انحرف البحث الثنائي).
    const resolved = this.resolveShaping(st);
    // PHASE 11: فرص UAX#14 مستقلة عن الخط والحجم (P11-A04) — تُحسب مرة
    // واحدة لكل استدعاء وتُعاد عبر بحث autofit كاملاً (متغير محلي — لا حالة مشتركة)
    const breaks = computeBreaks(src.logical);
    const lsEm = st.letterSpacing;
    // shrink-first (قرار A03/A05): بحث autofit بلا كسر طارئ — التصغير أولاً،
    // والكسر عند حدود العناقيد عند الحضيض فقط. المسار الثابت يكسر مباشرة.
    const trySize = async (size: number, emergency: boolean) =>
      this.tryWrap(src.logical, box.w, st.direction, size, resolved, breaks, lsEm, emergency);

    let size = st.fontSize;
    const firstAttempt = await trySize(size, !st.autofit);
    let lines = firstAttempt.lines;
    let emergencyBreaks = firstAttempt.emergencyBreaks;
    const maxW = firstAttempt.maxW;
    // P23/PL3-094: fits كان أعمى عن العرض — كان يقبل حجماً كلماته أعرض من الصندوق
    // (fs33 في صندوق لا يتسع إلا لـ 8-10). الآن العرض الفعلي الأقصى شرط أيضاً.
    // P11-A06: mw > 0 — عرض متحلل (تباعد سالب مفرط) ليس «ملاءمة» (صدق NEW-03-01).
    const fits = (ls: WrapLine[], mw: number, sz: number) => {
      const height = ls.length * sz * st.lineHeight;
      return height <= box.h && ls.length > 0 && mw > 0 && mw <= box.w + 0.001;
    };
    if (st.autofit && !fits(lines, maxW, size)) {
      // بحث ثنائي [minFontSize .. fontSize] — بلا طوارئ (التصغير أولها)
      let lo = Math.max(4, Math.min(st.minFontSize, st.fontSize));
      let hi = st.fontSize;
      let best = lo;
      let bestLines: WrapLine[] | null = null;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        const attempt = await trySize(mid, false);
        if (fits(attempt.lines, attempt.maxW, mid)) {
          best = mid;
          bestLines = attempt.lines;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      size = best;
      if (bestLines) {
        lines = bestLines;
        emergencyBreaks = false;
      } else {
        // لا حجم يُلائم دون كسر — التخطيط عند الحضيض مع الطوارئ (علم صادق)
        const floor = await trySize(best, true);
        lines = floor.lines;
        emergencyBreaks = floor.emergencyBreaks;
      }
    }
    const lineH = size * st.lineHeight;
    // STAGE 04 · PHASE 08 (إغلاق نصف S4-013): خط الأساس مقياسي — صعود الخط من
    // hhea (hExtents عند التحميل) عبر firstBaselineOffset بنمط CSS half-leading
    // مع تحوّط. كان الثابت السحري 0.8×lineH أعمى عن الخط: يضع النسخ ~0.09em تحت
    // صعوده الحقيقي (1.374em) ويغرق خط الأساس ~0.21em تحت صعود النسخ (1.069em). الأسطر التالية تضيف lineH كما هو.
    // PHASE 08: المقاييس من الخط المحلول (لا خط المُنشئ — Sans له hhea مختلف)
    const metrics = await this.shaper.fontMetrics(resolved.path);
    const firstBaseline = firstBaselineOffset(metrics, size, lineH);
    const laid: LineLayout[] = [];
    // PHASE 10 (S4-004): جامع التوفو — يمتلئ عبر الأسطر ويُحصد أدناه
    const tofu: TofuCollector = { count: 0, codepoints: new Set(), fontTried: new Set(), fellBack: false, warnings: [] };
    for (let i = 0; i < lines.length; i++) {
      laid.push(
        await this.layoutLine(
          lines[i]!.text,
          lines[i]!.offset,
          box,
          st,
          size,
          firstBaseline + i * lineH,
          resolved,
          tofu,
        ),
      );
    }
    const heightPx = lines.length * lineH;
    const overflow = heightPx > box.h || laid.some((l) => l.width > box.w);
    // S4-004: لا توفو صامتاً — التقرير يُرفق دائماً عند وجود أي gid-0
    const tofuReport: TofuReport | undefined =
      tofu.count > 0
        ? {
            count: tofu.count,
            codepoints: [...tofu.codepoints].sort((a, b) => a - b),
            fontTried: [...tofu.fontTried],
            fellBack: tofu.fellBack,
          }
        : undefined;
    // S4-003 (شرط P10-A08/A09): تحذيرات حل الخط معلَنة على الناتج — إحلال العائلة
    // الرئيسية المجهولة على الافتراضي، وعائلات الاحتياط المتخطاة (لا صمت بعد اليوم)
    const fontWarnings: string[] = [];
    if (resolved.fontWarning) fontWarnings.push(resolved.fontWarning);
    fontWarnings.push(...tofu.warnings);
    // PHASE 11 (S4-011): نصيحة التباعد على العربية — إعلان لا منع (CSS Text 3
    // §7.2.1: الخط المتصل لا يقبل فجوات؛ الكاشيدا/التطويل مسار الاستطالة — مرحلة 12)
    if (lsEm !== 0 && ARABIC_RE.test(src.logical)) {
      fontWarnings.push('LETTER_SPACING_ARABIC_JOINS: التباعد يفصل بصرياً حروفاً موصولة — التطويل (كاشيدا) هو مسار الاستطالة الطباعي');
    }
    return {
      kind: 'ok',
      lines: laid,
      fontSize: size,
      overflow,
      heightPx,
      cacheKey: buildCacheKey(src.logical, resolved.path, st),
      ...(emergencyBreaks ? { emergencyBreaks: true } : {}),
      ...(tofuReport ? { tofu: tofuReport } : {}),
      ...(fontWarnings.length > 0 ? { fontWarnings } : {}),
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
      // PHASE 10 (S4-003/S4-004): مسار الغليف من خطه الذي شكَّله — غائب (بُنى
      // قديمة) يعود لافتراضي الخدمة كسلوك اليوم.
      const d = await shaper.glyphPath(g.fontPath, g.gid, line.fontSize);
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
