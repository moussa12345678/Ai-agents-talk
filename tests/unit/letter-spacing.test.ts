// تباعد الحروف letterSpacing — STAGE 04 · PHASE 11 (S4-011: أول مستهلك حقيقي)
// ------------------------------------------------------------------------
// الدلالة المقررة (P11-A06 · ADR-0013): كسر em من fontSize (0 = عادي) يُستهلك
// عند حدود العناقيد المخطوطية فقط — الحركات عنقود قاعدتها فلا تتباعد أبداً
// (معيار القبول #5)، ولام-ألف عنقود واحد. لا حاشية بداية/نهاية سطر (CSS Text 3
// §7.2 — «إضافة التباعد للحافة الختامية خطأ»). autofit يرى ما يرسمه المحرك
// حرفياً: نفس صيغة القياس والتخطيط (isSpacingBoundary المشتركة).
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';

const mk = async () => {
  const shaper = await ShapingService.create(NASKH);
  return { shaper, engine: new TextLayoutEngine(shaper, NASKH) };
};
const lay = (e: TextLayoutEngine, text: string, ls: number, w = 200, h = 60, extra: Record<string, unknown> = {}) =>
  e.layout(text, { w, h }, {
    fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'center', direction: 'rtl',
    autofit: false, letterSpacing: ls, ...extra,
  });

describe('تباعد الحروف (letterSpacing) — PHASE 11 · S4-011', () => {
  it('ls=0 حرفياً: صفر صريح = غياب الحقل (بايت-ببايت)', async () => {
    const { engine } = await mk();
    const snap = (r: ReturnType<typeof unwrapOk>) =>
      JSON.stringify({ fs: r.fontSize, w: r.lines[0]!.width, glyphs: r.lines[0]!.glyphs.map((g) => [g.x, g.advance, g.gid]) });
    const a = snap(unwrapOk(await lay(engine, 'سلام عليكم', 0)));
    const b = unwrapOk(await engine.layout('سلام عليكم', { w: 200, h: 60 }, {
      fontSize: 20, lineHeight: 1.5, align: 'center', direction: 'rtl', autofit: false,
    }));
    expect(snap(b)).toBe(a);
  });

  it('P12-A04/R1 (I13/V10): حدّا الكاشيدا ليسا حدّين تباعديين — التطويل امتداد للوصل', async () => {
    const { engine } = await mk();
    const tr = async (text: string) => {
      const w0 = unwrapOk(await lay(engine, text, 0)).lines[0]!.width;
      const w1 = unwrapOk(await lay(engine, text, 0.1)).lines[0]!.width;
      return Math.round((w1 - w0) / (0.1 * 20));
    };
    // جدول A04 (القيم القديمة قبل الحارس → الجديدة): التطويل حبر وصل لا وحدة طباعية
    expect(await tr('بت')).toBe(1); // مرجع: حد قائم واحد
    expect(await tr('بـت')).toBe(0); // كان 2 — حدّا الكاشيدا محجوبان كلياً
    expect(await tr('سـلام')).toBe(1); // كان 3 — بقي حد لام-ألف|م فقط
    expect(await tr('لـا')).toBe(0); // كان 2
    expect(await tr('لَـا')).toBe(0); // كان 2 — الحارس يعبر الحركات
  });

  it('صيغة العرض: Σ التقدم + تباعد×(حدود العناقيد) — «سلام» حدّان (لام-ألف ذرّة)', async () => {
    const { shaper, engine } = await mk();
    const base = (await shaper.shape('سلام', { sizePx: 20, fontPath: NASKH, direction: 'rtl' })).width;
    const r = unwrapOk(await lay(engine, 'سلام', 0.1));
    // س | ل ـ ا (لام-ألف مركب واحد — لا كاشيدا داخله) | م → حدّان فقط
    expect(r.lines[0]!.width).toBeCloseTo(base + 0.1 * 20 * 2, 1); // 35 + 4 = 39
    expect(r.lines[0]!.width).toBeCloseTo(39, 1);
  });

  it('الحركات لا تتباعد عن قواعدها: «مُحَمَّدٌ» = 4 قواعد → 3 حدود فقط', async () => {
    const { engine } = await mk();
    const w0 = unwrapOk(await lay(engine, 'مُحَمَّدٌ', 0)).lines[0]!.width;
    const w1 = unwrapOk(await lay(engine, 'مُحَمَّدٌ', 0.1)).lines[0]!.width;
    expect(w1 - w0).toBeCloseTo(0.1 * 20 * 3, 1); // لا حدود للحواشي إطلاقاً
  });

  it('الحركات ملتصقة بقواعدها هندسياً: الفروق النسبية ثابتة مهما تباين التباعد', async () => {
    const { engine } = await mk();
    const rel = async (ls: number) => {
      const gs = unwrapOk(await lay(engine, 'مُحَمَّدٌ', ls)).lines[0]!.glyphs;
      const byCluster = new Map<number, { x: number }[]>();
      for (const g of gs) byCluster.set(g.absCluster, [...(byCluster.get(g.absCluster) ?? []), { x: g.x }]);
      const out: number[] = [];
      for (const group of byCluster.values()) {
        for (let i = 1; i < group.length; i++) out.push(group[i]!.x - group[0]!.x);
      }
      return out;
    };
    expect(await rel(0.2)).toEqual(await rel(0));
  });

  it('لام-ألف عنقود واحد: لا تباعد داخل الحرف المركب', async () => {
    const { engine } = await mk();
    const w0 = unwrapOk(await lay(engine, 'لا', 0)).lines[0]!.width;
    const w1 = unwrapOk(await lay(engine, 'لا', 0.25)).lines[0]!.width;
    expect(w1).toBeCloseTo(w0, 1);
  });

  it('لا حاشية ختامية: التمركز البصري سليم عند الحافتين', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'سلام', 0.1, 100));
    const line = r.lines[0]!;
    expect(line.width).toBeCloseTo(39, 1);
    const first = line.glyphs[0]!; // بصرياً أيسر (م الختامية)
    const last = line.glyphs.at(-1)!; // بصرياً أيمن (س)
    expect(first.x).toBeCloseTo((100 - 39) / 2, 1); // لا كتلة زائدة يساراً
    expect(last.x + last.advance).toBeCloseTo((100 + 39) / 2, 1); // ولا يميناً
  });

  it('تقدم فعلي: مجموع تقدم الغليفات = عرض السطر (لا حاشية ختامية)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'سلام عليكم', 0.1));
    const gs = r.lines[0]!.glyphs;
    // x يحمل xOffset (حد الرسم) فالسلسلة الزوجية تحمله أيضاً — المجموع هو الثابت:
    // Σ advance = Σ xAdvance + Σ تباعد الحدود = عرض السطر المتباعد
    expect(gs.reduce((s, g) => s + g.advance, 0)).toBeCloseTo(r.lines[0]!.width, 1);
  });

  it('وصلة الـruns المختلطة تُحسب حداً (نفس صيغة القياس والتخطيط)', async () => {
    const { engine } = await mk();
    const r = unwrapOk(await lay(engine, 'عربي latin', 0.1));
    // 9 عناقيد (ع ر ب ي ␣ + l a t i n) → 8 حدود داخلية + 1 وصلة = 9
    const w0 = unwrapOk(await lay(engine, 'عربي latin', 0)).lines[0]!.width;
    expect(r.lines[0]!.width - w0).toBeCloseTo(0.1 * 20 * 9, 1);
  });

  it('سالب مشروع (تتباعد) والتقدم متسق؛ والبوابة تحرس المدى [−0.25, 4]', async () => {
    const { engine } = await mk();
    const wNeg = unwrapOk(await lay(engine, 'سلام', -0.05)).lines[0]!.width;
    const w0 = unwrapOk(await lay(engine, 'سلام', 0)).lines[0]!.width;
    const wPos = unwrapOk(await lay(engine, 'سلام', 0.05)).lines[0]!.width;
    expect(wNeg).toBeLessThan(w0);
    expect(w0).toBeLessThan(wPos);
    const tooNeg = await lay(engine, 'سلام', -0.3);
    expect(tooNeg.kind).toBe('invalid');
    if (tooNeg.kind === 'invalid') {
      expect(tooNeg.issues.some((i) => i.code === 'LETTER_SPACING_INVALID')).toBe(true);
    }
    const tooPos = await lay(engine, 'سلام', 5);
    expect(tooPos.kind).toBe('invalid');
  });

  it('قرار اللف يستهلك التباعد (حارس بقاء طفرة P11-A08-e): التفاف فعلي بمساره', async () => {
    const { engine } = await mk();
    // 81 + 0.1×20×9 حدود = 99 > 90 → يلتف؛ والسطران يتحملان التباعد فيلائمان
    const r = unwrapOk(await lay(engine, 'سلام عليكم', 0.1, 90, 60));
    expect(r.lines.length).toBe(2);
    expect(r.overflow).toBe(false);
    for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(90.001);
    expect(r.lines[0]!.width).toBeCloseTo(39, 1); // 35 + 2 حدود (لام-ألف ذرّة)
    expect(r.lines[1]!.width).toBeCloseTo(50, 1); // 42 + 4 حدود
  });

  it('لام + حركة + ألف («لَا»): الحرف المركب يبقى ذرّة (شرط P11-A09/F2)', async () => {
    const { engine } = await mk();
    const w0 = unwrapOk(await lay(engine, 'لَا', 0)).lines[0]!.width;
    const w1 = unwrapOk(await lay(engine, 'لَا', 0.25)).lines[0]!.width;
    expect(w1).toBeCloseTo(w0, 1);
  });

  it('autofit يرى التباعد: حجم أصغر أو مساوٍ عند تباعد أكبر', async () => {
    const { engine } = await mk();
    const f = async (ls: number) =>
      unwrapOk(await lay(engine, 'كلمة أولى كلمة ثانية', ls, 100, 60, { autofit: true, align: 'center' })).fontSize;
    expect(await f(0.2)).toBeLessThanOrEqual(await f(0));
  });

  it('cacheKey: تباعد مختلف → بصمة نمط مختلفة', async () => {
    const { engine } = await mk();
    const a = unwrapOk(await lay(engine, 'سلام', 0)).cacheKey!;
    const b = unwrapOk(await lay(engine, 'سلام', 0.1)).cacheKey!;
    expect(b.styleHash).not.toBe(a.styleHash);
    expect(b.engineVersion).toBe(a.engineVersion);
  });

  it('نصيحة العربية معلَنة لا منع: LETTER_SPACING_ARABIC_JOINS عبر fontWarnings', async () => {
    const { engine } = await mk();
    const ar = unwrapOk(await lay(engine, 'سلام', 0.1));
    expect(ar.fontWarnings?.some((w) => w.startsWith('LETTER_SPACING_ARABIC_JOINS'))).toBe(true);
    const lat = unwrapOk(await lay(engine, 'hello', 0.1, 200, 60, { direction: 'ltr' }));
    expect(lat.fontWarnings?.some((w) => w.startsWith('LETTER_SPACING_ARABIC_JOINS'))).toBeFalsy();
    const zero = unwrapOk(await lay(engine, 'سلام', 0));
    expect(zero.fontWarnings?.some((w) => w.startsWith('LETTER_SPACING_ARABIC_JOINS'))).toBeFalsy();
  });
});
