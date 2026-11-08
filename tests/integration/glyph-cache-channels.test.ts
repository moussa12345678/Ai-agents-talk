// glyph-cache-channels — برهان شفافية كاش مسارات الغليفات عبر قنوات الرندر الحقيقية
// ─────────────────────────────────────────────────────────────────────────────
// P21/ADR-0023 (glyph-cache:v1): العقد «نفس المفتاح ⇒ نفس المخرج بالبت» يُبرهن
// هنا لا على ShapingService.glyphPath منعزلاً، بل عبر القنوات الإنتاجية الثلاث
// التي تستهلكه فعلاً:
//   1) layoutToSvg            (layout.ts:1274 — تمرّر line.fontSize دائماً)
//   2) renderEffectsSvg       (effects.ts:103 — collectGlyphPlacements عند line.fontSize)
//   3) computeEffectsRender   (computeEffectsRender.ts:223 — قناة fx:v1: كاش fx فوق كاش الغليفات)
//
// العمود الفقري للبطارية: **البارد ≡ الدافئ بالبت** — مثيلان من ShapingService على
// نفس الخط (NASKH — نمط text-layout-channel.test.ts:21)، A بارد (لا نداءات سابقة)
// وB دافئ (نفس النداءات مرتين — الثانية إصابات): ناتج المسار عبر A ≡ ناتجه عبر B
// بالبت (toBe على السلسلة الكاملة + sha256 متطابق)، مع قياس سلوك العدادات
// (glyphCacheStats.hits/misses) المقيس فعلاً لكل قناة — لا مفترضات.
//
// العزل: كاش fx وحدة-مستوى مشترك بين اختبارات هذا الملف — نصوص/صناديق فريدة
// لكل it (لا تقاطع مفاتيح)، وفرع fx الحر لا يقرأ projects إطلاقاً (مُلبَّد —
// نمط fx-render.test.ts:68). صفر تعديل على أي ملف إنتاجي — قراءة فقط.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk, layoutToSvg } from '@main/services/typesetting/layout';
import { renderEffectsSvg } from '@main/services/typesetting/effects';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import {
  computeEffectsRender,
  fxCacheStats,
  FX_VERSION,
  type FxRenderDeps,
} from '@main/services/typesetting/computeEffectsRender';
import type { FxRenderRequest } from '@shared/contracts/ipc';
import type { ProjectService } from '@main/services/projects/projectService';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';
import type { TypesetStyle, TextLayoutResult } from '@shared/typesetting/model';
import { FONTS_DIR, NASKH } from '../helpers/context';

// ── الحمولة المرجعية (نمط l2-effects-render.test.ts) ──────────────────────────
const TEXT = 'سلام عليكم يا عالم';
const BOX = { w: 300, h: 120 };
const STYLE22: Partial<TypesetStyle> = { fontSize: 22, direction: 'rtl' };

const OUTLINE_FX: TextEffect = { kind: 'outline', color: '#ffffff', widthPx: 3 };
const SHADOW_FX: TextEffect = {
  kind: 'shadow',
  color: '#00000066',
  offsetX: 3,
  offsetY: 4,
  blurPx: 6,
};
/** كومة قانونية [outline, shadow] — النمط الحرفي من l2-effects-render.test.ts:54 (STACK_LEGAL) */
const STACK_LEGAL: TextEffectStack = { effects: [OUTLINE_FX, SHADOW_FX], rotationDeg: 0, scale: 1 };
const STACK_ONE: TextEffectStack = { effects: [OUTLINE_FX], rotationDeg: 0, scale: 1 };

// ── أدوات القياس (نمط المسبارات: عدّ حرفي + sha256 + لقطات العدادات) ──────────
const sha256 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');
const countOf = (s: string, re: RegExp): number => (s.match(re) ?? []).length;
/** عدد نداءات glyphPath في رندر كامل = مجموع غليفات الأسطر (كل غليف يُسأل عن مساره) */
const glyphCalls = (l: TextLayoutResult): number =>
  l.lines.reduce((s, ln) => s + ln.glyphs.length, 0);
/** لقطة عدادات كاش الغليفات للمثيل */
const snap = (svc: ShapingService): { hits: number; misses: number } => ({
  hits: svc.glyphCacheStats.hits,
  misses: svc.glyphCacheStats.misses,
});
/** تنضيد عبر المحرك الحقيقي فوق مثيل shaper معطى (نمط l2-effects-render.ts:77) */
async function layoutWith(
  shaper: ShapingService,
  text: string,
  style: Partial<TypesetStyle>,
  box: { w: number; h: number },
): Promise<TextLayoutResult> {
  return unwrapOk(await new TextLayoutEngine(shaper, NASKH).layout(text, box, style));
}
/** تبعيات قناة fx — الفرع الحر لا يقرأ projects إطلاقاً (مُلبَّد عمداً) */
const mkDeps = (shaper: ShapingService): FxRenderDeps => ({
  projects: {} as unknown as ProjectService,
  shaper,
  fontRegistry: FontRegistry.create(FONTS_DIR),
});

describe('glyph-cache:v1 — شفافية كاش الغليفات عبر قنوات الرندر الحقيقية (البارد ≡ الدافئ بالبت)', () => {
  describe('القناة 1: layoutToSvg — البارد ≡ الدافئ بالبت', () => {
    it('(أ) A البارد ≡ B الدافئ (تسخين نداءين): السلسلة الكاملة toBe وsha256 واحد — B استعمل الكاش فعلاً (misses>0 ثم hits>0) وA شهد النداء الأولى فقط', async () => {
      const a = await ShapingService.create(NASKH);
      const b = await ShapingService.create(NASKH);
      const la = await layoutWith(a, TEXT, STYLE22, BOX);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      // التنضيد نفسه عبر المثيلين — أي فرق لاحق يُنسب للكاش وحده لا للمحرك
      expect(JSON.stringify(lb)).toBe(JSON.stringify(la));

      const svgA = await layoutToSvg(a, la); // A: النداء الأولى (بارد)
      const aAfter = snap(a);
      const svgB1 = await layoutToSvg(b, lb); // B: النداء الأولى (بارد)
      const bAfter1 = snap(b);
      const svgB2 = await layoutToSvg(b, lb); // B: النداء الثانية (دافئ — إصابات)
      const bAfter2 = snap(b);

      // ── البرهان المركزي: البارد ≡ الدافئ بالبت ──
      expect(svgA).toBe(svgB2);
      expect(svgB1).toBe(svgB2);
      expect(sha256(svgA)).toBe(sha256(svgB2));
      expect(svgA.length).toBeGreaterThan(0);
      expect(countOf(svgA, /<path\b/g)).toBeGreaterThan(0);
      console.log(
        '[قياس قناة1] len=',
        svgA.length,
        'sha256=',
        sha256(svgA).slice(0, 12),
        'G=',
        glyphCalls(lb),
        'M=',
        aAfter.misses,
        'lines=',
        lb.lines.length,
      );

      // ── سلوك العدادات المقيس ──
      // الغليفات المكررة داخل النص: أول occurrence في الرندر خطأ والبقية إصابات
      // داخل الرندر نفسه — لذا الرندر الأول البارد ليس «صفر إصابات» بل (G−M).
      const G = glyphCalls(lb); // نداءات glyphPath في كل رندر (كل غليف)
      const M = aAfter.misses; // المفاتيح المميزة (fontPath,gid,sizePx)
      expect(M).toBeGreaterThan(0); // A ملأ الكاش بنداء الأولى
      expect(aAfter).toEqual(bAfter1); // المثيلان الباردان: عدادات متطابقة بعد الرندر الأول
      expect(aAfter.hits).toBe(G - M); // A شهد النداء الأولى فقط: تكرار داخل الرندر حصراً
      expect(bAfter2.misses).toBe(M); // الدافئ لا يضيف مفاتيح
      expect(bAfter2.hits).toBe(aAfter.hits + G); // كل نداءات الرندر الثاني إصابات
    }, 120000);

    it('(ب) الرندر الثالث عبر B ⇒ hits تنمو مرة أخرى وmisses تتجمد — والسلسلة الثالثة ≡ الأولى بالبت', async () => {
      const b = await ShapingService.create(NASKH);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const s1 = await layoutToSvg(b, lb);
      const s2 = await layoutToSvg(b, lb);
      const before = snap(b);
      const s3 = await layoutToSvg(b, lb);
      const after = snap(b);

      expect(s2).toBe(s1);
      expect(s3).toBe(s1);
      expect(after.misses).toBe(before.misses); // الكاش لا ينمو بعد الامتلاء الأول
      expect(after.hits).toBe(before.hits + glyphCalls(lb)); // الكاش يخدم النداءات المتكررة
    }, 120000);
  });

  describe('القناة 2: renderEffectsSvg — البارد ≡ الدافئ بالبت', () => {
    it('(أ) A البارد ≡ B الدافئ بكومة قانونية [outline, shadow]: SVG متطابق بالبت وsha256 واحد', async () => {
      const a = await ShapingService.create(NASKH);
      const b = await ShapingService.create(NASKH);
      const la = await layoutWith(a, TEXT, STYLE22, BOX);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const fxOpts = { width: BOX.w, height: BOX.h };

      const svgA = await renderEffectsSvg(a, la, STACK_LEGAL, fxOpts); // A بارد
      const aAfter = snap(a);
      const svgB1 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts); // B بارد
      const bAfter1 = snap(b);
      const svgB2 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts); // B دافئ
      const bAfter2 = snap(b);

      // ── البرهان المركزي: البارد ≡ الدافئ بالبت ──
      expect(svgA).toBe(svgB2);
      expect(svgB1).toBe(svgB2);
      expect(sha256(svgA)).toBe(sha256(svgB2));
      expect(countOf(svgA, /<path\b/g)).toBeGreaterThan(0);
      expect(svgA).not.toContain('<text'); // اتحاد التشكيل العربي بين الطبقات — بنيوياً
      console.log(
        '[قياس قناة2] len=',
        svgA.length,
        'sha256=',
        sha256(svgA).slice(0, 12),
        'paths=',
        countOf(svgA, /<path\b/g),
        'G=',
        glyphCalls(lb),
        'M=',
        aAfter.misses,
      );

      // ── سلوك العدادات المقيس (نفس دلالات القناة 1: التكرار داخل الرندر = G−M) ──
      const G = glyphCalls(lb);
      const M = aAfter.misses;
      expect(M).toBeGreaterThan(0);
      expect(aAfter).toEqual(bAfter1);
      expect(aAfter.hits).toBe(G - M); // A شهد النداء الأولى فقط
      expect(bAfter2.misses).toBe(M);
      expect(bAfter2.hits).toBe(aAfter.hits + G);
    }, 120000);

    it('(ب) قياس الاستفادة: رندر ثالث ⇒ hits تنمو (الطبقات المتكررة تُخدَم من الكاش) وmisses تتجمد', async () => {
      const b = await ShapingService.create(NASKH);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const fxOpts = { width: BOX.w, height: BOX.h };
      const s1 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts);
      const s2 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts);
      const before = snap(b);
      const s3 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts);
      const after = snap(b);

      expect(s2).toBe(s1);
      expect(s3).toBe(s1);
      expect(after.misses).toBe(before.misses);
      expect(after.hits).toBe(before.hits + glyphCalls(lb));
    }, 120000);
  });

  describe('interleaving الأحجام داخل رندر حقيقي (fontSize داخل مفتاح glyph-cache:v1)', () => {
    it('(أ) عبارة كاملة بحجمين 22/28 بالتناوب مرتين عبر نفس المثيل: (22@ر1 ≡ 22@ر3) و(28@ر2 ≡ 28@ر4) بالبت — رندر 28 بعد 22 ينشئ مفاتيح جديدة كاملة (لا تلوث متبادل)', async () => {
      const c = await ShapingService.create(NASKH);
      const l22 = await layoutWith(c, TEXT, { fontSize: 22, direction: 'rtl' }, BOX);
      const l28 = await layoutWith(c, TEXT, { fontSize: 28, direction: 'rtl' }, BOX);
      // القناتان تمرران line.fontSize فعلاً — الحجم المطلوب هو الحجم المستخدم
      expect(l22.lines.every((l) => l.fontSize === 22)).toBe(true);
      expect(l28.lines.every((l) => l.fontSize === 28)).toBe(true);

      const s0 = snap(c);
      const r1 = await layoutToSvg(c, l22);
      const h1 = snap(c).hits - s0.hits;
      const m22 = snap(c).misses - s0.misses;
      const r2 = await layoutToSvg(c, l28);
      const h2 = snap(c).hits - s0.hits - h1;
      const m28 = snap(c).misses - s0.misses - m22;
      const r3 = await layoutToSvg(c, l22);
      const r4 = await layoutToSvg(c, l28);
      const fin = snap(c);

      // ── السلاسل الأربع: الهوية داخل الحجم، والاختلاف بين الحجمين ──
      expect(r1).toBe(r3);
      expect(r2).toBe(r4);
      expect(r1).not.toBe(r2);
      console.log(
        '[قياس interleaving] m22=',
        m22,
        'm28=',
        m28,
        'h1=',
        h1,
        'h2=',
        h2,
        'G22=',
        glyphCalls(l22),
        'G28=',
        glyphCalls(l28),
        'lines22=',
        l22.lines.length,
        'lines28=',
        l28.lines.length,
      );

      // ── لا تلوث متبادل: رندر 28 بعد 22 أنشأ مفاتيح جديدة كاملة (missesΔ=m28>0)
      // — لو غاب الحجم من المفتاح لكان missesΔ=0 وhitsΔ=G28 كلها إصابات عابرة.
      // الإصابات المقيسة في كل جولة أولى = تكرار الغليف داخل الرندر نفسه (G−M) حصراً.
      expect(m22).toBeGreaterThan(0);
      expect(m28).toBe(m22); // نفس مجموعة الغليفات المتميزة عند الحجمين (سطر واحد لكل)
      expect(h1).toBe(glyphCalls(l22) - m22);
      expect(h2).toBe(glyphCalls(l28) - m28);
      // الجولة الثانية: كلها إصابات وصفر مفاتيح جديدة
      expect(fin.misses).toBe(s0.misses + m22 + m28);
      expect(fin.hits).toBe(s0.hits + h1 + h2 + glyphCalls(l22) + glyphCalls(l28));
    }, 120000);

    it('(ب) غليف واحد بحجمين: misses=2 بالضبط — مفتاح واحد لكل حجم — وhits=2 بعد الجولة الثانية', async () => {
      const c = await ShapingService.create(NASKH);
      // «د» غليف واحد بلا علامات (بخلاف «ب» التي تنشطر قاعدةً+نقطةً في Naskh)
      const l22 = await layoutWith(c, 'د', { fontSize: 22, direction: 'rtl' }, BOX);
      const l28 = await layoutWith(c, 'د', { fontSize: 28, direction: 'rtl' }, BOX);
      expect(glyphCalls(l22)).toBe(1);
      expect(glyphCalls(l28)).toBe(1);

      const s0 = snap(c);
      const r1 = await layoutToSvg(c, l22);
      const r2 = await layoutToSvg(c, l28);
      const mid = snap(c);
      const r3 = await layoutToSvg(c, l22);
      const r4 = await layoutToSvg(c, l28);
      const fin = snap(c);

      expect(r1).toBe(r3);
      expect(r2).toBe(r4);
      expect(r1).not.toBe(r2); // الحجمان ينتجان حبراً مختلفاً فعلاً (مقياس المسار)
      expect(mid.misses - s0.misses).toBe(2); // مفتاح لكل حجم حصراً
      expect(mid.hits - s0.hits).toBe(0); // لا تلوث متبادل بين الحجمين
      expect(fin.misses).toBe(mid.misses); // الجولة الثانية لا تضيف مفاتيح
      expect(fin.hits - s0.hits).toBe(2); // إصابة واحدة لكل غليف في الجولة الثانية
    }, 120000);
  });

  describe('القناة 3: computeEffectsRender (fx:v1) — كاش fx فوق كاش الغليفات', () => {
    // نصوص فريدة لكل it — كاش fx وحدة-مستوى مشترك داخل الملف (لا تقاطع مفاتيح)
    const FX_TEXT_1 = 'سلام عليكم يا عالم قناة التأثيرات الأولى';
    const FX_TEXT_2 = 'سلام عليكم يا عالم قناة التأثيرات الثانية';
    const FX_TEXT_3 = 'سلام عليكم يا عالم قناة التأثيرات الثالثة';

    it('(أ) نداءان متتاليان بنفس الطلب الحر: الثاني إصابة fx (hits يرتفع) والردان متطابقان بالبايت — والرندر الأول استعمل كاش الغليفات فعلاً', async () => {
      const shaper = await ShapingService.create(NASKH);
      const deps = mkDeps(shaper);
      const req: FxRenderRequest = {
        text: FX_TEXT_1,
        style: { fontSize: 22, direction: 'rtl', effects: STACK_ONE },
        box: { w: 340, h: 110 },
      };
      const before = fxCacheStats();
      const g0 = snap(shaper);
      const first = await computeEffectsRender(deps, req);
      const g1 = snap(shaper);
      const afterFirst = fxCacheStats();
      const second = await computeEffectsRender(deps, req);
      const g2 = snap(shaper);
      const afterSecond = fxCacheStats();

      // عقد الرد
      expect(first.ok).toBe(true);
      expect(first.neutral).toBe(false);
      expect(first.fxVersion).toBe(FX_VERSION);
      expect(first.svg.startsWith('<svg')).toBe(true);
      // كاش fx: النداء الأول خطأ والثاني إصابة
      expect(afterFirst.misses).toBe(before.misses + 1);
      expect(afterSecond.hits).toBe(before.hits + 1);
      expect(afterSecond.misses).toBe(afterFirst.misses);
      // البايتات: نفس svg بالبت ونفس png بالبايت
      expect(second.svg).toBe(first.svg);
      expect(Buffer.from(second.png).equals(Buffer.from(first.png))).toBe(true);
      // كاش الغليفات تحت fx: الرندر الأول ملأه والثاني لم يلمسه (إصابة fx تقصّر الطريق)
      expect(g1.misses).toBeGreaterThan(g0.misses);
      expect(g2.misses).toBe(g1.misses);
      expect(g2.hits).toBe(g1.hits);
      console.log(
        '[قياس قناة3أ] svgLen=',
        first.svg.length,
        'sha256=',
        sha256(first.svg).slice(0, 12),
        'pngLen=',
        first.png.length,
        'pngSha=',
        createHash('sha256').update(Buffer.from(first.png)).digest('hex').slice(0, 12),
        'glyphMisses=',
        g1.misses - g0.misses,
        'glyphHits=',
        g1.hits - g0.hits,
      );
    }, 120000);

    it('(ب) شفافية مركّبة: رندران fresh (مفتاحا fx مختلفان بنمطين خامّين يسويان لنفس الفعلي) عبر مثيلي shaper باردَين ⇒ الردان بالبت متطابقان (svg بالبت + png بالبايت)', async () => {
      const a = await ShapingService.create(NASKH);
      const b = await ShapingService.create(NASKH);
      const depsA = mkDeps(a);
      const depsB = mkDeps(b);
      const box = { w: 350, h: 120 };
      // مفتاح fx يتجزأ بالخام (styleForCache) لكن الرندر يدمج الافتراضيات:
      // align 'center' هو الافتراضي — الغياب ≡ التصريح رندرياً، مختلفان تجزئةً
      const reqA: FxRenderRequest = {
        text: FX_TEXT_2,
        style: { fontSize: 22, direction: 'rtl', effects: STACK_ONE },
        box,
      };
      const reqB: FxRenderRequest = {
        text: FX_TEXT_2,
        style: { fontSize: 22, direction: 'rtl', align: 'center', effects: STACK_ONE },
        box,
      };
      const before = fxCacheStats();
      const g0a = snap(a);
      const g0b = snap(b);
      const resA = await computeEffectsRender(depsA, reqA); // رندر fresh عبر كاش غليفات A البارد
      const resB = await computeEffectsRender(depsB, reqB); // رندر fresh عبر كاش غليفات B البارد
      const after = fxCacheStats();
      const g1a = snap(a);
      const g1b = snap(b);

      // الطلبان مختلفا المفتاح: كلاهما رندر fresh — لا إصابة fx في أي منهما
      expect(after.misses).toBe(before.misses + 2);
      expect(after.hits).toBe(before.hits);
      // كل مثيل رندر عبر كاش غليفاته البارد الخاص (الطبقة السفلى اشتغلت فعلاً)
      expect(g1a.misses).toBeGreaterThan(g0a.misses);
      expect(g1b.misses).toBeGreaterThan(g0b.misses);
      // الشفافية المركّبة: الطبقتان لا تزيّفان شيئاً — الردان متطابقان بالبت
      expect(resA.ok).toBe(true);
      expect(resB.ok).toBe(true);
      expect(resB.neutral).toBe(false);
      expect(resB.svg).toBe(resA.svg);
      expect(sha256(resA.svg)).toBe(sha256(resB.svg));
      expect(Buffer.from(resB.png).equals(Buffer.from(resA.png))).toBe(true);
      console.log(
        '[قياس قناة3ب] svgLen=',
        resA.svg.length,
        'sha256=',
        sha256(resA.svg).slice(0, 12),
        'pngLen=',
        resA.png.length,
        'pngSha=',
        createHash('sha256').update(Buffer.from(resA.png)).digest('hex').slice(0, 12),
        'missesA=',
        g1a.misses - g0a.misses,
        'missesB=',
        g1b.misses - g0b.misses,
      );
    }, 120000);

    it('(ج) الكاش fx وحدة-مستوى: نفس الطلب عبر deps ثانية (shaper بارد آخر) ⇒ إصابة تعيد رد الأول حرفياً (toBe) — shaper الثاني لم يُستدع أبداً', async () => {
      const first = await ShapingService.create(NASKH);
      const second = await ShapingService.create(NASKH);
      const req: FxRenderRequest = {
        text: FX_TEXT_3,
        style: { fontSize: 22, direction: 'rtl', effects: STACK_ONE },
        box: { w: 360, h: 130 },
      };
      const before = fxCacheStats();
      const resA = await computeEffectsRender(mkDeps(first), req);
      const mid = fxCacheStats();
      const g0 = snap(second);
      const resB = await computeEffectsRender(mkDeps(second), req);
      const after = fxCacheStats();

      expect(mid.misses).toBe(before.misses + 1);
      expect(after.hits).toBe(mid.hits + 1); // إصابة رغم shaper آخر — الكاش للوحدة لا للتبعيات
      expect(resB).toBe(resA); // الكائن نفسه حرفياً — إعادة لا رندر جديد
      expect(snap(second).misses).toBe(g0.misses); // shaper الثاني لم يرندر شيئاً
      expect(snap(second).hits).toBe(g0.hits);
    }, 120000);
  });

  describe('عزل المثيلات في القنوات (لا حالة عابرة للمثيل في المخرجات)', () => {
    it('layoutToSvg: رندر كامل عبر A البارد ثم رندر كامل عبر B البارد ⇒ بالبت', async () => {
      const a = await ShapingService.create(NASKH);
      const b = await ShapingService.create(NASKH);
      const la = await layoutWith(a, TEXT, STYLE22, BOX);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const svgA = await layoutToSvg(a, la);
      const svgB = await layoutToSvg(b, lb);

      expect(svgB).toBe(svgA);
      const sa = snap(a);
      const sb = snap(b);
      expect(sb).toEqual(sa); // عدادات متطابقة — لا حالة عابرة للمثيل
      expect(sa.misses).toBeGreaterThan(0); // كلاهما بارد: نفس عدد المفاتيح المميزة
      expect(sa.hits).toBe(glyphCalls(la) - sa.misses); // تكرار داخل الرندر حصراً
    }, 120000);

    it('renderEffectsSvg: رندر كامل عبر A البارد ثم رندر كامل عبر B البارد ⇒ بالبت', async () => {
      const a = await ShapingService.create(NASKH);
      const b = await ShapingService.create(NASKH);
      const la = await layoutWith(a, TEXT, STYLE22, BOX);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const fxOpts = { width: BOX.w, height: BOX.h };
      const svgA = await renderEffectsSvg(a, la, STACK_LEGAL, fxOpts);
      const svgB = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts);

      expect(svgB).toBe(svgA);
      const sa = snap(a);
      const sb = snap(b);
      expect(sb).toEqual(sa);
      expect(sa.misses).toBeGreaterThan(0);
      expect(sa.hits).toBe(glyphCalls(la) - sa.misses);
    }, 120000);
  });

  describe('الحتمية الداخلية دافئة + التسخين المتقاطع بين القنوات', () => {
    it('layoutToSvg: نفس الرندر ثلاث مرات عبر B ⇒ الثلاثة بالبت متطابقة', async () => {
      const b = await ShapingService.create(NASKH);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const s1 = await layoutToSvg(b, lb);
      const s2 = await layoutToSvg(b, lb);
      const s3 = await layoutToSvg(b, lb);
      expect(s2).toBe(s1);
      expect(s3).toBe(s1);
    }, 120000);

    it('renderEffectsSvg: نفس الرندر ثلاث مرات عبر B ⇒ الثلاثة بالبت متطابقة', async () => {
      const b = await ShapingService.create(NASKH);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const fxOpts = { width: BOX.w, height: BOX.h };
      const s1 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts);
      const s2 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts);
      const s3 = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts);
      expect(s2).toBe(s1);
      expect(s3).toBe(s1);
    }, 120000);

    it('تسخين متقاطع: B مسخّن عبر layoutToSvg ثم renderEffectsSvg عبر B (كله إصابات — كاش واحد للمثيل) ≡ A البارد بالبت', async () => {
      const a = await ShapingService.create(NASKH);
      const b = await ShapingService.create(NASKH);
      const la = await layoutWith(a, TEXT, STYLE22, BOX);
      const lb = await layoutWith(b, TEXT, STYLE22, BOX);
      const fxOpts = { width: BOX.w, height: BOX.h };

      const svgA = await renderEffectsSvg(a, la, STACK_LEGAL, fxOpts); // A بارد عبر القناة 2
      await layoutToSvg(b, lb); // تسخين B عبر القناة 1 (نفس المفاتيح)
      await layoutToSvg(b, lb);
      const warm = snap(b);
      const svgB = await renderEffectsSvg(b, lb, STACK_LEGAL, fxOpts); // دافئ بالمفاتيح نفسها
      const fin = snap(b);

      expect(svgB).toBe(svgA); // البارد ≡ الدافئ حتى حين جاء التسخين من قناة أخرى
      expect(fin.misses).toBe(warm.misses); // رندر effects كله إصابات
      expect(fin.hits).toBe(warm.hits + glyphCalls(lb));
    }, 120000);
  });
});
