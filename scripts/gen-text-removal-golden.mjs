// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 10 (FR-T5-001 · صف 10 من مصفوفة القبول) · gen-text-removal-golden.mjs
// مولّد العطلة الذهبية لمحرك إزالة النص — بصمات sha256 فوق بايتات RGBA الخام
// للمخرج (قبل أي ترميز PNG — قانون P08: حاوية PNG لا تُثبَّت أبداً).
//
// الآلية (مرآة gen-traditional-golden.mjs حرفياً + درس text-removal-evidence.mjs):
// القيم المتوقعة يحسبها تقييم TS مضمّن يستورد المحرك الحي
// src/main/services/cleaning/textRemoval.ts (buildZoneMaskFromGeometry +
// runTextRemovalCore) والعقود الحية (TEXT_REMOVAL_ENGINE_VERSION من
// src/shared/cleaning/textRemoval.ts · TRADITIONAL_ENGINE_VERSION من
// src/shared/cleaning/traditional.ts) عبر مسارات file:// ويُشغَّل بـ
// execFileSync('npx', ['tsx', '-e', SRC]). التحقق المزدوج: التقييم كله يُشغَّل
// مرتين ويُطالب بتطابق stdout بتّياً — أي انزياح يُرمى ولا يُكتب ذهبي.
//
// ⚠ درس البنية المحروق مرة (موثّق في scripts/text-removal-evidence.mjs:210-222):
// استيراد المحرك عبر tsx-eval يمتد فيه استيراد اسمي (@shared/* عبر
// ai/errors.ts من cleaningInpaint) — علم --tsconfig CLI علّق تجريبياً في هذه
// البيئة (يشنّق) بينما متغير البيئة TSX_TSCONFIG_PATH يعمل — نستخدمه حصراً.
//
// الحالات: عطلة tests/fixtures/corpus/text-removal/ كلها — 14 حالة و31 منطقة،
// تُقرأ من البيان حرفياً (لا إحداثيات مثبتة هنا): لكل حالة تُفكّ صفحتا الوسخ
// والنظيف (sharp ensureAlpha raw) وتتوالى مناطقها على الصورة المتطورّة
// (نمط scripts/text-removal-evidence.mjs — كل منطقة لا تلمس إلا منطقتها)؛
// لكل منطقة يُبنى القناع عبر buildZoneMaskFromGeometry من مدخل البيان ثم
// يُشغَّل runTextRemovalCore مرتين (برهان الحتمية داخل التمريرة نفسها) وتُقاس
// بنفس رياضيات tests/helpers/imageMetrics.ts (معاد تنفيذها — التقييم ذاتي
// الاحتواء، المساعد TS والسكربت mjs): residualCount/outsideDiffCount/maxChannelErr.
// TR-07 (الرفض الأمين needs-cloud) يُثبَّت ذهبياً: مساره route='needs-cloud'
// وبصمة مخرجه = بصمة مدخله حرفياً (الرفض لا يغيّر الصورة) — مع قياسات صادقة
// (الحبر باقٍ ⇒ بقايا كبيرة داخل القناع — شهادة الرفض لا زينة).
//
// سلسلة العطلة قبل أي قياس: بصمات sha256 لملفات الوسخ والنظيف على القرص تطابق
// البيان حرفياً — لا ذهبي فوق عطلة راكدة/معدّلة. حرّاس الترتيب: الحالات
// TR-01..TR-14 متسلسلة حرفياً وregionIds بترتيب البيان (نمط EXPECTED_ORDER
// المجمد من gen-inpaint-golden.mjs).
//
// المسار السحابي (cloud-dispatch) لا يُثبَّت بصماتٍ أبداً (صف 33) — العطلة
// للمسار التقليدي الحتمي حصراً.
//
// التشغيل من جذر المستودع:  node scripts/gen-text-removal-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'text-removal');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'text-removal-golden.json');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'textRemoval.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'textRemoval.ts')).href;
const TRADITIONAL_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'traditional.ts')).href;

const CASE_COUNT = 14;
const REGION_COUNT = 31;
const STAMP = 'P10 fixed-stamp (deterministic — no live clock)';
const NOTE =
  'raw-RGBA law: sha256 over the raw output RGBA pre-encode, raw-math verbs only; cloud path NEVER fingerprint-pinned (row 33). ' +
  'Coverage: the full tests/fixtures/corpus/text-removal/ corpus (14 cases / 31 regions) via the live engine core ' +
  '(buildZoneMaskFromGeometry + runTextRemovalCore, fillMode=ink), regions chained on the evolved image per region order ' +
  '(scripts/text-removal-evidence.mjs pattern). TR-07 needs-cloud is GOLDEN-PINNED: route=needs-cloud and outRgbaSha256 equals ' +
  'the input hash (honest refusal never alters the image); its residual measurements certify the refusal (ink intact). ' +
  'PNG container bytes are never pinned (P08 law — cross-platform safety); sharp/vips versions are tripwired by the consumer test.';
/** الترتيب الحرفي المتوقع للحالات — حماية من انزياح الترتيب (نمط gen-inpaint-golden.mjs). */
const EXPECTED_CASE_ORDER = [
  'TR-01', 'TR-02', 'TR-03', 'TR-04', 'TR-05', 'TR-06', 'TR-07',
  'TR-08', 'TR-09', 'TR-10', 'TR-11', 'TR-12', 'TR-13', 'TR-14',
];

// ── تقييم TS مضمّن: يستورد المحرك والعقود الحية ويطبع قياسات JSON نقية على stdout ──
const EVAL_BODY = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { readFileSync } = await import('node:fs');
  const sharp = (await import('sharp')).default;
  const MANIFEST = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));

  function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

  // ---- نفس رياضيات tests/helpers/imageMetrics.ts (معاد تنفيذها — التقييم ذاتي الاحتواء) ----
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
  function countOutsideDiff(out, orig, mask) {
    const px = mask.width * mask.height;
    requireLens('countOutsideDiff', [out, orig], px);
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
  function zonePixelCount(mask) {
    let n = 0;
    for (let i = 0; i < mask.data.length; i++) if (mask.data[i] === 255) n++;
    return n;
  }
  async function decodeRgba(absPath) {
    const { data, info } = await sharp(readFileSync(absPath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error('golden.decodeRgba: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  const cases = [];
  const zonePx = {};
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgba(CORPUS_DIR + '/' + c.page);
    const clean = await decodeRgba(CORPUS_DIR + '/' + c.page.replace(/\\.png$/, '.clean.png'));
    if (dirty.width !== c.width || dirty.height !== c.height || clean.width !== c.width || clean.height !== c.height) {
      throw new Error('golden: أبعاد ' + c.caseId + ' على القرص تخالف البيان');
    }
    // المناطق تتوالى على الصورة المتطورّة (نمط مولّد الأدلة) — استقلالية المناطق
    let cur = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };
    const regions = [];
    for (const region of c.regions) {
      const geo = {
        regionId: region.regionId,
        regionType: region.regionType,
        bbox: { x: region.bbox[0], y: region.bbox[1], w: region.bbox[2], h: region.bbox[3] },
        polygon: region.polygon,
        locked: region.locked,
      };
      const zone = ENGINE.buildZoneMaskFromGeometry(geo, cur.width, cur.height);
      // برهان الحتمية داخل التمريرة نفسها: تشغيلتان على نسختين مستقلتين من المدخل
      const inputA = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inputB = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const r1 = await ENGINE.runTextRemovalCore({ image: inputA, zone, fillMode: 'ink', regionType: region.regionType });
      const r2 = await ENGINE.runTextRemovalCore({ image: inputB, zone, fillMode: 'ink', regionType: region.regionType });
      const deterministic = sha256(new Uint8Array(r1.out.rgba)) === sha256(new Uint8Array(r2.out.rgba));
      const tol = region.asserts.residualTol === null ? 8 : region.asserts.residualTol;
      const outRgba = new Uint8Array(r1.out.rgba);
      regions.push({
        regionId: region.regionId,
        route: r1.route,
        outRgbaSha256: sha256(outRgba),
        affectedPx: r1.affectedPx,
        residualCount: countResidual(outRgba, clean.rgba, zone, tol),
        outsideDiffCount: countOutsideDiff(outRgba, inputA.rgba, zone),
        maxChannelErr: maxChannelErr(outRgba, clean.rgba, zone),
        deterministic,
      });
      zonePx[region.regionId] = zonePixelCount(zone);
      cur = r1.out;
    }
    cases.push({ caseId: c.caseId, regions });
  }
  console.log(JSON.stringify({
    engineVersion: TEXT_REMOVAL_ENGINE_VERSION,
    traditionalEngineVersion: TRADITIONAL_ENGINE_VERSION,
    corpusManifestVersion: MANIFEST.version,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    cases,
    zonePx,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as ENGINE from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import { TEXT_REMOVAL_ENGINE_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
  'import { TRADITIONAL_ENGINE_VERSION } from ' + JSON.stringify(TRADITIONAL_URL) + ';\n' +
  'const MANIFEST_PATH = ' + JSON.stringify(MANIFEST_PATH) + ';\n' +
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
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

/** حرّاس الترتيب: الحالات TR-01..TR-14 متسلسلة وregionIds بترتيب البيان حرفياً. */
function verifyOrderGuards(manifest) {
  const problems = [];
  if (manifest.caseCount !== CASE_COUNT) problems.push(`caseCount=${manifest.caseCount} ≠ ${CASE_COUNT}`);
  if (manifest.cases.length !== CASE_COUNT) problems.push(`عدد الحالات ${manifest.cases.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASE_COUNT; i++) {
    if (manifest.cases[i] && manifest.cases[i].caseId !== EXPECTED_CASE_ORDER[i]) {
      problems.push(`ترتيب الحالات انحرف عند ${i}: ${manifest.cases[i] ? manifest.cases[i].caseId : 'مفقودة'} ≠ ${EXPECTED_CASE_ORDER[i]}`);
    }
  }
  let total = 0;
  const seen = new Set();
  for (const c of manifest.cases) {
    for (const r of c.regions) {
      total++;
      if (seen.has(r.regionId)) problems.push(`regionId مكرر في البيان: ${r.regionId}`);
      seen.add(r.regionId);
    }
  }
  if (total !== REGION_COUNT) problems.push(`عدد المناطق ${total} ≠ ${REGION_COUNT}`);
  return problems;
}

/** بوابة النزاهة — كل شرط رفض موثّق في ترويسة الملف (لا يُكتب ذهبي عند أي خرق). */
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
    for (let j = 0; j < evCase.regions.length; j++) {
      const er = evCase.regions[j];
      const mr = mCase.regions[j];
      if (!er || !mr || er.regionId !== mr.regionId) {
        failures.push(`${mCase.caseId}/${j}: ترتيب المناطق انحرف (${er ? er.regionId : 'مفقودة'} ≠ ${mr ? mr.regionId : 'مفقودة'})`);
        continue;
      }
      const tag = `${mCase.caseId}/${mr.regionId}`;
      if (!/^[0-9a-f]{64}$/.test(er.outRgbaSha256)) failures.push(`${tag}: بصمة غير سداسية سليمة`);
      if (er.deterministic !== true) failures.push(`${tag}: التشغيلتان غير متطابقتين (sha256) — لا ذهبي فوق محرك غير حتمي`);
      if (er.route !== mr.expectRoute) {
        failures.push(`${tag}: مسار فعلي ${er.route} ≠ المتوقع ${mr.expectRoute} — انحراف المسار يُرفض`);
        continue;
      }
      if (er.outsideDiffCount > 0) {
        failures.push(`${tag}: outsideDiffCount=${er.outsideDiffCount} > 0 — المحرك لمس خارج منطقته`);
      }
      if (mr.expectRoute === 'flat-fill' && er.residualCount > mr.asserts.residualMaxCount) {
        failures.push(`${tag}: residualCount=${er.residualCount} > نطاق البيان ${mr.asserts.residualMaxCount} (flat)`);
      }
      if (mr.expectRoute === 'gradient-fill') {
        const zpx = ev.zonePx[mr.regionId] ?? 0;
        const frac = zpx > 0 ? er.residualCount / zpx : 1;
        if (frac > mr.asserts.gradientResidualMaxFrac) {
          failures.push(
            `${tag}: كسر بقايا التدرج ${(frac * 100).toFixed(3)}% > ${(mr.asserts.gradientResidualMaxFrac * 100).toFixed(1)}% ` +
              `(residualCount=${er.residualCount} / zonePx=${zpx})`,
          );
        }
      }
      if (mr.expectRoute === 'needs-cloud') {
        // الرفض الأمين مُثبَّت: affectedPx=0 والصورة عادت كما دخلت — المخرج = المدخل
        // (البصمة نفسها تُثبته: التقييم يبني المدخل حتماً من فك الصفحة نفسها)
        if (er.affectedPx !== 0) failures.push(`${tag}: رفض needs-cloud بأثر تعبئة ${er.affectedPx}`);
        if (er.outsideDiffCount !== 0) failures.push(`${tag}: رفض needs-cloud غيّر خارج المنطقة`);
      }
    }
  }
  return failures;
}

/** تقرير لكل حالة — يُطبع دائماً (نجاحاً أو رفضاً). */
function printReport(ev) {
  console.log('caseId/regionId       | route          | outRgbaSha256(16) | affectedPx | residual | outsideDiff | maxErr | det×2');
  for (const c of ev.cases) {
    for (const e of c.regions) {
      console.log(
        `${c.caseId}/${e.regionId.padEnd(9)} | ${e.route.padEnd(14)} | ${e.outRgbaSha256.slice(0, 16).padEnd(16)} | ` +
          `${String(e.affectedPx).padStart(9)} | ${String(e.residualCount).padStart(8)} | ` +
          `${String(e.outsideDiffCount).padStart(11)} | ${String(e.maxChannelErr).padStart(6)} | ${e.deterministic ? '✓' : '✗'}`,
      );
    }
  }
}

function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const orderProblems = verifyOrderGuards(manifest);
  if (orderProblems.length > 0) {
    console.error('gen-text-removal-golden: رفض — حرّاس الترتيب/العدد انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('gen-text-removal-golden: رفض — سلسلة العطلة مكسورة (القرص ≠ البيان):');
    for (const p of corpusProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }

  // قانون التمريرتين: التقييم كله مرتين بتطابق بتّي — أي انزياح يُرمى بلا ذهبي
  const pass1 = runEvalPass();
  const pass2 = runEvalPass();
  if (pass1 !== pass2) {
    console.error('gen-text-removal-golden: رفض — التمريرتان غير متطابقتين بتّياً (لا يُكتب ذهبي)');
    process.exit(1);
  }
  const ev = JSON.parse(pass1);

  const failures = integrityGate(ev, manifest);
  printReport(ev);
  if (failures.length > 0) {
    console.error(`gen-text-removal-golden: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  const regionCount = ev.cases.reduce((n, c) => n + c.regions.length, 0);
  const fixture = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: ev.sharpVersion,
    vipsVersion: ev.vipsVersion,
    engineVersion: ev.engineVersion,
    traditionalEngineVersion: ev.traditionalEngineVersion,
    corpusManifestVersion: ev.corpusManifestVersion,
    caseCount: CASE_COUNT,
    regionCount,
    note: NOTE,
    cases: ev.cases,
  };
  mkdirSync(dirname(FIXTURE), { recursive: true });
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
  const routes = {};
  for (const c of ev.cases) for (const r of c.regions) routes[r.route] = (routes[r.route] ?? 0) + 1;
  console.log(`✓ تمريرتا tsx-eval بتّياً متطابقتان (${Buffer.byteLength(pass1)} بايت لكل تمريرة)`);
  console.log(
    `✓ كُتب ${FIXTURE} — ${CASE_COUNT} حالة / ${regionCount} منطقة ` +
      `(flat=${routes['flat-fill'] ?? 0} · gradient=${routes['gradient-fill'] ?? 0} · needs-cloud=${routes['needs-cloud'] ?? 0})`,
  );
  console.log(
    `✓ الإصدارات من الوحدات الحية: engine=${ev.engineVersion} · traditional=${ev.traditionalEngineVersion} · ` +
      `corpus=v${ev.corpusManifestVersion} · sharp=${ev.sharpVersion} · vips=${ev.vipsVersion}`,
  );
}
main();
