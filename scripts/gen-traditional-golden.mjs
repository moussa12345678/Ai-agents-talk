// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 08 (FR-T5-008 / NFR-T5-002) · gen-traditional-golden.mjs
// مولّد العطلة الذهبية للمحرك التقليدي — بصمات sha256 فوق بايتات RGBA الخام
// للمخرجات (قبل أي ترميز PNG — أمان عابر للمنصات) لعمليات الرياضات الخام حصراً.
//
// الآلية (مرآة gen-geometry-golden.mjs حرفياً): بناء الحالات هنا رياضيات
// حتمية فطرية فقط — mulberry32 بثوابت المستودع المجمدة الأربعة، بذرة SEED
// موثّقة أدناه، لا Date.now ولا Math.random. القيم المتوقعة (البصمات) يحسبها
// تقييم TS مضمّن يستورد المحرك الحي src/main/services/cleaning/traditionalEngine.ts
// عبر مسار file:// ويُشغّل بـ npx tsx -e (execFileSync). التحقق المزدوج:
// يُشغّل التقييم مرتين ويُطالب بتطابق stdout بتّياً — أي انزياح يُرمى ولا
// يُكتب ذهبي. generatedAt ختم ثابت بلا ساعة حية: إعادة التوليد مستقلة بتّياً.
//
// التغطية (28 حالة): solid/sampled/gradient fill ×3/×2/×3 · alpha-composite ×3
// (معتم/نصف-شفافية/طيف ألفا كامل) · clone-stamp ×2 (متداخل/منفصل) ·
// masked-blend ×3 (ثنائي/متدرّج/مريَّش) · region-crop ×2 · patch ×2 (ترتيب
// التطبيق) · edge-blend ×2 · بوابة flat-fill ×6 (صور وقرارات: uniform/tight/
// noisy). عمليات مسار sharp (تصحيح اللون modulate/tint، ترميز/فك PNG) مستثناة
// من البصمات عمداً — استقرار بتّي عابر المنصات غير مُدَّعى لها (مرجع §5:
// docs/stage-05/references/reference-analysis.md)؛ تغطيتها بالتشغيلة المزدوجة
// وتأكيدات المدى في cleaning-traditional-golden.test.ts.
//
// التشغيل من جذر المستودع:  node scripts/gen-traditional-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'traditional-golden.json');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'traditionalEngine.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'traditional.ts')).href;

/** البذرة الموثّقة للمولّد — التغيير يستلزم إعادة توليد العطلة كاملة. */
const SEED = 20261208;
/** ثوابت mulberry32 المجمدة (حرفياً من gen-geometry-golden.mjs). */
const LCG = Object.freeze([1814248701, 2654435761, 1, 0]);
const CASE_COUNT = 28;
const STAMP = 'P08 fixed-stamp (deterministic — no live clock)';
const NOTE =
  'Golden sha256 over RAW OUTPUT RGBA BYTES (pre-encode, cross-platform safe) for the raw-math ops ONLY: ' +
  'solid/sampled/gradient fill, alpha-composite, clone-stamp, masked-blend (+feather), region-crop, patch list, ' +
  'edge-blend, and flat-fill gate results (image hashes + canonical decision digests). ' +
  'sharp-routed ops (color-correction modulate/tint, PNG encode/decode) are EXCLUDED from golden hashes: ' +
  'cross-platform byte-stability is NOT claimed per reference §5 ' +
  '(docs/stage-05/references/reference-analysis.md); they are covered by double-run + range assertions ' +
  'in tests/integration/cleaning-traditional-golden.test.ts.';

// ── تقييم TS مضمّن: يستورد المحرك والعقد الحيين ويطبع البصمات (لا مخازن حالات
//    هنا — الحالات تُبنى داخل التقييم بنفس بذرة/ثوابت هذا الملف) ──
const EVAL_BODY = `
(async () => {
  const SEED = ${SEED};
  const LCG = [1814248701, 2654435761, 1, 0];

  // ---- mulberry32 بثوابت المستودع الأربعة — حتمي بتّياً ----
  function mulberry32(seed) {
    let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
    return function next() {
      a = (a + LCG[0]) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- بانيات تركيبية حتمية (كل الأرقام مثبتة أو من LCG) ----
  function lcgBytes(rand, n, lo, hi) {
    const span = hi - lo + 1;
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = lo + Math.floor(rand() * span);
    return out;
  }
  function lcgImageOpaque(rand, w, h, lo, hi) {
    const rgba = lcgBytes(rand, w * h * 4, lo, hi);
    for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = 255;
    return { width: w, height: h, rgba };
  }
  function lcgImageAlpha(rand, w, h) {
    return { width: w, height: h, rgba: lcgBytes(rand, w * h * 4, 0, 255) };
  }
  function constantImage(w, h, r, g, b) {
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = 255;
    }
    return { width: w, height: h, rgba };
  }
  function blockMask(w, h, bx, by, bw, bh) {
    const data = new Uint8Array(w * h);
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) data[y * w + x] = 255;
    return { width: w, height: h, data };
  }
  function gradedMask(w, h, bx, by, bw, bh) {
    const data = new Uint8Array(w * h);
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) data[y * w + x] = (3 * (x - bx) + 5 * (y - by)) % 256;
    return { width: w, height: h, data };
  }
  function hollowMask(w, h, bx, by, bw, bh, ix, iy, iw, ih) {
    const m = blockMask(w, h, bx, by, bw, bh);
    for (let y = iy; y < iy + ih; y++) for (let x = ix; x < ix + iw; x++) m.data[y * w + x] = 0;
    return m;
  }
  function holeRippleImage(w, h, baseR, baseG, baseB, hx, hy, hw, hh, rLow, rHigh) {
    const img = constantImage(w, h, baseR, baseG, baseB);
    for (let y = hy; y < hy + hh; y++) for (let x = hx; x < hx + hw; x++) {
      img.rgba[(y * w + x) * 4] = ((x + y) % 2 === 0) ? rLow : rHigh;
    }
    return img;
  }
  function holeNoiseImage(rand, w, h, baseR, baseG, baseB, hx, hy, hw, hh) {
    const img = constantImage(w, h, baseR, baseG, baseB);
    for (let y = hy; y < hy + hh; y++) for (let x = hx; x < hx + hw; x++) {
      const i = (y * w + x) * 4;
      img.rgba[i] = Math.floor(rand() * 256);
      img.rgba[i + 1] = Math.floor(rand() * 256);
      img.rgba[i + 2] = Math.floor(rand() * 256);
    }
    return img;
  }

  // ---- بطارية الحالات (T-01..T-28) — استهلاك LCG بالترتيب الحرفي ----
  function buildCases() {
    const rand = mulberry32(SEED);
    const cases = [];

    cases.push({ caseId: 'T-01', kind: 'solid-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 13, 29, 5, 5), color: { r: 200, g: 100, b: 50 }, summary: 'solid-fill color=(200,100,50) mask=block(13,29,5,5) image=64x64' });
    cases.push({ caseId: 'T-02', kind: 'solid-fill', image: lcgImageOpaque(rand, 48, 48, 4, 250), mask: gradedMask(48, 48, 7, 11, 12, 16), color: { r: 190, g: 90, b: 60 }, summary: 'solid-fill color=(190,90,60) mask=graded(7,11,12,16) image=48x48' });
    const twin = blockMask(64, 64, 3, 4, 10, 10);
    for (let y = 50; y < 56; y++) for (let x = 40; x < 52; x++) twin.data[y * 64 + x] = 255;
    cases.push({ caseId: 'T-03', kind: 'solid-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: twin, color: { r: 20, g: 200, b: 240 }, summary: 'solid-fill color=(20,200,240) mask=blocks(3,4,10,10)+(40,50,12,6) image=64x64' });

    cases.push({ caseId: 'T-04', kind: 'sampled-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 20, 20, 8, 8), source: { sample: { x: 60, y: 3 } }, summary: 'sampled-fill sample=(60,3) mask=block(20,20,8,8) image=64x64' });
    cases.push({ caseId: 'T-05', kind: 'sampled-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 9, 40, 14, 9), source: { color: { r: 17, g: 234, b: 90 } }, summary: 'sampled-fill color=(17,234,90) mask=block(9,40,14,9) image=64x64' });

    cases.push({ caseId: 'T-06', kind: 'gradient-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 2, 2, 60, 60), grad: { from: { r: 0, g: 0, b: 0 }, to: { r: 255, g: 255, b: 255 }, a: { x: 4, y: 4 }, b: { x: 59, y: 4 } }, summary: 'gradient-fill from=(0,0,0) to=(255,255,255) a=(4,4) b=(59,4) mask=block(2,2,60,60)' });
    cases.push({ caseId: 'T-07', kind: 'gradient-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: blockMask(64, 64, 10, 10, 44, 44), grad: { from: { r: 255, g: 0, b: 128 }, to: { r: 0, g: 255, b: 32 }, a: { x: 0, y: 63 }, b: { x: 63, y: 0 } }, summary: 'gradient-fill from=(255,0,128) to=(0,255,32) a=(0,63) b=(63,0) mask=block(10,10,44,44)' });
    cases.push({ caseId: 'T-08', kind: 'gradient-fill', image: lcgImageOpaque(rand, 64, 64, 4, 250), mask: gradedMask(64, 64, 5, 5, 54, 54), grad: { from: { r: 10, g: 200, b: 30 }, to: { r: 240, g: 20, b: 200 }, a: { x: 30, y: 30 }, b: { x: 34, y: 30 } }, summary: 'gradient-fill clamp from=(10,200,30) to=(240,20,200) a=(30,30) b=(34,30) mask=graded(5,5,54,54)' });

    const base09 = lcgImageOpaque(rand, 64, 64, 4, 250);
    const patch09 = lcgImageOpaque(rand, 12, 16, 4, 250);
    cases.push({ caseId: 'T-09', kind: 'composite', base: base09, patch: patch09, opts: { left: 20, top: 30, opacity: 1 }, summary: 'alpha-composite patch=12x16@(20,30) opacity=1 opaque-src opaque-base' });
    cases.push({ caseId: 'T-10', kind: 'composite', base: base09, patch: patch09, opts: { left: 20, top: 30, opacity: 0.5 }, summary: 'alpha-composite patch=12x16@(20,30) opacity=0.5 opaque-src opaque-base' });
    const base11 = lcgImageAlpha(rand, 32, 24);
    const patch11 = lcgImageAlpha(rand, 24, 12);
    cases.push({ caseId: 'T-11', kind: 'composite', base: base11, patch: patch11, opts: { left: 4, top: 6, opacity: 0.75 }, summary: 'alpha-composite patch=24x12@(4,6) opacity=0.75 full-alpha-spectrum' });

    cases.push({ caseId: 'T-12', kind: 'clone', image: lcgImageOpaque(rand, 64, 64, 4, 250), params: { srcBox: { x: 10, y: 10, w: 20, h: 20 }, dstX: 18, dstY: 18 }, summary: 'clone-stamp srcBox=(10,10,20,20) dst=(18,18) overlapping' });
    cases.push({ caseId: 'T-13', kind: 'clone', image: lcgImageOpaque(rand, 64, 64, 4, 250), params: { srcBox: { x: 2, y: 50, w: 10, h: 10 }, dstX: 40, dstY: 4 }, summary: 'clone-stamp srcBox=(2,50,10,10) dst=(40,4) disjoint' });

    const base14 = lcgImageOpaque(rand, 64, 64, 4, 250);
    const patch14 = lcgImageOpaque(rand, 64, 64, 4, 250);
    cases.push({ caseId: 'T-14', kind: 'masked-blend', base: base14, patch: patch14, mask: blockMask(64, 64, 15, 15, 20, 20), featherRadius: undefined, summary: 'masked-blend mask=block(15,15,20,20) full-surface-patch' });
    const base15 = lcgImageOpaque(rand, 64, 64, 4, 250);
    const patch15 = lcgImageOpaque(rand, 64, 64, 4, 250);
    cases.push({ caseId: 'T-15', kind: 'masked-blend', base: base15, patch: patch15, mask: gradedMask(64, 64, 9, 6, 30, 40), featherRadius: undefined, summary: 'masked-blend mask=graded(9,6,30,40) full-surface-patch' });
    const base16 = lcgImageOpaque(rand, 64, 64, 4, 250);
    const patch16 = lcgImageOpaque(rand, 64, 64, 4, 250);
    cases.push({ caseId: 'T-16', kind: 'masked-blend', base: base16, patch: patch16, mask: blockMask(64, 64, 12, 12, 24, 24), featherRadius: 3, summary: 'masked-blend featherRadius=3 mask=block(12,12,24,24)' });

    cases.push({ caseId: 'T-17', kind: 'crop', image: lcgImageOpaque(rand, 64, 64, 4, 250), box: { x: 3, y: 5, w: 40, h: 50 }, summary: 'region-crop box=(3,5,40,50) image=64x64' });
    cases.push({ caseId: 'T-18', kind: 'crop', image: lcgImageOpaque(rand, 64, 64, 4, 250), box: { x: 31, y: 31, w: 2, h: 2 }, summary: 'region-crop box=(31,31,2,2) image=64x64' });

    const pA = lcgImageOpaque(rand, 20, 20, 4, 250);
    const pB = lcgImageOpaque(rand, 20, 20, 4, 250);
    cases.push({ caseId: 'T-19', kind: 'patches', image: lcgImageOpaque(rand, 64, 64, 4, 250), entries: [{ patch: pA, left: 5, top: 5 }, { patch: pB, left: 15, top: 15 }], summary: 'patch 2x20x20 @(5,5),(15,15) overlap-later-wins' });
    const p1 = lcgImageOpaque(rand, 10, 8, 4, 250);
    const p2 = lcgImageOpaque(rand, 12, 6, 4, 250);
    const p3 = lcgImageOpaque(rand, 6, 6, 4, 250);
    cases.push({ caseId: 'T-20', kind: 'patches', image: lcgImageOpaque(rand, 64, 64, 4, 250), entries: [{ patch: p1, left: 2, top: 3 }, { patch: p2, left: 40, top: 50 }, { patch: p3, left: 50, top: 10 }], summary: 'patch 3 patches (10x8,12x6,6x6) disjoint' });

    cases.push({ caseId: 'T-21', kind: 'edge-blend', base: lcgImageOpaque(rand, 64, 64, 4, 250), patch: lcgImageOpaque(rand, 64, 64, 4, 250), featherRadius: 4, summary: 'edge-blend full-surface-patch featherRadius=4' });
    cases.push({ caseId: 'T-22', kind: 'edge-blend', base: lcgImageOpaque(rand, 64, 64, 4, 250), patch: lcgImageOpaque(rand, 64, 64, 4, 250), featherRadius: 0, summary: 'edge-blend full-surface-patch featherRadius=0' });

    const hollowU = hollowMask(64, 64, 10, 10, 20, 20, 13, 13, 14, 14);
    const flatUniform = constantImage(64, 64, 210, 205, 200);
    cases.push({ caseId: 'T-23', kind: 'flat-image', image: flatUniform, mask: hollowU, summary: 'fillFlatIfFlat uniform-flat const(210,205,200) hollow=(10,10,20,20)-(13,13,14,14) filled-image' });
    cases.push({ caseId: 'T-24', kind: 'flat-decision', image: flatUniform, mask: hollowU, summary: 'decideFlatFill uniform-flat decision-digest branch=uniform threshold=10' });
    const tightImg = holeRippleImage(64, 64, 200, 200, 200, 13, 13, 14, 14, 204, 210);
    cases.push({ caseId: 'T-25', kind: 'flat-decision', image: tightImg, mask: hollowU, summary: 'decideFlatFill channel-divergence decision-digest branch=tight threshold=7' });
    const noisyImg = holeNoiseImage(rand, 64, 64, 160, 170, 180, 13, 13, 14, 14);
    cases.push({ caseId: 'T-26', kind: 'flat-image', image: noisyImg, mask: hollowU, summary: 'fillFlatIfFlat noisy-hole filled=false clone-image' });
    cases.push({ caseId: 'T-27', kind: 'flat-decision', image: noisyImg, mask: hollowU, summary: 'decideFlatFill noisy-hole decision-digest not-flat' });
    cases.push({ caseId: 'T-28', kind: 'flat-image', image: tightImg, mask: hollowU, summary: 'fillFlatIfFlat tight-branch filled-image median-fill' });

    return cases;
  }

  // ---- قرار البوابة بصيغة قياسية (مفاتيح بترتيب ثابت، أعداد مقربة إلى 9) ----
  function round9(v) { return Math.round(v * 1e9) / 1e9; }
  function canonicalDecision(d) {
    return JSON.stringify({
      isFlat: d.isFlat,
      fillColor: d.fillColor,
      std: round9(d.std),
      stdOfChannels: round9(d.stdOfChannels),
      adaptiveThreshold: d.adaptiveThreshold,
      branch: d.branch,
      stdR: d.stdR === undefined ? null : round9(d.stdR),
      stdG: d.stdG === undefined ? null : round9(d.stdG),
      stdB: d.stdB === undefined ? null : round9(d.stdB),
    });
  }

  // ---- تشغيل الحالة عبر أفعال المحرك الحي حرفياً ----
  function runCase(c) {
    switch (c.kind) {
      case 'solid-fill': return ENGINE.applySolidFill(c.image, c.mask, c.color);
      case 'sampled-fill': return ENGINE.applySampledFill(c.image, c.mask, c.source);
      case 'gradient-fill': return ENGINE.applyGradientFill(c.image, c.mask, c.grad);
      case 'composite': return ENGINE.compositeRgba(c.base, c.patch, c.opts);
      case 'clone': return ENGINE.cloneStamp(c.image, c.params);
      case 'masked-blend': return ENGINE.maskedBlend(c.base, c.patch, c.mask, c.featherRadius);
      case 'crop': return ENGINE.cropRegion(c.image, c.box);
      case 'patches': return ENGINE.applyPatches(c.image, c.entries);
      case 'edge-blend': return ENGINE.blendEdges(c.base, c.patch, c.featherRadius);
      case 'flat-image': return ENGINE.fillFlatIfFlat(c.image, c.mask).image;
      case 'flat-decision': return canonicalDecision(ENGINE.decideFlatFill(c.image, c.mask));
      default: throw new Error('UNKNOWN_CASE_KIND:' + c.kind);
    }
  }

  // ---- البصمة: sha256 فوق بايتات RGBA الخام للمخرج (أو سلسلة القرار القياسية) ----
  function digestOf(result) {
    if (typeof result === 'string') return createHash('sha256').update(Buffer.from(result, 'utf8')).digest('hex');
    return createHash('sha256').update(result.rgba).digest('hex');
  }

  const cases = buildCases();
  if (cases.length !== ${CASE_COUNT}) throw new Error('CASE_COUNT_DRIFT:' + cases.length);
  const out = [];
  for (const c of cases) out.push({ caseId: c.caseId, op: c.summary, sha256: digestOf(runCase(c)) });
  const sharp = (await import('sharp')).default;
  console.log(JSON.stringify({
    engineVersion: TRADITIONAL_ENGINE_VERSION,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    cases: out,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  "import { createHash } from 'node:crypto';\n" +
  'import * as ENGINE from ' +
  JSON.stringify(ENGINE_URL) +
  ';\n' +
  'import { TRADITIONAL_ENGINE_VERSION } from ' +
  JSON.stringify(CONTRACT_URL) +
  ';\n' +
  EVAL_BODY;

function runEvalPass() {
  return execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
}

function main() {
  const pass1 = runEvalPass();
  const pass2 = runEvalPass();
  if (pass1 !== pass2) {
    throw new Error('gen-traditional-golden: التمريرتان غير متطابقتين بتّياً — لا يُكتب ذهبي');
  }
  const ev = JSON.parse(pass1);
  if (!Array.isArray(ev.cases) || ev.cases.length !== CASE_COUNT) {
    throw new Error('gen-traditional-golden: عدد الحالات ' + String(ev.cases && ev.cases.length) + ' ≠ ' + CASE_COUNT);
  }
  const ids = ev.cases.map((c) => c.caseId);
  for (let i = 0; i < CASE_COUNT; i++) {
    if (ids[i] !== 'T-' + String(i + 1).padStart(2, '0')) {
      throw new Error('gen-traditional-golden: ترتيب الحالات انحرف عند ' + i + ' (' + ids[i] + ')');
    }
  }
  const fixture = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: ev.sharpVersion,
    vipsVersion: ev.vipsVersion,
    engineVersion: ev.engineVersion,
    seed: SEED,
    lcg: [...LCG],
    caseCount: CASE_COUNT,
    note: NOTE,
    cases: ev.cases,
  };
  mkdirSync(dirname(FIXTURE), { recursive: true });
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
  console.log(
    '✓ تمريرتا tsx-eval بتّياً متطابقتان (' + Buffer.byteLength(pass1) + ' بايت لكل تمريرة)',
  );
  console.log(
    '✓ كُتب ' + FIXTURE + ' — ' + CASE_COUNT + ' حالة (بصمات بايتات خام) · seed=' + SEED,
  );
  console.log(
    '✓ الإصدارات من المحرك الحي: engine=' + ev.engineVersion + ' · sharp=' + ev.sharpVersion + ' · vips=' + ev.vipsVersion,
  );
}
main();
