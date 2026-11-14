// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 11 (FR-T5-002 · صف 11 من مصفوفة القبول) · gen-bubble-cleanup-golden.mjs
// مولّد العطلة الذهبية لمحرك تنظيف الفقاعات — بصمات sha256 فوق بايتات RGBA الخام
// للمدخل والمخرج (قبل أي ترميز PNG — قانون P08: حاوية PNG لا تُثبَّت أبداً).
//
// الآلية (مرآة gen-text-removal-golden.mjs حرفياً): القيم المتوقعة يحسبها تقييم
// TS مضمّن يستورد المحرك الحي src/main/services/cleaning/bubbleCleanup.ts
// (buildBubbleZoneMask + runBubbleCleanupCore) والعقود الحية
// (BUBBLE_CLEANUP_ENGINE_VERSION من src/shared/cleaning/bubbleCleanup.ts ·
// TRADITIONAL_ENGINE_VERSION من src/shared/cleaning/traditional.ts) عبر مسارات
// file:// ويُشغَّل بـ execFileSync('npx', ['tsx', '-e', SRC]). التحقق المزدوج:
// التقييم كله يُشغَّل مرتين ويُطالب بتطابق stdout بتّياً — أي انزياح يُرمى ولا
// يُكتب ذهبي (قانون التمريرتين — رفض عند أي انحراف).
//
// ⚠ درس البنية المحروق مرة (موثّق في scripts/text-removal-evidence.mjs:210-222):
// استيراد المحرك عبر tsx-eval يمتد فيه استيراد اسمي (@shared/* عبر ai/errors.ts)
// — علم --tsconfig CLI علّق تجريبياً في هذه البيئة (يشنّق) بينما متغير البيئة
// TSX_TSCONFIG_PATH يعمل — نستخدمه حصراً.
//
// الحالات: عطلة tests/fixtures/corpus/bubble-cleanup/ كلها — 10 حالات و11 فقاعة
// (تعداد المسارات المجمد: 9 flat-fill + 1 gradient-fill + 1 needs-cloud)، تُقرأ
// من البيان حرفياً (لا إحداثيات مثبتة هنا). لكل حالة تُفكّ صفحتا الوسخ والنظيف
// (sharp ensureAlpha raw) وتتوالى فقاعاتها على الصورة المتطورّة (نمط مولّدات
// الأدلة — BC-02 ذات الفقرتين تثبت استقلال كل فقاعة)؛ لكل فقاعة:
//   1) يُبنى قناع المحرك من هندسة البيان buildBubbleZoneMask(geo, w, h) — يجب
//      أن يكون غير معدوم (مضلعات البيان كلها ≥ 3 رؤوس — قانون 11-2)؛
//   2) يُشغَّل القلب مرتين على نسختين مستقلتين من الصورة الحالية (برهان الحتمية
//      داخل التمريرة نفسها: المسار + بصمة المخرج + affectedPx تتطابق)؛
//   3) تُحسب مناطق القياس من أرضية حقيقة البيان وتُقاس المخرجات.
//
// المقارنات (التحكيمان المركزيان 11-15/11-16 — الرياضيات معاد تنفيذها داخل
// التقييم لأن المساعد TS والسكربت mjs والتقييم يجب أن يبقى ذاتيّ الاحتواء):
// - مناطق القياس (مرآة tests/helpers/bubbleZones.ts): مركز البكسل c=(x+0.5,
//   y+0.5)؛ الحلقة R = داخل ∧ مسافة_حافة ≤ borderWidth/2 + AA_TOL(1)؛ الجوف
//   I = داخل ∧ مسافة > ذلك مطروحاً منه الذيل؛ الذيل T = PIP(tailPolygon)؛
//   الأولوية T > R > I (بكسل الذيل لا ينتمي للحلقة ولا الجوف أبداً)؛
//   الخارجية = الصفحة ∖ I.
// - الجوف يقاس ضد الزوج النظيف (بقايا تشيبيشيف > residualTol — مرآة
//   tests/helpers/imageMetrics.ts)؛ الحلقة والذيل والخارجية تقارن بتّياً 4 قنوات
//   ضد مدخل الفقاعة عند تلك النقطة في السلسلة (لـ BC-02:b2 هذا هو الوسخ بعد
//   b1 — قياس P10 نفسه countOutsideDiff(out, inputA, zone): المقارنة ضد الوسخ
//   الأصلي كانت ستحاسب تعبئة b1 المشروعة كخرق خارجية لفقاعة b2).
// - BC-10 (رفض needs-cloud الأمين) يُثبَّت من الطرفين: affectedPx=0 وبصمة المخرج
//   = بصمة المدخل عند تلك النقطة (الرفض لا يغيّر الصورة — 11-15)؛ قياساته
//   تُسجَّل بصدق (البقايا كبيرة داخل الجوف — شهادة الرفض لا زينة).
// - فحص الإضاءة للفقاعات المسطحة: luma601 ≥ interiorMinLuma (240) لكل بكسل
//   مخرج داخل الجوف — تُنقل عبر خريطة جانبية (interiorLuma) وتُقيَّم في البوابة
//   حصراً؛ لا تدخل المخطط المجمد للfixture (المخطط في مواصفة المهمة حرفياً).
//
// سلسلة العطلة قبل أي قياس: بصمات sha256 لملفات الوسخ والنظيف على القرص تطابق
// البيان حرفياً. حرّاس الترتيب: الحالات BC-01..BC-10 متسلسلة حرفياً وbubbleIds
// بترتيب البيان (11 فقاعة بلا تكرار — نمط EXPECTED_ORDER المجمد).
//
// المسار السحابي (cloud-dispatch) لا يُثبَّت بصماتٍ أبداً — العطلة للمسار
// التقليدي الحتمي حصرا.
//
// التشغيل من جذر المستودع:  node scripts/gen-bubble-cleanup-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'bubble-cleanup');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'bubble-cleanup-golden.json');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'bubbleCleanup.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'bubbleCleanup.ts')).href;
const TRADITIONAL_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'traditional.ts')).href;

const CASE_COUNT = 10;
const BUBBLE_COUNT = 11;

/** الترتيب الحرفي المتوقع للحالات — حماية من انزياح الترتيب (نمط gen-inpaint-golden.mjs). */
const EXPECTED_CASE_ORDER = [
  'BC-01', 'BC-02', 'BC-03', 'BC-04', 'BC-05', 'BC-06', 'BC-07', 'BC-08', 'BC-09', 'BC-10',
];

// ── تقييم TS مضمّن: يستورد المحرك والعقود الحية ويطبع قياسات JSON نقية على stdout ──
const EVAL_BODY = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { readFileSync } = await import('node:fs');
  const sharp = (await import('sharp')).default;
  const MANIFEST = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));

  function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

  // ══ مناطق القياس (مرآة tests/helpers/bubbleZones.ts — معاد تنفيذها: التقييم ذاتي الاحتواء) ══
  const AA_TOL = 1; // سماحية التنعيم لمنطقة الحد (مجمدة — 11-15)
  function zoneFail(fn, msg) { throw new Error('golden.' + fn + ': ' + msg); }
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
      if (!b || b.length !== px * 4) throw new Error('golden.' + fn + ': طول RGBA ' + (b ? b.length : 'معدوم') + ' ≠ ' + (px * 4));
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
    if (info.channels !== 4) throw new Error('golden.decodeRgba: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  const cases = [];
  const interiorLuma = {};
  for (const c of MANIFEST.cases) {
    const dirty = await decodeRgba(CORPUS_DIR + '/' + c.page);
    const clean = await decodeRgba(CORPUS_DIR + '/' + c.page.replace(/\\.png$/, '.clean.png'));
    if (dirty.width !== c.width || dirty.height !== c.height || clean.width !== c.width || clean.height !== c.height) {
      throw new Error('golden: أبعاد ' + c.caseId + ' على القرص تخالف البيان');
    }
    // الفقاعات تتوالى على الصورة المتطورّة (نمط مولّد الأدلة) — استقلال الفقاعات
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
        throw new Error('golden: buildBubbleZoneMask أعاد null لـ ' + bubble.bubbleId + ' (مضلع < 3 رؤوس؟ — قانون 11-2)');
      }
      // برهان الحتمية داخل التمريرة نفسها: تشغيلتان على نسختين مستقلتين من المدخل
      const inputA = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inputB = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inRgbaSha256 = sha256(inputA.rgba);
      const r1 = await ENGINE.runBubbleCleanupCore({ image: inputA, zone, fillMode: 'ink', regionType: bubble.regionType });
      const r2 = await ENGINE.runBubbleCleanupCore({ image: inputB, zone, fillMode: 'ink', regionType: bubble.regionType });
      const outSha1 = sha256(new Uint8Array(r1.out.rgba));
      const outSha2 = sha256(new Uint8Array(r2.out.rgba));
      const deterministic = r1.route === r2.route && outSha1 === outSha2 && r1.affectedPx === r2.affectedPx;
      // مناطق القياس من أرضية حقيقة البيان (لا من قناع المحرك)
      const zones = computeBubbleZones(
        { bubblePolygon: bubble.bubblePolygon, borderWidth: bubble.borderWidth, tailPolygon: bubble.tailPolygon ?? null },
        cur.width,
        cur.height,
      );
      const outRgba = new Uint8Array(r1.out.rgba);
      const tol = bubble.asserts.residualTol === null ? 8 : bubble.asserts.residualTol;
      bubbles.push({
        bubbleId: bubble.bubbleId,
        route: r1.route,
        inRgbaSha256,
        outRgbaSha256: outSha1,
        affectedPx: r1.affectedPx,
        inkPx: r1.inkPx,
        residualCount: countResidual(outRgba, clean.rgba, zones.interior, tol),
        exteriorDiffCount: countExactDiff(outRgba, inputA.rgba, zones.exterior),
        ringDiffCount: countExactDiff(outRgba, inputA.rgba, zones.ring),
        tailDiffCount: countExactDiff(outRgba, inputA.rgba, zones.tail),
        maxChannelErr: maxChannelErr(outRgba, clean.rgba, zones.interior),
        zonePx: zonePixelCount(zones.interior),
        deterministic,
      });
      interiorLuma[bubble.bubbleId] = r1.route === 'flat-fill' ? minZoneLuma(outRgba, zones.interior) : null;
      cur = r1.out;
    }
    cases.push({ caseId: c.caseId, bubbles });
  }
  console.log(JSON.stringify({
    engineVersion: BUBBLE_CLEANUP_ENGINE_VERSION,
    traditionalEngineVersion: TRADITIONAL_ENGINE_VERSION,
    corpusManifestVersion: MANIFEST.version,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    cases,
    interiorLuma,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as ENGINE from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import { BUBBLE_CLEANUP_ENGINE_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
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

/** حرّاس الترتيب/العدد: الحالات BC-01..BC-10 متسلسلة، 11 فقاعة بلا تكرار بترتيب البيان. */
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

/**
 * بوابة النزاهة — كل شرط رفض موثّق (لا يُكتب ذهبي عند أي خرق، ولا تُضعَّف بوابة
 * أبداً: خرق المحرك الفعلي نتيجة تُبلَّغ للتحكيم المركزي كحال TR-07 في P10):
 * - بصمات سداسية سليمة (مدخل ومخرج)؛ حتمية التشغيلتين داخل التمريرة.
 * - انحراف المسار عن بيان العطلة يُرفض (route drift refuses the golden).
 * - الخارجية/الحلقة/الذيل: صفر فرق بتّي 4 قنوات ضد مدخل الفقاعة — المحرك لا
 *   يلمس إلا جوفه (11-15).
 * - flat: بقايا ≤ residualMaxCount وإضاءة داخلية ≥ interiorMinLuma (240).
 * - gradient: كسر البقايا residualCount/zonePx ≤ gradientResidualMaxFrac.
 * - needs-cloud (BC-10): تثبيت من الطرفين — affectedPx=0 وبصمة المخرج = بصمة
 *   المدخل عند تلك النقطة (الرفض لا يغيّر الصورة — 11-15).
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
    if (evCase.bubbles.length !== mCase.bubbles.length) {
      failures.push(`${mCase.caseId}: عدد فقاعات التقييم ${evCase.bubbles.length} ≠ ${mCase.bubbles.length}`);
      continue;
    }
    for (let j = 0; j < evCase.bubbles.length; j++) {
      const eb = evCase.bubbles[j];
      const mb = mCase.bubbles[j];
      if (!eb || !mb || eb.bubbleId !== mb.bubbleId) {
        failures.push(`${mCase.caseId}/${j}: ترتيب الفقاعات انحرف (${eb ? eb.bubbleId : 'مفقودة'} ≠ ${mb ? mb.bubbleId : 'مفقودة'})`);
        continue;
      }
      const tag = `${mCase.caseId}/${mb.bubbleId}`;
      if (!/^[0-9a-f]{64}$/.test(eb.inRgbaSha256)) failures.push(`${tag}: بصمة المدخل غير سداسية سليمة`);
      if (!/^[0-9a-f]{64}$/.test(eb.outRgbaSha256)) failures.push(`${tag}: بصمة المخرج غير سداسية سليمة`);
      if (eb.deterministic !== true) {
        failures.push(`${tag}: التشغيلتان غير متطابقتين (مسار/بصمة/أثر) — لا ذهبي فوق محرك غير حتمي`);
      }
      if (eb.route !== mb.expectRoute) {
        failures.push(`${tag}: مسار فعلي ${eb.route} ≠ المتوقع ${mb.expectRoute} — انحراف المسار يُرفض`);
        continue;
      }
      if (eb.exteriorDiffCount !== 0) {
        failures.push(`${tag}: exteriorDiffCount=${eb.exteriorDiffCount} ≠ 0 — المحرك لمس خارج جوفه`);
      }
      if (eb.ringDiffCount !== 0) {
        failures.push(`${tag}: ringDiffCount=${eb.ringDiffCount} ≠ 0 — المحرك لمس حلقة الحد`);
      }
      if (eb.tailDiffCount !== 0) {
        failures.push(`${tag}: tailDiffCount=${eb.tailDiffCount} ≠ 0 — المحرك لمس الذيل`);
      }
      if (mb.expectRoute === 'flat-fill') {
        if (eb.residualCount > mb.asserts.residualMaxCount) {
          failures.push(`${tag}: residualCount=${eb.residualCount} > نطاق البيان ${mb.asserts.residualMaxCount} (flat)`);
        }
        const minReq = mb.asserts.interiorMinLuma ?? 240;
        const luma = ev.interiorLuma ? ev.interiorLuma[mb.bubbleId] : undefined;
        if (luma === null || luma === undefined) {
          failures.push(`${tag}: إضاءة الجوف غير متاحة (جوف فارغ؟) — فحص luma601 ≥ ${minReq} مستحيل`);
        } else if (luma < minReq) {
          failures.push(`${tag}: أدنى إضاءة داخلية ${luma.toFixed(2)} < ${minReq} (luma601)`);
        }
      }
      if (mb.expectRoute === 'gradient-fill') {
        const frac = eb.zonePx > 0 ? eb.residualCount / eb.zonePx : 1;
        if (frac > mb.asserts.gradientResidualMaxFrac) {
          failures.push(
            `${tag}: كسر بقايا التدرج ${(frac * 100).toFixed(3)}% > ${(mb.asserts.gradientResidualMaxFrac * 100).toFixed(1)}% ` +
              `(residualCount=${eb.residualCount} / zonePx=${eb.zonePx})`,
          );
        }
      }
      if (mb.expectRoute === 'needs-cloud') {
        // الرفض الأمين مُثبَّت من الطرفين: صفر أثر وبصمة المخرج = بصمة المدخل عند
        // تلك النقطة في السلسلة (الرفض لا يغيّر الصورة أبداً — 11-15)
        if (eb.affectedPx !== 0) failures.push(`${tag}: رفض needs-cloud بأثر تعبئة ${eb.affectedPx}`);
        if (eb.outRgbaSha256 !== eb.inRgbaSha256) {
          failures.push(`${tag}: رفض needs-cloud غيّر الصورة — بصمة المخرج ≠ بصمة المدخل`);
        }
      }
    }
  }
  return failures;
}

/** تقرير لكل فقاعة — يُطبع دائماً (نجاحاً أو رفضاً). */
function printReport(ev) {
  console.log('caseId/bubbleId    | route          | outSha256(16)   | affectedPx | inkPx | residual | extDiff | ringDiff | tailDiff | maxErr | zonePx | det×2');
  for (const c of ev.cases) {
    for (const b of c.bubbles) {
      console.log(
        `${c.caseId}/${b.bubbleId.padEnd(10)} | ${b.route.padEnd(14)} | ${b.outRgbaSha256.slice(0, 16).padEnd(16)} | ` +
          `${String(b.affectedPx).padStart(9)} | ${String(b.inkPx).padStart(6)} | ${String(b.residualCount).padStart(8)} | ` +
          `${String(b.exteriorDiffCount).padStart(7)} | ${String(b.ringDiffCount).padStart(8)} | ${String(b.tailDiffCount).padStart(8)} | ` +
          `${String(b.maxChannelErr).padStart(6)} | ${String(b.zonePx).padStart(6)} | ${b.deterministic ? '✓' : '✗'}`,
      );
    }
  }
}

function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const orderProblems = verifyOrderGuards(manifest);
  if (orderProblems.length > 0) {
    console.error('gen-bubble-cleanup-golden: رفض — حرّاس الترتيب/العدد انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('gen-bubble-cleanup-golden: رفض — سلسلة العطلة مكسورة (القرص ≠ البيان):');
    for (const p of corpusProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }

  // قانون التمريرتين: التقييم كله مرتين بتطابق بتّي — أي انزياح يُرمى بلا ذهبي
  const pass1 = runEvalPass();
  const pass2 = runEvalPass();
  if (pass1 !== pass2) {
    console.error('gen-bubble-cleanup-golden: رفض — التمريرتان غير متطابقتين بتّياً (لا يُكتب ذهبي)');
    process.exit(1);
  }
  const ev = JSON.parse(pass1);

  const failures = integrityGate(ev, manifest);
  printReport(ev);
  if (failures.length > 0) {
    console.error(`gen-bubble-cleanup-golden: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  const bubbleTotal = ev.cases.reduce((n, c) => n + c.bubbles.length, 0);
  const fixture = {
    version: 1,
    engineVersion: ev.engineVersion,
    traditionalEngineVersion: ev.traditionalEngineVersion,
    corpusManifestVersion: ev.corpusManifestVersion,
    sharpVersion: ev.sharpVersion,
    vipsVersion: ev.vipsVersion,
    caseCount: CASE_COUNT,
    bubbleCount: bubbleTotal,
    cases: ev.cases,
  };
  mkdirSync(dirname(FIXTURE), { recursive: true });
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
  const routes = {};
  for (const c of ev.cases) for (const b of c.bubbles) routes[b.route] = (routes[b.route] ?? 0) + 1;
  console.log(`✓ تمريرتا tsx-eval بتّياً متطابقتان (${Buffer.byteLength(pass1)} بايت لكل تمريرة)`);
  console.log(
    `✓ كُتب ${FIXTURE} — ${CASE_COUNT} حالة / ${bubbleTotal} فقاعة ` +
      `(flat=${routes['flat-fill'] ?? 0} · gradient=${routes['gradient-fill'] ?? 0} · needs-cloud=${routes['needs-cloud'] ?? 0})`,
  );
  console.log(
    `✓ الإصدارات من الوحدات الحية: engine=${ev.engineVersion} · traditional=${ev.traditionalEngineVersion} · ` +
      `corpus=v${ev.corpusManifestVersion} · sharp=${ev.sharpVersion} · vips=${ev.vipsVersion}`,
  );
}
main();
