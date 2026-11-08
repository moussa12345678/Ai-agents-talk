// STAGE 04 · PHASE 14 — حشية التأثير النقية (FR-T4-010 · C03 → مسودة D02)
// ------------------------------------------------------------------------
// «كم يوسّع حبرُ التأثيرات الشريطَ الكتابي؟» — الكومة وحدها تحدّد حشية
// جهوية (A04 §4-أ حرفياً) تُدمج بـmergePad قبل inscribedPadding (قرار
// P13-A05 (ب): erosion-قبل-inscribed — قناة P13 ذاتها) فينكمش الشريط بدل
// توسيع القصّ؛ clip يبقى bbox دائماً (IMPH-14-1 — الخيار ب مرفوض). الدوران/
// التحجيم لا يدخلان الحشية أصلاً — يُمتصان في الشكل بالتناظر المضاد T⁻¹
// (عكس سلسلة المصيّر الحرفية rotate(-θ)…scale(s) حول مركز bbox) فيُحلّ
// النظام الخطي A05 §9-2 ضمنياً بالراستر القائم: بلا حزام AABB (المثال
// المضاد 100×210@30° يخرق 1.34px مقيسة) وبلا انفراج 45° — والتقابل:
// T(المحتوى) ⊆ الشكل ⟺ المحتوى ⊆ T⁻¹(الشكل) (برهان C03 §2-ب).
//
// نقاء الوحدة عقد (نمط bubbleShape.ts): Math فقط — بلا خطوط/WASM/DOM/async
// — فتُختبر بلا ShapingService. بوابة اللا-انتهاء داخلية: NaN/±∞ ⇒ 0 في كل
// مدخل رقمي (طبقة فاسدة ⇒ مساهمتها 0 — «الحشية تدفع مقابل ما يُرسم فحسب»)،
// والتنقية تطابق المصيّر بالبت (effects.ts:177-178): !finite(deg)⇒0 ·
// scale&&scale>0?scale:1 — «الحشية/الشكل يتبعان المصيّر لا المدقق».
//
// [مسار مسودة P14-D02]: الاستيرادات بمسار المستودع (نمط المسبارات) لتشغيل
// المسودة من drafts/ — عند الهبوط في src/shared/typesetting/ تُستبدل
// بالمسارات الشقيقة: './bubbleShape' · './model' · '../domain/types' ·
// '../editor/ballon' — لا تعديل آخر في الوحدة (هبوط ميكانيكي موثق في
// P14-D02.md). lean: ثلاث صادرات فقط (تكليف D02) — counterTransform
// خاصة؛ ترقيع تصديرها عند الهبوط سطرٌ واحد إن طلبت لوحة C03 اختباراتها.
import { inscribedPadding } from './bubbleShape';
import type { WritableShape } from './bubbleShape';
import type { Padding } from './model';
import type { BBox } from '../domain/types';
import type { TextEffect, TextEffectStack } from '../editor/ballon';

/** الحشية الصفرية — singleton مجمّد: بلا كومة/فارغة/كل الطبقات غير قابلة
 *  للرسم ⇒ نفس الكائن (toBe) ⇒ الدمج لا-op ⇒ هوية P13 بالبت. */
const ZERO: Padding = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

/** بوابة اللا-انتهاء: NaN/±∞ ⇒ 0 (آمنة في كل max — لا نشر لانهاية). */
function fin(x: number): number { return Number.isFinite(x) ? x : 0; }

/**
 * توسّع حبر التأثيرات لكل جهة — نقية من الكومة وحدها (A04 §4-أ حرفياً):
 *   p_L = max(owl/2, hwl/2, gBlur, sBlur + max(0, −ox))   بالمثل للجهات.
 * · outline/hollow ⇒ widthPx/2 (hollow=w/2 تصحيح الحقيقة المؤسِّسة IMPH-14-2؛
 *   المقيس 2/2/2/3 — النموذج حدّ أعلى آمن بلا معايرة IMPH-14-5).
 * · glow ⇒ blurPx كاملاً · shadow ⇒ blurPx + إزاحة الجهة (−ox⇒يسار، +ox⇒يمين،
 *   −oy⇒أعلى، +oy⇒أسفل) · gradient/opacity ⇒ 0 دوماً (المقيس 0/0/0/0 — عتامة
 *   لا تُخصم: الحبر الخافت يُدفع له حشية كاملة).
 * · بوابات الطبقة = بوابات المصيّر حرفياً (effects.ts:119/130/140):
 *   widthPx>0 finite · glow blurPx>0 finite · shadow: أي حقل غير منتهٍ ⇒ الطبقة
 *   تسقط (blur≤0 يبقى الإزاحة — الظل يُرسم متى وُجد فلا بوابة له).
 * · تكرار النوع ⇒ last-wins (يطابق byKind.set في effects.ts:103 — لا تراكم).
 */
export function effectPadOf(stack: TextEffectStack | null | undefined): Padding {
  if (stack == null) return ZERO;
  const effects = stack.effects;
  if (effects == null || effects.length === 0) return ZERO;
  const byKind = new Map<TextEffect['kind'], TextEffect>();
  for (const e of effects) if (e != null) byKind.set(e.kind, e); // last-wins
  let left = 0, right = 0, top = 0, bottom = 0;
  const outline = byKind.get('outline');
  if (outline != null && outline.kind === 'outline') {
    const w = fin(outline.widthPx) / 2; // ≤0/NaN/∞ ⇒ fin⇒0/سالب ⇒ لا رفع
    if (w > left) left = w; if (w > right) right = w;
    if (w > top) top = w; if (w > bottom) bottom = w;
  }
  const hollow = byKind.get('hollow');
  if (hollow != null && hollow.kind === 'hollow') {
    const w = fin(hollow.widthPx) / 2;
    if (w > left) left = w; if (w > right) right = w;
    if (w > top) top = w; if (w > bottom) bottom = w;
  }
  const glow = byKind.get('glow');
  if (glow != null && glow.kind === 'glow') {
    const b = fin(glow.blurPx);
    if (b > left) left = b; if (b > right) right = b;
    if (b > top) top = b; if (b > bottom) bottom = b;
  }
  const shadow = byKind.get('shadow');
  if (shadow != null && shadow.kind === 'shadow') {
    const { blurPx, offsetX, offsetY } = shadow;
    if (Number.isFinite(blurPx) && Number.isFinite(offsetX) && Number.isFinite(offsetY)) {
      const b = blurPx > 0 ? blurPx : 0; // الظل بلا بوابة: الإزاحة تبقى وحدها
      const L = b + Math.max(0, -offsetX), R = b + Math.max(0, offsetX);
      const T = b + Math.max(0, -offsetY), B = b + Math.max(0, offsetY);
      if (L > left) left = L; if (R > right) right = R;
      if (T > top) top = T; if (B > bottom) bottom = B;
    }
  }
  if (left === 0 && right === 0 && top === 0 && bottom === 0) return ZERO;
  return { top, right, bottom, left };
}

/**
 * دمج جهوي: max لكل جهة — التعريف والعكس معاً. b صفرية (أو لانهاية ⇒ 0)
 * ⇒ نفس الكائن a بالمرجع (هوية على نطاق الصلاحية a,b ≥ 0 — بوابة
 * PADDING_INVALID:235 ترفض السالب فmax(x,0)=x محفوظة على النطاق).
 */
export function mergePad(a: Padding, b: Padding): Padding {
  const al = fin(a.left), ar = fin(a.right), at = fin(a.top), ab = fin(a.bottom);
  const bl = fin(b.left), br = fin(b.right), bt = fin(b.top), bb = fin(b.bottom);
  if (bl === 0 && br === 0 && bt === 0 && bb === 0
    && al === a.left && ar === a.right && at === a.top && ab === a.bottom) return a;
  return { left: Math.max(al, bl), right: Math.max(ar, br), top: Math.max(at, bt), bottom: Math.max(ab, bb) };
}

/**
 * التناظر المضاد T⁻¹ (عقد C03 §1-ب transformShape — خاصة هنا): قمم الشكل
 * تُدار +θ (عكس سلسلة rotate(−θ) الحرفية للمصيّر) حول مركز bbox ثم تُقسم
 * على s المنقّاة حول المركز: T⁻¹(p) = c + R(+θ)·(p−c)/s — فيُبحث المحاط
 * الأكبر في فضاء ما قبل التحويل بالراستر نفسه (يحل النظام الخطي A05 §9-2
 * بلا انفراج 45°). هوية (deg%360=0 ∧ s=1) ⇒ نفس الكائن (toBe — ثبات مفتاح
 * الكاش). rect ⇒ مضلع 4 رؤوس موسّط في bbox (إنشاء bubbleShape.ts:341)؛
 * ellipse ⇒ 24 رأساً (فرع دفاعي — التصنيف لا يُصدره عند HEAD)؛ polygon ⇒
 * قممه. التنقية تطابق المصيّر بالبت: !finite(deg)⇒0 · scale&&scale>0?scale:1
 * (NaN/0/−1/∞ ⇒ محايد).
 */
function counterTransform(
  shape: WritableShape, bbox: BBox, rotationDeg: number, scale: number,
): WritableShape {
  const deg = Number.isFinite(rotationDeg) ? rotationDeg : 0;
  const sRaw = scale && scale > 0 ? scale : 1; // effects.ts:178 حرفياً
  const s = Number.isFinite(sRaw) ? sRaw : 1; // بوابة ∞ ⇒ محايد
  if (deg % 360 === 0 && s === 1) return shape;
  const cx = bbox.x + bbox.w / 2, cy = bbox.y + bbox.h / 2;
  const rad = (deg * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  const inv = (x: number, y: number): readonly [number, number] => {
    const dx = x - cx, dy = y - cy;
    return [cx + (cos * dx - sin * dy) / s, cy + (sin * dx + cos * dy) / s];
  };
  switch (shape.kind) {
    case 'rect': {
      const x = bbox.x + (bbox.w - shape.w) / 2, y = bbox.y + (bbox.h - shape.h) / 2;
      return { kind: 'polygon', pts: [inv(x, y), inv(x + shape.w, y), inv(x + shape.w, y + shape.h), inv(x, y + shape.h)] };
    }
    case 'ellipse': {
      const pts: Array<readonly [number, number]> = [];
      for (let k = 0; k < 24; k++) {
        const t = (k * 2 * Math.PI) / 24;
        pts.push(inv(shape.cx + shape.a * Math.cos(t), shape.cy + shape.b * Math.sin(t)));
      }
      return { kind: 'polygon', pts };
    }
    default:
      return { kind: 'polygon', pts: shape.pts.map((p) => inv(p[0], p[1])) };
  }
}

/**
 * مدخل المواقع الأربعة (C03 §4 S1–S4) — يغلّف تعبير inscribed القائم
 * سطراً بسطر: بلا كومة ∨ (حشية صفرية ∧ تحويل محايد) ⇒ التعبير القائم
 * حرفياً `shape ? inscribedPadding(shape, bbox, {userPad}) : userPad`
 * (هوية P13 بالبت: نفس مفتاح الكاش ⇒ نفس المجمد ⇒ الكناري agent:202
 * أخضر بلا لمس)؛ وإلا ⇒ mergePad قبل inscribed (القرار (ب)) وإن كان
 * التحويل غير محايد فالشكل الفعّال = التناظر المضاد لـshape ?? rectOf(bbox)
 * (C03 §2-أ). بلا شكل + بلا كومة ⇒ userPad نفسه بالمرجع (فحوص toBe).
 */
export function effectAwareQuad(
  shape: WritableShape | null, bbox: BBox, userPad: Padding,
  stack: TextEffectStack | null | undefined,
): Padding {
  const fx = effectPadOf(stack);
  const deg = stack != null && Number.isFinite(stack.rotationDeg) ? stack.rotationDeg : 0;
  const sRaw = stack != null && stack.scale && stack.scale > 0 ? stack.scale : 1;
  const s = Number.isFinite(sRaw) ? sRaw : 1;
  const neutral = deg % 360 === 0 && s === 1;
  if (neutral && fx === ZERO) {
    return shape ? inscribedPadding(shape, bbox, { userPad }) : userPad;
  }
  const pad = mergePad(userPad, fx); // الدمج قبل inscribed — قناة erosion ذاتها
  if (neutral) return shape ? inscribedPadding(shape, bbox, { userPad: pad }) : pad;
  const shapeEff = counterTransform(
    shape ?? { kind: 'rect', w: bbox.w, h: bbox.h }, bbox, deg, s,
  );
  return inscribedPadding(shapeEff, bbox, { userPad: pad });
}

/**
 * ملف الشكل لمسار widthAtY (PHASE 20 — ADR-0022 · عقد A06/C02 «بيانات لا
 * closures»): يشتق WritableShape **نسبياً للصندوق** (إزاحة −bbox.x/−bbox.y —
 * المحرك يعمل بأسطر نسبية لأصل الصندوق الممرر: B07) ويطبّق التناظر المضاد
 * T⁻¹ عند الدوران/التحجيم غير المحايدَين — نفس معادلة effectAwareQuad حرفياً
 * فيكتمل التقابل: القمع يرى الحبر بعد T، والملف يرى الشكل قبل T⁻¹.
 * rect: إزاحة مركزية ضمنية (لا إحداثيات مطلقة أصلاً) · ellipse: مركزه ·
 * polygon: قممه. بلا شكل ⇒ null (مسار الحشية الرباعية القائم بالبت).
 * الدوران الكامل للدلالة موثق في ADR-0022 §القرار D5: الكومة المحايدة تمر
 * الشكل الخام؛ غير المحايدة تمر نظيره المضاد — لا فرع سقوط.
 */
export function effectAwareProfile(
  shape: WritableShape | null, bbox: BBox,
  stack: TextEffectStack | null | undefined,
): WritableShape | null {
  if (shape == null) return null;
  const deg = stack != null && Number.isFinite(stack.rotationDeg) ? stack.rotationDeg : 0;
  const sRaw = stack != null && stack.scale && stack.scale > 0 ? stack.scale : 1;
  const s = Number.isFinite(sRaw) ? sRaw : 1;
  const shifted: WritableShape =
    shape.kind === 'ellipse'
      ? { kind: 'ellipse', a: shape.a, b: shape.b, cx: shape.cx - bbox.x, cy: shape.cy - bbox.y }
      : shape.kind === 'polygon'
        ? { kind: 'polygon', pts: shape.pts.map((p) => [p[0] - bbox.x, p[1] - bbox.y] as const) }
        : shape; // rect: موسّط ضمنياً — لا إحداثيات مطلقة تُزاح
  if (deg % 360 === 0 && s === 1) return shifted;
  // التناظر المضاد حول مركز bbox (نفس counterTransform أعلاه) ثم الإزاحة النسبية
  const cx = bbox.x + bbox.w / 2, cy = bbox.y + bbox.h / 2;
  const rad = (deg * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  const inv = (x: number, y: number): readonly [number, number] => {
    const dx = x - cx, dy = y - cy;
    return [cx + (cos * dx - sin * dy) / s, cy + (sin * dx + cos * dy) / s];
  };
  switch (shape.kind) {
    case 'rect': {
      const x = bbox.x + (bbox.w - shape.w) / 2, y = bbox.y + (bbox.h - shape.h) / 2;
      return { kind: 'polygon', pts: [inv(x, y), inv(x + shape.w, y), inv(x + shape.w, y + shape.h), inv(x, y + shape.h)]
        .map((p) => [p[0] - bbox.x, p[1] - bbox.y] as const) };
    }
    case 'ellipse': {
      const pts: Array<readonly [number, number]> = [];
      for (let k = 0; k < 24; k++) {
        const t = (k * 2 * Math.PI) / 24;
        const p = inv(shape.cx + shape.a * Math.cos(t), shape.cy + shape.b * Math.sin(t));
        pts.push([p[0] - bbox.x, p[1] - bbox.y]);
      }
      return { kind: 'polygon', pts };
    }
    default:
      return { kind: 'polygon', pts: shape.pts.map((p) => {
        const q = inv(p[0], p[1]);
        return [q[0] - bbox.x, q[1] - bbox.y] as const;
      }) };
  }
}
