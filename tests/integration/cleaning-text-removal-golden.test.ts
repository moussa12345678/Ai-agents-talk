// ═══════════════════════════════════════════════════════════════════════════
// العطلة الذهبية لمحرك إزالة النص — STAGE 05 · PHASE 10 (FR-T5-001 · صف 10 · I09)
//
// البنية: tests/fixtures/cleaning/text-removal-golden.json تحمل 31 بصمة sha256
// فوق بايتات RGBA الخام للمخرج الكامل (قبل أي ترميز — قانون P08: حاوية PNG لا
// تُثبَّت أبداً) لكل مناطق عطلة tests/fixtures/corpus/text-removal/ (14 حالة)،
// مولَّدة بتمريرتين متطابقتين بتّياً (scripts/gen-text-removal-golden.mjs —
// التقييم كله مرتين). هذه التشغيلة تعيد بناء نفس السلسلة عبر المحرك الحي
// (فك الصفحات بsharp → buildZoneMaskFromGeometry من مدخل البيان → القلب
// runTextRemovalCore بfillMode='ink' مع توالي المناطق على الصورة المتطورّة —
// نفس نمط المولّد ومولّد الأدلة حرفياً) وتطالب بتطابق كل بصمة ومسار وعدّاد
// تعبئة، ثم تثبّت نطاقات البيان (بقايا/خارج-المنطقة) والرفض الأمين TR-07
// (needs-cloud مُثبَّت ذهبياً: الصورة تعود كما دخلت بتّياً).
//
// حارس الإصدارات (tripwire): إصدارات المحركين الحية + إصدار بيان العطلة +
// إصدارَا sharp/libvips يجب أن تطابق العطلة حرفياً — أي انزياح ⇒ «regenerate
// the golden» (لا تخطّي أبداً — skip-less). المسار السحابي (cloud-dispatch)
// خارج البصمات عمداً (صف 33) — العطلة للمسار التقليدي الحتمي حصراً.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { RegionType } from '@shared/domain/types';
import { TEXT_REMOVAL_ENGINE_VERSION } from '@shared/cleaning/textRemoval';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import type { RgbaImage } from '@shared/cleaning/traditional';
import { buildZoneMaskFromGeometry, runTextRemovalCore } from '@main/services/cleaning/textRemoval';
import type { TextRemovalCoreResult } from '@main/services/cleaning/textRemoval';
import { countResidual, countOutsideDiff, maxChannelErr } from '../helpers/imageMetrics';
import type { MaskLike } from '../helpers/imageMetrics';

// ── العطلة والبيان ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'text-removal');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'text-removal-golden.json');

interface CorpusRegion {
  regionId: string;
  regionType: RegionType;
  bbox: [number, number, number, number];
  polygon: number[][] | null;
  locked: boolean;
  expectRoute: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  asserts: {
    residualTol: number | null;
    residualMaxCount: number | null;
    outsideDiffExact: boolean | null;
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
  regions: CorpusRegion[];
}

interface CorpusManifest {
  version: number;
  caseCount: number;
  cases: CorpusCase[];
}

interface GoldenRegion {
  regionId: string;
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  outRgbaSha256: string;
  affectedPx: number;
  residualCount: number;
  outsideDiffCount: number;
  maxChannelErr: number;
  deterministic: boolean;
}

interface Golden {
  version: number;
  generatedAt: string;
  sharpVersion: string;
  vipsVersion: string;
  engineVersion: number;
  traditionalEngineVersion: number;
  corpusManifestVersion: number;
  caseCount: number;
  regionCount: number;
  note: string;
  cases: Array<{ caseId: string; regions: GoldenRegion[] }>;
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;

/** الترتيب الحرفي المتوقع — مرآة المولّد (حماية من انزياح الترتيب). */
const EXPECTED_CASE_ORDER = [
  'TR-01', 'TR-02', 'TR-03', 'TR-04', 'TR-05', 'TR-06', 'TR-07',
  'TR-08', 'TR-09', 'TR-10', 'TR-11', 'TR-12', 'TR-13', 'TR-14',
];

/** لقطة بصمات ملفات الوسخ قبل أي شيء — قانون عدم التخريب للعطلة نفسها. */
const DIRTY_FILE_SHAS = new Map<string, string>(
  MANIFEST.cases.map((c) => [c.caseId, createHash('sha256').update(readFileSync(join(CORPUS_DIR, c.page))).digest('hex')]),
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

/** نتيجة إعادة الحساب لمنطقة واحدة — نفس حقول العطلة قياساً. */
interface RecomputedRegion {
  regionId: string;
  route: TextRemovalCoreResult['route'];
  outRgbaSha256: string;
  affectedPx: number;
  residualCount: number;
  outsideDiffCount: number;
  maxChannelErr: number;
  zonePx: number;
}

/**
 * إعادة بناء السلسلة كاملة عبر المحرك الحي — مرآة حرفية للمولّد: لكل حالة تُفكّ
 * صفحتا الوسخ والنظيف، وتتوالى المناطق على الصورة المتطورّة (كل منطقة تبني قناعها
 * من مدخل البيان عبر buildZoneMaskFromGeometry ثم تشغّل القلب بfillMode='ink').
 */
async function recomputeGolden(): Promise<Map<string, RecomputedRegion>> {
  const out = new Map<string, RecomputedRegion>();
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgba(join(CORPUS_DIR, c.page));
    const clean = await decodeRgba(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png')));
    expect(dirty.width).toBe(c.width);
    expect(dirty.height).toBe(c.height);
    let cur: RgbaImage = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };
    for (const region of c.regions) {
      const geo = {
        regionId: region.regionId,
        regionType: region.regionType,
        bbox: { x: region.bbox[0]!, y: region.bbox[1]!, w: region.bbox[2]!, h: region.bbox[3]! },
        polygon: region.polygon,
        locked: region.locked,
      };
      const zone = buildZoneMaskFromGeometry(geo, cur.width, cur.height);
      const input = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const result = await runTextRemovalCore({ image: input, zone, fillMode: 'ink', regionType: region.regionType });
      const tol = region.asserts.residualTol === null ? 8 : region.asserts.residualTol;
      const maskLike = zone as MaskLike;
      let zonePx = 0;
      for (let i = 0; i < zone.data.length; i++) if (zone.data[i] === 255) zonePx++;
      out.set(region.regionId, {
        regionId: region.regionId,
        route: result.route,
        outRgbaSha256: sha256Rgba(new Uint8Array(result.out.rgba)),
        affectedPx: result.affectedPx,
        residualCount: countResidual(new Uint8Array(result.out.rgba), clean.rgba, maskLike, tol),
        outsideDiffCount: countOutsideDiff(new Uint8Array(result.out.rgba), input.rgba, maskLike),
        maxChannelErr: maxChannelErr(new Uint8Array(result.out.rgba), clean.rgba, maskLike),
        zonePx,
      });
      cur = result.out;
    }
  }
  return out;
}

/** خريطة المناطق من العطلة — regionId ⇒ (caseId, goldenRegion, manifestRegion). */
function goldenRegionIndex(): Map<string, { caseId: string; golden: GoldenRegion; manifest: CorpusRegion }> {
  const idx = new Map<string, { caseId: string; golden: GoldenRegion; manifest: CorpusRegion }>();
  for (let i = 0; i < MANIFEST.cases.length; i++) {
    const mCase = MANIFEST.cases[i]!;
    const gCase = GOLDEN.cases[i]!;
    for (let j = 0; j < mCase.regions.length; j++) {
      idx.set(mCase.regions[j]!.regionId, {
        caseId: mCase.caseId,
        golden: gCase.regions[j]!,
        manifest: mCase.regions[j]!,
      });
    }
  }
  return idx;
}

describe('التنظيف: عطلة إزالة النص الذهبية — بصمات خام + نطاقات + رفض أمين مُثبَّت (FR-T5-001)', () => {
  it('fixture-shape-and-live-stamps: البنية والإصدارات الحية وسلسلة العطلة وترتيب الحالات — تطابق حرفي بلا تخطٍّ', async () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.generatedAt).toBe('P10 fixed-stamp (deterministic — no live clock)');
    expect(GOLDEN.caseCount).toBe(14);
    expect(GOLDEN.regionCount).toBe(31);
    expect(GOLDEN.note).toContain('raw-RGBA law');
    expect(GOLDEN.note).toContain('cloud path NEVER fingerprint-pinned (row 33)');

    // دبابيس الإصدارات الحية — المحرك والعقد والبيان
    expect(GOLDEN.engineVersion).toBe(TEXT_REMOVAL_ENGINE_VERSION);
    expect(GOLDEN.engineVersion).toBe(1);
    expect(GOLDEN.traditionalEngineVersion).toBe(TRADITIONAL_ENGINE_VERSION);
    expect(GOLDEN.corpusManifestVersion).toBe(MANIFEST.version);
    expect(MANIFEST.caseCount).toBe(14);

    // حارس المكتبات (tripwire): انزياح sharp/libvips يكسر البصمات الخام ⇒ إعادة توليد
    expect(GOLDEN.sharpVersion, 'sharp version drift — regenerate the golden (node scripts/gen-text-removal-golden.mjs)').toBe(sharp.versions.sharp);
    expect(GOLDEN.vipsVersion, 'libvips version drift — regenerate the golden (node scripts/gen-text-removal-golden.mjs)').toBe(sharp.versions.vips);

    // سلسلة العطلة: بصمات القرص = بصمات البيان حرفياً (وسخ ونظيف لكل حالة)
    for (const c of MANIFEST.cases) {
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} dirty`).toBe(c.pageSha256);
      expect(sha256File(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png'))), `${c.caseId} clean`).toBe(c.cleanSha256);
    }

    // حرّاس الترتيب والشكل: TR-01..TR-14 متسلسلة، regionIds بترتيب البيان،
    // كل بصمة سداسية سليمة وكل منطقة حتمية
    expect(GOLDEN.cases.map((c) => c.caseId)).toEqual(EXPECTED_CASE_ORDER);
    let total = 0;
    for (let i = 0; i < MANIFEST.cases.length; i++) {
      const mCase = MANIFEST.cases[i]!;
      const gCase = GOLDEN.cases[i]!;
      expect(gCase.regions.map((r) => r.regionId), mCase.caseId).toEqual(mCase.regions.map((r) => r.regionId));
      for (const g of gCase.regions) {
        total++;
        expect(g.outRgbaSha256, g.regionId).toMatch(/^[0-9a-f]{64}$/);
        expect(g.deterministic, g.regionId).toBe(true);
      }
    }
    expect(total).toBe(31);
  }, 90000);

  it('golden-hashes: كل منطقة تُعاد حسابها عبر المحرك الحي ⇒ بصمة sha256 ومسار وعدّاد تعبئة مطابقون', async () => {
    const recomputed = await recomputeGolden();
    const idx = goldenRegionIndex();
    expect(recomputed.size).toBe(31);
    for (const [regionId, r] of recomputed) {
      const { golden, manifest } = idx.get(regionId)!;
      expect(r.route, `${regionId} route`).toBe(golden.route);
      expect(r.route, `${regionId} route vs manifest`).toBe(manifest.expectRoute);
      expect(r.outRgbaSha256, `${regionId} outRgbaSha256`).toBe(golden.outRgbaSha256);
      expect(r.affectedPx, `${regionId} affectedPx`).toBe(golden.affectedPx);
    }

    // الرفض الأمين مُثبَّت ذهبياً: TR-07 يرفض needs-cloud بلا أي تعديل —
    // بصمة المخرج = بصمة مدخله الحرفية (الصفحة الوسخة المفكوكة كما هي)
    const tr07 = idx.get('TR-07:r1')!;
    expect(tr07.golden.route).toBe('needs-cloud');
    expect(tr07.golden.affectedPx).toBe(0);
    const tr07Dirty = await decodeRgba(join(CORPUS_DIR, MANIFEST.cases.find((c) => c.caseId === 'TR-07')!.page));
    expect(recomputed.get('TR-07:r1')!.outRgbaSha256).toBe(sha256Rgba(tr07Dirty.rgba));
  }, 90000);

  it('bands-and-measurements: نطاقات البيان — بقايا صفر للمسطّح، كسر التدرج ضمن النطاق، وخارج-المنطقة صفري حرفياً', async () => {
    const recomputed = await recomputeGolden();
    const idx = goldenRegionIndex();
    for (const [regionId, r] of recomputed) {
      const { golden, manifest, caseId } = idx.get(regionId)!;
      // القياسات المعاد حسابها = قيم العطلة حرفياً (البصمة تمتد للقياسات لا الهاش وحده)
      expect(r.residualCount, `${caseId}/${regionId} residualCount`).toBe(golden.residualCount);
      expect(r.outsideDiffCount, `${caseId}/${regionId} outsideDiffCount`).toBe(golden.outsideDiffCount);
      expect(r.maxChannelErr, `${caseId}/${regionId} maxChannelErr`).toBe(golden.maxChannelErr);

      // خارج القناع: تطابق بتّي تام — المحرك لا يلمس إلا منطقته (قانون صارم)
      expect(r.outsideDiffCount, `${caseId}/${regionId} touched outside its zone`).toBe(0);

      if (manifest.expectRoute === 'flat-fill') {
        expect(manifest.asserts.residualMaxCount).toBe(0);
        expect(r.residualCount, `${caseId}/${regionId} flat residual`).toBeLessThanOrEqual(manifest.asserts.residualMaxCount!);
      }
      if (manifest.expectRoute === 'gradient-fill') {
        expect(r.zonePx).toBeGreaterThan(0);
        const frac = r.residualCount / r.zonePx;
        expect(
          frac,
          `${caseId}/${regionId} gradient residual frac ${(frac * 100).toFixed(3)}% > ${(manifest.asserts.gradientResidualMaxFrac! * 100).toFixed(1)}%`,
        ).toBeLessThanOrEqual(manifest.asserts.gradientResidualMaxFrac!);
      }
      if (manifest.expectRoute === 'needs-cloud') {
        // الرفض الأمين: بلا تعبئة والبقايا داخل القناع شهادة (الحبر باقٍ فعلاً)
        expect(r.affectedPx, `${caseId}/${regionId} refusal affectedPx`).toBe(0);
        expect(r.residualCount, `${caseId}/${regionId} refusal must leave ink`).toBeGreaterThan(0);
      }
    }
  }, 90000);

  it('double-run-determinism-subset: تشغيلتان مستقلتان ⇒ بايت-ببايت للعينة الممثلة (TR-01/TR-05/TR-10/TR-14:r1)', async () => {
    const subset: Array<{ caseId: string; regionId: string }> = [
      { caseId: 'TR-01', regionId: 'TR-01:r1' },
      { caseId: 'TR-05', regionId: 'TR-05:r1' },
      { caseId: 'TR-10', regionId: 'TR-10:r1' },
      { caseId: 'TR-14', regionId: 'TR-14:r1' },
    ];
    for (const { caseId, regionId } of subset) {
      const mCase = MANIFEST.cases.find((c) => c.caseId === caseId)!;
      const region = mCase.regions.find((r) => r.regionId === regionId)!;
      const geo = {
        regionId: region.regionId,
        regionType: region.regionType,
        bbox: { x: region.bbox[0]!, y: region.bbox[1]!, w: region.bbox[2]!, h: region.bbox[3]! },
        polygon: region.polygon,
        locked: region.locked,
      };
      // فكّان مستقلان للصفحة — بناء مستقل × تشغيلتان ⇒ مخرجات متطابقة بتّياً
      const dirtyA = await decodeRgba(join(CORPUS_DIR, mCase.page));
      const dirtyB = await decodeRgba(join(CORPUS_DIR, mCase.page));
      const runA = await runTextRemovalCore({
        image: dirtyA,
        zone: buildZoneMaskFromGeometry(geo, dirtyA.width, dirtyA.height),
        fillMode: 'ink',
        regionType: region.regionType,
      });
      const runB = await runTextRemovalCore({
        image: dirtyB,
        zone: buildZoneMaskFromGeometry(geo, dirtyB.width, dirtyB.height),
        fillMode: 'ink',
        regionType: region.regionType,
      });
      expect(sha256Rgba(new Uint8Array(runA.out.rgba)), `${regionId} double-run`).toBe(sha256Rgba(new Uint8Array(runB.out.rgba)));
      expect(runA.route).toBe(runB.route);
      expect(runA.affectedPx).toBe(runB.affectedPx);
      // والتشغيلتان معاً تطابقان بصمة العطلة
      const golden = GOLDEN.cases.find((c) => c.caseId === caseId)!.regions.find((r) => r.regionId === regionId)!;
      expect(sha256Rgba(new Uint8Array(runA.out.rgba)), `${regionId} vs golden`).toBe(golden.outRgbaSha256);
    }
  }, 90000);

  it('originals-hash-invariant: بصمات ملفات العطلة الوسخة لم تتغير بعد التشغيلة كلها', () => {
    for (const c of MANIFEST.cases) {
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} corpus dirty file untouched`).toBe(DIRTY_FILE_SHAS.get(c.caseId));
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} still matches manifest`).toBe(c.pageSha256);
    }
  });
});
