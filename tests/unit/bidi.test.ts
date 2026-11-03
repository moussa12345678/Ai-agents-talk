// اختبارات Bidi — غلاف bidi-js (UAX#9 rev 13 — ADR-0009 / PHASE 07)
// التصنيف يُثبَّت على حقيقة bidi-js (س=AL · 5=EN · ٣=AN) لا على نموذج L/N
// المبسط القديم؛ السلوكيات الجديدة: CS (U+060C)، AN/EN منفصلان، N0، L1،
// العوازل، قناع Astral (😀)، ودمج الزمامية (المستويان 0 و2 كلاهما ltr).
import { describe, expect, it } from 'vitest';
import { charTypeName, splitRuns, visualRuns } from '@main/services/typesetting/bidi';

describe('BidiService (bidi-js wrapper)', () => {
  it('charTypeName: التصنيف الحقيقي وفق UAX#9 (س=AL · a=L · 5=EN · ٣=AN · مسافة=WS · حركة=NSM · 😀=ON)', () => {
    expect(charTypeName('س')).toBe('AL'); // الحرف العربي AL لا R (فرق حاسم في W2: EN بعد AL ← AN)
    expect(charTypeName('a')).toBe('L');
    expect(charTypeName('5')).toBe('EN'); // لا L — قاعدة W7 هي التي تجعل عرضه لاتينياً
    expect(charTypeName('٣')).toBe('AN'); // لا L — رقم هندي (PL3-092 حلّه العرض لا التصنيف)
    expect(charTypeName(' ')).toBe('WS');
    expect(charTypeName('。')).toBe('ON');
    expect(charTypeName('\u064F')).toBe('NSM'); // الحركات علامات لا اتجاه (P06-D2)
    expect(charTypeName('😀')).toBe('ON'); // الزوج الكامل يقرأ كنقطة ترميز واحدة
    expect(charTypeName('،')).toBe('CS'); // U+060C فاصل مشترك — PL3-097
    expect(charTypeName('٪')).toBe('ET'); // ٪ المئوية العربية ET — إغلاق الجزء الثاني من PL3-097 (P07-A10)
  });

  it('splits mixed line into directional runs (logical order, neutrals join adjacent runs)', () => {
    const runs = splitRuns('عربيabc 123');
    expect(runs.map((r) => r.dir)).toEqual(['rtl', 'ltr']);
    expect(runs[0]!.text).toBe('عربي');
    expect(runs[1]!.text).toBe('abc 123'); // المسافة داخل الـ run اللاتيني — لا يتيم
  });

  it('visual order for RTL base reverses run order (عربي rightmost)', () => {
    const visual = visualRuns('عربيabc', 'rtl');
    expect(visual.map((r) => r.dir)).toEqual(['ltr', 'rtl']); // abc يساراً ثم عربي يميناً
    expect(visual[1]!.text).toBe('عربي');
  });

  it('LTR base keeps order', () => {
    const visual = visualRuns('عربيabc', 'ltr');
    expect(visual.map((r) => r.dir)).toEqual(['rtl', 'ltr']);
  });

  it('digits stay LTR inside Arabic sentence', () => {
    const visual = visualRuns('الفصل 123 من 456', 'rtl');
    const joined = visual.map((r) => r.text).join('|');
    expect(joined).toContain('123');
    expect(joined).toContain('456');
    const digitsRuns = visual.filter((r) => /[0-9]/.test(r.text));
    for (const r of digitsRuns) expect(r.dir).toBe('ltr');
  });

  it('pure Arabic line = single RTL run', () => {
    const visual = visualRuns('مرحبا بالعالم', 'rtl');
    expect(visual.length).toBe(1);
    expect(visual[0]!.dir).toBe('rtl');
  });

  it('لا حلقة لا نهائية: نصوص مختلطة معقدة تُنهى دائماً', () => {
    const tricky = ['عربيabc 123', '!!! ??? …...', 'a b c', ' فاصلة بداية', 'نص 1 و 2 و 3', 'مختلط (mixed) نص'];
    for (const t of tricky) {
      const runs = splitRuns(t, 'rtl');
      expect(runs.length).toBeGreaterThan(0);
      expect(runs.map((r) => r.text).join('')).toBe(t); // لا فقدان حروف
    }
  });

  // ── PHASE 07: ثوابت بنيوية (S4-005 — البدايات المطلقة والحدود) ──────────────
  it('الثوابت البنيوية: اتحاد الـruns = النص، بدايات متصاعدة عند حدود نقاط ترميز، تغطية كاملة', () => {
    const battery = ['نص 😀 مرحبا ١٢٣ hi', 'عربيabc 123', '٣،٥', '⁦hi!!!⁩ نص', 'خصم 100%', '٩٦٦ ١٢ ٣٤٥ ٦٧٨٩', 'a😀b', ''];
    for (const t of battery) {
      const runs = splitRuns(t, 'rtl');
      expect(runs.map((r) => r.text).join('')).toBe(t);
      let prev = 0;
      for (const r of runs) {
        expect(r.start).toBeGreaterThanOrEqual(prev);
        // حد نقطة ترميز: لا بداية عند نصف زوج فضائي (low surrogate)
        const cu = t.charCodeAt(r.start);
        expect(cu < 0xdc00 || cu > 0xdfff).toBe(true);
        prev = r.start + r.text.length;
      }
      expect(prev).toBe(t.length); // تغطية كاملة بلا فجوات
      // تعاقب الاتجاهات دائماً (P07-A09: حارس خاصية الدمج القصوى)
      for (let i = 1; i < runs.length; i++) expect(runs[i]!.dir).not.toBe(runs[i - 1]!.dir);
    }
  });

  it('offset: البدايات مطلقة — إزاحة السطر تُضاف لكل run (S4-005)', () => {
    const runs = splitRuns('عربيabc', 'rtl', 10);
    expect(runs.map((r) => r.start)).toEqual([10, 14]);
    const visual = visualRuns('عربيabc', 'rtl', 10);
    expect(visual.map((r) => r.start)).toEqual([14, 10]); // البصري معكوس والبدايات منطقية مطلقة
  });

  it('الترتيب البصري: أساس RTL يعكس — وسطر كله مستويات ≥1 يُعكس حتى تحت LTR (L2 كامل)', () => {
    const visual = visualRuns('نص 1 و 2 و 3', 'rtl');
    expect(visual.map((r) => r.start)).toEqual([11, 8, 7, 4, 3, 0]); // الأرقام يساراً بترتيبها
    // سطر غالب عربي تحت أساس LTR: كل المستويات ≥1 فيُعكس السطر كاملاً —
    // القراءة من اليمين تبقى «نص 1 و 2 و 3» (المحرك القديم كان يعرضها معكوسة القراءة)
    const visualL = visualRuns('نص 1 و 2 و 3', 'ltr');
    expect(visualL.map((r) => r.start)).toEqual([11, 8, 7, 4, 3, 0]);
    // بينما سطر لاتيني غالب تحت LTR: المستوى 0 لا يُعكس — الهوية
    // (المسافة هنا تتبع اتجاه الفقرة LTR فتنضم للاتيني — عكس سلوك أساس RTL)
    const mixedL = visualRuns('نص abc', 'ltr');
    expect(mixedL.map((r) => r.start)).toEqual([0, 2]);
  });

  it('مدخلات حدّية: نص فارغ → [] · محرف واحد يتبع صنفه', () => {
    expect(splitRuns('', 'rtl')).toEqual([]);
    expect(splitRuns('س', 'rtl').map((r) => r.dir)).toEqual(['rtl']);
    expect(splitRuns('a', 'rtl').map((r) => r.dir)).toEqual(['ltr']);
    expect(splitRuns('٣', 'rtl').map((r) => r.dir)).toEqual(['ltr']); // AN يعرض لاتينياً (حارس انعكاس الزمامية M1)
  });

  it('محايد خالص يتبع أساس الفقرة، وسطر لاتيني بادئ بمحايد: المحايد قبل الن العربي يبقى لاتينياً', () => {
    expect(splitRuns('!!! ??? …...', 'rtl').map((r) => r.dir)).toEqual(['rtl']);
    expect(splitRuns('!!! ??? …...', 'ltr').map((r) => r.dir)).toEqual(['ltr']);
    // حساسية الأساس (حارس تمرير قيمة أساس غير نصية إلى bidi-js)
    const runs = splitRuns('!!! نص', 'ltr');
    expect(runs.map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'ltr', '!!! '],
      [4, 'rtl', 'نص'],
    ]);
  });

  // ── PHASE 07: قواعد UAX#9 التي كانت مفقودة (إغلاق S4-009) ──────────────────
  it('U+060C (CS): بين الحروف العربية داخل الـrun العربي، وبين الأرقام الهندية يطوي الرقم كله LTR (W4)', () => {
    expect(splitRuns('ا،ب', 'rtl').map((r) => [r.dir, r.text])).toEqual([['rtl', 'ا،ب']]); // PL3-097
    expect(splitRuns('٣،٥', 'rtl').map((r) => [r.dir, r.text])).toEqual([['ltr', '٣،٥']]); // كانت 3 runs
    expect(splitRuns('١٢٣،٤٥٦', 'rtl').map((r) => [r.dir, r.text])).toEqual([['ltr', '١٢٣،٤٥٦']]);
  });

  it('AN/EN منفصلان (I-rules): السعر ١٢٣٫٤٥ / 123.45 — إغلاق مسبار S4-009 الحي', () => {
    const runs = splitRuns('السعر ١٢٣٫٤٥ / 123.45', 'rtl');
    expect(runs.map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'rtl', 'السعر '],
      [6, 'ltr', '١٢٣٫٤٥'],
      [12, 'rtl', ' / '],
      [15, 'ltr', '123.45'],
    ]);
    // البصري: 123.45 / ١٢٣٫٤٥ السعر — بترتيب القراءة لا معكوساً
    const v = visualRuns('السعر ١٢٣٫٤٥ / 123.45', 'rtl');
    expect(v.map((r) => r.text)).toEqual(['123.45', ' / ', '١٢٣٫٤٥', 'السعر ']);
    expect(splitRuns('٣٫١٤', 'rtl').map((r) => r.dir)).toEqual(['ltr']); // AN + فاصلة عشرية هندية
    expect(splitRuns('123.45', 'rtl').map((r) => r.dir)).toEqual(['ltr']);
    // مجموعات الأرقام الهندية المفصولة بمسافات: كل مجموعة LTR والمسافات تتبع الأساس
    const phone = splitRuns('٩٦٦ ١٢ ٣٤٥ ٦٧٨٩', 'rtl');
    expect(phone.map((r) => r.start)).toEqual([0, 3, 4, 6, 7, 10, 11]);
    for (const r of phone.filter((x) => /[٠-٩]/.test(x.text))) expect(r.dir).toBe('ltr');
  });

  it('N0 (الأقواس المزدوجة): قوس لاتيني حول عربي في أساس LTR يبقى داخل الـrun العربي', () => {
    const runs = splitRuns('مرحبا (عربي) world', 'ltr');
    expect(runs.map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'rtl', 'مرحبا (عربي)'], // القوسان داخل الـrun العربي — كانت تنشطر
      [12, 'ltr', ' world'],
    ]);
  });

  it('ET (المئوية/العملة): «خصم 100%» — الرقم لاتيني والعلامة تتبع الأساس (W2 يسبق W5)', () => {
    const runs = splitRuns('خصم 100%', 'rtl');
    expect(runs.map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'rtl', 'خصم '],
      [4, 'ltr', '100'],
      [7, 'rtl', '%'],
    ]);
  });

  it('L1: المسافة الختامية تتبع مستوى الفقرة — «مرحبا 123 » rtl: الثالث rtl @9', () => {
    const runs = splitRuns('مرحبا 123 ', 'rtl');
    expect(runs.map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'rtl', 'مرحبا '],
      [6, 'ltr', '123'],
      [9, 'rtl', ' '],
    ]);
    // والمسافة بين عربي ورقم في أساس LTR تتبع العربي (N1: EN يؤثر كـ R)
    const ltr = splitRuns('مرحبا 123', 'ltr');
    expect(ltr.map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'rtl', 'مرحبا '],
      [6, 'ltr', '123'],
    ]);
  });

  // ── PHASE 07: قناع Astral (خلل bidi-js: الزوج الفضائي يسقط كـ L) ────────────
  it('قناع Astral: 😀 في سياق RTL يقع في run عربي، وفي سياق لاتيني يندمج (N1 عبر الصنف الحقيقي ON)', () => {
    expect(splitRuns('😀abc', 'rtl').map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'rtl', '😀'],
      [2, 'ltr', 'abc'], // start=2: وحدتا UTF-16 للزوج — الحد سليم
    ]);
    expect(splitRuns('😀', 'rtl').map((r) => r.dir)).toEqual(['rtl']);
    expect(splitRuns('😀', 'ltr').map((r) => r.dir)).toEqual(['ltr']);
    expect(splitRuns('نص 😀 نص', 'rtl').map((r) => r.dir)).toEqual(['rtl']); // ON بين R وR → R (N1)
    expect(splitRuns('a😀b', 'rtl').map((r) => [r.dir, r.text])).toEqual([['ltr', 'a😀b']]); // ON بين L وL → L
    // حرف فضائي حقيقي من صنف L: يبقى لاتينياً دون قناع (هوية)
    expect(splitRuns('𝐀abc', 'rtl').map((r) => [r.dir, r.text])).toEqual([['ltr', '𝐀abc']]);
    // عائلة إيموجي (زوجان + ZWJ): كلها محايدة ON → run عربي واحد في سياق RTL
    expect(splitRuns('نص 👨‍👩‍👦 نص', 'rtl').map((r) => r.dir)).toEqual(['rtl']);
  });

  it('العوازل (X-rules): ⁦hi!!!⁩ داخل نص عربي — المحتوى المعزول run لاتيني سليم', () => {
    const runs = splitRuns('⁦hi!!!⁩ نص', 'rtl');
    expect(runs.map((r) => [r.start, r.dir, r.text])).toEqual([
      [0, 'rtl', '⁦'],
      [1, 'ltr', 'hi!!!'], // كانت !!! تسرب إلى run عربي
      [6, 'rtl', '⁩ نص'],
    ]);
  });

  it('دمج الزمامية: مستويان 0 و2 كلاهما ltr — «abc١٢٣» run واحد (حارس إسقاط الدمج M2)', () => {
    expect(splitRuns('abc١٢٣', 'ltr').map((r) => [r.dir, r.text])).toEqual([['ltr', 'abc١٢٣']]);
    expect(splitRuns('abc١٢٣', 'rtl').map((r) => [r.dir, r.text])).toEqual([['ltr', 'abc١٢٣']]);
  });

  it('المحارف اليتيمة (نصف زوج بلا قرينة): تُقاد إلى ON حتمياً — لا سقوط L الافتراضي (P07-A09)', () => {
    // نصف زوج سافل بداية النص: ON في sos RTL ← N2 ← run عربي
    const runs = splitRuns('\uDFFFabc', 'rtl');
    expect(runs.map((r) => [r.start, r.dir])).toEqual([
      [0, 'rtl'],
      [1, 'ltr'],
    ]);
    expect(runs.map((r) => r.text).join('')).toBe('\uDFFFabc'); // النص محفوظ من الأصل
    // نصف زوج عالٍ بين لاتينيين: ON بين L وL ← N1 ← run واحد
    expect(splitRuns('a\uD800b', 'ltr').map((r) => r.dir)).toEqual(['ltr']);
    expect(splitRuns('a\uD800b', 'ltr').map((r) => r.text).join('')).toBe('a\uD800b');
  });

  it('ضوابط التضمين المهملة U+202A–U+202E تُحيَّد (BN) — لا تنقلب الزمامية تحت RLO', () => {
    const runs = splitRuns('a\u202Eb', 'ltr'); // RLO مهمل: لا يقلب اتجاه العرض
    expect(runs.map((r) => r.dir)).toEqual(['ltr']);
    expect(runs.map((r) => r.text).join('')).toBe('a\u202Eb');
  });
});
