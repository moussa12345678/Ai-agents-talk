// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 · v8-shift.ts — بوابة صفر-انزياح v8 (شهادة المرحلة 16 القاطعة)
//
// الوظيفة: تشغيل نفس مسار هضم D05 على الشجرة الحالية ومقارنته بالأساس
//   المقفل، بطبقتين متعاقبتين (أساس ≡ مطعَّمة ≡ بروفة الهبوط — بالبت):
//
//   (أ) دبوس المصدر: بصمة sha256 فوق محتوى ملفات التجميد الـ19 (شجرة
//       typesetting كاملة في النطاقين + ملفات DEPS الخمسة + corpus.json)
//       بترتيب اسمي مستقر — مقارنة بv8-source-pin.json الملتقط على الأساس
//       البكر. هذه الطبقة تلتقط أي بايت يتحرك في الملفات المجمدة ولو كان
//       تعليقاً لا يمس السلوك (برهان الحساسية في P16-E06 §3).
//   (ب) هضم السلوك: نفس أداة hatchery/D05/v8-digest.ts حرفياً (نسخة
//       scripts/p16-gates/v8-digest-core.ts — المنطق نفسه بتصحيح المسارات
//       فقط): بطارية الكوربوس 110 إدخالات (25/35/50) بمشكّل NASKH واحد،
//       التقاط مزدوج d1/d2، ثم JSON.stringify({t1,t2,t3}) → البايتات +
//       sha256، مقارنة بالأساس المقفل من D05:
//       4,003B · 69efb49cee73ba05ffd11f93dc3013d2b622101645a47be2a3c90a8dea2b3967
//       (تشغيل المحرك عبر حزمة esbuild مؤقتة خارج الشجرة مع زرع
//       __zenithDynamicImport بنمط إطلاق D05 حرفياً — صفر كتابة داخل src/).
//
// الحكم: الطبقتان معاً بالبت ⇒ V8-ZERO-SHIFT-OK، وإلا FAIL مع الفرق
//   (الملفات المتغيرة في الطبقة أ + الانزياح المفصّل في الطبقة ب).
//
// الاستدعاء من جذر الشجرة:  npx tsx scripts/p16-gates/v8-shift.ts
// الخرج المتوقع: V8-ZERO-SHIFT-OK (خروج 0) أو V8-ZERO-SHIFT-FAIL (خروج 1).
// ═══════════════════════════════════════════════════════════════════════════

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import {
  BASELINE_COMMIT,
  CORPUS_FILE,
  DEPS_PIN_FILES,
  FROZEN_ALLOWED_ADDITIONS,
  FROZEN_PATHS,
  TREE_ROOT,
  V8_BEHAVIOR_PIN,
  check,
  header,
  verdict,
} from './gate-lib';

/** قائمة ملفات الأساس تحت نطاقات التجميد (ls-tree — مستقلة عن شجرة العمل). */
function frozenFileList(): string[] {
  const out = execFileSync(
    'git',
    [
      'ls-tree', '-r', BASELINE_COMMIT, '--name-only', '--',
      ...FROZEN_PATHS, ...DEPS_PIN_FILES, CORPUS_FILE,
    ],
    { cwd: TREE_ROOT, encoding: 'utf8' },
  );
  return out.split('\n').map((s) => s.trim()).filter(Boolean).sort();
}

async function main(): Promise<void> {
  header('P16-E06 · بوابة صفر-انزياح v8 — دبوس المصدر + هضم السلوك (D05-§5)');

  // ─── (أ) دبوس المصدر ───
  console.log('\n[أ] دبوس المصدر — بصمة sha256 لملفات التجميد (typesetting+DEPS+corpus):');
  const PIN = JSON.parse(
    readFileSync(join(__dirname, 'v8-source-pin.json'), 'utf8'),
  ) as {
    files: Record<string, string>;
    compositeSha256: string;
    additionsPin?: { files: Record<string, string>; compositeSha256: string };
  };

  const files = frozenFileList();
  const composite = createHash('sha256');
  const perFile = new Map<string, string | null>();
  for (const f of files) {
    let content: Buffer;
    try {
      content = readFileSync(join(TREE_ROOT, f));
    } catch {
      perFile.set(f, null);
      continue;
    }
    const h = createHash('sha256').update(content).digest('hex');
    perFile.set(f, h);
    composite.update(f);
    composite.update('\x00');
    composite.update(content);
    composite.update('\x00');
  }
  const compositeSha = composite.digest('hex');

  const expectedFiles = Object.keys(PIN.files).sort();
  const fileSetOk =
    files.length === expectedFiles.length && files.every((f, i) => f === expectedFiles[i]);
  const sourceOk = compositeSha === PIN.compositeSha256 && fileSetOk;

  check(
    `بصمة المصدر: ${compositeSha.slice(0, 16)}… (${files.length} ملفاً)`,
    sourceOk,
    sourceOk ? `≡ الدبوس ${PIN.compositeSha256.slice(0, 16)}…` : '≠ الدبوس — الفرق:',
  );

  if (!sourceOk) {
    const pinned = new Map(Object.entries(PIN.files));
    for (const f of files) {
      const cur = perFile.get(f);
      const pin = pinned.get(f);
      const short = (h?: string | null) => (h ? h.slice(0, 12) : '—');
      if (pin === undefined) {
        check(`ملف ليس في الدبوس: ${f}`, false);
      } else if (cur === null) {
        check(`محذوف/غير مقروء: ${f} (الدبوس ${short(pin)})`, false);
      } else if (!cur.startsWith(pin)) {
        check(`تغيّر المحتوى: ${f} — الحالي ${short(cur)} ≠ الدبوس ${short(pin)}`, false);
      }
    }
    for (const f of expectedFiles) {
      if (!files.includes(f)) check(`غائب عن الشجرة: ${f}`, false);
    }
  }

  // ─── (ب) هضم السلوك: نفس مسار D05 عبر حزمة esbuild مؤقتة ───
  console.log('\n[ب] هضم السلوك — بطارية الكوربوس 110 إدخالات (نفس أداة D05 حرفياً):');
  const tmp = mkdtempSync(join(tmpdir(), 'p16-gate-v8-'));
  let behaviorOk = false;
  try {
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

    // زرع __zenithDynamicImport بنمط إطلاق D05 (launch-d05.mjs) — مرتكى جذر الشجرة
    const req = createRequire(join(TREE_ROOT, 'package.json'));
    (globalThis as { __zenithDynamicImport?: (m: string) => Promise<unknown> })
      .__zenithDynamicImport = (m: string) => import(pathToFileURL(req.resolve(m)).href);

    const mod = await import(pathToFileURL(bundlePath).href);
    const run = await mod.captureV8DigestPair(TREE_ROOT);

    check(
      `العدّ: t1=${run.counts.t1} · t2=${run.counts.t2} · t3=${run.counts.t3} — المجموع ${run.counts.total}`,
      run.counts.t1 === 25 && run.counts.t2 === 35 && run.counts.t3 === 56 && run.counts.total === 116,
    );
    check('الحتمية الداخلية d1 ≡ d2 (عقد الاختبار test:1222)', run.bitIdentical);
    check(
      `stats1: ${run.stats1.bytes}B · ${run.stats1.sha256.slice(0, 16)}…`,
      run.stats1.sha256 === V8_BEHAVIOR_PIN.sha256 && run.stats1.bytes === V8_BEHAVIOR_PIN.bytes,
      run.stats1.sha256 === V8_BEHAVIOR_PIN.sha256
        ? `≡ الأساس المقفل (${V8_BEHAVIOR_PIN.bytes}B · 116d7650…c0d — إعادة قفل P20/ADR-0022)`
        : `≠ الدبوس (${V8_BEHAVIOR_PIN.bytes}B · ${V8_BEHAVIOR_PIN.sha256.slice(0, 16)}…) — انزياح ${run.stats1.bytes - V8_BEHAVIOR_PIN.bytes} بايتاً`,
    );

    behaviorOk =
      run.stats1.sha256 === V8_BEHAVIOR_PIN.sha256 &&
      run.stats1.bytes === V8_BEHAVIOR_PIN.bytes &&
      run.bitIdentical &&
      run.counts.total === 116; // P20/ADR-0022: v9 — إعادة قفل موثقة

    if (!behaviorOk) {
      const keys = (d: Record<string, unknown>) => Object.keys(d).length;
      console.log(
        `  … مفاتيح الهضم t1/t2/t3 = ${keys(run.d1.t1)}/${keys(run.d1.t2)}/${keys(run.d1.t3)}` +
          ` (أساس D05: 25/35/43 — إدخالات v7 السبعة بلا هضم كما في الاختبار نفسه)`,
      );
      if (!run.bitIdentical) {
        for (const tier of ['t1', 't2', 't3'] as const) {
          for (const k of Object.keys(run.d1[tier])) {
            if (JSON.stringify(run.d2[tier][k]) !== JSON.stringify(run.d1[tier][k])) {
              check(`عدم حتمية داخلية: ${tier}/${k}`, false);
            }
          }
        }
      }
    } else {
      const again = mod.digestStats(run.d1);
      check(
        `إعادة الحساب المحلية للهضم: ${again.sha256.slice(0, 16)}…`,
        again.sha256 === run.stats1.sha256 && again.bytes === run.stats1.bytes,
      );
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  // ─── (ج) دبس الإضافات — الملفات المضافة بعد الأساس (P21 · NEW-16-F05-01) ───
  // عيب العمى الموثق: دبوس المصدر (أ) يقرأ قائمة الأساس بls-tree عند BASELINE_COMMIT
  // فلا يرى الإضافات اللاحقة (computeTextLayout/computeEffectsRender) — أي انزياح
  // سلوكي صامت في ملفات القنوات كان يعبر ALL-GATES حراً (تجربة الصيد الحية F05:
  // طفرة الذيل النسبي مرّت والبوابات 6/6). الطبقة (ج) تسدّها: بصمة sha256 فوق
  // محتوى الإضافات المصرّح بها (قائمة الملفات من FROZEN_ALLOWED_ADDITIONS —
  // المصدر القانوني) مقارنة بدبس additionsPin في v8-source-pin.json — وتسدد معها
  // «دبس computeEffectsRender في v8-pin» المؤجل من P17.
  console.log(
    '\n[ج] دبس الإضافات — ملفات القنوات المضافة بعد الأساس (NEW-16-F05-01 جزء 1):',
  );
  let additionsOk = false;
  const ADDITIONS = PIN.additionsPin;
  if (ADDITIONS == null) {
    check('دبس الإضافات غائب من v8-source-pin.json — يجب التقاطه عند الهبوط', false);
  } else {
    const addFiles = [...FROZEN_ALLOWED_ADDITIONS].slice().sort();
    const addComposite = createHash('sha256');
    const addPer = new Map<string, string | null>();
    for (const f of addFiles) {
      let content: Buffer;
      try {
        content = readFileSync(join(TREE_ROOT, f));
      } catch {
        addPer.set(f, null);
        continue;
      }
      const h = createHash('sha256').update(content).digest('hex');
      addPer.set(f, h);
      addComposite.update(f);
      addComposite.update('\x00');
      addComposite.update(content);
      addComposite.update('\x00');
    }
    const addCompositeSha = addComposite.digest('hex');
    const addExpected = Object.keys(ADDITIONS.files).sort();
    additionsOk =
      addCompositeSha === ADDITIONS.compositeSha256 &&
      addFiles.length === addExpected.length &&
      addFiles.every((f, i) => f === addExpected[i]);
    check(
      `بصمة الإضافات: ${addCompositeSha.slice(0, 16)}… (${addFiles.length} ملفاً)`,
      additionsOk,
      additionsOk
        ? `≡ دبس الإضافات ${ADDITIONS.compositeSha256.slice(0, 16)}…`
        : '≠ دبس الإضافات — الفرق:',
    );
    if (!additionsOk) {
      const addPinned = new Map(Object.entries(ADDITIONS.files));
      for (const f of addFiles) {
        const cur = addPer.get(f);
        const pin = addPinned.get(f);
        const short = (h?: string | null) => (h ? h.slice(0, 12) : '—');
        if (pin === undefined) {
          check(`إضافة ليست في دبس الإضافات: ${f}`, false);
        } else if (cur === null) {
          check(`إضافة غائبة/غير مقروءة: ${f} (الدبس ${short(pin)})`, false);
        } else if (!cur.startsWith(pin)) {
          check(`تغيّر محتوى الإضافة: ${f} — الحالي ${short(cur)} ≠ الدبس ${short(pin)}`, false);
        }
      }
      for (const f of addExpected) {
        if (!addFiles.includes(f)) check(`إضافة في الدبس غائبة عن النافذة: ${f}`, false);
      }
    }
  }

  const ok = sourceOk && behaviorOk && additionsOk;
  process.exitCode = verdict(
    'V8-ZERO-SHIFT',
    ok,
    ok
      ? 'الطبقات الثلاث بالبت — المصدر ≡ الدبوس والسلوك ≡ أساس D05 والإضافات مقفولة'
      : 'انزياح مكتشف — NO-GO قبل التحليل والإصلاح',
  );
  console.log(ok ? 'V8-ZERO-SHIFT-OK' : 'V8-ZERO-SHIFT-FAIL');
}

main().catch((e) => {
  console.error('V8-ZERO-SHIFT-FAIL — خطأ تشغيل البوابة:', e);
  process.exitCode = 1;
});
