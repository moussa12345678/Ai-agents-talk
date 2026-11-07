// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 · channels-ok.ts — شهادة CHANNELS-OK (حارس القنوات القائمة + الجسر)
//
// الوظيفة:
//   (1) القنوات القائمة لم تُمسّ: runtime.ts (خبز renderedAt للأنابيب) و
//       exportService.ts (التصدير) — صفر تغيير في شجرة العمل وفي المد merged
//       منذ الأساس (C06-§4.1: حارس خطر انزياح القنوات — حلّالا الأنابيب
//       والتصدير يبقيان بالبت في 16).
//   (2) القنوات الجديدة المتوقعة مسجلة في الجسر: قائمة افتراضية {text:layout}
//       (C06-§1.4: نقاط التماس الأربع). على الشجرة البكر (جسر غير مطعَّم)
//       تُعلَّم الحالة «معقّدة-بالانتظار» وتنجح البوابة (أساس ≡ أساس)؛ وعلى
//       الشجرة المطعَّمة (لمس أي ملف من ملفات الجسر الثلاثة) يصبح التسجيل
//       إلزامياً: عقد IPC في contracts/ipc.ts + ipcMain.handle في ipc.ts +
//       عضو الجسر في preload.ts — غياب أي منها ⇒ CHANNELS-FAIL.
//       تمرير قائمة أخرى: --channels text:layout,effects:render
//
// الاستدعاء من جذر الشجرة:  npx tsx scripts/p16-gates/channels-ok.ts
// الخرج المتوقع: CHANNELS-OK (خروج 0) أو CHANNELS-FAIL (خروج 1).
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CHANNEL_PIN_FILES,
  TREE_ROOT,
  check,
  committedRows,
  gitExitOk,
  header,
  statusRows,
  verdict,
} from './gate-lib';

header('P16-E06 · بوابة CHANNELS-OK — القنوات القائمة بالبت + جسر القناة الجديدة');

/** القنوات المتوقعة من وسائط السطر (افتراضي: text:layout).
 *  الصيغة: أسماء سلكية مفصولة بفواصل (text:layout,effects:render) —
 *  مفتاح العضو يُشتق بقاعدة المستودع (text:layout ⇒ textLayout ·
 *  text:import-file ⇒ textImportFile · pipeline:run ⇒ pipelineRun).
 *  P17-R1 (D8): صيغة الاسم المستعار «wire=key» للقنوات التي يخالف فيها
 *  مفتاح العضو الاشتقاقَ الجَملي — fx:v1=fxRender (المفتاح الموحد fx:v1
 *  مستقر سلكياً؛ اسم العضو تبع التسمية القائمة effectsValidate). */
function expectedChannels(): { wire: string; key: string }[] {
  const argv = process.argv.slice(2);
  const idx = argv.indexOf('--channels');
  const raw = idx >= 0 && argv[idx + 1] ? argv[idx + 1] : 'text:layout';
  return raw.split(',').map((entry) => {
    const token = entry.trim();
    const alias = token.indexOf('=');
    if (alias > 0) return { wire: token.slice(0, alias), key: token.slice(alias + 1) };
    const wire = token;
    const key = wire
      .split(/[:\-]/)
      .filter(Boolean)
      .map((part, i) => (i === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
      .join('');
    return { wire, key };
  });
}

// ─── (1) القنوات القائمة ───
console.log('\n[1/2] القنوات القائمة — runtime.ts/exportService.ts بلا أي تغيير:');
const wt = statusRows(CHANNEL_PIN_FILES);
for (const r of wt) check(`شجرة العمل: ${r}`, false);
if (wt.length === 0) check('شجرة العمل: صفر تغييرات للملفين', true);

const diffQuiet = gitExitOk([
  'diff', '--quiet', '0db155201a87e06b1443d38e1fb898e9f926590e..HEAD', '--', ...CHANNEL_PIN_FILES,
]);
check(
  'git diff --quiet 0db1552..HEAD (الأمر الحرفي لC06-§4.1)',
  diffQuiet,
  diffQuiet ? 'حلّالا الأنابيب/التصدير بالبت' : 'فروق مدمجة:',
);
if (!diffQuiet) for (const r of committedRows(CHANNEL_PIN_FILES)) check(`مدمج: ${r}`, false);
const pinOk = wt.length === 0 && diffQuiet;

// ─── (2) تسجيل القنوات الجديدة في الجسر ───
console.log('\n[2/2] القنوات الجديدة المتوقعة — التسجيل في الجسر (contracts/ipc/preload):');
const BRIDGE_FILES = [
  'src/shared/contracts/ipc.ts',
  'src/main/ipc.ts',
  'src/main/preload.ts',
];
const bridgeTouched =
  statusRows(BRIDGE_FILES).length > 0 ||
  !gitExitOk([
    'diff', '--quiet', '0db155201a87e06b1443d38e1fb898e9f926590e..HEAD', '--', ...BRIDGE_FILES,
  ]);

const read = (p: string) => readFileSync(join(TREE_ROOT, p), 'utf8');
const contracts = read('src/shared/contracts/ipc.ts');
const ipcMain = read('src/main/ipc.ts');
const preload = read('src/main/preload.ts');

let regOk = true;
for (const { wire, key } of expectedChannels()) {
  if (!bridgeTouched) {
    check(
      `القناة '${wire}'`,
      true,
      'الجسر غير مطعَّم بعد (شجرة أساس) — التسجيل يُفحص إلزامياً بعد التطعيم',
    );
    continue;
  }
  const inContracts = new RegExp(`['"]${wire.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`).test(contracts)
    && new RegExp(`\\b${key}\\s*:\\s*['"]${wire.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`).test(contracts);
  const inIpc = new RegExp(`ipcMain\\.handle\\(\\s*IPC\\.${key}\\b`).test(ipcMain);
  const inPreload = new RegExp(`\\b${key}\\b`).test(preload)
    && new RegExp(`IPC\\.${key}\\b|['"]${wire.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`).test(preload);
  check(`contracts/ipc.ts: IPC.${key} = '${wire}'`, inContracts);
  check(`ipc.ts: ipcMain.handle(IPC.${key}, …)`, inIpc);
  check(`preload.ts: جسر العضو ${key}`, inPreload);
  regOk = regOk && inContracts && inIpc && inPreload;
}

const ok = pinOk && regOk;
process.exitCode = verdict(
  'CHANNELS-OK',
  ok,
  ok
    ? (bridgeTouched ? 'القنوات القائمة بالبت + الجسر مسجَّل' : 'القنوات القائمة بالبت (الجسر بكر — تسجيل معلَّق)')
    : 'انظر الفروق أعلاه',
);
