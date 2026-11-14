// BackgroundRestorationEngine — STAGE 05 · PHASE 12 · FR-T5-003 (قبول المصفوفة صف 12)
// محرك ترميم الخلفية: مُقدِّر مستوى الحلقة الخارجية حول المنطقة (التحكيم 12-1/12-3)
// يقرر المسار (مسطحة/متدرجة/سحابة) بحرّاس رفض صادقة (شح الحلقة/النقش/البنية/
// الدورية/محور متلاشٍ)، ثم يطبّق تعبئة كاملة عبر المحرك التقليدي، مع دورة حياة
// مهمة كاملة على مخزن التنظيف (PENDING→READY→RUNNING→CANDIDATE/FAILED). المسار
// السحابي: بلاطة واحدة بمرآة P10 حرفية، أو تبليط KŌMA بأول استهلاك إنتاجي
// لـplanInpaintTiles + DEFAULT_INPAINT_BUDGET مع تركيب مرجّح مستقل عن الترتيب.
//
// القوانين الملزمة لهذا الملف (التحكيمات المركزية 12-1..12-16، وتراث 10-x/11-x
// حيث يرث المحرك بنية P10/P11 حرفياً):
//
//  (1) صفر-شبكة للمسار التقليدي (وراثة الموقف ثلاثي الطبقات P08 §5): هذه
//      الوحدة لا تستورد fetch ولا http ولا تستدعي البوابة إطلاقاً؛ الشبكة تسكن
//      المهايئات حصراً ولا تُبلغ إلا عبر الاستيراد الساكن الوحيد runCleaningInpaint
//      من ../ai/cleaningInpaint (منسّق الترميم) — وهو نفسه لا يستورد fetch.
//      مسار method='traditional' (الافتراضي عند الغياب) لا يلمس هذا الاستيراد
//      أصلاً (المسار السحابي فقط).
//  (2) قانون الأبعاد (10-3/10-4): قناع المنطقة/مستند القناع MUST يساوي أبعاد
//      الصورة حرفياً — أي تباين ⇒ رفض مصنَّف MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H>
//      بلا أي resize صامت (مهايئ سحابي واحد يغيّر الأبعاد بصمت؛ المحرك يرفض بصوت).
//  (3) فك مستندات القناع عند حدود المحرك (10-2/A1-1): maskFromPng (قناة ألفا
//      حصراً — عقد القطبية الآمن G07) ثم ثنينة ≥128 شاملة (قانون P07 —
//      maskEditor.ts:167-169): منحدرات feather الناعمة تصبح ثنائية عند حدود المحرك.
//  (4) لا تمويه إطلاقاً (10-6/A3-1): التعبئة تُطبَّق عبر runTraditionalOp بوسمي
//      solid-fill/gradient-fill حصراً — edge-blend وfeather ممنوعان بالعقد
//      (استبدال كامل للوحة حرفياً: traditional.ts:296-315 + traditionalEngine.ts:438-463).
//  (5) عدم التخريب (NFR-T5-001): الأصل يُقرأ فقط؛ كل كتابة تمر عبر المخزن
//      (storeCleanupArtifact — write-once تحت assets/cleanup/candidates/).
//  (6) الأصل PNG فقط هذا الطور: decodeImagePng يفشل على غير PNG ⇒
//      INPUT_DECODE_FAILED (قيد موثق — الأنواع الأخرى أطوار لاحقة).
//  (7) قانون الهندسة (11-2-نمط/12-2 — حرج): نمط الهندسة يُلزم مضلعاً بثلاثة
//      رؤوس فأكثر؛ bbox وحده ⇒ رفض مصنَّف قابل للتدقيق
//      BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:<regionId> (مهمة FAILED بعد
//      الإنشاء). أبداً لا stampRect ولا deriveDetectionPolygon (فخ التسطيح
//      بالمستطيل). نمط مستند القناع هو المسار الشرعي المعتمد على القناع
//      (قناع المستخدم معتمد كما هو).
//  (8) حماية قبل القلب (انحراف مقصود عن مرآة P10/P11 — موثق هنا بأمر المواصفة):
//      أقنعة protect تُحمَّل (loadProtectMasks — مرآة P10:662-720) قبل القلب
//      التقليدي لا بعده: حملة واحدة تغذي استثناء الحلقة (الحلقة الخارجية
//      تستبعد أقنعة الحماية من عيناتها — 12-3) وقصّ التعبئة (R-PROTECT لاحقاً).
//      فشل تحميل مستند حماية فردي = تخطٍّ بسطر صاخب loudLog لا رمي (الحماية
//      السيئة لا توقف التنظيف).
//  (9) لا NO_INK ولا CCL في P12: التعبئة كاملة على قناع المنطقة (لا قناع حبر
//      ولا عدّاد حبر ولا وسم كتل) — ترميم الخلفية يستبدل كل بكسلات المنطقة.
//
// اصطلاحات الأخطاء المصنَّفة (موثقة لحصائل الاختبار — كل كود بصيغته الحرفية):
// REGION_NOT_FOUND:<regionId> / MASK_DOCUMENT_NOT_FOUND:<maskDocumentId> /
// MASK_VERSION_NOT_FOUND:<maskDocumentId> / ANCHOR_STALE:<pageId> /
// INPUT_DECODE_FAILED:<pageId أو maskDocumentId> /
// MASK_REGION_LOCKED:<regionId> /
// REGION_CHANGED_AT_DISPATCH:<regionId> (11-18 — طفرة المضلع/الصندوق بين قراءة
// اللقطة وقراءة التنفيذ) /
// BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:<regionId> /
// MASK_DIMS_MISMATCH:<w>x<h>vs<W>x<H> /
// MASK_EMPTY:<pageId> /
// BACKGROUND_RESTORATION_NEEDS_CLOUD:<reason> حيث reason ∈ {'ring-insufficient'
// (ناجو الملاءمة <16 أو rejectedFrac>0.4 — 12-1)؛ 'ring-pattern'
// (rejectedFrac≥0.05 — 12-2)؛ 'ring-structured' (فشل التصنيف أو حراسة بنية
// الناجين — 12-5)؛ 'ring-periodic' (كاشف الدورية — 12-4)؛ 'gradient-degenerate'
// (محور متلاشٍ a≡b)} — رفض بلا مصنوع؛
// BACKGROUND_RESTORATION_PROTECTED_FULLY حرفية بلا معامل؛
// رفض المدقق النقي يُرمى BACKGROUND_RESTORATION_INVALID:<code>@<field> قبل أي
// سجل مهمة، والطريقة السحابية بلا اعتماديات (registry+usage) ترمي
// BACKGROUND_RESTORATION_INVALID:CLOUD_DEPS_INVALID@deps (تصنيف مستوى المحرك —
// خارج اتحاد المدقق المجمد)؛ رفض قانون فضاء الصورة (assertImageSpace) يُبلَّغ
// MASK_SPEC_INVALID:<code>@<field>؛ وردّ المزود المخالف
// PROVIDER_DIMS_MISMATCH:<w>x<h>vs<W>x<H> وUNSUPPORTED_OUTPUT_MIME:<mime>.
// شكل الإلغاء (مرآة 10-11): AiError AI_CANCELLED ⇒ المهمة CANCELLED (قانوني من
// RUNNING) بينما ناتج الدالة union مجمّد (CANDIDATE|FAILED) فيعود status='FAILED'
// مع خطأ 'AI_CANCELLED: …'. اصطلاح المسار عند الفشل قبل تحديده: مهمة تقليدية ⇒
// 'needs-cloud' (لم يُنتج مسار تقليدي)، سحابية ⇒ 'cloud-dispatch'. لا مصنوع
// جزئي أبداً — بلاطة تفشل توقف الإرسال المتسلسل ولا تُرسل الباقيات.

import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import type { BBox, RegionType } from '../../../shared/domain/types';
import { clipBoxToSource, polygonFromBBox } from '../../../shared/cleaning/geometry';
import { assertImageSpace } from '../../../shared/cleaning/providerSpace';
import {
  BACKGROUND_RESTORATION_BOUNDS,
  BACKGROUND_RESTORATION_ENGINE_VERSION,
  detectRingPeriodicity,
  fitBackgroundPlane,
  validateBackgroundRestorationParams,
} from '../../../shared/cleaning/backgroundRestoration';
import type {
  BackgroundPlane,
  BackgroundRestorationParams,
  BackgroundRestorationRoute,
  RingPeriodicity,
  RingSample,
} from '../../../shared/cleaning/backgroundRestoration';
import type { PixelPoint, Rgb, RgbaImage } from '../../../shared/cleaning/traditional';
import type { InpaintTilePlan } from '../../../shared/editor/ballon';
import type {
  CleaningInpaintRequest,
  CleaningInpaintResult,
  CleaningUsage,
  MaskSpec,
} from '../../../shared/contracts/cleaning';
import {
  cloneMask,
  combineMask,
  countMaskPixels,
  createMask,
  maskFromPng,
  maskToPng,
  morphBox,
  planInpaintTiles,
  stampPolygon,
} from '../editor/maskOps';
import type { MaskBuffer } from '../editor/maskOps';
import { runCleaningInpaint } from '../ai/cleaningInpaint';
import type { CleaningInpaintDeps } from '../ai/cleaningInpaint';
import { DEFAULT_INPAINT_BUDGET } from '../ai/inpaintPolicy';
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

/** أمر الترميم السحابي الافتراضي لترميم الخلفية — إنجليزي واضح (عقد المزودين،
 *  بنمط P10:90-91) مع نكهة FR-T5-003: مدّ الخلفية المحيطة طبيعياً (ألوان،
 *  تدرجات، نقوش، سكرينتون، خطوط رسم) داخل القناع حصراً. */
export const DEFAULT_CLOUD_BACKGROUND_RESTORATION_PROMPT =
  'Reconstruct the background inside the masked region by naturally extending the surrounding background (colors, gradients, patterns, screentones, line art). Do not alter anything outside the masked region.';

// ---- بناء قناع المنطقة من الهندسة (12-2 بنمط 11-2) ----

/** هندسة منطقة واحدة كما تُقرأ من صف regions وقت التنفيذ (إغلاق TOCTOU — مرآة P10/P11). */
export interface BackgroundGeometryInput {
  regionId: string;
  regionType: RegionType;
  bbox: BBox;
  polygon: number[][] | null;
  locked: boolean;
}

/**
 * بناء قناع المنطقة من الهندسة (12-2): مضلع بثلاثة رؤوس فأكثر ⇒ stampPolygon
 * (قصّ ذاتي عند حدود اللوحة) — ولا شيء غيره: لا حارس حدود (تآكل) ولا تآكل فكر
 * ولا stampRect أبداً — منطقة العمل هي كامل المضلع المرسوم (ترميم الخلفية
 * يستبدل كل بكسلاته). polygon معدوم أو أقل من ثلاثة رؤوس ⇒ null — المنادي يرفض
 * BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT (قانون 11-2-نمط). قد يفرغه القصّ
 * الذاتي كلياً (مضلع خارج اللوحة) — البادئ يلتقطه MASK_EMPTY. الناتج ثنائي
 * (0/255) بأبعاد اللوحة المطلوبة حرفياً؛ الدالة لا ترمي أبداً (المصنَّفات في
 * دورة الحياة).
 */
export function buildBackgroundZoneMask(
  geo: BackgroundGeometryInput,
  width: number,
  height: number,
): MaskBuffer | null {
  if (geo.polygon === null || geo.polygon.length < 3) return null; // قانون 12-2
  const mask = createMask(width, height);
  stampPolygon(mask, geo.polygon, true);
  return mask;
}

// ---- قلب المحرك: الحلقة الخارجية + الملاءمة + الحرّاس + التعبئة (12-1..12-5) ----

/** مدخل القلب: صورة مفكوكة + قناع منطقة بأبعادها + أقنعة الحماية (محملة قبل
 *  القلب — القانون 8: الحلقة تستبعدها) + نوع المنطقة (معلوماتي عند القلب —
 *  مرآة P10/P11). */
export interface BackgroundRestorationCoreInput {
  image: RgbaImage;
  zone: MaskBuffer;
  protect: MaskBuffer[];
  regionType: RegionType;
}

/** نتيجة القلب: المسار المحسوم + الصورة المعبّأة + وصف التعبئة + قناعها الفعلي
 *  + بيانات التدقيق (reason عند needs-cloud؛ ring إحصاء الحلقة والملاءمة
 *  والدورية — 12-4). */
export interface BackgroundRestorationCoreResult {
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  out: RgbaImage;
  fillColor: Rgb | null;
  gradient: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null;
  fillMask: MaskBuffer | null;
  affectedPx: number;
  /** سبب الرفض عند needs-cloud (أحد الكتالوج في الترويسة) — null على مساري النجاح. */
  reason: string | null;
  /** تدقيق الحلقة: عدد عيناتها، ناجو الملاءمة (عند القرار)، نسبة الرفض، وفحص الدورية. */
  ring: {
    samples: number;
    survivors: number;
    rejectedFrac: number;
    periodic: RingPeriodicity;
  };
}

/** المدى المرسوم لقناع (بكسلات > 0) — null حين فارغ (مرآة P10/P11). */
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

/**
 * الحلقة الخارجية (12-1/12-3): dilate(zone, ringOuterPx) ∖ dilate(zone,
 * ringInnerPx) ∖ أقنعة الحماية. «∩ حدود الصورة» محقق بنيوياً: morphBox بوضع
 * dilate يعامل خارج الحدود محايداً-صفراً فلا يمتد التمدد خارج اللوحة أبداً
 * (maskOps.ts:204-242). منطقة العمل نفسها (zone ⊆ dilate(zone, ringInnerPx))
 * مستأثرة حكماً — الحلقة خلفية خارجية حصراً.
 */
function buildOuterRing(zone: MaskBuffer, protect: readonly MaskBuffer[]): MaskBuffer {
  const outer = cloneMask(zone);
  morphBox(outer, BACKGROUND_RESTORATION_BOUNDS.ringOuterPx, true);
  const inner = cloneMask(zone);
  morphBox(inner, BACKGROUND_RESTORATION_BOUNDS.ringInnerPx, true);
  const ring = createMask(zone.width, zone.height);
  for (let i = 0; i < ring.data.length; i++) {
    if (outer.data[i]! > 0 && inner.data[i]! === 0) ring.data[i] = 255;
  }
  // القانون 8: حملة الحماية الواحدة — الحلقة تستبعد أقنعة protect من عيناتها.
  for (const p of protect) {
    for (let i = 0; i < ring.data.length; i++) {
      if (p.data[i]! > 0) ring.data[i] = 0;
    }
  }
  return ring;
}

/** عينات الحلقة من صورة الأصل داخل مداها المرسوم (الحلقة خارج مدى zone غالباً
 *  فمداها يُشتق منها لا من المنطقة). */
function extractRingSamples(image: RgbaImage, ring: MaskBuffer, bounds: PaintedBounds): RingSample[] {
  const samples: RingSample[] = [];
  for (let y = bounds.minY; y <= bounds.maxY; y++) {
    for (let x = bounds.minX; x <= bounds.maxX; x++) {
      const i = y * ring.width + x;
      if (ring.data[i]! === 255) {
        const p = i * 4;
        samples.push({ x, y, r: image.rgba[p]!, g: image.rgba[p + 1]!, b: image.rgba[p + 2]! });
      }
    }
  }
  return samples;
}

/** بقايا تشيبيشيف لعينة حلقة ضد المستوى المُعاد (إعادة بناء مجموعة الناجين —
 *  مرآة ringChebyshev في P10:249-254). */
function ringChebyshev(plane: BackgroundPlane, s: RingSample): number {
  const dr = Math.abs(s.r - (plane.alpha[0]! + plane.beta[0]! * s.x + plane.gamma[0]! * s.y));
  const dg = Math.abs(s.g - (plane.alpha[1]! + plane.beta[1]! * s.x + plane.gamma[1]! * s.y));
  const db = Math.abs(s.b - (plane.alpha[2]! + plane.beta[2]! * s.x + plane.gamma[2]! * s.y));
  return Math.max(dr, dg, db);
}

/** وسيط قناة — نفس اصطلاح analyzeFlatFill (s[floor(n/2)] بعد الفرز التصاعدي). */
function medianChannel(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/**
 * لون التعبئة المسطحة (12-9-نمط/11-9-مرآة): وسيط كل قناة على ناجيي الحلقة —
 * نسخ حرفي لmedianSampleColor (P11:316-322) فوق عينات الحلقة. الوسيط متين
 * للشواذ المتبقية بلا بوابات إضافية.
 */
function medianSampleColor(samples: readonly RingSample[]): Rgb {
  return {
    r: medianChannel(samples.map((s) => s.r)),
    g: medianChannel(samples.map((s) => s.g)),
    b: medianChannel(samples.map((s) => s.b)),
  };
}

/** لون المستوى عند نقطة — قصّ إلى بايت وتقريب نصف-أعلى (عقد Rgb الصحيح — مرآة P10:185-191). */
function planeColorAt(p: BackgroundPlane, x: number, y: number): Rgb {
  const ch = (c: number): number => {
    const v = p.alpha[c]! + p.beta[c]! * x + p.gamma[c]! * y;
    return Math.max(0, Math.min(255, Math.round(v)));
  };
  return { r: ch(0), g: ch(1), b: ch(2) };
}

/**
 * محور التدرج (مرآة حرفية لمنطق gradientFromPlane في P10:297-340): الاتجاه =
 * متوسط (β,γ) عبر القنوات؛ عند انعدامه (تدرجات متعاكسة تلغي المتوسط) ⇒
 * مركّبات القناة الأقوى (أقصى |β|+|γ|). a/b = زاويتا المدى المرسوم للمنطقة
 * بأدنى/أقصى إسقاط على الاتجاه (الترتيب ثابت والكسر حتمي — أول زاوية بالترتيب
 * المثبت تفوز). من = plane(a)، إلى = plane(b) مقرّبين إلى صحيح 0..255. زاوية
 * متلاشية (a ≡ b) ⇒ null (يحوّلها القلب إلى needs-cloud — حارس وسام
 * GRADIENT_DEGENERATE، سبق 'gradient-degenerate'). ملاحظة صدق: وسم gradient-fill
 * يستوفي على محور a→b حصراً فالتدرجات القُطرية تقريبية بطبيعة الوسم المجمد
 * (بوابتا span/residual تحفظان حدود الانحراف).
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
 * حراسة بنية ناجيي الحلقة (12-5 — دفاعاً بالعمق، النمطان معاً؛ مرآة منطق
 * interiorStructuredGuard في P11:340-367 فوق ناجيي الحلقة المعاد بناؤهم): مسار
 * flat يطلب انحرافاً معيارياً سكانياً لكل قناة ≤ interiorStdTau؛ مسار gradient
 * يطلب متوسط بقايا تشيبيشيف ≤ interiorResidualTau — والمجموعة المعاد بناؤها من
 * المستوى المُعاد قد تختلف حدّياً عن مجموعة الملاءمة الداخلية (موثق بمرآة
 * P10:278) فهذا فحص حي لا ظل. صفر ناجٍ ⇒ false (بوابات الملاءمة سبقت).
 */
function survivorsStructuredGuard(survivors: readonly RingSample[], plane: BackgroundPlane): boolean {
  const n = survivors.length;
  if (n === 0) return false;
  if (plane.kind === 'flat') {
    const sum: [number, number, number] = [0, 0, 0];
    const sumSq: [number, number, number] = [0, 0, 0];
    for (const s of survivors) {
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
      if (std > BACKGROUND_RESTORATION_BOUNDS.interiorStdTau) return true;
    }
    return false;
  }
  let residualSum = 0;
  for (const s of survivors) residualSum += ringChebyshev(plane, s);
  return residualSum / n > BACKGROUND_RESTORATION_BOUNDS.interiorResidualTau;
}

/**
 * runBackgroundRestorationCore — القلب الحتمي (12-1..12-5)، الترتيب الملزم حرفياً:
 *
 * 1. قانون الأبعاد والبايتات (مرآة P10/P11): zone = image حرفياً وإلا رفض
 *    مصنَّف MASK_DIMS_MISMATCH (وبطول المخازن نفسه)؛ منطقة فارغة ⇒ MASK_EMPTY:zone
 *    (مرآة دفاعية لدورة الحياة).
 * 2. الحلقة الخارجية (dilate∖dilate∖protect) ⇒ fitBackgroundPlane (نسخ P10
 *    برفض الشواذ على مرحلتين) — عينات من صورة الأصل.
 * 3. الحرّاس بأولوية الرفض الملزمة: (أ) ring-insufficient [ناجون<16 أو
 *    rejectedFrac>0.4]؛ (ب) ring-pattern [rejectedFrac≥0.05]؛ التصنيف — فشله بعد
 *    سقوط (أ)/(ب) يعني بقايا فوق gradientResTau ⇒ بنية ⇒ ring-structured؛
 *    (ج) gradient-degenerate [محور a≡b — مسار gradient حصراً]؛ (د) ring-structured
 *    [flat: انحراف معياري لكل قناة للناجين > interiorStdTau؛ gradient: متوسط
 *    تشيبيشيف للناجين > interiorResidualTau]؛ (هـ) ring-periodic
 *    [detectRingPeriodicity على كل عينات الحلقة — 12-4]. أي إشعال ⇒ needs-cloud
 *    بنسخة جديدة من الصورة بلا أي تعديل (القرار للمستخدم).
 * 4. التعبئة الكاملة (قانون 9 — لا قناع حبر): flat ⇒ وسيط قنوات الناجين عبر
 *    runTraditionalOp(solid-fill)؛ gradient ⇒ gradientFromPlane من زوايا المدى
 *    المرسوم للمنطقة عبر runTraditionalOp(gradient-fill) — حصراً؛ لا feather
 *    ولا edge-blend أبداً (القانون 4).
 */
export async function runBackgroundRestorationCore(
  input: BackgroundRestorationCoreInput,
): Promise<BackgroundRestorationCoreResult> {
  const { image, zone, protect } = input;
  // (1) قانون الأبعاد والبايتات — مرآة P10/P11 حرفياً.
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
  // (2) الحلقة الخارجية + الملاءمة على مرحلتين — عينات من صورة الأصل.
  const ringMask = buildOuterRing(zone, protect);
  const ringBounds = paintedBounds(ringMask);
  const samples = ringBounds === null ? [] : extractRingSamples(image, ringMask, ringBounds);
  const noPeriodicity: RingPeriodicity = { periodic: false, lag: null, strength: 0 };
  // الملاءمة على مرحلتين (نسخ P10) ثم قيم التدقيق المرجعية للحرّاس والميتا.
  const plane = fitBackgroundPlane(samples);
  const planeSampleCount = plane.sampleCount;
  const planeRejectedFrac = plane.rejectedFrac;
  const refusal = (reason: string, periodic: RingPeriodicity): BackgroundRestorationCoreResult => ({
    route: 'needs-cloud',
    out: cloneRgba(image), // نسخة جديدة كاملة — صفر آثار جانبية عند الرفض
    fillColor: null,
    gradient: null,
    fillMask: null,
    affectedPx: 0,
    reason,
    ring: {
      samples: samples.length,
      survivors: planeSampleCount,
      rejectedFrac: planeRejectedFrac,
      periodic,
    },
  });
  // (أ) ring-insufficient — بوابات موثوقية الملاءمة (تشمل كل مسارات unreliable ذات البوابات).
  if (
    planeSampleCount < BACKGROUND_RESTORATION_BOUNDS.ringMinSamples ||
    planeRejectedFrac > BACKGROUND_RESTORATION_BOUNDS.ringMaxRejectFrac
  ) {
    return refusal('ring-insufficient', noPeriodicity);
  }
  // (ب) ring-pattern — مرفوضو الحلقة أنفسهم إشارة بنية (12-2): الخلفية النظيفة
  // ترفض ≈0%؛ السكرينتون النقطي يرفض نسبة ملموسة (TR-07: 0.139).
  if (planeRejectedFrac >= BACKGROUND_RESTORATION_BOUNDS.patternGuardRejectFrac) {
    return refusal('ring-pattern', noPeriodicity);
  }
  // التصنيف — فشله بعد سقوط (أ)/(ب) = بقايا فوق gradientResTau: بنية في الحلقة
  // لا مستوى (المعاملات/البقايا التشخيصية تشهدين بذلك في providerMeta).
  if (plane.kind === 'unreliable') {
    return refusal('ring-structured', noPeriodicity);
  }
  // إعادة بناء الناجين حتمياً من المستوى المُعاد (مرآة P10:278 — بقايا ≤ outlierTau؛
  // قد يختلف عن المجموعة الداخلية للملاءمة في حالات حدّية نادرة).
  const survivors = samples.filter(
    (s) => ringChebyshev(plane, s) <= BACKGROUND_RESTORATION_BOUNDS.outlierTau,
  );
  // (ج) gradient-degenerate — محور متلاشٍ (مسار gradient حصراً؛ يسبق (د) بالأولوية).
  let gradient: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null = null;
  if (plane.kind === 'gradient') {
    gradient = gradientFromPlane(plane, bounds);
    if (gradient === null) {
      return refusal('gradient-degenerate', noPeriodicity);
    }
  }
  // (د) ring-structured — حراسة بنية الناجين (النمطان معاً).
  if (survivorsStructuredGuard(survivors, plane)) {
    return refusal('ring-structured', noPeriodicity);
  }
  // (هـ) ring-periodic — كاشف الدورية على كل عينات الحلقة (12-4).
  const periodicity = detectRingPeriodicity(samples, plane, BACKGROUND_RESTORATION_BOUNDS);
  if (periodicity.periodic) {
    return refusal('ring-periodic', periodicity);
  }
  // (4) التعبئة الكاملة — قناع المنطقة كما هو (لا قناع حبر في P12 — القانون 9).
  const fillMask = cloneMask(zone);
  if (plane.kind === 'flat') {
    const fillColor = medianSampleColor(survivors.length > 0 ? survivors : samples);
    const applied = await runTraditionalOp(image, fillMask, { op: 'solid-fill', color: fillColor });
    return {
      route: 'flat-fill',
      out: applied.image,
      fillColor,
      gradient: null,
      fillMask,
      affectedPx: applied.meta.affectedPx,
      reason: null,
      ring: {
        samples: samples.length,
        survivors: planeSampleCount,
        rejectedFrac: planeRejectedFrac,
        periodic: periodicity,
      },
    };
  }
  const applied = await runTraditionalOp(image, fillMask, {
    op: 'gradient-fill',
    from: gradient!.from,
    to: gradient!.to,
    a: gradient!.a,
    b: gradient!.b,
  });
  return {
    route: 'gradient-fill',
    out: applied.image,
    fillColor: null,
    gradient: gradient!,
    fillMask,
    affectedPx: applied.meta.affectedPx,
    reason: null,
    ring: {
      samples: samples.length,
      survivors: planeSampleCount,
      rejectedFrac: planeRejectedFrac,
      periodic: periodicity,
    },
  };
}

// ---- دورة الحياة الكاملة (مرآة 10-11/10-12 + 11-11/11-12 + التحكيمات 12-x) ----

/**
 * اعتماديات التشغيل — إلزامية للمسار السحابي (registry+usage)؛ المسار التقليدي
 * يعمل بلا اعتماديات أصلاً (صفر شبكة — القانون 1) ويستهلك log فقط إن وجدت.
 * الوراثة من CleaningInpaintDeps هي تنفيذ حرفي لقانون النقاء 1 (مرآة P10/P11)؛
 * log يُعاد تعريفه بالتوقيع المجمد (data?: unknown — أوسع من Record وهو تعيين سليم).
 */
export interface BackgroundRestorationDeps extends CleaningInpaintDeps {
  log?: (msg: string, data?: unknown) => void;
}

/** ناتج دورة الحياة — union الحالة مجمّد (CANDIDATE|FAILED؛ شكل الإلغاء موثق
 *  أعلاه). fillColor/gradient/reason/ring/tiles بيانات تدقيق صادقة (null عند
 *  عدم الانطباق) — المصنوع الناجح يحمل نظيرها في providerMeta. */
export interface BackgroundRestorationOutcome {
  jobId: string;
  status: 'CANDIDATE' | 'FAILED';
  route: BackgroundRestorationRoute;
  artifactId: string | null;
  candidateRelPath: string | null;
  error: string | null;
  affectedPx: number;
  fillColor: Rgb | null;
  gradient: { from: Rgb; to: Rgb; a: PixelPoint; b: PixelPoint } | null;
  reason: string | null;
  ring: {
    samples: number;
    survivors: number;
    rejectedFrac: number;
    periodic: RingPeriodicity;
  } | null;
  tiles: { planned: number; sent: number } | null;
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

/** ثنينة ≥128 شاملة عند حدود المحرك (قانون P07/A1-1 — قناع مستند أو حماية). */
function binarizeInPlace(m: MaskBuffer): void {
  for (let i = 0; i < m.data.length; i++) m.data[i] = m.data[i]! >= 128 ? 255 : 0;
}

/** سطر سجل صاخب: deps.log إن وُجد + console.warn دائماً (تخطي الحماية لا يصمت). */
function loudLog(log: ((msg: string, data?: unknown) => void) | undefined, msg: string, data?: unknown): void {
  log?.(msg, data);
  console.warn(`[background-restoration] ${msg}`, data ?? '');
}

/**
 * تحميل أقنعة الحماية (مرآة P10:662-720 — تُحمَّل هنا قبل القلب بالقانون 8):
 * كل مستند kind='protect' لهذه الصفحة (نسخته النشطة) زائد params.protectDocumentIds
 * (أي مستند — نية المستخدم الصريحة). كل مستند: فك ألفا-فقط ثم ثنينة ≥128؛
 * أبعاد ≠ الصورة ⇒ تخطٍّ بسطر صاخب (لا رمي — الحماية السيئة لا توقف التنظيف).
 * المستند المكرر (استعلام + قائمة) يُحمَّل مرة.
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
 * لقطة الطلب (FR-T5-013 — مرآة P11/11-11): تُبنى من إعادة القراءة المرجعية وقت
 * الإرسال (البادئ يمرر صف المنطقة الملائم لكل نمط — صف المنطقة المطلوبة، أو صف
 * المنطقة المرتبطة بمستند القناع)، وتُكتب عند الإدراج (لا عمود request لاحق في
 * العقد المجمد). حقول المحجوزة تغلب مفاتيح requestMeta المتعارضة (النشر آخراً).
 * المضلع يُقرَّب أعداداً صحيحة (لقطة JSON-تسلسلية حصراً)؛ غياب صف المنطقة ⇒ قيم
 * null صادقة. method المسجلة هي المحلولة (غيابها ⇒ 'traditional' — الافتراضي).
 * bounds بالأعضاء الثمانية عشر حرفياً؛ لا حقول نواتج في اللقطة (نواتج المحرك
 * تسكن providerMeta وقت المصنوع والناتج حصراً).
 */
function buildRequestSnapshot(
  params: BackgroundRestorationParams,
  resolvedMethod: 'traditional' | 'cloud-inpainting',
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
    bounds: { ...BACKGROUND_RESTORATION_BOUNDS },
    engineVersion: BACKGROUND_RESTORATION_ENGINE_VERSION,
    method: resolvedMethod,
  };
  if (params.cloudPrompt != null) snapshot.cloudPrompt = params.cloudPrompt;
  return snapshot;
}

/** فشل مصنَّف بعد إنشاء المهمة: خطأ + حالة FAILED + ناتج صادق — لا رمي أبداً. */
function failJob(
  db: Database.Database,
  jobId: string,
  route: BackgroundRestorationRoute,
  error: string,
  reason: string | null = null,
): BackgroundRestorationOutcome {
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
    ring: null,
    tiles: null,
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
 * مرآة P11:858-863) فالحقل للتحقق من شكل الكيان المشترك حصراً ولا يُخزَّن.
 * الاشتقاق الحتمي الأمين = اسم جذر المشروع، واحتياطاً pageId (معرِّف سليم
 * الشكل حتماً عند هذا الحد — صف الصفحة موجود). لا أثر تشغيلي على القرص.
 */
function deriveProjectId(projectDir: string, pageId: string): string {
  const base = basename(projectDir);
  return ID_SEGMENT_RE.test(base) ? base : pageId;
}

// ---- التبليط السحابي (أول مستهلك إنتاجي لـplanInpaintTiles + DEFAULT_INPAINT_BUDGET) ----

/**
 * قصاصة صورة البلاطة: sharp extract من الأصل المفكوك مُعاد ترميزها PNG (نفس
 * مسار ترميز maskOps/traditionalEngine؛ مستقرة بتّياً داخل التشغيلة — عابر
 * المنصات غير مُدَّعى، صدق الحتمية كعقد المرمّز).
 */
async function extractTilePng(image: RgbaImage, box: BBox): Promise<Uint8Array> {
  const sharp = (await import('sharp')).default;
  const out = await sharp(Buffer.from(image.rgba), {
    raw: { width: image.width, height: image.height, channels: 4 },
  })
    .extract({ left: box.x, top: box.y, width: box.w, height: box.h })
    .png()
    .toBuffer();
  return new Uint8Array(out);
}

/** قصاصة قناع البلاطة من قناع المنطقة (نسخ ثنائية بإحداثيات محلية). */
function extractTileMask(zone: MaskBuffer, box: BBox): MaskBuffer {
  const m = createMask(box.w, box.h);
  for (let y = 0; y < box.h; y++) {
    for (let x = 0; x < box.w; x++) {
      m.data[y * box.w + x] = zone.data[(box.y + y) * zone.width + (box.x + x)]!;
    }
  }
  return m;
}

/** تجميع استخدام البلاطات: الحقول الجمعية (prompt/completion/image tokens وcost)
 *  تُجمع على من بلَّغها؛ remaining_credits مقياسٌ لا يُجمع فيُحذف من المجمع
 *  (تجميعه كذبٌ محاسبي)؛ لا بلَّغ شيئاً ⇒ null. */
function aggregateTileUsage(results: readonly CleaningInpaintResult[]): CleaningUsage | null {
  let anyUsage = false;
  let anyPrompt = false;
  let anyCompletion = false;
  let anyImage = false;
  let anyCost = false;
  let promptTokens = 0;
  let completionTokens = 0;
  let imageTokens = 0;
  let cost = 0;
  for (const r of results) {
    const u = r.usage;
    if (u === null) continue;
    anyUsage = true;
    if (typeof u.prompt_tokens === 'number') {
      anyPrompt = true;
      promptTokens += u.prompt_tokens;
    }
    if (typeof u.completion_tokens === 'number') {
      anyCompletion = true;
      completionTokens += u.completion_tokens;
    }
    if (typeof u.image_tokens === 'number') {
      anyImage = true;
      imageTokens += u.image_tokens;
    }
    if (typeof u.cost === 'number') {
      anyCost = true;
      cost += u.cost;
    }
  }
  if (!anyUsage) return null;
  const agg: CleaningUsage = {};
  if (anyPrompt) agg.prompt_tokens = promptTokens;
  if (anyCompletion) agg.completion_tokens = completionTokens;
  if (anyImage) agg.image_tokens = imageTokens;
  if (anyCost) agg.cost = cost;
  return agg;
}

/**
 * التركيب المرجّح المستقل عن الترتيب (سياسة الدرج): صناديق البلاطات محورية فنقاط
 * كسرها على المحورين تقسّم المدى خلايا ثابتة التغطية؛ لكل بكسل حيث zone=255
 * حصراً (حارس الخارج = 0 — الخارج يبقى من الأصل): out = round(Σw·c / Σw) حيث
 * وزن كل بلاطة w = 1 + مسافة البكسل (بالبكسل) لأقرب حافة صندوقها (خطي — مركز
 * البلاطة يغلب وحوافها تذوب في الدرز). الصيغة متوسط مرجّح فلا تتوقف قيمته على
 * ترتيب الجمع مفهوماً؛ التركيب يُنفَّذ على شبكة الخلايا بترتيب قراءة حتمي
 * (y ثم x) وبفكٍّ مؤجَّل لبلاطات النتائج مع إخلاء ما تجاوز جبهة-y الجارية —
 * ذاكرة مقيَّدة بصفَّي بلاطات لا بكل الخطة. بكسل منطقة لا تغطيه بلاطة (دفاعي —
 * الخطة تغطي مدى الرسم كله) يبقى من الأصل.
 */
async function compositeTiles(
  original: RgbaImage,
  zone: MaskBuffer,
  plan: readonly InpaintTilePlan[],
  tilePngs: readonly Uint8Array[],
): Promise<RgbaImage> {
  const out = cloneRgba(original);
  const xSet = new Set<number>();
  const ySet = new Set<number>();
  for (const t of plan) {
    xSet.add(t.box.x);
    xSet.add(t.box.x + t.box.w);
    ySet.add(t.box.y);
    ySet.add(t.box.y + t.box.h);
  }
  const xs = [...xSet].sort((a, b) => a - b);
  const ys = [...ySet].sort((a, b) => a - b);
  const cache = new Map<number, RgbaImage>();
  const decodeCached = async (ti: number): Promise<RgbaImage> => {
    const hit = cache.get(ti);
    if (hit !== undefined) return hit;
    const decoded = await decodeImagePng(tilePngs[ti]!);
    cache.set(ti, decoded);
    return decoded;
  };
  for (let cy = 0; cy + 1 < ys.length; cy++) {
    const y0 = ys[cy]!;
    const y1 = ys[cy + 1]!;
    // إخلاء ما انتهى: بلاطة قاعها ≤ y0 لن تلزم أي خلية قادمة (الخلايا تصعد في y).
    for (const ti of cache.keys()) {
      if (plan[ti]!.box.y + plan[ti]!.box.h <= y0) cache.delete(ti);
    }
    for (let cx = 0; cx + 1 < xs.length; cx++) {
      const x0 = xs[cx]!;
      const x1 = xs[cx + 1]!;
      const covering: number[] = [];
      for (let ti = 0; ti < plan.length; ti++) {
        const b = plan[ti]!.box;
        if (b.x <= x0 && x1 <= b.x + b.w && b.y <= y0 && y1 <= b.y + b.h) covering.push(ti);
      }
      if (covering.length === 0) continue;
      const images: RgbaImage[] = [];
      for (const ti of covering) images.push(await decodeCached(ti));
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const gi = y * zone.width + x;
          if (zone.data[gi]! === 0) continue; // حارس الخارج — الكتابة حيث zone=255 حصراً
          let sw = 0;
          let sr = 0;
          let sg = 0;
          let sb = 0;
          for (let k = 0; k < covering.length; k++) {
            const b = plan[covering[k]!]!.box;
            const local = images[k]!;
            const w = 1 + Math.min(x - b.x, b.x + b.w - 1 - x, y - b.y, b.y + b.h - 1 - y);
            const p = ((y - b.y) * b.w + (x - b.x)) * 4;
            sr += w * local.rgba[p]!;
            sg += w * local.rgba[p + 1]!;
            sb += w * local.rgba[p + 2]!;
            sw += w;
          }
          if (sw <= 0) continue;
          const o = gi * 4;
          out.rgba[o] = Math.round(sr / sw);
          out.rgba[o + 1] = Math.round(sg / sw);
          out.rgba[o + 2] = Math.round(sb / sw);
        }
      }
    }
  }
  return out;
}

/**
 * runBackgroundRestoration — دورة الحياة الكاملة، الترتيب ملزم حرفياً (مرآة
 * P11:907-1412 بخصوصية P12):
 *
 *  (1) validateBackgroundRestorationParams ⇒ رمي
 *      BACKGROUND_RESTORATION_INVALID:<code>@<field> (لا سجل مهمة لمدخل فاسد)؛
 *      والطريقة السحابية بلا اعتماديات (registry+usage) ⇒ نفس الرمي المصنَّف
 *      BACKGROUND_RESTORATION_INVALID:CLOUD_DEPS_INVALID@deps. الطريقة الغائبة
 *      تُحل 'traditional' (الافتراضي).
 *  (2) صف الصفحة ⇒ PAGE_NOT_FOUND:<pageId> (رمي — قبل إنشاء المهمة).
 *  (3) إعادة القراءة المرجعية لمصدر المنطقة وقت الإرسال (11-11) — صف المنطقة
 *      (نمط الهندسة) أو حالة مستند القناع وصف منطقته المرتبطة (نمط المستند)؛
 *      القراءة نفسها تُغذّي الخطوة (4) مباشرة.
 *  (4) لقطة الطلب من قراءة (3) — قبل الإدراج مباشرة (قيد البنية: request يُكتب
 *      عند الإدراج وحده).
 *  (5) insertCleanupJob بلقطة الطلب (FR-T5-013) ⇒ PENDING.
 *  (6) READY.
 *  (7) البوابات الدلالية (كل فشل ⇒ setCleanupJobError + FAILED + ناتج): إعادة
 *      قراءة المصدر لقفل TOCTOU (REGION_NOT_FOUND / عبر الصفحات /
 *      MASK_DOCUMENT_NOT_FOUND ← القفل وقت التنفيذ MASK_REGION_LOCKED —
 *      overrideLocked الصريح وحده يجيز ← حارس اتساق هندسة الإرسال
 *      REGION_CHANGED_AT_DISPATCH (11-18: samePolygon + bbox حرفياً ضد قراءة
 *      اللقطة) ← قانون الهندسة 12-2: BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT
 *      للمضلع المعدوم/<3 رؤوس في نمط الهندسة) ← المرساة (R-ANCHOR: isAbsolute +
 *      isPathInside + sha256 = pages.hash ⇒ ANCHOR_STALE؛ فك PNG ⇒
 *      INPUT_DECODE_FAILED) ← الأبعاد (R-DIMS: مستند/نقطية ≠ الصورة ⇒
 *      MASK_DIMS_MISMATCH — لا resize أبداً) ← فك نسخة القناع + ثنينة ≥128
 *      (A1-1) ← منطقة فارغة ⇒ MASK_EMPTY.
 *  (8) RUNNING.
 *  (9) العمل: traditional ⇒ حملة الحماية قبل القلب (القانون 8) ثم القلب ثم
 *      needs-cloud ⇒ FAILED BACKGROUND_RESTORATION_NEEDS_CLOUD:<reason> (بلا
 *      مصنوع)؛ وإلا قصّ الحماية (R-PROTECT: طرح النسخ النشطة الثنائية لكل
 *      مستندات protect + protectDocumentIds من قناع التعبئة؛ إفراغٌ ⇒
 *      BACKGROUND_RESTORATION_PROTECTED_FULLY؛ تغيّر القناع ⇒ إعادة تطبيق
 *      التعبئة كاملة على القناع المقصوص) ثم encodeImagePng + storeCleanupArtifact
 *      (role 'clean'، providerMeta: engine/route/إصدار المحرك/tier:'simple' +
 *      fillColor أو gradient + تدقيق الحلقة) ⇒ CANDIDATE.
 *      cloud-inpainting ⇒ ضلع صندوق الرسم ≤1800: بلاطة واحدة (مرآة P10:1072-1184
 *      حرفياً — MaskSpec بقانون فضاء الصورة، أصفار صادقة بperPageUsd:null،
 *      PROVIDER_DIMS_MISMATCH/UNSUPPORTED_OUTPUT_MIME)؛ ضلع >1800: تبليط
 *      planInpaintTiles(1800، تداخل 160) بإرسال متسلسل بترتيب الأغنى ومرساة
 *      بلاطة لكل قصاصة ثم تركيب مرجّح مستقل عن الترتيب ⇒ مصنوع بميتا
 *      route:'cloud-dispatch'، tier:'large'، tiles{planned، sent، overlapPx،
 *      seamPolicy} + ميتا المزود ⇒ CANDIDATE.
 *  (10) الالتقاط: AiError بغير AI_CANCELLED ⇒ FAILED `<code>: <message>`؛
 *      AI_CANCELLED ⇒ المهمة CANCELLED والناتج FAILED بأثر 'AI_CANCELLED: …'
 *      (الشكل الموثق أعلاه)؛ أي رمي غير متوقع بعد إنشاء المهمة ⇒ أفضل جهد
 *      FAILED + ناتج مصنَّف — لا رمي غير معالج بعد إنشاء المهمة إطلاقاً.
 */
export async function runBackgroundRestoration(
  db: Database.Database,
  projectDir: string,
  pageId: string,
  params: BackgroundRestorationParams,
  deps?: BackgroundRestorationDeps,
): Promise<BackgroundRestorationOutcome> {
  const log = (msg: string, data?: unknown): void => {
    deps?.log?.(msg, data);
  };
  // (1) المدقق النقي — قبل أي أثر. الطريقة الغائبة ⇒ 'traditional' (الافتراضي).
  const issue = validateBackgroundRestorationParams(params);
  if (issue !== null) throw new Error(`BACKGROUND_RESTORATION_INVALID:${issue.code}@${issue.field}`);
  const method: 'traditional' | 'cloud-inpainting' = params.method ?? 'traditional';
  if (
    method === 'cloud-inpainting' &&
    (deps === undefined || typeof deps.registry !== 'object' || deps.registry === null || typeof deps.usage !== 'object' || deps.usage === null)
  ) {
    throw new Error('BACKGROUND_RESTORATION_INVALID:CLOUD_DEPS_INVALID@deps');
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
  // (4) لقطة الطلب من القراءة المرجعية — ثم (5) الإنشاء و(6) READY: بعد هذا
  // الحد لا رمي غير معالج أبداً (القانون 10).
  const request = buildRequestSnapshot(
    params,
    method,
    regionId !== null ? dispatchRegionRow : dispatchDocRegionRow,
    regionId !== null ? null : (dispatchDocState?.document.regionId ?? null),
  );
  const job = insertCleanupJob(db, {
    projectId: deriveProjectId(projectDir, pageId),
    pageId,
    scope: regionId !== null ? 'region' : 'page',
    regionIds: regionId !== null ? [regionId] : [],
    intent: 'background-restoration',
    method,
    imageHash: page.hash,
    request,
  });
  const jobId = job.id;
  // اصطلاح المسار قبل تحديده (موثق في الترويسة).
  const preRoute: BackgroundRestorationRoute = method === 'cloud-inpainting' ? 'cloud-dispatch' : 'needs-cloud';
  let determinedRoute: BackgroundRestorationRoute | null = null;
  try {
    setCleanupJobStatus(db, jobId, 'READY');
    // ---- (7) البوابات الدلالية ----
    let geo: BackgroundGeometryInput | null = null;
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
      // حارس اتساق هندسة الإرسال (11-18 — مرآة P11 حرفياً): لقطة الطلب بُنيت من
      // قراءة الخطوة (3) والهندسة المنفَّذة من هذه القراءة — أي طفرة على
      // المضلع/الصندوق بين القراءتين تجعل السجل يشهد هندسة غير التي نفِّذت.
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
      // قانون الهندسة (12-2 بنمط 11-2) — بوابة قابلة للتدقيق بعد الإنشاء:
      // bbox وحده لا يكفي؛ أبداً stampRect/deriveDetectionPolygon.
      if (row.polygon === null || row.polygon.length < 3) {
        return failJob(db, jobId, preRoute, `BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:${regionId}`);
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
      // نمط مستند القناع — المسار الشرعي المعتمد على القناع (12-2/11-8-نمط).
      if (maskDocumentId === null) {
        // مستحيل بعد المدقق النقي (NO_SOURCE) — حارس صدق دفاعي.
        return failJob(db, jobId, preRoute, 'BACKGROUND_RESTORATION_INVALID:NO_SOURCE@regionId');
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
    // مصدر المنطقة → القناع (أبعاد الصورة حرفياً — R-DIMS/R-DECODE).
    let zone: MaskBuffer;
    let usedVersionRowId: string | null = null;
    let usedVersionNumber: number | null = null;
    if (geo !== null) {
      // null مستحيل بعد بوابة 12-2 أعلاه (مضلع ≥3) — الحارس الدفاعي للصدق.
      const built = buildBackgroundZoneMask(geo, page.width, page.height);
      if (built === null) {
        return failJob(db, jobId, preRoute, `BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:${geo.regionId}`);
      }
      zone = built;
    } else {
      // حارسا صدق دفاعيان — لا يُبلغان بعد بوابات المصدر أعلاه؛ لتضييق النوع.
      if (maskDocumentId === null || docStateRun === null) {
        return failJob(db, jobId, preRoute, 'BACKGROUND_RESTORATION_INVALID:NO_SOURCE@regionId');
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
      zone = decoded; // قناع المستخدم معتمد كما هو — لا حارس حدود هنا
      usedVersionRowId = versionRow.id;
      usedVersionNumber = versionRow.version;
    }
    if (countMaskPixels(zone) === 0) {
      return failJob(db, jobId, preRoute, `MASK_EMPTY:${pageId}`);
    }
    // ---- (8) RUNNING ----
    setCleanupJobStatus(db, jobId, 'RUNNING');
    // ---- (9) العمل ----
    if (method === 'traditional') {
      // حملة الحماية الواحدة قبل القلب (القانون 8 — انحراف موثق عن مرآة
      // P10/P11): تغذي استثناء الحلقة (داخل القلب) وقصّ التعبئة (أدناه).
      const protectMasks = await loadProtectMasks(
        db,
        projectDir,
        pageId,
        params.protectDocumentIds ?? [],
        image.width,
        image.height,
        log,
      );
      const core = await runBackgroundRestorationCore({
        image,
        zone,
        protect: protectMasks,
        regionType,
      });
      determinedRoute = core.route;
      if (core.route === 'needs-cloud') {
        return failJob(
          db,
          jobId,
          'needs-cloud',
          `BACKGROUND_RESTORATION_NEEDS_CLOUD:${core.reason ?? 'ring-insufficient'}`,
          core.reason,
        );
      }
      // قصّ الحماية (R-PROTECT — مرآة P10:1006-1037) من الحملة الواحدة؛ ثم
      // إعادة التطبيق إن غيّر القناع.
      let out = core.out;
      let affectedPx = core.affectedPx;
      if (protectMasks.length > 0) {
        const fillMask = core.fillMask!; // مضمون غير معدوم على مساري النجاح
        const clipped = cloneMask(fillMask);
        for (const protect of protectMasks) combineMask(clipped, protect, 'subtract');
        const clippedCount = countMaskPixels(clipped);
        if (clippedCount === 0) {
          return failJob(db, jobId, core.route, 'BACKGROUND_RESTORATION_PROTECTED_FULLY');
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
        backgroundRestorationEngineVersion: BACKGROUND_RESTORATION_ENGINE_VERSION,
        tier: 'simple',
        reason: null,
        ...(core.route === 'flat-fill' ? { fillColor: core.fillColor } : { gradient: core.gradient }),
        ring: core.ring,
      };
      const artifact = storeCleanupArtifact(db, projectDir, {
        jobId,
        pageId,
        regionId: regionId !== null ? regionId : null,
        role: 'clean', // دور المصنوع — إزاحة المقبول الحيّ دلالة P05 الموروثة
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
      log('background-restoration traditional candidate', { jobId, route: core.route, affectedPx });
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
        ring: core.ring,
        tiles: null,
      };
    }
    // المسار السحابي (R-CLOUD) — الحارس المزدوج يضيّق النوع (غير المعدوم مضمون أعلاه).
    if (deps === undefined) {
      return failJob(db, jobId, 'cloud-dispatch', 'BACKGROUND_RESTORATION_INVALID:CLOUD_DEPS_INVALID@deps');
    }
    determinedRoute = 'cloud-dispatch';
    // مدى الرسم المرسوم لقناع المنطقة — غير فارغ بعد بوابة MASK_EMPTY أعلاه.
    const pb = paintedBounds(zone)!;
    // ضلع صندوق الرسم (بالبكسل الحقيقي: maxX−minX+1) يفصل البلاطة الواحدة عن التبليط.
    const extentSide = Math.max(pb.maxX - pb.minX + 1, pb.maxY - pb.minY + 1);
    if (extentSide <= DEFAULT_INPAINT_BUDGET.maxTileSide) {
      // ---- بلاطة واحدة: مرآة P10:1072-1184 حرفياً ----
      let specBbox: BBox;
      let specPolygon: number[][];
      if (geo !== null) {
        const clippedBbox = clipBoxToSource(geo.bbox, page.width, page.height);
        if (clippedBbox === null) {
          return failJob(db, jobId, 'cloud-dispatch', `MASK_EMPTY:${pageId}`);
        }
        specBbox = clippedBbox;
        // المضلع ≥3 مضمون ببوابة الهندسة — لا اشتقاق polygonFromBBox هنا أبداً؛
        // حارس صدق دفاعي (لا يُبلغ بعد بوابة 12-2 ذاتها).
        const geoPolygon = geo.polygon;
        if (geoPolygon === null || geoPolygon.length < 3) {
          return failJob(db, jobId, 'cloud-dispatch', `BACKGROUND_RESTORATION_GEOMETRY_INSUFFICIENT:${geo.regionId}`);
        }
        specPolygon = geoPolygon;
      } else {
        // وصف وصفي لمدى النقطية المرسومة (النقطية نفسها هي الحاكم — مرآة P10/P11).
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
        prompt: params.cloudPrompt ?? DEFAULT_CLOUD_BACKGROUND_RESTORATION_PROMPT,
        intent: 'background-restoration',
        regionType,
        method: 'cloud-inpainting',
        targetWidth: page.width,
        targetHeight: page.height,
        budget: {
          // لا حقول ميزانية في عقد P12 هذا الطور — أصفار صادقة وسقف null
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
      log('background-restoration cloud candidate', { jobId, provider: result.providerId });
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
        ring: null,
        tiles: null,
      };
    }
    // ---- التبلييل (ضلع صندوق الرسم >1800 — أول مستهلك إنتاجي لـplanInpaintTiles) ----
    // صندوق خطة التبليط = المدى المرسوم الحقيقي (بالبكسل: +1 شمولاً) كي تغطي
    // البلاطات كل بكسلات القناع المرسومة؛ planInpaintTiles يرتب الأغنى أولاً.
    const tileBox: BBox = {
      x: pb.minX,
      y: pb.minY,
      w: pb.maxX - pb.minX + 1,
      h: pb.maxY - pb.minY + 1,
    };
    const plan = planInpaintTiles(
      zone,
      tileBox,
      DEFAULT_INPAINT_BUDGET.maxTileSide,
      DEFAULT_INPAINT_BUDGET.tileOverlapPx,
    );
    if (plan.length === 0) {
      // مستحيل بعد بوابة MASK_EMPTY (مدى الرسم غير فارغ) — حارس صدق دفاعي.
      return failJob(db, jobId, 'cloud-dispatch', `MASK_EMPTY:${pageId}`);
    }
    const perTileUsd = DEFAULT_INPAINT_BUDGET.perTileUsd;
    const tilePngs: Uint8Array[] = [];
    const tileResults: CleaningInpaintResult[] = [];
    let spentUsd = 0; // تراكمي بتقدير البلاطات المرسلة سلفاً (perPageUsd=null فلا سقف)
    for (let idx = 0; idx < plan.length; idx++) {
      const tile = plan[idx]!;
      const tileW = tile.box.w;
      const tileH = tile.box.h;
      // صورة البلاطة = قصاصة sharp من الأصل مُعاد ترميزها PNG؛ قناعها = قصاصة zone.
      const tilePng = await extractTilePng(image, tile.box);
      const tileMask = extractTileMask(zone, tile.box);
      const tileMaskPng = await maskToPng(tileMask);
      // مرساة البلاطة: بصمة بايتات القصاصة وأبعادها (قانون فضاء الصورة لكل بلاطة).
      const tileSha = createHash('sha256').update(tilePng).digest('hex');
      const spec: MaskSpec = {
        rasterPng: { data: tileMaskPng, mimeType: 'image/png' },
        polygon: polygonFromBBox({ x: 0, y: 0, w: tileW, h: tileH }),
        bbox: { x: 0, y: 0, w: tileW, h: tileH },
        sourceWidth: tileW,
        sourceHeight: tileH,
        imageHash: tileSha,
        maskVersion: usedVersionNumber ?? 0,
      };
      const spaceIssues = assertImageSpace(spec, {
        pageId,
        lineage: 'original',
        version: 0,
        contentHash: tileSha,
        width: tileW,
        height: tileH,
      });
      if (spaceIssues.length > 0) {
        const first = spaceIssues[0]!;
        return failJob(db, jobId, 'cloud-dispatch', `MASK_SPEC_INVALID:${first.code}@${first.field}`);
      }
      const req: CleaningInpaintRequest = {
        image: { data: tilePng, mimeType: 'image/png' },
        mask: spec,
        prompt: params.cloudPrompt ?? DEFAULT_CLOUD_BACKGROUND_RESTORATION_PROMPT,
        intent: 'background-restoration',
        regionType,
        method: 'cloud-inpainting',
        targetWidth: tileW,
        targetHeight: tileH,
        budget: {
          estimatedCostUsd: perTileUsd,
          spentUsd,
          perPageUsd: null,
          ledgerId: `cj:${jobId}:t${idx}`,
          singleFlightKey: `${jobId}:${pageId}:t${idx}`,
          billableNoRetryOnTimeout: true,
        },
      };
      // إرسال متسلسل بترتيب الأغنى — فشل بلاطة يوقف السلسلة (لا مصنوع جزئي أبداً).
      const result = await runCleaningInpaint(req, { runId: jobId, projectRoot: projectDir }, {
        registry: deps.registry,
        usage: deps.usage,
        ledger: deps.ledger,
        cloudInpaintAllowed: deps.cloudInpaintAllowed,
        timeoutMs: deps.timeoutMs,
        log: deps.log,
      });
      if (result.width !== tileW || result.height !== tileH) {
        return failJob(
          db,
          jobId,
          'cloud-dispatch',
          `PROVIDER_DIMS_MISMATCH:${result.width}x${result.height}vs${tileW}x${tileH}`,
        );
      }
      if (result.mimeType !== 'image/png') {
        return failJob(db, jobId, 'cloud-dispatch', `UNSUPPORTED_OUTPUT_MIME:${result.mimeType}`);
      }
      tilePngs.push(result.image);
      tileResults.push(result);
      spentUsd += perTileUsd;
    }
    // التركيب المرجّح المستقل عن الترتيب — كتابة حيث zone=255 حصراً.
    const composed = await compositeTiles(image, zone, plan, tilePngs);
    const png = await encodeImagePng(composed);
    const lead = tileResults[0]!; // بلاطة الصدارة (الأغنى) — هوية المزود للميتا
    const warnings: string[] = [];
    for (const r of tileResults) warnings.push(...r.warnings);
    const anyCost = tileResults.some((r) => r.usage?.cost != null);
    const totalCost = anyCost ? tileResults.reduce((acc, r) => acc + (r.usage?.cost ?? 0), 0) : null;
    const artifact = storeCleanupArtifact(db, projectDir, {
      jobId,
      pageId,
      regionId: regionId !== null ? regionId : null,
      role: 'clean',
      png,
      width: composed.width,
      height: composed.height,
      inputHash: page.hash,
      maskVersionId: usedVersionRowId,
      providerId: lead.providerId,
      providerMeta: {
        route: 'cloud-dispatch',
        tier: 'large',
        tiles: {
          planned: plan.length,
          sent: tileResults.length,
          overlapPx: DEFAULT_INPAINT_BUDGET.tileOverlapPx,
          seamPolicy: 'linear-weight-order-independent',
        },
        mock: lead.providerId === 'mock' || false, // التحذيرات حرفية لا تُنزع
        warnings,
        model: lead.model,
        modelVersion: lead.modelVersion,
        semanticsApplied: lead.semanticsApplied,
        usage: aggregateTileUsage(tileResults),
        costUsd: totalCost,
      },
      costUsd: totalCost,
    });
    setCleanupJobStatus(db, jobId, 'CANDIDATE');
    log('background-restoration cloud tiled candidate', {
      jobId,
      provider: lead.providerId,
      tiles: tileResults.length,
    });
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
      ring: null,
      tiles: { planned: plan.length, sent: tileResults.length },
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
          ring: null,
          tiles: null,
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
          ring: null,
          tiles: null,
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
        ring: null,
        tiles: null,
      };
    }
  }
}
