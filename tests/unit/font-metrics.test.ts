// مقاييس الخط وخط الأساس المقياسي — STAGE 04 · PHASE 08 (إغلاق نصف S4-013)
//
// سياسة القيم الحرفية (P08-A07 قاعدة 2): الأرقام الحرفية هنا مسموحة لأنها حقائق
// بايتات ثابتة مودَعة في المستودع (ملفا .ttf ببصمة sha256 مثبتة أدناه + جدول hhea
// داخلها) — مثل أي ملف diction مثبت. أي تغيير مستقبلي للخط يكسر حارس الهوية
// بصوت عالٍ فيُراجَع التعتيق بدل أن ينزلق صامتاً.
// كل ما عدا ذلك علائقي صرف: لا gids حرفية، لا إزاحات y حرفية.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { firstBaselineOffset, type FontMetrics } from '@shared/typesetting/model';
import { NASKH, FONTS_DIR } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');

/** حارس هوية الخط (قاعدة A07-2): البصمة المثبتة = ملف المستودع الحالي */
function assertFontIdentity(path: string, sha256: string): void {
  const h = createHash('sha256').update(readFileSync(path)).digest('hex');
  expect(h).toBe(sha256);
}

describe('font metrics (hhea عبر hExtents) — PHASE 08', () => {
  it('هوية الخطوط المودعة لم تتغير (حارس تعتيق القيم الحرفية أدناه)', () => {
    // NotoNaskhArabic-VF.ttf @ stage-4 (OFL) — بصمة وقت تجميد القيم
    assertFontIdentity(NASKH, '67b5a525a661b607971fbd3f96a81b89d3a768e74534fca84f18ac97e6fab72f');
    // NotoSansArabic-VF.ttf @ stage-4 (OFL)
    assertFontIdentity(SANS, '63111b5b2e074dd48cc67692e0a2726d86ee94c1c37fe8598257b7b4e87e869e');
  });

  it('fontMetrics: قيم hhea الحقيقية من كلا الخطين المودعين (upem=1000)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const naskh = await shaper.fontMetrics(NASKH);
    expect(naskh).toEqual({ upem: 1000, ascender: 1069, descender: -634, lineGap: 0 });
    const sans = await shaper.fontMetrics(SANS);
    expect(sans).toEqual({ upem: 1000, ascender: 1374, descender: -738, lineGap: 0 });
  });

  it('fontMetrics محايد معلن عند التحميل بعد setScale (لا تلوث المقياس الجاري)', async () => {
    // hExtents يتبع setScale (تحقق P08-A01: 1069@upem → 107@100px) — لكننا نلتقط
    // عند التحميل فقط؛ التشكيل اللاحق بحجم آخر لا يبدّل المقاييس المخزنة.
    const shaper = await ShapingService.create(NASKH);
    await shaper.shape('سلام', { sizePx: 100 }); // setScale(100,100) داخلياً
    const m = await shaper.fontMetrics(NASKH);
    expect(m.ascender).toBe(1069); // ما زالت وحدات الخط، غير متأثرة بالمقياس
    await shaper.shape('سلام', { sizePx: 40 });
    expect((await shaper.fontMetrics(NASKH)).ascender).toBe(1069);
  });

  it('firstBaselineOffset: نمط CSS half-leading مع تحوّط — أرقام قابلة لإعادة الاشتقاق', () => {
    const naskh: FontMetrics = { upem: 1000, ascender: 1069, descender: -634, lineGap: 0 };
    // fs=32, LH=1.6 → lineH=51.2 · ascPx=34.208 · descPx=20.288 · فائض=−3.296 → تحوّط → 34.208
    expect(firstBaselineOffset(naskh, 32, 32 * 1.6)).toBeCloseTo(34.208, 3);
    // fs=32, LH=2.0 → lineH=64 · فائض=64−54.496=9.504 → نصفه 4.752 → 38.96
    expect(firstBaselineOffset(naskh, 32, 64)).toBeCloseTo(34.208 + 4.752, 3);
    const sans: FontMetrics = { upem: 1000, ascender: 1374, descender: -738, lineGap: 0 };
    // سنس: صعود أكبر من lineH@1.6 (51.2 < 43.968+23.616=67.584) → التحوّط: 43.968
    expect(firstBaselineOffset(sans, 32, 32 * 1.6)).toBeCloseTo(43.968, 3);
  });

  it('فحص ذاتي بالطفرة: تغيير الصعود يحرك خط الأساس (الاختبار له أنياب)', () => {
    const m: FontMetrics = { upem: 1000, ascender: 1069, descender: -634, lineGap: 0 };
    const base = firstBaselineOffset(m, 32, 51.2);
    const mutated: FontMetrics = { ...m, ascender: m.ascender + 100 };
    expect(firstBaselineOffset(mutated, 32, 51.2)).toBeCloseTo(base + 3.2, 3); // +100/1000×32
    // والانعكاس: descender أعمق لا يحركه تحت التحوّط (الفائض سالب أصلاً)
    const deeper: FontMetrics = { ...m, descender: m.descender - 200 };
    expect(firstBaselineOffset(deeper, 32, 51.2)).toBeCloseTo(base, 3);
  });

  it('المحرك: خط أساس السطر الأول مقياسي فعلاً (لا 0.8×lineH)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const fs = 32;
    const res = unwrapOk(await engine.layout('سلام', { w: 300, h: 120 }, {
      fontSize: fs, minFontSize: 12, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: false,
    }));
    expect(res.lines.length).toBe(1);
    // القيمة القديمة الكاذبة كانت 0.8×51.2=40.96 — المقياسية 34.208 (صعود hhea الحقيقي)
    expect(res.lines[0]!.baselineY).toBeCloseTo(34.208, 2);
    // سطران: الأسطر تضيف lineH — 34.208 ثم 85.408
    const res2 = unwrapOk(await engine.layout('سلام أيها العالم الطويل جداً هنا', { w: 120, h: 200 }, {
      fontSize: fs, minFontSize: 12, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false,
    }));
    if (res2.lines.length === 2) {
      expect(res2.lines[1]!.baselineY - res2.lines[0]!.baselineY).toBeCloseTo(51.2, 2);
    } else {
      expect(res2.lines.length).toBeGreaterThan(2);
      expect(res2.lines[1]!.baselineY - res2.lines[0]!.baselineY).toBeCloseTo(51.2, 2);
    }
  });

  it('ENGINE_VERSION رُقي إلى stage4-1.5.0 — محرك الفقرات 12 يغيّر هندسة نفس المفتاح (justify/مقاييس/padding)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('سلام', { w: 300, h: 100 }, { fontSize: 20 }));
    expect(res.cacheKey!.engineVersion).toBe('stage4-1.5.0');
  });
});
