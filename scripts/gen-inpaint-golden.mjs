// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 09 (FR-T5-004 · حسم مركزي 09-17) · gen-inpaint-golden.mjs
// مولّد العطلة الذهبية لمحوّل قناع الترميم (inpaintMaskConverter.ts) — بصمات
// sha256 فوق بايتات RGBA الخام للمخرج المفكوك (ليس حاوية PNG — قانون P08):
// الفقد صفري لأن PNG بلا فقد، فالبصمة تثبت الرياضيات البحتة لقناة الألفا حصراً.
//
// الآلية (مرآة gen-traditional-golden.mjs حرفياً): بناء الحالات هنا رياضيات
// حتمية فطرية فقط — mulberry32 بثوابت المستودع المجمدة الأربعة، بذرة SEED
// موثّقة أدناه، لا Date.now ولا Math.random. القيم المتوقعة (البصمات) يحسبها
// تقييم TS مضمّن يستورد المحوّل الحي + المواصفات الحية (INPAINT_MASK_SPECS)
// عبر مسارات file:// ويُشغّل بـ npx tsx -e (execFileSync). التحقق المزدوج:
// يُشغّل التقييم مرتين ويُطالب بتطابق stdout بتّياً — أي انزياح يُرمى ولا
// يُكتب ذهبي. generatedAt ختم ثابت بلا ساعة حية: إعادة التوليد مستقلة بتّياً.
//
// التغطية (24 حالة): رباعي 8×8 ×4 تحويلات (invert-alpha / luminance /
// invert-luminance / identity) · منحدر 16×1 (x*16+7) بمرورَي threshold
// وpassthrough · خط 1px 32×32 (التثبيت الذهبي لحسم 09-4 — تقرير H05 A2-1)
// · بقعة غبار 16×16 · خط ناعم ≥128/<128 · كليّ 255/0 · حلقة حدّية 20×20 ·
// غير مربع 37×13 · خمسة أقنعة LCG مزروعة × تحويلين لكل منها (invert-alpha
// + luminance). حالات resize-to-image خارج البصمات عمداً (مسار sharp للتغيير
// الحجمي) — تغطيتها باختبارات الأبعاد في cleaning-inpaint-converter.test.ts.
//
// ⚠ الانضباط المرآتي: بانيات الأقنعة والمواصفات أدناه تُنسخ حرفياً إلى
// tests/unit/cleaning-inpaint-converter.test.ts — أي انزياح بايت واحد في
// الاستهلاك أو الترتيب يكسر البصمات كلها (مرآة P08/ذهبية المحرك التقليدي).
//
// التشغيل من جذر المستودع:  node scripts/gen-inpaint-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'inpaint-golden.json');
const CONVERTER_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'ai', 'providers', 'inpaintMaskConverter.ts')).href;
const CAPABILITIES_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'ai', 'providers', 'providerCapabilities.ts')).href;
const MASK_OPS_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'editor', 'maskOps.ts')).href;

/** البذرة الموثّقة للمولّد — التغيير يستلزم إعادة توليد العطلة كاملة. */
const SEED = 20261210;
/** ثوابت mulberry32 المجمدة (حرفياً من gen-geometry/traditional-golden.mjs). */
const LCG = Object.freeze([1814248701, 2654435761, 1, 0]);
const CASE_COUNT = 24;
const STAMP = 'P09 fixed-stamp (deterministic — no live clock)';
const NOTE =
  'بصمات sha256 فوق بايتات RGBA الخام للمخرج المفكوك (ليس حاوية PNG) — قانون P08: ' +
  'حاوية PNG لا تدخل الحساب أبداً؛ الفقد صفري لأن PNG بلا فقد، فالبصمة تثبت الرياضيات البحتة ' +
  'لقناة الألفا حصراً (R=G=B=255 في مدخلات Zenith — عقد maskToPng). الحالات: رباعي 8×8 ×4 تحويلات · ' +
  'منحدر 16×1 (x*16+7) بمرورَي threshold-resmooth وpassthrough · خط 1px 32×32 (التثبيت الذهبي ' +
  'لحسم 09-4: لا تنعيم مورفولوجي — تقرير H05 A2-1) · بقعة غبار · خط ناعم ≥128/<128 · كليّ 255/0 · ' +
  'حلقة حدّية 20×20 · غير مربع 37×13 · خمسة أقنعة LCG مزروعة × تحويلين لكل منها (invert-alpha + luminance). ' +
  'حالات resize-to-image خارج البصمات عمداً (مسار sharp للتغيير الحجمي) — تغطيتها باختبارات الأبعاد في ' +
  'cleaning-inpaint-converter.test.ts. الجانب المحلي فقط من مسبار V2 (قاعدة المشروع §20/صف 33: ' +
  'لا يُستشهد كنجاح مزود حقيقي أبداً).';
/** نمط المعرفات — يُفحص في المولّد وفي الاختبار المستهلك. */
const CASE_ID_RE = /^(?:Q-0[1-4]|R-0[1-2]|L-01|D-01|S-0[1-2]|B-0[1-2]|H-01|N-01|G-0[1-5][ab])$/;
/** الترتيب الحرفي المتوقع — مرآة buildCases (حماية من انزياح الترتيب). */
const EXPECTED_ORDER = [
  'Q-01', 'Q-02', 'Q-03', 'Q-04',
  'R-01', 'R-02',
  'L-01', 'D-01',
  'S-01', 'S-02',
  'B-01', 'B-02',
  'H-01', 'N-01',
  'G-01a', 'G-01b', 'G-02a', 'G-02b', 'G-03a', 'G-03b', 'G-04a', 'G-04b', 'G-05a', 'G-05b',
];

// ── تقييم TS مضمّن: يستورد المحوّل والمواصفات والعقد الحيين ويطبع البصمات ──
//    (لا مخازن حالات هنا — الحالات تُبنى داخل التقييم بنفس بذرة/ثوابت هذا الملف) ──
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

  // ---- بناء PNG القناع بصيغة ZENITH (R=G=B=255، A=بايت القناع) — نفس مسار maskToPng ----
  async function buildZenithPng(width, height, maskFn) {
    const rgba = Buffer.alloc(width * height * 4, 0);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        rgba[i * 4] = 255;
        rgba[i * 4 + 1] = 255;
        rgba[i * 4 + 2] = 255;
        rgba[i * 4 + 3] = maskFn(x, y);
      }
    }
    const sharp = (await import('sharp')).default;
    return new Uint8Array(await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer());
  }

  // ---- المواصفات: الخمس الحقيقية من السجل الحي + اصطناعيتان للتحويلات المرفوضة هذا الطور ----
  const SPECS = {
    'openai-images-edits': REAL_SPECS['openai-images-edits'],
    'stability-edit-inpaint': REAL_SPECS['stability-edit-inpaint'],
    'replicate-allenhooo-lama': REAL_SPECS['replicate-allenhooo-lama'],
    'replicate-flux-fill-dev': REAL_SPECS['replicate-flux-fill-dev'],
    'clipdrop-cleanup': REAL_SPECS['clipdrop-cleanup'],
    'synth:invert-luminance': { from: 'alpha255-repaint', to: 'black-edits', conversion: 'invert-luminance', declaration: { semantics: 'black-edits', provenance: 'documented', versionPin: null, evidenceRef: 'synthetic golden spec — SD-inpainting @ e5a34f91 family' }, antiAlias: 'threshold-resmooth', dimsMismatch: 'reject', maxMaskBytes: 10485760 },
    'synth:identity': { from: 'alpha255-repaint', to: 'alpha255-repaint', conversion: 'identity', declaration: { semantics: 'alpha255-repaint', provenance: 'documented', versionPin: null, evidenceRef: 'synthetic golden spec — mock identity family' }, antiAlias: 'threshold-resmooth', dimsMismatch: 'reject', maxMaskBytes: 10485760 },
  };

  // ---- بطارية الحالات (24) — استهلاك LCG بالترتيب الحرفي (مرآة حرفية لملف الاختبار) ----
  function buildCases() {
    const rand = mulberry32(SEED);
    const cases = [];
    const quad = function (x, w) { return x < (w >> 1) ? 255 : 0; };

    cases.push({ caseId: 'Q-01', spec: 'openai-images-edits', width: 8, height: 8, mask: function (x) { return quad(x, 8); }, op: 'quad 8x8 · invert-alpha · threshold-resmooth (openai)' });
    cases.push({ caseId: 'Q-02', spec: 'replicate-allenhooo-lama', width: 8, height: 8, mask: function (x) { return quad(x, 8); }, op: 'quad 8x8 · alpha-to-luminance · threshold-resmooth (lama)' });
    cases.push({ caseId: 'Q-03', spec: 'synth:invert-luminance', width: 8, height: 8, mask: function (x) { return quad(x, 8); }, op: 'quad 8x8 · invert-luminance · threshold-resmooth (synth)' });
    cases.push({ caseId: 'Q-04', spec: 'synth:identity', width: 8, height: 8, mask: function (x) { return quad(x, 8); }, op: 'quad 8x8 · identity · threshold-resmooth (synth)' });

    cases.push({ caseId: 'R-01', spec: 'replicate-allenhooo-lama', width: 16, height: 1, mask: function (x) { return (x * 16 + 7) % 256; }, op: 'ramp 16x1 (x*16+7) · luminance · threshold-resmooth' });
    cases.push({ caseId: 'R-02', spec: 'stability-edit-inpaint', width: 16, height: 1, mask: function (x) { return (x * 16 + 7) % 256; }, op: 'ramp 16x1 (x*16+7) · luminance · passthrough' });

    cases.push({ caseId: 'L-01', spec: 'replicate-allenhooo-lama', width: 32, height: 32, mask: function (x, y) { return y === 16 ? 255 : 0; }, op: '1px-line 32x32 y=16 · luminance · threshold-resmooth — حسم 09-4 (H05 A2-1) golden pin' });
    cases.push({ caseId: 'D-01', spec: 'replicate-allenhooo-lama', width: 16, height: 16, mask: function (x, y) { return (x === 5 && y === 7) ? 255 : 0; }, op: 'dust-speck 16x16 @(5,7) · luminance · threshold-resmooth' });

    cases.push({ caseId: 'S-01', spec: 'replicate-allenhooo-lama', width: 24, height: 3, mask: function (x, y) { return y === 1 ? 200 : 0; }, op: 'soft-line 24x3 y=1 a=200 (>=128) · survives as 255' });
    cases.push({ caseId: 'S-02', spec: 'replicate-allenhooo-lama', width: 24, height: 3, mask: function (x, y) { return y === 1 ? 100 : 0; }, op: 'soft-line 24x3 y=1 a=100 (<128) · erased to 0' });

    cases.push({ caseId: 'B-01', spec: 'openai-images-edits', width: 10, height: 10, mask: function () { return 255; }, op: 'all-255 10x10 · invert-alpha' });
    cases.push({ caseId: 'B-02', spec: 'replicate-allenhooo-lama', width: 10, height: 10, mask: function () { return 0; }, op: 'all-0 10x10 · luminance' });

    cases.push({ caseId: 'H-01', spec: 'replicate-allenhooo-lama', width: 20, height: 20, mask: function (x, y) { return (x === 0 || y === 0 || x === 19 || y === 19) ? 255 : 0; }, op: 'hollow border-ring 20x20 · luminance · threshold-resmooth' });
    cases.push({ caseId: 'N-01', spec: 'replicate-allenhooo-lama', width: 37, height: 13, mask: function (x) { return quad(x, 37); }, op: 'non-square 37x13 quad · luminance · threshold-resmooth' });

    // ---- G-01..G-05: أقنعة LCG مزروعة — كل قناع عبر تحويلين متتاليين في الترتيب ----
    const g1w = 40, g1h = 30;
    const g1 = new Uint8Array(g1w * g1h);
    for (let i = 0; i < g1.length; i++) g1[i] = rand() < 0.5 ? 0 : 255;
    cases.push({ caseId: 'G-01a', spec: 'openai-images-edits', width: g1w, height: g1h, mask: function (x, y) { return g1[y * g1w + x]; }, op: 'lcg-binary 40x30 · invert-alpha' });
    cases.push({ caseId: 'G-01b', spec: 'replicate-allenhooo-lama', width: g1w, height: g1h, mask: function (x, y) { return g1[y * g1w + x]; }, op: 'lcg-binary 40x30 · luminance' });

    const g2w = 24, g2h = 24;
    const g2 = new Uint8Array(g2w * g2h);
    for (let i = 0; i < g2.length; i++) g2[i] = Math.floor(rand() * 256);
    cases.push({ caseId: 'G-02a', spec: 'openai-images-edits', width: g2w, height: g2h, mask: function (x, y) { return g2[y * g2w + x]; }, op: 'lcg-graded 24x24 · invert-alpha' });
    cases.push({ caseId: 'G-02b', spec: 'replicate-allenhooo-lama', width: g2w, height: g2h, mask: function (x, y) { return g2[y * g2w + x]; }, op: 'lcg-graded 24x24 · luminance' });

    const g3w = 50, g3h = 50;
    const g3 = new Uint8Array(g3w * g3h);
    for (let i = 0; i < g3.length; i++) g3[i] = rand() < 0.02 ? 255 : 0;
    cases.push({ caseId: 'G-03a', spec: 'openai-images-edits', width: g3w, height: g3h, mask: function (x, y) { return g3[y * g3w + x]; }, op: 'lcg-sparse-specks 50x50 (2%) · invert-alpha' });
    cases.push({ caseId: 'G-03b', spec: 'replicate-allenhooo-lama', width: g3w, height: g3h, mask: function (x, y) { return g3[y * g3w + x]; }, op: 'lcg-sparse-specks 50x50 (2%) · luminance' });

    const g4w = 17, g4h = 29;
    const phase = Math.floor(rand() * 6);
    cases.push({ caseId: 'G-04a', spec: 'openai-images-edits', width: g4w, height: g4h, mask: function (x, y) { return ((x + y + phase) % 5 < 2) ? 255 : 0; }, op: 'lcg-striped 17x29 (phase=' + phase + ') · invert-alpha' });
    cases.push({ caseId: 'G-04b', spec: 'replicate-allenhooo-lama', width: g4w, height: g4h, mask: function (x, y) { return ((x + y + phase) % 5 < 2) ? 255 : 0; }, op: 'lcg-striped 17x29 (phase=' + phase + ') · luminance' });

    const g5w = 64, g5h = 64;
    const g5 = new Uint8Array(g5w * g5h);
    for (let i = 0; i < g5.length; i++) g5[i] = (i % g5w) < 32 ? Math.floor(rand() * 256) : (rand() < 0.5 ? 0 : 255);
    cases.push({ caseId: 'G-05a', spec: 'openai-images-edits', width: g5w, height: g5h, mask: function (x, y) { return g5[y * g5w + x]; }, op: 'lcg-graded+binary-mix 64x64 (left graded / right binary) · invert-alpha' });
    cases.push({ caseId: 'G-05b', spec: 'replicate-allenhooo-lama', width: g5w, height: g5h, mask: function (x, y) { return g5[y * g5w + x]; }, op: 'lcg-graded+binary-mix 64x64 (left graded / right binary) · luminance' });

    return cases;
  }

  // ---- تشغيل الحالة عبر المحوّل الحي حرفياً ثم البصمة فوق RGBA الخام المفكوك ----
  async function runCase(c) {
    const zenithPng = await buildZenithPng(c.width, c.height, c.mask);
    const out = await CONVERTER.convertMaskToProvider(zenithPng, SPECS[c.spec], { width: c.width, height: c.height });
    const decoded = await pngToRgba(out);
    if (decoded.width !== c.width || decoded.height !== c.height) {
      throw new Error('GOLDEN_DIMS_DRIFT:' + c.caseId + ' ' + decoded.width + 'x' + decoded.height);
    }
    return {
      caseId: c.caseId,
      op: c.op,
      spec: c.spec,
      width: c.width,
      height: c.height,
      sha256: createHash('sha256').update(decoded.rgba).digest('hex'),
    };
  }

  const cases = buildCases();
  if (cases.length !== ${CASE_COUNT}) throw new Error('CASE_COUNT_DRIFT:' + cases.length);
  const out = [];
  for (const c of cases) out.push(await runCase(c));
  const sharp = (await import('sharp')).default;
  console.log(JSON.stringify({
    converterVersion: CONVERTER.MASK_CONVERTER_VERSION,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    cases: out,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  "import { createHash } from 'node:crypto';\n" +
  'import * as CONVERTER from ' +
  JSON.stringify(CONVERTER_URL) +
  ';\n' +
  'import { INPAINT_MASK_SPECS as REAL_SPECS } from ' +
  JSON.stringify(CAPABILITIES_URL) +
  ';\n' +
  'import { pngToRgba } from ' +
  JSON.stringify(MASK_OPS_URL) +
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
    throw new Error('gen-inpaint-golden: التمريرتان غير متطابقتين بتّياً — لا يُكتب ذهبي');
  }
  const ev = JSON.parse(pass1);
  if (!Array.isArray(ev.cases) || ev.cases.length !== CASE_COUNT) {
    throw new Error('gen-inpaint-golden: عدد الحالات ' + String(ev.cases && ev.cases.length) + ' ≠ ' + CASE_COUNT);
  }
  const ids = ev.cases.map((c) => c.caseId);
  if (new Set(ids).size !== CASE_COUNT) {
    throw new Error('gen-inpaint-golden: تكرار في معرفات الحالات');
  }
  for (const id of ids) {
    if (!CASE_ID_RE.test(id)) {
      throw new Error('gen-inpaint-golden: معرف خارج النمط المجمد: ' + id);
    }
  }
  for (let i = 0; i < CASE_COUNT; i++) {
    if (ids[i] !== EXPECTED_ORDER[i]) {
      throw new Error('gen-inpaint-golden: ترتيب الحالات انحرف عند ' + i + ' (' + ids[i] + ' بدل ' + EXPECTED_ORDER[i] + ')');
    }
  }
  if (ev.converterVersion !== 'mask-conv:v1') {
    throw new Error('gen-inpaint-golden: ختم المحوّل انحرف: ' + String(ev.converterVersion));
  }
  const fixture = {
    version: 1,
    generatedAt: STAMP,
    sharpVersion: ev.sharpVersion,
    vipsVersion: ev.vipsVersion,
    converterVersion: ev.converterVersion,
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
    '✓ كُتب ' + FIXTURE + ' — ' + CASE_COUNT + ' حالة (بصمات RGBA خام) · seed=' + SEED,
  );
  console.log(
    '✓ الإصدارات من المحوّل الحي: converter=' + ev.converterVersion + ' · sharp=' + ev.sharpVersion + ' · vips=' + ev.vipsVersion,
  );
}
main();
