// L2 · P20 — اختبارات الكشف السحابي عبر OpenAI-compatible (رؤية + مخطط صارم)
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOpenAiCompatProvider } from '@main/services/ai/providers/openaiCompat';

const png1x1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function mockFetch(json: unknown, status = 200) {
  const fn = vi.fn(async (_url: unknown, _init?: unknown) => ({
    ok: status < 400,
    status,
    headers: new Map<string, string>([['content-type', 'application/json']]),
    json: async () => json,
    text: async () => JSON.stringify(json),
  }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const ctx = { signal: new AbortController().signal, log: () => {} };

describe('openaiCompat.detect — كشف سحابي بمخطط bbox%', () => {
  it('يطبّع الصناديق والقيم ويرفض الفارغة', async () => {
    mockFetch({
      choices: [
        {
          message: {
            content:
              '```json\n{"regions":[{"type":"sfx","x":10,"y":20,"w":30,"h":40,"confidence":0.8,"language":"ja","orientation":"vertical"},' +
              '{"type":"weird-type","x":150,"y":-5,"w":10,"h":10,"confidence":2,"language":"xx"},' +
              '{"type":"narration","x":5,"y":5,"w":0,"h":10}]}\n```',
          },
        },
      ],
      usage: { prompt_tokens: 100, completion_tokens: 20 },
    });
    const p = createOpenAiCompatProvider({ id: 'oa', baseUrl: 'http://x.test/v1', model: 'gpt-x', apiKey: 'sk-test' });
    const res = await p.detect!({ image: { data: Uint8Array.from(Buffer.from(png1x1, 'base64')) } }, ctx);
    expect(res.providerId).toBe('oa');
    expect(res.regions).toHaveLength(1); // الصندوق الفارغ سقط والنوع غير المعروف انطبّع
    const r = res.regions[0]!;
    expect(r.type).toBe('sfx');
    expect(r.bbox).toEqual({ x: 10, y: 20, w: 30, h: 40 });
    expect(r.confidence).toBeLessThanOrEqual(1);
    expect(r.language).toBe('ja');
    expect(r.orientation).toBe('vertical');
  });
  it('يرفض العمل بلا مفتاح (AI_AUTH)', async () => {
    const p = createOpenAiCompatProvider({ id: 'oa', baseUrl: null, model: null, apiKey: null });
    const err = (await p.detect!({ image: { data: new Uint8Array([1]) } }, ctx).catch((e) => e)) as { code?: string };
    expect(err?.code).toBe('AI_AUTH');
  });
  it('يرسل صورة مصغّرة ≤ 1536 (نمط السياق البصري) مع data URL', async () => {
    const fn = mockFetch({ choices: [{ message: { content: '{"regions":[]}' } }], usage: {} });
    const p = createOpenAiCompatProvider({ id: 'oa', baseUrl: 'http://x.test/v1', model: 'gpt-x', apiKey: 'sk-test' });
    const res = await p.detect!({ image: { data: Uint8Array.from(Buffer.from(png1x1, 'base64')) } }, ctx);
    expect(res.regions).toHaveLength(0);
    const body = JSON.parse(((fn.mock.calls[0] as unknown[])[1] as { body: string }).body) as {
      messages: { content: unknown }[];
    };
    const user = body.messages[1]!.content as { type: string; image_url: { url: string } }[];
    expect(user[1]!.image_url.url.startsWith('data:image/png;base64,')).toBe(true);
  });
});
