// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 · frozen.ts — شهادة FROZEN-OK (الصفر المطلق لشجرة typesetting)
//
// الوظيفة: شهادة تجميد المرحلة 16 على شجرة مطعَّمة أو بكر:
//   نطاق الفحص: src/main/services/typesetting/ + src/shared/typesetting/
//   (1) شجرة العمل (git status --porcelain): إضافات جديدة فقط بلا تعديلات —
//       المسموح الوحيد: computeTextLayout.ts إضافة في typesetting (تكليف E06).
//       أي M/D/R (تعديل/حذف/إعادة تسمية) ⇒ FAIL، وأي إضافة أخرى ⇒ FAIL.
//   (2) النطاق المدمج (git diff --name-status 0db1552..HEAD): المسموح فيه ما
//       يُسمح في شجرة العمل حصراً (نمط الأمر الحرفي لC06-§4.1 مع نفَس E06).
//
// الاستدعاء من جذر الشجرة:  npx tsx scripts/p16-gates/frozen.ts
// الخرج المتوقع: FROZEN-OK (خروج 0) أو FROZEN-FAIL بالتفصيل (خروج 1).
// ═══════════════════════════════════════════════════════════════════════════

import {
  FROZEN_ALLOWED_ADDITION,
  FROZEN_PATHS,
  check,
  committedRows,
  header,
  parseStatusRow,
  statusRows,
  verdict,
} from './gate-lib';

header('P16-E06 · بوابة FROZEN-OK — صفر تعديلات في شجرة typesetting (C06-§4.1)');

/** تحليل صفوف الحالة: يعيد {bad, allowedAdds} — الإضافات المسموح بها مقابل الممنوع. */
function classify(rows: string[]) {
  const bad: string[] = [];
  const allowedAdds: string[] = [];
  for (const row of rows) {
    const { xy, path, raw } = parseStatusRow(row);
    const isNew = xy.includes('A') || xy.trim() === '??';
    const isMod = xy.includes('M') || xy.includes('D') || xy.includes('R') || xy.includes('C');
    // الملف المصرَّح به وحده: يُقبل في أي حالة إدراج (?? / A / AM) ما لم يُحذف أو يُعاد تسميته
    if (path === FROZEN_ALLOWED_ADDITION && !xy.includes('D') && !xy.includes('R')) {
      allowedAdds.push(raw);
      continue;
    }
    if (isNew && !isMod) {
      bad.push(`إضافة غير مصرَّح بها: ${raw}`);
      continue;
    }
    bad.push(`تعديل/حذف/إعادة تسمية (ممنوع قطعاً): ${raw}`);
  }
  return { bad, allowedAdds };
}

// ── (1) شجرة العمل ──
console.log('\n[1/2] شجرة العمل — git status --porcelain (نطاق typesetting):');
const wt = statusRows(FROZEN_PATHS);
const wtC = classify(wt);
if (wt.length === 0) {
  check('صفر صفوف في شجرة العمل', true, 'الشجرة (بهذا النطاق) مطابقة للفهرس');
} else {
  for (const _a of wtC.allowedAdds)
    check(`الإضافة المصرَّح بها الوحيدة: ${FROZEN_ALLOWED_ADDITION}`, true);
  for (const b of wtC.bad) check(b, false);
}
const wtOk = wtC.bad.length === 0;

// ── (2) المُدمَج منذ الأساس ──
console.log('\n[2/2] المُدمَج منذ الأساس — git diff --name-status 0db1552..HEAD:');
const cm = committedRows(FROZEN_PATHS);
const cmBad: string[] = [];
const cmAllowed: string[] = [];
for (const row of cm) {
  const status = row.slice(0, 1);
  const path = row.slice(1).trim().split('\t').pop()!.trim();
  if (status === 'A' && path === FROZEN_ALLOWED_ADDITION) {
    cmAllowed.push(row);
    check(`إضافة مصرَّح بها (مدمجة): ${FROZEN_ALLOWED_ADDITION}`, true);
  } else {
    cmBad.push(row);
    check(`تغيير مدمج ممنوع: ${row}`, false);
  }
}
if (cm.length === 0) check('صفر تغييرات مدمجة منذ الأساس في النطاق', true);
const cmOk = cmBad.length === 0;

const ok = wtOk && cmOk;
const detail = ok
  ? (wtC.allowedAdds.length + cmAllowed.length > 0
      ? 'مجمدة + الإضافة المصرَّح بها وحدها'
      : 'مجمدة بالكامل (صفر صفوف)')
  : 'انظر الفروق أعلاه';
process.exitCode = verdict('FROZEN-OK', ok, detail);
