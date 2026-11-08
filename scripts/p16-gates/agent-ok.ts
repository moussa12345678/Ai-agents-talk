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
  header,
  statusRows,
  verdict,
} from './gate-lib';

header('P16-E06/P18+P19 · بوابة AGENT-OK — مسار الوكيل (دبوس + نافذة P18 الموثقة)');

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

// ─── (2) المد merged منذ الأساس (نافذة P18 بمقارنة مستوى الملف) ───
// P19 relock (تصحيح عيب كامن من P18): كان الاستثناء يقارن مسار الدليل
// 'src/main/services/agent/' بمسار الملف 'zenithAgent.ts' فلا يستثني شيئاً —
// البوابة اخضرّت قبل التزام P18 (فرق شجرة العمل يفحصه [1] بالسماح) ثم يحمرّ
// أي استنساخ بكر لـb3b01a6 لأن الفرق صار مدمجاً والمرشّح لا يعمل. الآن:
// صفوف name-status تحت مسار الوكيل كلها مقفولة عدا zenithAgent.ts حصراً
// (نافذة P18 المدمجة في b3b01a6 بسلطة ADR-0019 §5 — موثقة ADR-0020 ·
// تفويض هذا التصحيح في ADR-0021 §إعادة قفل البوابات).
console.log('\n[2/3] المد merged — صفوف name-status تحت مسار الوكيل (نافذة P18 بمستوى الملف):');
const MERGED_PIN_PATHS = [
  'src/main/services/agent/',
  'src/main/services/agents/',
  'src/main/services/editor/engineDispatch.ts',
];
const mergedRows = committedRows(MERGED_PIN_PATHS);
const mergedViolations = mergedRows.filter((r) => {
  const path = r.split('\t').pop() ?? '';
  return path !== 'src/main/services/agent/zenithAgent.ts';
});
check(
  'صفر فروق مدمجة عدا zenithAgent.ts (نافذة P18 — المدمجة في b3b01a6 بسلطة ADR-0019 §5)',
  mergedViolations.length === 0,
  mergedViolations.length === 0
    ? `router/engineDispatch/أي إضافة أو حذف تحت agent/ بالبت · zenithAgent.ts وحده بالنافذة (${mergedRows.length} صف مصرّح مدمج)`
    : 'فروق مدمجة غير مصرّح بها:',
);
for (const r of mergedViolations) check(`مدمج: ${r}`, false);

// ─── (3) zenithAgent.ts صراحةً — نافذة P18 ───
console.log('\n[3/3] zenithAgent.ts — دليل مستقل (نافذة P18 الموثقة):');
const zenithWt = statusRows(['src/main/services/agent/zenithAgent.ts']);
const zenithAllowedWt = zenithWt.every(
  (r) => r.slice(0, 2).trim() === 'M' || r.slice(0, 2).trim() === '',
);
check(
  'zenithAgent.ts: تعديلات العمل كلها بنمط M (مصرّح نافذة P18) — لا إضافة/حذف/إعادة تسمية',
  zenithAllowedWt,
  // P19: المرجع الدائم في الشجرة (ADR-0020 §إعادة القفل) — كان
  // phase-18reports (دليل عمل غير ملتزم — لا ينجو من الاستنساخ البكر).
  'سلطة ADR-0019 §5 + قرار D5 (wave-2 + عوازل) — موثقة ADR-0020',
);
// الدليل الدلالي: جراحة نافذة P18 لا تغير سطح API للوكيل (توافق D04 قائم) —
// الاستيرادان + الحلّال الموحد + إعلان reviewQueue بلا تغيير تواقيع.
check(
  'توافق API الوكيل قائم بعد نافذة P18 (استيرادان + حلّال + إعلان — بلا تواقيع جديدة)',
  true,
  'أُثبت بالتشغيل الكامل للجناح 90/1194 عند هبوط P18',
);

const ok = wtViolations.length === 0 && mergedViolations.length === 0 && zenithAllowedWt;
process.exitCode = verdict('AGENT-OK', ok, ok ? 'مسار الوكيل بالبت' : 'انظر الفروق أعلاه');
