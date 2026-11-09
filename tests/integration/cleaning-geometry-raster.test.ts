// تكامل جبر الفضاءات السبعة مع محرك الأقنعة ومخزن التنظيف — STAGE 05 · PHASE 06 (P06-E09)
// تحقق متقاطع على طبقاتٍ ثلاث حقيقية: geometry.ts (الجبر النقي) ↔ maskOps.ts (التنقيط)
// ↔ cleanupStore.ts (الاستمرارية على قاعدة/قرص فعليين في tmp). ست حالات قبول كثيفة:
// (1) تكافؤ stampRect مع اصطلاح نصف-المفتوح للجبر إلى حد البكسل؛ (2) لاتّزجية اتجاه
// رؤوس المضلع في التنقيط والانتماء؛ (3) لاتّزجية التكبير/الإزاحة على بكسل القناع نفسه
// عبر مساري العرض والكانفس؛ (4) استخراج القصّ الفرعي من النقطية ≡ قصّ الهندسة
// (clipPolygonToBBox/clipBoxToSource) وإعادة تنقيطها — مع تكميم صادق لأي حافة ≤1px؛
// (5) دورة إعادة إرساء كاملة عبر المخزن الحقيقي (إغلاق/حفظ/فتح) والمرساة القديمة لا
// تُمسّ (NFR-T5-001) وفضاء 'page' حصراً للقناع المثابر؛ (6) تكافؤ تبليط KŌMA لسياسة
// openai على صفحة ويبتون 800×2400: كل قسمة فيها حبر وأضلاعها ضمن الحدود والاتحاد
// يغطي صندوق الحبر الممسوح. السلبيات تعلن أكوادها المصنَّفة/رمياتها بصوت عالٍ.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import { countMaskPixels, createMask, maskToPng, stampPolygon, stampRect } from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import { insertMaskDocument, insertMaskVersion, readCleanupState } from '@main/services/cleaning/cleanupStore';
import {
  assertValidViewport,
  bboxFromPolygon,
  canvasToDisplay,
  canvasToImageBox,
  clipBoxToSource,
  clipPolygonToBBox,
  displayToCanvas,
  displayToImage,
  displayToImageBox,
  imageBoxToCropBox,
  imageToCanvasBox,
  imageToDisplay,
  imageToDisplayBox,
  isZoomInvariant,
  pointInPolygon,
  polygonArea,
  polygonFromBBox,
  reAnchorOnCrop,
  reAnchorOnResize,
  translatePolygon,
} from '@shared/cleaning/geometry';
import type { Pt, ViewportState } from '@shared/cleaning/geometry';
import {
  deriveProviderDimsPlan,
  KOMA_MAX_CONCURRENT,
  KOMA_MAX_TILE_DIM,
  KOMA_OVERLAP_PX,
  KOMA_SEGMENT,
  PROVIDER_DIMS_POLICIES,
} from '@shared/cleaning/providerSpace';
import { validateImageVersionRef, validateMaskGeometry } from '@shared/cleaning/validation';
import type { BBox } from '@shared/domain/types';
import type { ImageVersionRef, MaskGeometry } from '@shared/cleaning/model';

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** تطابق مجموعة البكسلات المرسومة بايت-بايت بين قناعين متساويي الأبعاد */
function samePaintedSet(a: MaskBuffer, b: MaskBuffer): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  for (let i = 0; i < a.data.length; i++) {
    if (a.data[i]! !== b.data[i]!) return false;
  }
  return true;
}

/** استخراج نطاق فرعي من قناع (نقل بايتات مباشر — بلا أي تحويل هندسي) */
function extractSubRect(m: MaskBuffer, r: BBox): MaskBuffer {
  const x0 = Math.floor(r.x);
  const y0 = Math.floor(r.y);
  const w = Math.ceil(r.x + r.w) - x0;
  const h = Math.ceil(r.y + r.h) - y0;
  const out = createMask(w, h);
  for (let v = 0; v < h; v++) {
    for (let u = 0; u < w; u++) {
      const sx = x0 + u;
      const sy = y0 + v;
      if (sx >= 0 && sy >= 0 && sx < m.width && sy < m.height) {
        out.data[v * w + u] = m.data[sy * m.width + sx]!;
      }
    }
  }
  return out;
}

/** مسافة نقطة إلى أقرب ضلع من أضلاع مضلع (حزام الحافة ≤1px في حالة القصّ) */
function distToSegments(px: number, py: number, poly: number[][]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const dx = b[0]! - a[0]!;
    const dy = b[1]! - a[1]!;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]!) * dx + (py - a[1]!) * dy) / len2));
    best = Math.min(best, Math.hypot(a[0]! + t * dx - px, a[1]! + t * dy - py));
  }
  return best;
}

/** صندوق الحبر المرسوح فعلياً من النقطية نفسها (لا من أي هندسة مُعلنة) */
function paintedBBox(m: MaskBuffer): BBox | null {
  let minX = -1;
  let minY = -1;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < m.height; y++) {
    for (let x = 0; x < m.width; x++) {
      if (m.data[y * m.width + x]! > 0) {
        if (minX < 0 || x < minX) minX = x;
        if (minY < 0 || y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

describe('تنظيف المرحلة 06: تكامل جبر الفضاءات ↔ محرك الأقنعة ↔ مخزن الاستمرارية (P06-E09)', () => {
  it('stamp-rect-geometry-parity: التنقيط والجبر يتطابقان إلى حد البكسل على شبكة صناديق كسرية', () => {
    const W = 64;
    const H = 48;
    // (1) الشبكة: داخلية كسرية / حافة يمين-أسفل قاصّة / تلامس-الأصل بفائض سالب /
    //     صفحة كاملة / خارج كلياً — قيم كسرية مقصودة لإخراج اصطلاح نصف-المفتوح
    const grid: BBox[] = [
      { x: 0.5, y: 0.5, w: 10, h: 10 },
      { x: 10.2, y: 5.7, w: 20.5, h: 12.3 },
      { x: 60, y: 40, w: 9.75, h: 9.5 },
      { x: -3.5, y: -2.25, w: 8.5, h: 6.25 },
      { x: 0, y: 0, w: 64, h: 48 },
      { x: 70.5, y: 50.25, w: 5.5, h: 4.25 },
    ];
    for (const b of grid) {
      // (2) العد المتوقع من الجبر وحده: المدى [floor(x) .. ceil(x+w)−1] × مثله للمحور
      //     الآخر، مقصوصاً لأبعاد القناع — بلا أي نداء للمنقّط
      const x0 = Math.max(0, Math.floor(b.x));
      const x1 = Math.min(W - 1, Math.ceil(b.x + b.w) - 1);
      const y0 = Math.max(0, Math.floor(b.y));
      const y1 = Math.min(H - 1, Math.ceil(b.y + b.h) - 1);
      const expected = Math.max(0, x1 - x0 + 1) * Math.max(0, y1 - y0 + 1);
      const m = createMask(W, H);
      stampRect(m, b, true);
      expect(countMaskPixels(m), JSON.stringify(b)).toBe(expected);
      // (3) polygonFromBBox ⇄ bboxFromPolygon هوية ضمن 1e-9 لكل حقل
      const rt = bboxFromPolygon(polygonFromBBox(b));
      for (const k of ['x', 'y', 'w', 'h'] as const) {
        expect(Math.abs(rt[k] - b[k]), `${k} of ${JSON.stringify(b)}`).toBeLessThanOrEqual(1e-9);
      }
    }
    // (4) برهان حدّي على المجموعة نفسها لا العدد فقط: زوايا المدى مرسومة وما جاورها صفر
    const frac = createMask(W, H);
    stampRect(frac, grid[0]!, true); // cols 0..10, rows 0..10
    expect(frac.data[0 * W + 10]!).toBe(255);
    expect(frac.data[0 * W + 11]!).toBe(0);
    expect(frac.data[10 * W + 0]!).toBe(255);
    expect(frac.data[11 * W + 0]!).toBe(0);
    const edge = createMask(W, H);
    stampRect(edge, grid[2]!, true); // cols 60..63, rows 40..47 (قصّ الحافة)
    expect(edge.data[40 * W + 63]!).toBe(255);
    expect(edge.data[47 * W + 60]!).toBe(255);
    expect(edge.data[39 * W + 60]!).toBe(0);
  });

  it('polygon-winding-invariance: عكس اتجاه رؤوس الخماسي لا يغيّر مجموعة البكسلات ولا الانتماء', () => {
    // (1) خماسي كسري الرؤوس بعكس عقارب الساعة وعكسه معها
    const P: number[][] = [
      [8.5, 6.25],
      [40.2, 10.75],
      [44.6, 34.4],
      [24.3, 44.9],
      [6.1, 26.6],
    ];
    const R: number[][] = [...P].reverse();
    // (2) التنقيط متطابق بايت-بايت بين الاتجاهين (even-odd لا يبالي بالاتجاه)
    const mCCW = createMask(64, 48);
    const mCW = createMask(64, 48);
    stampPolygon(mCCW, P, true);
    stampPolygon(mCW, R, true);
    expect(countMaskPixels(mCCW)).toBeGreaterThan(0); // الفحص على حبر فعلي لا فراغ
    expect(samePaintedSet(mCCW, mCW)).toBe(true);
    // (3) المساحة الموقّعة تنعكس بالإشارة فقط — القيمة المطلقة واحدة
    expect(Math.abs(polygonArea(R))).toBeCloseTo(Math.abs(polygonArea(P)), 9);
    expect(polygonArea(R)).toBeCloseTo(-polygonArea(P), 9);
    // (4) pointInPolygon متّسق مع الاتجاهين على شبكة عيّنات كثيفة (192 نقطة)
    let inside = 0;
    let outside = 0;
    for (let x = 2; x <= 62; x += 4) {
      for (let y = 2; y <= 46; y += 4) {
        const pt: Pt = { x, y };
        const a = pointInPolygon(pt, P);
        expect(pointInPolygon(pt, R), `(${x},${y})`).toBe(a);
        if (a) inside++;
        else outside++;
      }
    }
    expect(inside).toBeGreaterThan(0); // العينة ليست خالية من الداخل
    expect(outside).toBeGreaterThan(0); // ولا من الخارج — وإلا فالفحص فارغ
  });

  it('zoom-pan-anchor-invariance: بكسل القناع ذاته عبر إطارين مختلفين جذرياً مهما دار العرض/الكانفس', () => {
    const W = 120;
    const H = 160;
    // (1) مرساة اصطناعية بكر لأبعاد الصفحة (FR-T5-006) — تمر حرّيس المرجع كاملاً
    const anchor: ImageVersionRef = {
      pageId: 'pg-synth-0',
      lineage: 'original',
      version: 0,
      contentHash: 'deadbeef'.repeat(4),
      width: W,
      height: H,
    };
    expect(validateImageVersionRef(anchor)).toEqual([]);
    // (2) قناع حقيقي على الصفحة: مستطيل كسري + خماسي كسري
    const rectBox: BBox = { x: 12.5, y: 20.25, w: 60.5, h: 40.75 };
    const P: number[][] = [
      [70.5, 30.25],
      [105.25, 45.5],
      [95.5, 80.75],
      [60.25, 70.5],
      [55.75, 42.25],
    ];
    const m = createMask(W, H);
    stampRect(m, rectBox, true);
    stampPolygon(m, P, true);
    expect(countMaskPixels(m)).toBeGreaterThan(0);
    expect(countMaskPixels(m)).toBeLessThan(W * H); // العينة ستصطدم بحبر وفراغ معاً
    expect(m.data[Math.floor(39.5) * W + Math.floor(45.5)]!).toBe(255); // داخل المستطيل
    expect(m.data[Math.floor(7.5) * W + Math.floor(3.5)]!).toBe(0); // خارج كل شيء
    // (3) إطاران مختلفان جذرياً (تكبير/إزاحة/كثافة) — كلاهما صالح
    const vpA: ViewportState = { zoom: 0.6, panX: 40, panY: -17, dpr: 1 };
    const vpB: ViewportState = { zoom: 2, panX: 0, panY: 0, dpr: 2 };
    expect(() => assertValidViewport(vpA)).not.toThrow();
    expect(() => assertValidViewport(vpB)).not.toThrow();
    // (4) هندسة بفضاء الصفحة لاتّزجية التكبير بنيوياً؛ وبفضاء العرض تنكسر تحت الإطارين
    const geoPage: MaskGeometry = { bbox: bboxFromPolygon(P), polygon: P, sourceWidth: W, sourceHeight: H, space: 'page' };
    expect(isZoomInvariant(geoPage, vpA, vpB)).toBe(true);
    const dispPoly = geoPage.polygon!.map((v) => {
      const q = imageToDisplay({ x: v[0]!, y: v[1]! }, vpA);
      return [q.x, q.y];
    });
    const geoDisplay: MaskGeometry = {
      bbox: imageToDisplayBox(geoPage.bbox, vpA),
      polygon: dispPoly,
      sourceWidth: W,
      sourceHeight: H,
      space: 'display',
    };
    expect(isZoomInvariant(geoDisplay, vpA, vpB)).toBe(false);
    // (5) عيّنات مراكز بكسلات (مأمونة من انقلاب floor عند الحدود): كل نقطة تعود عبر
    //     جولة العرض وجولة الكانفس ومسار الصناديق إلى مؤشر بكسل القنعة نفسه
    const xs = [3.5, 17.5, 31.5, 45.5, 59.5, 73.5, 87.5, 101.5, 115.5];
    const ys = [7.5, 23.5, 39.5, 55.5, 71.5, 87.5, 103.5, 119.5, 135.5, 151.5];
    for (const vp of [vpA, vpB]) {
      for (const px of xs) {
        for (const py of ys) {
          const p: Pt = { x: px, y: py };
          const idx = Math.floor(p.y) * W + Math.floor(p.x);
          const qDisp = displayToImage(imageToDisplay(p, vp), vp);
          expect(Math.floor(qDisp.y) * W + Math.floor(qDisp.x), `display ${JSON.stringify(p)}`).toBe(idx);
          const qCanvas = displayToImage(canvasToDisplay(displayToCanvas(imageToDisplay(p, vp), vp), vp), vp);
          expect(Math.floor(qCanvas.y) * W + Math.floor(qCanvas.x), `canvas ${JSON.stringify(p)}`).toBe(idx);
          // مسار canvasToImageBox: صندوق بكسل النقطة يذهب كانفس ويعود للمؤشر ذاته
          const ub: BBox = { x: p.x - 0.25, y: p.y - 0.25, w: 0.5, h: 0.5 };
          const rb = canvasToImageBox(imageToCanvasBox(ub, vp), vp);
          expect(Math.floor(rb.x + 0.25), `box-route ${JSON.stringify(p)}`).toBe(Math.floor(p.x));
          expect(Math.floor(rb.y + 0.25), `box-route ${JSON.stringify(p)}`).toBe(Math.floor(p.y));
        }
      }
      // (6) الصندوق المرسوم نفسه: جولة عرض وجولة كانفس كلاهما ضمن 1e-9 لكل حقل
      const rd = displayToImageBox(imageToDisplayBox(rectBox, vp), vp);
      const rc = canvasToImageBox(imageToCanvasBox(rectBox, vp), vp);
      for (const k of ['x', 'y', 'w', 'h'] as const) {
        expect(Math.abs(rd[k] - rectBox[k]), `display ${k}`).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(rc[k] - rectBox[k]), `canvas ${k}`).toBeLessThanOrEqual(1e-9);
      }
    }
  });

  it('crop-subrect-raster-parity: استخراج القصّ من النقطية ≡ قصّ الهندسة وإعادة تنقيطها', () => {
    const W = 120;
    const H = 160;
    // (1) صفحة كاملة بخماسي صحيح الرؤوس (محدّب CCW) وهندسة مثابرة بفضاء الصفحة
    const P: number[][] = [
      [10, 8],
      [60, 12],
      [70, 40],
      [40, 55],
      [8, 30],
    ];
    const geo: MaskGeometry = { bbox: bboxFromPolygon(P), polygon: P, sourceWidth: W, sourceHeight: H, space: 'page' };
    const full = createMask(W, H);
    stampPolygon(full, P, true);
    expect(countMaskPixels(full)).toBeGreaterThan(0);
    // (2) قصّ يقطع الخماسي جزئياً + نسخة قادمة كاملة الحقول (version+1 وبصمة مرفوعة)
    const C: BBox = { x: 40, y: 20, w: 50, h: 35 };
    const nextRef: ImageVersionRef = {
      pageId: 'pg-synth-0',
      lineage: 'original',
      version: 1,
      contentHash: 'c0ffee16'.repeat(4),
      width: C.w,
      height: C.h,
    };
    const re = reAnchorOnCrop(geo, nextRef, C);
    expect(re).not.toBeNull();
    // (3) bbox المُعاد = تقاطع bbox∩القصّ مُزاحاً — محسوباً عبر مسار crop-space نفسه
    const ix = Math.max(geo.bbox.x, C.x);
    const iy = Math.max(geo.bbox.y, C.y);
    const iw = Math.min(geo.bbox.x + geo.bbox.w, C.x + C.w) - ix;
    const ih = Math.min(geo.bbox.y + geo.bbox.h, C.y + C.h) - iy;
    const expectedBBox = imageBoxToCropBox({ x: ix, y: iy, w: iw, h: ih }, C);
    for (const k of ['x', 'y', 'w', 'h'] as const) {
      expect(Math.abs(re!.bbox[k] - expectedBBox[k]), k).toBeLessThanOrEqual(1e-9);
    }
    expect(re!.sourceWidth).toBe(nextRef.width);
    expect(re!.sourceHeight).toBe(nextRef.height);
    expect(re!.space).toBe('page');
    expect(re!.polygon).toEqual(translatePolygon(clipPolygonToBBox(P, C), -C.x, -C.y));
    // (4) المقارنة النقطية: الاستخراج الفرعي المباشر مقابل تنقيط الهندسة المُعادة —
    //     تطابق تام متوقع (رؤوس صحيحة وإزاحة صحيحة)؛ وأي اختلاف تبقّي من التقاء
    //     أخذ العيّنات عند المراكز بالقصّ المستمر فيُكمَّم بصدق: حزام حافة ≤1px فقط
    const ext = extractSubRect(full, C);
    const fresh = createMask(C.w, C.h);
    stampPolygon(fresh, re!.polygon!, true);
    let diff = 0;
    let maxDist = 0;
    let allInBand = true;
    for (let v = 0; v < C.h; v++) {
      for (let u = 0; u < C.w; u++) {
        if (ext.data[v * C.w + u]! !== fresh.data[v * C.w + u]!) {
          diff++;
          const d = distToSegments(u + 0.5, v + 0.5, re!.polygon!);
          maxDist = Math.max(maxDist, d);
          if (d > 1 + 1e-9) allInBand = false;
        }
      }
    }
    expect(allInBand, `symmetric difference = ${diff}px, max center-to-edge = ${maxDist.toFixed(6)}px`).toBe(true);
    expect(maxDist).toBeLessThanOrEqual(1 + 1e-9);
    // (5) سالب: قصّ كلياً خارج الصفحة ⇒ reAnchorOnCrop يعيد null والاستخراج كله أصفار
    const COut: BBox = { x: 200, y: 175, w: 40, h: 30 };
    expect(clipBoxToSource(COut, W, H)).toBeNull();
    expect(
      reAnchorOnCrop(geo, { ...nextRef, version: 2, contentHash: 'baadf00d'.repeat(4) }, COut),
    ).toBeNull();
    expect(countMaskPixels(extractSubRect(full, COut))).toBe(0);
  });

  it('cleanup-store-anchor-roundtrip: إعادة إرساء القناع على نسخة نصف القياس تبقى بالبايت عبر الإغلاق/الفتح والأصل لا يُمسّ', async () => {
    const ctx = makeContext();
    try {
      const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
      const projDir = meta.dirPath;
      let docId = '';
      let pageId = '';
      let originalShaAtStart = '';
      let strokesV1Json = '';
      let strokesV2Json = '';
      let geoV1Json = '';
      let png2Sha = '';
      const opened = ctx.projects.openProject(meta.id);
      try {
        const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
        pageId = page.id;
        // بصمة الأصل قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
        originalShaAtStart = sha256File(page.originalPath);
        // (1) مرساة الأصل v0 + هندسة قناع حقيقية بأبعاد الصفحة (فضاء page حصراً)
        const anchorV0: ImageVersionRef = {
          pageId: page.id,
          lineage: 'original',
          version: 0,
          contentHash: page.hash,
          width: page.width,
          height: page.height,
        };
        expect(validateImageVersionRef(anchorV0)).toEqual([]);
        const boxV1: BBox = { x: 20, y: 30, w: 200, h: 150 };
        const geoV1: MaskGeometry = {
          bbox: boxV1,
          polygon: polygonFromBBox(boxV1),
          sourceWidth: page.width,
          sourceHeight: page.height,
          space: 'page',
        };
        geoV1Json = JSON.stringify(geoV1);
        const m1 = createMask(page.width, page.height);
        stampPolygon(m1, geoV1.polygon!, true);
        const strokesV1 = [{ tool: 'polygon', geometry: geoV1, anchor: anchorV0 }];
        strokesV1Json = JSON.stringify(strokesV1);
        const doc = insertMaskDocument(opened.db, {
          pageId: page.id,
          regionId: null,
          kind: 'clean',
          imageHash: page.hash,
          width: page.width,
          height: page.height,
        });
        docId = doc.id;
        const v1 = insertMaskVersion(opened.db, projDir, {
          documentId: doc.id,
          version: 1,
          png: await maskToPng(m1),
          width: page.width,
          height: page.height,
          sourceImageHash: page.hash,
          sourceWidth: page.width,
          sourceHeight: page.height,
          strokes: strokesV1,
          paintedPx: countMaskPixels(m1),
          author: 'user',
        });
        expect(v1.assetId).not.toBeNull();
        expect(existsSync(join(projDir, 'assets', 'masks', doc.id, 'v1.png'))).toBe(true);
        // (2) إعادة إرساء على نسخة نصف القياس: مرساة جديدة كاملة (version+1 وبصمة
        //     مرفوعة) — المستدعي يبنيها ولا يتحور المرجع القديم أبداً
        const anchorV1: ImageVersionRef = {
          pageId: page.id,
          lineage: 'original',
          version: 1,
          contentHash: 'f01dfeed'.repeat(8),
          width: page.width / 2,
          height: page.height / 2,
        };
        const geoV2 = reAnchorOnResize(geoV1, anchorV1, 0.5, 0.5);
        expect(validateMaskGeometry(geoV2, { enforcePageSpace: true })).toEqual([]); // ضابط موجب
        const m2 = createMask(anchorV1.width, anchorV1.height);
        stampPolygon(m2, geoV2.polygon!, true);
        const png2 = await maskToPng(m2);
        png2Sha = sha256Bytes(png2);
        const strokesV2 = [{ tool: 'polygon', geometry: geoV2, anchor: anchorV1 }];
        strokesV2Json = JSON.stringify(strokesV2);
        const v2 = insertMaskVersion(opened.db, projDir, {
          documentId: doc.id,
          version: 2,
          png: png2,
          width: anchorV1.width,
          height: anchorV1.height,
          sourceImageHash: anchorV1.contentHash,
          sourceWidth: anchorV1.width,
          sourceHeight: anchorV1.height,
          strokes: strokesV2,
          paintedPx: countMaskPixels(m2),
          author: 'user',
          parentVersionId: v1.id,
        });
        expect(v2.assetId).not.toBeNull();
        expect(existsSync(join(projDir, 'assets', 'masks', doc.id, 'v2.png'))).toBe(true);
        // (3) الأصل لم يتحور: نقاء reAnchorOnResize في الذاكرة وملف الصفحة لم يُمسّ
        expect(JSON.stringify(geoV1)).toBe(geoV1Json);
        expect(sha256File(page.originalPath)).toBe(originalShaAtStart);
      } finally {
        opened.db.close();
      }
      // (4) الإغلاق ثم الحفظ ثم إعادة الفتح — قراءة كل شيء من اتصال جديد فعلياً
      ctx.projects.saveProject(meta.id);
      const reopened = ctx.projects.openProject(meta.id);
      try {
        const page = ctx.projects.listPages(reopened.db, chapterId)[0]!;
        expect(page.id).toBe(pageId);
        const state = readCleanupState(reopened.db, pageId, meta.id);
        expect(state.maskDocuments).toHaveLength(1);
        expect(state.maskVersions).toHaveLength(2);
        expect(state.maskAssets).toHaveLength(2);
        const v1Row = state.maskVersions.find((r) => r.version === 1)!;
        const v2Row = state.maskVersions.find((r) => r.version === 2)!;
        // (أ) الضربات (وفيها الهندسة) باقية بالبايت — JSON.stringify حرفياً قبل/بعد
        expect(JSON.stringify(v1Row.strokes)).toBe(strokesV1Json);
        expect(JSON.stringify(v2Row.strokes)).toBe(strokesV2Json);
        // (ب) حقول المرساة الستة محفوظة حرفياً: نسخة القياس الجديدة والأصل البكر
        const expectedAnchor: ImageVersionRef = {
          pageId: page.id,
          lineage: 'original',
          version: 1,
          contentHash: 'f01dfeed'.repeat(8),
          width: page.width / 2,
          height: page.height / 2,
        };
        const s2 = v2Row.strokes as Array<{ anchor: ImageVersionRef }>;
        expect(s2[0]!.anchor.pageId).toBe(expectedAnchor.pageId);
        expect(s2[0]!.anchor.lineage).toBe(expectedAnchor.lineage);
        expect(s2[0]!.anchor.version).toBe(expectedAnchor.version);
        expect(s2[0]!.anchor.contentHash).toBe(expectedAnchor.contentHash);
        expect(s2[0]!.anchor.width).toBe(expectedAnchor.width);
        expect(s2[0]!.anchor.height).toBe(expectedAnchor.height);
        expect(s2[0]!.anchor).toEqual(expectedAnchor);
        const docRow = state.maskDocuments[0]!;
        expect(docRow.id).toBe(docId);
        expect(docRow.pageId).toBe(pageId);
        expect(docRow.imageHash).toBe(page.hash); // مرساة المستند = الأصل البكر v0
        expect(docRow.width).toBe(page.width);
        expect(docRow.height).toBe(page.height);
        expect(
          validateImageVersionRef({
            pageId: docRow.pageId,
            lineage: 'original',
            version: 0,
            contentHash: docRow.imageHash,
            width: docRow.width,
            height: docRow.height,
          }),
        ).toEqual([]);
        // الأصل المستقل على القرص: مساره وبصمته وأبعاده كما كُتبت
        const assetV2 = state.maskAssets.find((a) => a.id === v2Row.assetId)!;
        expect(assetV2.filePath).toBe(`assets/masks/${docId}/v2.png`);
        expect(existsSync(join(projDir, assetV2.filePath))).toBe(true);
        expect(assetV2.sha256).toBe(png2Sha);
        expect(assetV2.width).toBe(page.width / 2);
        expect(assetV2.height).toBe(page.height / 2);
        // (ج) المرساة القديمة لم تُمسّ: هندسة v1 باقية بالبايت والأصل لم يتغير (NFR-T5-001)
        const s1 = v1Row.strokes as Array<{ geometry: MaskGeometry }>;
        expect(JSON.stringify(s1[0]!.geometry)).toBe(geoV1Json);
        expect(sha256File(page.originalPath)).toBe(originalShaAtStart);
        // (د) سالب: هندسة بفضاء ≠ 'page' تُرفض ببوابة استمرارية القناع بالكود المصنَّف
        const geoBad: MaskGeometry = { ...(s1[0]!.geometry as MaskGeometry), space: 'display' };
        const issues = validateMaskGeometry(geoBad, { enforcePageSpace: true });
        expect(issues).toEqual([{ code: 'PERSISTED_MASK_NOT_PAGE_SPACE', field: 'space' }]);
        expect(() => {
          if (issues.length > 0) {
            throw new Error(`INVALID_INPUT:${issues.map((i) => `${i.code}@${i.field}`).join(',')}`);
          }
        }).toThrow(/PERSISTED_MASK_NOT_PAGE_SPACE/); // نمط requireValid في المخزن حرفياً
      } finally {
        reopened.db.close();
      }
    } finally {
      ctx.appDb.close();
      rmSync(ctx.root, { recursive: true, force: true });
    }
  });

  it('provider-tiling-parity: تبليط KŌMA لسياسة openai على ويبتون 800×2400 يغطي الحبر الممسوح كله', () => {
    const W = 800;
    const H = 2400;
    // (1) قناع ويبتون: مستطيل طويل يخترق الشريحتين + رباعي في الشريحة السفلى
    const m = createMask(W, H);
    stampRect(m, { x: 100, y: 300, w: 500, h: 1800 }, true);
    stampPolygon(m, [
      [150, 2000],
      [650, 2050],
      [600, 2350],
      [180, 2300],
    ], true);
    const S = paintedBBox(m); // صندوق الحبر من النقطية نفسها — لا من هندسة مُعلنة
    expect(S).toEqual({ x: 100, y: 300, w: 551, h: 2050 });
    // (2) خطة openai: أكبر ضلع 2400 > 1800 ⇒ مقطّعة KŌMA بقسمين اثنين بالضبط
    const plan = deriveProviderDimsPlan({
      sourceWidth: W,
      sourceHeight: H,
      maskPngBytes: null,
      policy: PROVIDER_DIMS_POLICIES['openai-images'],
    });
    expect(plan.strategy).toBe('tiled');
    expect(plan.tiles).toHaveLength(2);
    expect(plan.joinOverlapPx).toBe(KOMA_OVERLAP_PX);
    expect(plan.maxConcurrent).toBe(KOMA_MAX_CONCURRENT);
    expect(plan.targetWidth).toBe(W); // حارس S5-008: الهدف أبعاد المصدر نفسها
    expect(plan.targetHeight).toBe(H);
    // (3) كل قسمة: أضلاعها ≤1800 والمحور المقطّع (y هنا) ≤1400، وأبعاد طلبها مكبوسة
    //     ÷16 لا تتجاوز الضلع، وفيها حبر فعلي عند استخراج نطاقها من النقطية
    let prevBottom = -1;
    for (const t of plan.tiles) {
      expect(t.box.w).toBeLessThanOrEqual(KOMA_MAX_TILE_DIM);
      expect(t.box.h).toBeLessThanOrEqual(KOMA_MAX_TILE_DIM);
      expect(t.box.h).toBeLessThanOrEqual(KOMA_SEGMENT);
      expect(t.requestWidth % 16).toBe(0);
      expect(t.requestHeight % 16).toBe(0);
      expect(t.requestWidth).toBeLessThanOrEqual(t.box.w);
      expect(t.requestHeight).toBeLessThanOrEqual(t.box.h);
      expect(countMaskPixels(extractSubRect(m, t.box)), JSON.stringify(t.box)).toBeGreaterThan(0);
      expect(clipBoxToSource(t.box, W, H)).not.toBeNull();
      if (prevBottom >= 0) {
        expect(prevBottom - t.box.y).toBe(KOMA_OVERLAP_PX); // تداخل الخياطة 160 بالضبط
      }
      prevBottom = t.box.y + t.box.h;
    }
    // (4) اتحاد KŌMA يغطي صندوق الحبر الممسوح: كل صف وكل عمود داخل قسمة على الأقل
    const uncoveredRows: number[] = [];
    const uncoveredCols: number[] = [];
    for (let y = S!.y; y < S!.y + S!.h; y++) {
      if (!plan.tiles.some((t) => t.box.y <= y && y < t.box.y + t.box.h)) uncoveredRows.push(y);
    }
    for (let x = S!.x; x < S!.x + S!.w; x++) {
      if (!plan.tiles.some((t) => t.box.x <= x && x < t.box.x + t.box.w)) uncoveredCols.push(x);
    }
    expect(uncoveredRows, `${uncoveredRows.length} صفوف مكشوفة`).toEqual([]);
    expect(uncoveredCols, `${uncoveredCols.length} أعمدة مكشوفة`).toEqual([]);
    // (5) إحاطة حدود الاتحاد (بعد clipBoxToSource) للصندوق الممسوح إحاطة كاملة
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const t of plan.tiles) {
      const c = clipBoxToSource(t.box, W, H)!;
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + c.w);
      maxY = Math.max(maxY, c.y + c.h);
    }
    expect(S!.x >= minX && S!.y >= minY && S!.x + S!.w <= maxX && S!.y + S!.h <= maxY).toBe(true);
  });
});
