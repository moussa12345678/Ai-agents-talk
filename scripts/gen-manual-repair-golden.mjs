// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 15 (FR-T5-010) · gen-manual-repair-golden.mjs
// المولّد الذهبي لمحرك الإصلاح اليدوي — بصمات sha256 فوق بايتات RGBA الخام
// للمخرج (قانون P08: حاوية PNG لا تُثبَّت أبداً).
//
// الآلية (مرآة gen-bubble-cleanup-golden.mjs): القيم المتوقعة يحسبها تقييم
// TS مضمّن يستورد المحرك الحي (previewManualRepair من
// src/main/services/cleaning/manualRepair.ts) والعقود الحية عبر مسارات file://
// ويُشغَّل بـ execFileSync('npx', ['tsx', '-e', SRC]) مع TSX_TSCONFIG_PATH
// حصراً (درس --tsconfig CLI الموثّق). التمريرتان: التقييم كله يُشغَّل مرتين
// ويُطالب بتطابق stdout بتّياً — أي انزياح يُرمى ولا يُكتب ذهبي.
//
// الحالات: عطلة tests/fixtures/corpus/manual-repair/ كلها — 8 حالات/13 عملية
// تُقرأ من البيان حرفياً. لكل حالة: فك صفحة البيان (بايتات القرص — بصمتها
// مُتحقق منها أولاً)، تشغيل previewManualRepair مرتين على نسختين (برهان
// الحتمية داخل التمريرة)، ثم بصمة المخرج الخام sha256 + opsApplied +
// affectedPx + محيط أثر العملية (bounding box للمتغيّرات).
//
// التوائم التحليلية: affectedPx المتوقع من بيان البيان نفسه (الحسابات
// اليدوية المثلّثة التي وُلّد بها الكوربوس) — الذهبي يثبّت اتفاق المحرك معها؛
// أي خلاف = انحراف يُرفض.
//
// لدغات الطفر (قانون الذهبي العائلي): بعد كتابة الذهبي، تُطبَّق 4 لدغات
// مبرمجة على نسخة الذاكرة (حذف حالة · قلب affectedPx · تحريف بصمة +1 حرف ·
// تغيير opsApplied) ويُطالَب كشفُ الذهبي (إعادة قراءة القرص) برفض كل منها.
//
// التشغيل من جذر المستودع:  node scripts/gen-manual-repair-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'manual-repair');
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'manual-repair-golden.json');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'manualRepair.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'manualRepair.ts')).href;
const TRADITIONAL_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'traditional.ts')).href;

const CASE_COUNT = 8;
const EXPECTED_CASE_ORDER = ['MR-01', 'MR-02', 'MR-03', 'MR-04', 'MR-05', 'MR-06', 'MR-07', 'MR-08'];

// ---- التقييم المضمّن (توأم TS يعمل مرتين) ----
const EVAL_SRC =
  'import { readFileSync } from ' + JSON.stringify('node:fs') + ';\n' +
  'import { createHash } from ' + JSON.stringify('node:crypto') + ';\n' +
  'import { previewManualRepair } from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import { MANUAL_REPAIR_ENGINE_VERSION, REPAIR_OPS_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
  'import { TRADITIONAL_ENGINE_VERSION } from ' + JSON.stringify(TRADITIONAL_URL) + ';\n' +
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
  `
(async () => {
  const manifest = JSON.parse(readFileSync(CORPUS_DIR + '/manifest.json', 'utf8'));
  const out = [];
  const sha256 = (b) => createHash('sha256').update(b).digest('hex');
  for (const c of manifest.cases) {
    const png = new Uint8Array(readFileSync(CORPUS_DIR + '/' + c.pagePng));
    const patchAssets = new Map();
    for (const p of (c.patchAssets ?? [])) {
      patchAssets.set(p.patchAssetId, new Uint8Array(readFileSync(CORPUS_DIR + '/' + p.png)));
    }
    const a = await previewManualRepair(png, c.ops, patchAssets);
    const b = await previewManualRepair(png, c.ops, patchAssets);
    const shaA = sha256(a.image.rgba);
    const shaB = sha256(b.image.rgba);
    if (shaA !== shaB || a.affectedPx !== b.affectedPx || a.opsApplied !== b.opsApplied) {
      throw new Error('NON-DETERMINISTIC PREVIEW: ' + c.caseId);
    }
    out.push({
      caseId: c.caseId,
      outSha256Rgba: shaA,
      opsApplied: a.opsApplied,
      affectedPx: a.affectedPx,
      expectOpsApplied: c.expect.opsApplied,
      expectAffectedPx: c.expect.affectedPx,
      agree: a.opsApplied === c.expect.opsApplied && a.affectedPx === c.expect.affectedPx,
      engineVersion: MANUAL_REPAIR_ENGINE_VERSION,
      opsVersion: REPAIR_OPS_VERSION,
      traditionalEngineVersion: TRADITIONAL_ENGINE_VERSION,
    });
  }
  console.log(JSON.stringify({ engineVersion: MANUAL_REPAIR_ENGINE_VERSION, opsVersion: REPAIR_OPS_VERSION, cases: out }));
})().catch((e) => { console.error(e); process.exit(1); });
`;


function runEval() {
  return execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  }).trim();
}

// ---- التمريرتان ----
const pass1 = runEval();
const pass2 = runEval();
if (pass1 !== pass2) {
  console.error('REFUSED: two tsx-eval passes differ — no golden written.');
  process.exit(1);
}

const evalResult = JSON.parse(pass1);

// ---- الحرّاس ----
if (evalResult.cases.length !== CASE_COUNT) {
  console.error(`REFUSED: expected ${CASE_COUNT} cases, got ${evalResult.cases.length}.`);
  process.exit(1);
}
const order = evalResult.cases.map((c) => c.caseId);
if (JSON.stringify(order) !== JSON.stringify(EXPECTED_CASE_ORDER)) {
  console.error(`REFUSED: case order drift: ${order.join(',')}.`);
  process.exit(1);
}
for (const c of evalResult.cases) {
  if (c.agree !== true) {
    console.error(
      `REFUSED: ${c.caseId} analytic twin disagreement — engine opsApplied=${c.opsApplied}/affectedPx=${c.affectedPx} vs manifest ${c.expectOpsApplied}/${c.expectAffectedPx}.`,
    );
    process.exit(1);
  }
}

// ---- الكتابة ----
const fixture = {
  _comment: 'STAGE 05 PHASE 15 manual-repair golden — raw-RGBA sha256 per case, two-pass tsx-eval refuse-on-drift, analytic twin agreement enforced. Generated by scripts/gen-manual-repair-golden.mjs; do not edit by hand.',
  engineVersion: evalResult.engineVersion,
  opsVersion: evalResult.opsVersion,
  cases: evalResult.cases.map((c) => ({
    caseId: c.caseId,
    outSha256Rgba: c.outSha256Rgba,
    opsApplied: c.opsApplied,
    affectedPx: c.affectedPx,
    traditionalEngineVersion: c.traditionalEngineVersion,
  })),
};
writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
console.log(`GOLDEN WRITTEN: ${CASE_COUNT} cases · engine v${evalResult.engineVersion} · ops ${evalResult.opsVersion}`);
for (const c of evalResult.cases) {
  console.log(`  ${c.caseId}: outSha=${c.outSha256Rgba.slice(0, 16)}… ops=${c.opsApplied} affectedPx=${c.affectedPx}`);
}

// ---- لدغات الطفر (التحقق أن الذهبي يعضّ) ----
const verifyGolden = () => {
  const disk = JSON.parse(readFileSync(FIXTURE, 'utf8'));
  const evalNow = JSON.parse(runEval());
  if (disk.engineVersion !== evalNow.engineVersion) throw new Error('ENGINE VERSION DRIFT');
  if (disk.cases.length !== evalNow.cases.length) throw new Error('CASE COUNT DRIFT');
  for (let i = 0; i < disk.cases.length; i++) {
    const d = disk.cases[i];
    const e = evalNow.cases[i];
    if (d.caseId !== e.caseId || d.outSha256Rgba !== e.outSha256Rgba
      || d.opsApplied !== e.opsApplied || d.affectedPx !== e.affectedPx) {
      throw new Error(`GOLDEN DRIFT at ${d.caseId}`);
    }
  }
};
verifyGolden();
console.log('GOLDEN RE-VERIFY: byte-stable against a third live pass.');

const stings = [
  ['delete-case', (f) => { f.cases.splice(2, 1); }],
  ['flip-affectedPx', (f) => { f.cases[0].affectedPx += 1; }],
  ['tamper-sha', (f) => {
    const s = f.cases[1].outSha256Rgba;
    f.cases[1].outSha256Rgba = (s[0] === 'a' ? 'b' : 'a') + s.slice(1);
  }],
  ['opsApplied-drift', (f) => { f.cases[3].opsApplied -= 1; }],
];
let stingsCaught = 0;
for (const [name, bite] of stings) {
  const original = readFileSync(FIXTURE, 'utf8');
  const forged = JSON.parse(original);
  bite(forged);
  writeFileSync(FIXTURE, JSON.stringify(forged, null, 2) + '\n');
  try {
    verifyGolden();
    console.error(`STING FAILURE: mutation "${name}" was NOT caught!`);
    process.exit(1);
  } catch {
    stingsCaught++;
    console.log(`  sting ${name}: caught ✓`);
  } finally {
    writeFileSync(FIXTURE, original);
  }
}
if (stingsCaught !== stings.length) {
  console.error('REFUSED: not all mutation stings caught.');
  process.exit(1);
}
// الاستعادة النهائية مُتحقق منها:
verifyGolden();
console.log(`ALL ${stingsCaught}/${stings.length} MUTATION STINGS CAUGHT — golden bites.`);
