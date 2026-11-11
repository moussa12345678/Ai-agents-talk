// BubbleCleanupEngine — STAGE 05 · PHASE 11 · FR-T5-002 (قبول المصفوفة صف 11)
// محرك تنظيف الفقاعات: تنظيف جوف الفقاعة حرفاً حرفاً مع حفظ حدودها وذيلها
// وتظليلها الداخلي (التحكيم 11-1) — أبداً ليس تسطيحاً بمستطيل أبيض. مُقدِّر
// مستوى الجوف على كل بكسلات المنطقة المقصوصة بحارس الحدود (11-3/11-4) يقرر
// المسار (مسطحة/متدرجة/سحابة) ثم يطبّق التعبئة عبر المحرك التقليدي، مع دورة
// حياة مهمة كاملة على مخزن التنظيف (PENDING→READY→RUNNING→CANDIDATE/FAILED).
//
// القوانين الملزمة لهذا الملف (التحكيمات المركزية 11-1..11-17، وتراث 10-x حيث
// يرث المحرك بنية P10 حرفياً):
//
//  (1) صفر-شبكة للمسار التقليدي (وراثة الموقف ثلاثي الطبقات P08 §5): هذه
//      الوحدة لا تستورد fetch ولا http ولا تستدعي البوابة إطلاقاً؛ الشبكة تسكن
//      المهايئات حصراً ولا تُبلغ إلا عبر الاستيراد الساكن الوحيد runCleaningInpaint
//      من ../ai/cleaningInpaint (منسّق الترميم) — وهو نفسه لا يستورد fetch.
//      مسار method='traditional' لا يلمس هذا الاستيراد أصلاً (المسار السحابي فقط).
//  (2) قانون الأبعاد (10-3/10-4): قناع المنطقة/مستند القناع MUST يساوي أبعاد
//      الصورة حرفياً — أي تباين ⇒ رفض مصنَّف MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>
//      بلا أي resize صامت (مهايئ سحابي واحد يغيّر الأبعاد بصمت؛ المحرك يرفض بصوت).
//  (3) فك مستندات القناع عند حدود المحرك (10-2): maskFromPng (قناة ألفا حصراً —
//      عقد القطبية الآمن G07) ثم ثنينة ≥128 شاملة (قانون P07 — maskEditor.ts:167-169):
//      منحدرات feather الناعمة تصبح ثنائية عند حدود المحرك.
//  (4) لا تمويه إطلاقاً (10-6/A3-1/A3-3): التعبئة تُطبَّق عبر runTraditionalOp
//      بوسمي solid-fill/gradient-fill حصراً — edge-blend وfeather ممنوعان بالعقد
//      (استبدال كامل للوحة حرفياً: traditional.ts:296-315 + traditionalEngine.ts:438-463).
//  (5) عدم التخريب (NFR-T5-001): الأصل يُقرأ فقط؛ كل كتابة تمر عبر المخزن
//      (storeCleanupArtifact — write-once تحت assets/cleanup/candidates/).
//  (6) الأصل PNG فقط هذا الطور: decodeImagePng يفشل على غير PNG ⇒
//      INPUT_DECODE_FAILED (قيد موثق — الأنواع الأخرى أطوار لاحقة).
//  (7) قانون الهندسة (11-2 — حرج): نمط الهندسة يُلزم مضلعاً بثلاثة رؤوس فأكثر؛
//      bbox وحده ⇒ رفض مصنَّف قابل للتدقيق BUBBLE_GEOMETRY_INSUFFICIENT:<regionId>
//      (مهمة FAILED بعد الإنشاء — أثر مسموع لا رمي صامت). أبداً لا stampRect ولا
//      deriveDetectionPolygon (فخ التسطيح بالمستطيل الأبيض: القطع الناقص 0.98
//      يبتلع الحدود — maskOps.ts:565-582). نمط مستند القناع هو المسار الشرعي
//      المعتمد على القناع (11-8: قناع المستخدم معتمد كما هو).
//
// اصطلاحات الأخطاء المصنَّفة (موثقة لحصائل الاختبار — كل كود بصيغته الحرفية):
// أكواد العائلة *_NOT_FOUND/*_STALE/INPUT_DECODE_FAILED تحمل معرفها
// (REGION_NOT_FOUND:<regionId> / MASK_DOCUMENT_NOT_FOUND:<maskDocumentId> /
// ANCHOR_STALE:<pageId> / INPUT_DECODE_FAILED:<pageId أو maskDocumentId>)؛
// MASK_REGION_LOCKED:<regionId> وBUBBLE_GEOMETRY_INSUFFICIENT:<regionId> و
// REGION_CHANGED_AT_DISPATCH:<regionId> (11-18 — طفرة المضلع/الصندوق بين
// قراءة اللقطة وقراءة التنفيذ) و
// MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H> بصيغة التحكيم الحرفية؛
// BUBBLE_CLEANUP_NEEDS_CLOUD:<reason> حيث reason ∈ {'interior-unreliable'
// (مستوى الجوف غير موثوق — مرحلة الصفر أو إعادة الملاءمة، 11-4/11-6)؛
// 'interior-texture' (وسم النقش — 11-5)؛ 'interior-structured' (حراسة بنية S —
// 11-5 دفاعاً بالعمق)؛ 'gradient-degenerate' (محور متلاشٍ a≡b)}؛
// BUBBLE_CLEANUP_NO_INK وBUBBLE_CLEANUP_PROTECTED_FULLY حرفية بلا معامل؛
// رفض المدقق النقي يُرمى BUBBLE_CLEANUP_INVALID:<code>@<field> قبل أي سجل
// مهمة، والطريقة السحابية بلا اعتماديات (registry+usage) ترمي
// BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps (تصنيف مستوى المحرك — خارج
// اتحاد المدقق المجمد)؛ رفض قانون فضاء الصورة (assertImageSpace) يُبلَّغ
// MASK_SPEC_INVALID:<code>@<field>؛ وردّ المزود المخالف
// PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H> وUNSUPPORTED_OUTPUT_MIME:<mime>.
// شكل الإلغاء (مرآة 10-11): AiError AI_CANCELLED ⇒ المهمة CANCELLED (قانوني من
// RUNNING) بينما ناتج الدالة union مجمّد (CANDIDATE|FAILED) فيعود status='FAILED'
// مع خطأ 'AI_CANCELLED: …'. اصطلاح المسار عند الفشل قبل تحديده: مهمة تقليدية ⇒
// 'needs-cloud' (لم يُنتج مسار تقليدي)، سحابية ⇒ 'cloud-dispatch'.

import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import type { BBox, RegionType } from '../../../shared/domain/types';
import { clipBoxToSource, polygonFromBBox } from '../../../shared/cleaning/geometry';
import { assertImageSpace } from '../../../shared/cleaning/providerSpace';
import {
  BUBBLE_CLEANUP_BOUNDS,
  BUBBLE_CLEANUP_ENGINE_VERSION,
  countSmallInkBlobs,
  fitInteriorPlane,
  validateBubbleCleanupParams,
} from '../../../shared/cleaning/bubbleCleanup';
import type {
  BubbleCleanupParams,
  BubbleCleanupRoute,
  BubblePlaneSample,
  InteriorPlane,
} from '../../../shared/cleaning/bubbleCleanup';
import type { PixelPoint, Rgb, RgbaImage } from '../../../shared/cleaning/traditional';
import type { CleaningInpaintRequest, MaskSpec } from '../../../shared/contracts/cleaning';
import {
  cloneMask,
  combineMask,
  countMaskPixels,
  createMask,
  maskFromPng,
  maskToPng,
  morphBox,
  stampPolygon,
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

/** أمر الترميم السحابي الافتراضي لتنظيف الفقاعة — إنجليزي واضح (عقد المزودين)
 *  مع حفظ الحدود/الذيل/التظليل (11-1) حرفياً في صياغته. */
export const DEFAULT_CLOUD_BUBBLE_CLEANUP_PROMPT =
  'Remove the text and speech artifacts inside the masked bubble interior while preserving the bubble border, tail, and interior shading. Reconstruct the interior background naturally, matching the surrounding colors and gradients. Do not alter anything outside the masked region.';

// ---- بناء قناع الجوف من الهندسة (11-2/11-3) ----

/** هندسة منطقة واحدة كما تُقرأ من صف regions وقت التنفيذ (إغلاق TOCTOU — مرآة P10). */
export interface BubbleGeometryInput {
  regionId: string;
  regionType: RegionType;
  bbox: BBox;
  polygon: number[][] | null;
  locked: boolean;
}

/**
 * بناء قناع الجوف من الهندسة (التحكيم 11-2/11-3): مضلع بثلاثة رؤوس فأكثر ⇒
 * stampPolygon (قصّ ذاتي عند حدود اللوحة) ثم تآكل morphBox(borderGuardPx,
 * erode=false) — حارس الحدود يُبقي حدّ الفرشاة والذيل خارج الجوف المقاس، ويُطبَّق
 * على كل الأشكال سواسية (11-13: الأنواع الثمانية عبر خط واحد — لا تآكل إضافي
 * لأي نوع هنا، عكس محرك P10 الذي تآكل مناطق الفكر وحدها). polygon معدوم أو
 * أقل من ثلاثة رؤوس ⇒ null — المنادي يرفض BUBBLE_GEOMETRY_INSUFFICIENT
 * (قانون 11-2: أبداً لا stampRect ولا deriveDetectionPolygon). قد يُفرغه التآكل
 * كلياً (فقاعة أصغر من الحارس) — البادئ يلتقطه MASK_EMPTY. الناتج ثنائي (0/255)
 * بأبعاد اللوحة المطلوبة حرفياً؛ الدالة لا ترمي أبداً (المصنَّفات في دورة الحياة).
 */
export function buildBubbleZoneMask(
  geo: BubbleGeometryInput,
  width: number,
  height: number,
): MaskBuffer | null {
  if (geo.polygon === null || geo.polygon.length < 3) return null; // قانون 11-2
  const mask = createMask(width, height);
  stampPolygon(mask, geo.polygon, true);
  morphBox(mask, BUBBLE_CLEANUP_BOUNDS.borderGuardPx, false);
  return mask;
}

// ---- قلب المحرك: مُقدِّر الجوف + وسم النقش + التعبئة (11-4..11-9) ----

/** مدخل القلب: صورة مفكوكة + قناع جوف بأبعادها + نمط التعبئة واسم المنطقة
 *  (regionType معلوماتي عند القلب — 11-13: خط واحد لكل الأنواع؛ حارس الحدود
 *  يسكن buildBubbleZoneMask وقناع المستند يُستعمل كما هو). */
export interface BubbleCleanupCoreInput {
  image: RgbaImage;
  zone: MaskBuffer;
  fillMode: 'ink' | 'zone';
  regionType: RegionType;
}

/** نتيجة القلب: المسار المحسوم + الصورة المعبّأة + وصف التعبئة + قناعها الفعلي
 *  + بيانات التدقيق (reason عند needs-cloud؛ inkPx عدّاد الحبر الخام لبوابة
 *  NO_INK عند المنادي — 11-10؛ textureGuard إحصاء وسم النقش — 11-5). */
export interface BubbleCleanupCoreResult {
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  out: RgbaImage;
  fillColor: Rgb | null;
  gradient: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null;
  fillMask: MaskBuffer | null;
  affectedPx: number;
  /** سبب الرفض عند needs-cloud (أحد الكتالوج أعلاه) — null على مسارات النجاح. */
  reason: string | null;
  /** عدّاد بكسلات الحبر قبل التمدد ∩ الجوف — بوابة BUBBLE_CLEANUP_NO_INK. */
  inkPx: number;
  /** إحصاء وسم النقش (عدد الكتل الصغيرة) متى جرى الفحص — null قبله. */
  textureGuard: { smallBlobs: number } | null;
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

/** المدى المكاني لمجموعة عينات — null حين فارغة (مرجع زوايا محور التدرج — 11-7). */
function sampleBounds(samples: readonly BubblePlaneSample[]): PaintedBounds | null {
  if (samples.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.y > maxY) maxY = s.y;
  }
  return { minX, minY, maxX, maxY };
}

/** نسخة جديدة كاملة (قانون copy-on-write — NFR-T5-001). */
function cloneRgba(image: RgbaImage): RgbaImage {
  return { width: image.width, height: image.height, rgba: new Uint8Array(image.rgba) };
}

/** لون المستوى عند نقطة — قصّ إلى بايت وتقريب نصف-أعلى (عقد Rgb الصحيح). */
function planeColorAt(p: InteriorPlane, x: number, y: number): Rgb {
  const ch = (c: number): number => {
    const v =
      p.coefficients.alpha[c]! + p.coefficients.beta[c]! * x + p.coefficients.gamma[c]! * y;
    return Math.max(0, Math.min(255, Math.round(v)));
  };
  return { r: ch(0), g: ch(1), b: ch(2) };
}

/**
 * استخراج عينات الجوف (11-4 — تعيين كامل لا عينة جزئية ولا عشوائية): كل بكسلات
 * zone=255 داخل المدى المرسوم، مع استثناء اختياري (قناع الحبر المتمدد عند بناء
 * S = الجوف∖الحبر المتمدد). المرحلة صفر تستدعيها بلا استثناء (كل الجوف — رفض
 * الشواذ على مرحلتين داخل fitInteriorPlane يُسقط أقلية النص حتمياً).
 */
function collectInteriorSamples(
  image: RgbaImage,
  zone: MaskBuffer,
  bounds: PaintedBounds,
  exclude: MaskBuffer | null,
): BubblePlaneSample[] {
  const samples: BubblePlaneSample[] = [];
  for (let y = bounds.minY; y <= bounds.maxY; y++) {
    for (let x = bounds.minX; x <= bounds.maxX; x++) {
      const i = y * zone.width + x;
      if (zone.data[i]! === 0) continue;
      if (exclude !== null && exclude.data[i]! !== 0) continue;
      const p = i * 4;
      samples.push({ x, y, r: image.rgba[p]!, g: image.rgba[p + 1]!, b: image.rgba[p + 2]! });
    }
  }
  return samples;
}

/**
 * قناع الحبر الخام (11-14/10-5 — قبل التمدد): بكسلات داخل الجوف تبعد عن تنبؤ
 * المستوى أكثر من inkTau (بقايا تشيبيشيف لكل قناة، صارمة > — أبداً luma مجردة)
 * ⇒ حبر. الناتج ⊆ الجوف حكماً (لا يُمسح إلا بكسل داخله) — نسخة ما قبل التمدد
 * هي مرجع وسم النقش (11-5) وعدّاد NO_INK (11-10).
 */
function inkMaskFromPlane(image: RgbaImage, zone: MaskBuffer, plane: InteriorPlane): MaskBuffer {
  const ink = createMask(zone.width, zone.height);
  const { alpha, beta, gamma } = plane.coefficients;
  for (let y = 0; y < zone.height; y++) {
    for (let x = 0; x < zone.width; x++) {
      const i = y * zone.width + x;
      if (zone.data[i]! === 0) continue;
      const dr = Math.abs(image.rgba[i * 4]! - (alpha[0]! + beta[0]! * x + gamma[0]! * y));
      if (dr > BUBBLE_CLEANUP_BOUNDS.inkTau) {
        ink.data[i] = 255;
        continue;
      }
      const dg = Math.abs(image.rgba[i * 4 + 1]! - (alpha[1]! + beta[1]! * x + gamma[1]! * y));
      if (dg > BUBBLE_CLEANUP_BOUNDS.inkTau) {
        ink.data[i] = 255;
        continue;
      }
      const db = Math.abs(image.rgba[i * 4 + 2]! - (alpha[2]! + beta[2]! * x + gamma[2]! * y));
      if (db > BUBBLE_CLEANUP_BOUNDS.inkTau) ink.data[i] = 255;
    }
  }
  return ink;
}

/**
 * الحبر المتمدد داخل الجوف (قانون الترتيب 11-3): تمدد inkDilatePx ثم تقاطع مع
 * الجوف — التمدد قد يخرج عنه وكل خروج يُصفَّر، فالتعبئة ⊆ الجوف حرفياً والحدود
 * والذيل (خارج الجوف أصلاً بحارس الحدود) لا يمسّهما التمدد أبداً.
 */
function dilatedInkWithinZone(ink: MaskBuffer, zone: MaskBuffer): MaskBuffer {
  const dilated = cloneMask(ink);
  morphBox(dilated, BUBBLE_CLEANUP_BOUNDS.inkDilatePx, true);
  for (let i = 0; i < dilated.data.length; i++) {
    if (zone.data[i]! === 0) dilated.data[i] = 0;
  }
  return dilated;
}

/** وسيط قناة — نفس اصطلاح analyzeFlatFill (s[floor(n/2)] بعد الفرز التصاعدي). */
function medianChannel(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/**
 * لون التعبئة المسطحة (التحكيم 11-9): وسيط كل قناة على عينات S كاملة (خلفية
 * الجوف الفعلية) — حرفياً ليس analyzeFlatFill (مجالها bbox∖mask يشمل حلقة
 * الحدود — قرار J12). الوسيط متين للشواذ المتبقية بلا بوابات إضافية.
 */
function medianSampleColor(samples: readonly BubblePlaneSample[]): Rgb {
  return {
    r: medianChannel(samples.map((s) => s.r)),
    g: medianChannel(samples.map((s) => s.g)),
    b: medianChannel(samples.map((s) => s.b)),
  };
}

/** بقايا تشيبيشيف لعينة ضد مستوى مُعاد (حراسة البنية بمسار التدرج). */
function sampleChebyshevVsPlane(plane: InteriorPlane, s: BubblePlaneSample): number {
  const { alpha, beta, gamma } = plane.coefficients;
  const dr = Math.abs(s.r - (alpha[0]! + beta[0]! * s.x + gamma[0]! * s.y));
  const dg = Math.abs(s.g - (alpha[1]! + beta[1]! * s.x + gamma[1]! * s.y));
  const db = Math.abs(s.b - (alpha[2]! + beta[2]! * s.x + gamma[2]! * s.y));
  return Math.max(dr, dg, db);
}

/**
 * حراسة بنية الجوف (التحكيم 11-5 — دفاعاً بالعمق، النمطان معاً): عينات S نفسها
 * يجب أن تطابق شكل المستوى المُعاد وإلا فالتعبئة رقعة فوق نقش ⇒ needs-cloud:
 * مسار flat يطلب انحرافاً معيارياً سكانياً لكل قناة ≤ interiorStdTau؛ مسار
 * gradient يطلب متوسط بقايا تشيبيشيف ≤ interiorResidualTau. صفر عينة ⇒ false
 * (بوابات إعادة الملاءمة سبقت — مسار دفاعي لا يُبلغ).
 */
function interiorStructuredGuard(
  samples: readonly BubblePlaneSample[],
  plane: InteriorPlane,
): boolean {
  const n = samples.length;
  if (n === 0) return false;
  if (plane.kind === 'flat') {
    const sum: [number, number, number] = [0, 0, 0];
    const sumSq: [number, number, number] = [0, 0, 0];
    for (const s of samples) {
      sum[0] += s.r;
      sum[1] += s.g;
      sum[2] += s.b;
      sumSq[0] += s.r * s.r;
      sumSq[1] += s.g * s.g;
      sumSq[2] += s.b * s.b;
    }
    for (let c = 0; c < 3; c++) {
      const variance = sumSq[c]! / n - (sum[c]! / n) * (sum[c]! / n);
      const std = Math.sqrt(Math.max(0, variance));
      if (std > BUBBLE_CLEANUP_BOUNDS.interiorStdTau) return true;
    }
    return false;
  }
  let residualSum = 0;
  for (const s of samples) residualSum += sampleChebyshevVsPlane(plane, s);
  return residualSum / n > BUBBLE_CLEANUP_BOUNDS.interiorResidualTau;
}

/**
 * محور التدرج (التحكيم 11-7 — مرآة حرفية لمنطق gradientFromPlane في P10): 
 * الاتجاه = متوسط (β,γ) عبر القنوات؛ عند انعدامه (تدرجات متعاكسة تلغي المتوسط)
 * ⇒ مركّبات القناة الأقوى (أقصى |β|+|γ|). a/b = زاويتا المدى المرسوم لعينات S
 * (مشتق من الجوف — أبداً حلقة ولا زوايا bbox المنطقة) بأدنى/أقصى إسقاط على
 * الاتجاه (الترتيب ثابت والكسر حتمي — أول زاوية بالترتيب المثبت تفوز). من =
 * plane(a)، إلى = plane(b) مقرّبين إلى صحيح 0..255. زاوية متلاشية (a ≡ b) ⇒
 * null (يحوّلها القلب إلى needs-cloud — حارس وسام GRADIENT_DEGENERATE). ملاحظة
 * صدق: وسم gradient-fill يستوفي على محور a→b حصراً فالتدرجات القُطرية تقريبية
 * بطبيعة الوسم المجمد (بوابتا span/residual تحفظان حدود الانحراف).
 */
function gradientFromPlane(
  plane: InteriorPlane,
  bounds: PaintedBounds,
): { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null {
  const { beta, gamma } = plane.coefficients;
  let dx = (beta[0]! + beta[1]! + beta[2]!) / 3;
  let dy = (gamma[0]! + gamma[1]! + gamma[2]!) / 3;
  if (Math.abs(dx) < 1e-12 && Math.abs(dy) < 1e-12) {
    let best = 0;
    let bestMag = 0;
    for (let c = 0; c < 3; c++) {
      const mag = Math.abs(beta[c]!) + Math.abs(gamma[c]!);
      if (mag > bestMag) {
        bestMag = mag;
        best = c;
      }
    }
    dx = beta[best]!;
    dy = gamma[best]!;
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
 * runBubbleCleanupCore — القلب الحتمي (11-4..11-9)، الترتيب ملزم حرفياً:
 *
 * 1. قانون الأبعاد والبايتات (مرآة P10): zone = image حرفياً وإلا رفض مصنَّف
 *    MASK_DIMS_MISMATCH (وبطول المخازن نفسه)؛ منطقة فارغة ⇒ MASK_EMPTY:zone
 *    (مرآة دفاعية لدورة الحياة).
 * 2. مرحلة الصفر (11-4): عينات كل بكسلات الجوف ⇒ fitInteriorPlane (رفض الشواذ
 *    على مرحلتين يُسقط أقلية النص)؛ غير موثوق ⇒ needs-cloud
 *    (reason 'interior-unreliable') بنسخة جديدة من الصورة بلا أي تعديل.
 * 3. قناع الحبر الخام ضد مستوى مرحلة الصفر (11-14: تشيبيشيف لكل قناة > inkTau
 *    صارمة) ثم التمدد inkDilatePx ثم التقاطع مع الجوف (fill ⊆ zone حرفياً —
 *    قانون الترتيب 11-3).
 * 4. وسم النقش (11-5، النمطان معاً): عدّ الكتل الصغيرة على الحبر الخام قبل
 *    التمدد (المدى = المدى المرسوم للجوف) ≥ textureBlobMinCount ⇒ needs-cloud
 *    (reason 'interior-texture') — المسار التقليدي لا يحاول حفظ النقش إطلاقاً.
 * 5. لا حبر (11-10): inkPx=0 لا يُرفض هنا — القلب نقي الواجهة يعيد نتيجة عادية
 *    (affectedPx=0 في نمط ink؛ عدّاد inkPx هو المرجع) ودورة الحياة هي التي تصنِّف
 *    BUBBLE_CLEANUP_NO_INK (فقاعة نظيفة أصلاً — رفض صادق لا تعبئة عبثية).
 * 6. S = الجوف∖الحبر المتمدد (الخلفية المرئية) ⇒ إعادة ملاءمة fitInteriorPlane
 *    على عيناتها — مستوى التصنيف (11-4)؛ غير موثوق ⇒ needs-cloud.
 * 7. حراسة بنية S (11-5، النمطان معاً): العينات نفسها تطابق شكل المستوى المُعاد
 *    وإلا ⇒ needs-cloud (reason 'interior-structured').
 * 8. قناع التعبئة (11-8): نمط ink ⇒ الحبر المتمدد∩الجوف؛ نمط zone ⇒ قناع الجوف
 *    كما هو (قناع المستخدم معتمد كما هو — لا إعادة كشف؛ وسم النقش أعلاه جرى على
 *    الحبر المشتق داخل قناع المستخدم).
 * 9. التطبيق (11-9/11-7): flat ⇒ وسيط كل قناة على عينات S ثم solid-fill؛
 *    gradient ⇒ محور الاتجاه السائد من زوايا مدى S ثم gradient-fill — كلاهما عبر
 *    runTraditionalOp حصراً (لا feather ولا edge-blend إطلاقاً — القانون 4 أعلاه).
 */
export async function runBubbleCleanupCore(input: BubbleCleanupCoreInput): Promise<BubbleCleanupCoreResult> {
  const { image, zone, fillMode } = input;
  // (1) قانون الأبعاد والبايتات — مرآة P10 حرفياً.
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
  const refusal = (reason: string, smallBlobs: number | null, inkCount: number): BubbleCleanupCoreResult => ({
    route: 'needs-cloud',
    out: cloneRgba(image), // نسخة جديدة كاملة — صفر آثار جانبية عند الرفض
    fillColor: null,
    gradient: null,
    fillMask: null,
    affectedPx: 0,
    reason,
    inkPx: inkCount,
    textureGuard: smallBlobs === null ? null : { smallBlobs },
  });
  // (2) مرحلة الصفر — مستوى كل الجوف (أقلية النص تسقط برفض الشواذ).
  const zoneSamples = collectInteriorSamples(image, zone, bounds, null);
  const pass0 = fitInteriorPlane(zoneSamples);
  if (pass0.kind === 'unreliable') {
    return refusal('interior-unreliable', null, 0); // الحبر لم يُحسب بعد — صفر صادق
  }
  // (3) الحبر الخام ثم المتمدد داخل الجوف (قانون الترتيب 11-3).
  const ink = inkMaskFromPlane(image, zone, pass0);
  const inkPx = countMaskPixels(ink);
  const dilatedInk = dilatedInkWithinZone(ink, zone);
  // (4) وسم النقش (11-5) — على الحبر الخام قبل التمدد، بمدى الجوف المرسوم.
  const smallBlobs = countSmallInkBlobs(ink, bounds, BUBBLE_CLEANUP_BOUNDS.smallBlobMaxDim);
  if (smallBlobs >= BUBBLE_CLEANUP_BOUNDS.textureBlobMinCount) {
    return refusal('interior-texture', smallBlobs, inkPx);
  }
  // (5) لا حبر — القرار عند المنادي (inkPx مرجع البوابة).
  // (6) S = الجوف∖الحبر المتمدد — مستوى التصنيف.
  const sSamples = collectInteriorSamples(image, zone, bounds, dilatedInk);
  const plane = fitInteriorPlane(sSamples);
  if (plane.kind === 'unreliable') {
    return refusal('interior-unreliable', smallBlobs, inkPx);
  }
  // (7) حراسة بنية S (دفاعاً بالعمق — النمطان معاً).
  if (interiorStructuredGuard(sSamples, plane)) {
    return refusal('interior-structured', smallBlobs, inkPx);
  }
  // (8) قناع التعبئة — نمطا ink/zone (11-8).
  const fillMask = fillMode === 'zone' ? cloneMask(zone) : dilatedInk;
  // (9) التطبيق عبر الموزِّع الموحَّد — لا مسار تطبيق آخر.
  if (plane.kind === 'flat') {
    const fillColor = medianSampleColor(sSamples); // 11-9: وسيط S — ليس analyzeFlatFill
    const applied = await runTraditionalOp(image, fillMask, { op: 'solid-fill', color: fillColor });
    return {
      route: 'flat-fill',
      out: applied.image,
      fillColor,
      gradient: null,
      fillMask,
      affectedPx: applied.meta.affectedPx,
      reason: null,
      inkPx,
      textureGuard: { smallBlobs },
    };
  }
  const sBounds = sampleBounds(sSamples);
  if (sBounds === null) {
    // مستحيل بعد بوابة إعادة الملاءمة (S فارغة ⇒ unreliable أعلاه) — حارس صدق.
    return refusal('interior-unreliable', smallBlobs, inkPx);
  }
  const gradient = gradientFromPlane(plane, sBounds); // 11-7: زوايا مدى S
  if (gradient === null) {
    return refusal('gradient-degenerate', smallBlobs, inkPx);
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
    reason: null,
    inkPx,
    textureGuard: { smallBlobs },
  };
}

// ---- دورة الحياة الكاملة (مرآة 10-11/10-12 + التحكيم 11-11/11-12) ----

/**
 * اعتماديات التشغيل — إلزامية للمسار السحابي (registry+usage)؛ المسار التقليدي
 * يعمل بلا اعتماديات أصلاً (صفر شبكة — القانون 1) ويستهلك log فقط إن وجدت.
 * الوراثة من CleaningInpaintDeps هي تنفيذ حرفي لقانون النقاء 1 (مرآة P10).
 */
export interface BubbleCleanupDeps extends CleaningInpaintDeps {
  log?: (msg: string, data?: unknown) => void;
}

/** ناتج دورة الحياة — union الحالة مجمّد (CANDIDATE|FAILED؛ شكل الإلغاء موثق
 *  أعلاه). fillColor/gradient/reason/textureGuard بيانات تدقيق صادقة (null عند
 *  عدم الانطباق) — المصنوع الناجح يحمل نظيرها في providerMeta. */
export interface BubbleCleanupOutcome {
  jobId: string;
  status: 'CANDIDATE' | 'FAILED';
  route: BubbleCleanupRoute;
  artifactId: string | null;
  candidateRelPath: string | null;
  error: string | null;
  affectedPx: number;
  fillColor: Rgb | null;
  gradient: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null;
  reason: string | null;
  textureGuard: { smallBlobs: number } | null;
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
  console.warn(`[bubble-cleanup] ${msg}`, data ?? '');
}

/**
 * تحميل أقنعة الحماية (مرآة 10-9): كل مستند kind='protect' لهذه الصفحة (نسخته
 * النشطة) زائد params.protectDocumentIds (أي مستند — نية المستخدم الصريحة).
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
 * لقطة الطلب (FR-T5-013 — التحكيم 11-11): تُبنى من إعادة القراءة المرجعية وقت
 * الإرسال (البادئ يمرر صف المنطقة الملائم لكل نمط — صف المنطقة المطلوبة، أو صف
 * المنطقة المرتبطة بمستند القناع)، وتُكتب عند الإدراج (لا عمود request لاحق في
 * العقد المجمد — صفر تعديلات مخزن 11-12). حقول المحجوزة تغلب مفاتيح requestMeta
 * المتعارضة (النشر آخراً). المضلع يُقرَّب أعداداً صحيحة (لقطة JSON-تسلسلية
 * حصراً)؛ غياب صف المنطقة ⇒ قيم null صادقة.
 */
function buildRequestSnapshot(
  params: BubbleCleanupParams,
  zoneRegionRow: RegionRow | null,
  docRegionId: string | null,
): Record<string, unknown> {
  const regionMode = typeof params.regionId === 'string';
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
    bounds: { ...BUBBLE_CLEANUP_BOUNDS },
    engineVersion: BUBBLE_CLEANUP_ENGINE_VERSION,
    method: params.method,
  };
  if (params.cloudPrompt != null) snapshot.cloudPrompt = params.cloudPrompt;
  return snapshot;
}

/** فشل مصنَّف بعد إنشاء المهمة: خطأ + حالة FAILED + ناتج صادق — لا رمي أبداً. */
function failJob(
  db: Database.Database,
  jobId: string,
  route: BubbleCleanupRoute,
  error: string,
  reason: string | null = null,
): BubbleCleanupOutcome {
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
    gradient: null,
    reason,
    textureGuard: null,
  };
}

/** مرآة ID_RE المجمد في validation.ts — محارف المعرفات [\w:.-] بطول 1..128. */
const ID_SEGMENT_RE = /^[\w:.-]{1,128}$/;

/** مساواة مضلعين قيمية (مرآة لقطة 11-18): نفس الطول وكل رأس متطابق قيمةً
 *  (مضلع معدوم ⇔ مضلع معدوم؛ معدوم ≠ موجود مهما كان). */
function samePolygon(a: number[][] | null, b: number[][] | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const va = a[i]!;
    const vb = b[i]!;
    if (va[0] !== vb[0] || va[1] !== vb[1]) return false;
  }
  return true;
}

/**
 * معرِّف المشروع لكيان المهمة: cleanup_jobs بلا عمود project_id (المخطط —
 * schema.ts:258-277) فالحقل للتحقق من شكل الكيان المشترك حصراً ولا يُخزَّن.
 * توقيع دورة الحياة المجمد لا يحمل projectId (عكس P10 الذي حمله في params)؛
 * الاشتقاق الحتمي الأمين = اسم جذر المشروع (projectService.createProject:
 * dir = join(projectsRoot, id))، واحتياطاً pageId (معرِّف سليم الشكل حتماً عند
 * هذا الحد — صف الصفحة موجود). لا أثر تشغيلي لأي الخيارين على القرص.
 */
function deriveProjectId(projectDir: string, pageId: string): string {
  const base = basename(projectDir);
  return ID_SEGMENT_RE.test(base) ? base : pageId;
}

/**
 * runBubbleCleanup — دورة الحياة الكاملة، الترتيب ملزم حرفياً (مرآة P10:812-1239
 * بتحسين 11-11 وخصوصية 11-2):
 *
 *  (1) validateBubbleCleanupParams ⇒ رمي BUBBLE_CLEANUP_INVALID:<code>@<field>
 *      (لا سجل مهمة لمدخل فاسد)؛ والطريقة السحابية بلا اعتماديات (registry+usage)
 *      ⇒ نفس الرمي المصنَّف BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps.
 *  (2) صف الصفحة ⇒ PAGE_NOT_FOUND:<pageId> (رمي — قبل إنشاء المهمة).
 *  (3) إعادة القراءة المرجعية لمصدر الجوف وقت الإرسال (11-11) — صف المنطقة
 *      (نمط الهندسة) أو حالة مستند القناع وصف منطقته المرتبطة (نمط المستند)؛
 *      القراءة نفسها تُغذّي الخطوة (4) مباشرة (لا قراءة «أفضل-جهد» منفصلة كما
 *      في P10 قبل الإدراج).
 *  (4) لقطة الطلب من قراءة (3) (11-11) — قبل الإدراج مباشرة (قيد البنية:
 *      cleanup_jobs.request يُكتب عند الإدراج وحده — صفر تعديلات مخزن 11-12).
 *  (5) insertCleanupJob بلقطة الطلب (FR-T5-013) ⇒ PENDING.
 *  (6) READY.
 *  (7) البوابات الدلالية (كل فشل ⇒ setCleanupJobError + FAILED + ناتج): إعادة
 *      قراءة المصدر لقفل TOCTOU (REGION_NOT_FOUND / عبر الصفحات /
 *      MASK_DOCUMENT_NOT_FOUND ← القفل وقت التنفيذ MASK_REGION_LOCKED —
 *      overrideLocked الصريح وحده يجيز ← قانون الهندسة 11-2:
 *      BUBBLE_GEOMETRY_INSUFFICIENT للمضلع المعدوم/<3 رؤوس في نمط الهندسة)
 *      ← المرساة (R-ANCHOR: isAbsolute + isPathInside + sha256 = pages.hash ⇒
 *      ANCHOR_STALE؛ فك PNG ⇒ INPUT_DECODE_FAILED) ← الأبعاد (R-DIMS:
 *      مستند/نقطية ≠ الصورة ⇒ MASK_DIMS_MISMATCH — لا resize أبداً) ← منطقة
 *      فارغة (بعد حارس الحدود) ⇒ MASK_EMPTY.
 *  (8) RUNNING.
 *  (9) العمل: traditional ⇒ القلب (نمط ink للهندسة، zone للمستند) ثم needs-cloud
 *      ⇒ FAILED BUBBLE_CLEANUP_NEEDS_CLOUD:<reason>؛ وإلا NO_INK (حبر فارغ
 *      سلفاً — قبل قصّ الحماية لأنه الأسبب سبباً) ثم قصّ الحماية (R-PROTECT:
 *      طرح النسخ النشطة الثنائية لكل مستندات protect + protectDocumentIds؛
 *      إفراغٌ ⇒ BUBBLE_CLEANUP_PROTECTED_FULLY؛ تغيّر القناع ⇒ إعادة تطبيق
 *      التعبئة على القناع المحمي) ثم encodeImagePng + storeCleanupArtifact
 *      (role 'clean'، providerMeta: engine/route/إصدار المحرك/fillColor أو
 *      gradient + textureGuard) ⇒ CANDIDATE. cloud-inpainting ⇒ طلب R-CLOUD
 *      الكامل + قانون فضاء الصورة assertImageSpace قبل الإرسال ⇒
 *      runCleaningInpaint ⇒ مطابقة الأبعاد (PROVIDER_DIMS_MISMATCH) والـMIME
 *      (UNSUPPORTED_OUTPUT_MIME) ⇒ مصنوع بميتا المزود والتكلفة ⇒ CANDIDATE.
 *  (10) الالتقاط: AiError بغير AI_CANCELLED ⇒ FAILED `<code>: <message>`؛
 *      AI_CANCELLED ⇒ المهمة CANCELLED والناتج FAILED بأثر 'AI_CANCELLED: …'
 *      (الشكل الموثق أعلاه)؛ أي رمي غير متوقع بعد إنشاء المهمة ⇒ أفضل جهد
 *      FAILED + ناتج مصنَّف — لا رمي غير معالج بعد إنشاء المهمة إطلاقاً.
 */
export async function runBubbleCleanup(
  db: Database.Database,
  projectDir: string,
  pageId: string,
  params: BubbleCleanupParams,
  deps?: BubbleCleanupDeps,
): Promise<BubbleCleanupOutcome> {
  const log = (msg: string, data?: unknown): void => {
    deps?.log?.(msg, data);
  };
  // (1) المدقق النقي — قبل أي أثر.
  const issue = validateBubbleCleanupParams(params);
  if (issue !== null) throw new Error(`BUBBLE_CLEANUP_INVALID:${issue.code}@${issue.field}`);
  if (
    params.method === 'cloud-inpainting' &&
    (deps === undefined || typeof deps.registry !== 'object' || deps.registry === null || typeof deps.usage !== 'object' || deps.usage === null)
  ) {
    throw new Error('BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps');
  }
  // تضييق المحدِّدين وقت التشغيل: النوع الأساسي يطالب regionId، لكن نمط مستند
  // القناع يمر بغيابه حصراً (المحقق النقي هو مصدر الحقيقة — البوابات أدناه).
  const regionId: string | null = typeof params.regionId === 'string' ? params.regionId : null;
  const maskDocumentId: string | null =
    typeof params.maskDocumentId === 'string' ? params.maskDocumentId : null;
  // (2) صف الصفحة — مرساة الأبعاد والبصمة.
  const page = db
    .prepare(`SELECT id, original_path, width, height, hash FROM pages WHERE id = ?`)
    .get(pageId) as PageRow | undefined;
  if (page === undefined) throw new Error(`PAGE_NOT_FOUND:${pageId}`);
  // (3) إعادة القراءة المرجعية وقت الإرسال (11-11) — مصدر واحد للحظة والبوابات.
  let dispatchRegionRow: RegionRow | null = null;
  let dispatchDocState: MaskDocumentState | null = null;
  let dispatchDocRegionRow: RegionRow | null = null;
  if (regionId !== null) {
    dispatchRegionRow = readRegionRow(db, regionId);
  } else if (maskDocumentId !== null) {
    dispatchDocState = getMaskDocumentState(db, maskDocumentId);
    if (dispatchDocState !== null && dispatchDocState.document.regionId !== null) {
      dispatchDocRegionRow = readRegionRow(db, dispatchDocState.document.regionId);
    }
  }
  // (4) لقطة الطلب من القراءة المرجعية (11-11) — ثم (5) الإنشاء و(6) READY:
  // بعد هذا الحد لا رمي غير معالج أبداً (القانون 10 أدناه).
  const request = buildRequestSnapshot(
    params,
    regionId !== null ? dispatchRegionRow : dispatchDocRegionRow,
    regionId !== null ? null : (dispatchDocState?.document.regionId ?? null),
  );
  const job = insertCleanupJob(db, {
    projectId: deriveProjectId(projectDir, pageId),
    pageId,
    scope: regionId !== null ? 'region' : 'page',
    regionIds: regionId !== null ? [regionId] : [],
    intent: 'bubble-cleanup',
    method: params.method,
    imageHash: page.hash,
    request,
  });
  const jobId = job.id;
  // اصطلاح المسار قبل تحديده (موثق في الترويسة).
  const preRoute: BubbleCleanupRoute = params.method === 'cloud-inpainting' ? 'cloud-dispatch' : 'needs-cloud';
  let determinedRoute: BubbleCleanupRoute | null = null;
  try {
    setCleanupJobStatus(db, jobId, 'READY');
    // ---- (7) البوابات الدلالية ----
    let geo: BubbleGeometryInput | null = null;
    let regionType: RegionType = 'dialogue';
    let docStateRun: MaskDocumentState | null = null;
    if (regionId !== null) {
      // حل المنطقة وقت التنفيذ — إغلاق TOCTOU: إعادة قراءة الصف هنا لا قبل الإنشاء.
      const row = readRegionRow(db, regionId);
      if (row === null) return failJob(db, jobId, preRoute, `REGION_NOT_FOUND:${regionId}`);
      if (row.pageId !== pageId) {
        // منطقة صفحة أخرى ليست منطقة هذه الصفحة — الرفض قبل أي تطبيق عابر للصفحات.
        return failJob(db, jobId, preRoute, `REGION_NOT_FOUND:${regionId}`);
      }
      if (row.locked === 1 && params.overrideLocked !== true) {
        return failJob(db, jobId, preRoute, `MASK_REGION_LOCKED:${regionId}`);
      }
      // حارس اتساق هندسة الإرسال (11-18): لقطة الطلب (FR-T5-013) بُنيت من قراءة
      // الخطوة (3) والهندسة المنفَّذة من هذه القراءة — أي طفرة على المضلع/الصندوق
      // بين القراءتين تجعل السجل يشهد هندسة غير التي نفِّذت؛ الرفض القابل للتدقيق
      // (مهمة FAILED يعيد المستخدم تشغيلها) أصدق من تنفيذ منحرف عن سجله. القفل
      // وحده لا يكفي: TOCTOU القفل يغلق التحرير المقفول، وهذا الحارس يغلق طفرة
      // الهندسة الحرة (منطقة غير مقفولة عُدِّلت أثناء الإرسال).
      if (
        dispatchRegionRow === null
        || !samePolygon(row.polygon, dispatchRegionRow.polygon)
        || row.bbox.x !== dispatchRegionRow.bbox.x
        || row.bbox.y !== dispatchRegionRow.bbox.y
        || row.bbox.w !== dispatchRegionRow.bbox.w
        || row.bbox.h !== dispatchRegionRow.bbox.h
      ) {
        return failJob(db, jobId, preRoute, `REGION_CHANGED_AT_DISPATCH:${regionId}`);
      }
      // قانون الهندسة (11-2) — بوابة قابلة للتدقيق بعد الإنشاء: bbox وحده لا يكفي.
      if (row.polygon === null || row.polygon.length < 3) {
        return failJob(db, jobId, preRoute, `BUBBLE_GEOMETRY_INSUFFICIENT:${regionId}`);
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
      // نمط مستند القناع — المسار الشرعي المعتمد على القناع (11-2/11-8).
      if (maskDocumentId === null) {
        // مستحيل بعد المدقق النقي (NO_SOURCE) — حارس صدق دفاعي.
        return failJob(db, jobId, preRoute, 'BUBBLE_CLEANUP_INVALID:NO_SOURCE@regionId');
      }
      docStateRun = getMaskDocumentState(db, maskDocumentId);
      if (docStateRun === null) {
        return failJob(db, jobId, preRoute, `MASK_DOCUMENT_NOT_FOUND:${maskDocumentId}`);
      }
      if (docStateRun.document.pageId !== pageId) {
        return failJob(db, jobId, preRoute, `MASK_DOCUMENT_NOT_FOUND:${maskDocumentId}`);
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
      return failJob(db, jobId, preRoute, `ANCHOR_STALE:${pageId}`);
    }
    let originalBytes: Uint8Array;
    try {
      originalBytes = new Uint8Array(readFileSync(resolvedPath));
    } catch {
      return failJob(db, jobId, preRoute, `ANCHOR_STALE:${pageId}`);
    }
    const anchorSha = createHash('sha256').update(originalBytes).digest('hex');
    if (anchorSha !== page.hash.toLowerCase()) {
      return failJob(db, jobId, preRoute, `ANCHOR_STALE:${pageId}`);
    }
    let image: RgbaImage;
    try {
      image = await decodeImagePng(originalBytes);
    } catch {
      // غير-PNG غير مدعوم هذا الطور (قيد موثق — الترويسة).
      return failJob(db, jobId, preRoute, `INPUT_DECODE_FAILED:${pageId}`);
    }
    if (image.width !== page.width || image.height !== page.height) {
      return failJob(
        db,
        jobId,
        preRoute,
        `MASK_DIMS_MISMATCH:${image.width}x${image.height}vs${page.width}x${page.height}`,
      );
    }
    // مصدر الجوف → القناع (أبعاد الصورة حرفياً — R-DIMS/R-DECODE).
    let zone: MaskBuffer;
    let usedVersionRowId: string | null = null;
    let usedVersionNumber: number | null = null;
    if (geo !== null) {
      // null مستحيل بعد بوابة 11-2 أعلاه (مضلع ≥3) — الحارس الدفاعي للصدق.
      const built = buildBubbleZoneMask(geo, page.width, page.height);
      if (built === null) {
        return failJob(db, jobId, preRoute, `BUBBLE_GEOMETRY_INSUFFICIENT:${geo.regionId}`);
      }
      zone = built;
    } else {
      // حارسا صدق دفاعيان — لا يُبلغان بعد بوابات المصدر أعلاه (NO_SOURCE و
      // MASK_DOCUMENT_NOT_FOUND ضمنتا عدم العدم)؛ لتضييق النوع عبر الكتل.
      if (maskDocumentId === null || docStateRun === null) {
        return failJob(db, jobId, preRoute, 'BUBBLE_CLEANUP_INVALID:NO_SOURCE@regionId');
      }
      const docId = maskDocumentId;
      const doc = docStateRun.document;
      if (doc.width !== page.width || doc.height !== page.height) {
        return failJob(db, jobId, preRoute, `MASK_DIMS_MISMATCH:${doc.width}x${doc.height}vs${page.width}x${page.height}`);
      }
      const versionRow =
        params.maskVersion != null
          ? loadVersionAssetByNumber(db, docId, params.maskVersion)
          : docStateRun.activeVersionId !== null
            ? loadActiveVersionAsset(db, docStateRun.activeVersionId)
            : null;
      if (versionRow === null) {
        return failJob(db, jobId, preRoute, `MASK_VERSION_NOT_FOUND:${docId}`);
      }
      let rawMask: Uint8Array;
      try {
        rawMask = new Uint8Array(readFileSync(join(projectDir, versionRow.file_path)));
      } catch {
        return failJob(db, jobId, preRoute, `MASK_VERSION_NOT_FOUND:${docId}`);
      }
      let decoded: MaskBuffer;
      try {
        decoded = await maskFromPng(rawMask);
      } catch {
        return failJob(db, jobId, preRoute, `INPUT_DECODE_FAILED:${docId}`);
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
      zone = decoded; // 11-8: قناع المستخدم معتمد كما هو — لا حارس حدود هنا
      usedVersionRowId = versionRow.id;
      usedVersionNumber = versionRow.version;
    }
    if (countMaskPixels(zone) === 0) {
      return failJob(db, jobId, preRoute, `MASK_EMPTY:${pageId}`);
    }
    // ---- (8) RUNNING ----
    setCleanupJobStatus(db, jobId, 'RUNNING');
    // ---- (9) العمل ----
    if (params.method === 'traditional') {
      const core = await runBubbleCleanupCore({
        image,
        zone,
        fillMode: geo !== null ? 'ink' : 'zone', // 11-8: النمط المشتق من المصدر
        regionType,
      });
      determinedRoute = core.route;
      if (core.route === 'needs-cloud') {
        return failJob(
          db,
          jobId,
          'needs-cloud',
          `BUBBLE_CLEANUP_NEEDS_CLOUD:${core.reason ?? 'interior-unreliable'}`,
          core.reason,
        );
      }
      // لا حبر سلفاً (11-10 — النمطان معاً: فقاعة نظيفة أصلاً) — الأسبق سبباً من
      // قصّ الحماية (موثوق بالعدّاد الخام لا بaffectedPx الذي يظل موجباً بنمط zone).
      if (core.inkPx === 0) {
        return failJob(db, jobId, core.route, 'BUBBLE_CLEANUP_NO_INK');
      }
      // قصّ الحماية (R-PROTECT) — ثم إعادة التطبيق إن غيّر القناع.
      let out = core.out;
      let affectedPx = core.affectedPx;
      const protectMasks = await loadProtectMasks(
        db,
        projectDir,
        pageId,
        params.protectDocumentIds ?? [],
        image.width,
        image.height,
        log,
      );
      if (protectMasks.length > 0) {
        const fillMask = core.fillMask!; // مضمون غير معدوم على مساري النجاح
        const clipped = cloneMask(fillMask);
        for (const protect of protectMasks) combineMask(clipped, protect, 'subtract');
        const clippedCount = countMaskPixels(clipped);
        if (clippedCount === 0) {
          return failJob(db, jobId, core.route, 'BUBBLE_CLEANUP_PROTECTED_FULLY');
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
        bubbleCleanupEngineVersion: BUBBLE_CLEANUP_ENGINE_VERSION,
        ...(core.route === 'flat-fill' ? { fillColor: core.fillColor } : { gradient: core.gradient }),
        textureGuard: core.textureGuard,
        inkPx: core.inkPx,
      };
      const artifact = storeCleanupArtifact(db, projectDir, {
        jobId,
        pageId,
        regionId: regionId !== null ? regionId : null,
        role: 'clean', // 11-12: دور المصنوع — إزاحة المقبول الحيّ دلالة P05 الموروثة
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
      log('bubble-cleanup traditional candidate', { jobId, route: core.route, affectedPx });
      return {
        jobId,
        status: 'CANDIDATE',
        route: core.route,
        artifactId: artifact.id,
        candidateRelPath: artifact.filePath,
        error: null,
        affectedPx,
        fillColor: core.route === 'flat-fill' ? core.fillColor : null,
        gradient: core.route === 'gradient-fill' ? core.gradient : null,
        reason: null,
        textureGuard: core.textureGuard,
      };
    }
    // المسار السحابي (R-CLOUD) — الحارس المزدوج يضيّق النوع (غير المعدوم مضمون أعلاه).
    if (deps === undefined) {
      return failJob(db, jobId, 'cloud-dispatch', 'BUBBLE_CLEANUP_INVALID:CLOUD_DEPS_INVALID@deps');
    }
    determinedRoute = 'cloud-dispatch';
    let specBbox: BBox;
    let specPolygon: number[][];
    if (geo !== null) {
      const clippedBbox = clipBoxToSource(geo.bbox, page.width, page.height);
      if (clippedBbox === null) {
        return failJob(db, jobId, 'cloud-dispatch', `MASK_EMPTY:${pageId}`);
      }
      specBbox = clippedBbox;
      // 11-2: المضلع ≥3 مضمون ببوابة الهندسة — لا اشتقاق polygonFromBBox هنا أبداً؛
      // حارس صدق دفاعي (لا يُبلغ بعد بوابة 11-2 ذاتها).
      const geoPolygon = geo.polygon;
      if (geoPolygon === null || geoPolygon.length < 3) {
        return failJob(db, jobId, 'cloud-dispatch', `BUBBLE_GEOMETRY_INSUFFICIENT:${geo.regionId}`);
      }
      specPolygon = geoPolygon;
    } else {
      const pb = paintedBounds(zone)!; // غير فارغ بعد بوابة MASK_EMPTY أعلاه
      specBbox = { x: pb.minX, y: pb.minY, w: pb.maxX - pb.minX, h: pb.maxY - pb.minY };
      // وصف وصفي لمدى النقطية المرسومة (النقطية نفسها هي الحاكم — مرآة P10).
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
      pageId,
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
      prompt: params.cloudPrompt ?? DEFAULT_CLOUD_BUBBLE_CLEANUP_PROMPT,
      intent: 'bubble-cleanup',
      regionType,
      method: 'cloud-inpainting',
      targetWidth: page.width,
      targetHeight: page.height,
      budget: {
        // لا حقول ميزانية في عقد الفقاعة هذا الطور — أصفار صادقة وسقف null
        // (الرفض الاحترازي S5-003 عند المزود الحقيقي؛ الوهمي معفى).
        estimatedCostUsd: 0,
        spentUsd: 0,
        perPageUsd: null,
        ledgerId: `cj:${jobId}`,
        singleFlightKey: `${jobId}:${pageId}:${regionId ?? '-'}`,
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
      pageId,
      regionId: regionId !== null ? regionId : null,
      role: 'clean',
      png: result.image,
      width: result.width,
      height: result.height,
      inputHash: page.hash,
      maskVersionId: usedVersionRowId,
      providerId: result.providerId,
      providerMeta: {
        mock: result.providerId === 'mock' || false, // وهمي؟ — التحذيرات حرفية لا تُنزع (§20/صف 33)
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
    log('bubble-cleanup cloud candidate', { jobId, provider: result.providerId });
    return {
      jobId,
      status: 'CANDIDATE',
      route: 'cloud-dispatch',
      artifactId: artifact.id,
      candidateRelPath: artifact.filePath,
      error: null,
      affectedPx: countMaskPixels(zone),
      fillColor: null,
      gradient: null,
      reason: null,
      textureGuard: null,
    };
  } catch (e) {
    // (10) الالتقاط — لا رمي غير معالج بعد إنشاء المهمة إطلاقاً.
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
          gradient: null,
          reason: null,
          textureGuard: null,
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
          gradient: null,
          reason: null,
          textureGuard: null,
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
        gradient: null,
        reason: null,
        textureGuard: null,
      };
    }
  }
}
