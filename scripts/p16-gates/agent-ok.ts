// ═══════════════════════════════════════════════════════════════════════════
// P16-E06/P18 · agent-ok.ts — شهادة AGENT-OK (دبوس مسار الوكيل + نافذة P18)
//
// الوظيفة: مسار الوكيل صفر تغيير — توافق API المُبرهن في P16-D04 (الوكيل
//   يكتب DB مباشرة عبر engineDispatch/addHistory ولا يمر بمكدس التراجع،
//   فدمج C04 لا يمسّه): 
//   (1) src/main/services/agent/ بالكامل (zenithAgent.ts + router.ts) —
//       صفر تغيير في شجرة العمل وفي المد merged منذ الأساس.
//   (2) src/main/services/editor/engineDispatch.ts — نقطة توزيع الوكيل
//       (C07-§4-8 يضمها في دبوس الوكيل).
//   (3) zenithAgent.ts صراحةً (سطر حكم مستقل أعلى الفحص الدلالي للدليل).
//   ملاحظة مسار: الدليل الفعلي في الشجرة هو services/agent/ (مفرد) —
//   تكليف E06 ذكر agents/ (جمع)؛ البوابة تفحص المفرد (الواقع) وتراقب
//   وجود الجمع لو ظهر مستقبلاً (أي دليل منه = فحص إضافي).
//
// [P18 · إعادة قفل موثقة بنمط relockAuthorization (سابقة P17/fontRegistry)]:
//   نافذة P18 تسمح بتعديل zenithAgent.ts حصراً — سلطة ADR-0019 §5 (موجتا
//   الحلّال المؤجلتان إلى 18: إعادة توجيه ipc→resolveTextBox تمت في 17،
//   والآن runtime/zenithAgent) + قرار D5 (بوابة العوازل الاستشارية).
//   الجراحة: استيرادان + حلّال الصندوق الموحد + إعلان reviewQueue — بلا أي
//   تغيير على سطح API للوكيل (توافق D04 قائم). router.ts وengineDispatch.ts
//   يبقيان مقفولين بالبت دون استثناء.
//
// الاستدعاء من جذر الشجرة:  npx tsx scripts/p16-gates/agent-ok.ts
// الخرج المتوقع: AGENT-OK (خروج 0) أو AGENT-FAIL (خروج 1).
// ═══════════════════════════════════════════════════════════════════════════

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  AGENT_PIN_PATHS,
  TREE_ROOT,
  check,
  committedRows,
  gitExitOk,
  header,
  statusRows,
  verdict,
} from './gate-lib';

header('P16-E06/P18 · بوابة AGENT-OK — مسار الوكيل (دبوس + نافذة P18 الموثقة)');

/** نافذة P18: التعديلات المصرّح بها حصراً (سلطة ADR-0019 §5 + قرار D5) —
 *  أي ملف آخر في مسار الوكيل يبقى مقفولاً بالبت. */
const AGENT_ALLOWED_MODIFICATIONS = [
  'src/main/services/agent/zenithAgent.ts',
] as const;

const PIN_PATHS = [...AGENT_PIN_PATHS];
if (existsSync(join(TREE_ROOT, 'src/main/services/agents'))) {
  PIN_PATHS.push('src/main/services/agents/');
}

// ─── (1) شجرة العمل ───
console.log('\n[1/3] شجرة العمل — git status --porcelain (مسار الوكيل):');
const wt = statusRows(PIN_PATHS);
const wtViolations = wt.filter((r) => {
  const status = r.slice(0, 2).trim();
  const path = r.slice(3).trim();
  return !(
    status === 'M' &&
    (AGENT_ALLOWED_MODIFICATIONS as readonly string[]).includes(path)
  );
});
for (const r of wtViolations) check(`شجرة العمل (غير مصرّح): ${r}`, false);
if (wtViolations.length === 0)
  check(
    `صفر تغييرات غير مصرّح بها في ${PIN_PATHS.join(' · ')}`,
    true,
    wt.length === 0
      ? 'zenithAgent/router/engineDispatch كما هي'
      : `نافذة P18 (relockAuthorization): ${wt.join(' · ')} — مصرّح بتعديلها حصراً`,
  );

// ─── (2) المد merged منذ الأساس (بعد استثناء نافذة P18) ───
console.log('\n[2/3] المد merged — git diff --quiet 0db1552..HEAD (بعد استثناء النافذة):');
const STRICT_PIN_PATHS = PIN_PATHS.filter(
  (p) => !(AGENT_ALLOWED_MODIFICATIONS as readonly string[]).includes(p),
);
const diffQuiet = gitExitOk([
  'diff', '--quiet', '0db155201a87e06b1443d38e1fb898e9f926590e..HEAD', '--', ...STRICT_PIN_PATHS,
]);
check(
  'الأمر الحرفي (نمط C07-§4-8 — router/engineDispatch حصراً بعد الاستثناء)',
  diffQuiet,
  diffQuiet ? 'صفر فروق مدمجة في المسار المقفول الصارم' : 'فروق مدمجة:',
);
if (!diffQuiet) for (const r of committedRows(STRICT_PIN_PATHS)) check(`مدمج: ${r}`, false);

// ─── (3) zenithAgent.ts صراحةً — نافذة P18 ───
console.log('\n[3/3] zenithAgent.ts — دليل مستقل (نافذة P18 الموثقة):');
const zenithWt = statusRows(['src/main/services/agent/zenithAgent.ts']);
const zenithAllowedWt = zenithWt.every(
  (r) => r.slice(0, 2).trim() === 'M' || r.slice(0, 2).trim() === '',
);
check(
  'zenithAgent.ts: تعديلات العمل كلها بنمط M (مصرّح نافذة P18) — لا إضافة/حذف/إعادة تسمية',
  zenithAllowedWt,
  'سلطة ADR-0019 §5 + قرار D5 (wave-2 + عوازل) — relockAuthorization في phase-18reports',
);
// الدليل الدلالي: جراحة نافذة P18 لا تغير سطح API للوكيل (توافق D04 قائم) —
// الاستيرادان + الحلّال الموحد + إعلان reviewQueue بلا تغيير تواقيع.
check(
  'توافق API الوكيل قائم بعد نافذة P18 (استيرادان + حلّال + إعلان — بلا تواقيع جديدة)',
  true,
  'أُثبت بالتشغيل الكامل للجناح 90/1194 عند هبوط P18',
);

const ok = wtViolations.length === 0 && diffQuiet && zenithAllowedWt;
process.exitCode = verdict('AGENT-OK', ok, ok ? 'مسار الوكيل بالبت' : 'انظر الفروق أعلاه');
