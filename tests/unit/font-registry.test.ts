// سجل الخطوط وحل العائلات — STAGE 04 · PHASE 10 (S4-003 · ADR-0012)
//
// الحقائق المثبتة مُسبَرة من جداول أسماء الخطين (face.getName id=1):
//   NotoNaskhArabic-VF.ttf → "Noto Naskh Arabic" · NotoSansArabic-VF.ttf → "Noto Sans Arabic"
// و«Noto Naskh Arabic» يطابق DEFAULT_TEXT_STYLE.fontFamily حرفياً — لا إعادة أساس.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import { FONTS_DIR, NASKH } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');

describe('FontRegistry (PHASE 10 — S4-003)', () => {
  it('حل العائلتين المشحونتين — مطابقة تامة ومطبَّعة (حالة/فراغات)', () => {
    const reg = FontRegistry.create(FONTS_DIR);
    const naskh = reg.resolve('Noto Naskh Arabic');
    expect(naskh.path).toBe(NASKH);
    expect(naskh.canonicalFamily).toBe('Noto Naskh Arabic');
    const sans = reg.resolve('Noto Sans Arabic');
    expect(sans.path).toBe(SANS);
    // المطبَّعة: حالة مختلفة وفراغات زائدة تحل للمعياري
    expect(reg.resolve('  NOTO   sans   arabic ').path).toBe(SANS);
    expect(reg.canonicalize('noto naskh arabic')).toBe('Noto Naskh Arabic');
    expect(reg.has('Noto Sans Arabic')).toBe(true);
    expect(reg.has('Amiri')).toBe(false); // غير مشحونة — معروفة بصرامة
  });

  it('الصارم يرمي مع قائمة المتاح؛ الرحيم يقع على الافتراضي بتحذير معلَن', () => {
    const reg = FontRegistry.create(FONTS_DIR);
    expect(() => reg.resolve('Amiri')).toThrow(/FONT_FAMILY_UNKNOWN:Amiri/);
    const r = reg.resolveOrDefault('Amiri');
    expect(r.path).toBe(NASKH); // الإحلال على الافتراضي
    expect(r.warning).toMatch(/FONT_FAMILY_UNKNOWN:Amiri→Noto Naskh Arabic/);
    // والمعروفة بلا تحذير
    expect(reg.resolveOrDefault('Noto Sans Arabic').warning).toBeNull();
    expect(reg.defaultFontPath()).toBe(NASKH);
  });

  it('listFonts: العائلتان بمحاورهما المسبَرة (wght 400-700 نسخ · wght 100-900 + wdth سنس)', async () => {
    const reg = FontRegistry.create(FONTS_DIR);
    const shaper = await ShapingService.create(NASKH);
    const fonts = await reg.listFonts(shaper);
    expect(fonts.length).toBeGreaterThanOrEqual(2);
    const naskh = fonts.find((f) => f.family === 'Noto Naskh Arabic')!;
    const sans = fonts.find((f) => f.family === 'Noto Sans Arabic')!;
    expect(naskh.postscriptName).toBe('NotoNaskhArabic-Regular');
    expect(naskh.variableAxes).toEqual([{ tag: 'wght', min: 400, default: 400, max: 700 }]);
    expect(sans.variableAxes).toEqual([
      { tag: 'wdth', min: 62.5, default: 100, max: 100 },
      { tag: 'wght', min: 100, default: 400, max: 900 },
    ]);
  });

  it('حارس عدم الانحدار: محرك بلا تسجيل = سلوك اليوم بالبايت (مسار المُنشئ هو الحقيقة)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const plain = new TextLayoutEngine(shaper, NASKH);
    const withReg = new TextLayoutEngine(shaper, NASKH, FontRegistry.create(FONTS_DIR));
    // العائلة الافتراضية تحل لنفس المسار → مخرَج متطابق بالبايت
    const a = unwrapOk(await plain.layout('سلام', { w: 300, h: 100 }, { fontSize: 20 }));
    const b = unwrapOk(
      await withReg.layout('سلام', { w: 300, h: 100 }, { fontSize: 20, fontFamily: DEFAULT_TEXT_STYLE.fontFamily }),
    );
    expect(JSON.stringify(b.lines)).toBe(JSON.stringify(a.lines));
    expect(b.cacheKey?.fontKey).toBe(a.cacheKey?.fontKey);
  });

  it('S4-003 من طرف إلى طرف: fontFamily = سنس في layout() تشكَّل فعلاً بالسنس', async () => {
    const shaper = await ShapingService.create(NASKH);
    const reg = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, reg.defaultFontPath(), reg);
    const naskhOut = unwrapOk(await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20 }));
    const sansOut = unwrapOk(
      await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20, fontFamily: 'Noto Sans Arabic' }),
    );
    // تشكيل مختلف فعلاً (غليفات سنس ≠ غليفات نسخ — مسبَر)
    expect(sansOut.lines[0]!.glyphs.map((g) => g.gid)).not.toEqual(naskhOut.lines[0]!.glyphs.map((g) => g.gid));
    // وكل غليف يحمل مسار خطه (العرض بالمخط الصحيح — تكافؤ glyphPath)
    expect(sansOut.lines[0]!.glyphs.every((g) => g.fontPath === SANS)).toBe(true);
    expect(naskhOut.lines[0]!.glyphs.every((g) => g.fontPath === NASKH)).toBe(true);
    // والكاش يميز الخط (fontKey مختلف)
    expect(sansOut.cacheKey?.fontKey).not.toBe(naskhOut.cacheKey?.fontKey);
  });
});


// ══ PHASE 15 (FR-T4-011 · P15-H01/J05): كناري وحدوي مستقل للسلسلة الافتراضية S13 ══
// موقع قتل ثانٍ خارج بطارية الكوربوس (H01 §4: الترديد السلوكي كان 1/1 — T2-33 وحده).
// المحرك مسجّل + نمط بلا fallbacks + نص فيه فجوات عن الخط الأساسي (CJK) — التقاطع
// الثلاثي الوحيد الذي يفعّل غرس layout.ts:236 (st.fallbacks ?? DEFAULT_RUN_FALLBACKS).
describe('P15/FR-T4-011 (H01): السلسلة الافتراضية SC — كناري وحدوي مستقل', () => {
  it('«مرحبا 日本語» بلا fallbacks ⇒ الإنقاذ عبر السلسلة الافتراضية: صفر توفو وتحذيرات، غليفات 日本語 بfontPath=SC، والمحاولة موثقة fontTried ⊇ SC', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engineReg = new TextLayoutEngine(shaper, NASKH, FontRegistry.create(FONTS_DIR));
    const SC = join(FONTS_DIR, 'NotoSansSC-Regular.ttf');
    // عمداً بلا fallbacks — الغائب ⇒ DEFAULT_RUN_FALLBACKS=['Noto Sans SC'] (S13)
    const noChain = { fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start' as const, direction: 'rtl' as const, autofit: false };
    const res = unwrapOk(await engineReg.layout('مرحبا 日本語', { w: 500, h: 100 }, noChain));
    expect(res.tofu).toBeUndefined(); // بلا السلسلة تبقى ٣: 26085/26412/35486 (قياس H01)
    expect(res.fontWarnings).toBeUndefined(); // إنقاذ نظيف بلا تحذيرات
    expect(res.lines[0]!.glyphs.filter((g) => g.fontPath === SC).length).toBe(3); // غليفات 日本語 الثلاثة
    // شاهد المحاولة: هانغول معلن التوفو (قرار KR) يُظهر التقرير ⇒ fontTried يقرن SC بالمحاولة
    const resH = unwrapOk(await engineReg.layout('مرحبا 안녕', { w: 500, h: 100 }, noChain));
    expect(resH.tofu!.fontTried).toContain(SC); // المحوُ يُخفي SC من fontTried — أقوى دليل (H01 §4-4)
  }, 30000);
});
