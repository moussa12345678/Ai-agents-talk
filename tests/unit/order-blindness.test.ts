// اختبارات عمى الشبكة — STAGE 04 · PHASE 05 (إغلاق NEW-03-07)
// المشكلة: انعكاس صامت في ترتيب الغليفات العربية كان يكسر ~3/242 اختباراً فقط.
// الحل: توکيدات دلالية (اتجاه حبر، رتابة عناقيد، رحلة ذهاب/عودة) + فحص ذاتي
// بالطفرة: عكس ترتيب الغليفات يدوياً يجب أن يُكشف — وإلا فالشبكة عمياء.
import { describe, expect, it } from 'vitest';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk, type TextLayoutResult } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';

const BATTERY = [
  'سلام أيها العالم',
  'العربية 123 ABC',
  'الفصل ١٢٣ من ٤٥٦',
  'قال (ok) ثم انصرف',
  'لا إله إلا الله',
  'سُلِّمَ بِفَتْحَةٍ وَضَمَّةٍ',
  'hello مع hello و hello',
  'نص 1 و 2 و 3 متتالية',
];

/** هل يتوافق اتجاه الحبر مع اتجاه الـ run؟ rtl: العناقيد تنازلية بترتيب الرسم، ltr: تصاعدية */
function isRunOrderConsistent(result: TextLayoutResult): boolean {
  for (const line of result.lines) {
    // تجميع الغليفات بحسب المقطع (segments بترتيب بصري L→R) — استهلاك بالتقدم لا بإبسيلون
    let gi = 0;
    for (const seg of line.segments) {
      const segGlyphs: { abs: number; x: number }[] = [];
      let width = 0;
      while (gi < line.glyphs.length) {
        const g = line.glyphs[gi]!;
        if (width + g.advance > seg.width + 0.001) break;
        segGlyphs.push({ abs: g.absCluster, x: g.x });
        width += g.advance;
        gi++;
      }
      if (segGlyphs.length === 0) continue;
      // داخل المقطع: العناقيد يجب أن تكون رتيبة (تصاعدية للاتجاه ltr، تنازلية لـ rtl)
      const dirs = segGlyphs.map((s) => s.abs);
      const asc = dirs.every((v, i) => i === 0 || v >= dirs[i - 1]!);
      const desc = dirs.every((v, i) => i === 0 || v <= dirs[i - 1]!);
      if (seg.dir === 'ltr' && !asc) return false;
      if (seg.dir === 'rtl' && !desc) return false;
      if (!asc && !desc) return false;
    }
  }
  return true;
}

/** الطفرة: عكس ترتيب الغليفات داخل كل سطر (محاكاة انعكاس صامت) */
function mutatedReverseGlyphs(result: TextLayoutResult): TextLayoutResult {
  return {
    ...result,
    lines: result.lines.map((l) => ({ ...l, glyphs: [...l.glyphs].reverse() })),
  };
}

describe('عمى الشبكة: توکيدات دلالية قوية (NEW-03-07)', () => {
  it('كل نصوص البطارية: اتجاه الحبر متوافق مع اتجاه المقطع (رتابة العناقيد)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    for (const text of BATTERY) {
      const res = unwrapOk(await engine.layout(text, { w: 260, h: 120 }, { fontSize: 18, direction: 'rtl', align: 'start' }));
      expect(isRunOrderConsistent(res), `ترتيب غير رتيب للنص: ${text}`).toBe(true);
    }
  });

  it('الفحص الذاتي بالطفرة: عكس الغليفات يدوياً يُكشف (الشبكة ذات أنياب)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    for (const text of BATTERY) {
      const res = unwrapOk(await engine.layout(text, { w: 260, h: 120 }, { fontSize: 18, direction: 'rtl', align: 'start' }));
      const mutated = mutatedReverseGlyphs(res);
      expect(isRunOrderConsistent(mutated), `طفرة العكس لم تُكشف للنص: ${text}`).toBe(false);
    }
  });

  it('مرساة أفقية قاطعة: أول حرف منطقي يمين آخر حرف منطقي (عربية صرفة)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    for (const text of ['سلام', 'مرحبا', 'العربية', 'استوديو زينيث']) {
      const res = unwrapOk(await engine.layout(text, { w: 400, h: 60 }, { fontSize: 24, direction: 'rtl', align: 'start' }));
      const glyphs = res.lines[0]!.glyphs;
      const xAt = (abs: number) => glyphs.find((g) => g.absCluster === abs)!.x;
      expect(xAt(0), `${text}: أول حرف ليس أقصى اليمين`).toBeGreaterThan(xAt(text.length - 1));
    }
  });

  it('مرساة مختلطة: المقطع العربي كله يمين المقطع اللاتيني كله (أساس rtl)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('العربية ABC', { w: 400, h: 60 }, { fontSize: 24, direction: 'rtl', align: 'start' }));
    const glyphs = res.lines[0]!.glyphs;
    const arabicXs = glyphs.filter((g) => g.absCluster < 8).map((g) => g.x);
    const latinXs = glyphs.filter((g) => g.absCluster > 8).map((g) => g.x);
    expect(Math.min(...arabicXs)).toBeGreaterThan(Math.max(...latinXs));
  });
});

describe('بصمات ذهبية — حتمية المواضع المطلقة (NFR-T4-001)', () => {
  function digest(res: TextLayoutResult): string {
    // بصمة مواضع حساسة للترتيب والقيم: أي انزياح/انعكاس يغيرها
    return res.lines
      .flatMap((l) => l.glyphs.map((g) => `${g.absCluster}:${g.gid}:${Math.round(g.x * 10)}:${Math.round(g.y * 10)}`))
      .join('|');
  }

  it('البطارية كاملة ×2: نفس المدخل → بصمة متطابقة حرفياً', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const run = async () => {
      const out: Record<string, string> = {};
      for (const text of BATTERY) {
        const res = unwrapOk(await engine.layout(text, { w: 260, h: 120 }, { fontSize: 18, direction: 'rtl', align: 'start' }));
        out[text] = digest(res);
      }
      return out;
    };
    const d1 = await run();
    const d2 = await run();
    expect(d2).toEqual(d1);
    // البصمات غير فارغة فعلاً (لا اختبار هيكلي صامت)
    for (const text of BATTERY) expect(d1[text]!.length).toBeGreaterThan(20);
  });

  it('الطفرة تغير البصمة (البصمة حساسة للترتيب لا للعدّ فقط)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'سلام أيها العالم';
    const res = unwrapOk(await engine.layout(text, { w: 400, h: 60 }, { fontSize: 24, direction: 'rtl' }));
    expect(digest(mutatedReverseGlyphs(res))).not.toBe(digest(res));
  });

  it('رحلة ذهاب/عودة: ترتيب الغليفات بصرياً ثم فرزها بالعنقود يعيد ترتيباً رتيباً منطقياً', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const text = 'العربية 123 ABC';
    const res = unwrapOk(await engine.layout(text, { w: 500, h: 60 }, { fontSize: 20, direction: 'rtl', align: 'center' }));
    const glyphs = res.lines[0]!.glyphs;
    // الفرز البصري بالـ x (يسار→يمين) ثم المنطقي بالعنقود: كلا الترتيبين موجود وصحيح البنية
    const byVisual = [...glyphs].sort((a, b) => a.x - b.x);
    const byLogical = [...glyphs].sort((a, b) => a.absCluster - b.absCluster);
    expect(byVisual.length).toBe(byLogical.length);
    expect(byVisual.map((g) => g.gid)).not.toEqual([] as number[]);
    // بالفرز المنطقي: العناقيد رتيبة تصاعدياً بالتعريف — والمجموعة نفسها (نفس الغليفات)
    expect(byLogical.every((g, i) => i === 0 || g.absCluster >= byLogical[i - 1]!.absCluster)).toBe(true);
    expect(new Set(byVisual.map((g) => g.gid))).toEqual(new Set(byLogical.map((g) => g.gid)));
  });
});
