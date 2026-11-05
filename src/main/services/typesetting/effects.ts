// effects.hardened.ts — P14-D04 (الحاضنة): نسخة مرقّعة من
// src/main/services/typesetting/effects.ts @ fb86c35 — الجراحات الأربع (C01 §4):
//   S2: جسم validateEffectStack صار نداءً لـ validateEffectStackV2 (عقد C02 — drafts/effectsContract.ts؛
//       عند الهبوط: src/shared/typesetting/effectsContract.ts) — التوقيع العام محفوظ (stack) ⇒ {ok, errors}
//   S3: hollow لم يعد يقتل التدرج (C01 قرار 2 · C04 · C05 §2): الترتيب النهائي
//       shadow→glow→outline→fill(gradient)→hollow — حدّ التفريغ فوق تعبئة التدرج
//   S4: stack.opacity?: number [0..1] (C01 قرار 10) — سمة على <g> الجذري لكل الطبقات
//       (غيابها/فسادها ⇒ لا سمة — هوية بالبت وحصانة من opacity="NaN")
//   S5: rasterizeEffects: density 72 بلا resize — رندر 1:1 (B05 §5 · C05 §4)
// الاستيرادات النسبية وحدها عُدّلت لمسار المستودع (نمط المسبارات) لتشتغل من هنا —
// الفرق الدلالي للهبوط في الشجرة (CP0/CP4) موثق في effects-hardening.diff.md.
// المستودع نفسه لا يُلمس (قراءة فقط).
//
// TextEffectsEngine — LAYER 2 · PHASE 15
// تأثيرات على glyphs مُشكَّلة فعلاً (المواصفة السلوكية المستقلة في docs/layer-2/research/BT_EDITOR_RE.md §6):
// outline/shadow/glow/gradient/hollow + دوران/تحجيم — تُبنى فوق مسارات HarfBuzz الراسخة.
// التنفيذ: طبقات SVG مركّبة (paint-order للحدود + فلاتر feGaussianBlur للظلال/التوهج)
// ثم تنقيط عبر sharp — لا محرك نص ثانٍ ولا تكرار للتنضيد الموجود.
import type { ShapingService } from './shaping';
import type { TextLayoutResult } from './layout';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';
// S2: عقد التحقق المصعّد (وحدة نقية صفر اعتماد — C02 §1-أ). في الحاضنة يسكن
// في drafts/effectsContract.ts (توقيع مؤقت مطابق حرفياً لمسبار C02)؛ عند الهبوط
// في الشجرة: '@shared/typesetting/effectsContract' (سابقة @shared/typesetting/bubbleShape في runtime.ts).
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';

export interface EffectRenderOptions {
  x0?: number;
  y0?: number;
  width: number;
  height: number;
  /** مركز الدوران */
  rotateAround?: { x: number; y: number };
}

interface GlyphPlacement {
  d: string;
  x: number;
  y: number;
}

function esc(s: string): string {
  // P20/PL3-030: كانت الدالة identity (استبدالات لا شيء!) — حقن SVG حقيقي مُثبت (P09-03: 95% من الكانفس اخضرّ بحمولة مهاجم)
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function normalizeAngle(deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

function gradientCoords(angleDeg: number, w: number, h: number): { x1: string; y1: string; x2: string; y2: string } {
  // نقطتا نهاية على محيط صندوق التدرج باتجاه الزاوية (نمط CSS linear-gradient)
  const dir = normalizeAngle(angleDeg);
  const half = Math.min(w, h) / 2;
  const cx = w / 2;
  const cy = h / 2;
  const x1 = (cx - dir.x * half).toFixed(2);
  const y1 = (cy - dir.y * half).toFixed(2);
  const x2 = (cx + dir.x * half).toFixed(2);
  const y2 = (cy + dir.y * half).toFixed(2);
  return { x1, y1, x2, y2 };
}

/**
 * يجمع مسارات غليفات كل الأسطر مرة واحدة (تُرجَع بوحدات بكسل عند حجم السطر).
 * مواصفة السلوك: المسار وحده أساس كل الطبقات (لا عنصر <text> إطلاقاً —
 * لضمان اتحاد التشكيل العربي بين طبقات التأثير والنص النهائي).
 */
async function collectGlyphPlacements(
  shaper: ShapingService,
  result: TextLayoutResult,
  x0: number,
  y0: number,
): Promise<GlyphPlacement[]> {
  const out: GlyphPlacement[] = [];
  for (const line of result.lines) {
    for (const g of line.glyphs) {
      // PHASE 10 (S4-003/S4-004): مسار الغليف من خطه الذي شكَّله (run احتياطي
      // يرسم بمخط خطه — لا افتراضي الخدمة). غائب = سلوك ما قبل المرحلة.
      const d = await shaper.glyphPath(g.fontPath, g.gid, line.fontSize);
      if (!d) continue;
      out.push({ d, x: x0 + g.x, y: y0 + g.y });
    }
  }
  return out;
}

function glyphPath(p: GlyphPlacement): string {
  return `<path d="${esc(p.d)}" transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(1 -1)"/>`;
}

/**
 * يبني SVG كامل التأثيرات لكتلة نص واحدة.
 * ترتيب الرسم (من الخلف للأمام) — PHASE 14/S3 (C01 قرار 2 · C04 · C05 §2):
 *   1) shadow (نسخة مموّهة مزاحة)
 *   2) glow (نسخة مموّهة خلف النص)
 *   3) outline (حدّ بخاصية paint-order="stroke fill")
 *   4) fill (متدرج) — تعبئة تحت حدّ التفريغ: يرسم مع hollow (لم يعد hollow يقتله)
 *   5) hollow (تفريغ: حدّ فقط فوق التعبئة — لا يقتل التدرج)
 * ثم دوران/تحجيم/شفافية الكتلة كاملة حول المركز المحدد (opacity على <g> الجذري — S4).
 */
export async function renderEffectsSvg(
  shaper: ShapingService,
  layout: TextLayoutResult,
  stack: TextEffectStack,
  opts: EffectRenderOptions,
  fillColor = '#111111',
): Promise<string> {
  const x0 = opts.x0 ?? 0;
  const y0 = opts.y0 ?? 0;
  const glyphs = await collectGlyphPlacements(shaper, layout, x0, y0);
  if (glyphs.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}"></svg>`;
  }

  const defs: string[] = [];
  const layers: string[] = [];
  const byKind = new Map<TextEffect['kind'], TextEffect>();
  for (const e of stack.effects) byKind.set(e.kind, e);

  const shadow = byKind.get('shadow');
  if (shadow && shadow.kind === 'shadow') {
    defs.push(
      `<filter id="zshadow" x="-50%" y="-50%" width="200%" height="200%">` +
        `<feGaussianBlur in="SourceGraphic" stdDeviation="${Math.max(0.1, shadow.blurPx / 2)}"/></filter>`,
    );
    layers.push(
      `<g fill="${esc(shadow.color)}" filter="url(#zshadow)" transform="translate(${shadow.offsetX} ${shadow.offsetY})">` +
        glyphs.map(glyphPath).join('') +
        `</g>`,
    );
  }

  const glow = byKind.get('glow');
  if (glow && glow.kind === 'glow' && glow.blurPx > 0) {
    defs.push(
      `<filter id="zglow" x="-50%" y="-50%" width="200%" height="200%">` +
        `<feGaussianBlur in="SourceGraphic" stdDeviation="${glow.blurPx / 2}" result="b"/>` +
        `<feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>` +
        `</filter>`,
    );
    layers.push(`<g fill="${esc(glow.color)}" filter="url(#zglow)">${glyphs.map(glyphPath).join('')}</g>`);
  }

  const outline = byKind.get('outline');
  if (outline && outline.kind === 'outline' && outline.widthPx > 0) {
    layers.push(
      `<g fill="${esc(fillColor)}" stroke="${esc(outline.color)}" stroke-width="${outline.widthPx}" ` +
        `stroke-linejoin="round" paint-order="stroke fill">` +
        glyphs.map(glyphPath).join('') +
        `</g>`,
    );
  }

  // S3 (C01 §4 · C04 · C05 §2): hollow مُعلن هنا (تقرأه تعبئة الاحتياط أدناه)
  // لكن طبقته تُبث آخراً — حدّ التفريغ فوق التعبئة. الكلمة المرجعية:
  // hollow = حدّ فقط فوق تعبئة التدرج (لا يقتلها).
  const hollow = byKind.get('hollow');

  // ح2 (F04/G01 — إصلاح G10): كومة تحويل-فقط/شفافية-فقط — byKind فارغ وغير محايد:
  // التعبئة الاحتياطية إلزامية وإلا يختفي النص كلياً في القمع (المعاينة ترسمه
  // والأنابيب تُضيّق الشريط لأجله — F01/G10). الكومة المحايدة الفارغة تظل
  // 78B بالهوية (isVisuallyNeutral يخطيها قبل النداء — والنداء المباشر يظل فارغاً).
  const transformOnly = byKind.size === 0
    && (((stack.rotationDeg ?? 0) % 360) !== 0 || (stack.scale ?? 1) !== 1 || stack.opacity !== undefined);

  const gradient = byKind.get('gradient');
  if (gradient && gradient.kind === 'gradient') {
    // P20/PL3-107: كان التدرج يرسم لوناً صلباً — gradientUnits الافتراضية objectBoundingBox
    // تقرأ إحداثيات البكسل ككسور (≈0) فينهار التدرج إلى لون النهاية.
    // الإصلاح: userSpaceOnUse لكل غليف، مع إسقاط نقطتي التدرج العالميتين على فضاء الغليف المحلي:
    // مسار الغليف يحمل transform="translate(x y) scale(1 -1)" فالإحداثي المحلي = (X - x, y - Y).
    // PHASE 14/S3 (C01 قرار 2): حُذف شرط !hollow — التدرج تعبئةً تحت حدّ التفريغ
    // (A01 قاس السقوط الصامت: combined-all5 ⇒ linearGradient=0).
    const g = gradientCoords(gradient.angleDeg, opts.width, opts.height);
    const glyphsForGradient = glyphs as { d: string; x: number; y: number }[];
    let gi = 0;
    for (const glyph of glyphsForGradient) {
      const id = `zgrad-${gi++}`;
      const x1l = Number(g.x1) - glyph.x;
      const y1l = glyph.y - Number(g.y1);
      const x2l = Number(g.x2) - glyph.x;
      const y2l = glyph.y - Number(g.y2);
      defs.push(
        `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1l.toFixed(2)}" y1="${y1l.toFixed(2)}" x2="${x2l.toFixed(2)}" y2="${y2l.toFixed(2)}">` +
          `<stop offset="0" stop-color="${esc(gradient.from)}"/><stop offset="1" stop-color="${esc(gradient.to)}"/>` +
          `</linearGradient>`,
      );
      layers.push(
        `<path d="${esc(glyph.d)}" fill="url(#${id})" transform="translate(${glyph.x.toFixed(2)} ${glyph.y.toFixed(2)}) scale(1 -1)"/>`,
      );
    }
  } else if (!outline && !hollow && (shadow || glow || transformOnly)) {
    // لا تأثير أمامي: نرسم التعبئة الصلبة كي يعمل الظل/التوهج وحده — أو كومة
    // تحويل-فقط (ح2) كي لا يختفي النص تحت الدوران/التحجيم/الشفافية.
    // (hollow ما زال يخنق هذه التعبئة الصلبة فقط — التفريغ بلا تدرج = بلا حبر:
    // قاعدة inkInFx في C05 §2-ب — التدرج وحده استثني بجراحة S3 لأنه تعبئة صريحة من المستخدم)
    layers.push(`<g fill="${esc(fillColor)}">${glyphs.map(glyphPath).join('')}</g>`);
  }

  // S3: طبقة التفريغ تُبث بعد التعبئة (التدرج/الأولى) — حدّ فقط فوقها، بلا fill="none" قاتل للتدرج.
  if (hollow && hollow.kind === 'hollow' && hollow.widthPx > 0) {
    layers.push(
      `<g fill="none" stroke="${esc(hollow.color)}" stroke-width="${hollow.widthPx}" stroke-linejoin="round">` +
        glyphs.map(glyphPath).join('') +
        `</g>`,
    );
  }

  const rotate = stack.rotationDeg ?? 0;
  const scale = stack.scale && stack.scale > 0 ? stack.scale : 1;
  const cx = opts.rotateAround?.x ?? opts.width / 2;
  const cy = opts.rotateAround?.y ?? opts.height / 2;
  const groupTransform =
    rotate !== 0 || scale !== 1
      ? ` transform="rotate(${(-rotate).toFixed(3)} ${cx.toFixed(2)} ${cy.toFixed(2)}) translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})"`
      : '';

  // S4 (C01 قرار 10 · S19 في ballon.ts): opacity الكومة كلها [0..1] — سمة على <g> الجذري
  // (نفس موضع rotation/scale). الغياب/غير-منتهي/خارج [0..1] ⇒ لا سمة إطلاقاً:
  // هوية بالبت مع الأصل، وحصانة بنيوية من تسريب opacity="NaN" إلى librsvg.
  // (الكومة تُمرَّر بعد البوابة في المسار الموصول — الحارس هنا دفاع أخير لا بديل عن C02 §6-ج)
  const opacityValue = (stack as TextEffectStack & { opacity?: unknown }).opacity;
  const opacityAttr =
    typeof opacityValue === 'number' && Number.isFinite(opacityValue) && opacityValue >= 0 && opacityValue <= 1
      ? ` opacity="${opacityValue}"`
      : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}">` +
    (defs.length ? `<defs>${defs.join('')}</defs>` : '') +
    `<g${opacityAttr}${groupTransform}>${layers.join('')}</g>` +
    `</svg>`
  );
}

/** ينقّط طبقة تأثيرات (SVG → PNG) بأبعاد محددة */
export async function rasterizeEffects(svg: string, _width: number, _height: number): Promise<Uint8Array> {
  const sharpMod = await import('sharp');
  const sharp = sharpMod.default;
  const buf = Buffer.from(svg, 'utf8');
  // PHASE 14 (B05 §5 · P14-C05 §4 · S5): توحيد الشبكة على 72 (رندر 1:1). كل SVG في مسارَي
  // renderEffectsSvg (هنا و:97 والفرع الفارغ) يحمل width/height بالبكسل فيرندر librsvg عند 72dpi
  // بكسلاً-لبكسل. density:96+resize كان يضع حبر التأثير على شبكة عينات مختلفة عن
  // شبكة طبقة الأساس (B05: 11.06% من بكسلات fx تختلف بين الشبكتين) — وfit:'fill'
  // يشوِّه عند أي اختلاف أبعاد (R9 من C01 تُغلق بالبناء).
  // المعاملان يبقيان في التوقيع (توافق المستدعين القائمين — l2-effects.test.ts:128-132)
  // ويُهمَلان عمداً: كانفس الصفحة يحمل الأبعاد دائماً.
  const out = await sharp(buf, { density: 72 }).png().toBuffer();
  return new Uint8Array(out);
}

/**
 * يركّب طبقة تأثيرات شفافة فوق صورة أساس — non-destructive (الأصل لا يُعدّل).
 */
export async function compositeEffects(
  basePng: Uint8Array,
  effectsPng: Uint8Array,
  box: { x: number; y: number },
): Promise<Uint8Array> {
  const sharpMod = await import('sharp');
  const sharp = sharpMod.default;
  const out = await sharp(Buffer.from(basePng))
    .composite([{ input: Buffer.from(effectsPng), left: Math.max(0, Math.round(box.x)), top: Math.max(0, Math.round(box.y)) }])
    .png()
    .toBuffer();
  return new Uint8Array(out);
}

/**
 * تحقق بنيوي (S2 — C01 §4 · C02): الجسم صار نداءً لعقد التحقق المصعّد
 * validateEffectStackV2 — ثمانية أكواد مصنّفة، كليّة (لا تقذف أبداً)، تراكمية،
 * hex حصراً، مدى مسمّى لكل حقل (يغلق فجوات A02 ق1–ق9: NaN/الألوان/±1e9/التكرار...).
 * التوقيع العام محفوظ حرفياً: (stack) ⇒ {ok, errors} — قناة IPC القائمة
 * (ipc.ts:305) وl2-effects.test.ts يريان نفس الشكل. عند الهبوط في الشجرة
 * (CP0/CP4 — C02 §8 بند 4): مصدر الحقيقة الواحد هو العقد، وهذه تصبح إعادة
 * توجيه (أو تُحذف لمصلحة engineDispatch.ts:275 المعاد توجيهه أصلاً).
 */
export function validateEffectStack(stack: TextEffectStack): { ok: boolean; errors: string[] } {
  const r = validateEffectStackV2(stack);
  return { ok: r.ok, errors: r.errors };
}
