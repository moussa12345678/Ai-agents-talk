// ثابت الغلاف visualRuns ≡ L2 — الكناري الدائم لمبرهنة AN+EN
// PHASE 15 = FR-T4-011 (Mixed script) · الوكيل P15-G05 · التصميم: P15-C03 §3-بند5
// --------------------------------------------------------------------------------
// المبرهنة المحروسة (P15-C03 §1 — جوهر نص ADR-0017 §الترتيب): EN وAN متساويان
// المستوى بنيوياً داخل أي سياق تضمين واحد — I2 (سياق فردي e): كلاهما e+1،
// I1 (سياق زوجي e): كلاهما e+2؛ W2 محايدة المستوى (تحويل صنف داخل الصورة
// نفسها)؛ W7 وحدها تكسر المساواة في السياق الزوجي (تُبقي EN عند e بينما AN
// عند e+2) — بلا ممر فردي يفصلهما تلقائياً (I1 يمنح e+1 لقوي R وحده).
// النتيجة العملية: دمج الزمامية (levels[i]&1) في splitRuns (مستهلك القياس
// measure) آمن، وvisualRuns (مستهلك الرسم layout.ts:389) L2-تام حتى في فئة
// الاستثناء — أثرها قياسي (kerning عبر حدّ غير مرئي) لا بصري.
//
// هذا الملف = البند 5 من طقم كناريات المرحلة (C03 §3): «ثابت الغلاف
// visualRuns ≡ getReorderedIndices كاختبار دائم». الثابت بصيغته النهائية:
//
//   لكل نص وأساس: سلسلة عرض كتل visualRuns — كل كتلة تُقرأ باتجاهها
//   (rtl = عكس محارفها) — تساوي حرفياً السلسلة البصرية المرجعية من
//   bidi-js.getReorderedIndices (L2 التام، بلا مرآة — المرآة مسؤولية HarfBuzz).
//
// منطق الفحص الآلي منقول حرفياً من مسبار P15-A01 («عرض الكتل = المرجع» —
// 19/19 متطابقة) وP15-C03 (35/35 PASS). البطارية: حالات A01
// (أ·ب·ج·د1·د2·هـ·و·Q1..Q5·ز1..ز6) + متجهات C03 العدائية (A4/A5/A9) +
// إدخالات كوربوس v8 (T1-19/20/21/24) + النص الجامع F06 — كل حالة تُدار
// بأساس rtl وأساس ltr معاً (السياق الزوجي هو الفرع الأهم للمبرهنة).
//
// لماذا يحرس هذا الكناري المبرهنة: الثابت يقيس النتيجة التشغيلية للمبرهنة
// كاملة (I1/I2 + W2/W7 + N + L2) على متجهات عدائية في كل تشغيلة اختبار،
// بمرجع مستقل (bidi-js مباشرة، لا عبر الغلاف) — فأي انحراف مستقبلي (ترقية
// bidi-js، تحصين splitRuns، أو مسّ المنطقة المجمدة ADR-0016) يكسر المساواة
// المرجعية ويُفشل الاختبار قبل أن يفسد عرض واحد على الشاشة. الجملة التي
// يستشهد بها ADR-0017 §التثبيت: «ترتيب AN+EN مثبَّت بثابت غلاف دائم:
// visualRuns ≡ L2 عبر بطارية عدائية (tests/unit/bidi-l2-invariant.test.ts)
// — يعمل فوق الشجرة غير المطعَّمة، ويظل صمّام الأمان بعد أي غرس لاحق.»
//
// حارس صلاحية المرجع: نصوص البطارية كلها خالية من المحارف التي يعدّلها قناع
// maskAstral (أزواج فضائية/ضوابط 202A–202E المهملة) — فالمرجع الخام من
// bidi-js هو حرفياً مدخل الخدمة (منهجية A01 نفسها). أي حالة جديدة تحمل تلك
// المحارف تُفشل الحارس أولاً: وسِّع العتاد بمرجع قناعي مكافئ أو نقِّ الحالة.
//
// الاستثناءات المقيسة (فئة W7/I1 الزوجية — C03 §1.3): طقم (حالة×أساس) الذي
// يحمل فيه splitRuns run رقمياً غير-متجانس المستوى مثبت في EXCEPTIONS أدناه
// (قياس أرضي على bidi-js 1.1.0). أي انزياح في الطقم = تغيّر سلوك I1/I2/W7
// ⇒ يوجب إعادة التحقق ضد الكوربوس قبل قبول الترقية — هذا تعمّد، لا هشاشة.
import { describe, expect, it } from 'vitest';
import bidiFactory from 'bidi-js';
import { charTypeName, splitRuns, visualRuns } from '@main/services/typesetting/bidi';
import type { BidiRun } from '@main/services/typesetting/bidi';

// ── العتاد المرجعي — منطق مسبار P15-A01 حرفياً («عرض الكتل = المرجع») ──────────
/** المحلّل المرجعي المستقل عن الغلاف — نفس نسخة bidi-js التي يستوردها bidi.ts */
const bidi = bidiFactory();

type Base = 'rtl' | 'ltr';
const BASES: readonly Base[] = ['rtl', 'ltr'];

/** محارف العزل المستعملة في البطارية (تُحترم حرفياً من bidi-js — قواعد X) */
const ISO = { LRI: '\u2066', RLI: '\u2067', PDI: '\u2069' } as const;

/** المحارف التي يعدّلها قناع maskAstral — وجودها يُبطل صلاحية المرجع الخام */
const MASK_AFFECTS = /[\uD800-\uDFFF\u202A-\u202E]/;

/** عرض كتل بصرية كما يستهلكها layoutLine: كل كتلة تُقرأ باتجاهها (rtl = عكس محارفها) */
function renderBlocks(runs: BidiRun[]): string {
  return runs.map((r) => (r.dir === 'rtl' ? [...r.text].reverse().join('') : r.text)).join('');
}

/** السلسلة البصرية المرجعية: L2 التام عبر getReorderedIndices (بلا مرآة) */
function referenceL2(text: string, base: Base): string {
  const res = bidi.getEmbeddingLevels(text, base);
  return bidi
    .getReorderedIndices(text, res)
    .map((i) => text[i]!)
    .join('');
}

// ── البطارية (26 حالة) ─────────────────────────────────────────────────────────
interface CaseSpec {
  id: string;
  text: string;
}

const CASES: readonly CaseSpec[] = [
  // المختلطة الأساسية (A01 أ/ب/ج/و)
  { id: 'أ', text: 'السعر ١٢٣٫٤٥ / 123.45 دولار' },
  { id: 'ب', text: 'راجع example.com للمزيد' },
  { id: 'ج', text: 'قال: «مرحباً»، ثم سأل؛ هل أنت مستعد؟' },
  { id: 'و', text: 'رقم ١٢٣ ثم 456 بعده' },
  // أرقام AN/EN — قلب المبرهنة (Q1/Q2/Q3 من A01 + T1-19/20/21 من كوربوس v8)
  { id: 'Q1', text: 'שלום 456' },
  { id: 'Q2', text: 'שלום456١٢٣' },
  { id: 'Q3', text: 'راجع HTML5٥٠٠ اليوم' },
  { id: 'T1-19', text: '١٢٣456' },
  { id: 'T1-20', text: '456١٢٣' },
  { id: 'T1-21', text: '١٢٣٫٤٥ / 123.45' },
  // الاستثناء الموثق (C03 §1.3 — W7/I1 في السياق الزوجي + ممر A9)
  { id: 'Q4', text: 'א 123abc' },
  { id: 'Q5', text: `نص ${ISO.LRI}א 123abc${ISO.PDI} نص` },
  { id: 'A4', text: 'abc123٤٥٦' },
  { id: 'A5', text: '٤٥٦123abc' },
  { id: 'A9', text: 'abc א123' },
  // العوازل (د1/د2 من A01 + T1-24 من كوربوس v8)
  { id: 'د1', text: `نص ${ISO.LRI}LTR seg${ISO.PDI} عربي` },
  { id: 'د2', text: `أ ${ISO.LRI}ب ${ISO.RLI}deep${ISO.PDI} ج${ISO.PDI} د` },
  { id: 'T1-24', text: `١٢٣ ${ISO.RLI}٧٨٩ ${ISO.LRI}456${ISO.PDI}${ISO.PDI}` },
  // CJK (هـ من A01 + F06 الجامع السداسي المكونات)
  { id: 'هـ', text: 'عربي 你好世界 عربي' },
  { id: 'F06', text: 'السعر 42 و ١٢٣٫٥ ثم «你好» — كلمة mixed!' },
  // الحواف (ز1..ز6 من A01 — الفارغة والعوازل اليتيمة)
  { id: 'ز1', text: '' },
  { id: 'ز2', text: ISO.LRI },
  { id: 'ز3', text: ISO.PDI },
  { id: 'ز4', text: `نص ${ISO.LRI}بلا إغلاق` },
  { id: 'ز5', text: `عربي ${ISO.PDI} نص` },
  { id: 'ز6', text: `${ISO.LRI}${ISO.PDI}` },
];

const byId = (id: string): CaseSpec => {
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(`حالة غير معروفة: ${id}`);
  return c;
};
const family = (...ids: string[]): readonly CaseSpec[] => ids.map(byId);

const F_BASIC = family('أ', 'ب', 'ج', 'و');
const F_NUMERIC = family('Q1', 'Q2', 'Q3', 'T1-19', 'T1-20', 'T1-21');
const F_EXCEPTION = family('Q4', 'Q5', 'A4', 'A5', 'A9');
const F_ISOLATE = family('د1', 'د2', 'T1-24');
const F_CJK = family('هـ', 'F06');
const F_ORPHAN = family('ز2', 'ز3', 'ز4', 'ز5', 'ز6');

// ── الاستثناءات المقيسة (bidi-js 1.1.0) — فئة W7/I1 الزوجية الموثقة ───────────
// الـ(حالة×أساس) التي يحمل فيها splitRuns run رقمياً غير-متجانس المستوى: EN خرج
// من عصبة AN لأن قوياً من L (محرفاً صريحاً أو sos عند بداية سياق زوجي) سبقه
// بلا R/AL بينهما. تحت rtl لا يقع ذلك إلا عبر سياق عزل زوجي داخلي (Q5)؛ تحت
// ltr يقع عبر sos=L لكل EN لم يسبقه R/AL (الطقم المقيس التسعة أدناه).
const EXCEPTIONS: ReadonlySet<string> = new Set([
  'Q3/ltr',
  'T1-19/ltr',
  'T1-20/ltr',
  'T1-21/ltr',
  'Q4/ltr',
  'Q5/rtl',
  'Q5/ltr',
  'A4/ltr',
  'A5/ltr',
  'T1-24/ltr',
]);

// ── الفاحصوص ──────────────────────────────────────────────────────────────────
/** الثابت الرئيسي: عرض كتل visualRuns ≡ مرجع L2 — لكل (حالة × أساس) */
function expectInvariant(c: CaseSpec, base: Base): void {
  // حارس صلاحية المرجع أولاً: القناع = الهوية وإلا فالمقارنة تقيس قناعاً وهمياً
  expect(
    MASK_AFFECTS.test(c.text),
    `${c.id}: الحالة تحوي محارف يعدّلها قناع maskAstral — المرجع الخام غير صالح`,
  ).toBe(false);
  expect(
    renderBlocks(visualRuns(c.text, base)),
    `${c.id}/${base}: عرض كتل visualRuns ≠ مرجع L2 (انحدار في الغلاف!)`,
  ).toBe(referenceL2(c.text, base));
}

/** التجانس البنيوي: اتجاه كل run (منطقي وبصري) = زمامية levels[start]؛
 *  والتغطية البصرية تقسم [0,len) تقسيماً كاملاً منفصلاً؛ ونصوص الكتل تقطر
 *  من الأصل عند بدايات مطلقة (عقد S4-005)؛ واتحاد runs المنطقية = النص. */
function expectStructural(c: CaseSpec, base: Base): void {
  const res = bidi.getEmbeddingLevels(c.text, base);
  const sr = splitRuns(c.text, base);
  const vr = visualRuns(c.text, base);
  expect(sr.map((r) => r.text).join(''), `${c.id}/${base}: اتحاد runs المنطقية ≠ النص`).toBe(
    c.text,
  );
  for (const r of [...sr, ...vr]) {
    expect(r.dir, `${c.id}/${base}: اتجاه run@${r.start} ≠ زمامية levels[start]`).toBe(
      (res.levels[r.start]! & 1) === 1 ? 'rtl' : 'ltr',
    );
  }
  const ranges = vr
    .map((r) => [r.start, r.start + r.text.length] as const)
    .sort((a, b) => a[0] - b[0]);
  let pos = 0;
  for (const [a, b] of ranges) {
    expect(a, `${c.id}/${base}: فجوة/تداخل في تغطية الكتل البصرية عند ${a}`).toBe(pos);
    pos = b;
  }
  expect(pos, `${c.id}/${base}: التغطية البصرية لا تصل نهاية النص`).toBe(c.text.length);
  for (const r of vr) {
    expect(r.text, `${c.id}/${base}: نص الكتلة البصرية@${r.start} لا يقطر من الأصل`).toBe(
      c.text.slice(r.start, r.start + r.text.length),
    );
  }
}

/** جرد التجانس الرقمي (قضية المبرهنة): كل run منطقي يحوي EN/AN — هل مستواه متجانس؟ */
function digitRunAudit(text: string, base: Base): { digitRuns: number; nonUniform: string[] } {
  const res = bidi.getEmbeddingLevels(text, base);
  let digitRuns = 0;
  const nonUniform: string[] = [];
  for (const r of splitRuns(text, base)) {
    let hasEnAn = false;
    for (const ch of r.text) {
      const t = charTypeName(ch);
      if (t === 'EN' || t === 'AN') {
        hasEnAn = true;
        break;
      }
    }
    if (!hasEnAn) continue;
    digitRuns++;
    let mn = 255;
    let mx = 0;
    for (let i = r.start; i < r.start + r.text.length; i++) {
      const lv = res.levels[i]!;
      if (lv < mn) mn = lv;
      if (lv > mx) mx = lv;
    }
    if (mn !== mx) nonUniform.push(`${r.start}|${r.dir}|"${r.text}" [${mn}..${mx}]`);
  }
  return { digitRuns, nonUniform };
}

/** مواصفة قابلة للمقارنة الحرفية: [start, dir, text] لكل run */
const specOf = (runs: BidiRun[]): [number, string, string][] =>
  runs.map((r): [number, string, string] => [r.start, r.dir, r.text]);

// ── الاختبارات ─────────────────────────────────────────────────────────────────
describe('ثابت الغلاف: visualRuns ≡ L2 التام — كناري مبرهنة AN+EN الدائم', () => {
  it('حارس البطارية: 26 حالة بمعرفات فريدة، كلها بلا محارف فضائية أو ضوابط مهملة (القناع = الهوية ⇒ المرجع الخام = مدخل الخدمة)', () => {
    expect(CASES).toHaveLength(26);
    expect(new Set(CASES.map((c) => c.id)).size).toBe(26);
    for (const c of CASES) {
      expect(MASK_AFFECTS.test(c.text), `${c.id}: محارف يعدّلها القناع`).toBe(false);
    }
  });

  describe('المختلطة الأساسية (أ · ب · ج · و)', () => {
    it('الثابت × الأساسين: عرض كتل visualRuns (rtl = عكس محارفها) ≡ مرجع getReorderedIndices', () => {
      for (const c of F_BASIC) for (const base of BASES) expectInvariant(c, base);
    });
    it('التجانس البنيوي: اتجاه كل run — منطقياً وبصرياً — = زمامية levels[start] + تغطية بصرية كاملة وقطف من الأصل', () => {
      for (const c of F_BASIC) for (const base of BASES) expectStructural(c, base);
    });
  });

  describe('أرقام AN/EN — قلب المبرهنة (Q1 · Q2 · Q3 · T1-19 · T1-20 · T1-21)', () => {
    it('الثابت × الأساسين: عرض الكتل ≡ مرجع L2', () => {
      for (const c of F_NUMERIC) for (const base of BASES) expectInvariant(c, base);
    });
    it('المبرهنة (rtl — السياق الفردي I2): كل run رقمي متجانس المستوى — EN وAN معاً عند e+1', () => {
      for (const c of F_NUMERIC) {
        const a = digitRunAudit(c.text, 'rtl');
        expect(a.digitRuns, `${c.id}: لا run رقمي — الفحص فارغ الدلالة`).toBeGreaterThan(0);
        expect(a.nonUniform, `${c.id}: run رقمي غير-متجانس تحت rtl (ينقض I2)`).toEqual([]);
      }
    });
    it('T1-19/T1-20/T1-21: البنى المقيسة تحت rtl — كناري إدخالات كوربوس v8 (مطابقة C03-B بالبت)', () => {
      // T1-19: الورم المختلط — run واحد ltr (AN ثم EN بمستوى متجانس 2..2)، L2 = هوية
      expect(specOf(splitRuns('١٢٣456', 'rtl'))).toEqual([[0, 'ltr', '١٢٣456']]);
      expect(specOf(visualRuns('١٢٣456', 'rtl'))).toEqual([[0, 'ltr', '١٢٣456']]);
      // T1-20: المرآة
      expect(specOf(splitRuns('456١٢٣', 'rtl'))).toEqual([[0, 'ltr', '456١٢٣']]);
      expect(specOf(visualRuns('456١٢٣', 'rtl'))).toEqual([[0, 'ltr', '456١٢٣']]);
      // T1-21: التناوب عبر محايد — الفاصل بممر فردي يفصل الجزيرتين ويحفظ الترتيب المنطقي
      expect(specOf(splitRuns('١٢٣٫٤٥ / 123.45', 'rtl'))).toEqual([
        [0, 'ltr', '١٢٣٫٤٥'],
        [6, 'rtl', ' / '],
        [9, 'ltr', '123.45'],
      ]);
      expect(specOf(visualRuns('١٢٣٫٤٥ / 123.45', 'rtl'))).toEqual([
        [9, 'ltr', '123.45'],
        [6, 'rtl', ' / '],
        [0, 'ltr', '١٢٣٫٤٥'],
      ]);
    });
    it('التجانس البنيوي + التغطية × الأساسين', () => {
      for (const c of F_NUMERIC) for (const base of BASES) expectStructural(c, base);
    });
  });

  describe('التجانس الرقمي عبر البطارية كاملة — المبرهنة وحدودها الموثقة', () => {
    it('rtl: كل run رقمي في البطارية كلها متجانس — إلا Q5 وحدها (سياق عزل زوجي داخلي يحوي R غير-AL قبل EN)', () => {
      const seen: string[] = [];
      for (const c of CASES) {
        const nu = digitRunAudit(c.text, 'rtl').nonUniform;
        if (nu.length > 0) seen.push(`${c.id}×${nu.length}`);
      }
      expect(seen).toEqual(['Q5×1']);
      // والاستثناء نفسه مقيس حرفياً: الدمج [2..4] داخل محتوى LRI
      expect(digitRunAudit(byId('Q5').text, 'rtl').nonUniform).toEqual(['6|ltr|"123abc" [2..4]']);
    });
    it('ltr: التجانس إلا فئة W7 الزوجية الموثقة — طقم الاستثناء المقيس بالضبط (sos أو L صريح يسبق EN بلا R/AL بينهما)', () => {
      const seen: string[] = [];
      for (const c of CASES) {
        const nu = digitRunAudit(c.text, 'ltr').nonUniform;
        if (nu.length > 0) seen.push(`${c.id}×${nu.length}`);
      }
      expect(seen).toEqual([
        'Q3×1',
        'T1-19×1',
        'T1-20×1',
        'T1-21×1',
        'Q4×1',
        'Q5×1',
        'A4×1',
        'A5×1',
        'T1-24×2',
      ]);
      // والطقم يطابق EXCEPTIONS الموثقة (حارس الاتساق بين الجرد والطقم)
      const fromAudit = new Set(
        CASES.flatMap((c) =>
          digitRunAudit(c.text, 'ltr').nonUniform.length > 0 ? [`${c.id}/ltr`] : [],
        ),
      );
      expect([...fromAudit].sort()).toEqual(
        [...EXCEPTIONS].filter((e) => e.endsWith('/ltr')).sort(),
      );
    });
  });

  describe('الاستثناء الموثق: W7/I1 في السياق الزوجي (Q4 · Q5 · A4 · A5 · A9)', () => {
    it('الثابت لا يسقط في الاستثناء × الأساسين: عرض الكتل ≡ مرجع L2 (أثر الدمج قياسي فقط — لا فساد بصري)', () => {
      for (const c of F_EXCEPTION) for (const base of BASES) expectInvariant(c, base);
    });
    it('Q4/Q5: splitRuns يدمج «123abc» [e..e+2] غير-متجانس بينما visualRuns يفصل بصرياً بدقة — الفصل المقيس حرفياً', () => {
      // Q4 (أساس ltr): الدمج [0..2] في القياس، والرسم 3 كتل صحيحة (A01 حرفياً)
      expect(specOf(splitRuns('א 123abc', 'ltr'))).toEqual([
        [0, 'rtl', 'א '],
        [2, 'ltr', '123abc'],
      ]);
      expect(specOf(visualRuns('א 123abc', 'ltr'))).toEqual([
        [2, 'ltr', '123'],
        [0, 'rtl', 'א '],
        [5, 'ltr', 'abc'],
      ]);
      expect(digitRunAudit('א 123abc', 'ltr').nonUniform).toEqual(['2|ltr|"123abc" [0..2]']);
      // Q5 (عبر LRI): نفس الآلية بسياق زوجي داخلي — مستويات [1,1,1,1,3,3,4,4,4,2,2,2,1,1,1,1]
      const q5 = byId('Q5');
      expect(specOf(splitRuns(q5.text, 'rtl'))).toEqual([
        [0, 'rtl', `نص ${ISO.LRI}א `],
        [6, 'ltr', '123abc'],
        [12, 'rtl', `${ISO.PDI} نص`],
      ]);
      expect(specOf(visualRuns(q5.text, 'rtl'))).toEqual([
        [12, 'rtl', `${ISO.PDI} نص`],
        [6, 'ltr', '123'],
        [4, 'rtl', 'א '],
        [9, 'ltr', 'abc'],
        [0, 'rtl', `نص ${ISO.LRI}`],
      ]);
      expect(digitRunAudit(q5.text, 'rtl').nonUniform).toEqual(['6|ltr|"123abc" [2..4]']);
      // العزل يبتلل الأساس: بنية Q5 تحت ltr مطابقة حرفياً لبنيتها تحت rtl
      expect(specOf(visualRuns(q5.text, 'ltr'))).toEqual(specOf(visualRuns(q5.text, 'rtl')));
      expect(specOf(splitRuns(q5.text, 'ltr'))).toEqual(specOf(splitRuns(q5.text, 'rtl')));
    });
    it('A4/A5: الدمج W7-الزوجي بلا ممر — splitRuns ≡ visualRuns كوحدات (لا تباعد قياس/بصري إطلاقاً؛ L2 = هوية)', () => {
      for (const [id, text] of [
        ['A4', 'abc123٤٥٦'],
        ['A5', '٤٥٦123abc'],
      ] as const) {
        const sr = specOf(splitRuns(text, 'ltr'));
        const vr = specOf(visualRuns(text, 'ltr'));
        expect(sr, `${id}: split ≠ visual كوحدات`).toEqual(vr);
        expect(sr, `${id}: run واحد مدموج`).toHaveLength(1);
        expect(
          digitRunAudit(text, 'ltr').nonUniform,
          `${id}: الدمج غير-المتجانس متوقع`,
        ).toHaveLength(1);
      }
      expect(specOf(splitRuns('abc123٤٥٦', 'ltr'))).toEqual([[0, 'ltr', 'abc123٤٥٦']]);
      expect(specOf(splitRuns('٤٥٦123abc', 'ltr'))).toEqual([[0, 'ltr', '٤٥٦123abc']]);
    });
    it('A9: ممر R (א) يولّد ممر e+1 فيقطع الدمج — ثلاث كتل كلها متجانسة (التزاوج الموجب مع المبرهنة)', () => {
      expect(specOf(splitRuns('abc א123', 'ltr'))).toEqual([
        [0, 'ltr', 'abc '],
        [4, 'rtl', 'א'],
        [5, 'ltr', '123'],
      ]);
      expect(specOf(visualRuns('abc א123', 'ltr'))).toEqual([
        [0, 'ltr', 'abc '],
        [5, 'ltr', '123'],
        [4, 'rtl', 'א'],
      ]);
      expect(digitRunAudit('abc א123', 'ltr').nonUniform).toEqual([]);
    });
    it('التجانس البنيوي + التغطية × الأساسين', () => {
      for (const c of F_EXCEPTION) for (const base of BASES) expectStructural(c, base);
    });
  });

  describe('العوازل (د1 · د2 · T1-24)', () => {
    it('الثابت × الأساسين: عرض الكتل ≡ مرجع L2 (قواعد X عبر العزل)', () => {
      for (const c of F_ISOLATE) for (const base of BASES) expectInvariant(c, base);
    });
    it('T1-24 (عوازل متداخلة RLI داخل LRI): 6 runs بمستويات 1..4 — البنية المقيسة (كناري إدخال كوربوس v8)', () => {
      const t = byId('T1-24');
      expect(specOf(splitRuns(t.text, 'rtl'))).toEqual([
        [0, 'ltr', '١٢٣'],
        [3, 'rtl', ` ${ISO.RLI}`],
        [5, 'ltr', '٧٨٩'],
        [8, 'rtl', ` ${ISO.LRI}`],
        [10, 'ltr', '456'],
        [13, 'rtl', `${ISO.PDI}${ISO.PDI}`],
      ]);
      expect(specOf(visualRuns(t.text, 'rtl'))).toEqual([
        [13, 'rtl', `${ISO.PDI}${ISO.PDI}`],
        [10, 'ltr', '456'],
        [8, 'rtl', ` ${ISO.LRI}`],
        [5, 'ltr', '٧٨٩'],
        [3, 'rtl', ` ${ISO.RLI}`],
        [0, 'ltr', '١٢٣'],
      ]);
      const levels = Array.from(bidi.getEmbeddingLevels(t.text, 'rtl').levels);
      expect(Math.max(...levels)).toBe(4); // أعمق تعشيش مقيس (A06-C26/C03-B)
      expect(Math.min(...levels)).toBe(1);
    });
    it('التجانس البنيوي + التغطية × الأساسين', () => {
      for (const c of F_ISOLATE) for (const base of BASES) expectStructural(c, base);
    });
  });

  describe('CJK (هـ · F06 الجامع)', () => {
    it('الثابت × الأساسين: عرض الكتل ≡ مرجع L2 (CJK صنف L قوي — جزيرة LTR كاملة داخل RTL)', () => {
      for (const c of F_CJK) for (const base of BASES) expectInvariant(c, base);
    });
    it('F06 الجامع (سداسي المكونات: عربي + لاتيني + أرقام غربية + هندية + رموز + CJK): 9 runs مقيسة تحت rtl', () => {
      const t = byId('F06');
      expect(specOf(splitRuns(t.text, 'rtl'))).toEqual([
        [0, 'rtl', 'السعر '],
        [6, 'ltr', '42'],
        [8, 'rtl', ' و '],
        [11, 'ltr', '١٢٣٫٥'],
        [16, 'rtl', ' ثم «'],
        [21, 'ltr', '你好'],
        [23, 'rtl', '» — كلمة '],
        [32, 'ltr', 'mixed'],
        [37, 'rtl', '!'],
      ]);
      expect(specOf(visualRuns(t.text, 'rtl'))).toEqual([
        [37, 'rtl', '!'],
        [32, 'ltr', 'mixed'],
        [23, 'rtl', '» — كلمة '],
        [21, 'ltr', '你好'],
        [16, 'rtl', ' ثم «'],
        [11, 'ltr', '١٢٣٫٥'],
        [8, 'rtl', ' و '],
        [6, 'ltr', '42'],
        [0, 'rtl', 'السعر '],
      ]);
      // كل الجزيرتين الرقميتين وCJK جزر ltr — والرموز اللاتينية (!) تنحل rtl بجوارها العربي
      expect(
        splitRuns(t.text, 'rtl')
          .filter((r) => /[0-9٠-٩你好]/.test(r.text))
          .every((r) => r.dir === 'ltr'),
      ).toBe(true);
      // تحت ltr تتغير التجزئة (8 runs — «你好» يدخل جزيرة ltr بمستوى 0) والثابت يظل يحرسها
      expect(visualRuns(t.text, 'ltr')).toHaveLength(8);
    });
    it('التجانس البنيوي + التغطية × الأساسين', () => {
      for (const c of F_CJK) for (const base of BASES) expectStructural(c, base);
    });
  });

  describe('الكنسح الكامل: البطارية × الأساسين (52 تشغيلة)', () => {
    it('كل (حالة × أساس): عرض كتل visualRuns ≡ مرجع getReorderedIndices — الثابت لا يستثني شيئاً', () => {
      for (const c of CASES) for (const base of BASES) expectInvariant(c, base);
    });
  });

  describe('الحواف (فارغة · عوازل يتيمة)', () => {
    it('النص الفارغ (ز1): [] من الدالتين تحت الأساسين، والمرجع "" — لا انهيار ولا مسار غريب', () => {
      for (const base of BASES) {
        expect(splitRuns('', base)).toEqual([]);
        expect(visualRuns('', base)).toEqual([]);
        expect(referenceL2('', base)).toBe('');
      }
    });
    it('العوازل اليتيمة ز2..ز6 × الأساسين: الثابت + التجانس البنيوي + التغطية — مستويات محتمة ولا مسار انهيار', () => {
      for (const c of F_ORPHAN) {
        for (const base of BASES) {
          expectInvariant(c, base);
          expectStructural(c, base);
        }
      }
    });
  });
});
