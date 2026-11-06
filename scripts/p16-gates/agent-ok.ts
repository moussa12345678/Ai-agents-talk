// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 · agent-ok.ts — شهادة AGENT-OK (دبوس مسار الوكيل بالبت)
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

header('P16-E06 · بوابة AGENT-OK — مسار الوكيل بالبت (برهان D04)');

const PIN_PATHS = [...AGENT_PIN_PATHS];
if (existsSync(join(TREE_ROOT, 'src/main/services/agents'))) {
  PIN_PATHS.push('src/main/services/agents/');
}

// ─── (1) شجرة العمل ───
console.log('\n[1/3] شجرة العمل — git status --porcelain (مسار الوكيل):');
const wt = statusRows(PIN_PATHS);
for (const r of wt) check(`شجرة العمل: ${r}`, false);
if (wt.length === 0)
  check(`صفر تغييرات في ${PIN_PATHS.join(' · ')}`, true, 'zenithAgent/router/engineDispatch كما هي');

// ─── (2) المد merged منذ الأساس ───
console.log('\n[2/3] المد merged — git diff --quiet 0db1552..HEAD:');
const diffQuiet = gitExitOk([
  'diff', '--quiet', '0db155201a87e06b1443d38e1fb898e9f926590e..HEAD', '--', ...PIN_PATHS,
]);
check(
  'الأمر الحرفي (نمط C07-§4-8)',
  diffQuiet,
  diffQuiet ? 'صفر فروق مدمجة في مسار الوكيل' : 'فروق مدمجة:',
);
if (!diffQuiet) for (const r of committedRows(PIN_PATHS)) check(`مدمج: ${r}`, false);

// ─── (3) zenithAgent.ts صراحةً ───
console.log('\n[3/3] zenithAgent.ts — دليل مستقل (توافق API المُبرهن D04):');
const zenithWt = statusRows(['src/main/services/agent/zenithAgent.ts']);
const zenithQuiet = gitExitOk([
  'diff', '--quiet', '0db155201a87e06b1443d38e1fb898e9f926590e..HEAD', '--',
  'src/main/services/agent/zenithAgent.ts',
]);
check('zenithAgent.ts صفر تغيير (شجرة العمل)', zenithWt.length === 0);
check('zenithAgent.ts صفر تغيير (منذ الأساس)', zenithQuiet);

const ok = wt.length === 0 && diffQuiet && zenithWt.length === 0 && zenithQuiet;
process.exitCode = verdict('AGENT-OK', ok, ok ? 'مسار الوكيل بالبت' : 'انظر الفروق أعلاه');
