// مهايئات الترميم السحابي الخمس — STAGE 05 · PHASE 09 (FR-T5-004)
// ============================================================================
// هذه طبقة المهايئات الخمسة (openai-images / stability-edit / replicate-lama /
// replicate-flux-fill / clipdrop-clean). قوانين مجمدة لهذا الملف:
//
//  1. بايتات تدخل وبايتات تخرج حصراً — المهايئ لا يفتح ملفاً ولا يملك احتواءً؛
//     المنسّق (cleaningInpaint) يملك كل I/O + isPathInside. STAGE 06 · PHASE 02
//     (FR-T6-005 · L14 · S5-002): فرع قراءة path أُغلق نهائياً — المهايئ يستقبل
//     بايتات فقط ويرفض المسار صوتاً عالياً (PATH_FORBIDDEN)؛ القراءة المحتواة
//     مسؤولية المتصل عبر readImageRefContained الواحد.
//  2. fetchImpl قابل للحقن للاختبارات (قاعدة المشروع §20/صف 33): كل نتيجة عبر
//     مزود وهمي/مزيف تُوسم ولا تُستشهد كنجاح مزود حقيقي أبداً.
//  3. طلب شبكي واحد لكل نداء inpaint — لا دفعات. الخطة المقطّعة KŌMA تُرفض
//     صوتاً عالياً حتى طور التنسيق الدفعي FR-T5-012.
//  4. كل استثناء يخرج AiError بأكواد ai.ts الاثني عشر حصراً — لا Error عارية
//     تهرب من البوابة (12-code AiError-only throw rule).
//  5. حرّاس الأبعاد عبر فضاء المزوّد المجمد P06 (shared/cleaning/providerSpace)
//     — deriveProviderDimsPlan / validateProviderResultDims /
//     validateResizedBackDims — لا نسخ محلية لسياسات الأبعاد إطلاقاً.
//  6. حتمية sharp محلية (concurrency(1)+cache(false)) — نسخة idempotent من
//     قرار 08-6 (نفس قانون traditionalEngine): الحتمية على حساب الإنتاجية.
//  7. الاستجابة تُفك بحدود limitInputPixels حسب العائلة (حسم 09-11) ولا تُقبل
//     بأبعاد تخالف الخطة (S5-008: لا ثقة صامتة بأبعاد نسخة «النظيف»).
// ============================================================================

import type {
  CleaningInpaintRequest,
  CleaningInpaintResult,
  CleaningUsage,
  InpaintingAdapter,
  MaskConverter,
  MaskSemanticsDeclaration,
  ProviderInputAxis,
  ProviderMetadata,
} from '@shared/contracts/cleaning';
import type { AiErrorCode, ProviderCallContext } from '@shared/contracts/ai';
import {
  INPAINT_KIND_FAMILIES,
  INPAINT_MASK_SPECS,
  INPAINT_PROVIDER_METADATA,
  REPLICATE_DOWNLOAD_ALLOWLIST,
  classifyInpaintHttpError,
  classifyReplicateErrorBody,
  parseInpaintRetryAfterMs,
} from './providerCapabilities';
import { convertMaskToProvider, zenithMaskConverter } from './inpaintMaskConverter';
import { AiError, redact } from '../errors';
import {
  KOMA_MAX_PAYLOAD_BYTES,
  PROVIDER_DIMS_POLICIES,
  deriveProviderDimsPlan,
  validateProviderResultDims,
  validateResizedBackDims,
} from '@shared/cleaning/providerSpace';
import type { ProviderDimsPlan } from '@shared/cleaning/providerSpace';
import { pngToRgba } from '../../editor/maskOps';

export const INPAINT_ADAPTER_VERSION = 'inpaint-adapter:v1';

/** تهيئة وقت التشغيل من صف السجل (معرف الصف + نقطة الأساس + النموذج + المفتاح). */
export interface InpaintAdapterRuntimeCfg {
  id: string;
  baseUrl: string | null;
  model: string | null;
  apiKey: string | null;
}

/** حقن الاختبارات: fetchImpl وهمي (موسوم — لا يُستشهد كنجاح مزود §20/صف 33). */
export interface InpaintAdapterOptions {
  fetchImpl?: typeof fetch;
}

// ---- ثوابت الحدود المحلية (سقوف الخام لا تسكن providerSpace — هذه حدود نقل لا هندسة) ----

/** سقف الخرج الخام بالبايت (stability/replicate-download/clipdrop): 64MB */
const MAX_RESPONSE_BYTES = 64 * 1024 * 1024;
/** سقف سلسلة b64_json لـ OpenAI بالحروف (≈67MB بعد الفك): 90M حرف */
const MAX_B64_CHARS = 90_000_000;
/** عتبة إعادة التثبيت الثنائي للقناع بعد أي تحجيم (>=128 ⇒ 255 وإلا 0) */
const MASK_RESCALE_THRESHOLD = 128;

// ---- القناع الخام الداخلي: بايت ZENITH (alpha255-repaint) بمصفوفة أحادية ----

interface MaskRaw {
  width: number;
  height: number;
  raw: Uint8Array;
}

// ---- تثبيت sharp الحتمي (قرار 08-6 — نسخة محلية idempotent) ----

type SharpModule = typeof import('sharp');
let sharpModulePromise: Promise<SharpModule> | null = null;

/** تحميل sharp مرة واحدة مع تثبيت خيط واحد وبلا كاش — حتمية بتّية داخل التشغيلة. */
async function loadSharp(): Promise<SharpModule> {
  if (!sharpModulePromise) {
    sharpModulePromise = import('sharp').then((m) => {
      m.default.concurrency(1);
      m.default.cache(false);
      return m;
    });
    // فشل التحميل لا يُخزَّن — المحاولة التالية تعيد الاستيراد من الصفر
    sharpModulePromise.catch(() => {
      sharpModulePromise = null;
    });
  }
  return sharpModulePromise;
}

// ---- أدوات بايتات دفاعية (المنسّق يضمن data دائماً — cleaningInpaint يطبّع قبل النداء) ----
// STAGE 06 · PHASE 02 (FR-T6-005 · L14 · S5-002): المسار ممنوع على المهايئ —
// PATH_FORBIDDEN حتى لو رافقه data (عقد مكسور بذاته). القراءة المحتواة عند المتصل.
// (الاسم تاريخي من عهد «القراءة الدفاعية» — الوظيفة الآن: استخراج بايتات-فقط من
// المرجع. اختلاف صيغة الرسالة عن openaiCompat/mock مقصود: مميّز ${what} يفصل
// IMAGE/MASK في تشخيص العقد المكسور — البادئة الموحدة PATH_FORBIDDEN هي العقد.)

async function readBytesDefensive(
  ref: { data?: Uint8Array; path?: string },
  what: 'IMAGE' | 'MASK',
  providerId: string,
): Promise<Uint8Array> {
  if (ref.path != null) {
    throw new AiError('AI_PROVIDER_ERROR', `PATH_FORBIDDEN:${what} — المهايئ يستقبل بايتات فقط (L14/FR-T6-005)`, false, providerId);
  }
  if (ref.data) return ref.data;
  throw new AiError('AI_PROVIDER_ERROR', `${what}_BYTES_MISSING:لا data ولا path — عقد المرجع مكسور`, false, providerId);
}

// ---- أدوات القناع الخام (ترميز/فك/تحجيم/عتبة) — كلها بنفس شكل نداء sharp ----

/** فك قناع ZENITH PNG إلى خام أحادي: بايت القناع يسكن قناة ALPHA حصراً (G07). */
async function decodeMaskRaw(png: Uint8Array, providerId: string): Promise<MaskRaw> {
  let rgba: { width: number; height: number; rgba: Uint8Array };
  try {
    rgba = await pngToRgba(png);
  } catch (e) {
    throw new AiError('AI_PROVIDER_ERROR', `MASK_DECODE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, providerId);
  }
  const raw = new Uint8Array(rgba.width * rgba.height);
  for (let i = 0; i < raw.length; i++) raw[i] = rgba.rgba[i * 4 + 3]!;
  return { width: rgba.width, height: rgba.height, raw };
}

/** ترميز الخام الأحادي إلى مخزن RGBA: R=G=B=255 و A=بايت القناع (عقد maskToPng). */
function maskRawToRgbaBuffer(m: MaskRaw): Buffer {
  const rgba = Buffer.alloc(m.raw.length * 4, 0);
  for (let i = 0; i < m.raw.length; i++) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 255;
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = m.raw[i]!;
  }
  return rgba;
}

/** إعادة عتبة ثنائية في الموقع: التحجيم يعيد إدخال الرمادي — القناع 0/255 حصراً. */
function thresholdInPlace(raw: Uint8Array): void {
  for (let i = 0; i < raw.length; i++) raw[i] = raw[i]! >= MASK_RESCALE_THRESHOLD ? 255 : 0;
}

/**
 * تحجيم القناع الخام إلى (w,h) بالضبط — نفس شكل نداء الصورة حرفياً:
 * .resize(w, h) الدقيق، النواة الافتراضية، بلا gamma ولا خيارات premultiply.
 */
async function resizeMaskRaw(sharp: SharpModule['default'], m: MaskRaw, w: number, h: number, providerId: string): Promise<MaskRaw> {
  try {
    const { data, info } = await sharp(maskRawToRgbaBuffer(m), {
      raw: { width: m.width, height: m.height, channels: 4 },
    })
      .resize(w, h)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const out = new Uint8Array(info.width * info.height);
    for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3]!;
    return { width: info.width, height: info.height, raw: out };
  } catch (e) {
    throw new AiError('AI_PROVIDER_ERROR', `MASK_RESIZE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, providerId);
  }
}

/** ترميز القناع الخام إلى PNG (دلالات ZENITH) لتسليمه لمحوّل القناع المجمد. */
async function encodeMaskPng(sharp: SharpModule['default'], m: MaskRaw, providerId: string): Promise<Uint8Array> {
  try {
    const out = await sharp(maskRawToRgbaBuffer(m), {
      raw: { width: m.width, height: m.height, channels: 4 },
    })
      .png()
      .toBuffer();
    return new Uint8Array(out);
  } catch (e) {
    throw new AiError('AI_PROVIDER_ERROR', `MASK_ENCODE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, providerId);
  }
}

/** تحجيم الصورة إلى (w,h) بالضبط وإعادة ترميزها PNG — نفس نداء القناع حرفياً. */
async function resizeImagePng(sharp: SharpModule['default'], bytes: Uint8Array, w: number, h: number, providerId: string): Promise<Uint8Array> {
  try {
    const out = await sharp(Buffer.from(bytes)).resize(w, h).png().toBuffer();
    return new Uint8Array(out);
  } catch (e) {
    throw new AiError('AI_PROVIDER_ERROR', `IMAGE_RESIZE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, providerId);
  }
}

// ---- أدوات الشبكة المشتركة (طلب واحد، فشل مصنّف، سقوف خام) ----

/** نداء fetch واحد مع تصنيف رفض الشبكة — لا Error عارية تهرب (قاعدة 4 أعلاه). */
async function fetchSafe(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  providerId: string,
): Promise<Response> {
  try {
    return await fetchImpl(url, init);
  } catch (e: unknown) {
    // نفس تصنيف openaiCompat: سبب الإلغاء Error('TIMEOUT'/'CANCELLED') من المنسّق
    const msg = String((e as Error)?.message ?? e);
    if (/timeout/i.test(msg)) throw new AiError('AI_TIMEOUT', 'timeout', true, providerId);
    if ((e as Error)?.name === 'AbortError' || /abort|cancel/i.test(msg)) {
      throw new AiError('AI_CANCELLED', 'aborted', false, providerId);
    }
    throw new AiError('AI_NETWORK', redact(msg), true, providerId);
  }
}

/** رفض HTTP غير 2xx: جسم منقّح (≤300 حرف) + تصنيف هذا الطور (Replicate أولاً) + Retry-After من الترويسة (حسم 09-20). */
function throwHttpError(res: Response, body: string, providerId: string, replicateSemantics: boolean): never {
  // توحيد الشكل: تصنيف جسم Replicate لا يحمل retryAfterMs — تصنيف HTTP هو مصدره الوحيد
  const cls: { code: AiErrorCode; retryable: boolean; retryAfterMs?: number } = replicateSemantics
    ? classifyReplicateErrorBody(body) ?? classifyInpaintHttpError(res.status, body)
    : classifyInpaintHttpError(res.status, body);
  // حسم مركزي 09-20 (عيب اصطاده H09): FR-T5-015 ومسبار V4 يطلبان احترام Retry-After —
  // الترويسة تُقرأ من الاستجابة نفسها (المصنِّف لا يراها) وتُقيَّد [0,10000] لا سالبة أبداً.
  const retryAfterMs = parseInpaintRetryAfterMs(res.headers.get('retry-after'));
  throw new AiError(cls.code, redact(body.slice(0, 300)), cls.retryable, providerId, res.status, retryAfterMs);
}

/** قراءة الخرج الخام بسقف 64MB: فحص content-length أولاً ثم الطول الفعلي. */
async function readCappedBytes(res: Response, providerId: string): Promise<Uint8Array> {
  const contentLength = res.headers.get('content-length');
  if (contentLength !== null) {
    const n = Number(contentLength);
    if (Number.isFinite(n) && n > MAX_RESPONSE_BYTES) {
      throw new AiError('AI_BAD_RESPONSE', `RESPONSE_TOO_LARGE:content-length=${n}>${MAX_RESPONSE_BYTES}`, false, providerId);
    }
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_RESPONSE_BYTES) {
    throw new AiError('AI_BAD_RESPONSE', `RESPONSE_TOO_LARGE:${buf.byteLength}>${MAX_RESPONSE_BYTES}`, false, providerId);
  }
  return new Uint8Array(buf);
}

/** هل المضيف داخل القائمة البيضاء لتنزيل خرج Replicate؟ (مساوٍ أو سابقة نطاق بنقطة) */
function replicateHostAllowed(host: string): boolean {
  return REPLICATE_DOWNLOAD_ALLOWLIST.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

/** data URI لمخرجات JSON (Replicate يستقبل الصور كـ data:base64). */
function toDataUri(bytes: Uint8Array): string {
  return `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`;
}

/** محور المدخل الموثق — المحور الفاشل مسمّى لا صامت (بوابة الصدق FR-T5-004). */
function documentedInputAxis(meta: ProviderMetadata, providerId: string): ProviderInputAxis {
  if (meta.input.status === 'not-available') {
    throw new AiError('AI_CAPABILITY_MISSING', `مزود ${meta.providerId} مرفوض هذا الطور — محاور فاشلة مسماة في السجل (input: ${meta.input.reason})`, false, providerId);
  }
  return meta.input.value;
}

/** نموذج العائلة الافتراضي عند غياب cfg.model (slug النموذج من معرف المزود المجمد). */
function familyDefaultModel(family: string, providerId: string): string | null {
  if (family === 'openai-images') return 'gpt-image-2.5-sunburst';
  if (family === 'replicate-lama' || family === 'replicate-flux-fill') return providerId;
  return null; // stability/clipdrop: لا نموذج قابل للتسمية
}

// ---- سياق الإرسال المشترك بين العائلات ----

interface FamilySendCtx {
  fetchImpl: typeof fetch;
  endpointUrl: string;
  apiKey: string;
  /** معرف صف السجل (cfg.id) — يظهر في النتيجة وفي كل AiError */
  providerId: string;
  ctx: ProviderCallContext;
  imageBytes: Uint8Array;
  convertedMask: Uint8Array;
  prompt: string;
  requestWidth: number;
  requestHeight: number;
}

// ---- العائلة 1: OpenAI images/edits (b64-json) ----

async function sendOpenAiImages(s: FamilySendCtx & { model: string }): Promise<{ bytes: Uint8Array; usage: CleaningUsage }> {
  const fd = new FormData();
  fd.append('model', s.model);
  fd.append('prompt', s.prompt);
  fd.append('size', `${s.requestWidth}x${s.requestHeight}`);
  fd.append('image', new Blob([s.imageBytes], { type: 'image/png' }));
  fd.append('mask', new Blob([s.convertedMask], { type: 'image/png' }));
  // محظورات مجمدة: لا response_format ولا markup ولا n>1 — طلب واحد بصورة واحدة
  s.ctx.log('inpaint-adapter openai-images request', {
    model: s.model,
    size: `${s.requestWidth}x${s.requestHeight}`,
    endpoint: redact(s.endpointUrl),
  });
  const res = await fetchSafe(
    s.fetchImpl,
    s.endpointUrl,
    { method: 'POST', headers: { Authorization: `Bearer ${s.apiKey}` }, body: fd, signal: s.ctx.signal },
    s.providerId,
  );
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throwHttpError(res, body, s.providerId, false);
  }
  const json = (await res.json().catch(() => {
    throw new AiError('AI_BAD_RESPONSE', 'non-json body', false, s.providerId);
  })) as { data?: { b64_json?: unknown }[]; usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { image_tokens?: number } } };
  const b64: unknown = json?.data?.[0]?.b64_json;
  if (typeof b64 !== 'string' || b64.length === 0) {
    throw new AiError('AI_BAD_RESPONSE', 'b64_json missing', false, s.providerId);
  }
  if (b64.length > MAX_B64_CHARS) {
    throw new AiError('AI_BAD_RESPONSE', `RESPONSE_TOO_LARGE:b64=${b64.length}>${MAX_B64_CHARS}`, false, s.providerId);
  }
  return {
    bytes: new Uint8Array(Buffer.from(b64, 'base64')),
    usage: {
      prompt_tokens: json?.usage?.input_tokens ?? null,
      completion_tokens: json?.usage?.output_tokens ?? null,
      image_tokens: json?.usage?.input_tokens_details?.image_tokens ?? null,
    },
  };
}

// ---- العائلة 2: Stability AI edit/inpaint (خرج خام ثابت 4MP) ----

async function sendStabilityEdit(s: FamilySendCtx): Promise<{ bytes: Uint8Array; usage: null }> {
  const fd = new FormData();
  fd.append('image', new Blob([s.imageBytes], { type: 'image/png' }));
  fd.append('mask', new Blob([s.convertedMask], { type: 'image/png' }));
  fd.append('prompt', s.prompt);
  fd.append('grow_mask', '0'); // حسم 09-12: لا تمدد القناع — ما حدده المستخدم فقط
  fd.append('output_format', 'png');
  s.ctx.log('inpaint-adapter stability-edit request', { endpoint: redact(s.endpointUrl) });
  const res = await fetchSafe(
    s.fetchImpl,
    s.endpointUrl,
    { method: 'POST', headers: { Authorization: `Bearer ${s.apiKey}`, Accept: 'image/*' }, body: fd, signal: s.ctx.signal },
    s.providerId,
  );
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throwHttpError(res, body, s.providerId, false);
  }
  return { bytes: await readCappedBytes(res, s.providerId), usage: null };
}

// ---- العائلة 3+4: Replicate LaMa / FLUX Fill (JSON + تنزيل من القائمة البيضاء) ----

async function sendReplicate(s: FamilySendCtx & { versionPin: string; promptRequired: boolean }): Promise<{ bytes: Uint8Array; usage: null }> {
  const body = {
    version: s.versionPin,
    input: {
      image: toDataUri(s.imageBytes),
      mask: toDataUri(s.convertedMask),
      // البرومبت يُرسل فقط إذا كان مطلوباً من التوثيق — لا حقول تخمينية
      ...(s.promptRequired ? { prompt: s.prompt } : {}),
    },
  };
  s.ctx.log('inpaint-adapter replicate request', { version: s.versionPin, endpoint: redact(s.endpointUrl) });
  const res = await fetchSafe(
    s.fetchImpl,
    s.endpointUrl,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${s.apiKey}`, 'Content-Type': 'application/json', Prefer: 'wait' },
      body: JSON.stringify(body),
      signal: s.ctx.signal,
    },
    s.providerId,
  );
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throwHttpError(res, errBody, s.providerId, true);
  }
  const json = (await res.json().catch(() => {
    throw new AiError('AI_BAD_RESPONSE', 'non-json body', false, s.providerId);
  })) as { output?: string | string[]; error?: unknown };
  // جسم 200 يحمل error غير فارغ ⇒ تصنيف جسم Replicate أولاً وإلا فشل مزود
  if (json?.error != null) {
    const cls = classifyReplicateErrorBody(String(json.error)) ?? { code: 'AI_PROVIDER_ERROR' as const, retryable: false };
    throw new AiError(cls.code, redact(String(json.error).slice(0, 300)), cls.retryable, s.providerId, null, null);
  }
  const outRaw: unknown = json?.output;
  const outUrl =
    typeof outRaw === 'string'
      ? outRaw
      : Array.isArray(outRaw) && typeof outRaw[0] === 'string'
        ? outRaw[0]
        : null;
  if (!outUrl) {
    throw new AiError('AI_BAD_RESPONSE', 'empty output', false, s.providerId);
  }
  return { bytes: await downloadReplicateOutput(s, outUrl), usage: null };
}

/** تنزيل خرج Replicate: https إلزامي + قائمة بيضاء للمضيف قبل النداء وبعده (redirect). */
async function downloadReplicateOutput(s: FamilySendCtx, url: string): Promise<Uint8Array> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new AiError('AI_BAD_RESPONSE', `OUTPUT_URL_INVALID:${url.slice(0, 120)}`, false, s.providerId);
  }
  if (parsed.protocol !== 'https:') {
    throw new AiError('AI_BAD_RESPONSE', `OUTPUT_URL_NOT_HTTPS:${parsed.protocol}`, false, s.providerId);
  }
  if (!replicateHostAllowed(parsed.hostname)) {
    throw new AiError('AI_BAD_RESPONSE', `OUTPUT_URL_NOT_ALLOWED:${parsed.hostname}`, false, s.providerId);
  }
  const res = await fetchSafe(s.fetchImpl, url, { signal: s.ctx.signal }, s.providerId);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throwHttpError(res, body, s.providerId, true);
  }
  // فحص ما بعد التحويل: المضيف الفعلي بعد أي redirect يجب أن يبقى داخل القائمة
  let postHost = parsed.hostname;
  try {
    if (res.url && res.url.length > 0) postHost = new URL(res.url).hostname;
  } catch {
    // res.url غير قابل للتحليل — نبقى على المضيف الأصلي المفحوص (توثيق صدق)
  }
  if (!replicateHostAllowed(postHost)) {
    throw new AiError('AI_BAD_RESPONSE', `OUTPUT_URL_NOT_ALLOWED:${postHost} (post-redirect)`, false, s.providerId);
  }
  return readCappedBytes(res, s.providerId);
}

// ---- العائلة 5: Clipdrop Cleanup (خرج خام + رصيد) ----

async function sendClipdropClean(s: FamilySendCtx): Promise<{ bytes: Uint8Array; usage: CleaningUsage }> {
  const fd = new FormData();
  fd.append('image_file', new Blob([s.imageBytes], { type: 'image/png' }));
  fd.append('mask_file', new Blob([s.convertedMask], { type: 'image/png' }));
  fd.append('mode', 'quality');
  s.ctx.log('inpaint-adapter clipdrop-clean request', { endpoint: redact(s.endpointUrl) });
  const res = await fetchSafe(
    s.fetchImpl,
    s.endpointUrl,
    { method: 'POST', headers: { 'x-api-key': s.apiKey }, body: fd, signal: s.ctx.signal },
    s.providerId,
  );
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throwHttpError(res, body, s.providerId, false);
  }
  const bytes = await readCappedBytes(res, s.providerId);
  // الرصيد المتبقي من الترويسة — 0 رصيد حقيقي يبقى 0 (لا يُبتلع بقيمة falsy)
  const creditsRaw = res.headers.get('x-remaining-credits');
  const credits = creditsRaw !== null ? parseInt(creditsRaw, 10) : NaN;
  return { bytes, usage: { remaining_credits: Number.isFinite(credits) ? credits : null } };
}

// ============================================================================
// المصنع الرئيسي — مهايئ حقيقي واحد لكل نوع من الأنواع الخمسة المجمدة
// ============================================================================

export function createInpaintingAdapterForKind(
  kind: string,
  cfg: InpaintAdapterRuntimeCfg,
  opts: InpaintAdapterOptions = {},
): InpaintingAdapter {
  // 1) خريطة النوع المجمدة: نوع السجل ⇒ {مزود، عائلة، نقطة، نقل}
  const mappingOpt = INPAINT_KIND_FAMILIES[kind];
  if (!mappingOpt) {
    throw new AiError('AI_CAPABILITY_MISSING', `نوع غير معروف للمهايئ: ${kind}`, false, cfg.id);
  }
  const metaOpt = INPAINT_PROVIDER_METADATA[mappingOpt.providerId];
  const specOpt = INPAINT_MASK_SPECS[mappingOpt.providerId];
  if (!metaOpt || !specOpt) {
    throw new AiError('AI_CAPABILITY_MISSING', 'مزود مرفوض هذا الطور — محاور فاشلة مسماة في السجل', false, cfg.id);
  }
  // التثبيت بعد البوابات: أسماء ثابتة بأنواع مستنتجة غير-اختيارية تصل آمنة إلى إغلاق
  // inpaint (تضييق البوابات أعلاه لا ينتقل تلقائياً إلى أجسام الدوال المرفوعة)
  const mapping = mappingOpt;
  const meta = metaOpt;
  const spec = specOpt;
  const policy = PROVIDER_DIMS_POLICIES[mapping.family];
  const isReplicate = mapping.family === 'replicate-lama' || mapping.family === 'replicate-flux-fill';
  // STAGE 06 · P02 (V02-2/م4): الالتقاط مؤجّل إلى وقت النداء — أي استبدال fetch في
  // الاختبارات بعد إنشاء المهايئ يُلتقط (كان الالتقاط وقت المصنع يهرب من الخناق)
  const doFetch: typeof fetch = opts.fetchImpl ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args));

  async function inpaint(req: CleaningInpaintRequest, ctx: ProviderCallContext): Promise<CleaningInpaintResult> {
    // (a) بوابة المفتاح — قبل أي عمل
    if (!cfg.apiKey) throw new AiError('AI_AUTH', 'لا مفتاح محفوظ', false, cfg.id);
    const apiKey = cfg.apiKey;

    const sharp = (await loadSharp()).default;

    // (b) بايتات الصورة: المنسّق يضمن data (cleaningInpaint يطبّع قبل النداء)؛
    //     المسار ممنوع على المهايئ — PATH_FORBIDDEN (L14/FR-T6-005)
    const imageBytes0 = await readBytesDefensive(req.image, 'IMAGE', cfg.id);

    // (c) ميتاداتا sharp: الأبعاد تطابق مرساة القناع والصيغة موثقة للمزود
    let srcW: number;
    let srcH: number;
    let srcFormat: string;
    try {
      const m = await sharp(Buffer.from(imageBytes0)).metadata();
      if (!m.width || !m.height) throw new Error(`no dims (format=${m.format ?? 'unknown'})`);
      srcW = m.width;
      srcH = m.height;
      srcFormat = m.format ?? 'unknown';
    } catch (e) {
      throw new AiError('AI_PROVIDER_ERROR', `IMAGE_DECODE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, cfg.id);
    }
    if (srcW !== req.mask.sourceWidth || srcH !== req.mask.sourceHeight) {
      throw new AiError(
        'AI_PROVIDER_ERROR',
        `IMAGE_MASK_DIMS_MISMATCH:sharp=${srcW}x${srcH}≠mask=${req.mask.sourceWidth}x${req.mask.sourceHeight}`,
        false,
        cfg.id,
      );
    }
    const input = documentedInputAxis(meta, cfg.id);
    if (!input.imageFormats.includes(srcFormat)) {
      throw new AiError('AI_PROVIDER_ERROR', `IMAGE_FORMAT_UNSUPPORTED:${srcFormat}∉[${input.imageFormats.join(',')}]`, false, cfg.id);
    }

    // (d) بايتات القناع (بدلالات ZENITH alpha255-repaint) — نفس القاعدة الدفاعية
    const maskBytes0 = await readBytesDefensive(req.mask.rasterPng, 'MASK', cfg.id);

    // (e) أبعاد القناع مقابل الصورة: رفض أو تحجيم-إلى-الصورة حسب المواصفة المجمدة
    let mask = await decodeMaskRaw(maskBytes0, cfg.id);
    if (mask.width !== srcW || mask.height !== srcH) {
      if (spec.dimsMismatch === 'reject') {
        throw new AiError('AI_PROVIDER_ERROR', `MASK_DIMS_MISMATCH:mask=${mask.width}x${mask.height},image=${srcW}x${srcH}`, false, cfg.id);
      }
      mask = await resizeMaskRaw(sharp, mask, srcW, srcH, cfg.id);
      if (spec.antiAlias === 'threshold-resmooth') thresholdInPlace(mask.raw);
      ctx.log('inpaint-adapter mask resized to image dims', { to: `${srcW}x${srcH}` });
    }

    // (f) خطة أبعاد فضاء المزوّد المجمدة P06 — بايتات القناع الخام تُغذي محفّز التقطيع
    let plan: ProviderDimsPlan;
    try {
      plan = deriveProviderDimsPlan({
        sourceWidth: srcW,
        sourceHeight: srcH,
        maskPngBytes: maskBytes0.byteLength,
        policy,
      });
    } catch (e) {
      // رفض providerSpace الصوتي (Clipdrop 16MP، نسبة OpenAI…) — رسالته العربية تُحفظ كما هي
      throw new AiError('AI_PROVIDER_ERROR', String((e as Error)?.message ?? e), false, cfg.id);
    }

    // (g) الخطط المقطّعة تُرفض هذا الطور — التقطيع الدفعي ينزل مع FR-T5-012
    if (plan.strategy === 'tiled' || plan.strategy === 'tiled-downscale') {
      throw new AiError(
        'AI_PROVIDER_ERROR',
        'طلب يتجاوز حدود المزود ويستوجب تقطيع KŌMA — يهبط مع طور التنسيق الدفعي FR-T5-012',
        false,
        cfg.id,
      );
    }

    // (h) التحجيم الموحد للخطة: الصورة والقناع بنفس نداء sharp الدقيق حرفياً
    let imageBytes = imageBytes0;
    if (plan.requestWidth !== srcW || plan.requestHeight !== srcH) {
      imageBytes = await resizeImagePng(sharp, imageBytes0, plan.requestWidth, plan.requestHeight, cfg.id);
      mask = await resizeMaskRaw(sharp, mask, plan.requestWidth, plan.requestHeight, cfg.id);
      if (spec.antiAlias === 'threshold-resmooth') thresholdInPlace(mask.raw); // التحجيم يعيد إدخال الرمادي
      ctx.log('inpaint-adapter plan resize', { from: `${srcW}x${srcH}`, to: `${plan.requestWidth}x${plan.requestHeight}` });
    }

    // (i) تحويل القناع إلى دلالة المزود عبر المحوّل المجمد — بادئاته المصنّفة تُحوَّل AiError
    const maskPng = await encodeMaskPng(sharp, mask, cfg.id);
    let convertedMask: Uint8Array;
    try {
      convertedMask = await convertMaskToProvider(maskPng, spec, { width: plan.requestWidth, height: plan.requestHeight });
    } catch (e) {
      if (e instanceof AiError) throw e;
      // MASK_DIMS_MISMATCH / MASK_DECODE_FAILED / MASK_SPEC_SEMANTICS_MISMATCH /
      // MASK_SPEC_FROM_INVALID / MASK_ENCODE_DIMS_MISMATCH — كلها فشل حتمي محلي
      throw new AiError('AI_PROVIDER_ERROR', String((e as Error)?.message ?? e), false, cfg.id);
    }

    // (j) سقف بايتات القناع المحوّل (OpenAI <4MB) — التجاوز يوجب تقطيع KŌMA
    if (spec.maxMaskBytes !== null && convertedMask.byteLength > spec.maxMaskBytes) {
      throw new AiError(
        'AI_PROVIDER_ERROR',
        `MASK_TOO_LARGE:${convertedMask.byteLength}>${spec.maxMaskBytes} — تقطيع KŌMA مطلوب (FR-T5-012)`,
        false,
        cfg.id,
      );
    }

    // (k) سقف حمولة الطلب الواحد (صورة + قناع) — ثابت KŌMA المجمد
    const payloadBytes = imageBytes.byteLength + convertedMask.byteLength;
    if (payloadBytes > KOMA_MAX_PAYLOAD_BYTES) {
      throw new AiError(
        'AI_PROVIDER_ERROR',
        `PAYLOAD_TOO_LARGE:${payloadBytes}>${KOMA_MAX_PAYLOAD_BYTES} — تقطيع KŌMA مطلوب (FR-T5-012)`,
        false,
        cfg.id,
      );
    }

    // (l) البرومبت: مطلوب ⇒ غير فارغ؛ وطوله ضمن سقف التوثيق دائماً
    if (input.promptRequired && req.prompt.trim().length === 0) {
      throw new AiError('AI_PROVIDER_ERROR', 'PROMPT_REQUIRED', false, cfg.id);
    }
    if (req.prompt.length > input.maxPromptChars) {
      throw new AiError('AI_PROVIDER_ERROR', `PROMPT_TOO_LONG:${req.prompt.length}>${input.maxPromptChars}`, false, cfg.id);
    }

    // (m) فحص بيئة النقل المتعدد الأجزاء قبل البناء — لا FormData ⇒ لا قدرة
    if (mapping.transport === 'multipart' && typeof FormData === 'undefined') {
      throw new AiError('AI_CAPABILITY_MISSING', 'FormData غير متاح في هذه البيئة', false, cfg.id);
    }

    // (n) النداء الواحد لكل عائلة — fetchImpl واحدة، إشارة المنسّق (المهلة) دائماً
    const sendCtx: FamilySendCtx = {
      fetchImpl: doFetch,
      endpointUrl: mapping.endpointUrl,
      apiKey,
      providerId: cfg.id,
      ctx,
      imageBytes,
      convertedMask,
      prompt: req.prompt,
      requestWidth: plan.requestWidth,
      requestHeight: plan.requestHeight,
    };
    let outBytes: Uint8Array;
    let usage: CleaningUsage | null;
    if (mapping.family === 'openai-images') {
      const r = await sendOpenAiImages({ ...sendCtx, model: cfg.model ?? 'gpt-image-2.5-sunburst' });
      outBytes = r.bytes;
      usage = r.usage;
    } else if (mapping.family === 'stability-edit') {
      const r = await sendStabilityEdit(sendCtx);
      outBytes = r.bytes;
      usage = r.usage;
    } else if (isReplicate) {
      if (!spec.declaration.versionPin) {
        // عقد الدلالة: versionPin إلزامي عند تعليق الدلالة على الإصدار — ارفض غير المثبت
        throw new AiError('AI_CAPABILITY_MISSING', 'إصدار النموذج غير مثبت (versionPin=null) — رفض حتمي', false, cfg.id);
      }
      const r = await sendReplicate({ ...sendCtx, versionPin: spec.declaration.versionPin, promptRequired: input.promptRequired });
      outBytes = r.bytes;
      usage = r.usage;
    } else if (mapping.family === 'clipdrop-clean') {
      const r = await sendClipdropClean(sendCtx);
      outBytes = r.bytes;
      usage = r.usage;
    } else {
      throw new AiError('AI_CAPABILITY_MISSING', `عائلة غير مدعومة في هذا الطور: ${mapping.family}`, false, cfg.id);
    }

    // (p) فك الخرج بحدود العائلة (حسم 09-11) والتحقق من أبعاد الخطة (S5-008)
    const limitInputPixels =
      mapping.family === 'openai-images'
        ? Math.ceil(3840 * 2160 * 1.2)
        : mapping.family === 'stability-edit'
          ? 5_500_000
          : Math.ceil(plan.requestWidth * plan.requestHeight * 1.2);
    let decodedW: number;
    let decodedH: number;
    let decodedFormat: string;
    try {
      const m = await sharp(Buffer.from(outBytes), { limitInputPixels }).metadata();
      if (!m.width || !m.height) throw new Error(`no dims (format=${m.format ?? 'unknown'})`);
      decodedW = m.width;
      decodedH = m.height;
      decodedFormat = m.format ?? 'unknown';
    } catch (e) {
      throw new AiError('AI_BAD_RESPONSE', `RESULT_DECODE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, cfg.id);
    }
    const verdict = validateProviderResultDims({ width: decodedW, height: decodedH }, plan, policy);
    if (!verdict.ok) {
      throw new AiError(
        'AI_BAD_RESPONSE',
        `PROVIDER_DIMS_MISMATCH:${verdict.reason}:${decodedW}x${decodedH}≠${plan.requestWidth}x${plan.requestHeight}`,
        false,
        cfg.id,
      );
    }

    // (q) الإرجاع إلى الأصل: إلزامي لـ fixed-mp (Stability دائماً) وعند اختلاف الخطة؛
    // ثم حارس ما بعد الإرجاع — أي انحراف يعني أن الإرجاع فسد لا أن المزود «تقريباً صادق»
    const mustResizeBack =
      policy.outputDims === 'fixed-mp' ||
      plan.targetWidth !== plan.requestWidth ||
      plan.targetHeight !== plan.requestHeight;
    let finalBytes = outBytes;
    if (mustResizeBack) {
      try {
        finalBytes = new Uint8Array(
          await sharp(Buffer.from(outBytes), { limitInputPixels }).resize(plan.targetWidth, plan.targetHeight).png().toBuffer(),
        );
      } catch (e) {
        throw new AiError('AI_PROVIDER_ERROR', `RESIZE_BACK_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, cfg.id);
      }
    } else if (decodedFormat !== 'png') {
      // لا إرجاع مطلوباً لكن الصيغة غير PNG — نعيد الترميز كي يصدق mimeType النتيجة
      try {
        finalBytes = new Uint8Array(await sharp(Buffer.from(outBytes), { limitInputPixels }).png().toBuffer());
      } catch (e) {
        throw new AiError('AI_PROVIDER_ERROR', `PNG_NORMALIZE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, cfg.id);
      }
    }
    const backMeta = await sharp(Buffer.from(finalBytes)).metadata();
    const back = validateResizedBackDims({ width: backMeta.width ?? 0, height: backMeta.height ?? 0 }, plan);
    if (!back.ok) {
      throw new AiError(
        'AI_BAD_RESPONSE',
        `RESIZED_BACK_DIMS_MISMATCH:${back.reason}:${backMeta.width}x${backMeta.height}≠${plan.targetWidth}x${plan.targetHeight}`,
        false,
        cfg.id,
      );
    }

    // (r) النتيجة: معرف صف السجل هو providerId (التوثيق المجمد يبقى في metadata كما هو)
    return {
      image: finalBytes,
      mimeType: 'image/png',
      width: plan.targetWidth,
      height: plan.targetHeight,
      providerId: cfg.id,
      model: cfg.model ?? familyDefaultModel(mapping.family, mapping.providerId),
      modelVersion: spec.declaration.versionPin,
      semanticsApplied: spec.declaration.semantics,
      usage,
      warnings: [],
    };
  }

  // (s) كائن المهايئ + translate للحسم 09-14 (توافق testConnection): نوع ترميم فقط —
  // لا يُساق إلى ترجمة حقيقية؛ الاختبار الحي يهبط مع طور واجهة الإعدادات.
  const adapter: InpaintingAdapter & { translate(): Promise<never> } = {
    // سجل التوثيق المجمد حرفياً — providerId هنا المعرف القانوني للمزود لا معرف صف السجل
    metadata: meta,
    maskSemantics: spec.declaration,
    converter: zenithMaskConverter,
    inpaint,
    async translate() {
      throw new AiError(
        'AI_CAPABILITY_MISSING',
        'نوع ترميم فقط — اختبار الاتصال يهبط مع طور واجهة الإعدادات (V1 عند توفر المفاتيح)',
        false,
        cfg.id,
      );
    },
  };
  return adapter;
}

// ============================================================================
// المهايئ الوهمي (الشِم الوهمي) — لا يُساق أبداً إلى mock.inpaint القديم:
// مسار هذا الطور وحده؛ النتيجة بايتات الإدخال كما هي + تحذير ملزم (§20/صف 33).
// ============================================================================

export function createMockCleaningAdapter(cfg: { id: string }): InpaintingAdapter {
  // توثيق أدنى: الوهمي ليس مزوداً — المحاور التسعة كلها not-available بمسمى صريح
  const notAvailable = () => ({ status: 'not-available' as const, reason: 'مزود وهمي — ليس مزوداً حقيقياً' });
  const meta: ProviderMetadata = {
    providerId: cfg.id,
    kind: 'mock',
    capability: 'inpainting',
    endpoint: notAvailable(),
    auth: notAvailable(),
    input: notAvailable(),
    output: notAvailable(),
    errors: notAvailable(),
    pricing: notAvailable(),
    rateLimits: notAvailable(),
    retention: notAvailable(),
    windows: notAvailable(),
  };
  const semantics: MaskSemanticsDeclaration = {
    semantics: 'alpha255-repaint',
    provenance: 'documented',
    versionPin: null,
    evidenceRef: 'zenith-internal',
  };
  const identityConverter: MaskConverter = {
    // identity: الهدف = دلالة ZENITH نفسها — التحويل الوحيد المسموح للوهمي حصراً
    async convert(zenithMaskPng) {
      return zenithMaskPng;
    },
  };

  const adapter: InpaintingAdapter & { translate(): Promise<never> } = {
    metadata: meta,
    maskSemantics: semantics,
    converter: identityConverter,
    async inpaint(req: CleaningInpaintRequest): Promise<CleaningInpaintResult> {
      // لا شبكة أبداً ولا مفتاح ولا ميزانية — فك الأبعاد فقط ثم إعادة البايتات كما دخلت
      const sharp = (await loadSharp()).default;
      const bytes = await readBytesDefensive(req.image, 'IMAGE', cfg.id);
      // STAGE 06 · P02 (V02-1/م2): تناظر الدفاع العمقي — القناع يخضع لنفس بوابة
      // bytes-only (المهايئات الحقيقية تفحص الاثنين عند :511/:540)
      void (await readBytesDefensive(req.mask.rasterPng, 'MASK', cfg.id));
      let w: number | undefined;
      let h: number | undefined;
      try {
        const m = await sharp(Buffer.from(bytes)).metadata();
        w = m.width;
        h = m.height;
      } catch (e) {
        throw new AiError('AI_BAD_RESPONSE', `MOCK_DECODE_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false, cfg.id);
      }
      if (!w || !h) {
        throw new AiError('AI_BAD_RESPONSE', 'MOCK_DECODE_FAILED:لا أبعاد قابلة للفك', false, cfg.id);
      }
      // الأبعاد المفكوكة تُردد كما هي — المستدعي (طبقة المهمة) يطابقها مع targetWidth/Height
      return {
        image: bytes,
        mimeType: req.image.mimeType ?? 'image/png',
        width: w,
        height: h,
        providerId: cfg.id,
        model: null,
        modelVersion: null,
        semanticsApplied: 'alpha255-repaint',
        usage: null,
        warnings: ['نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)'],
      };
    },
    async translate() {
      throw new AiError(
        'AI_CAPABILITY_MISSING',
        'نوع ترميم فقط — اختبار الاتصال يهبط مع طور واجهة الإعدادات (V1 عند توفر المفاتيح)',
        false,
        cfg.id,
      );
    },
  };
  return adapter;
}
