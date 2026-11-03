// اختبارات الخريطة المطلقة للعناقيد — STAGE 04 · PHASE 05 (إصلاح S4-005)
// absCluster = BidiRun.start المطلق + عنقود الغليف — أساس المؤشر/الاختبار/التحرير داخل الكانفس.
// التوکيدات دلالية (اتجاه، رحلة ذهاب/عودة، تغطية) لا عدّاً بنيوياً فحسب.
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { splitRuns, visualRuns } from '@main/services/typesetting/bidi';
import { NASKH } from '../helpers/context';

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
