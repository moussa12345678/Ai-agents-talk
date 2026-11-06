// توازن عوازل الاتجاه U+2066–U+2069 — الحاضنة D06 · المرحلة 16 (NEW-15-C01-01)
// ═══════════════════════════════════════════════════════════════════════════
// المساعد النقي المخطط لهبوطه في src/shared/domain/isolates.ts (قرار C07-§7-2:
// ملف جديد يحفظ شهادة DEPS-OK بصفتها — لا يُلمس unicode.ts المجاور). التصميم من
// B07-§5 حرفياً (ADR-0017 §القرار-5 :163 + بند العيب current-defects.md:44):
//   +1 لكل U+2066 (LRI) / U+2067 (RLI) / U+2068 (FSI)  ·  −1 لكل U+2069 (PDI)
//   عمق سالب ⇒ معزول إغلاق يتيم  ·  عمق نهائي > 0 ⇒ عوازل مفتوحة
//   ⇒ إعلان استشاري advisory غير حاجب (ok: true دائماً).
// العقد: العزل غير المتوازن سلوك معرَّف في UAX#9 (X9a: PDI ضمني عند نهاية
// الفقرة) لا خطأ نحوي — فالرفض يُسقط نصاً سليم الدلالة، والإعلان هو الشبكة
// الصحيحة (أثره مرئي في المعاينة: إعادة ترتيب ذيل السطر — قياس B07-B4).
// النقاء: تمريرة واحدة O(n) بلا حالة داخلية ولا ساعة ولا قاعدة بيانات ولا
// واجهة عرض ولا شبكة — صفر استيرادات كلياً (الأنواع محلية في الملف).

/** عوازل الاتجاه (UAX#9 X5a–X6a) — كلها وحدات UTF-16 مفردة (BMP) */
export const LRI = '\u2066'; // LEFT-TO-RIGHT ISOLATE — فتح (+1)
export const RLI = '\u2067'; // RIGHT-TO-LEFT ISOLATE — فتح (+1)
export const FSI = '\u2068'; // FIRST STRONG ISOLATE — فتح (+1)
export const PDI = '\u2069'; // POP DIRECTIONAL ISOLATE — إغلاق (−1)

/** إعلان غير حاجب — بنمط ValidationIssue {code, field} + رسالة عربية قابلة
 *  للعرض بنمط خيوط واجهة المستودع (store.ts — «فعل — تفصيل»). */
export interface IsolateAdvisory {
  /** الرمز الموثق في التصميم المؤجل (ADR-0017 :162) */
  code: 'TEXT_UNBALANCED_ISOLATES';
  /** الحقل المعني — مرآة عقد ValidationIssue.field */
  field: 'text';
  /** رسالة عربية قابلة للعرض كما هي (i18n عند الهبوط يُعادلها بمفتاح منقوط) */
  message: string;
}

/** نتيجة فحص توازن العوازل — حتمية بالبت لكل مدخَل */
export interface IsolateBalance {
  /** true دائماً — الإعلان استشاري لا يرفض أبداً (X9a) */
  ok: boolean;
  /** التوازن الصارم: minDepth ≥ 0 ∧ finalDepth === 0 */
  balanced: boolean;
  /** العمق بعد معالجة كل محرف (نقطة ترميز واحدة لكل إدخال — النصف السفلي
   *  للزوج الفضائي ليس محرفاً مستقلاً؛ العوازل كلها BMP فالفهرس يتطابق مع
   *  إزاحة UTF-16 في النصوص غير الفضائية). */
  depthAt: number[];
  /** العمق بعد آخر محرف — فتحات بلا إغلاق إن كان > 0 */
  finalDepth: number;
  /** أدنى عمق بلغه النص — سالب ⇐ وُجد PDI يتيم */
  minDepth: number;
  /** أقصى عمق بلغه النص — عمق تعشيش العوازل */
  maxDepth: number;
  /** يظهر عند الخلل فقط — غيابه ≡ نظيف (امتداد اختياري غير كاسر) */
  advisories?: IsolateAdvisory[];
}

/**
 * فحص توازن عوازل الاتجاه في نص: يتعقب العمق محرفاً محرفاً (+1 فتح / −1 إغلاق)
 * ويُصدر إعلاناً استشارياً غير حاجب عند الخلل — عمق نهائي موجب (عوازل مفتوحة
 * يغلقها المحرك ضمنياً عند نهاية الفقرة ويعيد ترتيب الذيل) أو عمق سالب (معزول
 * إغلاق يتيم). نقي حتمي: نفس النص ⇒ نفس البتات في النتيجة دائماً.
 */
export function isolateBalance(text: string): IsolateBalance {
  const depthAt: number[] = [];
  let depth = 0;
  let minDepth = 0;
  let maxDepth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0xdc00 && c <= 0xdfff) continue; // النصف السفلي للزوج الفضائي — جزء من محرف سابق
    if (c === 0x2066 || c === 0x2067 || c === 0x2068) depth++;
    else if (c === 0x2069) depth--;
    depthAt.push(depth);
    if (depth < minDepth) minDepth = depth;
    if (depth > maxDepth) maxDepth = depth;
  }
  const advisories: IsolateAdvisory[] = [];
  if (depth > 0) {
    advisories.push({
      code: 'TEXT_UNBALANCED_ISOLATES',
      field: 'text',
      message: `عوازل مفتوحة بلا إغلاق — العمق النهائي ${depth}: يغلقها المحرك ضمنياً عند نهاية الفقرة (X9a) ويعيد ترتيب الذيل`,
    });
  }
  if (minDepth < 0) {
    advisories.push({
      code: 'TEXT_UNBALANCED_ISOLATES',
      field: 'text',
      message: `معزول إغلاق يتيم بلا فتح — العمق هبط إلى ${minDepth}: احذفه أو افتح له عازلة قبلها`,
    });
  }
  return {
    ok: true, // advisory لا rejection — دائماً (X9a سلوك معرَّف لا خطأ)
    balanced: minDepth >= 0 && depth === 0,
    depthAt,
    finalDepth: depth,
    minDepth,
    maxDepth,
    ...(advisories.length > 0 ? { advisories } : {}),
  };
}
