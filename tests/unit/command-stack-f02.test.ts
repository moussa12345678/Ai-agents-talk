// ═══════════════════════════════════════════════════════════════════════════
// tests/unit/command-stack-f02.test.ts — P18-R2 (لوحة D · قرار D3): عائلة
// NEW-16-F02 لسلامة الجلسة والمكدس في CommandStack — الجزء النووي:
//   F02-02 redo() يختم أولاً (closeRun في رأس الدالة) — صف history للجريان المفتوح
//          كان يُفقد بإصفار runKey/runOps يدوياً بلا ختم.
//   F02-03 restore() يختم أولاً — نفس النمط قبل استبدال المكدس.
//   F02-04 serialize() نسخة عميقة (structuredClone) — تحوير النسخة كان يسرّب للمكدس
//          (نسخة سطحية [...undoStack] تشترك في payload/inverse بالمرجع).
//   F02-06 coalesceKey:null العدائي (عبر as-any) ⇒ جلسة-من-1 مختومة فوراً — كان
//          الحارس `!== undefined` يمرر null فيُزرع runKey=null كجلسة بلا ختم.
// بيئة node تكفي (النواة لا تلمس DOM — نمط undo-stress-replay.test.ts)؛ كل
// الحالات تعتمد onRunClose كمتجسس (نفس قناة كتابة صف history في المتجر).
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import { CommandStack } from '@shared/editor/commandStack';
import type { SerializedCommand } from '@shared/domain/types';

describe('P18-R2 — عائلة F02: سلامة الجلسة والمكدس (commandStack.ts)', () => {
  it('F02-02 — redo() يختم الجريان المفتوح أولاً: صف الجريان الثاني يُكتب عبر onRunClose عند رأس redo قبل أي تطبيق', () => {
    // سجل الأحداث الحرفي بالترتيب — يثبت أن الختم يقع في رأس redo لا بعد التطبيق:
    const events: string[] = [];
    const stack = new CommandStack(
      { apply: (p) => events.push(`apply:${String(p)}`), applyInverse: (i) => events.push(`inverse:${String(i)}`) },
      200,
      { onRunClose: (c) => events.push(`close:${c.label}`) },
    );
    // جريان أول يُفتح ثم undo يختمه (عقد C04 C6 القائم — undo يختم قبل pop):
    stack.execute('edit', 'a', 'ai', 'جريان أول', { coalesceKey: 'k1' });
    stack.undo();
    expect(events).toEqual(['apply:a', 'close:جريان أول', 'inverse:ai']);
    // جريان ثانٍ يُفتح (execute بعد undo يمحو فرع الإعادة — عقد Qt/[D04fix]):
    stack.execute('edit', 'b', 'bi', 'جريان ثانٍ', { coalesceKey: 'k2' });
    expect(events.filter((e) => e.startsWith('close:'))).toHaveLength(1); // ما زال مفتوحاً — لا صف بعد
    // redo() الآن: الإصلاح — closeRun في رأس الدالة يكتب صف الجريان الثاني قبل
    // أي محاولة تطبيق (فرع الإعادة فارغ حكماً — الأمر الجديد محاه بعقد Qt، فلو
    // أُصفّر runKey يدوياً كما كان لَفُقد الصف نهائياً بلا أي تعويض):
    const redone = stack.redo();
    expect(redone).toBeNull(); // لا إعادة تُطبَّق — لكن الصف كُتب (جوهر F02-02)
    expect(events.filter((e) => e.startsWith('close:'))).toEqual(['close:جريان أول', 'close:جريان ثانٍ']);
    // آخر حدثين: تطبيق الأمر الثاني ثم ختمه — لا apply/inverse بعد الختم:
    expect(events.slice(-2)).toEqual(['apply:b', 'close:جريان ثانٍ']);
    // سياق الدمج أُبطل سليماً: تنفيذ ثالث بنفس مفتاح الجريان الثاني يفتح جلسة
    // جديدة (بلا ×) ولا يُلحق بقمة الجريان المختوم:
    const fresh = stack.execute('edit', 'c', 'ci', 'جريان ثانٍ', { coalesceKey: 'k2' });
    expect(fresh.label).not.toContain('×');
    expect(stack.undoCount).toBe(2); // [b, c]
  });

  it('F02-03 — restore() يختم الجريان المفتوح أولاً: صف الجريان يُكتب قبل استبدال المكدس', () => {
    const closes: string[] = [];
    const stack = new CommandStack(
      { apply: () => {}, applyInverse: () => {} },
      200,
      { onRunClose: (c) => closes.push(c.label) },
    );
    // جريان مفتوح من عمليتين مدموجتين (×2) — لم يُختم بعد:
    stack.execute('text:update', { v: 1 }, { v: 0 }, 'كتابة', { coalesceKey: 'k' });
    stack.execute('text:update', { v: 2 }, { v: 1 }, 'كتابة', { coalesceKey: 'k' });
    expect(closes).toHaveLength(0);
    const restored: SerializedCommand[] = [
      { kind: 'text:update', payload: { v: 9 }, inverse: { v: 8 }, label: 'مستعار من جلسة سابقة', actor: 'user', providerId: null, ts: 1 },
    ];
    stack.restore(restored);
    // الصف كُتب لحظة الاستبدال (قبل ابتلاع المكدس القديم) — لا يتمه صامتاً:
    expect(closes).toEqual(['كتابة (×2)']);
    expect(stack.undoCount).toBe(1);
    expect(stack.commands[0]!.label).toBe('مستعار من جلسة سابقة'); // المكدس استُبدل
    // وسياق الدمج مُبطَل: مفتاح القمة نفسه بعد restore يفتح جلسة جديدة (بلا دمج رجعي):
    const fresh = stack.execute('text:update', { v: 3 }, { v: 2 }, 'كتابة', { coalesceKey: 'k' });
    expect(fresh.label).not.toContain('×');
    expect(stack.undoCount).toBe(2);
  });

  it('F02-04 — serialize() نسخة عميقة: تحوير النسخة (بعمق متعدد) لا يسرّب للمكدس', () => {
    const stack = new CommandStack({ apply: () => {}, applyInverse: () => {} });
    stack.execute('edit', { nested: { value: 1, arr: [1, 2] } }, { nested: { value: 0 } }, 'أمر متشعب');
    const copy = stack.serialize();
    expect(copy).toHaveLength(1);
    // تحوير عدائي للنسخة — payload/inverse بالعمق + label السطحي:
    (copy[0]!.payload as { nested: { value: number; arr: number[] } }).nested.value = 999;
    (copy[0]!.payload as { nested: { value: number; arr: number[] } }).nested.arr.push(3);
    (copy[0]!.inverse as { nested: { value: number } }).nested.value = 888;
    copy[0]!.label = 'محرف';
    // المكدس الأصلي لم يتأثر — لا تسريب مرجعي (كانت النسخة السطحية تشارك الحمولات):
    const orig = stack.commands[0]!;
    expect((orig.payload as { nested: { value: number; arr: number[] } }).nested.value).toBe(1);
    expect((orig.payload as { nested: { value: number; arr: number[] } }).nested.arr).toEqual([1, 2]);
    expect((orig.inverse as { nested: { value: number } }).nested.value).toBe(0);
    expect(orig.label).toBe('أمر متشعب');
    // وكل استدعاء نسخة مستقلة جديدة (لا حالة مشتركة بين الاستدعاءين):
    const copy2 = stack.serialize();
    expect((copy2[0]!.payload as { nested: { value: number } }).nested.value).toBe(1);
    expect(copy2[0]!.label).toBe('أمر متشعب');
  });

  it('F02-06 — coalesceKey:null العدائي ⇒ جلسة-من-1 مختومة فوراً وrunKey يبقى null (جلسة حقيقية بعده تفتح طبيعية)', () => {
    const closes: string[] = [];
    const stack = new CommandStack(
      { apply: () => {}, applyInverse: () => {} },
      200,
      { onRunClose: (c) => closes.push(c.label) },
    );
    // null العدائي عبر as-any — كان يمر حارس `!== undefined` فيُزرع runKey=null
    // بلا ختم (صف history لا يُكتب أبداً + تلوث العدّاد runOps=1):
    stack.execute('edit', 'a', 'ai', 'عدائي null', { coalesceKey: null as unknown as string });
    expect(closes).toEqual(['عدائي null']); // ختم فوري — جلسة-من-1 (فرع else)
    // تنفيذ ثانٍ بمفتاح حقيقي يفتح جلسته الطبيعية — runKey بقى null فلا تلوث:
    stack.execute('edit', 'b', 'bi', 'جريان طبيعي', { coalesceKey: 'real' });
    expect(closes).toHaveLength(1); // الجريان الطبيعي مفتوح — لم يُختم بعد
    expect(stack.undoCount).toBe(2);
    // والثالث بنفس المفتاح يندمج مع القمة الطبيعية (لا مع العدائي تحتها):
    const merged = stack.execute('edit', 'c', 'ci', 'جريان طبيعي', { coalesceKey: 'real' });
    expect(stack.undoCount).toBe(2);
    expect(merged.payload).toBe('c');
    expect(merged.inverse).toBe('bi'); // أول الجريان الطبيعي — لا ai العدائي
    expect(merged.label).toContain('(×2)');
  });

  it('F02-06 (تكملة) — جريان مفتوح ثم أمر null ⇒ الجريان يُختم والأمر العدائي يُختم فوراً (صفّان متتاليان بلا تلوث)', () => {
    const closes: string[] = [];
    const stack = new CommandStack(
      { apply: () => {}, applyInverse: () => {} },
      200,
      { onRunClose: (c) => closes.push(c.label) },
    );
    stack.execute('edit', 'x', 'xi', 'جريان مفتوح', { coalesceKey: 'k' });
    expect(closes).toHaveLength(0);
    // الأمر المغاير (null) يختم الجريان المفتوح، ثم يُختم هو نفسه فوراً:
    stack.execute('edit', 'y', 'yi', 'عدائي null', { coalesceKey: null as unknown as string });
    expect(closes).toEqual(['جريان مفتوح', 'عدائي null']);
    expect(stack.undoCount).toBe(2);
    // وبعد العدائي: runKey null سليم — مفتاح الجريان القديم نفسه يفتح جلسة جديدة:
    const fresh = stack.execute('edit', 'z', 'zi', 'جريان جديد', { coalesceKey: 'k' });
    expect(fresh.label).not.toContain('×');
    expect(stack.undoCount).toBe(3);
  });
});
