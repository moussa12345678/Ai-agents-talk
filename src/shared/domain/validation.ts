// التحقق من مدخلات نموذج النص الموحد — STAGE 04 · PHASE 05
// حدود موحدة لكل مدخل غير موثوق (OCR / ترجمة / استيراد): النص بيانات لا يُفسَّر أبداً
// (أمان حقن الأوامر بنيوياً — NFR-T4-004). كل مدخل غير صالح يُرفض بصوت عالٍ بكود مصنَّف
// لا بجواب صامت خاطئ. يغلق: NEW-03-01 (هندسة NaN → overflow=false)،
// NEW-03-02 (نص فارغ يصغّر الخط ويُحفظ)، NEW-03-03 (قيم معدومة «نجاح» منحرف).

import { hasVisibleInk } from './unicode';

export type ValidationIssueCode =
  | 'BOX_NOT_FINITE'
  | 'BOX_NON_POSITIVE'
  | 'BOX_TOO_LARGE'
  | 'FONT_SIZE_NON_POSITIVE'
  | 'FONT_SIZE_OUT_OF_RANGE'
  | 'LINE_HEIGHT_NON_POSITIVE'
  | 'LINE_HEIGHT_OUT_OF_RANGE'
  | 'MIN_FONT_SIZE_OUT_OF_RANGE'
  | 'MIN_GT_FONT_SIZE'
  | 'LETTER_SPACING_INVALID'
  | 'ALIGN_INVALID'
  | 'DIRECTION_INVALID'
  | 'TEXT_EMPTY'
  | 'TEXT_WHITESPACE_ONLY'
  | 'TEXT_TOO_LONG'
  | 'TEXT_CONTROL_CHARS'
  | 'TEXT_NOT_STRING'
  | 'FONT_FAMILY_INVALID'
  | 'FEATURES_INVALID'
  | 'FEATURE_TAG_INVALID'
  | 'FEATURE_VALUE_INVALID'
  | 'FALLBACKS_INVALID'
  | 'VARIATIONS_INVALID'
  | 'VARIATION_AXIS_INVALID'
  | 'VARIATION_VALUE_INVALID'
  | 'FONT_WEIGHT_INVALID';

export interface ValidationIssue {
  code: ValidationIssueCode;
  field: string;
}

export interface Validated<T> {
  ok: boolean;
  value?: T;
  issues: ValidationIssue[];
}

/** سقوف الحماية (حراسة أداء — تخفيف NEW-03-10) */
export const TEXT_MAX_LENGTH = 10_000;
export const BOX_MAX_DIM = 20_000;
export const FONT_SIZE_MIN = 1;
export const FONT_SIZE_MAX = 512;
export const LINE_HEIGHT_MIN = 0.5;
export const LINE_HEIGHT_MAX = 8;
export const MIN_FONT_SIZE_FLOOR = 4;
/** مدى التباعد بالبوابة (PHASE 11 — P11-A06): كسر em من fontSize (0 = عادي).
 *  السالب مشروع بتتباعد (CSS) لكن محدود: −0.25em يدفع العرض للمتحلل بلا انهيار؛
 *  و 4em سقف يكفي أي تشفير SFX فضفاض — كلاهما يحرس fits() من كذبة الملاءمة. */
export const LETTER_SPACING_MIN = -0.25;
export const LETTER_SPACING_MAX = 4;

/** اسم عائلة خط: حروف/أرقام/فراغات وفواصل قصيرة — لا مسارات ولا اجتياز مجلدات */
const FONT_FAMILY_RE = /^[\p{L}\p{N}][\p{L}\p{N} ,.'@-]{0,99}$/u;

export interface TextBoxInput {
  w: unknown;
  h: unknown;
}

export interface TextStyleNumericInput {
  fontFamily?: unknown;
  fontSize?: unknown;
  minFontSize?: unknown;
  lineHeight?: unknown;
  letterSpacing?: unknown;
  align?: unknown;
  direction?: unknown;
  features?: unknown;
  fallbacks?: unknown;
  variations?: unknown;
  fontWeight?: unknown;
}

/** التحقق من هندسة الصندوق — يغلق NEW-03-01 (NaN/Infinity/معدوم) */
export function validateTextBox(box: TextBoxInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const field of ['w', 'h'] as const) {
    const v = box[field];
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      issues.push({ code: 'BOX_NOT_FINITE', field });
      continue;
    }
    if (v <= 0) issues.push({ code: 'BOX_NON_POSITIVE', field });
    else if (v > BOX_MAX_DIM) issues.push({ code: 'BOX_TOO_LARGE', field });
  }
  return issues;
}

/** التحقق من الحقول الرقمية للنمط — يغلق NEW-03-03 (fontSize=0 / lineHeight=0) */
export function validateStyleFields(style: TextStyleNumericInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const fs = style.fontSize;
  if (typeof fs !== 'number' || !Number.isFinite(fs) || fs <= 0) {
    issues.push({ code: 'FONT_SIZE_NON_POSITIVE', field: 'fontSize' });
  } else if (fs < FONT_SIZE_MIN || fs > FONT_SIZE_MAX) {
    issues.push({ code: 'FONT_SIZE_OUT_OF_RANGE', field: 'fontSize' });
  }
  const lh = style.lineHeight;
  if (typeof lh !== 'number' || !Number.isFinite(lh) || lh <= 0) {
    issues.push({ code: 'LINE_HEIGHT_NON_POSITIVE', field: 'lineHeight' });
  } else if (lh < LINE_HEIGHT_MIN || lh > LINE_HEIGHT_MAX) {
    issues.push({ code: 'LINE_HEIGHT_OUT_OF_RANGE', field: 'lineHeight' });
  }
  const mf = style.minFontSize;
  if (typeof mf !== 'number' || !Number.isFinite(mf) || mf < MIN_FONT_SIZE_FLOOR) {
    issues.push({ code: 'MIN_FONT_SIZE_OUT_OF_RANGE', field: 'minFontSize' });
  } else if (typeof fs === 'number' && Number.isFinite(fs) && fs > 0 && mf > fs) {
    issues.push({ code: 'MIN_GT_FONT_SIZE', field: 'minFontSize' });
  }
  const fam = style.fontFamily;
  if (typeof fam !== 'string' || fam.length === 0 || !FONT_FAMILY_RE.test(fam)) {
    issues.push({ code: 'FONT_FAMILY_INVALID', field: 'fontFamily' });
  }
  // P05-A08 شرط 1 / P05-A10 ملاحظة 1: حراسة البوابة قبل المستهلكين — بوابة المرحلة 11
  // (P11-A06): مدى تصميمي مسمّى [−0.25em، 4em] بدل |ls|≤100 الفضفاض — السالب غير المحدود
  // كان يسمح بعرض متحلل ≤ 0 يمرّ من fits كذباً (نفس صنف NEW-03-01)
  const ls = style.letterSpacing;
  if (
    ls !== undefined &&
    (typeof ls !== 'number' || !Number.isFinite(ls) || ls < LETTER_SPACING_MIN || ls > LETTER_SPACING_MAX)
  ) {
    issues.push({ code: 'LETTER_SPACING_INVALID', field: 'letterSpacing' });
  }
  // P05-A08 شرط 2: أعمدة التعداد من صفوف قاعدة بيانات غير موثوقة — لا انزلاق صامت إلى end/LTR
  if (style.align !== undefined && style.align !== 'start' && style.align !== 'center' && style.align !== 'end') {
    issues.push({ code: 'ALIGN_INVALID', field: 'align' });
  }
  if (style.direction !== undefined && style.direction !== 'rtl' && style.direction !== 'ltr') {
    issues.push({ code: 'DIRECTION_INVALID', field: 'direction' });
  }
  // PHASE 10 (S4-004): سلسلة الخطوط الاحتياطية — مصفوفة سلاسل (عائلات/مسارات)
  const fbs = style.fallbacks;
  if (fbs !== undefined) {
    if (!Array.isArray(fbs) || fbs.some((f) => typeof f !== 'string' || f.length === 0 || f.length > 200)) {
      issues.push({ code: 'FALLBACKS_INVALID', field: 'fallbacks' });
    }
  }
  // PHASE 10 (NEW-03-06): محاور الخط المتغير — وسم wght-like وقيمة عددية محدودة
  const vars = style.variations;
  if (vars !== undefined) {
    if (typeof vars !== 'object' || vars === null || Array.isArray(vars)) {
      issues.push({ code: 'VARIATIONS_INVALID', field: 'variations' });
    } else {
      for (const [tag, value] of Object.entries(vars as Record<string, unknown>)) {
        if (!/^[a-z0-9]{4}$/.test(tag)) {
          issues.push({ code: 'VARIATION_AXIS_INVALID', field: 'variations' });
        } else if (
          typeof value !== 'number' ||
          !Number.isFinite(value) ||
          value < -10000 ||
          value > 10000
        ) {
          issues.push({ code: 'VARIATION_VALUE_INVALID', field: 'variations' });
        }
      }
    }
  }
  // PHASE 10 (FR-T4-006): وزن الخط — عدد محدود معقول (100..1000 عادة)
  const fw = style.fontWeight;
  if (fw !== undefined && (typeof fw !== 'number' || !Number.isFinite(fw) || fw < 1 || fw > 10000)) {
    issues.push({ code: 'FONT_WEIGHT_INVALID', field: 'fontWeight' });
  }
  // PHASE 09 (FR-T4-005): ميزات OpenType — وسم OpenType حتى 4 محارف [A-Za-z0-9 ]
  // وقيمة عدد صحيح ≥ 0 (فهرس بديل). نمط حراسة P05-A08 letterSpacing: البوابة
  // قبل وصول مستهلكين — المدخل الفاسد يُرفض مصنَّفاً لا TypeError خام من WASM.
  const feats = style.features;
  if (feats !== undefined) {
    if (typeof feats !== 'object' || feats === null || Array.isArray(feats)) {
      issues.push({ code: 'FEATURES_INVALID', field: 'features' });
    } else {
      for (const [tag, value] of Object.entries(feats as Record<string, unknown>)) {
        if (!/^[A-Za-z0-9 ]{1,4}$/.test(tag)) {
          issues.push({ code: 'FEATURE_TAG_INVALID', field: 'features' });
        } else if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffff) {
          issues.push({ code: 'FEATURE_VALUE_INVALID', field: 'features' });
        }
      }
    }
  }
  return issues;
}

/**
 * تعقيم النص على مستوى الحدود: CRLF/CR → LF (توحيد الأسطر)، والبدائل المفردة
 * (lone surrogates) → U+FFFD (بديل محدد وآمن). لا يعدّل محتوى منطقياً آخر.
 * الأصل يبقى محفوظاً كما وصل — التعقيم ينتج «النص المنطقي» فقط (FR-T4-002).
 */
export function sanitizeText(text: string): string {
  let out = text.replace(/\r\n?/g, '\n');
  // استبدال البدائل المفردة (D800-DFFF غير المزدوجة) — لا تكسر الترميز لاحقاً
  out = out.replace(/(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/g, '\uFFFD');
  return out;
}

export type TextClass =
  | { cls: 'empty' }
  | { cls: 'ok' }
  | { cls: 'invalid'; issues: ValidationIssue[] };

/**
 * تصنيف محتوى النص: فارغ (بما فيه الفراغات فقط) / صالح / غير صالح
 * (محارف تحكم ممنوعة عدا \n و\t، أو تجاوز سقف الطول).
 * النص الفارغ نتيجة مستقلة معلنة — لا يمر أبداً عبر autofit فيُصغَّر ويُحفظ (NEW-03-02).
 */
export function classifyText(text: string): TextClass {
  if (text.length === 0) return { cls: 'empty' };
  // PHASE 06: سياسة الحبر المرئي — فراغات فقط أو محارف تنسيقية فقط (ZWSP/ZWJ/ZWNJ/BOM)
  // بلا حبر قابل للعرض → «فارغ» (يغلق ملاحظة P05-A10 INFO-1: ZWSP كان يعبُر للتنضيد بغليف معدوم التقدم)
  if (!hasVisibleInk(text)) return { cls: 'empty' };
  if (text.length > TEXT_MAX_LENGTH) {
    return { cls: 'invalid', issues: [{ code: 'TEXT_TOO_LONG', field: 'text' }] };
  }
  // محارف التحكم C0/C1 ما عدا \n و\t (مسموحة) — الرفع بصوت عالٍ لا تمثيل صامت .notdef
  const bad = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/.exec(text);
  if (bad) {
    return { cls: 'invalid', issues: [{ code: 'TEXT_CONTROL_CHARS', field: 'text' }] };
  }
  return { cls: 'ok' };
}

/** إزالة محارف التحكم الممنوعة (لمدخلات الاستيراد التي تريد التعقيم لا الرفض) */
export function stripControlChars(text: string): string {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '');
}

export interface TextBlockValidationInput {
  text: string;
  box: TextBoxInput;
  style: TextStyleNumericInput;
}

/** التحقق الكامل لكتلة نص قبل أي تخطيط — المصنع الموحد للمدخلات */
export function validateTextBlock(input: TextBlockValidationInput): Validated<TextBlockValidationInput> {
  const issues = [...validateTextBox(input.box), ...validateStyleFields(input.style)];
  const cls = classifyText(sanitizeText(input.text));
  if (cls.cls === 'invalid') issues.push(...cls.issues);
  return issues.length === 0 ? { ok: true, value: input, issues: [] } : { ok: false, issues };
}
