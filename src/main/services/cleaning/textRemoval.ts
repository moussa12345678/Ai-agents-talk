// TextRemovalEngine — STAGE 05 · PHASE 10 · FR-T5-001 (قبول المصفوفة صف 10)
// محرك إزالة النص: مُقدِّر مستوى الخلفية على حلقة المنطقة (التحكيم 10-1/10-7)
// يقرر المسار (مسطحة/متدرجة/سحابة) ثم يطبّق التعبئة عبر المحرك التقليدي، مع دورة
// حياة مهمة كاملة على مخزن التنظيف (PENDING→READY→RUNNING→CANDIDATE/FAILED).
//
// القوانين الملزمة لهذا الملف (كلها من التحكيمات المركزية 10-1..10-23):
//
//  (1) صفر-شبكة للمسار التقليدي (وراثة الموقف ثلاثي الطبقات P08 §5): هذه الوحدة
//      لا تستورد fetch ولا http ولا تستدعي البوابة إطلاقاً؛ الشبكة تسكن المهايئات
//      حصراً ولا تُبلغ إلا عبر الاستيراد الساكن الوحيد runCleaningInpaint من
//      ../ai/cleaningInpaint (منسّق الترميم) — وهو نفسه لا يستورد fetch. مسار
//      method='traditional' لا يلمس هذا الاستيراد أصلاً (المسار السحابي فقط).
//  (2) قانون الأبعاد (10-3/10-4): قناع المنطقة/مستند القناع MUST يساوي أبعاد
//      الصورة حرفياً — أي تباين ⇒ رفض مصنَّف MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>
//      بلا أي resize صامت (مهايئ سحابي واحد يغيّر الأبعاد بصمت؛ المحرك يرفض بصوت).
//  (3) فك مستندات القناع عند حدود المحرك (10-2): maskFromPng (قناة ألفا حصراً —
//      عقد القطبية الآمن G07) ثم ثنينة ≥128 شاملة (قانون P07 — maskEditor.ts:167-169):
//      منحدرات feather الناعمة تصبح ثنائية عند حدود المحرك.
//  (4) لا تمويه إطلاقاً (10-6): التعبئة تُطبَّق عبر runTraditionalOp بوسمي
//      solid-fill/gradient-fill حصراً — edge-blend ممنوع بالعقد (استبدال كامل
//      اللوحة حرفياً: traditional.ts:296-315 + traditionalEngine.ts:438-463).
//  (5) عدم التخريب (NFR-T5-001): الأصل يُقرأ فقط؛ كل كتابة تمر عبر المخزن
//      (storeCleanupArtifact — write-once تحت assets/cleanup/candidates/).
//  (6) الأصل PNG فقط هذا الطور: decodeImagePng يفشل على غير PNG ⇒
//      INPUT_DECODE_FAILED (قيد موثق — الأنواع الأخرى أطوار لاحقة).
//
// اصطلاحات الأخطاء المصنَّفة (موثقة لحصائل الاختبار): أكواد العائلة
// *_NOT_FOUND/*_STALE/INPUT_DECODE_FAILED تحمل معرفها (REGION_NOT_FOUND:<id>)؛
// MASK_REGION_LOCKED:<regionId> وMASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H> بصيغة
// التحكيم الحرفية؛ وTEXT_REMOVAL_NEEDS_CLOUD:background-unreliable و
// TEXT_REMOVAL_NO_INK وTEXT_REMOVAL_PROTECTED_FULLY حرفية بلا معامل؛ ورفض
// قانون فضاء الصورة (assertImageSpace) يُبلَّغ MASK_SPEC_INVALID:<code>@<field>.
// شكل الإلغاء (10-11): AI_CANCELLED ⇒ المهمة CANCELLED (قانوني من RUNNING) بينما
// ناتج الدالة union مجمّد (CANDIDATE|FAILED) فيعود status='FAILED' مع خطأ
// 'AI_CANCELLED: …' — الشكل الموثق هذا مقصود. اصطلاح المسار عند الفشل قبل
// تحديده: مهمة تقليدية ⇒ 'needs-cloud' (لم يُنتج مسار تقليدي)، سحابية ⇒
// 'cloud-dispatch'.

import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type { BBox, RegionType } from '../../../shared/domain/types';
import { clipBoxToSource, polygonFromBBox } from '../../../shared/cleaning/geometry';
import { assertImageSpace } from '../../../shared/cleaning/providerSpace';
import {
  TEXT_REMOVAL_BOUNDS,
  TEXT_REMOVAL_ENGINE_VERSION,
  fitBackgroundPlane,
  validateTextRemovalParams,
} from '../../../shared/cleaning/textRemoval';
import type {
  BackgroundPlane,
  RingSample,
  TextRemovalParams,
  TextRemovalRoute,
} from '../../../shared/cleaning/textRemoval';
import type { PixelPoint, Rgb, RgbaImage } from '../../../shared/cleaning/traditional';
import type { CleaningInpaintRequest, MaskSpec } from '../../../shared/contracts/cleaning';
import {
  analyzeFlatFill,
  cloneMask,
  combineMask,
  countMaskPixels,
  createMask,
  maskFromPng,
  maskToPng,
  morphBox,
  stampPolygon,
  stampRect,
} from '../editor/maskOps';
import type { MaskBuffer } from '../editor/maskOps';
import { runCleaningInpaint } from '../ai/cleaningInpaint';
import type { CleaningInpaintDeps } from '../ai/cleaningInpaint';
import { AiError } from '../ai/errors';
import { isPathInside } from '../security/containment';
import { decodeImagePng, encodeImagePng, runTraditionalOp } from './traditionalEngine';
import {
  insertCleanupJob,
  setCleanupJobError,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from './cleanupStore';
import { getMaskDocumentState } from './maskEditor';
import type { MaskDocumentState } from './maskEditor';

// ---- الأوامر السحابية الافتراضية ----

/** أمر الترميم السحابي الافتراضي لإزالة النص — إنجليزي واضح (عقد المزودين). */
export const DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT =
  'Remove all text inside the masked region and reconstruct the background naturally, matching the surrounding colors, gradients, and texture. Do not alter anything outside the masked region.';

// ---- بناء قناع المنطقة من الهندسة (10-4) ----

/** هندسة منطقة واحدة كما تُقرأ من صف regions وقت التنفيذ (إغلاق TOCTOU — 10-9). */
export interface RegionGeometryInput {
  regionId: string;
  regionType: RegionType;
  bbox: BBox;
  polygon: number[][] | null;
  locked: boolean;
}

/**
 * بناء قناع المنطقة من الهندسة: مضلع بثلاثة رؤوس فأكثر ⇒ stampPolygon (قصّ ذاتي
 * عند حدود اللوحة)؛ وإلا stampRect على bbox مقصوصاً clipBoxToSource (خارج كلياً ⇒
 * قناع فارغ — البادئ يلتقطه MASK_EMPTY). مناطق الفكر (regionType='thought') ⇒
 * تآكل morphBox(thoughtErodePx, dilate=false) قبل الإعادة — بديل الأقنعة المحترفة
 * للحواف المتموجة (قيد موثق: لا أقنعة scallop-aware هذا الطور). الناتج ثنائي
 * (0/255) بأبعاد اللوحة المطلوبة حرفياً؛ الدالة لا ترمي أبداً (المصنَّفات في
 * دورة الحياة).
 */
export function buildZoneMaskFromGeometry(
  geo: RegionGeometryInput,
  width: number,
  height: number,
): MaskBuffer {
  const mask = createMask(width, height);
  if (geo.polygon !== null && geo.polygon.length >= 3) {
    stampPolygon(mask, geo.polygon, true);
  } else {
    const clipped = clipBoxToSource(geo.bbox, width, height);
    if (clipped !== null) stampRect(mask, clipped, true);
  }
  if (geo.regionType === 'thought') {
    morphBox(mask, TEXT_REMOVAL_BOUNDS.thoughtErodePx, false);
  }
  return mask;
}

// ---- قلب المحرك: مُقدِّر الحلقة + التعبئة (10-1/10-5/10-6/10-7) ----

/** مدخل القلب: صورة مفكوكة + قناع منطقة بأبعادها + نمط التعبئة ونوع المنطقة
 *  (regionType معلوماتي عند القلب — تآكل الفكر يسكن buildZoneMaskFromGeometry). */
export interface TextRemovalCoreInput {
  image: RgbaImage;
  zone: MaskBuffer;
  fillMode: 'ink' | 'zone';
  regionType: RegionType;
}

/** نتيجة القلب: المسار المحسوم + الصورة المعبّأة + وصف التعبئة + قناعها الفعلي. */
export interface TextRemovalCoreResult {
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  out: RgbaImage;
  fillColor: Rgb | null;
  gradient: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null;
  fillMask: MaskBuffer | null;
  affectedPx: number;
}

/** المدى المرسوم لقناع (بكسلات > 0) — null حين فارغ. */
interface PaintedBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function paintedBounds(m: MaskBuffer): PaintedBounds | null {
  let minX = -1;
  let minY = -1;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < m.height; y++) {
    const row = y * m.width;
    for (let x = 0; x < m.width; x++) {
      if (m.data[row + x]! > 0) {
        if (minX < 0 || x < minX) minX = x;
        if (minY < 0 || y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  return minX < 0 ? null : { minX, minY, maxX, maxY };
}

/** نسخة جديدة كاملة (قانون copy-on-write — NFR-T5-001). */
function cloneRgba(image: RgbaImage): RgbaImage {
  return { width: image.width, height: image.height, rgba: new Uint8Array(image.rgba) };
}

/** لون المستوى عند نقطة — قصّ إلى بايت وتقريب نصف-أعلى (عقد Rgb الصحيح). */
function planeColorAt(p: BackgroundPlane, x: number, y: number): Rgb {
  const ch = (c: number): number => {
    const v = p.alpha[c]! + p.beta[c]! * x + p.gamma[c]! * y;
    return Math.max(0, Math.min(255, Math.round(v)));
  };
  return { r: ch(0), g: ch(1), b: ch(2) };
}

/**
 * استخراج عينات الحلقة الداخلية (10-1): بكسلات zone=255 التي تبعد عن حدود
 * المنطقة مسافة تشيبيشيف ≤ ringPx — تُحسب بتآكل المنطقة ringPx ثم XOR (كل ما
 * ذاب في التآكل هو خارج الحلقة). عينات الحلقة تحتضن حدود المنطقة المرسومة،
 * فمداها المكاني هو المدى المرسوم نفسه (مرجع تصنيف fitBackgroundPlane).
 */
function extractRingSamples(image: RgbaImage, zone: MaskBuffer, bounds: PaintedBounds): RingSample[] {
  const eroded = cloneMask(zone);
  morphBox(eroded, TEXT_REMOVAL_BOUNDS.ringPx, false);
  const samples: RingSample[] = [];
  for (let y = bounds.minY; y <= bounds.maxY; y++) {
    for (let x = bounds.minX; x <= bounds.maxX; x++) {
      const i = y * zone.width + x;
      if (zone.data[i]! === 255 && eroded.data[i]! === 0) {
        const p = i * 4;
        samples.push({ x, y, r: image.rgba[p]!, g: image.rgba[p + 1]!, b: image.rgba[p + 2]! });
      }
    }
  }
  return samples;
}

/**
 * قناع الحبر (10-5، نمط ink): بكسلات داخل المنطقة تبعد عن تنبؤ المستوى أكثر من
 * inkTau (بقايا تشيبيشيف لكل قناة) ⇒ حبر؛ ثم تمدد inkDilatePx ثم تقاطع مع
 * المنطقة (fill ⊆ zone حرفياً). العتبة صارمة (> inkTau) — المطابق للتنبؤ ليس حبراً.
 */
function inkMaskFromPlane(image: RgbaImage, zone: MaskBuffer, plane: BackgroundPlane): MaskBuffer {
  const ink = createMask(zone.width, zone.height);
  for (let y = 0; y < zone.height; y++) {
    for (let x = 0; x < zone.width; x++) {
      const i = y * zone.width + x;
      if (zone.data[i]! === 0) continue;
      const dr = Math.abs(image.rgba[i * 4]! - (plane.alpha[0] + plane.beta[0] * x + plane.gamma[0] * y));
      if (dr > TEXT_REMOVAL_BOUNDS.inkTau) {
        ink.data[i] = 255;
        continue;
      }
      const dg = Math.abs(image.rgba[i * 4 + 1]! - (plane.alpha[1] + plane.beta[1] * x + plane.gamma[1] * y));
      if (dg > TEXT_REMOVAL_BOUNDS.inkTau) {
        ink.data[i] = 255;
        continue;
      }
      const db = Math.abs(image.rgba[i * 4 + 2]! - (plane.alpha[2] + plane.beta[2] * x + plane.gamma[2] * y));
      if (db > TEXT_REMOVAL_BOUNDS.inkTau) ink.data[i] = 255;
    }
  }
  morphBox(ink, TEXT_REMOVAL_BOUNDS.inkDilatePx, true);
  // التقاطع مع المنطقة: التمدد قد يخرج عنها — كل خروج يُصفَّر.
  for (let i = 0; i < ink.data.length; i++) {
    if (zone.data[i]! === 0) ink.data[i] = 0;
  }
  return ink;
}

/** بقايا تشيبيشيف لعينة حلقة ضد المستوى المُعاد (إعادة بناء مجموعة الناجين). */
function ringChebyshev(plane: BackgroundPlane, s: RingSample): number {
  const dr = Math.abs(s.r - (plane.alpha[0] + plane.beta[0] * s.x + plane.gamma[0] * s.y));
  const dg = Math.abs(s.g - (plane.alpha[1] + plane.beta[1] * s.x + plane.gamma[1] * s.y));
  const db = Math.abs(s.b - (plane.alpha[2] + plane.beta[2] * s.x + plane.gamma[2] * s.y));
  return Math.max(dr, dg, db);
}

/** وسيط قناة — نفس اصطلاح analyzeFlatFill (s[floor(n/2)] بعد الفرز التصاعدي). */
function medianChannel(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/**
 * لون التعبئة المسطحة (10-6): بوابة A4 المعتمدة analyzeFlatFill على قناع
 * التعبئة (تعيّن خلفية داخل صندوق القناع وخارجه — تعمل لأن القناع مُشكَّل)؛
 * إن لم تُصدر لوناً (الرفض المبكر <16 عينة، أو جوف غير مسطح فعلاً) ⇒ وسط كل
 * قناة على «ناجيي» الحلقة — يُعاد بناؤهم حتمياً من المستوى المُعاد (بقايا ≤
 * outlierTau؛ قد يختلف عن المجموعة الداخلية للملاءمة في حالات حدّية نادرة —
 * قيمة وسيطة لا تتأثر عملياً بها). غياب ناجين كلياً ⇒ كل عينات الحلقة.
 */
function resolveFlatFillColor(
  image: RgbaImage,
  fillMask: MaskBuffer,
  samples: readonly RingSample[],
  plane: BackgroundPlane,
): Rgb {
  const analysis = analyzeFlatFill(image, fillMask);
  if (analysis.isFlat && analysis.fillColor !== null) return analysis.fillColor;
  const survivors = samples.filter((s) => ringChebyshev(plane, s) <= TEXT_REMOVAL_BOUNDS.outlierTau);
  const pool: readonly RingSample[] = survivors.length > 0 ? survivors : samples;
  return {
    r: medianChannel(pool.map((s) => s.r)),
    g: medianChannel(pool.map((s) => s.g)),
    b: medianChannel(pool.map((s) => s.b)),
  };
}

/**
 * محور التدرج (10-6): الاتجاه = متوسط (β,γ) عبر القنوات؛ عند انعدامه (تدرجات
 * متعاكسة تلغي المتوسط) ⇒ مركّبات القناة الأقوى (أقصى |β|+|γ|). a/b = زاويتا
 * المدى المرسوم للمنطقة بأدنى/أقصى إسقاط على الاتجاه (الترتيب ثابت والكسر
 * حتمي — أول زاوية بالترتيب المثبت تفوز). من = plane(a)، إلى = plane(b) مقرّبين
 * إلى صحيح 0..255. زاوية متلاشية (a ≡ b) ⇒ null (يحوّلها القلب إلى needs-cloud —
 * حارس وسام GRADIENT_DEGENERATE). ملاحظة صدق: وسم gradient-fill يستوفي على محور
 * a→b حصراً فالتدرجات القُطرية تقريبية بطبيعة الوسم المجمد (بوابتا span/residual
 * تحفظان حدود الانحراف).
 */
function gradientFromPlane(
  plane: BackgroundPlane,
  bounds: PaintedBounds,
): { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null {
  let dx = (plane.beta[0] + plane.beta[1] + plane.beta[2]) / 3;
  let dy = (plane.gamma[0] + plane.gamma[1] + plane.gamma[2]) / 3;
  if (Math.abs(dx) < 1e-12 && Math.abs(dy) < 1e-12) {
    let best = 0;
    let bestMag = 0;
    for (let c = 0; c < 3; c++) {
      const mag = Math.abs(plane.beta[c]!) + Math.abs(plane.gamma[c]!);
      if (mag > bestMag) {
        bestMag = mag;
        best = c;
      }
    }
    dx = plane.beta[best]!;
    dy = plane.gamma[best]!;
    if (Math.abs(dx) < 1e-12 && Math.abs(dy) < 1e-12) return null;
  }
  const corners: PixelPoint[] = [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ];
  const proj = (p: PixelPoint): number => p.x * dx + p.y * dy;
  let a = corners[0]!;
  let b = corners[0]!;
  let minP = proj(a);
  let maxP = minP;
  for (const c of corners) {
    const p = proj(c);
    if (p < minP) {
      minP = p;
      a = c;
    } else if (p > maxP) {
      maxP = p;
      b = c;
    }
  }
  if (a.x === b.x && a.y === b.y) return null;
  return { from: planeColorAt(plane, a.x, a.y), to: planeColorAt(plane, b.x, b.y), a, b };
}

/**
 * حراسة بنية جوف المنطقة (التحكيم 10-24 — نمط ink حصراً): الخلفية الفعلية
 * التي ستبقى ظاهرة حول التعبئة هي zone∧¬fillMask — إن لم تكن على شكل المسار
 * المحسوم (مسطحة للمسار flat: انحراف معياري سكاني لكل قناة ≤ interiorStdTau؛
 * مطابقة للمستوى للمسار gradient: متوسط بقايا تشيبيشيف ≤ interiorResidualTau)
 * فالتعبئة ستكون رقعة غريبة فوق نقش ⇒ structured=true ⇒ needs-cloud. أقل من
 * ringMinSamples عينة (حبر يستأثر الجوف) ⇒ false — الثقة للحلقة (موثق).
 * درس TR-07: النقش النقطي رفض ~14% من الحلقة فبدت الناجية مسطحة بينما جوف
 * المنطقة منقّط — هذه الحراسة هي التي تصطاده (قياس ما بعد الإصلاح: std≈60).
 */
function zoneBackgroundStructured(
  image: RgbaImage,
  zone: MaskBuffer,
  fillMask: MaskBuffer,
  plane: BackgroundPlane,
): boolean {
  let n = 0;
  const sum: [number, number, number] = [0, 0, 0];
  const sumSq: [number, number, number] = [0, 0, 0];
  let residualSum = 0;
  for (let i = 0; i < zone.data.length; i++) {
    if (zone.data[i]! === 0 || fillMask.data[i]! !== 0) continue;
    const p = i * 4;
    const r = image.rgba[p]!;
    const g = image.rgba[p + 1]!;
    const b = image.rgba[p + 2]!;
    const x = i % zone.width;
    const y = (i - x) / zone.width;
    n++;
    sum[0] += r; sum[1] += g; sum[2] += b;
    sumSq[0] += r * r; sumSq[1] += g * g; sumSq[2] += b * b;
    const dr = Math.abs(r - (plane.alpha[0] + plane.beta[0] * x + plane.gamma[0] * y));
    const dg = Math.abs(g - (plane.alpha[1] + plane.beta[1] * x + plane.gamma[1] * y));
    const db = Math.abs(b - (plane.alpha[2] + plane.beta[2] * x + plane.gamma[2] * y));
    residualSum += Math.max(dr, dg, db);
  }
  if (n < TEXT_REMOVAL_BOUNDS.ringMinSamples) return false;
  if (plane.kind === 'flat') {
    for (let c = 0; c < 3; c++) {
      const variance = sumSq[c]! / n - (sum[c]! / n) * (sum[c]! / n);
      const std = Math.sqrt(Math.max(0, variance));
      if (std > TEXT_REMOVAL_BOUNDS.interiorStdTau) return true;
    }
    return false;
  }
  return residualSum / n > TEXT_REMOVAL_BOUNDS.interiorResidualTau;
}

/**
 * runTextRemovalCore — القلب الحتمي (10-1/10-5/10-6/10-7/10-24):
 *
 * 1. قانون الأبعاد والبايتات: zone = image حرفياً وإلا رفض مصنَّف
 *    MASK_DIMS_MISMATCH (وبطول المخازن نفسه — مرآة قانون المحرك التقليدي)؛
 *    منطقة فارغة ⇒ MASK_EMPTY (مرآة دفاعية لدورة الحياة).
 * 2. الحلقة الداخلية (سماكة ringPx) ⇒ fitBackgroundPlane: غير موثوق ⇒
 *    needs-cloud مع نسخة جديدة من الصورة بلا أي تعديل (القرار للمستخدم).
 * 3. قناع التعبئة: نمط ink ⇒ كشف الحبر ضد المستوى + تمدد + تقاطع؛ نمط zone ⇒
 *    قناع المنطقة كما هو (احترام تحديد المستخدم — لا إعادة كشف).
 * 4. flat ⇒ لون البوابة A4 بوسيط الحلقة احتياطاً ثم solid-fill؛ gradient ⇒
 *    محور الاتجاه السائد ثم gradient-fill — كلاهما عبر runTraditionalOp حصراً
 *    (لا feather ولا edge-blend إطلاقاً — القانون 4 أعلاه).
 * 5. منطقة فارغة من الحبر (نمط ink) تُعاد كمسار عادي بـ affectedPx=0 — دورة
 *    الحياة هي من ترفضها TEXT_REMOVAL_NO_INK (القرار خارج القلب ليبقى نقي
 *    الواجهة).
 */
export async function runTextRemovalCore(input: TextRemovalCoreInput): Promise<TextRemovalCoreResult> {
  const { image, zone, fillMode } = input;
  if (zone.width !== image.width || zone.height !== image.height) {
    throw new Error(`MASK_DIMS_MISMATCH:${zone.width}x${zone.height}vs${image.width}x${image.height}`);
  }
  if (zone.data.length !== zone.width * zone.height) {
    throw new Error(`MASK_DIMS_MISMATCH:zone.data=${zone.data.length},expected=${zone.width * zone.height}`);
  }
  if (image.rgba.length !== image.width * image.height * 4) {
    throw new Error(
      `MASK_DIMS_MISMATCH:image.rgba=${image.rgba.length},expected=${image.width * image.height * 4}`,
    );
  }
  const bounds = paintedBounds(zone);
  if (bounds === null) throw new Error('MASK_EMPTY:zone');
  // (2) مُقدِّر الحلقة — قرار المسار كله.
  const samples = extractRingSamples(image, zone, bounds);
  const plane = fitBackgroundPlane(samples);
  if (!plane.ok || plane.kind === 'unreliable') {
    return {
      route: 'needs-cloud',
      out: cloneRgba(image),
      fillColor: null,
      gradient: null,
      fillMask: null,
      affectedPx: 0,
    };
  }
  // حراسة النقش (10-24، الوضعان): مرفوضو الحلقة أنفسهم إشارة بنية — الخلفية
  // المسطحة/المتدرجة النظيفة ترفض ≈0%؛ النقش الدوري يرفض نسبة ملموسة (TR-07:
  // 0.139) — الرفض قبل أي تعبئة مسطّحة مزيّفة فوق نقش.
  if (plane.rejectedFrac >= TEXT_REMOVAL_BOUNDS.patternGuardRejectFrac) {
    return {
      route: 'needs-cloud',
      out: cloneRgba(image),
      fillColor: null,
      gradient: null,
      fillMask: null,
      affectedPx: 0,
    };
  }
  // (3) قناع التعبئة — نمطا ink/zone.
  const fillMask = fillMode === 'zone' ? cloneMask(zone) : inkMaskFromPlane(image, zone, plane);
  // حراسة بنية الجوف (10-24، نمط ink حصراً) — ما سيبقى ظاهراً حول التعبئة
  // يجب أن يطابق شكل المسار المحسوم وإلا فالتعبئة رقعة غريبة ⇒ رفض صادق.
  if (fillMode === 'ink' && zoneBackgroundStructured(image, zone, fillMask, plane)) {
    return {
      route: 'needs-cloud',
      out: cloneRgba(image),
      fillColor: null,
      gradient: null,
      fillMask: null,
      affectedPx: 0,
    };
  }
  // (4) التطبيق عبر الموزِّع الموحَّد — لا مسار تطبيق آخر.
  if (plane.kind === 'flat') {
    const fillColor = resolveFlatFillColor(image, fillMask, samples, plane);
    const applied = await runTraditionalOp(image, fillMask, { op: 'solid-fill', color: fillColor });
    return {
      route: 'flat-fill',
      out: applied.image,
      fillColor,
      gradient: null,
      fillMask,
      affectedPx: applied.meta.affectedPx,
    };
  }
  const gradient = gradientFromPlane(plane, bounds);
  if (gradient === null) {
    return {
      route: 'needs-cloud',
      out: cloneRgba(image),
      fillColor: null,
      gradient: null,
      fillMask: null,
      affectedPx: 0,
    };
  }
  const applied = await runTraditionalOp(image, fillMask, {
    op: 'gradient-fill',
    from: gradient.from,
    to: gradient.to,
    a: gradient.a,
    b: gradient.b,
  });
  return {
    route: 'gradient-fill',
    out: applied.image,
    fillColor: null,
    gradient,
    fillMask,
    affectedPx: applied.meta.affectedPx,
  };
}

// ---- دورة الحياة الكاملة (10-11/10-12) ----

/**
 * اعتماديات التشغيل — إلزامية للمسار السحابي (registry+usage)؛ المسار التقليدي
 * يعمل بلا اعتماديات أصلاً (صفر شبكة — القانون 1) ويستهلك log فقط إن وجدت.
 * الواراثة من CleaningInpaintDeps هي تنفيذ حرفي لقانون النقاء 1: نوعا المزود
 * والاستخدام (ProviderRegistry/UsageStore بساكنهما في قناة الذكاء) لا يلمسان
 * هذه الوحدة إلا عبر الاستيراد الساكن الوحيد من منسّق الترميم — هوية النوعين
 * محفوظة كما هي (الوراثة لا نسخ بنيوي)، وlog يُعاد تعريفه بالتوقيع المجمد
 * (data?: unknown — أوسع من Record وهو تعيين سليم).
 */
export interface TextRemovalDeps extends CleaningInpaintDeps {
  log?: (msg: string, data?: unknown) => void;
}

/** ناتج دورة الحياة — union الحالة مجمّد (CANDIDATE|FAILED؛ شكل الإلغاء موثق أعلاه). */
export interface TextRemovalOutcome {
  jobId: string;
  status: 'CANDIDATE' | 'FAILED';
  route: TextRemovalRoute;
  artifactId: string | null;
  candidateRelPath: string | null;
  error: string | null;
  affectedPx: number;
  fillColor: Rgb | null;
}

// ---- صفوف خام (مرآة أعمدة المخطط — قراءة فقط) ----

interface PageRow {
  id: string;
  original_path: string;
  width: number;
  height: number;
  hash: string;
}

interface RegionRaw {
  id: string;
  page_id: string;
  type: string;
  bbox: string;
  polygon: string | null;
  locked: number;
}

/** صف منطقة مُخطَّط (bbox/polygon مفكوكان ومتحقق شكلياً). */
interface RegionRow {
  id: string;
  pageId: string;
  type: RegionType;
  bbox: BBox;
  polygon: number[][] | null;
  locked: number;
}

/** أصل نسخة قناع — نمط التحميل الداخلي لـmaskEditor (mask_versions ⋈ mask_assets). */
interface MaskVersionAssetRow {
  id: string;
  version: number;
  file_path: string;
  asset_width: number;
  asset_height: number;
}

/** قراءة صف المنطقة وقت التنفيذ — الصف المفقود/الفاسد هندسياً ⇒ null (يُصنَّف
 *  REGION_NOT_FOUND من المنادي: «غير قابل للاستخدام كمنطقة لهذه الصفحة»). */
function readRegionRow(db: Database.Database, regionId: string): RegionRow | null {
  const r = db
    .prepare(`SELECT id, page_id, type, bbox, polygon, locked FROM regions WHERE id = ?`)
    .get(regionId) as RegionRaw | undefined;
  if (r === undefined) return null;
  let bbox: unknown;
  let polygon: unknown = null;
  try {
    bbox = JSON.parse(r.bbox) as unknown;
    if (r.polygon !== null) polygon = JSON.parse(r.polygon) as unknown;
  } catch {
    return null;
  }
  if (
    typeof bbox !== 'object' || bbox === null
    || typeof (bbox as Record<string, unknown>).x !== 'number'
    || typeof (bbox as Record<string, unknown>).y !== 'number'
    || typeof (bbox as Record<string, unknown>).w !== 'number'
    || typeof (bbox as Record<string, unknown>).h !== 'number'
  ) {
    return null;
  }
  let poly: number[][] | null = null;
  if (polygon !== null) {
    if (!Array.isArray(polygon)) return null;
    poly = [];
    for (const v of polygon) {
      if (!Array.isArray(v) || v.length < 2) return null;
      const x = v[0];
      const y = v[1];
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
        return null;
      }
      poly.push([x, y]);
    }
  }
  return {
    id: r.id,
    pageId: r.page_id,
    type: r.type as RegionType,
    bbox: bbox as BBox,
    polygon: poly,
    locked: r.locked,
  };
}

/** أصل النسخة النشطة (بمعرف صف النسخة) — أو null. */
function loadActiveVersionAsset(db: Database.Database, versionId: string): MaskVersionAssetRow | null {
  const r = db
    .prepare(
      `SELECT v.id AS id, v.version AS version, a.file_path AS file_path,
              a.width AS asset_width, a.height AS asset_height
       FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id WHERE v.id = ?`,
    )
    .get(versionId) as MaskVersionAssetRow | undefined;
  return r ?? null;
}

/** أصل نسخة برقمها (تثبيت المستدعي params.maskVersion) — أو null. */
function loadVersionAssetByNumber(
  db: Database.Database,
  documentId: string,
  version: number,
): MaskVersionAssetRow | null {
  const r = db
    .prepare(
      `SELECT v.id AS id, v.version AS version, a.file_path AS file_path,
              a.width AS asset_width, a.height AS asset_height
       FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id
       WHERE v.document_id = ? AND v.version = ?`,
    )
    .get(documentId, version) as MaskVersionAssetRow | undefined;
  return r ?? null;
}

/** ثنينة ≥128 شاملة عند حدود المحرك (قانون P07 — قناع مستند أو حماية). */
function binarizeInPlace(m: MaskBuffer): void {
  for (let i = 0; i < m.data.length; i++) m.data[i] = m.data[i]! >= 128 ? 255 : 0;
}

/** سطر سجل صاخب: deps.log إن وُجد + console.warn دائماً (تخطي الحماية لا يصمت). */
function loudLog(log: ((msg: string, data?: unknown) => void) | undefined, msg: string, data?: unknown): void {
  log?.(msg, data);
  console.warn(`[text-removal] ${msg}`, data ?? '');
}

/**
 * تحميل أقنعة الحماية (10-9): كل مستند kind='protect' لهذه الصفحة (نسخته النشطة)
 * زائد params.protectDocumentIds (أي مستند — نية المستخدم الصريحة؛ التحميل نفسه).
 * كل مستند: فك ألفا-فقط ثم ثنينة ≥128؛ أبعاد ≠ الصورة ⇒ تخطٍّ بسطر صاخب (لا رمي —
 * الحماية السيئة لا توقف التنظيف). المستند المكرر (استعلام + قائمة) يُحمَّل مرة.
 */
async function loadProtectMasks(
  db: Database.Database,
  projectDir: string,
  pageId: string,
  extraIds: readonly string[],
  width: number,
  height: number,
  log: ((msg: string, data?: unknown) => void) | undefined,
): Promise<MaskBuffer[]> {
  const rows = db
    .prepare(`SELECT id FROM mask_documents WHERE page_id = ? AND kind = 'protect'`)
    .all(pageId) as Array<{ id: string }>;
  const ids: string[] = rows.map((r) => r.id);
  for (const extra of extraIds) {
    if (!ids.includes(extra)) ids.push(extra);
  }
  const out: MaskBuffer[] = [];
  for (const id of ids) {
    const state: MaskDocumentState | null = getMaskDocumentState(db, id);
    if (state === null) {
      loudLog(log, 'protect document not found — skipped', { documentId: id });
      continue;
    }
    if (state.activeVersionId === null) {
      loudLog(log, 'protect document has no active version — skipped', { documentId: id });
      continue;
    }
    const versionRow = loadActiveVersionAsset(db, state.activeVersionId);
    if (versionRow === null) {
      loudLog(log, 'protect version asset missing — skipped', { documentId: id });
      continue;
    }
    let raw: Uint8Array;
    try {
      raw = new Uint8Array(readFileSync(join(projectDir, versionRow.file_path)));
    } catch {
      loudLog(log, 'protect asset unreadable — skipped', { documentId: id, file: versionRow.file_path });
      continue;
    }
    let mask: MaskBuffer;
    try {
      mask = await maskFromPng(raw);
    } catch {
      loudLog(log, 'protect asset not decodable — skipped', { documentId: id });
      continue;
    }
    if (mask.width !== width || mask.height !== height) {
      loudLog(log, 'protect document dims mismatch — skipped', {
        documentId: id,
        dims: `${mask.width}x${mask.height}`,
        expected: `${width}x${height}`,
      });
      continue;
    }
    binarizeInPlace(mask);
    out.push(mask);
  }
  return out;
}

/**
 * لقطة الطلب (10-23): تُكتب عند الإدراج (قبل معرفة المسار — المسار يسكن
 * providerMeta وقت المصنوع والناتج يحمله). حقول المحجوزة تغلب مفاتيح
 * requestMeta المتعارضة (النسخ آخراً). المضلع يُقرَّب أعداداً صحيحة (لقطة
 * JSON-تسلسلية حصراً)؛ غياب صف المنطقة (منطقة مفقودة أو مستند بلا منطقة
 * مرتبطة) ⇒ قيم null صادقة. المنادي يمرّر صف المنطقة الملائم لكل نمط (صف
 * المنطقة المطلوبة، أو صف المنطقة المرتبطة بمستند القناع).
 */
function buildRequestSnapshot(
  params: TextRemovalParams,
  zoneRegionRow: RegionRow | null,
  docRegionId: string | null,
): Record<string, unknown> {
  const regionMode = params.regionId != null;
  const geoRow = zoneRegionRow;
  const snapshot: Record<string, unknown> = {
    ...(params.requestMeta ?? {}),
    zone: regionMode ? 'region' : 'mask-doc',
    regionId: regionMode ? params.regionId : docRegionId,
    regionType: geoRow !== null ? geoRow.type : null,
    bbox: geoRow !== null ? { x: geoRow.bbox.x, y: geoRow.bbox.y, w: geoRow.bbox.w, h: geoRow.bbox.h } : null,
    polygon:
      geoRow !== null && geoRow.polygon !== null
        ? geoRow.polygon.map((p) => [Math.round(p[0]!), Math.round(p[1]!)])
        : null,
    locked: geoRow !== null ? geoRow.locked === 1 : null,
    maskDocumentId: params.maskDocumentId ?? null,
    maskVersion: params.maskVersion ?? null,
    bounds: { ...TEXT_REMOVAL_BOUNDS },
    engineVersion: TEXT_REMOVAL_ENGINE_VERSION,
    method: params.method,
  };
  if (params.cloudPrompt != null) snapshot.cloudPrompt = params.cloudPrompt;
  return snapshot;
}

/** فشل مصنَّف بعد إنشاء المهمة: خطأ + حالة FAILED + ناتج صادق — لا رمي أبداً. */
function failJob(
  db: Database.Database,
  jobId: string,
  route: TextRemovalRoute,
  error: string,
): TextRemovalOutcome {
  setCleanupJobError(db, jobId, error);
  setCleanupJobStatus(db, jobId, 'FAILED');
  return {
    jobId,
    status: 'FAILED',
    route,
    artifactId: null,
    candidateRelPath: null,
    error,
    affectedPx: 0,
    fillColor: null,
  };
}

/**
 * runTextRemoval — دورة الحياة الكاملة (10-11/10-12)، الترتيب ملزم حرفياً:
 *
 *  (1) validateTextRemovalParams ⇒ رمي TEXT_REMOVAL_INVALID:<code>@<field> (لا
 *      سجل مهمة لمدخل فاسد)؛ والطريقة السحابية بلا اعتماديات (registry+usage)
 *      ⇒ نفس الرمي المصنَّف CLOUD_PARAMS_INVALID@deps.
 *  (2) صف الصفحة ⇒ PAGE_NOT_FOUND:<pageId> (رمي — قبل إنشاء المهمة).
 *  (3) insertCleanupJob بلقطة الطلب (10-23) ⇒ PENDING.
 *  (4) READY.
 *  (5) البوابات الدلالية (كل فشل ⇒ setCleanupJobError + FAILED + ناتج): حل
 *      المنطقة/المستند (REGION_NOT_FOUND / MASK_DOCUMENT_NOT_FOUND /
 *      MASK_VERSION_NOT_FOUND) ← القفل وقت التنفيذ (MASK_REGION_LOCKED — إغلاق
 *      TOCTOU 10-9؛ overrideLocked الصريح وحده يجيز) ← المرساة (R-ANCHOR:
 *      حل isAbsolute + isPathInside + sha256 = pages.hash ⇒ ANCHOR_STALE؛ فك
 *      PNG ⇒ INPUT_DECODE_FAILED) ← الأبعاد (R-DIMS: مستند/نقطية ≠ الصورة ⇒
 *      MASK_DIMS_MISMATCH — لا resize أبداً) ← منطقة فارغة ⇒ MASK_EMPTY.
 *  (6) RUNNING.
 *  (7) العمل: traditional ⇒ القلب ثم needs-cloud ⇒ FAILED
 *      TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable؛ وإلا NO_INK (حبر فارغ
 *      سلفاً — قبل قصّ الحماية لأنه الأسبق سبباً) ثم قصّ الحماية (R-PROTECT:
 *      طرح النسخ النشطة الثنائية لكل مستندات protect + protectDocumentIds؛
 *      إفراغٌ ⇒ TEXT_REMOVAL_PROTECTED_FULLY؛ تغيّر القناع ⇒ إعادة تطبيق
 *      التعبئة على القناع المحمي) ثم encodeImagePng + storeCleanupArtifact
 *      (providerMeta: engine/route/fillColor أو gradient + إصدار المحرك) ⇒
 *      CANDIDATE. cloud-inpainting ⇒ طلب R-CLOUD الكامل + قانون فضاء الصورة
 *      assertImageSpace قبل الإرسال ⇒ runCleaningInpaint ⇒ مطابقة الأبعاد
 *      (PROVIDER_DIMS_MISMATCH) والـMIME (UNSUPPORTED_OUTPUT_MIME) ⇒ مصنوع
 *      بميتا المزود والتكلفة ⇒ CANDIDATE.
 *  (8) الالتقاط: AiError بغير AI_CANCELLED ⇒ FAILED `<code>: <message>`؛
 *      AI_CANCELLED ⇒ المهمة CANCELLED والناتج FAILED بأثر 'AI_CANCELLED: …'
 *      (الشكل الموثق أعلاه)؛ أي رمي غير متوقع بعد إنشاء المهمة ⇒ أفضل جهد
 *      FAILED + ناتج مصنَّف — لا رمي غير معالج بعد إنشاء المهمة إطلاقاً.
 */
export async function runTextRemoval(
  db: Database.Database,
  projectDir: string,
  params: TextRemovalParams,
  deps?: TextRemovalDeps,
): Promise<TextRemovalOutcome> {
  const log = (msg: string, data?: unknown): void => {
    deps?.log?.(msg, data);
  };
  // (1) المدقق النقي — قبل أي أثر.
  const issue = validateTextRemovalParams(params);
  if (issue !== null) throw new Error(`TEXT_REMOVAL_INVALID:${issue.code}@${issue.field}`);
  const regionMode = params.regionId != null;
  if (
    params.method === 'cloud-inpainting' &&
    (deps === undefined || typeof deps.registry !== 'object' || deps.registry === null || typeof deps.usage !== 'object' || deps.usage === null)
  ) {
    throw new Error('TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@deps');
  }
  // (2) صف الصفحة — مرساة الأبعاد والبصمة.
  const page = db
    .prepare(`SELECT id, original_path, width, height, hash FROM pages WHERE id = ?`)
    .get(params.pageId) as PageRow | undefined;
  if (page === undefined) throw new Error(`PAGE_NOT_FOUND:${params.pageId}`);
  // لقطة الطلب — قراءة أفضل-جهد قبل الإنشاء (الصف المفقود ⇒ nullات صادقة).
  const snapRegionRow = regionMode ? readRegionRow(db, params.regionId!) : null;
  let docState: MaskDocumentState | null = null;
  let docRegionRow: RegionRow | null = null;
  if (!regionMode) {
    docState = getMaskDocumentState(db, params.maskDocumentId!);
    if (docState !== null && docState.document.regionId !== null) {
      docRegionRow = readRegionRow(db, docState.document.regionId);
    }
  }
  const request = buildRequestSnapshot(
    params,
    regionMode ? snapRegionRow : docRegionRow,
    regionMode ? null : (docState?.document.regionId ?? null),
  );
  // (3)+(4) الإنشاء ثم READY — بعد هذا الحد لا رمي غير معالج أبداً (قانون 8).
  const job = insertCleanupJob(db, {
    projectId: params.projectId,
    pageId: params.pageId,
    scope: regionMode ? 'region' : 'page',
    regionIds: regionMode ? [params.regionId!] : [],
    intent: 'text-removal',
    method: params.method,
    imageHash: page.hash,
    request,
  });
  const jobId = job.id;
  // اصطلاح المسار قبل تحديده (موثق في الترويسة).
  const preRoute: TextRemovalRoute = params.method === 'cloud-inpainting' ? 'cloud-dispatch' : 'needs-cloud';
  let determinedRoute: TextRemovalRoute | null = null;
  try {
    setCleanupJobStatus(db, jobId, 'READY');
    // ---- (5) البوابات الدلالية ----
    let geo: RegionGeometryInput | null = null;
    let regionType: RegionType = 'dialogue';
    let docStateRun: MaskDocumentState | null = null;
    if (regionMode) {
      // حل المنطقة وقت التنفيذ — إغلاق TOCTOU: إعادة قراءة الصف هنا لا قبل الإنشاء.
      const row = readRegionRow(db, params.regionId!);
      if (row === null) return failJob(db, jobId, preRoute, `REGION_NOT_FOUND:${params.regionId}`);
      if (row.pageId !== params.pageId) {
        // منطقة صفحة أخرى ليست منطقة هذه الصفحة — الرفض قبل أي تطبيق عابر للصفحات.
        return failJob(db, jobId, preRoute, `REGION_NOT_FOUND:${params.regionId}`);
      }
      if (row.locked === 1 && params.overrideLocked !== true) {
        return failJob(db, jobId, preRoute, `MASK_REGION_LOCKED:${params.regionId}`);
      }
      geo = {
        regionId: row.id,
        regionType: row.type,
        bbox: row.bbox,
        polygon: row.polygon,
        locked: row.locked === 1,
      };
      regionType = row.type;
    } else {
      docStateRun = getMaskDocumentState(db, params.maskDocumentId!);
      if (docStateRun === null) {
        return failJob(db, jobId, preRoute, `MASK_DOCUMENT_NOT_FOUND:${params.maskDocumentId}`);
      }
      if (docStateRun.document.pageId !== params.pageId) {
        return failJob(db, jobId, preRoute, `MASK_DOCUMENT_NOT_FOUND:${params.maskDocumentId}`);
      }
      if (docStateRun.regionLocked === true && params.overrideLocked !== true) {
        return failJob(db, jobId, preRoute, `MASK_REGION_LOCKED:${docStateRun.document.regionId}`);
      }
      regionType =
        docStateRun.document.regionId !== null
          ? (readRegionRow(db, docStateRun.document.regionId)?.type ?? 'dialogue')
          : 'dialogue';
    }
    // المرساة (R-ANCHOR): احتواء ثم بايتات ثم بصمة ثم فك PNG.
    const resolvedPath = isAbsolute(page.original_path) ? page.original_path : join(projectDir, page.original_path);
    if (!isPathInside(projectDir, resolvedPath)) {
      return failJob(db, jobId, preRoute, `ANCHOR_STALE:${params.pageId}`);
    }
    let originalBytes: Uint8Array;
    try {
      originalBytes = new Uint8Array(readFileSync(resolvedPath));
    } catch {
      return failJob(db, jobId, preRoute, `ANCHOR_STALE:${params.pageId}`);
    }
    const anchorSha = createHash('sha256').update(originalBytes).digest('hex');
    if (anchorSha !== page.hash.toLowerCase()) {
      return failJob(db, jobId, preRoute, `ANCHOR_STALE:${params.pageId}`);
    }
    let image: RgbaImage;
    try {
      image = await decodeImagePng(originalBytes);
    } catch {
      // غير-PNG غير مدعوم هذا الطور (قيد موثق — الترويسة).
      return failJob(db, jobId, preRoute, `INPUT_DECODE_FAILED:${params.pageId}`);
    }
    if (image.width !== page.width || image.height !== page.height) {
      return failJob(
        db,
        jobId,
        preRoute,
        `MASK_DIMS_MISMATCH:${image.width}x${image.height}vs${page.width}x${page.height}`,
      );
    }
    // المنطقة/المستند → قناع المنطقة (أبعاد الصورة حرفياً — R-DIMS/R-DECODE).
    let zone: MaskBuffer;
    let usedVersionRowId: string | null = null;
    let usedVersionNumber: number | null = null;
    if (regionMode) {
      zone = buildZoneMaskFromGeometry(geo!, page.width, page.height);
    } else {
      const doc = docStateRun!.document;
      if (doc.width !== page.width || doc.height !== page.height) {
        return failJob(db, jobId, preRoute, `MASK_DIMS_MISMATCH:${doc.width}x${doc.height}vs${page.width}x${page.height}`);
      }
      const versionRow =
        params.maskVersion != null
          ? loadVersionAssetByNumber(db, params.maskDocumentId!, params.maskVersion)
          : docStateRun!.activeVersionId !== null
            ? loadActiveVersionAsset(db, docStateRun!.activeVersionId)
            : null;
      if (versionRow === null) {
        return failJob(db, jobId, preRoute, `MASK_VERSION_NOT_FOUND:${params.maskDocumentId}`);
      }
      let rawMask: Uint8Array;
      try {
        rawMask = new Uint8Array(readFileSync(join(projectDir, versionRow.file_path)));
      } catch {
        return failJob(db, jobId, preRoute, `MASK_VERSION_NOT_FOUND:${params.maskDocumentId}`);
      }
      let decoded: MaskBuffer;
      try {
        decoded = await maskFromPng(rawMask);
      } catch {
        return failJob(db, jobId, preRoute, `INPUT_DECODE_FAILED:${params.maskDocumentId}`);
      }
      if (decoded.width !== image.width || decoded.height !== image.height) {
        return failJob(
          db,
          jobId,
          preRoute,
          `MASK_DIMS_MISMATCH:${decoded.width}x${decoded.height}vs${image.width}x${image.height}`,
        );
      }
      binarizeInPlace(decoded);
      zone = decoded;
      usedVersionRowId = versionRow.id;
      usedVersionNumber = versionRow.version;
    }
    if (countMaskPixels(zone) === 0) {
      return failJob(db, jobId, preRoute, `MASK_EMPTY:${params.pageId}`);
    }
    // ---- (6) RUNNING ----
    setCleanupJobStatus(db, jobId, 'RUNNING');
    // ---- (7) العمل ----
    if (params.method === 'traditional') {
      const core = await runTextRemovalCore({
        image,
        zone,
        fillMode: regionMode ? 'ink' : 'zone',
        regionType,
      });
      determinedRoute = core.route;
      if (core.route === 'needs-cloud') {
        return failJob(db, jobId, 'needs-cloud', 'TEXT_REMOVAL_NEEDS_CLOUD:background-unreliable');
      }
      // حبر فارغ سلفاً (نمط ink) — الأسبق سبباً من قصّ الحماية (موثق أعلاه).
      if (regionMode && core.affectedPx === 0) {
        return failJob(db, jobId, core.route, 'TEXT_REMOVAL_NO_INK');
      }
      // قصّ الحماية (R-PROTECT) — ثم إعادة التطبيق إن غيّر القناع.
      let out = core.out;
      let affectedPx = core.affectedPx;
      const protectMasks = await loadProtectMasks(
        db,
        projectDir,
        params.pageId,
        params.protectDocumentIds ?? [],
        image.width,
        image.height,
        log,
      );
      if (protectMasks.length > 0) {
        const clipped = cloneMask(core.fillMask!);
        for (const protect of protectMasks) combineMask(clipped, protect, 'subtract');
        const clippedCount = countMaskPixels(clipped);
        if (clippedCount === 0) {
          return failJob(db, jobId, core.route, 'TEXT_REMOVAL_PROTECTED_FULLY');
        }
        if (clippedCount !== affectedPx) {
          const op =
            core.route === 'flat-fill'
              ? ({ op: 'solid-fill', color: core.fillColor! } as const)
              : ({
                  op: 'gradient-fill',
                  from: core.gradient!.from,
                  to: core.gradient!.to,
                  a: core.gradient!.a,
                  b: core.gradient!.b,
                } as const);
          const reapplied = await runTraditionalOp(image, clipped, op);
          out = reapplied.image;
          affectedPx = reapplied.meta.affectedPx;
        }
      }
      const png = await encodeImagePng(out);
      const providerMeta: Record<string, unknown> = {
        engine: 'traditional',
        route: core.route,
        textRemovalEngineVersion: TEXT_REMOVAL_ENGINE_VERSION,
        ...(core.route === 'flat-fill' ? { fillColor: core.fillColor } : { gradient: core.gradient }),
      };
      const artifact = storeCleanupArtifact(db, projectDir, {
        jobId,
        pageId: params.pageId,
        regionId: regionMode ? params.regionId! : null,
        role: 'clean',
        png,
        width: out.width,
        height: out.height,
        inputHash: page.hash,
        maskVersionId: usedVersionRowId,
        providerId: null,
        providerMeta,
        costUsd: null,
      });
      setCleanupJobStatus(db, jobId, 'CANDIDATE');
      log('text-removal traditional candidate', { jobId, route: core.route, affectedPx });
      return {
        jobId,
        status: 'CANDIDATE',
        route: core.route,
        artifactId: artifact.id,
        candidateRelPath: artifact.filePath,
        error: null,
        affectedPx,
        fillColor: core.route === 'flat-fill' ? core.fillColor : null,
      };
    }
    // المسار السحابي (R-CLOUD) — الحارس المزدوج يضيّق النوع (غير المعدوم مضمون أعلاه).
    if (deps === undefined) {
      return failJob(db, jobId, 'cloud-dispatch', 'TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@deps');
    }
    determinedRoute = 'cloud-dispatch';
    let specBbox: BBox;
    let specPolygon: number[][];
    if (regionMode) {
      const clippedBbox = clipBoxToSource(geo!.bbox, page.width, page.height);
      if (clippedBbox === null) {
        return failJob(db, jobId, 'cloud-dispatch', `MASK_EMPTY:${params.pageId}`);
      }
      specBbox = clippedBbox;
      specPolygon = geo!.polygon !== null && geo!.polygon.length >= 3 ? geo!.polygon : polygonFromBBox(specBbox);
    } else {
      const pb = paintedBounds(zone)!;
      specBbox = { x: pb.minX, y: pb.minY, w: pb.maxX - pb.minX, h: pb.maxY - pb.minY };
      specPolygon = polygonFromBBox(specBbox);
    }
    const maskPng = await maskToPng(zone);
    const spec: MaskSpec = {
      rasterPng: { data: maskPng, mimeType: 'image/png' },
      polygon: specPolygon,
      bbox: specBbox,
      sourceWidth: page.width,
      sourceHeight: page.height,
      imageHash: page.hash,
      maskVersion: usedVersionNumber ?? 0,
    };
    // قانون فضاء الصورة قبل الإرسال (providerSpace.assertImageSpace — 10-3).
    const spaceIssues = assertImageSpace(spec, {
      pageId: params.pageId,
      lineage: 'original',
      version: 0,
      contentHash: page.hash,
      width: page.width,
      height: page.height,
    });
    if (spaceIssues.length > 0) {
      const first = spaceIssues[0]!;
      return failJob(db, jobId, 'cloud-dispatch', `MASK_SPEC_INVALID:${first.code}@${first.field}`);
    }
    const req: CleaningInpaintRequest = {
      image: { data: originalBytes, mimeType: 'image/png' },
      mask: spec,
      prompt: params.cloudPrompt ?? DEFAULT_CLOUD_TEXT_REMOVAL_PROMPT,
      intent: 'text-removal',
      regionType,
      method: 'cloud-inpainting',
      targetWidth: page.width,
      targetHeight: page.height,
      budget: {
        estimatedCostUsd: params.cloudBudget?.estimatedCostUsd ?? 0,
        spentUsd: params.cloudBudget?.spentUsd ?? 0,
        perPageUsd: params.cloudBudget?.perPageUsd ?? null,
        ledgerId: `cj:${jobId}`,
        singleFlightKey: `${jobId}:${params.pageId}:${params.regionId ?? '-'}`,
        billableNoRetryOnTimeout: true,
      },
    };
    const result = await runCleaningInpaint(req, { runId: jobId, projectRoot: projectDir }, {
      registry: deps.registry,
      usage: deps.usage,
      ledger: deps.ledger,
      cloudInpaintAllowed: deps.cloudInpaintAllowed,
      timeoutMs: deps.timeoutMs,
      log: deps.log,
    });
    if (result.width !== page.width || result.height !== page.height) {
      return failJob(
        db,
        jobId,
        'cloud-dispatch',
        `PROVIDER_DIMS_MISMATCH:${result.width}x${result.height}vs${page.width}x${page.height}`,
      );
    }
    if (result.mimeType !== 'image/png') {
      return failJob(db, jobId, 'cloud-dispatch', `UNSUPPORTED_OUTPUT_MIME:${result.mimeType}`);
    }
    const artifact = storeCleanupArtifact(db, projectDir, {
      jobId,
      pageId: params.pageId,
      regionId: regionMode ? params.regionId! : null,
      role: 'clean',
      png: result.image,
      width: result.width,
      height: result.height,
      inputHash: page.hash,
      maskVersionId: usedVersionRowId,
      providerId: result.providerId,
      providerMeta: {
        mock: result.providerId === 'mock' || false,
        warnings: result.warnings,
        model: result.model,
        modelVersion: result.modelVersion,
        semanticsApplied: result.semanticsApplied,
        usage: result.usage,
        route: 'cloud-dispatch',
      },
      costUsd: result.usage?.cost ?? null,
    });
    setCleanupJobStatus(db, jobId, 'CANDIDATE');
    log('text-removal cloud candidate', { jobId, provider: result.providerId });
    return {
      jobId,
      status: 'CANDIDATE',
      route: 'cloud-dispatch',
      artifactId: artifact.id,
      candidateRelPath: artifact.filePath,
      error: null,
      affectedPx: countMaskPixels(zone),
      fillColor: null,
    };
  } catch (e) {
    // (8) الالتقاط — لا رمي غير معالج بعد إنشاء المهمة إطلاقاً.
    const route = determinedRoute ?? preRoute;
    if (e instanceof AiError) {
      const message = `AI_CANCELLED: ${e.message}`;
      if (e.code === 'AI_CANCELLED') {
        try {
          setCleanupJobError(db, jobId, message);
          setCleanupJobStatus(db, jobId, 'CANCELLED'); // قانوني من RUNNING (نمط Orchestrator)
        } catch {
          // المهمة غدت محطة بيد فاعل آخر — الأثر يبقى في الناتج المصنَّف.
        }
        return {
          jobId,
          status: 'FAILED',
          route,
          artifactId: null,
          candidateRelPath: null,
          error: message,
          affectedPx: 0,
          fillColor: null,
        };
      }
      try {
        return failJob(db, jobId, route, `${e.code}: ${e.message}`);
      } catch {
        return {
          jobId,
          status: 'FAILED',
          route,
          artifactId: null,
          candidateRelPath: null,
          error: `${e.code}: ${e.message}`,
          affectedPx: 0,
          fillColor: null,
        };
      }
    }
    const message = e instanceof Error ? e.message : String(e);
    try {
      return failJob(db, jobId, route, message);
    } catch {
      return {
        jobId,
        status: 'FAILED',
        route,
        artifactId: null,
        candidateRelPath: null,
        error: message,
        affectedPx: 0,
        fillColor: null,
      };
    }
  }
}
