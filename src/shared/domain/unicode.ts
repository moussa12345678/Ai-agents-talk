// معالجة Unicode والعناقيد المخطوطية — STAGE 04 · PHASE 06 (FR-T4-002)
// الأساس المجالي المشترك لمحرك التنضيد والمحرر لاحقاً (PHASE 16):
//  · تقسيم عناقيد المخطوط (Intl.Segmenter) بإزاحات UTF-16 — العلامات لا تنفصل عن قواعدها أبداً.
//  · شفافية W1/NSM: العلامة ترث صنف سابقتها الاتجاهي (تُستهلك في bidi.ts — S4-009 جزئياً).
//  · سياسة الحبر المرئي: نص من فراغات/محارف تنسيقية فقط (ZWSP/ZWJ/ZWNJ/BOM) بلا حبر
//    قابل للعرض → «فارغ» (إغلاق ملاحظة P05-A10 INFO-1).
//  · خريطة المنطقي↔الأصل: تطبيق NFC لكل عنقود على حدة مع نطاق أصلي لكل وحدة منطقية —
//    السياسة غير المدمرة قابلة للتنقل (المؤشر في المنطقي يعرف مداه في الأصل).

export interface GraphemeCluster {
  text: string;
  /** إزاحة بداية العنقود — وحدات UTF-16 */
  start: number;
  /** إزاحة النهاية (خارج العنقود) — وحدات UTF-16 */
  end: number;
}

let segmenter: Intl.Segmenter | null = null;

/** تقسيم عناقيد المخطوط — إزاحات UTF-16 مطلقة داخل النص المعطى */
export function segmentGraphemes(text: string): GraphemeCluster[] {
  if (text.length === 0) return [];
  if (typeof Intl.Segmenter === 'undefined') {
    // احتياط موثق (Node قديم جداً): تكرار نقاط الترميز — العلامات عناقيد مستقلة هنا
    // (قيد معروف؛ بيئة CI الحديثة لا تسلك هذا المسار)
    const out: GraphemeCluster[] = [];
    let i = 0;
    for (const ch of text) {
      out.push({ text: ch, start: i, end: i + ch.length });
      i += ch.length;
    }
    return out;
  }
  if (!segmenter) segmenter = new Intl.Segmenter('ar', { granularity: 'grapheme' });
  const out: GraphemeCluster[] = [];
  for (const s of segmenter.segment(text)) {
    out.push({ text: s.segment, start: s.index, end: s.index + s.segment.length });
  }
  return out;
}

/** حدود العناقيد (لمس حركة المؤشر/الحذف/التحديد — لا يكسر عنقوداً أبداً) */
export function graphemeBoundaries(text: string): number[] {
  return [0, ...segmentGraphemes(text).map((g) => g.end)];
}

/** علامة ممزوجة (Mn/Mc/Me) — تشمل الحركات العربية ونقاط الحروف عند مستوى GPOS */
export function isMark(ch: string): boolean {
  return ch.length === 1 ? /\p{M}/u.test(ch) : [...ch].every((c) => /\p{M}/u.test(c));
}

/** محرف تنسيقي Cf (ZWJ/ZWNJ/ZWSP/BOM…) — بلا حبر، لكن تحمل معنى ربط/فصل */
export function isFormatChar(ch: string): boolean {
  return /\p{Cf}/u.test(ch);
}

/** ألف ومشتقاتها (لام-ألف: لا لأ لإ لآ والألف المدوّرة) — P12-E04/R2: مرفوعة من
 *  layout.ts إلى المجال المشترك لتستعملها وحدة الكاشيدا وisSpacingBoundary معاً
 *  (مصدر واحد للحقيقة — لا ازدواج). بلا أي تغيير سلوكي. */
export function isAlefCp(cp: number): boolean {
  return cp === 0x0627 || cp === 0x0623 || cp === 0x0625 || cp === 0x0622 || cp === 0x0671;
}

/** لام + حركات اختيارية + ألف — نص الحرف المركب كاملاً (شرط P11-A09/F2؛ رفع P12-E04/R2) */
export const LAM_MARKS_ALEF = /^\u0644[\u064B-\u0652\u0670]*[\u0627\u0623\u0625\u0622\u0671]$/u;

/** حركة عربية (تشكيل): 064B-065F (تنوين وحركات وشدّة) · 0670 (شدّة عليا) · 06D6-06ED (علامات قرآنية) */
export function isArabicDiacritic(cp: number): boolean {
  return (cp >= 0x064b && cp <= 0x065f) || cp === 0x0670 || (cp >= 0x06d6 && cp <= 0x06ed);
}

/** تطويل U+0640 — محرف رابط مرئي (حبر حقيقي، ليس علامة) */
export function isTatweel(cp: number): boolean {
  return cp === 0x0640;
}

/** هل يحمل النص حبراً قابلاً للعرض؟ الفراغات وCf وCc بلا حبر؛ العلامات (Mn) حبر */
export function hasVisibleInk(text: string): boolean {
  for (const ch of text) {
    if (/\s/u.test(ch)) continue;
    if (/\p{Cf}/u.test(ch)) continue;
    if (/\p{Cc}/u.test(ch)) continue;
    return true; // حروف وأرقام وعلامات ورموز — كلها حبر
  }
  return false;
}

export interface NormalizedWithMap {
  logical: string;
  /** لكل وحدة UTF-16 منطقية: [بداية، نهاية) نطاق عنقودها في الأصل */
  logicalToOriginal: Array<[number, number]>;
}

/**
 * تطبيق NFC لكل عنقود على حدة مع خريطة المنطقي→الأصل. التركيب القانوني لا يعبر حدود
 * العناقيد (التسلسلات القابلة للدمج تبقى داخل عنقود واحد) — لذا يساوي تطبيق NFC للنص
 * كاملاً على النصوص العملية (يُختبر على مدى البطارية).
 */
export function normalizeWithMap(original: string): NormalizedWithMap {
  let logical = '';
  const logicalToOriginal: Array<[number, number]> = [];
  for (const g of segmentGraphemes(original)) {
    const composed = g.text.normalize('NFC');
    logical += composed;
    for (let u = 0; u < composed.length; u++) logicalToOriginal.push([g.start, g.end]);
  }
  return { logical, logicalToOriginal };
}

/**
 * شفافية W1 (UAX#9): صنف NSM (علامة ممزوجة) يرتد إلى صنف ما قبله — وعند بداية النص
 * إلى اتجاه الفقرة. بدونها تنقسم العلامة عن قاعدتها عند حدود اتجاه متعاكسة
 * («abc◌́ عربي»: العلامة كانت تسقط في run عربي فتفقد قاعدتها اللاتينية).
 */
export function resolveW1Classes(
  chars: string[],
  rawClasses: ('R' | 'L' | 'N')[],
  base: 'rtl' | 'ltr',
): ('R' | 'L' | 'N')[] {
  // P06-A10/D1: الوراثة من الصنف «المحلول» لا الخام — سلسلة علامات متتالية ترث
  // صنف القاعدة عبر السلسلة كلها (W1: NSM sequence تأخذ صنف القاعدة)
  const out: ('R' | 'L' | 'N')[] = [];
  for (let i = 0; i < rawClasses.length; i++) {
    const c = rawClasses[i]!;
    if (c === 'N' && chars[i] !== undefined && chars[i]!.length > 0 && /\p{M}/u.test(chars[i]!)) {
      out.push(i === 0 ? (base === 'rtl' ? 'R' : 'L') : out[i - 1]!); // W1 عند sos: اتجاه الفقرة
    } else {
      out.push(c);
    }
  }
  return out;
}
