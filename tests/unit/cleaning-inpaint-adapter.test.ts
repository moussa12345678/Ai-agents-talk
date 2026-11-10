// ═══════════════════════════════════════════════════════════════════════════
// مهايئات الترميم السحابي الخمس — اختبارات النداءات الشبكية المركّبة
// (STAGE 05 · PHASE 09 · FR-T5-004 — بطارية H09 للمهايئات)
//
// وسم إلزامي (قاعدة المشروع §20/صف 33): كل استجابة مزود في هذه البطارية
// مركّبة عبر fetch مزيف محقون (opts.fetchImpl) أو مخنوق عالمياً — لا نداء
// شبكياً حقيقياً واحداً ولا تُستشهد أي نتيجة هنا كنجاح مزود حقيقي أبداً.
//
// التغطية (قرارات 09-1..09-19 حيث تسري):
//  · شكل الطلب لكل عائلة: FormData (openai/stability/clipdrop) مقابل JSON
//    (replicate) والترويسات الحرفية (Bearer/x-api-key/Accept/Prefer).
//  · قطبية القناع بت-ببت (S5-004): invert-alpha لأوبن إيه آي (المحرَّر ألفا=0)
//    مقابل alpha-to-luminance (white-edits) مقابل passthrough الرمادي الحرفي
//    لستابيليتي (حارس الإطلاق المزدوج ALPHA0 — مصفوفة D06 §4).
//  · كبس ÷16 وإعادة القياس (S5-008) وتصغير flux الموحد (≤1440) والخرج
//    الثابت 4MP لستابيليتي مع الإرجاع الإلزامي.
//  · تصنيف الأخطاء (حسم 09-7) + درس KŌMA (500 لا يُعاد) + جسم Replicate
//    برموز E يتقدم على حالة HTTP.
//  · احتواء تنزيل خرج Replicate (حسم 09-11 — مضاد SSRF): https إلزامي +
//    قائمة سماح المضيف قبل النداء وبعد التحويل (post-redirect).
//  · رفض الخطط المقطّعة KŌMA بصوت عالٍ (FR-T5-012) وبوابة Clipdrop ≤16MP.
//  · المهايئ الوهمي: صدى بايتات الإدخال + تحذير «نتيجة وهمية» الملزم.
// ═══════════════════════════════════════════════════════════════════════════
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import sharp from 'sharp';
import type { ProviderCallContext } from '@shared/contracts/ai';
import type { CleaningInpaintRequest, CleaningBudgetGuard } from '@shared/contracts/cleaning';
import {
  createInpaintingAdapterForKind,
  createMockCleaningAdapter,
  type InpaintAdapterRuntimeCfg,
} from '@main/services/ai/providers/inpaintingAdapters';
import { pngToRgba } from '@main/services/editor/maskOps';

// ── ثوابت التثبيت (بصمات الإصدار — حسم 09-3) ──
const LAMA_PIN = 'cdac78a1bec5b23c07fd29692fb70baa513ea403a39e643c48ec5edadb15fe72';
const FLUX_PIN = 'a053f84125613d83e65328a289e14eb6639e10725c243e8fb0c24128e5573f4c';
const OPENAI_URL = 'https://api.openai.com/v1/images/edits';
const STABILITY_URL = 'https://api.stability.ai/v2beta/stable-image/edit/inpaint';
const REPLICATE_URL = 'https://api.replicate.com/v1/predictions';
const CLIPDROP_URL = 'https://clipdrop-api.co/cleanup/v1';

// ── بانيات تركيبية حتمية (لا اعتماديات خارجية — بذرة LCG مستقلة) ──

/** صورة PNG حتمية: ضجيج LCG خفيف أو لون مصمت (المصمت للأبعاد الضخمة — ضغط فوري). */
async function makePng(w: number, h: number, fill?: readonly [number, number, number]): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  let v = 7;
  for (let i = 0; i < w * h; i++) {
    v = (v * 48271 + 11) % 251;
    rgba[i * 4] = fill ? fill[0] : 40 + (v % 200);
    rgba[i * 4 + 1] = fill ? fill[1] : 30 + ((v * 7) % 200);
    rgba[i * 4 + 2] = fill ? fill[2] : 20 + ((v * 13) % 200);
    rgba[i * 4 + 3] = 255;
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

/** قناع ZENITH (alpha255-repaint): R=G=B=255 و A=بايت القناع — أرباع قابلة للتحكم. */
async function quadMaskPng(w: number, h: number, q: { tl: number; tr: number; bl: number; br: number }): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  const halfW = Math.floor(w / 2);
  const halfH = Math.floor(h / 2);
  for (let y = 0; y < h; y++) {
    const top = y < halfH;
    for (let x = 0; x < w; x++) {
      const left = x < halfW;
      const m = top ? (left ? q.tl : q.tr) : left ? q.bl : q.br;
      const i = (y * w + x) * 4;
      rgba[i] = 255;
      rgba[i + 1] = 255;
      rgba[i + 2] = 255;
      rgba[i + 3] = m;
    }
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');

// ── باني الطلب الافتراضي (عقد CleaningInpaintRequest كاملاً) ──

interface ReqOverrides {
  w?: number;
  h?: number;
  prompt?: string;
  image?: { data?: Uint8Array; path?: string; mimeType?: string };
  imageBytes?: Uint8Array;
  maskPng?: Uint8Array;
  maskSourceDims?: { w: number; h: number };
  target?: { w: number; h: number };
  budget?: Partial<CleaningBudgetGuard>;
}

async function makeReq(o: ReqOverrides = {}): Promise<CleaningInpaintRequest> {
  const w = o.w ?? 64;
  const h = o.h ?? 48;
  const imageBytes = o.imageBytes ?? (await makePng(w, h));
  const maskPng = o.maskPng ?? (await quadMaskPng(w, h, { tl: 255, tr: 0, bl: 255, br: 0 }));
  const srcW = o.maskSourceDims?.w ?? w;
  const srcH = o.maskSourceDims?.h ?? h;
  return {
    image: o.image ?? { data: imageBytes, mimeType: 'image/png' },
    mask: {
      rasterPng: { data: maskPng },
      polygon: [],
      bbox: { x: 0, y: 0, w: srcW, h: srcH },
      sourceWidth: srcW,
      sourceHeight: srcH,
      imageHash: 'h1',
      maskVersion: 1,
    },
    prompt: o.prompt ?? 'clean the masked area',
    intent: 'text-removal',
    regionType: 'dialogue',
    method: 'cloud-inpainting',
    targetWidth: o.target?.w ?? w,
    targetHeight: o.target?.h ?? h,
    budget: {
      estimatedCostUsd: 0.05,
      spentUsd: 0,
      perPageUsd: 1,
      ledgerId: 'L1',
      singleFlightKey: 'k',
      billableNoRetryOnTimeout: true,
      ...o.budget,
    },
  };
}

// ── مساعدات fetch المركّبة ──

interface FetchCall {
  url: string;
  init: RequestInit | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

function pngResponse(bytes: Uint8Array, headers: Record<string, string> = {}): Response {
  return new Response(Buffer.from(bytes), { status: 200, headers: { 'Content-Type': 'image/png', ...headers } });
}

/** تسجيل النداءات عبر غلاف موحّد — كل نداء يُدفع إلى calls قبل المعالجة. */
function recordingFetch(handler: (call: FetchCall) => Promise<Response>): { fn: typeof fetch; calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const fn = vi.fn(async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const call = { url: String(input), init };
    calls.push(call);
    return handler(call);
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const CTX: ProviderCallContext = { signal: new AbortController().signal, log: () => {} };

// ── تهيئات الأنواع الخمسة (معرف صف سجل + لا baseUrl + لا model) ──
const CFG_OPENAI: InpaintAdapterRuntimeCfg = { id: 'test-openai', baseUrl: null, model: null, apiKey: 'sk-test' };
const CFG_STABILITY: InpaintAdapterRuntimeCfg = { id: 'test-stab', baseUrl: null, model: null, apiKey: 'sk-stab' };
const CFG_LAMA: InpaintAdapterRuntimeCfg = { id: 'test-lama', baseUrl: null, model: null, apiKey: 'r8_test' };
const CFG_FLUX: InpaintAdapterRuntimeCfg = { id: 'test-flux', baseUrl: null, model: null, apiKey: 'r8_test' };
const CFG_CLIPDROP: InpaintAdapterRuntimeCfg = { id: 'test-clip', baseUrl: null, model: null, apiKey: 'cd_test' };

describe('inpainting adapters (synthetic fetch — موسومة مركّبة §20/صف 33)', () => {
  // الخناق العالمي: أي مسار ينسى fetchImpl يُفشل بصوت عالٍ بدل شبكة حقيقية
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => {
      throw new Error('ZERO-NETWORK');
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ─────────────────────────────────────────────────────────────────────
  // العائلة 1: OpenAI images/edits (b64-json · alpha0-edits · كبس ÷16)
  // ─────────────────────────────────────────────────────────────────────
  describe('openai-images family', () => {
    it('openai-happy-request-shape: FormData كامل + ترويسة Bearer + استخدام الخادم (64×48 قابل للقسمة على 16)', async () => {
      const respPng = await makePng(64, 48);
      const { fn, calls } = recordingFetch(async () =>
        jsonResponse({
          data: [{ b64_json: b64(respPng) }],
          usage: { input_tokens: 100, output_tokens: 200, input_tokens_details: { image_tokens: 50 } },
        }),
      );
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      const req = await makeReq({ w: 64, h: 48, prompt: 'امسح النص في المنطقة' });
      const result = await adapter.inpaint(req, CTX);

      expect(calls.length).toBe(1); // طلب شبكي واحد لكل نداء inpaint
      expect(calls[0]!.url).toBe(OPENAI_URL);
      expect(calls[0]!.init?.method).toBe('POST');
      expect((calls[0]!.init!.headers as Record<string, string>)['Authorization']).toBe('Bearer sk-test');
      const fd = calls[0]!.init!.body as FormData;
      expect(fd).toBeInstanceOf(FormData);
      expect(fd.get('model')).toBe('gpt-image-2.5-sunburst'); // الافتراضي المجمد عند غياب cfg.model
      expect(fd.get('prompt')).toBe('امسح النص في المنطقة');
      expect(fd.get('size')).toBe('64x48');
      expect(fd.get('image')).toBeInstanceOf(Blob);
      expect(fd.get('mask')).toBeInstanceOf(Blob);
      // محظورات مجمدة: لا response_format ولا markup ولا n — الحقول الخمسة حصراً
      expect([...fd.keys()].sort()).toEqual(['image', 'mask', 'model', 'prompt', 'size']);

      expect(result.width).toBe(64);
      expect(result.height).toBe(48);
      expect(result.providerId).toBe('test-openai');
      expect(result.model).toBe('gpt-image-2.5-sunburst');
      expect(result.modelVersion).toBeNull(); // spec المجمد versionPin=null لأوبن إيه آي
      expect(result.semanticsApplied).toBe('alpha0-edits');
      expect(result.usage).toMatchObject({ prompt_tokens: 100, completion_tokens: 200, image_tokens: 50 });
      expect(result.warnings).toEqual([]);
      expect(result.mimeType).toBe('image/png');
      const meta = await sharp(Buffer.from(result.image)).metadata();
      expect(meta.width).toBe(64);
      expect(meta.height).toBe(48);
    }, 90000);

    it('openai-model-from-cfg: cfg.model يتقدم على الافتراضي', async () => {
      const respPng = await makePng(64, 48);
      const { fn, calls } = recordingFetch(async () => jsonResponse({ data: [{ b64_json: b64(respPng) }] }));
      const adapter = createInpaintingAdapterForKind('openai-images', { ...CFG_OPENAI, model: 'gpt-image-custom' }, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX);
      expect((calls[0]!.init!.body as FormData).get('model')).toBe('gpt-image-custom');
      expect(result.model).toBe('gpt-image-custom');
    });

    it('openai-snap-16-and-resize-back: 100×60 ⇒ طلب 96x48 وردّ 96×48 ثم إرجاع 100×60 (S5-008)', async () => {
      const respPng = await makePng(96, 48);
      const { fn, calls } = recordingFetch(async () => jsonResponse({ data: [{ b64_json: b64(respPng) }] }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 100, h: 60, target: { w: 100, h: 60 } }), CTX);
      expect((calls[0]!.init!.body as FormData).get('size')).toBe('96x48'); // كبس أرضاً ÷16
      expect(result.width).toBe(100); // إعادة القياس الإلزامية إلى الأصل
      expect(result.height).toBe(60);
      const meta = await sharp(Buffer.from(result.image)).metadata();
      expect(meta.width).toBe(100);
      expect(meta.height).toBe(60);
    });

    it('openai-mask-polarity-inverted-complement: يسار القناع 255 ⇒ ألفا المرسَل 0 (المحرَّر) واليمين 255 (S5-004)', async () => {
      const respPng = await makePng(64, 48);
      const { fn, calls } = recordingFetch(async () => jsonResponse({ data: [{ b64_json: b64(respPng) }] }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX);

      const maskBlob = (calls[0]!.init!.body as FormData).get('mask') as Blob;
      const rgba = await pngToRgba(new Uint8Array(await maskBlob.arrayBuffer()));
      expect(rgba.width).toBe(64);
      expect(rgba.height).toBe(48);
      let badLeft = 0;
      let badRight = 0;
      let badRgb = 0;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 64; x++) {
          const i = (y * 64 + x) * 4;
          const r = rgba.rgba[i]!;
          const g = rgba.rgba[i + 1]!;
          const b = rgba.rgba[i + 2]!;
          const a = rgba.rgba[i + 3]!;
          if (r !== 255 || g !== 255 || b !== 255) badRgb++;
          if (x < 32) {
            if (a !== 0) badLeft++; // المعتم داخلياً (ZENITH 255) ⇒ المحرَّر لدى OpenAI (ألفا 0)
          } else if (a !== 255) {
            badRight++; // خارج القناع داخلياً (0) ⇒ محفوظ لدى OpenAI (ألفا 255)
          }
        }
      }
      expect(badRgb, 'R=G=B=255 حرفياً في قناع OpenAI').toBe(0);
      expect(badLeft, 'النصف الأيسر المحرَّر يجب أن تكون ألفاه 0').toBe(0);
      expect(badRight, 'النصف الأيمن المحفوظ يجب أن تكون ألفاه 255').toBe(0);
    });

    it('openai-429-rate-limited: كود AI_RATE_LIMITED قابل للإعادة مع حالة HTTP', async () => {
      const { fn } = recordingFetch(async () => new Response('rate limited', { status: 429, headers: { 'Retry-After': '2' } }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      // حسم مركزي 09-20 (أصلح عيب H09): الترويسة Retry-After: '2' تُقرأ الآن من
      // الاستجابة وتُقيَّد [0,10000] — AiError.retryAfterMs = 2000 (FR-T5-015/V4).
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_RATE_LIMITED',
        retryable: true,
        httpStatus: 429,
        retryAfterMs: 2000,
      });
    });

    it('openai-402-quota: AI_QUOTA غير قابل للإعادة', async () => {
      const { fn } = recordingFetch(async () => new Response('payment required', { status: 402 }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_QUOTA',
        retryable: false,
      });
    });

    it('openai-400-unknown-model: AI_PROVIDER_ERROR غير قابل للإعادة', async () => {
      const { fn } = recordingFetch(async () => new Response('Unknown model: gpt-image-2.5-sunburst', { status: 400 }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        retryable: false,
      });
    });

    it('openai-400-content-policy: AI_PROVIDER_ERROR غير قابل للإعادة', async () => {
      const { fn } = recordingFetch(async () => new Response('image_content_policy_violation', { status: 400 }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        retryable: false,
      });
    });

    it('openai-500-koma-pin: درس KŌMA — 500 لا يُعاد أبداً', async () => {
      const { fn } = recordingFetch(async () => new Response('internal error', { status: 500 }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        retryable: false,
      });
    });

    it('openai-503-retryable: عابرة افتراضاً', async () => {
      const { fn } = recordingFetch(async () => new Response('unavailable', { status: 503 }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        retryable: true,
      });
    });

    it('openai-200-non-json: AI_BAD_RESPONSE بجسم غير JSON', async () => {
      const { fn } = recordingFetch(async () => new Response('this is not json', { status: 200, headers: { 'Content-Type': 'text/plain' } }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_BAD_RESPONSE',
      });
    });

    it('openai-200-b64-missing: AI_BAD_RESPONSE — b64_json غائبة', async () => {
      const { fn } = recordingFetch(async () => jsonResponse({ data: [{}] }));
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_BAD_RESPONSE',
        message: expect.stringMatching(/b64_json missing/),
      });
    });

    it('openai-b64-too-large: سلسلة b64 فوق 90M حرف ⇒ RESPONSE_TOO_LARGE', async () => {
      const huge = 'A'.repeat(90_000_001);
      const { fn } = recordingFetch(async () =>
        new Response(`{"data":[{"b64_json":"${huge}"}]}`, { status: 200, headers: { 'Content-Type': 'application/json' } }),
      );
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({
        code: 'AI_BAD_RESPONSE',
        message: expect.stringMatching(/RESPONSE_TOO_LARGE/),
      });
    }, 90000);

    it('openai-missing-key: لا مفتاح محفوظ ⇒ AI_AUTH قبل أي عمل', async () => {
      const adapter = createInpaintingAdapterForKind('openai-images', { ...CFG_OPENAI, apiKey: null });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48 }), CTX)).rejects.toMatchObject({ code: 'AI_AUTH' });
      expect((globalThis.fetch as unknown as Mock).mock.calls.length).toBe(0); // الخناق لم يُلمس
    });

    it('unknown-kind-openai-compat: نوع غير معروف للمهايئ ⇒ AI_CAPABILITY_MISSING بصفر نداءات', async () => {
      expect(() => createInpaintingAdapterForKind('openai-compat', CFG_OPENAI)).toThrowError(/نوع غير معروف للمهايئ/);
      expect((globalThis.fetch as unknown as Mock).mock.calls.length).toBe(0);
    });

    it('unknown-kind-replicate-sdxl: نوع غير مخطط (sdxl مرفوض) ⇒ AI_CAPABILITY_MISSING', () => {
      expect(() => createInpaintingAdapterForKind('replicate-sdxl', CFG_OPENAI)).toThrowError(/نوع غير معروف للمهايئ/);
    });

    it('image-mask-dims-anchor-mismatch: أبعاد sharp تخالف مرساة القناع ⇒ IMAGE_MASK_DIMS_MISMATCH', async () => {
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI);
      const req = await makeReq({ w: 64, h: 48, maskSourceDims: { w: 32, h: 48 } }); // الصورة 64×48 والمرساة تقول 32×48
      await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        message: expect.stringMatching(/IMAGE_MASK_DIMS_MISMATCH/),
      });
      expect((globalThis.fetch as unknown as Mock).mock.calls.length).toBe(0);
    });

    it('prompt-required-empty: برومبت فارغ لمزود يطلبه ⇒ PROMPT_REQUIRED', async () => {
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI);
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        message: expect.stringMatching(/PROMPT_REQUIRED/),
      });
    });

    it('prompt-too-long: 33000 حرف فوق سقف 32000 ⇒ PROMPT_TOO_LONG', async () => {
      const adapter = createInpaintingAdapterForKind('openai-images', CFG_OPENAI);
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: 'x'.repeat(33000) }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        message: expect.stringMatching(/PROMPT_TOO_LONG:33000>32000/),
      });
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  // العائلة 2: Stability edit/inpaint (خرج خام ثابت 4MP · passthrough رمادي)
  // ملحوظة موثّقة: سلوك CONTENT_FILTERED الحي (200 مع تشويش الخرج) مجهول حتى
  // مسبار V4 الحي — يُختبر صفّه في المصنِّف لدى H08 ولا يُحاكى هنا (عقيدة
  // «لا تُرقَّى أي دعوى أبداً»).
  // ─────────────────────────────────────────────────────────────────────
  describe('stability-edit family', () => {
    it('stability-happy-4mp-roundtrip: grow_mask=0 (حسم 09-12) + خرج 4MP يُعاد إلى 80×60', async () => {
      // 2332×1748 = 4.076MP (ضمن [3.5,4.5]) ونسبته 1.3341 (ضمن ±1% من 80/60=1.3333)
      const respPng = await makePng(2332, 1748, [200, 190, 180]);
      const { fn, calls } = recordingFetch(async (call) =>
        pngResponse(respPng, { 'Content-Length': String(respPng.byteLength), ...(call.url.includes('stability') ? {} : {}) }),
      );
      const adapter = createInpaintingAdapterForKind('stability-edit', CFG_STABILITY, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 80, h: 60, prompt: 'نظّف المنطقة' }), CTX);

      expect(calls.length).toBe(1);
      expect(calls[0]!.url).toBe(STABILITY_URL);
      const headers = calls[0]!.init!.headers as Record<string, string>;
      expect(headers['Authorization']).toBe('Bearer sk-stab');
      expect(headers['Accept']).toBe('image/*');
      const fd = calls[0]!.init!.body as FormData;
      expect(fd.get('grow_mask')).toBe('0'); // حسم 09-12: قناع المستخدم الحرفي
      expect(fd.get('output_format')).toBe('png');
      expect(fd.get('prompt')).toBe('نظّف المنطقة');

      expect(result.width).toBe(80); // إعادة القياس الإلزامية إلى أبعاد المصدر
      expect(result.height).toBe(60);
      expect(result.model).toBeNull(); // لا نموذج قابل للتسمية لستابيليتي
      expect(result.modelVersion).toBeNull();
      expect(result.semanticsApplied).toBe('white-edits');
      expect(result.usage).toBeNull();
      expect(result.warnings).toEqual([]);
      const meta = await sharp(Buffer.from(result.image)).metadata();
      expect(meta.width).toBe(80);
      expect(meta.height).toBe(60);
    }, 90000);

    it('stability-mask-passthrough-grayscale: قيم الريش 0/64/128/255 تمر حرفياً بلا عتبة + A=255', async () => {
      const respPng = await makePng(2332, 1748, [120, 120, 120]);
      const { fn, calls } = recordingFetch(async () => pngResponse(respPng));
      const adapter = createInpaintingAdapterForKind('stability-edit', CFG_STABILITY, { fetchImpl: fn });
      const quad = { tl: 0, tr: 64, bl: 128, br: 255 };
      const req = await makeReq({ w: 80, h: 60, prompt: 'نظّف', maskPng: await quadMaskPng(80, 60, quad) });
      await adapter.inpaint(req, CTX);

      const maskBlob = (calls[0]!.init!.body as FormData).get('mask') as Blob;
      const rgba = await pngToRgba(new Uint8Array(await maskBlob.arrayBuffer()));
      expect(rgba.width).toBe(80);
      expect(rgba.height).toBe(60);
      let mismatches = 0;
      for (let y = 0; y < 60; y++) {
        for (let x = 0; x < 80; x++) {
          const expected = y < 30 ? (x < 40 ? quad.tl : quad.tr) : x < 40 ? quad.bl : quad.br;
          const i = (y * 80 + x) * 4;
          if (rgba.rgba[i] !== expected || rgba.rgba[i + 1]! !== expected || rgba.rgba[i + 2]! !== expected) mismatches++;
          if (rgba.rgba[i + 3]! !== 255) mismatches++; // حارس الإطلاق المزدوج ALPHA0 (مصفوفة D06 §4)
        }
      }
      expect(mismatches, 'passthrough حرفي: RGB=بايت القناع والألفا معتمة دوماً').toBe(0);
    }, 90000);

    it('stability-mask-dims-resize-to-image: قناع 40×30 على صورة 80×60 يُحجَّم لا يُرفض', async () => {
      const respPng = await makePng(2332, 1748, [90, 90, 90]);
      const { fn, calls } = recordingFetch(async () => pngResponse(respPng));
      const adapter = createInpaintingAdapterForKind('stability-edit', CFG_STABILITY, { fetchImpl: fn });
      const smallMask = await quadMaskPng(40, 30, { tl: 255, tr: 0, bl: 255, br: 0 });
      const result = await adapter.inpaint(await makeReq({ w: 80, h: 60, prompt: 'نظّف', maskPng: smallMask }), CTX);
      expect(result.width).toBe(80);
      expect(result.height).toBe(60);
      expect(calls.length).toBe(1);
      const maskBlob = (calls[0]!.init!.body as FormData).get('mask') as Blob;
      const rgba = await pngToRgba(new Uint8Array(await maskBlob.arrayBuffer()));
      expect(rgba.width).toBe(80); // القناع المرسَل بأبعاد الصورة بعد التحجيم
      expect(rgba.height).toBe(60);
    }, 90000);

    it('stability-429: AI_RATE_LIMITED قابل للإعادة', async () => {
      const { fn } = recordingFetch(async () => new Response('rate', { status: 429 }));
      const adapter = createInpaintingAdapterForKind('stability-edit', CFG_STABILITY, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 80, h: 60, prompt: 'نظّف' }), CTX)).rejects.toMatchObject({
        code: 'AI_RATE_LIMITED',
        retryable: true,
      });
    });

    it('stability-402-credits: نفاد الائتمانات ⇒ AI_QUOTA', async () => {
      const { fn } = recordingFetch(async () => new Response('insufficient credits', { status: 402 }));
      const adapter = createInpaintingAdapterForKind('stability-edit', CFG_STABILITY, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 80, h: 60, prompt: 'نظّف' }), CTX)).rejects.toMatchObject({
        code: 'AI_QUOTA',
        retryable: false,
      });
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  // العائلة 3: Replicate LaMa (JSON + تنزيل محتوى — لا برومبت إطلاقاً)
  // لاحظ: maxPromptChars=0 ⇒ أي برومبت غير فارغ يُرفض PROMPT_TOO_LONG —
  // الطلبات الناجحة هنا ترسل prompt:'' حصراً (H07 UV-1).
  // ─────────────────────────────────────────────────────────────────────
  describe('replicate-lama family', () => {
    it('lama-happy-two-step: توقع JSON ثم تنزيل من replicate.delivery — بلا مفتاح prompt في input', async () => {
      const respPng = await makePng(64, 48);
      const { fn, calls } = recordingFetch(async (call) =>
        call.url === REPLICATE_URL
          ? jsonResponse({ output: ['https://replicate.delivery/xyz/img.png'] })
          : pngResponse(respPng),
      );
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX);

      expect(calls.length).toBe(2); // توقع + تنزيل — نداءان حصراً
      expect(calls[0]!.url).toBe(REPLICATE_URL);
      expect(calls[0]!.init?.method).toBe('POST');
      const headers = calls[0]!.init!.headers as Record<string, string>;
      expect(headers['Authorization']).toBe('Bearer r8_test');
      expect(headers['Content-Type']).toBe('application/json');
      expect(headers['Prefer']).toBe('wait');
      expect(calls[1]!.url).toBe('https://replicate.delivery/xyz/img.png');

      const parsed = JSON.parse(String(calls[0]!.init!.body)) as { version: string; input: Record<string, string> };
      expect(parsed.version).toBe(LAMA_PIN); // بصمة الإصدار المثبتة (حسم 09-3)
      expect(parsed.input['image']!.startsWith('data:image/png;base64,')).toBe(true);
      expect(parsed.input['mask']!.startsWith('data:image/png;base64,')).toBe(true);
      expect('prompt' in parsed.input).toBe(false); // promptRequired=false — لا حقول تخمينية

      expect(result.width).toBe(64); // LaMa exact-input: لا كبس ولا إعادة قياس
      expect(result.height).toBe(48);
      expect(result.providerId).toBe('test-lama');
      expect(result.model).toBe('replicate-allenhooo-lama'); // slug النموذج من معرف المزود المجمد
      expect(result.modelVersion).toBe(LAMA_PIN);
      expect(result.semanticsApplied).toBe('white-edits');
      expect(result.usage).toBeNull();
      expect(result.warnings).toEqual([]);
    });

    it('lama-mask-polarity-white-edits: يسار القناع 255 ⇒ RGB أبيض مباشرة (لا انقلاب)', async () => {
      const respPng = await makePng(64, 48);
      const { fn, calls } = recordingFetch(async (call) =>
        call.url === REPLICATE_URL
          ? jsonResponse({ output: ['https://replicate.delivery/masked/img.png'] })
          : pngResponse(respPng),
      );
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      await adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX);

      const parsed = JSON.parse(String(calls[0]!.init!.body)) as { input: { mask: string } };
      const maskBytes = new Uint8Array(Buffer.from(parsed.input.mask.slice('data:image/png;base64,'.length), 'base64'));
      const rgba = await pngToRgba(maskBytes);
      let badLeft = 0;
      let badRight = 0;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 64; x++) {
          const i = (y * 64 + x) * 4;
          const lum = rgba.rgba[i]!;
          const okChannel = rgba.rgba[i]! === rgba.rgba[i + 1]! && rgba.rgba[i + 1]! === rgba.rgba[i + 2]! && rgba.rgba[i + 3]! === 255;
          if (x < 32) {
            if (lum !== 255 || !okChannel) badLeft++; // white-edits: المعتم داخلياً ⇒ أبيض
          } else if (lum !== 0 || !okChannel) {
            badRight++;
          }
        }
      }
      expect(badLeft, 'النصف الأيسر (داخل القناع) يجب أن يكون أبيض نقيّاً').toBe(0);
      expect(badRight, 'النصف الأيمن (خارج القناع) يجب أن يكون أسود نقيّاً').toBe(0);
    });

    it('lama-output-single-string: مصفوفة أم سلسلة — كلاهما مقبول', async () => {
      const respPng = await makePng(64, 48);
      const { fn } = recordingFetch(async (call) =>
        call.url === REPLICATE_URL ? jsonResponse({ output: 'https://replicate.delivery/single/img.png' }) : pngResponse(respPng),
      );
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX);
      expect(result.width).toBe(64);
      expect(result.height).toBe(48);
    });

    it('lama-empty-output: مصفوفة فارغة ⇒ AI_BAD_RESPONSE — empty output', async () => {
      const { fn } = recordingFetch(async () => jsonResponse({ output: [] }));
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX)).rejects.toMatchObject({
        code: 'AI_BAD_RESPONSE',
        message: expect.stringMatching(/empty output/),
      });
    });

    it('lama-error-body-E9243: جسم 200 يحمل E9243 ⇒ AI_PROVIDER_ERROR غير قابل للإعادة (09-7)', async () => {
      const { fn } = recordingFetch(async () => jsonResponse({ error: 'E9243 prediction failed' }));
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        retryable: false,
      });
    });

    it('lama-error-body-E1001: E1001 ⇒ قابل للإعادة', async () => {
      const { fn } = recordingFetch(async () => jsonResponse({ error: 'E1001 upstream overloaded' }));
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        retryable: true,
      });
    });

    it('lama-ssrf-not-https: خرج http:// ⇒ OUTPUT_URL_NOT_HTTPS ونداء واحد حصراً (حسم 09-11)', async () => {
      const { fn } = recordingFetch(async (call) =>
        call.url === REPLICATE_URL ? jsonResponse({ output: ['http://127.0.0.1/x.png'] }) : pngResponse(await makePng(64, 48)),
      );
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX)).rejects.toMatchObject({
        code: 'AI_BAD_RESPONSE',
        message: expect.stringMatching(/OUTPUT_URL_NOT_HTTPS/),
      });
      expect((fn as unknown as Mock).mock.calls.length).toBe(1); // لم يُنزَّل شيء — التوقع وحده
    });

    it('lama-ssrf-host-not-allowed: خرج evil.com ⇒ OUTPUT_URL_NOT_ALLOWED ونداء واحد', async () => {
      const { fn } = recordingFetch(async (call) =>
        call.url === REPLICATE_URL ? jsonResponse({ output: ['https://evil.com/x.png'] }) : pngResponse(await makePng(64, 48)),
      );
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX)).rejects.toMatchObject({
        code: 'AI_BAD_RESPONSE',
        message: expect.stringMatching(/OUTPUT_URL_NOT_ALLOWED/),
      });
      expect((fn as unknown as Mock).mock.calls.length).toBe(1);
    });

    it('lama-ssrf-post-redirect: res.url خارج القائمة بعد التحويل ⇒ رفض ما بعد التحويل', async () => {
      const png = await makePng(64, 48);
      const ab = new ArrayBuffer(png.byteLength);
      new Uint8Array(ab).set(png);
      let n = 0;
      const fn = vi.fn(async (_input: Parameters<typeof fetch>[0], _init?: RequestInit): Promise<Response> => {
        n++;
        if (n === 1) return jsonResponse({ output: ['https://replicate.delivery/hijack/img.png'] });
        // Response.url للقراءة فقط — نحاكي تحويلاً لمضيف خارجي عبر كائن مزيّف
        return { ok: true, url: 'https://evil.com/redirected.png', headers: new Headers(), arrayBuffer: async () => ab } as unknown as Response;
      });
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA, { fetchImpl: fn as unknown as typeof fetch });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX)).rejects.toMatchObject({
        code: 'AI_BAD_RESPONSE',
        message: expect.stringMatching(/OUTPUT_URL_NOT_ALLOWED:evil.com \(post-redirect\)/),
      });
      expect(fn).toHaveBeenCalledTimes(2); // التوقع + محاولة التنزيل — ثم الفحص ما بعد التحويل
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  // العائلة 4: Replicate FLUX Fill (برومبت مطلوب + تصغير موحد ≤1440)
  // ─────────────────────────────────────────────────────────────────────
  describe('replicate-flux-fill family', () => {
    it('flux-prompt-and-downscale: 1500×1500 ⇒ طلب 1440×1440 مع برومبت وردّ يُعاد إلى 1500×1500', async () => {
      const respPng = await makePng(1440, 1440, [150, 140, 130]);
      const { fn, calls } = recordingFetch(async (call) =>
        call.url === REPLICATE_URL ? jsonResponse({ output: ['https://replicate.delivery/flux/img.png'] }) : pngResponse(respPng),
      );
      const adapter = createInpaintingAdapterForKind('replicate-flux-fill', CFG_FLUX, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 1500, h: 1500, prompt: 'املأ المنطقة بخلفية متجانسة' }), CTX);

      const parsed = JSON.parse(String(calls[0]!.init!.body)) as { version: string; input: Record<string, string> };
      expect(parsed.version).toBe(FLUX_PIN);
      expect(parsed.input['prompt']).toBe('املأ المنطقة بخلفية متجانسة'); // promptRequired=true
      expect(parsed.input['image']!.startsWith('data:image/png;base64,')).toBe(true);

      expect(result.width).toBe(1500); // إعادة القياس إلى الأصل بعد ردّ 1440×1440
      expect(result.height).toBe(1500);
      expect(result.modelVersion).toBe(FLUX_PIN);
      expect(result.semanticsApplied).toBe('white-edits');
      const meta = await sharp(Buffer.from(result.image)).metadata();
      expect(meta.width).toBe(1500);
      expect(meta.height).toBe(1500);
    }, 90000);
  });

  // ─────────────────────────────────────────────────────────────────────
  // العائلة 5: Clipdrop Cleanup (multipart + رصيد متبقٍ + قناع ثنائي نقي)
  // لاحظ: maxPromptChars=0 ⇒ الطلبات الناجحة ترسل prompt:'' حصراً (H07 UV-1).
  // ─────────────────────────────────────────────────────────────────────
  describe('clipdrop-clean family', () => {
    it('clipdrop-happy: x-api-key + mode=quality + رصيد متبقٍ من الترويسة', async () => {
      const respPng = await makePng(64, 48);
      const { fn, calls } = recordingFetch(async () => pngResponse(respPng, { 'x-remaining-credits': '42' }));
      const adapter = createInpaintingAdapterForKind('clipdrop-clean', CFG_CLIPDROP, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX);

      expect(calls.length).toBe(1);
      expect(calls[0]!.url).toBe(CLIPDROP_URL);
      expect((calls[0]!.init!.headers as Record<string, string>)['x-api-key']).toBe('cd_test');
      const fd = calls[0]!.init!.body as FormData;
      expect(fd.get('mode')).toBe('quality');
      expect(fd.get('image_file')).toBeInstanceOf(Blob);
      expect(fd.get('mask_file')).toBeInstanceOf(Blob);

      expect(result.width).toBe(64); // exact-input: لا تحجيم ذهاباً ولا إياباً
      expect(result.height).toBe(48);
      expect(result.usage).toMatchObject({ remaining_credits: 42 });
      expect(result.semanticsApplied).toBe('white-edits');
      expect(result.model).toBeNull();
      expect(result.modelVersion).toBeNull();
    });

    it('clipdrop-zero-credits: رصيد 0 يبقى 0 — لا يُبتلع بقيمة falsy', async () => {
      const respPng = await makePng(64, 48);
      const { fn } = recordingFetch(async () => pngResponse(respPng, { 'x-remaining-credits': '0' }));
      const adapter = createInpaintingAdapterForKind('clipdrop-clean', CFG_CLIPDROP, { fetchImpl: fn });
      const result = await adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), CTX);
      expect(result.usage).toMatchObject({ remaining_credits: 0 }); // 0 محفوظ لا null
    });

    it('clipdrop-mask-binary-threshold: ريش 0/64/200/255 ⇒ ثنائي نقي 0/255 حصراً (حسم 09-4)', async () => {
      const respPng = await makePng(64, 48);
      const { fn, calls } = recordingFetch(async () => pngResponse(respPng));
      const adapter = createInpaintingAdapterForKind('clipdrop-clean', CFG_CLIPDROP, { fetchImpl: fn });
      const quad = { tl: 0, tr: 64, bl: 200, br: 255 }; // 64<128⇒0 و 200≥128⇒255
      const req = await makeReq({ w: 64, h: 48, prompt: '', maskPng: await quadMaskPng(64, 48, quad) });
      await adapter.inpaint(req, CTX);

      const maskBlob = (calls[0]!.init!.body as FormData).get('mask_file') as Blob;
      const rgba = await pngToRgba(new Uint8Array(await maskBlob.arrayBuffer()));
      let bad = 0;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 64; x++) {
          const expected = y < 24 ? (x < 32 ? 0 : 0) : 255; // TL/TR ⇒ 0 و BL/BR ⇒ 255
          const i = (y * 64 + x) * 4;
          const lum = rgba.rgba[i]!;
          if (lum !== expected || rgba.rgba[i + 1]! !== expected || rgba.rgba[i + 2]! !== expected || rgba.rgba[i + 3]! !== 255) bad++;
        }
      }
      expect(bad, 'القناع المرسَل ثنائي نقي 0/255 بلا أي رمادي').toBe(0);
    });

    it('clipdrop-webp-unsupported: صورة webp لمزود صيغه png/jpg فقط ⇒ IMAGE_FORMAT_UNSUPPORTED', async () => {
      const webp = new Uint8Array(await sharp(Buffer.from(await makePng(64, 48))).webp().toBuffer());
      const adapter = createInpaintingAdapterForKind('clipdrop-clean', CFG_CLIPDROP);
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '', imageBytes: webp }), CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        message: expect.stringMatching(/IMAGE_FORMAT_UNSUPPORTED:webp/),
      });
      expect((globalThis.fetch as unknown as Mock).mock.calls.length).toBe(0);
    });

    it('clipdrop-16mp-gate: مصدر 4100×4100 (16.8MP) ⇒ رفض فضاء المزوّد العربي بصفر نداءات', async () => {
      const adapter = createInpaintingAdapterForKind('clipdrop-clean', CFG_CLIPDROP);
      const req = await makeReq({
        w: 4100,
        h: 4100,
        prompt: '',
        imageBytes: await makePng(4100, 4100, [100, 100, 100]),
        maskPng: await quadMaskPng(4100, 4100, { tl: 255, tr: 0, bl: 255, br: 0 }),
      });
      await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        message: expect.stringMatching(/فضاء المزوّد \[clipdrop-clean\].*16MP/),
      });
      expect((globalThis.fetch as unknown as Mock).mock.calls.length).toBe(0); // الرفض قبل أي شبكة
    }, 90000);
  });

  // ─────────────────────────────────────────────────────────────────────
  // رفض التقطيع (KŌMA) — FR-T5-012: الخطة المقطّعة تُرفض هذا الطور
  // ─────────────────────────────────────────────────────────────────────
  describe('tiled refusal (KŌMA — FR-T5-012)', () => {
    it('tiled-plan-rejected-loudly: 2000×2600 يتجاوز أكبر ضلع 1800 ⇒ رفض عربي بصوت عالٍ وبلا شبكة', async () => {
      const adapter = createInpaintingAdapterForKind('replicate-lama', CFG_LAMA);
      const req = await makeReq({
        w: 2000,
        h: 2600,
        prompt: '',
        imageBytes: await makePng(2000, 2600, [80, 80, 80]),
        maskPng: await quadMaskPng(2000, 2600, { tl: 255, tr: 0, bl: 255, br: 0 }),
      });
      await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        message: expect.stringMatching(/FR-T5-012/),
      });
      expect((globalThis.fetch as unknown as Mock).mock.calls.length).toBe(0);
    }, 90000);
  });

  // ─────────────────────────────────────────────────────────────────────
  // المهايئ الوهمي — صدى بتّي موسوم (قاعدة المشروع §20/صف 33)
  // ─────────────────────────────────────────────────────────────────────
  describe('mock cleaning adapter', () => {
    it('mock-echo-labeled: بايتات الإدخال كما دخلت + تحذير «نتيجة وهمية» ملزم وبلا شبكة', async () => {
      const png = await makePng(64, 48);
      const adapter = createMockCleaningAdapter({ id: 'mock-x' });
      const result = await adapter.inpaint(await makeReq({ imageBytes: png, prompt: '' }), CTX);

      expect(Buffer.from(result.image).equals(Buffer.from(png))).toBe(true); // صدى بتّي
      expect(result.width).toBe(64);
      expect(result.height).toBe(48);
      expect(result.providerId).toBe('mock-x');
      expect(result.model).toBeNull();
      expect(result.modelVersion).toBeNull();
      expect(result.semanticsApplied).toBe('alpha255-repaint'); // identity — دلالة ZENITH نفسها
      expect(result.usage).toBeNull();
      expect(result.warnings.length).toBe(1);
      expect(result.warnings[0]).toMatch(/وهمي/); // الوسم الملزم لا يُنزع
      expect((globalThis.fetch as unknown as Mock).mock.calls.length).toBe(0); // لا شبكة إطلاقاً
    });

    it('mock-translate-refused: نوع ترميم فقط — حسم 09-14', async () => {
      const adapter = createMockCleaningAdapter({ id: 'mock-x' });
      await expect((adapter as unknown as { translate(): Promise<never> }).translate()).rejects.toMatchObject({
        code: 'AI_CAPABILITY_MISSING',
      });
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  // الإلغاء على مستوى المهايئ — إشارة ملغاة مسبقاً لا يجوز تجاوزها
  // ─────────────────────────────────────────────────────────────────────
  describe('adapter-level abort', () => {
    it('adapter-pre-aborted-signal: fetch يرفض AbortError ⇒ AI_CANCELLED غير قابل للإعادة', async () => {
      const ctrl = new AbortController();
      ctrl.abort();
      const fake = vi.fn((_input: Parameters<typeof fetch>[0], init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const sig = init?.signal;
          if (sig?.aborted) {
            reject(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' }));
            return;
          }
          sig?.addEventListener('abort', () => reject(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' })));
        }),
      );
      const adapter = createInpaintingAdapterForKind('clipdrop-clean', CFG_CLIPDROP, { fetchImpl: fake as unknown as typeof fetch });
      await expect(adapter.inpaint(await makeReq({ w: 64, h: 48, prompt: '' }), { signal: ctrl.signal, log: () => {} })).rejects.toMatchObject({
        code: 'AI_CANCELLED',
        retryable: false,
      });
      expect(fake).toHaveBeenCalledTimes(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────
  // الخناق العالمي — حزام الأمان طوال البطارية
  // ─────────────────────────────────────────────────────────────────────
  it('zero-network-strangler-armed: أي fetch منسي يرمي ZERO-NETWORK بصوت عالٍ', () => {
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
  });
});
