// الطبقة الوحدوية النقية لجبر الفضاءات السبعة (page/image/display/canvas/crop/provider)
// STAGE 05 · PHASE 06 (FR-T5-006) — اختبار سطح geometry.ts الحقيقي: الثوابت مثبتة
// بمصادرها (store.ts / importService.ts عبر readFileSync — سابقة تثبيت المصدر)؛
// الجولات الكاملة دقيقة للتكبيرات الصحيحة وبرخصة ROUNDTRIP_EPS_PX للكسرية؛
// التثبيت نصف-الأعلى عند حدود التنقيط حصراً؛ المضلعات بساذرلاند-هودجمان
// والمساحة الموقّعة؛ إعادة الإرساء بلا تحوير للمدخلات؛ التبليط حرفية KŌMA بأمثلة
// محسوبة ومتغيرات شاملة — والسالبات تصنَّف بسلوكها (رمي عربي أو null) لا بمضمون
// رسائل نصية.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GEOMETRY_BOUNDS_EPS_PX,
  GEOMETRY_VERSION,
  MAX_IMAGE_SIDE_PX,
  ROUNDTRIP_EPS_PX,
  SNAP_EPS_PX,
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  assertDisplayImageConsistency,
  assertValidViewport,
  bboxFromPolygon,
  canvasToDisplay,
  canvasToImageBox,
  clipBoxToSource,
  clipPolygonToBBox,
  cropBoxToImageBox,
  cropToImage,
  displayToCanvas,
  displayToImage,
  displayToImageBox,
  imageBoxToCropBox,
  imageBoxToProviderPercent,
  imageToCanvasBox,
  imageToCrop,
  imageToDisplay,
  imageToDisplayBox,
  imageToPage,
  isZoomInvariant,
  pageToImage,
  planTileGeometry,
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  polygonFromBBox,
  providerPercentToImageBox,
  reAnchorOnCrop,
  reAnchorOnResize,
  scalePolygon,
  snapBox,
  snapPixel,
  snapPoint,
  translatePolygon,
} from '@shared/cleaning/geometry';
import type { ViewportState, VersionTransform } from '@shared/cleaning/geometry';
import type { BBox } from '@shared/domain/types';
import type { CoordinateSpace, ImageVersionRef, MaskGeometry } from '@shared/cleaning/model';
import { BBOX_BOUNDS_EPS_PX } from '@shared/cleaning/validation';

const STORE_SRC = join(process.cwd(), 'src', 'renderer', 'state', 'store.ts');
const IMPORT_SRC = join(process.cwd(), 'src', 'main', 'services', 'import', 'importService.ts');

/** مرساة الأصل البكر v0 — علاقة صفحة↔صورة هوية بلا تحويل صريح */
const ANCHOR_ORIG: ImageVersionRef = {
  pageId: 'pg_1', lineage: 'original', version: 0,
  contentHash: 'a1b2c3d4e5f60718', width: 1800, height: 2600,
};
/** مرساة مشتقة (clean v3) — تستلزم تحويلاً صريحاً وإلا رُفعت بصوت عالٍ */
const NEXT_REF: ImageVersionRef = {
  pageId: 'pg_1', lineage: 'clean', version: 3,
  contentHash: 'deadbeefdeadbeef', width: 900, height: 1300,
};
/** هندسة قناع مثابر بفضاء الصفحة — مربعة 80×40 عند (100,200) */
const GEO_PAGE: MaskGeometry = {
  bbox: { x: 100, y: 200, w: 80, h: 40 },
  polygon: [[100, 200], [180, 200], [180, 240], [100, 240]],
  sourceWidth: 1800, sourceHeight: 2600, space: 'page',
};

/** أقصى انحراف مطلق بين نقطتين */
function ptErr(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** أقصى انحراف مطلق بين صندوقين (الحقول الأربعة) */
function boxErr(a: BBox, b: BBox): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h));
}

// ---------- الثوابت والفضاءات السبعة ----------
describe('هندسة التنظيف: الثوابت والفضاءات السبعة', () => {
  it('geometry-constants-parity: قيم المتجر/الاستيراد/التحقق مثبتة بمصادرها الحرفية', () => {
    // تكبير المتجر — أرضية/سقف/افتراضي
    expect(ZOOM_MIN).toBe(0.08);
    expect(ZOOM_MAX).toBe(4);
    expect(ZOOM_DEFAULT).toBe(0.6);
    // تثبيت المصدر: القيم الحرفية وتعبيرة الحصر تسكن store.ts حرفياً
    const storeSrc = readFileSync(STORE_SRC, 'utf8');
    expect(storeSrc).toContain('zoom: 0.6');
    expect(storeSrc).toContain('Math.min(4, Math.max(0.08, zoom))');
    // تكافؤ قيمي مع validation — دون استيراد بين الوحدتين
    expect(GEOMETRY_BOUNDS_EPS_PX).toBe(BBOX_BOUNDS_EPS_PX);
    expect(BBOX_BOUNDS_EPS_PX).toBe(1);
    // أقصى ضلع استيراد — مثبت بمصدر importService حرفياً
    expect(MAX_IMAGE_SIDE_PX).toBe(12000);
    const importSrc = readFileSync(IMPORT_SRC, 'utf8');
    expect(importSrc).toContain('maxImageSidePx: 12000');
    // سماحيات الوحدة نفسها + ختم الإصدار
    expect(SNAP_EPS_PX).toBe(0.5);
    expect(ROUNDTRIP_EPS_PX).toBe(1);
    expect(GEOMETRY_VERSION).toBe('coord:v1');
  });

  it('coordinate-spaces-saturation: الفضاءات السبعة تُشبع الاتحاد — أي انزياح يكسر tsc', () => {
    const ALL_SPACES = [
      'page', 'image', 'display', 'canvas', 'zoom', 'crop', 'provider',
    ] as const satisfies readonly CoordinateSpace[];
    // سجل حرفيّ المفاتيح = الاتحاد بالضبط: نقص مفتاح أو زيادته خطأ ترجمة
    const SPACE_RECORD: Record<CoordinateSpace, true> = {
      page: true, image: true, display: true, canvas: true, zoom: true, crop: true, provider: true,
    };
    expect(ALL_SPACES).toHaveLength(7);
    expect(new Set(ALL_SPACES).size).toBe(7); // لا تكرار
    expect(Object.keys(SPACE_RECORD).sort()).toEqual([...ALL_SPACES].sort());
    for (const s of ALL_SPACES) {
      expect(Object.prototype.hasOwnProperty.call(SPACE_RECORD, s), s).toBe(true);
    }
  });
});

// ---------- جولات العرض والكانفس ----------
describe('هندسة التنظيف: جولات العرض والكانفس', () => {
  it('image-display-roundtrip-integer-exact: تكبيرات {2,3,4} بإزاحة صحيحة — جولة كاملة دقيقة بالبايت', () => {
    const PTS: readonly { x: number; y: number }[] = [
      { x: 0, y: 0 }, { x: 123, y: 456 }, { x: 1024, y: 2048 }, { x: 7, y: 13 },
    ];
    const BOXES: readonly BBox[] = [{ x: 10, y: 20, w: 300, h: 400 }, { x: 0, y: 0, w: 1, h: 1 }];
    for (const zoom of [2, 3, 4]) {
      const vp: ViewportState = { zoom, panX: 40, panY: -60, dpr: 1 };
      for (const p of PTS) {
        expect(displayToImage(imageToDisplay(p, vp), vp), `zoom=${zoom} p=${p.x},${p.y}`).toEqual(p);
      }
      for (const b of BOXES) {
        expect(displayToImageBox(imageToDisplayBox(b, vp), vp), `zoom=${zoom} box=${b.w}x${b.h}`).toEqual(b);
      }
    }
  });

  it('image-display-roundtrip-fractional-eps: الكسري 0.6 وسلاسل ×1.2ⁿ وإزاحة سالبة — ضمن ROUNDTRIP_EPS_PX', () => {
    // جدول كسري مجمّد: 0.6×1.2ⁿ لخمس درجات
    const FRAC_ZOOMS = [0.6, 0.72, 0.864, 1.0368, 1.24416];
    const PTS: readonly { x: number; y: number }[] = [{ x: 173, y: 941 }, { x: 0.7, y: -12.3 }];
    const BOX: BBox = { x: 37.25, y: 118.5, w: 640.75, h: 321.125 };
    for (const zoom of FRAC_ZOOMS) {
      const vp: ViewportState = { zoom, panX: -120.5, panY: 88.25, dpr: 1 };
      for (const p of PTS) {
        expect(ptErr(displayToImage(imageToDisplay(p, vp), vp), p), `zoom=${zoom}`).toBeLessThanOrEqual(ROUNDTRIP_EPS_PX);
      }
      expect(boxErr(displayToImageBox(imageToDisplayBox(BOX, vp), vp), BOX), `zoom=${zoom}`).toBeLessThanOrEqual(ROUNDTRIP_EPS_PX);
    }
    // سلسلة قفزات متتالية (image→display→image)ⁿ: الخطأ التراكمي يبقى ضمن الرخصة
    const CHAIN_VP: ViewportState = { zoom: 0.72, panX: -120.5, panY: 88.25, dpr: 1 };
    const start = { x: 911.3, y: 377.7 };
    let p = start;
    for (let hop = 1; hop <= 5; hop++) {
      p = displayToImage(imageToDisplay(p, CHAIN_VP), CHAIN_VP);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y), `hop=${hop}`).toBe(true);
    }
    expect(ptErr(p, start)).toBeLessThanOrEqual(ROUNDTRIP_EPS_PX);
  });

  it('display-canvas-dpr-roundtrip: dpr صحيح دقيق — و1.25/1.5 ≤ بكسل — والسلسلة image→canvas→image ضمن الرخصة', () => {
    const DYADIC_PTS: readonly { x: number; y: number }[] = [{ x: 333.5, y: -12.25 }, { x: 0.125, y: 2.5 }];
    for (const dpr of [1, 2, 3]) {
      const vp: ViewportState = { zoom: 1, panX: 0, panY: 0, dpr };
      for (const p of DYADIC_PTS) {
        expect(canvasToDisplay(displayToCanvas(p, vp), vp), `dpr=${dpr}`).toEqual(p);
      }
    }
    // dpr كسري: ضمن بكسل واحد (السياسة، لا الدقة العائمة الصرفة)
    for (const dpr of [1.25, 1.5]) {
      const vp: ViewportState = { zoom: 1, panX: 0, panY: 0, dpr };
      const p = { x: 100.1, y: 77.7 };
      expect(ptErr(canvasToDisplay(displayToCanvas(p, vp), vp), p), `dpr=${dpr}`).toBeLessThanOrEqual(1);
    }
    // سلسلة image→canvas→image: صحيحة دقيقة، وكسرية ضمن ROUNDTRIP_EPS_PX
    const INT_VP: ViewportState = { zoom: 2, panX: 40, panY: -60, dpr: 3 };
    const intBox: BBox = { x: 10, y: 20, w: 300, h: 400 };
    expect(canvasToImageBox(imageToCanvasBox(intBox, INT_VP), INT_VP)).toEqual(intBox);
    const FRAC_VP: ViewportState = { zoom: 0.6, panX: -30.5, panY: 12.25, dpr: 1.25 };
    const fracBox: BBox = { x: 37.25, y: 118.5, w: 640.75, h: 321.125 };
    expect(boxErr(canvasToImageBox(imageToCanvasBox(fracBox, FRAC_VP), FRAC_VP), fracBox)).toBeLessThanOrEqual(ROUNDTRIP_EPS_PX);
  });
});

// ---------- الصفحة والقصّ والنسب المئوية ----------
describe('هندسة التنظيف: الصفحة والقصّ والنسب المئوية', () => {
  it('page-image-transforms: هوية للأصل البكر — وقياس/قصّ بالاتجاهين — والمشتقة بلا تحويل ترمي', () => {
    const TF_RESIZE: VersionTransform = { kind: 'resize', sx: 1.5, sy: 2 };
    const TF_CROP: VersionTransform = { kind: 'crop', crop: { x: 200, y: 100, w: 500, h: 400 } };
    // هوية v0 البكر: بلا تحويل صريح
    expect(pageToImage({ x: 250, y: 150 }, ANCHOR_ORIG)).toEqual({ x: 250, y: 150 });
    expect(imageToPage({ x: 250, y: 150 }, ANCHOR_ORIG)).toEqual({ x: 250, y: 150 });
    // قياس بالاتجاهين (أعداد ثنائية-الكسر: دقة تامة)
    expect(pageToImage({ x: 100, y: 50 }, ANCHOR_ORIG, TF_RESIZE)).toEqual({ x: 150, y: 100 });
    expect(imageToPage({ x: 150, y: 100 }, ANCHOR_ORIG, TF_RESIZE)).toEqual({ x: 100, y: 50 });
    // قصّ بالاتجاهين (إزاحة نقية)
    expect(pageToImage({ x: 250, y: 150 }, ANCHOR_ORIG, TF_CROP)).toEqual({ x: 50, y: 50 });
    expect(imageToPage({ x: 50, y: 50 }, ANCHOR_ORIG, TF_CROP)).toEqual({ x: 250, y: 150 });
    // مرساة مشتقة بلا تحويل صريح ⇒ رمي عربي (الأصل ≠ v0 كذلك)
    expect(() => pageToImage({ x: 1, y: 1 }, NEXT_REF)).toThrow(/بلا تحويل صريح/);
    expect(() => imageToPage({ x: 1, y: 1 }, NEXT_REF)).toThrow(/بلا تحويل صريح/);
    const ANCHOR_V3: ImageVersionRef = { ...ANCHOR_ORIG, version: 3 };
    expect(() => pageToImage({ x: 1, y: 1 }, ANCHOR_V3)).toThrow(/بلا تحويل صريح/);
    // ...وبتحويل صريح تعمل المشتقة كالأصل تماماً
    expect(pageToImage({ x: 250, y: 150 }, NEXT_REF, TF_CROP)).toEqual({ x: 50, y: 50 });
  });

  it('crop-space-exact: imageToCrop/cropToImage بالاتجاهين — وصحة الإشارة تُلغي الأثر بالضبط', () => {
    const CROP: BBox = { x: 217, y: 113, w: 800, h: 600 };
    const PTS: readonly { x: number; y: number }[] = [
      { x: 1000, y: 500 }, { x: 217, y: 113 }, { x: -50, y: -25 },
    ];
    for (const p of PTS) {
      const to = imageToCrop(p, CROP);
      expect(to, `p=${p.x},${p.y}`).toEqual({ x: p.x - 217, y: p.y - 113 });
      // cropToImage ∘ imageToCrop = الهوية بالضبط (إشارة الإزاحة صحيحة)
      expect(cropToImage(to, CROP), `p=${p.x},${p.y}`).toEqual(p);
      expect(imageToCrop(cropToImage(p, CROP), CROP), `p=${p.x},${p.y}`).toEqual(p);
    }
    // الصناديق: إزاحة فقط بلا تغيير مقياس — ذهاباً وإياباً
    const box: BBox = { x: 300, y: 200, w: 100, h: 50 };
    const toBox = imageBoxToCropBox(box, CROP);
    expect(toBox).toEqual({ x: 83, y: 87, w: 100, h: 50 });
    expect(cropBoxToImageBox(toBox, CROP)).toEqual(box);
  });

  it('provider-percent-snap-parity: التحويل المئوي وتثبيت floor(v+0.5) بتكافؤ Math.round الحرفي', () => {
    // قيم مستديرة: نسب صحيحة تذهب وتعود بالضبط
    const percent = imageBoxToProviderPercent({ x: 180, y: 390, w: 900, h: 1300 }, 1800, 2600);
    expect(percent).toEqual({ x: 10, y: 15, w: 50, h: 50 });
    expect(providerPercentToImageBox(percent, 1800, 2600)).toEqual({ x: 180, y: 390, w: 900, h: 1300 });
    // سلوك التثبيت floor(v+0.5): قيم كسرية تُقرب نصف-الأعلى
    expect(providerPercentToImageBox({ x: 10.3, y: 15.7, w: 33.333, h: 66.666 }, 1800, 2600)).toEqual({
      x: 185, y: 408, w: 600, h: 1733,
    });
    // تكافؤ صيغة runtime القديم Math.round((r/100)*dim) على شبكة قيم
    const R_GRID = [0, 0.1, 0.7, 5.5, 10.3, 25.9, 33.333, 47.125, 66.666, 90.05, 99.9, 100];
    const DIMS: readonly { w: number; h: number }[] = [{ w: 1800, h: 2600 }, { w: 1249, h: 757 }];
    for (const r of R_GRID) {
      for (const dim of DIMS) {
        const back = providerPercentToImageBox({ x: r, y: r, w: r, h: r }, dim.w, dim.h);
        expect(back.x, `r=${r} w=${dim.w}`).toBe(Math.round((r / 100) * dim.w));
        expect(back.y, `r=${r} h=${dim.h}`).toBe(Math.round((r / 100) * dim.h));
        expect(back.w, `r=${r} w=${dim.w}`).toBe(Math.round((r / 100) * dim.w));
        expect(back.h, `r=${r} h=${dim.h}`).toBe(Math.round((r / 100) * dim.h));
      }
    }
  });
});

// ---------- التثبيت والمضلعات ----------
describe('هندسة التنظيف: التثبيت والمضلعات', () => {
  it('snap-policy-half-up: نصف البكسل فأعلى — والنقطة/الصندوق حقلاً حقلاً بلا ربط حواف', () => {
    expect(snapPixel(0.5)).toBe(1); // floor(0.5+0.5)=1 — لا truncation
    expect(snapPixel(0.4999)).toBe(0);
    expect(snapPixel(-0.5)).toBe(0); // floor(0)=0
    expect(snapPixel(2.5)).toBe(3);
    expect(snapPixel(-2.5)).toBe(-2); // floor(-2)=-2
    expect(snapPixel(7)).toBe(7);
    expect(snapPoint({ x: 0.5, y: 1.49 })).toEqual({ x: 1, y: 1 });
    // الصندوق: سياسة واحد لكل حقل — x+w غير مُلزَمة بالتكامل
    expect(snapBox({ x: 0.5, y: 1.49, w: 2.5, h: -0.5 })).toEqual({ x: 1, y: 1, w: 3, h: 0 });
  });

  it('polygon-core-helpers: المحيط∘المستطيل هوية — والمساحة موقّعة — والمركز والمترجم والمحوَّم دقيقون', () => {
    // هوية bboxFromPolygon∘polygonFromBBox على جدول صناديق
    const BOXES: readonly BBox[] = [
      { x: 2, y: 3, w: 40, h: 50 }, { x: -10, y: -5, w: 20, h: 30 }, { x: 0, y: 0, w: 1, h: 1 },
    ];
    for (const b of BOXES) {
      expect(bboxFromPolygon(polygonFromBBox(b)), `box=${b.x},${b.y}`).toEqual(b);
    }
    // المضلع الفارغ: صندوق منعدم عند الأصل
    expect(bboxFromPolygon([])).toEqual({ x: 0, y: 0, w: 0, h: 0 });
    // المساحة الموقّعة: CCW موجبة وCW سالبة والقيمتان المتطالقتان متساويتان
    const ccw = polygonFromBBox({ x: 0, y: 0, w: 4, h: 4 });
    const cw = [...ccw].reverse();
    expect(polygonArea(ccw)).toBe(16);
    expect(polygonArea(cw)).toBe(-16);
    expect(Math.abs(polygonArea(cw))).toBe(Math.abs(polygonArea(ccw)));
    expect(polygonArea([[0, 0], [4, 0], [0, 3]])).toBe(6);
    expect(polygonArea([[0, 0], [1, 1]])).toBe(0); // أقل من 3 رؤوس
    // مركز الثقل: مربع الوحدة = مركزه بالضبط؛ والمنحل = متوسط الرؤوس
    expect(polygonCentroid(polygonFromBBox({ x: 0, y: 0, w: 1, h: 1 }))).toEqual({ x: 0.5, y: 0.5 });
    expect(polygonCentroid([[0, 0], [2, 0], [4, 0]])).toEqual({ x: 2, y: 0 });
    // الإزاحة والتحجيم: دقيقان وبلا تحوير للمدخل
    const tri = [[1.5, 2.5], [3, 4], [0, 1]];
    const triFrozen = structuredClone(tri);
    expect(translatePolygon(tri, 10, -5)).toEqual([[11.5, -2.5], [13, -1], [10, -4]]);
    expect(scalePolygon(tri, 2, 3)).toEqual([[3, 7.5], [6, 12], [0, 3]]);
    expect(tri).toEqual(triFrozen);
  });

  it('clip-polygon-pentagon: قصّ مثلث بصندوق ⇒ خماسي معلوم — والداخل هوية والخارج []', () => {
    // مثلث (0,0),(6,0),(3,3) ∩ [1,4]×[0.5,4] ⇒ خماسي محسوب يدوياً (ساذرلاند-هودجمان)
    const pentagon = clipPolygonToBBox([[0, 0], [6, 0], [3, 3]], { x: 1, y: 0.5, w: 3, h: 3.5 });
    expect(pentagon).toEqual([[1, 1], [1, 0.5], [4, 0.5], [4, 2], [3, 3]]);
    // داخل تماماً: هوية بالرؤوس لكن بنسخ جديدة (لا مشاركة مراجع)
    const inside = [[1, 1], [3, 1], [2, 2.5]];
    const clippedIn = clipPolygonToBBox(inside, { x: 0, y: 0, w: 5, h: 5 });
    expect(clippedIn).toEqual(inside);
    expect(clippedIn).not.toBe(inside);
    expect(clippedIn[0]).not.toBe(inside[0]);
    // خارج تماماً: مصفوفة فارغة
    expect(clipPolygonToBBox([[10, 10], [12, 10], [11, 12]], { x: 0, y: 0, w: 5, h: 5 })).toEqual([]);
  });

  it('point-in-polygon-even-odd: داخل/خارج/ملاصق-للحدود — والمقعر بنمط فردي-زوجي', () => {
    const square = polygonFromBBox({ x: 2, y: 2, w: 4, h: 4 });
    expect(pointInPolygon({ x: 4, y: 4 }, square)).toBe(true);
    expect(pointInPolygon({ x: 0, y: 0 }, square)).toBe(false);
    expect(pointInPolygon({ x: 6.5, y: 4 }, square)).toBe(false);
    // ملاصق للحدود: على بعد إبسيلون من كل جهة
    expect(pointInPolygon({ x: 2 - 1e-9, y: 4 }, square)).toBe(false);
    expect(pointInPolygon({ x: 2 + 1e-9, y: 4 }, square)).toBe(true);
    expect(pointInPolygon({ x: 4, y: 6 - 1e-9 }, square)).toBe(true);
    expect(pointInPolygon({ x: 4, y: 6 + 1e-9 }, square)).toBe(false);
    // مضلع مقعر (L): نقطة في النتوء خارج، ونقطتان في الذراعين داخل
    const lShape = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]];
    expect(pointInPolygon({ x: 3, y: 3 }, lShape)).toBe(false);
    expect(pointInPolygon({ x: 3, y: 0.5 }, lShape)).toBe(true);
    expect(pointInPolygon({ x: 0.5, y: 3 }, lShape)).toBe(true);
    expect(pointInPolygon({ x: 5, y: 0.5 }, lShape)).toBe(false);
    // مضلع فارغ: دائماً خارج
    expect(pointInPolygon({ x: 0, y: 0 }, [])).toBe(false);
  });
});

// ---------- الحرّان ----------
describe('هندسة التنظيف: الحرّاس', () => {
  it('clip-box-to-source: الداخل/الملامس/الجزئي — والخارج واللا-منتهي null', () => {
    const CASES: readonly { label: string; box: BBox; w: number; h: number; expected: BBox | null }[] = [
      { label: 'interior', box: { x: 10, y: 10, w: 100, h: 100 }, w: 1000, h: 1000, expected: { x: 10, y: 10, w: 100, h: 100 } },
      { label: 'edge-touching', box: { x: 0, y: 0, w: 1000, h: 1000 }, w: 1000, h: 1000, expected: { x: 0, y: 0, w: 1000, h: 1000 } },
      { label: 'partial-overflow', box: { x: -50, y: 100, w: 200, h: 100 }, w: 1000, h: 1000, expected: { x: 0, y: 100, w: 150, h: 100 } },
      { label: 'partial-br-corner', box: { x: 900, y: 900, w: 200, h: 200 }, w: 1000, h: 1000, expected: { x: 900, y: 900, w: 100, h: 100 } },
      { label: 'fully-outside-left', box: { x: -300, y: 0, w: 100, h: 100 }, w: 1000, h: 1000, expected: null },
      { label: 'fully-outside-far', box: { x: 5000, y: 0, w: 10, h: 10 }, w: 1000, h: 1000, expected: null },
      { label: 'nan-x', box: { x: Number.NaN, y: 0, w: 10, h: 10 }, w: 1000, h: 1000, expected: null },
      { label: 'inf-w', box: { x: 0, y: 0, w: Number.POSITIVE_INFINITY, h: 10 }, w: 1000, h: 1000, expected: null },
      { label: 'nan-source-w', box: { x: 0, y: 0, w: 10, h: 10 }, w: Number.NaN, h: 1000, expected: null },
      { label: 'inf-source-h', box: { x: 0, y: 0, w: 10, h: 10 }, w: 1000, h: Number.POSITIVE_INFINITY, expected: null },
      { label: 'zero-source-w', box: { x: 0, y: 0, w: 10, h: 10 }, w: 0, h: 1000, expected: null },
      { label: 'negative-source-h', box: { x: 0, y: 0, w: 10, h: 10 }, w: 1000, h: -5, expected: null },
    ];
    for (const c of CASES) {
      expect(clipBoxToSource(c.box, c.w, c.h), c.label).toEqual(c.expected);
    }
  });

  it('assert-valid-viewport: المعدوم/المنتهي/المعدوم-قيمةً/السالب/فوق-السقف ترمي — و0.05 لا (سياسة لا صلاحية)', () => {
    const VP_BASE: ViewportState = { zoom: 1, panX: 0, panY: 0, dpr: 1 };
    const BAD_ZOOM: readonly { label: string; zoom: number }[] = [
      { label: 'zoom=NaN', zoom: Number.NaN },
      { label: 'zoom=+Infinity', zoom: Number.POSITIVE_INFINITY },
      { label: 'zoom=0', zoom: 0 },
      { label: 'zoom=-1', zoom: -1 },
      { label: 'zoom>ZOOM_MAX', zoom: ZOOM_MAX + 0.1 },
    ];
    for (const c of BAD_ZOOM) {
      expect(() => assertValidViewport({ ...VP_BASE, zoom: c.zoom }), c.label).toThrow(/تكبير إطار عرض غير صالح/);
    }
    // برهان الحاجة لفحص التحديد قبل المقارنة: Math.min(NaN,4)=NaN كان سيتسرب
    // والمقارنة الحدية وحدها (NaN > 4) لا تمسكه
    expect(Math.min(Number.NaN, ZOOM_MAX)).toBeNaN();
    expect(Number.NaN > ZOOM_MAX).toBe(false);
    // ZOOM_MIN قصّ سياسة في المتجر لا شرط صلاحية: 0.05 موجب منتهٍ فلا رمي
    expect(() => assertValidViewport({ ...VP_BASE, zoom: 0.05 })).not.toThrow();
    expect(() => assertValidViewport({ ...VP_BASE, zoom: ZOOM_MIN })).not.toThrow();
    expect(() => assertValidViewport({ ...VP_BASE, zoom: ZOOM_MAX })).not.toThrow();
    // dpr وpan: معدوم/منتهٍ/غير موجب ⇒ رمي عربي مصنَّف
    expect(() => assertValidViewport({ ...VP_BASE, dpr: Number.NaN })).toThrow(/كثافة بكسل غير صالحة/);
    expect(() => assertValidViewport({ ...VP_BASE, dpr: 0 })).toThrow(/كثافة بكسل غير صالحة/);
    expect(() => assertValidViewport({ ...VP_BASE, dpr: -2 })).toThrow(/كثافة بكسل غير صالحة/);
    expect(() => assertValidViewport({ ...VP_BASE, panX: Number.NaN })).toThrow(/إزاحة إطار عرض غير محدودة/);
    expect(() => assertValidViewport({ ...VP_BASE, panY: Number.POSITIVE_INFINITY })).toThrow(/إزاحة إطار عرض غير محدودة/);
  });

  it('is-zoom-invariant: هندسة فضاء الصفحة مثابتة عبر إطارين متطرفين — وهندسة العرض تنزاح', () => {
    const VP_A: ViewportState = { zoom: 0.08, panX: -900.5, panY: -1200.25, dpr: 1 };
    const VP_B: ViewportState = { zoom: 4, panX: 12345.75, panY: -9999.5, dpr: 3 };
    const PAGE_GEO: MaskGeometry = {
      bbox: { x: 100, y: 200, w: 50, h: 60 },
      polygon: [[100, 200], [150, 200], [150, 260], [100, 260]],
      sourceWidth: 1800, sourceHeight: 2600, space: 'page',
    };
    expect(isZoomInvariant(PAGE_GEO, VP_A, VP_B)).toBe(true);
    expect(isZoomInvariant(PAGE_GEO, VP_B, VP_A)).toBe(true); // تناظر الوسيطين
    // كل الفضاءات المرساة بالنقطة المصدر لا تحمل الإطار أصلاً
    for (const space of ['page', 'image', 'crop', 'provider', 'zoom'] as const) {
      const geo: MaskGeometry = { ...PAGE_GEO, space };
      expect(isZoomInvariant(geo, VP_A, VP_B), space).toBe(true);
    }
    // هندسة العرض/الكانفس: تنزاح عبر إطارين مختلفين وتثبت عبر الإطار ذاته
    const DISPLAY_GEO: MaskGeometry = { ...PAGE_GEO, bbox: { x: 250, y: 130, w: 50, h: 60 }, polygon: null, space: 'display' };
    expect(isZoomInvariant(DISPLAY_GEO, VP_A, VP_B)).toBe(false);
    expect(isZoomInvariant(DISPLAY_GEO, VP_A, VP_A)).toBe(true);
    const CANVAS_GEO: MaskGeometry = { ...DISPLAY_GEO, space: 'canvas' };
    expect(isZoomInvariant(CANVAS_GEO, VP_A, VP_B)).toBe(false);
    const DISPLAY_POLY: MaskGeometry = { ...DISPLAY_GEO, polygon: [[250, 130], [300, 130], [300, 190], [250, 190]] };
    expect(isZoomInvariant(DISPLAY_POLY, VP_A, VP_B)).toBe(false);
    expect(isZoomInvariant(DISPLAY_POLY, VP_B, VP_B)).toBe(true);
  });

  it('assert-display-image-consistency: المتسق ok بانجراف ≤ نصف بكسل — والخارج عن الصورة false', () => {
    const DIMS = { width: 1000, height: 2000 };
    const FRAC_VP: ViewportState = { zoom: 0.6, panX: 30, panY: 40, dpr: 2 };
    const okCase = assertDisplayImageConsistency({ x: 10, y: 20, w: 100, h: 50 }, FRAC_VP, DIMS);
    expect(okCase.ok).toBe(true);
    expect(okCase.driftPx).toBeLessThanOrEqual(SNAP_EPS_PX);
    // تكبير صحيح بإزاحة صحيحة: انجراف صفري حرفياً
    const exact = assertDisplayImageConsistency({ x: 10, y: 20, w: 100, h: 50 }, { zoom: 2, panX: 40, panY: -60, dpr: 1 }, DIMS);
    expect(exact.ok).toBe(true);
    expect(exact.driftPx).toBe(0);
    // تجاوز حدود الصورة بالسماحية: ok=false (والانجراف يظل مُبلَّغاً)
    const oob = assertDisplayImageConsistency({ x: 0, y: 0, w: 1002, h: 2000 }, FRAC_VP, DIMS);
    expect(oob.ok).toBe(false);
    expect(oob.driftPx).toBeLessThanOrEqual(SNAP_EPS_PX);
    const neg = assertDisplayImageConsistency({ x: -2, y: 0, w: 10, h: 10 }, FRAC_VP, DIMS);
    expect(neg.ok).toBe(false);
    // انجراف غير منتهٍ (مدخل NaN): ok=false والانجراف NaN مُبلَّغاً
    const nf = assertDisplayImageConsistency({ x: Number.NaN, y: 0, w: 10, h: 10 }, FRAC_VP, DIMS);
    expect(nf.ok).toBe(false);
    expect(Number.isNaN(nf.driftPx)).toBe(true);
  });
});

// ---------- إعادة الإرساء والتبليط والتطرفات ----------
describe('هندسة التنظيف: إعادة الإرساء والتبليط والتطرفات', () => {
  it('re-anchor-on-resize: تناسب الصندوق والمضلع — والأبعاد من المرساة الجديدة — والمدخل لا يتحور', () => {
    // عوامل ثنائية-الكسر: دقة تامة حرفياً
    const outHalf = reAnchorOnResize(GEO_PAGE, NEXT_REF, 0.5, 0.5);
    expect(outHalf.bbox).toEqual({ x: 50, y: 100, w: 40, h: 20 });
    expect(outHalf.polygon).toEqual([[50, 100], [90, 100], [90, 120], [50, 120]]);
    expect(outHalf.sourceWidth).toBe(NEXT_REF.width);
    expect(outHalf.sourceHeight).toBe(NEXT_REF.height);
    expect(outHalf.space).toBe('page'); // الفضاء يبقى كما هو
    // عوامل كسرية عامة: تناسب + حد المساحة |A'−A·fx·fy| ≤ wf+hf+1
    const fx = 1.2, fy = 0.9;
    const frozenGeo = structuredClone(GEO_PAGE);
    const frozenNext = structuredClone(NEXT_REF);
    const out = reAnchorOnResize(GEO_PAGE, NEXT_REF, fx, fy);
    expect(out.bbox.x).toBeCloseTo(120, 10);
    expect(out.bbox.y).toBeCloseTo(180, 10);
    expect(out.bbox.w).toBeCloseTo(96, 10);
    expect(out.bbox.h).toBeCloseTo(36, 10);
    const aOrig = Math.abs(polygonArea(GEO_PAGE.polygon!));
    const aNew = Math.abs(polygonArea(out.polygon!));
    const wf = GEO_PAGE.bbox.w * fx;
    const hf = GEO_PAGE.bbox.h * fy;
    expect(Math.abs(aNew - aOrig * fx * fy)).toBeLessThanOrEqual(wf + hf + 1);
    // المضلع متناسب رأساً رأساً
    const poly = GEO_PAGE.polygon!;
    const outPoly = out.polygon!;
    for (let i = 0; i < poly.length; i++) {
      expect(outPoly[i]![0]!).toBeCloseTo(poly[i]![0]! * fx, 10);
      expect(outPoly[i]![1]!).toBeCloseTo(poly[i]![1]! * fy, 10);
    }
    // القديم لم يتحور: مقارنة عميقة بعد الاستدعاء (نسخة مجمّدة قبل)
    expect(GEO_PAGE).toEqual(frozenGeo);
    expect(JSON.stringify(GEO_PAGE)).toBe(JSON.stringify(frozenGeo));
    expect(NEXT_REF).toEqual(frozenNext);
  });

  it('re-anchor-on-crop: الداخل إزاحة دقيقة — والجزئي مقصوص (صندوقاً ومضلعاً) — والخارج null — والقصّ يُقصّ للمصدر أولاً', () => {
    const NEXT_CROP: ImageVersionRef = { ...NEXT_REF, width: 400, height: 400 };
    // (أ) داخل القصّ كلياً: إزاحة (−crop.x، −crop.y) دقيقة للصندوق والمضلع
    const inside = reAnchorOnCrop(
      { bbox: { x: 250, y: 250, w: 50, h: 50 }, polygon: [[250, 250], [300, 250], [300, 300], [250, 300]], sourceWidth: 1000, sourceHeight: 1000, space: 'page' },
      NEXT_CROP,
      { x: 200, y: 200, w: 400, h: 400 },
    );
    expect(inside).not.toBeNull();
    expect(inside!.bbox).toEqual({ x: 50, y: 50, w: 50, h: 50 });
    expect(inside!.polygon).toEqual([[50, 50], [100, 50], [100, 100], [50, 100]]);
    expect(inside!.sourceWidth).toBe(400);
    expect(inside!.sourceHeight).toBe(400);
    // (ب) قصّ جزئي: الصندوق تقاطع والمضلع ساذرلاند-هودجمان ثم إزاحة
    const partial = reAnchorOnCrop(
      { bbox: { x: 100, y: 100, w: 300, h: 300 }, polygon: [[100, 100], [400, 100], [400, 400], [100, 400]], sourceWidth: 1000, sourceHeight: 1000, space: 'page' },
      NEXT_CROP,
      { x: 200, y: 200, w: 400, h: 400 },
    );
    expect(partial).not.toBeNull();
    expect(partial!.bbox).toEqual({ x: 0, y: 0, w: 200, h: 200 });
    expect(partial!.polygon).toEqual([[0, 0], [200, 0], [200, 200], [0, 200]]);
    // (ج) خارج القصّ كلياً ⇒ null (بمضلع وبلا مضلع)
    const outside = reAnchorOnCrop(
      { bbox: { x: 600, y: 600, w: 50, h: 50 }, polygon: [[600, 600], [650, 600], [650, 650], [600, 650]], sourceWidth: 1000, sourceHeight: 1000, space: 'page' },
      NEXT_CROP,
      { x: 0, y: 0, w: 100, h: 100 },
    );
    expect(outside).toBeNull();
    const outsideNoPoly = reAnchorOnCrop(
      { bbox: { x: 600, y: 600, w: 50, h: 50 }, polygon: null, sourceWidth: 1000, sourceHeight: 1000, space: 'page' },
      NEXT_CROP,
      { x: 0, y: 0, w: 100, h: 100 },
    );
    expect(outsideNoPoly).toBeNull();
    // (د) مضلع يُقصّ لأقل من 3 رؤوس (خارج القصّ كلياً) والصندوق متقاطع ⇒ null
    const sliver = reAnchorOnCrop(
      { bbox: { x: 100, y: 100, w: 150, h: 150 }, polygon: [[0, 0], [50, 0], [0, 50]], sourceWidth: 1000, sourceHeight: 1000, space: 'page' },
      NEXT_CROP,
      { x: 200, y: 200, w: 400, h: 400 },
    );
    expect(sliver).toBeNull();
    // (هـ) القصّ نفسه يُقصّ على المصدر أولاً: 900+200>1000 ⇒ cropClip 100×100
    const cropBeyond = reAnchorOnCrop(
      { bbox: { x: 950, y: 950, w: 80, h: 80 }, polygon: [[950, 950], [1030, 950], [1030, 1030], [950, 1030]], sourceWidth: 1000, sourceHeight: 1000, space: 'page' },
      NEXT_CROP,
      { x: 900, y: 900, w: 200, h: 200 },
    );
    expect(cropBeyond).not.toBeNull();
    expect(cropBeyond!.bbox).toEqual({ x: 50, y: 50, w: 50, h: 50 }); // w=50 لا 80 — برهان القصّ للمصدر
    expect(cropBeyond!.polygon).toEqual([[50, 100], [50, 50], [100, 50], [100, 100]]);
    // (و) قصّ خارج المصدر كلياً ⇒ null قبل أي حساب
    const cropOutside = reAnchorOnCrop(
      { bbox: { x: 100, y: 100, w: 50, h: 50 }, polygon: null, sourceWidth: 1000, sourceHeight: 1000, space: 'page' },
      NEXT_CROP,
      { x: 5000, y: 5000, w: 100, h: 100 },
    );
    expect(cropOutside).toBeNull();
  });

  it('plan-tile-geometry-examples-and-invariants: أمثلة KŌMA المحسوبة بالضبط — ومتغيرات شاملة على شبكة', () => {
    const SEG = 1400, OV = 160, MAX = 1800;
    // أمثلة عمل محسوبة يدوياً — حرفية KŌMA
    expect(planTileGeometry({ x: 0, y: 0, w: 1800, h: 2600 }, SEG, OV, MAX)).toEqual([
      { x: 0, y: 0, w: 1800, h: 1400 },
      { x: 0, y: 1240, w: 1800, h: 1360 },
    ]);
    expect(planTileGeometry({ x: 0, y: 0, w: 800, h: 2400 }, SEG, OV, MAX)).toEqual([
      { x: 0, y: 0, w: 800, h: 1400 },
      { x: 0, y: 1240, w: 800, h: 1160 },
    ]);
    // كل ضلع ≤ السقف ⇒ الصندوق كله كما هو (مع إزاحة الأصل)
    expect(planTileGeometry({ x: 5, y: 7, w: 1000, h: 1000 }, SEG, OV, MAX)).toEqual([{ x: 5, y: 7, w: 1000, h: 1000 }]);
    // 3000×3500: 3 نطاقات × 3 نطاقات = 9 بلاطات (y خارجياً وx داخلياً)
    expect(planTileGeometry({ x: 0, y: 0, w: 3000, h: 3500 }, SEG, OV, MAX)).toEqual([
      { x: 0, y: 0, w: 1400, h: 1400 }, { x: 1240, y: 0, w: 1400, h: 1400 }, { x: 2480, y: 0, w: 520, h: 1400 },
      { x: 0, y: 1240, w: 1400, h: 1400 }, { x: 1240, y: 1240, w: 1400, h: 1400 }, { x: 2480, y: 1240, w: 520, h: 1400 },
      { x: 0, y: 2480, w: 1400, h: 1020 }, { x: 1240, y: 2480, w: 1400, h: 1020 }, { x: 2480, y: 2480, w: 520, h: 1020 },
    ]);
    // متغيرات شاملة على شبكة امتدادات (بما فيها أصل مزاح)
    const GRID: readonly { label: string; box: BBox }[] = [
      { label: '1850x1900', box: { x: 0, y: 0, w: 1850, h: 1900 } },
      { label: '2600x1800', box: { x: 0, y: 0, w: 2600, h: 1800 } },
      { label: '2200x2600', box: { x: 0, y: 0, w: 2200, h: 2600 } },
      { label: '3200x1900', box: { x: 0, y: 0, w: 3200, h: 1900 } },
      { label: '1801x1801', box: { x: 0, y: 0, w: 1801, h: 1801 } },
      { label: '2600x2600', box: { x: 0, y: 0, w: 2600, h: 2600 } },
      { label: 'offset-800x2400', box: { x: 10, y: 20, w: 800, h: 2400 } },
    ];
    for (const c of GRID) {
      const tiles = planTileGeometry(c.box, SEG, OV, MAX);
      expect(tiles.length, `${c.label}: non-empty`).toBeGreaterThan(0);
      let minX = Number.POSITIVE_INFINITY, minY = Number.POSITIVE_INFINITY;
      let reachX = Number.NEGATIVE_INFINITY, reachY = Number.NEGATIVE_INFINITY;
      for (const t of tiles) {
        // كل ضلع ≤ السقف — ولا شريحة أضيق من التداخل أبداً
        expect(t.w, `${c.label}: w≤max`).toBeLessThanOrEqual(MAX);
        expect(t.h, `${c.label}: h≤max`).toBeLessThanOrEqual(MAX);
        expect(t.w, `${c.label}: w≥overlap`).toBeGreaterThanOrEqual(OV);
        expect(t.h, `${c.label}: h≥overlap`).toBeGreaterThanOrEqual(OV);
        minX = Math.min(minX, t.x);
        minY = Math.min(minY, t.y);
        reachX = Math.max(reachX, t.x + t.w);
        reachY = Math.max(reachY, t.y + t.h);
      }
      // شرط التوقف: آخر شريحة تبلغ الامتداد — والتغطية من الأصل المزاح
      expect(reachX, `${c.label}: x-reach`).toBe(c.box.x + c.box.w);
      expect(reachY, `${c.label}: y-reach`).toBe(c.box.y + c.box.h);
      expect(minX, `${c.label}: x-start`).toBe(c.box.x);
      expect(minY, `${c.label}: y-start`).toBe(c.box.y);
      // تداخل المتجاورات على المحور الواحد = التداخل بالضبط (صفوفاً وأعمدة)
      const rows = new Map<number, BBox[]>();
      const cols = new Map<number, BBox[]>();
      for (const t of tiles) {
        const row = rows.get(t.y) ?? [];
        row.push(t);
        rows.set(t.y, row);
        const col = cols.get(t.x) ?? [];
        col.push(t);
        cols.set(t.x, col);
      }
      for (const [y, row] of rows) {
        row.sort((a, b) => a.x - b.x);
        for (let i = 1; i < row.length; i++) {
          expect(row[i - 1]!.x + row[i - 1]!.w - row[i]!.x, `${c.label}: row y=${y} overlap`).toBe(OV);
        }
      }
      for (const [x, col] of cols) {
        col.sort((a, b) => a.y - b.y);
        for (let i = 1; i < col.length; i++) {
          expect(col[i - 1]!.y + col[i - 1]!.h - col[i]!.y, `${c.label}: col x=${x} overlap`).toBe(OV);
        }
      }
      // تغطية شاملة: كل عينة على المحور تقع داخل بلاطة ما (خطوة = التداخل)
      for (let sx = c.box.x; sx <= c.box.x + c.box.w; sx += OV) {
        expect(tiles.some((t) => t.x <= sx && sx <= t.x + t.w), `${c.label}: x=${sx} covered`).toBe(true);
      }
      for (let sy = c.box.y; sy <= c.box.y + c.box.h; sy += OV) {
        expect(tiles.some((t) => t.y <= sy && sy <= t.y + t.h), `${c.label}: y=${sy} covered`).toBe(true);
      }
    }
  });

  it('extremes-and-clone-safety: تكبير 1e-6 صالح ويستدير ضمن الرخصة — و1e9 منتهٍ — والمخرجات فطرية لstructuredClone', () => {
    // 1e-6: موجب منتهٍ دون السقف ⇒ صالح (لا رمي) والجولة ضمن الرخصة
    const TINY_VP: ViewportState = { zoom: 1e-6, panX: 0, panY: 0, dpr: 1 };
    expect(() => assertValidViewport(TINY_VP)).not.toThrow();
    const tinyP = { x: 1234.5, y: 987.25 };
    expect(ptErr(displayToImage(imageToDisplay(tinyP, TINY_VP), TINY_VP), tinyP)).toBeLessThanOrEqual(ROUNDTRIP_EPS_PX);
    // السقف 4 بالضبط: جولة دقيقة للأعداد الصحيحة
    const MAX_VP: ViewportState = { zoom: ZOOM_MAX, panX: -37, panY: 53, dpr: 1 };
    const intP = { x: 4096, y: -2048 };
    expect(displayToImage(imageToDisplay(intP, MAX_VP), MAX_VP)).toEqual(intP);
    // إحداثيات فلكية 1e9: منتهية والجولة دقيقة (حساب صحيح دون تجاوز 2^53)
    const BIG_VP: ViewportState = { zoom: 3, panX: -50, panY: 25, dpr: 1 };
    const bigP = { x: 1e9, y: -1e9 };
    const bigRt = displayToImage(imageToDisplay(bigP, BIG_VP), BIG_VP);
    expect(Number.isFinite(bigRt.x) && Number.isFinite(bigRt.y)).toBe(true);
    expect(bigRt).toEqual(bigP);
    // أمان structuredClone: من كل عائلة دالة مخرَجٌ فطري يُستنسخ بلا فقد
    const VP_MIX: ViewportState = { zoom: 0.6, panX: -30.5, panY: 12.25, dpr: 1.25 };
    const CLONE_FAMILY: readonly { label: string; make: () => unknown }[] = [
      { label: 'pt/imageToDisplay', make: () => imageToDisplay({ x: 12.5, y: -3.75 }, VP_MIX) },
      { label: 'box/imageToDisplayBox', make: () => imageToDisplayBox({ x: 1, y: 2, w: 3, h: 4 }, VP_MIX) },
      { label: 'box/imageToCanvasBox', make: () => imageToCanvasBox({ x: 1, y: 2, w: 3, h: 4 }, VP_MIX) },
      { label: 'pt/pageToImage', make: () => pageToImage({ x: 9, y: 8 }, ANCHOR_ORIG, { kind: 'resize', sx: 1.5, sy: 2 }) },
      { label: 'box/imageBoxToCropBox', make: () => imageBoxToCropBox({ x: 300, y: 200, w: 100, h: 50 }, { x: 217, y: 113, w: 800, h: 600 }) },
      { label: 'box/imageBoxToProviderPercent', make: () => imageBoxToProviderPercent({ x: 180, y: 390, w: 900, h: 1300 }, 1800, 2600) },
      { label: 'box/snapBox', make: () => snapBox({ x: 0.5, y: 1.49, w: 2.5, h: -0.5 }) },
      { label: 'box/bboxFromPolygon', make: () => bboxFromPolygon(polygonFromBBox({ x: 2, y: 3, w: 40, h: 50 })) },
      { label: 'poly/polygonFromBBox', make: () => polygonFromBBox({ x: 2, y: 3, w: 40, h: 50 }) },
      { label: 'poly/translatePolygon', make: () => translatePolygon(polygonFromBBox({ x: 0, y: 0, w: 10, h: 10 }), 5, -5) },
      { label: 'poly/clipPolygonToBBox', make: () => clipPolygonToBBox([[0, 0], [6, 0], [3, 3]], { x: 1, y: 0.5, w: 3, h: 3.5 }) },
      { label: 'box/clipBoxToSource', make: () => clipBoxToSource({ x: -50, y: 100, w: 200, h: 100 }, 1000, 1000) },
      { label: 'tiles/planTileGeometry', make: () => planTileGeometry({ x: 0, y: 0, w: 3000, h: 3500 }, 1400, 160, 1800) },
      { label: 'mask/reAnchorOnResize', make: () => reAnchorOnResize(GEO_PAGE, NEXT_REF, 0.5, 0.5) },
      { label: 'mask/reAnchorOnCrop', make: () => reAnchorOnCrop(GEO_PAGE, NEXT_REF, { x: 150, y: 150, w: 300, h: 300 }) },
      { label: 'verdict/assertDisplayImageConsistency', make: () => assertDisplayImageConsistency({ x: 10, y: 20, w: 100, h: 50 }, VP_MIX, { width: 1000, height: 2000 }) },
    ];
    for (const f of CLONE_FAMILY) {
      const v = f.make();
      const clone = structuredClone(v);
      expect(JSON.stringify(clone), f.label).toBe(JSON.stringify(v));
      expect(clone, f.label).toEqual(v);
      expect(clone, f.label).not.toBe(v);
    }
  });
});
