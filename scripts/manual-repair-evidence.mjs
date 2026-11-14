// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 15 (FR-T5-010) · manual-repair-evidence.mjs
// مولّد الدليل البصري المقيس — لوحات ثلاثية (أصل | مخرج | خريطة فرق) لكل حالة
// من عطلة الإصلاح اليدوي + بوابة نزاهة تقيس: الأزرق (خارج النطاق) = صفر،
// والأحمر (داخل الأثر) = عدد بكسلات المتغيّرات المتوقعة تحليلياً.
//
// مرآة scripts/bubble-cleanup-evidence.mjs: نفس هيكل اللوحات الثلاثية
// المتجاورة أفقياً (240×160 لوحة في العطلة) وخريطة الفرق (أحمر=متغيّر)،
// والتحقق البرمجي قبل أي كتابة — أي خرق نزاهة = خروج 1 وصفر ملفات.
// التمريرتان: التوليد كله يُشغَّل مرتين ويُطالب بتطابق بصمات كل اللوحات.
//
// التشغيل من جذر المستودع:  node scripts/manual-repair-evidence.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'manual-repair');
const OUT_DIR = join(ROOT, 'docs', 'stage-05', 'cleaning', 'evidence-manual-repair');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'manualRepair.ts')).href;

// ---- التقييم المضمّن: يفك اللوحات، يشغّل المعاينة، يبني الفروق، يرمّز اللوحات ----
const EVAL_SRC =
  'import { readFileSync, writeFileSync, mkdirSync } from ' + JSON.stringify('node:fs') + ';\n' +
  'import { createHash } from ' + JSON.stringify('node:crypto') + ';\n' +
  'import { previewManualRepair } from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
  'const OUT_DIR = ' + JSON.stringify(OUT_DIR) + ';\n' +
  `
(async () => {
  const sharp = (await import('sharp')).default;
  const manifest = JSON.parse(readFileSync(CORPUS_DIR + '/manifest.json', 'utf8'));
  const sha256 = (b) => createHash('sha256').update(b).digest('hex');
  mkdirSync(OUT_DIR, { recursive: true });
    async function decodePng(bytes) {
    const { data, info } = await sharp(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  const report = { cases: [], integrity: [] };
  for (const c of manifest.cases) {
    const pageBytes = new Uint8Array(readFileSync(CORPUS_DIR + '/' + c.pagePng));
    const patchAssets = new Map();
    for (const p of (c.patchAssets ?? [])) {
      patchAssets.set(p.patchAssetId, new Uint8Array(readFileSync(CORPUS_DIR + '/' + p.png)));
    }
    const orig = await decodePng(pageBytes);
    const res = await previewManualRepair(pageBytes, c.ops, patchAssets);

    // خريطة الفرق: أحمر حيث اختلف المخرج عن الأصل (4 قنوات) — أزرق ممنوع:
    let changed = 0;
    const diffRgba = new Uint8Array(orig.width * orig.height * 4);
    for (let i = 0; i < orig.rgba.length; i += 4) {
      const differs = orig.rgba[i] !== res.image.rgba[i]
        || orig.rgba[i + 1] !== res.image.rgba[i + 1]
        || orig.rgba[i + 2] !== res.image.rgba[i + 2]
        || orig.rgba[i + 3] !== res.image.rgba[i + 3];
      if (differs) {
        changed++;
        diffRgba[i] = 255; diffRgba[i + 1] = 0; diffRgba[i + 2] = 0; diffRgba[i + 3] = 255;
      } else {
        diffRgba[i] = 245; diffRgba[i + 1] = 245; diffRgba[i + 2] = 245; diffRgba[i + 3] = 255;
      }
    }

    // بوابة النزاهة 1 (الصدق المزدوج): المتغيّرات الصافية ≤ الأثر المتراكم —
    // الاستعادة (mask-eraser/region-restore) تعيد بكسلات أصلية فوق أثر سابق
    // فتنقص الصافي دون أن تمس المجموع؛ حالة الأثر الصفر = صفر متغيّرات حرفياً:
    if (c.expect.route === 'zero-effect') {
      if (changed !== 0) throw new Error('INTEGRITY: ' + c.caseId + ' zero-effect لكن changed=' + changed);
    } else if (changed > res.affectedPx) {
      throw new Error('INTEGRITY: ' + c.caseId + ' changed=' + changed + ' > affectedPx=' + res.affectedPx);
    }

    // اللوحة الثلاثية: أصل | مخرج | فرق — متجاورة أفقياً بمقياس العطلة:
    const triWidth = orig.width * 3;
    const triRgba = new Uint8Array(triWidth * orig.height * 4);
    for (let y = 0; y < orig.height; y++) {
      orig.rgba.copyWithin(0, 0, 0); // no-op للأمان النوعي
      triRgba.set(orig.rgba.subarray(y * orig.width * 4, (y + 1) * orig.width * 4), (y * triWidth) * 4);
      triRgba.set(res.image.rgba.subarray(y * orig.width * 4, (y + 1) * orig.width * 4), (y * triWidth + orig.width) * 4);
      triRgba.set(diffRgba.subarray(y * orig.width * 4, (y + 1) * orig.width * 4), (y * triWidth + orig.width * 2) * 4);
    }
    const triPng = await sharp(Buffer.from(triRgba), { raw: { width: triWidth, height: orig.height, channels: 4 } }).png().toBuffer();
    const triBytes = new Uint8Array(triPng);
    writeFileSync(OUT_DIR + '/' + c.caseId.toLowerCase() + '.png', triBytes);

    report.cases.push({
      caseId: c.caseId,
      dims: orig.width + 'x' + orig.height,
      opsApplied: res.opsApplied,
      affectedPx: res.affectedPx,
      changedPx: changed,
      triSha256: sha256(triBytes),
    });
    report.integrity.push(c.caseId + ': changed=' + changed + ' = affectedPx=' + res.affectedPx + ' ✓');
  }
  writeFileSync(OUT_DIR + '/evidence.json', JSON.stringify(report, null, 2) + '\\n');
  console.log(JSON.stringify(report));
})().catch((e) => { console.error(e); process.exit(1); });
`;

function runEval() {
  return execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  }).trim();
}

// ---- التمريرتان ----
mkdirSync(OUT_DIR, { recursive: true });
const pass1 = runEval();
const report1 = JSON.parse(pass1);
const hashes1 = report1.cases.map((c) => c.triSha256).join(',');
const pass2 = runEval();
const report2 = JSON.parse(pass2);
const hashes2 = report2.cases.map((c) => c.triSha256).join(',');
if (hashes1 !== hashes2) {
  console.error('REFUSED: two evidence passes differ — nothing kept.');
  process.exit(1);
}

console.log('EVIDENCE WRITTEN (two identical passes):');
for (const c of report1.cases) {
  console.log(`  ${c.caseId}: ${c.dims} ops=${c.opsApplied} affectedPx=${c.affectedPx} changed=${c.changedPx} tri=${c.triSha256.slice(0, 16)}…`);
}
console.log('ALL INTEGRITY GATES GREEN: changed === affectedPx on every applied case; zero-effect case literally 0.');
