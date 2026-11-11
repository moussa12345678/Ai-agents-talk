// ═══════════════════════════════════════════════════════════════════════════
// العطلة الذهبية لمحرك ترميم الخلفية — STAGE 05 · PHASE 12 (FR-T5-003 · صف 12)
//
// البنية: tests/fixtures/cleaning/background-restoration-golden.json تحمل بصمات
// sha256 فوق بايتات RGBA الخام للمدخل والمخرج (قبل أي ترميز — قانون P08:
// حاوية PNG لا تُثبَّت أبداً؛ مرشّح PNG يُفكّ خسراً-بلا-خسارة ثم يُبصم فوق
// خامته) لكل مناطق عطلة tests/fixtures/corpus/background-restoration/
// (21 حالة / 22 منطقة — تعداد المسارات المجمد: 4 flat + 2 gradient + 16
// needs-cloud)، مولَّدة بتمريرتين متطابقتين بتّياً
// (scripts/gen-background-restoration-golden.mjs). هذه التشغيلة تعيد بناء نفس
// السلسلة عبر المحرك الحي من بابه الأمامي — الخصوصية الموثقة للمولّد:
// دورة الحياة الكاملة runBackgroundRestoration(db, projectDir, pageId,
// {regionId, method:'traditional'}) فوق قاعدة مشروع حقيقية لكل حالة
// (src/main/db/schema.sql حرفياً) بمناطق متسلسلة على الصورة المتطورّة
// (مرآة P11: مصنوع كل منطقة يصبح المرساة الجديدة — BG-02 ذات المنطقتين
// تثبت الاستقلال) وتشغيلتان مستقلتان لكل منطقة كبرهان حتمية داخل
// التمريرة. مناطق القياس تُبنى من هندسة البيان عبر باني المحرك نفسه
// (buildBackgroundZoneMask) والمقاييس من tests/helpers/imageMetrics.ts —
// فتثبّت اتساق المرايا الأربع (المولّد/المقاييس/باني المحرك/هذه التشغيلة)
// بتّياً، وتطالب بتطابق كل الحقول (13 حقلاً لكل منطقة + بصمة صفحة الحالة)،
// ثم تثبّت نطاقات البيان (صفر بقايا وصفر مساس للخارجية للمسطّح، كسر بقايا
// التدرج ≤ 0.5%) والرفض الأمين من الطرفين: needs-cloud بصمة المخرج = بصمة
// المدخل (المرساة تُعاد قراءتها من القرص بعد الرفض — الرفض لا يغيّر الصورة
// أبداً) وaffectedPx=0 والبقايا داخل المنطقة شهادة أن الحبر باقٍ فعلاً
// (رفض صادق لا تعبئة عبثية) والمسار/السبب يطابقان expectRoute/expectReason
// من البيان حرفياً.
//
// حارس الإصدارات (tripwire): إصدارا المحركين الحيين + إصدار بيان العطلة +
// إصدارَا sharp/libvips يجب أن تطابق العطلة حرفياً — أي انزياح ⇒ «regenerate
// the golden» (لا تخطٍّ أبداً — skip-less). وتثبيت التلاعب: نسخة عميقة
// محرَّفة القيمة (بصمة مخرج رفض / بصمة رأس سلسلة حالة / قلب expectRoute
// لBG-11→flat-fill وBG-01→needs-cloud) يجب أن تصطدم بإعادة الحساب الحية —
// العطلة حارس حي لا رقم أرشيفي (البوابات خضراء ثم نتأكد أنها تعضّ فعلاً).
//
// ملاحظة صف 33: cloudPractice (BG-21) لا تُستهلك هنا أبداً — السحاب لا
// يُثبَّت بصمات؛ الذهبي يثبّت رفض BG-21 التقليدي (ring-pattern) حصراً
// (تقطيعها السحابي تستهلكه اختبارات store-path وحدها).
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import type { RegionType } from '@shared/domain/types';
import type { BBox } from '@shared/domain/types';
import { BACKGROUND_RESTORATION_ENGINE_VERSION } from '@shared/cleaning/backgroundRestoration';
import { TRADITIONAL_ENGINE_VERSION } from '@shared/cleaning/traditional';
import {
  buildBackgroundZoneMask,
  runBackgroundRestoration,
} from '@main/services/cleaning/backgroundRestoration';
import type { BackgroundRestorationOutcome } from '@main/services/cleaning/backgroundRestoration';
import type { MaskBuffer } from '@main/services/editor/maskOps';
import { countResidual, countOutsideDiff, maxChannelErr } from '../helpers/imageMetrics';
import type { MaskLike } from '../helpers/imageMetrics';

// ── العطلة والبيان والذهبي ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'background-restoration');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'background-restoration-golden.json');
const SCHEMA_PATH = join(process.cwd(), 'src', 'main', 'db', 'schema.sql');

interface CorpusRegion {
  regionId: string;
  regionType: RegionType;
  bbox: BBox;
  polygon: number[][];
  expectRoute: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  expectReason: string | null;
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
  regions: CorpusRegion[];
}

interface CorpusManifest {
  version: number;
  caseCount: number;
  regionCount: number;
  routesByRegion?: Record<string, number>;
  cases: CorpusCase[];
}

interface GoldenRegion {
  regionId: string;
  route: 'flat-fill' | 'gradient-fill' | 'needs-cloud';
  reason: string | null;
  status: 'CANDIDATE' | 'FAILED';
  error: string | null;
  affectedPx: number;
  inRgbaSha256: string;
  outRgbaSha256: string;
  residualCount: number;
  outsideDiffCount: number;
  maxChannelErr: number;
  zonePx: number;
  deterministic: boolean;
}

interface GoldenCase {
  caseId: string;
  pageInRgbaSha256: string;
  regions: GoldenRegion[];
}

interface Golden {
  version: number;
  engineVersion: number;
  traditionalEngineVersion: number;
  corpusManifestVersion: number;
  sharpVersion: string;
  vipsVersion: string;
  caseCount: number;
  regionCount: number;
  cases: GoldenCase[];
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifest;
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;
const SCHEMA_SQL = readFileSync(SCHEMA_PATH, 'utf8');

/** الترتيب الحرفي المتوقع — مرآة المولّد (حماية من انزياح الترتيب). */
const EXPECTED_CASE_ORDER = [
  'BG-01', 'BG-02', 'BG-03', 'BG-04', 'BG-05', 'BG-06', 'BG-07',
  'BG-08', 'BG-09', 'BG-10', 'BG-11', 'BG-12', 'BG-13', 'BG-14',
  'BG-15', 'BG-16', 'BG-17', 'BG-18', 'BG-19', 'BG-20', 'BG-21',
];

/** تعداد المسارات المجمد بالمناطق — 4 مسطّح + 2 متدرج + 16 needs-cloud. */
const EXPECTED_ROUTE_TALLY = { 'flat-fill': 4, 'gradient-fill': 2, 'needs-cloud': 16 };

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
/** بصمة أي بايتات (ملف مرساة مثلاً — الحاوية كما هي على القرص). */
function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** فك PNG إلى RGBA خام — نفس مسار المولّد والمحرك (sharp ensureAlpha raw). */
async function decodeRgba(bytes: Uint8Array): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  const { data, info } = await sharp(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(4);
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

/** منطقة Uint8Array → MaskLike لمقاييس imageMetrics. */
function asMask(m: MaskBuffer): MaskLike {
  return { width: m.width, height: m.height, data: m.data };
}

/** بكسلات القناع (255) — مرآة maskPixelCount في المولّد. */
function maskPixelCount(m: MaskBuffer): number {
  let n = 0;
  for (let i = 0; i < m.data.length; i++) if (m.data[i] === 255) n++;
  return n;
}

/** نتيجة إعادة الحساب لمنطقة واحدة — نفس حقول العطلة قياساً (13 حقلاً). */
interface RecomputedRegion {
  regionId: string;
  route: BackgroundRestorationOutcome['route'];
  reason: string | null;
  status: 'CANDIDATE' | 'FAILED';
  error: string | null;
  affectedPx: number;
  inRgbaSha256: string;
  outRgbaSha256: string;
  residualCount: number;
  outsideDiffCount: number;
  maxChannelErr: number;
  zonePx: number;
  deterministic: boolean;
}

/**
 * إقلاع قاعدة مشروع حقيقية لكل حالة — مرآة bootstrapProject في المولّد حرفياً:
 * دليل مؤقت + schema.sql يُنفَّذ كما هو + صف فصل وصفحة (بصمة الملف) وصف منطقة
 * لكل مناطق البيان (نمط الهندسة — bbox وpolygon من المخطط حرفياً).
 */
function bootstrapProject(c: CorpusCase, pageId: string): { projDir: string; db: Database.Database; pageRel: string } {
  const projDir = mkdtempSync(join(tmpdir(), 'bg-golden-test-'));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  const pageRel = `pages/${c.page}`;
  copyFileSync(join(CORPUS_DIR, c.page), join(projDir, pageRel));
  const db = new Database(join(projDir, 'project.db'));
  db.exec(SCHEMA_SQL);
  db.prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)`)
    .run('ch-bg', 'عطلة ترميم الخلفية');
  const pageHash = sha256File(join(projDir, pageRel));
  db.prepare(
    `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
      `VALUES (?, 'ch-bg', 0, ?, ?, ?, ?, ?, NULL, 'imported')`,
  ).run(pageId, c.page, pageRel, c.width, c.height, pageHash);
  const insRegion = db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ` +
      `VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')`,
  );
  for (const region of c.regions) {
    insRegion.run(region.regionId, pageId, region.regionType, JSON.stringify(region.bbox), JSON.stringify(region.polygon));
  }
  return { projDir, db, pageRel };
}

/**
 * إعادة بناء السلسلة كاملة عبر المحرك الحي — مرآة حرفية لتقييم المولّد: لكل
 * حالة تُفكّ صفحتا الوسخ والنظيف، وتتوالى المناطق على الصورة المتطورّة (كل
 * منطقة تُشغَّل مرتين كاملتين على المرساة نفسها — برهان الحتمية داخل
 * التمريرة — ثم يصبح مصنوع التشغيلة الأولى المرساة الجديدة)، وتُقاس كل
 * منطقة ضد الزوج النظيف داخل قناع باني المحرك، والخارجية ضد الوسخ الأصلي
 * خارج اتحاد مناطق الحالة كلها (تعبئة منطقة سابقة بالسلسلة مشروعة). عند
 * الرفض تُعاد قراءة المرساة من القرص — هذا القياس نفسه هو الضلع الثاني
 * للتثبيت الثنائي. النتيجة تُخزَّن مرة (حتمية بتّياً) وتُنظّف قواعد الحالات
 * في finally كالمولّد.
 */
let RECOMPUTED_CACHE: Map<string, RecomputedRegion> | null = null;
let CASE_IN_CACHE: Map<string, string> | null = null;
async function recomputeGoldenOnce(): Promise<{ regions: Map<string, RecomputedRegion>; caseIn: Map<string, string> }> {
  if (RECOMPUTED_CACHE !== null && CASE_IN_CACHE !== null) return { regions: RECOMPUTED_CACHE, caseIn: CASE_IN_CACHE };
  const regions = new Map<string, RecomputedRegion>();
  const caseIn = new Map<string, string>();
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgba(new Uint8Array(readFileSync(join(CORPUS_DIR, c.page))));
    const clean = await decodeRgba(new Uint8Array(readFileSync(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png')))));
    expect(dirty.width, `${c.caseId} dirty dims`).toBe(c.width);
    expect(dirty.height, `${c.caseId} dirty dims`).toBe(c.height);
    expect(clean.width, `${c.caseId} clean dims`).toBe(c.width);
    expect(clean.height, `${c.caseId} clean dims`).toBe(c.height);
    const pageId = `page-${c.caseId.toLowerCase()}`;
    // أقنعة المناطق من هندسة البيان عبر باني المحرك نفسه (مرآة المولّد)
    const zones = c.regions.map((region) => {
      const z = buildBackgroundZoneMask(
        {
          regionId: region.regionId,
          regionType: region.regionType,
          bbox: region.bbox,
          polygon: region.polygon,
          locked: false,
        },
        c.width,
        c.height,
      );
      expect(z, `${region.regionId}: مضلع البيان ≥ 3 رؤوس (قانون 12-2)`).not.toBeNull();
      return z!;
    });
    // اتحاد مناطق الحالة — «الخارج» يقاس خارجه حصرياً
    const union: MaskBuffer = { width: c.width, height: c.height, data: new Uint8Array(c.width * c.height) };
    for (const z of zones) {
      for (let i = 0; i < union.data.length; i++) if (z.data[i]! > 0) union.data[i] = 255;
    }
    const boot = bootstrapProject(c, pageId);
    const anchorAbs = join(boot.projDir, boot.pageRel);
    try {
      for (let k = 0; k < c.regions.length; k++) {
        const region = c.regions[k]!;
        const inRgba = await decodeRgba(new Uint8Array(readFileSync(anchorAbs)));
        const inRgbaSha256 = sha256Rgba(inRgba.rgba);
        // تشغيلتان كاملتان لدورة الحياة على المرساة نفسها — برهان الحتمية
        const r1 = await runBackgroundRestoration(boot.db, boot.projDir, pageId, {
          regionId: region.regionId,
          method: 'traditional',
        });
        const r2 = await runBackgroundRestoration(boot.db, boot.projDir, pageId, {
          regionId: region.regionId,
          method: 'traditional',
        });
        let deterministic =
          r1.status === r2.status &&
          r1.route === r2.route &&
          r1.reason === r2.reason &&
          r1.error === r2.error &&
          r1.affectedPx === r2.affectedPx;
        let outRgba: { width: number; height: number; rgba: Uint8Array };
        let outBytes: Uint8Array | null = null;
        if (r1.status === 'CANDIDATE') {
          if (r1.candidateRelPath === null) throw new Error(`golden: CANDIDATE بلا مسار مصنوع لـ ${region.regionId}`);
          outBytes = new Uint8Array(readFileSync(join(boot.projDir, r1.candidateRelPath)));
          outRgba = await decodeRgba(outBytes);
          if (r2.status !== 'CANDIDATE' || r2.candidateRelPath === null) {
            deterministic = false;
          } else {
            const out2 = await decodeRgba(new Uint8Array(readFileSync(join(boot.projDir, r2.candidateRelPath))));
            if (sha256Rgba(out2.rgba) !== sha256Rgba(outRgba.rgba)) deterministic = false;
          }
        } else {
          // الرفض الأمين بلا مصنوع — المخرج هو المرساة نفسها: إعادة قراءة
          // أمينة من القرص (الرفض لا يغيّر الصورة — وهذا القياس نفسه هو
          // الضلع الثاني للتثبيت الثنائي)
          outRgba = await decodeRgba(new Uint8Array(readFileSync(anchorAbs)));
        }
        const tol = region.asserts.residualTol === null ? 8 : region.asserts.residualTol;
        regions.set(region.regionId, {
          regionId: region.regionId,
          route: r1.route,
          reason: r1.reason,
          status: r1.status,
          error: r1.error,
          affectedPx: r1.affectedPx,
          inRgbaSha256,
          outRgbaSha256: sha256Rgba(outRgba.rgba),
          residualCount: countResidual(outRgba.rgba, clean.rgba, asMask(zones[k]!), tol),
          // الخارج: اتحاد مناطق الحالة هو الحد الفاصل (4 قنوات بتّياً)
          outsideDiffCount: countOutsideDiff(outRgba.rgba, dirty.rgba, asMask(union)),
          maxChannelErr: maxChannelErr(outRgba.rgba, clean.rgba, asMask(zones[k]!)),
          zonePx: maskPixelCount(zones[k]!),
          deterministic,
        });
        // السلسلة على الصورة المتطورّة (مرآة P11): مصنوع التشغيلة الأولى
        // يصبح المرساة الجديدة (الملف + pages.hash)
        if (outBytes !== null) {
          writeFileSync(anchorAbs, outBytes);
          boot.db.prepare(`UPDATE pages SET hash = ? WHERE id = ?`).run(sha256Bytes(outBytes), pageId);
        }
      }
    } finally {
      boot.db.close();
      rmSync(boot.projDir, { recursive: true, force: true });
    }
    caseIn.set(c.caseId, sha256Rgba(dirty.rgba));
  }
  RECOMPUTED_CACHE = regions;
  CASE_IN_CACHE = caseIn;
  return { regions, caseIn };
}

/** جامع انحرافات العطلة: يقارن عطلةً (أو نسخة محرَّفة منها) ضد إعادة
 *  الحساب الحية — 13 حقلاً لكل منطقة + بصمة رأس سلسلة كل حالة. */
function collectMismatches(
  goldenLike: Golden,
  recomputed: Map<string, RecomputedRegion>,
  caseIn: Map<string, string>,
): string[] {
  const out: string[] = [];
  for (const gCase of goldenLike.cases) {
    const livePageIn = caseIn.get(gCase.caseId);
    if (livePageIn === undefined) {
      out.push(`${gCase.caseId}: مفقودة من إعادة الحساب`);
    } else if (livePageIn !== gCase.pageInRgbaSha256) {
      out.push(`${gCase.caseId}.pageInRgbaSha256: live=${livePageIn} ≠ pinned=${gCase.pageInRgbaSha256}`);
    }
    for (const g of gCase.regions) {
      const r = recomputed.get(g.regionId);
      if (r === undefined) {
        out.push(`${g.regionId}: مفقودة من إعادة الحساب`);
        continue;
      }
      const fields: Array<readonly [string, unknown, unknown]> = [
        ['route', r.route, g.route],
        ['reason', r.reason, g.reason],
        ['status', r.status, g.status],
        ['error', r.error, g.error],
        ['affectedPx', r.affectedPx, g.affectedPx],
        ['inRgbaSha256', r.inRgbaSha256, g.inRgbaSha256],
        ['outRgbaSha256', r.outRgbaSha256, g.outRgbaSha256],
        ['residualCount', r.residualCount, g.residualCount],
        ['outsideDiffCount', r.outsideDiffCount, g.outsideDiffCount],
        ['maxChannelErr', r.maxChannelErr, g.maxChannelErr],
        ['zonePx', r.zonePx, g.zonePx],
        ['deterministic', r.deterministic, g.deterministic],
      ];
      for (const [name, live, pinned] of fields) {
        if (live !== pinned) out.push(`${g.regionId}.${name}: live=${String(live)} ≠ pinned=${String(pinned)}`);
      }
    }
  }
  return out;
}

/** جامع انحراف المسار/السبب عن البيان — مرآة بوابة المولّد (route/reason
 *  drift refuses the golden): expectRoute/expectReason حرفياً. */
function collectManifestDrift(
  manifestLike: CorpusManifest,
  recomputed: Map<string, RecomputedRegion>,
): string[] {
  const out: string[] = [];
  for (const c of manifestLike.cases) {
    for (const region of c.regions) {
      const r = recomputed.get(region.regionId);
      if (r === undefined) {
        out.push(`${region.regionId}: مفقودة من إعادة الحساب`);
        continue;
      }
      if (r.route !== region.expectRoute) {
        out.push(`${region.regionId}.route: live=${r.route} ≠ expect=${region.expectRoute}`);
      }
      if ((r.reason ?? null) !== (region.expectReason ?? null)) {
        out.push(`${region.regionId}.reason: live=${JSON.stringify(r.reason)} ≠ expect=${JSON.stringify(region.expectReason)}`);
      }
    }
  }
  return out;
}

/** تحوير بايت بنيّة في بصمة سداسية (مرآة المولّد): قيمة تبقى سليمة الشكل
 *  (64 سداسية) وتتغير حتماً. */
function flipHexByte(hex: string): string {
  return (hex[0] === '0' ? '1' : '0') + hex.slice(1);
}

describe('التنظيف: عطلة ترميم الخلفية الذهبية — بصمات خام + نطاقات + رفض أمين مُثبَّت (FR-T5-003)', () => {
  it('fixture-shape-and-live-stamps: البنية والإصدارات الحية وترتيب الحالات وتعداد المسارات — تطابق حرفي بلا تخطٍّ', () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.caseCount).toBe(21);
    expect(GOLDEN.regionCount).toBe(22);

    // دبابيس الإصدارات الحية — المحركان والعقد والبيان
    expect(GOLDEN.engineVersion).toBe(BACKGROUND_RESTORATION_ENGINE_VERSION);
    expect(GOLDEN.engineVersion).toBe(1);
    expect(GOLDEN.traditionalEngineVersion).toBe(TRADITIONAL_ENGINE_VERSION);
    expect(GOLDEN.corpusManifestVersion).toBe(MANIFEST.version);
    expect(MANIFEST.caseCount).toBe(21);
    expect(MANIFEST.regionCount).toBe(22);

    // حارس المكتبات (tripwire): انزياح sharp/libvips يكسر البصمات الخام ⇒ إعادة توليد
    expect(GOLDEN.sharpVersion, 'sharp version drift — regenerate the golden (node scripts/gen-background-restoration-golden.mjs)').toBe(sharp.versions.sharp);
    expect(GOLDEN.vipsVersion, 'libvips version drift — regenerate the golden (node scripts/gen-background-restoration-golden.mjs)').toBe(sharp.versions.vips);

    // حرّاس الترتيب والشكل: BG-01..BG-21 متسلسلة، regionIds بترتيب البيان بلا
    // تكرار، كل بصمة سداسية سليمة، وكل منطقة حتمية — وتعداد المسارات المجمد
    expect(GOLDEN.cases.map((c) => c.caseId)).toEqual(EXPECTED_CASE_ORDER);
    expect(MANIFEST.cases.map((c) => c.caseId)).toEqual(EXPECTED_CASE_ORDER);
    const seen = new Set<string>();
    const routes: Record<string, number> = {};
    let total = 0;
    for (let i = 0; i < MANIFEST.cases.length; i++) {
      const mCase = MANIFEST.cases[i]!;
      const gCase = GOLDEN.cases[i]!;
      expect(gCase.regions.map((r) => r.regionId), mCase.caseId).toEqual(mCase.regions.map((r) => r.regionId));
      expect(gCase.pageInRgbaSha256, `${mCase.caseId} pageInRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
      for (const g of gCase.regions) {
        total++;
        expect(seen.has(g.regionId), `regionId مكرر: ${g.regionId}`).toBe(false);
        seen.add(g.regionId);
        expect(g.inRgbaSha256, `${g.regionId} inRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
        expect(g.outRgbaSha256, `${g.regionId} outRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
        expect(g.deterministic, `${g.regionId} deterministic`).toBe(true);
        routes[g.route] = (routes[g.route] ?? 0) + 1;
      }
    }
    expect(total).toBe(22); // 22 منطقة بلا تكرار
    expect(routes).toEqual(EXPECTED_ROUTE_TALLY); // تعداد المسارات المجمد
    if (MANIFEST.routesByRegion) {
      expect(MANIFEST.routesByRegion).toEqual(EXPECTED_ROUTE_TALLY);
    }
  }, 90000);

  it('corpus-integrity-chain: بصمات القرص = بصمات البيان حرفياً (وسخ ونظيف لكل حالة)', () => {
    for (const c of MANIFEST.cases) {
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} dirty`).toBe(c.pageSha256);
      expect(sha256File(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png'))), `${c.caseId} clean`).toBe(c.cleanSha256);
    }
  }, 90000);

  it('golden-hashes: كل منطقة من الـ22 تُعاد حسابها عبر دورة الحياة الحية ⇒ 13 حقلاً مطابقة والسلسلة مختومة', async () => {
    const { regions: recomputed, caseIn } = await recomputeGoldenOnce();
    expect(recomputed.size).toBe(22);
    // العطلة السليمة: صفر انحراف عبر كل الحقول (البصمات والمسارات والعدادات)
    expect(collectMismatches(GOLDEN, recomputed, caseIn)).toEqual([]);

    // ختم السلسلة (BG-02 ذات المنطقتين): مخرج b1 = مدخل b2 بتّياً — توالي
    // المناطق على الصورة المتطورّة كما ولّدها المولّد؛ وبداية كل حالة =
    // بصمة الوسخ المفكوك
    const bc02 = GOLDEN.cases.find((c) => c.caseId === 'BG-02')!;
    expect(bc02.regions[1]!.inRgbaSha256).toBe(bc02.regions[0]!.outRgbaSha256);
    expect(bc02.regions[0]!.inRgbaSha256).toBe(bc02.pageInRgbaSha256);

    // قاعدة صف 33: cloudPractice (BG-21) لا تُستهلك هنا — الذهبي يثبّت رفضها
    // التقليدي (ring-pattern) حصراً؛ تقطيعها السحابي ساحة store-path وحدها.
    const bg21 = recomputed.get('BG-21:outside-bubble')!;
    expect(bg21.route).toBe('needs-cloud');
    expect(bg21.reason).toBe('ring-pattern');
    expect(bg21.affectedPx).toBe(0);
  }, 300000);

  it('bands-and-both-ways: مسطّح = صفر بقايا وصفر مساس؛ التدرج ضمن الكسر؛ وneeds-cloud يرفض من الطرفين (out=in بتّياً)', async () => {
    const { regions: recomputed } = await recomputeGoldenOnce();
    for (const c of MANIFEST.cases) {
      for (const region of c.regions) {
        const r = recomputed.get(region.regionId)!;
        const tag = `${c.caseId}/${region.regionId}`;
        // بوابة البيان الحرفية: المسار والسبب يطابقان المخطط (drift يُرفض)
        expect(r.route, `${tag} route`).toBe(region.expectRoute);
        expect(r.reason ?? null, `${tag} reason`).toBe(region.expectReason ?? null);
        // حارس الخارج دائماً: صفر فرق بتّي 4 قنوات خارج اتحاد مناطق الحالة
        expect(r.outsideDiffCount, `${tag} outsideDiff`).toBe(0);
        if (region.expectRoute === 'flat-fill') {
          // المسطّح: تعبئة كاملة النظافة داخل المنطقة وصفر مساس خارجه
          expect(r.status, `${tag} flat status`).toBe('CANDIDATE');
          expect(r.error, `${tag} flat error`).toBeNull();
          expect(r.residualCount, `${tag} flat residual`).toBe(region.asserts.residualMaxCount);
          expect(r.affectedPx, `${tag} flat affected`).toBeGreaterThan(0);
        }
        if (region.expectRoute === 'gradient-fill') {
          // التدرج: كسر البقايا داخل المنطقة ≤ gradientResidualMaxFrac (0.5%)
          expect(r.status, `${tag} gradient status`).toBe('CANDIDATE');
          expect(r.zonePx, `${tag} gradient zonePx`).toBeGreaterThan(0);
          const frac = r.residualCount / r.affectedPx;
          expect(
            frac,
            `${tag} gradient residual frac ${(frac * 100).toFixed(3)}% > ${((region.asserts.gradientResidualMaxFrac ?? 0) * 100).toFixed(1)}%`,
          ).toBeLessThanOrEqual(region.asserts.gradientResidualMaxFrac!);
          expect(r.affectedPx, `${tag} gradient affected`).toBeGreaterThan(0);
        }
        if (region.expectRoute === 'needs-cloud') {
          // الرفض الأمين مُثبَّت من الطرفين: صفر أثر وبصمة المخرج = بصمة
          // المدخل (المرساة أُعيدت قراءتها من القرص بعد الرفض) — والبقايا
          // داخل المنطقة شهادة أن الحبر باقٍ فعلاً (رفض صادق لا تعبئة عبثية)
          expect(r.status, `${tag} refusal status`).toBe('FAILED');
          expect(r.error, `${tag} refusal error`).toBe(`BACKGROUND_RESTORATION_NEEDS_CLOUD:${region.expectReason}`);
          expect(r.affectedPx, `${tag} refusal affectedPx`).toBe(0);
          expect(r.outRgbaSha256, `${tag} refusal out=in (both ways)`).toBe(r.inRgbaSha256);
          expect(r.residualCount, `${tag} refusal must leave ink`).toBeGreaterThan(0);
        }
      }
    }
  }, 300000);

  it('mutation-verification: النسخ المحرَّفة (بصمة مخرج/رأس سلسلة + قلب expectRoute لBG-11 وBG-01) تصطدم بإعادة الحساب الحية', async () => {
    const { regions: recomputed, caseIn } = await recomputeGoldenOnce();

    // (أ) تلاعب بصمة مخرج رفض: أول منطقة needs-cloud (BG-05:sfx) تُستبدل
    //     بصمة مخرجها — التثبيت الثنائي (out=in) يشتعل وجوباً
    const shaTampered = structuredClone(GOLDEN);
    const refusalCase = shaTampered.cases.find((c) => c.regions.some((r) => r.route === 'needs-cloud'))!;
    const refusal = refusalCase.regions.find((r) => r.route === 'needs-cloud')!;
    const refusalId = refusal.regionId;
    refusal.outRgbaSha256 = flipHexByte(refusal.outRgbaSha256);
    const shaMisses = collectMismatches(shaTampered, recomputed, caseIn);
    expect(shaMisses.length).toBeGreaterThan(0);
    expect(shaMisses.some((m) => m.includes(`${refusalId}.outRgbaSha256`))).toBe(true);

    // (ب) تلاعب بصمة رأس سلسلة: pageInRgbaSha256 لBG-03 (بداية السلسلة)
    //     تُحرَّف — مقارنة رأس الحالة تصطدم
    const pageShaTampered = structuredClone(GOLDEN);
    const bc03 = pageShaTampered.cases.find((c) => c.caseId === 'BG-03')!;
    bc03.pageInRgbaSha256 = flipHexByte(bc03.pageInRgbaSha256);
    const pageShaMisses = collectMismatches(pageShaTampered, recomputed, caseIn);
    expect(pageShaMisses.length).toBeGreaterThan(0);
    expect(pageShaMisses.some((m) => m.includes('BG-03.pageInRgbaSha256'))).toBe(true);

    // (ج) قلب مسار BG-11 (الفعلي needs-cloud) إلى flat-fill — بوابة المسار
    const routeTampered11 = structuredClone(MANIFEST);
    const region11 = routeTampered11.cases.find((c) => c.caseId === 'BG-11')!.regions[0]!;
    expect(region11.expectRoute).toBe('needs-cloud');
    region11.expectRoute = 'flat-fill';
    const routeMisses11 = collectManifestDrift(routeTampered11, recomputed);
    expect(routeMisses11.length).toBeGreaterThan(0);
    expect(routeMisses11.some((m) => m.includes(`${region11.regionId}.route`))).toBe(true);

    // (د) قلب مسار BG-01 (الفعلي flat-fill) إلى needs-cloud — التصنيف الحي يكذّبه
    const routeTampered01 = structuredClone(MANIFEST);
    const region01 = routeTampered01.cases.find((c) => c.caseId === 'BG-01')!.regions[0]!;
    expect(region01.expectRoute).toBe('flat-fill');
    region01.expectRoute = 'needs-cloud';
    const routeMisses01 = collectManifestDrift(routeTampered01, recomputed);
    expect(routeMisses01.length).toBeGreaterThan(0);
    expect(routeMisses01.some((m) => m.includes(`${region01.regionId}.route`))).toBe(true);
  }, 300000);

  it('originals-hash-invariant: بصمات ملفات العطلة (وسخ ونظيف) لم تتغير بعد التشغيلة كلها', () => {
    for (const c of MANIFEST.cases) {
      const cleanPage = c.page.replace(/\.png$/, '.clean.png');
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} corpus dirty file untouched`).toBe(CORPUS_FILE_SHAS.get(c.page));
      expect(sha256File(join(CORPUS_DIR, cleanPage)), `${c.caseId} corpus clean file untouched`).toBe(CORPUS_FILE_SHAS.get(cleanPage));
      expect(sha256File(join(CORPUS_DIR, c.page)), `${c.caseId} still matches manifest`).toBe(c.pageSha256);
    }
  });
});
