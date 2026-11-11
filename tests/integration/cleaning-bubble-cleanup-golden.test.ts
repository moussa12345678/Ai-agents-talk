// ═══════════════════════════════════════════════════════════════════════════
// العطلة الذهبية لمحرك تنظيف الفقاعات — STAGE 05 · PHASE 11 (FR-T5-002 · صف 11 · K09)
//
// البنية: tests/fixtures/cleaning/bubble-cleanup-golden.json تحمل بصمات sha256
// فوق بايتات RGBA الخام للمدخل والمخرج (قبل أي ترميز — قانون P08: حاوية PNG لا
// تُثبَّت أبداً) لكل فقاعات عطلة tests/fixtures/corpus/bubble-cleanup/ (10 حالات
// / 11 فقاعة — تعداد المسارات المجمد: 9 flat + 1 gradient (BC-09) + 1
// needs-cloud (BC-10))، مولَّدة بتمريرتين متطابقتين بتّياً
// (scripts/gen-bubble-cleanup-golden.mjs). هذه التشغيلة تعيد بناء نفس السلسلة
// عبر المحرك الحي (فك الصفحات بsharp → buildBubbleZoneMask من هندسة البيان →
// القلب runBubbleCleanupCore بfillMode='ink' مع توالي الفقاعات على الصورة
// المتطورّة — نفس نمط المولّد حرفياً، وتشغيلتان مستقلتان لكل فقاعة كبرهان
// حتمية داخل التمريرة) وتقيس مناطق القياس عبر التوءم النقي
// tests/helpers/bubbleZones.ts (computeBubbleZones — الرياضيات المجمدة 11-15/
// 11-16) ومقاييس tests/helpers/imageMetrics.ts — فتثبت اتساق المرايا الأربع
// (المولّد/التقييم المضمّن/المساعدان/هذه التشغيلة) بتّياً، وتطالب بتطابق كل
// بصمة ومسار وعدّاد (12 حقلاً لكل فقاعة)، ثم تثبّت نطاقات البيان (صفر بقايا
// وصفر مساس للحلقة/الذيل/الخارجية للمسطّح، كسر التدرج ≤ 0.5%) والرفض الأمين
// BC-10 من الطرفين (المسار السحابي خارج البصمات عمداً — صف 33).
//
// حارس الإصدارات (tripwire): إصدارا المحركين الحيين + إصدار بيان العطلة +
// إصدارَا sharp/libvips يجب أن تطابق العطلة حرفياً — أي انزياح ⇒ «regenerate
// the golden» (لا تخطٍّ أبداً — skip-less). وتثبيت التلاعب: نسخة عميقة
// محرَّفة القيمة من أي نوع (بصمة/قلب مسار/بقايا 0→1) يجب أن يصطدم بإعادة
// الحساب الحية — العطلة حارس حي لا رقم أرشيفي.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { RegionType } from '@shared/domain/types';
import { BUBBLE_CLEANUP_ENGINE_VERSION } from '@shared/cleaning/bubbleCleanup';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import type { RgbaImage } from '@shared/cleaning/traditional';
import { buildBubbleZoneMask, runBubbleCleanupCore } from '@main/services/cleaning/bubbleCleanup';
import type { BubbleCleanupCoreResult } from '@main/services/cleaning/bubbleCleanup';
import { computeBubbleZones, countZonePixels } from '../helpers/bubbleZones';
import { countResidual, countOutsideDiff, maxChannelErr } from '../helpers/imageMetrics';
import type { MaskLike } from '../helpers/imageMetrics';

// ── العطلة والبيان ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'bubble-cleanup');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'bubble-cleanup-golden.json');

interface CorpusBubble {
  bubbleId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  bubblePolygon: number[][];
  borderWidth: number;
  tailPolygon: number[][] | null;
  interiorKind: string;
  expectRoute: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  asserts: {
    residualTol: number | null;
    residualMaxCount: number | null;
    gradientResidualMaxFrac: number | null;
  };
}

interface CorpusCase {
  caseId: string;
  page: string;
  width: number;
  height: number;
  pageSha256: string;
  cleanSha256: string;
  bubbles: CorpusBubble[];
}

interface CorpusManifest {
  version: number;
  caseCount: number;
  bubbleCount: number;
  cases: CorpusCase[];
}

interface GoldenBubble {
  bubbleId: string;
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  inRgbaSha256: string;
  outRgbaSha256: string;
  affectedPx: number;
  inkPx: number;
  residualCount: number;
  exteriorDiffCount: number;
  ringDiffCount: number;
  tailDiffCount: number;
  maxChannelErr: number;
  zonePx: number;
  deterministic: boolean;
}

interface Golden {
  version: number;
  engineVersion: number;
  traditionalEngineVersion: number;
  corpusManifestVersion: number;
  sharpVersion: string;
  vipsVersion: string;
  caseCount: number;
  bubbleCount: number;
  cases: Array<{ caseId: string; bubbles: GoldenBubble[] }>;
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;

/** الترتيب الحرفي المتوقع — مرآة المولّد (حماية من انزياح الترتيب). */
const EXPECTED_CASE_ORDER = ['BC-01', 'BC-02', 'BC-03', 'BC-04', 'BC-05', 'BC-06', 'BC-07', 'BC-08', 'BC-09', 'BC-10'];

/** لقطة بصمات ملفات العطلة (وسخ + نظيف) قبل أي شيء — قانون عدم التخريب. */
const CORPUS_FILE_SHAS = new Map<string, string>(
  MANIFEST.cases.flatMap((c) => [
    [c.page, createHash('sha256').update(readFileSync(join(CORPUS_DIR, c.page))).digest('hex')] as const,
    [
      c.page.replace(/\.png$/, '.clean.png'),
      createHash('sha256').update(readFileSync(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png')))).digest('hex'),
    ] as const,
  ]),
);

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

/** منطقة Uint8Array → MaskLike لمقاييس imageMetrics. */
function asMask(data: Uint8Array, width: number, height: number): MaskLike {
  return { width, height, data };
}

/** قلب منطقة (255↔0) — عدّ الاختلافات داخل منطقة عبر countOutsideDiff على المقلوب. */
function invertZone(z: Uint8Array): Uint8Array {
  const out = new Uint8Array(z.length);
  for (let i = 0; i < z.length; i++) out[i] = z[i] === 255 ? 0 : 255;
  return out;
}

/** نتيجة إعادة الحساب لفقاعة واحدة — نفس حقول العطلة قياساً (12 حقلاً). */
interface RecomputedBubble {
  bubbleId: string;
  route: BubbleCleanupCoreResult['route'];
  inRgbaSha256: string;
  outRgbaSha256: string;
  affectedPx: number;
  inkPx: number;
  residualCount: number;
  exteriorDiffCount: number;
  ringDiffCount: number;
  tailDiffCount: number;
  maxChannelErr: number;
  zonePx: number;
  deterministic: boolean;
}

/**
 * إعادة بناء السلسلة كاملة عبر المحرك الحي — مرآة حرفية للمولّد: لكل حالة تُفكّ
 * صفحتا الوسخ والنظيف، وتتوالى الفقاعات على الصورة المتطورّة (كل فقاعة تبني قناع
 * المحرك من هندسة البيان عبر buildBubbleZoneMask ثم تشغّل القلب مرتين على
 * نسختين مستقلتين — برهان الحتمية داخل التمريرة) وتُقاس مناطق القياس من أرضية
 * حقيقة البيان عبر التوءم النقي computeBubbleZones (11-16: الجوف ضد الزوج
 * النظيف؛ الحلقة/الذيل/الخارجية ضد مدخل الفقاعة عند تلك النقطة في السلسلة —
 * لـ BC-02:b2 هذا هو الوسخ بعد b1). النتيجة تُخزَّن مرة (حتمية بتّياً).
 */
let RECOMPUTED_CACHE: Map<string, RecomputedBubble> | null = null;
async function recomputeGoldenOnce(): Promise<Map<string, RecomputedBubble>> {
  if (RECOMPUTED_CACHE !== null) return RECOMPUTED_CACHE;
  const out = new Map<string, RecomputedBubble>();
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgba(join(CORPUS_DIR, c.page));
    const clean = await decodeRgba(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png')));
    expect(dirty.width, `${c.caseId} dirty dims`).toBe(c.width);
    expect(dirty.height, `${c.caseId} dirty dims`).toBe(c.height);
    expect(clean.width, `${c.caseId} clean dims`).toBe(c.width);
    expect(clean.height, `${c.caseId} clean dims`).toBe(c.height);
    let cur: RgbaImage = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };
    for (const bubble of c.bubbles) {
      const geo = {
        regionId: bubble.bubbleId,
        regionType: bubble.regionType,
        bbox: { x: bubble.bbox[0]!, y: bubble.bbox[1]!, w: bubble.bbox[2]!, h: bubble.bbox[3]! },
        polygon: bubble.bubblePolygon,
        locked: false,
      };
      const zone = buildBubbleZoneMask(geo, cur.width, cur.height);
      expect(zone, `${bubble.bubbleId}: مضلع البيان ≥ 3 رؤوس (قانون 11-2)`).not.toBeNull();
      // تشغيلتان على نسختين مستقلتين من مدخل الفقاعة — برهان الحتمية
      const inputA = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inputB = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const r1 = await runBubbleCleanupCore({ image: inputA, zone: zone!, fillMode: 'ink', regionType: bubble.regionType });
      const r2 = await runBubbleCleanupCore({ image: inputB, zone: zone!, fillMode: 'ink', regionType: bubble.regionType });
      const outSha1 = sha256Rgba(new Uint8Array(r1.out.rgba));
      const outSha2 = sha256Rgba(new Uint8Array(r2.out.rgba));
      const deterministic = r1.route === r2.route && outSha1 === outSha2 && r1.affectedPx === r2.affectedPx;
      // مناطق القياس من أرضية حقيقة البيان (لا من قناع المحرك) — التوءم النقي
      const zones = computeBubbleZones(
        { bubblePolygon: bubble.bubblePolygon, borderWidth: bubble.borderWidth, tailPolygon: bubble.tailPolygon ?? null },
        cur.width,
        cur.height,
      );
      const outRgba = new Uint8Array(r1.out.rgba);
      const tol = bubble.asserts.residualTol === null ? 8 : bubble.asserts.residualTol;
      out.set(bubble.bubbleId, {
        bubbleId: bubble.bubbleId,
        route: r1.route,
        inRgbaSha256: sha256Rgba(inputA.rgba),
        outRgbaSha256: outSha1,
        affectedPx: r1.affectedPx,
        inkPx: r1.inkPx,
        residualCount: countResidual(outRgba, clean.rgba, asMask(zones.interior, cur.width, cur.height), tol),
        // الخارجية = الصفحة ∖ الجوف (11-15): عدّ الاختلاف خارج قناع الجوف
        exteriorDiffCount: countOutsideDiff(outRgba, inputA.rgba, asMask(zones.interior, cur.width, cur.height)),
        // الحلقة والذيل: عدّ الاختلاف داخل المنطقة عبر قلبها
        ringDiffCount: countOutsideDiff(outRgba, inputA.rgba, asMask(invertZone(zones.ring), cur.width, cur.height)),
        tailDiffCount: countOutsideDiff(outRgba, inputA.rgba, asMask(invertZone(zones.tail), cur.width, cur.height)),
        maxChannelErr: maxChannelErr(outRgba, clean.rgba, asMask(zones.interior, cur.width, cur.height)),
        zonePx: countZonePixels(zones.interior),
        deterministic,
      });
      cur = r1.out; // السلسلة: مخرج هذه الفقاعة مدخل التالية
    }
  }
  RECOMPUTED_CACHE = out;
  return out;
}

/** جامع الانحرافات: يقارن عطلةً (أو نسخة محرَّفة منها) ضد إعادة الحساب الحية. */
function collectMismatches(goldenLike: Golden, recomputed: Map<string, RecomputedBubble>): string[] {
  const out: string[] = [];
  for (const gCase of goldenLike.cases) {
    for (const g of gCase.bubbles) {
      const r = recomputed.get(g.bubbleId);
      if (r === undefined) {
        out.push(`${g.bubbleId}: مفقودة من إعادة الحساب`);
        continue;
      }
      const fields: Array<readonly [string, unknown, unknown]> = [
        ['route', r.route, g.route],
        ['inRgbaSha256', r.inRgbaSha256, g.inRgbaSha256],
        ['outRgbaSha256', r.outRgbaSha256, g.outRgbaSha256],
        ['affectedPx', r.affectedPx, g.affectedPx],
        ['inkPx', r.inkPx, g.inkPx],
        ['residualCount', r.residualCount, g.residualCount],
        ['exteriorDiffCount', r.exteriorDiffCount, g.exteriorDiffCount],
        ['ringDiffCount', r.ringDiffCount, g.ringDiffCount],
        ['tailDiffCount', r.tailDiffCount, g.tailDiffCount],
        ['maxChannelErr', r.maxChannelErr, g.maxChannelErr],
        ['zonePx', r.zonePx, g.zonePx],
        ['deterministic', r.deterministic, g.deterministic],
      ];
      for (const [name, live, pinned] of fields) {
        if (live !== pinned) out.push(`${g.bubbleId}.${name}: live=${String(live)} ≠ pinned=${String(pinned)}`);
      }
    }
  }
  return out;
}

describe('التنظيف: عطلة تنظيف الفقاعات الذهبية — بصمات خام + نطاقات + رفض أمين مُثبَّت (FR-T5-002)', () => {
  it('fixture-shape-and-live-stamps: البنية والإصدارات الحية وترتيب الحالات وتعداد المسارات — تطابق حرفي بلا تخطٍّ', () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.caseCount).toBe(10);
    expect(GOLDEN.bubbleCount).toBe(11);

    // دبابيس الإصدارات الحية — المحركان والعقد والبيان
    expect(GOLDEN.engineVersion).toBe(BUBBLE_CLEANUP_ENGINE_VERSION);
    expect(GOLDEN.engineVersion).toBe(1);
    expect(GOLDEN.traditionalEngineVersion).toBe(TRADITIONAL_ENGINE_VERSION);
    expect(GOLDEN.corpusManifestVersion).toBe(MANIFEST.version);
    expect(MANIFEST.caseCount).toBe(10);
    expect(MANIFEST.bubbleCount).toBe(11);

    // حارس المكتبات (tripwire): انزياح sharp/libvips يكسر البصمات الخام ⇒ إعادة توليد
    expect(GOLDEN.sharpVersion, 'sharp version drift — regenerate the golden (node scripts/gen-bubble-cleanup-golden.mjs)').toBe(sharp.versions.sharp);
    expect(GOLDEN.vipsVersion, 'libvips version drift — regenerate the golden (node scripts/gen-bubble-cleanup-golden.mjs)').toBe(sharp.versions.vips);

    // حرّاس الترتيب والشكل: BC-01..BC-10 متسلسلة، bubbleIds بترتيب البيان بلا
    // تكرار، كل بصمة سداسية سليمة، وكل فقاعة حتمية — وتعداد المسارات المجمد
    expect(GOLDEN.cases.map((c) => c.caseId)).toEqual(EXPECTED_CASE_ORDER);
    const seen = new Set<string>();
    const routes: Record<string, number> = {};
    let total = 0;
    for (let i = 0; i < MANIFEST.cases.length; i++) {
      const mCase = MANIFEST.cases[i]!;
      const gCase = GOLDEN.cases[i]!;
      expect(gCase.bubbles.map((b) => b.bubbleId), mCase.caseId).toEqual(mCase.bubbles.map((b) => b.bubbleId));
      for (const g of gCase.bubbles) {
        total++;
        expect(seen.has(g.bubbleId), `bubbleId مكرر: ${g.bubbleId}`).toBe(false);
        seen.add(g.bubbleId);
        expect(g.inRgbaSha256, `${g.bubbleId} inRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
        expect(g.outRgbaSha256, `${g.bubbleId} outRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
        expect(g.deterministic, `${g.bubbleId} deterministic`).toBe(true);
        routes[g.route] = (routes[g.route] ?? 0) + 1;
      }
    }
    expect(total).toBe(11); // 11 فقاعة بلا تكرار
    expect(routes).toEqual({ 'flat-fill': 9, 'gradient-fill': 1, 'needs-cloud': 1 }); // تعداد المسارات المجمد
  }, 90000);

  it('corpus-integrity-chain: بصمات القرص = بصمات البيان حرفياً (وسخ ونظيف لكل حالة)', () => {
    for (const c of MANIFEST.cases) {
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} dirty`).toBe(c.pageSha256);
      expect(sha256File(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png'))), `${c.caseId} clean`).toBe(c.cleanSha256);
    }
  }, 90000);

  it('golden-hashes: كل فقاعة تُعاد حسابها عبر المحرك الحي ⇒ 12 حقلاً مطابقة والسلسلة مختومة', async () => {
    const recomputed = await recomputeGoldenOnce();
    expect(recomputed.size).toBe(11);
    // العطلة السليمة: صفر انحراف عبر كل الحقول (البصمات والمسارات والعدادات)
    expect(collectMismatches(GOLDEN, recomputed)).toEqual([]);

    // ختم السلسلة (BC-02 ذات الفقرتين): مخرج b1 = مدخل b2 بتّياً — توالي
    // الفقاعات على الصورة المتطورّة كما ولّدها المولّد
    const bc02 = GOLDEN.cases.find((c) => c.caseId === 'BC-02')!;
    expect(bc02.bubbles[1]!.inRgbaSha256).toBe(bc02.bubbles[0]!.outRgbaSha256);
  }, 90000);

  it('bands-and-both-ways: مسطّح = صفر بقايا وصفر مساس؛ التدرج ضمن الكسر؛ وBC-10 يرفض من الطرفين (11-15)', async () => {
    const recomputed = await recomputeGoldenOnce();
    for (const c of MANIFEST.cases) {
      for (const bubble of c.bubbles) {
        const r = recomputed.get(bubble.bubbleId)!;
        const tag = `${c.caseId}/${bubble.bubbleId}`;
        if (bubble.expectRoute === 'flat-fill') {
          // المسطّح: تعبئة كاملة النظافة داخل الجوف وصفر مساس خارجه (11-15)
          expect(r.residualCount, `${tag} flat residual`).toBe(0);
          expect(r.ringDiffCount, `${tag} flat ringDiff`).toBe(0);
          expect(r.exteriorDiffCount, `${tag} flat exteriorDiff`).toBe(0);
          expect(r.tailDiffCount, `${tag} flat tailDiff`).toBe(0);
          expect(r.affectedPx, `${tag} flat affected`).toBeGreaterThan(0);
        }
        if (bubble.expectRoute === 'gradient-fill') {
          // التدرج: كسر البقايا داخل الجوف ≤ gradientResidualMaxFrac (0.5%)
          expect(r.zonePx, `${tag} gradient zonePx`).toBeGreaterThan(0);
          const frac = r.residualCount / r.zonePx;
          expect(
            frac,
            `${tag} gradient residual frac ${(frac * 100).toFixed(3)}% > ${((bubble.asserts.gradientResidualMaxFrac ?? 0) * 100).toFixed(1)}%`,
          ).toBeLessThanOrEqual(bubble.asserts.gradientResidualMaxFrac!);
          expect(r.ringDiffCount, `${tag} gradient ringDiff`).toBe(0);
          expect(r.exteriorDiffCount, `${tag} gradient exteriorDiff`).toBe(0);
          expect(r.tailDiffCount, `${tag} gradient tailDiff`).toBe(0);
        }
        if (bubble.expectRoute === 'needs-cloud') {
          // الرفض الأمين مُثبَّت من الطرفين (11-15): صفر أثر وبصمة المخرج = بصمة
          // المدخل — الرفض لا يغيّر الصورة أبداً — والبقايا داخل الجوف شهادة
          // أن الحبر باقٍ فعلاً (رفض صادق لا تعبئة عبثية)
          expect(r.affectedPx, `${tag} refusal affectedPx`).toBe(0);
          expect(r.outRgbaSha256, `${tag} refusal out=in (both ways)`).toBe(r.inRgbaSha256);
          expect(r.ringDiffCount, `${tag} refusal ringDiff`).toBe(0);
          expect(r.exteriorDiffCount, `${tag} refusal exteriorDiff`).toBe(0);
          expect(r.tailDiffCount, `${tag} refusal tailDiff`).toBe(0);
          expect(r.residualCount, `${tag} refusal must leave ink`).toBeGreaterThan(0);
        }
      }
    }
  }, 90000);

  it('mutation-verification: نسخة العطلة المحرَّفة (بصمة/قلب مسار/بقايا 0→1) تصطدم بإعادة الحساب الحية', async () => {
    const recomputed = await recomputeGoldenOnce();

    // (أ) تلاعب بصمة: بصمة مخرج BC-01:b1 تُستبدل — إعادة الحساب تصطدم
    const shaTampered = structuredClone(GOLDEN);
    shaTampered.cases[0]!.bubbles[0]!.outRgbaSha256 = 'ab'.repeat(32);
    const shaMisses = collectMismatches(shaTampered, recomputed);
    expect(shaMisses.length).toBeGreaterThan(0);
    expect(shaMisses.some((m) => m.includes('BC-01:b1.outRgbaSha256'))).toBe(true);

    // (ب) قلب مسار: مسار BC-09:b1 المتدرج يُقلب مسطحاً — التصنيف الحي يكذّبه
    const routeTampered = structuredClone(GOLDEN);
    const bc09 = routeTampered.cases.find((c) => c.caseId === 'BC-09')!;
    bc09.bubbles[0]!.route = 'flat-fill';
    const routeMisses = collectMismatches(routeTampered, recomputed);
    expect(routeMisses.length).toBeGreaterThan(0);
    expect(routeMisses.some((m) => m.includes('BC-09:b1.route'))).toBe(true);

    // (ج) بقايا 0→1: بقايا BC-02:b1 الصفرية تُحوَّل واحداً — القياس الحي يصطدم
    const residualTampered = structuredClone(GOLDEN);
    const bc02 = residualTampered.cases.find((c) => c.caseId === 'BC-02')!;
    bc02.bubbles[0]!.residualCount = 1;
    const residualMisses = collectMismatches(residualTampered, recomputed);
    expect(residualMisses.length).toBeGreaterThan(0);
    expect(residualMisses.some((m) => m.includes('BC-02:b1.residualCount'))).toBe(true);
  }, 90000);

  it('originals-hash-invariant: بصمات ملفات العطلة (وسخ ونظيف) لم تتغير بعد التشغيلة كلها', () => {
    for (const c of MANIFEST.cases) {
      const cleanPage = c.page.replace(/\.png$/, '.clean.png');
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} corpus dirty file untouched`).toBe(CORPUS_FILE_SHAS.get(c.page));
      expect(sha256File(join(CORPUS_DIR, cleanPage)), `${c.caseId} corpus clean file untouched`).toBe(CORPUS_FILE_SHAS.get(cleanPage));
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} still matches manifest`).toBe(c.pageSha256);
    }
  });
});
