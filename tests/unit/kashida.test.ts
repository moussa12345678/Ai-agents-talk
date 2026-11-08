// اختبارات وحدة الكاشيدا النقية — PHASE 12 · IMPL-2 (tests/unit/kashida.test.ts)
// ------------------------------------------------------------------------
// WASM-free بالكامل: كل دوال src/main/services/typesetting/kashida.ts نقية
// (A03 §5-1: «وحدة نقية، تُختبر بلا WASM») — لا ShapingService ولا خطوط هنا؛
// القياسات الحبرية (غليف 107/111، ΔW، الحارس الجمعي، visualOverflow) في ملف
// التكامل المقترح tests/unit/kashida-justify.test.ts (انظر P12-D07 §6).
//
// الأصل: phase12-reports/kashida.test.draft.ts (مسودة D07 — 68 it متحققة ضد stub).
// التعديلات الموثّقة عند التجميع (فرق حقيقي بين المسودة والمنفذ النهائي D01–D05،
// كل الـ68 it محفوظة عدداً وموضوعاً):
//  (1) الاستيراد '@main/services/typesetting/kashida' — نمط cluster-map.test.ts
//      (alias يرسمه vitest.config.ts وtsconfig.node.json معاً).
//  (2) سلّم loPriority 0..5: المسودة كُتبت قبل حسم D03/A05 على سلّم C03 التوثيقي
//      1..6 («الإزاحة تحسمها D03» — هامش المسودة نفسها) ⇒ قيم W6 والتوقعات أُزيحت −1
//      (يشمل H4: '1,2'→'0,1').
//  (3) buildRunPatch بعقد D05 (121/121): positions: number[] (التكديس = تكرار pos
//      مرات glyphs) والمفتاح jText — المسودة استعملت {i,glyphs}[]/jline من عهد
//      A03/E6 قبل نزول D05.
//  (4) fmtPlan يبحث label من words[e.word]: D04 §3.4 أسقط label من DistResult.perPoint
//      (يبقى في KWord مدخلاً تشخيصياً) — عقد أنحف؛ قيم الخطة نفسها لم تتغير.
//  (5) «مسـجد»@2/@3 = false: حارس (7أ) «لا بجوار تطويل قائم» يسكن canKashidaBetween
//      حرفياً في D02 (252/252 — عائلة F3) وهو الشرط السابع من «الشرائط السبع»؛
//      المسودة D07 توقعت true باعتباره سياسة مُنتِج خارج القاعدة — D02 حسم عكس ذلك.
//
// المصادر:
//   P12-A01 §3.3/§5.1 — جدول حقيقة المواضع + قاعدة canKashidaBetween + jt
//   P12-A03 §5-1/E6    — buildRunPatch: النسخة المشكولة + خريطة التعويض
//   P12-C01 §(أ)/§1-4  — loPriority + عقد وحدة kashida.ts النقية
//   P12-C03 §3.2–§4    — الموزّع distributeKashidas + H0–H12 + centeredSpread
import { describe, expect, it } from 'vitest';
import {
  KASHIDA_DEFAULT_POLICY,
  buildRunPatch,
  canKashidaBetween,
  capacityPx,
  centeredSpread,
  distributeKashidas,
  finalizeSpaces,
  joiningType,
  loPriority,
} from '@main/services/typesetting/kashida';

// ── أدوات مشتركة ──────────────────────────────────────────────────────────
const TAT = 'ـ'; // U+0640 TATWEEL — يُجمَّع صراحة لئلا يضيع محرفاً خفياً
const A = 7; // تقدم الغليف الوسيط نسخ@32 (A02 §3.1) — قيمة مدخلات عقدية فقط

type KWordIn = { label: string; points: { i: number; prio: number }[]; widthPx: number; maxK?: number };

/** الكلمات الست الاصطناعية من probe-C03 (الأولويات بسلّم A05/D03 النهائي 0..5). */
const W6: KWordIn[] = [
  { label: 'استخدم', points: [{ i: 2, prio: 0 }, { i: 4, prio: 1 }, { i: 3, prio: 5 }], widthPx: 105 }, // cap 2
  { label: 'مرات', points: [{ i: 1, prio: 5 }], widthPx: 45 }, // cap 1 (حارس النسبة)
  { label: 'مكتبة', points: [{ i: 4, prio: 1 }, { i: 3, prio: 5 }, { i: 2, prio: 5 }, { i: 1, prio: 5 }], widthPx: 90 }, // cap 2
  { label: 'يرجو', points: [{ i: 3, prio: 4 }, { i: 1, prio: 5 }], widthPx: 55 }, // cap 1
  { label: 'سلام', points: [{ i: 1, prio: 0 }], widthPx: 44 }, // cap 1
  { label: 'حسين', points: [{ i: 2, prio: 0 }, { i: 3, prio: 5 }, { i: 1, prio: 5 }], widthPx: 80 }, // cap 2
];

const wordCounts = (r: { perPoint: { word: number; glyphs: number }[] }): Map<number, number> => {
  const m = new Map<number, number>();
  for (const e of r.perPoint) m.set(e.word, (m.get(e.word) ?? 0) + e.glyphs); // مجموع الوحدات لا عدد المواضع
  return m;
};
// (تعديل 4): label يُستعاد من words[e.word] — D04 أسقطه من perPoint (عقد أنحف).
const fmtPlan = (r: { perPoint: { word: number; point: { i: number }; glyphs: number }[] }, words: readonly { label: string }[]): string =>
  r.perPoint.length === 0 ? '(خطة فارغة)' : r.perPoint.map((e) => `${words[e.word]!.label}@${e.point.i}×${e.glyphs}`).join(' + ');

/** capOf المرجعية (C03 §3.2 حرفياً) — لفحص القبعات/water-filling بلا تصدير داخلي. */
const capOf = (w: KWordIn): number =>
  Math.max(
    0,
    Math.min(
      KASHIDA_DEFAULT_POLICY.maxPerWord,
      w.points.length * KASHIDA_DEFAULT_POLICY.maxPerPoint,
      Math.floor((KASHIDA_DEFAULT_POLICY.maxStretchRatio * w.widthPx) / A),
      w.maxK ?? Infinity,
    ),
  );

/** 200 سيناريو عشوائي ببذرة ثابتة (المولّد نفسه في probe-C03 INV). */
const scenarios = (): { words: KWordIn[]; R: number }[] => {
  let lcg = 12345;
  const rnd = (): number => (lcg = (lcg * 1103515245 + 12345) % 2147483648) / 2147483648;
  const out: { words: KWordIn[]; R: number }[] = [];
  for (let t = 0; t < 200; t++) {
    const nw = 1 + Math.floor(rnd() * 6);
    const words: KWordIn[] = [];
    for (let i = 0; i < nw; i++) {
      const np = 1 + Math.floor(rnd() * 4);
      const points: { i: number; prio: number }[] = [];
      for (let j = 0; j < np; j++) points.push({ i: 1 + j, prio: 1 + Math.floor(rnd() * 6) });
      words.push({ label: `w${i}`, points, widthPx: 20 + Math.floor(rnd() * 200) });
    }
    out.push({ words, R: Math.floor(rnd() * 160) });
  }
  return out;
};

// ═══════════════════════════════════════════════════════════════════════════
// joiningType — أنواع الانضمام من بيانات ArabicShaping (A01 §3.5/§5.1)
// ═══════════════════════════════════════════════════════════════════════════
describe('joiningType — جدول أنواع الانضمام (A01 §3.5: بيانات كاملة لا قائمة يدوية)', () => {
  it('الحروف الثنائية الوصل (D): ب س ص ج ل م ك ع ق ف ط ت ه ي ش خ ن ح', () => {
    for (const ch of 'بتثجحخسشصضطظعغفقكلمنهي') {
      expect(joiningType(ch.charCodeAt(0)), `«${ch}»`).toBe('D');
    }
  });
  it('اليمنيات لا يوصلن أمامياً (R): ا د ذ ر ز و ؤ ة — وآ/أ/إ/ٱ معها', () => {
    for (const ch of 'ادذرزوؤةآأإٱ') {
      expect(joiningType(ch.charCodeAt(0)), `«${ch}»`).toBe('R');
    }
  });
  it('«ى» (U+0649) ثنائية الوصل (D) — تصحيح A01 §3.5 للقوائم اليدوية الشائعة', () => {
    expect(joiningType(0x0649)).toBe('D');
  });
  it('TATWEEL (U+0640) وZWJ موصلان قسريان (C)؛ ZWNJ غير واصل (U)', () => {
    expect(joiningType(0x0640)).toBe('C');
    expect(joiningType(0x200d)).toBe('C');
    expect(joiningType(0x200c)).toBe('U');
  });
  it('الحركات (Mn) شفافة (T) والباقي غير واصل (U): فراغ/أرقام/لاتيني/إيموجي', () => {
    for (let cp = 0x064b; cp <= 0x0652; cp++) expect(joiningType(cp)).toBe('T');
    for (const ch of ' 5a١') expect(joiningType(ch.charCodeAt(0))).toBe('U');
    expect(joiningType(0x1f600)).toBe('U');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// canKashidaBetween — جدول حقيقة A01 §3.3 (كل كلمات المسبار الاثنتي عشرة)
// ═══════════════════════════════════════════════════════════════════════════
describe('canKashidaBetween — جدول حقيقة A01 §3.3 (VALID=CLEAN 32/32 وممنوعاته)', () => {
  it('«مسجد»: المواضع الثلاثة كلها صالحة (ج|د صالح — الدال يميني يوصل خلفياً)', () => {
    expect([1, 2, 3].map((i) => canKashidaBetween('مسجد', i))).toEqual([true, true, true]);
  });
  it('«مكتوب»: 1–3 صالحة؛ 4 (و|ب بعد غير واصل) و0/5 (حدّا الكلمة) ممنوعة', () => {
    const v = (i: number): boolean => canKashidaBetween('مكتوب', i);
    expect([1, 2, 3].map(v)).toEqual([true, true, true]);
    expect([0, 4, 5].map(v)).toEqual([false, false, false]);
  });
  it('«استقبال»: 2–5 صالحة؛ 1 و6 (بعد الألف التي لا توصل أمامياً) ممنوعان', () => {
    const v = (i: number): boolean => canKashidaBetween('استقبال', i);
    expect([2, 3, 4, 5].map(v)).toEqual([true, true, true, true]);
    expect([1, 6].map(v)).toEqual([false, false]);
  });
  it('«سؤال»: 1 صالح (ؤ يميني لكنه موصول خلفياً)؛ 2 و3 ممنوعان', () => {
    const v = (i: number): boolean => canKashidaBetween('سؤال', i);
    expect(v(1)).toBe(true);
    expect([2, 3].map(v)).toEqual([false, false]);
  });
  it('«دوّار»: المواضع الأربعة كلها ممنوعة (يمينيات + قبل حركة + بعد غير واصل)', () => {
    expect([1, 2, 3, 4].map((i) => canKashidaBetween('دوّار', i))).toEqual([false, false, false, false]);
  });
  it('«دار»: الموضعان ممنوعان — «داـر» وصلة زائفة وخط طائر لا يصل الألف', () => {
    expect([1, 2].map((i) => canKashidaBetween('دار', i))).toEqual([false, false]);
  });
  it('«سلام»: 1 صالح (قبل زوج لام-ألف)؛ 2 (داخل الزوج) و3 ممنوعان', () => {
    const v = (i: number): boolean => canKashidaBetween('سلام', i);
    expect(v(1)).toBe(true);
    expect([2, 3].map(v)).toEqual([false, false]);
  });
  it('«شيء»: 1 صالح (استثناء tdf#65344 — ش زمرة SEEN)؛ 2 (ذيل قبل ء) ممنوع', () => {
    const v = (i: number): boolean => canKashidaBetween('شيء', i);
    expect(v(1)).toBe(true);
    expect(v(2)).toBe(false);
  });
  it('«مُعلّم»: 2/3/5 صالحة (بعد الحركة)؛ 1/4 (قبل الحركة) ممنوعتان — الحركتان وجهان', () => {
    const v = (i: number): boolean => canKashidaBetween('مُعلّم', i);
    expect([2, 3, 5].map(v)).toEqual([true, true, true]);
    expect([1, 4].map(v)).toEqual([false, false]);
  });
  it('الزمر غير العربية (١٢٣/123/ABC): كل المواضع ممنوعة رغم النظافة الشكلية (A01 §3.2)', () => {
    for (const w of ['١٢٣', '123', 'ABC']) {
      for (let i = 1; i < w.length; i++) expect(canKashidaBetween(w, i), `«${w}»@${i}`).toBe(false);
    }
  });
  it('الحدود: i≤0 أو i≥len → false (داخل الكلمة حصراً — حدّا «مكتوب» 0/5)', () => {
    expect(canKashidaBetween('مكتوب', 0)).toBe(false);
    expect(canKashidaBetween('مكتوب', 5)).toBe(false);
    expect(canKashidaBetween('مكتوب', -1)).toBe(false);
    expect(canKashidaBetween('', 0)).toBe(false);
  });
  it('لام-ألف عبر الحركات: «لَا» — الحجب يمتد عبر T (لام + [حركات] + ألف)', () => {
    expect(canKashidaBetween('لَا', 1)).toBe(false); // قبل الحركة (تفصلها عن قاعدتها)
    expect(canKashidaBetween('لَا', 2)).toBe(false); // َ|ا — الجار الفعلي يساراً = ل
  });
  // (تعديل 5): حارس (7أ) «لا بجوار تطويل قائم» جزء من الشرائط السبع في D02 (F3) —
  // المسودة D07 توقعت true لـ2/3 باعتباره سياسة خارج الأهلية؛ D02 (252/252) حسم عكس ذلك.
  it('تطويل قائم محروس (7أ): «مسـجد» — 1 صالح؛ 2/3 ممنوعان (جوار U+0640 — A03/A06-D2)', () => {
    const text = 'مس' + TAT + 'جد';
    expect(canKashidaBetween(text, 1)).toBe(true); // م|س — بعيداً عن التطويل القائم
    expect(canKashidaBetween(text, 2)).toBe(false); // س|ـ — جوار تطويل قائم (7أ)
    expect(canKashidaBetween(text, 3)).toBe(false); // ـ|ج — جوار تطويل قائم (7أ)
  });
  it('ZWNJ يقطع الوصلة: الموضعان حوله ممنوعان (شرطا 4/5 في A01 §5.1)', () => {
    const text = 'مس\u200cجد'; // م س ZWNJ ج د
    expect(canKashidaBetween(text, 2)).toBe(false); // س|ZWNJ — اليمين U
    expect(canKashidaBetween(text, 3)).toBe(false); // ZWNJ|ج — اليسار U
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// loPriority — طبقات LibreOffice الجمالية (D03 §2.1 · A05-D2: سلّم 0..5)
// ═══════════════════════════════════════════════════════════════════════════
describe('loPriority — طبقات LO الموضعية-الداخلية (سلّم 0..5 — D03/A05 النهائي)', () => {
  it('الطبقة 0: بعد سين/صاد — «استخدم»@س|ت و«سلام»@س|ل و«حسي»@س|ي (وجه tdf#65344 المسموح)', () => {
    expect(loPriority('استخدم', 2)).toBe(0);
    expect(loPriority('سلام', 1)).toBe(0);
    expect(loPriority('حسي', 2)).toBe(0);
  });
  it('الطبقة 1: قبل ة/ه/د «النهائية» — «مكتبة»@ب|ة و«استخدم»@خ|د (الدال يميني فشكله ختامي دائماً)', () => {
    expect(loPriority('مكتبة', 4)).toBe(1);
    expect(loPriority('استخدم', 4)).toBe(1);
  });
  it('الطبقة 2: قبل ا/ط/ل/ك النهائية — «ملك»@ل|ك', () => {
    expect(loPriority('ملك', 2)).toBe(2);
  });
  it('الطبقة 3: قبل ب وسطية تسبق ر/ي/ى — «عبر»@ع|ب', () => {
    expect(loPriority('عبر', 1)).toBe(3);
  });
  it('الطبقة 4: قبل و/ع/ق/ف النهائية — «يرجو»@ج|و', () => {
    expect(loPriority('يرجو', 3)).toBe(4);
  });
  it('الطبقة 5: ما عدا ذلك من الواصلين — «مرات»@م|ر و«علي»@ع|ل (ل ليست نهائية)', () => {
    expect(loPriority('مرات', 1)).toBe(5);
    expect(loPriority('علي', 1)).toBe(5);
  });
  it('الجاران الفعليان بعد تخطي الحركات: «سُلام»@2 → 0 و«مدّ»@1 → 1 (النهائية عبر T)', () => {
    expect(loPriority('سُلام', 2)).toBe(0); // اليسار الفعلي = س (الضمة تشفّ)
    expect(loPriority('مدّ', 1)).toBe(1); // بعد الشدّة حدّ الكلمة → د نهائية
    expect(loPriority('مُعلّم', 2)).toBe(5); // اليسار الفعلي = م؛ ع ليست نهائية (ل تليها)
  });
  it('جدول W6 كاملاً يتولّد آلياً من القاعدة (الربط مع تحليل LO اليدوي في probe-C03)', () => {
    for (const w of W6) {
      for (const p of w.points) {
        expect(loPriority(w.label, p.i), `${w.label}@${p.i}`).toBe(p.prio);
      }
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// buildRunPatch — النسخة المشكولة وخريطة التعويض (D05 · دليل A03/E6)
// الكاشيدا تشارك عنقود الحرف السابق؛ map بطول jText؛ التكديس = تكرار pos.
// ═══════════════════════════════════════════════════════════════════════════
describe('buildRunPatch — jText + map (A03 E6: «نـص عـربـي» ← [0,0,1,2,3,3,4,5,5,6])', () => {
  it('خطة فارغة: jText = النص نفسه وmap = [0..n) — لا تكديس بلا طلب', () => {
    expect(buildRunPatch('سلام', [])).toEqual({ jText: 'سلام', map: [0, 1, 2, 3] });
  });
  it('إدراج واحد: «سلام»@1 → «سـلام» وmap=[0,0,1,2,3] (الكاشيدا تشارك عنقود سابقها)', () => {
    expect(buildRunPatch('سلام', [1])).toEqual({
      jText: 'س' + TAT + 'لام',
      map: [0, 0, 1, 2, 3],
    });
  });
  it('E6 حرفياً: «نص عربي» بثلاث إدراجات (1، 4، 6) → «نـص عـربـي» وmap=[0,0,1,2,3,3,4,5,5,6]', () => {
    expect(buildRunPatch('نص عربي', [1, 4, 6])).toEqual({
      jText: 'ن' + TAT + 'ص ع' + TAT + 'رب' + TAT + 'ي',
      map: [0, 0, 1, 2, 3, 3, 4, 5, 5, 6],
    });
  });
  it('تكديس ×2 عند نقطة واحدة: «سلام»@1×2 → «ســلام» وmap=[0,0,0,1,2,3]', () => {
    expect(buildRunPatch('سلام', [1, 1])).toEqual({
      jText: 'س' + TAT + TAT + 'لام',
      map: [0, 0, 0, 1, 2, 3],
    });
  });
  it('موضعان مميّزان في كلمة واحدة: «استخدم»@2+@4 → «اسـتخـدم» وmap=[0,1,1,2,3,3,4,5]', () => {
    expect(buildRunPatch('استخدم', [2, 4])).toEqual({
      jText: 'اس' + TAT + 'تخ' + TAT + 'دم',
      map: [0, 1, 1, 2, 3, 3, 4, 5],
    });
  });
  it('ثلاث مميّزة (خطة C03 للمسح الثالث): «اسـتـخـدم» وmap=[0,1,1,2,2,3,3,4,5]', () => {
    expect(buildRunPatch('استخدم', [2, 3, 4])).toEqual({
      jText: 'اس' + TAT + 'ت' + TAT + 'خ' + TAT + 'دم',
      map: [0, 1, 1, 2, 2, 3, 3, 4, 5],
    });
  });
  it('عمياء للترتيب: الخطة تصاعدياً أو تنازلياً → ناتج متطابق (استقرار الفهارس — A03)', () => {
    const asc = buildRunPatch('استخدم', [2, 4]);
    const desc = buildRunPatch('استخدم', [4, 2]);
    expect(desc).toEqual(asc);
  });
  it('إدراج بعد عنقود مركّب (حركة): «مُعلّم»@2 → «مُـعلّم» وmap=[0,1,1,2,3,4,5]', () => {
    expect(buildRunPatch('مُعلّم', [2])).toEqual({
      jText: 'مُ' + TAT + 'علّم',
      map: [0, 1, 1, 2, 3, 4, 5],
    });
  });
  it('سطر مختلط (E7): «عربي abc»@ب|ي → «عربـي abc» — بدايات الـruns تُصحَّح بالخريطة', () => {
    expect(buildRunPatch('عربي abc', [3])).toEqual({
      jText: 'عرب' + TAT + 'ي abc',
      map: [0, 1, 2, 2, 3, 4, 5, 6, 7],
    });
  });
  it('تكديس ×3 عند الوصلة (حد maxPerPoint): «مسجد»@2×3 → «مســـجد» وmap=[0,1,1,1,1,2,3]', () => {
    expect(buildRunPatch('مسجد', [2, 2, 2])).toEqual({
      jText: 'مس' + TAT + TAT + TAT + 'جد',
      map: [0, 1, 1, 1, 1, 2, 3],
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// distributeKashidas — جدول حالات الموزّع H0–H12 + MATH (P12-C03 §4)
// ═══════════════════════════════════════════════════════════════════════════
describe('distributeKashidas — الموزّع المرجعي (C03 §3.2/§4: water-filling رتبيّاً)', () => {
  it('H0: لا طلب (R<A) — خطة فارغة وT=R والفضلة أسهم كسرية متساوية على الفراغات', () => {
    const r = distributeKashidas(W6, 6, A);
    expect(r.used).toBe(0);
    expect(r.N).toBe(0);
    expect(r.T).toBe(6);
    expect(r.mode).toBe('kashida');
    expect(fmtPlan(r, W6)).toBe('(خطة فارغة)');
    const f = finalizeSpaces(r.T, 4);
    expect(f.extras.length).toBe(4);
    expect(f.extras[0]).toBeCloseTo(1.5, 12);
    expect(f.extras.reduce((s, x) => s + x, 0)).toBeCloseTo(6, 12);
    expect(f.unabsorbed).toBe(0);
  });
  it('H1: صفر كلمات عربية — space-only والفائض كله للفراغات بلا سقف (A06-D1/D3)', () => {
    const r = distributeKashidas([], 36, A);
    expect(r.mode).toBe('space-only');
    expect(r.used).toBe(0);
    expect(r.T).toBe(36);
    expect(r.capacityExceeded).toBe(false);
    const f = finalizeSpaces(36, 5);
    expect(f.extras.reduce((s, x) => s + x, 0)).toBeCloseTo(36, 9);
    expect(f.unabsorbed).toBe(0);
  });
  it('H2: N<W — انتشار مركزي حتمي {1,3,5} من 6 وعند أفضل أولوية لكل مختارة', () => {
    const r = distributeKashidas(W6, 21, A); // N=3
    expect([...new Set(r.perPoint.map((e) => e.word))].sort((a, b) => a - b)).toEqual([1, 3, 5]);
    expect(centeredSpread(3, 6)).toEqual([1, 3, 5]);
    expect(
      r.perPoint.every((e) => e.point.prio === Math.min(...W6[e.word]!.points.map((p) => p.prio))),
    ).toBe(true);
    expect(r.used).toBe(3);
  });
  it('H3: N=W — كاشيدا واحدة لكل كلمة (كلها الرتبة الأولى)', () => {
    const r = distributeKashidas(W6, 42, A); // N=6
    const counts = wordCounts(r);
    expect(counts.size).toBe(6);
    expect([...new Set(counts.values())].join()).toBe('1');
  });
  it('H4: N=C — رتبة1×6 + رتبة2 للمزدوجة السعة؛ الرتبة2 مميّزة لا مكدّسة وΣ=R', () => {
    const r = distributeKashidas(W6, 63, A); // N=9=C
    const counts = wordCounts(r);
    expect(counts.get(0)).toBe(2); // استخدم
    expect(counts.get(2)).toBe(2); // مكتبة
    expect(counts.get(5)).toBe(2); // حسين
    expect(counts.get(1)).toBe(1);
    expect(counts.get(3)).toBe(1);
    expect(counts.get(4)).toBe(1);
    expect(r.perPoint.filter((e) => e.word === 0).map((e) => e.point.prio).join()).toBe('0,1');
    expect(r.used * A + r.T).toBe(63);
    expect(r.capacityExceeded).toBe(false);
  });
  it('H4b: «المميّز قبل المكدّس» — كلمة غنية×2 (موضعان) وفقيرة×1 (لا تكديس منافساً)', () => {
    const words: KWordIn[] = [
      { label: 'غنية', points: [{ i: 1, prio: 0 }, { i: 2, prio: 1 }, { i: 3, prio: 5 }], widthPx: 300 },
      { label: 'فقيرة', points: [{ i: 1, prio: 0 }], widthPx: 300 },
    ];
    const r = distributeKashidas(words, 21, A); // N=3
    const counts = wordCounts(r);
    expect(counts.get(0)).toBe(2);
    expect(counts.get(1)).toBe(1);
    expect(fmtPlan(r, words)).toBe('غنية@1×1 + غنية@2×1 + فقيرة@1×1');
  });
  it('H5: N>C — القبعات صلبة (used=C) وcapacityExceeded والفضلة للفراغات فوق السقف', () => {
    const r = distributeKashidas(W6, 140, A); // N=20 > C=9
    expect(r.N).toBe(20);
    expect(r.C).toBe(9);
    expect(r.used).toBe(9);
    expect(r.capacityExceeded).toBe(true);
    expect(r.T).toBe(77);
    const f = finalizeSpaces(r.T, 4); // شلال عكسي A06-D3
    expect(f.extras.reduce((s, x) => s + x, 0)).toBeCloseTo(77, 9);
  });
  it('H5b: بلا فراغات (S=0) — الفضلة غير ماصّة (سطر ناقص معلَن)', () => {
    const f = finalizeSpaces(77, 0);
    expect(f.extras.length).toBe(0);
    expect(f.unabsorbed).toBe(77);
  });
  it('H6: كلمة واحدة عربية ضخمة — ≤maxPerWord (لا «امتداد مكثف» خاصاً)', () => {
    const big: KWordIn = {
      label: 'استقبالالمطول',
      points: [{ i: 1, prio: 0 }, { i: 2, prio: 1 }, { i: 3, prio: 5 }, { i: 4, prio: 5 }],
      widthPx: 220,
    };
    const r = distributeKashidas([big], 60, A); // N=8
    expect(r.used).toBe(2);
    expect(r.T).toBe(46);
  });
  it('H6b: الكلمة الواحدة بلا فراغات — 46px غير ماصّة («يبقى بما وصل» + إعلان)', () => {
    const f = finalizeSpaces(46, 0);
    expect(f.unabsorbed).toBe(46);
    expect(f.extras.length).toBe(0);
  });
  it('H8: كلمة بنقطة واحدة — الرتبة الثانية تكديس ×2 عند النقطة نفسها («ســلام»)', () => {
    const w: KWordIn = { label: 'سلام', points: [{ i: 1, prio: 0 }], widthPx: 300 };
    const r = distributeKashidas([w], 14, A); // N=2
    expect(r.perPoint.length).toBe(1);
    expect(r.perPoint[0]!.point.i).toBe(1);
    expect(r.perPoint[0]!.glyphs).toBe(2);
  });
  it('H9: خط بلا تطويل (A=0) — الشريحة معطلة space-only بلا استثناء', () => {
    const r = distributeKashidas(W6, 36, 0);
    expect(r.mode).toBe('space-only');
    expect(r.used).toBe(0);
    expect(r.T).toBe(36);
  });
  it('H10: حارس النسبة يُخرج الجزيئات («في» 20px → cap 0) — السعة كلها للطويلة', () => {
    const tiny: KWordIn = { label: 'في', points: [{ i: 1, prio: 5 }], widthPx: 20 };
    const r = distributeKashidas([tiny, W6[0]!], 21, A); // N=3، C=0+2
    expect(r.used).toBe(2);
    expect(r.perPoint.every((e) => e.word === 1)).toBe(true);
    expect(r.capacityExceeded).toBe(true);
  });
  it('H11: تكرار الكلمة — كل ظهور مستقل (توزيع حتمي لا تخصيصاً)', () => {
    const a: KWordIn = { label: 'سلام', points: [{ i: 1, prio: 0 }], widthPx: 300 };
    const b: KWordIn = { label: 'سلام', points: [{ i: 1, prio: 0 }], widthPx: 300 };
    const r = distributeKashidas([a, b], 21, A); // N=3، C=4
    const counts = wordCounts(r);
    expect(counts.get(0)).toBe(1);
    expect(counts.get(1)).toBe(2);
  });
  it('H12: سطر مختلط — اللاتينية غائبة من المدخلات والانتشار على العربية بترتيبها المنطقي', () => {
    const r = distributeKashidas([W6[0]!, W6[1]!], 21, A); // N=3 > W=2
    expect(r.used).toBe(3);
    expect(r.perPoint[0]!.word).toBe(0);
    expect(r.perPoint.length).toBe(3);
  });
  it('EX: سطر A06 §5 (محاكاة المتحكم نقياً) — الخطة الحرفية وΣ = gap = 36 بالضبط', () => {
    const words: KWordIn[] = [
      { label: 'استخدم', points: [{ i: 2, prio: 0 }, { i: 4, prio: 1 }, { i: 3, prio: 5 }], widthPx: 105 },
      { label: 'مرات', points: [{ i: 1, prio: 5 }], widthPx: 45 },
    ];
    const gap = 36;
    const S = 4;
    const capPx = capacityPx(words, A); // 21 > 0 ⇒ سقف الفراغ يعمل (A06-D3)
    expect(capPx).toBe(21);
    const budget1 = Math.min(gap, S * 0.5 * 7); // 4 × 3.5 = 14
    const R = gap - budget1; // 22
    const r = distributeKashidas(words, R, A);
    expect(fmtPlan(r, words)).toBe('استخدم@2×1 + استخدم@4×1 + مرات@1×1');
    expect(r.used).toBe(3);
    expect(r.T).toBe(1);
    const f = finalizeSpaces(r.T, S);
    const sum = budget1 + r.used * A + f.extras.reduce((s, x) => s + x, 0);
    expect(sum).toBeCloseTo(gap, 9);
  });
  it('MATH: centeredSpread — k عنصراً تصاعدية مميّزة داخل [0,m) لكل 1≤k≤m≤12؛ k=1 الأوسط وk=m الكل', () => {
    for (let m = 1; m <= 12; m++) {
      for (let k = 1; k <= m; k++) {
        const idx = centeredSpread(k, m);
        expect(idx.length, `k=${k} m=${m}`).toBe(k);
        expect(idx.every((v, j) => v >= 0 && v < m && (j === 0 || idx[j - 1]! < v)), `k=${k} m=${m}`).toBe(true);
      }
    }
    expect(centeredSpread(1, 5)).toEqual([2]);
    expect(centeredSpread(1, 6)).toEqual([3]);
    expect(centeredSpread(4, 4)).toEqual([0, 1, 2, 3]);
  });
  it('MATH: finalizeSpaces — T=6.99 على 7 فرص: Σ=6.99 بدقة ≤1e-12 وتساوٍ شبه تام بين الأسهم', () => {
    const f = finalizeSpaces(6.99, 7);
    const sum = f.extras.reduce((s, x) => s + x, 0);
    expect(Math.abs(sum - 6.99)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(f.extras[0]! - 6.99 / 7)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(f.extras[6]! - 6.99 / 7)).toBeLessThanOrEqual(1e-9);
    expect(f.unabsorbed).toBe(0);
  });
  it('capacityPx — سعة السطر الكلية بالبكسل (C×A) تُحسب قبل شريحة الفراغات', () => {
    expect(capacityPx(W6, A)).toBe(63); // C=9
    expect(capacityPx([], A)).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// القبعات والسياسة — maxPerWord / maxPerPoint / ρ (C03 D2 §جدول)
// ═══════════════════════════════════════════════════════════════════════════
describe('القبعات والسياسة المحقونة (C03 D2: 2 / 3 / 0.25 — قابلة للضبط)', () => {
  it('الثوابت الافتراضية المحافظة: maxPerWord=2، maxPerPoint=3، ρ=0.25 — وحدود الصلاحية', () => {
    expect(KASHIDA_DEFAULT_POLICY).toEqual({ maxPerWord: 2, maxPerPoint: 3, maxStretchRatio: 0.25 });
    expect(KASHIDA_DEFAULT_POLICY.maxPerWord).toBeGreaterThanOrEqual(1);
    expect(KASHIDA_DEFAULT_POLICY.maxPerPoint).toBeGreaterThanOrEqual(1);
    expect(KASHIDA_DEFAULT_POLICY.maxStretchRatio).toBeGreaterThan(0);
    expect(KASHIDA_DEFAULT_POLICY.maxStretchRatio).toBeLessThanOrEqual(1);
  });
  it('ρ يشتق maxK_word من العرض: السعة رتيبة تصاعدياً مع widthPx («في» 0 → «مرات» 1 → «استخدم» 2)', () => {
    const mk = (widthPx: number): KWordIn => ({ label: 'كلمة', points: [{ i: 1, prio: 5 }, { i: 2, prio: 5 }], widthPx });
    const caps = [20, 28, 45, 56, 100, 300].map((w) => capacityPx([mk(w)], A));
    expect(caps).toEqual([0, 7, 7, 14, 14, 14]); // floor(0.25w/7) حتى سقف maxPerWord
    for (let j = 1; j < caps.length; j++) expect(caps[j]!).toBeGreaterThanOrEqual(caps[j - 1]!);
    const r = distributeKashidas([{ label: 'في', points: [{ i: 1, prio: 5 }], widthPx: 20 }], 21, A);
    expect(r.used).toBe(0); // الجزيئة خارج التوزيع أصلاً
  });
  it('maxPerWord يقبّض الكلمة الطويلة: floor(ρ·300/7)=10 لكن السقط 2 («النسبة لا تعضّ بعد الطول»)', () => {
    const w: KWordIn = { label: 'ممدودة', points: [{ i: 1, prio: 0 }, { i: 2, prio: 5 }], widthPx: 300 };
    const r = distributeKashidas([w], 35, A); // N=5
    expect(r.used).toBe(2);
    expect(r.perPoint.length).toBe(2); // مميّزان لا تكديس
    expect(r.perPoint.every((e) => e.glyphs === 1)).toBe(true);
  });
  it('maxPerPoint يحدّ التكديس عند الوصلة الواحدة (حد جمالي — الخطية ميكانيكية حتى k=32)', () => {
    const w: KWordIn = { label: 'نقطة', points: [{ i: 1, prio: 0 }], widthPx: 300 };
    const r2 = distributeKashidas([w], 35, A, { maxPerWord: 5, maxPerPoint: 2, maxStretchRatio: 0.25 });
    expect(r2.used).toBe(2);
    expect(r2.perPoint[0]!.glyphs).toBe(2);
    const r3 = distributeKashidas([w], 35, A, { maxPerWord: 5, maxPerPoint: 3, maxStretchRatio: 0.25 });
    expect(r3.used).toBe(3);
    expect(r3.perPoint[0]!.glyphs).toBe(3);
  });
  it('maxK (سقف المُنتِج الخارجي) لا يُرفع أبداً: يسيطر مهما سمحت السياسة', () => {
    const w: KWordIn = { label: 'محروسة', points: [{ i: 1, prio: 0 }, { i: 2, prio: 5 }], widthPx: 300, maxK: 1 };
    const r = distributeKashidas([w], 35, A, { maxPerWord: 5, maxPerPoint: 3, maxStretchRatio: 0.25 });
    expect(r.used).toBe(1);
    expect(r.perPoint.length).toBe(1);
  });
  it('سياسة محقونة: strict(1)=نمط LO الصارم (واحدة لكل كلمة دائماً) وnarrow(3) للأعمدة', () => {
    const strict = distributeKashidas(W6, 63, A, { maxPerWord: 1, maxPerPoint: 3, maxStretchRatio: 0.25 });
    expect(strict.used).toBe(6);
    expect([...new Set(wordCounts(strict).values())].join()).toBe('1');
    expect(strict.capacityExceeded).toBe(true); // N=9 > C=6
    const narrow = distributeKashidas(W6, 77, A, { maxPerWord: 3, maxPerPoint: 3, maxStretchRatio: 0.25 });
    expect(narrow.used).toBe(11); // C=11 = 3+1+3+1+1+2
    expect(narrow.capacityExceeded).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// خصائص عامة — حتمية · رتابة · محفوظات بنيوية · لا فشل صامت (C03 INV)
// ═══════════════════════════════════════════════════════════════════════════
describe('خصائص عامة — حتمية ورتابة ومحفوظات (C03 §3.2 تعقيد/§4 INV)', () => {
  it('الحتمية: نداءان متطابقان → deep equal (نقطة دالة — مدخلات مجمّدة)', () => {
    const a = distributeKashidas(W6, 63, A);
    const b = distributeKashidas(W6, 63, A);
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const pa = distributeKashidas(W6, 63, A, { maxPerWord: 3, maxPerPoint: 3, maxStretchRatio: 0.25 });
    const pb = distributeKashidas(W6, 63, A, { maxPerWord: 3, maxPerPoint: 3, maxStretchRatio: 0.25 });
    expect(pa).toEqual(pb);
  });
  it('الحتمية العشوائية: 200 سيناريو ببذرة ثابتة — ناتجان JSON متطابقان لكل سيناريو', () => {
    for (const { words, R } of scenarios()) {
      const r1 = distributeKashidas(words, R, A);
      const r2 = distributeKashidas(words, R, A);
      expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
    }
  });
  it('الرتابة: R أكبر → used لا يصغر (sweep على W6 حتى تجاوز السعة)', () => {
    let prev = -1;
    for (let R = 0; R <= 140; R++) {
      const used = distributeKashidas(W6, R, A).used;
      expect(used).toBeGreaterThanOrEqual(prev);
      prev = used;
    }
    expect(prev).toBe(9); // فوق السعة تُملأ C=9 فقط وتبقى القبعات صلبة
  });
  it('Σ محفوظة: used×A + T = R بالضبط وT ≥ 0 وused ≤ C (200 سيناريو)', () => {
    for (const { words, R } of scenarios()) {
      const r = distributeKashidas(words, R, A);
      expect(r.used * A + r.T, `R=${R}`).toBe(R);
      expect(r.T).toBeGreaterThanOrEqual(0);
      expect(r.used).toBeLessThanOrEqual(r.C);
    }
  });
  it('القبعات وwater-filling: taken ≤ capOf وmax(رتبة)−min(رتبة) ≤ 1 (200 سيناريو)', () => {
    for (const { words, R } of scenarios()) {
      const r = distributeKashidas(words, R, A);
      const counts = wordCounts(r);
      const withCap: number[] = [];
      words.forEach((w, i) => {
        const cap = capOf(w);
        expect(counts.get(i) ?? 0, `w${i}`).toBeLessThanOrEqual(cap);
        if (cap > 0) withCap.push(counts.get(i) ?? 0);
      });
      if (withCap.length > 0) {
        expect(Math.max(...withCap) - Math.min(...withCap)).toBeLessThanOrEqual(1);
      }
    }
  });
  it('الفشل الصامت ممنوع: A≤0 (صفر أو سالب) → خطة فارغة بلا استثناء (space-only)', () => {
    for (const bad of [0, -7]) {
      const r = distributeKashidas(W6, 36, bad);
      expect(r.used).toBe(0);
      expect(r.perPoint).toEqual([]);
      expect(r.mode).toBe('space-only');
      expect(r.T).toBe(36);
    }
    const none = distributeKashidas([], 36, A);
    expect(none.used).toBe(0);
    expect(none.mode).toBe('space-only');
    const zero = distributeKashidas(W6, 0, A);
    expect(zero.used).toBe(0);
    expect(zero.T).toBe(0);
    expect(zero.mode).toBe('kashida');
  });
});
