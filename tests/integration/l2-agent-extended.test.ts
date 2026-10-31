// L2 · P19 — اختبارات الوكيل الموسع: القصدود السبعة الجديدة + حراسة Mode A + الأقفال
import { describe, expect, it } from 'vitest';
import { parseAgentCommand } from '@main/services/agent/router';

describe('القصدود الجديدة (PHASE 19)', () => {
  it('تنسيق جماعي', () => {
    const c = parseAgentCommand('طبق التنسيق على الفصل كاملاً');
    expect(c.intent).toBe('batch-format');
    expect(c.scope).toBe('chapter');
  });
  it('بحث واستبدال', () => {
    const c = parseAgentCommand('استبدل كلمة البطل بالفارس');
    expect(c.intent).toBe('find-replace');
    expect(c.scope).toBe('page');
  });
  it('عملية قناع على منطقة محددة', () => {
    const c = parseAgentCommand('امسح هذه المنطقة بالفرشاة');
    expect(c.intent).toBe('mask-op');
    expect(c.scope).toBe('region');
  });
  it('ملاءمة نص لفقاعة', () => {
    const c = parseAgentCommand('اجعل النص يلائم هذه الفقاعة');
    expect(c.intent).toBe('bubble-fit');
    expect(c.scope).toBe('region');
  });
  it('ربط منطقة بفقاعة (تحرير مناطق)', () => {
    const c = parseAgentCommand('اربط هذه المنطقة بالفقاعة');
    expect(c.intent).toBe('region-edit');
    expect(c.scope).toBe('region');
  });
  it('تدقيق ترجمات الفصل', () => {
    const c = parseAgentCommand('دقق الترجمات في الفصل كاملاً');
    expect(c.intent).toBe('proofread');
    expect(c.scope).toBe('chapter');
  });
  it('مراجعة بدائل', () => {
    const c = parseAgentCommand('أرني بدائل هذه الصفحة');
    expect(c.intent).toBe('review-alternatives');
    expect(c.scope).toBe('page');
  });
});

describe('القصدود الأصلية لم تكسر (انحدار)', () => {
  it('run-pipeline مع "دون ترجمة" → مسار تحرير', () => {
    const c = parseAgentCommand('حرر الفصل بالكامل دون ترجمة');
    expect(c.intent).toBe('run-pipeline');
    expect((c.params as { pipeline: string }).pipeline).toBe('editing');
    expect(c.scope).toBe('chapter');
  });
  it('detect/lock/stop كما كانت', () => {
    expect(parseAgentCommand('اكتشف جميع النصوص').intent).toBe('detect');
    expect(parseAgentCommand('احتفظ بهذه الفقاعة').intent).toBe('lock-region');
    expect(parseAgentCommand('توقف').intent).toBe('stop');
  });
  it('أمر مجهول يبقى unknown بلا انفجار', () => {
    const c = parseAgentCommand('zzzz');
    expect(c.intent).toBe('unknown');
  });
});
