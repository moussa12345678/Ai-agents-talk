// src/shared/typesetting/effectsCss.ts — مسودة P14-D03 (لوحة مسودات الوحدات · Stage-4 · PHASE 14)
// ZENITH · FR-T4-010 · S4-010 · صف المصفوفة #13: «rendered in **preview**».
//
// قرار C01-4: المعاينة تقريب CSS معلن في المصفوفة #18 (فقرة P14 — نصها الحرفي في P14-C04 §9).
// قرار C04-1 (المسكن): src/shared/typesetting/effectsCss.ts — البرهان: tsconfig.node.json يفحص
// src/shared + tests/unit دون src/renderer، وسابقة C02 (effectsContract.ts في المسكن نفسه).
// قرار C04-2: div واحد، كائن style واحد — كل علاقات z-order بخصائص عنصر واحد
// (text-shadow متعدد الطبقات + paint-order + background-clip)؛ البقي انحرافات معلنة لا هندسة مضاعفة.
//
// نقاء الوحدة (شرط المسكن): صفر اعتماد وقت-تشغيل — استيراد أنواع فقط (import type) من
// @shared/editor/ballon؛ تعمل في web (S21: انتشار واحد فوق style القائم) وnode والاختبارين معاً.
//
// عقد المدخل: كومة عبرت بوابة validateEffectStackV2 (C02) — أعداد finite، ألوان hex
// (#RGB|#RRGGBB|#RRGGBBAA)، الأنواع الخمسة بلا تكرار. الدفاع المتبقي هنا **شكلي فقط**
// (no double-truth — البوابة مصدر الرفض): شكل المصفوفة + إهمال العناصر غير التأثيرية +
// إسقاط أي نوع بقيم غير منتهية/فاسدة — تدهور آمن يعادل byKind المحرك الذي لا يرسم فرعاً
// لنوع مجهول (effects.ts:102-103) — بحرفية C01-S22: «غير صالحة شكلياً ⇒ {}».
//
// الترتيب-اللامعنى: byKind + ترتيب إعلان ثابت (§3-ج) ⇒ نفس الخرج لأي ترتيب لمصفوفة الكومة.
// التسوية: كومة غائبة ≡ فارغة ≡ محايدة بصرياً ⇒ {} (قرار C01-9 مرآةً — هوية بالبت مع اليوم).
//
// تعديل D03 الموثق على C04-§2: opacity يُصدر سلسلة ('0.4') لا رقماً — اتساقاً مع توقيع
// التكليف Record<string, string> (الانتشار الواحد في style={{}} يقبله React حرفياً).
//
// الدلالة المرجعية لكل ترجمة: renderEffectsSvg (src/main/services/typesetting/effects.ts @ fb86c35).

import type {
  GlowEffect,
  GradientEffect,
  HollowEffect,
  OutlineEffect,
  ShadowEffect,
  TextEffect,
  TextEffectStack,
} from '../editor/ballon';

/** هوية سلوك الجدول — كسر مستقبلي محسوب عند تغيير الترجمة (عند جسر 16/17) */
export const EFFECTS_CSS_VERSION = 'fxcss:v1';

/**
 * إعلانات CSS الناتجة — قيم نصية حرفية (Record<string, string>): المفاتيح camelCase
 * بأسلوب React فتُسبر في style={{}} بلا تحويل. المفاتيح الممكنة (بنوياً، بترتيب البناء):
 *   WebkitTextStroke · paintOrder · WebkitTextFillColor · textShadow ·
 *   backgroundImage · WebkitBackgroundClip · transform · transformOrigin · opacity
 * (الوثيقة الكاملة لكل مفتاح: P14-C04 §2/§3).
 */
export type EffectsCssDeclarations = Record<string, string>;

// ── حراسة شكلية (تدهور آمن — تعادل byKind) ──────────────────────────────────

const finiteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const nonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** قراءة رقمية بإسقاط آمن: غير المنتهي/الغائب ⇒ البديل المحايد (المفتاح يُتجاهل) */
const fin = (v: unknown, neutral: number): number => (finiteNumber(v) ? v : neutral);

function validOutline(e: unknown): OutlineEffect | undefined {
  const o = e as Partial<OutlineEffect> | undefined;
  if (!o || !nonEmptyString(o.color) || !finiteNumber(o.widthPx)) return undefined;
  return { kind: 'outline', color: o.color, widthPx: o.widthPx };
}

function validShadow(e: unknown): ShadowEffect | undefined {
  const s = e as Partial<ShadowEffect> | undefined;
  if (!s || !nonEmptyString(s.color) || !finiteNumber(s.offsetX) || !finiteNumber(s.offsetY) || !finiteNumber(s.blurPx)) {
    return undefined;
  }
  return { kind: 'shadow', color: s.color, offsetX: s.offsetX, offsetY: s.offsetY, blurPx: s.blurPx };
}

function validGlow(e: unknown): GlowEffect | undefined {
  const g = e as Partial<GlowEffect> | undefined;
  if (!g || !nonEmptyString(g.color) || !finiteNumber(g.blurPx)) return undefined;
  return { kind: 'glow', color: g.color, blurPx: g.blurPx };
}

function validGradient(e: unknown): GradientEffect | undefined {
  const g = e as Partial<GradientEffect> | undefined;
  if (!g || !nonEmptyString(g.from) || !nonEmptyString(g.to) || !finiteNumber(g.angleDeg)) return undefined;
  return { kind: 'gradient', from: g.from, to: g.to, angleDeg: g.angleDeg };
}

function validHollow(e: unknown): HollowEffect | undefined {
  const h = e as Partial<HollowEffect> | undefined;
  if (!h || !nonEmptyString(h.color) || !finiteNumber(h.widthPx)) return undefined;
  return { kind: 'hollow', color: h.color, widthPx: h.widthPx };
}

/** كومة محايدة بصرياً؟ — لا إعلانات على الإطلاق (أساس الهوية الفارغة C04-9) */
function isVisuallyNeutral(stack: TextEffectStack): boolean {
  if (stack.effects.length !== 0) return false;
  if (fin(stack.rotationDeg, 0) !== 0) return false;
  if (fin(stack.scale, 1) !== 1) return false;
  // الحقل يسقط من C01-S19 — يُقرأ بتقاطع موضعي حتى هبوط النوع في TextEffectStack
  if (fin((stack as { opacity?: number }).opacity, 1) !== 1) return false;
  return true;
}

/**
 * كومة التأثيرات → إعلانات CSS لمعاينة div النص (قرار C01-4/C04-2).
 *
 * - بلا كومة / غير مصفوفة / فارغة / محايدة بصرياً ⇒ `{}` — صفر مفاتيح (هوية بالبت: Z13
 *   سليم بالبناء — DEFAULT_TEXT_STYLE بلا `effects` فالدمج لا يحقن).
 * - عناصر غير تأثيرية أو نوع مجهول ⇒ تُتجاهل (تعادل byKind المحرك) — لا قذف أبداً.
 * - قيم غير منتهية/فاسدة ⇒ يُسقط نوعها كلياً (تدهور آمن — تعادل byKind).
 *
 * تسلسل البناء (ترتيب إعلان ثابت — C04 §3-ج):
 *   (1) الحدّ      WebkitTextStroke + paintOrder            [hollow ?? outline]
 *   (2) التعبئة    WebkitTextFillColor: 'transparent'       [gradient ∨ (hollow ∧ ¬outline)]
 *   (3) الظلال     textShadow = [glow, glow, shadow].join   [الأول=الأعلى ⇒ glow فوق shadow]
 *   (4) التدرج     backgroundImage + WebkitBackgroundClip    [زاوية +90 mod 360]
 *   (5) التحويل    transform + transformOrigin               [rotate(-θ) scale(s) حول 50% 50%]
 *   (6) الشفافية   opacity                                    [غياب/1 ⇒ لا سمة]
 */
export function effectsCss(stack: TextEffectStack | null | undefined): EffectsCssDeclarations {
  if (!stack || !Array.isArray(stack.effects)) return {}; // «غير صالحة شكلياً ⇒ {}» (C01-S22)
  if (isVisuallyNeutral(stack)) return {};

  // byKind — last-wins (تعادل byKind.set المحرك effects.ts:102-103) + تجاهل العناصر غير التأثيرية
  const byKind = new Map<string, TextEffect>();
  for (const e of stack.effects) {
    if (e && typeof e === 'object' && typeof (e as { kind?: unknown }).kind === 'string') {
      byKind.set((e as TextEffect).kind, e as TextEffect);
    }
  }

  // استخراج مدقق شكلياً — نوع بقيم غير منتهية/فاسدة يُهمل كلياً (تدهور آمن)
  const outline = validOutline(byKind.get('outline'));
  const shadow = validShadow(byKind.get('shadow'));
  const glow = validGlow(byKind.get('glow'));
  const gradient = validGradient(byKind.get('gradient'));
  const hollow = validHollow(byKind.get('hollow'));

  const css: EffectsCssDeclarations = {};

  // (1) الحد — خانة CSS واحدة: hollow تفوز (المحرك يرسم الحدّين متراكبين، والمعاينة ترسم
  //     hollow وحده — انحراف معلن بالاسم في #18). paint-order="stroke fill" (effects.ts:133)
  //     ≡ الخاصية نفسها في HTML text — الحد خلف التعبئة.
  const stroke = hollow ?? outline;
  if (stroke) {
    css.WebkitTextStroke = `${stroke.widthPx}px ${stroke.color}`;
    css.paintOrder = 'stroke fill';
  }

  // (2) التعبئة الشفافة: للتدرج دائماً؛ وللتفريغ عند غياب outline — مع outline تبقى التعبئة
  //     = style.color كما في طبقة حدّ المحرك (effects.ts:132). WebkitTextFillColor أداة جراحية:
  //     لا تمسّ لون الأساس الدلالي (`color` يبقى معلَناً) ولا caret/تقرير jsdom.
  if (gradient || (hollow && !outline)) css.WebkitTextFillColor = 'transparent';

  // (3) الظلال — text-shadow: الأول=الأعلى ⇒ glow (فوق) ثم shadow (القاع) — مطابقة ترتيب
  //     المحرك shadow<glow<… (effects.ts:105–127). glow ≈ feMerge(b,b,SourceGraphic)
  //     (effects.ts:123) بطبقتي ظل صفريتي الإزاحة بنفس التمويه (C04-3 — لا drop-shadow
  //     ولا «ظلين متقابلين»: إزاحة المحرك صفر).
  const layers: string[] = [];
  if (glow) layers.push(`0 0 ${glow.blurPx}px ${glow.color}`, `0 0 ${glow.blurPx}px ${glow.color}`);
  if (shadow) layers.push(`${shadow.offsetX}px ${shadow.offsetY}px ${shadow.blurPx}px ${shadow.color}`);
  if (layers.length > 0) css.textShadow = layers.join(', ');

  // (4) التدرج — زاوية المحرك (0=يمين، 90=أسفل — ballon.ts:43) → زاوية CSS (0=أعلى، 90=يمين):
  //     φ = θ+90 (mod 360) — تحقق: θ=0→90deg=يمين ✓ · θ=90→180deg=أسفل ✓ · θ=-90→0deg ✓.
  //     backgroundImage (لا background الشامل: يمحو تظليل .selected — C04 §2 ملاحظة).
  if (gradient) {
    const cssAngle = ((gradient.angleDeg + 90) % 360 + 360) % 360;
    css.backgroundImage = `linear-gradient(${cssAngle}deg, ${gradient.from}, ${gradient.to})`;
    css.WebkitBackgroundClip = 'text';
  }

  // (5) تحويل الكتلة — إشارة المحرك rotate(-θ) (موجب = عكس عقارب الساعة — A05 §2 المقيس)
  //     ⇒ CSS rotate(-θdeg) (موجب CSS = عقارب الساعة)؛ المحايد يسقط (لا سمة). المركز: مركز
  //     box إلزامياً (A05-D03 وهندسة-ب C01) ≡ '50% 50%' من border-box الـdiv. غير المنتهي ⇒
  //     يُسقط الجزء (تدهور آمن).
  const rot = fin(stack.rotationDeg, 0);
  const sc = fin(stack.scale, 1);
  const parts: string[] = [];
  if (rot !== 0) parts.push(`rotate(${-rot}deg)`);
  if (sc !== 1) parts.push(`scale(${sc})`);
  if (parts.length > 0) {
    css.transform = parts.join(' ');
    css.transformOrigin = '50% 50%';
  }

  // (6) الشفافية — كتلة-كاملة (قرار C01-10): الـdiv كوحدة (نص+تأثيرات معاً) تحاكي
  //     <g opacity> على مجموعة المحرك. الغياب/1 هوية بالبت (لا سمة). غير المنتهي ⇒ لا سمة.
  const op = (stack as { opacity?: number }).opacity; // تقاطع موضعي حتى هبوط S19
  if (finiteNumber(op) && op !== 1) css.opacity = String(op); // سلسلة — تعديل D03 الموثق أعلاه

  return css;
}
