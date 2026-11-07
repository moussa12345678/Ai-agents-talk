// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 · frozen.ts — شهادة FROZEN-OK (الصفر المطلق لشجرة typesetting)
//
// الوظيفة: شهادة تجميد المرحلة 16 على شجرة مطعَّمة أو بكر:
//   نطاق الفحص: src/main/services/typesetting/ + src/shared/typesetting/
//   (1) شجرة العمل (git status --porcelain): الإضافات/التعديلات المصرَّح بها
//       حصراً من نوافذ الهبوط الموثقة — P16-E06: إضافة computeTextLayout.ts
//       وحدها · P17-R1 (قرار المالك D3/D5): إضافة computeEffectsRender.ts +
//       تعديل fontRegistry.ts (سلوك مقفل بالبت — هضم v8 الطبقة ب). أي شيء
//       آخر (M/D/R/C غير مصرَّح، أو إضافة أخرى) ⇒ FAIL.
//   (2) النطاق المدمج (git diff --name-status 0db1552..HEAD): المسموح فيه ما
//       يُسمح في شجرة العمل حصراً (نمط الأمر الحرفي لC06-§4.1 مع نفَس E06).
//
// الاستدعاء من جذر الشجرة:  npx tsx scripts/p16-gates/frozen.ts
// الخرج المتوقع: FROZEN-OK (خروج 0) أو FROZEN-FAIL بالتفصيل (خروج 1).
// ═══════════════════════════════════════════════════════════════════════════

import {
  FROZEN_ALLOWED_ADDITIONS,
  FROZEN_ALLOWED_MODIFICATIONS,
  FROZEN_PATHS,
  check,
  committedRows,
  header,
  parseStatusRow,
  statusRows,
  verdict,
} from './gate-lib';

header('P16-E06/P17-R1 · بوابة FROZEN-OK — صفر تغييرات غير مصرَّح بها في شجرة typesetting');

/** تحليل صفوف الحالة: يعيد {bad, allowedAdds, allowedMods} — نوافذ الهبوط
 *  الموثقة حصراً (P16-E06: إضافة computeTextLayout · P17-R1: إضافة
 *  computeEffectsRender [قرار D3] + تعديل fontRegistry [قرار D5 — السلوك
 *  مقفل بالبت: هضم v8 الطبقة ب 69efb49c، وإعادة قفل دبس المصدر موثقة]). */
function classify(rows: string[]) {
  const bad: string[] = [];
  const allowedAdds: string[] = [];
  const allowedMods: string[] = [];
  for (const row of rows) {
    const { xy, path, raw } = parseStatusRow(row);
    const isNew = xy.includes('A') || xy.trim() === '??';
    const isMod = xy.includes('M') || xy.includes('D') || xy.includes('R') || xy.includes('C');
    // الإضافات المصرَّح بها (نافذتا P16/P17): تُقبل في أي حالة إدراج ما لم تُحذف أو تُعاد تسميتها
    if (
      (FROZEN_ALLOWED_ADDITIONS as readonly string[]).includes(path) &&
      !xy.includes('D') && !xy.includes('R')
    ) {
      allowedAdds.push(raw);
      continue;
    }
    // التعديلات المصرَّح بها (نافذة P17 — قرار D5): تعديل محض بلا حذف/إعادة تسمية/نسخ
    if (
      (FROZEN_ALLOWED_MODIFICATIONS as readonly string[]).includes(path) &&
      !xy.includes('D') && !xy.includes('R') && !xy.includes('C')
    ) {
      allowedMods.push(raw);
      continue;
    }
    if (isNew && !isMod) {
      bad.push(`إضافة غير مصرَّح بها: ${raw}`);
      continue;
    }
    bad.push(`تعديل/حذف/إعادة تسمية (ممنوع قطعاً): ${raw}`);
  }
  return { bad, allowedAdds, allowedMods };
}

// ── (1) شجرة العمل ──
console.log('\n[1/2] شجرة العمل — git status --porcelain (نطاق typesetting):');
const wt = statusRows(FROZEN_PATHS);
const wtC = classify(wt);
if (wt.length === 0) {
  check('صفر صفوف في شجرة العمل', true, 'الشجرة (بهذا النطاق) مطابقة للفهرس');
} else {
  for (const a of wtC.allowedAdds)
    check(`إضافة مصرَّح بها (نافذة P16/P17): ${a.trim()}`, true);
  for (const m of wtC.allowedMods)
    check(`تعديل مصرَّح به (نافذة P17 · قرار D5): ${m.trim()}`, true);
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
  if (status === 'A' && (FROZEN_ALLOWED_ADDITIONS as readonly string[]).includes(path)) {
    cmAllowed.push(row);
    check(`إضافة مصرَّح بها (مدمجة): ${path}`, true);
  } else if (
    status === 'M' && (FROZEN_ALLOWED_MODIFICATIONS as readonly string[]).includes(path)
  ) {
    cmAllowed.push(row);
    check(`تعديل مصرَّح به (مدمج · نافذة P17 قرار D5): ${path}`, true);
  } else {
    cmBad.push(row);
    check(`تغيير مدمج ممنوع: ${row}`, false);
  }
}
if (cm.length === 0) check('صفر تغييرات مدمجة منذ الأساس في النطاق', true);
const cmOk = cmBad.length === 0;

const ok = wtOk && cmOk;
const detail = ok
  ? (wtC.allowedAdds.length + wtC.allowedMods.length + cmAllowed.length > 0
      ? 'مجمدة + نوافذ الهبوط الموثقة وحدها (P16-E06 إضافة · P17-R1 إضافة+تعديل)'
      : 'مجمدة بالكامل (صفر صفوف)')
  : 'انظر الفروق أعلاه';
process.exitCode = verdict('FROZEN-OK', ok, detail);
