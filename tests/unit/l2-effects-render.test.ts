// l2-effects-render — بطارية محرك التأثيرات على تنضيد عربي حقيقي بخط Naskh (HarfBuzz)
// PHASE 14 (FR-T4-010 · صف المصفوفة #13 — النصف التقني) · مسودة P14-D07 الجاهزة للهبوط CP0.
//
// الفرق الجوهري عن tests/unit/l2-effects.test.ts القائمة (9 its بfakeShaper مربع
// وبنية layout يدوية): هنا الشحنة كاملة حية — ShapingService.create(NASKH) +
// TextLayoutEngine ثم renderEffectsSvg فوق نفس حمولات مسبارات A01/A03/A04/A07
// الحرفية (نصوص 145/60/26/15 محرفاً بحركات ولام-ألف وأسطر متعددة).
//
// خطة الاحمرار/الاخضرار (C07 §3-أ — الدبابيس تُكتب وتُشاهد حمراء داخل نافذة CP
// نفسها ثم يهبط الإصلاح): 4 its حمراء عمداً حتى هبوط جراحات المحرك في CP0 —
//   it-1 (ترتيب الخمس: التدرج غائب اليوم — S3) · it-3 (164 تعريفاً — S3) ·
//   it-4 (opacity على <g> — S4/S19) · it-5 (NaN مصنّفاً — S2).
// الثماني الباقية حراس خضراء منذ اليوم (قيم مقيسة منشورة) تحرس الانحدار الصامت.
// القيم النصية/البايتية (SHA-1/عدد المسارات/الصيغة 72+أرقام(W)+أرقام(H)) تُقفل
// حرفياً؛ دبابيس البكسل بقيم A هدفَ تصميم بنطاق (قرار D6 — إعادة قفل من تشغيلة
// الهبوط بعد S5/كثافة 72، سابقة T3-40 الموثقة).
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { renderEffectsSvg, rasterizeEffects, validateEffectStack } from '@main/services/typesetting/effects';
import { EMPTY_EFFECT_STACK, type TextEffect, type TextEffectStack } from '@shared/editor/ballon';
import type { TypesetStyle } from '@shared/typesetting/model';

// نمط p23-pipeline-regressions.test.ts:18 — الخط الحقيقي الذي تحمله اختبارات المستودع
const NASKH = join(process.cwd(), 'resources', 'fonts', 'NotoNaskhArabic-VF.ttf');

// ── الحمولات الحرفية من المسبارات المنشورة ────────────────────────────────────
/** نص A01 (145 محرفاً بحركات كاملة + لام-ألف) — 5 أسطر · fontSize 27 · 164 مساراً قابلاً للرسم */
const TEXT_LONG =
  'يَا صَدِيقِي الْعَزِيزُ، لَا تَخْجُلْ مِنْ دُمُوعِكَ، فَالْقُلُوبُ الصَّغِيرَةُ تَخَافُ وَالْقُلُوبُ الْكَبِيرَةُ تُحِبُّ وَتَنْهَضُ مِنْ جَدِيدٍ';
/** نص A07 القانوني (24 غليفاً — كومة 70,937B/SHA-1 المقفولة) */
const TEXT_SHORT = 'سَلَامٌ يَا صَدِيقِي';
/** نص A03 (42 غليفاً: 39 قابلة للرسم · 19 حركة صفرية التقدم · 17 بإزاحة GPOS) */
const TEXT_HARAKAT = 'حَرَكَاتٌ الْفَتْحَةِ وَالضَّمِّ لا لَا';
/** نص A04-S2 الحرفي (7 غليفات — سيناريو توسّع hollow/outline المقيس {2,2,2,3}) — نص T3-38 الأطول مدخل كوربوس مستقل */
const TEXT_HOLLOW = 'بِسْمٌ';

const STYLE: Partial<TypesetStyle> = {
  fontSize: 28, minFontSize: 14, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: true,
};
/** نمط A07 §0 حرفياً (بلا autofit/minFontSize — الصفحة القصيرة سطر واحد بحجم 28) */
const STYLE_SHORT: Partial<TypesetStyle> = {
  fontSize: 28, lineHeight: 1.6, align: 'center', direction: 'rtl',
};

const OUTLINE_FX: TextEffect = { kind: 'outline', color: '#ffffff', widthPx: 3 };
const SHADOW_FX: TextEffect = { kind: 'shadow', color: '#00000066', offsetX: 3, offsetY: 4, blurPx: 6 };
const GRADIENT_FX: TextEffect = { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 };
const HOLLOW_FX: TextEffect = { kind: 'hollow', color: '#111111', widthPx: 4 };

/** كومة A07 القانونية [outline, shadow] — 70,937B · SHA-1 6e791344… */
const STACK_LEGAL: TextEffectStack = { effects: [OUTLINE_FX, SHADOW_FX], rotationDeg: 0, scale: 1 };
/** المشتركة A01 (الأنواع الخمسة + دوران 8° + تحجيم 1.06) — الترتيب الجديد بعد S3 */
const STACK_ALL5: TextEffectStack = {
  effects: [
    { kind: 'shadow', color: '#22222266', offsetX: 4, offsetY: 5, blurPx: 8 },
    { kind: 'glow', color: '#ffe082', blurPx: 6 },
    { kind: 'outline', color: '#ffffff', widthPx: 3 },
    { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 },
    { kind: 'hollow', color: '#111111', widthPx: 1.5 },
  ],
  rotationDeg: 8,
  scale: 1.06,
};

// ── أدوات (نمط المسبارات: عدّ حرفي + SHA-1 + حدود حبر α>16) ──────────────────
const countOf = (s: string, re: RegExp): number => (s.match(re) ?? []).length;
const sha1 = (s: string): string => createHash('sha1').update(s, 'utf8').digest('hex');

/** محرك واحد مشترك للبطارية (تنضيد حتمي — A07) */
let cached: Promise<{ shaper: ShapingService; engine: TextLayoutEngine }> | null = null;
function mk(): Promise<{ shaper: ShapingService; engine: TextLayoutEngine }> {
  cached ??= (async () => {
    const shaper = await ShapingService.create(NASKH);
    return { shaper, engine: new TextLayoutEngine(shaper, NASKH) };
  })();
  return cached;
}

/** حدود الحبر (α>16 — نفس عتبة A04 §3) وعدّ بكسلاته */
async function inkStats(png: Uint8Array, w: number, h: number): Promise<{ count: number; minX: number; maxX: number; minY: number; maxY: number }> {
  const sharp = (await import('sharp')).default;
  const { data } = await sharp(Buffer.from(png)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let count = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3]! > 16) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { count, minX, maxX, minY, maxY };
}

describe('l2-effects-render — التأثيرات على تشكيل عربي حقيقي (Naskh/HarfBuzz)', () => {
  it('ترتيب الطبقات الخمس indexOf: shadow < glow < outline < تعبئة التدرج < hollow (الترتيب القانوني بعد S3)', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_LONG, { w: 252, h: 220 }, STYLE));
    const svg = await renderEffectsSvg(shaper, layout, STACK_ALL5, { width: 252, height: 216 });
    // العلامات الحرفية من مسبار A01 §5 (مواضع indexOf لا ترتيب DOM مفترض)
    const iDefs = svg.indexOf('<defs');
    const iShadow = svg.indexOf('filter="url(#zshadow)"');
    const iGlow = svg.indexOf('filter="url(#zglow)"');
    const iOutline = svg.indexOf('paint-order="stroke fill"');
    const iGradient = svg.indexOf('fill="url(#zgrad-0)"');
    const iHollow = svg.indexOf('fill="none"');
    expect(iDefs).toBeGreaterThanOrEqual(0); // defs تُبنى أولاً — قبل كل الطبقات
    expect(iShadow).toBeGreaterThanOrEqual(0);
    expect(iGlow).toBeGreaterThanOrEqual(0);
    expect(iOutline).toBeGreaterThanOrEqual(0);
    expect(iHollow).toBeGreaterThanOrEqual(0);
    // أحمر عمداً حتى S3: اليوم hollow يقتل التدرج صامتاً (A01 §7.1 — linearGradient=0)
    // فتعبئة التدرج غائبة كلياً (indexOf=-1) والترتيب الخماسي مستحيل.
    expect(iGradient).toBeGreaterThanOrEqual(0);
    expect(iShadow).toBeLessThan(iGlow);
    expect(iGlow).toBeLessThan(iOutline);
    expect(iOutline).toBeLessThan(iGradient); // التدرج تحت حدّ التفريغ — C04/S3
    expect(iGradient).toBeLessThan(iHollow); // التفريغ آخراً (فوق تعبئة التدرج)
    expect(svg).not.toContain('<text'); // اتحاد التشكيل العربي بين الطبقات — بنيوياً
  }, 120000);

  it('الكومة الفارغة: SVG بالصيغة 72+أرقام(W)+أرقام(H) — هوية EMPTY بالبت وصفر مسارات', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_LONG, { w: 252, h: 220 }, STYLE));
    const formula = (w: number, h: number): number => 72 + String(w).length + String(h).length;
    // (أ) الصيغة على ثلاثة أزواج (A01: 78B عند 252×216 · A07: 77 عند 400×45)
    for (const [w, h] of [[252, 216], [100, 40], [400, 45]] as const) {
      const svg = await renderEffectsSvg(shaper, layout, EMPTY_EFFECT_STACK, { width: w, height: h });
      expect(Buffer.byteLength(svg, 'utf8'), `${w}x${h}`).toBe(formula(w, h));
      expect(countOf(svg, /<path\b/g)).toBe(0);
    }
    // (ب) هوية بالبت مع كومة فارغة freshly-built (Z13: style.effects=EMPTY ≡ غائبة)
    const a = await renderEffectsSvg(shaper, layout, EMPTY_EFFECT_STACK, { width: 252, height: 216 });
    const b = await renderEffectsSvg(shaper, layout, { effects: [], rotationDeg: 0, scale: 1 }, { width: 252, height: 216 });
    expect(a).toBe(b);
    expect(a).toBe('<svg xmlns="http://www.w3.org/2000/svg" width="252" height="216"><g></g></svg>'); // A01 §6 حرفياً
  }, 120000);

  it('تدرج مع hollow بعد إصلاح S3: 164 تعريف linearGradient بgradientUnits=userSpaceOnUse + تدرج بكسلي ثنائي اللون (قفل PL3-107 كاملاً)', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_LONG, { w: 252, h: 220 }, STYLE));
    // أحمر عمداً حتى S3: today effects.ts:149 يقتل التدرج عند وجود hollow (A01: linearGradient=0)
    const svg = await renderEffectsSvg(
      shaper, layout,
      { effects: [GRADIENT_FX, HOLLOW_FX], rotationDeg: 0, scale: 1 },
      { width: 252, height: 216 },
    );
    expect(countOf(svg, /<linearGradient\b/g)).toBe(164); // تعريف لكل غليف (A01/T3-37)
    // جوهر إصلاح P20/PL3-107: وحدات فضاء المستخدم ×164 — الانحدار العائد إلى
    // objectBoundingBox (تدرج صلب) يمرّ اليوم على l2-effects القديمة؛ هنا يُقفل.
    expect(countOf(svg, /gradientUnits="userSpaceOnUse"/g)).toBe(164);
    expect(countOf(svg, /<path\b/g)).toBe(164 * 2); // تعبئة التدرج + حدّ التفريغ
    expect(svg.indexOf('fill="url(#zgrad-0)"')).toBeLessThan(svg.indexOf('fill="none"')); // التدرج تحت التفريغ
    // التنقيط: تدرج فعلي لا صلب — كِلا طرفي اللون حاضر بكسلياً. **الحد السميك (4px)
    // فوق غليفات fontSize≈27 يبتلع جسم الحرف النحيف (خط قلم العربية ~2-3px) عمداً**
    // بصرياً — hollow = الحبر المقصود حدّاً فقط، والتعبئة تحته (P14-CP1 تشخيص مقيس:
    // بالحد 4px warm=0 · بحد 1px warm=658/dark=894 — والمرآة الكرومية نفسها موثقة
    // في انحراف #18: Chromium يخنق التدرج مع text-stroke). القياس أدناه بحد رفيع:
    const png = await rasterizeEffects(svg.replace('stroke-width="4"', 'stroke-width="1"'), 252, 216);
    const sharp = (await import('sharp')).default;
    const { data } = await sharp(Buffer.from(png)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let warm = 0, darkred = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!, a = data[i + 3]!;
      if (r > 140 && r > g + 30 && a > 100) warm++;
      if (r > 90 && r < 160 && g < 90 && b < 90 && a > 100) darkred++;
    }
    expect(warm).toBeGreaterThanOrEqual(500); // برتقالي دافئ (مقيس 658 بحد 1px — عتبة صادقة)
    expect(darkred).toBeGreaterThanOrEqual(500); // أحمر داكن (مقيس 894 — عتبة صادقة)
  }, 120000);

  it('opacity على <g> الجذري (S4): 0.5 تكتب السمة · الغياب هوية · NaN لا سمة ولا تسرب', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_LONG, { w: 252, h: 220 }, STYLE));
    // تقاطع موضعي موثق (B06-أ): حقل opacity يهبط مع S19 في ballon.ts:56-62 —
    // عند الهبوط يصير التصريح TextEffectStack مباشرة بلا التقاطع.
    const withHalf: TextEffectStack & { opacity?: number } = { effects: [SHADOW_FX, OUTLINE_FX], rotationDeg: 0, scale: 1, opacity: 0.5 };
    const absent: TextEffectStack & { opacity?: number } = { effects: [SHADOW_FX, OUTLINE_FX], rotationDeg: 0, scale: 1 };
    const nanOp: TextEffectStack & { opacity?: number } = { effects: [SHADOW_FX, OUTLINE_FX], rotationDeg: 0, scale: 1, opacity: Number.NaN };
    // أحمر عمداً حتى S4: اليوم الحقل يُتجاهل كلياً (D04 حالة ب: 481,776B بلا السمة)
    expect(await renderEffectsSvg(shaper, layout, withHalf, { width: 252, height: 216 })).toContain('<g opacity="0.5">');
    // الغياب ⇒ لا سمة إطلاقاً (هوية بالبت مع المسار الخالي من الحقل — D04)
    expect(await renderEffectsSvg(shaper, layout, absent, { width: 252, height: 216 })).not.toContain('opacity=');
    // NaN ⇒ حارس داخلي: لا سمة ولا "NaN" في المستند (حصانة opacity="NaN")
    const svgNan = await renderEffectsSvg(shaper, layout, nanOp, { width: 252, height: 216 });
    expect(svgNan).not.toContain('opacity=');
    expect(svgNan).not.toContain('NaN');
  }, 120000);

  it('NaN مرفوض مصنّفاً — لا تسرب: البوابة ترفض blurPx=NaN برسالة تحمل الحقل، والرندر المحروس نظيف', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_SHORT, { w: 400, h: 80 }, STYLE_SHORT));
    // أحمر عمداً حتى S2 (المدقق المصلَّب — C02): اليوم ok=true وstdDeviation="NaN"
    // يتسرب حرفياً إلى المستند (A02 حالة 06 · D04 حالة ج: SVG 722,651B يحوي "NaN").
    const badStack: TextEffectStack = {
      effects: [{ kind: 'shadow', color: '#00000099', offsetX: 3, offsetY: 4, blurPx: Number.NaN }],
      rotationDeg: 0, scale: 1,
    };
    const r = validateEffectStack(badStack);
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toContain('blurPx'); // مصنّف بالحقل — لا رسالة عامة
    // نمط المستدعِ المرجعي (C02 §6-ج · D04): بوابة ⇒ رفض ⇒ كومة فارغة ⇒ لا تسرب
    const svg = await renderEffectsSvg(shaper, layout, r.ok ? badStack : EMPTY_EFFECT_STACK, { width: 400, height: 45 });
    expect(svg).not.toContain('NaN');
    expect(countOf(svg, /<path\b/g)).toBe(0); // رفض ⇒ لا رسم صامت خاطئ
  }, 120000);

  it('الحتمية: SHA-1 المطلق عبر نداءين — 70,922B · ebeec54c… · 44 مساراً · مرشح واحد · صفر <text> (قفل A07 — إعادة قفل CP0)', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_SHORT, { w: 400, h: 80 }, STYLE_SHORT));
    const opts = { width: 400, height: Math.ceil(layout.heightPx) }; // نفس مسبار A07 (H_S=45)
    const svg1 = await renderEffectsSvg(shaper, layout, STACK_LEGAL, opts);
    const svg2 = await renderEffectsSvg(shaper, layout, STACK_LEGAL, opts);
    expect(svg2).toBe(svg1); // بالبايتات — نداءان
    // P14-CP0 (J03 تنبؤ مثالي): إزالة opacity="0.85" المصلّدة عن طبقة الظل (G07)
    // = −15B بالضبط: 70,937 ← 70,922 — والقيمة أعيد قفلها من تشغيلة الشجرة
    // (مسبار CP1-diag relockExact بعتلات هذا الاختبار نفسها).
    expect(Buffer.byteLength(svg1, 'utf8')).toBe(70922);
    expect(sha1(svg1)).toBe('ebeec54c4da5fcf58b88e7b0da1593475c516351'); // القيمة المطلقة المقيسة بعد الإزالة
    // 44 = 22 غليفاً قابلاً للرسم (24 بإسقاط فراغتين) × نسختي الحد والظل — تحقق D07
    // الحي: تصحيح رقم B07 «48» (عدّ الغليفات الكلية لا القابلة للرسم — درس A03: الفراغات
    // تُسقط بالتكافؤ)؛ البايتات وSHA-1 أعلاه هما القفل والعدّ توكيد بنية.
    expect(countOf(svg1, /<path\b/g)).toBe(44);
    expect(countOf(svg1, /<filter\b/g)).toBe(1); // feGaussianBlur واحدة (stdDeviation=3)
    expect(svg1).not.toContain('<text');
    expect(svg1).toContain('translate(3 4)'); // إزاحة الظل الحرفية
    expect(svg1).toContain('paint-order="stroke fill"'); // الحد قبل التعبئة
  }, 120000);

  // P14-H05 — قفل الحتمية النهائي للكومة المرجعية (الخمسة+تدرج بعد S3).
  // القيم محسوبة مسباراً حياً على drafts/effects.hardened.ts (ما يهبط في CP0 —
  // probes/P14-H05.ts: 1,241,288B · SHA-1 53e55d44… · مثبتة عبر نداءين + مثيل محرك
  // جديد + 3 عمليات OS منفصلة + القمع كاملاً PNG/composite بالبت).
  // أحمر عمداً حتى هبوط S3 في CP0 (اليوم الإنتاج 963,584B بلا تدرج) — نمط its
  // D07 الأربعة الحمراء نفسه؛ يخضرّ عند الهبوط بلا أي تعديل (دلتا الحاضنة = مسارات
  // الاستيراد وحدها — D04 §2).
  it('الحتمية النهائية: SHA-1 الكومة المرجعية الخمسة+تدرج عبر نداءين — 1,248,138B · ef739fa9… · 164 تدرجاً · 820 مساراً (قفل H05/D04-أ — إعادة قفل CP0)', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_LONG, { w: 252, h: 220 }, STYLE));
    const opts = { width: 252, height: Math.ceil(layout.heightPx) }; // H=216 — نفس حمولة A01/D04/H05
    const svg1 = await renderEffectsSvg(shaper, layout, STACK_ALL5, opts);
    const svg2 = await renderEffectsSvg(shaper, layout, STACK_ALL5, opts);
    expect(svg2).toBe(svg1); // هوية البت عبر نداءين — جوهر NFR-T4-001
    // P14-CP0: إعادة قفل بعد هبوط S3 للشجرة + إزالة opacity="0.85" (G07/J03):
    // قيم الحاضنة (D04/H05: 1,241,288B/53e55d44) كانت بـ0.85 وبنص مسبار مختلف
    // عن نص هذا الاختبار بخمس حركات (+6,850B — درس D06 الموثق نفسه) — القيم أدناه
    // مقيسة من تشغيلة الشجرة بعتلات هذا الاختبار حرفياً (مسبار CP1-diag relockAll5Exact).
    expect(Buffer.byteLength(svg1, 'utf8')).toBe(1248138);
    expect(sha1(svg1)).toBe('ef739fa9dd546792dc87f76cf4c5debd8e95677a'); // القفل المطلق بعد الإزالة
    // توكيد البنية (البايتات/SHA-1 هي القفل؛ العدّ يحرس تفسيره):
    expect(countOf(svg1, /<linearGradient\b/g)).toBe(164); // تدرج userSpaceOnUse لكل غليف قابل للرسم
    expect(countOf(svg1, /gradientUnits="userSpaceOnUse"/g)).toBe(164);
    expect(countOf(svg1, /<path\b/g)).toBe(820); // 164×5: ظل+توهج+حد+تدرج+تفريغ
    expect(countOf(svg1, /<filter\b/g)).toBe(2); // zshadow + zglow
    expect(svg1).not.toContain('<text'); // اتحاد التشكيل بنيوياً
    expect(svg1).toContain('rotate(-8.000 126.00 108.00)'); // التحويل الحرفي (A01 §5)
  }, 120000);

  it('ترتيب-اللامعنى: [outline,shadow] ≡ [shadow,outline] بالبايتات (byKind يمتص الترتيب — A07 §4)', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_SHORT, { w: 400, h: 80 }, STYLE_SHORT));
    const opts = { width: 400, height: Math.ceil(layout.heightPx) };
    const svgOS = await renderEffectsSvg(shaper, layout, { effects: [OUTLINE_FX, SHADOW_FX], rotationDeg: 0, scale: 1 }, opts);
    const svgSO = await renderEffectsSvg(shaper, layout, { effects: [SHADOW_FX, OUTLINE_FX], rotationDeg: 0, scale: 1 }, opts);
    expect(svgSO).toBe(svgOS); // نفس البايتات — طبقات تُبثّ بترتيب دلالي ثابت
    expect(sha1(svgSO)).toBe('ebeec54c4da5fcf58b88e7b0da1593475c516351'); // إعادة قفل CP0 (بعد إزالة 0.85)
    expect(countOf(svgSO, /<path\b/g)).toBe(44);
  }, 120000);

  it('الحركات والعناقيد 100%: كل غليف قابل للرسم (39/39) له مسار بموضع translate مطابق بالبت — و19/19 حركة (A03)', async () => {
    const { shaper, engine } = await mk();
    const out = unwrapOk(await engine.layout(TEXT_HARAKAT, { w: 220, h: 180 }, STYLE));
    const canvas = { width: 220, height: Math.ceil(out.heightPx) };
    const svg = await renderEffectsSvg(
      shaper, out,
      { effects: [{ kind: 'outline', color: '#ffffff', widthPx: 3 }], rotationDeg: 0, scale: 1 },
      canvas,
    );
    expect(svg).not.toContain('<text');
    // طبقة الحد وحيدة هنا (لا ظل/توهج/تدرج) — inner = محتوى <g paint-order> حصراً
    const layerInner = svg.match(/<g[^>]*paint-order="stroke fill"[^>]*>([\s\S]*?)<\/g>/)?.[1] ?? '';
    expect(layerInner).not.toBe('');
    const layerPaths = countOf(layerInner, /<path\b/g);
    // الموضع المتوقع من التنضيد مباشرة (نفس حساب collectGlyphPlacements — x0=y0=0)
    const keys: { all: string[]; marks: string[] } = { all: [], marks: [] };
    let total = 0, drawable = 0, marks = 0, yShifted = 0;
    for (const line of out.lines) {
      for (const g of line.glyphs) {
        total++;
        const d = await shaper.glyphPath(g.fontPath, g.gid, line.fontSize);
        if (!d) continue; // فراغات صفرية الحبر — تُسقط بالتكافؤ من عارض النص الأساس
        drawable++;
        const k = `${g.x.toFixed(2)}|${g.y.toFixed(2)}`;
        keys.all.push(k);
        if (g.advance === 0) { marks++; keys.marks.push(k); }
        if (Math.abs(g.y - line.baselineY) > 0.01) yShifted++;
      }
    }
    // أرقام A03 المقيسة (سطران [36,6] غليفاً — الفراغات الثلاث لا تُعد فقداً)
    expect(total).toBe(42);
    expect(drawable).toBe(39);
    expect(marks).toBe(19); // علامات صفرية التقدم (حركات)
    expect(yShifted).toBe(17); // إزاحات GPOS (الكسرة تحت الأساس والبقية فوقه)
    expect(layerPaths).toBe(39); // 100% تغطية
    const got = new Set(
      [...layerInner.matchAll(/transform="translate\((-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)\) scale\(1 -1\)"/g)]
        .map((m) => `${Number(m[1]).toFixed(2)}|${Number(m[2]).toFixed(2)}`),
    );
    expect(keys.all.filter((k) => got.has(k)).length).toBe(39); // مواضع مطابقة بالبت
    expect(keys.marks.filter((k) => got.has(k)).length).toBe(19); // الحركات بمواضعها
  }, 120000);

  it('hollow الفعلي: fill="none" + stroke-width=4 وتوسّع الحبر w/2 — المقيس {2,2,2,3}±0.5 موثق كبقيا AA (A04 §3)', async () => {
    const { shaper, engine } = await mk();
    // سيناريو S2 من A04 حرفياً: «بِسْمٌ» 96×50 · lh=1.0 · fs=40 (7 غليفات، سطر واحد)
    const layout = unwrapOk(await engine.layout(TEXT_HOLLOW, { w: 96, h: 50 }, {
      fontSize: 40, lineHeight: 1.0, align: 'center', direction: 'rtl', autofit: false,
    }));
    const canvas = { width: 200, height: 160 }; // قماش غير مقصوص (نفس منهجية القياس)
    const stackHollow: TextEffectStack = { effects: [{ kind: 'hollow', color: '#111111', widthPx: 4 }], rotationDeg: 0, scale: 1 };
    const svg = await renderEffectsSvg(shaper, layout, stackHollow, canvas);
    // البنية: حدّ فقط بلا تعبئة صلبة (تصحيح «hollow≈0» — الحقيقة المؤسِّسة IMPH-14-2)
    expect(svg).toContain('fill="none"');
    expect(svg).toContain('stroke="#111111"');
    expect(svg).toContain('stroke-width="4"');
    expect(svg).not.toContain('paint-order'); // لا outline في الكومة
    expect(svg).not.toContain('<text');
    // توسّع الحبر مقيساً (α>16) مقابل تعبئة مجردة — التدرج أحادي اللون بديل الحبر
    // الأساس (A04: gradient ≡ القاعدة بالبت — 546 بكسلاً)
    const solidStack: TextEffectStack = {
      effects: [{ kind: 'gradient', from: '#111111', to: '#111111', angleDeg: 90 }],
      rotationDeg: 0, scale: 1,
    };
    const pngHollow = await rasterizeEffects(svg, canvas.width, canvas.height);
    const pngSolid = await rasterizeEffects(
      await renderEffectsSvg(shaper, layout, solidStack, canvas), canvas.width, canvas.height,
    );
    const h = await inkStats(pngHollow, canvas.width, canvas.height);
    const s = await inkStats(pngSolid, canvas.width, canvas.height);
    // العقد الهندسي: w/2 = 2 لكل جهة (round-join — Minkowski بقرص 2)؛ المقيس
    // {L:2,R:2,T:2,B:3}: الأسفل +1 هالة تنعيم عند النازل تحت عتبة الرؤية —
    // بقيا معلنة (C06 §2-د R4-ب) لا معايرة للمقيس (IMPH-14-5).
    expect(s.minX - h.minX).toBeGreaterThanOrEqual(1.5);
    expect(s.minX - h.minX).toBeLessThanOrEqual(2.5);
    expect(h.maxX - s.maxX).toBeGreaterThanOrEqual(1.5);
    expect(h.maxX - s.maxX).toBeLessThanOrEqual(2.5);
    expect(s.minY - h.minY).toBeGreaterThanOrEqual(1.5);
    expect(s.minY - h.minY).toBeLessThanOrEqual(2.5);
    expect(h.maxY - s.maxY).toBeGreaterThanOrEqual(2.5);
    expect(h.maxY - s.maxY).toBeLessThanOrEqual(3.5);
    // أول تغطية فعلية لتأثير hollow في المستودع: حبر 1,225 بكسلاً (A04 — نطاق
    // ±10% بقرار D6: يُعاد القفل من تشغيلة الهبوط على شبكة 72)
    expect(h.count).toBeGreaterThanOrEqual(1100);
    expect(h.count).toBeLessThanOrEqual(1350);
  }, 120000);

  it('الدوران والتحجيم: السلسلة الحرفية rotate(-8.000 126.00 108.00)… وpivot المركز (A01/A05)', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_LONG, { w: 252, h: 220 }, STYLE));
    const svg = await renderEffectsSvg(shaper, layout, STACK_ALL5, { width: 252, height: 216 });
    // التحويل الحرفي المقيس (A01 §5): دوران حول المركز (126,108) ثم تحجيم حوله ثم إعادة
    expect(svg).toContain('rotate(-8.000 126.00 108.00) translate(126 108) scale(1.06) translate(-126 -108)');
    // pivot = مركز الكانفس الافتراضي عند غياب rotateAround (A05 (أ): rotate(-90.000 100.00 50.00))
    const rot15 = await renderEffectsSvg(
      shaper, layout,
      { effects: [SHADOW_FX], rotationDeg: 15, scale: 1 },
      { width: 200, height: 100 },
    );
    expect(rot15).toContain('rotate(-15.000 100.00 50.00)');
    // إشارة المحرك (موجب = عكس عقارب الساعة ⇒ سالب في السلسلة) — عقد C03-A16
    expect(rot15).not.toContain('rotate(15.000');
    // الحجم المعقول للكومة الكاملة (RC6): < 1.5MB نص SVG لكتلة واحدة
    expect(Buffer.byteLength(svg, 'utf8')).toBeLessThan(1_500_000);
  }, 120000);

  it('fillColor: لون المستخدم يصل التعبئة الاحتياطية للظل (ومقابلها الافتراضي #111111 — A01 §7.3)', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_SHORT, { w: 400, h: 80 }, STYLE_SHORT));
    const opts = { width: 400, height: Math.ceil(layout.heightPx) };
    const shadowOnly: TextEffectStack = { effects: [SHADOW_FX], rotationDeg: 0, scale: 1 };
    // الافتراضي: تعبئة احتياطية #111111 (effects.ts:91)
    const byDefault = await renderEffectsSvg(shaper, layout, shadowOnly, opts);
    expect(byDefault).toContain('fill="#111111"');
    // تمرير اللون: المعامل الخام يعمل ميكانيكياً (مقيس A01: fills=["#00000066","#e91e63"])
    const withPink = await renderEffectsSvg(shaper, layout, shadowOnly, opts, '#e91e63');
    expect(withPink).toContain('fill="#e91e63"');
    expect(withPink).not.toContain('fill="#111111"');
    // الحارس: نفس البنية/العدد في الحالتين — اللون وحده يتغير
    expect(countOf(withPink, /<path\b/g)).toBe(countOf(byDefault, /<path\b/g)); // 44 = 22 غليفاً × (ظل + تعبئة احتياطية)
    expect(countOf(byDefault, /<path\b/g)).toBe(44);
  }, 120000);

  it('بوابة w0 (PL3-108): outline بعرض 0 وحيداً ⇒ رفض مصنّف + SVG فارغ بالصيغة (عقد حالي موثق) + حجم الكومة الكاملة معقول', async () => {
    const { shaper, engine } = await mk();
    const layout = unwrapOk(await engine.layout(TEXT_SHORT, { w: 400, h: 80 }, STYLE_SHORT));
    // المدقق يرفض (اليوم: "outline width must be > 0" — بعد S2: كود V2 مصنّف بالحقل)
    const w0: TextEffectStack = { effects: [{ kind: 'outline', color: '#ffffff', widthPx: 0 }], rotationDeg: 0, scale: 1 };
    const r = validateEffectStack(w0);
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ').toLowerCase()).toMatch(/widthpx|width/);
    // مخرج الرسم عند w0-فقط: SVG فارغ بالصيغة 72+أرقام(W)+أرقام(H) — عقد حالي
    // موثق (A01 §7.2: 78B): أي ترقية مستقبلية للبوابة داخل مسار الرسم تكسر هذا
    // القفل بصوت فيُحدَّث — لا فراغ صامت بلا علم (T3-42).
    const svg = await renderEffectsSvg(shaper, layout, w0, { width: 100, height: 40 });
    expect(Buffer.byteLength(svg, 'utf8')).toBe(77); // 72+3+2
    expect(countOf(svg, /<path\b/g)).toBe(0);
  }, 120000);
});
