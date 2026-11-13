// ═══════════════════════════════════════════════════════════════════════════
// العطلة الذهبية الموحّدة للفئات الـ25 — STAGE 05 · PHASE 20 (NFR-T5-007 · الصف 25)
//
// البنية: tests/fixtures/cleaning/cleanup-corpus-golden.json تحمل ممثّلاً واحداً
// لكل فئة من 1..25 (أول حالة للفئة بترتيب المبيّن — تحكيم 20-2.4؛ وخريطة التغطية
// representativeOf تعانق كل حالات العطلات الأربع الـ53 بلا يتيم وبلا تكرار —
// 20-2.3)، لكل منطقة بصمة sha256 فوق بايتات RGBA الخام للمخرج الكامل بعد تلك
// المنطقة (قانون P08: حاوية PNG لا تُثبَّت أبداً) + عدّادات التعبئة + قراءات
// المقاييس المساعدة psnrDb/ssimMean (تحكيم 20-5: اقتصاص bbox المنطقة من المخرج
// والنظيف — إقليمي، وإسقاط Infinity ⇒ psnrDb:null + psnrExact:true)، مولَّدة
// بتمريرتين متطابقتين بتّياً (scripts/gen-cleanup-golden.mjs). هذه التشغيلة تعيد
// بناء السلاسل الـ25 كلها عبر المحركات الحية — فك الصفحات بsharp ثم التوجيه
// المجمد (تحكيم 20-7 + الانحرافان 20-13/20-14): فئات 1–5 runBubbleCleanupCore
// (fillMode='ink'، قناع buildBubbleZoneMask من bubblePolygon، فقاعات متسلسلة)،
// فئات 6–9/18–19/23/24 و17 runTextRemovalCore (fillMode='ink'، مناطق متسلسلة،
// قناع buildZoneMaskFromGeometry من مدخل المبيّن)، فئات 10–16/20–22
// runBackgroundRestorationCore (قناع buildBackgroundZoneMask من polygon و
// protect=[])، وفئة 25 سلسلة ثلاثية المراحل نص ← فقاعة ← خلفية على الصورة
// المتطوّرة الواحدة — ومنطقة الخلفية رفض أمين في مرحلتها (needs-cloud
// ring-insufficient — انحراف 20-14: الصورة تظل كما بعد المرحلة الثانية).
//
// القضاة الحقيقيون (تحكيم 20-8 — الذهبية تسجّل والتشغيلة تحاكم):
//  • عائلة النص: بقايا الحبر ≤ حزام المبيّن · خارج-المنطقة = 0 حرفياً · فئة 24
//    رفض أمين مثبَّت (بصمة المخرج = بصمة المدخل + بقايا كبيرة تشهد ببقاء الحبر —
//    شهادة لا زينة، نمط TR-07) · فئة 17 حارس أبعاد حرفي بعد كل منطقة · فئة 23
//    ثابت اللون المحلي (fillColor = هوية صبغة المنطقة المقيسة من النظيف لا الأبيض).
//  • عائلة الفقاعة: حلقة الحدود (حلقة 2px داخل الحد من bubblePolygon خارج نطاق
//    fillMask) بتّياً لا تتغير · مانع التسطيح (خارج المضلع داخل bbox لا يتغير —
//    يصطاد انحدار المستطيل الأبيض FR-T5-002) · الذيل سليم (tailPolygon خارج zone).
//  • عائلة الخلفية: على المسارات المالئة خارج-المنطقة=0 وfillColor صادق؛ وعلى
//    الرفض بصمة المخرج = بصمة المدخل + السبب = expectReason من المبيّن.
//  • الشامل (NFR-T5-001): originalUntouchedSha256 = pageSha256 — ملف الصفحة
//    الأصلية على القرص لم يُمسّ عبر كل سلسلة.
//
// حارس الإصدارات (tripwire — skip-less): إصدارات المحركات الأربعة الحية +
// إصدارات مبيّنات العطلات الأربعة + sharp/libvips تطابق الذهبية حرفياً — أي
// انزياح ⇒ «regenerate the golden» بلا تخطٍّ أبداً. وتثبيت التلاعب: نسخة محرَّفة
// القيمة من الذهبية (بصمة/مسار/بقايا) تصطدم بإعادة الحساب الحية — العطلة حارس
// حي لا رقم أرشيفي. المقاييس المساعدة تسجَّل وتُطابق بتّياً (دوال نقية فوق
// بايتات حتمية — 20-5-ب) لكنها لا تصدر أي حكم جودة (NFR-T5-007 حرفياً).
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { RegionType } from '@shared/domain/types';
import { TEXT_REMOVAL_ENGINE_VERSION } from '@shared/cleaning/textRemoval';
import { BUBBLE_CLEANUP_ENGINE_VERSION } from '@shared/cleaning/bubbleCleanup';
import { BACKGROUND_RESTORATION_ENGINE_VERSION } from '@shared/cleaning/backgroundRestoration';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import type { RgbaImage } from '@shared/cleaning/traditional';
import { psnrLumaDb, ssimGray } from '@shared/cleaning/imageMetrics';
import { buildZoneMaskFromGeometry, runTextRemovalCore } from '@main/services/cleaning/textRemoval';
import { buildBubbleZoneMask, runBubbleCleanupCore } from '@main/services/cleaning/bubbleCleanup';
import { buildBackgroundZoneMask, runBackgroundRestorationCore } from '@main/services/cleaning/backgroundRestoration';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import { countResidual, countOutsideDiff, maxChannelErr } from '../helpers/imageMetrics';
import type { MaskLike } from '../helpers/imageMetrics';

// ── العطلات الأربع والذهبية ──
type CorpusName = 'text-removal' | 'bubble-cleanup' | 'background-restoration' | 'cleanup-golden';
const CORPUS_DIRS: Record<CorpusName, string> = {
  'text-removal': join(process.cwd(), 'tests', 'fixtures', 'corpus', 'text-removal'),
  'bubble-cleanup': join(process.cwd(), 'tests', 'fixtures', 'corpus', 'bubble-cleanup'),
  'background-restoration': join(process.cwd(), 'tests', 'fixtures', 'corpus', 'background-restoration'),
  'cleanup-golden': join(process.cwd(), 'tests', 'fixtures', 'corpus', 'cleanup-golden'),
};
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'cleanup-corpus-golden.json');

interface RegionAsserts {
  residualTol: number | null;
  residualMaxCount: number | null;
  gradientResidualMaxFrac: number | null;
}

/** حدود bbox موحّدة: TR/BC/CG مصفوفة [x,y,w,h] وBG كائن {x,y,w,h}. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TrRegion {
  regionId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  polygon: number[][] | null;
  locked: boolean;
  expectRoute: string;
  asserts: RegionAsserts;
}

interface BgRegion {
  regionId: string;
  regionType: RegionType;
  bbox: Box;
  polygon: number[][];
  expectRoute: string;
  expectReason: string | null;
  asserts: RegionAsserts;
}

interface BcBubble {
  bubbleId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  bubblePolygon: number[][];
  borderWidth: number;
  tailPolygon: number[][] | null;
  expectRoute: string;
  asserts: RegionAsserts;
}

interface CgRegion {
  regionId: string;
  family: 'text' | 'bubble' | 'background';
  regionType: RegionType;
  bbox: [number, number, number, number];
  polygon: number[][] | null;
  locked: boolean;
  expectRoute: string;
  asserts: RegionAsserts;
  bubblePolygon?: number[][];
  tailPolygon?: number[][] | null;
}

interface CorpusCaseBase {
  caseId: string;
  category: number;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
}

interface CorpusManifestBase {
  version: number;
  caseCount: number;
  cases: Array<CorpusCaseBase & Record<string, unknown>>;
}

const TR_MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIRS['text-removal'], 'manifest.json'), 'utf8')) as CorpusManifestBase & {
  cases: Array<CorpusCaseBase & { regions: TrRegion[] }>;
};
const BC_MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIRS['bubble-cleanup'], 'manifest.json'), 'utf8')) as CorpusManifestBase & {
  cases: Array<CorpusCaseBase & { bubbles: BcBubble[] }>;
};
const BG_MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIRS['background-restoration'], 'manifest.json'), 'utf8')) as CorpusManifestBase & {
  cases: Array<CorpusCaseBase & { regions: BgRegion[] }>;
};
const CG_MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIRS['cleanup-golden'], 'manifest.json'), 'utf8')) as CorpusManifestBase & {
  cases: Array<
    CorpusCaseBase & {
      clean: string;
      degradedBand: boolean;
      background: { kind: string; hues?: string[]; cuts?: number[]; layout?: string };
      regions: CgRegion[];
    }
  >;
};
const MANIFESTS: Record<CorpusName, CorpusManifestBase> = {
  'text-removal': TR_MANIFEST,
  'bubble-cleanup': BC_MANIFEST,
  'background-restoration': BG_MANIFEST,
  'cleanup-golden': CG_MANIFEST as unknown as CorpusManifestBase,
};

interface GoldenRegionStats {
  residualCount: number;
  maxChannelErr: number;
  psnrDb: number | null;
  psnrExact: boolean;
  ssimMean: number;
}

interface GoldenRegion {
  regionId: string;
  route: string;
  outSha256: string;
  outBytes: number;
  fillColor: [number, number, number] | null;
  affectedPx: number;
  outsideDiffCount: number;
  regionStats: GoldenRegionStats;
  degradedBand?: true;
}

interface GoldenChainStage {
  stage: number;
  family: 'text' | 'bubble' | 'background';
  regionId: string;
  outSha256: string;
}

interface GoldenRep {
  category: number;
  corpus: CorpusName;
  caseId: string;
  representativeOf: string[];
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'chain';
  regions: GoldenRegion[];
  chainStages?: GoldenChainStage[];
  originalUntouchedSha256: string;
  repSubstituted?: boolean;
  repSubstitutionNote?: string;
}

interface Golden {
  version: number;
  generatedAt: string;
  engineVersions: { textRemoval: number; bubbleCleanup: number; backgroundRestoration: number; traditional: number };
  corpusManifestVersions: Record<CorpusName, number>;
  sharpVersion: string;
  vipsVersion: string;
  categoryCount: number;
  caseCount: number;
  regionCount: number;
  note: string;
  representatives: GoldenRep[];
}

const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;

/** تعداد مسارات الحالات المجمد بالتوليد الحالي (14 مسطّح + 2 متدرج + 8 رفض + سلسلة). */
const EXPECTED_ROUTE_TALLY: Record<string, number> = {
  'flat-fill': 14,
  'gradient-fill': 2,
  'needs-cloud': 8,
  chain: 1,
};

/** اسم ملف الزوج النظيف — عطلة CG تُقرأ من حقل clean (بالواصلة) لا تُشتق. */
function cleanFileOf(corpus: CorpusName, c: { page: string; clean?: string }): string {
  if (corpus === 'cleanup-golden') {
    expect(typeof c.clean, 'حقل clean إلزامي في مبيّن cleanup-golden (الواصلة لا النقطة)').toBe('string');
    return c.clean!;
  }
  return c.page.replace(/\.png$/, '.clean.png');
}

/** لقطة بصمات ملفات العطلات الأربع (وسخ + نظيف) قبل أي شيء — قانون عدم التخريب. */
const CORPUS_FILE_SHAS = new Map<string, string>();
for (const [corpus, manifest] of Object.entries(MANIFESTS) as Array<[CorpusName, CorpusManifestBase]>) {
  for (const c of manifest.cases) {
    for (const f of [c.page, cleanFileOf(corpus, c as { page: string; clean?: string })]) {
      CORPUS_FILE_SHAS.set(
        `${corpus}/${f}`,
        createHash('sha256').update(readFileSync(join(CORPUS_DIRS[corpus], f))).digest('hex'),
      );
    }
  }
}

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}
function sha256Rgba(rgba: Uint8Array): string {
  return createHash('sha256').update(rgba).digest('hex');
}

/** فك PNG إلى RGBA خام — نفس مسار المولّد (sharp ensureAlpha raw). */
async function decodeRgba(abs: string): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  const { data, info } = await sharp(readFileSync(abs)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(4);
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

/** اقتصاص bbox من RGBA كامل — مرآة المولّد حرفياً (قياس إقليمي — تحكيم 20-5). */
function cropRgba(rgba: Uint8Array, pageW: number, x: number, y: number, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const src = ((y + j) * pageW + x) * 4;
    out.set(rgba.subarray(src, src + w * 4), j * w * 4);
  }
  return out;
}

function bboxOf(r: { bbox: [number, number, number, number] | Box }): Box {
  return Array.isArray(r.bbox)
    ? { x: r.bbox[0]!, y: r.bbox[1]!, w: r.bbox[2]!, h: r.bbox[3]! }
    : { x: r.bbox.x, y: r.bbox.y, w: r.bbox.w, h: r.bbox.h };
}

// ── مرآة رياضيات tests/helpers/bubbleZones.ts (عائلة واحدة — مركز البكسل (x+0.5,y+0.5)) ──

function pointInPolygon(x: number, y: number, poly: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]![0]!;
    const yi = poly[i]![1]!;
    const xj = poly[j]![0]!;
    const yj = poly[j]![1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distPointToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function polygonEdgeMinDist(x: number, y: number, poly: number[][]): number {
  let m = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distPointToSegment(x, y, poly[j]![0]!, poly[j]![1]!, poly[i]![0]!, poly[i]![1]!);
    if (d < m) m = d;
  }
  return m;
}

function polygonHull(poly: number[][]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const v of poly) {
    if (v[0]! < x0) x0 = v[0]!;
    if (v[1]! < y0) y0 = v[1]!;
    if (v[0]! > x1) x1 = v[0]!;
    if (v[1]! > y1) y1 = v[1]!;
  }
  return [x0, y0, x1, y1];
}

/** عدّ الاختلافات بتّياً (4 قنوات) داخل قناع Uint8Array (255 = داخل). */
function diffCountInMask(a: Uint8Array, b: Uint8Array, mask: Uint8Array): number {
  expect(a.length).toBe(mask.length * 4);
  expect(b.length).toBe(mask.length * 4);
  let n = 0;
  for (let p = 0; p < mask.length; p++) {
    if (mask[p] !== 255) continue;
    const o = p * 4;
    if (a[o]! !== b[o]! || a[o + 1]! !== b[o + 1]! || a[o + 2]! !== b[o + 2]! || a[o + 3]! !== b[o + 3]!) n++;
  }
  return n;
}

/** عدد بكسلات القناع (255). */
function maskPixelCount(mask: { data: Uint8Array }): number {
  let n = 0;
  for (let i = 0; i < mask.data.length; i++) if (mask.data[i] === 255) n++;
  return n;
}

function asMask(m: MaskBuffer): MaskLike {
  return { width: m.width, height: m.height, data: m.data };
}

/** تحويل صبغة سداسية (#rrggbb) إلى RGB. */
function hexToRgb(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (m === null) throw new Error(`صبغة غير سليمة: ${hex}`);
  const v = m[1]!;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

/**
 * هوية الصبغة المحلية لمنطقة فئة 23 (ثابت اللون المحلي — 20-8): نمط ألوان حزام
 * الحشوة 8px داخل bbox في الزوج النظيف (خالٍ من الحبر بحكم الحشوة ≥8px — قانون
 * العطلة 4). النمط (اللون المهيمن) حتمي بفك الحسم المعجمي عند التعادل.
 */
function measureLocalHue(clean: Uint8Array, cleanW: number, bbox: Box): [number, number, number] {
  const counts = new Map<string, { rgb: [number, number, number]; n: number }>();
  for (let y = bbox.y; y < bbox.y + bbox.h; y++) {
    for (let x = bbox.x; x < bbox.x + bbox.w; x++) {
      const inBand = y < bbox.y + 8 || y >= bbox.y + bbox.h - 8 || x < bbox.x + 8 || x >= bbox.x + bbox.w - 8;
      if (!inBand) continue;
      const o = (y * cleanW + x) * 4;
      const rgb: [number, number, number] = [clean[o]!, clean[o + 1]!, clean[o + 2]!];
      const key = rgb.join(',');
      const hit = counts.get(key);
      if (hit === undefined) counts.set(key, { rgb, n: 1 });
      else hit.n += 1;
    }
  }
  let best: { key: string; rgb: [number, number, number]; n: number } | null = null;
  for (const [key, v] of counts) {
    if (best === null || v.n > best.n || (v.n === best.n && key < best.key)) best = { key, rgb: v.rgb, n: v.n };
  }
  if (best === null) throw new Error(`measureLocalHue: حزام الحشوة فارغ لـ ${JSON.stringify(bbox)}`);
  return best.rgb;
}

// ── إعادة بناء السلاسل الـ25 عبر المحركات الحية — مرآة حرفية للمولّد ──

interface LiveRegion {
  regionId: string;
  family: 'text' | 'bubble' | 'background';
  route: string;
  reason: string | null;
  outSha256: string;
  outBytes: number;
  fillColor: [number, number, number] | null;
  affectedPx: number;
  outsideDiffCount: number;
  regionStats: GoldenRegionStats;
  deterministic: boolean;
  inSha256: string;
  degradedBand: boolean;
  zonePx: number;
  // ثوابت الفقاعة البنائية (20-8) — تُقاس هنا وتُحاكم في اختبار الثوابت
  ringPx: number;
  ringDiffCount: number;
  antiPx: number;
  antiDiffCount: number;
  tailPx: number | null;
  tailDiffCount: number | null;
  dimsOk: boolean;
  // ثابت اللون المحلي (فئة 23 حصراً)
  localHue: [number, number, number] | null;
}

interface LiveRep {
  category: number;
  corpus: CorpusName;
  caseId: string;
  representativeOf: string[];
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
  route: string;
  regions: LiveRegion[];
  chainStages: GoldenChainStage[];
  originalUntouchedSha256: string;
}

let LIVE_CACHE: LiveRep[] | null = null;

async function recomputeGoldenOnce(): Promise<LiveRep[]> {
  if (LIVE_CACHE !== null) return LIVE_CACHE;
  const live: LiveRep[] = [];
  for (const g of GOLDEN.representatives) {
    const manifest = MANIFESTS[g.corpus];
    const mCase = manifest.cases.find((c) => c.caseId === g.caseId);
    if (mCase === undefined) throw new Error(`live: الحالة ${g.caseId} غير موجودة في مبيّن ${g.corpus}`);
    const dirty = await decodeRgba(join(CORPUS_DIRS[g.corpus], mCase.page));
    const clean = await decodeRgba(join(CORPUS_DIRS[g.corpus], cleanFileOf(g.corpus, mCase as { page: string; clean?: string })));
    if (dirty.width !== g.width || dirty.height !== g.height) throw new Error(`live: أبعاد ${g.caseId} تخالف الذهبية`);
    let cur: RgbaImage = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };

    // المناطق بالمعنى الموحّد بترتيب المبيّن: BC فقاعاتها والبقية مناطقها
    const regionLikes: Array<{ id: string; region: Record<string, unknown> }> =
      g.corpus === 'bubble-cleanup'
        ? (mCase as unknown as { bubbles: BcBubble[] }).bubbles.map((b) => ({ id: b.bubbleId, region: b as unknown as Record<string, unknown> }))
        : ((mCase as unknown as { regions: Array<Record<string, unknown>> }).regions ?? []).map((r) => ({
            id: r.regionId as string,
            region: r,
          }));

    const regions: LiveRegion[] = [];
    const chainStages: GoldenChainStage[] = [];
    for (const { id: regionId, region } of regionLikes) {
      const regionType = region.regionType as RegionType;
      const bbox = bboxOf(region as { bbox: [number, number, number, number] | Box });
      // عائلة المحرك — نفس اشتقاق المولّد (توجيه 20-7)
      const family: 'text' | 'bubble' | 'background' =
        g.corpus === 'bubble-cleanup' ? 'bubble' : g.corpus === 'text-removal' ? 'text' : g.corpus === 'background-restoration' ? 'background' : (region.family as 'text' | 'bubble' | 'background');
      const polygon = family === 'bubble' ? (region.bubblePolygon as number[][]) : (region.polygon as number[][] | null);
      const geo = {
        regionId,
        regionType,
        bbox,
        polygon,
        locked: region.locked === true,
      };
      let zone: MaskBuffer | null;
      if (family === 'text') {
        zone = buildZoneMaskFromGeometry(geo, cur.width, cur.height);
      } else if (family === 'bubble') {
        zone = buildBubbleZoneMask(geo, cur.width, cur.height);
      } else {
        zone = buildBackgroundZoneMask(geo, cur.width, cur.height);
      }
      if (zone === null) throw new Error(`live: ${regionId}: مضلع المبيّن < 3 رؤوس (قانون 11-2/12-2)`);
      // تشغيلتان على نسختين مستقلتين — برهان الحتمية داخل التمريرة (مرآة المولّد)
      const inputA = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inputB = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inSha = sha256Rgba(inputA.rgba);
      let r1: { route: string; out: RgbaImage; fillColor: { r: number; g: number; b: number } | null; affectedPx: number; reason?: string | null; fillMask: MaskBuffer | null };
      let r2: { route: string; out: RgbaImage; affectedPx: number };
      if (family === 'text') {
        const a = await runTextRemovalCore({ image: inputA, zone, fillMode: 'ink', regionType });
        const b = await runTextRemovalCore({ image: inputB, zone, fillMode: 'ink', regionType });
        r1 = a;
        r2 = b;
      } else if (family === 'bubble') {
        const a = await runBubbleCleanupCore({ image: inputA, zone, fillMode: 'ink', regionType });
        const b = await runBubbleCleanupCore({ image: inputB, zone, fillMode: 'ink', regionType });
        r1 = a;
        r2 = b;
      } else {
        const a = await runBackgroundRestorationCore({ image: inputA, zone, protect: [], regionType });
        const b = await runBackgroundRestorationCore({ image: inputB, zone, protect: [], regionType });
        r1 = a;
        r2 = b;
      }
      const outRgba = new Uint8Array(r1.out.rgba);
      const deterministic = r1.route === r2.route && r1.affectedPx === r2.affectedPx && sha256Rgba(outRgba) === sha256Rgba(new Uint8Array(r2.out.rgba));

      // القياسات (مرآة المولّد): عتبة المبيّن، القناع قناع المحرك، الاقتصاص bbox
      const asserts = region.asserts as RegionAsserts;
      const tol = asserts.residualTol === null || asserts.residualTol === undefined ? 8 : asserts.residualTol;
      const maskLike = asMask(zone);
      const zonePx = maskPixelCount(zone);
      const residualCount = countResidual(outRgba, clean.rgba, maskLike, tol);
      const outsideDiffCount = countOutsideDiff(outRgba, inputA.rgba, maskLike);
      const maxErr = maxChannelErr(outRgba, clean.rgba, maskLike);
      const cropOut = cropRgba(outRgba, cur.width, bbox.x, bbox.y, bbox.w, bbox.h);
      const cropClean = cropRgba(clean.rgba, clean.width, bbox.x, bbox.y, bbox.w, bbox.h);
      const psnr = psnrLumaDb(cropOut, cropClean, bbox.w, bbox.h);
      const psnrExact = psnr === Infinity;
      const ssimMean = ssimGray(cropOut, cropClean, bbox.w, bbox.h);
      const fillColor: [number, number, number] | null =
        r1.fillColor === null || r1.fillColor === undefined ? null : [r1.fillColor.r, r1.fillColor.g, r1.fillColor.b];

      // ── ثوابت الفقاعة البنائية (20-8): حلقة الحدود ومانع التسطيح والذيل ──
      let ringPx = 0;
      let ringDiffCount = 0;
      let antiPx = 0;
      let antiDiffCount = 0;
      let tailPx: number | null = null;
      let tailDiffCount: number | null = null;
      if (family === 'bubble') {
        const bubblePolygon = region.bubblePolygon as number[][];
        const tailPolygon = (region.tailPolygon as number[][] | null | undefined) ?? null;
        const W = cur.width;
        const H = cur.height;
        const ring = new Uint8Array(W * H);
        const anti = new Uint8Array(W * H);
        const tail = new Uint8Array(W * H);
        const hull = polygonHull(bubblePolygon);
        const x0 = Math.max(0, Math.floor(hull[0]) - 2);
        const y0 = Math.max(0, Math.floor(hull[1]) - 2);
        const x1 = Math.min(W - 1, Math.ceil(hull[2]) + 2);
        const y1 = Math.min(H - 1, Math.ceil(hull[3]) + 2);
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const cx = x + 0.5;
            const cy = y + 0.5;
            const i = y * W + x;
            const inPoly = pointInPolygon(cx, cy, bubblePolygon);
            // حلقة الحدود: داخل المضلع على بعد ≤2px من الحد، خارج نطاق fillMask
            if (inPoly && polygonEdgeMinDist(cx, cy, bubblePolygon) <= 2 && !(r1.fillMask !== null && r1.fillMask.data[i] === 255)) {
              ring[i] = 255;
            }
            // مانع التسطيح: داخل bbox الفقاعة لكن خارج المضلع
            if (x >= bbox.x && x < bbox.x + bbox.w && y >= bbox.y && y < bbox.y + bbox.h && !inPoly) {
              anti[i] = 255;
            }
            // الذيل: داخل مضلع الذيل وخارج قناع المحرك
            if (tailPolygon !== null && pointInPolygon(cx, cy, tailPolygon) && zone.data[i] !== 255) {
              tail[i] = 255;
            }
          }
        }
        ringPx = maskPixelCount({ data: ring });
        antiPx = maskPixelCount({ data: anti });
        ringDiffCount = diffCountInMask(outRgba, inputA.rgba, ring);
        antiDiffCount = diffCountInMask(outRgba, inputA.rgba, anti);
        if (tailPolygon !== null) {
          tailPx = maskPixelCount({ data: tail });
          tailDiffCount = diffCountInMask(outRgba, inputA.rgba, tail);
        }
      }

      regions.push({
        regionId,
        family,
        route: r1.route,
        reason: r1.reason === undefined ? null : r1.reason,
        outSha256: sha256Rgba(outRgba),
        outBytes: outRgba.length,
        fillColor,
        affectedPx: r1.affectedPx,
        outsideDiffCount,
        regionStats: {
          residualCount,
          maxChannelErr: maxErr,
          psnrDb: psnrExact ? null : psnr,
          psnrExact,
          ssimMean,
        },
        deterministic,
        inSha256: inSha,
        degradedBand: (mCase as unknown as { degradedBand?: boolean }).degradedBand === true,
        zonePx,
        ringPx,
        ringDiffCount,
        antiPx,
        antiDiffCount,
        tailPx,
        tailDiffCount,
        dimsOk: r1.out.width === cur.width && r1.out.height === cur.height,
        localHue: g.category === 23 ? measureLocalHue(clean.rgba, clean.width, bbox) : null,
      });
      chainStages.push({ stage: chainStages.length + 1, family, regionId, outSha256: sha256Rgba(outRgba) });
      cur = r1.out; // السلسلة: مخرج هذه المنطقة مدخل التالية (نمط العائلة)
    }

    let route: string;
    if (g.category === 25) {
      route = 'chain';
    } else {
      const distinct = [...new Set(regions.map((r) => r.route))];
      if (distinct.length !== 1) throw new Error(`live: ${g.caseId}: مسارات مناطق متعددة ${JSON.stringify(distinct)}`);
      route = distinct[0]!;
    }
    live.push({
      category: g.category,
      corpus: g.corpus,
      caseId: g.caseId,
      representativeOf: g.representativeOf,
      width: g.width,
      height: g.height,
      pageSha256: g.pageSha256,
      cleanSha256: g.cleanSha256,
      route,
      regions,
      chainStages,
      originalUntouchedSha256: sha256File(join(CORPUS_DIRS[g.corpus], mCase.page)),
    });
  }
  LIVE_CACHE = live;
  return live;
}

/** جامع الانحرافات: يقارن عطلةً (أو نسخة محرَّفة منها) ضد إعادة الحساب الحية. */
function collectMismatches(goldenLike: Golden, live: LiveRep[]): string[] {
  const out: string[] = [];
  const liveByCat = new Map(live.map((r) => [r.category, r]));
  for (const g of goldenLike.representatives) {
    const r = liveByCat.get(g.category);
    if (r === undefined) {
      out.push(`فئة ${g.category}: مفقودة من إعادة الحساب`);
      continue;
    }
    const repFields: Array<readonly [string, unknown, unknown]> = [
      ['corpus', r.corpus, g.corpus],
      ['caseId', r.caseId, g.caseId],
      ['representativeOf', JSON.stringify(r.representativeOf), JSON.stringify(g.representativeOf)],
      ['width', r.width, g.width],
      ['height', r.height, g.height],
      ['pageSha256', r.pageSha256, g.pageSha256],
      ['cleanSha256', r.cleanSha256, g.cleanSha256],
      ['route', r.route, g.route],
      ['originalUntouchedSha256', r.originalUntouchedSha256, g.originalUntouchedSha256],
    ];
    for (const [name, liveV, pinned] of repFields) {
      if (liveV !== pinned) out.push(`فئة ${g.category}.${name}: live=${String(liveV)} ≠ pinned=${String(pinned)}`);
    }
    if (r.regions.length !== g.regions.length) {
      out.push(`فئة ${g.category}: عدد مناطق live=${r.regions.length} ≠ pinned=${g.regions.length}`);
      continue;
    }
    for (let j = 0; j < g.regions.length; j++) {
      const gr = g.regions[j]!;
      const lr = r.regions[j]!;
      const fields: Array<readonly [string, unknown, unknown]> = [
        ['regionId', lr.regionId, gr.regionId],
        ['route', lr.route, gr.route],
        ['outSha256', lr.outSha256, gr.outSha256],
        ['outBytes', lr.outBytes, gr.outBytes],
        ['fillColor', JSON.stringify(lr.fillColor), JSON.stringify(gr.fillColor)],
        ['affectedPx', lr.affectedPx, gr.affectedPx],
        ['outsideDiffCount', lr.outsideDiffCount, gr.outsideDiffCount],
        ['residualCount', lr.regionStats.residualCount, gr.regionStats.residualCount],
        ['maxChannelErr', lr.regionStats.maxChannelErr, gr.regionStats.maxChannelErr],
        ['psnrDb', lr.regionStats.psnrDb, gr.regionStats.psnrDb],
        ['psnrExact', lr.regionStats.psnrExact, gr.regionStats.psnrExact],
        ['ssimMean', lr.regionStats.ssimMean, gr.regionStats.ssimMean],
        ['degradedBand', lr.degradedBand, gr.degradedBand === true],
      ];
      for (const [name, liveV, pinned] of fields) {
        if (liveV !== pinned) out.push(`${gr.regionId}.${name}: live=${String(liveV)} ≠ pinned=${String(pinned)}`);
      }
    }
    // فئة 25: بصمات المراحل جزء من العطلة
    if (g.category === 25) {
      const gs = g.chainStages ?? [];
      if (gs.length !== r.chainStages.length) {
        out.push(`فئة 25: chainStages=${gs.length} ≠ ${r.chainStages.length}`);
      } else {
        for (let s = 0; s < gs.length; s++) {
          if (JSON.stringify(gs[s]) !== JSON.stringify(r.chainStages[s])) {
            out.push(`فئة 25.chainStages[${s}]: live=${JSON.stringify(r.chainStages[s])} ≠ pinned=${JSON.stringify(gs[s])}`);
          }
        }
      }
    }
  }
  return out;
}

describe('التنظيف: العطلة الذهبية الموحّدة للفئات الـ25 — بصمات خام + ثوابت بنائية + حارس إصدارات بلا تخطٍّ (NFR-T5-007)', () => {
  it('fixture-shape-and-live-stamps: البنية والإصدارات الحية الأربعة ومبيّنات العطلات الأربعة وخريطة التغطية — تطابق حرفي بلا تخطٍّ', () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.generatedAt).toBe('P20 fixed-stamp (deterministic — no live clock)');
    expect(GOLDEN.categoryCount).toBe(25);
    expect(GOLDEN.caseCount).toBe(53);
    expect(GOLDEN.regionCount).toBe(38);
    expect(GOLDEN.note).toContain('raw-RGBA law');
    expect(GOLDEN.note).toContain('cloud path NEVER fingerprint-pinned (row 33)');
    expect(GOLDEN.note).toContain('deviation 20-14');

    // حارس الإصدارات (tripwire — skip-less): المحركات الأربعة الحية حرفياً
    expect(GOLDEN.engineVersions.textRemoval, 'textRemoval engine drift — regenerate the golden (node scripts/gen-cleanup-golden.mjs)').toBe(TEXT_REMOVAL_ENGINE_VERSION);
    expect(GOLDEN.engineVersions.textRemoval).toBe(1);
    expect(GOLDEN.engineVersions.bubbleCleanup, 'bubbleCleanup engine drift — regenerate the golden (node scripts/gen-cleanup-golden.mjs)').toBe(BUBBLE_CLEANUP_ENGINE_VERSION);
    expect(GOLDEN.engineVersions.bubbleCleanup).toBe(1);
    expect(GOLDEN.engineVersions.backgroundRestoration, 'backgroundRestoration engine drift — regenerate the golden (node scripts/gen-cleanup-golden.mjs)').toBe(BACKGROUND_RESTORATION_ENGINE_VERSION);
    expect(GOLDEN.engineVersions.backgroundRestoration).toBe(1);
    expect(GOLDEN.engineVersions.traditional, 'traditional engine drift — regenerate the golden (node scripts/gen-cleanup-golden.mjs)').toBe(TRADITIONAL_ENGINE_VERSION);
    expect(GOLDEN.engineVersions.traditional).toBe(1);

    // حارس مبيّنات العطلات الأربعة (tripwire): انزياح مبيّن يكسر الانتقاء والبصمات
    expect(GOLDEN.corpusManifestVersions['text-removal'], 'text-removal manifest drift — regenerate the golden').toBe(TR_MANIFEST.version);
    expect(GOLDEN.corpusManifestVersions['bubble-cleanup'], 'bubble-cleanup manifest drift — regenerate the golden').toBe(BC_MANIFEST.version);
    expect(GOLDEN.corpusManifestVersions['background-restoration'], 'background-restoration manifest drift — regenerate the golden').toBe(BG_MANIFEST.version);
    expect(GOLDEN.corpusManifestVersions['cleanup-golden'], 'cleanup-golden manifest drift — regenerate the golden').toBe(CG_MANIFEST.version);

    // حارس المكتبات (tripwire): انزياح sharp/libvips يكسر البصمات الخام ⇒ إعادة توليد
    expect(GOLDEN.sharpVersion, 'sharp version drift — regenerate the golden (node scripts/gen-cleanup-golden.mjs)').toBe(sharp.versions.sharp);
    expect(GOLDEN.vipsVersion, 'libvips version drift — regenerate the golden (node scripts/gen-cleanup-golden.mjs)').toBe(sharp.versions.vips);

    // الفئات 1..25 بالضبط بترتيبها — عنونة الـ25 (20-1/20-2.3)
    expect(GOLDEN.representatives.map((r) => r.category)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));

    // خريطة التغطية كاملة: كل حالات العطلات الأربع بلا يتيم وبلا تكرار (20-2.3)
    const allCaseIds: string[] = [];
    for (const manifest of Object.values(MANIFESTS)) for (const c of manifest.cases) allCaseIds.push(c.caseId);
    const covered: string[] = [];
    const seen = new Set<string>();
    for (const rep of GOLDEN.representatives) {
      for (const id of rep.representativeOf) {
        expect(seen.has(id), `حالة مكررة في خريطة التغطية: ${id}`).toBe(false);
        seen.add(id);
        covered.push(id);
      }
    }
    expect(covered.sort(), 'الاتحاد = كل الحالات بلا يتيم').toEqual([...allCaseIds].sort());
    expect(covered.length).toBe(allCaseIds.length);
    // ولكل فئة: خريطتها = حالات فئتها في المبيّن بترتيبه حرفياً + الممثّل أول حالة
    // (ما لم يوثَّق استبدال SSIM — تحكيم 20-5)
    for (const rep of GOLDEN.representatives) {
      const expected = MANIFESTS[rep.corpus].cases.filter((c) => c.category === rep.category).map((c) => c.caseId);
      expect(rep.representativeOf, `خريطة تغطية الفئة ${rep.category}`).toEqual(expected);
      if (rep.repSubstituted === true) {
        expect(typeof rep.repSubstitutionNote, `مسوّغ الاستبدال إلزامي — فئة ${rep.category}`).toBe('string');
        expect(rep.caseId).not.toBe(expected[0]);
      } else {
        expect(rep.repSubstituted, `لا استبدال موثقاً في فئة ${rep.category}`).toBeFalsy();
        expect(rep.caseId, `ممثّل الفئة ${rep.category} = أول حالة بترتيب المبيّن (20-2.4)`).toBe(expected[0]);
      }
    }

    // تعداد المسارات المجمد + الأعداد + الشكل
    const routes: Record<string, number> = {};
    let regionTotal = 0;
    for (const rep of GOLDEN.representatives) {
      routes[rep.route] = (routes[rep.route] ?? 0) + 1;
      regionTotal += rep.regions.length;
      for (const g of rep.regions) {
        expect(g.outSha256, `${rep.caseId}/${g.regionId} outSha256`).toMatch(/^[0-9a-f]{64}$/);
        expect(g.outBytes, `${rep.caseId}/${g.regionId} outBytes`).toBe(rep.width * rep.height * 4);
        expect(g.outsideDiffCount, `${rep.caseId}/${g.regionId} outsideDiffCount`).toBe(0);
        if (g.regionStats.psnrExact) {
          expect(g.regionStats.psnrDb, `${rep.caseId}/${g.regionId} إسقاط Infinity (20-5)`).toBeNull();
        } else {
          expect(Number.isFinite(g.regionStats.psnrDb), `${rep.caseId}/${g.regionId} psnrDb`).toBe(true);
        }
        expect(g.regionStats.ssimMean, `${rep.caseId}/${g.regionId} ssimMean ∈ [-1,1]`).toBeGreaterThanOrEqual(-1);
        expect(g.regionStats.ssimMean, `${rep.caseId}/${g.regionId} ssimMean ∈ [-1,1]`).toBeLessThanOrEqual(1);
      }
      // الثابت الشامل (NFR-T5-001): بصمة ملف الصفحة الأصلية = بصمة المبيّن
      expect(rep.originalUntouchedSha256, `${rep.caseId} originalUntouchedSha256 == pageSha256`).toBe(rep.pageSha256);
    }
    expect(regionTotal).toBe(38);
    expect(routes).toEqual(EXPECTED_ROUTE_TALLY);

    // وسم الحزام المتدهور: مناطق فئة 24 حصراً (20-4)
    for (const rep of GOLDEN.representatives) {
      for (const g of rep.regions) {
        if (rep.category === 24) expect(g.degradedBand, `${rep.caseId}/${g.regionId} degradedBand`).toBe(true);
        else expect(g.degradedBand, `${rep.caseId}/${g.regionId} لا وسم متدهوراً خارج فئة 24`).toBeUndefined();
      }
    }

    // فئة 25 حصراً تحمل chainStages: ثلاث مراحل بترتيب العائلات، ومرحلة الخلفية
    // رفض أمين يجمّد الصورة كما بعد المرحلة الثانية (انحراف 20-14)
    const rep25 = GOLDEN.representatives.find((r) => r.category === 25)!;
    expect(rep25.route).toBe('chain');
    expect(rep25.chainStages).toHaveLength(3);
    expect(rep25.chainStages!.map((s) => s.family)).toEqual(['text', 'bubble', 'background']);
    expect(rep25.chainStages!.map((s) => s.regionId)).toEqual(rep25.regions.map((r) => r.regionId));
    expect(rep25.chainStages!.map((s) => s.stage)).toEqual([1, 2, 3]);
    for (let s = 0; s < 3; s++) {
      expect(rep25.chainStages![s]!.outSha256, `بصمة المرحلة ${s + 1} = بصمة منطقتها`).toBe(rep25.regions[s]!.outSha256);
    }
    expect(rep25.regions[2]!.route, 'مرحلة الخلفية رفض أمين (20-14)').toBe('needs-cloud');
    expect(rep25.chainStages![2]!.outSha256, 'رفض المرحلة الثالثة يجمّد الصورة كما بعد الثانية (20-14)').toBe(rep25.chainStages![1]!.outSha256);
    for (const rep of GOLDEN.representatives.filter((r) => r.category !== 25)) {
      expect(rep.chainStages, `${rep.caseId}: chainStages لفئة 25 حصراً`).toBeUndefined();
    }
  });

  it('corpus-integrity-chain: بصمات القرص = بصمات المبيّنات حرفياً لكل حالات العطلات الأربع (وسخ ونظيف)', () => {
    for (const [corpus, manifest] of Object.entries(MANIFESTS) as Array<[CorpusName, CorpusManifestBase]>) {
      for (const c of manifest.cases) {
        expect(sha256File(join(CORPUS_DIRS[corpus], c.page)), `${c.caseId} dirty`).toBe(c.pageSha256);
        expect(sha256File(join(CORPUS_DIRS[corpus], cleanFileOf(corpus, c as { page: string; clean?: string }))), `${c.caseId} clean`).toBe(c.cleanSha256);
      }
    }
  });

  it('golden-hashes-live-recompute: كل منطقة في السلاسل الـ25 تُعاد حسابها عبر المحركات الحية ⇒ تطابق بتّي كامل + السلاسل مختومة', async () => {
    const live = await recomputeGoldenOnce();
    expect(live).toHaveLength(25);
    // العطلة السليمة: صفر انحراف عبر كل الحقول المسجلة (البصمات والمسارات والعدادات والقراءات)
    expect(collectMismatches(GOLDEN, live)).toEqual([]);

    for (const rep of live) {
      for (const r of rep.regions) {
        expect(r.deterministic, `${rep.caseId}/${r.regionId} تشغيلتان مستقلتان`).toBe(true);
        expect(r.dimsOk, `${rep.caseId}/${r.regionId} حارس الأبعاد`).toBe(true);
      }
      // ختم السلسلة (مرآة بوابة المولّد): مدخل كل منطقة = مخرج سابقتها بتّياً
      for (let j = 1; j < rep.regions.length; j++) {
        expect(rep.regions[j]!.inSha256, `${rep.caseId}: سلسلة المناطق مختومة عند ${rep.regions[j]!.regionId}`).toBe(rep.regions[j - 1]!.outSha256);
      }
      // الثابت الشامل (NFR-T5-001): الملف الأصلي على القرص لم يتغير عبر السلسلة
      expect(rep.originalUntouchedSha256, `${rep.caseId} الملف الأصلي لم يُمسّ`).toBe(rep.pageSha256);
    }
  }, 300000);

  it('family-constructive-constants: الثوابت البنائية لكل عائلة (20-8) — القضاة الحقيقيون فوق إعادة الحساب الحية', async () => {
    const live = await recomputeGoldenOnce();
    for (const rep of live) {
      const mCase = MANIFESTS[rep.corpus].cases.find((c) => c.caseId === rep.caseId)!;
      const regionLikes: Array<Record<string, unknown>> =
        rep.corpus === 'bubble-cleanup'
          ? (mCase as unknown as { bubbles: BcBubble[] }).bubbles.map((b) => b as unknown as Record<string, unknown>)
          : ((mCase as unknown as { regions: Array<Record<string, unknown>> }).regions);
      for (let j = 0; j < rep.regions.length; j++) {
        const r = rep.regions[j]!;
        const mr = regionLikes[j]!;
        const tag = `${rep.caseId}/${r.regionId}`;
        // خارج-المنطقة = 0 حرفياً لكل منطقة على كل العائلات (20-8 الشامل)
        expect(r.outsideDiffCount, `${tag} لمس خارج منطقته`).toBe(0);
        // صدق المسار ضد المبيّن (كل العطلات تحمل expectRoute)
        expect(r.route, `${tag} route vs manifest`).toBe(mr.expectRoute);

        if (r.family === 'text') {
          // عائلة النص: حزام البقايا ≤ المبيّن (فئة 24: الحزام لا يُحاكم على الرفض —
          // قيم الرفض الصادقة شهادة لا حكم)
          if (r.route === 'flat-fill') {
            const max = (mr.asserts as RegionAsserts | undefined)?.residualMaxCount;
            if (max !== null && max !== undefined) {
              expect(r.regionStats.residualCount, `${tag} flat residual ≤ ${max}`).toBeLessThanOrEqual(max);
            }
          }
          if (r.route === 'gradient-fill') {
            const frac = r.regionStats.residualCount / Math.max(1, r.zonePx);
            expect(frac, `${tag} gradient residual frac`).toBeLessThanOrEqual((mr.asserts as RegionAsserts).gradientResidualMaxFrac ?? 1);
          }
          if (r.route === 'needs-cloud') {
            // الرفض الأمين مُثبَّت (نمط TR-07): صفر أثر، المخرج = المدخل بتّياً،
            // والبقايا داخل المنطقة شهادة أن الحبر باقٍ فعلاً (رفض صادق لا زينة)
            expect(r.affectedPx, `${tag} refusal affectedPx`).toBe(0);
            expect(r.outSha256, `${tag} refusal out=in`).toBe(r.inSha256);
            expect(r.regionStats.residualCount, `${tag} refusal must leave ink`).toBeGreaterThan(0);
            if (rep.category === 24) {
              // فئة 24 حصراً: الحزام المتدهور موسوم (20-4) والحبر باقٍ
              expect(r.degradedBand, `${tag} degradedBand`).toBe(true);
            }
          }
        }

        if (r.family === 'bubble') {
          // حلقة الحدود: عيّنة حلقة 2px داخل الحد خارج نطاق fillMask بتّياً لا تتغير
          expect(r.ringPx, `${tag} ring sample non-empty`).toBeGreaterThan(0);
          expect(r.ringDiffCount, `${tag} border ring untouched`).toBe(0);
          // مانع التسطيح: خارج المضلع داخل bbox لا يتغير (يصطاد المستطيل الأبيض)
          expect(r.antiPx, `${tag} anti-flatten sample non-empty`).toBeGreaterThan(0);
          expect(r.antiDiffCount, `${tag} anti-flatten untouched`).toBe(0);
          // الذيل سليم: بكسلات tailPolygon خارج zone لا تتغير (حيث يوجد ذيل)
          if (r.tailPx !== null) {
            expect(r.tailPx, `${tag} tail sample non-empty`).toBeGreaterThan(0);
            expect(r.tailDiffCount, `${tag} tail untouched`).toBe(0);
          }
          // حزام البقايا داخل الجوف على مسارات التعبئة (بيان الفقاعات)
          if (r.route === 'flat-fill') {
            const max = (mr.asserts as RegionAsserts).residualMaxCount;
            if (max !== null) expect(r.regionStats.residualCount, `${tag} flat residual ≤ ${max}`).toBeLessThanOrEqual(max);
          }
          if (r.route === 'gradient-fill') {
            expect(r.regionStats.residualCount / Math.max(1, r.zonePx), `${tag} gradient residual frac`).toBeLessThanOrEqual((mr.asserts as RegionAsserts).gradientResidualMaxFrac ?? 1);
          }
        }

        if (r.family === 'background') {
          // عائلة الخلفية: على المسارات المالئة خارج=0 (أعلاه) وfillColor صادق؛
          // وعلى الرفض بصمة المخرج = بصمة المدخل والسبب = المبيّن حرفياً
          if (r.route === 'flat-fill') {
            expect(r.fillColor, `${tag} flat fillColor honest`).not.toBeNull();
          } else {
            expect(r.fillColor, `${tag} non-flat fillColor null`).toBeNull();
          }
          if (r.route === 'needs-cloud') {
            expect(r.affectedPx, `${tag} refusal affectedPx`).toBe(0);
            expect(r.outSha256, `${tag} refusal out=in`).toBe(r.inSha256);
            expect(r.regionStats.residualCount, `${tag} refusal must leave ink`).toBeGreaterThan(0);
            if (rep.corpus === 'background-restoration') {
              expect(r.reason, `${tag} refusal reason vs manifest`).toBe((mr as unknown as BgRegion).expectReason);
            }
            if (rep.category === 25) {
              // منطقة الخلفية في المركّبة: رفض ring-insufficient مجمّد بقياس الانحراف 20-14
              expect(r.reason, `${tag} composite background refusal reason (20-14)`).toBe('ring-insufficient');
            }
          }
        }

        // فئة 17: حارس الأبعاد الحرفي بعد كل منطقة (الصفحة الطويلة 720×2160)
        if (rep.category === 17) {
          expect(r.dimsOk, `${tag} dims preserved`).toBe(true);
          expect(r.outBytes, `${tag} outBytes = 720×2160×4`).toBe(720 * 2160 * 4);
        }

        // فئة 23: ثابت اللون المحلي — التعبئة المسطّحة تأخذ صبغة الخلفية المحلية
        // (هوية الصبغة مقيسة من حزام حشوة المنطقة في النظيف) لا الأبيض
        if (rep.category === 23) {
          expect(r.fillColor, `${tag} fillColor present`).not.toBeNull();
          expect(r.fillColor, `${tag} ليس أبيض — صبغة محلية`).not.toEqual([255, 255, 255]);
          expect(r.localHue, `${tag} هوية الصبغة المحلية مقيسة`).not.toBeNull();
          expect(r.fillColor, `${tag} fillColor = الصبغة المحلية المقيسة`).toEqual(r.localHue);
          const hues = ((mCase as unknown as { background: { hues?: string[] } }).background.hues ?? []).map(hexToRgb);
          expect(hues.length, `${tag} مبيّن المانها يحمل صبغاته`).toBeGreaterThanOrEqual(3);
          expect(
            hues.some((h) => h[0] === r.fillColor![0] && h[1] === r.fillColor![1] && h[2] === r.fillColor![2]),
            `${tag} الصبغة المحلية إحدى صبغات المبيّن`,
          ).toBe(true);
        }
      }

      // فئة 25: التسلسل لا يفسد ما قبله — خارج-منطقة كل مرحلة صفر حتى نهاية السلسلة
      // (مفحوص أعلاه لكل منطقة) والمرحلة الثالثة رفض أمين يجمّد ما بعد الثانية
      if (rep.category === 25) {
        expect(rep.route).toBe('chain');
        expect(rep.chainStages).toHaveLength(3);
        expect(rep.chainStages.map((s) => s.family)).toEqual(['text', 'bubble', 'background']);
        expect(rep.regions[2]!.route, `${rep.caseId} مرحلة الخلفية رفض أمين`).toBe('needs-cloud');
        expect(rep.regions[2]!.outSha256, `${rep.caseId} الرفض جمّد الصورة كما بعد المرحلة الثانية (20-14)`).toBe(rep.regions[1]!.outSha256);
        expect(rep.regions[2]!.reason, `${rep.caseId} سبب رفض الخلفية (20-14)`).toBe('ring-insufficient');
      }
    }
  }, 300000);

  it('mutation-verification: نسخة العطلة المحرَّفة (بصمة/مسار حالة/بقايا) تصطدم بإعادة الحساب الحية', async () => {
    const live = await recomputeGoldenOnce();

    // (أ) تلاعب بصمة: بصمة مخرج الفئة 1 (BC-01:b1) تُستبدل — إعادة الحساب تصطدم
    const shaTampered = structuredClone(GOLDEN);
    shaTampered.representatives[0]!.regions[0]!.outSha256 = 'ab'.repeat(32);
    const shaMisses = collectMismatches(shaTampered, live);
    expect(shaMisses.length).toBeGreaterThan(0);
    expect(shaMisses.some((m) => m.includes('BC-01:b1.outSha256'))).toBe(true);

    // (ب) قلب مسار حالة: مسار الفئة 12 (BG-05 الرفض) يُقلب مسطحاً — التصنيف الحي يكذّبه
    const routeTampered = structuredClone(GOLDEN);
    const rep12 = routeTampered.representatives.find((r) => r.category === 12)!;
    rep12.route = 'flat-fill';
    const routeMisses = collectMismatches(routeTampered, live);
    expect(routeMisses.length).toBeGreaterThan(0);
    expect(routeMisses.some((m) => m.includes('BG-05:sfx.route'))).toBe(false); // مسارات المناطق لم تُحرّف
    expect(routeMisses.some((m) => m.includes('فئة 12.route'))).toBe(true); // مسار الحالة يكذّبه الحي

    // (ج) بقايا 0→قيمة: قراءة بقايا الفئة 22 (BG-20 المسطّح الصفرية) تُحرَّف — القياس الحي يصطدم
    const residualTampered = structuredClone(GOLDEN);
    const rep22 = residualTampered.representatives.find((r) => r.category === 22)!;
    rep22.regions[0]!.regionStats.residualCount = 7;
    const residualMisses = collectMismatches(residualTampered, live);
    expect(residualMisses.length).toBeGreaterThan(0);
    expect(residualMisses.some((m) => m.includes('BG-20:outside-bubble.residualCount'))).toBe(true);

    // (د) بصمة ختامية شاملة: originalUntouchedSha256 لفئة 17 تُحرَّف — الثابت الشامل يشتعل
    const origTampered = structuredClone(GOLDEN);
    const rep17 = origTampered.representatives.find((r) => r.category === 17)!;
    rep17.originalUntouchedSha256 = 'cd'.repeat(32);
    const origMisses = collectMismatches(origTampered, live);
    expect(origMisses.some((m) => m.includes('فئة 17.originalUntouchedSha256'))).toBe(true);
  }, 300000);

  it('originals-hash-invariant: بصمات ملفات العطلات الأربع (وسخ ونظيف) لم تتغير بعد التشغيلة كلها', () => {
    for (const [corpus, manifest] of Object.entries(MANIFESTS) as Array<[CorpusName, CorpusManifestBase]>) {
      for (const c of manifest.cases) {
        const cleanPage = cleanFileOf(corpus, c as { page: string; clean?: string });
        expect(sha256File(join(CORPUS_DIRS[corpus], c.page)), `${c.caseId} corpus dirty file untouched`).toBe(CORPUS_FILE_SHAS.get(`${corpus}/${c.page}`));
        expect(sha256File(join(CORPUS_DIRS[corpus], cleanPage)), `${c.caseId} corpus clean file untouched`).toBe(CORPUS_FILE_SHAS.get(`${corpus}/${cleanPage}`));
        expect(sha256File(join(CORPUS_DIRS[corpus], c.page)), `${c.caseId} still matches manifest`).toBe(c.pageSha256);
      }
    }
  });
});
