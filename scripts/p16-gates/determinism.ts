// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 · determinism.ts — شهادة حتمية الجناح الموجّه (نمط حتمية P15)
//
// الوظيفة: تشغيلتان كاملتان ومقارنة المخرجات بالبت، على محورين (نمط
//   P15-A07/V08 + G07):
//   (أ) عبر العمليات: هضم كوربوس v8 كاملاً (110 إدخالات — نفس أداة D05)
//       في عمليتَي node منفصلتين تماماً، ومقارنة الهضمين بالبت — أعمق من
//       d1==d2 داخل العملية الواحدة (يكشف أي حالة عابرة للعملية).
//   (ب) الجناح مرتين: vitest run للجناح الموجّه (typography-corpus +
//       الكناري الدائم bidi-l2-invariant ≡ visualRuns ≡ L2) مرتين، بتقرير
//       JSON يُطبَّع (إزالة الحقول الزمنية: duration/startTime/endTime)
//       ثم مقارنة البصمة بالبت — نمط «الجناح ×2 متطابقة بالبت» في G07.
//   القيادة المركزية تستطيع توسيع الجناح: --tests file1,file2 (مسارات
//   نسبية من جذر الشجرة).
//
// الاستدعاء من جذر الشجرة:  npx tsx scripts/p16-gates/determinism.ts
// الخرج المتوقع: DETERMINISM-OK (خروج 0) أو DETERMINISM-FAIL (خروج 1).
// ═══════════════════════════════════════════════════════════════════════════

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { TREE_ROOT, check, header, verdict } from './gate-lib';

/** الجناح الموجّه الافتراضي: الكوربوس + الكناري الدائم (visualRuns ≡ L2).
 *  P21 (NEW-16-F05-01 جزء 2): اختبار قناة text:layout يدخل الجناح الافتراضي —
 *  انزياح سلوكي صامت في المعالج (طفرة الذيل النسبي من تجربة الصيد F05) كان
 *  يعبر حتمية الجناح حراً؛ الآن تشغيلتاه المتطابقتان بالبت تشهدان له. */
const DEFAULT_WING = [
  'tests/unit/typography-corpus.test.ts',
  'tests/unit/bidi-l2-invariant.test.ts',
  'tests/integration/text-layout-channel.test.ts',
];

function wingFromArgv(): string[] {
  const argv = process.argv.slice(2);
  const idx = argv.indexOf('--tests');
  if (idx >= 0 && argv[idx + 1]) {
    return argv[idx + 1].split(',').map((s) => s.trim()).filter(Boolean);
  }
  return DEFAULT_WING;
}

/** يزيل الحقول الزمنية (غير الحتمية بطبيعتها) من تقرير JSON بشكل عودي.
 *  P21 (توسيع الجناح باختبار القناة — NEW-16-F05-01 جزء 2): ترتيب المصفوفات
 *  testResults/assertionResults في تقرير vitest يتبع ترتيب إتمام العمال
 *  المتوازية لا ترتيب الإدخال — ملفان سريعان (القناة + الكناري) يتبادلان
 *  الترتيب بين التشغيلات بلا أي أثر على المحتوى. الفرز المستقر قبل المقارنة
 *  يعيد الحتمية للبصمة (المحتوى نفسه يُقارن كاملاً بالبت — الترتيب أثر جانبي
 *  للجدولة لا شهادة له). */
function normalize(value: unknown): void {
  if (Array.isArray(value)) {
    for (const v of value) normalize(v);
    return;
  }
  if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    for (const k of Object.keys(rec)) {
      if (/^(duration|startTime|endTime|time|durationMs)$/i.test(k)) delete rec[k];
      else normalize(rec[k]);
    }
    if (Array.isArray(rec.testResults)) {
      (rec.testResults as Array<Record<string, unknown>>).sort((a, b) =>
        String(a.name ?? '').localeCompare(String(b.name ?? '')),
      );
    }
    if (Array.isArray(rec.assertionResults)) {
      (rec.assertionResults as Array<Record<string, unknown>>).sort((a, b) =>
        String(a.fullName ?? a.title ?? '').localeCompare(String(b.fullName ?? b.title ?? '')),
      );
    }
  }
}

function sha(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}

async function main(): Promise<void> {
  header('P16-E06 · بوابة DETERMINISM — الجناح الموجّه ×2 بالبت (نمط P15)');

  const tmp = mkdtempSync(join(tmpdir(), 'p16-gate-det-'));
  try {
    // ─── (أ) عبر العمليات: الهضم في عمليتين منفصلتين ───
    console.log('\n[أ] عبر العمليات — هضم الكوربوس في عمليتَي node منفصلتين (نمط A07):');
    const bundlePath = join(tmp, 'v8-digest.bundle.mjs');
    await esbuild.build({
      entryPoints: [join(__dirname, 'v8-digest-core.ts')],
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node22',
      outfile: bundlePath,
      tsconfig: join(TREE_ROOT, 'tsconfig.node.json'),
      external: ['harfbuzzjs'],
      logLevel: 'silent',
    });
    const runnerPath = join(tmp, 'runner.mjs');
    writeFileSync(
      runnerPath,
      [
        "import { pathToFileURL } from 'node:url';",
        "import { createRequire } from 'node:module';",
        "import { join } from 'node:path';",
        `const TREE_ROOT = ${JSON.stringify(TREE_ROOT)};`,
        "const req = createRequire(join(TREE_ROOT, 'package.json'));",
        "globalThis.__zenithDynamicImport = (m) => import(pathToFileURL(req.resolve(m)).href);",
        "const mod = await import(" + JSON.stringify(pathToFileURL(bundlePath).href) + ");",
        "const run = await mod.captureV8DigestPair(TREE_ROOT);",
        "process.stdout.write(JSON.stringify({",
        "  counts: run.counts, d1: run.d1, d2: run.d2,",
        "  stats1: run.stats1, stats2: run.stats2, bitIdentical: run.bitIdentical,",
        "}));",
        '',
      ].join('\n'),
    );

    const capture = (): { out: string; code: number } => {
      const r = spawnSync(process.execPath, [runnerPath], {
        cwd: TREE_ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });
      return { out: (r.stdout ?? '').trim(), code: r.status ?? 1 };
    };
    const c1 = capture();
    const c2 = capture();
    const crossOk =
      c1.code === 0 && c2.code === 0 && c1.out.length > 0 && c1.out === c2.out;
    check(
      `العملية 1: خرج ${c1.out.length} بايتاً · sha256 ${c1.out ? sha(c1.out).slice(0, 16) : '—'}…`,
      c1.code === 0 && c1.out.length > 0,
    );
    check(
      `العملية 2: خرج ${c2.out.length} بايتاً · sha256 ${c2.out ? sha(c2.out).slice(0, 16) : '—'}…`,
      c2.code === 0 && c2.out.length > 0,
    );
    check('الهضمان متطابقان بالبت (process 1 ≡ process 2)', crossOk);

    // ─── (ب) الجناح مرتين عبر vitest (تقرير JSON مطبَّع) ───
    const wing = wingFromArgv();
    console.log(`\n[ب] الجناح الموجّه ×2 — vitest run (${wing.join(' + ')}):`);
    const runWing = (outFile: string): { json: Record<string, unknown> | null; code: number } => {
      const r = spawnSync(
        process.execPath,
        [join(TREE_ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', ...wing,
         '--reporter=json', `--outputFile=${outFile}`],
        { cwd: TREE_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
      );
      try {
        return { json: JSON.parse(readFileSync(outFile, 'utf8')), code: r.status ?? 1 };
      } catch {
        return { json: null, code: r.status ?? 1 };
      }
    };

    const j1 = runWing(join(tmp, 'wing1.json'));
    const j2 = runWing(join(tmp, 'wing2.json'));
    normalize(j1.json);
    normalize(j2.json);
    const s1 = j1.json ? JSON.stringify(j1.json) : '';
    const s2 = j2.json ? JSON.stringify(j2.json) : '';
    const green1 = j1.json?.success === true && j1.json.numFailedTests === 0;
    const green2 = j2.json?.success === true && j2.json.numFailedTests === 0;
    check(
      `التمريرة 1: ${j1.json?.numTotalTests ?? '—'} اختباراً (${j1.json?.numPassedTests ?? '—'} ✓) · بصمة ${s1 ? sha(s1).slice(0, 16) : '—'}…`,
      green1,
    );
    check(
      `التمريرة 2: ${j2.json?.numTotalTests ?? '—'} اختباراً (${j2.json?.numPassedTests ?? '—'} ✓) · بصمة ${s2 ? sha(s2).slice(0, 16) : '—'}…`,
      green2,
    );
    check('تقريرا الجناح متطابقان بالبت بعد التطبيع (إزالة الحقول الزمنية)', s1.length > 0 && s1 === s2);

    const ok = crossOk && green1 && green2 && s1.length > 0 && s1 === s2;
    process.exitCode = verdict(
      'DETERMINISM',
      ok,
      ok
        ? 'الهضم عابر للعمليات بالبت + الجناح ×2 بالبت'
        : 'انحراف حتمية — انظر التفصيل أعلاه',
    );
    console.log(ok ? 'DETERMINISM-OK' : 'DETERMINISM-FAIL');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error('DETERMINISM-FAIL — خطأ تشغيل البوابة:', e);
  process.exitCode = 1;
});
