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
  resolveLineHeightEm,
  inkHeightOf,
  normalizeTextSource,
  type LayoutBox,
  type TypesetStyle,
  type LineLayout,
  type PositionedGlyph,
  type TextLayoutResult,
  type LayoutOutcome,
  type ShapedRun,
  type TofuReport,
  type Padding,
} from '@shared/typesetting/model';
// PHASE 20 (ADR-0022 · عقد A06/C02): مسار widthAtY — الفاصل السطري من هندسة
// الشكل (بيانات لا closures) + خطوة الشبكة المقيسة نفسها + سقف مسابر المسح.
import { AUTOFIT_MAX_PROBES, bandInterval, boundedGrid, widthAtY } from '@shared/typesetting/bubbleShape';
import type { WritableInterval } from '@shared/typesetting/bubbleShape';
import {
  validateTextBox,
  validateStyleFields,
  validatePaddingVsBox,
  classifyText,
  type ValidationIssue,
} from '@shared/domain/validation';
import { segmentGraphemes, isTatweel, isAlefCp, LAM_MARKS_ALEF } from '@shared/domain/unicode';
// P15 (C01-3ب · FR-T4-011): تحويل نظام الأرقام — الوحدة المجالية النقية (CP0 · S01؛ لا WASM).
import { applyDigitPolicy } from '@shared/domain/digits';
import {
  scanKashidaCandidates,
  distributeKashidas,
  buildRunPatch,
  groupByRun,
  finalizeSpaces,
  KASHIDA_MAX_PER_WORD,
  KASHIDA_MAX_PER_POINT,
  KASHIDA_MAX_STRETCH,
  type KPolicy,
  type KWord,
  type RunPatch,
  type DistResult,
} from './kashida';

/** كنشوك الطوارئ (قرار A03/A05-D1): علامات لا تبدأ بها الأسطر (،؛؟!»… ومثلها
 *  ASCII — أصناف IS/EX/CL/CP/QU-الإغلاق في UAX#14) ولا تختمها (فتح القوس/التنصيص).
 *  P12-A04/R4: الكاشيدا U+0640 لا تبدأ سطراً أيضاً — وصل عارٍ عند حافة البداية
 *  (يمين RTL) لا يتصل شيء يمينه؛ كسر الطوارئ يقع بعدها فتختم السطر بضربة استطالة
 *  (إشارة استمرار نظيرة الواصلة اللاتينية). */
const LINE_START_FORBIDDEN = /[،؛؟!»)\]}….,;:!?\u0640]/;
const LINE_END_FORBIDDEN = /[«(\[{]/;

/** زمعة رقمية (غراء LB25 في الطوارئ): أرقام عربية/أوروبية وفواصلها ونسبها —
 *  لا يكسر الطوارئ داخل «٣٫١٤» أو «١٬٢٣٤» أو «٥٠٪». */
const NUMERIC_GLUE = /[0-9٠-٩٫٬.%٪]/;

/** كشف وجود عربية لنصيحة التباعد (S4-011 — النصيحة لا المنع: حرية المستخدم) */
const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

// P15 (C01-2 · ADR-0017 — أول خرق رياضي مرخص داخل 1–1066): سلسلة احتياط الافتراضية
// لكل run — عنصر واحد مسجَّل ('Noto Sans SC' في KNOWN_FAMILIES — S12). عقد الدلالة:
// الغائب فقط (undefined/null) يأخذ الافتراض؛ سلسلة المستخدم الصريحة تحل محلها (لا
// إلحاق — «سلسلة المستخدم حاكمة» والانقاذ الصريح يُعلنه التوفو إن قصّر)؛ المصفوفة
// الفارغة [] = قرار صريح بلا سلسلة. resolveShaping هو القمع الوحيد الذي تمر به كل
// بنيات المحرك الإنتاجية (أنبوب runtime.ts:470-471→554 · وكيل zenithAgent.ts:237-238→249
// و:367-368→391-396 · تصدير exportService.ts:130-133) — نقطة واحدة تغلق قنوات الظل
// الخمس (C01-8). صفر كلفة على غير المختلط: تُجرَّب فقط عند كشف gid-0 (shapeRun :333-334).
const DEFAULT_RUN_FALLBACKS: string[] = ['Noto Sans SC'];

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
  /** عرضه المقيس (P20/ADR-0022 — من قطعة اللف؛ يحمله fits السطري والحكم النهائي) */
  w: number;
  /** P12-E02/B05-D2: آخر أسطر فقرته (يُضبط في tryWrap وحده — مالك بنية الفقرات؛
   *  ذيول SP المستهلكة لا تُفسده). justify لا يمسّ خواتيم الفقرات (CSS §6.4). */
  isParaEnd: boolean;
  /** P12-C05/E01: سطر شطر طارئ (وُسم في wrapRange) — لا يُضبط أبداً (الضحية لا تُجمّل). */
  emergency?: true;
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
  // P12-A04/R1: الكاشيدا (U+0640) ليست وحدة تباعد مستقلة — التطويل امتداد للوصل؛
  // الحد الملاصق لها (قبلها أو بعدها) ليس حدًّا تباعدياً (MERGE_CF لا يصلح لها:
  // تقدمها ≠ 0). حبر المحرك للتطويل لا يُفكّك بتباعد قائم — وإلا دُمّر التبرير.
  const prevCp = prevC >= 0 ? run.text.codePointAt(prevC) : undefined;
  if ((cp !== undefined && isTatweel(cp)) || (prevCp !== undefined && isTatweel(prevCp))) return false;
  return true;
}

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
  /** سلسلة الخطوط الاحتياطية الخام (P12-F06 — إغلاق F4): تُحل مرة هنا فيراها
   *  measure وlayoutLine معاً — القياس واعٍ بالسلسلة فيرى ما سيرسمه المحرك
   *  حرفياً (حل المسارات يبقى كسولاً داخل shapeRun — تحذيرات المجهول كما هي). */
  fallbacks?: string[];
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

/** عدّادات الضبط (P12-E07): يمتلئ في layoutLine ويُحصد في layout() — إعلان
 *  مجمّع مرة لكل استدعاء (CODE:<n>) لا لكل سطر؛ دُرز بجوار TofuCollector نفسه
 *  (فصل دلالي: هذه تشخيص لا توفو). R3/J02: التراجع (حارس/عبثية) يُعلَن عبر
 *  deficitLines — لا رفض صامت غير قابل للإطلاق. */
interface JustifyStats {
  kashidaLines: number;
  deficitLines: number;
  unexpandableLines: number;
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
      // P15 (C01-2 · ADR-0017): الغائب ⇒ سلسلة SC الافتراضية (الثابت أعلى الملف).
      fallbacks: st.fallbacks ?? DEFAULT_RUN_FALLBACKS,
      fontWarning,
    };
  }

  /** مسبار تقدم الكاشيدا (P12-D06/A02): وحدة الاستطالة A لكل (خط الـrun النهائي،
   *  حجم، ميزات، محاور) — غليف cluster===1 من «بـت» (الشكل الوسيط سياقياً؛ المنفرد
   *  يطابقه في خطوطنا لكن «بـت» تصمد أمام jalt). حارس gid-0: خط بلا تطويل → 0 →
   *  سعة الـrun صفر. كاش Map غير محدود (عدد (خط×حجم) صغير فعلياً — D06). نسخ
   *  210u ثابتة عبر wght؛ سانس 270u→300u فوق 500 — القياس لكل مفتاح إلزامي. */
  private kashidaCache = new Map<string, number>();
  private async kashidaAdvance(
    fontPath: string,
    size: number,
    resolved: ResolvedShaping,
  ): Promise<number> {
    const canonFeatures = (f: ShapeFeatureSpec | undefined): unknown => {
      if (!f) return [];
      if (Array.isArray(f)) {
        return [...f]
          .sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0))
          .map((x) => [x.tag, x.value ?? 1]);
      }
      return Object.fromEntries(Object.keys(f).sort().map((k) => [k, f[k]!]));
    };
    const canonVariations = (o: Record<string, number> | undefined): Record<string, number> => {
      if (!o) return {};
      return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]!]));
    };
    const key = JSON.stringify([
      fontPath,
      size,
      canonFeatures(resolved.features),
      canonVariations(resolved.variations),
    ]);
    let a = this.kashidaCache.get(key);
    if (a === undefined) {
      const shaped = await this.shaper.shape('بـت', {
        sizePx: size,
        fontPath,
        direction: 'rtl',
        features: resolved.features,
        variations: resolved.variations,
      });
      const g = shaped.glyphs.find((x) => x.cluster === 1);
      a = g !== undefined && g.gid !== 0 ? g.xAdvance : 0;
      this.kashidaCache.set(key, a);
    }
    return a;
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
      // P12-F06 (إغلاق F4): القياس واعٍ بالسلسلة — shapeRun نفسه (صامتاً: بلا جامع
      // توفو) يرى ما سيرسمه layoutLine حرفياً؛ كانت الفجوة تكسر أسطر 12% من
      // الصناديق وتقبل autofit يرسم أعرض من الصندوق (probe-C06). الكلفة: 0% على
      // العربي الخالص (السلسلة تُجرّب فقط عند gid-0) و+~10% نداءات على المختلط.
      const shaped = resolved
        ? await this.shapeRun(r, size, resolved)
        : await this.shaper.shape(r.text, {
            sizePx: size,
            fontPath: this.fontPath,
            direction: r.dir,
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
    for (const family of resolved.fallbacks ?? []) {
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
    justify?: JustifyStats,
    isParaEnd = false,
    emergency = false,
    band?: { x0: number; x1: number }, // P20/ADR-0022 — باند السطر (مسار الشكل)
  ): Promise<LineLayout> {
    const lsPx = (style.letterSpacing ?? 0) * size;
    const vRuns = visualRuns(line, style.direction, lineOffset);
    const shaped: { run: ShapedRun; runStart: number }[] = [];
    for (const r of vRuns) {
      shaped.push({
        run: await this.shapeRun(r, size, resolved, tofu),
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
    // ═══ PHASE 12 — الضبط justify (P12-C01/C02 + A03/A06/A05): توزيع ما بعد اللف ═══
    // الشريط الكتابي (P12-B03) — هدف التمديد؛ الحشية الغائبة = صفر (هوية 1.3.0).
    // P20/ADR-0022: على مسار الشكل شريط السطر = **بانده** (أصل stripX0 وعرض ww
    // للمحاذاة والضبط ومحاذاة الأسطر داخل هندسة الشكل)؛ بلا مسار ≡ الصندوق
    // المستدير (pad.left أصلًا · box.w−pads عرضاً) — بالبت حرفياً.
    const pad: Padding = style.padding ?? { top: 0, right: 0, bottom: 0, left: 0 };
    const stripX0 = band !== undefined ? band.x0 : pad.left;
    const ww = band !== undefined ? Math.max(0, band.x1 - band.x0) : box.w - (pad.left + pad.right);
    // مسح تمريرة واحدة L→R على الـshaped الطبيعية: فرص الفراغ (شريحة 1 — كل U+0020
    // داخلي عبر كل الـruns) ومرشّحو الكاشيدا (شريحة 2 — runs عربية حصراً وعند ls=0:
    // التباعد القائم يفتح فجوة عند كل U+0640 فيدمّر الاستطالة — P12-A04/R1).
    const spaces: { ri: number; cluster: number; adv: number }[] = [];
    const candsByRun = new Map<number, { pos: number; prio: number; word: number }[]>();
    for (let ri = 0; ri < shaped.length; ri++) {
      const run = shaped[ri]!.run;
      for (const g of run.glyphs) {
        if (g.xAdvance > 0 && run.text.codePointAt(g.cluster) === 0x20) {
          spaces.push({ ri, cluster: g.cluster, adv: g.xAdvance });
        }
      }
      if (lsPx === 0 && run.direction === 'rtl') {
        const cands = scanKashidaCandidates(run.text);
        if (cands.length > 0) candsByRun.set(ri, cands);
      }
    }
    const gap = ww - lineWidth;
    // البوابة (P12-C01 §خطوة1 + C05): آخر سطر فقرة/سطر فائض/سطر طارئ/بلا فرص → start
    const wantJustify =
      style.align === 'justify' &&
      !isParaEnd &&
      !emergency &&
      lineWidth <= ww + 0.001 &&
      gap > 0.001;
    const perRunA = new Map<number, number>();
    let maxA = 0;
    if (wantJustify && candsByRun.size > 0) {
      for (const ri of candsByRun.keys()) {
        const a = await this.kashidaAdvance(shaped[ri]!.run.fontPath ?? resolved.path, size, resolved);
        perRunA.set(ri, a);
        if (a > maxA) maxA = a;
      }
    }
    const expandable = spaces.length > 0 || maxA > 0;
    const justifyOn = wantJustify && expandable;
    if (justify !== undefined && wantJustify && !expandable) justify.unexpandableLines++;

    let arrows: number[] = new Array<number>(spaces.length).fill(0);
    const patches = new Map<number, RunPatch>();
    // خريطة الأسهم بالعنقود الأصلي (المسح على الطبيعية؛ الرقع تزيح الفهارس — map يعوّض)
    const arrowOf = new Map<number, Map<number, number>>();
    let wFinal = lineWidth;

    if (justifyOn) {
      const n = spaces.length;
      const kashidaCap = maxA > 0;
      // ── الشريحة 1 (P12-C02 الموحدة): أسهم متساوية؛ السقف 0.5× مشروط بسعة كاشيدا ──
      if (n > 0) {
        if (kashidaCap) {
          const caps = spaces.map((s) => Math.floor(s.adv / 2));
          const budget1 = Math.min(gap, caps.reduce((a, b) => a + b, 0));
          const share = budget1 / n;
          arrows = spaces.map((_, k) => Math.min(share, caps[k]!));
        } else {
          const share = gap / n;
          arrows = spaces.map(() => share);
          arrows[n - 1] = gap - share * (n - 1); // الأخيرة بالطرح — امتصاص كسر الفاصلة (C03-D3)
        }
      }
      const consumed1 = arrows.reduce((a, b) => a + b, 0);
      // ── KWords بالترتيب المنطقي (C03-D1): i مطلق في نص السطر (runStart+pos) ──
      const kwords: KWord[] = [];
      if (kashidaCap) {
        const ris = [...candsByRun.keys()].sort((a, b) => shaped[a]!.runStart - shaped[b]!.runStart);
        for (const ri of ris) {
          if ((perRunA.get(ri) ?? 0) <= 0) continue;
          const { run, runStart } = shaped[ri]!;
          const byWord = new Map<number, { pos: number; prio: number }[]>();
          for (const c of candsByRun.get(ri)!) {
            const arr = byWord.get(c.word) ?? [];
            arr.push({ pos: c.pos, prio: c.prio });
            byWord.set(c.word, arr);
          }
          // مقاطع الكلمات بترقيم يطابق scanKashidaCandidates حرفياً (كل فراغ يحسب
          // مقطعاً — الفارغ null) — إصلاح DEF-1 المرصود من IMPL-4b: كلمة بعد فراغ
          // بادئ في الـrun كانت تسقط من التوزيع بانزياح الفهرس.
          const wordRanges: ({ start: number; end: number } | null)[] = [];
          let ws = 0;
          for (let i = 0; i <= run.text.length; i++) {
            if (i === run.text.length || run.text[i] === ' ') {
              wordRanges.push(i > ws ? { start: ws, end: i } : null);
              ws = i + 1;
            }
          }
          for (const wid of [...byWord.keys()].sort((a, b) => a - b)) {
            const range = wordRanges[wid];
            if (!range) continue;
            let wpx = 0;
            for (const g of run.glyphs) {
              if (g.cluster >= range.start && g.cluster < range.end) wpx += g.xAdvance;
            }
            kwords.push({
              label: run.text.slice(range.start, range.end),
              points: byWord.get(wid)!.map((p) => ({ i: runStart + p.pos, prio: p.prio })),
              widthPx: wpx,
            });
          }
        }
      }
      // ── الشريحة 2 (P12-C03/D04): water-filling بالقبعات المحافظة (A05) ──
      let dist: DistResult | null = null;
      const R = gap - consumed1;
      if (kashidaCap && kwords.length > 0 && R >= maxA) {
        const policy: KPolicy = {
          maxPerWord: style.kashidaMaxPerWord ?? KASHIDA_MAX_PER_WORD,
          maxPerPoint: KASHIDA_MAX_PER_POINT,
          maxStretchRatio: KASHIDA_MAX_STRETCH,
          maxPerLine: style.kashidaMaxPerLine,
        };
        dist = distributeKashidas(kwords, R, maxA, policy);
      }
      // حراسة العبثية (C01 §5-د): سطر بلا فراغات والسعة لا تملأ الفجوة → تراجع كامل
      if (n === 0 && dist !== null && dist.used > 0 && dist.T > maxA) {
        dist = null;
        if (justify !== undefined) justify.deficitLines++;
      }
      const usedCount = dist !== null ? dist.used : 0;
      const T = dist !== null ? dist.T : R;
      // ── الفضلة النهائية (C02/C03-D3): أسهم كسرية متساوية على كل الفراغات ──
      if (n > 0 && T > 0) {
        const fin = finalizeSpaces(T, n);
        for (let k = 0; k < Math.min(n, fin.extras.length); k++) arrows[k]! += fin.extras[k]!;
      }
      // ── إعادة البناء (C01 §خطوة6): رقع per-run + إعادة تشكيل الـruns المتغيرة فقط ──
      if (usedCount > 0 && dist !== null) {
        const usedList: { ri: number; pos: number }[] = [];
        for (const pp of dist.perPoint) {
          let ri = -1;
          for (const [r2i, s] of shaped.entries()) {
            if (pp.point.i >= s.runStart && pp.point.i <= s.runStart + s.run.text.length) {
              ri = r2i;
              break;
            }
          }
          if (ri < 0) continue;
          const pos = pp.point.i - shaped[ri]!.runStart;
          for (let k = 0; k < pp.glyphs; k++) usedList.push({ ri, pos });
        }
        const natural = shaped.map((s) => s.run);
        const countsByRun = groupByRun(usedList);
        for (const [ri, positions] of countsByRun) {
          patches.set(ri, buildRunPatch(shaped[ri]!.run.text, positions));
        }
        // H04-A1: جامع توفو undefined في إعادة التشكيل التخطيطية — لا عدّ مزدوج
        for (const [ri, patch] of patches) {
          shaped[ri]!.run = await this.shapeRun(
            { text: patch.jText, dir: vRuns[ri]!.dir, start: vRuns[ri]!.start },
            size,
            resolved,
            undefined,
          );
        }
        // ── الحارس الجمعي (C01 §خطوة6-3): الخطية + لا توفو بمواضع الإدراج + ≤ ww ──
        let insertedPx = 0;
        for (const [ri, positions] of countsByRun) insertedPx += (perRunA.get(ri) ?? maxA) * positions.length;
        let w = 0;
        if (lsPx === 0) {
          for (const s of shaped) w += s.run.width;
        } else {
          for (let ri2 = 0; ri2 < shaped.length; ri2++) {
            w += shaped[ri2]!.run.width + lsPx * clusterTransitions(shaped[ri2]!.run);
            if (ri2 < shaped.length - 1) w += lsPx;
          }
        }
        const arrowsSum = arrows.reduce((a, b) => a + b, 0);
        const tofuInTatweel = (() => {
          for (const [ri, positions] of countsByRun) {
            const pset = new Set(positions);
            for (const g of shaped[ri]!.run.glyphs) {
              if (pset.has(g.cluster) && g.gid === 0) return true;
            }
          }
          return false;
        })();
        if (Math.abs(w - lineWidth - insertedPx) > 0.001 || tofuInTatweel || w + arrowsSum > ww + 0.001) {
          // تراجع كامل — محاولة واحدة بلا حلقات؛ الشريحة 1 تعاد بلا سقف (مسار المتصفحات).
          // R3/J02: التراجع مُعلَن عبر deficitLines — لا رفض صامت غير قابل للإطلاق.
          shaped.forEach((s, i2) => (s.run = natural[i2]!));
          patches.clear();
          if (n > 0) {
            const share = gap / n;
            arrows = spaces.map(() => share);
            arrows[n - 1] = gap - share * (n - 1);
          }
          if (justify !== undefined) justify.deficitLines++;
        } else {
          if (justify !== undefined) justify.kashidaLines++;
        }
        if (justify !== undefined && dist.capacityExceeded && n > 0) justify.deficitLines++;
      } else if (justify !== undefined && dist !== null && dist.capacityExceeded && n > 0) {
        justify.deficitLines++;
      }
      // العرض النهائي: Σ عروض الـruns (المعاد تشكيلها أو الطبيعية) + الأسهم — مصدر واحد
      if (patches.size > 0 || arrows.some((a) => a !== 0)) {
        let w = 0;
        if (lsPx === 0) {
          for (const s of shaped) w += s.run.width;
        } else {
          for (let ri2 = 0; ri2 < shaped.length; ri2++) {
            w += shaped[ri2]!.run.width + lsPx * clusterTransitions(shaped[ri2]!.run);
            if (ri2 < shaped.length - 1) w += lsPx;
          }
        }
        wFinal = w + arrows.reduce((a, b) => a + b, 0);
      }
    }
    for (let k = 0; k < spaces.length; k++) {
      const s = spaces[k]!;
      let m = arrowOf.get(s.ri);
      if (!m) {
        m = new Map();
        arrowOf.set(s.ri, m);
      }
      m.set(s.cluster, arrows[k]!);
    }

    // المحاذاة المنطقية داخل الشريط الكتابي ثم +pad.left (P12-B03 §1ج) — P12-E03:
    // فرع واعٍ بلا إسقاط صامت (justify يُطوى إلى start عند عدم التفعيل — CSS §6.4.3
    // وسلوك Blink: السطر الفائض/الأخير/بلا فرص → start).
    const effAlign = style.align === 'justify' ? 'start' : style.align;
    let xPrime: number;
    if (style.direction === 'rtl') {
      xPrime = effAlign === 'start' ? ww - wFinal : effAlign === 'center' ? (ww - wFinal) / 2 : 0;
    } else {
      xPrime = effAlign === 'start' ? 0 : effAlign === 'center' ? (ww - wFinal) / 2 : ww - wFinal;
    }
    let x = stripX0 + xPrime; // P20: أصل شريط السطر (بلا مسار ≡ pad.left بالبت)
    const glyphs: PositionedGlyph[] = [];
    const segments: LineLayout['segments'] = [];
    for (let ri = 0; ri < shaped.length; ri++) {
      const { run, runStart } = shaped[ri]!;
      // x = البداية البصرية لهذا run (الوصلة أُضيفت أسفل في الدور السابق)
      const bounds = graphemeBoundarySet(run.text);
      const patch = patches.get(ri);
      const arrowMap = arrowOf.get(ri);
      let arrowSum = 0;
      if (arrowMap) for (const v of arrowMap.values()) arrowSum += v;
      const spacedRunW =
        (lsPx === 0 ? run.width : run.width + lsPx * clusterTransitions(run)) + arrowSum;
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
        // P12-C01/D05: العنقود الأصلي عبر خريطة الرقعة (absCluster صادق — الكاشيدا
        // تشارك فهرس سابقه) والسهم على غليف الفراغ (نفس آلية lsPx حرفياً).
        const origCluster = patch !== undefined ? patch.map[g.cluster]! : g.cluster;
        const arrow = arrowOf.get(ri)?.get(origCluster) ?? 0;
        // S4-002 (إغلاق مبكر — كان من نصيب PHASE 08): yOffset يُحترم —
        // الإزاحة الرأسية للعلامة (فوق خط الأساس في فضاء الخط) تنزل من baselineY.
        // PHASE 10 (S4-003/S4-004): fontPath يُختم دائماً — layoutToSvg يستخرج
        // مسار الغليف من الخط الذي شكَّله فعلاً (وإلا رسم run احتياطي بمخط النسخ).
        const pg: PositionedGlyph = {
          x: gx + g.xOffset,
          y: baselineY - g.yOffset,
          gid: g.gid,
          absCluster: runStart + origCluster,
          advance: g.xAdvance + arrow,
          fontPath: run.fontPath,
        };
        glyphs.push(pg);
        lastPushed = pg;
        gx += g.xAdvance + arrow;
      }
      x += spacedRunW;
      if (lsPx !== 0 && ri < shaped.length - 1) {
        // وصلة الـrun التالي (شرط P11-A09/F3): تُنسب لتقدم آخر غليف هنا —
        // Σ التقدم عبر السطر = عرض السطر تماماً حتى عبر الوصلات
        if (lastPushed) lastPushed.advance += lsPx;
        x += lsPx;
      }
    }
    return { glyphs, segments, width: wFinal, baselineY, fontSize: size, text: line, logicalStart: lineOffset };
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
    widthAtLine?: (globalIdx: number) => number, // P20/ADR-0022 — مسار widthAtY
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
        lines.push({ text: '', offset: para.start, isParaEnd: true, w: 0 });
        continue;
      }
      let e = para.end;
      while (e > ink && isZeroInkAt(text, e - 1)) e--;
      const opps = breaks.soft.filter((p) => p > ink && p < e);
      // P20/ADR-0022: مؤشر السطر العالمي = أسطر ما قبل الفقرة (ثابت أثناء النداء)
      // + قطع wrapRange المحلية — العرض السطري يتقدم مع كل سطر يُبنى.
      const baseLineCount = lines.length;
      const res = await this.wrapRange(text, ink, e, opps, maxWidth, dir, size, resolved, lsEm, emergency,
        widthAtLine ? (localIdx: number) => widthAtLine(baseLineCount + localIdx) : undefined);
      // P12-E02/B05-D2: القطع تُدفع false والترقية الأخيرة بعد الدفع — المالك
      // (tryWrap) يعلّم؛ ذيول SP المستهلكة لا تُفسد العلم (آخر سطر دُفع فعلاً).
      const before = lines.length;
      for (const p of res.pieces) {
        if (p.end <= p.start) continue; // حارس (لا يحدث عملياً — ذيل صفري)
        lines.push({
          text: text.slice(p.start, p.end),
          offset: p.start,
          w: p.w,
          isParaEnd: false,
          ...(p.emergency ? { emergency: true } : {}),
        });
        maxW = Math.max(maxW, p.w);
      }
      if (lines.length > before) lines[lines.length - 1]!.isParaEnd = true;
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
    widthAt?: (localPieces: number) => number, // P20/ADR-0022 — حد سطري متغير
  ): Promise<{ pieces: { start: number; end: number; w: number; emergency?: true }[]; emergencyUsed: boolean }> {
    // P20/ADR-0022: الحد الحاكم للسطر الجاري — عند مسار الشكل يُشتق من فاصل
    // السطر (يتقدم مع كل قطعة تُبنى)؛ بلا مسار ≡ maxWidth حرفياً (هوية بالبت).
    const limit = () => (widthAt ? widthAt(pieces.length) : maxWidth);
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
    const pieces: { start: number; end: number; w: number; emergency?: true }[] = [];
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
          if (acc + a.trim > limit()) break;
          best = j;
          acc += a.full;
          j++;
        }
        // تحقق مقتطعي نهائي — المرجع (شذوذ kern عبر الوصلات: تراجع جزء، محدود عملياً)
        while (best >= 0) {
          const a = await atom(best);
          const exact = best === i ? a.trim : await this.measure(text.slice(cuts[i]!, a.trimEnd), size, dir, resolved, 0);
          bestW = exact;
          if (exact <= limit() || best === i) break;
          best--;
        }
      } else {
        let j = i;
        while (j < cuts.length - 1) {
          const a = await atom(j);
          const cand = await this.measure(text.slice(cuts[i]!, a.trimEnd), size, dir, resolved, lsEm);
          if (cand > limit()) break;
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
          // P20: قطع الشطر الطارئ أسطر كاملة — مؤشر السطر يتقدم معها (نفس الجدارة).
          const sub = await this.wrapRange(text, cuts[i]!, a.trimEnd, bps, maxWidth, dir, size, resolved, lsEm, false,
            widthAt ? (m: number) => widthAt(pieces.length + m) : undefined);
          // P12-C05/E01: أسطر الشطر الطارئ تُوسم — لا تُضبط أبداً (الضحية لا تُجمّل)
          pieces.push(...sub.pieces.map((p) => ({ ...p, emergency: true as const })));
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
    const issues: ValidationIssue[] = [
      ...validateTextBox(box),
      ...validateStyleFields(st),
      ...validatePaddingVsBox(box, st),
    ];
    if (issues.length > 0) return { kind: 'invalid', issues };

    // 2) الأصل محفوظ؛ المنطقي = تعقيم حدود + NFC (FR-T4-002 — بداية إغلاق S4-012)
    // P15 (C01-3ب · ADR-0017 · B01-10): سياسة الأرقام — رؤية مشتقة عند التنضيد
    // حصراً (النص المخزن لا يُمسّ). التحويل 1:1 حافظ للطول **يتنقل مع NFC**
    // (قياس A04 §1: الهوية على الأرقام في النظامين — NFC(apply(x)) ≡ apply(NFC(x)))
    // فخريطة logicalToOriginal تبقى صادقة موضعياً، والمصب كله يرى المحوَّل
    // («القياس يقيس ما سيُرسم»). الغياب ≡ preserve ≡ هوية بالبت (كناري c79bc61b).
    // موضع البوابة أعلاه يسبق الغرس: قيمة فاسدة تُرفض قبل أي تحويل (C01-9).
    const policy = st.digitPolicy ?? 'preserve';
    const input = policy === 'preserve' ? text : applyDigitPolicy(text, policy);
    const src = normalizeTextSource(input);
    const cls = classifyText(src.logical);
    if (cls.cls === 'empty') {
      // NEW-03-02: نص فارغ/فراغات فقط → ناتج معلن، حجم الخط كما هو (لا autofit، لا حفظ تصغير)
      return { kind: 'empty', fontSize: st.fontSize };
    }
    if (cls.cls === 'invalid') return { kind: 'invalid', issues: cls.issues };

    // PHASE 10 (S4-003): حل الخط مرة واحدة من fontFamily — autofit يرى نفس
    // الخط/الميزات/المحاور التي سيرسمها layoutLine (وإلا انحرف البحث الثنائي).
    const resolved = this.resolveShaping(st);
    // ── PHASE 12 (P12-B03/B07/E06): الشريط الكتابي + حل lineHeight مرة واحدة قبل
    // fits/lineH — العامل em لا يعتمد على الحجم (B07-D1: مرة واحدة تكفي عبر بحث
    // autofit كاملاً)؛ نداء fontMetrics المرفوع هنا هو الوحيد في الاستدعاء (كاش
    // الخطوط يجعله مجانياً). مقاييس 'normal' من الخط الأساسي المحلول حصراً (CSS:
    // صندوق السطر من أول خط متاح للعنصر — لا خطوط احتياط الـruns). ──
    const pad: Padding = st.padding ?? { top: 0, right: 0, bottom: 0, left: 0 };
    const ww = box.w - (pad.left + pad.right);
    const wh = box.h - (pad.top + pad.bottom);
    const metrics = await this.shaper.fontMetrics(resolved.path);
    const lhEm = resolveLineHeightEm(st.lineHeight, metrics);
    // ── PHASE 20 (ADR-0022 · عقد A06/C02 «widthAtY بدلالة min-ink حصراً»): مسار الشكل ──
    // shapeProfile بياناتٍ في النمط يفعّل اللف بفاصل سطري متغير **مع توسيط كتلة
    // الأسطر رأسياً داخل الشريط** (KŌMA/Koharu): الأشكال تضيق عند الطرفين فبداية
    // الكتلة عند pad.top تجعل السطر الأول شبه بلا عرض (تدهور مقيس بالمسبار) —
    // التوسيط يضع الأسطر في بطن الشكل العريض. نطاق السطر k = [blockTop + k·lineH,
    // blockTop + (k+1)·lineH] ∩ الشريط، والفاصل الحاكم = تقاطع عيناته عند خطوة
    // الشبكة نفسها (bandInterval — الطرفان مشمولان) بعد قصص الحشيات بعدياً من
    // حافتي الشكل. تمريرات حتمية لكل حجم: لف تقديري بأوسع وتر (عينات الشبكة على
    // الشريط) ⇒ n₁ ← توسيط الكتلة ← اللف بالبانديات؛ عدم استقرار n يُعاد بتمريرة
    // إضافية (ثلاث حدّاً) ثم قبول صادق. الغياب ≡ المسار القائم بالبت (كناري T3-55).
    const profile = st.shapeProfile;
    const wtyGrid = boundedGrid(Math.min(box.w, box.h));
    // أوسع وتر للشكل داخل الشريط بعد الحشيات (تمريرة التقدير + باند الانحطاط الموحّد)
    let shapeMaxW = 0;
    let uniformBand: WritableInterval = { x0: 0, x1: 0 };
    if (profile) {
      const nSamp = Math.max(2, Math.ceil(wh / wtyGrid));
      for (let j = 0; j < nSamp; j++) {
        const y = pad.top + (wh * j) / (nSamp - 1);
        const iv = widthAtY(profile, y, box);
        const x0 = Math.max(iv.x0, 0) + pad.left;
        const x1 = iv.x1 - pad.right;
        if (x1 - x0 > shapeMaxW) { shapeMaxW = x1 - x0; uniformBand = { x0, x1 }; }
      }
      if (shapeMaxW < 1) { // شكل منحل/بلا حبر أفقي — حدّ أدنى حتمي
        shapeMaxW = 1;
        uniformBand = { x0: (box.w - 1) / 2, x1: (box.w + 1) / 2 };
      }
    }
    /** توسيط الكتلة: قمة كتلة الأسطر داخل الشريط (تجاوز الارتفاع ⇒ محاذاة أعلى). */
    const blockTopOf = (nLines: number, sz: number): number =>
      pad.top + Math.max(0, (wh - nLines * sz * lhEm) / 2);
    const lineBandOf = (top: number, k: number, sz: number): WritableInterval | null => {
      if (!profile) return null;
      const lh = sz * lhEm;
      const yTop = top + k * lh;
      const yBottom = Math.min(yTop + lh, pad.top + wh);
      const iv = bandInterval(profile, yTop, yBottom, box, wtyGrid);
      return { x0: iv.x0 + pad.left, x1: iv.x1 - pad.right };
    };
    const lineWidthAt = (top: number, k: number, sz: number): number => {
      const b = profile ? lineBandOf(top, k, sz) : null;
      return b ? Math.max(0, b.x1 - b.x0) : ww;
    };
    // PHASE 11: فرص UAX#14 مستقلة عن الخط والحجم (P11-A04) — تُحسب مرة
    // واحدة لكل استدعاء وتُعاد عبر بحث autofit كاملاً (متغير محلي — لا حالة مشتركة)
    const breaks = computeBreaks(src.logical);
    const lsEm = st.letterSpacing;
    // shrink-first (قرار A03/A05): بحث autofit بلا كسر طارئ — التصغير أولاً،
    // والكسر عند حدود العناقيد عند الحضيض فقط. المسار الثابت يكسر مباشرة.
    // P20/ADR-0022: كل محاولة تحمل موضع الكتلة (blockTop — التوسيط) وباندياتها
    // (bandAt/widthAt) — fits والحكم النهائي والتخطيط يقرأون من المحاولة نفسها
    // فبرهان fits ⇒ ¬overflow سطري قائم، والانحطاط الموحد يوصّل نفس العقد للثلاثة.
    type SizeAttempt = {
      lines: WrapLine[]; maxW: number; emergencyBreaks: boolean;
      blockTop: number;
      /** باند السطر k بعد الحشيات — null ≡ الشريط الموحد القائم (بلا مسار شكل). */
      bandAt: (k: number) => WritableInterval | null;
      /** عرض الباند (يستقرئه fits السطري والحكم النهائي). */
      widthAt: (k: number) => number;
      /** P20 (صدق الحكم): محاولة منحطة — الكتلة لا تُرتَّب داخل الشكل رأسياً؛
       *  اللف الموحّد محتفٍ للعرض لكن الحكم فيض صادق ولا تُقبل في fits أبداً. */
      degraded?: true;
    };
    const trySize = async (size: number, emergency: boolean): Promise<SizeAttempt> => {
      if (!profile) {
        const a = await this.tryWrap(src.logical, ww, st.direction, size, resolved, breaks, lsEm, emergency);
        return { ...a, blockTop: pad.top, bandAt: () => null, widthAt: () => ww };
      }
      /** الانحطاط المحافظ (مقيس بالمسبار): الكتلة لا تتسع رأسياً عند هذا الحجم
       *  (تقدير أوسع وتر أو شظايا البانديات تجاوزت الشريط) — البانديات عند أطراف
       *  الشكل شبه صفرية فتتدهور الأسطر لشظايا قزمية (47 سطراً مقيسة). اللف
       *  والباند موحّدان بأوسع وتر عند موضع أوسع عينة، الكتلة محاذاة-أعلى، والفيض
       *  الرأسي معلَن — منوال المسار القائم؛ المسح يواصل النزول حتى حجم تتسع فيه
       *  الكتلة فتنشط البانديات السطرية. */
      const uniformDegradation = async (): Promise<SizeAttempt> => {
        const a = await this.tryWrap(src.logical, shapeMaxW, st.direction, size, resolved, breaks, lsEm, emergency);
        return {
          ...a,
          blockTop: blockTopOf(a.lines.length, size),
          bandAt: () => uniformBand,
          widthAt: () => shapeMaxW,
          degraded: true,
        };
      };
      const est = await this.tryWrap(src.logical, shapeMaxW, st.direction, size, resolved, breaks, lsEm, false);
      if (est.lines.length * size * lhEm > wh + 0.001) return uniformDegradation();
      let top = blockTopOf(est.lines.length, size);
      let attempt = await this.tryWrap(src.logical, ww, st.direction, size, resolved, breaks, lsEm, emergency,
        (k: number) => lineWidthAt(top, k, size));
      for (let pass = 0; pass < 2; pass++) {
        if (attempt.lines.length * size * lhEm > wh + 0.001) return uniformDegradation();
        const topNext = blockTopOf(attempt.lines.length, size);
        if (topNext === top) break;
        top = topNext;
        attempt = await this.tryWrap(src.logical, ww, st.direction, size, resolved, breaks, lsEm, emergency,
          (k: number) => lineWidthAt(top, k, size));
      }
      if (attempt.lines.length * size * lhEm > wh + 0.001) return uniformDegradation();
      return {
        ...attempt,
        blockTop: top,
        bandAt: (k: number) => lineBandOf(top, k, size),
        widthAt: (k: number) => lineWidthAt(top, k, size),
      };
    };

    let size = st.fontSize;
    const firstAttempt = await trySize(size, !st.autofit);
    let chosen: SizeAttempt = firstAttempt; // P20 — المحاولة المختارة (بانداتها وموضع كتلتها)
    let lines = firstAttempt.lines;
    let emergencyBreaks = firstAttempt.emergencyBreaks;
    // P23/PL3-094: fits كان أعمى عن العرض — كان يقبل حجماً كلماته أعرض من الصندوق
    // (fs33 في صندوق لا يتسع إلا لـ 8-10). الآن العرض الفعلي الأقصى شرط أيضاً.
    // P11-A06: mw > 0 — عرض متحلل (تباعد سالب مفرط) ليس «ملاءمة» (صدق NEW-03-01).
    const fits = (a: SizeAttempt, sz: number) => {
      // P20/ADR-0022 (صدق الحكم): المحاولة المنحطة لا تُلائم أبداً — الكتلة خارج
      // الترتيب الرأسي الممكن للشكل؛ المسح يواصل النزول (والبند المنحط المختار
      // عند الحضيض يُعلي الفيض صادقاً في الحكم النهائي).
      if (a.degraded === true) return false;
      // P12-B04: ε الموحد 0.001 على المقارنات — الثابتة fits ⇒ ¬overflow ∧ ¬visualOverflow
      // تصير مبرهنة (لا كذب ملاءمة في شريط 0.0005). P12-B01: الشرط الحبري بالصيغة
      // المغلقة (حد hhea) — رتابة البحث محفوظة بلا أي افتراض جديد (B04 §3)؛ لا
      // glyphExtents مقيسة داخل fits أبداً (تكسر الرتابة — مرفوضة هناك).
      // P20/ADR-0022: على مسار الشكل المحقق سطري — كل سطر ضد بانده عند موضع
      // الكتلة نفسه (يتسق مع الحكم النهائي) + صمّام الصندوق المطلق؛ بلا مسار بالبت.
      const ls = a.lines;
      const mw = a.maxW;
      const height = ls.length * sz * lhEm;
      if (!(height <= wh + 0.001 && ls.length > 0 && mw > 0)) return false;
      if (profile) {
        if (mw > box.w + 0.001) return false;
        for (let k = 0; k < ls.length; k++) {
          if (ls[k]!.w > lineWidthAt(a.blockTop, k, sz) + 0.001) return false;
        }
        return inkHeightOf(ls.length, sz, lhEm, metrics) <= wh + 0.001;
      }
      return mw <= ww + 0.001 && inkHeightOf(ls.length, sz, lhEm, metrics) <= wh + 0.001;
    };
    let autofitProbes: number | undefined; // P20 — ملاحظ على مسار الشكل حصراً (بقية النواتج بالبت)
    if (st.autofit && !fits(firstAttempt, size)) {
      if (profile) {
        // ── PHASE 20 (عقد C02 §2 — التجميد:137): المسح الهابط −1px بسقف 64 مسبراً ──
        // رتابة الفيض تكسر بنيوياً مع العرض السطري المتغير (هو سبب استبدال الثنائي)؛
        // النزول من الأعلى يلتقط أول حجم يلائم (KŌMA/Koharu — أفضل قراءة)، والمدى
        // الأعرض من 64 يوسّع الخطوة (تفاوت دقة معلَن عند المدى الهائل — first-fit
        // أدنى مثالية مقاساً لا مبررَ بديل له). lo مسبار ختامي حصراً إن لم يُستنفد السقف.
        const lo = Math.max(4, Math.min(st.minFontSize, st.fontSize));
        const hi = st.fontSize;
        const step = Math.max(1, Math.ceil((hi - lo + 1) / AUTOFIT_MAX_PROBES));
        let probes = 1; // المحاولة الأولى (hi) محسوبة أعلاه — داخل السقف
        let best: SizeAttempt | null = null;
        let bestSize = lo;
        for (let s = hi - step; s > lo && probes < AUTOFIT_MAX_PROBES; s -= step) {
          probes++;
          const attempt = await trySize(s, false);
          if (fits(attempt, s)) { bestSize = s; best = attempt; break; }
        }
        if (best === null && probes < AUTOFIT_MAX_PROBES) {
          probes++; // lo دائماً مسباراً أخيراً (قد تفوته الخطوة) — الحضيض الصادق
          const attempt = await trySize(lo, false);
          if (fits(attempt, lo)) { bestSize = lo; best = attempt; }
        }
        size = best ? bestSize : lo;
        if (best) {
          lines = best.lines;
          chosen = best;
          emergencyBreaks = false;
        } else {
          // لا حجم يُلائم دون كسر — التخطيط عند الحضيض مع الطوارئ (علم صادق)
          const floor = await trySize(size, true);
          lines = floor.lines;
          chosen = floor;
          emergencyBreaks = floor.emergencyBreaks;
        }
        autofitProbes = probes;
      } else {
      // بحث ثنائي [minFontSize .. fontSize] — بلا طوارئ (التصغير أولها)
      let lo = Math.max(4, Math.min(st.minFontSize, st.fontSize));
      let hi = st.fontSize;
      let best = lo;
      let bestAttempt: SizeAttempt | null = null;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        const attempt = await trySize(mid, false);
        if (fits(attempt, mid)) {
          best = mid;
          bestAttempt = attempt;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      size = best;
      if (bestAttempt) {
        lines = bestAttempt.lines;
        chosen = bestAttempt;
        emergencyBreaks = false;
      } else {
        // لا حجم يُلائم دون كسر — التخطيط عند الحضيض مع الطوارئ (علم صادق)
        const floor = await trySize(best, true);
        lines = floor.lines;
        chosen = floor;
        emergencyBreaks = floor.emergencyBreaks;
      }
      }
    }
    const lineH = size * lhEm;
    // STAGE 04 · PHASE 08 (إغلاق نصف S4-013): خط الأساس مقياسي — صعود الخط من
    // hhea (hExtents عند التحميل) عبر firstBaselineOffset بنمط CSS half-leading
    // مع تحوّط. كان الثابت السحري 0.8×lineH أعمى عن الخط: يضع النسخ ~0.09em تحت
    // صعوده الحقيقي (1.374em) ويغرق خط الأساس ~0.21em تحت صعود النسخ (1.069em). الأسطر التالية تضيف lineH كما هو.
    // PHASE 08: المقاييس من الخط المحلول (لا خط المُنشئ — Sans له hhea مختلف).
    // P20/ADR-0022: مسار الشكل يبدأ من موضع الكتلة الموسّطة (chosen.blockTop)؛
    // بلا مسار ≡ pad.top بالبت (المسار القائم).
    const firstBaseline = chosen.blockTop + firstBaselineOffset(metrics, size, lineH);
    const laid: LineLayout[] = [];
    // PHASE 10 (S4-004): جامع التوفو — يمتلئ عبر الأسطر ويُحصد أدناه
    const tofu: TofuCollector = { count: 0, codepoints: new Set(), fontTried: new Set(), fellBack: false, warnings: [] };
    // P12-E07: عدّادات الضبط — تُخيط عبر الأسطر وتُحصد في الإعلانات أدناه
    const justify: JustifyStats = { kashidaLines: 0, deficitLines: 0, unexpandableLines: 0 };
    for (let i = 0; i < lines.length; i++) {
      // P20/ADR-0022: باند السطر (فاصله بعد الحشيات) على مسار الشكل حصراً —
      // المحاذاة/الضبط داخل الباند لا داخل ww الموحّد؛ بلا مسار ≡ undefined بالبت.
      const band = profile ? chosen.bandAt(i) : undefined;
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
          justify,
          lines[i]!.isParaEnd,
          lines[i]!.emergency === true,
          band ?? undefined,
        ),
      );
    }
    const heightPx = lines.length * lineH;
    // P12-B04: الإطار writable + ε الموحد — بعد fits الحبري لا يكذب العلم أبداً.
    // P20/ADR-0022: على مسار الشكل الفيض الأفقي **سطري** — كل سطر ضد بانده لا
    // ضد ww الموحّد (الطوارئ/الكلمة الأعرض من باندها يُعلن صادقاً)؛ بلا مسار بالبت.
    const overflow =
      heightPx > wh + 0.001 ||
      chosen.degraded === true ||
      laid.some((l, i) => l.width > chosen.widthAt(i) + 0.001);
    // P12-B01/E05: الحبر الصادق (إغلاق S4-013) — قاع الحبر من قمة الصندوق الكامل
    // (يشمل pad.top) فيتيح للمستهلك المستويين: الفيض على الشريط الكتابي والقصّ الفعلي.
    const descPx = (-metrics.descender / metrics.upem) * size;
    const inkBottomPx = laid.length > 0 ? laid[laid.length - 1]!.baselineY + descPx : undefined;
    const visualOverflow = inkBottomPx !== undefined && inkBottomPx > pad.top + wh + 0.001;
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
    // P12-F06-D5: تحذير العائلة المجهولة مرة لكل layout() لا لكل run توفو —
    // إزالة الازدواج (IMPL-3 رصد «مرحبا Ŋ مرحبا Ŋ» يكرره مرتين).
    fontWarnings.push(...new Set(tofu.warnings));
    // P12-E07: إعلانات الضبط مجمّعة (سطر واحد لكل رمز بعدّاد <n>) — الطوارئ وخواتيم
    // الفقرات خارج البوابة أصلاً فلا تدخل العدّادات أبداً؛ التراجع مُعلَن (R3/J02).
    if (st.align === 'justify') {
      if (justify.kashidaLines > 0) fontWarnings.push(`KASHIDA_JUSTIFIED_LINE:${justify.kashidaLines}`);
      if (justify.deficitLines > 0) fontWarnings.push(`KASHIDA_JUSTIFY_DEFICIT:${justify.deficitLines}`);
      if (justify.unexpandableLines > 0) {
        fontWarnings.push(`JUSTIFY_LINE_UNEXPANDABLE:${justify.unexpandableLines}`);
      }
    }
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
      ...(autofitProbes !== undefined ? { autofitProbes } : {}),
      ...(emergencyBreaks ? { emergencyBreaks: true } : {}),
      ...(inkBottomPx !== undefined ? { inkBottomPx } : {}),
      ...(visualOverflow ? { visualOverflow: true } : {}),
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
  // PHASE 14 (PL3-094-fix — ADR-0016): كان clip-path يُعلَّق على كل <path> متحوَّل
  // فيُفسَّر المستطيل في فضاء الغليف الخام (وحدات خط، y سالب) فيقصّ 100% من الحبر —
  // التصدير منذ P23 كان بلا نص أصلاً (اكتشاف P14-A06). الإصلاح: قصّ على <g> حاضنة
  // بلا تحويل — مُقيس 0→2,906 بكسل على box 300×120 (D05 30/30)؛ بلا clip ⇒ هوية بالبت.
  let clipId: string | null = null;
  if (opts.clip) {
    clipId = `zc${layoutToSvgClipCounter++}`;
    paths.push(
      `<defs><clipPath id="${clipId}"><rect x="${x0}" y="${y0}" width="${opts.clip.w}" height="${opts.clip.h}"/></clipPath></defs><g clip-path="url(#${clipId})">`,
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
        `<path d="${escapeXml(d)}" fill="${escapeXml(color)}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(1 -1)"/>`,
      );
    }
  }
  if (clipId) paths.push('</g>');
  return `<svg xmlns="http://www.w3.org/2000/svg">${paths.join('')}</svg>`;
}

let layoutToSvgClipCounter = 0;

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
