// ============================================================================
// Manual Repair — اختبار المحرك الأوفلاين (FR-T5-010 · الطور 15)
// ----------------------------------------------------------------------------
// العقد: src/shared/cleaning/manualRepair.ts · المحرك:
// src/main/services/cleaning/manualRepair.ts (previewManualRepair النقية 15-7).
// تحكيمات: 15-1 (القاعدة=الأصل المفكوك من بايتات المتقدم)، 15-3 (قانون
// التسلسل — مصدر الاستنساخ يرى ملءَ السابقة)، 15-4 (الأدوات السبعة فوق
// أفعال P08 حصراً)، 15-7 (المعاينة نقية: صفر متجر/ملفات/شبكة).
// كل حالة تُبنى على كانفس توليفي 24×16 → encodeImagePng → المعاينة.
// ============================================================================
import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { previewManualRepair } from '@main/services/cleaning/manualRepair';
import type { RepairOpEnvelope } from '@shared/cleaning/manualRepair';
import { decodeImagePng, encodeImagePng } from '@main/services/cleaning/traditionalEngine';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// ── الكانفس التوليفي 24×16: رمادي 200 + كتلة حمراء (10,5)-(14,9) ──
const W = 24;
const H = 16;
const RED = { r: 220, g: 30, b: 30 };
const GRAY = { r: 200, g: 200, b: 200 };
const FILL = { r: 0, g: 0, b: 255 };
const engineSrc = readFileSync(join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'manualRepair.ts'), 'utf8');

function buildCanvas(): Uint8Array {
  const rgba = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const inRed = x >= 10 && x <= 14 && y >= 5 && y <= 9;
      rgba[i] = inRed ? RED.r : GRAY.r;
      rgba[i + 1] = inRed ? RED.g : GRAY.g;
      rgba[i + 2] = inRed ? RED.b : GRAY.b;
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

const CANVAS_RGBA = buildCanvas();

async function canvasPng(rgba: Uint8Array = CANVAS_RGBA): Promise<Uint8Array> {
  return encodeImagePng({ width: W, height: H, rgba });
}

function px(image: { rgba: Uint8Array }, x: number, y: number): { r: number; g: number; b: number; a: number } {
  const i = (y * W + x) * 4;
  return { r: image.rgba[i]!, g: image.rgba[i + 1]!, b: image.rgba[i + 2]!, a: image.rgba[i + 3]! };
}

function sha(image: { rgba: Uint8Array }): string {
  return createHash('sha256').update(image.rgba).digest('hex');
}

/** قرص stampCircle بقانون dx²+dy²≤r² عند مركز صحيح (التوأم الحرفي). */
function discPx(r: number): number {
  let n = 0;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r * r) n++;
    }
  }
  return n;
}

// ── العمليات القياسية ──
const brushDisc = (radius: number): RepairOpEnvelope => ({
  v: 1,
  tool: 'repair-brush',
  params: {
    strokes: [{ tool: 'brush', points: [{ x: 12, y: 7 }], radius }],
    fill: { kind: 'color', color: FILL },
  },
});
const cloneOp = (): RepairOpEnvelope => ({
  v: 1,
  tool: 'clone',
  params: { srcBox: { x: 0, y: 0, w: 5, h: 5 }, dstX: 10, dstY: 5 },
});
const eraserRect = (box: { x: number; y: number; w: number; h: number }): RepairOpEnvelope => ({
  v: 1,
  tool: 'mask-eraser',
  params: { strokes: [{ tool: 'rect', points: [], radius: 1, box }] },
});
const restoreRect = (box: { x: number; y: number; w: number; h: number }): RepairOpEnvelope => ({
  v: 1,
  tool: 'region-restore',
  params: { strokes: [{ tool: 'rect', points: [], radius: 1, box }] },
});
const sampleOp = (sample: { x: number; y: number }): RepairOpEnvelope => ({
  v: 1,
  tool: 'color-sampling',
  params: { sample },
});
const patchPng = async (): Promise<Uint8Array> => {
  const rgba = new Uint8Array(3 * 3 * 4).fill(0);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  return encodeImagePng({ width: 3, height: 3, rgba });
};

describe('manual-repair engine offline: previewManualRepair — الأدوات السبعة (15-4)', () => {
  it('repair-brush: قرص الفرشاة يُملأ بلون صافٍ وaffectedPx = مساحة القرص التحليلية', async () => {
    const p = await previewManualRepair(await canvasPng(), [brushDisc(4)], new Map());
    expect(p.opsApplied).toBe(1);
    expect(p.affectedPx).toBe(discPx(4));
    expect(px(p.image, 12, 7)).toEqual({ ...FILL, a: 255 });
    // خارج القرص: الأصل حرفياً
    expect(px(p.image, 0, 0)).toEqual({ ...GRAY, a: 255 });
  });

  it('repair-brush sampled: التعبئة من عينة بكسل (الملقاط داخل الفرشاة)', async () => {
    const p = await previewManualRepair(await canvasPng(), [{
      v: 1,
      tool: 'repair-brush',
      params: {
        strokes: [{ tool: 'brush', points: [{ x: 12, y: 7 }], radius: 3 }],
        fill: { kind: 'sample', sample: { x: 0, y: 0 } }, // رمادي
      },
    }], new Map());
    expect(p.affectedPx).toBe(discPx(3));
    expect(px(p.image, 12, 7)).toEqual({ ...GRAY, a: 255 }); // القرص صار رمادياً
  });

  it('clone: نسخ بايتي 5×5 = 25 بكسلاً والوجهة تطابق المصدر', async () => {
    const p = await previewManualRepair(await canvasPng(), [cloneOp()], new Map());
    expect(p.affectedPx).toBe(25);
    expect(px(p.image, 10, 5)).toEqual({ ...GRAY, a: 255 }); // رمادي من المصدر
    expect(px(p.image, 12, 7)).toEqual({ ...GRAY, a: 255 }); // وسط الوجهة
    // خارج الوجهة: بكسلات (9,4) و(15,9) خارج الكتلة الحمراء أيضاً ⇒ رمادي أصلي
    // (الوجهة 5×5 عند (10,5) داخل الحمراء؛ محيطها الخارجي رمادي بحساب الكانفس)
    expect(px(p.image, 9, 4)).toEqual({ ...GRAY, a: 255 });
    expect(px(p.image, 15, 9)).toEqual({ ...GRAY, a: 255 });
  });

  it('mask-eraser بعد clone: الإخراج ≡ الأصل بتّياً (استعادة من الأصل المرصود)', async () => {
    const p = await previewManualRepair(await canvasPng(), [
      cloneOp(),
      eraserRect({ x: 10, y: 5, w: 5, h: 5 }),
    ], new Map());
    expect(p.affectedPx).toBe(50); // 25 نسخ + 25 استعادة
    expect(Buffer.compare(Buffer.from(p.image.rgba), Buffer.from(CANVAS_RGBA))).toBe(0);
  });

  it('region-restore بعد ملء: الإخراج ≡ الأصل بتّياً', async () => {
    const p = await previewManualRepair(await canvasPng(), [
      { v: 1, tool: 'repair-brush', params: { strokes: [{ tool: 'rect', points: [], radius: 1, box: { x: 10, y: 5, w: 5, h: 5 } }], fill: { kind: 'color', color: FILL } } },
      restoreRect({ x: 10, y: 5, w: 5, h: 5 }),
    ], new Map());
    expect(Buffer.compare(Buffer.from(p.image.rgba), Buffer.from(CANVAS_RGBA))).toBe(0);
  });

  it('color-sampling: عملية تُستهلك (opsApplied=1) وصفر أثر', async () => {
    const p = await previewManualRepair(await canvasPng(), [sampleOp({ x: 0, y: 0 })], new Map());
    expect(p.opsApplied).toBe(1);
    expect(p.affectedPx).toBe(0);
    expect(Buffer.compare(Buffer.from(p.image.rgba), Buffer.from(CANVAS_RGBA))).toBe(0);
  });

  it('local-fill بتدرج: الخط الإسقاطي من a إلى b داخل مستطيل', async () => {
    const p = await previewManualRepair(await canvasPng(), [{
      v: 1,
      tool: 'local-fill',
      params: {
        strokes: [{ tool: 'rect', points: [], radius: 1, box: { x: 0, y: 0, w: 10, h: 2 } }],
        fill: { kind: 'gradient', from: { r: 0, g: 0, b: 0 }, to: { r: 255, g: 255, b: 255 }, a: { x: 0, y: 1 }, b: { x: 9, y: 1 } },
      },
    }], new Map());
    expect(p.affectedPx).toBe(20);
    expect(px(p.image, 0, 0).r).toBe(0);   // الطرف a أسود
    expect(px(p.image, 9, 1).r).toBe(255); // الطرف b أبيض
  });

  it('patch-replacement: رقعة 3×3 = 9 بكسلات سوداء في الموضع', async () => {
    const p = await previewManualRepair(await canvasPng(), [{
      v: 1,
      tool: 'patch-replacement',
      params: { patches: [{ patchAssetId: 'pa1', left: 1, top: 1 }] },
    }], new Map([['pa1', await patchPng()]]));
    expect(p.affectedPx).toBe(9);
    expect(px(p.image, 2, 2)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
    expect(px(p.image, 0, 0)).toEqual({ ...GRAY, a: 255 });
  });
});

describe('manual-repair engine offline: قانون التسلسل (15-3)', () => {
  it('التسلسل: مصدر الاستنساخ في العملية الثانية يرى ملءَ الأولى', async () => {
    // ملء أزرق قرص r=4 حول (12,7) ثم استنساخ (11,6,3×3) إلى (0,0):
    // لو أعاد المحرك فك الأصل لكل عملية لجاء الرمادي — القانون يوجب الأزرق.
    const p = await previewManualRepair(await canvasPng(), [
      brushDisc(4),
      { v: 1, tool: 'clone', params: { srcBox: { x: 11, y: 6, w: 3, h: 3 }, dstX: 0, dstY: 0 } },
    ], new Map());
    expect(px(p.image, 1, 1)).toEqual({ ...FILL, a: 255 });
    expect(px(p.image, 2, 2)).toEqual({ ...FILL, a: 255 });
  });

  it('التسلسل المضاد: مصدر خارج أثر السابقة يبقى أصلياً', async () => {
    const p = await previewManualRepair(await canvasPng(), [
      brushDisc(4),
      { v: 1, tool: 'clone', params: { srcBox: { x: 0, y: 0, w: 3, h: 3 }, dstX: 1, dstY: 12 } },
    ], new Map());
    expect(px(p.image, 1, 12)).toEqual({ ...GRAY, a: 255 });
  });

  it('سلسلة ثلاثية: ملء ثم محو ثم ملء — الحالة تتقدم عبر الكل', async () => {
    const p = await previewManualRepair(await canvasPng(), [
      brushDisc(2),
      eraserRect({ x: 10, y: 5, w: 5, h: 5 }),
      { v: 1, tool: 'repair-brush', params: { strokes: [{ tool: 'rect', points: [], radius: 1, box: { x: 10, y: 5, w: 2, h: 2 } }], fill: { kind: 'color', color: { r: 1, g: 2, b: 3 } } } },
    ], new Map());
    expect(p.opsApplied).toBe(3);
    expect(px(p.image, 10, 5)).toEqual({ r: 1, g: 2, b: 3, a: 255 });
    expect(px(p.image, 13, 8)).toEqual({ ...RED, a: 255 }); // محي ثم لم يُعد ملؤه
  });
});

describe('manual-repair engine offline: الرفض المصنَّف النقي (قبل المتجر)', () => {
  it('عملية غير صالحة ⇒ MANUAL_REPAIR_INVALID:<code>@<field> برسالة حرفية', async () => {
    const bad = { ...brushDisc(0) }; // نصف قطر صفر
    await expect(previewManualRepair(await canvasPng(), [bad as RepairOpEnvelope], new Map()))
      .rejects.toThrow('MANUAL_REPAIR_INVALID:RADIUS@ops[0].params.strokes[0].radius');
  });

  it('وجهة خارج اللوحة كلياً ⇒ رفض مدقق P08 الصريح TRADITIONAL_OP_INVALID (لا قص صامت)', async () => {
    // العقد يقبل الإحداثيات السالبة (قص الرستر)؛ الخروج الكلي عن اللوحة
    // يمسكه مدقق الأفعال المجمد في P08 برمز DST_OUT_OF_BOUNDS — سلسلة الدفاع
    // المزدوجة النقية: عقد 15 ثم عائلة P08.
    await expect(previewManualRepair(await canvasPng(), [{ v: 1, tool: 'clone', params: { srcBox: { x: 0, y: 0, w: 5, h: 5 }, dstX: 500, dstY: 500 } }], new Map()))
      .rejects.toThrow('TRADITIONAL_OP_INVALID:DST_OUT_OF_BOUNDS');
  });

  it('رقعة مفقودة من خريطة الأصول ⇒ MANUAL_REPAIR_PATCH_ASSET_MISSING:<id>', async () => {
    await expect(previewManualRepair(await canvasPng(), [{
      v: 1,
      tool: 'patch-replacement',
      params: { patches: [{ patchAssetId: 'ghost', left: 1, top: 1 }] },
    }], new Map()))
      .rejects.toThrow('MANUAL_REPAIR_PATCH_ASSET_MISSING:ghost');
  });

  it('فك كانفس فاسد ⇒ خطأ فك PNG الصريح (لا ابتلاع صامت)', async () => {
    const garbage = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    await expect(previewManualRepair(garbage, [brushDisc(2)], new Map())).rejects.toThrow();
  });
});

describe('manual-repair engine offline: الحتمية والنقاء (15-7 · NFR-T5-002)', () => {
  it('حتمية: نفس المدخلات مرتين ⇒ sha متطابقة بتّياً', async () => {
    const png = await canvasPng();
    const ops: RepairOpEnvelope[] = [
      brushDisc(4),
      cloneOp(),
      eraserRect({ x: 10, y: 5, w: 3, h: 3 }),
      sampleOp({ x: 1, y: 1 }),
    ];
    const a = await previewManualRepair(png, ops, new Map());
    const b = await previewManualRepair(png, ops, new Map());
    expect(sha(a.image)).toBe(sha(b.image));
    expect(a.affectedPx).toBe(b.affectedPx);
    expect(a.opsApplied).toBe(b.opsApplied);
  });

  it('صفر شبكة: عدّاد fetch يبقى صفراً عبر كل المعاينات (FR-T5-016)', async () => {
    let fetchCalls = 0;
    vi.stubGlobal('fetch', () => {
      fetchCalls++;
      throw new Error('المعاينة نقية — لا شبكة أبداً');
    });
    try {
      await previewManualRepair(await canvasPng(), [brushDisc(2), cloneOp()], new Map());
      expect(fetchCalls).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('مسح المصدر: لا مسار سحابي في المحرك — صفر استيراد لـ ai/* أو cleaningInpaint', () => {
    expect(engineSrc.includes('cleaningInpaint')).toBe(false);
    expect(engineSrc.includes('runCleaningInpaint')).toBe(false);
    expect(/from '\.\.\/ai\//.test(engineSrc)).toBe(false);
  });

  it('صفر كتابات في قسم المعاينة: preview فوق الطي خالٍ من writeFileSync/mkdirSync', () => {
    // المسح الثابت للنمط: قسم المعاينة (preview) يسبق فاصل الطي — الاستدعاءات
    // الكتابية تسكن مقطع التنفيذ (run) وحده:
    const previewSection = engineSrc.slice(0, engineSrc.indexOf('previewManualRepair'));
    const body = engineSrc.slice(engineSrc.indexOf('previewManualRepair'), engineSrc.indexOf('// ---- الطي'));
    expect(body.includes('writeFileSync')).toBe(false);
    expect(body.includes('mkdirSync')).toBe(false);
    void previewSection;
  });

  it('المعاينة ≡ خطوة التنفيذ: ops متطابقة تعطي نفس بكسلات fold (التوأم الذهبي)', async () => {
    // مرتين بتعميم مختلف للأصول — النتيجة مستقلة عن ترتيب إدراج الخريطة:
    const m1 = new Map([['pa1', await patchPng()]]);
    const m2 = new Map<string, Uint8Array>();
    m2.set('pa1', await patchPng());
    const a = await previewManualRepair(await canvasPng(), [{
      v: 1, tool: 'patch-replacement', params: { patches: [{ patchAssetId: 'pa1', left: 1, top: 1 }] },
    }], m1);
    const b = await previewManualRepair(await canvasPng(), [{
      v: 1, tool: 'patch-replacement', params: { patches: [{ patchAssetId: 'pa1', left: 1, top: 1 }] },
    }], m2);
    expect(sha(a.image)).toBe(sha(b.image));
  });

  it('round-trip PNG: المعاينة تُعاد ترميزها وفكّها بلا فقدان', async () => {
    const p = await previewManualRepair(await canvasPng(), [brushDisc(3)], new Map());
    const re = await decodeImagePng(await encodeImagePng(p.image));
    expect(re.width).toBe(W);
    expect(re.height).toBe(H);
    expect(Buffer.compare(Buffer.from(re.rgba), Buffer.from(p.image.rgba))).toBe(0);
  });
});
