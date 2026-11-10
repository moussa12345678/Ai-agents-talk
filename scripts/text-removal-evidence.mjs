// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 10 (FR-T5-001 · صف 10 من مصفوفة القبول) · text-removal-evidence.mjs
// مولّد الأدلة البصرية المقيسة لمحرك إزالة النص — يُشغَّل بعد هبوط المحرك فقط
// (src/main/services/cleaning/textRemoval.ts — الوكيل I06 يكتبه بالتوازي؛ هذا
// السكربت لا يُشغّل قبل اندماجه).
//
// ماذا يفعل — لكل حالة من حالات tests/fixtures/corpus/text-removal/manifest.json
// ولكل إقليم فيها:
// 1) يفكّ صفحتي الوسخ والنظيف عبر sharp → RgbaImage (RGBA خام).
// 2) يبني القناع عبر buildZoneMaskFromGeometry(geo, w, h) من المحرك الحي
//    (src/main/services/cleaning/textRemoval.ts)، ويرقم إصدار المحرك من العقد
//    src/shared/cleaning/textRemoval.ts (TEXT_REMOVAL_ENGINE_VERSION — مرآة
//    gen-traditional-golden.mjs:32-33: المحرك للسلوك، العقد للإصدار)، كلاهما عبر
//    نمط tsx-eval (execFileSync('npx', ['tsx', '-e', SRC]) باستيراد file:// —
//    مرآة scripts/gen-traditional-golden.mjs:244-260 حرفياً). القلب غير متزامن
//    (async) فيُنتظر داخل التقييم.
// 3) يشغّل runTextRemovalCore({ image, zone, fillMode:'ink', regionType }) مرتين
//    لكل إقليم (حتمية sha256(out) — deterministicTwoRun)، والأقاليم تتوالى على
//    الصورة المتطورّة (استقلالية الأقاليم: كل إقليم لا يلمس إلا منطقته).
// 4) يقيس بنفس رياضيات tests/helpers/imageMetrics.ts — معاد تنفيذها داخل التقييم
//    لأن المساعد TS والسكربت mjs والتقييم يجب أن يبقى ذاتيّ الاحتواء: residualCount
//    (شبيبشيف داخل القناع بسماحية البيان) وoutsideDiffCount (تطابق بتّي تام خارج
//    القناع) وmaxChannelErr.
// 5) يؤلف ثلاثية لكل حالة [الوسخ | المرجع النظيف | مخرج المحرك] جنباً إلى جنب
//    بفواصل 8px، مصغّرة ×0.5 (kernel nearest لأمانة البكسل) حين يتجاوز العرض
//    الكلي 2000px → docs/stage-05/cleaning/evidence/TR-XX.png
// 6) يكتب docs/stage-05/cleaning/evidence/evidence.json (مخطط مجمد):
//    { version:1, engineVersion, corpusManifestVersion, cases:[{ caseId, regionId,
//    route, affectedPx, residualCount, outsideDiffCount, maxChannelErr,
//    deterministicTwoRun }] }.
//
// بوابة النزاهة (الرفض = خروج 1 بلا كتابة أي ملف — الدليل شهادة مقيسة لا زينة):
// - أي إقليم مقيس outsideDiffCount > 0 → رفض (المحرك لمس خارج منطقته).
// - إقليم flat متوقع: residualCount > نطاق بيانه (residualMaxCount) → رفض.
// - إقليم gradient متوقع: كسر البقايا residualCount/zonePx > gradientResidualMaxFrac
//   (نطاق التدرّج في البيان — نظير residualMaxCount لمسار flat) → رفض.
// - إقليم يتوقع مسار تعبئة لكن المحرك رفضه (needs-cloud) → رفض: لا شهادة ممكنة
//   (يمنع محركاً «يرفض كل شيء» من إنتاج دليل أخضر فارغ).
// - انحرافات المسار (مثل needs-cloud المتوقع يعود flat-fill) لا ترفض: تُسجَّل
//   بصدق في evidence.json (حقل route الفعلي) وتُطبع تحذيرات صاخبة — القياسات
//   نفسها تكشف الفشل.
// - أقاليم needs-cloud المتوقعة (TR-07 — بوابة الصدق) تُسجَّل { route:'needs-cloud' }
//   بلا قياسات — دليل الرفض الأمين، وتُفحص بأن الرفض لم يغيّر الصورة (تحذير).
//
// تحقق سلسلة العطلة قبل أي قياس: بصمات sha256 لملفات العطلة على القرص تطابق
// البيان حرفياً — لا دليل فوق عطلة راكدة/معدّلة.
//
// هذا يلبّي شرط «+ visual evidence» في صف 10 من مصفوفة القبول عبر مخرجات مقيسة
// بكسلياً — لا واجهة عرض للمحرر بعد (المرحلة 16 هي التي تُنشئ الواجهة)، فالدليل
// المقبول هنا ملفات PNG ثلاثية + قياسات JSON قابلة للتدقيق.
//
// التشغيل من جذر المستودع بعد هبوط المحرك:  node scripts/text-removal-evidence.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'text-removal');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const EVIDENCE_OUT = join(ROOT, 'docs', 'stage-05', 'cleaning', 'evidence');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'textRemoval.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'textRemoval.ts')).href; // الإصدار يسكن العقد (مرآة gen-traditional-golden.mjs:33)
const SEPARATOR_PX = 8;
const DOWNSCALE_ABOVE_TOTAL_WIDTH = 2000;

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const sha256File = (abs) => sha256(readFileSync(abs));

// ── تقييم TS مضمّن: يستورد المحرك الحي ويطبع قياسات JSON نقية على stdout ──
// (لا قوالب نصية داخل EVAL_BODY — إنه داخل template literal هنا) ──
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
      if (!b || b.length !== px * 4) throw new Error('evidence.' + fn + ': طول RGBA ' + (b ? b.length : 'معدوم') + ' ≠ ' + (px * 4));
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
    if (info.channels !== 4) throw new Error('evidence.decodeRgba: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  const entries = [];
  const zonePx = {};
  const finals = [];
  const warnings = [];
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgba(CORPUS_DIR + '/' + c.page);
    const clean = await decodeRgba(CORPUS_DIR + '/' + c.page.replace(/\\.png$/, '.clean.png'));
    if (dirty.width !== c.width || dirty.height !== c.height || clean.width !== c.width || clean.height !== c.height) {
      throw new Error('evidence: أبعاد ' + c.caseId + ' على القرص تخالف البيان');
    }
    let cur = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };
    for (const region of c.regions) {
      const geo = {
        regionId: region.regionId,
        regionType: region.regionType,
        bbox: { x: region.bbox[0], y: region.bbox[1], w: region.bbox[2], h: region.bbox[3] },
        polygon: region.polygon,
        locked: region.locked,
      };
      const zone = ENGINE.buildZoneMaskFromGeometry(geo, cur.width, cur.height);
      const inputA = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inputB = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const r1 = await ENGINE.runTextRemovalCore({ image: inputA, zone, fillMode: 'ink', regionType: region.regionType });
      const r2 = await ENGINE.runTextRemovalCore({ image: inputB, zone, fillMode: 'ink', regionType: region.regionType });
      const deterministic = sha256(new Uint8Array(r1.out.rgba)) === sha256(new Uint8Array(r2.out.rgba));
      if (!deterministic) warnings.push(c.caseId + '/' + region.regionId + ': التشغيلتان غير متطابقتين (sha256)');
      if (r1.route !== region.expectRoute) {
        warnings.push(c.caseId + '/' + region.regionId + ': مسار فعلي ' + r1.route + ' ≠ المتوقع ' + region.expectRoute);
      }
      if (r1.route === 'needs-cloud') {
        if (sha256(new Uint8Array(r1.out.rgba)) !== sha256(new Uint8Array(inputA.rgba))) {
          warnings.push(c.caseId + '/' + region.regionId + ': رفض needs-cloud غيّر الصورة');
        }
        entries.push({ caseId: c.caseId, regionId: region.regionId, route: 'needs-cloud' });
        cur = r1.out;
        continue;
      }
      const tol = region.asserts.residualTol === null ? 8 : region.asserts.residualTol;
      const outRgba = new Uint8Array(r1.out.rgba);
      entries.push({
        caseId: c.caseId,
        regionId: region.regionId,
        route: r1.route,
        affectedPx: r1.affectedPx,
        residualCount: countResidual(outRgba, clean.rgba, zone, tol),
        outsideDiffCount: countOutsideDiff(outRgba, inputA.rgba, zone),
        maxChannelErr: maxChannelErr(outRgba, clean.rgba, zone),
        deterministicTwoRun: deterministic,
      });
      zonePx[region.regionId] = zonePixelCount(zone);
      cur = r1.out;
    }
    const outPng = await sharp(Buffer.from(cur.rgba), { raw: { width: cur.width, height: cur.height, channels: 4 } }).png().toBuffer();
    finals.push({ caseId: c.caseId, width: cur.width, height: cur.height, outPngB64: outPng.toString('base64') });
  }
  console.log(JSON.stringify({
    engineVersion: TEXT_REMOVAL_ENGINE_VERSION,
    corpusManifestVersion: MANIFEST.version,
    entries: entries,
    zonePx: zonePx,
    warnings: warnings,
    finals: finals,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as ENGINE from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import { TEXT_REMOVAL_ENGINE_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
  'const MANIFEST_PATH = ' + JSON.stringify(MANIFEST_PATH) + ';\n' +
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
  EVAL_BODY;

/** تمريرة تقييم واحدة — مرآة gen-traditional-golden.mjs:254-260.
 *  TSX_TSCONFIG_PATH (متغير بيئة) بدل علم --tsconfig: المحرك أول وحدة تُحمّل
 *  عبر eval يمتد فيها استيراد اسمي (@shared/* من ai/errors.ts عبر
 *  cleaningInpaint)؛ علم --tsconfig نفسه علّق تجريبياً في هذه البيئة
 *  (tsx@4 عبر npx) بينما متغير البيئة عمل — مُوثّق لاكتشاف التشغيل الأول. */
function runEvalPass() {
  return execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  });
}

/** تحقق سلسلة العطلة: بصمات القرص = بصمات البيان حرفياً. */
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

/** بوابة النزاهة — كل شرط رفض موثّق في ترويسة الملف. */
function integrityGate(ev, manifest) {
  const failures = [];
  const regionById = new Map();
  for (const c of manifest.cases) {
    for (const r of c.regions) regionById.set(r.regionId, { caseId: c.caseId, region: r });
  }
  for (const e of ev.entries) {
    const info = regionById.get(e.regionId);
    if (!info) {
      failures.push(`إقليم غير موجود في البيان: ${e.regionId}`);
      continue;
    }
    const { region } = info;
    if (region.expectRoute !== 'needs-cloud' && e.route === 'needs-cloud') {
      failures.push(`${info.caseId}/${e.regionId}: المحرك رفض (needs-cloud) إقليماً يتوقع ${region.expectRoute} — لا شهادة ممكنة`);
      continue;
    }
    if (e.route === 'needs-cloud') continue; // متوقع — دليل رفض أمين بلا قياسات
    if (e.outsideDiffCount > 0) {
      failures.push(`${info.caseId}/${e.regionId}: outsideDiffCount=${e.outsideDiffCount} > 0 — المحرك لمس خارج منطقته`);
    }
    if (region.expectRoute === 'flat-fill' && e.residualCount > region.asserts.residualMaxCount) {
      failures.push(`${info.caseId}/${e.regionId}: residualCount=${e.residualCount} > نطاق البيان ${region.asserts.residualMaxCount} (flat)`);
    }
    if (region.expectRoute === 'gradient-fill') {
      const zpx = ev.zonePx[e.regionId] ?? 0;
      const frac = zpx > 0 ? e.residualCount / zpx : 1;
      if (frac > region.asserts.gradientResidualMaxFrac) {
        failures.push(
          `${info.caseId}/${e.regionId}: كسر بقايا التدرج ${(frac * 100).toFixed(3)}% > ${region.asserts.gradientResidualMaxFrac * 100}% ` +
            `(residualCount=${e.residualCount} / zonePx=${zpx})`,
        );
      }
    }
  }
  return failures;
}

/** تقرير لكل حالة — يُطبع دائماً (نجاحاً أو رفضاً). */
function printReport(ev) {
  console.log('caseId/regionId         | route         | affectedPx | residual | outsideDiff | maxErr | det×2');
  for (const e of ev.entries) {
    if (e.route === 'needs-cloud') {
      console.log(`${e.caseId}/${e.regionId} | needs-cloud   |     —     |    —    |     —      |   —   |  —`);
      continue;
    }
    console.log(
      `${e.caseId}/${e.regionId.padEnd(6)} | ${e.route.padEnd(13)} | ${String(e.affectedPx).padStart(9)} | ${String(e.residualCount).padStart(8)} | ${String(e.outsideDiffCount).padStart(11)} | ${String(e.maxChannelErr).padStart(6)} | ${e.deterministicTwoRun ? '✓' : '✗'}`,
    );
  }
}

/** ثلاثية [الوسخ | المرجع النظيف | مخرج المحرك] بفواصل 8px، تصغير ×0.5 (nearest)
 *  حين يتجاوز العرض الكلي 2000px. ملاحظة sharp: composite يُطبَّق فوق الصورة
 *  «المعالَجة» — أي أن resize في نفس الأنبوب يسبق التركيب فيفشل (اللوحات أكبر من
 *  القاعدة المصغّرة)؛ لذا نركّب بالحجم الكامل أولاً ثم نصغّر في أنبوب ثانٍ. */
async function composeTriptych(final, manifest) {
  const c = manifest.cases.find((mc) => mc.caseId === final.caseId);
  if (!c) throw new Error(`text-removal-evidence: حالة مجهولة ${final.caseId}`);
  const w = c.width;
  const h = c.height;
  const totalW = 3 * w + 2 * SEPARATOR_PX;
  const dirtyBuf = readFileSync(join(CORPUS_DIR, c.page));
  const cleanBuf = readFileSync(join(CORPUS_DIR, c.page.replace(/\.png$/, '.clean.png')));
  const outBuf = Buffer.from(final.outPngB64, 'base64');
  const composed = await sharp({ create: { width: totalW, height: h, channels: 4, background: '#1b1b1b' } })
    .composite([
      { input: dirtyBuf, left: 0, top: 0 },
      { input: cleanBuf, left: w + SEPARATOR_PX, top: 0 },
      { input: outBuf, left: 2 * (w + SEPARATOR_PX), top: 0 },
    ])
    .png()
    .toBuffer();
  if (totalW <= DOWNSCALE_ABOVE_TOTAL_WIDTH) return composed;
  return sharp(composed)
    .resize({ width: Math.round(totalW / 2), kernel: sharp.kernel.nearest })
    .png()
    .toBuffer();
}

async function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('text-removal-evidence: رفض — سلسلة العطلة مكسورة (القرص ≠ البيان):');
    for (const p of corpusProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }

  const ev = JSON.parse(runEvalPass());

  const failures = integrityGate(ev, manifest);
  printReport(ev);
  if (ev.warnings && ev.warnings.length > 0) {
    console.warn(`تحذيرات (${ev.warnings.length}):`);
    for (const wmsg of ev.warnings) console.warn(`  ⚠ ${wmsg}`);
  }
  if (failures.length > 0) {
    console.error(`text-removal-evidence: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  // ---- كل البوابات خضراء → التأليف ثم الكتابة (لا كتابة جزئية) ----
  const artifacts = [];
  for (const final of ev.finals) {
    artifacts.push({ name: `${final.caseId}.png`, buf: await composeTriptych(final, manifest) });
  }
  const evidence = {
    version: 1,
    engineVersion: ev.engineVersion,
    corpusManifestVersion: ev.corpusManifestVersion,
    cases: ev.entries,
  };
  mkdirSync(EVIDENCE_OUT, { recursive: true });
  for (const a of artifacts) writeFileSync(join(EVIDENCE_OUT, a.name), a.buf);
  writeFileSync(join(EVIDENCE_OUT, 'evidence.json'), JSON.stringify(evidence, null, 2) + '\n');

  const totalEntries = ev.entries.length;
  const measured = ev.entries.filter((e) => e.route !== 'needs-cloud').length;
  console.log(
    `text-removal-evidence: ✓ ${artifacts.length} ثلاثية + evidence.json — ${totalEntries} إقليماً (${measured} مقيساً + ${totalEntries - measured} رفض needs-cloud أميناً) · engine ${ev.engineVersion} · عطلة v${ev.corpusManifestVersion}`,
  );
  console.log(`المخرجات: ${EVIDENCE_OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
