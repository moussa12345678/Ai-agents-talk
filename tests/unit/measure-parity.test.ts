// تكافؤ القياس والرسم — PHASE 12 (P12-F06 §6 · P12-C06 §5-7 — إغلاق P11-A09-F4)
// ------------------------------------------------------------------------
// الجوهر: measure() صارت واعية بالسلسلة الاحتياطية (تشكّل عبر shapeRun بلا
// جامع توفو) فيرى اللف/autofit العرض الذي سيرسمه layoutLine حرفياً. قبلها
// كانت تقيس بالخط الأساسي فقط: عند الإنقاذ (Ŋ بالسنس) رسمٌ أعرض من القياس
// بـ+3px @32 → قبول autofit مفيض؛ وعند فشل الإنقاذ (يوناني/ياباني — «تبقى
// الأخيرة») رسمٌ أضيق (notdef سنس 19px ضد 21px نسخ) → كسر أبكر وإنفاج.
// كل قيمة عددية هنا مقيسة على المحرك الحقيقي stage4-1.4.0 بمسبارات
// phase12-reports/probe-IMPL3(.b/.c).ts (الخارج في probe-C06.out.txt) —
// سياسة القيم الحرفية A07-2: أرقام بايتات الخطوط المودعة (بصماتها محراسة
// في font-metrics.test.ts).
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import type { TextLayoutResult } from '@shared/typesetting/model';
import { FONTS_DIR, NASKH } from '../helpers/context';

const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');

/** توقيع هندسي (بلا cacheKey/تشخيص) — مطابقته = مطابقة بالبت */
const sig = (r: TextLayoutResult): string =>
  JSON.stringify({
    fs: r.fontSize, h: r.heightPx, ov: r.overflow, em: r.emergencyBreaks ?? false,
    lines: r.lines.map((l) => ({
      t: l.text, s: l.logicalStart, w: l.width, b: l.baselineY,
      seg: l.segments.map((x) => [x.x, x.width, x.dir]),
      g: l.glyphs.map((x) => [x.x, x.y, x.gid, x.advance, x.absCluster, x.fontPath]),
    })),
  });

describe('تكافؤ القياس والرسم — measure واعية بالسلسلة (PHASE 12 · إغلاق F4)', () => {
  it('MP-1: تكافؤ اللف الضيق — 6×«مرحبا Ŋ» @fs32 في w=94: 12 سطراً كلها ≤ ww ولا فيض', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // C06 S3 @w=94 — العرض الحالي (قبل F4): 6 أسطر «مرحبا Ŋ» كلٌّ مرسوم 96px
    // > 94 → فيض صامت؛ الواعي بالسلسلة: «مرحبا»=65 · «Ŋ»=24 (مقيس بالبت).
    // ملاحظة تكييف: h=900 (صندوق المسبار — C06 S3) لا 300 كما في مسودة F06 §6:
    // 12 سطراً × 51.2 = 614.4 لا تتسع رأسياً في 300 فيجعل overflow=true رأسياً
    // فيحجب توكيد صدق العرض — الغرض هنا الفيض العرضي حصراً.
    const text = 'مرحبا Ŋ مرحبا Ŋ مرحبا Ŋ مرحبا Ŋ مرحبا Ŋ مرحبا Ŋ';
    const r = unwrapOk(await engine.layout(text, { w: 94, h: 900 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false, fallbacks: [SANS],
    }));
    expect(r.lines.length).toBe(12);
    expect(r.lines.map((l) => l.text)).toEqual(['مرحبا', 'Ŋ', 'مرحبا', 'Ŋ', 'مرحبا', 'Ŋ', 'مرحبا', 'Ŋ', 'مرحبا', 'Ŋ', 'مرحبا', 'Ŋ']);
    expect(r.lines[0]!.width).toBe(65); // مقيس بالبت — «مرحبا» @fs32 بالنسخ
    expect(r.lines[1]!.width).toBe(24); // «Ŋ» @fs32 بالسنس (gid 1427 — لا notdef 21px)
    for (const l of r.lines) expect(l.width).toBeLessThanOrEqual(94 + 0.001); // لا سطر أعرض من الشريط
    expect(r.overflow).toBe(false); // فيض صادق بالاتجاهين — الإغلاق الفعلي لـF4 @94
  });

  it('MP-2: autofit صادق — «مرحبا Ŋ» في 93×51.2: fs=30 (لا 32) والقياس=الرسم بالبت', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // C06 S4-A: box.w=93 = عرض measure القديم @32 بالضبط — fits القديم كان يقبل
    // fs=32 ثم يرسم سطراً بعرض 96 (فيض +3px صامت بعد «قبول»). الآن: البحث الثنائي
    // يرفض 32 (العرض الحقيقي 96 > 93) ويستقر على 30 (سطر 92px — مقيس بالبت).
    const r = unwrapOk(await engine.layout('مرحبا Ŋ', { w: 93, h: 51.2 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: true, fallbacks: [SANS],
    }));
    expect(r.fontSize).toBe(30); // لا 32 — قفزة إغلاق F4 الحاسمة
    expect(r.lines.length).toBe(1);
    expect(r.lines[0]!.width).toBe(92); // مقيس بالبت
    expect(r.overflow).toBe(false); // الثابتة fits ⇒ ¬flags (B04 §5-3)
    expect(r.visualOverflow ?? false).toBe(false);
    expect(r.tofu).toBeUndefined(); // Ŋ منقَذ بالسنس — صفر gid-0 في المخرَج
    // وغليف الـrun الاحتياطي يُرسم بمخط السنس (نمط fallback-coverage.test.ts)
    expect(r.lines[0]!.glyphs.some((g) => g.fontPath === SANS)).toBe(true);
    // قياس=رسم بالبت (C06 S1: عمود W_chain−W_actual = 0.000 في كل الصفوف):
    // Σ عروض المقاطع المشكَّلة بالسلسلة نفسها (العربي بالنسخ · Ŋ بالسنس)
    // === line.width حرفياً — جوهر إغلاق F4.
    let sum = 0;
    for (const s of r.lines[0]!.segments) {
      const isFallbackRun = s.text.includes('Ŋ');
      sum += (await shaper.shape(s.text, { sizePx: r.fontSize, fontPath: isFallbackRun ? SANS : NASKH, direction: s.dir })).width;
    }
    expect(sum).toBe(r.lines[0]!.width);
  });

  it('MP-3: كاناري العجم الخالص — Δ=0 بالبت: ذهبيات 233/254 لا تتحرك بالسلسلة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // حارس عدم الانحدار (F06 §6-3): النص الكامل بالأساسي → القياس بالسلسلة
    // مطابق للقياس القديم بالبت (C06 S1: الضوابط Δ=0.00). الصندوق بعرض القيمة
    // الذهبية بالضبط: سطر واحد بلا فيض يثبت أن القياس ≤ الذهبية، وline.width
    // === الذهبية يثبت أن الرسم == الذهبية — معاً: القياس والرسم متطابقان عندها.
    const a = unwrapOk(await engine.layout('السلام عليكم يا قارئ', { w: 233, h: 100 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false, fallbacks: [SANS],
    }));
    expect(a.lines.length).toBe(1);
    expect(a.lines[0]!.width).toBe(233); // مقيس بالبت (probe-IMPL3c)
    expect(a.overflow).toBe(false);
    const b = unwrapOk(await engine.layout('Hello World مرحبا', { w: 254, h: 100 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false, fallbacks: [SANS],
    }));
    expect(b.lines.length).toBe(1);
    expect(b.lines[0]!.width).toBe(254); // مقيس بالبت
    expect(b.overflow).toBe(false);
  });

  it('MP-4: الاتجاه السالب — اليوناني/الياباني غير المنقَذ: القياس يرى notdef السنس (129/167)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // «تبقى الأخيرة» (shapeRun): فشل الإنقاذ يبدّل خط الرسم إلى السنس whose
    // .notdef أضيق (19px ضد 21px @32) → القياس القديم كان أعرض من الرسم (−6px)
    // فيكسر أبكر/ينفّج الأسطر. الآن القياس يرى 129 لا 135: سطر واحد في w=130
    // (بين العرضين — يفصل القياسين) بلا فيض.
    const greek = unwrapOk(await engine.layout('مرحبا αβγ', { w: 130, h: 100 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false, fallbacks: [SANS],
    }));
    expect(greek.lines.length).toBe(1);
    expect(greek.lines[0]!.width).toBe(129); // 72 + 7 + 3×19 + 4 — مقيس بالبت
    expect(greek.overflow).toBe(false);
    // لا توفو صامتاً: الإخفاق معلَن بكل حقوله، والغليفات اليونانية مرسومة
    // بخط آخر محاولة (السنس) — gid-0 صادق لا اختفاء صامت.
    expect(greek.tofu).toEqual({ count: 3, codepoints: [0x3b1, 0x3b2, 0x3b3], fontTried: [NASKH, SANS], fellBack: false });
    const greekGlyphs = greek.lines[0]!.glyphs.filter((x) => x.fontPath === SANS);
    expect(greekGlyphs.length).toBe(3);
    expect(greekGlyphs.every((x) => x.gid === 0)).toBe(true);
    // الياباني (فجوة −10px قديمة): 5 محارف notdef بالسنس → 167 لا 177
    const jp = unwrapOk(await engine.layout('مرحبا こんにちは', { w: 170, h: 100 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false, fallbacks: [SANS],
    }));
    expect(jp.lines.length).toBe(1);
    expect(jp.lines[0]!.width).toBe(167); // مقيس بالبت
    expect(jp.overflow).toBe(false); // كل الأسطر ≤ w (لا كسر مبكر)
    expect(jp.tofu!.count).toBe(5);
    expect(jp.tofu!.fontTried).toEqual([NASKH, SANS]);
  });

  it('MP-5: FALLBACK_FAMILY_UNKNOWN مرة واحدة (عائلة مجهولة تُتخطى معلَنة ثم ينقذ الصالح)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const reg = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, NASKH, reg);
    // نمط fallback-coverage.test.ts (عائلات عبر التسجيل): «مرحبا Ŋ» + سلسلة
    // [مجهولة، صالحة] → تخطٍّ معلَن للعائلة المجهولة بلا استبدال صامت، ثم
    // إنقاذ كامل بـ'Noto Sans Arabic'. التحذير يظهر مرة واحدة بالضبط.
    const r = unwrapOk(await engine.layout('مرحبا Ŋ', { w: 300, h: 80 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false,
      fallbacks: ['Amiri', 'Noto Sans Arabic'],
    }));
    expect(r.tofu).toBeUndefined(); // الإنقاذ تم — صفر gid-0
    expect(r.lines[0]!.glyphs.some((g) => g.fontPath === SANS)).toBe(true);
    expect(r.fontWarnings).toEqual(['FALLBACK_FAMILY_UNKNOWN:Amiri']); // مرة واحدة بالضبط
  });

  // عيب مرصود — بانتظار إصلاح المحرك (أبلغ):
  // القرار الموثق (P12-F06 §3-د D5 · ADR-0014 قرار 5 · سجل العيوب «CLOSED (in
  // 12)» لبند P11-A09-F4): FALLBACK_FAMILY_UNKNOWN يُجمع **مرة واحدة لكل
  // layout()** (حقل fallbackWarnings في resolveShaping — «إسقاط تكرار per-run»).
  // التنفيذ الفعلي (src/main/services/typesetting/layout.ts — shapeRun يدفع
  // tofu.warnings لكل run توفو، وlayout() يدمجها كما هي) يكرر التحذير بعدد
  // runs التوفو: «مرحبا Ŋ مرحبا Ŋ» (runّا توفو) → التحذير مرتين.
  // المتوقع: ['FALLBACK_FAMILY_UNKNOWN:Amiri'] — الفعلي المقيس: الأمر نفسه ×2
  // V03: التخطي كان متقادماً — إصلاح إزالة التكرار (new Set في layout) حسمه.
  it('MP-5b: التحذير مرة واحدة لكل layout() حتى مع عدة runs توفو (F06 D5)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const reg = FontRegistry.create(FONTS_DIR);
    const engine = new TextLayoutEngine(shaper, NASKH, reg);
    const r = unwrapOk(await engine.layout('مرحبا Ŋ مرحبا Ŋ', { w: 300, h: 80 }, {
      fontSize: 32, minFontSize: 8, lineHeight: 1.6, align: 'start', direction: 'rtl', autofit: false,
      fallbacks: ['Amiri', 'Noto Sans Arabic'],
    }));
    expect(r.tofu).toBeUndefined();
    expect(r.fontWarnings).toEqual(['FALLBACK_FAMILY_UNKNOWN:Amiri']); // الفعلي اليوم: عنصران متطابقان
  });

  it('MP-6: حارس الأداء 10K-ZWSP — المسار النظيف صفر كلفة إضافية (نداءات shape متطابقة)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // P11-A07 (السيناريو العدائي: كسر عند كل ZWSP) + C06 S5: العربي الخالص
    // للأساسي يدفع 0.0% — السلسلة تُجرَّب فقط عند gid-0 (shapeRun يعود من أول
    // محاولة نظيفة). 10000 محرف بالضبط (سقف TEXT_MAX_LENGTH).
    const zw = 'سلام\u200B'.repeat(2000);
    const st = { fontSize: 20, minFontSize: 8, lineHeight: 1.5, align: 'start' as const, direction: 'rtl' as const, autofit: false };
    // عدّ نداءات shape بتغليف الشابِر (نمط probe-C06 S5) — يُفك بعدها (finally)
    type ShapeFn = typeof shaper.shape;
    const origShape: ShapeFn = shaper.shape.bind(shaper);
    let shapeCalls = 0;
    const holder = shaper as unknown as { shape: ShapeFn };
    holder.shape = (...args: Parameters<ShapeFn>) => {
      shapeCalls++;
      return origShape(...args);
    };
    try {
      shapeCalls = 0;
      const a = unwrapOk(await engine.layout(zw, { w: 100, h: 20000 }, st));
      const callsWithout = shapeCalls;
      shapeCalls = 0;
      const b = unwrapOk(await engine.layout(zw, { w: 100, h: 20000 }, { ...st, fallbacks: [SANS] }));
      const callsWith = shapeCalls;
      expect(a.lines.length).toBeGreaterThan(0); // التخطيط اكتمل فعلاً (لا تجميد)
      expect(callsWith).toBe(callsWithout); // 0% على المسار النظيف (C06 S5: 382→382)
      expect(sig(b)).toBe(sig(a)); // والسلسلة محايدة هندسياً على النص النظيف
    } finally {
      delete (shaper as unknown as { shape?: ShapeFn }).shape;
    }
  }, 60000);
});
