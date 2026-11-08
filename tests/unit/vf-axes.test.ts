// محاور الخط المتغير (VF) — STAGE 04 · PHASE 10 (NEW-03-06 · ADR-0012)
//
// الانضباط الحاسم (تحقق P10-A04): setVariations حالة مشتركة على كائن الخط —
// التسريب المؤكد بالمسبار (وزن 700 لنداء يسرب لكل نداء لاحق). الحل:
// set→shape→reset داخل try/finally. الأرقام العلائقية فقط (لا عرض حرفياً إلا
// كمقارنات دلتا لكل خط — حقائق بايتات مودعة خلف حارس الهوية).
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { FONTS_DIR, NASKH } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');

describe('variable font axes (NEW-03-06 — PHASE 10)', () => {
  it('الوزن يغيّر العرض فعلاً — دلتا لكل خط بمقارنات علائقية صادقة', async () => {
    // السنس: 'محمد' @100 يتسع بوضوح عند 700 (مسبَر Δ15)
    const sansShaper = await ShapingService.create(SANS);
    const w400 = (await sansShaper.shape('محمد', { sizePx: 100, fontPath: SANS })).width;
    const w700 = (
      await sansShaper.shape('محمد', { sizePx: 100, fontPath: SANS, variations: { wght: 700 } })
    ).width;
    expect(w700).toBeGreaterThan(w400);
    expect(w700 - w400).toBeGreaterThanOrEqual(10); // هامش مسبَر
    // النسخ: 'محمد' شبه محايد (Δ1) — لكن 'العربية' دلتا ملموسة (مسبَر Δ10)
    const naskhShaper = await ShapingService.create(NASKH);
    const n400 = (await naskhShaper.shape('العربية', { sizePx: 100, fontPath: NASKH })).width;
    const n700 = (
      await naskhShaper.shape('العربية', { sizePx: 100, fontPath: NASKH, variations: { wght: 700 } })
    ).width;
    expect(n700).toBeGreaterThan(n400);
    expect(n700 - n400).toBeGreaterThanOrEqual(5);
    // الاستمرارية: 400 < 550 < 700 في السنس (محور متصل)
    const w550 = (
      await sansShaper.shape('محمد', { sizePx: 100, fontPath: SANS, variations: { wght: 550 } })
    ).width;
    expect(w400).toBeLessThan(w550);
    expect(w550).toBeLessThan(w700);
  });

  it('انضباط الحالة المشتركة: A(700) → B(افتراضي) → A(700) — لا تسريب إطلاقاً', async () => {
    const shaper = await ShapingService.create(SANS);
    const plainBefore = await shaper.shape('محمد', { sizePx: 100, fontPath: SANS });
    const w700 = await shaper.shape('محمد', { sizePx: 100, fontPath: SANS, variations: { wght: 700 } });
    const plainAfter = await shaper.shape('محمد', { sizePx: 100, fontPath: SANS });
    // النداء الافتراضي بعد المتغير عاد للإعدادات الأصلية بالبايت (try/finally يعمل)
    expect(JSON.stringify(plainAfter.glyphs)).toBe(JSON.stringify(plainBefore.glyphs));
    expect(w700.width).toBeGreaterThan(plainBefore.width); // والمتغير فعّال فعلاً
    // تتابع متغير/افتراضي/متغير — حتمية كاملة
    const w700again = await shaper.shape('محمد', { sizePx: 100, fontPath: SANS, variations: { wght: 700 } });
    expect(JSON.stringify(w700again.glyphs)).toBe(JSON.stringify(w700.glyphs));
  });

  it('fontWeight في TypesetStyle يتدفق إلى المحور: 700 أوسع، والصريح variations.wght يغلب', async () => {
    const shaper = await ShapingService.create(SANS);
    const reg = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, reg.defaultFontPath(), reg);
    const base = unwrapOk(
      await engine.layout('محمد', { w: 400, h: 100 }, { fontSize: 32, fontFamily: 'Noto Sans Arabic' }),
    );
    const bold = unwrapOk(
      await engine.layout('محمد', { w: 400, h: 100 }, { fontSize: 32, fontFamily: 'Noto Sans Arabic', fontWeight: 700 }),
    );
    expect(bold.lines[0]!.width).toBeGreaterThan(base.lines[0]!.width);
    // الأولوية: variations الصريح يغلب fontWeight
    const explicit = unwrapOk(
      await engine.layout('محمد', { w: 400, h: 100 }, {
        fontSize: 32,
        fontFamily: 'Noto Sans Arabic',
        fontWeight: 700,
        variations: { wght: 100 }, // الصريح الخفيف يغلب 700
      }),
    );
    expect(explicit.lines[0]!.width).toBeLessThan(base.lines[0]!.width);
  });

  it('hExtents لا تتأثر بالمحور (لا MVAR) — المقاييس المحفوظة عند التحميل ثابتة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const before = await shaper.fontMetrics(NASKH);
    await shaper.shape('محمد', { sizePx: 100, fontPath: NASKH, variations: { wght: 700 } });
    const after = await shaper.fontMetrics(NASKH);
    expect(after).toEqual(before); // ascender/descender ثابتان — خط الأساس محصّن
  });

  it('المحاور تتآلف مع الميزات: wght 700 + kern=0 معاً في نداء واحد', async () => {
    const shaper = await ShapingService.create(SANS);
    const r = await shaper.shape('AVATAR', {
      sizePx: 100,
      fontPath: SANS,
      direction: 'ltr',
      variations: { wght: 700 },
      features: { kern: 0 },
    });
    const plain = await shaper.shape('AVATAR', { sizePx: 100, fontPath: SANS, direction: 'ltr' });
    expect(r.width).toBeGreaterThan(plain.width); // كلا التأثيرين حي
  });
});
