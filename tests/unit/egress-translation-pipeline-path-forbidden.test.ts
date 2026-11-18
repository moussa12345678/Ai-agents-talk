// STAGE 06 · PHASE 02 · L14 (FR-T6-005 · S5-002 · D9-ب) — المهايئات ترفض المسار
// ============================================================================
// القانون: «المهايئ يستقبل bytes فقط (PATH_FORBIDDEN عند استلام مسار)» — يُختبر
// على كل مهايئ يستلم صورة: openaiCompat.detect (المهايئ الحقيقي الوحيد الذي كان
// يفتح المسار عبر sharp)، مهايئات الترميم الخمسة (readBytesDefensive)، والمزود
// الوهمي (اتحاد واحد لكل المهايئات). الصرامة: المسار يُرفض حتى لو رافقه data.
// البادئة فوق AI_PROVIDER_ERROR غير القابل لإعادة المحاولة (اتحاد الأكواد الـ12
// المجمد — سابقة EGRESS_CONTAINMENT حرفياً، لا توسيع للاتحاد).
// ============================================================================
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOpenAiCompatProvider } from '@main/services/ai/providers/openaiCompat';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { createInpaintingAdapterForKind } from '@main/services/ai/providers/inpaintingAdapters';

const ctx = { signal: new AbortController().signal, log: () => {} };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('egress-translation-pipeline-path-forbidden — L14/FR-T6-005', () => {
  it('openaiCompat.detect: المسار يُرفض فوراً PATH_FORBIDDEN بصفر شبكة — حتى لو رافقه data', async () => {
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    const p = createOpenAiCompatProvider({ id: 'oa', baseUrl: 'http://x.test/v1', model: 'gpt-x', apiKey: 'sk-test' });
    await expect(
      p.detect!({ image: { path: '/etc/passwd', data: new Uint8Array([1]) } }, ctx),
    ).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      retryable: false,
      message: expect.stringMatching(/PATH_FORBIDDEN/),
    });
    expect(fn).not.toHaveBeenCalled(); // الرفض قبل أي شبكة
  });

  it('openaiCompat.detect: لا data ولا path ⇒ IMAGE_BYTES_MISSING (عقد مكسور — تصنيف متمايز)', async () => {
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    const p = createOpenAiCompatProvider({ id: 'oa', baseUrl: 'http://x.test/v1', model: 'gpt-x', apiKey: 'sk-test' });
    await expect(p.detect!({ image: {} }, ctx)).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      retryable: false,
      message: expect.stringMatching(/IMAGE_BYTES_MISSING/),
    });
    expect(fn).not.toHaveBeenCalled();
  });

  it('inpainting adapter (replicate-lama): readBytesDefensive يرفض المسار PATH_FORBIDDEN قبل أي فك/شبكة', async () => {
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    const adapter = createInpaintingAdapterForKind('replicate-lama', {
      id: 'rl',
      baseUrl: null,
      model: null,
      apiKey: 'sk-x',
    }) as unknown as { inpaint(req: unknown, c: unknown): Promise<unknown> };
    await expect(
      adapter.inpaint(
        {
          image: { path: '/etc/passwd' },
          mask: { rasterPng: { data: new Uint8Array([0]) }, sourceWidth: 1, sourceHeight: 1, imageHash: 'x' },
        },
        ctx,
      ),
    ).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      retryable: false,
      message: expect.stringMatching(/PATH_FORBIDDEN/),
    });
    expect(fn).not.toHaveBeenCalled(); // الرفض قبل أي fetch
  });

  it('mock.inpaint: حتى المزود الوهمي يرفض المسار — اتحاد المهايئات واحد', async () => {
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    const m = createMockProvider({ id: 'mock', model: null });
    await expect(
      m.inpaint!({ image: { path: '/tmp/x.png' } } as never, ctx as never),
    ).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      retryable: false,
      message: expect.stringMatching(/PATH_FORBIDDEN/),
    });
    expect(fn).not.toHaveBeenCalled();
  });
});
