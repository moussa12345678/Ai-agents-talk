// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 12 (FR-T5-003 · صف 12 من مصفوفة القبول) · background-restoration-evidence.mjs
// مولّد الأدلة البصرية المقيسة لمحرك ترميم الخلفية — يُشغَّل بعد هبوط المحرك فقط
// (src/main/services/cleaning/backgroundRestoration.ts — المحرك والعطلة مدقّقان سلفاً).
//
// ماذا يفعل — لكل حالة من حالات tests/fixtures/corpus/background-restoration/manifest.json
// ولكل منطقة فيها:
// 1) يُقلب لكل حالة قاعدة مشروع حقيقي في دليل مؤقت (مرآة المولّد الذهبي حرفياً — مخطط
//    المستودع الحي src/main/db/schema.sql عبر better-sqlite3): dirty PNG يُنسخ إلى
//    pages/<page> وصفحة pages {width, height, hash: sha256(بايتات الملف)} وصف
//    regions لكل منطقة {bbox, polygon (من المخطط), type, locked:0} — نمط الهندسة
//    (regionId). المحرك يُشغَّل هنا مباشرة من بابه الأمامي عبر tsx-eval بنفس آلية
//    الملف 1 (execFileSync('npx', ['tsx', '-e', SRC]) باستيراد file:// — لا يوجد
//    بديل؛ TSX_TSCONFIG_PATH حصراً — درس --tsconfig الموثّق).
// 2) يشغّل runBackgroundRestoration(db, projectDir, pageId, {regionId,
//    method:'traditional'}) مرتين لكل منطقة (حتمية الحالة/المسار/السبب/الخطأ/
//    الأثر/بصمة المخرج — deterministicTwoRun داخل التشغيلة الواحدة كمرآة P11)،
//    والمناطق تتوالى على الصورة المتطورّة: مصنوع كل منطقة يُكتب مرساةً جديدة
//    (الملف + pages.hash) فتستهلكه المنطقة التالية — BG-02 ذات المنطقتين تثبت
//    استقلال كل منطقة.
// 3) يقيس بنفس رياضيات tests/helpers/imageMetrics.ts (معاد تنفيذها داخل التقييم
//    لأن المساعد TS والسكربت mjs والتقييم يجب أن يبقى ذاتيّ الاحتواء):
//    residualCount (شبيبشيف داخل قناع المنطقة ضد الزوج النظيف بسماحية البيان) و
//    outsideDiffCount (تطابق بتّي تام 4 قنوات خارج اتحاد مناطق الحالة كلها ضد
//    الوسخ الأصلي) وmaxChannelErr — القياس نفسه في gen-background-restoration-
//    golden.mjs (مرايا لرياضيات واحدة). رفض needs-cloud يُقاس بصدق كاملاً
//    (المخرج = المرساة معادة القراءة من القرص: البقايا كبيرة داخل المنطقة —
//    شهادة الرفض لا زينة؛ ترقية موثّقة عن P10/P11 التي سجلت الرفض بلا قياسات).
// 4) يؤلف ثلاثية لكل حالة [الوسخ | المرجع النظيف | مخرج المحرك] جنباً إلى جنب
//    بفواصل 8px، مصغّرة ×0.5 (kernel nearest لأمانة البكسل) حين يتجاوز العرض
//    الكلي 2000px → docs/stage-05/restoration/evidence/bg-xx.png
//    (composite بالحجم الكامل أولاً ثم resize في أنبوب ثانٍ — فخ sharp الموثّق:
//    resize في نفس الأنبوب يسبق التركيب فيفشل). مسار الإخراج جديد كلياً — الدليل
//    لا يُخلط بأدلة cleaning/ القديمة (evidence/ وevidence-bubble/).
// 5) يكتب docs/stage-05/restoration/evidence/evidence.json (مخطط مجمد):
//    { version:1, engineVersion, corpusManifestVersion, cases:[{ caseId, regionId,
//    route, reason, affectedPx, residualCount, outsideDiffCount, maxChannelErr,
//    deterministicTwoRun }] }.
//
// بوابة عدم التماثل (مرآة P10 بترقيات P11 — الرفض = خروج 1 بلا كتابة أي ملف؛
// الدليل شهادة مقيسة لا زينة):
// - تعبئة متوقعة رفضها المحرك فعلياً (needs-cloud) ⇒ رفض الدليل كله: لا شهادة
//   ممكنة (يمنع محركاً «يرفض كل شيء» من إنتاج دليل أخضر فارغ).
// - رفض متوقع عاد تعبئة ⇒ لا رفض: تسجيل صادق في evidence.json (حقل route الفعلي
//   بقياسات كاملة) + تحذير صاخب — القياسات نفسها تكشف الفشل. انحراف السبب على
//   رفض متوقع يعامل بالمثل (تحذير صاخب لا رفض): الرفض الأمين ما زال أميناً
//   (بلا مصنوع وبصمة محفوظة) والقياسات صادقة؛ البوابة القاسية للسبب تسكن المولّد
//   الذهبي حصراً (هو الذي يقسر المحرك على عقد المجموعة).
// - رفض غيّر الصورة (بصمة المخرج ≠ بصمة المدخل أو أثر ≠ 0) ⇒ رفض الدليل كله
//   (ترقية P11 فوق P10 حيث كان تحذيراً).
// - أي منطقة مقيسة outsideDiffCount > 0 ⇒ رفض (المحرك لمس خارج اتحاد مناطق حالته).
// - منطقة flat متوقعة: residualCount > نطاق بيانه (residualMaxCount) ⇒ رفض.
// - منطقة gradient متوقعة: كسر البقايا residualCount/affectedPx > نطاق بيانه
//   (gradientResidualMaxFrac) ⇒ رفض.
// - حرّاس الترتيب/العدد مرآة الذهبي حرفياً (BG-01..BG-21 متسلسلة، 22 منطقة بلا
//   تكرار، تعداد المسارات المجمد 4/2/16 بالمناطق).
//
// تحقق سلسلة العطلة قبل أي قياس: بصمات sha256 لملفات العطلة على القرص تطابق
// البيان حرفياً — لا دليل فوق عطلة راكدة/معدّلة.
//
// المسار السحابي لا يُستهلك هنا أبداً — cloudPractice (BG-21) تستهلكها اختبارات
// store-path حصراً (السحاب لا يُثبَّت بصمات — صف 33).
//
// التشغيل من جذر المستودع بعد هبوط المحرك:  node scripts/background-restoration-evidence.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'background-restoration');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const EVIDENCE_OUT = join(ROOT, 'docs', 'stage-05', 'restoration', 'evidence');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'backgroundRestoration.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'backgroundRestoration.ts')).href; // الإصدار يسكن العقد (مرآة gen-traditional-golden.mjs:33)
const SCHEMA_PATH = join(ROOT, 'src', 'main', 'db', 'schema.sql');
const SEPARATOR_PX = 8;
const DOWNSCALE_ABOVE_TOTAL_WIDTH = 2000;
const CASE_COUNT = 21;
const REGION_COUNT = 22;

/** الترتيب الحرفي المتوقع للحالات — مرآة gen-background-restoration-golden.mjs حرفياً. */
const EXPECTED_CASE_ORDER = [
  'BG-01', 'BG-02', 'BG-03', 'BG-04', 'BG-05', 'BG-06', 'BG-07',
  'BG-08', 'BG-09', 'BG-10', 'BG-11', 'BG-12', 'BG-13', 'BG-14',
  'BG-15', 'BG-16', 'BG-17', 'BG-18', 'BG-19', 'BG-20', 'BG-21',
];

/** تعداد المسارات المجمد بالمناطق — مرآة المولّد الذهبي (4 flat + 2 gradient + 16 needs-cloud). */
const EXPECTED_ROUTE_TALLY = { 'flat-fill': 4, 'gradient-fill': 2, 'needs-cloud': 16 };

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const sha256File = (abs) => sha256(readFileSync(abs));

// ── تقييم TS مضمّن: يستورد المحرك الحي ويطبع قياسات JSON نقية على stdout ──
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
  async function decodeRgbaBytes(bytes) {
    const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error('evidence.decodeRgbaBytes: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  // ══ إقلاع قاعدة مشروع حقيقي (مرآة المولّد الذهبي — schema.sql حرفياً) ══
  function bootstrapProject(c, pageId) {
    const projDir = mkdtempSync(join(tmpdir(), 'bg-evidence-'));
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

  const entries = [];
  const warnings = [];
  const alteredRefusals = [];
  const finals = [];
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgbaBytes(readFileSync(join(CORPUS_DIR, c.page)));
    const clean = await decodeRgbaBytes(readFileSync(join(CORPUS_DIR, c.page.replace(/\\.png$/, '.clean.png'))));
    if (dirty.width !== c.width || dirty.height !== c.height || clean.width !== c.width || clean.height !== c.height) {
      throw new Error('evidence: أبعاد ' + c.caseId + ' على القرص تخالف البيان');
    }
    const pageId = 'page-' + c.caseId.toLowerCase();
    // أقنعة المناطق من هندسة البيان عبر باني المحرك نفسه (مرآة المولّد الذهبي)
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
        throw new Error('evidence: buildBackgroundZoneMask أعاد null لـ ' + region.regionId + ' (مضلع < 3 رؤوس؟ — قانون 12-2)');
      }
      return z;
    });
    // اتحاد مناطق الحالة — «الخارج» يقاس خارجه حصراً (تعبئة منطقة سابقة بالسلسلة مشروعة)
    const union = { width: c.width, height: c.height, data: new Uint8Array(c.width * c.height) };
    for (const z of zones) {
      for (let i = 0; i < union.data.length; i++) if (z.data[i] > 0) union.data[i] = 255;
    }
    const boot = bootstrapProject(c, pageId);
    const anchorAbs = join(boot.projDir, boot.pageRel);
    let cur = dirty;
    try {
      for (let k = 0; k < c.regions.length; k++) {
        const region = c.regions[k];
        const inRgba = await decodeRgbaBytes(readFileSync(anchorAbs));
        const inRgbaSha256 = sha256(inRgba.rgba);
        // حتمية التشغيلتين داخل التشغيلة الواحدة (مرآة P11): تشغيلتان كاملتان على المرساة نفسها
        const r1 = await ENGINE.runBackgroundRestoration(boot.db, boot.projDir, pageId, { regionId: region.regionId, method: 'traditional' });
        const r2 = await ENGINE.runBackgroundRestoration(boot.db, boot.projDir, pageId, { regionId: region.regionId, method: 'traditional' });
        let deterministic = r1.status === r2.status && r1.route === r2.route && r1.reason === r2.reason
          && r1.error === r2.error && r1.affectedPx === r2.affectedPx;
        let outRgba = null;
        let outBytes = null;
        if (r1.status === 'CANDIDATE') {
          if (r1.candidateRelPath === null) throw new Error('evidence: CANDIDATE بلا مسار مصنوع لـ ' + region.regionId + ' — فساد ناتج');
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
          outRgba = await decodeRgbaBytes(readFileSync(anchorAbs));
        }
        const outRgbaSha256 = sha256(outRgba.rgba);
        if (!deterministic) warnings.push(c.caseId + '/' + region.regionId + ': التشغيلتان غير متطابقتين (حالة/مسار/سبب/بصمة/أثر)');
        if (r1.route !== region.expectRoute) {
          warnings.push(c.caseId + '/' + region.regionId + ': مسار فعلي ' + r1.route + ' ≠ المتوقع ' + region.expectRoute);
        }
        if (r1.route === 'needs-cloud' && r1.reason !== region.expectReason) {
          warnings.push(c.caseId + '/' + region.regionId + ': سبب رفض فعلي ' + r1.reason + ' ≠ المتوقع ' + region.expectReason);
        }
        if (r1.route === 'needs-cloud' && (outRgbaSha256 !== inRgbaSha256 || r1.affectedPx !== 0)) {
          // الرفض الأمين لا يغيّر الصورة أبداً — خرقه رفض للدليل كله (ترقية P11)
          alteredRefusals.push(c.caseId + '/' + region.regionId + ': رفض needs-cloud غيّر الصورة (أثر=' + r1.affectedPx + ')');
        }
        const tol = region.asserts.residualTol === null ? 8 : region.asserts.residualTol;
        entries.push({
          caseId: c.caseId,
          regionId: region.regionId,
          route: r1.route,
          reason: r1.reason,
          affectedPx: r1.affectedPx,
          residualCount: countResidual(outRgba.rgba, clean.rgba, zones[k], tol),
          outsideDiffCount: countDiffOutsideMask(outRgba.rgba, dirty.rgba, union),
          maxChannelErr: maxChannelErr(outRgba.rgba, clean.rgba, zones[k]),
          deterministicTwoRun: deterministic,
        });
        cur = outRgba;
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
    const outPng = await sharp(Buffer.from(cur.rgba), { raw: { width: cur.width, height: cur.height, channels: 4 } }).png().toBuffer();
    finals.push({ caseId: c.caseId, width: cur.width, height: cur.height, outPngB64: outPng.toString('base64') });
  }
  console.log(JSON.stringify({
    engineVersion: BACKGROUND_RESTORATION_ENGINE_VERSION,
    corpusManifestVersion: MANIFEST.version,
    entries: entries,
    warnings: warnings,
    alteredRefusals: alteredRefusals,
    finals: finals,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as ENGINE from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import { BACKGROUND_RESTORATION_ENGINE_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
  'const MANIFEST_PATH = ' + JSON.stringify(MANIFEST_PATH) + ';\n' +
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
  'const SCHEMA_PATH = ' + JSON.stringify(SCHEMA_PATH) + ';\n' +
  EVAL_BODY;

/** تمريرة تقييم واحدة — مرآة المولّد الذهبي (ونص scripts/text-removal-evidence.mjs:215-222)
 *  حرفياً: TSX_TSCONFIG_PATH (متغير بيئة) بدل علم --tsconfig: المحرك أول وحدة
 *  تُحمّل عبر eval يمتد فيها استيراد اسمي (@shared/* من ai/errors.ts)؛ علم
 *  --tsconfig نفسه يشنّق في هذه البيئة (tsx@4 عبر npx) بينما متغير البيئة عمل. */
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

/** حرّاس الترتيب/العدد — مرآة gen-background-restoration-golden.mjs حرفياً (لا
 *  دليل فوق بيان منحرف الترتيب ولا فوق تعداد مسارات منحرف). */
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

/** بوابة النزاهة — عدم التماثل المرآة من P10 بترقيات P11 (موثّق في ترويسة الملف). */
function integrityGate(ev, manifest) {
  const failures = [];
  const regionById = new Map();
  for (const c of manifest.cases) {
    for (const r of c.regions) regionById.set(r.regionId, { caseId: c.caseId, region: r });
  }
  if (ev.entries.length !== REGION_COUNT) failures.push(`عدد مقادير التقييم ${ev.entries.length} ≠ ${REGION_COUNT}`);
  // حرّاس الترتيب على ناتج التقييم نفسه — مرآة الذهبي (المقادير بترتيب بيانات العطلة)
  const flatManifestRegions = manifest.cases.flatMap((c) => c.regions);
  for (let i = 0; i < Math.min(ev.entries.length, flatManifestRegions.length); i++) {
    const en = ev.entries[i];
    if (!en || en.regionId !== flatManifestRegions[i].regionId) {
      failures.push(`ترتيب المقادير انحرف عند ${i}: ${en ? en.regionId : 'مشوه/معدوم'} ≠ ${flatManifestRegions[i].regionId}`);
      break;
    }
  }
  for (const e of ev.entries) {
    if (!e || typeof e.regionId !== 'string') {
      failures.push('مقدور تقييم مشوه (منطقة معدومة/بلا معرف)');
      continue;
    }
    const info = regionById.get(e.regionId);
    if (!info) {
      failures.push(`منطقة غير موجودة في البيان: ${e.regionId}`);
      continue;
    }
    const { region } = info;
    if (region.expectRoute !== 'needs-cloud' && e.route === 'needs-cloud') {
      failures.push(`${info.caseId}/${e.regionId}: المحرك رفض (needs-cloud) منطقة تتوقع ${region.expectRoute} — لا شهادة ممكنة`);
      continue;
    }
    if (e.outsideDiffCount > 0) {
      failures.push(`${info.caseId}/${e.regionId}: outsideDiffCount=${e.outsideDiffCount} > 0 — المحرك لمس خارج اتحاد مناطق حالته`);
    }
    if (e.route === 'needs-cloud') {
      // رفض متوقع — دليل رفض أمين: بلا مصنوع وبصمة محفوظة (قائمة الرفض المغيّر
      // للصورة alteredRefusals تخطفه أدناه وتحوّله رفضاً للدليل كله)؛ قياساته
      // صادقة كاملة ولا تُحاكَم بنطاقات التعبئة
      if (e.affectedPx !== 0) {
        failures.push(`${info.caseId}/${e.regionId}: رفض needs-cloud بأثر تعبئة ${e.affectedPx}`);
      }
      continue;
    }
    if (region.expectRoute === 'flat-fill' && e.residualCount > region.asserts.residualMaxCount) {
      failures.push(`${info.caseId}/${e.regionId}: residualCount=${e.residualCount} > نطاق البيان ${region.asserts.residualMaxCount} (flat)`);
    }
    if (region.expectRoute === 'gradient-fill') {
      const frac = e.affectedPx > 0 ? e.residualCount / e.affectedPx : 1;
      if (frac > region.asserts.gradientResidualMaxFrac) {
        failures.push(
          `${info.caseId}/${e.regionId}: كسر بقايا التدرج ${(frac * 100).toFixed(3)}% > ${(region.asserts.gradientResidualMaxFrac * 100).toFixed(1)}% ` +
            `(residualCount=${e.residualCount} / affectedPx=${e.affectedPx})`,
        );
      }
    }
  }
  for (const a of ev.alteredRefusals ?? []) {
    failures.push(`${a} — رفض احتيج أن يكون أميناً فغيّر الصورة`);
  }
  return failures;
}

/** تقرير لكل منطقة — يُطبع دائماً (نجاحاً أو رفضاً). */
function printReport(ev) {
  console.log('caseId/regionId         | route          | reason            | affectedPx | residual | outDiff | maxErr | det×2');
  for (const e of ev.entries) {
    const reason = e.reason === null || e.reason === undefined ? '—' : e.reason;
    console.log(
      `${e.caseId}/${e.regionId.padEnd(14)} | ${e.route.padEnd(14)} | ${reason.padEnd(17)} | ${String(e.affectedPx).padStart(9)} | ` +
          `${String(e.residualCount).padStart(8)} | ${String(e.outsideDiffCount).padStart(7)} | ${String(e.maxChannelErr).padStart(6)} | ` +
          `${e.deterministicTwoRun ? '✓' : '✗'}`,
    );
  }
}

/** ثلاثية [الوسخ | المرجع النظيف | مخرج المحرك] بفواصل 8px، تصغير ×0.5 (nearest)
 *  حين يتجاوز العرض الكلي 2000px. ملاحظة sharp: composite يُطبَّق فوق الصورة
 *  «المعالَجة» — أي أن resize في نفس الأنبوب يسبق التركيب فيفشل (اللوحات أكبر من
 *  القاعدة المصغّرة)؛ لذا نركّب بالحجم الكامل أولاً ثم نصغّر في أنبوب ثانٍ. */
async function composeTriptych(final, manifest) {
  const c = manifest.cases.find((mc) => mc.caseId === final.caseId);
  if (!c) throw new Error(`background-restoration-evidence: حالة مجهولة ${final.caseId}`);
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
  const orderProblems = verifyOrderGuards(manifest);
  if (orderProblems.length > 0) {
    console.error('background-restoration-evidence: رفض — حرّاس الترتيب/العدد انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('background-restoration-evidence: رفض — سلسلة العطلة مكسورة (القرص ≠ البيان):');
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
    console.error(`background-restoration-evidence: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  // ---- كل البوابات خضراء → التأليف ثم الكتابة (لا كتابة جزئية) ----
  const artifacts = [];
  for (const final of ev.finals) {
    artifacts.push({ name: `${final.caseId.toLowerCase()}.png`, buf: await composeTriptych(final, manifest) });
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

  const filled = ev.entries.filter((e) => e.route !== 'needs-cloud').length;
  const refused = ev.entries.length - filled;
  console.log(
    `background-restoration-evidence: ✓ ${artifacts.length} ثلاثية + evidence.json — ${ev.entries.length} منطقة ` +
      `(${filled} تعبئة مقيسة + ${refused} رفض needs-cloud أميناً مثبَّتاً من الطرفين) · engine ${ev.engineVersion} · عطلة v${ev.corpusManifestVersion}`,
  );
  console.log(`المخرجات: ${EVIDENCE_OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
