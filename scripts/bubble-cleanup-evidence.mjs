// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 11 (FR-T5-002 · صف 11 من مصفوفة القبول) · bubble-cleanup-evidence.mjs
// مولّد الأدلة البصرية المقيسة لمحرك تنظيف الفقاعات — يُشغَّل بعد هبوط المحرك فقط
// (src/main/services/cleaning/bubbleCleanup.ts — المحرك والعطلة مدقّقان سلفاً).
//
// ماذا يفعل — لكل حالة من حالات tests/fixtures/corpus/bubble-cleanup/manifest.json
// ولكل فقاعة فيها:
// 1) يفكّ صفحتا الوسخ والنظيف عبر sharp → RgbaImage (RGBA خام).
// 2) يبني قناع المحرك عبر buildBubbleZoneMask(geo, w, h) من هندسة البيان، ويرقم
//    إصدار المحرك من العقد src/shared/cleaning/bubbleCleanup.ts
//    (BUBBLE_CLEANUP_ENGINE_VERSION — مرآة gen-traditional-golden.mjs:32-33:
//    المحرك للسلوك، العقد للإصدار)، كلاهما عبر نمط tsx-eval
//    (execFileSync('npx', ['tsx', '-e', SRC]) باستيراد file:// — مرآة
//    scripts/text-removal-evidence.mjs:215-222). القلب غير متزامن (async)
//    فيُنتظر داخل التقييم.
// 3) يشغّل runBubbleCleanupCore({ image, zone, fillMode:'ink', regionType }) مرتين
//    لكل فقاعة (حتمية المسار/البصمة/الأثر — deterministicTwoRun)، والفقاعات
//    تتوالى على الصورة المتطورّة (استقلال الفقاعات: BC-02 ذات الفقرتين تثبت
//    أن كل فقاعة لا تلمس إلا منطقتها).
// 4) يقيس بنفس رياضيات tests/helpers/bubbleZones.ts (مناطق القياس من أرضية
//    الحقيقة: مركز البكسل، T > R > I) وtests/helpers/imageMetrics.ts — معاد
//    تنفيذها داخل التقييم لأن المساعد TS والسكربت mjs والتقييم يجب أن يبقى
//    ذاتيّ الاحتواء: residualCount (شبيبشيف داخل الجوف بسماحية البيان) و
//    exteriorDiffCount/ringDiffCount/tailDiffCount (تطابق بتّي تام 4 قنوات ضد
//    مدخل الفقاعة عند تلك النقطة في السلسلة) وmaxChannelErr — القياس نفسه في
//    gen-bubble-cleanup-golden.mjs (مرايا لرياضيات واحدة).
// 5) يؤلف ثلاثية لكل حالة [الوسخ | المرجع النظيف | مخرج المحرك] جنباً إلى جنب
//    بفواصل 8px، مصغّرة ×0.5 (kernel nearest لأمانة البكسل) حين يتجاوز العرض
//    الكلي 2000px → docs/stage-05/cleaning/evidence-bubble/bc-XX.png
//    (composite بالحجم الكامل أولاً ثم resize في أنبوب ثانٍ — فخ sharp الموثّق:
//    resize في نفس الأنبوب يسبق التركيب فيفشل).
// 6) يكتب docs/stage-05/cleaning/evidence-bubble/evidence.json (مخطط مجمد):
//    { version:1, engineVersion, corpusManifestVersion, cases:[{ caseId, bubbles:
//    [{ bubbleId, route, affectedPx?, residualCount?, exteriorDiffCount?,
//    ringDiffCount?, tailDiffCount?, maxChannelErr?, deterministicTwoRun? }] }] }.
//
// بوابة النزاهة (الرفض = خروج 1 بلا كتابة أي ملف — الدليل شهادة مقيسة لا زينة):
// - أي فقاعة مقيسة exteriorDiffCount/ringDiffCount/tailDiffCount > 0 → رفض
//   (المحرك لمس خارج جوفه / الحد / الذيل — 11-15).
// - فقاعة flat متوقعة: residualCount > نطاق بيانه (residualMaxCount) → رفض؛
//   وأدنى إضاءة داخلية luma601 < interiorMinLuma (240) → رفض.
// - فقاعة gradient متوقعة: كسر البقايا residualCount/zonePx > gradientResidualMaxFrac → رفض.
// - فقاعة تتوقع مسار تعبئة لكن المحرك رفضها (needs-cloud) → رفض: لا شهادة
//   ممكنة (يمنع محركاً «يرفض كل شيء» من إنتاج دليل أخضر فارغ) — غير التماثل
//   المرآة من P10.
// - رفض needs-cloud غيّر الصورة (بصمة المخرج ≠ بصمة المدخل أو أثر ≠ 0) → رفض
//   (ترقية موثّقة فوق P10 حيث كان تحذيراً — مواصفة هذه المرحلة تُرقيه).
// - انحرافات المسار بالاتجاه الآخر (متوقع needs-cloud فعاد تعبئة) لا ترفض:
//   تُسجَّل بصدق في evidence.json (حقل route الفعلي بقياسات كاملة) وتُطبع
//   تحذيرات صاخبة — القياسات نفسها تكشف الفشل.
// - فقاعات needs-cloud المتوقعة (BC-10 — بوابة الصدق) تُسجَّل { route:
//   'needs-cloud' } بلا قياسات — دليل الرفض الأمين.
// - حرّاس الترتيب/العدد كمرآة المولّد الذهبي (BC-01..BC-10 متسلسلة، 11 فقاعة
//   بلا تكرار) — أقوى من مرآة P10 (التي اكتفت بسلسلة العطلة).
//
// تحقق سلسلة العطلة قبل أي قياس: بصمات sha256 لملفات العطلة على القرص تطابق
// البيان حرفياً — لا دليل فوق عطلة راكدة/معدّلة.
//
// التشغيل من جذر المستوبع بعد هبوط المحرك:  node scripts/bubble-cleanup-evidence.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'bubble-cleanup');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const EVIDENCE_OUT = join(ROOT, 'docs', 'stage-05', 'cleaning', 'evidence-bubble');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'bubbleCleanup.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'bubbleCleanup.ts')).href; // الإصدار يسكن العقد (مرآة gen-traditional-golden.mjs:33)
const SEPARATOR_PX = 8;
const DOWNSCALE_ABOVE_TOTAL_WIDTH = 2000;
const CASE_COUNT = 10;
const BUBBLE_COUNT = 11;

/** الترتيب الحرفي المتوقع للحالات — مرآة gen-bubble-cleanup-golden.mjs حرفياً. */
const EXPECTED_CASE_ORDER = [
  'BC-01', 'BC-02', 'BC-03', 'BC-04', 'BC-05', 'BC-06', 'BC-07', 'BC-08', 'BC-09', 'BC-10',
];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const sha256File = (abs) => sha256(readFileSync(abs));

// ── تقييم TS مضمّن: يستورد المحرك الحي ويطبع قياسات JSON نقية على stdout ──
const EVAL_BODY = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { readFileSync } = await import('node:fs');
  const sharp = (await import('sharp')).default;
  const MANIFEST = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));

  function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

  // ══ مناطق القياس (مرآة tests/helpers/bubbleZones.ts — معاد تنفيذها: التقييم ذاتي الاحتواء) ══
  const AA_TOL = 1; // سماحية التنعيم لمنطقة الحد (مجمدة — 11-15)
  function zoneFail(fn, msg) { throw new Error('evidence.' + fn + ': ' + msg); }
  function requirePolygon(fn, poly, label) {
    if (!Array.isArray(poly)) zoneFail(fn, label + ' ليس مصفوفة');
    if (poly.length < 3) zoneFail(fn, label + ': ' + poly.length + ' رؤوس < 3');
    for (const v of poly) {
      if (!Array.isArray(v) || v.length !== 2) zoneFail(fn, label + ': رأس ليس زوجاً [x, y]');
      const x = v[0], y = v[1];
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
        zoneFail(fn, label + ': رأس بإحداثيات غير عددية/منتهية');
      }
    }
  }
  function pointInPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function distPointToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / len2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function polygonEdgeMinDist(x, y, poly) {
    let m = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const d = distPointToSegment(x, y, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
      if (d < m) m = d;
    }
    return m;
  }
  function polygonHull(polys) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const poly of polys) {
      for (const v of poly) {
        if (v[0] < x0) x0 = v[0];
        if (v[1] < y0) y0 = v[1];
        if (v[0] > x1) x1 = v[0];
        if (v[1] > y1) y1 = v[1];
      }
    }
    return [x0, y0, x1, y1];
  }
  function computeBubbleZones(gt, width, height) {
    const fn = 'computeBubbleZones';
    if (!gt || typeof gt !== 'object') zoneFail(fn, 'أرضية الحقيقة معدومة');
    requirePolygon(fn, gt.bubblePolygon, 'bubblePolygon');
    if (typeof gt.borderWidth !== 'number' || !Number.isFinite(gt.borderWidth) || gt.borderWidth <= 0) {
      zoneFail(fn, 'borderWidth غير صالح: ' + String(gt.borderWidth));
    }
    if (gt.tailPolygon !== null && gt.tailPolygon !== undefined) {
      requirePolygon(fn, gt.tailPolygon, 'tailPolygon');
    }
    if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
      zoneFail(fn, 'أبعاد غير صالحة ' + width + 'x' + height);
    }
    const px = width * height;
    const ring = new Uint8Array(px);
    const interior = new Uint8Array(px);
    const tail = new Uint8Array(px);
    const tailPoly = gt.tailPolygon ?? null;
    const hull = polygonHull(tailPoly ? [gt.bubblePolygon, tailPoly] : [gt.bubblePolygon]);
    const xStart = Math.max(0, Math.floor(hull[0]) - 1);
    const yStart = Math.max(0, Math.floor(hull[1]) - 1);
    const xEnd = Math.min(width - 1, Math.ceil(hull[2]) + 1);
    const yEnd = Math.min(height - 1, Math.ceil(hull[3]) + 1);
    const ringReach = gt.borderWidth / 2 + AA_TOL;
    for (let y = yStart; y <= yEnd; y++) {
      const cy = y + 0.5;
      for (let x = xStart; x <= xEnd; x++) {
        const cx = x + 0.5;
        const idx = y * width + x;
        const inTail = tailPoly ? pointInPolygon(cx, cy, tailPoly) : false;
        if (inTail) tail[idx] = 255;
        if (!pointInPolygon(cx, cy, gt.bubblePolygon)) continue;
        const d = polygonEdgeMinDist(cx, cy, gt.bubblePolygon);
        if (d <= ringReach) {
          if (!inTail) ring[idx] = 255;
        } else if (!inTail) {
          interior[idx] = 255;
        }
      }
    }
    const exterior = new Uint8Array(px);
    for (let p = 0; p < px; p++) exterior[p] = interior[p] === 255 ? 0 : 255;
    return { ring, interior, tail, exterior };
  }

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
  function countResidual(out, clean, zone, tol) {
    const px = zone.length;
    requireLens('countResidual', [out, clean], px);
    let n = 0;
    for (let p = 0; p < px; p++) {
      if (zone[p] !== 255) continue;
      if (chebyshevPx(out, clean, p) > tol) n++;
    }
    return n;
  }
  function countExactDiff(out, orig, zone) {
    const px = zone.length;
    requireLens('countExactDiff', [out, orig], px);
    let n = 0;
    for (let p = 0; p < px; p++) {
      if (zone[p] !== 255) continue;
      const o = p * 4;
      if (out[o] !== orig[o] || out[o + 1] !== orig[o + 1] || out[o + 2] !== orig[o + 2] || out[o + 3] !== orig[o + 3]) n++;
    }
    return n;
  }
  function maxChannelErr(out, clean, zone) {
    const px = zone.length;
    requireLens('maxChannelErr', [out, clean], px);
    let m = 0;
    for (let p = 0; p < px; p++) {
      if (zone[p] !== 255) continue;
      const e = chebyshevPx(out, clean, p);
      if (e > m) m = e;
    }
    return m;
  }
  function zonePixelCount(zone) {
    let n = 0;
    for (let i = 0; i < zone.length; i++) if (zone[i] === 255) n++;
    return n;
  }
  function luma601(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
  function minZoneLuma(out, zone) {
    const px = zone.length;
    requireLens('minZoneLuma', [out], px);
    let m = null;
    for (let p = 0; p < px; p++) {
      if (zone[p] !== 255) continue;
      const o = p * 4;
      const l = luma601(out[o], out[o + 1], out[o + 2]);
      if (m === null || l < m) m = l;
    }
    return m;
  }
  async function decodeRgba(absPath) {
    const { data, info } = await sharp(readFileSync(absPath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error('evidence.decodeRgba: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  const cases = [];
  const interiorLuma = {};
  const zonePx = {};
  const warnings = [];
  const alteredRefusals = [];
  const finals = [];
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgba(CORPUS_DIR + '/' + c.page);
    const clean = await decodeRgba(CORPUS_DIR + '/' + c.page.replace(/\\.png$/, '.clean.png'));
    if (dirty.width !== c.width || dirty.height !== c.height || clean.width !== c.width || clean.height !== c.height) {
      throw new Error('evidence: أبعاد ' + c.caseId + ' على القرص تخالف البيان');
    }
    // الفقاعات تتوالى على الصورة المتطورّة — استقلال الفقاعات (مرآة المولّد الذهبي)
    let cur = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };
    const bubbles = [];
    for (const bubble of c.bubbles) {
      const geo = {
        regionId: bubble.bubbleId,
        regionType: bubble.regionType,
        bbox: { x: bubble.bbox[0], y: bubble.bbox[1], w: bubble.bbox[2], h: bubble.bbox[3] },
        polygon: bubble.bubblePolygon,
        locked: false,
      };
      const zone = ENGINE.buildBubbleZoneMask(geo, cur.width, cur.height);
      if (zone === null) {
        throw new Error('evidence: buildBubbleZoneMask أعاد null لـ ' + bubble.bubbleId + ' (مضلع < 3 رؤوس؟ — قانون 11-2)');
      }
      const inputA = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inputB = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const r1 = await ENGINE.runBubbleCleanupCore({ image: inputA, zone, fillMode: 'ink', regionType: bubble.regionType });
      const r2 = await ENGINE.runBubbleCleanupCore({ image: inputB, zone, fillMode: 'ink', regionType: bubble.regionType });
      const outSha1 = sha256(new Uint8Array(r1.out.rgba));
      const outSha2 = sha256(new Uint8Array(r2.out.rgba));
      const deterministic = r1.route === r2.route && outSha1 === outSha2 && r1.affectedPx === r2.affectedPx;
      if (!deterministic) warnings.push(c.caseId + '/' + bubble.bubbleId + ': التشغيلتان غير متطابقتين (مسار/بصمة/أثر)');
      if (r1.route !== bubble.expectRoute) {
        warnings.push(c.caseId + '/' + bubble.bubbleId + ': مسار فعلي ' + r1.route + ' ≠ المتوقع ' + bubble.expectRoute);
      }
      if (r1.route === 'needs-cloud') {
        // الرفض الأمين لا يغيّر الصورة أبداً (11-15) — خرقه رفض للدليل كله
        if (outSha1 !== sha256(inputA.rgba) || r1.affectedPx !== 0) {
          alteredRefusals.push(c.caseId + '/' + bubble.bubbleId + ': رفض needs-cloud غيّر الصورة (أثر=' + r1.affectedPx + ')');
        }
        bubbles.push({ bubbleId: bubble.bubbleId, route: 'needs-cloud' });
        cur = r1.out;
        continue;
      }
      const zones = computeBubbleZones(
        { bubblePolygon: bubble.bubblePolygon, borderWidth: bubble.borderWidth, tailPolygon: bubble.tailPolygon ?? null },
        cur.width,
        cur.height,
      );
      const outRgba = new Uint8Array(r1.out.rgba);
      const tol = bubble.asserts.residualTol === null ? 8 : bubble.asserts.residualTol;
      zonePx[bubble.bubbleId] = zonePixelCount(zones.interior);
      bubbles.push({
        bubbleId: bubble.bubbleId,
        route: r1.route,
        affectedPx: r1.affectedPx,
        residualCount: countResidual(outRgba, clean.rgba, zones.interior, tol),
        exteriorDiffCount: countExactDiff(outRgba, inputA.rgba, zones.exterior),
        ringDiffCount: countExactDiff(outRgba, inputA.rgba, zones.ring),
        tailDiffCount: countExactDiff(outRgba, inputA.rgba, zones.tail),
        maxChannelErr: maxChannelErr(outRgba, clean.rgba, zones.interior),
        deterministicTwoRun: deterministic,
      });
      interiorLuma[bubble.bubbleId] = r1.route === 'flat-fill' ? minZoneLuma(outRgba, zones.interior) : null;
      cur = r1.out;
    }
    cases.push({ caseId: c.caseId, bubbles });
    const outPng = await sharp(Buffer.from(cur.rgba), { raw: { width: cur.width, height: cur.height, channels: 4 } }).png().toBuffer();
    finals.push({ caseId: c.caseId, width: cur.width, height: cur.height, outPngB64: outPng.toString('base64') });
  }
  console.log(JSON.stringify({
    engineVersion: BUBBLE_CLEANUP_ENGINE_VERSION,
    corpusManifestVersion: MANIFEST.version,
    cases: cases,
    interiorLuma: interiorLuma,
    zonePx: zonePx,
    warnings: warnings,
    alteredRefusals: alteredRefusals,
    finals: finals,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as ENGINE from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import { BUBBLE_CLEANUP_ENGINE_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
  'const MANIFEST_PATH = ' + JSON.stringify(MANIFEST_PATH) + ';\n' +
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
  EVAL_BODY;

/** تمريرة تقييم واحدة — مرآة scripts/text-removal-evidence.mjs:215-222 حرفياً:
 *  TSX_TSCONFIG_PATH (متغير بيئة) بدل علم --tsconfig: المحرك أول وحدة تُحمّل
 *  عبر eval يمتد فيها استيراد اسمي (@shared/* من ai/errors.ts)؛ علم --tsconfig
 *  نفسه علّق تجريبياً في هذه البيئة (tsx@4 عبر npx) بينما متغير البيئة عمل. */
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

/** حرّاس الترتيب/العدد — مرآة gen-bubble-cleanup-golden.mjs حرفياً (أقوى من
 *  مرآة P10 التي اكتفت بسلسلة العطلة: لا دليل فوق بيان منحرف الترتيب). */
function verifyOrderGuards(manifest) {
  const problems = [];
  if (manifest.caseCount !== CASE_COUNT) problems.push(`caseCount=${manifest.caseCount} ≠ ${CASE_COUNT}`);
  if (manifest.bubbleCount !== BUBBLE_COUNT) problems.push(`bubbleCount=${manifest.bubbleCount} ≠ ${BUBBLE_COUNT}`);
  if (manifest.cases.length !== CASE_COUNT) problems.push(`عدد الحالات ${manifest.cases.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASE_COUNT; i++) {
    if (manifest.cases[i] && manifest.cases[i].caseId !== EXPECTED_CASE_ORDER[i]) {
      problems.push(`ترتيب الحالات انحرف عند ${i}: ${manifest.cases[i] ? manifest.cases[i].caseId : 'مفقودة'} ≠ ${EXPECTED_CASE_ORDER[i]}`);
    }
  }
  let total = 0;
  const seen = new Set();
  for (const c of manifest.cases) {
    if (!Array.isArray(c.bubbles)) problems.push(`${c.caseId}: bubbles ليس مصفوفة`);
    else {
      for (const b of c.bubbles) {
        total++;
        if (seen.has(b.bubbleId)) problems.push(`bubbleId مكرر في البيان: ${b.bubbleId}`);
        seen.add(b.bubbleId);
      }
    }
  }
  if (total !== BUBBLE_COUNT) problems.push(`عدد الفقاعات ${total} ≠ ${BUBBLE_COUNT}`);
  return problems;
}

/** بوابة النزاهة — غير التماثل المرآة من P10 (موثّق في ترويسة الملف). */
function integrityGate(ev, manifest) {
  const failures = [];
  const bubbleById = new Map();
  for (const c of manifest.cases) {
    for (const b of c.bubbles) bubbleById.set(b.bubbleId, { caseId: c.caseId, bubble: b });
  }
  if (ev.cases.length !== CASE_COUNT) failures.push(`عدد حالات التقييم ${ev.cases.length} ≠ ${CASE_COUNT}`);
  for (const c of ev.cases) {
    if (!c || !Array.isArray(c.bubbles)) {
      failures.push(`حالة تقييم مشوهة: ${c ? c.caseId : 'معدومة'}`);
      continue;
    }
    for (const e of c.bubbles) {
      const info = bubbleById.get(e.bubbleId);
      if (!info) {
        failures.push(`فقاعة غير موجودة في البيان: ${e.bubbleId}`);
        continue;
      }
      const mb = info.bubble;
      if (mb.expectRoute !== 'needs-cloud' && e.route === 'needs-cloud') {
        failures.push(`${info.caseId}/${e.bubbleId}: المحرك رفض (needs-cloud) فقاعة تتوقع ${mb.expectRoute} — لا شهادة ممكنة`);
        continue;
      }
      if (e.route === 'needs-cloud') continue; // متوقع — دليل رفض أمين بلا قياسات
      if (e.exteriorDiffCount > 0) {
        failures.push(`${info.caseId}/${e.bubbleId}: exteriorDiffCount=${e.exteriorDiffCount} > 0 — المحرك لمس خارج جوفه`);
      }
      if (e.ringDiffCount > 0) {
        failures.push(`${info.caseId}/${e.bubbleId}: ringDiffCount=${e.ringDiffCount} > 0 — المحرك لمس حلقة الحد`);
      }
      if (e.tailDiffCount > 0) {
        failures.push(`${info.caseId}/${e.bubbleId}: tailDiffCount=${e.tailDiffCount} > 0 — المحرك لمس الذيل`);
      }
      if (mb.expectRoute === 'flat-fill') {
        if (e.residualCount > mb.asserts.residualMaxCount) {
          failures.push(`${info.caseId}/${e.bubbleId}: residualCount=${e.residualCount} > نطاق البيان ${mb.asserts.residualMaxCount} (flat)`);
        }
        const minReq = mb.asserts.interiorMinLuma ?? 240;
        const luma = ev.interiorLuma ? ev.interiorLuma[e.bubbleId] : undefined;
        if (luma === null || luma === undefined) {
          failures.push(`${info.caseId}/${e.bubbleId}: إضاءة الجوف غير متاحة (جوف فارغ؟) — فحص luma601 ≥ ${minReq} مستحيل`);
        } else if (luma < minReq) {
          failures.push(`${info.caseId}/${e.bubbleId}: أدنى إضاءة داخلية ${luma.toFixed(2)} < ${minReq} (luma601)`);
        }
      }
      if (mb.expectRoute === 'gradient-fill') {
        const zpx = ev.zonePx ? (ev.zonePx[e.bubbleId] ?? 0) : 0;
        const frac = zpx > 0 ? e.residualCount / zpx : 1;
        if (frac > mb.asserts.gradientResidualMaxFrac) {
          failures.push(
            `${info.caseId}/${e.bubbleId}: كسر بقايا التدرج ${(frac * 100).toFixed(3)}% > ${(mb.asserts.gradientResidualMaxFrac * 100).toFixed(1)}% ` +
              `(residualCount=${e.residualCount} / zonePx=${zpx})`,
          );
        }
      }
    }
  }
  for (const a of ev.alteredRefusals ?? []) {
    failures.push(`${a} — رفض احتيج أن يكون أميناً فغيّر الصورة`);
  }
  return failures;
}

/** تقرير لكل فقاعة — يُطبع دائماً (نجاحاً أو رفضاً). */
function printReport(ev) {
  console.log('caseId/bubbleId    | route          | affectedPx | residual | extDiff | ringDiff | tailDiff | maxErr | det×2');
  for (const c of ev.cases) {
    for (const e of c.bubbles) {
      if (e.route === 'needs-cloud') {
        console.log(`${c.caseId}/${e.bubbleId.padEnd(10)} | needs-cloud   |     —     |    —    |    —    |    —     |    —     |   —    |  —`);
        continue;
      }
      console.log(
        `${c.caseId}/${e.bubbleId.padEnd(10)} | ${e.route.padEnd(14)} | ${String(e.affectedPx).padStart(9)} | ${String(e.residualCount).padStart(8)} | ` +
          `${String(e.exteriorDiffCount).padStart(7)} | ${String(e.ringDiffCount).padStart(8)} | ${String(e.tailDiffCount).padStart(8)} | ` +
          `${String(e.maxChannelErr).padStart(6)} | ${e.deterministicTwoRun ? '✓' : '✗'}`,
      );
    }
  }
}

/** ثلاثية [الوسخ | المرجع النظيف | مخرج المحرك] بفواصل 8px، تصغير ×0.5 (nearest)
 *  حين يتجاوز العرض الكلي 2000px. ملاحظة sharp: composite يُطبَّق فوق الصورة
 *  «المعالَجة» — أي أن resize في نفس الأنبوب يسبق التركيب فيفشل (اللوحات أكبر من
 *  القاعدة المصغّرة)؛ لذا نركّب بالحجم الكامل أولاً ثم نصغّر في أنبوب ثانٍ. */
async function composeTriptych(final, manifest) {
  const c = manifest.cases.find((mc) => mc.caseId === final.caseId);
  if (!c) throw new Error(`bubble-cleanup-evidence: حالة مجهولة ${final.caseId}`);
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
    console.error('bubble-cleanup-evidence: رفض — حرّاس الترتيب/العدد انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('bubble-cleanup-evidence: رفض — سلسلة العطلة مكسورة (القرص ≠ البيان):');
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
    console.error(`bubble-cleanup-evidence: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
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
    cases: ev.cases,
  };
  mkdirSync(EVIDENCE_OUT, { recursive: true });
  for (const a of artifacts) writeFileSync(join(EVIDENCE_OUT, a.name), a.buf);
  writeFileSync(join(EVIDENCE_OUT, 'evidence.json'), JSON.stringify(evidence, null, 2) + '\n');

  const bubbleTotal = ev.cases.reduce((n, c) => n + c.bubbles.length, 0);
  const measured = ev.cases.reduce((n, c) => n + c.bubbles.filter((b) => b.route !== 'needs-cloud').length, 0);
  console.log(
    `bubble-cleanup-evidence: ✓ ${artifacts.length} ثلاثية + evidence.json — ${bubbleTotal} فقاعة ` +
      `(${measured} مقيسة + ${bubbleTotal - measured} رفض needs-cloud أميناً) · engine ${ev.engineVersion} · عطلة v${ev.corpusManifestVersion}`,
  );
  console.log(`المخرجات: ${EVIDENCE_OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
