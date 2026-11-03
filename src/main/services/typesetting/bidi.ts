// BidiService — تقسيم اتجاهي UAX#9-lite + إعادة ترتيب بصرية (ADR-0006)
// استراتيجية (نمط Koharu): لف الكلمات على النص المنطقي، ثم لكل سطر: تقسيم runs
// ثابتة الاتجاه، تشكيل كل run باتجاهه (setDirection)، إعادة ترتيب L2 للسطر.
// مراجعة R4: المحايد بين اتجاهين متعاكسين يُحل إلى اتجاه الفقرة (N1/N2-lite).
//
// STAGE 04 · PHASE 05: BidiRun.start صار فهرس UTF-16 مطلقاً في النص المنطقي
// (offset اختياري لكل سطر) — كان نسبياً للسطر ويُهدر في layout فتفقد خريطة
// النص↔الغليف (S4-005). الوحدات = UTF-16 code units لتتطابق مع عناقيد HarfBuzz.
// أزيل جدول MIRRORS الميت (S4-015): لا مستهلكات، وHarfBuzz يطبق المرآة بنفسه —
// أي مرآة يدوية مسبقة تنتج مرآة مزدوجة خاطئة.

import type { BidiRun } from '@shared/typesetting/model';
import { resolveW1Classes } from '@shared/domain/unicode';
export type { BidiRun };

const RTL_RANGES: [number, number][] = [
  [0x0590, 0x05ff], // Hebrew
  [0x0600, 0x06ff], // Arabic
  [0x0700, 0x074f], // Syriac
  [0x0750, 0x077f],
  [0x0860, 0x08ff],
  [0xfb50, 0xfdff], // Arabic Presentation Forms-A
  [0xfe70, 0xfeff], // Arabic Presentation Forms-B
];

export function charClass(ch: string): 'R' | 'L' | 'N' {
  const c = ch.codePointAt(0) ?? 0;
  // PHASE 06 (P06-A10/D2): العلامات الممزوجة (Mn/Mc/Me — ومنها الحركات 064B-065F)
  // صنفها UAX#9 = NSM لا R — كانت تلتقطها كتلة 0600-06FF فتعوم كـ run مستقل
  // («cـُabc»: الضمة كانت تنفصل runَ rtl خاصاً). الآن W1 في splitRuns يورّثها صنف قاعدتها.
  if (/\p{M}/u.test(ch)) return 'N';
  // الأرقام أولاً (بما فيها الهندية داخل الكتلة العربية 0660-0669 و06F0-06F9): تعرض LTR
  // P23/PL3-092: ٫ (066B) و ٬ (066C) فاصلا/فاصل آلاف الأرقام العربية صنفهما UAX#9 = AN
  // (ليسا R) — تصنيفهما R كان يكسر الرقم: «٣٫١٤» يعرض «١٤٫٣» أي 14.3!
  if (
    (c >= 0x30 && c <= 0x39) ||
    (c >= 0x0660 && c <= 0x0669) ||
    (c >= 0x06f0 && c <= 0x06f9) ||
    c === 0x066b ||
    c === 0x066c
  )
    return 'L';
  for (const [lo, hi] of RTL_RANGES) if (c >= lo && c <= hi) return 'R';
  if (/\p{L}/u.test(ch)) return 'L'; // حروف لاتينية/CJK وغيرها
  return 'N'; // محايد: مسافات، ترقيم
}

/**
 * تقسيم سطر منطقي إلى runs ثابتة الاتجاه.
 * القواعد: الحروف القوية تحدد اتجاه الـ run؛ المحايد اللاحق ينضم للـ run إن كان
 * التالي قوياً بنفس الاتجاه أو كان اتجاه الـ run هو اتجاه الفقرة (N1-lite)؛
 * أما المحايد بين اتجاهين متعاكسين (والأساس مخالف) فيُحل إلى اتجاه الفقرة (N2-lite).
 *
 * @param offset إزاحة بداية السطر (وحدات UTF-16) في النص المنطقي الكامل —
 *               الافتراضي 0؛ معها يكون BidiRun.start مطلقاً لا نسبياً (PHASE 05).
 */
export function splitRuns(line: string, base: 'rtl' | 'ltr' = 'rtl', offset = 0): BidiRun[] {
  const chars = [...line];
  const rawClasses = chars.map(charClass);
  // PHASE 06 · W1/NSM (UAX#9): العلامة الممزوجة ترث صنف ما قبلها (وعند البداية اتجاه الفقرة)
  // — وإلا انقسمت عن قاعدتها عند حد اتجاه متعاكس («abc\u0301 عربي»: العلامة اللاتينية كانت
  // تسقط في run عربي فتنفصل عن قاعدتها — جزء من S4-009)
  const classes = resolveW1Classes(chars, rawClasses, base);
  // إزاحات UTF-16 لكل نقطة ترميز (i => بداية الحرف بوحدات UTF-16 داخل السطر)
  const u16: number[] = [];
  let u = 0;
  for (const ch of chars) {
    u16.push(u);
    u += ch.length;
  }
  const runs: BidiRun[] = [];
  let i = 0;
  while (i < chars.length) {
    if (classes[i] === 'N' && runs.length > 0) {
      // محايد توقف عنده دورة سابقة (بين متعاكسين / نهاية سطر بأساس مخالف) → اتجاه الفقرة
      let j = i;
      while (j < chars.length && classes[j] === 'N') j++;
      runs.push({ text: chars.slice(i, j).join(''), dir: base, start: offset + u16[i]! });
      i = j;
      continue;
    }
    // اتجاه الـ run من أول حرف قوي (أو اتجاه الفقرة لو الكل محايد) — المحايد البادئ يدخل معه
    let k = i;
    while (k < chars.length && classes[k] === 'N') k++;
    // P23/PL3-093 (N2): محايد بداية السطر يُحل مقابل sos = اتجاه الفقرة، لا «أول قوي تالٍ».
    // إن خالف أول قوي تالٍ اتجاه الفقرة فالمحايد محصور بين sos وقوي مخالف → يأخذ اتجاه
    // الفقرة. بدونه: «(mixed) نص» كان يبتلع «(» داخل run لاتيني فتختفي القوس عند العرض.
    if (k > i && k < chars.length && (classes[k] === 'R' ? 'rtl' : 'ltr') !== base) {
      runs.push({ text: chars.slice(i, k).join(''), dir: base, start: offset + u16[i]! });
      i = k;
      continue;
    }
    const strongAt = k < chars.length ? classes[k]! : base === 'rtl' ? 'R' : 'L';
    const dir: 'rtl' | 'ltr' = strongAt === 'R' ? 'rtl' : 'ltr';
    // استهلك الحروف بنفس الاتجاه، وحل المحايد اللاحق وفق N1/N2-lite
    let j = k;
    while (j < chars.length) {
      const cj = classes[j]!;
      if (cj === 'N') {
        let m = j;
        while (m < chars.length && classes[m] === 'N') m++;
        const nextDir: 'rtl' | 'ltr' | null = m < chars.length ? (classes[m] === 'R' ? 'rtl' : 'ltr') : null;
        if (nextDir === null) {
          // نهاية السطر: يتبع اتجاه الفقرة — يُستهلك فقط إن كنا باتجاه الفقرة
          if (dir === base) j = m;
          break; // وإلا يبقى المحايد للدورة الخارجية (اتجاه الفقرة)
        }
        if (nextDir === dir || base === dir) {
          j = m; // امتداد بنفس الاتجاه، أو بين متعاكسين لكن الأساس = اتجاهنا (N1)
          continue;
        }
        break; // بين متعاكسين والأساس مخالف → الدورة الخارجية تحله للأساس
      }
      if ((cj === 'R' ? 'rtl' : 'ltr') === dir) {
        j++;
        continue;
      }
      break;
    }
    runs.push({ text: chars.slice(i, j).join(''), dir, start: offset + u16[i]! });
    i = j;
  }
  // دمج المتجاورات بنفس الاتجاه
  const merged: BidiRun[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && last.dir === r.dir) last.text += r.text;
    else merged.push({ ...r });
  }
  return merged;
}

/**
 * إعادة الترتيب البصرية لسطر (UAX#9 L2-lite): لعنصر أساس RTL تُعكس مراتب runs.
 * الناتج بترتيب الرسم من اليسار إلى اليمين.
 * ملاحظة: مرآة الأقواس لا تُطبَّق يدوياً هنا — HarfBuzz يطبق Bidi Mirroring أثناء التشكيل
 * للـ runs ذات الاتجاه RTL، وأي مرآة يدوية مسبقة ستنتج مرآة مزدوجة خاطئة.
 */
export function visualRuns(line: string, base: 'rtl' | 'ltr' = 'rtl', offset = 0): BidiRun[] {
  const runs = splitRuns(line, base, offset);
  return base === 'rtl' ? [...runs].reverse() : runs;
}

/** لف الكلمات على النص المنطقي (المسافات — صحيح للعربية UAX#14) */
export function wrapWords(text: string, maxWidthPx: number, measure: (s: string) => number): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (measure(candidate) <= maxWidthPx || current === '') {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}
