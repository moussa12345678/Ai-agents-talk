// سياسة نظام الأرقام عند التنضيد — PHASE 15 (FR-T4-011 · هبوط CP0 — عقد P15-A04 §1/§4 · نموذج الحاضنة P15-C02)
// وحدة مجالية نقية صفر الاستيرادات (طبقة unicode.ts نفسها): تُستورد من main/
// renderer/tests/المسابير بلا WASM ولا خدمات. عقد القيم ودلالتها (P15-A04 §1):
//  · 'preserve' — الافتراض المطلق: غياب الحقل = امتناع عن التحويل (المتطلب الحرفي
//    «no automatic digit-system conversion without explicit user setting») ⇒ هوية بالبت.
//  · 'arabic-indic' — الأرقام الغربية ASCII 0-9 (U+0030-0039) → الهندية ٠-٩ (U+0660-0669).
//  · 'western' — العكس: ٠-٩ → 0-9.
// القرارات المحسومة بالقياس (P15-C02/digits.probe.ts — كل رقم أدناه من تشغيل حي):
//  1) خريطة أحادية الوحدة 1:1 حافظة للطول دائماً (المجموعتان كلاهما BMP) — الإزاحات
//     وخريطة المنطقي↔الأصل والمؤشر لا تتأثر إطلاقاً، والأزواج الفضائية (surrogates)
//     تعبر وحدة-بوحدة بلا لمس (نطاقاتها لا تتقاطع مع نطاقات الأرقام).
//  2) الفواصل لا تُحوَّل أبداً (٫ U+066B · ٬ U+066C · ٪ U+066A · . , % / - …): التحويل
//     رقميّ صرف صارم 1:1. «١٢٣٫٤٥» بسياسة western ⇒ «123٫45» هجين — انحراف معلن
//     مقيس (٫ صنف AN أصلاً فتبقى ملتصقة بالأرقام المحوَّلة: بنية الـruns بلا تغيير).
//  3) الأنظمة خارج النطاق هوية دائماً: الفارسية الممتدة ۰-۹ (U+06F0-06F9) والعرض
//     الكامل ０-９ (U+FF10-FF19) — قرار P15-A04 §1 (الكوربوس لا يتوقعها).
//  4) كل محرف آخر (حروف/فراغات/رموز/علامات/تنسيقية) لا يُمس أبداً — إثبات حرف-بحرف.
//  5) Idempotent: إعادة تطبيق نفس السياسة = هوية (مدايا النظامين منفصلتان).
//  6) حتمية خالصة: صفر حالة/عشوائية — نفس المدخل ⇒ نفس الناتج بالبت دائماً.
// قيد مقيس موثق (لا يُخفى): التحويل محايد بنيوياً لbidi في كل الحالات الواقعية
//  (EN وAN يقعان دائماً في المستوى نفسه — قواعد I1/I2، برهان P15-A01 §الدمج)،
//  عدا صنف واحد: رقم بين كلمتين لاتينيتين عبر فراغ («MP3 player»/«Windows 10»)
//  يقسم الورم اللاتيني فينقلب ترتيب كلماته بصرياً — لا حرس سياقي في هذه الوحدة
//  النقية (قرار مؤجل للهبوط مع إدخالات كوربوس ذهبية؛ انظر P15-C02 §bidi).

/** قيم السياسة — 'preserve' امتناع، والقيمتان الأخريان اتجاه التحويل */
export type DigitPolicy = 'preserve' | 'arabic-indic' | 'western';

/** القيم الثلاث بترتيب العرض — مصدر حقيقة البوابة (isDigitPolicy) */
export const DIGIT_POLICIES: readonly DigitPolicy[] = ['preserve', 'arabic-indic', 'western'];

/** بوابة القيمة (صف DB/IPC غير موثوق — DIGIT_POLICY_INVALID عند الفشل) */
export function isDigitPolicy(v: unknown): v is DigitPolicy {
  return typeof v === 'string' && (DIGIT_POLICIES as readonly string[]).includes(v);
}

/** نقطة صفر كل نظام (BMP أحادي الوحدة — أساس الخريطة 1:1) */
const WESTERN_ZERO = 0x0030; // '0' (U+0030-0039)
const ARABIC_INDIC_ZERO = 0x0660; // '٠' (U+0660-0669)

/**
 * تحويل نظام الأرقام — رؤية مشتقة عند التنضيد فقط (النص المخزن لا يُمسّ أبداً —
 * عقد التدفق P15-A04 §3؛ الغرس الوحيد layout.ts:902). خصائص العقد:
 *  · 'preserve' ⇒ هوية بالبت؛ والنص بلا أرقام النظام المصدر ⇒ هوية كذلك.
 *  · يحوّل أرقام النظام المصدر حصراً إلى النظام الهدف؛ الهدف موجود أصلاً ⇒ هوية.
 *  · طول الناتج = طول المدخل دائماً، وحدة-بوحدة في نفس المواضع.
 *  · الفواصل والأنظمة خارج النطاق وكل محرف آخر: لا يُمس (رأس الوحدة).
 */
export function applyDigitPolicy(text: string, policy: DigitPolicy): string {
  if (policy === 'preserve') return text;
  const from0 = policy === 'arabic-indic' ? WESTERN_ZERO : ARABIC_INDIC_ZERO;
  const to0 = policy === 'arabic-indic' ? ARABIC_INDIC_ZERO : WESTERN_ZERO;
  let out = '';
  let changed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const d = c - from0;
    if (d >= 0 && d <= 9) {
      out += String.fromCharCode(to0 + d);
      changed = true;
    } else {
      out += text[i]!;
    }
  }
  return changed ? out : text;
}

/**
 * جرد أنظمة الأرقام في النص — للQC/الإعلان (علم DIGIT_POLICY_APPLIED يُشتق من
 * العدّ قبل/بعد) — لا تحويل إطلاقاً. الأنظمة الأربعة:
 *  western (U+0030-0039) · arabicIndic (U+0660-0669) · extended = الفارسية
 *  الممتدة (U+06F0-06F9) · fullWidth = العرض الكامل (U+FF10-FF19).
 */
export function digitSystemCounts(text: string): {
  western: number;
  arabicIndic: number;
  extended: number;
  fullWidth: number;
} {
  let western = 0;
  let arabicIndic = 0;
  let extended = 0;
  let fullWidth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0x0030 && c <= 0x0039) western++;
    else if (c >= 0x0660 && c <= 0x0669) arabicIndic++;
    else if (c >= 0x06f0 && c <= 0x06f9) extended++;
    else if (c >= 0xff10 && c <= 0xff19) fullWidth++;
  }
  return { western, arabicIndic, extended, fullWidth };
}
