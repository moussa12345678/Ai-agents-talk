// نموذج بيانات النص الموحد — STAGE 04 · PHASE 05 (ADR-0008 الأساس النوعي)
// الفصل الذي لا يجوز طيه أبداً (NFR-T4-002):
//   النص الأصلي (original) → النص المنطقي (logical/NFC) → Bidi Runs → الغليفات المتشكلة → التخطيط → العرض.
// كل غليف يحمل absCluster: فهرس UTF-16 مطلق في النص المنطقي (إصلاح S4-005 —
// كانت العناقيد نسبية للـ run و BidiRun.start يُهدر، فلا خريطة نص↔غليف للمؤشر/الاختبار).
// P15 (C01-3/7): حقلا النمط الجديدان — DigitPolicy من الوحدة النقية، TextOrientation
// من المجال (types.ts:19 — نفس مصدر استيراد TextStyle).
import type { TextStyle, TextOrientation } from '../domain/types';
import { DEFAULT_TEXT_STYLE } from '../domain/types';
// P15 (C01-3 · B01-3): سياسة نظام الأرقام — الوحدة المجالية النقية (CP0 · S01).
import type { DigitPolicy } from '../domain/digits';
import type { TextEffectStack } from '../editor/ballon';
import type { WritableShape } from './bubbleShape'; // P20/ADR-0022 — type-only (لا دورة زمنية: bubbleShape يستورد Padding نوعاً فقط)
import { normalizeEffectStack } from './effectsContract';
import type { ValidationIssue } from '../domain/validation';
import { sanitizeText, LINE_HEIGHT_MIN, LINE_HEIGHT_MAX } from '../domain/validation';
import { normalizeWithMap } from '../domain/unicode';

/** نسخة المحرك — مفتاح جزئي لكل كاش/حتمية (NFR-T4-001)
 *  stage4-1.1.0 (PHASE 08): أساس السطر أصبح مقياسياً (خط الأساس = صعود الخط من hhea عبر
 *  hExtents) بدل الثابت السحري 0.8 — إصدار كاش جديد كي لا تختلط هندسة y القديمة/الجديدة.
 *  stage4-1.2.0 (PHASE 10): حل الخط بعائلة + سلسلة احتياطية لكل run — نصوص كانت tofu
 *  (gid 0) قد تُشكَّل الآن بخط بديل فتتغير أغلفة اللف/الautofit لنفس المفتاح.
 *  stage4-1.3.0 (PHASE 11): كسر الأسطر UAX#14 (@cto.af/linebreak — ADR-0013) — مواضع
 *  اللف لنفس (نص، خط، نمط) تغيّرت جذرياً (ZWSP/NBSP/شرطة/كنشوك/طوارئ) + استهلاك
 *  letterSpacing (كسر em بين العناقيد).
 *  stage4-1.4.0 (PHASE 12 — ADR-0014): محرك الفقرات والتنضيد — الضبط justify
 *  بشريحتين (فراغات متساوية بسقف مشروط ثم كاشيدا U+0640 مُدرجة في نسخة مشكولة
 *  per-run داخل layoutLine بعد تجميد اللف، بخريطة تعويض عناقيد صادقة absCluster)،
 *  وlineHeight:'normal' (استهلاك lineGap الوحيد المشروع)، وfits الحبري بالصيغة
 *  المغلقة + visualOverflow/inkBottomPx معلنين، وpadding مستهلكاً هندسياً (الشريط
 *  الكتابي ww/wh في اللف/خط الأساس/المحاذاة/الأعلام — padding=0 مطابق بالبت ل1.3.0)،
 *  وmeasure واعية بالسلسلة الاحتياطية (إغلاق F4).
 *  stage4-1.5.0 (PHASE 15 — ADR-0017): سلسلة احتياط افتراضية ['Noto Sans SC']
 *  في resolveShaping عند غياب style.fallbacks — نصوص CJK كانت tofu (gid 0) قد
 *  تُشكَّل الآن بالخط المضمّن فتتغير أغلفة اللف/الautofit لنفس المفتاح (عين علة
 *  stage4-1.2.0 حرفياً — نمط الرفع الموثق الوحيد الموجب؛ C01-4).
 *  stage4-1.6.0 (PHASE 20 — ADR-0022): مسار widthAtY — shapeProfile يحوّل اللف
 *  لعرض سطري متغير (bandInterval) والمسح الهابط يحل محل الثنائي على مسار الشكل
 *  فقط؛ غياب shapeProfile ≡ المسار القديم بالبت (لا انزياح للكوربوس القائم).
 *  الرفع يفصل ذاكرات إعادة البناء (FR-T4-016) فالأسطر المخلّفة قبل 20 لا تُخلَط. */
export const ENGINE_VERSION = 'stage4-1.6.0';

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * نمط التنضيد الموحد: امتداد TextStyle المجال (13 مفتاحاً قائمة) بحقول المراحل
 * اللاحقة كخيارات اختيارية — القيم الغائبة تُدمج من DEFAULT_TYPESET_STYLE:
 *   padding (PHASE 12/13) · effects (PHASE 14) · fallbacks (PHASE 10)
 */
export interface TypesetStyle extends TextStyle {
  padding?: Padding;
  effects?: TextEffectStack;
  /** سلسلة الخطوط الاحتياطية (عائلات — PHASE 10، S4-004): عند توفو في run يُعاد
   *  تشكيله بالتالي بالترتيب. تدخل styleHash (جزء من ...core منذ P05). */
  fallbacks?: string[];
  /** سقف كاشيدات الكلمة الواحدة في الضبط justify (PHASE 12 — ADR-0014): عدد صحيح
   *  [1..8]، غيابه = 2 (مراجعة P12-A05: واحدة لكل كلمة افتراضياً — alreq §7.2.5 —
   *  والثانية عبر ملء متدرّج رتبياً water-filling). يدخل styleHash تلقائياً (...core). */
  kashidaMaxPerWord?: number;
  /** سقف كاشيدات السطر الواحد في الضبط justify (PHASE 12): عدد صحيح [1..64]،
   *  غيابه = بلا سقف عملي. يدخل styleHash تلقائياً (...core). */
  kashidaMaxPerLine?: number;
  /** ميزات OpenType للتشكيل: وسم ← قيمة (0=إيقاف، 1=تشغيل، n=بديل) — PHASE 09
   *  (FR-T4-005، ADR-0011). الغائب = الميزات الافتراضية الكاملة (سلوك اليوم).
   *  يدخل styleHash تلقائياً (يبقى في ...core — JSON.stringify يسقط undefined
   *  فبصمة المسار الافتراضي لا تتغير بتاتاً). */
  features?: Record<string, number>;
  /** محاور الخط المتغير: وسم ← قيمة (PHASE 10 — NEW-03-06، ADR-0012). القيم
   *  موثوقة من المحرك: HarfBuzz يثبّتها إلى [min,max] للمحور بدقة (سلوك
   *  مطابق للمواصفة — تحقق P10-A04)؛ والمحاور المجهولة يتجاهلها HB بصمت. */
  variations?: Record<string, number>;
  /** وزن الخط (محور wght) — الصيغة الدلالية للمحور الأهم (FR-T4-006 profiles:
   *  family/weight/style/size). الأولوية: variations.wght الصريح > fontWeight > bold. */
  fontWeight?: number;
  /** سياسة نظام الأرقام (PHASE 15 — FR-T4-011 · B01-3): 'preserve' امتناع،
   *  'arabic-indic' غربية→هندية، 'western' العكس — رؤية مشتقة عند التنضيد
   *  حصراً (النص المخزن لا يُمسّ؛ الحلّ الوحيد layout.ts:902). الغياب =
   *  preserve دلالةً لا قيمةً. يدخل styleHash تلقائياً (يبقى في ...core —
   *  JSON.stringify يسقط undefined فبصمة المسار الافتراضي لا تتغير بتاتاً —
   *  قياس B03 §2/C02 §12: الغائب c79bc61b بالبت). */
  digitPolicy?: DigitPolicy;
  /** ملف الشكل القابل للكتابة (PHASE 20 — ADR-0022 · عقد A06/C02 «بيانات لا
   *  closures»): يفعّل مسار widthAtY — اللف عند عرض سطري متغير (bandInterval:
   *  تقاطع عينات نطاق السطر) والمسح الهابطل بدل البحث الثنائي (رتابة الفيض
   *  تكسر بنيوياً — التجميد:137). **إحداثيات نسبية للصندوق الممرر للمحرك**
   *  (المتصل يزيح بمقدار −box.x/−box.y — effectAwareProfile)؛ الحشيات تُقرص
   *  بعدياً من فاصل الشكل لا من حواف الصندوق. الغياب ≡ مسار الحشية الرباعية
   *  الموجود بالبت (كناري الهوية في الكوربوس T3-55). يدخل styleHash تلقائياً
   *  (...core — JSON.stringify يسقط undefined فبصمة الأساليب الخالية ثابتة) —
   *  عقد «دخول shapeProfile في cacheKey (بيانات لا closures)» حرفياً. */
  shapeProfile?: WritableShape;
  /** الاتجاه الرأسي (PHASE 15 — B03 §التوصية): عقد نمط محفوظ ومتجاهَل حتمياً —
   *  المحرك أفقي بنيوياً (صفر كلمة vertical في typesetting — B03). الغياب =
   *  أفقي، ويوم يهبط محرك عمودي فعلي (FR-T4-012) تنزاح البصمة شرعياً.
   *  يدخل styleHash تلقائياً (...core — JSON.stringify يسقط undefined).
   *  صفر كاتبين من region.orientation: ختمه ينزاح بصمة كتل بلا رسم مختلف
   *  (B03-M3: 'vertical' d8bd74bd · 'horizontal' المجسد 39ef7023 مرفوض). */
  orientation?: TextOrientation;
}

export const DEFAULT_TYPESET_STYLE: TypesetStyle = DEFAULT_TEXT_STYLE;

/** مقاييس الخط من جدول hhea (وحدات الخط عند upem — STAGE 04 · PHASE 08، إغلاق نصف S4-013):
 *  تُلتقط من hExtents عند تحميل الخط (قبل أي setScale — القيم تتبع المقياس الجاري!).
 *  descender ≤ 0 دائماً وفق اصطلاح hhea. */
export interface FontMetrics {
  upem: number;
  ascender: number;
  descender: number;
  lineGap: number;
}

/** إزاحة خط الأساس للسطر الأول داخل ارتفاع السطر — نمط CSS half-leading مع تحوّط:
 *  صعود كامل + نصف الفائض (وإن سال الفائض فالصعود يطغى — خطوط hhea أكبر من lineHeight).
 *  الأسطر التالية تضيف lineH لكل سطر. دالة نقية قابلة للاختبار بلا WASM. */
export function firstBaselineOffset(m: FontMetrics, sizePx: number, lineH: number): number {
  const ascPx = (m.ascender / m.upem) * sizePx;
  const descPx = (-m.descender / m.upem) * sizePx;
  return ascPx + Math.max(0, (lineH - ascPx - descPx) / 2);
}

/** قيمة lineHeight المجالية: رقمي = مضاعف em | 'normal' = امتداد hhea الكامل
 *  (PHASE 12 — قرار P12-B02/B07: الاستهلاك الوحيد المشروع لlineGap هو دلالة CSS
 *  normal — الرقمي لا يرى gap أبداً). */
export type LineHeightValue = number | 'normal';

/** المضاعف الفعلي (em): الرقمي كما هو؛ 'normal' = (asc + gap + |desc|)/upem من hhea
 *  للخط الأساسي المحلول (لا خطوط احتياط الـruns — صندوق السطر من أول خط متاح للعنصر
 *  في CSS). حزام [LINE_HEIGHT_MIN, MAX] لخط hhea مُتلف فقط — دفاع لا يُبلغ عملياً.
 *  دالة نقية قابلة للاختبار بلا WASM (نمط firstBaselineOffset). */
export function resolveLineHeightEm(lh: LineHeightValue, m: FontMetrics): number {
  if (lh !== 'normal') return lh;
  const em = (m.ascender + m.lineGap - m.descender) / m.upem;
  return Math.min(Math.max(em, LINE_HEIGHT_MIN), LINE_HEIGHT_MAX);
}

/** ارتفاع الحبر الفعلي لكتلة أسطر (PHASE 12 — P12-B01/B04): firstBaselineOffset
 *  + (n−1)·lineH + descPx — الصيغة المغلقة بحد hhea للخط الأساسي (متسقة مع
 *  inkBottomPx = pad.top + inkHeightOf). تخدم fits الحبري والإعلان والوكيل.
 *  قيد موثق: حد hhea متحفّظ (الحبر النموذجي ~77–87% منه) — رتابة البحث الثنائي
 *  تُحفظ حصراً لأنها صيغة مغلقة (لا glyphExtents مقيسة داخل fits أبداً — P12-B04). */
export function inkHeightOf(
  n: number,
  sizePx: number,
  lhEm: number,
  m: FontMetrics,
): number {
  const lineH = sizePx * lhEm;
  return firstBaselineOffset(m, sizePx, lineH) + (n - 1) * lineH + (-m.descender / m.upem) * sizePx;
}

/** المصدر النصي: الأصل محفوظ لا يُمس، والمنطقي = أصل معقَّم + NFC مع خريطة النطاقات الأصلية (FR-T4-002 — إغلاق S4-012) */
export interface TextSource {
  original: string;
  logical: string;
  form: 'NFC';
  /** لكل وحدة UTF-16 منطقية: نطاق عنقودها في الأصل [بداية، نهاية) — تنقّل المؤشر بين الطبقتين */
  logicalToOriginal: Array<[number, number]>;
}

/** سياسة التطبيع غير المدمرة: NFC لكل عنقود + خريطة المنطقي←الأصل، والأصل يبقى باقياً كما ورد */
export function normalizeTextSource(text: string): TextSource {
  const sanitized = sanitizeText(text);
  const { logical, logicalToOriginal } = normalizeWithMap(sanitized);
  return { original: text, logical, form: 'NFC', logicalToOriginal };
}

// ---------------------------------------------------------------------------
// طبقة المحرك — الأنواع تنتقل هنا لتصبح مشتركة بين main/renderer (عقد text:layout
// في PHASE 17 يحملها عبر IPC؛ إعادة التصدير من ملفات المحرك تحفظ التوافق).
// ---------------------------------------------------------------------------

export interface LayoutBox {
  w: number;
  h: number;
}

/** Run اتجاهي — start فهرس UTF-16 مطلق في النص المنطقي (كان نسبياً للسطر — عيب S4-005) */
export interface BidiRun {
  text: string;
  dir: 'rtl' | 'ltr';
  start: number;
}

export interface ShapedGlyph {
  gid: number;
  /** عنقود الغليف — إزاحة UTF-16 داخل نص الـ run (نسبي للمحرك؛ المطلق في PositionedGlyph) */
  cluster: number;
  xAdvance: number;
  xOffset: number;
  yOffset: number;
}

export interface ShapedRun {
  glyphs: ShapedGlyph[];
  width: number;
  direction: 'rtl' | 'ltr';
  text: string;
  /** مسار الخط الذي شكَّل هذا الـrun (PHASE 10 — S4-003/S4-004): تمييز مسارات
   *  الغليفات في العرض عند التسلسل الاحتياطي. اختياري توافقاً مع البُنى القديمة. */
  fontPath?: string;
}

/** غليف موضوع — absCluster فهرس UTF-16 مطلق في النص المنطقي (خريطة المؤشر/الاختبار).
 *  PHASE 11: advance = التقدم الفعلي (xAdvance + تباعد الحد الذي يليه إن وُجد) —
 *  x_i + advance_i = x_{i+1} وغليف السطر الأخير ينتهي عند نهاية السطر بلا حاشية. */
export interface PositionedGlyph {
  x: number;
  y: number;
  gid: number;
  absCluster: number;
  advance: number;
  /** مسار خط الغليف عند اختلافه عن خط السطر الأساسي (PHASE 10: run احتياطي) —
   *  يضعه layoutLine؛ layoutToSvg يستخرج المسار الصحيح لكل غليف (تكافؤ العرض). */
  fontPath?: string;
}

export interface LineLayout {
  glyphs: PositionedGlyph[];
  segments: { text: string; x: number; width: number; dir: 'rtl' | 'ltr' }[];
  width: number;
  baselineY: number;
  fontSize: number;
  /** نص السطر كما هو في المنطقي (مقتطع من الأصل — بلا إعادة بناء) */
  text: string;
  /** بداية السطر — إزاحة UTF-16 مطلقة في النص المنطقي */
  logicalStart: number;
}

export interface CacheKey {
  textHash: string;
  fontKey: string;
  styleHash: string;
  engineVersion: string;
}

/** تقرير التوفو — لا توفو صامتاً أبداً (S4-004): كل محرف بلا غليف في السلسلة
 *  كاملة يُعلَن هنا. الكشف على الغليفات المُشكَّلة (gid 0) — الحقيقة الأرضية،
 *  لا كاشف cmap (يعطي إيجابيات كاذبة على ما يفكّه HarfBuzz: ŭ/ĝ — تحقق P10-A06). */
export interface TofuReport {
  /** عدد غليفات .notdef في المخرَج النهائي */
  count: number;
  /** المحارف (أرقامها) غير المغطاة — مرتبة تصاعدياً */
  codepoints: number[];
  /** الخطوط التي جرّبها الـrun المعني بالترتيب (الأساسي ثم السلسلة) */
  fontTried: string[];
  /** هل استُخدم خط احتياطي فعلاً لأي run؟ */
  fellBack: boolean;
}

export interface TextLayoutResult {
  lines: LineLayout[];
  fontSize: number;
  overflow: boolean;
  heightPx: number;
  /** مفتاح إعادة البناء الحتمي (text+font+style+engine) — قابل لإعادة الاشتقاق دائماً (FR-T4-016) */
  cacheKey?: CacheKey;
  /** تقرير التوفو (PHASE 10 — S4-004): غائب/فارغ = تغطية كاملة. */
  tofu?: TofuReport;
  /** تحذيرات حل الخط (PHASE 10 — S4-003): إحلال عائلة غير معروفة على الافتراضي،
   *  وتخطي عائلات احتياط مجهولة — معلَنة هنا لا صامتة (شرط P10-A08/A09). */
  fontWarnings?: string[];
  /** كسر طارئ (PHASE 11): جزء مفرد أعرض من السطر كُسر عند حدود العناقيد المخطوطية
   *  (آخر وسيلة بعد التصغير — shrink-first). مستقل عن overflow (الفيض الهندسي):
   *  سطر مكسور طارئاً قد يلائم الصندوق تماماً؛ العلم يعلن أن الكلمة ضُحّيت. */
  emergencyBreaks?: boolean;
  /** قاع الحبر (PHASE 12 — S4-013): baselineY آخر سطر + descPx — box-local من قمة
   *  الصندوق الكامل (يتضمن pad.top) فيتيح للمستهلك اشتقاق المستويين: الفيض الحبري
   *  على الشريط الكتابي (inkBottomPx > pad.top + wh) والقصّ الفعلي (inkBottomPx > box.h).
   *  حد hhea متحفّظ (لا glyphExtents مقيسة — الصيغة المغلقة حصراً). غائب في empty/invalid. */
  inkBottomPx?: number;
  /** حبر يجاوز قاع الشريط الكتابي (PHASE 12): inkBottomPx > pad.top + wh + 0.001 —
   *  «الملاءمة الحبرية الصادقة»: الإعلان المستقل عن overflow الهندسي (الذي يبقى
   *  بدلالته على heightPx/الأسطر) — لا بتر صامت بعد اليوم والتصدير يقصّ معلَناً. */
  visualOverflow?: boolean;
  /** عدد مسابر autofit (PHASE 20 — ADR-0022): قابل للملاحظة حصراً على مسار
   *  shapeProfile (المسح الهابط — سقف AUTOFIT_MAX_PROBES=64 قابل للتحقيق لا
   *  للمجاز؛ المسار القديم لا يحمل الحقل أصلاً فنواتجه بالبت كما هي). يحسب
   *  المحاولة الأولى + مسابر النزول — غائب بلا autofit/بلا بحث. */
  autofitProbes?: number;
}

/**
 * ناتج التخطيط الموحد — المدخل غير الصالح/الفارغ لا يعود أبداً «نجاحاً» صامتاً:
 *   ok      → تخطيط حقيقي
 *   empty   → نص فارغ/فراغات فقط: حجم الخط كما هو (لا تصغير autofit ولا حفظ — NEW-03-02)
 *   invalid → مدخلات مرفوضة بمشكلات مصنفة (NEW-03-01/03)
 */
export type LayoutOutcome =
  | ({ kind: 'ok' } & TextLayoutResult)
  | { kind: 'empty'; fontSize: number }
  | { kind: 'invalid'; issues: ValidationIssue[] };

/** فك الناتج الناجح — للاختبارات والمسارات التي تعرف أن المدخل صالح */
export function unwrapOk(outcome: LayoutOutcome): TextLayoutResult {
  if (outcome.kind === 'ok') return outcome;
  if (outcome.kind === 'empty') throw new Error('LAYOUT_EMPTY');
  throw new Error(`LAYOUT_INVALID: ${outcome.issues.map((i) => `${i.code}:${i.field}`).join(', ')}`);
}

/** تجزئة مستقرة (FNV-1a) لمفتاح الكاش — حتمية عبر المنصات */
function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function buildCacheKey(text: string, fontKey: string, style: TypesetStyle): CacheKey {
  const { padding, effects, fallbacks, ...core } = style;
  // P15 (C01-3/7 · B03 §قرار — تعليق فقط، المعادلة بلا تعديل كود): digitPolicy
  // وorientation يدخلان styleHash عبر ...core حصراً — string enum بلا تمثيلات
  // متعددة فلا تسوية تلزم (ليس كpadding ?? null أو normalizeEffectStack)؛
  // JSON.stringify يسقط undefined فالغياب ≡ بصمة الكتل القائمة c79bc61b بالبت.
  // PHASE 14 (S18 — A07 شرطا 1/2 · C02 §5): effects يُجزّء بالشكل القياسي بعد
  // التسوية — فـ [outline,shadow] ≡ [shadow,outline] تجزئةً (بصمة واحدة للبايتات
  // المتطابقة) والفارغ ≡ الغائب (المسار الغائب يبقى c79bc61b بالبت — E06 مُقيس 29/29)
  // — زوال «تجزئة كاش بلا أساس» المقيس في A07 §3.
  return {
    textHash: fnv1a(text),
    fontKey,
    styleHash: fnv1a(JSON.stringify([core, padding ?? null, normalizeEffectStack(effects), fallbacks ?? null])),
    engineVersion: ENGINE_VERSION,
  };
}
