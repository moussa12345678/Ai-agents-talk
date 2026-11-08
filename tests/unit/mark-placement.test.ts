// إثبات مواضع الحركات بالحبر الفعلي — STAGE 04 · PHASE 08 (معيار القبول #5)
//
// الشواهد الرقمية (صفرية التقدم/ال عناقيد/إزاحات GPOS) في shaping.test.ts تثبت
// «الأرقام»؛ هذا الملف يثبت «الحبر»: تنقيط الكلمة عبر المحرك الكامل (layout +
// layoutToSvg + sharp) ثم قناع الفرق مع القاعدة المجردة — شريط حبر الحركة
// يُقاس نسبة إلى خط الأساس (لا إلى شريط القاعدة: ذيل السين ينزل أعمق من
// الكسرتين فيبتلع الشريط — تحقق عملي بالمسبار). الفحص الذاتي بالطفرة يعيد
// إنتاج علة S4-002 (y: baselineY بلا −yOffset — ما قبل PHASE 05) ويثبت أن
// فحص البكسل يكشفها (قاعدة A07-7: أنياب مثبتة لكل صنف توكيد جديد).
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk, type TextLayoutResult } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';

const W = 320, H = 220, X0 = 10, Y0 = 10;

async function renderWord(word: string): Promise<{ png: Buffer; result: TextLayoutResult; baselineImgY: number }> {
  const shaper = await ShapingService.create(NASKH);
  const engine = new TextLayoutEngine(shaper, NASKH);
  const res = unwrapOk(await engine.layout(word, { w: 300, h: 200 }, {
    fontSize: 100, minFontSize: 20, lineHeight: 1.6, align: 'center', direction: 'rtl', autofit: false,
  }));
  const inner = await layoutToSvg(shaper, res, { x0: X0, y0: Y0, color: '#000000' });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#ffffff"/>${inner.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
  return { png: await sharp(Buffer.from(svg)).png().toBuffer(), result: res, baselineImgY: Y0 + res.lines[0]!.baselineY };
}

/** قناع الفرق بين صورتين (صفوف الصور التي يختلف فيها الحبر) */
async function diffMask(a: Buffer, b: Buffer): Promise<{ top: number; bottom: number; count: number }> {
  const A = await sharp(a).greyscale().raw().toBuffer({ resolveWithObject: true });
  const B = await sharp(b).greyscale().raw().toBuffer({ resolveWithObject: true });
  let top = -1, bottom = -1, count = 0;
  for (let i = 0; i < A.data.length; i++) {
    if (Math.abs(A.data[i]! - B.data[i]!) > 40) {
      count++;
      const y = Math.floor(i / A.info.width);
      if (top === -1) top = y;
      bottom = y;
    }
  }
  return { top, bottom, count };
}

/** شريط الحبر الكلي لصورة (أول وآخر صف داكن) */
async function inkBand(png: Buffer): Promise<{ top: number; bottom: number }> {
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  let top = -1, bottom = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[y * info.width + x]! < 128) { if (top === -1) top = y; bottom = y; break; }
    }
  }
  return { top, bottom };
}

describe('mark placement — pixel proof (S4-002 sign convention)', () => {
  it('الضمة فوق خط الأساس: حبر الفرق «مُ»−«م» كله أعلى من خط الأساس', async () => {
    const bare = await renderWord('م');
    const marked = await renderWord('مُ');
    const d = await diffMask(bare.png, marked.png);
    expect(d.count).toBeGreaterThan(100); // حبر حقيقي مختلف، ليس ضجيجاً
    expect(d.top).toBeGreaterThan(0);
    // الشريط كله فوق خط الأساس (إحداثيات الصورة: y أصغر = أعلى)
    expect(d.bottom).toBeLessThan(marked.baselineImgY - 20);
  });

  it('الكسرتان تحت خط الأساس: حبر الفرق «سٍ»−«س» كله أسفل من خط الأساس', async () => {
    const bare = await renderWord('س');
    const marked = await renderWord('سٍ');
    const d = await diffMask(bare.png, marked.png);
    expect(d.count).toBeGreaterThan(100);
    // الشريط كله تحت خط الأساس — ذيل السين أعمق لكن قناع الفرق يعزل حبر الحركة
    expect(d.top).toBeGreaterThan(marked.baselineImgY + 5);
    // ويتكرر عبر قواعد أخرى (لا اعتماد على شكل السين وحده)
    const t = await renderWord('ت');
    const tn = await renderWord('تٍ');
    const d2 = await diffMask(t.png, tn.png);
    expect(d2.top).toBeGreaterThan(tn.baselineImgY + 5);
  });

  it('فحص ذاتي بالطفرة: إسقاط yOffset (علة S4-002 ما قبل PHASE 05) يحرك الحبر فيُكشف', async () => {
    const shaper = await ShapingService.create(NASKH);
    const { png: correctPng, result } = await renderWord('مُ');
    const line = result.lines[0]!;
    // المحرك الصحيح يحترم yOffset فعلاً (علامة الضمة y ≠ خط الأساس)
    expect(line.glyphs.some((g) => Math.abs(g.y - line.baselineY) > 1)).toBe(true);
    // إعادة إنتاج العلة: نفس المسارات والمواضع x، لكن y = خط الأساس للجميع
    // (y: baselineY بلا −g.yOffset — الكود القديم حرفياً قبل إصلاح PHASE 05)
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const buggyPaths: string[] = [];
    for (const g of line.glyphs) {
      const d = await shaper.glyphPath(undefined, g.gid, line.fontSize);
      if (!d) continue;
      buggyPaths.push(`<path d="${esc(d)}" fill="#000000" transform="translate(${(X0 + g.x).toFixed(2)} ${(Y0 + line.baselineY).toFixed(2)}) scale(1 -1)"/>`);
    }
    const buggySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#ffffff"/>${buggyPaths.join('')}</svg>`;
    const buggyPng = await sharp(Buffer.from(buggySvg)).png().toBuffer();
    // فحص البكسل له أنياب: العلة تحرك الحبر بمسافة ملموسة (الضمة ترتفع ~yOffset كاملاً)
    const d = await diffMask(correctPng, buggyPng);
    expect(d.count).toBeGreaterThan(100);
    const correctBand = await inkBand(correctPng);
    const buggyBand = await inkBand(buggyPng);
    expect(Math.abs(buggyBand.top - correctBand.top)).toBeGreaterThanOrEqual(15);
    // والاتجاه موثق: إسقاط الإزاحة (السالبة) يرفع أصل الحركة نحو خط الأساس فيرتفع حبرها
    expect(buggyBand.top).toBeLessThan(correctBand.top);
  });
});
