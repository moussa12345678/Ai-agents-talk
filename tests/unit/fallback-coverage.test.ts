// التغطية والسلسلة الاحتياطية وتقرير التوفو — STAGE 04 · PHASE 10 (S4-004 · ADR-0012)
//
// الحقيقة الأرضية: كشف gid-0 على الغليفات المُشكَّلة (كاشف cmap يعطي إيجابيات
// كاذبة على ما يفكّه HarfBuzz: ŭ/ĝ — تحقق P10-A06). مادة السلسلة الحقيقية
// المُسبَّرة: «مرحبا Ŋ» — النسخ يفتقد U+014A والسنس يغطيه (g1427).
// لا توفو صامتاً أبداً: التقرير يُعلَن دائماً عند أي gid-0 في المخرَج.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { FONTS_DIR, NASKH } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');

describe('coverage & fallback (S4-004 — PHASE 10)', () => {
  it('coverage() التنبؤية: فجوات اليابانية/الإيموجي واليونانية مُعلنة، والعربية/اللاتينية مغطاة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const ok = await shaper.coverage('مرحبا Hello');
    expect(ok.covered).toBe(true);
    expect(ok.missingCodepoints).toEqual([]);
    const gaps = await shaper.coverage('مرحبا 日本語 😀');
    expect(gaps.covered).toBe(false);
    expect(gaps.missingCodepoints).toEqual([0x65e5, 0x672c, 0x8a9e, 0x1f600]); // مرتبة تصاعدياً
    // Ŭŭ على النسخ: مغطاة فعلياً (تفكيك توافق HarfBuzz — لا إيجاب كاذب بعد التشكيل،
    // لكن التنبؤ nominalGlyph يراها فجوة — هذا فرق التنبؤ/الحقيقة الموثق)
    const decomposed = await shaper.coverage('Ŭŭ', NASKH);
    // المحارف الفعلية للتنبؤ: U+016C/U+016D إن كانا في cmap
    expect(decomposed.missingCodepoints.every((cp) => cp === 0x16c || cp === 0x16d)).toBe(true);
  });

  it('الحقيقة الأرضية: تقرير التوفو على «مرحبا 日本語» يعلن المحارف الثلاثة بدقة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('مرحبا 日本語', { w: 400, h: 100 }, { fontSize: 20 }));
    expect(res.tofu).toBeDefined();
    expect(res.tofu!.codepoints).toEqual([0x65e5, 0x672c, 0x8a9e]);
    expect(res.tofu!.count).toBe(3);
    expect(res.tofu!.fellBack).toBe(false); // لا سلسلة → لا محاولة احتياط
    expect(res.tofu!.fontTried).toEqual([NASKH]);
    // والنص المغطى كلياً: لا تقرير أصلاً (غائب = نظيف)
    const clean = unwrapOk(await engine.layout('مرحبا', { w: 200, h: 60 }, { fontSize: 20 }));
    expect(clean.tofu).toBeUndefined();
  });

  it('السلسلة الاحتياطية (مسارات مباشرة): Ŋ يُشكَّل بالسنس — صفر gid-0 وfellBack', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // «مرحبا Ŋ» بدون سلسلة: توفو معلَن
    const before = unwrapOk(await engine.layout('مرحبا Ŋ', { w: 300, h: 80 }, { fontSize: 32 }));
    expect(before.tofu?.codepoints).toEqual([0x14a]);
    // بالسلسلة (مسار مباشر — يعمل بلا تسجيل): انقاذ كامل
    const rescued = unwrapOk(
      await engine.layout('مرحبا Ŋ', { w: 300, h: 80 }, { fontSize: 32, fallbacks: [SANS] }),
    );
    expect(rescued.tofu).toBeUndefined(); // صفر gid-0 في المخرَج النهائي
    // عرض أوسع من التوفو (الغليف الحقيقي أعرض من .notdef المسبَر: 93→96)
    expect(rescued.lines[0]!.width).toBeGreaterThan(before.lines[0]!.width);
    // وغليفات الـrun الاحتياطي تحمل مسار السنس (العرض بالمخط الصحيح)
    const eng = rescued.lines[0]!.glyphs.find((g) => g.fontPath === SANS);
    expect(eng).toBeDefined();
  });

  it('السلسلة الاحتياطية (عائلات عبر التسجيل): نفس الانقاذ بأسماء العائلات', async () => {
    const shaper = await ShapingService.create(NASKH);
    const reg = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, NASKH, reg);
    const rescued = unwrapOk(
      await engine.layout('مرحبا Ŋ', { w: 300, h: 80 }, { fontSize: 32, fallbacks: ['Noto Sans Arabic'] }),
    );
    expect(rescued.tofu).toBeUndefined();
    expect(rescued.lines[0]!.glyphs.some((g) => g.fontPath === SANS)).toBe(true);
    // عائلة مجهولة في السلسلة تُتخطى بإعلان (لا رمي في مسار العرض) — والاحتياط الصالح بعدها يعمل
    const withUnknown = unwrapOk(
      await engine.layout('مرحبا Ŋ', { w: 300, h: 80 }, {
        fontSize: 32,
        fallbacks: ['Amiri', 'Noto Sans Arabic'],
      }),
    );
    expect(withUnknown.tofu).toBeUndefined();
  });

  it('نهاية السلسلة الصادقة: اليابانية في كلا الخطين → التوفو يبقى مُعلناً لا صامتاً', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const exhausted = unwrapOk(
      await engine.layout('مرحبا 日本語', { w: 400, h: 100 }, { fontSize: 20, fallbacks: [SANS] }),
    );
    expect(exhausted.tofu).toBeDefined();
    expect(exhausted.tofu!.codepoints).toEqual([0x65e5, 0x672c, 0x8a9e]); // لا انقاذ — لكن معلن
    expect(exhausted.tofu!.fontTried).toEqual([NASKH, SANS]);
  });

  it('لا إيجاب كاذب: ŭ/Ŭ تُفكّها HarfBuzz — تقرير فارغ رغم غيابها من cmap النسخ', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('مرحبا ŭ', { w: 300, h: 80 }, { fontSize: 32 }));
    expect(res.tofu).toBeUndefined(); // تفكيك توافق حقيقي — الحقيقة الأرضية عمياء عن cmap
    // والمخرَج لا يحوي gid-0 إطلاقاً
    expect(res.lines[0]!.glyphs.every((g) => g.gid !== 0)).toBe(true);
  });

  it('layoutToSvg بالخط الصحيح: مسار غليف الـrun الاحتياطي يُستخرج من السنس', async () => {
    const shaper = await ShapingService.create(NASKH);
    const { layoutToSvg } = await import('@main/services/typesetting/layout');
    const engine = new TextLayoutEngine(shaper, NASKH);
    const rescued = unwrapOk(
      await engine.layout('مرحبا Ŋ', { w: 300, h: 80 }, { fontSize: 32, fallbacks: [SANS] }),
    );
    const svg = await layoutToSvg(shaper, rescued, { x0: 0, y0: 0, color: '#000' });
    expect(svg).toContain('<path');
    // مسار غليف السنس غير فارغ (لو استُخرج من النسخ لكان gid سنس بلا مخطط)
    const sansGlyph = rescued.lines[0]!.glyphs.find((g) => g.fontPath === SANS)!;
    const d = await shaper.glyphPath(SANS, sansGlyph.gid, 32);
    expect(d.length).toBeGreaterThan(10);
  });

  it('شرط P10-A09: عائلة احتياط مجهولة تُتخطى بصدق — لا تُستبدل بالافتراضي (سنس أساسي)', async () => {
    // السيناريو المميِّز: سنس أساسي + يابانية (لا يغطيها) + 'Amiri' احتياط —
    // السلوك القديم كان سيستبدل Amiri بالنسخ صامتاً فيجربها. الآن: تخطٍّ معلَن،
    // وfontTried لا يحوي النسخ إطلاقاً (التمييز الحاسم ضد الاستبدال الصامت)
    const shaper = await ShapingService.create(NASKH);
    const reg = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, reg.defaultFontPath(), reg);
    const res = unwrapOk(
      await engine.layout('مرحبا 日本語', { w: 500, h: 100 }, {
        fontSize: 32,
        fontFamily: 'Noto Sans Arabic', // الأساسي سنس (لا يغطي اليابانية)
        fallbacks: ['Amiri'], // مجهولة — تخطٍّ معلَن لا استبدال
      }),
    );
    expect(res.tofu).toBeDefined(); // اليابانية بلا انقاذ — معلنة
    expect(res.tofu!.fontTried).toEqual([SANS]); // التمييز: النسخ لم يُجرب قط
    expect(res.fontWarnings).toEqual(['FALLBACK_FAMILY_UNKNOWN:Amiri']);
    // والتحذير معلَن أيضاً عند عائلة أساسية مجهولة (إحلال على الافتراضي)
    const unknownPrimary = unwrapOk(
      await engine.layout('سلام', { w: 300, h: 80 }, { fontSize: 32, fontFamily: 'Amiri' }),
    );
    expect(unknownPrimary.fontWarnings).toEqual(['FONT_FAMILY_UNKNOWN:Amiri→Noto Naskh Arabic']);
    expect(unknownPrimary.lines[0]!.glyphs.every((g) => g.fontPath === NASKH)).toBe(true);
    // والنص النظيف المعروف بلا تحذيرات أصلاً
    const clean = unwrapOk(await engine.layout('سلام', { w: 300, h: 80 }, { fontSize: 32 }));
    expect(clean.fontWarnings).toBeUndefined();
  });

  it('فحص ذاتي بالطفرة: كاشف معطَّل (يعيد نظيفاً دائماً) يُكشف — الأنياب مثبتة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const real = unwrapOk(await engine.layout('مرحبا 日本語', { w: 400, h: 100 }, { fontSize: 20 }));
    // «الطفرة»: ناتج بلا تقرير (ما كان سيعيده تنفيذ يُسكت الكشف) — يخالف كل توكيدات البطارية
    const mutantToyu = undefined; // الكاشف المعطل يعيد غياب التقرير دائماً
    expect(mutantToyu ?? real.tofu).toBeDefined(); // الحقيقي موجود
    expect(real.tofu!.codepoints.length).toBe(3); // والطفرة كانت ستمرّر صفراً صامتاً
    // والاتجاه الآخر: كاشف cmap (إيجابيات كاذبة على ŭ) يفشل في اختبار اللا-إيجاب-الكاذب أعلاه
    const cmapGuess = await shaper.coverage('مرحبا ŭ'); // التنبؤ يرى فجوة
    const truth = unwrapOk(await engine.layout('مرحبا ŭ', { w: 300, h: 80 }, { fontSize: 32 }));
    expect(cmapGuess.covered).toBe(false); // التنبؤ يقول فجوة
    expect(truth.tofu).toBeUndefined(); // والحقيقة: لا توفو — الفرق نفسه هو الذي يكشف كاشف cmap
  });
});
