// كسر الأسطر UAX#14 — STAGE 04 · PHASE 11 (معيار القبول #10 · S4-011)
// -------------------------------------------------------------------------
// مرجع الخوارزمية: Unicode Annex #14 (Unicode 18) عبر @cto.af/linebreak 5.0.0
// المثبَّت بالضبط (MIT · يمرّ كل 19,346 متجه LineBreakTest) — قرار P11-A01
// المؤكد لقرار P04-A06 المجمَّد في reference-analysis.md §2.3، على منوال
// ADR-0009 (bidi-js): تبنّي مرجع + تثبيت دقيق + غلاف رفيع يعوّض العيوب الموثقة.
//
// عيب منبعي معوَّض (P11-A01 برهن عملياً): المكتبة تمتص ZWJ في قاعدته عبر LB9
// قبل أن تراه LB8a فيكسر داخل سلاسل ZWJ (👨‍👩‍👦 تنفصل!). التعويض: قاعدة قبل
// LB09 ترمي NO_BREAK متى كان المحرف السابق مباشرةً ZWJ — مواصفة LB8a «ZWJ ×»
// حرفياً. مثبَّت باختبار انحدار في line-break.test.ts (V2) — لا حذفه أبداً.
//
// الاصطلاح (يوافق المحرِّك): كل مواضع الكسر فهارس UTF-16 لبدء سطر جديد:
//   breakOpportunities — كسر اختياري (رخو): 0 < p < len.
//   requiredBreaks     — فاصل إلزامي (BK: '\n' بعد التعقيم، U+2028، U+2029):
//                        سطر/فقرة جديدة تبدأ عند p، والمحرف الفاصل عند p-1
//                        يُستهلك (لا يدخل نص أي سطر — U+2028 يشكَّل gid-0!).
// كسر نهاية النص (LB3 عند len) لا يُعاد — ليس فاصلاً.
//
// نقاء الوحدة: ورقة في شجرة الاستيراد (لا تستورد layout/bidi/shaping/تسجيل
// الخطوط) — لا حالة قابلة للتغيير بعد البناء (singleton Rules مثل bidi.ts).
// الفرص مستقلة عن الخط والحجم كلياً (UAX#14 زهيد العرض) → تُحسب مرة واحدة
// لكل استدعاء layout() وتُعاد عبر بحث autofit كاملاً (تحقيق P11-A04).

import { Rules, PASS, NO_BREAK, type BreakRule, type BreakerState, type RuleResultsEnum } from '@cto.af/linebreak';

/** مجموعة كسور نص — محسوبة مرة، مستهلكة عبر أحجام autofit كلها */
export interface BreakSet {
  /** مواضع كسر رخوة (0 < p < len) — سطر جديد قد يبدأ عند p */
  soft: number[];
  /** مواضع فواصل إلزامية — سطر جديد يبدأ عند p (الفاصل عند p-1 يُستهلك) */
  required: number[];
}

// Singleton القواعد + تعويض LB8a (انظر الترويسة) — بلا تخصيص وقت تشغيل آخر
const rules = new Rules({ string: false });
rules.addRuleBefore(
  'LB09',
  function LB8aZWJCompensation(state: BreakerState): RuleResultsEnum {
    // next.len = نهاية المحرف التالي بوحدات UTF-16؛ char.length = طوله
    const nextStart = state.next.len - state.next.char.length;
    if (state.next.cls >= 0 && nextStart > 0 && state.str.charCodeAt(nextStart - 1) === 0x200d) {
      return NO_BREAK;
    }
    return PASS;
  } satisfies BreakRule,
);

/** حساب كل الكسور — UAX#14 كاملاً (بيانات Unicode 18) على النص المنطقي */
export function computeBreaks(text: string): BreakSet {
  const soft: number[] = [];
  const required: number[] = [];
  for (const b of rules.breaks(text)) {
    if (b.position === 0) continue; // LB2: لا كسر قبل أول محرف
    if (b.position > text.length) continue; // خارج النص (لا يحدث — حارس)
    if (b.position === text.length) {
      // شرط P11-A09/F1: الكسر عند len قد يكون LB3 (نهاية النص — ليس فاصلاً) أو
      // LB4 (فاصل إلزامي ختامي: '\n' أو U+2028/2029 يتلوه لا شيء). الثاني فاصل
      // حقيقي: فقرة فارغة ختامية (سلوك split القديم) — الفصل بالحرف الأخير
      // (بعد التعقيم لا يبقى \r — sanitizeText يوحّد CRLF إلى LF)
      if (b.required && isMandatorySeparatorCp(text.codePointAt(text.length - 1))) {
        required.push(text.length);
      }
      continue;
    }
    (b.required ? required : soft).push(b.position);
  }
  return { soft, required };
}

/** مواضع الكسر الرخوة فقط — سطر جديد قد يبدأ عند كل موضع (اختبارات/مسبارات) */
export function breakOpportunities(text: string): number[] {
  return computeBreaks(text).soft;
}

/** مواضع الفواصل الإلزامية فقط (اختبارات/مسبارات) */
export function requiredBreaks(text: string): number[] {
  return computeBreaks(text).required;
}

/** فاصل إلزامي (BK بعد التعقيم): '\n' وU+2028/U+2029 — \r لا ينجو من sanitizeText */
function isMandatorySeparatorCp(cp: number | undefined): boolean {
  return cp === 0x0a || cp === 0x2028 || cp === 0x2029;
}

/** هل المحرف ذو حبر صفري عند الكسر؟ (يُستهلك من ذيل السطر — SP/ZWSP)
 *  اكتشاف P11-A04 الحاسم: ZWSP شفافة للوصل في HarfBuzz («سلام\u200Bعليكم»
 *  يوصل عبرها) — استهلاكها عند الكسر يعيد للحرف الختامي شكله غير الموصول. */
export function isZeroInkAt(text: string, index: number): boolean {
  const cp = text.codePointAt(index);
  return cp === 0x20 || cp === 0x200b; // SP وZWSP فقط (NBSP حبر — GLUE لا يُستهلك)
}
