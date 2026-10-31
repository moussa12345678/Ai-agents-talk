// BidiService — تقسيم اتجاهي UAX#9-lite + إعادة ترتيب بصرية (ADR-0006)
// استراتيجية (نمط Koharu المؤكد): لف الكلمات على النص المنطقي، ثم لكل سطر: تقسيم runs
// ثابتة الاتجاه، تشكيل كل run باتجاهه، إعادة ترتيب L2 للسطر.

export interface BidiRun {
  text: string;
  dir: 'rtl' | 'ltr';
  start: number; // فهرس البداية في السطر المنطقي
}

const RTL_RANGES: [number, number][] = [
  [0x0590, 0x05ff], // Hebrew
  [0x0600, 0x06ff], // Arabic
  [0x0700, 0x074f], // Syriac
  [0x0750, 0x077f],
  [0x0860, 0x08ff],
  [0xfb50, 0xfdff], // Arabic Presentation Forms-A
  [0xfe70, 0xfeff], // Arabic Presentation Forms-B
];

const MIRRORS: Record<string, string> = {
  '(': ')', ')': '(',
  '[': ']', ']': '[',
  '{': '}', '}': '{',
  '<': '>', '>': '<',
  '«': '»', '»': '«',
};
export { MIRRORS }; // لمستخدمات مستقبلية غير HarfBuzz (لا تستخدم مع HB — مرآة مزدوجة)

export function charClass(ch: string): 'R' | 'L' | 'N' {
  const c = ch.codePointAt(0) ?? 0;
  // الأرقام أولاً (بما فيها الهندية داخل الكتلة العربية 0660-0669 و06F0-06F9): تعرض LTR
  if ((c >= 0x30 && c <= 0x39) || (c >= 0x0660 && c <= 0x0669) || (c >= 0x06f0 && c <= 0x06f9)) return 'L';
  for (const [lo, hi] of RTL_RANGES) if (c >= lo && c <= hi) return 'R';
  if (/\p{L}/u.test(ch)) return 'L'; // حروف لاتينية/CJK وغيرها
  return 'N'; // محايد: مسافات، ترقيم
}

/** تقسيم سطر منطقي إلى runs ثابتة الاتجاه (UAX#9-lite)
 *  المنهج: كل run يستهلك حروف اتجاهه + كل المحايد اللاحق حتى أول قوي معاكس
 *  (المحايد ينضم للـ run الحالي دائماً — بذلك لا توجد حلقة تعطل ولا محايد يتيم).
 */
export function splitRuns(line: string, base: 'rtl' | 'ltr' = 'rtl'): BidiRun[] {
  const chars = [...line];
  const classes = chars.map(charClass);
  const runs: BidiRun[] = [];
  let i = 0;
  while (i < chars.length) {
    if (classes[i] === 'N' && runs.length > 0) {
      // محايد في بداية run جديد: ألحقه بالـ run السابق (أدق بصرياً وأبسط)
      const last = runs[runs.length - 1]!;
      let j = i;
      while (j < chars.length && classes[j] === 'N') j++;
      // لو تلا المحايدَ قويٌّ بنفس اتجاه السابق فهو امتداد له، وإلا فهو فاصل يتبع السابق أيضاً في L1-lite
      last.text += chars.slice(i, j).join('');
      i = j;
      continue;
    }
    // اتجاه هذا الـ run من أول حرف قوي (أو أساس الفقرة لو الكل محايد)
    let k = i;
    while (k < chars.length && classes[k] === 'N') k++;
    const strongAt = k < chars.length ? classes[k]! : base === 'rtl' ? 'R' : 'L';
    const dir: 'rtl' | 'ltr' = strongAt === 'R' ? 'rtl' : 'ltr';
    // استهلك: نفس الاتجاه + كل محايد لاحق
    let j = k;
    while (j < chars.length) {
      const cj = classes[j]!;
      if (cj === 'N') {
        j++;
        continue;
      }
      if ((cj === 'R' ? 'rtl' : 'ltr') === dir) {
        j++;
        continue;
      }
      break;
    }
    runs.push({ text: chars.slice(i, j).join(''), dir, start: i });
    i = j;
  }
  // دمج المتجاورات بنفس الاتجاه (المحايد الملحق أنشأ تقطعاً)
  const merged: BidiRun[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && last.dir === r.dir) last.text += r.text;
    else merged.push({ ...r });
  }
  return merged;
}

function dirOfRun(r: BidiRun): 'rtl' | 'ltr' {
  return r.dir;
}
void dirOfRun;

/**
 * إعادة الترتيب البصرية لسطر (UAX#9 L2-lite): لعنصر أساس RTL تُعكس مراتب runs.
 * الناتج بترتيب الرسم من اليسار إلى اليمين.
 * ملاحظة: مرآة الأقواس لا تُطبَّق يدوياً هنا — HarfBuzz يطبق Bidi Mirroring أثناء التشكيل
 * للـ runs ذات الاتجاه RTL، وأي مرآة يدوية مسبقة ستنتج مرآة مزدوجة خاطئة.
 */
export function visualRuns(line: string, base: 'rtl' | 'ltr' = 'rtl'): BidiRun[] {
  const runs = splitRuns(line, base);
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
