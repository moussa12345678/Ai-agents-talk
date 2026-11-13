// البراهين الساكنة بلا شبكة للمحرك التقليدي — STAGE 05 · PHASE 08 (FR-T5-008 · G08)
// صف القبول 9: المحرك التقليدي يعمل محلياً حصراً. تُقرأ نصوص المصدر نفسها (النمط
// النقي من P07/P05): تجميد لمحدِّدات الاستيراد حرفياً (استاتيكية وديناميكية)، وكنس
// denylist على النص الكامل لكل ملفات services/cleaning (يمسك الاستيرادات الديناميكية
// أيضاً)، ولا fetch إطلاقاً، وقانون النقاء (لا node:fs/path ولا sqlite ولا require)،
// وسلسلة إصدار sharp/libvips كخطّاف لذهبية G09، وسلامة الحدود المجمدة.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { TRADITIONAL_BOUNDS } from '@shared/cleaning/traditional';
import { MAX_IMAGE_SIDE_PX } from '@shared/cleaning/geometry';

const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'traditionalEngine.ts');
const CLEANING_SERVICES_DIR = join(process.cwd(), 'src', 'main', 'services', 'cleaning');

/** نص المحرك كاملاً — البرهان الساكن يقرأ الحرف المكتوب لا السلوك. */
const ENGINE_SRC = readFileSync(ENGINE_SOURCE, 'utf8');

/** كل ملفات .ts تحت services/cleaning تكرارياً — الكنس يشمل أي ملف يُضاف مستقبلاً. */
function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTsFiles(p));
    else if (entry.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

// ---------- تجميد استيرادات المحرك ----------
describe('تجميد استيرادات المحرك التقليدي', () => {
  it('import-graph-freeze: المحدِّدات الثلاثة المسموحة حصراً (استاتيكية + ديناميكية) — الانحراف يُدرج المسيئات', () => {
    const ALLOWED: readonly string[] = Object.freeze([
      '../../../shared/cleaning/traditional',
      '../editor/maskOps',
      'sharp',
    ]);
    // الاستاتيكية: بند from '<spec>' يمسك العبارات متعددة الأسطر أيضاً (قيمةً ونوعاً):
    const staticSpecs = [...ENGINE_SRC.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] ?? '');
    // الديناميكية: import('<literal>') — sharp يُحمَّل كسولاً عند أول استخدام:
    const dynamicSpecs = [...ENGINE_SRC.matchAll(/\bimport\s*\(\s*'([^']+)'\s*\)/g)].map((m) => m[1] ?? '');
    const unique = [...new Set([...staticSpecs, ...dynamicSpecs])].sort();
    const offending = unique.filter((s) => !ALLOWED.includes(s));
    expect(
      offending,
      `import-graph drift — offending specifiers [${offending.join(', ')}]; the frozen allowlist is exactly [${ALLOWED.join(', ')}]`,
    ).toEqual([]);
    expect(unique, 'frozen import-specifier allowlist (static + dynamic, sorted unique)').toEqual([...ALLOWED].sort());
    // لا استيراد ديناميكي بمحدِّد متغير يتهرب من الكنس: كل استدعاء import( حرفي:
    const dynamicCallCount = [...ENGINE_SRC.matchAll(/\bimport\s*\(/g)].length;
    expect(dynamicCallCount, 'every dynamic import must use a string literal from the allowlist').toBe(dynamicSpecs.length);
    expect(dynamicSpecs.every((s) => ALLOWED.includes(s))).toBe(true);
  });
});

// ---------- كنس denylist لكل ملفات التنظيف ----------
describe('كنس denylist لكل ملفات services/cleaning', () => {
  it('services-cleaning-denylist: النص الكامل لكل .ts خالٍ من قناة الذكاء — استثناء طبقة وصل P16 الموثقة (تحكيم مركزي 16-11)', () => {
    const DENYLIST: readonly string[] = Object.freeze(['services/ai', 'gateway', 'providerRegistry', 'providers/']);
    // PHASE 16 (S5-006 · تحكيم 16-4): cleanupIpc.ts طبقة توصيل IPC لا محرك
    // تنظيف — وظيفتها تمرير deps السحابية الصريحة (registry+usage كأنواع
    // فقط؛ استيراد عائدة UsageStore النوعي) إلى المحركات للطلب السحابي
    // المصرّح وحده. قانون «التقليدي بلا بوابة» يبقى شهيداً بقوة أكبر:
    // اختبار التكامل cleanup-channels يثبت صفر استدعاءات للبوابة في المسار
    // التقليدي (اصطياد getters حي). المحركات التسعة كلها تبقى داخل الكنس.
    const EXEMPT: readonly string[] = Object.freeze(['cleanupIpc.ts']);
    const files = listTsFiles(CLEANING_SERVICES_DIR).filter(
      (f) => !EXEMPT.includes(f.split(/[\\/]/).pop() ?? f),
    );
    const basenames = files.map((f) => f.split(/[\\/]/).pop() ?? f).sort();
    // الكنس لا يجتاز صمتاً: الملفات الثلاثة المعروفة اليوم يجب أن تكون جميعها مغطاة:
    for (const known of Object.freeze(['cleanupStore.ts', 'maskEditor.ts', 'traditionalEngine.ts'])) {
      expect(basenames, `sweep must cover ${known}`).toContain(known);
    }
    expect(files.length, 'sweep coverage').toBeGreaterThanOrEqual(3);
    // النص الكامل (لا أسطر الاستيراد وحدها) يمسك الاستيرادات الديناميكية أيضاً:
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const banned of DENYLIST) {
        expect(text.includes(banned), `${file} must not contain '${banned}'`).toBe(false);
      }
    }
  });
});

// ---------- نقاء المحرك: بلا شبكة وبلا عقدية ----------
describe('نقاء المحرك التقليدي: بلا شبكة وبلا وحدات عقدية', () => {
  it('zero-fetch: نص المحرك لا يحتوي "fetch(" حرفياً — لا أي نداء شبكي', () => {
    expect(ENGINE_SRC.includes('fetch('), 'traditionalEngine.ts must not call fetch(').toBe(false);
  });

  it('purity-law: لا node:fs ولا node:path ولا better-sqlite3 ولا require( في نص المحرك', () => {
    for (const banned of Object.freeze(['node:fs', 'node:path', 'better-sqlite3', 'require('])) {
      expect(ENGINE_SRC.includes(banned), `traditionalEngine.ts must not contain '${banned}'`).toBe(false);
    }
  });
});

// ---------- سلسلة الإصدار والحدود المجمدة ----------
describe('سلسلة إصدار sharp والحدود المجمدة', () => {
  it('sharp-version-tripwire: sharp 0.35.5 / libvips 8.18.7 — الانجراف يستوجب توليد الذهبية من جديد', async () => {
    // الاستيراد الديناميكي: لا شيء يُحمَّل قبل هذا الاختبار — والنمط أضيق من نوع sharp
    // عمداً: نقرأ حقلَي النسخة حصراً (المفاتيح مثبتة زمن التشغيل لا زمن الأنواع):
    const sharpModule = (await import('sharp')).default as unknown as { versions: { sharp: string; vips: string } };
    const FROZEN: readonly (readonly [string, string, string])[] = Object.freeze([
      ['sharp', sharpModule.versions.sharp, '0.35.5'],
      ['vips', sharpModule.versions.vips, '8.18.7'],
    ]);
    for (const [name, actual, literal] of FROZEN) {
      expect(
        actual,
        `${name}=${String(actual)} — sharp/libvips version drifted — regenerate tests/fixtures/cleaning/traditional-golden.json and re-verify determinism claims`,
      ).toBe(literal);
    }
    expect(FROZEN).toHaveLength(2);
  });

  it('bounds-sanity: maxSide === geometry.MAX_IMAGE_SIDE_PX (12000) — featherRadius [0,100] — patchCountMax 64', () => {
    expect(TRADITIONAL_BOUNDS.maxSide).toBe(MAX_IMAGE_SIDE_PX);
    expect(MAX_IMAGE_SIDE_PX).toBe(12000); // المرساة الحرفية المشتركة مع importService
    expect(TRADITIONAL_BOUNDS.featherRadius).toEqual([0, 100]);
    expect(TRADITIONAL_BOUNDS.patchCountMax).toBe(64);
  });
});
