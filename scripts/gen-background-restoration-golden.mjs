// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 12 (FR-T5-003 · صف 12 من مصفوفة القبول) · gen-background-restoration-golden.mjs
// مولّد العطلة الذهبية لمحرك ترميم الخلفية — بصمات sha256 فوق بايتات RGBA الخام
// للمدخل والمخرج (قانون P08: حاوية PNG لا تُثبَّت أبداً).
//
// الآلية (مرآة gen-bubble-cleanup-golden.mjs حرفياً): القيم المتوقعة يحسبها تقييم
// TS مضمّن يستورد المحرك الحي src/main/services/cleaning/backgroundRestoration.ts
// (runBackgroundRestoration + buildBackgroundZoneMask) والعقود الحية
// (BACKGROUND_RESTORATION_ENGINE_VERSION من src/shared/cleaning/backgroundRestoration.ts ·
// TRADITIONAL_ENGINE_VERSION من src/shared/cleaning/traditional.ts) عبر مسارات
// file:// ويُشغَّل بـ execFileSync('npx', ['tsx', '-e', SRC]). التحقق المزدوج:
// التقييم كله يُشغَّل مرتين ويُطالب بتطابق stdout بتّياً — أي انزياح يُرمى ولا
// يُكتب ذهبي (قانون التمريرتين — رفض عند أي انحراف).
//
// ⚠ درس البنية المحروق (موثّق في gen-text-removal-golden.mjs:15-18): استيراد المحرك
// عبر tsx-eval يمتد فيه استيراد اسمي (@shared/* عبر ai/errors.ts) — علم --tsconfig
// CLI يشنّق في هذه البيئة بينما متغير البيئة TSX_TSCONFIG_PATH يعمل — نستخدمه حصراً.
//
// دورة الحياة الكاملة لا القلب (خصوصية P12 — انحراف موثّق عن مرآة P10/P11 التي
// استدعت القلب مباشرة): الذهبي يُقسر المحرك من بابه الأمامي
// runBackgroundRestoration(db, projectDir, pageId, {regionId, method:'traditional'})
// — لذلك يُقلَب لكل حالة قاعدة مشروع حقيقي في دليل مؤقت (مخطط المستودع الحي
// src/main/db/schema.sql يُنفَّذ حرفياً عبر better-sqlite3): نسخ dirty PNG إلى
// pages/<page>، صف pages {width, height, hash: sha256(بايتات الملف)}، وصف regions
// لكل منطقة {bbox, polygon (من المخطط), type, locked:0} — نمط الهندسة (regionId).
// المناطق تتوالى على الصورة المتطورّة (مرآة P11): مصنوع كل منطقة يُكتب مرساةً
// جديدة (الملف + pages.hash) فتستهلكه المنطقة التالية — BG-02 ذات المنطقتين تثبت
// استقلال كل منطقة (خارج الاتحاد لا يتغير أبداً).
//
// القياسات لكل منطقة (ضد الزوج النظيف clean PNG):
// - flat-fill: residualCount (شبيبشيف داخل قناع المنطقة > residualTol=8) يجب = 0
//   حرفياً (نطاق البيان residualMaxCount=0).
// - gradient-fill: كسر البقايا residualCount/affectedPx ≤ gradientResidualMaxFrac
//   (0.005 — نطاق البيان؛ affectedPx من ناتج المحرك نفسه).
// - الخارج: خارج اتحاد مناطق الحالة كلها — فرق بتّي تام 4 قنوات ضد الوسخ الأصلي
//   = 0 (اتحاد المناطق هو الحد الفاصل: تعبئة منطقة سابقة في السلسلة مشروعة).
// - needs-cloud: تثبيت ثنائي الاتجاه (ترقية P11): outRgbaSha256 == inRgbaSha256
//   (بصمة RGBA الخام للمدخل عند تلك النقطة — المرساة تُعاد قراءتها من القرص بعد
//   الرفض: الرفض لا يغيّر الصورة أبداً) ∧ affectedPx=0 ∧ route+reason يطابقان
//   expectRoute/expectReason من المخطط حرفياً (مع الخطأ المصنَّف
//   BACKGROUND_RESTORATION_NEEDS_CLOUD:<reason>). قياسات الرفض تُسجَّل بصدق
//   (البقايا كبيرة داخل المنطقة — شهادة الرفض لا زينة). انحراف المسار أو السبب
//   عن المخطط ⇒ رفض الكتابة والخروج 1 — هذه هي البوابة التي أجبرت TR-07/10-24:
//   الذهبي يقسر المحرك على مطابقة عقد المجموعة.
//
// لدغات الطفر (إشعال البوابة عمداً قبل أي كتابة — أي لدغة لم تُشعل ⇒ فشل ذاتي
// والخروج 1؛ ذهبيٌ ببوابة خرقاء لا يُكتب):
// (1) عبث sha256 بنيّة بتحوير بايت: قلب خانة سداسية في pageSha256 لBG-01 ⇒ بوابة
//     سلسلة العطلة (القرص ≠ البيان) تشتعل وجوباً؛ وقلب خانة في outRgbaSha256 لأول
//     منطقة رفض ⇒ التثبيت الثنائي (out ≠ in) يشتعل وجوباً.
// (2) قلب expectRoute لBG-11 إلى flat-fill (الفعلي needs-cloud) ⇒ بوابة المسار.
// (3) قلب expectRoute لBG-01 إلى needs-cloud (الفعلي flat-fill) ⇒ بوابة المسار.
//
// سلسلة العطلة قبل أي قياس: بصمات sha256 لملفات الوسخ والنظيف على القرص تطابق
// البيان حرفياً (بصمات القرص = بصمات البيان). حرّاس الترتيب/العدد مرآة المولّد:
// الحالات BG-01..BG-21 متسلسلة حرفياً، 22 منطقة بلا تكرار بترتيب البيان، وتعداد
// المسارات المجمد 4/2/16 بالمناطق (flat/gradient/needs-cloud).
//
// NOTE: cloudPractice (BG-21) لا تُستهلك هنا أبداً — السحاب لا يُثبَّت بصمات
// (صف 33)؛ تستهلكها اختبارات store-path حصراً.
//
// التشغيل من جذر المستودع:  node scripts/gen-background-restoration-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'background-restoration');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'background-restoration-golden.json');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'backgroundRestoration.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'backgroundRestoration.ts')).href;
const TRADITIONAL_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'traditional.ts')).href;
const SCHEMA_PATH = join(ROOT, 'src', 'main', 'db', 'schema.sql');

const CASE_COUNT = 21;
const REGION_COUNT = 22;
const STAMP = 'P12 fixed-stamp (deterministic — no live clock)';
const NOTE =
  'cloudPractice (BG-21) لا تُستهلك هنا أبداً — السحاب لا يُثبَّت بصمات (صف 33)؛ تستهلكها اختبارات store-path حصراً. ' +
  'raw-RGBA law: sha256 over raw input/output RGBA bytes only — the stored candidate PNG is decoded back (lossless) and hashed ' +
  'over its raw RGBA; the PNG container never enters the hash (P08 law). Coverage: the full tests/fixtures/corpus/' +
  'background-restoration/ corpus (21 cases / 22 regions) through the LIVE full lifecycle ' +
  "runBackgroundRestoration(db, projectDir, pageId, {regionId, method:'traditional'}) on a real per-case project DB " +
  '(src/main/db/schema.sql verbatim) with regions chained on the evolved image (P11 pattern — each region output becomes ' +
  'the next page anchor). needs-cloud refusals are TWO-SIDED pinned: outRgbaSha256 == inRgbaSha256 (the anchor is re-read ' +
  'from disk after the refusal — honest refusal never alters the image) and affectedPx == 0 and route+reason must match ' +
  'expectRoute/expectReason verbatim; refusal residuals are recorded honestly (ink intact).';

/** الترتيب الحرفي المتوقع للحالات — حماية من انزياح الترتيب (نمط gen-inpaint-golden.mjs). */
const EXPECTED_CASE_ORDER = [
  'BG-01', 'BG-02', 'BG-03', 'BG-04', 'BG-05', 'BG-06', 'BG-07',
  'BG-08', 'BG-09', 'BG-10', 'BG-11', 'BG-12', 'BG-13', 'BG-14',
  'BG-15', 'BG-16', 'BG-17', 'BG-18', 'BG-19', 'BG-20', 'BG-21',
];

/** تعداد المسارات المجمد بالمناطق — مرآة مولّد العطلة (4 flat + 2 gradient + 16 needs-cloud). */
const EXPECTED_ROUTE_TALLY = { 'flat-fill': 4, 'gradient-fill': 2, 'needs-cloud': 16 };

// ── تقييم TS مضمّن: يستورد المحرك والعقود الحية ويطبع قياسات JSON نقية على stdout ──
const EVAL_BODY = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const Database = (await import('better-sqlite3')).default;
  const sharp = (await import('sharp')).default;
  const MANIFEST = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const SCHEMA_SQL = readFileSync(SCHEMA_PATH, 'utf8');

  function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

  // ══ المقاييس (مرآة tests/helpers/imageMetrics.ts — معاد تنفيذها: التقييم ذاتي الاحتواء) ══
  function chebyshevPx(a, b, i) {
    const o = i * 4;
    return Math.max(Math.abs(a[o] - b[o]), Math.abs(a[o + 1] - b[o + 1]), Math.abs(a[o + 2] - b[o + 2]));
  }
  function requireLens(fn, bufs, px) {
    for (const b of bufs) {
      if (!b || b.length !== px * 4) throw new Error('golden.' + fn + ': طول RGBA ' + (b ? b.length : 'معدوم') + ' ≠ ' + (px * 4));
    }
  }
  function countResidual(out, clean, mask, tol) {
    const px = mask.width * mask.height;
    requireLens('countResidual', [out, clean], px);
    let n = 0;
    for (let p = 0; p < px; p++) {
      if (mask.data[p] !== 255) continue;
      if (chebyshevPx(out, clean, p) > tol) n++;
    }
    return n;
  }
  function countDiffOutsideMask(out, orig, mask) {
    const px = mask.width * mask.height;
    requireLens('countDiffOutsideMask', [out, orig], px);
    let n = 0;
    for (let p = 0; p < px; p++) {
      if (mask.data[p] !== 0) continue;
      const o = p * 4;
      if (out[o] !== orig[o] || out[o + 1] !== orig[o + 1] || out[o + 2] !== orig[o + 2] || out[o + 3] !== orig[o + 3]) n++;
    }
    return n;
  }
  function maxChannelErr(out, clean, mask) {
    const px = mask.width * mask.height;
    requireLens('maxChannelErr', [out, clean], px);
    let m = 0;
    for (let p = 0; p < px; p++) {
      if (mask.data[p] !== 255) continue;
      const e = chebyshevPx(out, clean, p);
      if (e > m) m = e;
    }
    return m;
  }
  function maskPixelCount(mask) {
    let n = 0;
    for (let i = 0; i < mask.data.length; i++) if (mask.data[i] === 255) n++;
    return n;
  }
  async function decodeRgbaBytes(bytes) {
    const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error('golden.decodeRgbaBytes: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  // ══ إقلاع قاعدة مشروع حقيقي (خصوصية P12: مخطط المستودع الحي schema.sql حرفياً) ══
  function bootstrapProject(c, pageId) {
    const projDir = mkdtempSync(join(tmpdir(), 'bg-golden-'));
    mkdirSync(join(projDir, 'pages'), { recursive: true });
    const pageRel = 'pages/' + c.page;
    copyFileSync(join(CORPUS_DIR, c.page), join(projDir, pageRel));
    const db = new Database(join(projDir, 'project.db'));
    db.exec(SCHEMA_SQL);
    db.prepare('INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)')
      .run('ch-bg', 'عطلة ترميم الخلفية');
    const pageHash = sha256(readFileSync(join(projDir, pageRel)));
    db.prepare(
      'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
      "VALUES (?, 'ch-bg', 0, ?, ?, ?, ?, ?, NULL, 'imported')",
    ).run(pageId, c.page, pageRel, c.width, c.height, pageHash);
    const insRegion = db.prepare(
      'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
      "VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')",
    );
    for (const region of c.regions) {
      insRegion.run(region.regionId, pageId, region.regionType, JSON.stringify(region.bbox), JSON.stringify(region.polygon));
    }
    return { projDir, db, pageRel };
  }

  const cases = [];
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgbaBytes(readFileSync(join(CORPUS_DIR, c.page)));
    const clean = await decodeRgbaBytes(readFileSync(join(CORPUS_DIR, c.page.replace(/\\.png$/, '.clean.png'))));
    if (dirty.width !== c.width || dirty.height !== c.height || clean.width !== c.width || clean.height !== c.height) {
      throw new Error('golden: أبعاد ' + c.caseId + ' على القرص تخالف البيان');
    }
    const pageId = 'page-' + c.caseId.toLowerCase();
    // أقنعة المناطق من هندسة البيان عبر باني المحرك نفسه (مرآة buildZoneMaskFromGeometry في P10)
    const zones = c.regions.map((region) => {
      const geo = {
        regionId: region.regionId,
        regionType: region.regionType,
        bbox: { x: region.bbox.x, y: region.bbox.y, w: region.bbox.w, h: region.bbox.h },
        polygon: region.polygon,
        locked: false,
      };
      const z = ENGINE.buildBackgroundZoneMask(geo, c.width, c.height);
      if (z === null) {
        throw new Error('golden: buildBackgroundZoneMask أعاد null لـ ' + region.regionId + ' (مضلع < 3 رؤوس؟ — قانون 12-2)');
      }
      return z;
    });
    // اتحاد مناطق الحالة — «الخارج» يقاس خارجه حصرياً (تعبئة منطقة سابقة بالسلسلة مشروعة)
    const union = { width: c.width, height: c.height, data: new Uint8Array(c.width * c.height) };
    for (const z of zones) {
      for (let i = 0; i < union.data.length; i++) if (z.data[i] > 0) union.data[i] = 255;
    }
    const boot = bootstrapProject(c, pageId);
    const anchorAbs = join(boot.projDir, boot.pageRel);
    const regions = [];
    try {
      for (let k = 0; k < c.regions.length; k++) {
        const region = c.regions[k];
        const inRgba = await decodeRgbaBytes(readFileSync(anchorAbs));
        const inRgbaSha256 = sha256(inRgba.rgba);
        // برهان الحتمية داخل التمريرة نفسها: تشغيلتان كاملتان لدورة الحياة على المرساة نفسها
        const r1 = await ENGINE.runBackgroundRestoration(boot.db, boot.projDir, pageId, { regionId: region.regionId, method: 'traditional' });
        const r2 = await ENGINE.runBackgroundRestoration(boot.db, boot.projDir, pageId, { regionId: region.regionId, method: 'traditional' });
        let deterministic = r1.status === r2.status && r1.route === r2.route && r1.reason === r2.reason
          && r1.error === r2.error && r1.affectedPx === r2.affectedPx;
        let outRgba = null;
        let outBytes = null;
        if (r1.status === 'CANDIDATE') {
          if (r1.candidateRelPath === null) throw new Error('golden: CANDIDATE بلا مسار مصنوع لـ ' + region.regionId + ' — فساد ناتج');
          outBytes = readFileSync(join(boot.projDir, r1.candidateRelPath));
          outRgba = await decodeRgbaBytes(outBytes);
          if (r2.status !== 'CANDIDATE' || r2.candidateRelPath === null) {
            deterministic = false;
          } else {
            const out2 = await decodeRgbaBytes(readFileSync(join(boot.projDir, r2.candidateRelPath)));
            if (sha256(out2.rgba) !== sha256(outRgba.rgba)) deterministic = false;
          }
        } else {
          // الرفض الأمين بلا مصنوع — المخرج هو المرساة نفسها: إعادة قراءة أمينة من القرص
          // (الرفض لا يغيّر الصورة أبداً — وهذا القياس نفسه هو الضلع الثاني للتثبيت)
          outRgba = await decodeRgbaBytes(readFileSync(anchorAbs));
        }
        const outRgbaSha256 = sha256(outRgba.rgba);
        const tol = region.asserts.residualTol === null ? 8 : region.asserts.residualTol;
        regions.push({
          regionId: region.regionId,
          route: r1.route,
          reason: r1.reason,
          status: r1.status,
          error: r1.error,
          affectedPx: r1.affectedPx,
          inRgbaSha256,
          outRgbaSha256,
          residualCount: countResidual(outRgba.rgba, clean.rgba, zones[k], tol),
          outsideDiffCount: countDiffOutsideMask(outRgba.rgba, dirty.rgba, union),
          maxChannelErr: maxChannelErr(outRgba.rgba, clean.rgba, zones[k]),
          zonePx: maskPixelCount(zones[k]),
          deterministic,
        });
        // السلسلة على الصورة المتطورّة (مرآة P11): مصنوع التشغيلة الأولى يصبح المرساة الجديدة
        if (outBytes !== null) {
          writeFileSync(anchorAbs, outBytes);
          boot.db.prepare('UPDATE pages SET hash = ? WHERE id = ?').run(sha256(outBytes), pageId);
        }
      }
    } finally {
      boot.db.close();
      rmSync(boot.projDir, { recursive: true, force: true });
    }
    cases.push({ caseId: c.caseId, pageInRgbaSha256: sha256(dirty.rgba), regions });
  }
  console.log(JSON.stringify({
    engineVersion: BACKGROUND_RESTORATION_ENGINE_VERSION,
    traditionalEngineVersion: TRADITIONAL_ENGINE_VERSION,
    corpusManifestVersion: MANIFEST.version,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    cases,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as ENGINE from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import { BACKGROUND_RESTORATION_ENGINE_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
  'import { TRADITIONAL_ENGINE_VERSION } from ' + JSON.stringify(TRADITIONAL_URL) + ';\n' +
  'const MANIFEST_PATH = ' + JSON.stringify(MANIFEST_PATH) + ';\n' +
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
  'const SCHEMA_PATH = ' + JSON.stringify(SCHEMA_PATH) + ';\n' +
  EVAL_BODY;

/**
 * تمريرة تقييم واحدة — مرآة scripts/text-removal-evidence.mjs:215-222 حرفياً:
 * TSX_TSCONFIG_PATH (متغير بيئة) بدل علم --tsconfig (الذي يشنّق هنا) — المحرك
 * أول وحدة تُحمّل عبر eval يمتد فيها استيراد اسمي (@shared/* عبر ai/errors.ts).
 */
function runEvalPass() {
  return execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  });
}

const sha256File = (abs) => createHash('sha256').update(readFileSync(abs)).digest('hex');

/** تحقق سلسلة العطلة: بصمات القرص = بصمات البيان حرفياً (وسخ ونظيف معاً). */
function verifyCorpusIntegrity(manifest) {
  const problems = [];
  for (const c of manifest.cases) {
    const dirtyAbs = join(CORPUS_DIR, c.page);
    const cleanAbs = join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png'));
    if (sha256File(dirtyAbs) !== c.pageSha256) problems.push(`${c.caseId}: بصمة الوسخ على القرص تخالف البيان (${c.page})`);
    if (sha256File(cleanAbs) !== c.cleanSha256) problems.push(`${c.caseId}: بصمة النظيف على القرص تخالف البيان`);
  }
  return problems;
}

/** حرّاس الترتيب/العدد — مرآة مولّد العطلة: BG-01..BG-21 متسلسلة، 22 منطقة بلا
 *  تكرار بترتيب البيان، وتعداد المسارات المجمد 4/2/16 بالمناطق. */
function verifyOrderGuards(manifest) {
  const problems = [];
  if (manifest.caseCount !== CASE_COUNT) problems.push(`caseCount=${manifest.caseCount} ≠ ${CASE_COUNT}`);
  if (manifest.regionCount !== REGION_COUNT) problems.push(`regionCount=${manifest.regionCount} ≠ ${REGION_COUNT}`);
  if (manifest.cases.length !== CASE_COUNT) problems.push(`عدد الحالات ${manifest.cases.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASE_COUNT; i++) {
    if (manifest.cases[i] && manifest.cases[i].caseId !== EXPECTED_CASE_ORDER[i]) {
      problems.push(`ترتيب الحالات انحرف عند ${i}: ${manifest.cases[i] ? manifest.cases[i].caseId : 'مفقودة'} ≠ ${EXPECTED_CASE_ORDER[i]}`);
    }
  }
  let total = 0;
  const seen = new Set();
  for (const c of manifest.cases) {
    if (!Array.isArray(c.regions)) problems.push(`${c.caseId}: regions ليس مصفوفة`);
    else {
      for (const r of c.regions) {
        total++;
        if (seen.has(r.regionId)) problems.push(`regionId مكرر في البيان: ${r.regionId}`);
        seen.add(r.regionId);
      }
    }
  }
  if (total !== REGION_COUNT) problems.push(`عدد المناطق ${total} ≠ ${REGION_COUNT}`);
  const tally = {};
  for (const c of manifest.cases) for (const r of c.regions) tally[r.expectRoute] = (tally[r.expectRoute] ?? 0) + 1;
  for (const [route, count] of Object.entries(EXPECTED_ROUTE_TALLY)) {
    if ((tally[route] ?? 0) !== count) problems.push(`تعداد المسار ${route}=${tally[route] ?? 0} ≠ ${count} (المجمد)`);
  }
  if (manifest.routesByRegion) {
    for (const [route, count] of Object.entries(EXPECTED_ROUTE_TALLY)) {
      if (manifest.routesByRegion[route] !== count) {
        problems.push(`routesByRegion.${route}=${manifest.routesByRegion[route]} ≠ ${count} (المجمد)`);
      }
    }
  }
  return problems;
}

/**
 * بوابة النزاهة — كل شرط رفض موثّق (لا يُكتب ذهبي عند أي خرق، ولا تُضعَّف بوابة
 * أبداً):
 * - بصمات سداسية سليمة (مدخل ومخرج)؛ حتمية التشغيلتين داخل التمريرة؛ بداية
 *   السلسلة (مدخل المنطقة الأولى = بصمة الوسخ المفكوك) واستمراريتها (مدخل كل
 *   منطقة تالية = بصمة مخرج سابقتها — الصورة المتطورّة).
 * - انحراف المسار أو السبب عن بيان العطلة يُرفض (route/reason drift refuses
 *   the golden) — البوابة التي أجبرت TR-07/10-24.
 * - التعبئة: status=CANDIDATE بلا خطأ وبأثر > 0؛ الخارج (خارج الاتحاد) صفر
 *   فرق بتّي 4 قنوات ضد الوسخ الأصلي؛ flat: residualCount ≤ residualMaxCount
 *   (0 حرفياً)؛ gradient: كسر residualCount/affectedPx ≤ gradientResidualMaxFrac.
 * - needs-cloud: تثبيت ثنائي الاتجاه — affectedPx=0 ∧ بصمة المخرج = بصمة المدخل
 *   عند تلك النقطة (الرفض لا يغيّر الصورة) ∧ الخطأ المصنَّف حرفياً.
 */
function integrityGate(ev, manifest) {
  const failures = [];
  if (ev.cases.length !== CASE_COUNT) failures.push(`عدد حالات التقييم ${ev.cases.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < ev.cases.length; i++) {
    const evCase = ev.cases[i];
    const mCase = manifest.cases[i];
    if (!evCase || !mCase || evCase.caseId !== mCase.caseId) {
      failures.push(`حالة التقييم ${i} لا تطابق البيان`);
      continue;
    }
    if (evCase.regions.length !== mCase.regions.length) {
      failures.push(`${mCase.caseId}: عدد مناطق التقييم ${evCase.regions.length} ≠ ${mCase.regions.length}`);
      continue;
    }
    let prevOutSha = null;
    for (let j = 0; j < evCase.regions.length; j++) {
      const er = evCase.regions[j];
      const mr = mCase.regions[j];
      if (!er || !mr || er.regionId !== mr.regionId) {
        failures.push(`${mCase.caseId}/${j}: ترتيب المناطق انحرف (${er ? er.regionId : 'مفقودة'} ≠ ${mr ? mr.regionId : 'مفقودة'})`);
        prevOutSha = er ? er.outRgbaSha256 : null;
        continue;
      }
      const tag = `${mCase.caseId}/${mr.regionId}`;
      if (!/^[0-9a-f]{64}$/.test(er.inRgbaSha256)) failures.push(`${tag}: بصمة المدخل غير سداسية سليمة`);
      if (!/^[0-9a-f]{64}$/.test(er.outRgbaSha256)) failures.push(`${tag}: بصمة المخرج غير سداسية سليمة`);
      if (er.deterministic !== true) {
        failures.push(`${tag}: التشغيلتان غير متطابقتين (حالة/مسار/سبب/بصمة/أثر) — لا ذهبي فوق محرك غير حتمي`);
      }
      // سلسلة الصورة المتطورّة: البداية ثم الاستمرارية (مرآة P11 — BG-02 تثبتها)
      if (j === 0) {
        if (er.inRgbaSha256 !== evCase.pageInRgbaSha256) {
          failures.push(`${tag}: مدخل أول منطقة ≠ بصمة الوسخ المفكوك — السلسلة لا تبدأ من العطلة`);
        }
      } else if (prevOutSha !== null && er.inRgbaSha256 !== prevOutSha) {
        failures.push(`${tag}: مدخل المنطقة ≠ مخرج سابقتها — انقطاع سلسلة الصورة المتطورّة`);
      }
      prevOutSha = er.outRgbaSha256;
      if (er.route !== mr.expectRoute) {
        failures.push(`${tag}: مسار فعلي ${er.route} ≠ المتوقع ${mr.expectRoute} — انحراف المسار يُرفض`);
        continue;
      }
      if (er.reason !== mr.expectReason) {
        failures.push(`${tag}: سبب فعلي ${JSON.stringify(er.reason)} ≠ المتوقع ${JSON.stringify(mr.expectReason)} — انحراف السبب يُرفض`);
        continue;
      }
      if (er.outsideDiffCount !== 0) {
        failures.push(`${tag}: outsideDiffCount=${er.outsideDiffCount} ≠ 0 — المحرك لمس خارج اتحاد مناطق الحالة`);
      }
      if (mr.expectRoute === 'needs-cloud') {
        // الرفض الأمين مُثبَّت من الطرفين + الخطأ المصنَّف حرفياً
        if (er.status !== 'FAILED') failures.push(`${tag}: رفض بحالة ${er.status} ≠ FAILED`);
        if (er.error !== `BACKGROUND_RESTORATION_NEEDS_CLOUD:${mr.expectReason}`) {
          failures.push(`${tag}: خطأ الرفض "${er.error}" ≠ المصنَّف BACKGROUND_RESTORATION_NEEDS_CLOUD:${mr.expectReason}`);
        }
        if (er.affectedPx !== 0) failures.push(`${tag}: رفض needs-cloud بأثر تعبئة ${er.affectedPx}`);
        if (er.outRgbaSha256 !== er.inRgbaSha256) {
          failures.push(`${tag}: رفض needs-cloud غيّر الصورة — بصمة المخرج ≠ بصمة المدخل`);
        }
        continue;
      }
      // مسارا التعبئة
      if (er.status !== 'CANDIDATE') failures.push(`${tag}: تعبئة بحالة ${er.status} ≠ CANDIDATE`);
      if (er.error !== null) failures.push(`${tag}: تعبئة بخطأ "${er.error}" — لا شهادة ممكنة`);
      if (er.affectedPx <= 0) failures.push(`${tag}: مسار تعبئة بأثر ${er.affectedPx} ≤ 0 — مصنوع فارغ`);
      if (mr.expectRoute === 'flat-fill' && er.residualCount > mr.asserts.residualMaxCount) {
        failures.push(`${tag}: residualCount=${er.residualCount} > نطاق البيان ${mr.asserts.residualMaxCount} (flat — يجب 0 حرفياً)`);
      }
      if (mr.expectRoute === 'gradient-fill') {
        const frac = er.affectedPx > 0 ? er.residualCount / er.affectedPx : 1;
        if (frac > mr.asserts.gradientResidualMaxFrac) {
          failures.push(
            `${tag}: كسر بقايا التدرج ${(frac * 100).toFixed(3)}% > ${(mr.asserts.gradientResidualMaxFrac * 100).toFixed(1)}% ` +
              `(residualCount=${er.residualCount} / affectedPx=${er.affectedPx})`,
          );
        }
      }
    }
  }
  return failures;
}

/** تحوير بايت بنيّة في بصمة سداسية: الخانة الأولى تُقلب إلى '0' إن لم تكن
 *  وإلا إلى '1' — قيمة تبقى سليمة الشكل (64 سداسية) وتتغير حتماً. */
function flipHexByte(hex) {
  return (hex[0] === '0' ? '1' : '0') + hex.slice(1);
}

/**
 * لدغات الطفر — إشعال البوابات عمداً فوق نتائج حقيقية (بوابات خضراء ثبتت
 * أولاً): كل لدغة تُشعل بوابتها وجوباً وإلا فشل ذاتي (ذهبي ببوابة خرقاء لا
 * يُكتب). اللدغات فوق نسخ عميقة (structuredClone) — الأصل لا يُمسّ:
 * (1أ) تحوير بايت في pageSha256 لBG-01 ⇒ سلسلة العطلة (القرص ≠ البيان).
 * (1ب) تحوير بايت في outRgbaSha256 لأول منطقة رفض ⇒ التثبيت الثنائي (out ≠ in).
 * (2) قلب expectRoute لBG-11 إلى flat-fill ⇒ بوابة المسار (الفعلي needs-cloud).
 * (3) قلب expectRoute لBG-01 إلى needs-cloud ⇒ بوابة المسار (الفعلي flat-fill).
 */
function mutationBites(ev, manifest) {
  const selfFailures = [];
  const biteDiskSha = structuredClone(manifest);
  const case01 = biteDiskSha.cases.find((c) => c.caseId === 'BG-01');
  if (!case01) {
    selfFailures.push('لدغة بصمة القرص: BG-01 مفقودة من البيان — مستحيل بعد حرّاس الترتيب');
  } else {
    case01.pageSha256 = flipHexByte(case01.pageSha256);
    if (verifyCorpusIntegrity(biteDiskSha).length === 0) {
      selfFailures.push('لدغة بصمة القرص (تحوير بايت في pageSha256 لBG-01) لم تُشعل بوابة سلسلة العطلة');
    }
  }
  const biteOutSha = structuredClone(ev);
  let refusal = null;
  let refusalTag = '';
  for (const c of biteOutSha.cases) {
    for (const r of c.regions) {
      if (r.route === 'needs-cloud') { refusal = r; refusalTag = `${c.caseId}/${r.regionId}`; break; }
    }
    if (refusal !== null) break;
  }
  if (refusal === null) {
    selfFailures.push('لدغة بصمة المخرج: لا منطقة رفض في النتائج — مستحيل بعد بوابة النزاهة (16 متوقعة)');
  } else {
    refusal.outRgbaSha256 = flipHexByte(refusal.outRgbaSha256);
    if (integrityGate(biteOutSha, manifest).length === 0) {
      selfFailures.push(`لدغة بصمة المخرج (تحوير بايت في outRgbaSha256 لـ${refusalTag}) لم تُشعل التثبيت الثنائي`);
    }
  }
  const bite11 = structuredClone(manifest);
  const region11 = bite11.cases.find((c) => c.caseId === 'BG-11')?.regions[0];
  if (!region11) {
    selfFailures.push('لدغة BG-11: المنطقة مفقودة من البيان — مستحيل بعد حرّاس الترتيب');
  } else {
    region11.expectRoute = 'flat-fill';
    if (integrityGate(ev, bite11).length === 0) {
      selfFailures.push('لدغة قلب expectRoute لBG-11 إلى flat-fill لم تُشعل بوابة المسار');
    }
  }
  const bite01 = structuredClone(manifest);
  const region01 = bite01.cases.find((c) => c.caseId === 'BG-01')?.regions[0];
  if (!region01) {
    selfFailures.push('لدغة BG-01: المنطقة مفقودة من البيان — مستحيل بعد حرّاس الترتيب');
  } else {
    region01.expectRoute = 'needs-cloud';
    if (integrityGate(ev, bite01).length === 0) {
      selfFailures.push('لدغة قلب expectRoute لBG-01 إلى needs-cloud لم تُشعل بوابة المسار');
    }
  }
  return selfFailures;
}

/** تقرير لكل منطقة — يُطبع دائماً (نجاحاً أو رفضاً). */
function printReport(ev) {
  console.log('caseId/regionId       | route          | reason            | outSha256(16)   | affectedPx | residual | outDiff | maxErr | zonePx | det×2');
  for (const c of ev.cases) {
    for (const r of c.regions) {
      const reason = r.reason === null ? '—' : r.reason;
      console.log(
        `${c.caseId}/${r.regionId.padEnd(14)} | ${r.route.padEnd(14)} | ${reason.padEnd(17)} | ${r.outRgbaSha256.slice(0, 16).padEnd(16)} | ` +
          `${String(r.affectedPx).padStart(9)} | ${String(r.residualCount).padStart(8)} | ${String(r.outsideDiffCount).padStart(7)} | ` +
          `${String(r.maxChannelErr).padStart(6)} | ${String(r.zonePx).padStart(6)} | ${r.deterministic ? '✓' : '✗'}`,
      );
    }
  }
}

function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const orderProblems = verifyOrderGuards(manifest);
  if (orderProblems.length > 0) {
    console.error('gen-background-restoration-golden: رفض — حرّاس الترتيب/العدد انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('gen-background-restoration-golden: رفض — سلسلة العطلة مكسورة (القرص ≠ البيان):');
    for (const p of corpusProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }

  // قانون التمريرتين: التقييم كله مرتين بتطابق بتّي — أي انزياح يُرمى بلا ذهبي
  const pass1 = runEvalPass();
  const pass2 = runEvalPass();
  if (pass1 !== pass2) {
    console.error('gen-background-restoration-golden: رفض — التمريرتان غير متطابقتين بتّياً (لا يُكتب ذهبي)');
    process.exit(1);
  }
  const ev = JSON.parse(pass1);

  const failures = integrityGate(ev, manifest);
  printReport(ev);
  if (failures.length > 0) {
    console.error(`gen-background-restoration-golden: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  // لدغات الطفر: البوابات خضراء فوق الحقيقة — نتأكد أنها تعضّ فعلاً قبل الكتابة
  const bites = mutationBites(ev, manifest);
  if (bites.length > 0) {
    console.error(`gen-background-restoration-golden: فشل ذاتي — ${bites.length} لدغة طفر لم تُشعل بوابتها (بوابة خرقاء لا تُكتب):`);
    for (const b of bites) console.error(`  ✗ ${b}`);
    process.exit(1);
  }

  const regionTotal = ev.cases.reduce((n, c) => n + c.regions.length, 0);
  const fixture = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: ev.sharpVersion,
    vipsVersion: ev.vipsVersion,
    engineVersion: ev.engineVersion,
    traditionalEngineVersion: ev.traditionalEngineVersion,
    corpusManifestVersion: ev.corpusManifestVersion,
    caseCount: CASE_COUNT,
    regionCount: regionTotal,
    note: NOTE,
    cases: ev.cases,
  };
  mkdirSync(dirname(FIXTURE), { recursive: true });
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
  const routes = {};
  for (const c of ev.cases) for (const r of c.regions) routes[r.route] = (routes[r.route] ?? 0) + 1;
  console.log(`✓ تمريرتا tsx-eval بتّياً متطابقتان (${Buffer.byteLength(pass1)} بايت لكل تمريرة)`);
  console.log(`✓ لدغات الطفر الأربع اشتعلت (بصمة القرص · بصمة المخرج · BG-11→flat-fill · BG-01→needs-cloud)`);
  console.log(
    `✓ كُتب ${FIXTURE} — ${CASE_COUNT} حالة / ${regionTotal} منطقة ` +
      `(flat=${routes['flat-fill'] ?? 0} · gradient=${routes['gradient-fill'] ?? 0} · needs-cloud=${routes['needs-cloud'] ?? 0})`,
  );
  console.log(
    `✓ الإصدارات من الوحدات الحية: engine=${ev.engineVersion} · traditional=${ev.traditionalEngineVersion} · ` +
      `corpus=v${ev.corpusManifestVersion} · sharp=${ev.sharpVersion} · vips=${ev.vipsVersion}`,
  );
}
main();
