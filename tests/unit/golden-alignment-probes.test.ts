// مسبارات المحاذاة الذهبية display↔image↔provider — صف 6 من مصفوفة القبول
// (STAGE 05 · PHASE 06 · P06-E08). العطلة tests/fixtures/cleaning/geometry-golden.json
// يُقرأ بـ readFileSync خارج برنامج tsc (نمط visual-regression)؛ القيم المتوقعة تُعاد
// اشتقاقها من الوحدات الحية مباشرة — والمولّد نفسه (scripts/gen-geometry-golden.mjs)
// يستقي من نفس الوحدات عبر تقييم tsx مزدوج التمرير، فأي انزياح يُلتقط هنا مرتين.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GEOMETRY_VERSION,
  assertValidViewport,
  clipBoxToSource,
  imageBoxToProviderPercent,
  imageToCanvasBox,
  imageToDisplayBox,
  providerPercentToImageBox,
  reAnchorOnCrop,
  reAnchorOnResize,
} from '@shared/cleaning/geometry';
import { CLEANUP_MODEL_VERSION } from '@shared/cleaning/model';
import {
  PROVIDER_DIMS_POLICIES,
  PROVIDER_SPACE_VERSION,
  deriveProviderDimsPlan,
  validateProviderResultDims,
  validateResizedBackDims,
} from '@shared/cleaning/providerSpace';
import type { ProviderFamily } from '@shared/cleaning/providerSpace';
import {
  assertGoldenDeep,
  assertProbeVerdict,
  probeCropReanchor,
  probeDimsGuard,
  probeProviderNeverUi,
  probeProviderTiling,
  probeResizeReanchor,
  probeRoundTrip,
  probeStabilityUnderViewport,
} from '../helpers/geometryProbes';
import type { TolKind } from '../helpers/geometryProbes';

const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'geometry-golden.json');
const GEOM_SRC = join(process.cwd(), 'src', 'shared', 'cleaning', 'geometry.ts');
const PSPACE_SRC = join(process.cwd(), 'src', 'shared', 'cleaning', 'providerSpace.ts');
const GENERATED_AT = 'P06 fixed-stamp (deterministic — no live clock)';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface GoldenCase {
  op: string;
  spaces: string[];
  viewport: { zoom: number; panX: number; panY: number; dpr: number };
  source: { width: number; height: number; contentHash: string };
  input: {
    bbox: Box;
    polygon: number[][] | null;
    crop?: Box & { contentHash: string };
    resize?: { width: number; height: number; contentHash: string };
    family?: string;
  };
  expected: {
    display: Box | null;
    canvas: Box | null;
    crop: { bbox: Box; polygon: number[][] | null; sourceWidth: number; sourceHeight: number } | null;
    percent: Box | null;
    provider: { strategy: string; requestWidth: number; requestHeight: number; tiles: number[][] } | null;
    reanchor: { bbox: Box; polygon: number[][] | null; sourceWidth: number; sourceHeight: number } | null;
  };
  tolerance: TolKind;
  chain: number;
}
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as {
  version: number;
  generatedAt: string;
  modelVersion: string;
  geometryVersion: string;
  providerSpaceVersion: string;
  seed: number;
  lcg: number[];
  stressCount: number;
  cases: Record<string, GoldenCase>;
};
const CASES = GOLDEN.cases;
const HAND_IDS = Array.from({ length: 18 }, (_, i) => `H-${String(i + 1).padStart(2, '0')}`);
const STRESS_IDS = Array.from({ length: 150 }, (_, i) => `S-${String(i + 1).padStart(4, '0')}`);
const DERIVED_IDS = [...HAND_IDS, ...STRESS_IDS];
const DISPLAY_OPS = new Set(['identity', 'zoom', 'pan', 'export']);

// ── إعادة الاشتقاق المحلية — مرآة تقييم المولّد بالضبط (مفاتيح بنفس الترتيب) ──
function baseRef(id: string, c: GoldenCase) {
  return { pageId: id, lineage: 'original' as const, version: 0, contentHash: c.source.contentHash, width: c.source.width, height: c.source.height };
}
function planDigest(c: GoldenCase) {
  const plan = deriveProviderDimsPlan({ sourceWidth: c.source.width, sourceHeight: c.source.height, maskPngBytes: null, policy: PROVIDER_DIMS_POLICIES[c.input.family as ProviderFamily] });
  return { strategy: plan.strategy, requestWidth: plan.requestWidth, requestHeight: plan.requestHeight, tiles: plan.tiles.map((t) => [t.box.x, t.box.y, t.box.w, t.box.h, t.requestWidth, t.requestHeight]) };
}
function cropDigest(c: GoldenCase) {
  const crop = c.input.crop!;
  const clipped = clipBoxToSource(crop, c.source.width, c.source.height);
  const next = { pageId: 'golden', lineage: 'clean' as const, version: 1, contentHash: crop.contentHash, width: clipped?.w ?? 0, height: clipped?.h ?? 0 };
  const r = reAnchorOnCrop({ bbox: c.input.bbox, polygon: c.input.polygon, sourceWidth: c.source.width, sourceHeight: c.source.height, space: 'page' }, next, crop);
  return r === null ? null : { bbox: r.bbox, polygon: r.polygon, sourceWidth: r.sourceWidth, sourceHeight: r.sourceHeight };
}
function resizeDigest(c: GoldenCase) {
  const rs = c.input.resize!;
  const r = reAnchorOnResize({ bbox: c.input.bbox, polygon: c.input.polygon, sourceWidth: c.source.width, sourceHeight: c.source.height, space: 'page' }, { pageId: 'golden', lineage: 'clean' as const, version: 1, contentHash: rs.contentHash, width: rs.width, height: rs.height }, rs.width / c.source.width, rs.height / c.source.height);
  return { bbox: r.bbox, polygon: r.polygon, sourceWidth: r.sourceWidth, sourceHeight: r.sourceHeight };
}
function expectedFor(c: GoldenCase): Record<string, unknown> {
  const e: Record<string, unknown> = { display: null, canvas: null, crop: null, percent: null, provider: null, reanchor: null };
  if (DISPLAY_OPS.has(c.op)) {
    e.display = imageToDisplayBox(c.input.bbox, c.viewport);
    e.canvas = imageToCanvasBox(c.input.bbox, c.viewport);
  }
  if (c.op === 'percent') e.percent = imageBoxToProviderPercent(c.input.bbox, c.source.width, c.source.height);
  if (c.op === 'crop') e.crop = cropDigest(c);
  if (c.op === 'resize') e.reanchor = resizeDigest(c);
  if (c.op === 'provider-tile' || c.op === 'provider-dims') e.provider = planDigest(c);
  return e;
}
function round9(v: unknown): unknown {
  if (typeof v === 'number') return Math.round(v * 1e9) / 1e9;
  if (Array.isArray(v)) return v.map(round9);
  if (v !== null && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const k of Object.keys(v)) o[k] = round9((v as Record<string, unknown>)[k]);
    return o;
  }
  return v;
}
function flipYDeep(v: unknown, H: number): unknown {
  if (Array.isArray(v)) return v.map((x) => flipYDeep(x, H));
  if (v !== null && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) o[k] = k === 'y' && typeof val === 'number' ? H - val : flipYDeep(val, H);
    return o;
  }
  return v;
}
function bumpRBDeep(v: unknown): unknown {
  if (Array.isArray(v)) return v.map((x) => bumpRBDeep(x));
  if (v !== null && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) o[k] = (k === 'w' || k === 'h') && typeof val === 'number' ? val + 1 : bumpRBDeep(val);
    return o;
  }
  return v;
}

describe('المحاذاة الذهبية: مسبارات التكافؤ display↔image↔provider', () => {
  it('schema-version-pins: رأس العطلة مثبت — الإصدارات من الوحدات الحية والختم والبذرة وثوابت LCG حرفية', () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.generatedAt).toBe(GENERATED_AT);
    expect(GOLDEN.modelVersion).toBe(CLEANUP_MODEL_VERSION);
    expect(GOLDEN.geometryVersion).toBe(GEOMETRY_VERSION);
    expect(GOLDEN.providerSpaceVersion).toBe(PROVIDER_SPACE_VERSION);
    expect(GOLDEN.seed).toBe(20261109);
    expect(GOLDEN.lcg).toEqual([1814248701, 2654435761, 1, 0]);
    expect(GOLDEN.stressCount).toBe(150);
    expect(Object.keys(CASES)).toHaveLength(168);
  });

  it('golden-key-set-frozen: مجموعة المفاتيح وترتيبها مشتقة حرفياً — H-01..H-18 ثم S-0001..S-0150', () => {
    expect(JSON.stringify(Object.keys(CASES))).toBe(JSON.stringify(DERIVED_IDS));
  });

  it('display-image-probes: جولات كاملة وثبات التكبير ومشبك الحدود وحارس الإطار مقابل العطلة لكل حالة عرض', () => {
    const errs: string[] = [];
    const displayCases = DERIVED_IDS.filter((id) => CASES[id]!.expected.display !== null);
    expect(displayCases.length).toBeGreaterThanOrEqual(80); // 8 يدوية + إجهاد zoom/pan/export/identity
    for (const id of displayCases) {
      const c = CASES[id]!;
      const g = { bbox: c.input.bbox, polygon: c.input.polygon };
      try {
        assertProbeVerdict(probeRoundTrip(g, c.viewport, id));
        assertProbeVerdict(probeStabilityUnderViewport(g, [c.viewport, { zoom: 0.08, panX: -50, panY: 40, dpr: 2 }, { zoom: 4, panX: 900, panY: -700, dpr: 1 }], c.source, id));
        assertGoldenDeep(c.expected.display, imageToDisplayBox(c.input.bbox, c.viewport), c.tolerance, `${id}.display`);
        assertGoldenDeep(c.expected.canvas, imageToCanvasBox(c.input.bbox, c.viewport), c.tolerance, `${id}.canvas`);
      } catch (e) {
        errs.push(`${id}: ${String(e)}`);
      }
    }
    // مشبك الحدود: H-18 يلامس اليمين/الأسفل بالضبط (x+w=W وy+h=H) فلا يُقصّ شيئاً
    const h18 = CASES['H-18']!;
    expect(h18.input.bbox.x + h18.input.bbox.w).toBe(h18.source.width);
    expect(h18.input.bbox.y + h18.input.bbox.h).toBe(h18.source.height);
    expect(clipBoxToSource(h18.input.bbox, h18.source.width, h18.source.height)).toEqual(h18.input.bbox);
    // والتجاوز بكسلاً واحداً يميناً/أسفلاً يُقصّ عائداً إلى الحد بالضبط (sentinel الحدود)
    expect(clipBoxToSource({ x: 399, y: 298, w: 601, h: 700 }, 999, 997)).toEqual({ x: 399, y: 298, w: 600, h: 699 });
    // حارس الإطار: NaN في التكبير أو الإزاحة يُرفض بصوت عالٍ قبل أي مقارنة حدّية
    expect(() => assertValidViewport({ zoom: Number.NaN, panX: 0, panY: 0, dpr: 1 })).toThrow();
    expect(() => assertValidViewport({ zoom: 0.6, panX: Number.NaN, panY: 0, dpr: 1 })).toThrow();
    expect(errs).toEqual([]);
  });

  it('image-provider-probes: المزوّد لا يرى الواجهة أبداً والتقطيع والتصغير وحرّاس الأبعاد من العطلة', () => {
    const errs: string[] = [];
    // (أ) never-UI: الخطة من بكسل الصورة فقط مهما وُجد حول النداء من أرقام عرض مشتقة
    for (const id of ['H-12', 'H-13', 'H-14', 'H-15', 'H-16', 'H-17']) {
      const c = CASES[id]!;
      try {
        assertProbeVerdict(probeProviderNeverUi(c.source, { bbox: c.input.bbox }, c.viewport, PROVIDER_DIMS_POLICIES[c.input.family as ProviderFamily], null, id));
      } catch (e) {
        errs.push(`${id}: ${String(e)}`);
      }
    }
    // (ب) التقطيع حرفياً: 800×2400 openai بلاطتان؛ 1800×2600 openai بلاطتان؛ 1800×2600 flux أربع بلاطات ≤1440 (الحسم المركزي 06-2)
    expect(CASES['H-12']!.expected.provider!.strategy).toBe('tiled');
    expect(CASES['H-12']!.expected.provider!.tiles).toEqual([[0, 0, 800, 1400, 800, 1392], [0, 1240, 800, 1160, 800, 1152]]);
    expect(CASES['H-13']!.expected.provider!.tiles).toEqual([[0, 0, 1800, 1400, 1792, 1392], [0, 1240, 1800, 1360, 1792, 1360]]);
    const t14 = CASES['H-14']!.expected.provider!;
    expect(t14.tiles).toHaveLength(4);
    for (const t of t14.tiles) {
      expect(Math.max(t[2]!, t[3]!)).toBeLessThanOrEqual(1440);
      expect(Math.max(t[4]!, t[5]!)).toBeLessThanOrEqual(1440);
    }
    for (const id of ['H-12', 'H-13', 'H-14']) {
      const c = CASES[id]!;
      try {
        assertProbeVerdict(probeProviderTiling({ bbox: c.input.bbox, polygon: c.input.polygon }, c.source, PROVIDER_DIMS_POLICIES[c.input.family as ProviderFamily], id));
      } catch (e) {
        errs.push(`${id}: ${String(e)}`);
      }
    }
    // (ج) التصغير الموحد وثابت-4MP: 992×992 و1440×900 و1024×1024 بأبعاد طلب مطابقة
    expect(CASES['H-15']!.expected.provider).toMatchObject({ strategy: 'downscale-roundtrip', requestWidth: 992, requestHeight: 992, tiles: [] });
    expect(CASES['H-16']!.expected.provider).toMatchObject({ strategy: 'downscale-roundtrip', requestWidth: 1440, requestHeight: 900, tiles: [] });
    expect(CASES['H-17']!.expected.provider).toMatchObject({ strategy: 'downscale-roundtrip', requestWidth: 1024, requestHeight: 1024, tiles: [] });
    for (const id of ['H-12', 'H-13', 'H-14', 'H-15', 'H-16', 'H-17']) {
      const c = CASES[id]!;
      try {
        assertGoldenDeep(c.expected.provider, planDigest(c), 'exact', `${id}.provider`);
      } catch (e) {
        errs.push(`${id}: ${String(e)}`);
      }
    }
    // (د) حرّاس الأبعاد: ردّ مخالف ⇒ ok:false dimsMatch:false؛ والإياب MUST الهدف بالضبط؛ والثابت 4MP مقبول المساحة دون مطابقة الأبعاد
    const openai = PROVIDER_DIMS_POLICIES['openai-images'];
    const plan15 = deriveProviderDimsPlan({ sourceWidth: 1000, sourceHeight: 1000, maskPngBytes: null, policy: openai });
    expect(validateProviderResultDims({ width: 992, height: 1008 }, plan15, openai)).toEqual({ ok: false, dimsMatch: false, reason: 'result-dims-mismatch' });
    expect(validateProviderResultDims({ width: 992, height: 992 }, plan15, openai)).toEqual({ ok: true, dimsMatch: true, reason: 'dims-match' });
    expect(validateResizedBackDims({ width: 1000, height: 1000 }, plan15)).toEqual({ ok: true, dimsMatch: true, reason: 'dims-match' });
    const stab = PROVIDER_DIMS_POLICIES['stability-edit'];
    const plan17 = deriveProviderDimsPlan({ sourceWidth: 1024, sourceHeight: 1024, maskPngBytes: null, policy: stab });
    expect(validateProviderResultDims({ width: 2048, height: 2048 }, plan17, stab)).toEqual({ ok: true, dimsMatch: false, reason: 'fixed-mp-ok' });
    try {
      assertProbeVerdict(probeDimsGuard(plan15, openai, { width: 992, height: 992 }, { width: 1000, height: 1000 }, 'H-15'));
      assertProbeVerdict(probeDimsGuard(plan15, openai, { width: 992, height: 1008 }, { width: 998, height: 1000 }, 'H-15-neg'));
      assertProbeVerdict(probeDimsGuard(plan17, stab, { width: 2048, height: 2048 }, { width: 1024, height: 1024 }, 'H-17'));
    } catch (e) {
      errs.push(`dims-guard: ${String(e)}`);
    }
    expect(errs).toEqual([]);
  });

  it('crop-percent-reanchor-probes: القصّ والنسب المئوية وإعادة الإرساء من العطلة بكل المسارات', () => {
    const errs: string[] = [];
    for (const id of DERIVED_IDS) {
      const c = CASES[id]!;
      const g = { bbox: c.input.bbox, polygon: c.input.polygon };
      try {
        if (c.op === 'crop') {
          assertProbeVerdict(probeCropReanchor(c.input.crop!, g, { width: c.source.width, height: c.source.height, ref: baseRef(id, c) }, id));
          assertGoldenDeep(c.expected.crop, cropDigest(c), c.tolerance, `${id}.crop`);
        }
        if (c.op === 'percent') {
          // النسب كسور — السماحية الرياضية؛ جولة الإياب هي snap-1px (سماحية الحالة)
          const pct = imageBoxToProviderPercent(c.input.bbox, c.source.width, c.source.height);
          assertGoldenDeep(c.expected.percent, pct, 'math', `${id}.percent`);
          assertGoldenDeep(c.input.bbox, providerPercentToImageBox(pct, c.source.width, c.source.height), 'snap-1px', `${id}.percent-roundtrip`);
        }
        if (c.op === 'resize') {
          const rs = c.input.resize!;
          assertProbeVerdict(
            probeResizeReanchor(
              { width: c.source.width, height: c.source.height, ref: baseRef(id, c) },
              { width: rs.width, height: rs.height, ref: { pageId: id, lineage: 'clean' as const, version: 1, contentHash: rs.contentHash, width: rs.width, height: rs.height } },
              g,
              id,
            ),
          );
          assertGoldenDeep(c.expected.reanchor, resizeDigest(c), c.tolerance, `${id}.reanchor`);
        }
      } catch (e) {
        errs.push(`${id}: ${String(e)}`);
      }
    }
    // H-08: تقاطع جزئي عند حافة القصّ (البكسل 400) — العرض 100 فقط؛ H-09: خارج ⇒ null
    expect(CASES['H-08']!.expected.crop).toMatchObject({ bbox: { x: 300, y: 100, w: 100, h: 400 }, polygon: null, sourceWidth: 400, sourceHeight: 600 });
    expect(CASES['H-09']!.expected.crop).toBeNull();
    expect(errs).toEqual([]);
  });

  it('adversarial-sentinels-positive-control: طفرات y↦H−y و+1px يميناً/أسفلاً تُكسر والعطلة الأصلية تصمد', () => {
    for (const id of ['H-02', 'H-04', 'H-18']) {
      const c = CASES[id]!;
      const orig = c.expected.display!;
      const actual = imageToDisplayBox(c.input.bbox, c.viewport);
      // الشاهد الموجب: القيمة الذهبية الأصلية تصمد بسماحية حالتها
      expect(() => assertGoldenDeep(orig, actual, c.tolerance)).not.toThrow();
      // sentinel انعكاس y: y↦H−y يغيّر القيمة ويُكسر الحكم
      const flipped = flipYDeep(orig, c.source.height);
      expect(JSON.stringify(flipped)).not.toBe(JSON.stringify(orig));
      expect(() => assertGoldenDeep(flipped, actual, c.tolerance)).toThrow();
      // sentinel الحدود: +1px على العرض/الارتفاع (اليمين/الأسفل) يُكسر الحكم
      const bumped = bumpRBDeep(orig);
      expect(JSON.stringify(bumped)).not.toBe(JSON.stringify(orig));
      expect(() => assertGoldenDeep(bumped, actual, c.tolerance)).toThrow();
    }
  });

  it('determinism-double-pass: إعادة اشتقاق مجموعة الحالات كاملة مرتين بتّياً متطابقة ومطابقة للعطلة بعد التقريب 9', () => {
    const derive = (): string => JSON.stringify(DERIVED_IDS.map((id) => JSON.stringify(round9(expectedFor(CASES[id]!)))));
    const pass1 = derive();
    const pass2 = derive();
    expect(pass2).toBe(pass1);
    expect(pass1.length).toBeGreaterThan(5000);
    // القيم المعاد اشتقاقها (المقربة 9) تطابق العطلة بتّياً لكل حالة — أي انزياح في
    // الوحدات منذ التوليد يُلتقط هنا ولو ضمن سماحيات math
    const mism: string[] = [];
    for (const id of DERIVED_IDS) {
      if (JSON.stringify(round9(expectedFor(CASES[id]!))) !== JSON.stringify(CASES[id]!.expected)) mism.push(id);
    }
    expect(mism).toEqual([]);
  });

  it('import-freeze-geometry-providerspace: الهندسة تستورد domain/model حصراً وفضاء المزوّد قنواته الخمسة بلا سواها', () => {
    const importSpecs = (path: string): string[] =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.startsWith('import '))
        .map((l) => /from\s+'([^']+)'/.exec(l)?.[1] ?? '');
    const geomImports = importSpecs(GEOM_SRC);
    expect(geomImports).toEqual(['../domain/types', './model']);
    const psImports = importSpecs(PSPACE_SRC);
    expect(psImports).toHaveLength(6);
    expect([...new Set(psImports)].sort()).toEqual([...new Set(['./geometry', '../domain/types', './model', './validation', '../contracts/cleaning'])].sort());
    for (const spec of psImports) {
      expect(spec).toMatch(/^(\.\/geometry|\.\.\/domain\/types|\.\/model|\.\/validation|\.\.\/contracts\/cleaning)$/);
    }
  });
});
