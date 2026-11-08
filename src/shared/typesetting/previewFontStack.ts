// src/shared/typesetting/previewFontStack.ts — P15-C04 §1 (FR-T4-011 · Mixed script)
// قرار المسكن: نمط effectsCss.ts (C04-1 في P14) — نقية، صفر اعتماد وقت-تشغيل.
// [P15-G02 — الوحدة النهائية]: تصميم P15-C04 §1-ب حرفياً + إصلاح P15-F05-① وحده:
//  الأساسي الفارغ/غير النصي يسقط إلى 'Noto Naskh Arabic' (فحص typeof+trim بدل
//  «??» — ?? لا يعوّض ''/'   '/غير النصي لأنها ليست null/undefined فكان الأساسي
//  يُتخطى كلياً والكومة تبدأ بذيل CJK — فجوة F05 §3-ج-1، الإصلاح الأدنى المعتمد).
// عند الهبوط يسكن src/shared/typesetting/previewFontStack.ts (CP4 · E03).

/** هوية سلوك الجدول — كسر مستقبلي محسوب عند تغيير الكومة (نمط EFFECTS_CSS_VERSION) */
export const PREVIEW_FONT_STACK_VERSION = 'pvfont:v1';

/** ذيل CJK النظامي للمعاينة — بترتيب: Noto (لينكس + مطابقة اسم خط التصدير المضمّن
 *  المقترح في B07) ثم يندوز ثم ماك ثم العام. آخر عضو 'sans-serif' إلزامي (CSS generic). */
const PREVIEW_CJK_TAIL: readonly string[] = ['Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', 'sans-serif'];

/** المدخل بنيوي: يقبل TextStyle وTypesetStyle معاً (الحقول الاختيارية غائبة ⇒ تُتجاهل) */
export interface FontStackInput {
  fontFamily?: string;
  fallbacks?: string[];
}

/** كومة الخطوط لإعلان fontFamily واحد في المعاينة (قرار P15-C04-§1):
 *  primary = style.fontFamily إن كانت سلسلة غير فارغة (وإلا 'Noto Naskh Arabic' —
 *  DEFAULT_TEXT_STYLE.fontFamily نفسه، domain/types.ts:355)، ثم style.fallbacks
 *  بترتيبها (عائلات السجل: 'Noto Sans Arabic'…)، ثم ذيل CJK النظامي دائماً.
 *  إزالة التكرار تحفظ الترتيب (أول ظهور يفوز)؛ العضو الذي يحوي فراغاً يقتبس بـ'...'. */
export function previewFontStack(style: FontStackInput): string {
  const members: string[] = [];
  const push = (f: unknown): void => {
    if (typeof f !== 'string' || f.trim() === '') return;
    const q = f.includes(' ') ? `'${f}'` : f;
    if (!members.includes(q)) members.push(q);
  };
  // F05-① (§3-ج-1): سلسلة نصية غير فارغة بعد trim فقط تُستعمل أساسياً — ما عداها
  // (غياب/''/'   '/غير نصي) ⇒ البديل 'Noto Naskh Arabic' كما يقول docstring أعلاه.
  const primary: string =
    typeof style?.fontFamily === 'string' && style.fontFamily.trim() !== ''
      ? style.fontFamily
      : 'Noto Naskh Arabic';
  push(primary);
  if (Array.isArray(style?.fallbacks)) for (const f of style.fallbacks) push(f);
  for (const f of PREVIEW_CJK_TAIL) push(f);
  return members.join(', ');
}
