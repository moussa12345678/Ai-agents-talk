// محرك ترميم الخلفية — القلب بلا اتصال — STAGE 05 · PHASE 12 (FR-T5-003 · صف 12).
//
// runBackgroundRestorationCore (src/main/services/cleaning/backgroundRestoration.ts)
// يُختبَر هنا فوق مخازن RgbaImage/MaskBuffer اصطناعية حصراً — صفر شبكة، صفر قاعدة
// بيانات، صفر مرمِّز PNG، صفر ساعة وصفر RNG (كل العطالات بذور/أنماط ثابتة حرفياً).
// المغطى بالترتيب (الحرّاس بأولويتهم الملزمة 12-1..12-5):
//   (1) قانون الأبعاد (أبعاد القناع ضد الصورة، طول zone.data، طول image.rgba — كلها
//       ترمي MASK_DIMS_MISMATCH المصنَّفة بصيغتها الحرفية) ودفاع MASK_EMPTY:zone؛
//   (2) المسار المسطح (flat-fill): خلفية مسطحة حول حلقة نظيفة ⇒ fillColor = وسيط
//       قنوات ناجيي الحلقة، قناع التعبئة = قناع المنطقة كما هو (تعبئة كاملة —
//       القانون 9)، خارج المنطقة بلا تعديل بتّياً (القنوات الأربع)، والندبة داخل
//       المنطقة تُستبدل كلياً؛
//   (3) المسار المتدرج (gradient-fill): منحدر قطري دقيق ⇒ محور a/b من زوايا مدى
//       المنطقة، from/to بنهايتي المحور، والتعبئة ضمن ≤ 2/قناة من المستوى الرياضي
//       الحقيقي عند كل بكسل منطقة؛
//   (4) الرفض الخمسة كلٌّ بعقده: ring-insufficient (عينات الحلقة < 16 — منطقة 1×1
//       بزاوية اللوحة تقصّ الحلقة إلى 12)، ring-pattern (rf ≥ 0.05 — نقش صلب
//       التباين dev=96 على صفوف الحلقة)، ring-structured (رقعة شطرنج ±20 فوق
//       المستوى: بقايا 20 > gradientResTau بعد نجاة بوابتي العدد والنسبة — مع
//       إثبات أن التصنيف يسبق كاشف الدورية: الرقعة دورية طبقة 2 وكانت ستشعل
//       عند 12 لو جرى الكاشف أولاً)، gradient-degenerate (منحدر عمودي خالص فوق
//       منطقة بسماكة بكسل واحد ⇒ كل الزوايا بإسقاط واحد ⇒ a ≡ b)، وring-periodic
//       (قانون 12-4 — العلم المركزي: نقش ناعم التباين dev=18 < outlierTau=48
//       بتغطية 20/1472 ≈ 1.4% لا يرفضه حارس النسبة (rf=0) ولا حراسة البنية
//       (std ≈ 2.1 ≤ 10) ويصطاده الارتباط-الذاتي عند الإزاحة 60 — شبكة نقط
//       طبقة 60 على خلفية مسطحة)؛
//   (5) الترتيب الملزم للحرّاس: بناء يحقق شرطي ring-insufficient (rf ≈ 0.464 > 0.4)
//       وring-pattern (rf ≥ 0.05) معاً بناجين ≥ 16 ⇒ الفائز ring-insufficient حصراً؛
//   (6) استثناء الحماية من العينات (القانون 8): بقعة داكنة داخل الحلقة ترفض
//       المهمة (rf ≈ 0.0725 ≥ 0.05) — وقناع protect فوقها يستبعدها من عينات
//       الحلقة فترجح rf إلى 0 وينجح flat-fill (قيسنا rf قبل/بعد وعدد العينات)؛
//   (7) شكل نتيجة needs-cloud: نسخة جديدة كاملة معزولة الطفرة (الصورة غير ممسوسة
//       بتّياً) والعدميات؛
//   (8) حتمية الدورتين عبر sha256 (مسطحة/متدرجة/رفض دورية) وأن regionType معلوماتي
//       عند القلب (نوعان مختلفان ⇒ ناتج بتّي مطابق)؛
//   (9) صفر-شبكة: خنّاق fetch مسلَّح قبل أول it ومقفول التأكيد في afterAll، ومسح
//       المصدر الساكن (لا fetch( ولا استيرادات http/net — الشبكة تسكن المهايئات
//       حصراً عبر الاستيراد الساكن الموثق runCleaningInpaint).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runBackgroundRestorationCore } from '@main/services/cleaning/backgroundRestoration';
import { BACKGROUND_RESTORATION_BOUNDS, fitBackgroundPlane } from '@shared/cleaning/backgroundRestoration';
import type { RingSample } from '@shared/cleaning/backgroundRestoration';
import { cloneMask, countMaskPixels, createMask, morphBox, stampRect } from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import type { RgbaImage } from '@shared/cleaning/traditional';

// ---------- الخنّاق: مسلَّح قبل أول it، مقفول التأكيد بعد آخرها ----------

beforeAll(() => {
  // أي نداء شبكة — متعمداً أو عرضاً — يرمي فوراً ويفشل الاختبار بصوت عالٍ.
  vi.stubGlobal('fetch', () => {
    throw new Error('ZERO-NETWORK: background-restoration traditional path never hits the network');
  });
});

afterAll(() => {
  // القفل المعلن (مرآة P10/P11): الخنّاق ما يزال مسلَّحاً بعد آخر استدعاء محرك —
  // المسار التقليدي لم يلمس الشبكة إطلاقاً — ثم يُخلى.
  expect(() => globalThis.fetch('https://never.example/zenith')).toThrow(
    /ZERO-NETWORK: background-restoration traditional path never hits the network/,
  );
  vi.unstubAllGlobals();
});

// ---------- بانيات اصطناعية (كتابة Uint8Array خالصة — لا sharp ولا PNG) ----------

type Rgb3 = readonly [number, number, number];

const BG: Rgb3 = [232, 232, 232]; // خلفية العطالات المسطحة (0xE8 — مرآة BG_LIGHT)
const SCAR: Rgb3 = [40, 40, 40]; // الندبة داخل المنطقة (تُستبدل بالتعبئة الكاملة)
const HARD: Rgb3 = [136, 136, 136]; // نقش صلب التباين: dev = 96 عن 232 (> outlierTau 48)
const SOFT: Rgb3 = [214, 214, 214]; // نقش ناعم: dev = 18 عن 232 (< outlierTau 48 — قانون 12-4)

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

/** مستطيل ملوَّن داخل الصورة (بلا قناع — كتابة خام). */
function paintRect(image: RgbaImage, x: number, y: number, w: number, h: number, color: Rgb3): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPx(image, xx, yy, color);
  }
}

/** قناع منطقة مستطيلي (255 داخل [x, x+w) × [y, y+h) — اصطلاح stampRect). */
function rectZone(canvasW: number, canvasH: number, x: number, y: number, w: number, h: number): MaskBuffer {
  const mask = createMask(canvasW, canvasH);
  stampRect(mask, { x, y, w, h }, true);
  return mask;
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

/** كل بكسل خارج المنطقة يجب أن يظل بتّي المطابق (القنوات الأربع كلها). */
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

/**
 * الحلقة الخارجية المرجعية (dilate(zone,3) ∖ dilate(zone,1) ∖ protect) — مبنية
 * محلياً فوق بدائيات المحرر العمومية (cloneMask/morphBox) لا من كود المحرك:
 * تشخيص مسبقات لاختبارات العطالة (مرآة zoneSamplesOf في P11).
 */
function referenceRing(zone: MaskBuffer, protect: readonly MaskBuffer[]): MaskBuffer {
  const outer = cloneMask(zone);
  morphBox(outer, BACKGROUND_RESTORATION_BOUNDS.ringOuterPx, true);
  const inner = cloneMask(zone);
  morphBox(inner, BACKGROUND_RESTORATION_BOUNDS.ringInnerPx, true);
  const ring = createMask(zone.width, zone.height);
  for (let i = 0; i < ring.data.length; i++) {
    if (outer.data[i]! > 0 && inner.data[i]! === 0) ring.data[i] = 255;
  }
  for (const p of protect) {
    for (let i = 0; i < ring.data.length; i++) if (p.data[i]! > 0) ring.data[i] = 0;
  }
  return ring;
}

/** عينات الحلقة كما يجمعها القلب (بكسلات الحلقة × قنوات الصورة). */
function ringSamplesOf(image: RgbaImage, zone: MaskBuffer, protect: readonly MaskBuffer[] = []): RingSample[] {
  const ring = referenceRing(zone, protect);
  const out: RingSample[] = [];
  for (let y = 0; y < ring.height; y++) {
    for (let x = 0; x < ring.width; x++) {
      const i = y * ring.width + x;
      if (ring.data[i]! !== 255) continue;
      out.push({ x, y, r: image.rgba[i * 4]!, g: image.rgba[i * 4 + 1]!, b: image.rgba[i * 4 + 2]! });
    }
  }
  return out;
}

// ---------- العطالات (كل بانية تُعيد نسخة جديدة؛ كل قيمة موثقة بالقياس المسبق) ----------

/**
 * 200×150 مسطحة 232 + ندبة 40×16 داخل المنطقة: المنطقة [60,50,80,50] (80×50 =
 * 4000 بكسلاً) والحلقة 552 عينة نظيفة كلياً (outer 86×56 ∖ inner 82×52).
 */
function flatFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(200, 150, BG);
  paintRect(image, 80, 65, 40, 16, SCAR); // الندبة — داخل المنطقة حصراً
  return { image, zone: rectZone(200, 150, 60, 50, 80, 50) };
}

/**
 * 160×160 منحدر قطري دقيق R = round(120 + 0.25Δx + 0.25Δy) (G=B=180 ثابتتان) +
 * ندبة 30×10 داخل المنطقة: المنطقة [20,20,120,120] (14,400 بكسلاً) والحلقة 992
 * عينة على مدى [17..142]² (126²−122²).
 */
function gradientFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(160, 160, [0, 0, 0]);
  for (let y = 0; y < 160; y++) {
    for (let x = 0; x < 160; x++) {
      const r = Math.max(0, Math.min(255, Math.round(120 + 0.25 * (x - 20) + 0.25 * (y - 20))));
      setPx(image, x, y, [r, 180, 180]);
    }
  }
  paintRect(image, 60, 60, 30, 10, SCAR); // الندبة — داخل المنطقة حصراً
  return { image, zone: rectZone(160, 160, 20, 20, 120, 120) };
}

/**
 * 380×240 مسطحة 232 + شبكة نقط ناعمة (dev=18) طبقة 60 على صفوف الحلقة الأربعة
 * فقط: المنطقة [40,90,300,60]، الحلقة 1472 عينة (306×66 ∖ 302×62) والنقاط
 * 20 بكسلاً (5 نقاط × 4 صفوف عند x = 67,127,187,247,307 وy = 87,88,151,152)
 * — تغطية 1.36%: قانون 12-4 (الحارس النسبي أعمى والارتباط-الذاتي يصطاد).
 */
function periodicFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(380, 240, BG);
  for (const y of [87, 88, 151, 152]) {
    for (let x = 67; x <= 307; x += 60) setPx(image, x, y, SOFT);
  }
  return { image, zone: rectZone(380, 240, 40, 90, 300, 60) };
}

/**
 * 200×150 مسطحة 232 + نقش صلب (dev=96) متناظر على صفوف الحلقة الأربعة:
 * مقاطع 9 بكسل عند x ∈ [62..70] ∪ [129..137] (متناظرة حول 99.5) ⇒ 72 مرفوضاً
 * من 552 ⇒ rf ≈ 0.1304 ∈ [0.05, 0.4) ⇒ ring-pattern.
 */
function patternFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(200, 150, BG);
  for (const y of [47, 48, 101, 102]) {
    paintRect(image, 62, y, 9, 1, HARD);
    paintRect(image, 129, y, 9, 1, HARD);
  }
  return { image, zone: rectZone(200, 150, 60, 50, 80, 50) };
}

/**
 * 200×150 مسطحة 232 + نقش صلب بكثافة أعلى: مقاطع 32 بكسل عند x ∈ [57..88] ∪
 * [111..142] (متناظرة حول 99.5) على صفوف الحلقة ⇒ 256 مرفوضاً من 552 ⇒
 * rf ≈ 0.4638 > 0.4 مع 296 ناجياً ≥ 16 — شرطا ring-insufficient وring-pattern
 * معاً: بناء ترتيب الحرّاس.
 */
function orderFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(200, 150, BG);
  for (const y of [47, 48, 101, 102]) {
    paintRect(image, 57, y, 32, 1, HARD);
    paintRect(image, 111, y, 32, 1, HARD);
  }
  return { image, zone: rectZone(200, 150, 60, 50, 80, 50) };
}

/**
 * 200×150 رقعة شطرنج كاملة (±20 حول 232: 252/212): الحلقة كلها بنية — بقايا 20
 * > gradientResTau 4 بعد نجاة بوابتي العدد (rf=0 إذ 20 ≤ 48) والنسبة ⇒ فشل
 * التصنيف ⇒ ring-structured. (الرقعة دورية بطبقة 2 أيضاً — إثبات أن التصنيف
 * يسبق كاشف 12-4: لو جرى الكاشف أولاً لاشتعل عند الإزاحة 12.)
 */
function structuredFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(200, 150, BG);
  for (let y = 0; y < 150; y++) {
    for (let x = 0; x < 200; x++) setPx(image, x, y, (x + y) % 2 === 0 ? [252, 252, 252] : [212, 212, 212]);
  }
  return { image, zone: rectZone(200, 150, 60, 50, 80, 50) };
}

/**
 * 200×160 منحدر عمودي خالص c = 40+2y فوق منطقة بسماكة بكسل واحد [60,75,100,1]:
 * الملاءمة متدرجة تامة (span 12 > 4) لكن كل زوايا مدى المنطقة بإسقاط واحد على
 * الاتجاه (0, 2) ⇒ a ≡ b ⇒ gradient-degenerate. الحلقة 436 عينة (outer 106×7 ∖
 * inner 102×3).
 */
function degenerateFixture(): { image: RgbaImage; zone: MaskBuffer } {
  const image = solidImage(200, 160, [0, 0, 0]);
  for (let y = 0; y < 160; y++) {
    for (let x = 0; x < 200; x++) setPx(image, x, y, [40 + 2 * y, 40 + 2 * y, 40 + 2 * y]);
  }
  return { image, zone: rectZone(200, 160, 60, 75, 100, 1) };
}

/**
 * 30×30 مسطحة 232 مع منطقة 1×1 بزاوية اللوحة: القصّ يقلّص الحلقة إلى 12 عينة
 * (outer 4×4 ∖ inner 2×2) < ringMinSamples 16 ⇒ ring-insufficient.
 */
function insufficientFixture(): { image: RgbaImage; zone: MaskBuffer } {
  return { image: solidImage(30, 30, BG), zone: rectZone(30, 30, 0, 0, 1, 1) };
}

/**
 * 200×150 مسطحة 232 + بقعة صلبة 40×2 داخل صفوف الحلقة العلوية ([80..99]×{47,48})
 * وقناع حماية [78,45,26,8] يغطيها: بدون الحماية rf = 40/552 ≈ 0.0725 ≥ 0.05
 * (ring-pattern)؛ معها تُستبعد البقعة (وعقلتان جانبيتان) من العينات فتصبح
 * الحلقة 500 نظيفة ⇒ flat-fill (القانون 8 — قيسنا rf قبل/بعد).
 */
function protectFixture(): { image: RgbaImage; zone: MaskBuffer; protect: MaskBuffer } {
  const image = solidImage(200, 150, BG);
  paintRect(image, 80, 47, 20, 2, [40, 40, 40]); // البقعة — داخل الحلقة حصراً
  return {
    image,
    zone: rectZone(200, 150, 60, 50, 80, 50),
    protect: rectZone(200, 150, 78, 45, 26, 8),
  };
}

// ---------- (1) قانون الأبعاد + المنطقة الفارغة ----------

describe('background-restoration engine core offline: dims law and empty zone', () => {
  it('zone-dims-mismatch: zone width/height different from the image throws the classified code — width and height variants, no silent resize', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    await expect(
      runBackgroundRestorationCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runBackgroundRestorationCore({ image, zone: rectZone(8, 5, 0, 0, 8, 5), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:8x5vs8x6$/);
  });

  it('zone-bytes-law: zone.data length != width*height throws MASK_DIMS_MISMATCH:zone.data=<len>,expected=<w*h>', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    const shortZone: MaskBuffer = { width: 8, height: 6, data: new Uint8Array(47) };
    await expect(
      runBackgroundRestorationCore({ image, zone: shortZone, protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:zone\.data=47,expected=48$/);
  });

  it('image-bytes-law: image.rgba length != width*height*4 throws MASK_DIMS_MISMATCH:image.rgba=<len>,expected=<w*h*4>', async () => {
    const badImage: RgbaImage = { width: 8, height: 6, rgba: new Uint8Array(100) };
    await expect(
      runBackgroundRestorationCore({ image: badImage, zone: rectZone(8, 6, 0, 0, 8, 6), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:image\.rgba=100,expected=192$/);
  });

  it('mask-empty: a valid-dims all-zero zone throws MASK_EMPTY:zone', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    await expect(
      runBackgroundRestorationCore({ image, zone: createMask(8, 6), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
  });
});

// ---------- (2) المسار المسطح ----------

describe('background-restoration engine core offline: flat route', () => {
  it('flat-happy: flat background around a clean 552-px ring => flat-fill with the survivors median; fillMask === zone (full replacement), the interior scar repainted, byte-identical outside, affectedPx = zone px', async () => {
    const { image, zone } = flatFixture();
    expect(countMaskPixels(zone)).toBe(4000); // 80×50
    // مكنة العطالة: حلقة 552 عينة نظيفة كلياً (المقياس المرجعي المحلي):
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(552);
    const pass0 = fitBackgroundPlane(ringSamples);
    expect(pass0.ok).toBe(true);
    expect(pass0.kind).toBe('flat');
    expect(pass0.rejectedFrac).toBe(0);
    expect(pass0.sampleCount).toBe(552);

    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: 232, g: 232, b: 232 }); // وسيط قنوات الناجين — الخلفية النقية
    expect(res.gradient).toBeNull();
    expect(res.reason).toBeNull();
    expect(res.affectedPx).toBe(4000);
    expect(res.affectedPx).toBe(countMaskPixels(zone));
    expect(maskEquals(res.fillMask!, zone)).toBe(true); // التعبئة الكاملة — قناع المنطقة كما هو (القانون 9)

    // شكل تدقيق الحلقة: العينات/الناجون/الرفض/الدورية كلها صادقة:
    expect(res.ring).toEqual({
      samples: 552,
      survivors: 552,
      rejectedFrac: 0,
      periodic: { periodic: false, lag: null, strength: 0 },
    });

    // داخل المنطقة: اللون الفريد معتم — بما فيه قلب الندبة:
    const wrong: string[] = [];
    for (let i = 0; i < zone.data.length; i++) {
      if (zone.data[i]! !== 255) continue;
      for (let k = 0; k < 3; k++) {
        if (res.out.rgba[i * 4 + k] !== 232) wrong.push(`px#${i}.ch${k}=${res.out.rgba[i * 4 + k]!}`);
      }
      if (res.out.rgba[i * 4 + 3]! !== 255) wrong.push(`px#${i}.alpha=${res.out.rgba[i * 4 + 3]!}`);
    }
    expect(wrong, `the whole zone must be repainted to the ring median — first: ${wrong[0] ?? 'none'}`).toEqual([]);
    expect(pxAt(res.out, 100, 72)).toEqual([232, 232, 232, 255]); // قلب الندبة اختفى
    // الندبة كانت داخل المنطقة حصراً — فالأصل خارجها بتّي المطابق:
    expectUntouchedOutsideZone(image, res.out, zone);
  }, 90000);

  it('regiontype-informational: dialogue vs sfx over the same fixture => byte-identical out and identical descriptors (regionType is audit metadata at the core)', async () => {
    const a = await runBackgroundRestorationCore({ ...flatFixture(), protect: [], regionType: 'dialogue' });
    const b = await runBackgroundRestorationCore({ ...flatFixture(), protect: [], regionType: 'sfx' });
    expect(sha256Hex(b.out.rgba)).toBe(sha256Hex(a.out.rgba));
    expect(b.route).toBe(a.route);
    expect(b.fillColor).toEqual(a.fillColor);
    expect(b.ring).toEqual(a.ring);
  }, 90000);
});

// ---------- (3) مسار التدرج ----------

describe('background-restoration engine core offline: gradient route', () => {
  it('gradient-happy: exact diagonal plane R = 120 + 0.25dx + 0.25dy over a 992-px ring => gradient-fill; a/b = zone-extent corners, from/to = ramp ends, fill within 2/channel of the true plane everywhere in the zone', async () => {
    const { image, zone } = gradientFixture();
    expect(countMaskPixels(zone)).toBe(14400); // 120×120
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(992); // 126²−122²
    const pass0 = fitBackgroundPlane(ringSamples);
    expect(pass0.ok).toBe(true);
    expect(pass0.kind).toBe('gradient'); // مدى الحلقة = 0.25·125 + 0.25·125 = 62.5 > 4
    expect(pass0.rejectedFrac).toBe(0);

    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(res.route).toBe('gradient-fill');
    expect(res.fillColor).toBeNull();
    expect(res.reason).toBeNull();
    expect(res.gradient).not.toBeNull();
    // الاتجاه السائد قطري ⇒ a/b زاويتا مدى المنطقة بأدنى/أقصى إسقاط:
    expect(res.gradient!.a).toEqual({ x: 20, y: 20 });
    expect(res.gradient!.b).toEqual({ x: 139, y: 139 });
    // from/to = المستوى عند الزاويتين مقرَّباً (120 و180+0.25·238 = 179.6 ⇒ 180)؛
    // قناتا G/B ثابتتان (180) فتنقآن 180 بتّياً:
    expect(res.gradient!.from).toEqual({ r: 120, g: 180, b: 180 });
    expect(res.gradient!.to).toEqual({ r: 180, g: 180, b: 180 });
    expect(res.affectedPx).toBe(14400);
    expect(maskEquals(res.fillMask!, zone)).toBe(true);
    expect(res.ring.samples).toBe(992);
    expect(res.ring.survivors).toBe(992);
    expect(res.ring.rejectedFrac).toBe(0);
    expect(res.ring.periodic.periodic).toBe(false); // بقايا التقريب ≤ 0.5 — دون أرضية الرؤية

    // التطابق البتّي خارج المنطقة:
    expectUntouchedOutsideZone(image, res.out, zone);

    // داخل المنطقة: التعبئة تقارب المستوى الرياضي الحقيقي (≤ 2/قناة) عند كل
    // بكسل — بما فيه منطقة الندبة (إثبات الاستبدال الكامل):
    let maxDev = 0;
    const offenders: string[] = [];
    for (let y = 0; y < 160; y++) {
      for (let x = 0; x < 160; x++) {
        const i = y * 160 + x;
        if (zone.data[i]! !== 255) continue;
        const expected = Math.round(120 + 0.25 * (x - 20) + 0.25 * (y - 20));
        for (let k = 0; k < 3; k++) {
          const dev = Math.abs(res.out.rgba[i * 4 + k]! - (k === 0 ? expected : 180));
          if (dev > maxDev) maxDev = dev;
          if (dev > 2) offenders.push(`(x=${x},y=${y}).ch${k}: ${res.out.rgba[i * 4 + k]!} vs ${k === 0 ? expected : 180}`);
        }
      }
    }
    expect(offenders, `gradient fill must stay within 2/channel of the clean plane — first: ${offenders[0] ?? 'none'}`).toEqual([]);
    expect(maxDev).toBeLessThanOrEqual(2);
    expect(maxDev).toBe(1); // دبوس القياس — خطأ تقريب المحور على هذه العطالة
  }, 90000);
});

// ---------- (4) الرفض الخمسة — كلٌّ بعقده ----------

describe('background-restoration engine core offline: the five honest refusals', () => {
  it('ring-insufficient: a 1x1 corner zone clips the ring to 12 samples (< ringMinSamples 16) => needs-cloud ring-insufficient with the honest audit shape', async () => {
    const { image, zone } = insufficientFixture();
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(12); // outer 4×4 ∖ inner 2×2 بعد قصّ الزاوية
    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-insufficient');
    expect(res.ring.samples).toBe(12);
    expect(res.ring.survivors).toBe(12); // العينات كلها نظيفة — الرسوب بالعدد حصراً
    expect(res.ring.rejectedFrac).toBe(0);
    expect(res.ring.periodic).toEqual({ periodic: false, lag: null, strength: 0 });
    expect(res.affectedPx).toBe(0);
    expect(res.fillMask).toBeNull();
    expect(res.fillColor).toBeNull();
    expect(res.gradient).toBeNull();
    expect(bytesEqual(res.out.rgba, image.rgba), 'refusal out must be a byte-identical clone').toBe(true);
  }, 90000);

  it('ring-pattern: hard-contrast segments (dev=96) on the ring rows => 72 of 552 rejected, rf ≈ 0.1304 >= 0.05 (and < 0.4, survivors 480) => needs-cloud ring-pattern', async () => {
    const { image, zone } = patternFixture();
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(552);
    const pass0 = fitBackgroundPlane(ringSamples);
    expect(pass0.rejectedFrac).toBeCloseTo(72 / 552, 10); // ≈ 0.1304 — داخل نافذة النقش
    expect(pass0.sampleCount).toBe(480); // ناجون كثرة — بوابة النسبة هي التي أطلقت

    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-pattern');
    expect(res.ring.samples).toBe(552);
    expect(res.ring.survivors).toBe(480);
    expect(res.ring.rejectedFrac).toBeCloseTo(72 / 552, 10);
    expect(res.ring.rejectedFrac).toBeGreaterThanOrEqual(BACKGROUND_RESTORATION_BOUNDS.patternGuardRejectFrac);
    expect(res.affectedPx).toBe(0);
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);

  it('ring-structured: a +/-20 checkerboard ring (residual 20 > gradientResTau, nothing rejected: 20 <= 48) => needs-cloud ring-structured — and classification PRECEDES the 12-4 detector (the checkerboard is pitch-2 periodic and would ignite at lag 12)', async () => {
    const { image, zone } = structuredFixture();
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(552);
    const pass0 = fitBackgroundPlane(ringSamples);
    expect(pass0.ok).toBe(false);
    expect(pass0.kind).toBe('unreliable'); // فشل التصنيف: متوسط البقايا 20 > 4
    expect(pass0.rejectedFrac).toBe(0); // rf=0 — بوابتا (أ)/(ب) نجتا
    expect(pass0.sampleCount).toBe(552);

    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-structured'); // التصنيف قبل الدورية — لا ring-periodic
    expect(res.ring.samples).toBe(552);
    expect(res.ring.survivors).toBe(552);
    expect(res.ring.rejectedFrac).toBe(0);
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);

  it('gradient-degenerate: a pure VERTICAL ramp over a 1px-tall zone => every zone corner projects equally onto (0, 2) => a ≡ b => needs-cloud gradient-degenerate (the plane itself is a clean gradient: span 12 > 4)', async () => {
    const { image, zone } = degenerateFixture();
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(436); // outer 106×7 ∖ inner 102×3
    const pass0 = fitBackgroundPlane(ringSamples);
    expect(pass0.ok).toBe(true);
    expect(pass0.kind).toBe('gradient'); // c = 40+2y مضبوطة: المدى 2·6 = 12 > 4
    expect(pass0.rejectedFrac).toBe(0);

    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('gradient-degenerate');
    expect(res.ring.samples).toBe(436);
    expect(res.ring.rejectedFrac).toBe(0);
    expect(res.affectedPx).toBe(0);
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);

  it('ring-periodic-12-4: a soft-contrast dot grid (dev=18 < outlierTau 48, coverage 20/1472 ≈ 1.4%) keeps the ratio guard BLIND (rf=0) and the structured guard quiet (std ≈ 2.1 <= 10) — ONLY the 12-4 autocorrelation catches it: periodic === true at lag 60 => needs-cloud ring-periodic', async () => {
    const { image, zone } = periodicFixture();
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(1472); // 306×66 ∖ 302×62
    // المكنة المصمَّمة تُثبَت أولاً: كل حارس سابق أعمى عن النقش الناعم —
    const pass0 = fitBackgroundPlane(ringSamples);
    expect(pass0.ok).toBe(true);
    expect(pass0.kind).toBe('flat'); // متوسط البقايا ≈ 0.48 ≤ 4 والمدى ≈ 0
    expect(pass0.rejectedFrac).toBe(0); // dev 18 < 48 — حارس النسبة لا يرى شيئاً
    expect(pass0.sampleCount).toBe(1472); // ناجون كثرة
    // (وحراسة بنية الناجين: std = 18·sqrt(0.0136·0.986) ≈ 2.08 ≤ 10 — هادئة.)

    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'sfx' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-periodic'); // قانون 12-4 — الارتباط-الذاتي حصراً
    expect(res.ring.samples).toBe(1472);
    expect(res.ring.survivors).toBe(1472);
    expect(res.ring.rejectedFrac).toBe(0);
    expect(res.ring.periodic.periodic).toBe(true);
    expect(res.ring.periodic.lag).toBe(60); // طبقة النقش حرفياً (داخل النطاق [12,64])
    expect(res.ring.periodic.strength).toBeGreaterThan(0.75);
    expect(res.ring.periodic.strength).toBeCloseTo(0.8, 1); // ≈ 0.80 (مرآة BG-13: 0.785)
    expect(res.affectedPx).toBe(0);
    expect(res.fillMask).toBeNull();
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);
});

// ---------- (5) الترتيب الملزم للحرّاس ----------

describe('background-restoration engine core offline: the mandatory guard order', () => {
  it('insufficient-before-pattern: a build satisfying BOTH guard conditions (rf ≈ 0.4638 > 0.4 with 296 survivors >= 16, so rf >= 0.05 too) refuses with ring-insufficient — the reliability gate precedes the pattern guard', async () => {
    const { image, zone } = orderFixture();
    const ringSamples = ringSamplesOf(image, zone);
    expect(ringSamples).toHaveLength(552);
    const pass0 = fitBackgroundPlane(ringSamples);
    expect(pass0.sampleCount).toBe(296); // ناجون كثرة — ليست بوابة العدد
    expect(pass0.rejectedFrac).toBeCloseTo(256 / 552, 10); // ≈ 0.4638 > 0.4
    expect(pass0.rejectedFrac).toBeGreaterThan(BACKGROUND_RESTORATION_BOUNDS.ringMaxRejectFrac);
    expect(pass0.rejectedFrac).toBeGreaterThanOrEqual(BACKGROUND_RESTORATION_BOUNDS.patternGuardRejectFrac); // شرط النقش متحقق كذلك

    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-insufficient'); // الفائز بالأولوية — ليس ring-pattern
    expect(res.ring.survivors).toBe(296);
    expect(res.ring.rejectedFrac).toBeCloseTo(256 / 552, 10);
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
  }, 90000);
});

// ---------- (6) استثناء الحماية من العينات (القانون 8) ----------

describe('background-restoration engine core offline: protect exclusion from ring samples (law 8)', () => {
  it('protect-excludes-ring-samples: a dark blot inside the ring refuses at rf ≈ 0.0725 (ring-pattern) — a protect mask over it removes exactly those samples (552 => 500), rf drops to 0 and the SAME image flat-fills: rf measured before AND after', async () => {
    const { image, zone, protect } = protectFixture();
    // قبل: البقعة داخل العينات ⇒ 40 مرفوضاً من 552:
    const beforeSamples = ringSamplesOf(image, zone);
    expect(beforeSamples).toHaveLength(552);
    const before = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'dialogue' });
    expect(before.route).toBe('needs-cloud');
    expect(before.reason).toBe('ring-pattern');
    expect(before.ring.samples).toBe(552);
    expect(before.ring.rejectedFrac).toBeCloseTo(40 / 552, 10); // ≈ 0.0725 ≥ 0.05

    // بعد: الحماية تستبعد بقع العينات (52 بكسل حلقة تحت القناع) ⇒ 500 نظيفة:
    const afterSamples = ringSamplesOf(image, zone, [protect]);
    expect(afterSamples).toHaveLength(500);
    const after = await runBackgroundRestorationCore({ image, zone, protect: [protect], regionType: 'dialogue' });
    expect(after.route).toBe('flat-fill'); // القرار للمستخدم انقلب نجاحاً باستبعاد الحماية
    expect(after.ring.samples).toBe(500);
    expect(after.ring.rejectedFrac).toBe(0);
    expect(after.fillColor).toEqual({ r: 232, g: 232, b: 232 });
    expect(after.affectedPx).toBe(4000);
    // قناع الحماية نفسه لم يُخدش خارج المنطقة (التعبئة داخل المنطقة حصراً):
    expectUntouchedOutsideZone(image, after.out, zone);
  }, 90000);
});

// ---------- (7) شكل نتيجة needs-cloud ----------

describe('background-restoration engine core offline: needs-cloud result contract', () => {
  it('needs-cloud-shape: the 12-4 refusal returns a fresh mutation-isolated clone — out !== input buffer yet byte-equal, all descriptors null/zero, reason set, dims kept', async () => {
    const { image, zone } = periodicFixture();
    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'sfx' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-periodic');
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

// ---------- (8) الحتمية ----------

describe('background-restoration engine core offline: determinism', () => {
  it('double-run-sha256: freshly built fixtures => identical out.rgba/fillMask sha256 and descriptors — flat, gradient and periodic-refusal paths', async () => {
    // المسار المسطح:
    const flatA = await runBackgroundRestorationCore({ ...flatFixture(), protect: [], regionType: 'dialogue' });
    const flatB = await runBackgroundRestorationCore({ ...flatFixture(), protect: [], regionType: 'dialogue' });
    expect(sha256Hex(flatA.out.rgba)).toBe(sha256Hex(flatB.out.rgba));
    expect(sha256Hex(flatA.fillMask!.data)).toBe(sha256Hex(flatB.fillMask!.data));
    expect(flatA.route).toBe(flatB.route);
    expect(flatA.affectedPx).toBe(flatB.affectedPx);
    expect(flatA.fillColor).toEqual(flatB.fillColor);

    // مسار التدرج:
    const gradA = await runBackgroundRestorationCore({ ...gradientFixture(), protect: [], regionType: 'dialogue' });
    const gradB = await runBackgroundRestorationCore({ ...gradientFixture(), protect: [], regionType: 'dialogue' });
    expect(sha256Hex(gradA.out.rgba)).toBe(sha256Hex(gradB.out.rgba));
    expect(gradA.gradient).toEqual(gradB.gradient);

    // مسار الرفض الدوري (نسخة جديدة بتطابق بتّي):
    const cloudA = await runBackgroundRestorationCore({ ...periodicFixture(), protect: [], regionType: 'sfx' });
    const cloudB = await runBackgroundRestorationCore({ ...periodicFixture(), protect: [], regionType: 'sfx' });
    expect(sha256Hex(cloudA.out.rgba)).toBe(sha256Hex(cloudB.out.rgba));
    expect(cloudA.reason).toBe(cloudB.reason);
    expect(cloudA.ring).toEqual(cloudB.ring);
  }, 90000);
});

// ---------- (9) صفر-شبكة ----------

const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'backgroundRestoration.ts');
const CONTRACT_SOURCE = join(process.cwd(), 'src', 'shared', 'cleaning', 'backgroundRestoration.ts');
const ENGINE_SRC = readFileSync(ENGINE_SOURCE, 'utf8');
const CONTRACT_SRC = readFileSync(CONTRACT_SOURCE, 'utf8');

describe('background-restoration engine core offline: zero-network proofs', () => {
  it('zero-fetch-source-scan: neither the engine nor the contract source calls fetch( or imports any http/net builtin — the traditional path has no network surface (the cloud adapter is the ONLY sanctioned channel)', () => {
    expect(ENGINE_SRC.includes('fetch('), 'src/main/services/cleaning/backgroundRestoration.ts must not call fetch(').toBe(false);
    expect(CONTRACT_SRC.includes('fetch('), 'src/shared/cleaning/backgroundRestoration.ts must not call fetch(').toBe(false);
    // لا استيرادات شبكة في المحرك — الشبكة تسكن المهايئات حصراً:
    const importLines = ENGINE_SRC.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('import'));
    const networkImports = importLines.filter((l) => /from\s+'(node:)?(https?|net|tls|dgram)'/u.test(l));
    expect(networkImports, `no http/net/tls/dgram imports allowed — found: ${networkImports.join(' | ')}`).toEqual([]);
    // الاستيراد الساكن الموثق الوحيد لقناة السحابة (المسار السحابي وحده يلمسه):
    expect(ENGINE_SRC.includes("from '../ai/cleaningInpaint'"), 'the sanctioned static runCleaningInpaint import must stay').toBe(true);
  });
});
