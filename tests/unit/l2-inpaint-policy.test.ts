// L2 · P20 — اختبارات سياسة الإصلاح السحابي (سقف تكلفة + تقطيع)
import { describe, expect, it } from 'vitest';
import { DEFAULT_INPAINT_BUDGET, decideInpaint } from '@main/services/ai/inpaintPolicy';

const tile = (n: number, px = 500) => ({ box: { x: n * 10, y: 0, w: 100, h: 100 }, maskPixels: px });

describe('decideInpaint', () => {
  it('ضمن الميزانية: يسمح بكل الأقسام المفيدة', () => {
    const d = decideInpaint([tile(0), tile(1), tile(2)], 0, DEFAULT_INPAINT_BUDGET);
    expect(d.allowed).toBe(true);
    expect(d.tiles).toHaveLength(3);
    expect(d.estimatedCostUsd).toBeCloseTo(0.12, 3);
  });
  it('أقسام شبه فارغة تُسقط قبل أي اعتماد', () => {
    const d = decideInpaint([tile(0, 10), tile(1, 500)], 0, DEFAULT_INPAINT_BUDGET);
    expect(d.tiles).toHaveLength(1);
  });
  it('سقف الصفحة يجمّد جزئياً (الأغنى أولاً)', () => {
    const cfg = { ...DEFAULT_INPAINT_BUDGET, perPageUsd: 0.09 };
    const d = decideInpaint([tile(0, 900), tile(1, 800), tile(2, 700)], 0.02, cfg);
    expect(d.allowed).toBe(true);
    expect(d.tiles.length).toBe(1); // 0.02 + 2×0.04 > 0.09 → قسمة واحدة فقط
    expect(d.reason).toContain('تجميد جزئي');
  });
  it('سقف مستهلك بالكامل: رفض واضح بلا إرسال', () => {
    const d = decideInpaint([tile(0), tile(1)], 0.49, DEFAULT_INPAINT_BUDGET);
    expect(d.allowed).toBe(false);
    expect(d.reason).toContain('سقف');
  });
  it('لا أقسام مفيدة على الإطلاق', () => {
    const d = decideInpaint([tile(0, 5)], 0, DEFAULT_INPAINT_BUDGET);
    expect(d.allowed).toBe(false);
    expect(d.tiles).toHaveLength(0);
  });
});
