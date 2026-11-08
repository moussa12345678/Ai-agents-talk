// ═══════════════════════════════════════════════════════════════════════════
// P16-E06 (لوحة E · عدّة الهبوط) — gate-lib: العناصر المشتركة لبوابات المرحلة 16
//
// كل بوابات scripts/p16-gates/ تستورد من هنا. الاستدعاء من جذر الشجرة دائماً:
//   npx tsx scripts/p16-gates/<gate>.ts
//
// المراجع:
//   · P16-C06.md §4 — شهادة تجميد المرحلة 16 (FROZEN-OK · DEPS-OK · CHANNELS-OK
//     · CORPUS-PINNED · بوابة صفر-انزياح v8 بأمر حرفي git diff 0db1552..HEAD).
//   · hatchery/D05/v8-baseline.json — الأساس المقفل: 4,003B ·
//     sha256 69efb49cee73ba05ffd11f93dc3013d2b622101645a47be2a3c90a8dea2b3967
//     @ كوميت 0db155201a87e06b1443d38e1fb898e9f926590e · node v24.22.2.
//   · P16-D05.md §5 — بروتوكول البوابة: أساس ≡ مطعَّمة ≡ بروفة الهبوط، بالبت.
// ═══════════════════════════════════════════════════════════════════════════

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** جذر الشجرة — scripts/p16-gates/ ترتفع درجتين (استدعاء مستقل عن cwd). */
export const TREE_ROOT = resolve(__dirname, '..', '..');

/** كوميت الأساس المقفل (v8-baseline.json) — الأصل الذي تقاس عليه كل البوابات. */
export const BASELINE_COMMIT = '0db155201a87e06b1443d38e1fb898e9f926590e';

/** الأساس السلوكي لبوابة v8 — أُعيد قفله في P20 (ADR-0022): كوربوس v9
 *  (116 إدخالاً: +T3-51..56 مسار widthAtY) والهضم الجديد مقيس حتمياً ×2؛
 *  الأسلاف الـ110 هوية بالبت مع الدبوس السابق (برهان ما قبل إعادة القفل —
 *  هضم v8 فوق المحرك الجديد ≡ 4,003B/69efb49c بالضبط). */
export const V8_BEHAVIOR_PIN = {
  bytes: 4286,
  sha256: '116d7650fefb06c7cf6ac3ab43df1e97a5385b0d648a464f9ece8c051c5ccc0d',
} as const;

/** مسارات شهادة FROZEN (C06-§4.1: الصفر المطلق). */
export const FROZEN_PATHS = [
  'src/main/services/typesetting/',
  'src/shared/typesetting/',
] as const;

/** الإضافات المسموح بها وحدها داخل typesetting (نافذتا الهبوط الموثقتان):
 *  P16-E06: computeTextLayout.ts (قناة text:layout) · P17-R1: computeEffectsRender.ts
 *  (قناة fx:v1 — قرار المالك D3: ملف جديد بنمط computeTextLayout لا يكسر البصمات). */
export const FROZEN_ALLOWED_ADDITIONS = [
  'src/main/services/typesetting/computeTextLayout.ts',
  'src/main/services/typesetting/computeEffectsRender.ts',
] as const;

/** التعديلات المسموح بها وحدها داخل typesetting (نوافذ الهبوط الموثقة):
 *  P17-R1 (قرار المالك D5): fontRegistry.ts إضافتان محضتان list()/readByFamily()
 *  لقناتي fonts:list/fonts:read بلا أي مساس بالمسارات السلوكية
 *  resolve/resolveOrDefault — بسلطة ADR-0019/v8-source-pin relockAuthorization.
 *  P20 (قرار المالك · ADR-0022 — widthAtY بدلالة min-ink): layout.ts (الفاصل
 *  السطري bandInterval + توسيط الكتلة + المسح الهابط بسقف AUTOFIT_MAX_PROBES=64
 *  — عقد C02 §2/التجميد:137) · model.ts (shapeProfile بياناتً في TypesetStyle
 *  يدخل styleHash عبر ...core + autofitProbes على مسار الشكل حصراً + رفع
 *  ENGINE_VERSION إلى stage4-1.6.0) · bubbleShape.ts (widthAtY/bandInterval/
 *  AUTOFIT_MAX_PROBES النقية) · effectPad.ts (effectAwareProfile — الشكل نسبياً
 *  للصندوق بالتناظر المضاد). برهان الحياد السلوكي للأسلاف: هضم كوربوس v8
 *  الكامل (110 إدخالات) فوق المحرك الجديد ≡ الدبوس القديم بالبت 4,003B/69efb49c
 *  (موثق ADR-0022 §إعادة القفل) — وإعادة قفل دبس المصدر في v8-source-pin.json.
 *  P21 (قرار المالك · ADR-0023 — glyph-cache:v1): shaping.ts حصراً — كاش مسارات
 *  الغليفات FIFO 4096 (عقد ADR-0016 §21) داخل glyphPath عند تعيين sizePx
 *  صراحة + حقول الإحصاء/العرض/الإخلاء بلا أي مساس بshape/coverage/fontMetrics/
 *  fontFeatures. برهان الشفافية القاطع: الجناح الكامل 1315 اختباراً أخضر
 *  بالكاش المفعّل بلا تعديل اختبار واحد (K6 6e791344 + بصمات SVG الذهبية
 *  الـ16 + الهضم 4,286B/116d7650 تصمد جميعاً) — لا رفع ENGINE_VERSION (لا
 *  انزياح مخرجات تحت مفتاح قائم — معيار ADR-0017/0018). */
export const FROZEN_ALLOWED_MODIFICATIONS = [
  'src/main/services/typesetting/fontRegistry.ts',
  // نافذة P20/ADR-0022 (widthAtY):
  'src/main/services/typesetting/layout.ts',
  'src/shared/typesetting/model.ts',
  'src/shared/typesetting/bubbleShape.ts',
  'src/shared/typesetting/effectPad.ts',
  // نافذة P21/ADR-0023 (glyph-cache:v1):
  'src/main/services/typesetting/shaping.ts',
] as const;

/** ملفات DEPS-OK (C06-§4.1: انغلاق استيرادات المحرك — git pin حرفي). */
export const DEPS_PIN_FILES = [
  'src/shared/domain/types.ts',
  'src/shared/domain/digits.ts',
  'src/shared/domain/unicode.ts',
  'src/shared/domain/validation.ts',
  'src/shared/editor/ballon.ts',
] as const;

/** القنوات القائمة التي لا يجوز مسّها (C06-§4.1: حارس CHANNELS-OK). */
export const CHANNEL_PIN_FILES = [
  'src/main/services/pipeline/runtime.ts',
  'src/main/services/export/exportService.ts',
] as const;

/** مسار الوكيل (C07-§4-8: AGENT-OK — zenithAgent/engineDispatch/agent/**). */
export const AGENT_PIN_PATHS = [
  'src/main/services/agent/',
  'src/main/services/editor/engineDispatch.ts',
] as const;

/** ملف الكوربوس المدبوس (C06-§4.1: CORPUS-PINNED). */
export const CORPUS_FILE = 'tests/fixtures/typography-corpus/corpus.json';

// ─── git (كل الأوامر بcwd = جذر الشجرة) ───

/** ينفّذ أمر git ويعيد stdout (يرمي عند فشل الأمر). */
export function git(args: string[]): string {
  return execFileSync('git', args, {
    cwd: TREE_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** ينفّذ أمر git ويعيد stdout أو null عند الفشل (لأوامر --quiet ذات معنى الخروج). */
export function gitTry(args: string[]): string | null {
  try {
    return git(args);
  } catch {
    return null;
  }
}

/** يعيد true إذا كان أمر git ناجحاً (خروج 0) — نمط git diff --quiet. */
export function gitExitOk(args: string[]): boolean {
  try {
    git(args);
    return true;
  } catch {
    return false;
  }
}

/** أسطر git status --porcelain لpaths معطاة (سطر لكل حالة، أو فارغ). */
export function statusRows(paths: readonly string[]): string[] {
  try {
    const out = git(['status', '--porcelain', '--', ...paths]);
    return out.split('\n').map((s) => s.replace(/\n$/, '')).filter((s) => s.trim().length > 0);
  } catch {
    return [];
  }
}

/** أسطر git diff --name-status BASELINE..HEAD (التغييرات المُدمجة بعد الأساس). */
export function committedRows(paths: readonly string[]): string[] {
  try {
    const out = git([
      'diff', '--name-status', `${BASELINE_COMMIT}..HEAD`, '--', ...paths,
    ]);
    return out.split('\n').filter((s) => s.trim().length > 0);
  } catch {
    return [];
  }
}

/** تفكيك سطر porcelain إلى {xy, path} — يفكّ صيغة إعادة التسمية old -> new. */
export function parseStatusRow(row: string): { xy: string; path: string; raw: string } {
  const xy = row.slice(0, 2);
  let path = row.slice(3).trim();
  const arrow = path.indexOf(' -> ');
  if (arrow >= 0) path = path.slice(arrow + 4);
  return { xy, path, raw: row };
}

// ─── هضم الملفات (نمط hashFile — projectService.ts:795-797) ───

/** sha256 لملف (بالمسار النسبي من جذر الشجرة). */
export function hashTreeFile(rel: string): string | null {
  try {
    return createHash('sha256').update(readFileSync(join(TREE_ROOT, rel))).digest('hex');
  } catch {
    return null;
  }
}

// ─── عرض موحّد ───

/** ترويسة البوابة (خط فاصل + عنوان + معلومات الشجرة). */
export function header(title: string): void {
  const head = git(['rev-parse', '--short', 'HEAD']).trim();
  const dirty = statusRows([]).length > 0 ? ' (شجرة العمل فيها صفوف غير مدمجة)' : '';
  console.log('────────────────────────────────────────────────────────────────');
  console.log(`${title}`);
  console.log(`الشجرة: ${TREE_ROOT} @ ${head}${dirty}`);
  console.log(`الأساس: ${BASELINE_COMMIT.slice(0, 7)} (v8-baseline.json — hatchery/D05)`);
}

/** سطر الحكم الختامي + ضبط خرج العملية (0 = OK · 1 = FAIL). */
export function verdict(name: string, ok: boolean, detail: string = ''): number {
  console.log(`\n▶ ${name}: ${ok ? 'OK' : 'FAIL'}${detail ? ' — ' + detail : ''}`);
  return ok ? 0 : 1;
}

/** تعليمات ناجحة/فاشلة مبسطة. */
export function check(label: string, ok: boolean, note: string = ''): boolean {
  console.log(`  ${ok ? '✓' : '✗'} ${label}${note ? ' — ' + note : ''}`);
  return ok;
}
