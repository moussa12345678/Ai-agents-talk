// STAGE 06 · PHASE 02 · L14 (FR-T6-005 · S5-002 · D9-ب) — الحارس المعماري
// ============================================================================
// نص القانون (docs/stage-06/requirements-freeze.md §2/L14): «حارس grep معماري
// يمنع عودة `image: { path` في runtime/agent».
// الدليل: docs/stage-06/acceptance-matrix.md الصف 5 — اختبارات egress-translation-pipeline-*
// قانون الصيانة (نمط originals-invariant): أي ملف .ts/.tsx جديد تحت src/main يدخل
// النطاق تلقائياً بالاجتياح؛ أي إعفاء مستقبلي = تعديل مرئي على EXEMPT_FILES يمر
// بموجات التدقيق (allow-list فارغة عمداً ومعلنة).
// السوابق الحرفية: static-isolation-scan (cleaning-composition-store-path.test.ts:993)
// + stripTsComments مع احترام السلاسل (cleaning-composition-adversarial.test.ts:130)
// + presence-pin ثنائي الاتجاه (cleaning-bubble-cleanup-store-path.test.ts:441).
//
// حدود الحارس الموثقة (تحكيم موجة تدقيق الفازة 02 — V02-2/م1 · V02-3/م2):
// - الـregex يقبض على path كمفتاح من أي رتبة داخل الحرفي الأول (بما فيها
//   `{ data, path }`) لكنه لا يعبر الأقواس المتداخلة ولا يرى المفاتيح المحسوبة
//   أو التوجيه بمتغير — تلك تغطيها دبابيس العدّ أدناه + الاختبارات السلوكية
//   + قاعدة: أي مهايئ مستقبلي يستهلك ImageRef يجب أن يحمل PATH_FORBIDDEN.
// - موقعا ocr/vision-qc مغطيان بدبوس العدّ لا سلوكياً: ترتيب detection-أولاً في
//   الأنبوب يجعل مجساً سلوكياً لهما غير قابل للبناء دون صفحات مزدوجة الوضع
//   (قيد هيكلي موثق — V02-3/م2).
// ============================================================================
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** نزع تعليقات TS مع احترام السلاسل النصية (مرآة M10/K10 — لا إيجابيات كاذبة توثيقية). */
function stripTsComments(src: string): string {
  const out: string[] = [];
  let inBlock = false;
  for (const line of src.split('\n')) {
    let code = '';
    let i = 0;
    let inStr: '"' | "'" | '`' | null = null;
    while (i < line.length) {
      const ch = line[i]!;
      const next = line[i + 1];
      if (inStr !== null) {
        code += ch;
        if (ch === '\\' && next !== undefined) {
          code += next;
          i += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
        i += 1;
        continue;
      }
      if (!inBlock && (ch === '"' || ch === "'" || ch === '`')) {
        inStr = ch;
        code += ch;
        i += 1;
        continue;
      }
      if (!inBlock && ch === '/' && next === '/') break;
      if (!inBlock && ch === '/' && next === '*') {
        inBlock = true;
        i += 2;
        continue;
      }
      if (inBlock && ch === '*' && next === '/') {
        inBlock = false;
        i += 2;
        continue;
      }
      if (!inBlock) code += ch;
      i += 1;
    }
    out.push(code);
  }
  return out.join('\n');
}

/**
 * الحرفي المحظور: `image: { …path…` — path كمفتاح من أي رتبة داخل الحرفي الأول
 * (يشمل `image: { path:` · `image:{path:` · متعدد الأسطر · المفتاح المقتبس
 * 'path'/"path" · `{ data, path }`). لا يلتقط image: { data … } الشرعية ولا
 * image: { width … } (maskOps) ولا pathname/paths (يتطلب : أو , أو } بعد path)
 * ولا يعبر الأقواس المتداخلة (الحد الموثق أعلاه).
 */
const IMAGE_PATH_LITERAL = /\bimage\s*:\s*\{[^{}]*?['"`]?path['"`]?\s*(?::|,|\})/g;

/**
 * قائمة الإعفاء — فارغة عمداً ومعلنة: التصريح الشرعي الوحيد للحقل (نوع مصنوع
 * التنظيف InpaintingResultEntity) يسكن src/shared/cleaning/model.ts خارج نطاق
 * src/main فيخرج بحدّ النطاق لا بالإعفاء؛ والقارئ المحتوى نفسه يستقبل path كمعامل
 * دالة لا كحرفي كائن. أي حاجة مستقبلية مشروعة = diff مرئي هنا يمر بموجات التدقيق.
 */
const EXEMPT_FILES: string[] = [];

/** اجتياح تعاقدي لكل ملفات TypeScript تحت src/main (نمط collectTmpDebris). */
function* walkTs(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walkTs(p);
    else if (e.name.endsWith('.ts') || e.name.endsWith('.tsx')) yield p;
  }
}

const SRC_MAIN = join(process.cwd(), 'src', 'main');

describe('egress-translation-pipeline-static-guard — L14/FR-T6-005 (S5-002)', () => {
  it('egress-translation-pipeline-static-guard: لا image:{path} في أي مصدر src/main — كل قراءة AI-bound عبر readImageRefContained', () => {
    const hits: string[] = [];
    for (const abs of walkTs(SRC_MAIN)) {
      const rel = abs.slice(process.cwd().length + 1);
      if (EXEMPT_FILES.includes(rel)) continue;
      const code = stripTsComments(readFileSync(abs, 'utf8'));
      for (const m of code.matchAll(IMAGE_PATH_LITERAL)) {
        const lineNo = code.slice(0, m.index!).split('\n').length;
        hits.push(`${rel}:${lineNo}: ${m[0]}`);
      }
    }
    expect(
      hits,
      `L14/FR-T6-005 (S5-002): الحرفي المحظور image:{path} عاد إلى src/main — كل قراءة AI-bound يجب أن تمر عبر readImageRefContained وتمرر image:{data} بايتات فقط (docs/stage-06/requirements-freeze.md §2/L14):\n${hits.join('\n')}`,
    ).toEqual([]);
  });

  it('contained-reader-wired-pin: القارئ الموحد موصول بعدد مواقعه في الملفات الثلاثة الحاملة للصور وكل المهايئات ترفض المسار (PATH_FORBIDDEN)', () => {
    const runtimeSrc = readFileSync(join(SRC_MAIN, 'services', 'pipeline', 'runtime.ts'), 'utf8');
    const agentSrc = readFileSync(join(SRC_MAIN, 'services', 'agent', 'zenithAgent.ts'), 'utf8');
    const orchestratorSrc = readFileSync(join(SRC_MAIN, 'services', 'ai', 'cleaningInpaint.ts'), 'utf8');
    const openaiCompatSrc = readFileSync(join(SRC_MAIN, 'services', 'ai', 'providers', 'openaiCompat.ts'), 'utf8');
    const inpaintAdaptersSrc = readFileSync(join(SRC_MAIN, 'services', 'ai', 'providers', 'inpaintingAdapters.ts'), 'utf8');
    const mockSrc = readFileSync(join(SRC_MAIN, 'services', 'ai', 'providers', 'mock.ts'), 'utf8');
    // الوجه الإيجابي — دبابيس عدّ (V02-3/م2): إرجاع أي موقع منفرد إلى القراءة الخام
    // يُسقط الدبوس حتى لو أفلت من grep (لا حرفي image:{path في الشكل القديم للqc)
    expect((runtimeSrc.match(/readImageRefContained\(/g) ?? []).length, 'عدد مواقع القارئ في runtime.ts انكسر (المتوقع 2: detection/ocr — موقع vision-qc أزيل بالمفتش المحلي P09/FR-T6-007 · S6-K)').toBe(2);
    expect((agentSrc.match(/readImageRefContained\(/g) ?? []).length, 'عدد مواقع القارئ في zenithAgent.ts انكسر (المتوقع 1)').toBe(1);
    expect((orchestratorSrc.match(/readImageRefContained\(/g) ?? []).length, 'عدد مواقع القارئ في cleaningInpaint.ts انكسر (المتوقع 2: image+mask)').toBe(2);
    // الوجه السلبي: كل مهايئ يستلم صورة يرفض المسار حرفياً (اتحاد مغلق — V02-1/م1)
    expect(openaiCompatSrc.includes('PATH_FORBIDDEN'), 'مهايئ openaiCompat لا يرفض المسار حرفياً').toBe(true);
    expect(inpaintAdaptersSrc.includes('PATH_FORBIDDEN'), 'مهايئات الترميم لا ترفض المسار حرفياً').toBe(true);
    expect(mockSrc.includes('PATH_FORBIDDEN'), 'المزود الوهمي لا يرفض المسار حرفياً').toBe(true);
    // عدّ بوابات الوهمي الأربع على المصدر المنزوع التعليقات (detect/recognize/inpaint/inspect)
    // — الاتحاد كامل لا inpaint وحدها (V02-1/م1)
    const mockCode = stripTsComments(mockSrc);
    expect((mockCode.match(/PATH_FORBIDDEN/g) ?? []).length, 'بوابات PATH_FORBIDDEN في الوهمي انكسرت (المتوقع 4: detect/recognize/inpaint/inspect)').toBe(4);
  });
});
