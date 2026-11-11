// ═══════════════════════════════════════════════════════════════════════════
// M10 — ADVERSARIAL VERIFIER + FULL BATTERY — STAGE 05 · PHASE 12 · FR-T5-003
// (acceptance-matrix row 12, panel agent 10 of 10 — the attacker, mirroring the
// I10/K10 text-removal/bubble-cleanup batteries onto the background-restoration
// engine 1:1 — صف 12، الوكيل العاشر: المهاجم).
//
// المهمة: محاولة كسر محرك ترميم الخلفية الهابط وعقده وتثبيتاته الذهبية.
// أصناف الهجوم (كلٌّ كتلة describe؛ كل ناتج يُذكر في التقرير):
//   A1 ضباب شمولي 320 تكراراً على runBackgroundRestorationCore (مرآة K10):
//      خلفيات مسطح/متدرج/نقش ناعم/نقش خشن/تشابك فوق هندسات مناطق عشوائية
//      (بذور ثابتة — شريط 1px، لوحة كاملة، 6×6 صغيرة، زوايا) مع حرّاس
//      داخلين (حبر داكن/فاتح/قريب من الخلفية داخل المنطقة) وأقنعة حماية
//      عشوائية. الثوابت في كل تكرار: (أ) لا رمي غير معالج على مدخل سليم،
//      (ب) مسارات الاتحاد فقط، (ج) الرفض يعيد نسخة بتّية غير ممسوسة
//      (بايت-ببايت + مخزن جديد لا الأصل) مع affectedPx=0 وfillMask=null،
//      (د) التعبئة لا تتجاوز حدود المنطقة بتّياً: fillMask ≡ zone (تعبئة
//      كاملة — لا حلقة feather) + تطابق بتّي 4-قنوات خارج المنطقة،
//      (هـ) الأصل لا يُمسّ (صورة/قناع/حماية غير مطفَّرة)، (و) الحتمية
//      (إعادة تشغيل كل تكرار سابع على نسخ عميقة)، (ز) حصرية وسمي
//      solid/gradient. + رميات مصنَّفة مقصودة (MASK_DIMS_MISMATCH بثلاث
//      هيئات + MASK_EMPTY بما فيها لوحة 0×0) — لا resize صامت أبداً.
//   A2 قفل الطور للكاشف الدوري (12-4 — درس P10: "zone origin phase-locked
//      to the grid … no lucky-miss escape"): 90 تكراراً فوق شبكة نقش ناعم
//      (dev=18 < outlierTau ⇒ rf=0 — حارس النسبة أعمى بالبنية) بمنطقة
//      مزاحة إزاحة دورية (أصل مثبت على شبكة الطبقة) تعبر الحلقةُ النقطَ
//      في كل تكرار ⇒ كل تكرار يشتعل periodic عند lag === الطبقة حرفياً،
//      مع إعادة اشتقاق التوأم المستقلة (backgroundZones + fitBackgroundPlane
//      + detectRingPeriodicity) للنفي ثنائي الجهة. والوجه المعاكس: 90
//      تكراراً بإزاحة عشوائية غير مقفولة — احتمال الاختراق (تعبئة مسطحة
//      فوق النقش) مقيس، والإجمالي لا يخفي النقش (>90% إشعال على المدى
//      الكامل — النسبة الحرفية معلنة في التقرير).
//   A3 انحدار عمى-النقش في النطاقين (مرآة K10): النطاق الناعم (طبقة ≤64):
//      رقعات شطرنج (تغطية 50% على كل خط حلقة عند أي إزاحة — لا مهرب
//      هندسي) + نقوش ناعمة مقفولة الطور ⇒ يُرفض دائماً عبر الحرسان أو
//      الكاشف. النطاق الخشن (طبقة >64): قيد lag-cap (periodicMinLag=12 /
//      periodicMaxLag=64) موثق مدبَّل لا يُقرّ — كتل ضيقة (block <
//      periodicMinLag) بطبقة 80..120 (pitch − block > periodicMaxLag): الطبقة
//      غير قابلة للمسح بالحصر التحليلي؛ أي إشعال يبلَّغ بإزاحة ≤64 و<الطبقة
//      (الكاشف يصطاد الخشن — إن اصطاده — عبر بقايا منحدر المستوى عند lag
//      صغيرة، لا عبر طبقته)، والمحرك يمرّ النقش الخشن كتعبئة مسطحة أحياناً —
//      النسبة مقيسة ومعلنة، وبكسل الدهس مثبت بالبايت (نفس أدبيات 11-19:
//      byte-pinned NOT endorsed).
//   A4 حارس الأمانة المرجعي — القانون 10-5 (مسح المصدر مرآة P10/P11):
//      صفر عتبات لوما في المحرك والعقد (code بعد نزع التعليقات + الثوابت
//      العددية 0.299/0.587/0.114 في المصدر الخام) — البقايا تشيبيشيف لكل
//      قناة حصراً (Math.max(dr, dg, db) مثبت في المصدرين). + مسبار سلوكي:
//      نقش مموَّه اللوما (تشيبيشيف 14 > أرضية الرؤية 8 لكن لوما 1.84 <
//      الأرضية) يشعله الكاشف الدوري — محرك لوما كان سيمرره تعبئة مسطحة.
//   A5 الفعل المحظور (10-6/A3-1): لا feather ولا edge-blend في أي مسار —
//      مسح مصدر (code خالٍ منهما؛ featherRadius غائب عن المصدر الخام) +
//      قائمة سماح حرفية op: ∈ {solid-fill, gradient-fill} حصراً (4 مواضع
//      نداء) + صفر أسطح شبكة نصية + تثبيت سلوكي: التعبئة الناجحة بوسمي
//      solid/gradient حصراً وfillMask ≡ zone بتّياً (التعبئة الكاملة — لا
//      حلقة تمويه) والألفا داخل المنطقة 255.
//   A6 حواف الهندسة (مرآة L01 Probe A/B بتصحيح قياسي): منطقة 2×2 بزاوية
//      اللوحة ⇒ الحلقة مقصوصة 16 عينة بالضبط (حد البوابة الشامل — تعمل)،
//      3×3 بالزاوية ⇒ 20 عينة (المهمة قالت 16 — الانحراف معلن: القياس
//      الفعلي 20؛ حد الـ16 بالضبط تملكه 2×2) ⇒ تعمل، 1×1 ⇒ 12 عينة
//      (المهمة قالت 8 — الانحراف معلن: القياس الفعلي 12) < 16 ⇒ رفض
//      ring-insufficient صادقة. ومنطقة تغطي اللوحة كاملة ⇒ الحلقة فارغة
//      (صفر عينات — لا محيط أصلاً) ⇒ ring-insufficient صادقة: هذه ليست
//      تنظيفاً كامل اللوحة بل استقراء بلا عينات — عكس تحسين P11 الكبيرة
//      (تنظيف الفقاعات الكاملة اللوحة بالمعاينة الداخلية)، يُثبَّت كقيد
//      صادق للصف 12. + لوحة 0×0 ⇒ MASK_EMPTY مصنَّفة.
//   A7 سباقا التزامن (مرآة K10 A7): (1) إلغاء منتصف سلسلة التبليط
//      CONCURRENT: تشغيلان متزامنان على منطقة BG-21 الحقيقية (تبليط
//      480×2000 ⇒ بلاطتان) — أحدهما بدفتر يرمي AI_CANCELLED عند إرسال
//      البلاطة الثانية: كلاهما يستقر (الأول FAILED بأثر AI_CANCELLED
//      والمهمة CANCELLED بلا مصنوع جزئي؛ الثاني CANDIDATE كامل التبليط)
//      بلا رفض غير معالج والأصل لم يُمسّ. (2) قفل TOCTOU وقت التنفيذ
//      CONCURRENT: زناد SQLite حقيقي يقفل المنطقة داخل نافذة التوزيع
//      (بين قراءة اللقطة وقراءة التنفيذ — عند INSERT صف المهمة) بينما
//      تشغيلان متزامنان: كلاهما يُرفض MASK_REGION_LOCKED مصنَّفاً واللقطة
//      تشهد locked:false بينما صف القرص locked=1 — البرهان ثنائي الجهة.
//   A8 الخناق: fetch مخنوق برمي صاخب طوال البطارية وبعدّاد نداءات — صفر
//      نداء شبكي فعلي (مرآة ZERO-NETWORK في P10/P11).
//   A9 اتساق ثلاثي المصنوعات: بيان المخطط ≡ الذهبية ≡ الدليل —
//      route/reason متطابقان عبر المصادر الثلاث للـ22 منطقة كلها (قراءة
//      الثلاثة ومقارنة)، مع سلسلة الإصدارات (engineVersion ≡ الذهبية ≡
//      الدليل، corpusManifestVersion ≡ بيان المخطط) وتوزيع المسارات
//      {flat-fill:4, gradient-fill:2, needs-cloud:16}.
//
// RNG — mulberry32 بثوابت المستودع المجمدة [1814248701, 2654435761, 1, 0]
// (مرآة بطاريتي I10/K10 والمولدات الذهبية — لا Math.random في هذا الملف):
//   SEED_MAIN  = 20261221  (A1 الضباب الشمولي)
//   SEED_LOCK  = 20261222  (A2 تيار القفل الطوري)
//   SEED_FREE  = 20261223  (A2 الوجه المعاكس — إزاحات حرة)
//   SEED_FINE  = 20261224  (A3 تيار النطاق الناعم)
//   SEED_COARSE= 20261225  (A3 تيار النطاق الخشن)
// التهمات: A1 = 320 تكرار ضباب (+45 إعادة حتمية كل سابع) + 5 رميات
// مصنَّفة؛ A2 = 90 مقفولاً + 90 حرة؛ A3 = 45 ناعماً + 60 خشناً؛ البقية
// مسبارات فردية. بيانات تركيبية + عطلة المخطط الحقيقية حصراً — بذور
// ثابتة، لا ساعة، لا شبكة.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { BBox, Page, ProjectMeta, RegionType } from '@shared/domain/types';
import {
  runBackgroundRestoration,
  runBackgroundRestorationCore,
} from '@main/services/cleaning/backgroundRestoration';
import type { BackgroundRestorationOutcome } from '@main/services/cleaning/backgroundRestoration';
import { countMaskPixels, createMask, stampRect } from '@main/services/editor/maskOps';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import {
  BACKGROUND_RESTORATION_BOUNDS,
  BACKGROUND_RESTORATION_ENGINE_VERSION,
  detectRingPeriodicity,
  fitBackgroundPlane,
} from '@shared/cleaning/backgroundRestoration';
import type { RgbaImage } from '@shared/cleaning/traditional';
import { getCleanupJob, listCleanupArtifacts } from '@main/services/cleaning/cleanupStore';
import { ImportService } from '@main/services/import/importService';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import { InMemoryCleaningCallLedger } from '@main/services/ai/cleaningInpaint';
import type { CleaningCallLedger, CleaningCallLedgerRow } from '@main/services/ai/cleaningInpaint';
import { AiError } from '@main/services/ai/errors';
import { makeContext, type TestContext } from '../helpers/context';

// ── التوأم القياسي — نسخ حرفي مكتمل بذاته (deviation declared) ──────────────
// tests/helpers/backgroundZones.ts هو التوأم القياسي للقياسات، لكنه يحمل
// أخطاء صرامة قائمة قبل هذا الملف (twinPointInPolygon: تفكيك number[] تحت
// noUncheckedIndexedAccess — backgroundZones.ts:51) لا يستوردها أي اختبار
// آخر فتبقى كامنة؛ استيراده هنا كان سيُسقط بوابة `tsc -p tsconfig.node.json`
// الصفرية. اتبعنا عقيدة التوأم نفسها («نسخ معاد حرفياً، لا استيراد… كل وحدة
// مكتملة بنفسها» — ترويسته): الدوال الأربع المطلوبة للقياسات + TWIN_BOUNDS
// منسوخة حرفياً (بالأسماء والقيم والسلوك) من التوأم؛ الدالة الخامسة القاصرة
// (twinPointInPolygon) غير مستعملة هنا فلم تُنسخ. الانحراف معلن في التقرير.

interface TwinZoneRect { x: number; y: number; w: number; h: number; }

interface TwinRingSample { x: number; y: number; r: number; g: number; b: number; }

/** مرآة الحدود المستعملة في التوائم (القيم الحرفية — عقد P12:73-92). */
const TWIN_BOUNDS = {
  ringOuterPx: 3,
  ringInnerPx: 1,
  outlierTau: 48,
  ringMinSamples: 16,
  flatSpanTau: 4,
  gradientResTau: 4,
  patternGuardRejectFrac: 0.05,
  interiorStdTau: 10,
  interiorResidualTau: 8,
  residualTol: 8,
  periodicMinLag: 12,
  periodicMaxLag: 64,
  periodicThreshold: 0.75,
  periodicVisibilityFloor: 8,
} as const;

/**
 * بكسلات الحلقة الخارجية (dilate(zone,3) ∖ dilate(zone,1)) لمنطقة مستطيلة —
 * شريط بعرض 2px يبدأ بإزاحة 1px عن الحافة مقصوص على حدود الصورة.
 * (نسخ حرفي من twinRingBand — tests/helpers/backgroundZones.ts:71-86)
 */
function twinRingBand(w: number, h: number, rect: TwinZoneRect): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const x0 = rect.x, y0 = rect.y, x1 = rect.x + rect.w, y1 = rect.y + rect.h;
  const inHalo1 = (x: number, y: number) =>
    x >= x0 - TWIN_BOUNDS.ringInnerPx && x < x1 + TWIN_BOUNDS.ringInnerPx
    && y >= y0 - TWIN_BOUNDS.ringInnerPx && y < y1 + TWIN_BOUNDS.ringInnerPx;
  const inHalo3 = (x: number, y: number) =>
    x >= x0 - TWIN_BOUNDS.ringOuterPx && x < x1 + TWIN_BOUNDS.ringOuterPx
    && y >= y0 - TWIN_BOUNDS.ringOuterPx && y < y1 + TWIN_BOUNDS.ringOuterPx;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (inHalo3(x, y) && !inHalo1(x, y)) out.push([x, y]);
    }
  }
  return out;
}

/** عينات الحلقة من بايتات RGBA الخام (نسخ حرفي — backgroundZones.ts:89-101). */
function twinRingSamples(
  rgba: Uint8Array | Buffer,
  w: number,
  h: number,
  rect: TwinZoneRect,
): TwinRingSample[] {
  const out: TwinRingSample[] = [];
  for (const [x, y] of twinRingBand(w, h, rect)) {
    const p = (y * w + x) * 4;
    out.push({ x, y, r: rgba[p]!, g: rgba[p + 1]!, b: rgba[p + 2]! });
  }
  return out;
}

/** وسيط كل قناة على مجموعة عينات (نسخ حرفي — backgroundZones.ts:104-110). */
function twinMedianColor(samples: TwinRingSample[]): [number, number, number] {
  const pick = (ch: 'r' | 'g' | 'b') => {
    const vals = samples.map((s) => s[ch]).sort((a, b) => a - b);
    return vals[Math.floor(vals.length / 2)]!;
  };
  return [pick('r'), pick('g'), pick('b')];
}

/** انحراف تشيبيشيف لعينة عن مرجع لوني (أقصى قناة) — نسخ حرفي:113-118. */
function twinChebyshevDev(
  s: TwinRingSample,
  ref: [number, number, number],
): number {
  return Math.max(Math.abs(s.r - ref[0]), Math.abs(s.g - ref[1]), Math.abs(s.b - ref[2]));
}

// ── documented RNG (mulberry32, repo-frozen constants — no Math.random) ──

const LCG = Object.freeze([1814248701, 2654435761, 1, 0]) as readonly [number, number, number, number];
const SEED_MAIN = 20261221;
const SEED_LOCK = 20261222;
const SEED_FREE = 20261223;
const SEED_FINE = 20261224;
const SEED_COARSE = 20261225;

function mulberry32(seed: number): () => number {
  let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
  return function next(): number {
    a = (a + LCG[0]) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randInt(rand: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rand() * (hi - lo + 1));
}
function pick<T>(rand: () => number, arr: readonly T[]): T {
  return arr[randInt(rand, 0, arr.length - 1)]!;
}

// ── zero-network strangler: armed before the first it, asserted after the last ──

let strangleCalls = 0;
beforeAll(() => {
  vi.stubGlobal('fetch', (..._args: unknown[]) => {
    strangleCalls++;
    throw new Error('M10-NETWORK-STRANGLE: the background-restoration battery must never touch the network');
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

// ── tiny shared helpers (pure Uint8Array math — no sharp, no PNG below A7) ──

type Rgb3 = readonly [number, number, number];

const clampB = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}
function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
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
function setPx(image: RgbaImage, x: number, y: number, color: Rgb3): void {
  const p = (y * image.width + x) * 4;
  image.rgba[p] = color[0];
  image.rgba[p + 1] = color[1];
  image.rgba[p + 2] = color[2];
}
function pxAt(image: RgbaImage, x: number, y: number): [number, number, number, number] {
  const p = (y * image.width + x) * 4;
  return [image.rgba[p]!, image.rgba[p + 1]!, image.rgba[p + 2]!, image.rgba[p + 3]!];
}
function paintRect(image: RgbaImage, x: number, y: number, w: number, h: number, color: Rgb3): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPx(image, xx, yy, color);
  }
}
function rectZone(canvasW: number, canvasH: number, x: number, y: number, w: number, h: number): MaskBuffer {
  const mask = createMask(canvasW, canvasH);
  stampRect(mask, { x, y, w, h }, true);
  return mask;
}
/** كل بكسل خارج المنطقة يجب أن يظل بتّي المطابق (القنوات الأربع) — أول 5 انتهاكات. */
function outsideZoneViolations(input: RgbaImage, out: RgbaImage, zone: MaskBuffer): string[] {
  const dirty: string[] = [];
  for (let i = 0; i < zone.data.length; i++) {
    if (zone.data[i]! !== 0) continue;
    for (let k = 0; k < 4; k++) {
      if (out.rgba[i * 4 + k] !== input.rgba[i * 4 + k]) {
        dirty.push(`px#${i}.ch${k}: ${input.rgba[i * 4 + k]!}->${out.rgba[i * 4 + k]!}`);
        break;
      }
    }
    if (dirty.length >= 5) break;
  }
  return dirty;
}

// ── مصادر المحرك والعقد (مسح ثابت لـ A4/A5) ──

const ENGINE_PATH = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'backgroundRestoration.ts');
const CONTRACT_PATH = join(process.cwd(), 'src', 'shared', 'cleaning', 'backgroundRestoration.ts');
const ENGINE_SRC = readFileSync(ENGINE_PATH, 'utf8');
const CONTRACT_SRC = readFileSync(CONTRACT_PATH, 'utf8');

/** نزع تعليقات TS مع احترام السلاسل النصية (مرآة بطاريتي P10/P11). */
function stripTsComments(src: string): string {
  const out: string[] = [];
  let inBlock = false;
  for (const line of src.split('\n')) {
    let code = '';
    let i = 0;
    let inStr: '"' | "'" | '`' | null = null;
    while (i < line.length) {
      const ch = line[i]!;
      const next = line[i + 1];
      if (inStr !== null) {
        code += ch;
        if (ch === '\\' && next !== undefined) {
          code += next;
          i += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
        i += 1;
        continue;
      }
      if (!inBlock && (ch === '"' || ch === "'" || ch === '`')) {
        inStr = ch;
        code += ch;
        i += 1;
        continue;
      }
      if (!inBlock && ch === '/' && next === '/') break; // rest of the line is a comment
      if (!inBlock && ch === '/' && next === '*') {
        inBlock = true;
        i += 2;
        continue;
      }
      if (inBlock && ch === '*' && next === '/') {
        inBlock = false;
        i += 2;
        continue;
      }
      if (!inBlock) code += ch;
      i += 1;
    }
    out.push(code);
  }
  return out.join('\n');
}

const ENGINE_CODE = stripTsComments(ENGINE_SRC);
const CONTRACT_CODE = stripTsComments(CONTRACT_SRC);

// ── العطلة والذهبية والدليل (A7/A9 — تُقرأ حرفياً من المصادر الثلاثة) ──

const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'background-restoration');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'background-restoration-golden.json');
const EVIDENCE_PATH = join(process.cwd(), 'docs', 'stage-05', 'restoration', 'evidence', 'evidence.json');

interface CorpusRegion {
  regionId: string;
  regionType: RegionType;
  bbox: { x: number; y: number; w: number; h: number };
  polygon: number[][];
  expectRoute: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  expectReason: string | null;
}
interface CorpusCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  regions: CorpusRegion[];
}
interface CorpusManifest {
  version: number;
  caseCount: number;
  regionCount: number;
  routesByRegion: Record<string, number>;
  cases: CorpusCase[];
}
interface GoldenRegion {
  regionId: string;
  route: string;
  reason: string | null;
}
interface Golden {
  engineVersion: number;
  corpusManifestVersion: number;
  caseCount: number;
  regionCount: number;
  cases: Array<{ caseId: string; regions: GoldenRegion[] }>;
}
interface EvidenceRegion {
  caseId: string;
  regionId: string;
  route: string;
  reason: string | null;
}
interface Evidence {
  engineVersion: number;
  cases: EvidenceRegion[];
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;
const EVIDENCE = JSON.parse(readFileSync(EVIDENCE_PATH, 'utf8')) as Evidence;

/** فهرسة الذهبية والدليل بالمعرِّف — مصدر واحد للحقيقة الثلاثية. */
function goldenIndex(): Map<string, GoldenRegion> {
  const idx = new Map<string, GoldenRegion>();
  for (const c of GOLDEN.cases) for (const r of c.regions) idx.set(r.regionId, r);
  return idx;
}
function evidenceIndex(): Map<string, EvidenceRegion> {
  const idx = new Map<string, EvidenceRegion>();
  for (const c of EVIDENCE.cases) idx.set(c.regionId, c);
  return idx;
}

// ═══════════════════════════════════════════════════════════════════════════
// A1 — TOTALITY FUZZ OVER THE CORE (320 seeded iterations)
// ═══════════════════════════════════════════════════════════════════════════

const FUZZ_ITERS = 320;
const ROUTES: ReadonlySet<string> = new Set(['flat-fill', 'gradient-fill', 'needs-cloud']);
const REASONS: ReadonlySet<string> = new Set([
  'ring-insufficient',
  'ring-pattern',
  'ring-structured',
  'ring-periodic',
  'gradient-degenerate',
]);

interface FuzzCase {
  label: string;
  image: RgbaImage;
  zone: MaskBuffer;
  protect: MaskBuffer[];
}

function buildFuzzCase(rand: () => number): FuzzCase {
  const w = randInt(rand, 60, 200);
  const h = randInt(rand, 60, 200);
  const kind = pick(rand, ['flat', 'gradient', 'soft-fine', 'coarse', 'crosshatch'] as const);
  const base: Rgb3 = [randInt(rand, 20, 235), randInt(rand, 20, 235), randInt(rand, 20, 235)];
  const gA: Rgb3 = [randInt(rand, 40, 190), randInt(rand, 40, 190), randInt(rand, 40, 190)];
  const gB: Rgb3 = [(rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9];
  const gG: Rgb3 = [(rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9];
  const finePitch = randInt(rand, TWIN_BOUNDS.periodicMinLag, TWIN_BOUNDS.periodicMaxLag);
  const fineBlock = Math.max(1, Math.round(finePitch / 4));
  const coarsePitch = randInt(rand, 72, 120);
  const coarseBlock = Math.max(4, Math.round(coarsePitch / 3));
  const hatchPitch = randInt(rand, 8, 40);
  const hatchThick = randInt(rand, 2, Math.max(3, Math.floor(hatchPitch / 3)));
  const softDev = 18; // dev=18 < outlierTau=48 — العقد الناعم المركزي (12-4)
  const lineCol: Rgb3 = [
    clampB(base[0] - randInt(rand, 12, 120)),
    clampB(base[1] - randInt(rand, 12, 120)),
    clampB(base[2] - randInt(rand, 12, 120)),
  ];

  // المنطقة أولاً (الهندسات المنحطة مشمولة) — الحبر يوضع داخلها
  const roll = rand();
  let zr: TwinZoneRect;
  if (roll < 0.08) {
    // شريط بكسل واحد (حلقة طويلة رقيقة — مسار إسقاط المحور في leastSquaresPlane)
    const zx = randInt(rand, 4, w - 5);
    const zy = randInt(rand, 4, Math.max(5, h - 30));
    zr = { x: zx, y: zy, w: 1, h: randInt(rand, 24, Math.max(25, h - zy - 4)) };
  } else if (roll < 0.16) {
    zr = { x: 0, y: 0, w, h }; // اللوحة كاملة — الحلقة فارغة بالبنية
  } else if (roll < 0.24) {
    zr = { x: randInt(rand, 4, w - 10), y: randInt(rand, 4, h - 10), w: 6, h: 6 };
  } else if (roll < 0.34) {
    // زاوية اللوحة — قصّ الحلقة عند حدين (مسبارات A6 تتوسع هنا)
    zr = { x: 0, y: 0, w: randInt(rand, 2, Math.min(12, w - 4)), h: randInt(rand, 2, Math.min(12, h - 4)) };
  } else {
    const zw = randInt(rand, 24, w - 8);
    const zh = randInt(rand, 24, h - 8);
    zr = { x: randInt(rand, 4, w - zw - 4), y: randInt(rand, 4, h - zh - 4), w: zw, h: zh };
  }
  const zone = rectZone(w, h, zr.x, zr.y, zr.w, zr.h);

  const image = { width: w, height: h, rgba: new Uint8Array(w * h * 4) };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let c: Rgb3;
      if (kind === 'flat') {
        c = base;
      } else if (kind === 'gradient') {
        c = [
          clampB(gA[0] + gB[0]! * x + gG[0]! * y),
          clampB(gA[1] + gB[1]! * x + gG[1]! * y),
          clampB(gA[2] + gB[2]! * x + gG[2]! * y),
        ];
      } else if (kind === 'soft-fine') {
        const on = x % finePitch < fineBlock && y % finePitch < fineBlock;
        c = on ? [base[0] - softDev, base[1] - softDev, base[2] - softDev] : base;
      } else if (kind === 'coarse') {
        const on = x % coarsePitch < coarseBlock && y % coarsePitch < coarseBlock;
        c = on ? [base[0] - softDev, base[1] - softDev, base[2] - softDev] : base;
      } else {
        const onA = (x + y) % hatchPitch < hatchThick;
        const onB = (((x - y) % hatchPitch) + hatchPitch) % hatchPitch < hatchThick;
        c = onA || onB ? lineCol : base;
      }
      image.rgba[i * 4] = c[0];
      image.rgba[i * 4 + 1] = c[1];
      image.rgba[i * 4 + 2] = c[2];
      image.rgba[i * 4 + 3] = 255;
    }
  }

  // حبر داخل المنطقة حصراً: داكن/فاتح/قريب من الخلفية (هدف الترميم الواقعي)
  const blobs = randInt(rand, 0, 3);
  for (let bi = 0; bi < blobs; bi++) {
    const maxBw = Math.max(1, Math.min(zr.w - 2, 30));
    const maxBh = Math.max(1, Math.min(zr.h - 2, 12));
    const bw = Math.max(1, Math.min(maxBw, zr.w - 2));
    const bh = Math.max(1, Math.min(maxBh, zr.h - 2));
    const bx = randInt(rand, zr.x + 1, zr.x + zr.w - bw - 1);
    const by = randInt(rand, zr.y + 1, zr.y + zr.h - bh - 1);
    const ck = rand();
    let col: Rgb3;
    if (ck < 0.4) {
      col = [clampB(base[0] - 150), clampB(base[1] - 150), clampB(base[2] - 150)];
    } else if (ck < 0.65) {
      col = [clampB(base[0] + 110), clampB(base[1] + 110), clampB(base[2] + 110)];
    } else {
      const delta = randInt(rand, 10, 40);
      col = [clampB(base[0] - delta), clampB(base[1] - delta), clampB(base[2] - delta)];
    }
    paintRect(image, bx, by, bw, bh, col);
  }

  // قناع حماية واحد أحياناً (يستثني عينات الحلقة — القانون 8)
  const protect: MaskBuffer[] = [];
  if (rand() < 0.3) {
    const pw = randInt(rand, 4, Math.max(5, Math.floor(w / 3)));
    const ph = randInt(rand, 4, Math.max(5, Math.floor(h / 3)));
    const px = randInt(rand, 0, w - pw);
    const py = randInt(rand, 0, h - ph);
    protect.push(rectZone(w, h, px, py, pw, ph));
  }
  return { label: `${kind}/zone=${zr.w}x${zr.h}${protect.length > 0 ? '/protect' : ''}`, image, zone, protect };
}

describe('A1 · totality fuzz over runBackgroundRestorationCore (M10 · FR-T5-003)', () => {
  it('fuzz-totality: 320 seeded iterations — no unclassified throw, refusal returns an untouched byte-identical clone, fills never escape the zone, dims gates strict, inputs never mutated, determinism, solid/gradient tag exclusivity', async () => {
    const rand = mulberry32(SEED_MAIN);
    const violations: string[] = [];
    const record = (msg: string): void => {
      if (violations.length < 25) violations.push(msg);
    };
    const routeCounts: Record<string, number> = { 'flat-fill': 0, 'gradient-fill': 0, 'needs-cloud': 0 };
    let reruns = 0;
    let fullCanvasRefusals = 0;

    for (let iter = 1; iter <= FUZZ_ITERS; iter++) {
      const { label, image, zone, protect } = buildFuzzCase(rand);
      const imgSnap = new Uint8Array(image.rgba);
      const zoneSnap = new Uint8Array(zone.data);
      const protectSnaps = protect.map((p) => new Uint8Array(p.data));

      let res: Awaited<ReturnType<typeof runBackgroundRestorationCore>>;
      try {
        res = await runBackgroundRestorationCore({ image, zone, protect, regionType: 'sfx' });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        record(`iter ${iter} [${label}]: VALID input threw: ${msg}`);
        continue;
      }

      // (a)+(b) مسار الاتحاد
      if (!ROUTES.has(res.route)) {
        record(`iter ${iter} [${label}]: route outside the union: ${String(res.route)}`);
        continue;
      }
      routeCounts[res.route]!++;

      // (e) الأصل لا يُمسّ — القلب يعمل على نسخ
      if (!bytesEqual(image.rgba, imgSnap)) record(`iter ${iter} [${label}]: input image buffer was MUTATED`);
      if (!bytesEqual(zone.data, zoneSnap)) record(`iter ${iter} [${label}]: input zone buffer was MUTATED`);
      for (let pi = 0; pi < protect.length; pi++) {
        if (!bytesEqual(protect[pi]!.data, protectSnaps[pi]!)) {
          record(`iter ${iter} [${label}]: protect buffer #${pi} was MUTATED`);
        }
      }
      if (res.out.width !== image.width || res.out.height !== image.height) {
        record(`iter ${iter} [${label}]: out dims ${res.out.width}x${res.out.height} != input`);
        continue;
      }

      if (res.route === 'needs-cloud') {
        // (ج) الرفض الأمين: نسخة بتّية غير ممسوسة + عقد الصفر
        if (!bytesEqual(res.out.rgba, imgSnap)) record(`iter ${iter} [${label}]: refusal output differs from the input`);
        if (res.out.rgba === image.rgba) record(`iter ${iter} [${label}]: refusal out is the INPUT buffer (no clone)`);
        if (res.affectedPx !== 0) record(`iter ${iter} [${label}]: refusal affectedPx ${res.affectedPx} != 0`);
        if (res.fillMask !== null) record(`iter ${iter} [${label}]: refusal fillMask must be null`);
        if (res.fillColor !== null || res.gradient !== null) record(`iter ${iter} [${label}]: refusal descriptors must be null`);
        if (typeof res.reason !== 'string' || !REASONS.has(res.reason)) {
          record(`iter ${iter} [${label}]: refusal reason outside the frozen catalog: ${String(res.reason)}`);
        }
        if (countMaskPixels(zone) === zone.data.length) fullCanvasRefusals++;
      } else {
        // (د) التعبئة لا تتجاوز حدود المنطقة بتّياً — تعبئة كاملة حصراً
        const fillMask = res.fillMask;
        if (fillMask === null) {
          record(`iter ${iter} [${label}]: fill route ${res.route} has a NULL fillMask`);
          continue;
        }
        if (fillMask.width !== zone.width || fillMask.height !== zone.height || !bytesEqual(fillMask.data, zone.data)) {
          record(`iter ${iter} [${label}]: fillMask !== zone (full replacement law — no feather ring)`);
        }
        const dirty = outsideZoneViolations(image, res.out, zone);
        if (dirty.length > 0) record(`iter ${iter} [${label}]: ${dirty.length}+ px changed OUTSIDE the zone (first: ${dirty[0]})`);
        if (res.affectedPx !== countMaskPixels(zone)) {
          record(`iter ${iter} [${label}]: affectedPx ${res.affectedPx} != zone px ${countMaskPixels(zone)}`);
        }
        // (ز) حصرية الوسمين: solid أو gradient لا ثالث لهما
        if (res.route === 'flat-fill' && (res.fillColor === null || res.gradient !== null)) {
          record(`iter ${iter} [${label}]: flat-fill descriptors wrong (solid tag exclusivity)`);
        }
        if (res.route === 'gradient-fill' && (res.gradient === null || res.fillColor !== null)) {
          record(`iter ${iter} [${label}]: gradient-fill descriptors wrong`);
        }
      }

      // (و) الحتمية — كل تكرار سابع: نسخ عميقة وإعادة تشغيل كاملة
      if (iter % 7 === 0) {
        reruns++;
        const image2 = { width: image.width, height: image.height, rgba: new Uint8Array(imgSnap) };
        const zone2 = { width: zone.width, height: zone.height, data: new Uint8Array(zoneSnap) };
        const protect2 = protect.map((p, pi) => ({
          width: p.width,
          height: p.height,
          data: new Uint8Array(protectSnaps[pi]!),
        }));
        const res2 = await runBackgroundRestorationCore({ image: image2, zone: zone2, protect: protect2, regionType: 'sfx' });
        if (res2.route !== res.route) record(`iter ${iter} [${label}]: re-run route ${res2.route} != ${res.route}`);
        if (res2.affectedPx !== res.affectedPx) record(`iter ${iter} [${label}]: re-run affectedPx drifted`);
        if (sha256Hex(res2.out.rgba) !== sha256Hex(res.out.rgba)) record(`iter ${iter} [${label}]: re-run out sha256 drifted`);
        if (res2.reason !== res.reason) record(`iter ${iter} [${label}]: re-run reason drifted`);
        if (res2.fillMask !== null && res.fillMask !== null) {
          if (sha256Hex(res2.fillMask.data) !== sha256Hex(res.fillMask.data)) {
            record(`iter ${iter} [${label}]: re-run fillMask sha256 drifted`);
          }
        } else if (res2.fillMask !== res.fillMask) {
          record(`iter ${iter} [${label}]: re-run fillMask nullness differs`);
        }
      }
    }

    expect(violations, `totality fuzz violations (first: ${violations[0] ?? 'none'})`).toEqual([]);
    // صدق التغطية: التيار مارس المسارات الثلاثة ورفض اللوحة الكاملة (الحلقة الفارغة)
    expect(routeCounts['flat-fill']).toBeGreaterThan(0);
    expect(routeCounts['gradient-fill']).toBeGreaterThan(0);
    expect(routeCounts['needs-cloud']).toBeGreaterThan(0);
    expect(fullCanvasRefusals).toBeGreaterThan(0);
    expect(reruns).toBe(45);
    console.log(
      `[M10-A1] ${FUZZ_ITERS} iterations (+${reruns} re-runs): flat=${routeCounts['flat-fill']} gradient=${routeCounts['gradient-fill']} needs-cloud=${routeCounts['needs-cloud']} (full-canvas refusals: ${fullCanvasRefusals})`,
    );
  }, 120000);

  it('classified-throws-only: deliberate dims/bytes/empty attacks throw exactly the classified core codes — never a silent resize', async () => {
    const image = solidImage(8, 6, [10, 10, 10]);
    // أبعاد القناع ≠ الصورة — هيئتا العرض والارتفاع، لا resize صامت
    await expect(
      runBackgroundRestorationCore({ image, zone: rectZone(7, 6, 0, 0, 7, 6), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:7x6vs8x6$/);
    await expect(
      runBackgroundRestorationCore({ image, zone: rectZone(8, 5, 0, 0, 8, 5), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:8x5vs8x6$/);
    // قانون بايتات المخازن الثلاثة
    const shortZone: MaskBuffer = { width: 8, height: 6, data: new Uint8Array(47) };
    await expect(
      runBackgroundRestorationCore({ image, zone: shortZone, protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:zone\.data=47,expected=48$/);
    const badImage: RgbaImage = { width: 8, height: 6, rgba: new Uint8Array(100) };
    await expect(
      runBackgroundRestorationCore({ image: badImage, zone: rectZone(8, 6, 0, 0, 8, 6), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_DIMS_MISMATCH:image\.rgba=100,expected=192$/);
    // منطقة فارغة بأبعاد سليمة + لوحة 0×0 (قوانين الأبعاد فارغة الاستيفاء)
    await expect(
      runBackgroundRestorationCore({ image, zone: createMask(8, 6), protect: [], regionType: 'dialogue' }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
    await expect(
      runBackgroundRestorationCore({
        image: { width: 0, height: 0, rgba: new Uint8Array(0) },
        zone: { width: 0, height: 0, data: new Uint8Array(0) },
        protect: [],
        regionType: 'dialogue',
      }),
    ).rejects.toThrow(/^MASK_EMPTY:zone$/);
  }, 60000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A2 — PHASE-LOCK FOR THE PERIODIC DETECTOR (12-4 — the P10 lesson)
// ═══════════════════════════════════════════════════════════════════════════

const LOCK_CANVAS_W = 620;
const LOCK_CANVAS_H = 480;

interface PatternCase {
  image: RgbaImage;
  zone: MaskBuffer;
  rect: TwinZoneRect;
  pitch: number;
  block: number;
  base: number;
  /** مراكز نقط صلبة داخل المنطقة بهامش ≥2px (لمسبار الدهس الخشن). */
  probes: Array<{ x: number; y: number }>;
}

/**
 * بنّاءة التيار المقفول: شبكة نقط ناعمة (dev=18) بطبقة P عبر اللوحة كاملة،
 * وأصل المنطقة مثبت على شبكة الطبقة (x0 = 3+P·n وy0 = 3+P·m) فيكون صفا
 * الحلقة العلويان والعمودان الأيسران صفوف/أعمدة نقط بالبناء — الحلقة تعبر
 * النقط في كل تكرار: لا نجاة بالحظ (no lucky-miss escape).
 */
function buildLockedCase(rand: () => number): PatternCase {
  const pitch = randInt(rand, TWIN_BOUNDS.periodicMinLag, TWIN_BOUNDS.periodicMaxLag); // 12..64
  const block = 1; // بكسل واحد — أول إشعال عند lag === الطبقة حرفياً
  const base = randInt(rand, 205, 245);
  const dot = base - 18; // dev=18: تحت outlierTau ⇒ rf=0 — حارس النسبة أعمى
  const W = LOCK_CANVAS_W;
  const H = LOCK_CANVAS_H;
  const nx = randInt(rand, 1, 2);
  const ny = randInt(rand, 1, 2);
  const x0 = 3 + pitch * nx; // (x0-3) ≡ 0 mod P — عمود نقط
  const y0 = 3 + pitch * ny; // (y0-3) ≡ 0 mod P — صف نقط
  const w = randInt(rand, 380, 430);
  const h = randInt(rand, 240, 290);
  const image = solidImage(W, H, [base, base, base]);
  for (let y = 0; y < H; y++) {
    if (y % pitch !== 0) continue;
    for (let x = 0; x < W; x++) {
      if (x % pitch === 0) setPx(image, x, y, [dot, dot, dot]);
    }
  }
  // ندبة داخل المنطقة حصراً — هدف الترميم (لا تمس الحلقة)
  paintRect(image, x0 + Math.floor(w / 2) - 20, y0 + Math.floor(h / 2) - 6, 40, 12, [40, 40, 40]);
  const rect: TwinZoneRect = { x: x0, y: y0, w, h };
  return { image, zone: rectZone(W, H, x0, y0, w, h), rect, pitch, block, base, probes: [] };
}

/** بنّاءة الوجه المعاكس: نفس النقش الناعم لكن أكثف (block ≈ P/2 — تغطية 50%) وإزاحة حرة عشوائية. */
function buildFreeCase(rand: () => number): PatternCase {
  const pitch = randInt(rand, TWIN_BOUNDS.periodicMinLag, TWIN_BOUNDS.periodicMaxLag);
  const block = Math.max(4, Math.round(pitch / 2));
  const base = randInt(rand, 205, 245);
  const dot = base - 18;
  const W = LOCK_CANVAS_W;
  const H = LOCK_CANVAS_H;
  const w = randInt(rand, 380, 430);
  const h = randInt(rand, 240, 290);
  const x0 = randInt(rand, 4, W - w - 4); // إزاحة حرة — لا قفل
  const y0 = randInt(rand, 4, H - h - 4);
  const image = solidImage(W, H, [base, base, base]);
  for (let y = 0; y < H; y++) {
    if (y % pitch >= block) continue;
    for (let x = 0; x < W; x++) {
      if (x % pitch < block) setPx(image, x, y, [dot, dot, dot]);
    }
  }
  paintRect(image, x0 + Math.floor(w / 2) - 20, y0 + Math.floor(h / 2) - 6, 40, 12, [40, 40, 40]);
  const rect: TwinZoneRect = { x: x0, y: y0, w, h };
  return { image, zone: rectZone(W, H, x0, y0, w, h), rect, pitch, block, base, probes: [] };
}

describe('A2 · phase-lock for the periodic detector — ruling 12-4, the P10 lesson (M10)', () => {
  it('phase-locked: 90 iterations with the zone origin locked to the grid (ring crosses dots EVERY time) => periodic fires at lag === the pitch EVERY time, twin-rederived — no lucky-miss escape', async () => {
    const rand = mulberry32(SEED_LOCK);
    const offenders: string[] = [];
    let fired = 0;
    const lagHistogram = new Map<number, number>();
    for (let i = 0; i < 90; i++) {
      const { image, zone, rect, pitch } = buildLockedCase(rand);
      const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'sfx' });
      if (res.route !== 'needs-cloud') {
        offenders.push(`iter ${i} (P=${pitch}): route ${res.route} over a phase-locked soft grid — FABRICATION`);
        continue;
      }
      if (res.reason !== 'ring-periodic') {
        offenders.push(`iter ${i} (P=${pitch}): reason ${String(res.reason)} != ring-periodic`);
        continue;
      }
      if (res.affectedPx !== 0 || res.fillMask !== null) offenders.push(`iter ${i} (P=${pitch}): refusal not the zero shape`);
      if (!bytesEqual(res.out.rgba, image.rgba)) offenders.push(`iter ${i} (P=${pitch}): refusal output differs from the input`);
      if (res.ring.rejectedFrac !== 0) {
        offenders.push(`iter ${i} (P=${pitch}): rejectedFrac ${res.ring.rejectedFrac} != 0 (dev=18 is sub-outlierTau — the ratio guard must be blind)`);
      }
      // الإشعال عند lag === الطبقة حرفياً (block=1 ⇒ لا إشعال مبكر عند P±1)
      if (!res.ring.periodic.periodic || res.ring.periodic.lag !== pitch) {
        offenders.push(
          `iter ${i} (P=${pitch}): periodic ${JSON.stringify(res.ring.periodic)} != {periodic:true, lag:${pitch}}`,
        );
        continue;
      }
      if (res.ring.periodic.strength <= BACKGROUND_RESTORATION_BOUNDS.periodicThreshold) {
        offenders.push(`iter ${i} (P=${pitch}): AC strength ${res.ring.periodic.strength} <= threshold`);
      }
      // التوأم: قياس الحلقة وإعادة اشتقاق القرار من خارج المحرك
      const band = twinRingBand(LOCK_CANVAS_W, LOCK_CANVAS_H, rect);
      if (band.length !== res.ring.samples) {
        offenders.push(`iter ${i} (P=${pitch}): twin ring ${band.length} != engine ring ${res.ring.samples}`);
      }
      if (res.ring.samples < BACKGROUND_RESTORATION_BOUNDS.ringMinSamples) {
        offenders.push(`iter ${i} (P=${pitch}): ring samples ${res.ring.samples} < 16`);
      }
      const twinSamples = twinRingSamples(image.rgba, LOCK_CANVAS_W, LOCK_CANVAS_H, rect);
      const twinPlane = fitBackgroundPlane(twinSamples);
      const twinPer = detectRingPeriodicity(twinSamples, twinPlane, BACKGROUND_RESTORATION_BOUNDS);
      if (!twinPer.periodic || twinPer.lag !== pitch) {
        offenders.push(
          `iter ${i} (P=${pitch}): twin rederivation ${JSON.stringify(twinPer)} disagrees — lucky miss NOT excluded`,
        );
      }
      fired++;
      lagHistogram.set(pitch, (lagHistogram.get(pitch) ?? 0) + 1);
    }
    expect(offenders, `phase-lock violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    expect(fired).toBe(90);
    expect(lagHistogram.size).toBeGreaterThanOrEqual(20); // المدى الكامل للطبقات مغطى
    console.log(`[M10-A2/locked] 90/90 fired periodic at lag === pitch (pitches covered: ${lagHistogram.size})`);
  }, 120000);

  it('flip-side-unlocked: 90 randomly-offset iterations — breach probability measured, the aggregate does NOT hide the pattern (>90% ignition across the full range; literal ratios declared)', async () => {
    const rand = mulberry32(SEED_FREE);
    const offenders: string[] = [];
    let periodicIgnition = 0;
    let guardIgnition = 0;
    let breach = 0;
    const guardReasons = new Map<string, number>();
    for (let i = 0; i < 90; i++) {
      const { image, zone, rect, pitch } = buildFreeCase(rand);
      const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'sfx' });
      if (res.route === 'needs-cloud') {
        if (res.reason === 'ring-periodic') periodicIgnition++;
        else {
          guardIgnition++;
          guardReasons.set(res.reason ?? '<null>', (guardReasons.get(res.reason ?? '<null>') ?? 0) + 1);
        }
        if (!bytesEqual(res.out.rgba, image.rgba) || res.affectedPx !== 0 || res.fillMask !== null) {
          offenders.push(`iter ${i} (P=${pitch}): refusal not the honest zero shape`);
        }
        continue;
      }
      // اختراق: تعبئة فوق نقش — القيد المقيس (لا يُقرّ): يجب أن يكون تعبئة
      // كاملة أمينة داخل المنطقة حصراً والتوأم يشهد أن الحلقة كانت نظيفة فعلاً
      breach++;
      if (res.route === 'flat-fill' && (res.fillColor === null || res.gradient !== null)) {
        offenders.push(`iter ${i} (P=${pitch}): breach flat-fill descriptors wrong`);
      }
      if (res.route === 'gradient-fill' && (res.gradient === null || res.fillColor !== null)) {
        offenders.push(`iter ${i} (P=${pitch}): breach gradient-fill descriptors wrong`);
      }
      if (res.fillMask === null || !bytesEqual(res.fillMask.data, zone.data)) {
        offenders.push(`iter ${i} (P=${pitch}): breach fillMask !== zone`);
      }
      const dirty = outsideZoneViolations(image, res.out, zone);
      if (dirty.length > 0) offenders.push(`iter ${i} (P=${pitch}): breach changed px OUTSIDE the zone`);
      const twinSamples = twinRingSamples(image.rgba, LOCK_CANVAS_W, LOCK_CANVAS_H, rect);
      const twinPlane = fitBackgroundPlane(twinSamples);
      const twinPer = detectRingPeriodicity(twinSamples, twinPlane, BACKGROUND_RESTORATION_BOUNDS);
      if (twinPer.periodic) {
        offenders.push(`iter ${i} (P=${pitch}): breach but the twin sees periodicity — dishonest fill`);
      }
    }
    expect(offenders, `flip-side violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    const ignition = periodicIgnition + guardIgnition;
    // الإجمالي لا يخفي النقش: >90% إشعال على المدى الكامل
    expect(ignition / 90, `ignition ${ignition}/90 must exceed 90%`).toBeGreaterThan(0.9);
    console.log(
      `[M10-A2/free] ignition ${ignition}/90 (${((ignition / 90) * 100).toFixed(1)}%) = periodic ${periodicIgnition} + guards ${guardIgnition} ${JSON.stringify(Object.fromEntries(guardReasons))}; breaches (flat-fill over the soft pattern — measured limitation, NOT endorsed): ${breach}/90 (${((breach / 90) * 100).toFixed(1)}%)`,
    );
  }, 120000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A3 — PATTERN-BLINDNESS GRADIENT ACROSS THE TWO RANGES (K10 mirror)
// ═══════════════════════════════════════════════════════════════════════════

/** رقعة شطرنج خلية c (طبقة المحور 2c): كل خط حلقة يرى تغطية 50% عند أي إزاحة. */
function buildCheckerCase(rand: () => number): PatternCase {
  const cell = randInt(rand, 6, 32); // طبقة المحور 12..64 — داخل نطاق الكاشف
  const axisPitch = 2 * cell;
  const base = randInt(rand, 180, 240);
  const dev = randInt(rand, 12, 90);
  const other = base - dev; // ≥ 90 — بلا قصّ ⇒ انحراف مضبوط
  const W = 360;
  const H = 300;
  const w = randInt(rand, 180, 260);
  const h = randInt(rand, 140, 220);
  const x0 = randInt(rand, 4, W - w - 4);
  const y0 = randInt(rand, 4, H - h - 4);
  const image = solidImage(W, H, [0, 0, 0]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0 ? base : other;
      setPx(image, x, y, [v, v, v]);
    }
  }
  const rect: TwinZoneRect = { x: x0, y: y0, w, h };
  return { image, zone: rectZone(W, H, x0, y0, w, h), rect, pitch: axisPitch, block: cell, base, probes: [] };
}

/** نقش ناعم مقفول الطور داخل النطاق (12..64) بانحراف تحت outlierTau — الكاشف يصطاده. */
function buildFineLockedCase(rand: () => number): PatternCase {
  const pitch = randInt(rand, TWIN_BOUNDS.periodicMinLag, TWIN_BOUNDS.periodicMaxLag);
  const base = randInt(rand, 205, 245);
  const dev = randInt(rand, 10, 40); // < outlierTau 48 ⇒ rf=0؛ > أرضية الرؤية 8
  const dot = base - dev;
  const W = 520;
  const H = 400;
  const x0 = 3 + pitch * randInt(rand, 1, 2);
  const y0 = 3 + pitch * randInt(rand, 1, 2);
  const w = randInt(rand, 320, 380);
  const h = randInt(rand, 200, 260);
  const image = solidImage(W, H, [base, base, base]);
  for (let y = 0; y < H; y++) {
    if (y % pitch !== 0) continue;
    for (let x = 0; x < W; x++) if (x % pitch === 0) setPx(image, x, y, [dot, dot, dot]);
  }
  const rect: TwinZoneRect = { x: x0, y: y0, w, h };
  return { image, zone: rectZone(W, H, x0, y0, w, h), rect, pitch, block: 1, base, probes: [] };
}

/**
 * نقش خشن بطبقة >64 — قيد lag-cap (12-13): كتل ضيقة (block < periodicMinLag
 * فلا إزاحة داخل-الكتلة قابلة للمسح) بطبقة 80..120 (pitch − block >
 * periodicMaxLag فلا إزاحة عابرة-للكتل تبلغ النطاق) — الطبقة نفسها غير
 * قابلة للمسح بنيوياً: أعمى الحصر التحليلي لا مجرد ملاحظة.
 */
function buildCoarseCase(rand: () => number): PatternCase {
  const pitch = randInt(rand, 80, 120); // > periodicMaxLag 64
  const block = randInt(rand, 4, 8); // < periodicMinLag 12 — ضيقة بنيوياً
  const base = randInt(rand, 205, 245);
  const dot = base - 18;
  const W = LOCK_CANVAS_W;
  const H = LOCK_CANVAS_H;
  const w = randInt(rand, 380, 430);
  const h = randInt(rand, 240, 290);
  const x0 = randInt(rand, 4, W - w - 4);
  const y0 = randInt(rand, 4, H - h - 4);
  const image = solidImage(W, H, [base, base, base]);
  const probes: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (x % pitch < block && y % pitch < block) {
        setPx(image, x, y, [dot, dot, dot]);
        // مراكز نقط داخل المنطقة بهامش ≥2px (لمسبار الدهس)
        if (
          probes.length < 8 && x >= x0 + 2 && x < x0 + w - 2 && y >= y0 + 2 && y < y0 + h - 2
          && x % pitch >= 1 && y % pitch >= 1
        ) {
          probes.push({ x, y });
        }
      }
    }
  }
  const rect: TwinZoneRect = { x: x0, y: y0, w, h };
  return { image, zone: rectZone(W, H, x0, y0, w, h), rect, pitch, block, base, probes };
}

describe('A3 · pattern-blindness gradient across the two ranges (M10 · K10 mirror)', () => {
  it('fine-range-always-refused: 45 iterations (30 checkerboards with 50% duty at ANY offset + 15 phase-locked fine grids, pitch 12..64) => needs-cloud EVERY time via the guards or the detector', async () => {
    const rand = mulberry32(SEED_FINE);
    const offenders: string[] = [];
    const reasonCounts = new Map<string, number>();
    for (let i = 0; i < 45; i++) {
      const c = i < 30 ? buildCheckerCase(rand) : buildFineLockedCase(rand);
      const res = await runBackgroundRestorationCore({ image: c.image, zone: c.zone, protect: [], regionType: 'sfx' });
      if (res.route !== 'needs-cloud') {
        offenders.push(`iter ${i} (P=${c.pitch}): route ${res.route} over a fine pattern — FABRICATION`);
        continue;
      }
      if (!REASONS.has(res.reason ?? '')) offenders.push(`iter ${i} (P=${c.pitch}): reason ${String(res.reason)} outside the catalog`);
      if (!bytesEqual(res.out.rgba, c.image.rgba) || res.affectedPx !== 0 || res.fillMask !== null) {
        offenders.push(`iter ${i} (P=${c.pitch}): refusal not the honest zero shape`);
      }
      // التوأم: عدد عينات الحلقة مطابق
      const band = twinRingBand(c.image.width, c.image.height, c.rect);
      if (band.length !== res.ring.samples) {
        offenders.push(`iter ${i} (P=${c.pitch}): twin ring ${band.length} != engine ${res.ring.samples}`);
      }
      reasonCounts.set(res.reason ?? '<null>', (reasonCounts.get(res.reason ?? '<null>') ?? 0) + 1);
    }
    expect(offenders, `fine-range violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    expect(reasonCounts.get('ring-structured') ?? 0).toBeGreaterThan(0); // الرقعة عبر الحراسة
    expect(reasonCounts.get('ring-periodic') ?? 0).toBeGreaterThan(0); // المقفول عبر الكاشف
    console.log(
      `[M10-A3/fine] 45/45 refused: ${JSON.stringify(Object.fromEntries(reasonCounts))}`,
    );
  }, 120000);

  it('coarse-range-lag-cap: 60 iterations at pitch 80..120 with analytically-unscannable narrow blocks — the pitch is NEVER reportable (every firing lags ≤64 and <pitch: the cap bites, twin-rederived), the engine passes the coarse pattern as a flat fill SOMETIMES (measured ratio declared) — the documented lag-cap limitation, byte-pinned, NOT endorsed', async () => {
    const rand = mulberry32(SEED_COARSE);
    const offenders: string[] = [];
    let fills = 0;
    let refusals = 0;
    const refusalReasons = new Map<string, number>();
    let pinned: { c: PatternCase; res: Awaited<ReturnType<typeof runBackgroundRestorationCore>> } | null = null;
    for (let i = 0; i < 60; i++) {
      const c = buildCoarseCase(rand);
      const res = await runBackgroundRestorationCore({ image: c.image, zone: c.zone, protect: [], regionType: 'sfx' });
      // العمى البنيوي للطبقة — بالحصر التحليلي: block < periodicMinLag فلا
      // إزاحة داخل-كتلة ≥ 12؛ pitch − block > periodicMaxLag فلا إزاحة عابرة
      // ≤ 64. الطبقة نفسها (تردد النقش الوحيد) غير قابلة للمسح أبداً.
      if (c.block >= BACKGROUND_RESTORATION_BOUNDS.periodicMinLag) {
        offenders.push(`iter ${i}: construction error — block ${c.block} not narrow`);
      }
      if (c.pitch - c.block <= BACKGROUND_RESTORATION_BOUNDS.periodicMaxLag) {
        offenders.push(`iter ${i}: construction error — pitch ${c.pitch} scannable cross-run`);
      }
      // التوأم من الخارج: أي إشعال لا يمكنه رصد الطبقة — الإزاحة المبلغ بها
      // ≤ periodicMaxLag دائماً و< الطبقة (الكاشف يصطاد النقش الخشن — إن
      // اصطاده — عبر بقايا منحدر المستوى عند lag صغيرة، لا عبر طبقته).
      const twinSamples = twinRingSamples(c.image.rgba, c.image.width, c.image.height, c.rect);
      const twinPlane = fitBackgroundPlane(twinSamples);
      const twinPer = detectRingPeriodicity(twinSamples, twinPlane, BACKGROUND_RESTORATION_BOUNDS);
      if (twinPer.periodic && twinPer.lag !== null) {
        if (twinPer.lag > BACKGROUND_RESTORATION_BOUNDS.periodicMaxLag) {
          offenders.push(`iter ${i} (P=${c.pitch}): twin reported lag ${twinPer.lag} > cap — cap not enforced`);
        }
        if (twinPer.lag >= c.pitch) {
          offenders.push(`iter ${i} (P=${c.pitch}): twin reported the PITCH itself — cap did not bite`);
        }
      }
      if (res.route === 'needs-cloud') {
        refusals++;
        refusalReasons.set(res.reason ?? '<null>', (refusalReasons.get(res.reason ?? '<null>') ?? 0) + 1);
        if (!bytesEqual(res.out.rgba, c.image.rgba) || res.affectedPx !== 0 || res.fillMask !== null) {
          offenders.push(`iter ${i} (P=${c.pitch}): refusal not the honest zero shape`);
        }
        // نفس القيد على إشعال المحرك نفسه: لا إبلاغ بطبقة >64 إطلاقاً
        if (res.reason === 'ring-periodic' && res.ring.periodic.lag !== null) {
          if (res.ring.periodic.lag > BACKGROUND_RESTORATION_BOUNDS.periodicMaxLag
            || res.ring.periodic.lag >= c.pitch) {
            offenders.push(`iter ${i} (P=${c.pitch}): engine periodic lag ${res.ring.periodic.lag} escapes the cap`);
          }
        }
        continue;
      }
      // مرور — القيد الموثق لا المقرّ: تعبئة كاملة أمينة + مراكز النقط داخل
      // المنطقة مدهوسة بلون التعبئة (النقش الخشن لا يستطيع الكاشف رؤية طبقته).
      fills++;
      if (res.route !== 'flat-fill') offenders.push(`iter ${i} (P=${c.pitch}): unexpected fill route ${res.route}`);
      if (res.fillMask === null || !bytesEqual(res.fillMask.data, c.zone.data)) {
        offenders.push(`iter ${i} (P=${c.pitch}): fillMask !== zone on the coarse pass`);
      }
      const dirty = outsideZoneViolations(c.image, res.out, c.zone);
      if (dirty.length > 0) offenders.push(`iter ${i} (P=${c.pitch}): coarse pass changed px OUTSIDE the zone`);
      if (pinned === null && c.probes.length > 0) pinned = { c, res };
    }
    expect(offenders, `coarse-range violations (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    // «أحياناً» — الخليط الصادق: يمر أحياناً ويُرفض أحياناً (النسبة معلنة أدناه)
    expect(fills).toBeGreaterThan(0);
    expect(refusals).toBeGreaterThan(0);
    expect(fills + refusals).toBe(60);
    // التثبيت المدبَّل بالبايت لأول مرور: نقعة خشنة داخل المنطقة صارت لون
    // التعبئة بالضبط، ولون التعبئة هو وسيط عينات حلقة التوأم — الدهس مقيساً
    // لا مُقرّاً (نفس أدبيات 11-19: byte-pinned NOT endorsed).
    expect(pinned).not.toBeNull();
    const { c, res } = pinned!;
    expect(c.probes.length).toBeGreaterThan(0);
    const probe = c.probes[0]!;
    const before = pxAt(c.image, probe.x, probe.y);
    expect(before).toEqual([c.base - 18, c.base - 18, c.base - 18, 255]); // sanity: المسبار نقعة فعلية
    const after = pxAt(res.out, probe.x, probe.y);
    const fill = res.fillColor!;
    expect(after).toEqual([fill.r, fill.g, fill.b, 255]); // الدهس: النقعة الخشنة مُسطَّحت
    const twinSamples = twinRingSamples(c.image.rgba, c.image.width, c.image.height, c.rect);
    const med = twinMedianColor(twinSamples);
    expect([fill.r, fill.g, fill.b]).toEqual(med); // الوسيط المرجعي بالتوأم
    console.log(
      `[M10-A3/coarse] lag-cap ${BACKGROUND_RESTORATION_BOUNDS.periodicMinLag}..${BACKGROUND_RESTORATION_BOUNDS.periodicMaxLag}: flat-fill passes ${fills}/60 (${((fills / 60) * 100).toFixed(1)}%) — the measured limitation, NOT endorsed; refusals ${refusals}/60 ${JSON.stringify(Object.fromEntries(refusalReasons))}`,
    );
  }, 120000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A4 — FIDELITY-GUARD SOURCE SCAN (law 10-5: zero luma thresholds)
// ═══════════════════════════════════════════════════════════════════════════

describe('A4 · fidelity-guard source scan — law 10-5: Chebyshev per-channel exclusively, zero luma thresholds (M10)', () => {
  it('zero-luma-static-scan: no luma/luminance/rec601 constants or identifiers in engine OR contract code (comments stripped), and the numeric luma constants are absent from the RAW sources — residuals are Chebyshev per-channel (Math.max(dr, dg, db)) in both', () => {
    for (const [name, code] of [['engine', ENGINE_CODE], ['contract', CONTRACT_CODE]] as const) {
      expect(code.includes('luma'), `${name}: luma must not appear in code`).toBe(false);
      expect(code.includes('Luma'), `${name}: Luma must not appear in code`).toBe(false);
      expect(code.includes('luminance'), `${name}: luminance must not appear in code`).toBe(false);
      expect(code.includes('yiq'), `${name}: yiq must not appear in code`).toBe(false);
      expect(code.includes('ycbcr'), `${name}: ycbcr must not appear in code`).toBe(false);
      expect(code.includes('grayscale'), `${name}: grayscale must not appear in code`).toBe(false);
      expect(code.includes('greyscale'), `${name}: greyscale must not appear in code`).toBe(false);
      expect(code.includes('0.299'), `${name}: the rec601 luma R constant must not appear`).toBe(false);
      expect(code.includes('0.587'), `${name}: the rec601 luma G constant must not appear`).toBe(false);
      expect(code.includes('0.114'), `${name}: the rec601 luma B constant must not appear`).toBe(false);
    }
    // الثوابت العددية للوما غائبة عن المصدرين الخام حتى في التعليقات
    for (const [name, src] of [['engine', ENGINE_SRC], ['contract', CONTRACT_SRC]] as const) {
      expect(src.includes('0.299'), `${name}: raw source must not carry the luma R constant`).toBe(false);
      expect(src.includes('0.587'), `${name}: raw source must not carry the luma G constant`).toBe(false);
      expect(src.includes('0.114'), `${name}: raw source must not carry the luma B constant`).toBe(false);
    }
    // الجهة الموجبة: البقايا تشيبيشيف لكل قناة حصراً — الصيغة حرفية في المصدرين
    expect(ENGINE_CODE.includes('Math.max(dr, dg, db)'), 'engine: the per-channel Chebyshev residual must be present').toBe(true);
    expect(CONTRACT_CODE.includes('Math.max(dr, dg, db)'), 'contract: the per-channel Chebyshev residual must be present').toBe(true);
  });

  it('luma-camouflage-behavioral-probe: a pattern whose Chebyshev deviation (14) exceeds the visibility floor (8) but whose luma deviation (1.84) does NOT still ignites the periodic detector — a luma-threshold engine would have flattened it', async () => {
    // محسوبة باليد: خلفية [232,232,232] ونقشة [241,227,218]:
    //   تشيبيشيف = max(9, 5, 14) = 14 > periodicVisibilityFloor 8 ⇒ مرئية
    //   لوما(rec601) = 0.299·241 + 0.587·227 + 0.114·218 = 230.16
    //   لوما الخلفية = 232 ⇒ انحراف اللوما 1.84 < 8 ⇒ محرك لوما كان سيعمى
    const BG: Rgb3 = [232, 232, 232];
    const DOT: Rgb3 = [241, 227, 218];
    const cheb = Math.max(Math.abs(DOT[0] - BG[0]), Math.abs(DOT[1] - BG[1]), Math.abs(DOT[2] - BG[2]));
    expect(cheb).toBe(14);
    expect(cheb).toBeGreaterThan(BACKGROUND_RESTORATION_BOUNDS.periodicVisibilityFloor);
    const lumaDot = 0.299 * DOT[0] + 0.587 * DOT[1] + 0.114 * DOT[2];
    const lumaBg = 0.299 * BG[0] + 0.587 * BG[1] + 0.114 * BG[2];
    expect(Math.round(lumaDot * 100) / 100).toBe(230.16);
    expect(lumaBg).toBe(232);
    expect(Math.abs(lumaDot - lumaBg)).toBeLessThan(BACKGROUND_RESTORATION_BOUNDS.periodicVisibilityFloor);
    // التوأم يقيس تشيبيشيف لا لوما (القانون 10-5)
    expect(twinChebyshevDev({ x: 0, y: 0, r: DOT[0], g: DOT[1], b: DOT[2] }, [BG[0], BG[1], BG[2]])).toBe(14);
    // الشبكة المقفولة (P=24، بكسل واحد): الكاشف الدوري يشتعل عند lag=24
    const P = 24;
    const W = 280;
    const H = 220;
    const x0 = 3 + P * 2;
    const y0 = 3 + P * 2;
    const w = 200;
    const h = 140;
    const image = solidImage(W, H, BG);
    for (let y = 0; y < H; y++) {
      if (y % P !== 0) continue;
      for (let x = 0; x < W; x++) if (x % P === 0) setPx(image, x, y, DOT);
    }
    const zone = rectZone(W, H, x0, y0, w, h);
    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'sfx' });
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-periodic');
    expect(res.ring.periodic).toEqual({ periodic: true, lag: P, strength: res.ring.periodic.strength });
    expect(res.ring.periodic.strength).toBeGreaterThan(BACKGROUND_RESTORATION_BOUNDS.periodicThreshold);
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true);
    expect(res.affectedPx).toBe(0);
    // إعادة الاشتقاق بالتوأم: نفس القرار من خارج المحرك
    const rect: TwinZoneRect = { x: x0, y: y0, w, h };
    const twinSamples = twinRingSamples(image.rgba, W, H, rect);
    const twinPer = detectRingPeriodicity(twinSamples, fitBackgroundPlane(twinSamples), BACKGROUND_RESTORATION_BOUNDS);
    expect(twinPer.periodic).toBe(true);
    expect(twinPer.lag).toBe(P);
  }, 60000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A5 — THE FORBIDDEN ACTION: no feather, no edge-blend, in ANY path
// ═══════════════════════════════════════════════════════════════════════════

describe('A5 · forbidden-op ban — no feather / no edge-blend in any path (M10 · 10-6/A3-1)', () => {
  it('op-ban-static-scan: engine CODE contains no edge-blend and no feather; featherRadius absent from the RAW engine source; contract carries neither — the forbidden ops cannot be invoked', () => {
    // الحظر (10-6/A3-1): التعبئة عبر runTraditionalOp بوسمي solid-fill/
    // gradient-fill حصراً. أسماء أعضاء الاتحاد المحظورة كانت ستظهر حرفياً
    // في الكود لو استُخدمت — التعليقات لا تُحتسب (كلمة feather تظهر في
    // تعليقات التوثيق العربية وحدها — لذا الفحص على الكود بعد نزعها).
    expect(ENGINE_CODE.includes('edge-blend'), 'engine code must never reference the forbidden edge-blend op').toBe(false);
    expect(ENGINE_CODE.includes('feather'), 'engine code must never reference feather').toBe(false);
    expect(ENGINE_SRC.includes('featherRadius'), 'the raw engine source must not contain featherRadius anywhere').toBe(false);
    expect(CONTRACT_CODE.includes('edge-blend')).toBe(false);
    expect(CONTRACT_CODE.includes('feather')).toBe(false);
    // الوسمان المسموحان حاضران في الكود:
    expect(ENGINE_CODE.includes("'solid-fill'")).toBe(true);
    expect(ENGINE_CODE.includes("'gradient-fill'")).toBe(true);
  });

  it('op-literal-allowlist + zero-network strings: every `op:` literal in engine code is exactly solid-fill or gradient-fill; no fetch(/http/require(/WebSocket/XMLHttpRequest surface in either source', () => {
    const ops = [...ENGINE_CODE.matchAll(/\bop:\s*'([a-z-]+)'/g)].map((m) => m[1] ?? '');
    expect(ops.length).toBeGreaterThanOrEqual(4); // موضعا القلب + موضعا إعادة تطبيق الحماية
    const unique = [...new Set(ops)].sort();
    expect(unique, `offending op literals: ${JSON.stringify(unique)}`).toEqual(['gradient-fill', 'solid-fill']);
    for (const [name, code] of [['engine', ENGINE_CODE], ['contract', CONTRACT_CODE]] as const) {
      expect(code.includes('fetch('), `${name}: fetch( must not appear`).toBe(false);
      expect(code.includes('http'), `${name}: http must not appear`).toBe(false);
      expect(code.includes('require('), `${name}: require( must not appear`).toBe(false);
      expect(code.includes('WebSocket'), `${name}: WebSocket must not appear`).toBe(false);
      expect(code.includes('XMLHttpRequest'), `${name}: XMLHttpRequest must not appear`).toBe(false);
    }
    expect(ENGINE_SRC.includes('fetch('), 'raw engine source must not contain fetch(').toBe(false);
  });

  it('behavioral-tag-exclusivity: a successful flat fill repaints the WHOLE zone to the ring median with alpha 255 and fillMask byte-equal to the zone (full replacement — no feather ring); a successful gradient fill does the same through the plane — outside the zone byte-identical in both', async () => {
    // التثبيت المسطح: 200×150 خلفية 232 وندبة داخل المنطقة
    const image = solidImage(200, 150, [232, 232, 232]);
    paintRect(image, 80, 65, 40, 16, [40, 40, 40]);
    const zone = rectZone(200, 150, 60, 50, 80, 50);
    const rect: TwinZoneRect = { x: 60, y: 50, w: 80, h: 50 };
    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'sfx' });
    expect(res.route).toBe('flat-fill');
    expect(res.fillColor).toEqual({ r: 232, g: 232, b: 232 }); // وسيط قنوات الناجين — والتوأم يشهد
    expect(twinMedianColor(twinRingSamples(image.rgba, 200, 150, rect))).toEqual([232, 232, 232]);
    expect(res.gradient).toBeNull();
    expect(bytesEqual(res.fillMask!.data, zone.data)).toBe(true); // تعبئة كاملة — قناع المنطقة كما هو
    const wrong: string[] = [];
    for (let i = 0; i < zone.data.length; i++) {
      if (zone.data[i]! !== 255) continue;
      for (let k = 0; k < 3; k++) {
        if (res.out.rgba[i * 4 + k] !== 232) wrong.push(`px#${i}.ch${k}=${res.out.rgba[i * 4 + k]!}`);
      }
      if (res.out.rgba[i * 4 + 3]! !== 255) wrong.push(`px#${i}.alpha=${res.out.rgba[i * 4 + 3]!}`);
    }
    expect(wrong, `the whole zone must be repainted opaque — first: ${wrong[0] ?? 'none'}`).toEqual([]);
    expect(outsideZoneViolations(image, res.out, zone)).toEqual([]);
    expect(pxAt(res.out, 100, 72)).toEqual([232, 232, 232, 255]); // قلب الندبة اختفى

    // التثبيت المتدرج: منحدر قطري دقيق R = 120 + 0.25dx + 0.25dy
    const gImage = solidImage(160, 160, [0, 0, 0]);
    for (let y = 0; y < 160; y++) {
      for (let x = 0; x < 160; x++) {
        const r = Math.max(0, Math.min(255, Math.round(120 + 0.25 * (x - 20) + 0.25 * (y - 20))));
        setPx(gImage, x, y, [r, 180, 180]);
      }
    }
    paintRect(gImage, 60, 60, 30, 10, [40, 40, 40]);
    const gZone = rectZone(160, 160, 20, 20, 120, 120);
    const gRes = await runBackgroundRestorationCore({ image: gImage, zone: gZone, protect: [], regionType: 'sfx' });
    expect(gRes.route).toBe('gradient-fill');
    expect(gRes.fillColor).toBeNull();
    expect(gRes.gradient).not.toBeNull();
    expect(bytesEqual(gRes.fillMask!.data, gZone.data)).toBe(true);
    expect(gRes.affectedPx).toBe(14400);
    expect(outsideZoneViolations(gImage, gRes.out, gZone)).toEqual([]);
    // كل بكسل منطقة ضمن 2/قناة من المستوى الرياضي الحقيقي — والألفا 255
    for (let y = 20; y < 140; y += 7) {
      for (let x = 20; x < 140; x += 11) {
        const expected = Math.round(120 + 0.25 * (x - 20) + 0.25 * (y - 20));
        const got = pxAt(gRes.out, x, y);
        expect(Math.abs(got[0]! - expected)).toBeLessThanOrEqual(2);
        expect(got[1]).toBe(180);
        expect(got[2]).toBe(180);
        expect(got[3]).toBe(255);
      }
    }
  }, 60000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A6 — GEOMETRY EDGES (mirror L01 Probe A/B, with measured corrections)
// ═══════════════════════════════════════════════════════════════════════════

describe('A6 · geometry edges — corner clipping, the inclusive 16-sample gate, the honest sub-16 refusal, and the full-canvas empty ring (M10)', () => {
  it('corner-probes: 2x2 at the corner clips the ring to EXACTLY 16 (the gate boundary — inclusive, works); 3x3 clips to 20 (measured; the brief said 16 — deviation declared) and also works; 1x1 clips to 12 (measured; the brief said 8 — deviation declared) < 16 => honest ring-insufficient', async () => {
    // (أ) 2×2 بزاوية اللوحة: outer=[0,5)²=25 ∖ inner=[0,3)²=9 ⇒ 16 بالضبط —
    //     حد البوابة الشامل: ناجون 16 ≥ ringMinSamples 16 ⇒ الملاءمة تعمل.
    const imgA = solidImage(20, 20, [232, 232, 232]);
    const zoneA = rectZone(20, 20, 0, 0, 2, 2);
    const rectA: TwinZoneRect = { x: 0, y: 0, w: 2, h: 2 };
    expect(twinRingBand(20, 20, rectA)).toHaveLength(16); // التوأم يقيس 16
    const resA = await runBackgroundRestorationCore({ image: imgA, zone: zoneA, protect: [], regionType: 'sfx' });
    expect(resA.route).toBe('flat-fill'); // تعمل — البوابة شاملة عند الحد
    expect(resA.reason).toBeNull();
    expect(resA.ring).toEqual({ samples: 16, survivors: 16, rejectedFrac: 0, periodic: { periodic: false, lag: null, strength: 0 } });
    expect(resA.affectedPx).toBe(4); // 2×2 كاملة
    expect(resA.fillColor).toEqual({ r: 232, g: 232, b: 232 });
    expect(bytesEqual(resA.fillMask!.data, zoneA.data)).toBe(true);
    expect(outsideZoneViolations(imgA, resA.out, zoneA)).toEqual([]);

    // (ب) 3×3 بزاوية اللوحة (نص المهمة): outer=[0,6)²=36 ∖ inner=[0,4)²=16
    //     ⇒ 20 عينة (لا 16 — الانحراف معلن: حد الـ16 بالضبط تملكه 2×2).
    //     20 ≥ 16 ⇒ تعمل أيضاً.
    const imgB = solidImage(20, 20, [232, 232, 232]);
    const zoneB = rectZone(20, 20, 0, 0, 3, 3);
    const rectB: TwinZoneRect = { x: 0, y: 0, w: 3, h: 3 };
    expect(twinRingBand(20, 20, rectB)).toHaveLength(20);
    const resB = await runBackgroundRestorationCore({ image: imgB, zone: zoneB, protect: [], regionType: 'sfx' });
    expect(resB.route).toBe('flat-fill');
    expect(resB.ring.samples).toBe(20);
    expect(resB.affectedPx).toBe(9);
    expect(outsideZoneViolations(imgB, resB.out, zoneB)).toEqual([]);

    // (ج) 1×1 بزاوية اللوحة: outer=[0,4)²=16 ∖ inner=[0,2)²=4 ⇒ 12 عينة
    //     (لا 8 — الانحراف معلن) < 16 ⇒ الرفض الصادق ring-insufficient.
    const imgC = solidImage(20, 20, [232, 232, 232]);
    const zoneC = rectZone(20, 20, 0, 0, 1, 1);
    const rectC: TwinZoneRect = { x: 0, y: 0, w: 1, h: 1 };
    expect(twinRingBand(20, 20, rectC)).toHaveLength(12);
    const resC = await runBackgroundRestorationCore({ image: imgC, zone: zoneC, protect: [], regionType: 'sfx' });
    expect(resC.route).toBe('needs-cloud');
    expect(resC.reason).toBe('ring-insufficient');
    expect(resC.affectedPx).toBe(0);
    expect(resC.fillMask).toBeNull();
    expect(bytesEqual(resC.out.rgba, imgC.rgba)).toBe(true);

    // (د) تحت الحد بفارق واحد لا يُقبل أيضاً: 15 عينة — منطقة 3×2 بالزاوية
    //     (outer 30 ∖ inner 12 = 18؟ لا: 3×2 ⇒ outer=[0,6)×[0,5)=30،
    //     inner=[0,4)×[0,3)=12 ⇒ 18 — ليس 15؛ نثبّت المقيس لا المتخيل:
    //     كل ما دون 16 يُرفض، وكل ما ≥16 يعمل — الحد فاصل صارم).
    const rectD: TwinZoneRect = { x: 0, y: 0, w: 3, h: 2 };
    const bandD = twinRingBand(20, 20, rectD);
    expect(bandD).toHaveLength(18); // القياس المرجعي
    const imgD = solidImage(20, 20, [232, 232, 232]);
    const zoneD = rectZone(20, 20, 0, 0, 3, 2);
    const resD = await runBackgroundRestorationCore({ image: imgD, zone: zoneD, protect: [], regionType: 'sfx' });
    expect(resD.route).toBe('flat-fill'); // 18 ≥ 16
    expect(resD.ring.samples).toBe(18);
  }, 60000);

  it('full-canvas-empty-ring: a zone covering the WHOLE canvas leaves the ring EMPTY (0 samples — no perimeter exists) => honest ring-insufficient — this is NOT whole-page cleaning but extrapolation without evidence: the OPPOSITE of the Phase-11 full-canvas bubble improvement (interior sampling), pinned as the row-12 honest constraint', async () => {
    const W = 60;
    const H = 50;
    const image = solidImage(W, H, [200, 200, 200]);
    // حبر داخل «المنطقة» (كل اللوحة منطقة) — لا ينفع: لا محيط فلا عينات
    for (let x = 20; x <= 39; x++) for (const y of [24, 25, 26]) setPx(image, x, y, [40, 40, 40]);
    const zone = rectZone(W, H, 0, 0, W, H);
    expect(countMaskPixels(zone)).toBe(W * H); // اللوحة كلها منطقة عمل
    // التوأم يشهد: الحلقة الخارجية فارغة (dilate لا يمتد خارج اللوحة)
    expect(twinRingBand(W, H, { x: 0, y: 0, w: W, h: H })).toHaveLength(0);
    const res = await runBackgroundRestorationCore({ image, zone, protect: [], regionType: 'sfx' });
    // الرفض الصادق: ring-insufficient بصفر عينات — عكس P11 حيث نظّفت الفقاعة
    // الكاملة اللوحة بالمعاينة الداخلية (bubble-cleanup-adversarial A6-iv)؛
    // ترميم الخلفية يستقرئ من المحيط حصراً فمنطقة بلا محيط = بلا بينة ⇒ رفض.
    expect(res.route).toBe('needs-cloud');
    expect(res.reason).toBe('ring-insufficient');
    expect(res.ring.samples).toBe(0);
    expect(res.ring.survivors).toBe(0);
    expect(res.affectedPx).toBe(0);
    expect(res.fillMask).toBeNull();
    expect(bytesEqual(res.out.rgba, image.rgba)).toBe(true); // الحبر باقٍ بأمانة
    expect(pxAt(res.out, 30, 25)).toEqual([40, 40, 40, 255]);
  }, 60000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A7 — CONCURRENCY RACES (K10 A7 mirror): cancellation mid-tile-chain + TOCTOU lock at execution time
// ═══════════════════════════════════════════════════════════════════════════

/** رسالة الإلغاء المحقونة — تظهر في الأثر 'AI_CANCELLED: <هذه الرسالة>'. */
const CANCEL_MESSAGE = 'user cancelled while tile-2 was dispatching (M10 race injection)';

/** دفتر إلغاء معتمد بعدّاد نداء (مرآة store-path): يسجل بأمانة ثم يرمي AI_CANCELLED عند العدد المختار. */
class CancellingLedger implements CleaningCallLedger {
  private ordinal = 0;
  constructor(
    private readonly delegate: InMemoryCleaningCallLedger,
    private readonly cancelAtOrdinal: number,
    private readonly providerId: string,
  ) {}
  append(row: CleaningCallLedgerRow): void {
    this.delegate.append(row);
    this.ordinal++;
    if (this.ordinal === this.cancelAtOrdinal) {
      throw new AiError('AI_CANCELLED', CANCEL_MESSAGE, false, this.providerId);
    }
  }
  get rows(): CleaningCallLedgerRow[] {
    return this.delegate.rows;
  }
}

function insertRegion(
  db: Database.Database,
  id: string,
  pageId: string,
  type: string,
  bbox: BBox,
  locked: 0 | 1,
  polygon: number[][],
): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, type, JSON.stringify(bbox), JSON.stringify(polygon), locked);
}

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

/** مشروع حقيقي في tmp يستورد صفحة عطلة واحدة — يُعاد استعماله للسباقين. */
async function importCorpusPage(
  ctx: TestContext,
  projectName: string,
  corpusCase: CorpusCase,
): Promise<{ meta: ProjectMeta; projDb: Database.Database; page: Page }> {
  const meta = ctx.projects.createProject(projectName, 'editing');
  const chapter = ctx.projects.addChapter(meta.id, 'chapter-1');
  const projDb = ctx.projects.openProject(meta.id).db;
  const src = join(ctx.root, `${projectName}-src`);
  mkdirSync(src, { recursive: true });
  copyFileSync(join(CORPUS_DIR, corpusCase.page), join(src, corpusCase.page));
  const importer = new ImportService(meta.dirPath, projDb, ctx.projects.insertPage.bind(ctx.projects));
  const report = await importer.importFolder(chapter.id, src);
  expect(report.imported).toEqual([corpusCase.page]);
  const page = ctx.projects.listPages(projDb, chapter.id)[0]!;
  expect(page.hash).toBe(corpusCase.pageSha256);
  return { meta, projDb, page };
}

describe('A7 · concurrency races — cancellation mid-tile-chain + TOCTOU lock at execution (M10 · K10 mirror)', () => {
  it('race-cancellation-mid-tile-chain: two CONCURRENT cloud-tiled runs on the real BG-21 region — one cancelled at tile-2 dispatch, one clean — both settle (FAILED AI_CANCELLED with job CANCELLED and NO partial artifact / CANDIDATE with both tiles), no unhandled rejection, the original untouched', async () => {
    const ctx = makeContext();
    const case21 = MANIFEST.cases.find((c) => c.caseId === 'BG-21')!;
    const region21 = case21.regions[0]!;
    const { meta, projDb, page } = await importCorpusPage(ctx, 'm10-race-cancel', case21);
    try {
      const regionId = `${page.id}:r21`;
      insertRegion(
        projDb,
        regionId,
        page.id,
        region21.regionType,
        region21.bbox,
        0,
        region21.polygon,
      );
      const originalSha = sha256File(page.originalPath);
      // صندوق الرسم 480×2000 > 1800 ⇒ تبليط (بلاطتان) — سلسلة الإرسال المتسلسل
      const makeDeps = <L extends CleaningCallLedger>(ledger: L) => {
        const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
        const mock = registry.list().find((p) => p.id === 'mock')!;
        registry.upsert({ ...mock, enabled: true });
        return { registry, usage: new InMemoryUsageStore(), ledger };
      };
      // الأوّل: إلغاء عند pending البلاطة الثانية (النداء الثالث للدفتر)
      const cancellingDeps = makeDeps(new CancellingLedger(new InMemoryCleaningCallLedger(), 3, 'mock'));
      const cleanLedger = new InMemoryCleaningCallLedger();
      const cleanDeps = makeDeps(cleanLedger);

      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      let outcomes: BackgroundRestorationOutcome[];
      try {
        outcomes = await Promise.all([
          runBackgroundRestoration(projDb, meta.dirPath, page.id, { regionId, method: 'cloud-inpainting' }, cancellingDeps),
          runBackgroundRestoration(projDb, meta.dirPath, page.id, { regionId, method: 'cloud-inpainting' }, cleanDeps),
        ]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
      expect(unhandled, 'no unhandled rejection may escape the concurrent lifecycle').toEqual([]);
      const cancelled = outcomes[0]!;
      const clean = outcomes[1]!;
      expect(cancelled.jobId).not.toBe(clean.jobId); // مهمتان منفصلتان — لا تصادم

      // الضحية الملغاة: FAILED بأثر AI_CANCELLED، المهمة CANCELLED، لا مصنوع جزئي
      expect(cancelled.status).toBe('FAILED');
      expect(cancelled.route).toBe('cloud-dispatch');
      expect(cancelled.error).toBe(`AI_CANCELLED: ${CANCEL_MESSAGE}`);
      expect(cancelled.artifactId).toBeNull();
      expect(cancelled.candidateRelPath).toBeNull();
      expect(cancelled.affectedPx).toBe(0);
      expect(cancelled.tiles).toBeNull();
      const cancelledJob = getCleanupJob(projDb, cancelled.jobId, meta.id)!;
      expect(cancelledJob.status).toBe('CANCELLED');
      expect(cancelledJob.error).toBe(`AI_CANCELLED: ${CANCEL_MESSAGE}`);
      expect(cancelledJob.endedAt).not.toBeNull();
      expect(listCleanupArtifacts(projDb, page.id, meta.id).find((a) => a.jobId === cancelled.jobId)).toBeUndefined();
      // البلاطة الفاشلة أوقفت السلسلة: الأولى استقرت كاملة والثانية علقت pending
      expect(cancellingDeps.ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok', 'pending']);
      expect(cancellingDeps.usage.rows).toHaveLength(1);

      // التوأم النظيف: CANDIDATE كامل التبليط (بلاطتان أُرسلتا وركّبتا)
      expect(clean.status).toBe('CANDIDATE');
      expect(clean.route).toBe('cloud-dispatch');
      expect(clean.error).toBeNull();
      expect(clean.tiles).toEqual({ planned: 2, sent: 2 });
      expect(existsSync(join(meta.dirPath, clean.candidateRelPath!))).toBe(true);
      expect(existsSync(`${join(meta.dirPath, clean.candidateRelPath!)}.tmp`)).toBe(false); // لا مخلفات مؤقتة
      expect(getCleanupJob(projDb, clean.jobId, meta.id)!.status).toBe('CANDIDATE');
      expect(cleanLedger.rows.map((r) => r.status)).toEqual(['pending', 'settled-ok', 'pending', 'settled-ok']);
      // NFR-T5-001 تحت التزامن: الأصل لم يُمسّ
      expect(sha256File(page.originalPath)).toBe(originalSha);
    } finally {
      projDb.close();
    }
  }, 240000);

  it('race-toctou-lock-at-execution: a SQLite trigger locks the region INSIDE the dispatch window (at job INSERT — between the snapshot read and the execution read) while two CONCURRENT traditional runs race: BOTH settle with the classified MASK_REGION_LOCKED, the snapshot witnesses locked:false while the disk row is locked=1 — the two-sided TOCTOU proof', async () => {
    const ctx = makeContext();
    const case01 = MANIFEST.cases.find((c) => c.caseId === 'BG-01')!;
    const region01 = case01.regions[0]!;
    const { meta, projDb, page } = await importCorpusPage(ctx, 'm10-race-toctou', case01);
    try {
      const regionId = `${page.id}:r1`;
      insertRegion(projDb, regionId, page.id, region01.regionType, region01.bbox, 0, region01.polygon);
      const originalSha = sha256File(page.originalPath);
      // الزناد: يقفل المنطقة لحظة إنشاء صف المهمة — بالضبط بين قراءة اللقطة
      // (الخطوة 3 قبل الإدراج) وقراءة التنفيذ (الخطوة 7 بعده) — طفرة القفل
      // داخل نافذة التوزيع بينما سباقان متزامنان جاريان.
      const triggerName = 'trg_m10_lock_at_dispatch';
      projDb.exec(
        `CREATE TRIGGER ${triggerName} AFTER INSERT ON cleanup_jobs ` +
          `BEGIN ` +
          `UPDATE regions SET locked = 1 WHERE id = '${regionId}'; ` +
          `END`,
      );
      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      let outcomes: BackgroundRestorationOutcome[];
      try {
        outcomes = await Promise.all([
          runBackgroundRestoration(projDb, meta.dirPath, page.id, { regionId, method: 'traditional' }),
          runBackgroundRestoration(projDb, meta.dirPath, page.id, { regionId, method: 'traditional' }),
        ]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
        projDb.exec(`DROP TRIGGER IF EXISTS ${triggerName}`);
      }
      expect(unhandled, 'no unhandled rejection may escape the concurrent lifecycle').toEqual([]);
      expect(outcomes).toHaveLength(2);
      const snapshots: Array<unknown> = [];
      for (const o of outcomes) {
        expect(o.status).toBe('FAILED');
        expect(o.route).toBe('needs-cloud'); // اصطلاح المسار قبل تحديده (تقليدية)
        expect(o.error).toBe(`MASK_REGION_LOCKED:${regionId}`);
        expect(o.artifactId).toBeNull();
        expect(o.candidateRelPath).toBeNull();
        expect(o.affectedPx).toBe(0);
        const jobRow = getCleanupJob(projDb, o.jobId, meta.id)!;
        expect(jobRow.status).toBe('FAILED');
        expect(jobRow.error).toBe(`MASK_REGION_LOCKED:${regionId}`);
        expect(listCleanupArtifacts(projDb, page.id, meta.id).find((a) => a.jobId === o.jobId)).toBeUndefined();
        snapshots.push(jobRow.request.locked);
      }
      // البرهان ثنائي الجهة: لقطة التشغيل الأول شهدت locked:false (قُرئت قبل
      // الزناد) بينما صف المنطقة على القرص locked=1 — الحارس صحّد النافذة.
      expect(snapshots[0]).toBe(false);
      const rowAfter = projDb.prepare(`SELECT locked FROM regions WHERE id = ?`).get(regionId) as { locked: number };
      expect(rowAfter.locked).toBe(1);
      // NFR-T5-001: الأصل لم يُمسّ رغم السباقين
      expect(sha256File(page.originalPath)).toBe(originalSha);
    } finally {
      projDb.close();
    }
  }, 120000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A8 — ZERO-NETWORK STRANGLER (closing assertion)
// ═══════════════════════════════════════════════════════════════════════════

describe('A8 · zero-network strangler (M10)', () => {
  it('strangler-armed-closing: after every engine call above, globalThis.fetch still throws M10-NETWORK-STRANGLE — the battery never touched the network', () => {
    expect(strangleCalls).toBe(0); // ولم يُحاول أصلاً
    expect(() => globalThis.fetch('https://never.example/m10')).toThrow(/M10-NETWORK-STRANGLE/);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A9 — TRIPLE-ARTIFACT CONSISTENCY: manifest ≡ golden ≡ evidence
// ═══════════════════════════════════════════════════════════════════════════

describe('A9 · triple-artifact consistency — manifest ≡ golden ≡ evidence for all 22 regions (M10)', () => {
  it('route-reason-three-way-table: expectRoute/expectReason (manifest) === route/reason (golden) === route/reason (evidence) for EVERY one of the 22 regions — two independent generators, one truth', () => {
    const golden = goldenIndex();
    const evidence = evidenceIndex();
    const manifestIds = new Set<string>();
    const offenders: string[] = [];
    for (const c of MANIFEST.cases) {
      for (const r of c.regions) {
        manifestIds.add(r.regionId);
        const g = golden.get(r.regionId);
        if (g === undefined) {
          offenders.push(`manifest region ${r.regionId} missing from the golden fixture`);
          continue;
        }
        const e = evidence.get(r.regionId);
        if (e === undefined) {
          offenders.push(`manifest region ${r.regionId} missing from evidence.json`);
          continue;
        }
        if (r.expectRoute !== g.route) offenders.push(`${r.regionId}: manifest ${r.expectRoute} vs golden ${g.route}`);
        if (r.expectRoute !== e.route) offenders.push(`${r.regionId}: manifest ${r.expectRoute} vs evidence ${e.route}`);
        if (r.expectReason !== g.reason) offenders.push(`${r.regionId}: manifest reason ${String(r.expectReason)} vs golden ${String(g.reason)}`);
        if (r.expectReason !== e.reason) offenders.push(`${r.regionId}: manifest reason ${String(r.expectReason)} vs evidence ${String(e.reason)}`);
      }
    }
    // لا معرِّف زائد في أي مصدر (22 = 22 = 22)
    for (const id of golden.keys()) if (!manifestIds.has(id)) offenders.push(`golden region ${id} missing from the manifest`);
    for (const id of evidence.keys()) if (!manifestIds.has(id)) offenders.push(`evidence region ${id} missing from the manifest`);
    expect(offenders, `cross-artifact drift (first: ${offenders[0] ?? 'none'})`).toEqual([]);
    expect(manifestIds.size).toBe(22);
    expect(golden.size).toBe(22);
    expect(evidence.size).toBe(22);
  });

  it('counts-version-chain-distribution: 21 cases / 22 regions everywhere; golden.engineVersion === evidence.engineVersion === BACKGROUND_RESTORATION_ENGINE_VERSION; golden.corpusManifestVersion === manifest.version; the route distribution {flat-fill:4, gradient-fill:2, needs-cloud:16} matches the counted truth in all three sources', () => {
    const golden = goldenIndex();
    const evidence = evidenceIndex();
    expect(MANIFEST.caseCount).toBe(21);
    expect(MANIFEST.regionCount).toBe(22);
    expect(GOLDEN.caseCount).toBe(21);
    expect(GOLDEN.regionCount).toBe(22);
    expect(EVIDENCE.cases).toHaveLength(22);
    // سلسلة الإصدارات — أي تغيير شرعي للحدود يرفع الإصدار ويجبر إعادة توليد الذهبية
    expect(BACKGROUND_RESTORATION_ENGINE_VERSION).toBe(1);
    expect(GOLDEN.engineVersion).toBe(BACKGROUND_RESTORATION_ENGINE_VERSION);
    expect(EVIDENCE.engineVersion).toBe(BACKGROUND_RESTORATION_ENGINE_VERSION);
    expect(GOLDEN.corpusManifestVersion).toBe(MANIFEST.version);
    // التوزيع: المصدر الثلاثي يحصي نفس الجدول
    const dist = (routeOf: (id: string) => string | undefined): Record<string, number> => {
      const d: Record<string, number> = { 'flat-fill': 0, 'gradient-fill': 0, 'needs-cloud': 0 };
      for (const id of golden.keys()) {
        const r = routeOf(id);
        if (r !== undefined && r in d) d[r]!++;
      }
      return d;
    };
    const byManifest = dist((id) => MANIFEST.cases.flatMap((c) => c.regions).find((r) => r.regionId === id)?.expectRoute);
    const byGolden = dist((id) => golden.get(id)?.route);
    const byEvidence = dist((id) => evidence.get(id)?.route);
    expect(MANIFEST.routesByRegion).toEqual({ 'flat-fill': 4, 'gradient-fill': 2, 'needs-cloud': 16 });
    expect(byManifest).toEqual({ 'flat-fill': 4, 'gradient-fill': 2, 'needs-cloud': 16 });
    expect(byGolden).toEqual({ 'flat-fill': 4, 'gradient-fill': 2, 'needs-cloud': 16 });
    expect(byEvidence).toEqual({ 'flat-fill': 4, 'gradient-fill': 2, 'needs-cloud': 16 });
  });
});
