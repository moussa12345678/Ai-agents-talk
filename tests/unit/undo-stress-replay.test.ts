// ═══════════════════════════════════════════════════════════════════════════
// P16-G03 — إجهاد التراجع الرسمي: 200-op stress replay (لوحة G · تجسيد
// الاختبارات النهائية · المرحلة 16 · FR-T4-013 · صف المصفوفة #16).
//
// حرف صف المصفوفة #16: «Undo/Redo sound — Phase 16/18: coalescing + 200-op
// stress replay (existing stress data re-run)». بحث A06-§4 أثبت أن المرجع
// الموثق — P21-02 (docs/pre-layer-3/phase-21/STRESS_TEST_REPORT.md: «210 ops →
// 200 undo + 200 redo exact round-trip») المبنيّ على بيانات P09-05
// (docs/pre-layer-3/phase-09/TEXT_EDITING_REPORT.md: 200 إعادة متتالية حية) —
// **لا يوجد كاختبار ملتزم في tests/** (grep: صفر). هذا الملف يجسّده رسمياً:
// نفس بيانات الإجهاد تُعاد تشغيلها عبر CommandStack الجديد (دمج S3R — هبوط
// D04/E02 في commandStack.ts) بأربع عدسات مقيسة:
//
//   1) السيناريو المرجعي 210 عمليات متغايرة (خليط P09-05 الواقعي: 120 كتابة
//      متصلة على كتلتين بالتناوب + 30 كتابة بعد فواصل selectLayer كل 10 +
//      20 IME-commit + 20 تغيير نمط + 20 إزاحة) ⇒ بنية مكتومة من الفواصل +
//      ذهاب-عودة بالبت + صفر فقد/طرد.
//   3) الحد الأقصى الحقيقي: عمليات متصلة بلا فواصل ⇒ صمام 200/جريان
//      (B03 §3-ب · قرار D04 §§3) يفتح جرياناً ثانياً: عند 250 متصلة ⇒ وحدتان
//      [×200][×50] (أرقام D04 §§3 الحرفية)؛ وعند 500 متصلة يعيد الفتح كل 200
//      ⇒ 3 وحدات [×200][×200][×100] — القياس هو الحكم (لا «وحدتان» عند 500:
//      عقد الصمام «جريان جديد كل 200 عملية» لا فتحة واحدة مدى الحياة).
//   4) الطرد المعلَن: 300 جريان منفصل × 1 عملية فوق السقف ⇒ onEvict×100 =
//      الزائد بالضبط — لا فقد صامت (إغلاق عيوب A02).
//   5) إعادة التشغيل (replay الحرفي): serialize → مكدس جديد → نفس undo/redo
//      (استمرارية التاريخ عبر إعادة الفتح — عقد serialize القائم).
//
// بيئة node تكفي (النواة لا تلمس DOM — نمط core.test.ts). لا ساعة في قرار
// الدمج (B03 §3: قمة المكدس · المفتاح · الفاعل · الصمام) فالسيناريو حتمي بلا
// مؤقتات وهمية. سياسة المفتاح هنا مرآة coalesceKeyOf في store.ts (S3R:
// جريان الكتابة patch.text حصراً — ما عداه جلسة-من-1).
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { CommandStack } from '@shared/editor/commandStack';

// ── الرقم المكتوم بدقة من فواصل السيناريو المرجعي (كل جريان متصل = أمر واحد) ──
//    12 جولة كتابة متناوبة على كتلتين (12 × 10 = 120 عملية)    ⇒ 12 أمراً (×10)
//  +  3 مجموعات كتابة بعد فواصل selectLayer كل 10 (3 × 10 = 30) ⇒ 3 أوامر (×10 · ×10 · ×30)
//  +  20 IME-commit تنضم لآخر جريان مفتوح (C04 §1: لا تختمه)   ⇒ 0 أمر جديد (الأخير يصبح ×30)
//  +  20 تغيير نمط (fontSize — بلا مفتاح تحت S3R: جلسة-من-1)   ⇒ 20 أمراً منفرداً
//  +  20 إزاحة (layer:move — بلا مفتاح: جلسة-من-1)             ⇒ 20 أمراً منفرداً
// ═════════════════════════════════════════════════════════════════════════
//  =  210 عمليات خام ⇒ REFERENCE_UNITS = 55 وحدة (15 جريان كتابة مدموج + 40
//     جلسة-من-1) — 55 < سقف الوحدات 200 ⇒ لا طرد ولا فقد.
const REFERENCE_UNITS = 55;

describe('undo-stress-replay — الإجهاد الرسمي 200-op (P16-G03 · صف المصفوفة #16 · FR-T4-013)', () => {
  // ── آلة الحالة (نمط core.test.ts/سائق D04): كتلتان نصيتان + طبقة ──
  interface StressDoc {
    blocks: Record<string, { text: string; fontSize: number }>;
    layers: Record<string, { x: number; y: number }>;
  }
  const cloneDoc = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const snap = (v: unknown): string => JSON.stringify(v);

  function makeApplier(st: StressDoc) {
    const applyPatch = (p: unknown) => {
      const q = p as { id: string; patch: Record<string, unknown> };
      if ('text' in q.patch || 'fontSize' in q.patch) {
        const b = st.blocks[q.id]!;
        if ('text' in q.patch) b.text = q.patch.text as string;
        if ('fontSize' in q.patch) b.fontSize = q.patch.fontSize as number;
      } else if ('bbox' in q.patch) {
        const l = st.layers[q.id]!;
        const bb = q.patch.bbox as { x: number; y: number };
        l.x = bb.x;
        l.y = bb.y;
      }
    };
    // inverse عندنا لقطة كاملة فتُطبَّق بنفس دلالة payload (عقد B03 §4 «✓ سليم»)
    return { apply: (p: unknown) => applyPatch(p), applyInverse: (i: unknown) => applyPatch(i) };
  }

  /** طول الجريان من التسمية: آخر (×N) هو الجاري (التسمية تراكمية — B03 §5-إصلاح 7)؛ جلسة-من-1 ⇒ null */
  const runLen = (label: string): number | null => {
    const ms = [...label.matchAll(/\(×(\d+)\)/g)];
    return ms.length > 0 ? Number(ms[ms.length - 1]![1]) : null;
  };

  // ── بيانات الإجهاد المعاد تشغيلها (نص عربي واقعي — نمط سائق D04) ──
  const TYPING = {
    'tb-1': 'كان الليل طويلاً في مدينة الأحلام والأبطال يراقبون النجوم',
    'tb-2': 'والفجر يقترب على أسطح البيوت القديمة يحمل حلماً جديداً للساهرين',
  };
  const IME_WORDS = [
    'الغدَ ', 'يأتي ', 'بسُدّةٍ ', 'جديدة ', 'فانتظروا ', 'النهاية ', 'الكبرى ', 'يا ',
    'أصدقاء ', 'الحقيقة ', 'المُروية ', 'تماماً ', 'ثمّ ', 'يعود ', 'الهدوء ', 'إلى ',
    'الشوارع ', 'الضيّقة ', 'حين ', 'تنام ',
  ]; // 20 تكديس compositionend — كل تكديس عملية واحدة تنضم للجريان المفتوح (B02/C04 §1)
  const INITIAL: StressDoc = {
    blocks: {
      'tb-1': { text: '«بداية» ', fontSize: 18 },
      'tb-2': { text: '«خاتمة» ', fontSize: 18 },
    },
    layers: { 'ly-1': { x: 0, y: 0 } },
  };

  interface ReferenceRun {
    st: StressDoc;
    stack: CommandStack;
    evicts: string[];
    initialSnap: string;
    finalSnap: string;
  }

  /** بناء السيناريو المرجعي (210 عمليات خام — الخليط الواقعي من بيانات P09-05) عبر S3R */
  function buildReference(): ReferenceRun {
    const st = cloneDoc(INITIAL);
    const evicts: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onEvict: (c) => evicts.push(c.label) });
    const cursor: Record<string, number> = {};
    const typeChars = (id: string, n: number) => {
      const src = TYPING[id as keyof typeof TYPING];
      const at = cursor[id] ?? 0;
      for (let k = 0; k < n; k++) {
        const before = st.blocks[id]!.text;
        const text = before + src[(at + k) % src.length]!;
        stack.execute(
          'text:update',
          { id, patch: { text } },
          { id, patch: { text: before } },
          'كتابة: إدخال حرف',
          { actor: 'user', coalesceKey: `text:update|${id}|text` },
        );
      }
      cursor[id] = at + n;
    };
    const imeCommit = (id: string) => {
      for (const w of IME_WORDS) {
        const before = st.blocks[id]!.text;
        stack.execute(
          'text:update',
          { id, patch: { text: before + w } },
          { id, patch: { text: before } },
          'IME: تكديس compositionend',
          { actor: 'user', coalesceKey: `text:update|${id}|text` },
        );
      }
    };

    // (أ) 120 كتابة متصلة على كتلتين بالتناوب: 12 جولة × 10 ضغطات — تبديل الكتلة
    //     فاصل ظاهر (selectLayer في المتجر ⇒ closeRun + مفتاح مغاير أصلاً).
    for (let burst = 0; burst < 12; burst++) {
      if (burst > 0) stack.closeRun(); // فاصل selectLayer عند تبديل الكتلة
      typeChars(burst % 2 === 0 ? 'tb-1' : 'tb-2', 10);
    }
    // (ب) 30 كتابة بعد فواصل selectLayer كل 10: 3 مجموعات × 10 على tb-1.
    for (let group = 0; group < 3; group++) {
      stack.closeRun(); // فاصل selectLayer (كل 10 عمليات)
      typeChars('tb-1', 10);
    }
    // (ج) 20 IME-commit على tb-1: تنضم لآخر جريان مفتوح ولا تختمه (C04 §1 · B02).
    imeCommit('tb-1');
    // (د) 20 تغيير نمط (fontSize): patch مفتاحه غير text ⇒ بلا مفتاح تحت S3R (جلسة-من-1).
    for (let i = 0; i < 20; i++) {
      const before = st.blocks['tb-1']!.fontSize;
      stack.execute(
        'text:update',
        { id: 'tb-1', patch: { fontSize: 20 + i } },
        { id: 'tb-1', patch: { fontSize: before } },
        'تغيير حجم الخط',
        { actor: 'user' },
      );
    }
    // (هـ) 20 إزاحة (layer:move): أمر مستقل قابل للتراجع خطوة-خطوة (عقد VSCode/B03 §1).
    for (let i = 0; i < 20; i++) {
      const before = { ...st.layers['ly-1']! };
      stack.execute(
        'layer:move',
        { id: 'ly-1', patch: { bbox: { x: 5 * (i + 1), y: -2 * (i + 1) } } },
        { id: 'ly-1', patch: { bbox: before } },
        'إزاحة طبقة',
        { actor: 'user' },
      );
    }
    return { st, stack, evicts, initialSnap: snap(INITIAL), finalSnap: snap(st) };
  }

  // ══════════════════ 1) السيناريو المرجعي 210 عمليات ══════════════════

  it('المرجعي (بيانات P09-05/P21-02): 210 عمليات ⇒ 55 وحدة مكتومة من الفواصل · صفر فقد · onEvict=0', () => {
    const { stack, evicts } = buildReference();

    // (أ) الرقم المكتوم في التوقع — من جدول الاشتقاق أعلى الملف:
    expect(stack.undoCount).toBe(REFERENCE_UNITS);
    expect(stack.commands.length).toBe(REFERENCE_UNITS);
    // (د) سقف 200 على الوحدات: 55 ≪ 200 ⇒ لا ضغط طرد أصلاً:
    expect(stack.undoCount).toBeLessThan(200);
    // البنية الحرفية للمكدس: 15 جريان كتابة (12 جولة ×10 + مجموعتان ×10 بعد
    // الفواصل + جريان كتابة+IME ×30) ثم 20 خطاً منفرداً ثم 20 إزاحة منفردة:
    const labels = stack.commands.map((c) => c.label);
    expect(labels.slice(0, 15).map((l) => runLen(l))).toEqual([
      10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 30,
    ]);
    expect(labels.slice(15, 35)).toEqual(Array.from({ length: 20 }, () => 'تغيير حجم الخط'));
    expect(labels.slice(35, 55)).toEqual(Array.from({ length: 20 }, () => 'إزاحة طبقة'));
    // (د) صفر فقد — محاسبة D04 §§3: كل عملية خام من الـ210 حيّة داخل الوحدات
    // (المدموج داخل وحدة حيّة ليس فقداً — الفقد = ما طُرد فعلاً):
    const alive = stack.commands.reduce((acc, c) => acc + (runLen(c.label) ?? 1), 0);
    expect(alive).toBe(210);
    // (هـ) على مدار السيناريو: onEvict لم يُطلق مرة:
    expect(evicts.length).toBe(0);
  });

  it('المرجعي — الذهاب-العودة: undo×55 يعيد الابتدائي بالبت ثم redo×55 يعيد النهائي بالبت', () => {
    const { st, stack, evicts, initialSnap, finalSnap } = buildReference();

    // (ب) undo ×(عدد الأوامر) ⇒ الحالة الابتدائية بالبت (JSON.stringify متطابق):
    for (let i = 0; i < REFERENCE_UNITS; i++) expect(stack.undo()).not.toBeNull();
    expect(stack.canUndo).toBe(false);
    expect(stack.redoCount).toBe(REFERENCE_UNITS); // عمق الإعادة الفعلي (إصلاح redoLen)
    expect(snap(st)).toBe(initialSnap);
    // (ج) redo ×(نفس العدد) ⇒ الحالة النهائية بالبت:
    for (let i = 0; i < REFERENCE_UNITS; i++) expect(stack.redo()).not.toBeNull();
    expect(stack.canRedo).toBe(false);
    expect(stack.undoCount).toBe(REFERENCE_UNITS);
    expect(snap(st)).toBe(finalSnap);
    // (هـ) ولا طرْد حتى في ذهاب-العودة الكامل (110 حركة مكدس بلا onEvict واحد):
    expect(evicts.length).toBe(0);
  });

  // ══════════════════ 3) الحد الأقصى الحقيقي — قرار الصمام ══════════════════

  /** جريان كتابة واحد متصل بلا أي فاصل (nOps عملية بنفس المفتاح) — آلة قياس الصمام */
  function buildContiguous(nOps: number) {
    const st: StressDoc = {
      blocks: { 'tb-1': { text: '', fontSize: 18 }, 'tb-2': { text: '«خاتمة» ', fontSize: 18 } },
      layers: { 'ly-1': { x: 0, y: 0 } },
    };
    const initialSnap = snap(st);
    const evicts: string[] = [];
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, {
      onEvict: (c) => evicts.push(c.label),
      onRunClose: (c) => closes.push(c.label),
    });
    const K = 'text:update|tb-1|text';
    for (let i = 0; i < nOps; i++) {
      const before = st.blocks['tb-1']!.text;
      stack.execute(
        'text:update',
        { id: 'tb-1', patch: { text: before + 'ـ' } },
        { id: 'tb-1', patch: { text: before } },
        'كتابة',
        { actor: 'user', coalesceKey: K },
      );
    }
    // [D04fix] لقطة ختومات الصمام قبل أي undo (undo نفسه يختم الجريان الثاني
    // المفتوح — عقد C6 — فلا تُخلط قناتا الصمام والتراجع في عدّ واحد):
    const valveCloses = closes.length;
    return { st, stack, evicts, closes, valveCloses, initialSnap, finalSnap: snap(st) };
  }

  it('الصمام يفتح جرياناً ثانياً: 250 متصلة ⇒ وحدتان [×200][×50] (أرقام D04 §§3) + undo-all بالبت', () => {
    const { st, stack, evicts, closes, valveCloses, initialSnap, finalSnap } = buildContiguous(250);

    // قرار الصمام RUN_OPS_CAP=200/جريان (B03 §3-ب): العملية 201 تفتح جلسة جديدة
    // ⇒ وحدتان: الأولى ops 1-200 والثانية ops 201-250 — حرف D04 §§3:
    expect(stack.undoCount).toBe(2);
    expect(runLen(stack.commands[0]!.label)).toBe(200);
    expect(runLen(stack.commands[1]!.label)).toBe(50);
    expect(valveCloses).toBe(1); // ختم واحد عند العملية 201
    expect(closes[0]).toContain('(×200)');
    expect(evicts.length).toBe(0); // وحدتان ≪ سقف 200 — صفر طرد

    // undo-all (نقرتان) يعيد الابتدائي بالبت ثم redo-all يعيد النهائي بالبت:
    for (let i = 0; i < 2; i++) expect(stack.undo()).not.toBeNull();
    expect(stack.canUndo).toBe(false);
    expect(snap(st)).toBe(initialSnap);
    for (let i = 0; i < 2; i++) expect(stack.redo()).not.toBeNull();
    expect(snap(st)).toBe(finalSnap);
    expect(evicts.length).toBe(0);
  });

  it('الحد الأقصى الحقيقي: 500 متصلة ⇒ الصمام يعيد الفتح كل 200 ⇒ 3 وحدات [×200][×200][×100] + undo-all بالبت', () => {
    const { st, stack, evicts, closes, valveCloses, initialSnap, finalSnap } = buildContiguous(500);

    // 500 عملية متصلة بلا فواصل: الصمام عقدُه «جريان جديد كل 200 عملية» (ليس
    // فتحة واحدة مدى الحياة) ⇒ يفتح عند 201 وعند 401 ⇒ 3 وحدات — القياس الأمين:
    expect(stack.undoCount).toBe(3);
    expect(stack.commands.map((c) => runLen(c.label))).toEqual([200, 200, 100]);
    expect(valveCloses).toBe(2); // ختم عند العملية 201 وختم عند العملية 401
    expect(closes[0]).toContain('(×200)');
    expect(closes[1]).toContain('(×200)');
    expect(evicts.length).toBe(0); // 3 وحدات ≪ سقف 200 — صفر طرد وصفر فقد

    // undo-all (3 نقرات) يعيد الابتدائي بالبت ثم redo-all يعيد النهائي بالبت:
    for (let i = 0; i < 3; i++) expect(stack.undo()).not.toBeNull();
    expect(stack.canUndo).toBe(false);
    expect(snap(st)).toBe(initialSnap);
    for (let i = 0; i < 3; i++) expect(stack.redo()).not.toBeNull();
    expect(snap(st)).toBe(finalSnap);
    expect(evicts.length).toBe(0);
  });

  // ══════════════════ 4) الطرد المعلَن — لا فقد صامت ══════════════════

  it('الطرد المعلَن: 300 جريان منفصل × 1 عملية فوق السقف ⇒ onEvict×100 = الزائد بالضبط', () => {
    const st: StressDoc = {
      blocks: { 'tb-1': { text: '', fontSize: 18 }, 'tb-2': { text: '«خاتمة» ', fontSize: 18 } },
      layers: { 'ly-1': { x: 0, y: 0 } },
    };
    const evicts: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onEvict: (c) => evicts.push(c.label) });
    const K = 'text:update|tb-1|text';
    for (let i = 0; i < 300; i++) {
      const before = st.blocks['tb-1']!.text;
      stack.execute(
        'text:update',
        { id: 'tb-1', patch: { text: before + 'ـ' } },
        { id: 'tb-1', patch: { text: before } },
        `كتابة منفصلة ${i + 1}`,
        { actor: 'user', coalesceKey: K },
      );
      stack.closeRun(); // فاصل صريح بعد كل عملية ⇒ 300 جرياناً منفصلاً × 1 عملية
    }
    const finalSnap = snap(st);

    // الطرد معلَن: عدّ الطرود = الزائد (300 − 200 = 100) بالضبط — كل مطرود
    // أُعلن عبر onEvict بأمره المسمّى (لا فقد صامت — عيب A02 مغلق):
    expect(stack.undoCount).toBe(200);
    expect(evicts.length).toBe(100);
    expect(evicts[0]).toBe('كتابة منفصلة 1'); // أقدم أمر طُرد أولاً
    expect(evicts[99]).toBe('كتابة منفصلة 100');
    expect(stack.commands[0]!.label).toBe('كتابة منفصلة 101'); // أقدم ناجٍ
    // المحاسبة الكاملة: المطرود + الباقي = كل العمليات (صفر فقد غير معلن):
    expect(evicts.length + stack.undoCount).toBe(300);

    // إحساس مرجع P21-02 الحرفي على الناجين: 200 undo + 200 redo (ذهاب-عودة
    // كاملة) — مع أمانة التوثيق: أقدم حالة قابلة للوصول = بعد العملية #100
    // (التاريخ المبتور بالإعلان لا يستعيد الابتدائي — عكس السيناريو المرجعي):
    for (let i = 0; i < 200; i++) expect(stack.undo()).not.toBeNull();
    expect(stack.canUndo).toBe(false);
    expect(stack.redoCount).toBe(200);
    expect(st.blocks['tb-1']!.text).toBe('ـ'.repeat(100));
    for (let i = 0; i < 200; i++) expect(stack.redo()).not.toBeNull();
    expect(snap(st)).toBe(finalSnap);
    // والطرد لم يتضاعف بالتراجع (نفس الإعلانات المئة فقط):
    expect(evicts.length).toBe(100);
  });

  // ══════════════════ 5) إعادة التشغيل — replay الحرفي ══════════════════

  it('إعادة التشغيل: serialize → مكدس جديد → نفس undo/redo بالبت (استمرارية التاريخ عبر إعادة الفتح)', () => {
    const run = buildReference();
    const serialized = run.stack.serialize();
    expect(serialized.length).toBe(REFERENCE_UNITS);

    // «إعادة الفتح»: مستند جديد وُصل بحالته النهائية (استمرارية عبر الحفظ)
    // + مكدس جديد يستعيد السجل المتسلسل:
    const st2 = cloneDoc(run.st);
    const evicts2: string[] = [];
    const stack2 = new CommandStack(makeApplier(st2), 200, { onEvict: (c) => evicts2.push(c.label) });
    stack2.restore(serialized);
    expect(stack2.undoCount).toBe(REFERENCE_UNITS); // السجل كامل بعد إعادة الفتح
    expect(stack2.canRedo).toBe(false); // فرع الإعادة يبدأ فارغاً (عقد restore)
    expect(evicts2.length).toBe(0); // 55 ≤ 200 ⇒ لا قصّ (ولو قُصّ لَأُعلن)

    // نفس سلوك undo/redo الحرفي للجلسة الأصلية — بالبت:
    for (let i = 0; i < REFERENCE_UNITS; i++) stack2.undo();
    expect(snap(st2)).toBe(run.initialSnap);
    for (let i = 0; i < REFERENCE_UNITS; i++) stack2.redo();
    expect(snap(st2)).toBe(run.finalSnap);
  });
});
