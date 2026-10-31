// اختبارات Bidi (UAX#9-lite) + اللف (PHASE 21)
import { describe, expect, it } from 'vitest';
import { charClass, splitRuns, visualRuns, wrapWords } from '@main/services/typesetting/bidi';

describe('BidiService', () => {
  it('classifies: عربي=R · لاتيني/أرقام=L · مسافة=N', () => {
    expect(charClass('س')).toBe('R');
    expect(charClass('a')).toBe('L');
    expect(charClass('5')).toBe('L');
    expect(charClass('٣')).toBe('L'); // رقم هندي — يعرض LTR
    expect(charClass(' ')).toBe('N');
    expect(charClass('。')).toBe('N');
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

  it('wrapWords: لف منطقي على المسافات', () => {
    const widths: Record<string, number> = { 'كلمة': 50, 'كلمة كلمة': 110, 'كلمة كلمة كلمة': 170 };
    const lines = wrapWords('كلمة كلمة كلمة', 120, (s) => widths[s] ?? 60);
    expect(lines.length).toBe(2);
    expect(lines.join(' ')).toBe('كلمة كلمة كلمة');
  });
});
