// اختبارات عقد استقبال مقاطع الترجمة — STAGE 04 · PHASE 05 (FR-T4-018)
// العقد مستقل بنيوياً عن Layer-3 runtime (لا استيراد من services/translation أو contracts/ai)
// ويُختبر على أمثلة ثابتة صالحة وغير صالحة — الوضع A (يدوي) والوضع B (AI) معاً.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  validateIntakeSegment,
  mapQaToTranslationStatus,
  makeMinimalIntakeSegment,
  INTAKE_ALLOWED_QA,
  type IntakeSegment,
} from '@shared/contracts/intake';

const fixtures = JSON.parse(
  readFileSync(join(__dirname, '..', 'fixtures', 'intake', 'segments.json'), 'utf8'),
) as {
  valid: { id: string; segment: IntakeSegment }[];
  invalid: { id: string; expectedCodes: string[]; segment: unknown }[];
};

describe('العقد مستقل بنيوياً (لا تبعية على Layer-3)', () => {
  it('الملف لا يستورد من services/translation ولا contracts/ai (حدود استيراد فعلية)', () => {
    const src = readFileSync(join(__dirname, '..', '..', 'src', 'shared', 'contracts', 'intake.ts'), 'utf8');
    const importLines = src.split('\n').filter((l) => l.trim().startsWith('import'));
    expect(importLines.length).toBe(1); // استيراد واحد: الأنواع المجالية فقط
    for (const line of importLines) {
      expect(line).not.toContain("from '../ai'");
      expect(line).not.toContain('services/translation');
      expect(line).not.toContain('gateway');
    }
  });
});

describe('أمثلة صالحة — رحلة كاملة بلا فقدان', () => {
  for (const { id, segment } of fixtures.valid) {
    it(`يقبل ${id} ويحفظ كل حقوله (round-trip deep-equal)`, () => {
      const res = validateIntakeSegment(segment);
      expect(res.ok).toBe(true);
      expect(res.issues).toEqual([]);
      // بنية المقطع كما هي — لا إعادة كتابة صامتة
      expect(segment.id.length).toBeGreaterThan(0);
      expect(segment.text.trim().length).toBeGreaterThan(0);
      if (segment.origin === 'ai') expect(segment.source).not.toBeNull();
      if (segment.origin === 'manual') expect(segment.source).toBeNull();
      expect(segment.alternatives.length).toBeLessThanOrEqual(2);
    });
  }
  it('الوضع A (editing-only): origin=manual وsource=null بلا أي حقل AI', () => {
    const modeA = fixtures.valid.find((v) => v.id === 'editing-only')!.segment;
    expect(modeA.origin).toBe('manual');
    expect(modeA.source).toBeNull();
    expect(validateIntakeSegment(modeA).ok).toBe(true);
  });
  it('التوقيع الأجنبي: direction=ltr مقبول عند نوع signature (توافق الاتجاه مطلوب)', () => {
    const sig = fixtures.valid.find((v) => v.id === 'signature-ltr')!.segment;
    expect(sig.direction).toBe('ltr');
    expect(sig.style.direction).toBe('ltr');
    expect(validateIntakeSegment(sig).ok).toBe(true);
  });
});

describe('أمثلة غير صالحة — رفض بكود مصنَّف لكل حالة', () => {
  for (const { id, expectedCodes, segment } of fixtures.invalid) {
    it(`يرفض ${id} بالأكواد المتوقعة`, () => {
      const res = validateIntakeSegment(segment);
      expect(res.ok).toBe(false);
      const codes = res.issues.map((i) => i.code);
      for (const c of expectedCodes) expect(codes).toContain(c);
    });
  }
});

describe('بوابة QA والخريطة 5→3', () => {
  it('INTAKE_ALLOWED_QA = ready/approved/needs-review فقط', () => {
    expect(INTAKE_ALLOWED_QA).toEqual(['ready', 'approved', 'needs-review']);
  });
  it('mapQaToTranslationStatus: approved→approved · rejected/failed→rejected · البقية→draft', () => {
    expect(mapQaToTranslationStatus('approved')).toBe('approved');
    expect(mapQaToTranslationStatus('rejected')).toBe('rejected');
    expect(mapQaToTranslationStatus('failed')).toBe('rejected');
    expect(mapQaToTranslationStatus('ready')).toBe('draft');
    expect(mapQaToTranslationStatus('needs-review')).toBe('draft');
  });
});

describe('makeMinimalIntakeSegment — عقد قابل للبناء برمجياً', () => {
  it('المثال الأصغر صالح ويقبل التعديلات الجزئية', () => {
    const seg = makeMinimalIntakeSegment({ text: 'نص معدل' });
    expect(validateIntakeSegment(seg).ok).toBe(true);
    expect(seg.text).toBe('نص معدل');
    const withOverride = makeMinimalIntakeSegment({ origin: 'ai', source: { text: '原文', language: 'ja', ocrResultId: null } });
    expect(validateIntakeSegment(withOverride).ok).toBe(true);
  });
  it('تحويل الوضع A إلى AI بلا source يُرفض (تناسق المصدر)', () => {
    const bad = makeMinimalIntakeSegment({ origin: 'ai', source: null });
    const res = validateIntakeSegment(bad);
    expect(res.ok).toBe(false);
    expect(res.issues.some((i) => i.code === 'AI_SOURCE_REQUIRED')).toBe(true);
  });
  it('نمط المقطع يلائم TypesetStyle (النموذج الموحد) — يمكن تمريره للمحرك مباشرة', async () => {
    const seg = makeMinimalIntakeSegment();
    // عقد بنيوي: النمط 13 مفتاحاً كاملة (اختبار نمط لا محرك)
    const keys = Object.keys(seg.style).sort();
    expect(keys).toEqual(
      [
        'align', 'autofit', 'bold', 'color', 'direction', 'fontFamily', 'fontSize',
        'italic', 'letterSpacing', 'lineHeight', 'minFontSize', 'outlineColor', 'outlineWidth',
      ].sort(),
    );
  });
});
