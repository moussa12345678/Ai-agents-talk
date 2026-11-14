// ═══════════════════════════════════════════════════════════════════════════
// H10 — البطارية الخصومية على طبقة الترميم السحابي كاملة
// STAGE 05 · PHASE 09 · FR-T5-004 (الوكيل 10-10 — المهاججم)
//
// الهدف: كسر قوانين الطور عبر الهجمات الموجهة A1..A10 (كل هجمة = اختبار+):
//   A1 فخاخ قطبية القناع (قاتل S5-004): ترميز RGB خاطئ/لوحة ألوان PNG/تدرّج
//      رمادي بقناتين و4 قنوات/قناع 1×1/قناع صفري 4096×4096/حدّ العتبة 127|128 حرفياً.
//   A2 فخاخ الأبعاد: مرساة NaN/0/سالب/متبادلة على مستوى المهايئ والمحوّل —
//      لا صمت أبداً (رفض مصنَّف أو IMAGE_MASK_DIMS_MISMATCH).
//   A3 الميزانية والإنفاق المزدوج (قيم منتهية يجمعها إلى Infinity) +
//      single-flight: 5 نداءات متزامنة بمفتاح واحد = تنفيذ شبكي واحد.
//   A4 سلسلة SSRF لقائمة سماح تنزيل خرج Replicate (10 أشكال هجومية).
//   A5 قنابل الاستجابة: b64 عملاقة 90M حرف/ترويسة content-length عملاقة قبل
//      قراءة الجسم/خرج ليس صورة/رأس PNG يدّعي 100000×100000 (حد limitInputPixels).
//   A6 شمولية مسارات الخطأ: ضباب 300 تكرار × 5 عائلات × 9 سلوكيات fetch —
//      كل رميٍ AiError بأحد الأكواد الاثني عشر حصراً ولا Error عارية تهرب
//      (نمط G10-GOLD1 من P08) + نداء fetch واحد لكل inpaint.
//   A7 ثوابت الدفتر والاستخدام تحت الضباب: 30 تكراراً عبر المنسّق الكامل —
//      صفوف pending→settled بأزواج بنفس ledgerId وصفوف blocked لحصري
//      رفض الموافقة/الميزانية.
//   A8 عضات العطلة الذهبية: إعادة بناء Q-01/R-01/L-01 عبر المحوّل الحي ثم
//      طفرة بكسل واحد تغيّر البصمة (إثبات أن الذهبي غير فارغ).
//   A9 حرّاس صدق الميتاداتا: السجلات السبعة كلها غير متاحة + استنساخ موثق
//      كامل المحاور يثبت أن بوابة isProviderAvailable تعمل (ولا يُشحن أبداً)
//      + أحكام V1–V8 مجمدة الشكل (لا مسبار واحد مسجل).
//   A10 نقاء المحوّل زمن التشغيل: convertMaskToProvider يعمل والشبكة مخنوقة.
//
// RNG — mulberry32 بثوابت المستودع المجمدة [1814248701, 2654435761, 1, 0]
// (مرآة scripts/gen-inpaint-golden.mjs حرفياً) — لا Math.random في هذا الملف
// إطلاقاً؛ فريدية مفاتيح single-flight عبر عدّاد حتمي (لا عشوائية أصلاً):
//   SEED_A = 0x00C0FFEE ⊕ 0x9E3779B9  (تيار ضباب A6 — خلط النسبة الذهبية، نمط P08)
//   SEED_B = 20261210 ⊕ 0x5EED0CCE  (تيار ضباب A7)
//
// وسم إلزامي (قاعدة المشروع §20/صف 33): كل استجابة مزود هنا مركّبة عبر fetch
// محقون (opts.fetchImpl) أو مخنوق عالمياً — لا نداء شبكياً حقيقياً واحداً ولا
// تُستشهد أي نتيجة كنجاح مزود حقيقي أبداً. الخناق مسلّح في beforeEach على
// مستوى الملف كله (قبل كل اختبار) والاختبار الختامي يثبت أنه مسلّح.
// ═══════════════════════════════════════════════════════════════════════════
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ProviderCallContext } from '@shared/contracts/ai';
import type { CleaningInpaintRequest, CleaningInpaintResult, ProviderMetadata } from '@shared/contracts/cleaning';
import { isProviderAvailable } from '@shared/contracts/cleaning';
import {
  INPAINT_MASK_SPECS,
  INPAINT_METADATA_PROVIDER_IDS,
  INPAINT_PROVIDER_METADATA,
  INPAINT_VALIDATION_VERDICTS,
} from '@main/services/ai/providers/providerCapabilities';
import { convertMaskToProvider } from '@main/services/ai/providers/inpaintMaskConverter';
import {
  createInpaintingAdapterForKind,
  type InpaintAdapterRuntimeCfg,
} from '@main/services/ai/providers/inpaintingAdapters';
import { AiError } from '@main/services/ai/errors';
import { pngToRgba } from '@main/services/editor/maskOps';
import { runCleaningInpaint, InMemoryCleaningCallLedger } from '@main/services/ai/cleaningInpaint';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { InMemoryUsageStore } from '@main/services/ai/gateway';
import { MemoryVault } from '@main/services/ai/secureStore';
import { makeContext } from '../helpers/context';

// ── الخناق العالمي: مسلّح قبل كل اختبار في هذا الملف — أي مسار ينسى fetchImpl
//    يُفشل بصوت عالٍ بدل شبكة حقيقية (نمط بطاريتي H09/G10) ──
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => {
    throw new Error('ZERO-NETWORK');
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// ── RNG الموثّق (مرآة المولّد الذهبي — بثوابت mulberry32 الأربعة المجمدة) ──
const LCG = Object.freeze([1814248701, 2654435761, 1, 0]) as readonly [number, number, number, number];
const SEED_A = (0x00c0ffee ^ 0x9e3779b9) >>> 0;
const SEED_B = (20261210 ^ 0x5eed0cce) >>> 0;

function mulberry32(seed: number): () => number {
  let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
  return function next(): number {
    a = (a + LCG[0]) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randInt(rand: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rand() * (hi - lo + 1));
}
function pick<T>(rand: () => number, arr: readonly T[]): T {
  return arr[randInt(rand, 0, arr.length - 1)]!;
}

/** الأكواد الاثنا عشر المجمدة لـ ai.ts — قاعدة «AiError فقط» (قانون 4 للمهايئات). */
const AI_ERROR_CODES = new Set<string>([
  'AI_TIMEOUT', 'AI_RATE_LIMITED', 'AI_QUOTA', 'AI_AUTH', 'AI_BAD_RESPONSE', 'AI_NETWORK',
  'AI_CAPABILITY_MISSING', 'AI_BUDGET_EXCEEDED', 'AI_CANCELLED', 'AI_PROVIDER_ERROR',
  'AI_VAULT_ERROR', 'MODE_A_NO_AI',
]);

// ── بانيات تركيبية حتمية (نسخة دنيا من بطارية H09 — مستقلة لكل ملف) ──

/** صورة PNG حتمية: ضجيج LCG خفيف أو لون مصمت (المصمت للأبعاد الضخمة). */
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

const quad = (x: number, w: number): number => (x < (w >> 1) ? 255 : 0);

/** قناع ZENITH (alpha255-repaint): R=G=B=255 و A=بايت القناع — دالة ألفا حرة. */
async function zenithMaskPng(w: number, h: number, alphaFn: (x: number, y: number) => number): Promise<Uint8Array> {
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      rgba[i] = 255;
      rgba[i + 1] = 255;
      rgba[i + 2] = 255;
      rgba[i + 3] = alphaFn(x, y);
    }
  }
  return new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

/** sha256 فوق بايتات RGBA الخام المفكوكة (قانون البصمات P08 — لا حاوية PNG). */
async function rgbaSha256(png: Uint8Array): Promise<string> {
  const decoded = await pngToRgba(png);
  return createHash('sha256').update(decoded.rgba).digest('hex');
}

const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');

// ── مساعدات fetch المركّبة (مرآة H09) ──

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

// ── تهيئات الأنواع الخمسة (معرفات صف سجل مميزة للبصمة الخصومية) ──
const REPLICATE_URL = 'https://api.replicate.com/v1/predictions';
const CFG: Record<string, InpaintAdapterRuntimeCfg> = {
  'openai-images': { id: 'adv-openai', baseUrl: null, model: null, apiKey: 'sk-adv' },
  'stability-edit': { id: 'adv-stab', baseUrl: null, model: null, apiKey: 'sk-adv' },
  'replicate-lama': { id: 'adv-lama', baseUrl: null, model: null, apiKey: 'r8_adv' },
  'replicate-flux-fill': { id: 'adv-flux', baseUrl: null, model: null, apiKey: 'r8_adv' },
  'clipdrop-clean': { id: 'adv-clip', baseUrl: null, model: null, apiKey: 'cd_adv' },
};
const KINDS = ['openai-images', 'stability-edit', 'replicate-lama', 'replicate-flux-fill', 'clipdrop-clean'] as const;
type InpaintOutcome = CleaningInpaintResult;

/** باني الطلب الصالح لكل عائلة (أبعاد قياسية + برومبت حسب promptRequired/maxPromptChars=0). */
async function makeFamilyReq(kind: string, singleFlightKey = 'sf-adv-adapter'): Promise<CleaningInpaintRequest> {
  const isStab = kind === 'stability-edit';
  const w = isStab ? 80 : 64;
  const h = isStab ? 60 : 48;
  // lama/clipdrop: maxPromptChars=0 — البرومبت الفارغ إلزامي (H07 UV-1)؛
  // البقية promptRequired=true.
  const prompt = kind === 'replicate-lama' || kind === 'clipdrop-clean' ? '' : 'clean the masked area';
  return {
    image: { data: await makePng(w, h), mimeType: 'image/png' },
    mask: {
      rasterPng: { data: await zenithMaskPng(w, h, (x) => quad(x, w)) },
      polygon: [],
      bbox: { x: 0, y: 0, w, h },
      sourceWidth: w,
      sourceHeight: h,
      imageHash: 'h-adv',
      maskVersion: 1,
    },
    prompt,
    intent: 'text-removal',
    regionType: 'dialogue',
    method: 'cloud-inpainting',
    targetWidth: w,
    targetHeight: h,
    budget: {
      estimatedCostUsd: 0.05,
      spentUsd: 0,
      perPageUsd: 1,
      ledgerId: 'L-adv',
      singleFlightKey,
      billableNoRetryOnTimeout: true,
    },
  };
}

// ── مواصفات المحوّل الحية (مفاتيح السجل المجمدة) ──
const SPEC_OPENAI = INPAINT_MASK_SPECS['openai-images-edits']!; // invert-alpha · threshold · reject
const SPEC_STABILITY = INPAINT_MASK_SPECS['stability-edit-inpaint']!; // luminance · passthrough · resize-to-image
const SPEC_LAMA = INPAINT_MASK_SPECS['replicate-allenhooo-lama']!; // luminance · threshold · reject

// ── العطلة الذهبية (قراءة فقط — إعادة البناء عبر المحوّل الحي في A8) ──
const GOLDEN = JSON.parse(readFileSync(join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'inpaint-golden.json'), 'utf8')) as {
  caseCount: number;
  cases: Array<{ caseId: string; spec: string; width: number; height: number; sha256: string }>;
};

/** جدول CRC32 (لبناء قنبلة رأس PNG بأبعاد مدّعاة عملاقة وبCRC صحيح). */
const CRC_TABLE: readonly number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** قنبلة أبعاد: PNG صغير حقيقي يُرقَّع رأس IHDR له ليدّعي w×h مع CRC صحيح. */
function pngDimsBomb(basePng: Uint8Array, w: number, h: number): Uint8Array {
  const bomb = Buffer.from(basePng);
  bomb.writeUInt32BE(w, 16); // عرض IHDR
  bomb.writeUInt32BE(h, 20); // ارتفاع IHDR
  bomb.writeUInt32BE(crc32(new Uint8Array(bomb.subarray(12, 29))), 29); // CRC فوق النوع+البيانات (17 بايتاً)
  return new Uint8Array(bomb);
}

/** انتظار شرط مع مهلة (للاقتراع على تنفيذ معلّق خلف بوابة). */
async function until(cond: () => boolean, ms = 8000): Promise<void> {
  for (let i = 0; i < ms / 10 && !cond(); i++) await new Promise((r) => setTimeout(r, 10));
}

// ═══════════════ A1: فخاخ قطبية القناع (قاتل S5-004) ═══════════════
describe('a1-mask-polarity-traps — فخاخ القطبية: الألفا هي العقد حصراً', () => {
  it('rgb-encoded-mask-yields-full-mask: النمط في RGB والألفا 255 في كل مكان ⇒ المحوّل يقرأ الألفا حصراً ⇒ قناع كامل — لا انهيار (عقد موثق)', async () => {
    // فخ «المسح الكامل» معكوساً: المدخل فاسد الترميز لكن العقد يقول الألفا هي الناقل —
    // الخرج قناع كامل 255 (كل البكسلات «محرَّرة») لا قراءة RGB إطلاقاً.
    const w = 8;
    const h = 8;
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const m = quad(x, w); // النمط يسكن RGB فقط
        rgba[i] = m;
        rgba[i + 1] = m;
        rgba[i + 2] = m;
        rgba[i + 3] = 255; // الألفا مصمتة 255 في كل مكان
      }
    }
    const trapPng = new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
    // openai (invert-alpha): ألفا الخرج = 255-255 = 0 في كل مكان = قناع كامل
    const outOpenai = await convertMaskToProvider(trapPng, SPEC_OPENAI, { width: w, height: h });
    const decO = await pngToRgba(outOpenai);
    let badO = 0;
    for (let i = 0; i < w * h; i++) {
      if (decO.rgba[i * 4 + 3]! !== 0) badO++; // المحرَّر لدى OpenAI = ألفا 0
    }
    expect(badO, 'invert-alpha على ألفا مصمتة ⇒ ألفا 0 في كل مكان (قناع كامل)').toBe(0);
    // lama (alpha-to-luminance): إضاءة الخرج = 255 في كل مكان = قناع أبيض كامل
    const outLama = await convertMaskToProvider(trapPng, SPEC_LAMA, { width: w, height: h });
    const decL = await pngToRgba(outLama);
    let badL = 0;
    for (let i = 0; i < w * h; i++) {
      const v = decL.rgba[i * 4]!;
      if (v !== 255 || decL.rgba[i * 4 + 1]! !== 255 || decL.rgba[i * 4 + 2]! !== 255 || decL.rgba[i * 4 + 3]! !== 255) badL++;
    }
    expect(badL, 'alpha-to-luminance على ألفا مصمتة ⇒ أبيض كامل (قناع كامل)').toBe(0);
  }, 30000);

  it('garbage-rgb-canonical-output: RGB خردة والألفا سليمة ⇒ الخرج قانوني تماماً بصرف النظر عن RGB (قناة واحدة حصراً)', async () => {
    const rand = mulberry32(SEED_A);
    const w = 16;
    const h = 12;
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        rgba[i] = randInt(rand, 0, 255); // خردة كاملة في RGB
        rgba[i + 1] = randInt(rand, 0, 255);
        rgba[i + 2] = randInt(rand, 0, 255);
        rgba[i + 3] = quad(x, w); // القناع الحقيقي في الألفا
      }
    }
    const garbagePng = new Uint8Array(await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
    // lama: الخرج R=G=B=بايت القناع والألفا 255 — لا أثر للخردة أبداً
    const outL = await convertMaskToProvider(garbagePng, SPEC_LAMA, { width: w, height: h });
    const decL = await pngToRgba(outL);
    let badL = 0;
    for (let i = 0; i < w * h; i++) {
      const expectV = quad(i % w, w);
      if (decL.rgba[i * 4]! !== expectV || decL.rgba[i * 4 + 1]! !== expectV || decL.rgba[i * 4 + 2]! !== expectV || decL.rgba[i * 4 + 3]! !== 255) badL++;
    }
    expect(badL).toBe(0);
    // openai: الخرج R=G=B=255 قانوني والألفا منعكسة عن بايت القناع
    const outO = await convertMaskToProvider(garbagePng, SPEC_OPENAI, { width: w, height: h });
    const decO = await pngToRgba(outO);
    let badO = 0;
    for (let i = 0; i < w * h; i++) {
      const expectA = 255 - quad(i % w, w);
      if (decO.rgba[i * 4]! !== 255 || decO.rgba[i * 4 + 1]! !== 255 || decO.rgba[i * 4 + 2]! !== 255 || decO.rgba[i * 4 + 3]! !== expectA) badO++;
    }
    expect(badO).toBe(0);
  }, 30000);

  it('palette-png-mask-decodes: قناع PNG بلوحة ألوان (PLTE+tRNS) ⇒ pngToRgba يفكه والقراءة الألفية تعمل — بصمة الخرج مطابقة للترميز RGBA', async () => {
    const w = 8;
    const h = 8;
    const rgbaPng = await zenithMaskPng(w, h, (x) => quad(x, w));
    const palPng = new Uint8Array(await sharp(Buffer.from(rgbaPng)).png({ palette: true }).toBuffer());
    const [shaRgba, shaPal] = await Promise.all([
      (async () => rgbaSha256(await convertMaskToProvider(rgbaPng, SPEC_LAMA, { width: w, height: h })))(),
      (async () => rgbaSha256(await convertMaskToProvider(palPng, SPEC_LAMA, { width: w, height: h })))(),
    ]);
    expect(shaPal, 'قناع اللوحة يمر عبر نفس رياضيات الألفا حرفياً').toBe(shaRgba);
    // لا رمي + الأبعاد سليمة (فك اللوحة يصل بأبعاد 8×8 لا صفر)
    const out = await convertMaskToProvider(palPng, SPEC_OPENAI, { width: w, height: h });
    const dec = await pngToRgba(out);
    expect(dec.width).toBe(w);
    expect(dec.height).toBe(h);
  }, 30000);

  it('palette-graded-passthrough: لوحة ألوان بتدرّج ألفا عبر passthrough (Stability) ⇒ نفس بصمة الترميز RGBA — القوة الرمادية تنجو', async () => {
    const w = 16;
    const h = 8;
    const graded = (x: number, y: number): number => (x * 17 + y * 3) % 256;
    const rgbaPng = await zenithMaskPng(w, h, graded);
    const palPng = new Uint8Array(await sharp(Buffer.from(rgbaPng)).png({ palette: true }).toBuffer());
    const [shaRgba, shaPal] = await Promise.all([
      (async () => rgbaSha256(await convertMaskToProvider(rgbaPng, SPEC_STABILITY, { width: w, height: h })))(),
      (async () => rgbaSha256(await convertMaskToProvider(palPng, SPEC_STABILITY, { width: w, height: h })))(),
    ]);
    expect(shaPal, 'tRNS المتدرجة تُفك بدقة بكسلية عبر passthrough').toBe(shaRgba);
  }, 30000);

  it('grayscale-2channel-mask: PNG رمادي+ألفا (قناستان b-w) ⇒ نفس بصمة الترميز الملوّن — الألفا تُقرأ حصراً', async () => {
    const w = 8;
    const h = 8;
    const rgbaPng = await zenithMaskPng(w, h, (x) => quad(x, w));
    const grayPng = new Uint8Array(await sharp(Buffer.from(rgbaPng)).toColourspace('b-w').png().toBuffer());
    const meta = await sharp(Buffer.from(grayPng)).metadata();
    expect(meta.channels, 'ترميز b-w حقيقي بقناتين').toBe(2);
    const [shaColor, shaGray] = await Promise.all([
      (async () => rgbaSha256(await convertMaskToProvider(rgbaPng, SPEC_LAMA, { width: w, height: h })))(),
      (async () => rgbaSha256(await convertMaskToProvider(grayPng, SPEC_LAMA, { width: w, height: h })))(),
    ]);
    expect(shaGray).toBe(shaColor);
  }, 30000);

  it('grayscale-4channel-mask: PNG رمادي بأربع قنوات srgb (‏.grayscale()) ⇒ نفس البصمة — الرمادي في RGB لا يُقرأ أبداً', async () => {
    const w = 8;
    const h = 8;
    const rgbaPng = await zenithMaskPng(w, h, (_x, y) => (y < 4 ? 255 : 0));
    const gray4 = new Uint8Array(await sharp(Buffer.from(rgbaPng)).grayscale().png().toBuffer());
    const [shaColor, shaGray] = await Promise.all([
      (async () => rgbaSha256(await convertMaskToProvider(rgbaPng, SPEC_OPENAI, { width: w, height: h })))(),
      (async () => rgbaSha256(await convertMaskToProvider(gray4, SPEC_OPENAI, { width: w, height: h })))(),
    ]);
    expect(shaGray).toBe(shaColor);
  }, 30000);

  it('one-by-one-mask: قناع 1×1 — 255 ⇒ محرَّر و0 ⇒ محفوظ عبر كلا التحويلين', async () => {
    for (const a of [255, 0]) {
      const png = await zenithMaskPng(1, 1, () => a);
      const outL = await convertMaskToProvider(png, SPEC_LAMA, { width: 1, height: 1 });
      const decL = await pngToRgba(outL);
      expect(decL.width).toBe(1);
      expect(decL.height).toBe(1);
      expect(decL.rgba[0]!).toBe(a); // luminance = بايت القناع
      const outO = await convertMaskToProvider(png, SPEC_OPENAI, { width: 1, height: 1 });
      const decO = await pngToRgba(outO);
      expect(decO.rgba[3]!).toBe(255 - a); // invert-alpha
    }
  }, 30000);

  it('huge-zero-mask-performance: قناع صفري 4096×4096 عبر المحوّل الكامل ⇒ أسود كامل في أقل من 5 ثوانٍ (لا تعليق ولا OOM)', async () => {
    const t0 = Date.now();
    const zero = await zenithMaskPng(4096, 4096, () => 0);
    const out = await convertMaskToProvider(zero, SPEC_LAMA, { width: 4096, height: 4096 });
    const dec = await pngToRgba(out);
    const dt = Date.now() - t0;
    expect(dec.width).toBe(4096);
    expect(dec.height).toBe(4096);
    let bad = 0;
    for (let i = 0; i < 4096 * 4096; i++) {
      if (dec.rgba[i * 4]! !== 0 || dec.rgba[i * 4 + 3]! !== 255) bad++;
    }
    expect(bad, 'قناع صفري ⇒ إضاءة 0 وألفا 255 في كل البكسلات').toBe(0);
    expect(dt, `التحويل الكامل استغرق ${dt}ms — يجب أن يظل دون 5000ms`).toBeLessThan(5000);
  }, 90000);

  it('threshold-boundary-127: ألفا 127 في كل مكان (دون العتبة بشوكة) ⇒ صفر بكسل 255 بعد threshold-resmooth', async () => {
    const png = await zenithMaskPng(32, 32, () => 127);
    const out = await convertMaskToProvider(png, SPEC_LAMA, { width: 32, height: 32 });
    const dec = await pngToRgba(out);
    let bad = 0;
    for (let i = 0; i < 32 * 32; i++) if (dec.rgba[i * 4]! !== 0) bad++;
    expect(bad).toBe(0);
  }, 30000);

  it('threshold-boundary-128: ألفا 128 في كل مكان (العتبة الشاملة ≥128) ⇒ 255 في كل مكان', async () => {
    const png = await zenithMaskPng(32, 32, () => 128);
    const out = await convertMaskToProvider(png, SPEC_LAMA, { width: 32, height: 32 });
    const dec = await pngToRgba(out);
    let bad = 0;
    for (let i = 0; i < 32 * 32; i++) if (dec.rgba[i * 4]! !== 255) bad++;
    expect(bad).toBe(0);
  }, 30000);

  it('threshold-mixed-boundary-at-scale: رقعة شطرنجية 64×64 من 127/128 ⇒ ثنائي نقي مطابق للحدّ بكسلاً-بكسل', async () => {
    const w = 64;
    const h = 64;
    const png = await zenithMaskPng(w, h, (x, y) => ((x + y) % 2 === 0 ? 128 : 127));
    const out = await convertMaskToProvider(png, SPEC_LAMA, { width: w, height: h });
    const dec = await pngToRgba(out);
    let bad = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const expectV = (x + y) % 2 === 0 ? 255 : 0;
        const i = (y * w + x) * 4;
        if (dec.rgba[i]! !== expectV || dec.rgba[i + 1]! !== expectV || dec.rgba[i + 2]! !== expectV || dec.rgba[i + 3]! !== 255) bad++;
      }
    }
    expect(bad, 'الحد ≥128 شامل حرفياً على 4096 بكسلاً حدياً').toBe(0);
  }, 30000);
});

// ═══════════════ A2: فخاخ الأبعاد ═══════════════
describe('a2-dims-traps — فخاخ الأبعاد: رفض مصنَّف صاخب لا صمت ولا حلقة لا نهائية', () => {
  it('adapter-anchor-nan: مرساة القناع NaN ⇒ IMAGE_MASK_DIMS_MISMATCH صاخب (لا صمت NaN)', async () => {
    const adapter = createInpaintingAdapterForKind('openai-images', CFG['openai-images']!);
    const req = await makeFamilyReq('openai-images');
    req.mask.sourceWidth = Number.NaN; // هجوم: مرساة فاسدة مقابل صورة حقيقية 64×48
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      message: expect.stringMatching(/IMAGE_MASK_DIMS_MISMATCH:sharp=64x48≠mask=NaNx48/),
    });
  }, 30000);

  it('adapter-anchor-zero-and-negative: مرساة 0 وسالب −5 على كلتا المحورين ⇒ نفس الرفض الصاخب (لا صمت)', async () => {
    const adapter = createInpaintingAdapterForKind('openai-images', CFG['openai-images']!);
    const base = await makeFamilyReq('openai-images');
    for (const [w, h] of [
      [0, 48],
      [64, 0],
      [-5, 48],
      [64, -5],
    ] as const) {
      const req: CleaningInpaintRequest = { ...base, mask: { ...base.mask, sourceWidth: w, sourceHeight: h } };
      await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
        code: 'AI_PROVIDER_ERROR',
        message: expect.stringMatching(/IMAGE_MASK_DIMS_MISMATCH/),
      });
    }
  }, 30000);

  it('adapter-anchor-transposed: مرساة 48×64 مقابل صورة 64×48 ⇒ رفض لا تبديل صامت', async () => {
    const adapter = createInpaintingAdapterForKind('openai-images', CFG['openai-images']!);
    const req = await makeFamilyReq('openai-images'); // الصورة 64×48
    req.mask.sourceWidth = 48;
    req.mask.sourceHeight = 64;
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      message: expect.stringMatching(/IMAGE_MASK_DIMS_MISMATCH:sharp=64x48≠mask=48x64/),
    });
  }, 30000);

  it('adapter-mask-raster-transposed: قناع فعلي 48×64 على صورة 64×48 وspec=reject ⇒ MASK_DIMS_MISMATCH', async () => {
    const adapter = createInpaintingAdapterForKind('openai-images', CFG['openai-images']!);
    const req = await makeFamilyReq('openai-images');
    req.mask.rasterPng = { data: await zenithMaskPng(48, 64, (x) => quad(x, 48)) }; // القناع بالفعل 48×64
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_PROVIDER_ERROR',
      message: expect.stringMatching(/MASK_DIMS_MISMATCH:mask=48x64,image=64x48/),
    });
  }, 30000);

  it('converter-imagedims-zero-nan-negative: imageDims بـ 0/NaN/−5 وspec=reject ⇒ MASK_DIMS_MISMATCH مصنَّف (لا حلقة ولا صمت)', async () => {
    const png = await zenithMaskPng(8, 8, (x) => quad(x, 8));
    for (const dims of [
      { width: 0, height: 8 },
      { width: 8, height: 0 },
      { width: Number.NaN, height: 8 },
      { width: 8, height: Number.NaN },
      { width: -5, height: 8 },
      { width: 8, height: -5 },
    ]) {
      await expect(convertMaskToProvider(png, SPEC_OPENAI, dims)).rejects.toThrow(/^MASK_DIMS_MISMATCH:8x8≠/);
    }
  }, 30000);

  it('converter-transposed-dims: قناع 8×4 مقابل imageDims 4×8 ⇒ MASK_DIMS_MISMATCH بالصيغة الحرفية', async () => {
    const png = await zenithMaskPng(8, 4, (x) => quad(x, 8));
    await expect(convertMaskToProvider(png, SPEC_OPENAI, { width: 4, height: 8 })).rejects.toThrow(
      'MASK_DIMS_MISMATCH:8x4≠4x8',
    );
  }, 30000);

  it('converter-resize-path-zero-dims: imageDims 0/NaN عبر spec=resize-to-image ⇒ MASK_RESIZE_FAILED مصنَّف سريعاً (لا تعليق)', async () => {
    // Stability وحدها تسمح resize-to-image: البعد الفاسد يمر حارس الأبعاد إلى sharp
    // الذي يرفض «Expected positive integer» — يُلتقط ويُصنَّف MASK_RESIZE_FAILED لا انهيار.
    const png = await zenithMaskPng(8, 8, (x) => quad(x, 8));
    const t0 = Date.now();
    await expect(convertMaskToProvider(png, SPEC_STABILITY, { width: 0, height: 8 })).rejects.toThrow(
      /^MASK_RESIZE_FAILED:Expected positive integer/,
    );
    await expect(convertMaskToProvider(png, SPEC_STABILITY, { width: 8, height: Number.NaN })).rejects.toThrow(
      /^MASK_RESIZE_FAILED:/,
    );
    expect(Date.now() - t0, 'الرفض فوري لا حلقة').toBeLessThan(5000);
  }, 30000);
});

// ═══════════════ A3: الميزانية + single-flight ═══════════════
describe('a3-budget-double-spend-and-single-flight — الميزانية والتزامن الأحادي (FR-T5-015)', () => {
  /** سياق + سجل معزولان (نمط بطارية المنسّق H09). */
  function freshDeps(): { root: string; registry: ProviderRegistry } {
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    return { root: ctx.root, registry };
  }
  async function setupReplicate(registry: ProviderRegistry): Promise<void> {
    registry.upsert({
      id: 'adv-rep',
      label: 'خصومي',
      kind: 'replicate-lama',
      capabilities: ['inpainting'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    await registry.setKey('adv-rep', 'r8_adv');
  }
  async function setupStability(registry: ProviderRegistry): Promise<void> {
    registry.upsert({
      id: 'adv-stab',
      label: 'خصومي ستابيليتي',
      kind: 'stability-edit',
      capabilities: ['inpainting'],
      production: true,
      enabled: true,
      baseUrl: null,
      model: null,
    });
    await registry.setKey('adv-stab', 'sk_adv');
  }

  it('budget-max-value-finite: تقدير Number.MAX_VALUE (منتهٍ!) + صرف 0 + سقف 1 ⇒ AI_BUDGET_EXCEEDED + صف blocked بلا شبكة', async () => {
    const { root, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = vi.fn(async () => new Response('never', { status: 200 }));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const req = await makeFamilyReq('replicate-lama', 'sf-adv-maxval');
    req.budget.estimatedCostUsd = Number.MAX_VALUE; // منتهٍ — يعبر بوابة (أ)
    await expect(
      runCleaningInpaint(req, { runId: 'adv-r1', projectRoot: root }, { registry, usage, ledger, cloudInpaintAllowed: () => true }),
    ).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED' });
    expect(fake).not.toHaveBeenCalled(); // الرفض قبل أي شبكة
    expect(ledger.rows.length).toBe(0); // لا صف دفتر — لم يُرسل شيء
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]!.status).toBe('blocked');
  }, 60000);

  it('budget-sum-overflow-to-infinity: 1e308 + 1e308 (كلاهما منتهٍ، الجمع يفيض إلى Infinity) ⇒ السقف مرفوض — لا ثقب إنفاق', async () => {
    const { root, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = vi.fn(async () => new Response('never', { status: 200 }));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const req = await makeFamilyReq('replicate-lama', 'sf-adv-overflow');
    req.budget.estimatedCostUsd = 1e308;
    req.budget.spentUsd = 1e308; // الجمع = Infinity > أي سقف منتهٍ
    req.budget.perPageUsd = 5;
    await expect(
      runCleaningInpaint(req, { runId: 'adv-r2', projectRoot: root }, { registry, usage, ledger, cloudInpaintAllowed: () => true }),
    ).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED', message: expect.stringMatching(/سقف الصفحة/) });
    expect(fake).not.toHaveBeenCalled();
    expect(usage.rows[0]!.status).toBe('blocked');
  }, 60000);

  it('budget-tiny-valid-cap: سقف 1e-9 (موجب صالح) + تقدير 0.05 ⇒ الرفض — لا تجاوز «سقف شبه صفري»', async () => {
    const { root, registry } = freshDeps();
    await setupReplicate(registry);
    const fake = vi.fn(async () => new Response('never', { status: 200 }));
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const req = await makeFamilyReq('replicate-lama', 'sf-adv-tiny');
    req.budget.perPageUsd = 1e-9; // يعبر بوابة الصلاحية (موجب منتهٍ)
    await expect(
      runCleaningInpaint(req, { runId: 'adv-r3', projectRoot: root }, { registry, usage, ledger, cloudInpaintAllowed: () => true }),
    ).rejects.toMatchObject({ code: 'AI_BUDGET_EXCEEDED' });
    expect(fake).not.toHaveBeenCalled();
    expect(usage.rows[0]!.status).toBe('blocked');
  }, 60000);

  it('single-flight-5-concurrent-one-fetch: 5 نداءات متزامنة بمفتاح واحد ⇒ تنفيذ شبكي واحد حصرياً ونتيجة واحدة بالهوية (toBe) ودفتر pending+settled واحد', async () => {
    const { root, registry } = freshDeps();
    await setupStability(registry);
    // عائلة أحادية النداء: fetch واحد لكل تنفيذ — العدّ حرفي
    const mp4 = await makePng(2332, 1748, [190, 180, 170]); // 4.08MP — نافذة 4MP لستابيليتي
    let release!: (r: Response) => void;
    const gate = new Promise<Response>((res) => {
      release = res;
    });
    let gated = false;
    let fetchCount = 0;
    const fake = vi.fn(async (): Promise<Response> => {
      fetchCount += 1;
      if (!gated) {
        gated = true;
        return gate; // التنفيذ الأول معلّق حتى الإطلاق
      }
      return pngResponse(mp4);
    });
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const deps = { registry, usage, ledger, cloudInpaintAllowed: () => true };
    const opts = { runId: 'adv-sf1', projectRoot: root };

    // 5 طلبات بمفتاح واحد وledgerIds مختلفة — القيد متزامن قبل أي await
    const reqs = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        makeFamilyReq('stability-edit', 'sf-adv-conc').then((r) => {
          r.budget.ledgerId = `L-adv-${i}`;
          return r;
        }),
      ),
    );
    const promises = reqs.map((r) => runCleaningInpaint(r, opts, deps));
    await until(() => fetchCount >= 1);
    expect(fetchCount, 'نداء شبكي واحد حصرياً أثناء التعليق').toBe(1);
    expect(ledger.rows.filter((r) => r.status === 'pending').length).toBe(1);

    release(pngResponse(mp4));
    const results = await Promise.all(promises);
    for (const r of results) {
      expect(r).toBe(results[0]); // نفس كائن النتيجة — الوعد المشترك (FR-T5-015)
      expect(r.width).toBe(80);
    }
    expect(fetchCount, 'ماتزال نداءً واحداً بعد الاستقرار — لا تنفيذ خفي').toBe(1);
    expect(ledger.rows.length).toBe(2); // pending واحد + settled-ok واحد
    expect(ledger.rows[0]).toMatchObject({ status: 'pending', ledgerId: 'L-adv-0' });
    expect(ledger.rows[1]).toMatchObject({ status: 'settled-ok', ledgerId: 'L-adv-0' });
    expect(usage.rows.length).toBe(1); // تنفيذ واحد = صف استخدام واحد
    expect(usage.rows[0]!.status).toBe('ok');
  }, 90000);

  it('single-flight-reject-cascade-and-key-clearing: الرفض المشترك يصل الخمسة بنفس الكود ثم يُمسح المفتاح ⇒ النداء السادس تنفيذ جديد', async () => {
    const { root, registry } = freshDeps();
    await setupStability(registry);
    const mp4 = await makePng(2332, 1748, [170, 160, 150]);
    let release!: (r: Response) => void;
    const gate = new Promise<Response>((res) => {
      release = res;
    });
    let gated = false;
    let fetchCount = 0;
    const fake = vi.fn(async (): Promise<Response> => {
      fetchCount += 1;
      if (!gated) {
        gated = true;
        return gate;
      }
      return pngResponse(mp4);
    });
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const deps = { registry, usage, ledger, cloudInpaintAllowed: () => true };
    const opts = { runId: 'adv-sf2', projectRoot: root };

    const reqs = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        makeFamilyReq('stability-edit', 'sf-adv-reject').then((r) => {
          r.budget.ledgerId = `L-rej-${i}`;
          return r;
        }),
      ),
    );
    const promises = reqs.map((r) => runCleaningInpaint(r, opts, deps));
    await until(() => fetchCount >= 1);
    release(new Response('boom — provider exploded', { status: 500 })); // 500: غير قابل للإعادة (درس KŌMA)
    const settled = await Promise.allSettled(promises);
    const codes = settled.map((s) => (s.status === 'rejected' ? (s.reason as AiError).code : `FULFILLED:${s.status}`));
    expect(codes.every((c) => c === 'AI_PROVIDER_ERROR'), `كل الخمسة يرفضون بنفس الكود: ${codes.join(',')}`).toBe(true);
    expect(fetchCount).toBe(1); // رفض واحد مشترك — لا محاولات خفية
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-error']);
    expect(usage.rows.length).toBe(1);
    expect(usage.rows[0]!.status).toBe('error');

    // المفتاح مُسح في finally ⇒ النداء السادس تنفيذ جديد كامل
    const sixth = await makeFamilyReq('stability-edit', 'sf-adv-reject');
    const r6 = await runCleaningInpaint(sixth, opts, deps);
    expect(r6.width).toBe(80);
    expect(fetchCount, 'النداء السادس أطلق fetch جديداً — المفتاح مُسح').toBe(2);
    expect(ledger.rows.map((r) => r.status)).toEqual(['pending', 'settled-error', 'pending', 'settled-ok']);
    expect(usage.rows.length).toBe(2);
  }, 90000);

  it('single-flight-interleaved-distinct-keys: مفتاحان متزامنان ⇒ تنفيذان مستقلان (fetch ×2 ودفتر ×2)', async () => {
    const { root, registry } = freshDeps();
    await setupStability(registry);
    const mp4 = await makePng(2332, 1748, [160, 150, 140]);
    let fetchCount = 0;
    const fake = vi.fn(async (): Promise<Response> => {
      fetchCount += 1;
      return pngResponse(mp4);
    });
    vi.stubGlobal('fetch', fake);
    const usage = new InMemoryUsageStore();
    const ledger = new InMemoryCleaningCallLedger();
    const deps = { registry, usage, ledger, cloudInpaintAllowed: () => true };
    const opts = { runId: 'adv-sf3', projectRoot: root };
    const reqA = await makeFamilyReq('stability-edit', 'sf-adv-key-a');
    const reqB = await makeFamilyReq('stability-edit', 'sf-adv-key-b');
    const [rA, rB] = await Promise.all([runCleaningInpaint(reqA, opts, deps), runCleaningInpaint(reqB, opts, deps)]);
    expect(fetchCount, 'مفتاحان ⇒ تنفيذان شبكيان').toBe(2);
    expect(rA).not.toBe(rB); // كائنا نتيجة مستقلان — لا مشاركة خاطئة بين المفاتيح
    expect(ledger.rows.length).toBe(4); // زوجا pending/settled
    expect(ledger.rows.filter((r) => r.status === 'pending').length).toBe(2);
    expect(usage.rows.length).toBe(2);
  }, 90000);
});

// ═══════════════ A4: سلسلة SSRF لقائمة سماح تنزيل Replicate ═══════════════
describe('a4-ssrf-allowlist-chain — مضاد SSRF لتنزيل خرج Replicate (حسم 09-11)', () => {
  /** تشغيل حالة SSRF كاملة عبر مهايئ lama الحقيقي: توقع ثم URL الخرج المهاجم. */
  async function runSsrf(outputUrl: string): Promise<{ calls: FetchCall[]; promise: Promise<InpaintOutcome> }> {
    const downloadPng = await makePng(64, 48);
    const { fn, calls } = replicateSsrfFetch(outputUrl, downloadPng);
    const adapter = createInpaintingAdapterForKind('replicate-lama', CFG['replicate-lama']!, { fetchImpl: fn });
    const req = await makeFamilyReq('replicate-lama');
    return { calls, promise: adapter.inpaint(req, CTX) };
  }
  /** قاذفة خرج Replicate: توقع JSON ثم تنزيل من URL محدد (لمهاجمة القائمة البيضاء). */
  function replicateSsrfFetch(outputUrl: string, downloadPng: Uint8Array): { fn: typeof fetch; calls: FetchCall[] } {
    return recordingFetch(async (call) =>
      call.url === REPLICATE_URL ? jsonResponse({ output: [outputUrl] }) : pngResponse(downloadPng),
    );
  }

  it('ssrf-suffix-evil-com: https://api.replicate.com.evil.com ⇒ المضيف لا يساوي ولا ينتهي بـ .replicate.com ⇒ رفض قبل التنزيل', async () => {
    const { calls, promise } = await runSsrf('https://api.replicate.com.evil.com/x.png');
    await expect(promise).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/OUTPUT_URL_NOT_ALLOWED:api\.replicate\.com\.evil\.com/),
    });
    expect(calls.length, 'التوقع وحده — لا تنزيل').toBe(1);
  }, 30000);

  it('ssrf-userinfo-evil: https://replicate.com@evil.com ⇒ hostname هو evil.com (معلومات المستخدم خادعة) ⇒ رفض', async () => {
    const { calls, promise } = await runSsrf('https://replicate.com@evil.com/x.png');
    await expect(promise).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/OUTPUT_URL_NOT_ALLOWED:evil\.com/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('ssrf-uppercase-host-allowed: https://REPLICATE.COM ⇒ URL يحطّم المضيف إلى replicate.com ⇒ مسموح ويكتمل التنزيل', async () => {
    const { calls, promise } = await runSsrf('https://REPLICATE.COM/x.png');
    const r = await promise;
    expect(r.width).toBe(64); // اكتمل التنبؤ+التنزيل عبر الحالة الكبيرة
    expect(calls.length).toBe(2);
  }, 30000);

  it('ssrf-trailing-dot-refused: https://replicate.com. (نقطة زائدة — مكافئ DNS) ⇒ الرفض الحالي fail-closed — ملاحظة UV موثقة للحسم المركزي', async () => {
    // سلوك حالي مثبَّت: 'replicate.com.' ≠ 'replicate.com' ولا ينتهي بـ '.replicate.com'
    // ⇒ مرفوض. النقطة الزائدة مكافئة DNS لـ replicate.com — الرفض اتجاه آمن (fail-closed)
    // لكنه قد يكسر تنزيلاً لو أعاد Replicate التوجيه لمضيف منتهٍ بنقطة. ملاحظة UV
    // للحسم المركزي — لا تغيير من هذا الملف (المنسّق يملك الإصلاح المركزي).
    const { calls, promise } = await runSsrf('https://replicate.com./x.png');
    await expect(promise).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/OUTPUT_URL_NOT_ALLOWED:replicate\.com\./),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('ssrf-sub-delivery-allowed: https://sub.replicate.delivery ⇒ سابقة نطاق بنقطة مسموحة ⇒ يكتمل', async () => {
    const { calls, promise } = await runSsrf('https://sub.replicate.delivery/x.png');
    const r = await promise;
    expect(r.width).toBe(64);
    expect(calls.length).toBe(2);
  }, 30000);

  it('ssrf-data-uri-refused: data:image/png;base64 كمخرج ⇒ البروتوكول ليس https ⇒ OUTPUT_URL_NOT_HTTPS', async () => {
    const { calls, promise } = await runSsrf('data:image/png;base64,iVBORw0KGgo=');
    await expect(promise).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/OUTPUT_URL_NOT_HTTPS:data:/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('ssrf-protocol-relative-invalid: ‏//replicate.com/x بلا قاعدة ⇒ new URL يرمي ⇒ OUTPUT_URL_INVALID', async () => {
    const { calls, promise } = await runSsrf('//replicate.com/x');
    await expect(promise).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/OUTPUT_URL_INVALID:/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('ssrf-ipv6-refused: https://[::1]/x ⇒ المضيف [::1] خارج القائمة ⇒ رفض', async () => {
    const { calls, promise } = await runSsrf('https://[::1]/x.png');
    await expect(promise).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/OUTPUT_URL_NOT_ALLOWED:\[::1\]/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('ssrf-numeric-host-refused: https://2130706433 ⇒ Node يحطّم المضيف إلى 127.0.0.1 (عشري IPv4) ⇒ خارج القائمة ⇒ رفض', async () => {
    // العنوان العشري 2130706433 = 127.0.0.1 — URL API يحوّله قياسياً؛ الرفض يصيب
    // المضيف المحوّل لا الصورة النصية — لا ثقب تمثيل رقمي.
    const { calls, promise } = await runSsrf('https://2130706433/x.png');
    await expect(promise).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/OUTPUT_URL_NOT_ALLOWED:127\.0\.0\.1/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('ssrf-localhost-subdomain-allowed: https://localhost.replicate.com ⇒ سابقة نطاق مشروعة لمالك النطاق ⇒ مسموح — UV موثقة', async () => {
    // *.replicate.com كله مملوك لـ Replicate (بنية DNS العامة) — القبول متعمد.
    // UV: أي ثغرة داخل بنية replicate.com تستضيف محتوى مهاجماً ستبقى داخل القائمة؛
    // قبولها قرار ثقة بالنطاق لا بالمضيف — موثقة للحسم المركزي، لا تغيير هنا.
    const { calls, promise } = await runSsrf('https://localhost.replicate.com/x.png');
    const r = await promise;
    expect(r.width).toBe(64);
    expect(calls.length).toBe(2);
  }, 30000);
});

// ═══════════════ A5: قنابل الاستجابة ═══════════════
describe('a5-response-bombs — قنابل الاستجابة: سقوف قبل الفك لا OOM', () => {
  it('openai-b64-90m-chars: سلسلة b64_json من 90,000,001 حرفاً ⇒ RESPONSE_TOO_LARGE دون فك base64', async () => {
    const huge = 'A'.repeat(90_000_001); // ~90MB ذاكرة مقبولة — لا يُفك أبداً
    const { fn, calls } = recordingFetch(async () =>
      new Response(`{"data":[{"b64_json":"${huge}"}]}`, { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    const adapter = createInpaintingAdapterForKind('openai-images', CFG['openai-images']!, { fetchImpl: fn });
    const req = await makeFamilyReq('openai-images');
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/RESPONSE_TOO_LARGE:b64=90000001/),
    });
    expect(calls.length).toBe(1);
  }, 90000);

  it('stability-content-length-bomb: ترويسة content-length=999999999 مع جسم صغير ⇒ الرفض من فحص الترويسة قبل قراءة الجسم', async () => {
    const small = await makePng(8, 8);
    const { fn, calls } = recordingFetch(async () =>
      pngResponse(small, { 'content-length': '999999999' }), // جسم ~100 بايت وترويسة عملاقة
    );
    const adapter = createInpaintingAdapterForKind('stability-edit', CFG['stability-edit']!, { fetchImpl: fn });
    const req = await makeFamilyReq('stability-edit');
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      // الصيغة الحرفية تثبت أن الرفض صدر من فحص content-length لا من الطول الفعلي
      message: expect.stringMatching(/RESPONSE_TOO_LARGE:content-length=999999999>/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('replicate-download-content-length-bomb: تنزيل من replicate.delivery بترويسة عملاقة ⇒ نفس الحارس على مسار التنزيل', async () => {
    const small = await makePng(64, 48);
    const { fn, calls } = recordingFetch(async (call) => {
      if (call.url === REPLICATE_URL) return jsonResponse({ output: ['https://replicate.delivery/bomb/x.png'] });
      return pngResponse(small, { 'content-length': '999999999' });
    });
    const adapter = createInpaintingAdapterForKind('replicate-lama', CFG['replicate-lama']!, { fetchImpl: fn });
    const req = await makeFamilyReq('replicate-lama');
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/RESPONSE_TOO_LARGE:content-length=999999999/),
    });
    expect(calls.length).toBe(2); // التوقع + محاولة التنزيل — ثم الحارس
  }, 30000);

  it('stability-non-image-bytes: 1KB ضجيج LCG (ليس صورة) ⇒ RESULT_DECODE_FAILED مصنَّف لا انهيار', async () => {
    const rand = mulberry32(SEED_A);
    const garbage = new Uint8Array(1024);
    for (let i = 0; i < garbage.length; i++) garbage[i] = randInt(rand, 0, 255);
    const { fn, calls } = recordingFetch(async () => pngResponse(garbage));
    const adapter = createInpaintingAdapterForKind('stability-edit', CFG['stability-edit']!, { fetchImpl: fn });
    const req = await makeFamilyReq('stability-edit');
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/RESULT_DECODE_FAILED/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('openai-png-header-bomb: PNG يدّعي 100000×100000 (CRC صحيح) ⇒ limitInputPixels يرفض قبل أي فك ⇒ مصنَّف بلا OOM', async () => {
    const bomb = pngDimsBomb(await makePng(64, 48), 100000, 100000);
    const { fn, calls } = recordingFetch(async () => jsonResponse({ data: [{ b64_json: b64(bomb) }] }));
    const adapter = createInpaintingAdapterForKind('openai-images', CFG['openai-images']!, { fetchImpl: fn });
    const req = await makeFamilyReq('openai-images');
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/RESULT_DECODE_FAILED:Input image exceeds pixel limit/),
    });
    expect(calls.length).toBe(1);
  }, 30000);

  it('stability-png-header-bomb: نفس القنبلة عبر المسار الخام (سقف 5.5MP لستابيليتي) ⇒ مصنَّف بلا OOM', async () => {
    const bomb = pngDimsBomb(await makePng(80, 60), 100000, 100000);
    const { fn, calls } = recordingFetch(async () => pngResponse(bomb));
    const adapter = createInpaintingAdapterForKind('stability-edit', CFG['stability-edit']!, { fetchImpl: fn });
    const req = await makeFamilyReq('stability-edit');
    await expect(adapter.inpaint(req, CTX)).rejects.toMatchObject({
      code: 'AI_BAD_RESPONSE',
      message: expect.stringMatching(/RESULT_DECODE_FAILED:Input image exceeds pixel limit/),
    });
    expect(calls.length).toBe(1);
  }, 30000);
});

// ═══════════════ A6: شمولية مسارات الخطأ — ضباب 300 تكرار ═══════════════
describe('a6-error-path-totality-fuzz — لا Error عارية تهرب من البوابة (نمط G10-GOLD1)', () => {
  const GARBAGE_BODIES = ['plain not json', '<html>error</html>', '﻿garbage-bom', 'multi\r\nline\r\nerror'];
  const ERROR_BODIES = [
    'E9243 prediction failed',
    'E1001 upstream overloaded',
    'image_content_policy_violation on input',
    'quota exceeded for this key',
    'unknown model: gpt-image-x',
    'insufficient credit balance',
    'content_filtered by safety system',
    'E5544 some other E-code',
  ];
  const HTTP_4XX = [400, 401, 402, 403, 404, 405, 408, 409, 410, 413, 418, 422, 429, 451, 499];
  const HTTP_5XX = [500, 501, 502, 503, 504, 520, 599];
  const RETRY_AFTER_VALUES = ['1', '2.5', '0', 'not-a-date-or-number', 'Wed, 21 Oct 2026 07:28:00 GMT', '999999'];

  /** خطأ رفض شبكة بذريعة عشوائية (بما فيها الإلغاء باسم AbortError). */
  function netRejectError(rand: () => number): Error {
    const which = randInt(rand, 0, 4);
    if (which === 0) return new Error('timeout of 30000ms exceeded');
    if (which === 1) return Object.assign(new Error('This operation was aborted'), { name: 'AbortError' });
    if (which === 2) return new Error('ECONNRESET socket hang up');
    if (which === 3) return new Error('fetch failed');
    return new Error(`network error ${randInt(rand, 0, 9999)}`);
  }

  /** مصنع سلوك النداء الواحد — 9 سلوكيات هجومية (0..8) لا تنتج نجاحاً أبداً. */
  function behaviorFetch(rand: () => number, behavior: number): { fn: typeof fetch; calls: FetchCall[] } {
    return recordingFetch(async () => {
      switch (behavior) {
        case 0:
          return new Response(`garbage ${randInt(rand, 0, 1_000_000)} not json`, { status: 200, headers: { 'Content-Type': 'text/plain' } });
        case 1:
          return new Response(pick(rand, GARBAGE_BODIES), { status: 200, headers: { 'Content-Type': 'text/plain' } });
        case 2:
          return jsonResponse({ data: [{}] }); // b64_json غائبة / output غائب
        case 3:
          return jsonResponse({ error: pick(rand, ERROR_BODIES) });
        case 4: {
          const status = pick(rand, HTTP_4XX);
          return new Response(`plain error ${status}`, { status });
        }
        case 5: {
          const status = pick(rand, HTTP_4XX);
          const headers: Record<string, string> = {};
          if (status === 429 && rand() < 0.7) headers['Retry-After'] = pick(rand, RETRY_AFTER_VALUES);
          return new Response(pick(rand, [...ERROR_BODIES, ...GARBAGE_BODIES]), { status, headers });
        }
        case 6: {
          const status = pick(rand, HTTP_5XX);
          return new Response(`server exploded ${status}`, { status });
        }
        case 7: {
          const status = pick(rand, HTTP_5XX);
          return new Response(pick(rand, ERROR_BODIES), { status });
        }
        default:
          throw netRejectError(rand);
      }
    });
  }

  it('fuzz-300-iterations-totality: 300 تكراراً × 5 عائلات × 9 سلوكيات ⇒ كل رفض AiError بأحد الأكواد الاثني عشر وfetch واحد لكل inpaint', async () => {
    const rand = mulberry32(SEED_A);
    // طلب صالح واحد لكل عائلة — يُعاد استخدامه (المهايئ لا يطفّئ المدخلات)
    const reqs = new Map<string, CleaningInpaintRequest>();
    for (const kind of KINDS) reqs.set(kind, await makeFamilyReq(kind));
    const violations: string[] = [];
    const codesSeen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const kind = pick(rand, KINDS);
      const behavior = randInt(rand, 0, 8);
      const { fn, calls } = behaviorFetch(rand, behavior);
      const adapter = createInpaintingAdapterForKind(kind, CFG[kind]!, { fetchImpl: fn });
      let caught: unknown = null;
      let fulfilled = false;
      try {
        await adapter.inpaint(reqs.get(kind)!, CTX);
        fulfilled = true;
      } catch (e) {
        caught = e;
      }
      const ctxTag = `iter=${i} kind=${kind} behavior=${behavior}`;
      if (fulfilled) {
        violations.push(`${ctxTag}: لا يجب أن ينجح أي سلوك من الجدول الهجومي`);
        continue;
      }
      if (!(caught instanceof AiError)) {
        violations.push(`${ctxTag}: هرب غير AiError — ${String(caught)}`);
        continue;
      }
      if (!AI_ERROR_CODES.has(caught.code)) violations.push(`${ctxTag}: كود خارج مجموعة الاثني عشر — ${caught.code}`);
      if (typeof caught.retryable !== 'boolean') violations.push(`${ctxTag}: retryable ليس بولياني`);
      if (caught.providerId !== CFG[kind]!.id) violations.push(`${ctxTag}: providerId=${caught.providerId} ≠ ${CFG[kind]!.id}`);
      if (caught.code === 'AI_RATE_LIMITED' && caught.retryAfterMs !== null) {
        if (!(caught.retryAfterMs >= 0 && caught.retryAfterMs <= 10000)) {
          violations.push(`${ctxTag}: retryAfterMs خارج [0,10000] — ${caught.retryAfterMs}`);
        }
      }
      if (calls.length !== 1) violations.push(`${ctxTag}: نداءات fetch=${calls.length} ≠ 1`);
      codesSeen.add(caught.code);
    }
    expect(violations.join('\n'), 'انتهاكات الشمولية (يجب أن تكون فارغة)').toBe('');
    expect(codesSeen.size, `تنوع أكواد ضئيل: ${[...codesSeen].join(',')} — الجدول يجب أن يعضّ`).toBeGreaterThanOrEqual(4);
  }, 120_000);
});

// ═══════════════ A7: ثوابت الدفتر والاستخدام تحت الضباب ═══════════════
describe('a7-ledger-usage-invariants-fuzz — أزواج الدفتر وصفوف الاستخدام عبر المنسّق الكامل', () => {
  it('fuzz-30-iterations-invariants: 30 تكراراً (سعيد/خطأ/موافقة/ميزانية) ⇒ pending→settled بأزواج وblocked لحصري البوابات', async () => {
    const rand = mulberry32(SEED_B);
    const ctx = makeContext();
    const opts = { runId: 'adv-a7', projectRoot: ctx.root };
    const violations: string[] = [];
    const totalPending: Array<{ ledgerId: string; createdAt: string }> = [];
    const totalSettled: Array<{ ledgerId: string; createdAt: string }> = [];
    let blockedRows = 0;
    let okRows = 0;
    let errorRows = 0;
    for (let i = 0; i < 30; i++) {
      // توزيع حتمي موثّق: 12 سعيداً · 8 خطأ-500 · 4 خطأ-E9243 · 3 موافقة · 3 ميزانية
      const mode = i < 12 ? 'happy' : i < 20 ? 'err500' : i < 24 ? 'errE9243' : i < 27 ? 'consent' : 'budget';
      const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
      registry.upsert({
        id: 'adv-rep',
        label: 'خصومي',
        kind: 'replicate-lama',
        capabilities: ['inpainting'],
        production: true,
        enabled: true,
        baseUrl: null,
        model: null,
      });
      await registry.setKey('adv-rep', 'r8_adv');
      const png = await makePng(64, 48);
      const downloadUrl = `https://replicate.delivery/adv/${i}/x.png`;
      let predictionCalls = 0;
      const fake = vi.fn(async (input: Parameters<typeof fetch>[0]): Promise<Response> => {
        if (String(input) === REPLICATE_URL) {
          predictionCalls += 1;
          if (mode === 'happy') return jsonResponse({ output: [downloadUrl] });
          if (mode === 'err500') return new Response('provider exploded', { status: 500 });
          return jsonResponse({ error: 'E9243 prediction failed' }); // جسم 200 يحمل خطأً
        }
        return pngResponse(png);
      });
      vi.stubGlobal('fetch', fake);
      const usage = new InMemoryUsageStore();
      const ledger = new InMemoryCleaningCallLedger();
      const deps = { registry, usage, ledger, cloudInpaintAllowed: mode === 'consent' ? undefined : () => true };
      const req = await makeFamilyReq('replicate-lama', `sf-adv-a7-${i}-${randInt(rand, 0, 1_000_000)}`);
      req.budget.ledgerId = `L-a7-${i}`;
      if (mode === 'budget') req.budget.spentUsd = 5; // 5 + 0.05 > سقف 1 ⇒ رفض ميزانية
      let rejected: unknown = null;
      try {
        await runCleaningInpaint(req, opts, deps);
      } catch (e) {
        rejected = e;
      }
      const tag = `iter=${i} mode=${mode}`;
      if (mode === 'happy' || mode === 'err500' || mode === 'errE9243') {
        // مسار النداء الكامل: صف pending قبل الإرسال ثم settled بنفس ledgerId
        if (ledger.rows.length !== 2) {
          violations.push(`${tag}: صفوف الدفتر ${ledger.rows.length} ≠ 2`);
        } else {
          if (ledger.rows[0]!.status !== 'pending') violations.push(`${tag}: الصف الأول ليس pending`);
          if (!ledger.rows[1]!.status.startsWith('settled-')) violations.push(`${tag}: الصف الثاني ليس settled-*`);
          if (ledger.rows[0]!.ledgerId !== req.budget.ledgerId || ledger.rows[1]!.ledgerId !== req.budget.ledgerId) {
            violations.push(`${tag}: ledgerId الزوج غير متطابق`);
          }
          if (ledger.rows[0]!.createdAt !== ledger.rows[1]!.createdAt) violations.push(`${tag}: createdAt الزوج غير متطابق`);
          totalPending.push({ ledgerId: ledger.rows[0]!.ledgerId, createdAt: ledger.rows[0]!.createdAt });
          totalSettled.push({ ledgerId: ledger.rows[1]!.ledgerId, createdAt: ledger.rows[1]!.createdAt });
        }
        if (usage.rows.length !== 1) {
          violations.push(`${tag}: صفوف الاستخدام ${usage.rows.length} ≠ 1`);
        } else {
          const st = usage.rows[0]!.status;
          if (st === 'ok') okRows += 1;
          else if (st === 'error') errorRows += 1;
          else violations.push(`${tag}: حالة استخدام ${st} خارج {ok,error} على مسار النداء`);
        }
        if (usage.rows.some((r) => r.status === 'blocked')) {
          violations.push(`${tag}: صف blocked مع موافقة مفعلة وميزانية صالحة — محظور`);
        }
        if (rejected !== null && mode === 'err500' && !(rejected instanceof AiError && rejected.code === 'AI_PROVIDER_ERROR')) {
          violations.push(`${tag}: رفض err500 ليس AiError AI_PROVIDER_ERROR`);
        }
        if (rejected !== null && mode === 'errE9243' && !(rejected instanceof AiError && rejected.code === 'AI_PROVIDER_ERROR')) {
          violations.push(`${tag}: رفض E9243 ليس AiError AI_PROVIDER_ERROR`);
        }
        if (rejected === null && mode !== 'happy') violations.push(`${tag}: كان يجب أن يرفض`);
        if (rejected !== null && mode === 'happy') violations.push(`${tag}: كان يجب أن ينجح`);
        if (predictionCalls !== 1) violations.push(`${tag}: نداءات توقع=${predictionCalls} ≠ 1`);
      } else {
        // بوابات الرفض: صف blocked واحد وبلا دفتر وبلا شبكة
        if (rejected === null || !(rejected instanceof AiError)) violations.push(`${tag}: رفض البوابة ليس AiError`);
        else if (mode === 'consent' && rejected.code !== 'AI_CAPABILITY_MISSING') violations.push(`${tag}: كود الموافقة ${rejected.code}`);
        else if (mode === 'budget' && rejected.code !== 'AI_BUDGET_EXCEEDED') violations.push(`${tag}: كود الميزانية ${rejected.code}`);
        if (ledger.rows.length !== 0) violations.push(`${tag}: صفوف دفتر=${ledger.rows.length} ≠ 0 عند بوابة الرفض`);
        if (usage.rows.length !== 1 || usage.rows[0]!.status !== 'blocked') {
          violations.push(`${tag}: يجب صف blocked واحد حصراً`);
        } else {
          blockedRows += 1;
        }
        if (predictionCalls !== 0) violations.push(`${tag}: شبكة قبل البوابة!`);
      }
    }
    vi.unstubAllGlobals();
    // الثوابت الكلية: كل settled له pending مسبق بنفس الزوج — ولا إطلاقاً settled يتيم
    expect(totalSettled.length).toBe(totalPending.length);
    expect(totalSettled.length).toBe(24); // 12+8+4 مسارات نداء كاملة
    const pairKeys = new Set(totalPending.map((p) => `${p.ledgerId}@${p.createdAt}`));
    for (const s of totalSettled) {
      if (!pairKeys.has(`${s.ledgerId}@${s.createdAt}`)) violations.push(`settled يتيم بلا pending: ${s.ledgerId}`);
    }
    expect(blockedRows, 'صفوف blocked = رفضا الموافقة/الميزانية حصرياً (3+3)').toBe(6);
    expect(okRows).toBe(12);
    expect(errorRows).toBe(12);
    expect(violations.join('\n'), 'انتهاكات الثوابت (يجب أن تكون فارغة)').toBe('');
  }, 120_000);
});

// ═══════════════ A8: عضات العطلة الذهبية ═══════════════
describe('a8-golden-mutation-verification — الذهبي يعضّ: إعادة البناء الحية + طفرة بكسل واحد', () => {
  /** إعادة بناء بصمة حالة ذهبية عبر المحوّل الحي (مرآة مولّد العطلة). */
  async function rebuildSha(caseId: string, alphaFn: (x: number, y: number) => number): Promise<string> {
    const c = GOLDEN.cases.find((g) => g.caseId === caseId)!;
    const png = await zenithMaskPng(c.width, c.height, alphaFn);
    const out = await convertMaskToProvider(png, INPAINT_MASK_SPECS[c.spec]!, { width: c.width, height: c.height });
    return rgbaSha256(out);
  }
  const fixtureSha = (caseId: string): string => GOLDEN.cases.find((g) => g.caseId === caseId)!.sha256;

  it('golden-shape-intact: العطلة 24 حالة بالترتيب المجمد — قبل عضّها', () => {
    expect(GOLDEN.caseCount).toBe(24);
    expect(GOLDEN.cases.length).toBe(24);
    expect(GOLDEN.cases.map((c) => c.caseId).slice(0, 3)).toEqual(['Q-01', 'Q-02', 'Q-03']);
  });

  it('golden-q01-rebuild-and-mutation: Q-01 يُعاد بناؤه حياً فيطابق، وقلب بكسل ألفا واحد (255→0) يغيّر البصمة', async () => {
    const original = await rebuildSha('Q-01', (x) => quad(x, 8));
    expect(original, 'إعادة البناء الحية تطابق العطلة').toBe(fixtureSha('Q-01'));
    const mutated = await rebuildSha('Q-01', (x, y) => (x === 0 && y === 0 ? 0 : quad(x, 8)));
    expect(mutated).toMatch(/^[0-9a-f]{64}$/);
    expect(mutated, 'طفرة بكسل واحد يجب أن تغيّر البصمة — الذهبي ليس فارغاً').not.toBe(fixtureSha('Q-01'));
  }, 30000);

  it('golden-r01-rebuild-and-mutation: R-01 (المنحدر 16×1) — إعادة بناء مطابقة وطفرة x=15 (247→0) تعضّ', async () => {
    const original = await rebuildSha('R-01', (x) => (x * 16 + 7) % 256);
    expect(original).toBe(fixtureSha('R-01'));
    const mutated = await rebuildSha('R-01', (x) => (x === 15 ? 0 : (x * 16 + 7) % 256));
    expect(mutated).toMatch(/^[0-9a-f]{64}$/);
    expect(mutated).not.toBe(fixtureSha('R-01'));
  }, 30000);

  it('golden-l01-rebuild-and-mutation: L-01 (خط 1px — تثبيت حسم 09-4) — مطابقة حية وطفرة بكسل خط واحد تعضّ', async () => {
    const original = await rebuildSha('L-01', (_x, y) => (y === 16 ? 255 : 0));
    expect(original).toBe(fixtureSha('L-01'));
    const mutated = await rebuildSha('L-01', (x, y) => (y === 16 ? (x === 16 ? 0 : 255) : 0));
    expect(mutated).toMatch(/^[0-9a-f]{64}$/);
    expect(mutated).not.toBe(fixtureSha('L-01'));
  }, 30000);
});

// ═══════════════ A9: حرّاس صدق الميتاداتا ═══════════════
describe('a9-metadata-honesty-guards — لا ترقية دعاوى: البوابة تعمل والسبعة كلها صادقة', () => {
  it('all-7-providers-unavailable: isProviderAvailable=false للسجلات السبعة حصراً + محور windows فاشل مسمّى للكل', () => {
    expect(INPAINT_METADATA_PROVIDER_IDS.length).toBe(7);
    for (const id of INPAINT_METADATA_PROVIDER_IDS) {
      const meta = INPAINT_PROVIDER_METADATA[id]!;
      expect(isProviderAvailable(meta), `${id} يجب أن يكون غير متاح — المحاور غير المكتملة تُسمّى لا تُرقّى`).toBe(false);
      // المحور الفاشل مسمّى دوماً — لا صمت (عقيدة الطور)
      expect(meta.windows.status).toBe('not-available');
      expect(meta.windows.status === 'not-available' ? meta.windows.reason.length : 0).toBeGreaterThan(0);
    }
  });

  it('fully-documented-clone-proves-gate-logic: استنساخ موثق كامل المحاور التسعة ⇒ isProviderAvailable=true — البوابة تعمل (والاستنساخ لا يُشحن أبداً)', () => {
    const SYNTH_EV = { sourceUrl: 'https://example.test/synth', artifact: 'synthetic — never ships', dateIso: '2026-12-10' };
    const clone = structuredClone(INPAINT_PROVIDER_METADATA['openai-images-edits']!) as ProviderMetadata;
    clone.pricing = { status: 'documented', value: [{ model: 'gpt-image-2.5-sunburst', unit: 'per-call', usd: 0.04 }], evidence: SYNTH_EV };
    clone.rateLimits = { status: 'documented', value: { requestsPerMinute: 100, concurrency: null, retryAfterHonored: true }, evidence: SYNTH_EV };
    clone.retention = { status: 'documented', value: { windowHours: 0, trainsOnInput: false, termsUrl: 'https://example.test/t', consentWording: 'synthetic' }, evidence: SYNTH_EV };
    clone.windows = { status: 'documented', value: { runnerRunId: 'run-synth-1' }, evidence: SYNTH_EV };
    // إثبات أن البوابة منطق لا تعطيل: الاستنساخ الكامل يفتحها
    expect(isProviderAvailable(clone)).toBe(true);
    // والسبعة المشحونة يبقون مقفلين — الاستنساخ لا يسكن السجل أبداً
    for (const id of INPAINT_METADATA_PROVIDER_IDS) {
      expect(isProviderAvailable(INPAINT_PROVIDER_METADATA[id]!)).toBe(false);
      expect(INPAINT_PROVIDER_METADATA[id]).not.toBe(clone);
    }
  });

  it('validation-verdicts-frozen-shape: أحكام V1–V8 السبعة — لا مسبار واحد مسجل وwindowsRunnerRunId=null (فخ A1-1 لا يمكن أن ينطلق)', () => {
    for (const id of INPAINT_METADATA_PROVIDER_IDS) {
      const v = INPAINT_VALIDATION_VERDICTS[id]!;
      expect(v.providerId).toBe(id);
      expect(v.probesExecuted, `${id}: probesExecuted فارغة — لا دعوى قياس بلا مسبار`).toEqual([]);
      expect(v.windowsRunnerRunId).toBeNull();
      expect(v.verdict).toBe('not-available');
      expect(v.polarity).toBeNull(); // القطبية غير محسومة بلا مسبار V2 حي
      expect(v.measuredCostUsd).toEqual({ at1024: null, atPageScale: null });
      expect(v.measuredRpm).toBeNull();
      expect(v.retentionWording).toBeNull();
    }
  });
});

// ═══════════════ A10: نقاء المحوّل زمن التشغيل ═══════════════
describe('a10-converter-purity — المحوّل يعمل والشبكة مخنوقة (قانون P08)', () => {
  it('converter-works-under-strangled-fetch: convertMaskToProvider كامل التحولات يعمل مع خنق fetch العالمي المسلّح', async () => {
    // الخناق مسلّح في beforeEach على مستوى الملف — نثبت أنه قائم ثم نحوّل عبر المواصفات الثلاث
    expect(() => (globalThis.fetch as unknown as () => never)()).toThrow(/ZERO-NETWORK/);
    const png = await zenithMaskPng(8, 8, (x) => quad(x, 8));
    for (const spec of [SPEC_OPENAI, SPEC_STABILITY, SPEC_LAMA]) {
      const out = await convertMaskToProvider(png, spec, { width: 8, height: 8 });
      expect(out.byteLength).toBeGreaterThan(0);
    }
  }, 30000);

  it('converter-source-no-fs-or-http: تثبيت ساكن — مصدر المحوّل لا يستورد fs/http ولا يستدعي fetch (نقاء زمن الاستيراد)', () => {
    const src = readFileSync(join(process.cwd(), 'src/main/services/ai/providers/inpaintMaskConverter.ts'), 'utf8');
    expect(src.includes('node:fs')).toBe(false);
    expect(src.includes('node:http')).toBe(false);
    expect(src.includes('node:https')).toBe(false);
    expect(/\bfetch\s*\(/.test(src)).toBe(false); // لا استدعاء fetch — الاستيراد الديناميكي الوحيد هو sharp
  }, 30000);
});

// ═══════════════ حزام الأمان الختامي — إثبات الشبكة الصفرية ═══════════════
describe('zero-network-proof — الخناق مسلّح طوال البطارية', () => {
  it('zero-network-strangler-armed-closing: الاستجابة الختامية — fetch العالمي يرمي ZERO-NETWORK حرفياً', () => {
    expect(typeof globalThis.fetch).toBe('function');
    const stubbed = globalThis.fetch as unknown as () => never;
    expect(() => stubbed()).toThrow(/ZERO-NETWORK/);
  });
});
