// @vitest-environment jsdom
// اختبارات i18n + CommandStack (PHASE 21)
// [P16-CP1 · F02-a]: الملف يعمل تحت jsdom لاحتياج اختبار نافذة الانهيار في المتجر (CommandStack نقي لا يتأثر بالبيئة).
import { describe, expect, it } from 'vitest';
import { i18nKeys, t, dirOf } from '@shared/i18n/index';
import { CommandStack } from '@shared/editor/commandStack';

describe('i18n (PHASE 13)', () => {
  it('ar/en key parity — لا مفتاح ناقص في لغة', () => {
    const { ar, en } = i18nKeys();
    expect(new Set(ar)).toEqual(new Set(en));
    expect(ar.length).toBeGreaterThan(80);
  });

  it('العربية تتطلب RTL والإنجليزية LTR', () => {
    expect(dirOf('ar')).toBe('rtl');
    expect(dirOf('en')).toBe('ltr');
  });

  it('t() يترجم مفاتيح مختارة', () => {
    expect(t('nav.editor', 'ar')).toContain('المحرر');
    expect(t('nav.editor', 'en')).toBe('Editor');
    expect(t('error.aiBudget', 'ar')).toContain('سقف');
  });
});

describe('CommandStack (PHASE 16)', () => {
  interface Doc {
    value: string;
  }
  function makeStack(doc: Doc) {
    return new CommandStack({
      apply: (payload: any) => {
        doc.value = payload.value;
      },
      applyInverse: (inverse: any) => {
        doc.value = inverse.value;
      },
    });
  }

  it('execute → undo → redo يعمل ويحفظ التسلسل', () => {
    const doc: Doc = { value: 'أ' };
    const stack = makeStack(doc);
    stack.execute('set', { value: 'ب' }, { value: 'أ' }, 'تغيير');
    expect(doc.value).toBe('ب');
    stack.execute('set', { value: 'ج' }, { value: 'ب' }, 'تغيير آخر');
    expect(doc.value).toBe('ج');

    expect(stack.undo()).toBeTruthy();
    expect(doc.value).toBe('ب');
    expect(stack.undo()).toBeTruthy();
    expect(doc.value).toBe('أ');
    expect(stack.canUndo).toBe(false);

    expect(stack.redo()).toBeTruthy();
    expect(doc.value).toBe('ب');
    expect(stack.canRedo).toBe(true);
  });

  it('execute بعد undo يمحو فرع الإعادة (سلوك قياسي)', () => {
    const doc: Doc = { value: 'أ' };
    const stack = makeStack(doc);
    stack.execute('set', { value: 'ب' }, { value: 'أ' }, '1');
    stack.undo();
    stack.execute('set', { value: 'ج' }, { value: 'أ' }, '2');
    expect(stack.canRedo).toBe(false);
    expect(doc.value).toBe('ج');
  });

  it('التسلسل قابل للاستعادة (بقاء التاريخ بعد إعادة الفتح)', () => {
    const doc: Doc = { value: 'أ' };
    const stack = makeStack(doc);
    stack.execute('set', { value: 'ب' }, { value: 'أ' }, '1');
    const serialized = stack.serialize();
    expect(serialized.length).toBe(1);
    expect(serialized[0]!.kind).toBe('set');

    // "إعادة فتح": مكدس جديد يستعيد السجل ثم يعمل undo
    const doc2: Doc = { value: 'ب' };
    const stack2 = makeStack(doc2);
    stack2.restore(serialized);
    expect(stack2.canUndo).toBe(true);
    stack2.undo();
    expect(doc2.value).toBe('أ');
  });

  it('أوامر الوكيل تحمل actor=agent (تتبع تعديلات AI)', () => {
    const doc: Doc = { value: 'أ' };
    const stack = makeStack(doc);
    stack.execute('set', { value: 'ب' }, { value: 'أ' }, 'تعديل وكيل', { actor: 'agent', providerId: 'mock' });
    expect(stack.commands[0]!.actor).toBe('agent');
    expect(stack.commands[0]!.providerId).toBe('mock');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// P16-E02 (هبوط D04 · FR-T4-013 · S4-006): فحوصات الدمج S3R — خطة C04 §7-أ
// (أ1-أ14) بالأرقام الحرفية من B03 §4/D04: 68 عملية ⇒ 12 أمراً · 66⇒10 نقرات ·
// إجهاد 330 ⇒ 50 وحدة بصفر طرد · السقف معلَناً · صمام 200/جريان · redoCount الفعلي.
// النواة عمياء — سياسة المفتاح هنا مرآة coalesceKeyOf في store.ts (نمط سائق D04).
// ═══════════════════════════════════════════════════════════════════════════
describe('CommandStack S3R coalescing (P16-C04)', () => {
  // آلة الحالة (نمط سائق D04 الحرفي): كتل نصية + طبقات
  interface S3RDoc {
    blocks: Record<string, { text: string; fontSize: number }>;
    layers: Record<string, { x: number; y: number }>;
  }
  const cloneDoc = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

  function makeApplier(st: S3RDoc) {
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
    return {
      apply: (p: unknown) => applyPatch(p),
      applyInverse: (i: unknown) => applyPatch(i), // inverse لقطة كاملة فتُطبَّق بنفس الدلالة
    };
  }

  // السيناريو الحرفي من B03 §4 (68 عملية خام) — كنصوص سائق D04:
  const TYPING1 = 'كان الليل طويلاً في مدينة الأحلام والأبطال يراقبو'; // أول 40 حرفاً
  const TYPING2 = 'ن الأف'; // 6 أحرف بعد النقر
  const IME_WORDS = ['الغدَ ', 'يأتي ', 'بسُدّةٍ ', 'جديدة ', 'فانتظروا ', 'النهاية ', 'الكبرى ', 'يا ', 'أصدقاء ', 'الحقيقة ', 'المُروية ', 'تماماً ']; // 12 تكديس compositionend (كل تكديس أمر واحد — B02)
  const SEED_MOVES = [{ x: 10, y: 10 }, { x: 20, y: 20 }];
  const FONT_SIZES = [20, 22, 24, 26, 28];
  const MOVES = [{ x: 30, y: 25 }, { x: 40, y: 30 }, { x: 50, y: 35 }];
  const INITIAL: S3RDoc = { blocks: { 'tb-1': { text: '«بداية» ', fontSize: 18 } }, layers: { 'ly-1': { x: 0, y: 0 } } };

  // سياسات المفاتيح (النواة عمياء — كما في C04 §2/§3):
  type KeyPolicy = (kind: string, payload: { id: string; patch: Record<string, unknown> }) => string | undefined;
  /** S3R (مرآة coalesceKeyOf في store.ts — B03 §5 حرفياً): جريان الكتابة patch.text حصراً */
  const S3R_KEY: KeyPolicy = (kind, { id, patch }) => {
    const keys = Object.keys(patch);
    if (kind === 'text:update' && keys.length === 1 && keys[0] === 'text') return `text:update|${id}|text`;
    return undefined;
  };
  /** S3 (مرآة §7-أ4 — توسيع المفتاح سطران): كل text:update بخاصية واحدة + layer:move لكل هدف */
  const S3_KEY: KeyPolicy = (kind, { id, patch }) => {
    if (kind === 'text:update') {
      const keys = Object.keys(patch);
      if (keys.length === 1) return `text:update|${id}|${keys[0]}`;
      return undefined;
    }
    if (kind === 'layer:move') return `layer:move|${id}`;
    return undefined;
  };

  it('أ1 — جريان الكتابة يُدمج: 40 ضغطة ⇒ أمر واحد (payload=الأحدث · inverse=الأول)', () => {
    const st = cloneDoc(INITIAL);
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onRunClose: (c) => closes.push(c.label) });
    const K = 'text:update|tb-1|text';
    let text = st.blocks['tb-1']!.text;
    for (let i = 0; i < 40; i++) {
      text += TYPING1[i]!;
      const before = { text: st.blocks['tb-1']!.text };
      stack.execute('text:update', { id: 'tb-1', patch: { text } }, { id: 'tb-1', patch: before }, 'كتابة: إدخال حرف', { actor: 'user', coalesceKey: K });
    }
    expect(stack.undoCount).toBe(1);
    const top = stack.serialize()[0]!;
    expect((top.payload as { patch: { text: string } }).patch.text).toBe(text); // الأحدث
    expect((top.inverse as { patch: { text: string } }).patch.text).toBe(INITIAL.blocks['tb-1']!.text); // الأول
    expect(top.label).toContain('(×40)');
    expect(closes.length).toBe(0); // الجريان مفتوح — onRunClose لم يُستدعَ
  });

  it('أ2 — الفاصل يختم: closeRun ثم 6 ضغطات ⇒ أمران (40/6)', () => {
    const st = cloneDoc(INITIAL);
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onRunClose: (c) => closes.push(c.label) });
    const K = 'text:update|tb-1|text';
    let text = st.blocks['tb-1']!.text;
    for (let i = 0; i < 40; i++) {
      text += TYPING1[i]!;
      const before = { text: st.blocks['tb-1']!.text };
      stack.execute('text:update', { id: 'tb-1', patch: { text } }, { id: 'tb-1', patch: before }, 'كتابة: إدخال حرف', { coalesceKey: K });
    }
    const sealed1 = stack.closeRun(); // الفاصل: النقر (selectLayer في المتجر)
    for (let i = 0; i < 6; i++) {
      text += TYPING2[i]!;
      const before = { text: st.blocks['tb-1']!.text };
      stack.execute('text:update', { id: 'tb-1', patch: { text } }, { id: 'tb-1', patch: before }, 'كتابة: إدخال حرف', { coalesceKey: K });
    }
    const sealed2 = stack.closeRun();
    expect(stack.undoCount).toBe(2);
    expect(closes.length).toBe(2); // مرة عند الختم الأول ثم عند الثاني
    expect(sealed1?.label).toContain('(×40)');
    expect(sealed2?.label).toContain('(×6)');
    expect(stack.commands[0]!.label).toContain('(×40)');
    expect(stack.commands[1]!.label).toContain('(×6)');
  });

  it('أ3 — السيناريو الحرفي 68 عملية (B03): 12 أمراً · undo→ما قبل الكتابة = 10 نقرات', () => {
    const st = cloneDoc(INITIAL);
    const stack = new CommandStack(makeApplier(st), 200, {});
    const push = (kind: string, patch: Record<string, unknown>, before: Record<string, unknown>, label: string, target = 'tb-1') => {
      const payload = { id: target, patch };
      const inverse = { id: target, patch: before };
      const key = S3R_KEY(kind, payload);
      stack.execute(kind, payload, inverse, label, key !== undefined ? { actor: 'user', coalesceKey: key } : { actor: 'user' });
    };
    // (أ) حركتان قبل الجلسة — تثبيت «حالة ما قبل الكتابة» (2 عملية)
    for (const m of SEED_MOVES) {
      const before = { ...st.layers['ly-1']! };
      push('layer:move', { bbox: { ...m } }, { bbox: before }, 'إزاحة طبقة (قبل الجلسة)', 'ly-1');
    }
    const preTyping = cloneDoc(st);
    // (ب) 40 ضغطة كتابة متصلة
    let text = st.blocks['tb-1']!.text;
    for (let i = 0; i < 40; i++) {
      text += TYPING1[i]!;
      const before = { text: st.blocks['tb-1']!.text };
      push('text:update', { text }, before, 'كتابة: إدخال حرف');
    }
    // (ج) فاصل النقر — closeRun (selectLayer في المتجر، بلا أمر)
    stack.closeRun();
    // (د) 6 ضغطات بعد الفاصل
    for (let i = 0; i < 6; i++) {
      text += TYPING2[i]!;
      const before = { text: st.blocks['tb-1']!.text };
      push('text:update', { text }, before, 'كتابة: إدخال حرف');
    }
    // (هـ) 12 عملية IME: كل compositionend تكديس واحد ينضم للجريان المفتوح (B02/C04 §1)
    for (const w of IME_WORDS) {
      text += w;
      const before = { text: st.blocks['tb-1']!.text };
      push('text:update', { text }, before, 'IME: تكديس compositionend');
    }
    // (و) 5 تغييرات حجم خط (patch مفتاحه fontSize — لا مفتاح تحت S3R)
    for (const fs of FONT_SIZES) {
      const before = { fontSize: st.blocks['tb-1']!.fontSize };
      push('text:update', { fontSize: fs }, before, 'تغيير حجم الخط');
    }
    // (ز) 3 إزاحات (layer:move — لا مفتاح تحت S3R)
    for (const m of MOVES) {
      const before = { ...st.layers['ly-1']! };
      push('layer:move', { bbox: { ...m } }, { bbox: before }, 'إزاحة طبقة', 'ly-1');
    }
    const finalState = cloneDoc(st); // 2+40+6+12+5+3 = 68 عملية خام
    const labels = stack.commands.map((c) => c.label);

    // 68 عملية ⇒ 12 أمراً بالبنية [إزاحة][إزاحة][كتابة×40][كتابة+IME×18][خط×5][إزاحة×3]
    expect(stack.undoCount).toBe(12);
    expect(labels.slice(0, 2)).toEqual(['إزاحة طبقة (قبل الجلسة)', 'إزاحة طبقة (قبل الجلسة)']);
    expect(labels[2]).toContain('(×40)'); // التسمية تراكمية (B03 §5-إصلاح 7): تحوي (×40)
    expect(labels[3]).toContain('(×18)'); // كتابة+IME×18 — الجلسة المدموجة ذرّية
    expect(labels.slice(4, 9)).toEqual(Array.from({ length: 5 }, () => 'تغيير حجم الخط'));
    expect(labels.slice(9, 12)).toEqual(Array.from({ length: 3 }, () => 'إزاحة طبقة'));

    // undo×10 ⇒ الحالة = ما بعد البذر (ما قبل الكتابة) — 66⇒10 نقرات (B03 §4)
    let clicks = 0;
    while (!eq(st, preTyping) && clicks < 200) {
      stack.undo();
      clicks++;
    }
    expect(clicks).toBe(10);
    expect(eq(st, preTyping)).toBe(true);
    expect(stack.canUndo).toBe(true); // البذران باقيان
    expect(stack.redoCount).toBe(10);
    // redo×10 ⇒ الحالة النهائية deep-equal («✓ سليم» — عقد الدمج، نسخة B03)
    for (let i = 0; i < 10; i++) stack.redo();
    expect(eq(st, finalState)).toBe(true);
  });

  it('أ4 — مرآة سياسة S3 (توسيع المفتاح): 5 أوامر · 4 نقرات · 10 معاملات — أرقام التكليف المقتبسة', () => {
    const st = cloneDoc(INITIAL);
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onRunClose: (c) => closes.push(c.label) });
    const push = (kind: string, patch: Record<string, unknown>, before: Record<string, unknown>, label: string, target = 'tb-1') => {
      const payload = { id: target, patch };
      const inverse = { id: target, patch: before };
      const key = S3_KEY(kind, payload);
      stack.execute(kind, payload, inverse, label, key !== undefined ? { actor: 'user', coalesceKey: key } : { actor: 'user' });
    };
    for (const m of SEED_MOVES) {
      const before = { ...st.layers['ly-1']! };
      push('layer:move', { bbox: { ...m } }, { bbox: before }, 'إزاحة طبقة (قبل الجلسة)', 'ly-1');
    }
    const preTyping = cloneDoc(st);
    let text = st.blocks['tb-1']!.text;
    for (let i = 0; i < 40; i++) {
      text += TYPING1[i]!;
      const before = { text: st.blocks['tb-1']!.text };
      push('text:update', { text }, before, 'كتابة: إدخال حرف');
    }
    stack.closeRun();
    for (let i = 0; i < 6; i++) {
      text += TYPING2[i]!;
      const before = { text: st.blocks['tb-1']!.text };
      push('text:update', { text }, before, 'كتابة: إدخال حرف');
    }
    for (const w of IME_WORDS) {
      text += w;
      const before = { text: st.blocks['tb-1']!.text };
      push('text:update', { text }, before, 'IME: تكديس compositionend');
    }
    for (const fs of FONT_SIZES) {
      const before = { fontSize: st.blocks['tb-1']!.fontSize };
      push('text:update', { fontSize: fs }, before, 'تغيير حجم الخط');
    }
    for (const m of MOVES) {
      const before = { ...st.layers['ly-1']! };
      push('layer:move', { bbox: { ...m } }, { bbox: before }, 'إزاحة طبقة', 'ly-1');
    }
    stack.closeRun(); // ختم آخر جريان مفتوح (الإزاحات)
    const finalState = cloneDoc(st);

    // نفس السيناريو بمفاتيح موسعة ⇒ undoCount=5 (صف S3 في جدول B03 §4)
    expect(stack.undoCount).toBe(5);
    expect(stack.commands[0]!.label).toContain('(×2)'); // البذران اندمجا (layer:move|ly-1)
    expect(stack.commands[4]!.label).toContain('(×3)');
    // undo×4 ⇒ ما قبل الكتابة
    let clicks = 0;
    while (!eq(st, preTyping) && clicks < 100) {
      stack.undo();
      clicks++;
    }
    expect(clicks).toBe(4);
    expect(eq(st, preTyping)).toBe(true);
    // onRunClose=5 ⇒ 5 صفوف + 5 تدفقات ختم = 10 معاملات (نموذج D1 — أرقام التكليف المقتبسة)
    expect(closes.length).toBe(5);
    for (let i = 0; i < 4; i++) stack.redo();
    expect(eq(st, finalState)).toBe(true);
  });

  it('أ5 — قمة المكدس فقط: أمر مغاير يختم الجريان (لا اندماج عبر القمة)', () => {
    const st = cloneDoc(INITIAL);
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onRunClose: (c) => closes.push(c.label) });
    const K = 'text:update|tb-1|text';
    // كتابة×2 (مدموجة ×2)
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أ' } }, { id: 'tb-1', patch: { text: INITIAL.blocks['tb-1']!.text } }, 'كتابة', { coalesceKey: K });
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أب' } }, { id: 'tb-1', patch: { text: 'أ' } }, 'كتابة', { coalesceKey: K });
    // حجم خط (بلا مفتاح) — يختم ضمنياً (فاصل 1)
    stack.execute('text:update', { id: 'tb-1', patch: { fontSize: 20 } }, { id: 'tb-1', patch: { fontSize: 18 } }, 'تغيير حجم الخط');
    // كتابة×2 جديدة — لا تندمج عبر القمة (الخط)
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أبج' } }, { id: 'tb-1', patch: { text: 'أب' } }, 'كتابة', { coalesceKey: K });
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أبجد' } }, { id: 'tb-1', patch: { text: 'أبج' } }, 'كتابة', { coalesceKey: K });
    expect(stack.undoCount).toBe(3); // البنية [×2][خط][×2]
    expect(stack.commands[0]!.label).toContain('(×2)');
    expect(stack.commands[1]!.label).toBe('تغيير حجم الخط');
    expect(stack.commands[2]!.label).toContain('(×2)');
    // فاصل 1 (C04-§1): ختم ضمني عند الأمر المغاير — onRunClose([كتابة ×2]) ثم صف الخط فوراً
    expect(closes.length).toBe(2);
    expect(closes[0]).toContain('(×2)');
    expect(closes[1]).toBe('تغيير حجم الخط');
  });

  it('أ6 — تبديل الكتلة يفتح جلسة جديدة (مفتاح مغاير)', () => {
    const st: S3RDoc = { blocks: { 'tb-1': { text: 'س', fontSize: 18 }, 'tb-2': { text: 'ص', fontSize: 18 } }, layers: { 'ly-1': { x: 0, y: 0 } } };
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onRunClose: (c) => closes.push(c.label) });
    const KA = 'text:update|tb-1|text';
    const KB = 'text:update|tb-2|text';
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'سس' } }, { id: 'tb-1', patch: { text: 'س' } }, 'كتابة', { coalesceKey: KA });
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'سسس' } }, { id: 'tb-1', patch: { text: 'س' } }, 'كتابة', { coalesceKey: KA });
    // فاصل 3 (C04-§1): تبديل الكتلة — مفتاح مغاير يختم جريان tb-1 عند فتح جريان tb-2
    stack.execute('text:update', { id: 'tb-2', patch: { text: 'صص' } }, { id: 'tb-2', patch: { text: 'ص' } }, 'كتابة', { coalesceKey: KB });
    stack.execute('text:update', { id: 'tb-2', patch: { text: 'صصص' } }, { id: 'tb-2', patch: { text: 'ص' } }, 'كتابة', { coalesceKey: KB });
    expect(stack.undoCount).toBe(2); // أمران ×2 بمفتاحين مختلفين
    expect(stack.commands[0]!.label).toContain('(×2)');
    expect(stack.commands[1]!.label).toContain('(×2)');
    expect((stack.commands[0]!.payload as { id: string }).id).toBe('tb-1');
    expect((stack.commands[1]!.payload as { id: string }).id).toBe('tb-2');
    expect(closes.length).toBe(1); // جريان tb-1 خُتم عند فتح جريان tb-2
  });

  it('أ7 — undo يختم ويبطل — execute بعده يمحو فرع الإعادة ولا يدمج مع القمة الأقدم (الدبوس 59-67)', () => {
    const st = cloneDoc(INITIAL);
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onRunClose: (c) => closes.push(c.label) });
    const K = 'text:update|tb-1|text';
    // شكل D04fix (سيناريو أ7 القادر على كشف غياب الإبطال):
    // [أمر أقدم بلا مفتاح][جريان ×2 مفتوح]
    stack.execute('text:update', { id: 'tb-1', patch: { fontSize: 20 } }, { id: 'tb-1', patch: { fontSize: 18 } }, 'تغيير حجم الخط');
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أ' } }, { id: 'tb-1', patch: { text: INITIAL.blocks['tb-1']!.text } }, 'كتابة', { coalesceKey: K });
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أب' } }, { id: 'tb-1', patch: { text: 'أ' } }, 'كتابة', { coalesceKey: K });
    // undo يختم [×2] ويكتب صفه قبل pop (فاصل 4 — C6) ثم يبطل runKey
    stack.undo();
    expect(closes.length).toBe(2); // صف الخط (جلسة-من-1) + صف المدموج [×2] عند الختم
    expect(closes[1]).toContain('(×2)');
    // القمة الآن الأمر الأقدم (الخط)؛ execute بنفس مفتاح الجريان المُطلق:
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'ج' } }, { id: 'tb-1', patch: { text: 'أ' } }, 'كتابة2', { coalesceKey: K });
    // لا دمج مع القمة الأقدم (إبطال runKey عند undo) ولا مع المُعاد (إمحاء الفرع قبل الفحص)
    expect(stack.canRedo).toBe(false); // عقد الدبوس 59-67
    expect(stack.undoCount).toBe(2);
    expect(stack.commands[1]!.label).toBe('كتابة2'); // بلا (×)
    expect(stack.commands[0]!.label).toBe('تغيير حجم الخط'); // لم يفسدها دمج غاشم
  });

  it('أ8 — الأمر المدموج كائن جديد — النسخ القديمة من serialize() لا تتسرب (إغلاق عيب A02 §6)', () => {
    const st = cloneDoc(INITIAL);
    const stack = new CommandStack(makeApplier(st));
    const K = 'text:update|tb-1|text';
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أ' } }, { id: 'tb-1', patch: { text: INITIAL.blocks['tb-1']!.text } }, 'كتابة', { coalesceKey: K });
    const s1 = stack.serialize();
    const ref1 = s1[0]!;
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أب' } }, { id: 'tb-1', patch: { text: 'أ' } }, 'كتابة', { coalesceKey: K });
    const s2 = stack.serialize();
    expect(s2[0]).not.toBe(ref1); // مرجع بديل — كائن NEW عند الدمج
    expect((s1[0]!.payload as { patch: { text: string } }).patch.text).toBe('أ'); // النسخة القديمة مجمّدة
    expect((s2[0]!.payload as { patch: { text: string } }).patch.text).toBe('أب'); // القمة الحية
  });

  it('أ9 — السقف معلَن: 5 أوامر بسقف 3 ⇒ onEvict×2 (لا فقد صامت — A02: 250⇒50)', () => {
    const evicts: string[] = [];
    const stack = new CommandStack({ apply: () => {}, applyInverse: () => {} }, 3, { onEvict: (c) => evicts.push(c.label) });
    for (let i = 0; i < 5; i++) stack.execute('set', { v: i }, { v: i }, `أمر ${i + 1}`);
    expect(evicts.length).toBe(2); // إعلانان بأقدم أمرين
    expect(evicts[0]).toBe('أمر 1');
    expect(evicts[1]).toBe('أمر 2');
    expect(stack.undoCount).toBe(3);
  });

  it('أ10 — restore يقصّ معلَناً: 250 ⇒ onEvict×50 (A02 §6 [RESTORE])', () => {
    const evicts: string[] = [];
    const stack = new CommandStack({ apply: () => {}, applyInverse: () => {} }, 200, { onEvict: (c) => evicts.push(c.label) });
    const cmds = Array.from({ length: 250 }, (_, i) => ({ kind: 'set', payload: { v: i }, inverse: { v: i }, label: `أمر ${i + 1}`, actor: 'user' as const, providerId: null, ts: i }));
    stack.restore(cmds);
    expect(stack.undoCount).toBe(200);
    expect(evicts.length).toBe(50); // القصّ معلَن — كان صامتاً
    expect(stack.canRedo).toBe(false);
  });

  it('أ11 — صمام الجريان RUN_OPS_CAP=200: العملية 201 تفتح جلسة جديدة', () => {
    const st = cloneDoc(INITIAL);
    const closes: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onRunClose: (c) => closes.push(c.label) });
    const K = 'text:update|tb-1|text';
    for (let i = 0; i <= 200; i++) {
      stack.execute('text:update', { id: 'tb-1', patch: { text: 'ـ'.repeat(i + 1) } }, { id: 'tb-1', patch: { text: 'ـ'.repeat(i) } }, 'كتابة', { coalesceKey: K });
    }
    expect(stack.undoCount).toBe(2); // [×200][×1]
    expect(stack.commands[0]!.label).toContain('(×200)');
    expect(stack.commands[1]!.label).toBe('كتابة');
    expect(closes.length).toBe(1); // onRunClose عند ختم الأولى (العملية 201)
    expect(closes[0]).toContain('(×200)');
  });

  it('أ12 — أوامر الوكيل لا تُدمج مع جريان المستخدم (ADR-0007)', () => {
    const st = cloneDoc(INITIAL);
    const stack = new CommandStack(makeApplier(st));
    const K = 'text:update|tb-1|text';
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أ' } }, { id: 'tb-1', patch: { text: INITIAL.blocks['tb-1']!.text } }, 'كتابة مستخدم', { actor: 'user', coalesceKey: K });
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أب' } }, { id: 'tb-1', patch: { text: 'أ' } }, 'كتابة مستخدم', { actor: 'user', coalesceKey: K });
    stack.execute('text:update', { id: 'tb-1', patch: { text: 'أبج' } }, { id: 'tb-1', patch: { text: 'أب' } }, 'تعديل وكيل', { actor: 'agent', providerId: 'mock', coalesceKey: K });
    expect(stack.undoCount).toBe(2);
    expect(stack.commands[0]!.actor).toBe('user');
    expect(stack.commands[0]!.label).toContain('(×2)');
    expect(stack.commands[1]!.actor).toBe('agent');
    expect(stack.commands[1]!.providerId).toBe('mock');
  });

  it('أ13 — redoCount الفعلي (إصلاح redoLen): 3 أوامر → 3 undo ⇒ 3 (كان canRedo?1:0 يعطي 1)', () => {
    const stack = new CommandStack({ apply: () => {}, applyInverse: () => {} });
    for (let i = 0; i < 3; i++) stack.execute('set', { v: i }, { v: i }, `أمر ${i + 1}`);
    for (let i = 0; i < 3; i++) stack.undo();
    expect(stack.redoCount).toBe(3);
    expect(stack.canRedo).toBe(true);
  });

  it('أ14 — إجهاد B03 5× (330 عملية): صفر طرد وundo-all يعيد الابتدائي', () => {
    const st: S3RDoc = { blocks: { 'tb-1': { text: '', fontSize: 18 } }, layers: { 'ly-1': { x: 0, y: 0 } } };
    const evicts: string[] = [];
    const stack = new CommandStack(makeApplier(st), 200, { onEvict: (c) => evicts.push(c.label) });
    const push = (kind: string, patch: Record<string, unknown>, before: Record<string, unknown>, label: string, target = 'tb-1') => {
      const payload = { id: target, patch };
      const inverse = { id: target, patch: before };
      const key = S3R_KEY(kind, payload);
      stack.execute(kind, payload, inverse, label, key !== undefined ? { actor: 'user', coalesceKey: key } : { actor: 'user' });
    };
    let text = '';
    // 5 كتل من سيناريو 66 عملية (40 كتابة + closeRun + 6 + 12 IME + 5 خط + 3 إزاحة) = 330
    for (let round = 0; round < 5; round++) {
      for (let i = 0; i < 40; i++) {
        text += TYPING1[i % TYPING1.length]!;
        const before = { text: st.blocks['tb-1']!.text };
        push('text:update', { text }, before, 'كتابة');
      }
      stack.closeRun(); // النقر
      for (let i = 0; i < 6; i++) {
        text += TYPING2[i % TYPING2.length]!;
        const before = { text: st.blocks['tb-1']!.text };
        push('text:update', { text }, before, 'كتابة');
      }
      for (const w of IME_WORDS) {
        text += w;
        const before = { text: st.blocks['tb-1']!.text };
        push('text:update', { text }, before, 'IME');
      }
      for (const fs of FONT_SIZES) {
        const before = { fontSize: st.blocks['tb-1']!.fontSize };
        push('text:update', { fontSize: fs }, before, 'حجم خط');
      }
      for (const m of MOVES) {
        const before = { ...st.layers['ly-1']! };
        push('layer:move', { bbox: { ...m } }, { bbox: before }, 'إزاحة', 'ly-1');
      }
    }
    const finalState = cloneDoc(st);
    const initial: S3RDoc = { blocks: { 'tb-1': { text: '', fontSize: 18 } }, layers: { 'ly-1': { x: 0, y: 0 } } };
    expect(stack.undoCount).toBe(50); // B03: «S3R: undoStack=50 — لا فقد»
    expect(evicts.length).toBe(0); // صفر طرد — كل العمليات الـ330 حيّة داخل الوحدات
    // undo×50 ⇒ الحالة الابتدائية ثم redo×50 ⇒ النهائية
    for (let i = 0; i < 50; i++) stack.undo();
    expect(eq(st, initial)).toBe(true);
    for (let i = 0; i < 50; i++) stack.redo();
    expect(eq(st, finalState)).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// P16-CP1 (جولة الجراحة) — إغلاق البند الحاجز F02-a (النافذة غير
// المحددة): عقد المتجر الموثق الجديد — نافذة الانهيار ≤500ms (max-wait)
// + خمول 500ms — بأرقام مسبار الصائد F02/S3 الحرفية.
// ═══════════════════════════════════════════════════════════════════════════
