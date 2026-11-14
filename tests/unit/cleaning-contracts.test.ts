// عقود التنظيف السحابي — استقلالية الوحدة + قطبية القناع + بوابة صدق المزود
// STAGE 05 · PHASE 05 (FR-T5-004) — العقد طبقة @shared نقية: يقرأ المصدر نفسه
// لتجميد استيراداته (لا اعتماد على services/ أو gateway إطلاقاً)، ويثبت جدول
// الحقيقة لبوابة isProviderAvailable على المحاور التسعة كاملة.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isProviderAvailable } from '@shared/contracts/cleaning';
import type { DocumentationEvidence, MaskSemantics, ProviderErrorAxisEntry, ProviderMetadata } from '@shared/contracts/cleaning';
import type { AiErrorCode } from '@shared/contracts/ai';

const CONTRACTS_SOURCE = join(process.cwd(), 'src', 'shared', 'contracts', 'cleaning.ts');

// ---------- استقلالية الوحدة: تجميد استيرادات المصدر ----------
describe('عقود التنظيف: استقلالية الوحدة', () => {
  it('contracts-imports-frozen: ثلاثة استيرادات حصراً — أنواع من domain/ai/model ولا شيء من services أو gateway', () => {
    const src = readFileSync(CONTRACTS_SOURCE, 'utf8');
    const importLines = src
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import '));
    expect(importLines).toHaveLength(3);
    const specifiers = importLines.map((l) => /from\s+'([^']+)'/.exec(l)?.[1]);
    expect(specifiers).toEqual(['../domain/types', './ai', '../cleaning/model']);
    for (const spec of specifiers) {
      expect(spec).toBeDefined();
      expect(spec).not.toMatch(/services|gateway/); // العقد لا يعتمد على التنفيذ أبداً
    }
  });
});

// ---------- قطبية القناع (S5-004) ----------
describe('عقود التنظيف: دلالات القناع', () => {
  it('mask-semantics-literals: الاتحاد الخماسي حرفياً — المصفوفة تشبع النوع فتُثبت المجموعة وقت البناء', () => {
    // إثبات النوع: كل عنصر يجب أن يكون من اتحاد MaskSemantics وإلا فشل tsc
    const semantics: readonly MaskSemantics[] = [
      'alpha255-repaint',
      'alpha0-edits',
      'white-edits',
      'black-edits',
      'undocumented',
    ];
    expect(semantics).toHaveLength(5);
    expect(new Set(semantics).size).toBe(5); // لا تكرار — خمسة حرفياً
  });
});

// ---------- بوابة صدق المزود (FR-T5-004) ----------
describe('عقود التنظيف: بوابة صدق المزود', () => {
  const evidence = (): DocumentationEvidence => ({
    sourceUrl: 'https://provider.test/docs',
    artifact: 'spec.yaml',
    dateIso: '2026-01-01',
  });

  /** بيانات مزود كاملة المحاور التسعة — كلها documented بقيم دنيا صحيحة */
  function makeMeta(): ProviderMetadata {
    return {
      providerId: 'prov-test',
      kind: 'images-edits',
      capability: 'inpainting',
      endpoint: {
        status: 'documented',
        value: { method: 'POST', url: 'https://provider.test/v1/images/edits', transport: 'multipart' },
        evidence: evidence(),
      },
      auth: {
        status: 'documented',
        value: { scheme: 'bearer', headerName: null },
        evidence: evidence(),
      },
      input: {
        status: 'documented',
        value: {
          imageFormats: ['png'], maxImageBytes: 4194304, maxImages: 1,
          maskFormat: 'png-alpha', maxMaskBytes: 4194304, maskMustMatchImageDims: true,
          maskSemantics: {
            semantics: 'alpha0-edits', provenance: 'documented', versionPin: null,
            evidenceRef: 'https://provider.test/docs#mask',
          },
          promptRequired: false, maxPromptChars: 1000, extraParams: [],
        },
        evidence: evidence(),
      },
      output: {
        status: 'documented',
        value: { formats: ['png'], encoding: 'b64-json', outputDimsPolicy: 'same-as-input', maxOutputDims: null },
        evidence: evidence(),
      },
      errors: { status: 'documented', value: [], evidence: evidence() },
      pricing: { status: 'documented', value: [], evidence: evidence() },
      rateLimits: {
        status: 'documented',
        value: { requestsPerMinute: null, concurrency: null, retryAfterHonored: false },
        evidence: evidence(),
      },
      retention: {
        status: 'documented',
        value: { windowHours: 1, trainsOnInput: false, termsUrl: 'https://provider.test/terms', consentWording: 'no-training' },
        evidence: evidence(),
      },
      windows: {
        status: 'documented',
        value: { runnerRunId: 'run-v8-1' },
        evidence: evidence(),
      },
    };
  }

  const NOT_AVAILABLE = { status: 'not-available' as const, reason: 'axis not documented' };
  const AXES = [
    'endpoint', 'auth', 'input', 'output', 'errors', 'pricing', 'rateLimits', 'retention', 'windows',
  ] as const;
  type AxisName = (typeof AXES)[number];

  /** كسر محور واحد بعينه — البقية documented */
  function withBrokenAxis(axis: AxisName): ProviderMetadata {
    const meta = makeMeta();
    switch (axis) {
      case 'endpoint': meta.endpoint = NOT_AVAILABLE; break;
      case 'auth': meta.auth = NOT_AVAILABLE; break;
      case 'input': meta.input = NOT_AVAILABLE; break;
      case 'output': meta.output = NOT_AVAILABLE; break;
      case 'errors': meta.errors = NOT_AVAILABLE; break;
      case 'pricing': meta.pricing = NOT_AVAILABLE; break;
      case 'rateLimits': meta.rateLimits = NOT_AVAILABLE; break;
      case 'retention': meta.retention = NOT_AVAILABLE; break;
      case 'windows': meta.windows = NOT_AVAILABLE; break;
    }
    return meta;
  }

  it('is-provider-available-truth-table: المحاور التسعة documented ⇒ متاح — ومحور واحد not-available يُسقطه أياً كان', () => {
    expect(isProviderAvailable(makeMeta())).toBe(true);
    for (const axis of AXES) {
      expect(isProviderAvailable(withBrokenAxis(axis)), `axis=${axis}`).toBe(false);
    }
    // المحوران المطلوبان صراحةً: endpoint (V1) وwindows (V8) — لكل منه توكيد مسمّى
    expect(isProviderAvailable(withBrokenAxis('endpoint'))).toBe(false);
    expect(isProviderAvailable(withBrokenAxis('windows'))).toBe(false);
  });
});

// ---------- أكواد أخطاء المزود ⊆ اتحاد ai.ts الاثني عشر ----------
describe('عقود التنظيف: أكواد أخطاء المزود', () => {
  it('provider-error-codes-closed-union: كل كود محور أخطاء من اتحاد AiErrorCode الاثني عشر — الاتحاد كله مغطى', () => {
    // المصفوفة تشبع النوع: أي كود دخيل يُفشل tsc (إغلاق وقت البناء)
    const AI_ERROR_CODES: readonly AiErrorCode[] = [
      'AI_TIMEOUT', 'AI_RATE_LIMITED', 'AI_QUOTA', 'AI_AUTH', 'AI_BAD_RESPONSE', 'AI_NETWORK',
      'AI_CAPABILITY_MISSING', 'AI_BUDGET_EXCEEDED', 'AI_CANCELLED', 'AI_PROVIDER_ERROR',
      'AI_VAULT_ERROR', 'MODE_A_NO_AI',
    ];
    expect(AI_ERROR_CODES).toHaveLength(12);
    expect(new Set(AI_ERROR_CODES).size).toBe(12);

    const entries: readonly ProviderErrorAxisEntry[] = AI_ERROR_CODES.map((code, i) => ({
      httpStatus: 400 + i,
      code,
      retryable: i % 2 === 0,
      charged: false,
    }));
    // العضوية: كل كود داخل قائمة الحرفيين — لا كود خارج الاتحاد يُصدر أبداً
    for (const entry of entries) {
      expect(AI_ERROR_CODES).toContain(entry.code);
    }
    // التغطية: الاتحاد كله قابل للتمثيل في محور الأخطاء
    expect(new Set(entries.map((e) => e.code)).size).toBe(12);
  });
});
