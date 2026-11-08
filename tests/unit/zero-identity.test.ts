// P12-G05 — كناري هوية الصفر (tests/unit/zero-identity.test.ts)
// ─────────────────────────────────────────────────────────────────────────────
// أقوى حارس عدم-انحدار في المرحلة 12: كل مدخلات اليوم (بلا padding · align ∈
// {start,center,end} · lineHeight رقمي) تنتج هندسة مطابقة بالبت لناتج ما قبل
// التغيير — عبر «تناظر داخلي» لا قطة ملفية (لقطة تُولَّد بالمحرك الجديد لا يمكنها
// إثبات الهوية مع القديم بعد الدمج — التناظر الداخلي يثبتها):
//   Z0  d1==d2 بالتوقيع (حتمية الركيزة نفسها — نمط corpus)
//   م1  justify-mute:           align:'justify' + كل الأسطر خواتم فقرات (isParaEnd)
//                               == align:'start' بالبت — قاعدة السطر الأخير (CSS Text 3 §7.1)
//   م2  padding-zero:           padding:{0,0,0,0} الصريح == الغائب على الشبكة كلها
//   م3  normal-absent:          lineHeight الرقمي شفاف عبر resolveLineHeightEm (===)
//                               + هندسة المحرك == الصيغة المغلقة القديمة (=== صارم)
//   م4  tatweel-guard-neutral:  غياب الضبط ⇒ لا إدراج/حذف غليفات (تمرير verbatim)
//   م5  measure-fallback-neutral: عربي خالص ⇒ السلسلة الاحتياطية محايدة هندسياً
//                               والقياس يرى ما يُرسم (line.width == Σ عروض runs)
// ❌ مدخلات الفئة (ب) (autofit مع LH<extent — نتائجها تتحرك شرعياً) محظورة على
//    الشبكة عمداً: AF-1/AF-3 ('كلمة أولى' 40×45) · autofit#1 (النص الطويل 180×90)
//    · letter-spacing:138 — تُوثَّق قيمها القديمة→الجديدة في وصف PR لا هنا.
//    أي خلية شبكة يتحرك رقمها تُحذف من الشبكة وتُرقَّم في قائمة (ب) — لا «تُحدَّث».
// خلايا autofit المضمونة هنا كلها «تلائم من أول محاولة» (fs ثابت قبل/بعد —
// تحقق مسبار probe-IMPL3b: 20/22/18 كما هي).
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import {
  firstBaselineOffset,
  resolveLineHeightEm,
  type FontMetrics,
  type TextLayoutResult,
  type TypesetStyle,
} from '@shared/typesetting/model';
import { NASKH, FONTS_DIR } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');
const ZERO_PAD = { top: 0, right: 0, bottom: 0, left: 0 };

/** التوقيع الهندسي — الهندسة فقط: cacheKey محذوف عمداً (بصمة النمط تتحرك شرعياً
 *  عند إضافة حقول محايدة هندسياً مثل fallbacks — انظر م5) وكذا تقارير التشخيص
 *  (tofu.fontTried/fontWarnings ليست هندسة). مطابقة هذا التوقيع = مطابقة بالبت. */
function jsonSignature(r: TextLayoutResult): string {
  return JSON.stringify({
    fs: r.fontSize,
    h: r.heightPx,
    ov: r.overflow,
    em: r.emergencyBreaks ?? false,
    lines: r.lines.map((l) => ({
      t: l.text,
      s: l.logicalStart,
      w: l.width,
      b: l.baselineY,
      fs: l.fontSize,
      seg: l.segments.map((s) => [s.text, s.x, s.width, s.dir]),
      g: l.glyphs.map((g) => [g.x, g.y, g.gid, g.absCluster, g.advance]),
    })),
  });
}

/** ركيزة الشبكة — مدخلات اليوم حصراً (محايدة لكل تغييرات المرحلة). خلايا
 *  autofit=true كلها «تلائم من أول محاولة» (fs ثابت قبل/بعد). */
const TEXTS = [
  'سلام', // سطر وحيد
  'كلمة أولى كلمة ثانية كلمة رابعة', // تلف متعدد الأسطر (T3-08)
  'الصفحة ٣٤ تحتوي نصاً مكتوباً بالعربية مع كلمة hello وأرقام 45', // مختلط (r4:89)
  '٣٫١٤ يساوي 3.14 تماماً', // أرقام + لاتيني (agent bubble-fit)
] as const;
const BOXES = [{ w: 140, h: 300 }, { w: 200, h: 220 }, { w: 400, h: 160 }] as const;
const LHS = [1.2, 1.5, 1.6, 1.7, 2.0] as const;
const ALIGNS = ['start', 'center', 'end'] as const;

interface Cell { id: string; text: string; box: { w: number; h: number }; style: Partial<TypesetStyle> }
const grid: Cell[] = [];
for (const text of TEXTS) for (const box of BOXES) for (const lh of LHS) for (const align of ALIGNS) {
  grid.push({ id: `${box.w}x${box.h}/lh${lh}/${align}`, text, box, style: { fontSize: 20, minFontSize: 8, lineHeight: lh, align, direction: 'rtl', autofit: false } });
}
// خلايا autofit «تلائم من أول محاولة» (فئة أ — برهان المسبار): T3-06-like · r4:89 · autofit#4
grid.push(
  { id: 'T3-06-like', text: 'نص', box: { w: 300, h: 200 }, style: { fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: true } },
  { id: 'r4-like', text: 'الصفحة ٣٤ تحتوي نصاً مكتوباً بالعربية مع كلمة hello وأرقام 45', box: { w: 400, h: 160 }, style: { fontSize: 22, minFontSize: 12, lineHeight: 1.7, align: 'center', direction: 'rtl', autofit: true } },
  { id: 'autofit4-like', text: 'مرحبا بالعالم من استوديو زينيث للمانغا العربية', box: { w: 200, h: 220 }, style: { fontSize: 18, minFontSize: 10, lineHeight: 1.7, align: 'start', direction: 'rtl', autofit: true } },
);

const mk = async () => {
  const shaper = await ShapingService.create(NASKH);
  return { shaper, engine: new TextLayoutEngine(shaper, NASKH) };
};
const lay = (e: TextLayoutEngine, c: Cell, extra: Partial<TypesetStyle> = {}) =>
  e.layout(c.text, c.box, { ...c.style, ...extra });

describe('P12-G05: كناري هوية الصفر — مدخلات اليوم هندسة مطابقة بالبت', () => {
  it('Z0: الحتمية — كل خلية شبكة d1==d2 بالتوقيع الهندسي', async () => {
    const { engine } = await mk();
    for (const c of grid) {
      const a = jsonSignature(unwrapOk(await lay(engine, c)));
      const b = jsonSignature(unwrapOk(await lay(engine, c)));
      expect(b, `خلية ${c.id}`).toBe(a);
    }
  }, 120000);

  it('م2 padding-zero: {0,0,0,0} الصريح == الحشية الغائبة على الشبكة كلها (بالبت)', async () => {
    const { engine } = await mk();
    for (const c of grid) {
      const absent = jsonSignature(unwrapOk(await lay(engine, c)));
      const zeroed = jsonSignature(unwrapOk(await lay(engine, c, { padding: ZERO_PAD })));
      expect(zeroed, `خلية ${c.id}`).toBe(absent);
    }
  }, 120000);

  it('م3 normal-absent (أ): الرقمي شفاف — resolveLineHeightEm(L,m) === L حرفياً', async () => {
    const { shaper } = await mk();
    const metrics: FontMetrics[] = [await shaper.fontMetrics(NASKH), await shaper.fontMetrics(SANS)];
    for (const m of metrics) for (let L = 0.5; L <= 8.0001; L = +(L + 0.1).toFixed(4)) {
      expect(resolveLineHeightEm(L, m), `L=${L}`).toBe(L);
    }
    for (const m of metrics) for (const L of [1.4, 1.5, 1.6, 1.7, 2.0]) {
      expect(resolveLineHeightEm(L, m)).toBe(L);
    }
  });

  it('م3 normal-absent (ب): هندسة المحرك == الصيغة المغلقة القديمة (=== صارم)', async () => {
    const { shaper, engine } = await mk();
    const m = await shaper.fontMetrics(NASKH);
    for (const c of grid) {
      const r = unwrapOk(await lay(engine, c));
      const L = c.style.lineHeight as number;
      // المحرك القديم (ما قبل المرحلة) كان يحسب حرفياً: lineH = size*st.lineHeight
      // ثم heightPx = n*lineH وbaselineY_i = firstBaselineOffset + i*lineH —
      // هذه هي «لقطة ما قبل التغيير» معاد اشتقاقها رياضياً داخل الاختبار.
      const lineH = r.fontSize * L;
      expect(r.heightPx, `خلية ${c.id}`).toBe(r.lines.length * lineH);
      r.lines.forEach((l, i) => expect(l.baselineY, `خلية ${c.id} سطر ${i}`).toBe(firstBaselineOffset(m, r.fontSize, lineH) + i * lineH));
      if (c.style.autofit === false) expect(r.fontSize).toBe(c.style.fontSize as number);
    }
  }, 120000);

  it('م4 tatweel-guard-neutral: غياب الضبط ⇒ تمرير verbatim — لا إدراج ولا حذف', async () => {
    const { shaper, engine } = await mk();
    const texts = ['والـCSS تطويل مؤلف', 'مسـجد فيها تطويل', 'جملة بلا أي تطويل إطلاقاً'];
    for (const t of texts) for (const align of ALIGNS) {
      const r = unwrapOk(await engine.layout(t, { w: 260, h: 120 }, { fontSize: 20, minFontSize: 8, lineHeight: 1.5, align, direction: 'rtl', autofit: false }));
      for (const l of r.lines) {
        // (1) نص السطر شريحة منطقية حرفية — لم يُدرج U+0640 ولم يُحذف شيء
        expect(t.includes(l.text)).toBe(true);
        // (2) عدد الغليفات == تشكيل مباشر لنص السطر نفسه (تمرير verbatim لshapeRun)
        let direct = 0;
        for (const s of l.segments) direct += (await shaper.shape(s.text, { sizePx: r.fontSize, fontPath: NASKH, direction: s.dir })).glyphs.length;
        expect(direct, `${JSON.stringify(l.text)} @${align}`).toBe(l.glyphs.length);
      }
    }
  }, 60000);

  it('م5 measure-fallback-neutral: عربي خالص — السلسلة الاحتياطية محايدة والقياس=الرسم', async () => {
    const { shaper, engine } = await mk();
    const texts = ['جملة عربية خالصة تماماً', 'السلام عليكم ورحمة الله', 'مدرسة الجمال'];
    for (const t of texts) {
      const a = jsonSignature(unwrapOk(await engine.layout(t, { w: 200, h: 100 }, { fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false })));
      const b = jsonSignature(unwrapOk(await engine.layout(t, { w: 200, h: 100 }, { fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false, fallbacks: [SANS] })));
      // الهندسة محايدة (styleHash يختلف شرعياً — signature لا يشمله عمداً)
      expect(b, JSON.stringify(t)).toBe(a);
    }
    // قياس اللف يرى ما يرسمه layoutLine: عرض السطر == Σ عروض مقاطعه المشكَّلة
    const r = unwrapOk(await engine.layout('جملة عربية خالصة تماماً', { w: 200, h: 100 }, { fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start', direction: 'rtl', autofit: false }));
    let sum = 0;
    for (const s of r.lines[0]!.segments) sum += (await shaper.shape(s.text, { sizePx: r.fontSize, fontPath: NASKH, direction: s.dir })).width;
    expect(sum).toBe(r.lines[0]!.width);
  });

  it('م1 justify-mute: كل الأسطر خواتم فقرات ⇒ justify == start بالبت (قاعدة السطر الأخير)', async () => {
    const { engine } = await mk();
    // كل سطر خاتمة فقرة: سطر وحيد · فقرات تفصلها فواصل إلزامية كلٌّ بسطر واحد
    const cases: Array<[string, { w: number; h: number }]> = [
      ['سلام', { w: 120, h: 80 }],
      ['أول سطر\nثانٍ قصير\nثالث', { w: 160, h: 200 }],
    ];
    for (const [t, box] of cases) for (const lh of [1.5, 1.7]) {
      const st = { fontSize: 20, minFontSize: 8, lineHeight: lh, direction: 'rtl' as const, autofit: false };
      const j = jsonSignature(unwrapOk(await engine.layout(t, box, { ...st, align: 'justify' as const })));
      const s = jsonSignature(unwrapOk(await engine.layout(t, box, { ...st, align: 'start' as const })));
      expect(j, `«${t}» lh${lh}`).toBe(s); // البوابة كاتمة: خاتمة الفقرة لا تُمدَّد
    }
    // مضادّ الخواء (كناري يصرخ لا يزمّر): فقرة متعددة الأسطر — الضبط يعمل فعلاً على
    // غير الخواتم، فلو تساوى التوقيعان هنا فالمحور أعلاه أخضر خالٍ (بوابة ميتة)
    const stW = { fontSize: 20, minFontSize: 8, lineHeight: 1.5, direction: 'rtl' as const, autofit: false };
    const jw = jsonSignature(unwrapOk(await engine.layout('كلمة أولى كلمة ثانية كلمة رابعة', { w: 140, h: 300 }, { ...stW, align: 'justify' as const })));
    const sw = jsonSignature(unwrapOk(await engine.layout('كلمة أولى كلمة ثانية كلمة رابعة', { w: 140, h: 300 }, { ...stW, align: 'start' as const })));
    expect(jw).not.toBe(sw);
  }, 60000);
});
