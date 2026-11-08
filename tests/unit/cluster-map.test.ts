// اختبارات الخريطة المطلقة للعناقيد — STAGE 04 · PHASE 05 (إصلاح S4-005)
// absCluster = BidiRun.start المطلق + عنقود الغليف — أساس المؤشر/الاختبار/التحرير داخل الكانفس.
// التوکيدات دلالية (اتجاه، رحلة ذهاب/عودة، تغطية) لا عدّاً بنيوياً فحسب.
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { splitRuns, visualRuns } from '@main/services/typesetting/bidi';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import type { LineLayout } from '@shared/typesetting/model';
import { NASKH, FONTS_DIR } from '../helpers/context';

describe('BidiRun.start المطلق (وحدات UTF-16)', () => {
  it('بدون offset: القيم كالسابق (توافق خلفي — نسبي للسطر عند صفر)', () => {
    const runs = splitRuns('عربيabc');
    expect(runs[0]!.start).toBe(0);
    expect(runs[1]!.start).toBe(4); // ع ر ب ي = 4 محارف ثم abc
  });
  it('مع offset: البدايات مطلقة في النص الكامل', () => {
    const runs = splitRuns('عربيabc', 'rtl', 10);
    expect(runs[0]!.start).toBe(10);
    expect(runs[1]!.start).toBe(14);
    const v = visualRuns('عربيabc', 'rtl', 10);
    expect(v[0]!.start).toBe(14); // البصري الأول = اللاتيني
    expect(v[1]!.start).toBe(10);
  });
  it('الوحدات UTF-16 (لا نقاط ترميز): محرف فلكي قبل لاتيني — run اللاتيني يبدأ عند 2 لا 1', () => {
    // '😀' (وحدتا UTF-16) محايد بادئ مع أساس rtl → يذهب لـ run الأساس، وabc يبدأ عند 2
    const runs = splitRuns('😀abc', 'rtl');
    expect(runs.length).toBe(2);
    expect(runs[0]!.text).toBe('😀');
    expect(runs[0]!.dir).toBe('rtl');
    expect(runs[1]!.start).toBe(2); // وحدات UTF-16 — لو كانت نقاط ترميز لكانت 1
  });
});

describe('absCluster في التخطيط — النص المختلط «العربية 123 ABC»', () => {
  it('كل غليف يحمل فهرساً مطلقاً صالحاً داخل النص المنطقي', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'العربية 123 ABC';
    const res = unwrapOk(await engine.layout(text, { w: 500, h: 80 }, { fontSize: 20, align: 'center', direction: 'rtl', autofit: false }));
    const all = res.lines.flatMap((l) => l.glyphs);
    expect(all.length).toBeGreaterThan(5);
    for (const g of all) {
      expect(g.absCluster).toBeGreaterThanOrEqual(0);
      expect(g.absCluster).toBeLessThan(text.length);
      expect(Number.isInteger(g.absCluster)).toBe(true);
    }
  });
  it('أول حرف منطقي (ا) يمين آخر حرف منطقي (ة) — ترتيب بصري عربي صحيح', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'العربية';
    const res = unwrapOk(await engine.layout(text, { w: 300, h: 60 }, { fontSize: 24, direction: 'rtl', align: 'start', autofit: false }));
    const glyphs = res.lines[0]!.glyphs;
    const xAt = (abs: number) => glyphs.find((g) => g.absCluster === abs)!.x;
    expect(xAt(0)).toBeGreaterThan(xAt(6)); // ا يمين ة — لا انعكاس صامت
  });
  it('داخل الـ run اللاتيني: A يسار B يسار C (الاتجاه LTR محفوظ)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('العربية 123 ABC', { w: 500, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'center', autofit: false }));
    const glyphs = res.lines[0]!.glyphs;
    const xAt = (abs: number) => glyphs.find((g) => g.absCluster === abs)!.x;
    expect(xAt(12)).toBeLessThan(xAt(13)); // A < B
    expect(xAt(13)).toBeLessThan(xAt(14)); // B < C
  });
  it('التغطية: كل حرف أساسي منطقي له غليف واحد على الأقل (لا فقدان صامت)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'العربية 123 ABC';
    const res = unwrapOk(await engine.layout(text, { w: 500, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'center', autofit: false }));
    const covered = new Set(res.lines.flatMap((l) => l.glyphs.map((g) => g.absCluster)));
    // كل المحارف غير الفراغية مغطاة
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      if (ch !== ' ') expect(covered.has(i)).toBe(true);
    }
  });
});

describe('تركيبات لغوية حساسة عبر الخريطة المطلقة', () => {
  it('لام-ألف (لا): تركيب النسخ من غليفين يغطيان الحرفين المنطقيين [0,1] (حقيقة نموذج الخط)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('لا', { w: 100, h: 40 }, { fontSize: 24, direction: 'rtl', autofit: false }));
    const glyphs = res.lines[0]!.glyphs;
    // مسبار فعلي: النسخ يركب اللام-ألف من غليفين بعنقودين [1,0] —
    // الغليف الأول (بصرياً يساراً) = جزء الألف (عنقود 1)، والثاني = اللام (عنقود 0)
    expect(glyphs.length).toBe(2);
    expect(glyphs.map((g) => g.absCluster).sort()).toEqual([0, 1]);
    const lam = glyphs.find((g) => g.absCluster === 0)!;
    const alefPart = glyphs.find((g) => g.absCluster === 1)!;
    expect(lam.x).toBeGreaterThan(alefPart.x); // اللام (أول منطقياً) يمين جزء الألف
  });
  it('الحركات (علامات Mn) تشارك عنقود قاعدتها — لا انفصال', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    // سُلِّمَ: شدة + ضمة + كسرتان على قواعدها
    const text = 'سُلِّمَ';
    const res = unwrapOk(await engine.layout(text, { w: 200, h: 60 }, { fontSize: 24, direction: 'rtl', autofit: false }));
    const glyphs = res.lines[0]!.glyphs;
    // القواعد أربع؛ العلامات تُدمج في عناقيد قواعدها (غليفات بقيمة تقدم صفرية غالباً)
    const baseClusters = new Set([0, 1, 2, 3, 4].filter((i) => !/[\u064B-\u0652]/.test(text[i]!)));
    const covered = new Set(glyphs.map((g) => g.absCluster));
    for (const b of baseClusters) expect(covered.has(b)).toBe(true);
    // العلامات لا تستقل بعناقيد غريبة خارج نص المنطق
    for (const g of glyphs) expect(g.absCluster).toBeLessThan(text.length);
  });
  it('الأرقام الهندية داخل جملة عربية: عناقيد متصاعدة داخل الـ run الرقمي واتجاه LTR', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'الفصل ١٢٣ هنا';
    const res = unwrapOk(await engine.layout(text, { w: 400, h: 60 }, { fontSize: 22, direction: 'rtl', align: 'start', autofit: false }));
    const glyphs = res.lines[0]!.glyphs;
    const xAt = (abs: number) => glyphs.find((g) => g.absCluster === abs)!.x;
    // ١٢٣ عند المنطقي 6..8 — الاتجاه LTR: ١ يسار ٢ يسار ٣
    expect(xAt(6)).toBeLessThan(xAt(7));
    expect(xAt(7)).toBeLessThan(xAt(8));
  });
});

describe('absCluster عبر الأسطر — line.text / logicalStart', () => {
  it('الأسطر مقتطعات أصلية بإزاحات مطلقة متصاعدة، والانضمام يعيد النص', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'مرحبا بالعالم من استوديو زينيث للمانغا العربية';
    const res = unwrapOk(await engine.layout(text, { w: 120, h: 400 }, { fontSize: 18, direction: 'rtl', align: 'start', autofit: false }));
    expect(res.lines.length).toBeGreaterThan(1);
    let prevStart = -1;
    for (const line of res.lines) {
      expect(line.logicalStart).toBeGreaterThan(prevStart);
      prevStart = line.logicalStart;
      // السطر مقتطع حرفي من المنطقي
      expect(text.substring(line.logicalStart, line.logicalStart + line.text.length)).toBe(line.text);
      // كل غليفات السطر عناقيدها ضمن مدى السطر
      for (const g of line.glyphs) {
        expect(g.absCluster).toBeGreaterThanOrEqual(line.logicalStart);
        expect(g.absCluster).toBeLessThan(line.logicalStart + line.text.length);
      }
    }
  });
  it('الأسطر الجديدة تفاصل فقرات: فقرة بسطرين = سطران بتخطيطين (بداية إغلاق S4-011)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('سطر أول\nسطر ثانٍ', { w: 400, h: 120 }, { fontSize: 18, direction: 'rtl', autofit: false }));
    expect(res.lines.length).toBe(2);
    expect(res.lines[0]!.text).toBe('سطر أول');
    expect(res.lines[1]!.text).toBe('سطر ثانٍ');
    expect(res.lines[1]!.logicalStart).toBe('سطر أول'.length + 1); // +1 لـ '\n'
    // لا سطر يحتوي '\n' (الانهيار القديم كان يدمجها فراغاً)
    for (const line of res.lines) expect(line.text).not.toContain('\n');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// P16-G01 (لوحة G · FR-T4-013): كناريات الانحدار الدائمة — ركيزة المؤشر (caret substrate).
// نمط كناريات P15 (it H03 في p23-textops وV04 في font-registry): دبابيس رقمية
// دائمة تحرس عقود خريطة العناقيد التي تقف عليها وحدات المرحلة 16 (caretModel/
// hitTest/selection — التبليط المتصاص I3 هو عقد clusterCellsOf فيهما جميعاً)
// من الانكسار الصامت. كل رقم أدناه مقيس من المحرك الحقيقي بنمط استدعاء هذا
// الملف نفسه (ShapingService.create → TextLayoutEngine → layout → unwrapOk).
// ═══════════════════════════════════════════════════════════════════════════
describe('P16 canaries — caret substrate', () => {
  const r2 = (n: number) => Math.round(n * 100) / 100;

  /** الدبوس المشترك (ج): التبليط المتصاص — عناقيد السطر المميزة (absCluster مرتبة
   *  تصاعدياً) تبلّط مداه المنطقي حصراً: أول قيمة = logicalStart (الثابت I3 عند
   *  clusterCellsOf) ومجموع أطوالها = طول السطر — لا فجوة ولا تداخل. */
  const pinTiling = (line: LineLayout): Array<[number, number]> => {
    const distinct = [...new Set(line.glyphs.map((g) => g.absCluster))].sort((a, b) => a - b);
    expect(distinct[0]).toBe(line.logicalStart);
    const lens: Array<[number, number]> = [];
    for (let i = 0; i < distinct.length; i++) {
      const next = i + 1 < distinct.length ? distinct[i + 1]! : line.logicalStart + line.text.length;
      lens.push([distinct[i]!, next - distinct[i]!]);
    }
    const sum = lens.reduce((acc, [, len]) => acc + len, 0);
    expect(sum).toBe(line.text.length);
    return lens;
  };

  it('(أ) دبوس بنية الخريطة: «أب\\n\\nج» — الفقرة الفارغة logicalStart=3 و«ج» عنقود مطلق 4', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('أب\n\nج', { w: 400, h: 120 }, { fontSize: 18, direction: 'rtl', align: 'start', autofit: false }));
    expect(res.lines.length).toBe(3);
    const l0 = res.lines[0]!;
    const l1 = res.lines[1]!;
    const l2 = res.lines[2]!;
    // الفقرة الأولى «أب»: بداية مطلقة 0 وعنقودا الحرفين 0/1
    expect(l0.logicalStart).toBe(0);
    expect(l0.text).toBe('أب');
    expect([...new Set(l0.glyphs.map((g) => g.absCluster))].sort((a, b) => a - b)).toEqual([0, 1]);
    // أ (العنقود 0) يمين ب (العنقود 1) — الترتيب البصري RTL
    const xOf = (c: number) => l0.glyphs.find((g) => g.absCluster === c)!.x;
    expect(xOf(0)).toBeGreaterThan(xOf(1));
    // الفقرة الفارغة بين الفاصلين: سطر بلا غليفات ولا مقاطع — منطقيته 3 (بعد «أب»+'\n')
    expect(l1.text).toBe('');
    expect(l1.logicalStart).toBe(3);
    expect(l1.glyphs).toHaveLength(0);
    expect(l1.segments).toHaveLength(0);
    // الفقرة الأخيرة «ج»: إزاحتها المطلقة 4 وعنقود غليفها 4 — لا 0 النسبي لسطرها
    expect(l2.logicalStart).toBe(4);
    expect(l2.text).toBe('ج');
    expect(new Set(l2.glyphs.map((g) => g.absCluster))).toEqual(new Set([4]));
    // كل غليف داخل مدى سطره المطلق — ولا فاصل فقرة داخل أي سطر
    for (const line of res.lines) {
      expect(line.text).not.toContain('\n');
      for (const g of line.glyphs) {
        expect(g.absCluster).toBeGreaterThanOrEqual(line.logicalStart);
        expect(g.absCluster).toBeLessThan(line.logicalStart + line.text.length);
      }
    }
  });

  it('(ب) دبوس رتابة داخل-run وانعكاز بين-runs على T1-21 «١٢٣٫٤٥ / 123.45» — البدايات المنطقية تنازلي بصرياً [9,6,0]', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = '١٢٣٫٤٥ / 123.45';
    const res = unwrapOk(await engine.layout(text, { w: 600, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false }));
    const L = res.lines[0]!;
    // الدبابيس الحرفية: المقاطع الثلاثة بترتيبها البصري L→R (نفس أرقام مسبار B01)
    expect(L.segments.map((s) => [s.text, s.dir, r2(s.x), r2(s.width)])).toEqual([
      ['123.45', 'ltr', 478, 59],
      [' / ', 'rtl', 537, 14],
      ['١٢٣٫٤٥', 'ltr', 551, 49],
    ]);
    // الانعكاز البصري: بدايات الـruns المنطقية بترتيبها البصري تنازلي صارم
    const vRuns = visualRuns(text, 'rtl', 0);
    const starts = vRuns.map((r) => r.start);
    expect(starts).toEqual([9, 6, 0]);
    // الرتابة داخل كل run: غليفاته بترتيب منطقي تصاعدي ⟹ x رتيب باتجاه الـrun
    for (const r of vRuns) {
      const end = r.start + r.text.length;
      const byLogical = L.glyphs
        .filter((g) => g.absCluster >= r.start && g.absCluster < end)
        .sort((a, b) => a.absCluster - b.absCluster);
      expect(byLogical).toHaveLength(r.text.length); // كل وحدة منطقية عنقود بغليف واحد هنا
      for (let i = 1; i < byLogical.length; i++) {
        if (r.dir === 'ltr') expect(byLogical[i]!.x).toBeGreaterThan(byLogical[i - 1]!.x);
        else expect(byLogical[i]!.x).toBeLessThan(byLogical[i - 1]!.x);
      }
    }
    // دبابيس x حرفية: طرفا الـrun اللاتيني والأنبوب الفاصل وrun الأرقام العربية
    const xAt = (c: number) => L.glyphs.find((g) => g.absCluster === c)!.x;
    expect(r2(xAt(9))).toBe(478);
    expect(r2(xAt(14))).toBe(526);
    expect(r2(xAt(8))).toBe(537);
    expect(r2(xAt(6))).toBe(547);
    expect(r2(xAt(0))).toBe(551);
    expect(r2(xAt(5))).toBe(591);
  });

  it('(ج-1) التبليط المتصاص — عربية متعددة الأسطر (w=120): 3 أسطر (19g/16c · 20g/13c · 20g/15c) كلٌّ مبلَّط كاملاً', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'مرحبا بالعالم من استوديو زينيث للمانغا العربية';
    const res = unwrapOk(await engine.layout(text, { w: 120, h: 400 }, { fontSize: 18, direction: 'rtl', align: 'start', autofit: false }));
    // فراغ الكسر مبتلع (+1 لكل لف): البدايات 0/17/31 — والتبليط يتسامح معه
    expect(res.lines.map((l) => l.logicalStart)).toEqual([0, 17, 31]);
    expect(res.lines.map((l) => [l.glyphs.length, new Set(l.glyphs.map((g) => g.absCluster)).size, l.text.length])).toEqual([
      [19, 16, 16],
      [20, 13, 13],
      [20, 15, 15],
    ]);
    for (const l of res.lines) pinTiling(l);
  });

  it('(ج-2) التبليط المتصاص — مختلطة T1-21: 15 غليفاً/15 عنقوداً = 15 وحدة (تماهٍ غليف↔عنقود)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('١٢٣٫٤٥ / 123.45', { w: 600, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false }));
    expect(res.lines).toHaveLength(1);
    const L = res.lines[0]!;
    expect(L.glyphs).toHaveLength(15);
    expect(new Set(L.glyphs.map((g) => g.absCluster)).size).toBe(15);
    expect(pinTiling(L).every(([, len]) => len === 1)).toBe(true); // تبليل 1:1 حرفياً
  });

  it('(ج-3) التبليط المتصاص — «العربية 123 ABC»: 18 غليفاً في 15 عنقوداً (غليفات زائدة تشارك عناقيد قواعدها)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('العربية 123 ABC', { w: 500, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'center', autofit: false }));
    expect(res.lines).toHaveLength(1);
    const L = res.lines[0]!;
    expect(L.glyphs).toHaveLength(18); // ليغاتور/نقاط: غليفات أكثر من الوحدات
    expect(new Set(L.glyphs.map((g) => g.absCluster)).size).toBe(15);
    pinTiling(L); // والمجموع يبقى = طول السطر بلا فجوات
  });

  it('(ج-4) التبليط المتصاص — CJK «مرحبا 日本語» بمحرك مسجَّل (fallback SC): 10 غليفات في 9 عناقيد بلا توفو', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH, FontRegistry.create(FONTS_DIR));
    const res = unwrapOk(await engine.layout('مرحبا 日本語', { w: 400, h: 80 }, { fontSize: 20, direction: 'rtl', align: 'start', autofit: false }));
    expect(res.tofu?.count ?? 0).toBe(0); // الإنقاذ عبر السلسلة الافتراضية (S13)
    expect(res.lines).toHaveLength(1);
    const L = res.lines[0]!;
    expect(L.glyphs).toHaveLength(10);
    expect(new Set(L.glyphs.map((g) => g.absCluster)).size).toBe(9);
    expect(L.segments.map((s) => s.text)).toEqual(['日本語', 'مرحبا ']); // اليابانية يسار العربية (rtl)
    pinTiling(L);
  });

  it('(ج-5) التبليط المتصاص — كاشيدا justify (fs=32·w=186): نص المقطع موسَّع 17≠14 والعناقيد 14=الطول المنطقي', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'كلمة كلمة كلمة كلمة';
    const res = unwrapOk(await engine.layout(text, { w: 186, h: 200 }, { fontSize: 32, minFontSize: 8, lineHeight: 1.5, align: 'justify', direction: 'rtl', autofit: false }));
    expect(res.lines.map((l) => l.text)).toEqual(['كلمة كلمة كلمة', 'كلمة']); // السطر الأخير بلا ضبط
    expect(res.fontWarnings?.some((w) => /^KASHIDA_JUSTIFIED_LINE:1$/.test(w))).toBe(true);
    const l0 = res.lines[0]!;
    const l1 = res.lines[1]!;
    // السطر المضبوط: نص مقطعه مُوسَّع بثلاث كاشيدات U+0640 (17 وحدة نصية)
    // مقابل 14 منطقية — جذر عيب الكاشيدا القديم (P12-C01/D05: «بسـم اللـه» أنتجت s=−4)
    expect(l0.text).toBe('كلمة كلمة كلمة');
    expect(l0.segments[0]!.text).toBe('كلمـة كلمـة كلمـة');
    expect(l0.segments[0]!.text).toHaveLength(17);
    expect(r2(l0.width)).toBe(186); // مضبوط للعرض كاملاً
    // ...والعناقيد المميزة تبقى 14 تغطي [0,14): الكاشيدات ممتصة بلا عناقيد جديدة
    expect(l0.glyphs).toHaveLength(20); // 14 أساس + 6 غليفات زائدة تشارك عناقيد قواعدها (3 كاشيدات + 3 تفكيك)
    expect(new Set(l0.glyphs.map((g) => g.absCluster)).size).toBe(14);
    pinTiling(l0);
    // السطر الأخير: بلا كاشيدا ولا عدّاد — 4 عناقيد = 4 وحدات
    expect(l1.logicalStart).toBe(15); // فراغ الكسر عند 14 مبتلع
    expect(new Set(l1.glyphs.map((g) => g.absCluster)).size).toBe(4);
    expect(l1.segments[0]!.text).toBe('كلمة'); // لا U+0640 في غير المضبوط
    pinTiling(l1);
  });
});
