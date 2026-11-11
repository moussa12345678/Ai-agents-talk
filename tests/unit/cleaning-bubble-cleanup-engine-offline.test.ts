// محرك تنظيف الفقاعات — القلب بلا اتصال — STAGE 05 · PHASE 11 (FR-T5-002 · صف 11).
//
// runBubbleCleanupCore + buildBubbleZoneMask (src/main/services/cleaning/bubbleCleanup.ts)
// تُختبَران هنا فوق مخازن RgbaImage/MaskBuffer اصطناعية حصراً — صفر شبكة، صفر قاعدة
// بيانات، صفر مرمِّز PNG. المغطى بالترتيب:
//   (1) قانون الأبعاد (أبعاد القناع ضد الصورة، طول zone.data، طول image.rgba — كلها
//       ترمي MASK_DIMS_MISMATCH المصنَّفة) ودفاع MASK_EMPTY للمنطقة الفارغة؛
//   (2) المسار المسطح: جوف قطع-ناقص (ختم المضلع + تآكل حارس الحدود) + كتلة نص —
//       fillColor وسيط عينات S، قناع التعبئة = الحبر المتمدد ∩ الجوف بتطابق بتّي
//       مع المستطيل المتوقع (62×22)، التمدد عقلة واحدة بالضبط، التطابق البتّي خارج
//       الجوف بأربع قنوات، وعدّادات affectedPx/inkPx؛
//   (3) حد inkTau (10-5/11-14): انحراف تشيبيشيف 32 بالضبط ليس حبراً (صارم >)، 33 حبر؛
//   (4) حارس النقش (11-5) — التغطية الحرجة: العطالة لا تمارس هذا المسار إطلاقاً
//       (BC-10 ترسب مبكراً عند مرحلة الصفر) — شبكة نقاط متناثرة تُبقي ملاءمة
//       مرحلة الصفر موثوقة (مسطحة نظيفة) بينما ≥ 12 كتلة صغيرة في قناع الحبر ⇒
//       needs-cloud بسبب 'interior-texture' حصراً، في النمطين معاً، وحد العتبة
//       (12 تشتعل / 11 تعبّئ) مثبَّت من الجانبين؛
//   (5) حراسة بنية S (11-5): الفرع المسطح حيٌّ ومثبَّت بمسار كامل (انحراف معياري
//       سكاني 11.31 > 10 مع متوسط انحراف 4.0 بالضبط ≤ gradientResTau — توزيع
//       ثنائي الجانب حول المستوى)؛ فرع التدرج مظلَّل بنيوياً بترتيب العتبتين
//       (إعادة الملاءمة ≤ 4 تسبق حراسة > 8 على المقياس نفسه) — مثبَّت توثيقاً
//       بسلوك فعلي: بوابة مرحلة الصفر هي التي ترسب ('interior-unreliable' مع
//       textureGuard معدومة — قانون الترتيب)؛
//   (6) مسار التدرج: منحدر قطري دقيق ⇒ محور a/b من زوايا مدى S، from/to بنهايتي
//       المنحدر، والتعبئة ضمن ≤ 2/قناة من المستوى الرياضي الحقيقي؛
//   (7) NO_INK في النمطين (11-10): نمط الحبر ⇒ inkPx=0 وaffectedPx=0 (بوابة
//       المنادي)؛ نمط المنطقة ⇒ القناع يُعبَّأ كاملاً (4800) مع inkPx=0 — العدّاد
//       هو المرجع في النمطين؛
//   (8) نمط المنطقة: قناع المستخدم معتمد كما هو (fillMask ≡ الجوف بتّياً، 11-8)
//       مع بقاء عدّاد الحبر وحارس النقش يعملان؛
//   (9) شكل نتيجة needs-cloud: نسخة جديدة معزولة الطفرة بتطابق بتّي، والعدميات؛
//  (10) حتمية الدورتين عبر sha256 (ثلاث حالات متنوعة)؛
//  (11) buildBubbleZoneMask: قانون الهندسة 11-2 (< 3 رؤوس ⇒ null — بوابة منع
//       التسطيح)، الاحتواء الهندسي (زوج-فرد + التآكل من المبادئ الأولى)، المستطيل
//       الدقيق للتآكل، الفقاعات الصغيرة (تآكل كامل ⇒ قناع غير معدوم بصفر بكسل)،
//       القصّ عند حواف اللوحة مع حياد حدود التآكل (دلالات OpenCV — PL3-117)،
//       والأنواع الثمانية عبر خط واحد (11-13 — لا تآكل فكرٍ هنا عكس P10)؛
//  (12) صفر-شبكة: خنّاق fetch مسلَّح قبل أول it ومقفول التأكيد في afterAll، ومسح
//       المصدر الساكن (لا fetch( ولا استيرادات http/net — الشبكة تسكن المهايئات
//       حصراً عبر الاستيراد الساكن الموثق runCleaningInpaint).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildBubbleZoneMask, runBubbleCleanupCore } from '@main/services/cleaning/bubbleCleanup';
import type { BubbleGeometryInput } from '@main/services/cleaning/bubbleCleanup';
import { countMaskPixels, createMask, stampPolygon, stampRect } from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import { BUBBLE_CLEANUP_BOUNDS, fitInteriorPlane } from '@shared/cleaning/bubbleCleanup';
import type { BubblePlaneSample } from '@shared/cleaning/bubbleCleanup';
import type { RgbaImage } from '@shared/cleaning/traditional';
import type { RegionType } from '@shared/domain/types';

// ---------- الخنّاق: مسلَّح قبل أول it، مقفول التأكيد بعد آخرها ----------

beforeAll(() => {
  // أي نداء شبكة — متعمداً أو عرضاً — يرمي فوراً ويفشل الاختبار بصوت عالٍ.
  vi.stubGlobal('fetch', () => {
    throw new Error('ZERO-NETWORK: bubble-cleanup traditional path never hits the network');
  });
});

afterAll(() => {
  // القفل المعلن (مرآة P10): الخنّاق ما يزال مسلَّحاً بعد آخر استدعاء محرك —
  // المسار التقليدي لم يلمس الشبكة إطلاقاً — ثم يُخلى.
  expect(() => globalThis.fetch('https://never.example/zenith')).toThrow(
    /ZERO-NETWORK: bubble-cleanup traditional path never hits the network/,
  );
  vi.unstubAllGlobals();
});

// ---------- بانيات اصطناعية (كتابة Uint8Array خالصة — لا sharp ولا PNG) ----------

type Rgb3 = readonly [number, number, number];

const INK: Rgb3 = [32, 32, 32]; // كتل النص
const INK2: Rgb3 = [30, 30, 30]; // كتلة نص مسار التدرج

/** صورة لون واحد معتمة كلياً. */
function solidImage(width: number, height: number, color: Rgb3): RgbaImage {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = color[0];
    rgba[i * 4 + 1] = color[1];
    rgba[i * 4 + 2] = color[2];
    rgba[i * 4 + 3] = 255;
  }
  return { width, height, rgba };
}

/** الكتابة فوق بايتات RGB لبكسل واحد (ألفا يبقى 255 في كل البانيات). */
function setPx(image: RgbaImage, x: number, y: number, color: Rgb3): void {
  const p = (y * image.width + x) * 4;
  image.rgba[p] = color[0];
  image.rgba[p + 1] = color[1];
  image.rgba[p + 2] = color[2];
}

/** قراءة بكسل كـ [r, g, b, a]. */
function pxAt(image: RgbaImage, x: number, y: number): [number, number, number, number] {
  const p = (y * image.width + x) * 4;
  return [image.rgba[p]!, image.rgba[p + 1]!, image.rgba[p + 2]!, image.rgba[p + 3]!];
}

/** قناع منطقة مستطيلي (255 داخل المستطيل). */
function rectZone(canvasW: number, canvasH: number, x: number, y: number, w: number, h: number): MaskBuffer {
  const mask = createMask(canvasW, canvasH);
  stampRect(mask, { x, y, w, h }, true);
  return mask;
}

/** قناع مستطيلي مبني يدوياً (بلا maskOps — مرجع مستقل للمقارنات البتّية). */
function handRectMask(canvasW: number, canvasH: number, x0: number, y0: number, x1: number, y1: number): MaskBuffer {
  const mask = createMask(canvasW, canvasH);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) mask.data[y * canvasW + x] = 255;
  }
  return mask;
}

function maskAt(mask: MaskBuffer, x: number, y: number): number {
  return mask.data[y * mask.width + x]!;
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function maskEquals(a: MaskBuffer, b: MaskBuffer): boolean {
  return a.width === b.width && a.height === b.height && bytesEqual(a.data, b.data);
}

/** كل بكسل خارج القناع يجب أن يظل بتّي المطابق (القنوات الأربع كلها). */
function expectUntouchedOutsideMask(input: RgbaImage, out: RgbaImage, mask: MaskBuffer): void {
  const dirty: string[] = [];
  for (let i = 0; i < mask.data.length; i++) {
    if (mask.data[i]! !== 0) continue;
    for (let k = 0; k < 4; k++) {
      if (out.rgba[i * 4 + k] !== input.rgba[i * 4 + k]) {
        dirty.push(`px#${i}(x=${i % mask.width},y=${Math.floor(i / mask.width)}).ch${k}: ${input.rgba[i * 4 + k]!}->${out.rgba[i * 4 + k]!}`);
      }
    }
  }
  expect(dirty, `pixels outside the mask must stay byte-identical — ${dirty.length} dirty (first: ${dirty[0] ?? 'none'})`).toEqual([]);
}

/** نفس القانون فوق مستوى المنطقة: كل بكسل خارج الجوف يظل بتّياً (قانون 11-15 المصغّر). */
function expectUntouchedOutsideZone(input: RgbaImage, out: RgbaImage, zone: MaskBuffer): void {
  const dirty: string[] = [];
  for (let i = 0; i < zone.data.length; i++) {
    if (zone.data[i]! !== 0) continue;
    for (let k = 0; k < 4; k++) {
      if (out.rgba[i * 4 + k] !== input.rgba[i * 4 + k]) {
        dirty.push(`px#${i}.ch${k}: ${input.rgba[i * 4 + k]!}->${out.rgba[i * 4 + k]!}`);
      }
    }
  }
  expect(dirty, `pixels outside the ZONE must stay byte-identical — ${dirty.length} dirty (first: ${dirty[0] ?? 'none'})`).toEqual([]);
}

/** fillMask ⊆ zone حرفياً: لا 255 خارج الجوف. */
function expectMaskInsideZone(fillMask: MaskBuffer, zone: MaskBuffer): void {
  const violators: number[] = [];
  for (let i = 0; i < fillMask.data.length; i++) {
    if (fillMask.data[i] === 255 && zone.data[i] !== 255) violators.push(i);
  }
  expect(violators, `fillMask must be a subset of the zone — ${violators.length} px outside (first: ${violators[0] ?? 'none'})`).toEqual([]);
}

/** عينات مرحلة الصفر كما يجمعها القلب: كل بكسلات الجوف (تشخيص مسبقات للاختبار). */
function zoneSamplesOf(image: RgbaImage, zone: MaskBuffer): BubblePlaneSample[] {
  const samples: BubblePlaneSample[] = [];
  for (let y = 0; y < zone.height; y++) {
    for (let x = 0; x < zone.width; x++) {
      const i = y * zone.width + x;
      if (zone.data[i]! === 0) continue;
      samples.push({ x, y, r: image.rgba[i * 4]!, g: image.rgba[i * 4 + 1]!, b: image.rgba[i * 4 + 2]! });
    }
  }
  return samples;
}

/** هندسة منطقة للاختبار (مرآة شكل BubbleGeometryInput). */
function geo(over: Partial<BubbleGeometryInput> = {}): BubbleGeometryInput {
  return {
    regionId: 'reg-1',
    regionType: 'dialogue',
    bbox: { x: 5, y: 5, w: 20, h: 20 },
    polygon: null,
    locked: false,
    ...over,
  };
}

/** مضلع قطع-ناقص بكثافة 24 رأساً (رؤوس صحيحة مقرَّبة — حتمي). */
function ellipsePolygon(cx: number, cy: number, rx: number, ry: number, n = 24): number[][] {
  const pts: number[][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 2 * Math.PI;
    pts.push([Math.round(cx + rx * Math.cos(t)), Math.round(cy + ry * Math.sin(t))]);
  }
  return pts;
}

/** اختبار زوج-فرد قياسي (رمي شعاعي) عند نقطة عائمة. */
function pointInPolygonEvenOdd(poly: readonly number[][], px: number, py: number): boolean {
  let insideFlag = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i]![1]!;
    const yj = poly[j]![1]!;
    const xi = poly[i]![0]!;
    const xj = poly[j]![0]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) insideFlag = !insideFlag;
  }
  return insideFlag;
}

// ---------- العطالة (كل بانية تُعيد نسخة جديدة؛ كل قيمة موثقة بالقياس المسبق) ----------

/** 220×180 بيضاء نقية + جوف قطع-ناقص (ختم ellipse(110,90,90,70) + تآكل 4) + كتلة نص 60×20. */
function flatTextFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(220, 180, [255, 255, 255]);
  for (let y = 80; y <= 99; y++) {
    for (let x = 80; x <= 139; x++) setPx(image, x, y, INK);
  }
  const zone = buildBubbleZoneMask(geo({ polygon: ellipsePolygon(110, 90, 90, 70) }), 220, 180)!;
  return { image, zone };
}

/** 80×60 رمادية 100 مع بكسلين شاذّين: +32 و+33 من المستوى — حد inkTau. */
function inkTauFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(80, 60, [100, 100, 100]);
  setPx(image, 20, 20, [132, 132, 132]); // |132-100| = 32 — العتبة بالضبط
  setPx(image, 50, 35, [133, 133, 133]); // |133-100| = 33 — بعدها بعقلة
  return { image, zone: rectZone(80, 60, 10, 10, 60, 40) };
}

/** 260×220 بيضاء 240 + جوف 240×200 + كتلة نص 40×12 + nDots نقطة 3×3 متناثرة. */
function textureDotsFixture(nDots: number): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(260, 220, [240, 240, 240]);
  const zone = rectZone(260, 220, 10, 10, 240, 200);
  for (let y = 30; y <= 41; y++) {
    for (let x = 30; x <= 69; x++) setPx(image, x, y, INK);
  }
  for (let d = 0; d < nDots; d++) {
    const gx = 90 + (d % 8) * 18;
    const gy = 30 + Math.floor(d / 8) * 40;
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) setPx(image, gx + x, gy + y, INK);
    }
  }
  return { image, zone };
}

/**
 * جوف مهيَّب هندسياً لحراسة بنية S (الفرع المسطح): 4800 بكسلاً، 4200 عند R=208
 * و300 عند 240 و300 عند 176 (متوسط انحراف 4.0 بالضبط ≤ gradientResTau ⇒ «مسطح»،
 * وانحراف معياري سكاني √128 ≈ 11.31 > interiorStdTau ⇒ الحراسة تشتعل). المجموعتان
 * متناظرتان حول محور الأعمدة في كل صف فتنحدر معاملات الميل إلى صفر بتّياً.
 */
function structuredInteriorFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(100, 80, [208, 208, 208]);
  const zone = rectZone(100, 80, 10, 10, 80, 60);
  const aUp = [14, 30, 46, 53, 69, 85]; // R=240 — متناظرة حول 49.5
  const aDn = [22, 38, 42, 57, 61, 77]; // R=176 — متناظرة حول 49.5
  const bUp = [14, 30, 69, 85];
  const bDn = [22, 38, 61, 77];
  for (let y = 10; y <= 69; y++) {
    const up = (y - 10) % 2 === 0 ? aUp : bUp;
    const dn = (y - 10) % 2 === 0 ? aDn : bDn;
    for (const x of up) setPx(image, x, y, [240, 208, 208]);
    for (const x of dn) setPx(image, x, y, [176, 208, 208]);
  }
  return { image, zone };
}

/** 160×160 منحدر قطري دقيق R = round(180 + 0.2Δx + 0.2Δy) (G=B=200 ثابتة) + كتلة نص 40×14. */
function gradientTextFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(160, 160, [0, 0, 0]);
  for (let y = 0; y < 160; y++) {
    for (let x = 0; x < 160; x++) {
      const r = Math.max(0, Math.min(255, Math.round(180 + 0.2 * (x - 20) + 0.2 * (y - 20))));
      setPx(image, x, y, [r, 200, 200]);
    }
  }
  for (let y = 60; y <= 73; y++) {
    for (let x = 60; x <= 99; x++) setPx(image, x, y, INK2);
  }
  return { image, zone: rectZone(160, 160, 20, 20, 120, 120) };
}

/** رقعة شطرنج ±20 فوق منحدر قطري — بنية تتجاوز 8 متوسطاً: بوابة مرحلة الصفر ترسب أولاً. */
function gradientCheckerboardFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(160, 160, [0, 0, 0]);
  for (let y = 0; y < 160; y++) {
    for (let x = 0; x < 160; x++) {
      const v = Math.round(100 + 0.4 * x) + ((x + y) % 2 === 0 ? -20 : 20);
      setPx(image, x, y, [v, v, v]);
    }
  }
  return { image, zone: rectZone(160, 160, 20, 20, 120, 120) };
}

/** 120×100 بيضاء 240 نظيفة كلياً — لا حبر أصلاً (بوابة NO_INK — 11-10). */
function cleanZoneFixture(): { image: RgbaImage; zone: MaskBuffer } {
  return { image: solidImage(120, 100, [240, 240, 240]), zone: rectZone(120, 100, 20, 20, 80, 60) };
}

// ---------- (1) قانون الأبعاد + المنطقة الفارغة ----------

describe('bubble-cleanup engine core offline: dims law and empty zone', () => {
  it('zone-dims-mismatch: zone width/height different from the image throws the classified code — width and height variants, no silent resize', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    await expect(
      runBubbleCleanupCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runBubbleCleanupCore({ image, zone: rectZone(8, 5, 0, 0, 8, 5), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:8x5vs8x6$/);
  });

  it('zone-bytes-law: zone.data length != width*height throws MASK_DIMS_MISMATCH:zone.data=<len>,expected=<w*h>', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    const shortZone: MaskBuffer = { width: 8, height: 6, data: new Uint8Array(47) };
    await expect(
      runBubbleCleanupCore({ image, zone: shortZone, fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:zone\.data=47,expected=48$/);
  });

  it('image-bytes-law: image.rgba length != width*height*4 throws MASK_DIMS_MISMATCH:image.rgba=<len>,expected=<w*h*4>', async () => {
    const badImage: RgbaImage = { width: 8, height: 6, rgba: new Uint8Array(100) };
    await expect(
      runBubbleCleanupCore({ image: badImage, zone: rectZone(8, 6, 0, 0, 8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:image\.rgba=100,expected=192$/);
  });

  it('mask-empty: a valid-dims all-zero zone throws MASK_EMPTY:zone', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    await expect(
      runBubbleCleanupCore({ image, zone: createMask(8, 6), fillMode: 'ink', regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
  });
});

// ---------- (2) المسار المسطح ----------

describe('bubble-cleanup engine core offline: flat route (fillMode ink)', () => {
  it('flat-happy: white ellipse interior + a 60x20 text block => flat-fill pure white; fillMask = the +1px dilated text EXACTLY (62x22); byte-identical outside the zone; affectedPx = dilated-ink count', async () => {
    const { image, zone } = flatTextFixture();
    expect(countMaskPixels(zone)).toBe(17258); // الجوف المقاس: القطع الناقص بعد حارس الحدود
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: 255, g: 255, b: 255 }); // وسيط عينات S — الخلفية النقية (11-9)
    expect(res.gradient).toBeNull();
    expect(res.inkPx).toBe(1200); // الحبر الخام = الكتلة 60×20 قبل التمدد
    expect(res.affectedPx).toBe(1364); // 62×22 — الحبر المتمدد داخل الجوف
    expect(res.textureGuard).toEqual({ smallBlobs: 0 }); // الكتلة كبيرة (> 8) فلا نقش

    const fillMask = res.fillMask!;
    // القناع بتّياً هو مستطيل [79..140]×[79..100] حصراً (النص + عقلة واحدة في كل اتجاه):
    expect(maskEquals(fillMask, handRectMask(220, 180, 79, 79, 140, 100))).toBe(true);
    expect(countMaskPixels(fillMask)).toBe(1364);
    expect(res.affectedPx).toBe(countMaskPixels(fillMask));
    expectMaskInsideZone(fillMask, zone);

    // التمدد عقلة واحدة بالضبط: خلفية مجاورة مباشرة تُلتقط، وعقلتان لا:
    expect(maskAt(fillMask, 79, 79)).toBe(255); // قطري مجاور لزاوية النص — خلفية في المدخول
    expect(pxAt(image, 79, 79)).toEqual([255, 255, 255, 255]); // …لم تكن حبراً قط
    expect(maskAt(fillMask, 78, 79)).toBe(0); // عقلتان يساراً
    expect(maskAt(fillMask, 79, 78)).toBe(0); // عقلتان أعلى
    expect(maskAt(fillMask, 140, 100)).toBe(255);
    expect(maskAt(fillMask, 141, 100)).toBe(0);
    expect(maskAt(fillMask, 140, 101)).toBe(0);

    // داخل قناع التعبئة: اللون الفريد معتماً:
    const wrong: string[] = [];
    for (let i = 0; i < fillMask.data.length; i++) {
      if (fillMask.data[i]! !== 255) continue;
      for (let k = 0; k < 3; k++) {
        if (res.out.rgba[i * 4 + k] !== 255) wrong.push(`px#${i}.ch${k}=${res.out.rgba[i * 4 + k]!}`);
      }
      if (res.out.rgba[i * 4 + 3]! !== 255) wrong.push(`px#${i}.alpha=${res.out.rgba[i * 4 + 3]!}`);
    }
    expect(wrong, `inside the fill mask the output must be the fill color — first: ${wrong[0] ?? 'none'}`).toEqual([]);

    // النص اختفى (بكسل قلب الكتلة صار أبيض):
    expect(pxAt(res.out, 100, 90)).toEqual([255, 255, 255, 255]);
    // التطابق البتّي خارج الجوف (4 قنوات) — وخارج قناع التعبئة (أقوى):
    expectUntouchedOutsideZone(image, res.out, zone);
    expectUntouchedOutsideMask(image, res.out, fillMask);
  }, 90000);

  it('ink-threshold-boundary: Chebyshev distance exactly inkTau (32) from the plane is NOT ink; 33 IS — the comparison is strict (11-14)', async () => {
    const { image, zone } = inkTauFixture();
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: 100, g: 100, b: 100 }); // وسيط S — الخلفية الغالبة
    expect(res.inkPx).toBe(1); // بكسل 33 وحده حبر
    expect(res.affectedPx).toBe(9); // 3×3 — بكسل واحد متمدد عقلة
    const fillMask = res.fillMask!;
    expect(maskAt(fillMask, 20, 20)).toBe(0); // مسافة 32 ⇒ ليس حبراً
    expect(maskAt(fillMask, 21, 20)).toBe(0); // …وجيرانه لا يتمدد حوله
    expect(maskAt(fillMask, 50, 35)).toBe(255); // مسافة 33 ⇒ حبر
    expect(maskAt(fillMask, 49, 34)).toBe(255); // جار قطري التقطه التمدد
    expect(pxAt(res.out, 20, 20)).toEqual([132, 132, 132, 255]); // خارج القناع — بتّي المطابق
    expect(pxAt(res.out, 50, 35)).toEqual([100, 100, 100, 255]); // عُبّئ بلون المستوى
  }, 90000);
});

// ---------- (4) حارس النقش — التغطية الحرجة (11-5) ----------

describe('bubble-cleanup engine core offline: the 11-5 texture guard (its ONLY pipeline coverage — the corpus refuses earlier at pass-0)', () => {
  it('texture-guard-ink-mode: a sparse dot grid (16 dots of 3x3, <1% area) keeps pass-0 RELIABLE-flat yet yields >= 12 small ink blobs => needs-cloud interior-texture, byte-identical refusal', async () => {
    const { image, zone } = textureDotsFixture(16);
    // المكنة المصمَّمة تُثبَت أولاً: مرحلة الصفر موثوقة — الشواذ (النص+النقاط ~1.3%)
    // تسقط في الرفض والناجون بيضاء نظيفة ⇒ الرفض سببه وسم النقش حصراً:
    const pass0 = fitInteriorPlane(zoneSamplesOf(image, zone));
    expect(pass0.kind).toBe('flat');
    expect(pass0.rejectedFrac).toBeLessThan(BUBBLE_CLEANUP_BOUNDS.maxRejectFrac);
    expect(pass0.sampleCount).toBeGreaterThan(BUBBLE_CLEANUP_BOUNDS.minSamples);

    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('interior-texture');
    expect(res.textureGuard).toEqual({ smallBlobs: 16 }); // 16 نقطة 3×3 — كلها ≤ 8
    expect(res.inkPx).toBe(624); // 480 نصاً + 16×9 نقاطاً
    expect(res.affectedPx).toBe(0);
    expect(res.fillMask).toBeNull();
    expect(res.fillColor).toBeNull();
    expect(res.gradient).toBeNull();
    expect(bytesEqual(res.out.rgba, image.rgba), 'refusal out must be a byte-identical clone').toBe(true);
  }, 90000);

  it('texture-threshold-boundary: exactly textureBlobMinCount (12) small blobs fires; 11 flat-fills — the comparison is >=', async () => {
    // 12 نقطة: العتبة شاملة ⇒ رفض:
    const twelve = textureDotsFixture(12);
    const res12 = await runBubbleCleanupCore({ ...twelve, fillMode: 'ink', regionType: 'dialogue' });
    expect(res12.route).toBe('needs-cloud');
    expect(res12.reason).toBe('interior-texture');
    expect(res12.textureGuard).toEqual({ smallBlobs: 12 });

    // 11 نقطة: دون العتبة ⇒ تعبئة مسطحة سليمة (العدّاد يذكر 11 — الحارس جرى ولم يشتعل):
    const eleven = textureDotsFixture(11);
    const res11 = await runBubbleCleanupCore({ ...eleven, fillMode: 'ink', regionType: 'dialogue' });
    expect(res11.route).toBe('flat-fill');
    expect(res11.textureGuard).toEqual({ smallBlobs: 11 });
    expect(res11.inkPx).toBe(579); // 480 + 11×9
    expect(res11.affectedPx).toBe(863); // (42×14 نصاً) + 11×(5×5 نقاطاً متمددة)
    expect(res11.fillColor).toEqual({ r: 240, g: 240, b: 240 });
  }, 90000);

  it('texture-guard-zone-mode: the guard runs on the DERIVED ink inside the user mask too — a dotted interior still refuses in zone mode (11-5: both modes)', async () => {
    const { image, zone } = textureDotsFixture(16);
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('interior-texture');
    expect(res.textureGuard).toEqual({ smallBlobs: 16 });
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);
});

// ---------- (5) حراسة بنية S (11-5) — الفرع الحي والفرع المظلَّل ----------

describe('bubble-cleanup engine core offline: the 11-5 S-structured guard — live flat branch, shadowed gradient branch', () => {
  it('structured-guard-flat-branch-live: two-sided +/-32 population around a constant plane (mean deviation exactly 4.0 <= gradientResTau => flat; population std sqrt(128) ~ 11.31 > interiorStdTau) => needs-cloud interior-structured in BOTH modes, zero ink', async () => {
    const { image, zone } = structuredInteriorFixture();
    // تصميم الحافة المدروس: الملاءمة «مسطحة» بمتوسط انحراف 4.0 بالضبط (الحد شامل)
    // — والانحراف المعياري السكاني لتوزيع ثنائي الجانب يتجاوز متوسطه (نسبة تصل
    // 1/(2√q) للنسب الصغيرة) فيكسر interiorStdTau:
    const pass0 = fitInteriorPlane(zoneSamplesOf(image, zone));
    expect(pass0.kind).toBe('flat');
    expect(pass0.span).toBe(0);
    expect(pass0.residual).toBe(4); // 600×32/4800 — بتّياً
    expect(pass0.rejectedFrac).toBe(0); // 32 ≤ outlierTau 48 — لا رفض
    expect(pass0.sampleCount).toBe(4800);

    for (const fillMode of ['ink', 'zone'] as const) {
      const res = await runBubbleCleanupCore({ image, zone, fillMode, regionType: 'dialogue' });
      expect(res.route, `${fillMode}: route`).toBe('needs-cloud');
      expect(res.reason, `${fillMode}: reason`).toBe('interior-structured');
      expect(res.inkPx, `${fillMode}: no pixel exceeds inkTau (strict > 32)`).toBe(0);
      expect(res.textureGuard, `${fillMode}: texture count ran (no ink => 0 blobs)`).toEqual({ smallBlobs: 0 });
      expect(res.affectedPx).toBe(0);
      expect(res.fillMask).toBeNull();
      expect(bytesEqual(res.out.rgba, image.rgba), `${fillMode}: byte-identical refusal`).toBe(true);
    }
  }, 90000);

  it('structured-guard-gradient-branch-shadowing: a +/-20 structured gradient interior NEVER yields interior-structured — the pass-0 gate refuses first (interior-unreliable, textureGuard null, inkPx 0), because the refit gate (<= 4) precedes and bounds the guard (> 8) on the SAME metric', async () => {
    const { image, zone } = gradientCheckerboardFixture();
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('interior-unreliable'); // مرحلة الصفر — لا الوصول إلى الحراسة
    expect(res.textureGuard).toBeNull(); // قانون الترتيب: الرفض المبكر قبل وسم النقش
    expect(res.inkPx).toBe(0); // الحبر لم يُحسب بعد — صفر صادق
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);

    // التوثيق البنيوي (نتيجة مركزية للمُنسِّق): فرع التدرج لحراسة البنية مظلَّل
    // بنيوياً — إعادة الملاءمة لا تصنِّف «متدرجة» إلا إذا كان متوسط تشيبيشيف
    // لبقاياها ≤ gradientResTau (4)، والحراسة لا تشتعل إلا إذا كان المقياس نفسه
    // > interiorResidualTau (8) — مستحيل بعد نجاح البوابة (4 < 8). كذلك بوابة
    // إعادة الملاءمة نفسها شبه غير قابلة للوصول: مرحلة الصفر ترى مجموعة عليا من
    // عينات S (الشواذ التي ترفضها تُستبعد من الملاحمتين معاً) فأي بنية تراها S
    // تراها مرحلة الصفر أولاً (ملاحظة BC-10 على العطالة). و'gradient-degenerate'
    // كذلك دفاعية فقط: span > 4 يلزم قناة بميل غير معدوم فيجد المحور الأقوى
    // اتجاهاً دائماً، وa ≡ b يستحيل مع ≥ 16 ناجياً في مواضع بكسل متمايزة.
  }, 90000);
});

// ---------- (6) مسار التدرج ----------

describe('bubble-cleanup engine core offline: gradient route', () => {
  it('gradient-happy: exact diagonal plane R = 180 + 0.2dx + 0.2dy + a 40x14 text block => gradient-fill; a/b = S-extent corners, from/to = ramp ends, fill within 2/channel of the true plane', async () => {
    const { image, zone } = gradientTextFixture();
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('gradient-fill');
    expect(res.fillColor).toBeNull();
    expect(res.gradient).not.toBeNull();
    // الاتجاه السائد قطري (0.2, 0.2) ⇒ a/b زاويتا مدى S بأدنى/أقصى إسقاط:
    expect(res.gradient!.a).toEqual({ x: 20, y: 20 });
    expect(res.gradient!.b).toEqual({ x: 139, y: 139 });
    // from/to = المستوى عند الزاويتين مقرَّباً: 180 و180+0.2×238 = 227.6 ⇒ 228؛
    // قناتا G/B ثابتتان (200) فتنقآن 200 بتّياً:
    expect(res.gradient!.from).toEqual({ r: 180, g: 200, b: 200 });
    expect(res.gradient!.to).toEqual({ r: 228, g: 200, b: 200 });
    expect(res.inkPx).toBe(560); // 40×14
    expect(res.affectedPx).toBe(672); // 42×16
    expect(res.textureGuard).toEqual({ smallBlobs: 0 });

    // قناع التعبئة = الحبر المتمدد ∩ الجوف بتّياً (مستطيل 42×16):
    const fillMask = res.fillMask!;
    expect(maskEquals(fillMask, handRectMask(160, 160, 59, 59, 100, 74))).toBe(true);
    expect(res.affectedPx).toBe(countMaskPixels(fillMask));
    expectMaskInsideZone(fillMask, zone);

    // التطابق البتّي خارج الجوف وخارج القناع:
    expectUntouchedOutsideZone(image, res.out, zone);
    expectUntouchedOutsideMask(image, res.out, fillMask);

    // داخل القناع: التعبئة تقارب المستوى الرياضي الحقيقي (الخطأ الأقصى المقاس 1):
    let maxDev = 0;
    const offenders: string[] = [];
    for (let y = 0; y < 160; y++) {
      for (let x = 0; x < 160; x++) {
        const i = y * 160 + x;
        if (fillMask.data[i]! !== 255) continue;
        const expected = Math.round(180 + 0.2 * (x - 20) + 0.2 * (y - 20));
        for (let k = 0; k < 3; k++) {
          const dev = Math.abs(res.out.rgba[i * 4 + k]! - (k === 0 ? expected : 200));
          if (dev > maxDev) maxDev = dev;
          if (dev > 2) offenders.push(`(x=${x},y=${y}).ch${k}: ${res.out.rgba[i * 4 + k]!} vs ${k === 0 ? expected : 200}`);
        }
      }
    }
    expect(offenders, `gradient fill must stay within 2/channel of the clean plane — first: ${offenders[0] ?? 'none'}`).toEqual([]);
    expect(maxDev).toBeLessThanOrEqual(2);
    expect(maxDev).toBe(1); // دبوس القياس — خطأ تقريب المحور على هذه العطالة
  }, 90000);
});

// ---------- (7)/(8) NO_INK في النمطين + سلطان نمط المنطقة ----------

describe('bubble-cleanup engine core offline: NO_INK (11-10) and zone-mode authority (11-8)', () => {
  it('no-ink-ink-mode: a perfectly clean interior => flat-fill with affectedPx 0 and an empty fill mask — inkPx is the caller NO_INK gate', async () => {
    const { image, zone } = cleanZoneFixture();
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.inkPx).toBe(0); // بوابة BUBBLE_CLEANUP_NO_INK عند المنادي
    expect(res.affectedPx).toBe(0);
    expect(res.fillMask).not.toBeNull(); // قناع فارغ — لا بطلان
    expect(countMaskPixels(res.fillMask!)).toBe(0);
    expect(res.fillColor).toEqual({ r: 240, g: 240, b: 240 }); // وسيط S = كامل الجوف
    expect(bytesEqual(res.out.rgba, image.rgba), 'nothing to fill — out is the input byte-for-byte').toBe(true);
  }, 90000);

  it('no-ink-zone-mode: the SAME clean interior in zone mode fills the WHOLE user mask (affectedPx = zone px) while inkPx stays 0 — the both-mode NO_INK counter (11-10)', async () => {
    const { image, zone } = cleanZoneFixture();
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.inkPx).toBe(0); // العدّاد صادق في النمطين — المنادي يصنِّف
    expect(res.affectedPx).toBe(4800); // 80×60 — كامل الجوف
    expect(maskEquals(res.fillMask!, zone)).toBe(true);
  }, 90000);

  it('zone-mode-authority: the user mask is filled AS-IS (fillMask === zone literally), affectedPx = every zone pixel, ink still counted for audit, whole zone repainted, outside byte-identical', async () => {
    const { image, zone } = flatTextFixture();
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'zone', regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(maskEquals(res.fillMask!, zone)).toBe(true); // قناع المستخدم معتمد كما هو (11-8)
    expect(res.affectedPx).toBe(countMaskPixels(zone));
    expect(res.affectedPx).toBe(17258);
    expect(res.inkPx).toBe(1200); // الحبر عُدَّ للتدقيق رغم أن القناع ليس حبرياً
    expect(res.textureGuard).toEqual({ smallBlobs: 0 }); // الحارس جرى على الحبر المشتق
    // كامل الجوف أُعيد طلاءه بالأبيض (بما فيه خلفية كانت بيضاء أصلاً):
    const wrong: string[] = [];
    for (let i = 0; i < zone.data.length; i++) {
      if (zone.data[i]! !== 255) continue;
      for (let k = 0; k < 3; k++) {
        if (res.out.rgba[i * 4 + k] !== 255) wrong.push(`px#${i}.ch${k}=${res.out.rgba[i * 4 + k]!}`);
      }
    }
    expect(wrong, `the whole zone must be repainted to the S median — first: ${wrong[0] ?? 'none'}`).toEqual([]);
    expectUntouchedOutsideZone(image, res.out, zone);
  }, 90000);
});

// ---------- (9) شكل نتيجة needs-cloud ----------

describe('bubble-cleanup engine core offline: needs-cloud result contract', () => {
  it('needs-cloud-shape: the texture refusal returns a fresh mutation-isolated clone — out !== input buffer yet byte-equal, all descriptors null/zero, reason set', async () => {
    const { image, zone } = textureDotsFixture(16);
    const res = await runBubbleCleanupCore({ image, zone, fillMode: 'ink', regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('interior-texture');
    expect(res.fillMask).toBeNull();
    expect(res.affectedPx).toBe(0);
    expect(res.fillColor).toBeNull();
    expect(res.gradient).toBeNull();
    expect(bytesEqual(res.out.rgba, image.rgba), 'out must equal the input byte-for-byte').toBe(true);
    expect(res.out.rgba, 'out must not BE the input buffer').not.toBe(image.rgba);
    expect(res.out, 'out must not be the input object').not.toBe(image);
    expect(res.out.width).toBe(image.width);
    expect(res.out.height).toBe(image.height);
    // عزل الطفرة: الكتابة في النسخة المعادة لا تمس المدخول أبداً:
    const before = image.rgba[0]!;
    res.out.rgba[0] = 77;
    expect(image.rgba[0]!, 'mutating out.rgba must not affect the input').toBe(before);
  }, 90000);
});

// ---------- (10) الحتمية ----------

describe('bubble-cleanup engine core offline: determinism', () => {
  it('double-run-sha256: freshly built fixtures => identical out.rgba/fillMask sha256 and descriptors — flat, gradient and texture-refusal paths', async () => {
    // المسار المسطح:
    const flatA = await runBubbleCleanupCore({ ...flatTextFixture(), fillMode: 'ink', regionType: 'dialogue' });
    const flatB = await runBubbleCleanupCore({ ...flatTextFixture(), fillMode: 'ink', regionType: 'dialogue' });
    expect(sha256Hex(flatA.out.rgba)).toBe(sha256Hex(flatB.out.rgba));
    expect(sha256Hex(flatA.fillMask!.data)).toBe(sha256Hex(flatB.fillMask!.data));
    expect(flatA.route).toBe(flatB.route);
    expect(flatA.affectedPx).toBe(flatB.affectedPx);
    expect(flatA.fillColor).toEqual(flatB.fillColor);

    // مسار التدرج:
    const gradA = await runBubbleCleanupCore({ ...gradientTextFixture(), fillMode: 'ink', regionType: 'dialogue' });
    const gradB = await runBubbleCleanupCore({ ...gradientTextFixture(), fillMode: 'ink', regionType: 'dialogue' });
    expect(sha256Hex(gradA.out.rgba)).toBe(sha256Hex(gradB.out.rgba));
    expect(gradA.gradient).toEqual(gradB.gradient);

    // مسار الرفض (نسخة جديدة بتطابق بتّي):
    const cloudA = await runBubbleCleanupCore({ ...textureDotsFixture(16), fillMode: 'ink', regionType: 'dialogue' });
    const cloudB = await runBubbleCleanupCore({ ...textureDotsFixture(16), fillMode: 'ink', regionType: 'dialogue' });
    expect(sha256Hex(cloudA.out.rgba)).toBe(sha256Hex(cloudB.out.rgba));
    expect(cloudA.reason).toBe(cloudB.reason);
  }, 90000);
});

// ---------- (11) buildBubbleZoneMask ----------

describe('bubble-cleanup engine core offline: buildBubbleZoneMask', () => {
  it('geometry-law-11-2: polygon null / [] / 1 vertex / 2 vertices => null — the flattening-prevention gate (NEVER a rect fallback)', () => {
    expect(buildBubbleZoneMask(geo({ polygon: null }), 40, 40)).toBeNull();
    expect(buildBubbleZoneMask(geo({ polygon: [] }), 40, 40)).toBeNull();
    expect(buildBubbleZoneMask(geo({ polygon: [[0, 0]] }), 40, 40)).toBeNull();
    expect(buildBubbleZoneMask(geo({ polygon: [[0, 0], [10, 10]] }), 40, 40)).toBeNull();
  });

  it('polygon-containment-and-first-principles-erosion: a 24-vertex ellipse zone stays inside the polygon (even-odd at pixel centers) and equals the box-erosion of the stamp — computed independently, pixel-exact', () => {
    const poly = ellipsePolygon(110, 90, 90, 70);
    const zone = buildBubbleZoneMask(geo({ polygon: poly }), 220, 180)!;
    expect(zone).not.toBeNull();
    expect(countMaskPixels(zone)).toBeGreaterThan(0);

    // (أ) الاحتواء الهندسي: كل بكسل مرسوم داخل المضلع (اختبار زوج-فرد عند مركز
    // البكسل). سماحية ≤ 1.01 يساراً فقط توثّق تقريب Math.round لنهايات شوط المسح
    // (البداية دقيقة دائماً؛ النهاية قد تتعدى الحد بعقلة واحدة على الأكثر):
    let outsideBoth = 0;
    let strictOutside = 0;
    for (let y = 0; y < 180; y++) {
      for (let x = 0; x < 220; x++) {
        if (zone.data[y * 220 + x]! === 0) continue;
        const inside = pointInPolygonEvenOdd(poly, x + 0.5, y + 0.5);
        const shifted = pointInPolygonEvenOdd(poly, x + 0.5 - 1.01, y + 0.5);
        if (!inside && !shifted) outsideBoth++;
        if (!inside) strictOutside++;
      }
    }
    expect(outsideBoth, `every painted pixel must be inside the polygon (or within the 1px right-edge rounding band) — ${outsideBoth} outside`).toBe(0);
    expect(strictOutside).toBe(0); // دبوس القياس — هذه العطالة لا تحتاج السماحية أصلاً

    // (ب) التآكل من المبادئ الأولى: zone = { p : صندوق p الكامل (±4) داخل الختم }
    // حيث خارج اللوحة محايد (يُحسب مرسوماً — دلالات OpenCV المجمدة في morphBox).
    // الختم نفسه عبر بدائية العقد (stampPolygon) لكن التآكل محسوب هنا حلقة-حلقة
    // لا بmorphBox — تحقق مستقل لا مرآة:
    const stamp = createMask(220, 180);
    stampPolygon(stamp, poly, true);
    const r = BUBBLE_CLEANUP_BOUNDS.borderGuardPx;
    let mismatch = 0;
    for (let y = 0; y < 180; y++) {
      for (let x = 0; x < 220; x++) {
        let allIn = true;
        for (let dy = -r; dy <= r && allIn; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= 220 || ny < 0 || ny >= 180) continue; // محايد خارج اللوحة
            if (stamp.data[ny * 220 + nx]! === 0) {
              allIn = false;
              break;
            }
          }
        }
        if (zone.data[y * 220 + x]! !== (allIn ? 255 : 0)) mismatch++;
      }
    }
    expect(mismatch, `the zone must equal the first-principles box erosion of the stamp — ${mismatch} mismatches`).toBe(0);
    // الجوف ⊆ الختم، والحارس أزال نطاقاً حقيقياً (2500 بكسلاً هنا):
    let notSubset = 0;
    for (let i = 0; i < zone.data.length; i++) if (zone.data[i]! === 255 && stamp.data[i] !== 255) notSubset++;
    expect(notSubset).toBe(0);
    expect(countMaskPixels(stamp)).toBe(19758);
    expect(countMaskPixels(zone)).toBe(17258); // 19758 - 2500 — نطاق الحارس
  });

  it('erosion-exact-rect: a polygon square (10,10)-(90,90) on 100x100 erodes to EXACTLY [14..86]x[14..85] (73x72 = 5256) — the guard is borderGuardPx on every in-canvas side', () => {
    const zone = buildBubbleZoneMask(geo({ polygon: [[10, 10], [90, 10], [90, 90], [10, 90]] }), 100, 100)!;
    // اصطلاح الختم المجمد: امتداد x شامل الطرفين ([10..90]) بينما امتداد y
    // نصف-مفتوح من الأسفل ([10..89] — خطوط المسح عند yc = y+0.5 تطلب yc < ymax)،
    // فالتآكل يعطي [14..86]×[14..85]:
    expect(maskEquals(zone, handRectMask(100, 100, 14, 14, 86, 85))).toBe(true);
    expect(countMaskPixels(zone)).toBe(5256);
    expect(maskAt(zone, 14, 14)).toBe(255); // أول بكسل داخلي
    expect(maskAt(zone, 13, 14)).toBe(0); // قبل الحارس
    expect(maskAt(zone, 86, 85)).toBe(255); // آخر بكسل داخلي
    expect(maskAt(zone, 87, 85)).toBe(0);
    expect(maskAt(zone, 86, 86)).toBe(0); // صف ما قبل الأخير للختم (89) مطروحاً منه الحارس
  });

  it('tiny-bubbles: polygons smaller than the 9x9 erosion kernel erode to EMPTY — non-null masks with 0 painted px (the caller MASK_EMPTY gate); a 9x9 stamp leaves exactly ONE pixel', () => {
    // ختم 6×6 (اصطلاح y نصف-مفتوح ⇒ 6×5 فعلياً): يُفرَغ كلياً:
    const six = buildBubbleZoneMask(geo({ polygon: [[10, 10], [15, 10], [15, 15], [10, 15]] }), 40, 40)!;
    expect(six).not.toBeNull();
    expect(countMaskPixels(six)).toBe(0); // MASK_EMPTY عند المنادي — لا قناع معدوم هنا
    // ختم 8×7 (مضلع 8×8): يُفرَغ كلياً:
    const eight = buildBubbleZoneMask(geo({ polygon: [[10, 10], [17, 10], [17, 17], [10, 17]] }), 40, 40)!;
    expect(eight).not.toBeNull();
    expect(countMaskPixels(eight)).toBe(0);
    // ختم 9×9 (ymax=19 يعطي الصف التاسع): بكسل واحد يبقى — (14,14):
    const nine = buildBubbleZoneMask(geo({ polygon: [[10, 10], [18, 10], [18, 19], [10, 19]] }), 40, 40)!;
    expect(countMaskPixels(nine)).toBe(1);
    expect(maskAt(nine, 14, 14)).toBe(255);
    expect(maskAt(nine, 13, 14)).toBe(0);
    expect(maskAt(nine, 14, 13)).toBe(0);
  });

  it('canvas-edge-clipping-and-border-neutrality: a polygon beyond the canvas is CLIPPED (never thrown) and erode does NOT eat the canvas borders (out-of-bounds is neutral — OpenCV semantics, PL3-117)', () => {
    // مضلع (-10,-10)-(30,30) على لوحة 40×40: الختم المقصوص [0..30]×[0..29]،
    // والتآكل: الأعمدة 0..3 تبقى (النافذة تمتد يسار اللوحة — محايد) والأعمدة
    // تنتهي عند 26؛ الصفوف كذلك حتى 25 ⇒ [0..26]×[0..25] = 702:
    const clipped = buildBubbleZoneMask(geo({ polygon: [[-10, -10], [30, -10], [30, 30], [-10, 30]] }), 40, 40)!;
    expect(maskEquals(clipped, handRectMask(40, 40, 0, 0, 26, 25))).toBe(true);
    expect(countMaskPixels(clipped)).toBe(702);
    expect(maskAt(clipped, 0, 0)).toBe(255); // زاوية اللوحة — حياد الحد الأيسر/الأعلى
    expect(maskAt(clipped, 26, 25)).toBe(255);
    expect(maskAt(clipped, 27, 25)).toBe(0); // التآكل الداخلي من جهة اليمين
    expect(maskAt(clipped, 26, 26)).toBe(0);

    // مضلع يغطي اللوحة كاملة (20×20): العمودان 0 و19 ينجوان من التآكل (حياد
    // حدود اللوحة) بينما الأسفل يفقد 5 صفات (4 تآكلاً + صف الختم نصف-المفتوح):
    const full = buildBubbleZoneMask(geo({ polygon: [[0, 0], [19, 0], [19, 19], [0, 19]] }), 20, 20)!;
    expect(maskEquals(full, handRectMask(20, 20, 0, 0, 19, 14))).toBe(true);
    expect(countMaskPixels(full)).toBe(300);
    expect(maskAt(full, 0, 0)).toBe(255);
    expect(maskAt(full, 19, 14)).toBe(255);
    expect(maskAt(full, 0, 15)).toBe(0);
  });

  it('eight-region-types-identical: all 8 RegionTypes produce byte-identical zones for the same polygon — ONE pipeline, NO thought-specific erosion (11-13, in contrast to P10)', () => {
    const types: readonly RegionType[] = [
      'dialogue',
      'narration',
      'caption',
      'thought',
      'sfx',
      'small-text',
      'outside-bubble',
      'signature',
    ];
    expect(types).toHaveLength(8);
    const poly = ellipsePolygon(110, 90, 90, 70);
    const dialogueMask = buildBubbleZoneMask(geo({ regionType: 'dialogue', polygon: poly }), 220, 180)!;
    expect(countMaskPixels(dialogueMask)).toBeGreaterThan(0);
    for (const regionType of types) {
      const mask = buildBubbleZoneMask(geo({ regionType, polygon: poly }), 220, 180)!;
      expect(maskEquals(mask, dialogueMask), `${regionType} must equal the dialogue zone for the same polygon (11-13)`).toBe(true);
    }
    // الدبوس المضاد لـP10: «الفكر» لا تآكل إضافياً هنا — خط واحد للأنواع الثمانية:
    const thoughtMask = buildBubbleZoneMask(geo({ regionType: 'thought', polygon: poly }), 220, 180)!;
    expect(maskEquals(thoughtMask, dialogueMask)).toBe(true);
  });
});

// ---------- (12) صفر-شبكة ----------

const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'bubbleCleanup.ts');
const CONTRACT_SOURCE = join(process.cwd(), 'src', 'shared', 'cleaning', 'bubbleCleanup.ts');
const ENGINE_SRC = readFileSync(ENGINE_SOURCE, 'utf8');
const CONTRACT_SRC = readFileSync(CONTRACT_SOURCE, 'utf8');

describe('bubble-cleanup engine core offline: zero-network proofs', () => {
  it('zero-fetch-source-scan: neither the engine nor the contract source calls fetch( or imports any http/net builtin — the traditional path has no network surface (the cloud adapter is the ONLY sanctioned channel)', () => {
    expect(ENGINE_SRC.includes('fetch('), 'src/main/services/cleaning/bubbleCleanup.ts must not call fetch(').toBe(false);
    expect(CONTRACT_SRC.includes('fetch('), 'src/shared/cleaning/bubbleCleanup.ts must not call fetch(').toBe(false);
    // لا استيرادات شبكة في المحرك — الشبكة تسكن المهايئات حصراً:
    const importLines = ENGINE_SRC.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('import'));
    const networkImports = importLines.filter((l) => /from\s+'(node:)?(https?|net|tls|dgram)'/u.test(l));
    expect(networkImports, `no http/net/tls/dgram imports allowed — found: ${networkImports.join(' | ')}`).toEqual([]);
    // الاستيراد الساكن الموثق الوحيد لقناة السحابة (المسار السحابي وحده يلمسه):
    expect(ENGINE_SRC.includes("from '../ai/cleaningInpaint'"), 'the sanctioned static runCleaningInpaint import must stay').toBe(true);
  });
});
