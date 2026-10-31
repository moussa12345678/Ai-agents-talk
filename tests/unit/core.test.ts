// اختبارات i18n + CommandStack (PHASE 21)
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
