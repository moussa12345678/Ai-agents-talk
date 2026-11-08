// PHASE 07 — مسبار التكافؤ المزدوج (انتقالي: يُحذف بعد الاعتماد البصري في PHASE 09)
// يقارن الخوارزمية القديمة (UAX#9-lite — نسخة حرفية من bidi.ts @ d133788) بالمحرك
// الجديد (غلاف bidi-js). القرار المجمد (P04-A05): «أعد أساس الـcorpus إلى حقيقة
// bidi-js عبر مسبار فروق ثنائي التنفيذ». الفروق مسموحة فقط في القائمة البيضاء
// أدناه، وكل فرق فيها مقيَّد بتوكيد صلب على الحقيقة الجديدة (لا تقريراً فقط).
import { describe, expect, it } from 'vitest';
import { splitRuns, visualRuns } from '@main/services/typesetting/bidi';
import { resolveW1Classes } from '@shared/domain/unicode';
import type { BidiRun } from '@shared/typesetting/model';

// ─── الخوارزمية القديمة — نسخة حرفية (charClass + splitRuns من d133788) ──────
const RTL_RANGES: [number, number][] = [
  [0x0590, 0x05ff], [0x0600, 0x06ff], [0x0700, 0x074f], [0x0750, 0x077f],
  [0x0860, 0x08ff], [0xfb50, 0xfdff], [0xfe70, 0xfeff],
];

function charClassLegacy(ch: string): 'R' | 'L' | 'N' {
  const c = ch.codePointAt(0) ?? 0;
  if (/\p{M}/u.test(ch)) return 'N';
  if (
    (c >= 0x30 && c <= 0x39) ||
    (c >= 0x0660 && c <= 0x0669) ||
    (c >= 0x06f0 && c <= 0x06f9) ||
    c === 0x066b ||
    c === 0x066c
  )
    return 'L';
  for (const [lo, hi] of RTL_RANGES) if (c >= lo && c <= hi) return 'R';
  if (/\p{L}/u.test(ch)) return 'L';
  return 'N';
}

function splitRunsLegacy(line: string, base: 'rtl' | 'ltr' = 'rtl', offset = 0): BidiRun[] {
  const chars = [...line];
  const rawClasses = chars.map(charClassLegacy);
  const classes = resolveW1Classes(chars, rawClasses, base);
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
      let j = i;
      while (j < chars.length && classes[j] === 'N') j++;
      runs.push({ text: chars.slice(i, j).join(''), dir: base, start: offset + u16[i]! });
      i = j;
      continue;
    }
    let k = i;
    while (k < chars.length && classes[k] === 'N') k++;
    if (k > i && k < chars.length && (classes[k] === 'R' ? 'rtl' : 'ltr') !== base) {
      runs.push({ text: chars.slice(i, k).join(''), dir: base, start: offset + u16[i]! });
      i = k;
      continue;
    }
    const strongAt = k < chars.length ? classes[k]! : base === 'rtl' ? 'R' : 'L';
    const dir: 'rtl' | 'ltr' = strongAt === 'R' ? 'rtl' : 'ltr';
    let j = k;
    while (j < chars.length) {
      const cj = classes[j]!;
      if (cj === 'N') {
        let m = j;
        while (m < chars.length && classes[m] === 'N') m++;
        const nextDir: 'rtl' | 'ltr' | null = m < chars.length ? (classes[m] === 'R' ? 'rtl' : 'ltr') : null;
        if (nextDir === null) {
          if (dir === base) j = m;
          break;
        }
        if (nextDir === dir || base === dir) {
          j = m;
          continue;
        }
        break;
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
  const merged: BidiRun[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && last.dir === r.dir) last.text += r.text;
    else merged.push({ ...r });
  }
  return merged;
}

// ─── المتنوعة: كل مثبتات الاختبارات الحالية + مسبار S4-009 + متجهات UAX#9 ────
interface DiffCase {
  id: string;
  text: string;
  base: 'rtl' | 'ltr';
  /** فرق معروف ومسوَّغ (إعادة أساس): الحقيقة الجديدة الصلبة */
  truth?: [number, 'rtl' | 'ltr', string][];
}

const CASES: DiffCase[] = [
  // corpus T1-01..12 (جميعها باقية كما هي — تحقق المسبار أعلاه)
  { id: 'T1-01', text: 'مرحبا بالعالم', base: 'rtl' },
  { id: 'T1-02', text: 'hello world', base: 'rtl' },
  { id: 'T1-03', text: '٣٫١٤', base: 'rtl' },
  { id: 'T1-04', text: '١٬٢٣٤', base: 'rtl' },
  { id: 'T1-05', text: '(mixed) نص', base: 'rtl' },
  { id: 'T1-06', text: 'نص (mixed)', base: 'rtl' },
  { id: 'T1-07', text: 'الإجابة هي 42', base: 'rtl' },
  { id: 'T1-08', text: 'price: $5 فقط', base: 'rtl' },
  { id: 'T1-09', text: '«اقتباس»', base: 'rtl' },
  { id: 'T1-10', text: '123ABC', base: 'rtl' },
  { id: 'T1-11', text: '--- نص', base: 'rtl' },
  { id: 'T1-12', text: '(نص)', base: 'rtl' },
  // مثبتات bidi.test / graphemes / r4 / cluster-map
  { id: 'PIN-mixed', text: 'عربيabc 123', base: 'rtl' },
  { id: 'PIN-both-bases', text: 'عربيabc', base: 'rtl' },
  { id: 'PIN-both-bases-l', text: 'عربيabc', base: 'ltr' },
  { id: 'PIN-digits', text: 'الفصل 123 من 456', base: 'rtl' },
  { id: 'PIN-pure', text: 'مرحبا بالعالم', base: 'rtl' },
  { id: 'PIN-tricky1', text: '!!! ??? …...', base: 'rtl' },
  { id: 'PIN-tricky2', text: 'a b c', base: 'rtl' },
  { id: 'PIN-tricky3', text: ' فاصلة بداية', base: 'rtl' },
  { id: 'PIN-tricky4', text: 'نص 1 و 2 و 3', base: 'rtl' },
  { id: 'PIN-tricky5', text: 'مختلط (mixed) نص', base: 'rtl' },
  { id: 'PIN-w1-a', text: 'ab\u0301\u0301ع', base: 'rtl' },
  { id: 'PIN-w1-b', text: 'c\u064Fabc', base: 'rtl' },
  { id: 'PIN-w1-c', text: 'abc\u0301 عربي', base: 'rtl' },
  { id: 'PIN-w1-d', text: 'ا\u064Fbc', base: 'rtl' },
  { id: 'PIN-r4-a', text: 'abc عربي', base: 'rtl' },
  { id: 'PIN-r4-b', text: 'قال (ok) ثم', base: 'rtl' },
  { id: 'PIN-astral', text: '😀abc', base: 'rtl' },
  { id: 'PIN-astral2', text: 'نص 😀 نص', base: 'rtl' },
  { id: 'PIN-astral3', text: 'a😀b', base: 'rtl' },
  { id: 'PIN-astral4', text: '𝐀abc', base: 'rtl' },
  { id: 'PIN-parity', text: 'abc١٢٣', base: 'ltr' },
  { id: 'PIN-percent', text: 'خصم 100%', base: 'rtl' },
  { id: 'PIN-neutrals', text: '!!! ??? …...', base: 'ltr' },
  { id: 'PIN-neutral-ltr', text: '!!! نص', base: 'ltr' },
  { id: 'PIN-060c-word', text: 'ا،ب', base: 'rtl' },
  { id: 'PIN-l1', text: 'مرحبا 123 ', base: 'rtl' },
  { id: 'PIN-single', text: 'س', base: 'rtl' },
  { id: 'PIN-latin-single', text: 'a', base: 'rtl' },
  // ── القائمة البيضاء: فروق معروفة، كلٌّ منها إصلاح انحراف UAX#9 قديم ──
  {
    id: 'DIFF-X-isolates',
    text: '⁦hi!!!⁩ نص',
    base: 'rtl',
    truth: [
      [0, 'rtl', '⁦'],
      [1, 'ltr', 'hi!!!'],
      [6, 'rtl', '⁩ نص'],
    ],
  },
  {
    id: 'DIFF-S4-009-mixed-AN-EN',
    text: 'السعر ١٢٣٫٤٥ / 123.45',
    base: 'rtl',
    truth: [
      [0, 'rtl', 'السعر '],
      [6, 'ltr', '١٢٣٫٤٥'],
      [12, 'rtl', ' / '],
      [15, 'ltr', '123.45'],
    ],
  },
  { id: 'DIFF-060C-CS', text: '٣،٥', base: 'rtl', truth: [[0, 'ltr', '٣،٥']] },
  {
    id: 'DIFF-N0-ltr',
    text: 'مرحبا (عربي) world',
    base: 'ltr',
    truth: [
      [0, 'rtl', 'مرحبا (عربي)'],
      [12, 'ltr', ' world'],
    ],
  },
  {
    id: 'DIFF-N1-EN-acts-R',
    text: 'مرحبا 123',
    base: 'ltr',
    truth: [
      [0, 'rtl', 'مرحبا '],
      [6, 'ltr', '123'],
    ],
  },
  {
    id: 'DIFF-phone-groups',
    text: '٩٦٦ ١٢ ٣٤٥ ٦٧٨٩',
    base: 'rtl',
    truth: [
      [0, 'ltr', '٩٦٦'],
      [3, 'rtl', ' '],
      [4, 'ltr', '١٢'],
      [6, 'rtl', ' '],
      [7, 'ltr', '٣٤٥'],
      [10, 'rtl', ' '],
      [11, 'ltr', '٦٧٨٩'],
    ],
  },
  {
    id: 'DIFF-W5-percent',
    text: '100% زيادة',
    base: 'rtl',
    truth: [
      [0, 'ltr', '100%'],
      [4, 'rtl', ' زيادة'],
    ],
  },
];

/** تطبيع للمقارنة العادلة: دمج المتجاورات بنفس الاتجاه (كلا المحركين مدمج أصلاً — حارس) */
function norm(runs: BidiRun[]): { start: number; dir: 'rtl' | 'ltr'; text: string }[] {
  const out: { start: number; dir: 'rtl' | 'ltr'; text: string }[] = [];
  for (const r of runs) {
    const last = out[out.length - 1];
    if (last && last.dir === r.dir && last.start + last.text.length === r.start) last.text += r.text;
    else out.push({ start: r.start, dir: r.dir, text: r.text });
  }
  return out;
}

describe('PHASE 07: مسبار التكافؤ المزدوج (UAX#9-lite القديم ↔ bidi-js الجديد)', () => {
  it('كل المتجهات تحقق ثوابت البنية تحت المحرك الجديد (اتحاد/تغطية/حدود نقاط الترميز)', () => {
    for (const c of CASES) {
      const runs = splitRuns(c.text, c.base);
      expect(runs.map((r) => r.text).join(''), c.id).toBe(c.text);
      let prev = 0;
      for (const r of runs) {
        expect(r.start, c.id).toBe(prev); // متلاصقة من البداية
        const cu = c.text.charCodeAt(r.start);
        expect(cu < 0xdc00 || cu > 0xdfff, `${c.id}: حد داخل زوج فضائي`).toBe(true);
        prev = r.start + r.text.length;
      }
      expect(prev, c.id).toBe(c.text.length);
    }
  });

  it('الفروق محصورة في القائمة البيضاء وكل فرق يطابق حقيقة UAX#9 الجديدة (وإلا فشل)', () => {
    const report: string[] = [];
    for (const c of CASES) {
      const old = norm(splitRunsLegacy(c.text, c.base));
      const neu = norm(splitRuns(c.text, c.base));
      const same = JSON.stringify(old) === JSON.stringify(neu);
      if (c.truth) {
        // فرق مُسوَّغ: الجديد يطابق الحقيقة الصلبة، والقديم يخالفها فعلاً (إعادة أساس حقيقية)
        expect(neu, c.id).toEqual(c.truth.map(([start, dir, text]) => ({ start, dir, text })));
        expect(same, `${c.id}: يجب أن يكون فرقاً فعلياً عن القديم`).toBe(false);
        report.push(`${c.id}: DIFF (مُسوَّغ)`);
      } else {
        expect(same, `${c.id}: فرق غير متوقع خارج القائمة البيضاء — قديم=[${JSON.stringify(old)}] جديد=[${JSON.stringify(neu)}]`).toBe(true);
        report.push(`${c.id}: SAME`);
      }
    }
    // جدول الحكم — يُؤرشف في تقرير المرحلة
    expect(report.filter((r) => r.includes('DIFF'))).toHaveLength(7);
  });

  it('visualRuns: فرق وحيد مُسوَّغ — سطر غالب عربي تحت أساس LTR (المستويات كلها ≥1 تُعكس)', () => {
    // القديم كان يعرضه بالهوية (قراءة معكوسة)؛ الجديد يعكسه فيبقى ترتيب القراءة سليماً
    expect(visualRuns('نص 1 و 2 و 3', 'ltr').map((r) => r.start)).toEqual([11, 8, 7, 4, 3, 0]);
    const oldVisual = splitRunsLegacy('نص 1 و 2 و 3', 'ltr'); // الهوية — القديم
    expect(oldVisual.map((r) => r.start)).toEqual([0, 2, 5, 6, 9, 10]);
    // وبقية المتجهات البصرية متطابقة في الترتيب (تحقق عيّنة)
    for (const [text, base] of [
      ['عربيabc', 'rtl'],
      ['عربيabc', 'ltr'],
      ['الفصل 123 من 456', 'rtl'],
      ['مرحبا بالعالم', 'rtl'],
      ['😀abc', 'rtl'],
    ] as const) {
      const newV = visualRuns(text, base).map((r) => [r.start, r.dir]);
      const oldV = [...splitRunsLegacy(text, base)].reverse().map((r) => [r.start, r.dir] as [number, 'rtl' | 'ltr']);
      expect(newV, `${text}/${base}`).toEqual(base === 'rtl' ? oldV : [...splitRunsLegacy(text, base)].map((r) => [r.start, r.dir] as [number, 'rtl' | 'ltr']));
    }
  });
});
