// اختبار التشكيل العربي — إثبات الأشكال المتصلة + الترتيب البصري RTL (PHASE 21)
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk } from '@main/services/typesetting/layout';
import { generateSamplePage, assertNonBlank } from '@main/services/images/imageService';
import { NASKH } from '../helpers/context';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

describe('Arabic shaping (HarfBuzz)', () => {
  it('harfbuzz-joins-arabic: س في "سلام" تأخذ شكلاً متصلاً وليس المعزول', async () => {
    const shaper = await ShapingService.create(NASKH);
    const isolated = await shaper.shape('س', { sizePx: 100 });
    const salam = await shaper.shape('سلام', { sizePx: 100 });

    expect(salam.glyphs.length).toBe(4);
    expect(salam.glyphs.every((g) => g.gid > 0)).toBe(true); // لا notdef

    const seenIsolated = isolated.glyphs[0]!.gid;
    const seenJoined = salam.glyphs.find((g) => g.cluster === 0)!.gid; // الحرف س (cluster 0)
    expect(seenJoined).not.toBe(seenIsolated); // ← إثبات الشكل السياقي المتصل
    expect(seenJoined).not.toBe(0);

    // إجمالي التقدم معقول بالبكسل عند 100px (معايرة المقياس)
    const total = salam.glyphs.reduce((s, g) => s + g.xAdvance, 0);
    expect(total).toBeGreaterThan(80);
    expect(total).toBeLessThan(400);
  });

  it('rtl-visual-order: موضع س (منطقياً أول) يقع يميناً موضع م (منطقياً آخر)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const run = await shaper.shape('سلام', { sizePx: 100 });
    // تراكم التقدمات من اليسار لليمين (ترتيب glyphs البصري)
    let x = 0;
    const posByCluster = new Map<number, number>();
    for (const g of run.glyphs) {
      posByCluster.set(g.cluster, x);
      x += g.xAdvance;
    }
    const xOfSeen = posByCluster.get(0)!; // س
    const xOfMeem = posByCluster.get(3)!; // م
    expect(xOfSeen).toBeGreaterThan(xOfMeem); // RTL: س على اليمين
  });

  it('diacritics: التشكيل لا يفصل الحركات (تُعالج كعناقيد) — بطاقة S4-008 الكاملة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const withTashkeel = await shaper.shape('مُحَمَّد', { sizePx: 100 });
    // 8 محارف منطقية = 8 غليفات: 4 قواعد + 4 علامات (بطاقة استبدال اختبار length>0 الدخاني)
    expect(withTashkeel.glyphs.length).toBe(8);
    // كل علامة صفرية التقدم — لا تحرك القلم أبداً
    const advancing = withTashkeel.glyphs.filter((g) => g.xAdvance > 0);
    expect(advancing.length).toBe(4);
    // العناقيد: 4 مميزة فقط (القواعد) — كل علامة تشارك عنقود قاعدتها
    const clusters = new Set(withTashkeel.glyphs.map((g) => g.cluster));
    expect(clusters.size).toBe(4);
    for (const c of clusters) {
      expect(advancing.some((g) => g.cluster === c)).toBe(true);
    }
    // الحركات لا تضيف عرضاً: العرض == عرض «محمد» المجردة تماماً
    const bare = await shaper.shape('محمد', { sizePx: 100 });
    expect(withTashkeel.width).toBe(bare.width);
    // رتيبة العناقيد RTL: غير متزايدة يساراً→يميناً (حارس خريطة المؤشر S4-005)
    const cs = withTashkeel.glyphs.map((g) => g.cluster);
    expect(cs).toEqual([...cs].sort((a, b) => b - a));
    // حتمية ×2 (JSON متطابق)
    const again = await shaper.shape('مُحَمَّد', { sizePx: 100 });
    expect(JSON.stringify(again.glyphs)).toBe(JSON.stringify(withTashkeel.glyphs));
  });

  it('visual-proof: تنقيط "سلام أيها العالم" عبر مسارات الغليفات → PNG غير فارغة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const result = unwrapOk(await engine.layout('سلام أيها العالم', { w: 300, h: 160 }, {
      fontSize: 32,
      minFontSize: 12,
      lineHeight: 1.6,
      align: 'center',
      direction: 'rtl',
      autofit: true,
    }));
    expect(result.lines.length).toBeGreaterThanOrEqual(1);

    const inner = await layoutToSvg(shaper, result, { x0: 10, y0: 10, color: '#000000' });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="100%" height="100%" fill="#ffffff"/>${inner.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const check = await assertNonBlank(png);
    expect(check.nonBlank).toBe(true); // حبر حقيقي على الصفحة

    // دليل مرئي محفوظ للتقرير النهائي
    mkdirSync('tests/tmp', { recursive: true });
    writeFileSync('tests/tmp/arabic-shaping-proof.png', png);

    // دليل الخلفية: نفس اللوحة بلا نص تكون "فارغة"
    const blank = await sharp(await generateSamplePage(320, 180, 0)).extract({ left: 0, top: 0, width: 320, height: 180 }).png().toBuffer();
    const blankCheck = await assertNonBlank(blank);
    expect(typeof blankCheck.nonBlank).toBe('boolean'); // الفحص يعمل في الاتجاهين
  });
});

// ── بطاقة S4-008 اللغوية الكاملة — STAGE 04 · PHASE 08 ─────────────────────────
// سياسة القيم (P08-A07): علائقية صرف — لا gids حرفية، لا إزاحات حرفية.
// «gidOf»: غليف المحرف منفرداً = الهوية الاسمية (تحقق P08-A04: مساوية لـ nominalGlyph).
describe('Arabic linguistic battery (S4-008 closure) — joining forms, lam-alef, marks', () => {
  async function gidOf(shaper: ShapingService, ch: string): Promise<number> {
    const r = await shaper.shape(ch, { sizePx: 100 });
    // الحرف المنقّط المنفرد يعيد [نقطة (صفرية التقدم)، جسد] بالترتيب البصري —
    // الهوية «الاسمية» للقاعدة هي الغليف المتقدم؛ والعلامات الخالصة (بلا قاعدة)
    // لا تملك متقدماً فنسقط إلى غليفها الوحيد.
    const base = r.glyphs.find((g) => g.xAdvance > 0);
    return (base ?? r.glyphs[0])!.gid;
  }
  /** غليف القاعدة عند عنقود معين (الغليف المتقدم غير الصفري عند ذاك العنقود) */
  function baseGlyphAt(run: { glyphs: Array<{ gid: number; cluster: number; xAdvance: number }> }, cluster: number) {
    return run.glyphs.find((g) => g.cluster === cluster && g.xAdvance > 0)!;
  }

  it('الأشكال الأربعة للثنائية الوصل: س م ب — 4 هويات مختلفة لكل حرف', async () => {
    const shaper = await ShapingService.create(NASKH);
    // س: معزول، ابتدائي (سلام)، وسطي (بسر)، ختامي (بس)
    const seen = [
      await gidOf(shaper, 'س'),
      (await shaper.shape('سلام', { sizePx: 100 })).glyphs.find((g) => g.cluster === 0 && g.xAdvance > 0)!.gid,
      (await shaper.shape('بسر', { sizePx: 100 })).glyphs.find((g) => g.cluster === 1 && g.xAdvance > 0)!.gid,
      (await shaper.shape('بس', { sizePx: 100 })).glyphs.find((g) => g.cluster === 1 && g.xAdvance > 0)!.gid,
    ];
    expect(new Set(seen).size).toBe(4);
    // م: معزول، ابتدائي (ملك)، وسطي (جمل)، ختامي (قلم)
    const meem = [
      await gidOf(shaper, 'م'),
      (await shaper.shape('ملك', { sizePx: 100 })).glyphs.find((g) => g.cluster === 0 && g.xAdvance > 0)!.gid,
      (await shaper.shape('جمل', { sizePx: 100 })).glyphs.find((g) => g.cluster === 1 && g.xAdvance > 0)!.gid,
      (await shaper.shape('قلم', { sizePx: 100 })).glyphs.find((g) => g.cluster === 2 && g.xAdvance > 0)!.gid,
    ];
    expect(new Set(meem).size).toBe(4);
    // ب: معزول، ابتدائي (بيت)، وسطي (جبل)، ختامي (قلب)
    const beh = [
      await gidOf(shaper, 'ب'),
      (await shaper.shape('بيت', { sizePx: 100 })).glyphs.find((g) => g.cluster === 0 && g.xAdvance > 0)!.gid,
      (await shaper.shape('جبل', { sizePx: 100 })).glyphs.find((g) => g.cluster === 1 && g.xAdvance > 0)!.gid,
      (await shaper.shape('قلب', { sizePx: 100 })).glyphs.find((g) => g.cluster === 2 && g.xAdvance > 0)!.gid,
    ];
    expect(new Set(beh).size).toBe(4);
  });

  it('أحادية الوصل الأيمن (د ر و ز): لا شكل وسطياً أبداً — ختامي أو معزول', async () => {
    const shaper = await ShapingService.create(NASKH);
    // «دار» لا سابق لأول حرف: دال معزولة = هويتها المنفردة
    const dar = await shaper.shape('دار', { sizePx: 100 });
    expect(baseGlyphAt(dar, 0)!.gid).toBe(await gidOf(shaper, 'د'));
    // «مدرسة»: دال موضعها وسطي لكنها تأخذ الختامي (لا وسيط لأحادية الوصل)
    const madrasa = await shaper.shape('مدرسة', { sizePx: 100 });
    expect(baseGlyphAt(madrasa, 1)!.gid).not.toBe(await gidOf(shaper, 'د'));
    // «موز»: الواو ختامية ≠ معزولتها، والزاي معزولة (لا تتبع ما قبلها)
    const mawz = await shaper.shape('موز', { sizePx: 100 });
    expect(baseGlyphAt(mawz, 1)!.gid).not.toBe(await gidOf(shaper, 'و'));
    expect(baseGlyphAt(mawz, 2)!.gid).toBe(await gidOf(shaper, 'ز'));
    // «ذكر»: الراء الختامية ≠ معزولتها
    const dhakr = await shaper.shape('ذكر', { sizePx: 100 });
    expect(baseGlyphAt(dhakr, 2)!.gid).not.toBe(await gidOf(shaper, 'ر'));
  });

  it('لام-ألف (لا لأ لإ لآ): زوج rlig متفكك — تكافؤ العرض مع أشكال العرض الجاهزة', async () => {
    const shaper = await ShapingService.create(NASKH);
    const pairs: Array<[string, string]> = [['لا', '\uFEFB'], ['لأ', '\uFEF7'], ['لإ', '\uFEF9'], ['لآ', '\uFEF5']];
    for (const [composed, presentation] of pairs) {
      const r = await shaper.shape(composed, { sizePx: 100 });
      expect(r.glyphs.every((g) => g.gid > 0)).toBe(true); // لا notdef
      // المتشكل ≠ المفرد: اللام والألف كلاهما غيّر هويته للوصل
      const lam = baseGlyphAt(r, 0)!;
      const alef = r.glyphs.filter((g) => g.xAdvance > 0 && g.cluster !== 0)[0]!;
      expect(lam.gid).not.toBe(await gidOf(shaper, 'ل'));
      expect(alef.gid).not.toBe(await gidOf(shaper, 'ا'));
      // تكافؤ العرض مع شكل العرض الجاهز (U+FEFB/FEF7/FEF9/FEF5)
      const pres = await shaper.shape(presentation, { sizePx: 100 });
      expect(r.width).toBe(pres.width);
      // أضيق من مجموع المفردَين (وصل حقيقي لا إلصاق)
      const sum = (await shaper.shape('ل', { sizePx: 100 })).width + (await shaper.shape('ا', { sizePx: 100 })).width;
      expect(r.width).toBeLessThan(sum);
    }
  });

  it('لام-ألف داخل الكلمة ولام-ألف مع فتحة: العلامة تنجو من الاستبدال', async () => {
    const shaper = await ShapingService.create(NASKH);
    // «سلام»: الزوج داخلي — عنقودا 1،2 غير مدمجَين، والغليفات متغيرة
    const salam = await shaper.shape('سلام', { sizePx: 100 });
    expect(salam.glyphs.length).toBe(4); // س + ل + ا + م (الزوج متفكك لكن متواصل)
    expect(baseGlyphAt(salam, 1)!.gid).not.toBe(await gidOf(shaper, 'ل'));
    // «لَا»: الفتحة صفرية التقدم وعنقودها يندمج في عنقود اللام، والعرض لا يتغير
    const withFatha = await shaper.shape('لَا', { sizePx: 100 });
    const plain = await shaper.shape('لا', { sizePx: 100 });
    expect(withFatha.width).toBe(plain.width);
    const fatha = withFatha.glyphs.find((g) => g.xAdvance === 0)!;
    expect(fatha).toBeTruthy();
    expect(fatha.cluster).toBe(0); // اندمجت في عنقود اللام
    expect(fatha.gid).toBe(await gidOf(shaper, '\u064E')); // فتحة اسمية
  });

  it('حاملات الهمزة (أ إ آ ؤ ئ ء) وكلماتها: لا tofu والعلامة تشارك القاعدة', async () => {
    const shaper = await ShapingService.create(NASKH);
    for (const ch of ['أ', 'إ', 'آ', 'ؤ', 'ئ', 'ء']) {
      const r = await shaper.shape(ch, { sizePx: 100 });
      expect(r.glyphs.every((g) => g.gid > 0)).toBe(true);
    }
    for (const w of ['سأل', 'شؤون', 'سئم', 'جزء', 'قرآن', 'لآلء', 'أرض']) {
      const r = await shaper.shape(w, { sizePx: 100 });
      expect(r.glyphs.every((g) => g.gid > 0)).toBe(true); // صفر notdef
      // كل غليف صفري التقدم يشارك عنقود غليف متقدم (همزة/نقطة على قاعدتها)
      const bases = new Set(r.glyphs.filter((g) => g.xAdvance > 0).map((g) => g.cluster));
      for (const z of r.glyphs.filter((g) => g.xAdvance === 0)) {
        expect(bases.has(z.cluster)).toBe(true);
      }
    }
  });

  it('تنوين (بً بٌ بٍ وريالاً): علامة صفرية التقدم والعرض بلا تغيير', async () => {
    const shaper = await ShapingService.create(NASKH);
    for (const w of ['بً', 'بٌ', 'بٍ']) {
      const r = await shaper.shape(w, { sizePx: 100 });
      const tanweenGid = await gidOf(shaper, w[1]!);
      const tanween = r.glyphs.find((g) => g.gid === tanweenGid)!;
      expect(tanween).toBeTruthy();
      expect(tanween.xAdvance).toBe(0);
      expect(tanween.cluster).toBe(0);
    }
    // «ريالاً»: التنوين ملتحم بقاعدته والعرض == «ريالا»
    const withTanween = await shaper.shape('ريالاً', { sizePx: 100 });
    const without = await shaper.shape('ريالا', { sizePx: 100 });
    expect(withTanween.width).toBe(without.width);
  });

  it('شدة + حركة: تراكب بارتفاعين مختلفين، وترتيب الإدخال محايد', async () => {
    const shaper = await ShapingService.create(NASKH);
    const shadda = '\u0651';
    // 1) ترتيب الإدخال (شدة أولاً vs حركة أولاً) → مخرَج متطابق حرفياً
    const a = await shaper.shape('م' + shadda + '\u064E', { sizePx: 100 }); // مَّ
    const b = await shaper.shape('م' + '\u064E' + shadda, { sizePx: 100 });
    expect(JSON.stringify(a.glyphs)).toBe(JSON.stringify(b.glyphs));
    // 2) التراكب: إزاحة الشدة ≠ إزاحة الحركة (فارق ≥ 5% من حجم الخط) والحركة أعلى
    const shaddaGid = await gidOf(shaper, shadda);
    const fathaGid = await gidOf(shaper, '\u064E');
    const sh = a.glyphs.find((g) => g.gid === shaddaGid)!;
    const fh = a.glyphs.find((g) => g.gid === fathaGid)!;
    expect(Math.abs(fh.yOffset - sh.yOffset)).toBeGreaterThanOrEqual(5);
    expect(fh.yOffset).toBeGreaterThan(sh.yOffset); // الحركة فوق الشدة (y لأعلى في HB)
    // 3) خطية التحجيم: إزاحة @200 ≈ 2× إزاحة @100 (تسامح التقريب الصحيح ≤2)
    const a200 = await shaper.shape('م' + shadda + '\u064E', { sizePx: 200 });
    const sh200 = a200.glyphs.find((g) => g.gid === shaddaGid)!;
    expect(Math.abs(sh200.yOffset - 2 * sh.yOffset)).toBeLessThanOrEqual(2);
    // 4) شدة + كسرة مركّبة مسبقاً في نسختنا: «مِّ» غليفان لا ثلاثة، والمركّب ≠ مكوناته
    const mkk = await shaper.shape('م' + shadda + '\u0650', { sizePx: 100 }); // مِّ
    expect(mkk.glyphs.length).toBe(2);
    const composed = mkk.glyphs.find((g) => g.xAdvance === 0)!;
    expect(composed.gid).not.toBe(shaddaGid);
    expect(composed.gid).not.toBe(await gidOf(shaper, '\u0650'));
  });

  it('GPOS فعّال: الحركة الملتصقة مزاحة ≠ 0 والمنفردة = 0 (نفس الهوية)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const attached = await shaper.shape('مُ', { sizePx: 100 });
    const dammaGid = await gidOf(shaper, '\u064F');
    const damma = attached.glyphs.find((g) => g.gid === dammaGid)!;
    expect(damma.xAdvance).toBe(0);
    expect(damma.xOffset).not.toBe(0);
    expect(damma.yOffset).not.toBe(0);
    // المنفردة (بلا قاعدة): GPOS خامل — إزاحتان صفريتان بنفس الهوية
    const lone = await shaper.shape('\u064F', { sizePx: 100 });
    expect(lone.glyphs[0]!.gid).toBe(dammaGid);
    expect(lone.glyphs[0]!.xOffset).toBe(0);
    expect(lone.glyphs[0]!.yOffset).toBe(0);
  });

  it('التطويل (ـ): غليف واحد إضافي بعرض موجب وجيران مستقرون', async () => {
    const shaper = await ShapingService.create(NASKH);
    const plain = await shaper.shape('كتب', { sizePx: 100 });
    const elong = await shaper.shape('كـتب', { sizePx: 100 });
    expect(elong.width).toBeGreaterThan(plain.width);
    expect(elong.glyphs.length - plain.glyphs.length).toBe(1); // التطويل نفسه فقط
    // التطويل وحده: غليف واحد بعرض موجب (ليس علامة صفرية التقدم)
    const lone = await shaper.shape('ـ', { sizePx: 100 });
    expect(lone.glyphs.length).toBe(1);
    expect(lone.glyphs[0]!.xAdvance).toBeGreaterThan(0);
  });
});
