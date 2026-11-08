// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 · deps-ok.ts — شهادة DEPS-OK (انغلاق استيرادات domain)
//
// الوظيفة: طبقتا انغلاق اعتماديات المحرك:
//   (1) دبوس git الحرفي (C06-§4.1): ملفات domain التي يستوردها المحرك
//       (types/digits/unicode/validation + editor/ballon) بلا أي تغيير —
//       في شجرة العمل وفي المد merged منذ الأساس.
//   (2) انغلاق بنيوي (تكليف E06): كل استيرادات src/shared/domain/*.ts —
//       وإغلاقها الانتقالي داخل @shared — لا تخرج إلى @main/@renderer:
//       domain هي القاع؛ أي استيراد صاعد = خرق انغلاق ⇒ FAIL.
//   (3) حارس استيرادات المحرك: ما تستورده شجرة typesetting من
//       @shared/domain|editor محصور في الملفات المدبوسة (طبقة معلوماتية
//       إضافية فوق FROZEN — تلتقط إضافة استيراد جديد لو مسّ أحد المحرك).
//
// الاستدعاء من جذر الشجرة:  npx tsx scripts/p16-gates/deps-ok.ts
// الخرج المتوقع: DEPS-OK (خروج 0) أو DEPS-FAIL (خروج 1).
// ═══════════════════════════════════════════════════════════════════════════

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  DEPS_PIN_FILES,
  TREE_ROOT,
  check,
  committedRows,
  gitExitOk,
  header,
  statusRows,
  verdict,
} from './gate-lib';

header('P16-E06 · بوابة DEPS-OK — انغلاق استيرادات domain (C06-§4.1 + تكليف E06)');

// ─── (1) دبوس git الحرفي ───
console.log('\n[1/3] دبوس git — ملفات اعتماديات المحرك بلا أي تغيير:');
const wtRows = statusRows(DEPS_PIN_FILES);
for (const r of wtRows) check(`شجرة العمل نظيفة: ${r}`, false);
if (wtRows.length === 0) check('شجرة العمل: صفر تغييرات في الملفات الخمسة المدبوسة', true);

const diffQuiet = gitExitOk([
  'diff', '--quiet', '0db155201a87e06b1443d38e1fb898e9f926590e..HEAD', '--', ...DEPS_PIN_FILES,
]);
check(
  'git diff --quiet 0db1552..HEAD (الأمر الحرفي لC06-§4.1)',
  diffQuiet,
  diffQuiet ? 'صفر فروق مدمجة' : 'فروق مدمجة موجودة — انظر أدناه',
);
if (!diffQuiet) for (const r of committedRows(DEPS_PIN_FILES)) check(`مدمج: ${r}`, false);
const pinOk = wtRows.length === 0 && diffQuiet;

// ─── (2) انغلاق استيرادات domain (بنيوي، bfs داخل @shared) ───
console.log('\n[2/3] انغلاق بنيوي — استيرادات src/shared/domain/*.ts لا تخرج من @shared:');

/** كل محددات الاستيراد في ملف ts (import/export-from + require + import()). */
function importSpecifiers(file: string): string[] {
  const src = readFileSync(file, 'utf8');
  const specs = new Set<string>();
  for (const m of src.matchAll(/from\s*['"]([^'"]+)['"]/g)) specs.add(m[1]);
  for (const m of src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.add(m[1]);
  for (const m of src.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.add(m[1]);
  return [...specs];
}

const DOMAIN_DIR = join(TREE_ROOT, 'src', 'shared', 'domain');
const domainFiles = readdirSync(DOMAIN_DIR)
  .filter((f) => f.endsWith('.ts'))
  .map((f) => join(DOMAIN_DIR, f));

const violations: string[] = [];
const closure = new Set<string>(domainFiles);
const queue = [...domainFiles];
while (queue.length > 0) {
  const file = queue.shift()!;
  for (const spec of importSpecifiers(file)) {
    if (spec.startsWith('node:')) continue;
    if (spec.startsWith('@main/') || spec.startsWith('@renderer/')) {
      violations.push(`${rel(file)} ← يخرج إلى '${spec}'`);
      continue;
    }
    // استيراد نسبي أو @shared — يحل إلى ملف ويبقى في الإغلاق إن كان تحت src/shared
    let resolvedPath: string | null = null;
    if (spec.startsWith('@shared/')) {
      resolvedPath = join(TREE_ROOT, 'src', 'shared', spec.slice('@shared/'.length));
    } else if (spec.startsWith('./') || spec.startsWith('../')) {
      const r = resolve(dirname(file), spec);
      // يخرج نسبياً من src/shared؟ (مثل ../../main/...)
      if (!r.startsWith(join(TREE_ROOT, 'src', 'shared') + '/')) {
        violations.push(`${rel(file)} ← مسار نسبي يهرب من @shared: '${spec}'`);
        continue;
      }
      resolvedPath = r;
    } else {
      continue; // حزمة خارجية (bidi-js وغيرها) — ليست خروجاً
    }
    for (const cand of [resolvedPath, `${resolvedPath}.ts`, join(resolvedPath, 'index.ts')]) {
      if (existsSync(cand) && cand.endsWith('.ts')) {
        if (!closure.has(cand)) {
          closure.add(cand);
          queue.push(cand);
        }
        break;
      }
    }
  }
}
function rel(p: string): string {
  return p.slice(TREE_ROOT.length + 1);
}

check(
  `إغلاق domain الانتقالي: ${closure.size} ملفاً تحت src/shared (منها ${domainFiles.length} في domain/)`,
  violations.length === 0,
  violations.length === 0 ? 'صفر خروجاً إلى @main/@renderer' : 'خروقات:',
);
for (const v of violations) check(v, false);
const closureOk = violations.length === 0;

// ─── (3) حارس استيرادات المحرك ───
console.log('\n[3/3] استيرادات شجرة typesetting من @shared/domain|editor ⊆ الملفات المدبوسة:');
const allowed = new Set<string>(DEPS_PIN_FILES);
const engineDirs = [
  join(TREE_ROOT, 'src', 'main', 'services', 'typesetting'),
  join(TREE_ROOT, 'src', 'shared', 'typesetting'),
];
const engineImports = new Set<string>();
for (const dir of engineDirs) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
    const file = join(dir, f);
    for (const spec of importSpecifiers(file)) {
      // (أ) صيغة الاسم المستعار @shared/domain|editor/…
      if (spec.startsWith('@shared/domain/') || spec.startsWith('@shared/editor/')) {
        engineImports.add('src/shared/' + spec.slice('@shared/'.length) + '.ts');
        continue;
      }
      // (ب) صيغة نسبية تحل داخل src/shared/domain أو src/shared/editor
      //     (مثل ../domain/types في model.ts — نفس الملفات، صياغة مختلفة)
      if (spec.startsWith('./') || spec.startsWith('../')) {
        const r = resolve(dirname(file), spec);
        for (const cand of [`${r}.ts`, join(r, 'index.ts')]) {
          if (existsSync(cand) && cand.endsWith('.ts')) {
            if (cand.startsWith(join(TREE_ROOT, 'src', 'shared', 'domain') + '/')
              || cand.startsWith(join(TREE_ROOT, 'src', 'shared', 'editor') + '/')) {
              engineImports.add(rel(cand));
            }
            break;
          }
        }
      }
    }
  }
}
const outside = [...engineImports].filter((s) => !allowed.has(s));
for (const s of [...engineImports].sort()) {
  check(
    `المحرك يستورد ${s}`,
    allowed.has(s),
    allowed.has(s) ? 'ضمن الدبوس' : 'خارج الملفات المدبوسة!',
  );
}
const engineDepsOk = outside.length === 0;

const ok = pinOk && closureOk && engineDepsOk;
process.exitCode = verdict('DEPS-OK', ok, ok ? 'انغلاق تام' : 'انظر الخروقات أعلاه');
