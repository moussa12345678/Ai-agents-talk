// منسّق الترميم السحابي — المسار الوحيد لأي نداء ترميم سحابي — STAGE 05 · PHASE 09
// (FR-T5-004/015/016). القوانين المجمدة لهذا الملف:
//
//  (1) بوابة الموافقة افتراضياً مغلقة: cloudInpaintAllowed الافتراضي () => false
//      (FR-T5-016) — مسار الوهمي معفى (لا شبكة ولا تكلفة).
//  (2) الميزانية احترازية: قيم غير منتهية/سالبة ⇒ رفض؛ سقف صفحة null لمزود سحابي
//      حقيقي ⇒ رفض (S5-003 — الجولة تتوقف عند السقف بحالة مهمة نظيفة).
//  (3) single-flight: القيد يُنشأ في أول السطر متزامناً قبل أي await — نداءان
//      متزامنان بمفتاح واحد = نداء شبكي واحد (FR-T5-015).
//  (4) دفتر قبل الإرسال: صف pending يُكتب قبل النداء ثم settled — المهلة تستقر
//      'settled-timeout-unsettled' (قد تكون محسبة — الثقب المتبقي الموثق؛ النداء
//      قابل للفوترة قد يكون أُنشئ لدى المزود قبل انقطاعنا).
//  (5) محاولة واحدة أبداً — لا إعادة تلقائية على مهلة نداء قابل للفوترة (بروتوكول
//      التحقق §3)؛ الإعادة الصريحة عمل المستخدم (FR-T5-011).
//  (6) الاحتواء: كل قراءة ملف عبر isPathInside(projectRoot, path) — S5-002/PL3-067.
//  (7) المهايئ يتسلم بايتات فقط — كل I/O واحتواؤه هنا.
// ============================================================================

import { readFile } from 'node:fs/promises';
import type {
  CleaningInpaintRequest,
  CleaningInpaintResult,
  CleaningUsage,
  InpaintingAdapter,
} from '@shared/contracts/cleaning';
import type { AnyAiProvider, ProviderCallContext, UsageRecord } from '@shared/contracts/ai';
import { INPAINT_ADAPTER_KINDS } from './providers/providerCapabilities';
import { createInpaintingAdapterForKind, createMockCleaningAdapter } from './providers/inpaintingAdapters';
import { AiError, redact } from './errors';
import type { UsageStore } from './gateway';
import { KIND_LABELS } from './providerRegistry';
import type { ProviderRegistry } from './providerRegistry';
import { isPathInside } from '../security/containment';

export const CLEANING_INPAINT_VERSION = 'cleaning-inpaint:v1';

// ---- دفتر النداءات (pending → settled قبل/بعد النداء الشبكي حصراً) ----

export interface CleaningCallLedgerRow {
  ledgerId: string;
  singleFlightKey: string;
  imageHash: string;
  providerId: string;
  model: string | null;
  estimatedCostUsd: number;
  status: 'pending' | 'settled-ok' | 'settled-error' | 'settled-timeout-unsettled';
  settledCostUsd: number | null;
  usage: CleaningUsage | null;
  errorCode: string | null;
  createdAt: string;
  settledAt: string | null;
}

export interface CleaningCallLedger {
  append(row: CleaningCallLedgerRow): void;
}

/** دفتر في الذاكرة — للاختبارات والتشغيل بلا قاعدة بيانات. */
export class InMemoryCleaningCallLedger implements CleaningCallLedger {
  rows: CleaningCallLedgerRow[] = [];
  append(row: CleaningCallLedgerRow): void {
    this.rows.push(row);
  }
}

export interface CleaningInpaintOptions {
  runId: string;
  projectRoot: string;
  signal?: AbortSignal;
}

export interface CleaningInpaintDeps {
  registry: ProviderRegistry;
  usage: UsageStore;
  /** دفتر النداءات — الافتراضي دفتر وحدة في الذاكرة (وحيد لكل الوحدة) */
  ledger?: CleaningCallLedger;
  /** بوابة الموافقة — الافتراضي () => false: مغلق افتراضياً (FR-T5-016) */
  cloudInpaintAllowed?: () => boolean;
  /** مهلة النداء الواحد — الافتراضي 180000ms (3 دقائق لترميم الصور الكبيرة) */
  timeoutMs?: number;
  /** مسجل منقّح — الافتراضي صمت */
  log?: (msg: string, data?: Record<string, unknown>) => void;
}

// ---- حالة الوحدة: single-flight + الدفتر الافتراضي + علم تسجيل الأنواع ----

/**
 * خريطة الطلبات الجارية حسب singleFlightKey — القيد يُنشأ متزامناً قبل أي await.
 * نداءان متزامنان بمفتاح واحد يتشاركان نفس الوعد (نفس النتيجة أو نفس الرفض).
 */
const inFlight = new Map<string, Promise<CleaningInpaintResult>>();

/** الدفتر الافتراضي (وحدة واحدة) — يبقى مُحلَّلاً للتشخيص عندما لا يحقن المستدعي دفتراً */
const DEFAULT_LEDGER = new InMemoryCleaningCallLedger();

/** علم idempotent لتسجيل أنواع المهايئات — KIND_FACTORIES في السجل عالمية للوحدة */
let inpaintKindsRegistered = false;

/** تسميات عربية للأنواع الخمسة — تُكتب في KIND_LABELS وقت التشغيل فقط (لا تحرير ملفات) */
const INPAINT_KIND_LABELS: Record<string, string> = {
  'openai-images': 'OpenAI Images/Edits (ترميم سحابي — 2.5)',
  'stability-edit': 'Stability AI Inpaint (ترميم سحابي)',
  'replicate-lama': 'Replicate LaMa (إزالة غبار/عيوب — رخيص)',
  'replicate-flux-fill': 'Replicate FLUX Fill (رسم توليدي — رخصة غير تجارية)',
  'clipdrop-clean': 'Clipdrop Cleanup (إزالة قناعية حتمية)',
};

// ---- أدوات مساعدة نقية ----

/** معرف صف استخدام بنفس صيغة البوابة — u_<time36>_<rand> */
function newUsageId(): string {
  return `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * تصنيف فشل النداء إلى AiError (نمط البوابة حرفياً): AiError تمر كما هي؛
 * /timeout/ ⇒ مهلة قابلة للإعادة (لكن لا إعادة تلقائية هنا — قانون 5)؛
 * AbortError/إلغاء ⇒ ملغاة؛ ما عداه ⇒ شبكة قابلة للإعادة.
 */
function classifyCallFailure(e: unknown, providerId: string): AiError {
  if (e instanceof AiError) return e;
  const msg = String((e as Error)?.message ?? e);
  if (/timeout/i.test(msg)) return new AiError('AI_TIMEOUT', 'timeout', true, providerId);
  if ((e as Error)?.name === 'AbortError' || /abort|cancel/i.test(msg)) {
    return new AiError('AI_CANCELLED', 'cancelled', false, providerId);
  }
  return new AiError('AI_NETWORK', redact(msg), true, providerId);
}

/**
 * قراءة محتواة (القانون 6): كل بايتات تُقرأ من القرص يجب أن تكون داخل جذر
 * المشروع — isPathInside يحل symlinks عبر realpath (PL3-177/PL3-067).
 */
async function readContained(projectRoot: string, path: string | undefined): Promise<Uint8Array> {
  if (!path) {
    throw new AiError('AI_PROVIDER_ERROR', 'BYTES_OR_PATH_REQUIRED:لا data ولا مسار — عقد الصورة/القناع مكسور', false);
  }
  if (!isPathInside(projectRoot, path)) {
    throw new AiError('AI_PROVIDER_ERROR', 'EGRESS_CONTAINMENT:المسار خارج جذر المشروع', false);
  }
  try {
    return new Uint8Array(await readFile(path));
  } catch (e) {
    throw new AiError('AI_PROVIDER_ERROR', `FILE_READ_FAILED:${String((e as Error)?.message ?? e).slice(0, 120)}`, false);
  }
}

// ---- تسجيل أنواع المهايئات في السجل (idempotent على مستوى الوحدة) ----

/**
 * تسجيل المصانع الخمسة عبر registry.registerKind + التسميات العربية في KIND_LABELS.
 * تعديل KIND_LABELS وقت تشغيل فقط (السجل المُصدَّر) — لا تحرير ملفات السجل.
 * المصنع يغلق على متغير الحلقة (النوع) ويحوّل ناتج المهايئ إلى AnyAiProvider
 * عبر as unknown as AnyAiProvider (المهايئ ليس AnyAiProvider — ملحوظة العقد المجمدة).
 */
export function ensureInpaintKindsRegistered(registry: ProviderRegistry): void {
  if (inpaintKindsRegistered) return;
  for (const kind of INPAINT_ADAPTER_KINDS) {
    registry.registerKind(kind, (cfg) => createInpaintingAdapterForKind(kind, cfg) as unknown as AnyAiProvider);
    KIND_LABELS[kind] = INPAINT_KIND_LABELS[kind] ?? kind;
  }
  inpaintKindsRegistered = true;
}

// ---- نقطة الدخول: single-flight قبل أي await (القانون 3) ----

export async function runCleaningInpaint(
  req: CleaningInpaintRequest,
  opts: CleaningInpaintOptions,
  deps: CleaningInpaintDeps,
): Promise<CleaningInpaintResult> {
  // القيد متزامن: نداءان متزامنان بمفتاح واحد = نداء شبكي واحد (FR-T5-015)
  const key = req.budget.singleFlightKey;
  const existing = inFlight.get(key);
  if (existing) {
    deps.log?.('cleaning-inpaint single-flight hit', { key });
    return existing;
  }
  // .finally يحفظ دلالات الرفض للمتشاركين ويزيل القيد عند الاستقرار (نجاحاً أو فشلاً)
  const exec = executeCleaningInpaint(req, opts, deps).finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, exec);
  return exec;
}

// ---- المنفّذ الفعلي — ترتيب الخطوات (أ…م) مُلزم وموثق أدناه ----

async function executeCleaningInpaint(
  req: CleaningInpaintRequest,
  opts: CleaningInpaintOptions,
  deps: CleaningInpaintDeps,
): Promise<CleaningInpaintResult> {
  const log = deps.log ?? (() => {});
  const ledger = deps.ledger ?? DEFAULT_LEDGER;
  const b = req.budget;

  // (أ) تحقق قيم الميزانية قبل أي حل — صفر تكلفة: غير منتهية/سالبة ⇒ رفض فوري.
  //     برمجي/إعداد خاطئ: بلا صف استخدام وبلا دفتر (الصف الحقيقي يبدأ عند (ج/ز)).
  if (!Number.isFinite(b.estimatedCostUsd) || b.estimatedCostUsd < 0 || !Number.isFinite(b.spentUsd) || b.spentUsd < 0) {
    throw new AiError('AI_BUDGET_EXCEEDED', 'قيم ميزانية غير صالحة (غير منتهية/سالبة)', false);
  }
  if (b.perPageUsd !== null && (!Number.isFinite(b.perPageUsd) || b.perPageUsd <= 0)) {
    throw new AiError('AI_BUDGET_EXCEEDED', 'سقف صفحة غير صالح', false);
  }

  // (أ+1) تسجيل أنواع المهايئات دفاعياً (idempotent) — لو نسي المستدعي الاستدعاء
  //       الصريح يظل حل المزود يجد المصانع؛ لا كلفة بعد أول استدعاء في الوحدة.
  ensureInpaintKindsRegistered(deps.registry);

  // (ب) حل المزود من السجل — لا مسار ترميم خارج resolveForCapability أبداً.
  //      فشل الحل خطأ إعدادي: بلا صف استخدام (لا مزود يُسأل عنه).
  const resolve = await deps.registry.resolveForCapability('inpainting');
  if (!resolve) {
    throw new AiError('AI_CAPABILITY_MISSING', 'لا مزود ترميم مفعّل', false);
  }
  const providerId = resolve.info.id;
  log('cleaning-inpaint resolved', { provider: redact(providerId), kind: resolve.cfg.kind, runId: opts.runId });

  // (ج) المهايئ: الوهمي معفى من البوابات (لا شبكة/تكلفة)؛ الحقيقي من مصنع هذا
  //     الطور حصراً — نوع لا يعرفه المهايئ (مثل openai-compat) يُرفض صوتاً عالياً
  //     من داخل createInpaintingAdapterForKind (قانون المسار الوحيد).
  const isMock = resolve.cfg.kind === 'mock';
  const adapter: InpaintingAdapter = isMock
    ? createMockCleaningAdapter({ id: providerId })
    : createInpaintingAdapterForKind(resolve.cfg.kind, {
        id: resolve.cfg.id,
        baseUrl: resolve.cfg.baseUrl,
        model: resolve.cfg.model,
        apiKey: resolve.cfg.apiKey,
      });
  // حارس دفاعي: أي مصنع مستقبلي يجب أن يحقق عقد المهايئ قبل النداء
  if (!isMock && typeof adapter.inpaint !== 'function') {
    throw new AiError('AI_CAPABILITY_MISSING', `المزود ${providerId} لا يحقق عقد المهايئ`, false, providerId);
  }

  // صف استخدام blocked مشترك لبوابات الرفض (د/هـ أدناه حصراً): البوابة تُغلق قبل
  // أي نداء — images من الطلب (الطلب موجود دائماً بعد single-flight) وبلا تكلفة.
  const recordBlocked = (): void => {
    const rec: UsageRecord = {
      id: newUsageId(),
      runId: opts.runId,
      providerId,
      capability: 'inpainting',
      status: 'blocked',
      latencyMs: 0,
      segments: 0,
      inTokens: null,
      outTokens: null,
      images: req.image ? 1 : 0,
      costUsd: null,
      createdAt: new Date().toISOString(),
    };
    deps.usage.record(rec);
    log('cleaning-inpaint blocked', { provider: redact(providerId), code: rec.status });
  };

  // (د) بوابة الموافقة — مغلقة افتراضياً (FR-T5-016)؛ الوهمي معفى (لا سحابة).
  if (!isMock && !(deps.cloudInpaintAllowed?.() ?? false)) {
    recordBlocked();
    throw new AiError('AI_CAPABILITY_MISSING', 'صلاحية الترميم السحابي غير مفعّلة — تتطلب تفعيلاً صريحاً (FR-T5-016)', false, providerId);
  }

  // (هـ) سقف الميزانية الاحترازي (S5-003): بلا سقف صفحة لمزود حقيقي ⇒ رفض؛
  //      السقف مستهلك ⇒ رفض — الجولة تتوقف بحالة نظيفة قابلة للاستئناف.
  if (!isMock) {
    if (b.perPageUsd === null) {
      recordBlocked();
      throw new AiError('AI_BUDGET_EXCEEDED', 'لا سقف ميزانية مضبوط — الرفض الاحترازي (S5-003)', false, providerId);
    }
    if (b.spentUsd + b.estimatedCostUsd > b.perPageUsd) {
      recordBlocked();
      throw new AiError(
        'AI_BUDGET_EXCEEDED',
        `سقف الصفحة ${b.perPageUsd}$ مستهلك (صرف=${b.spentUsd}+تقدير=${b.estimatedCostUsd})`,
        false,
        providerId,
      );
    }
  }

  // (و) الاحتواء والبايتات (القانون 6/7): data تُمرر كما هي؛ المسار يُقرأ عبر
  //     isPathInside حصراً — ثم يُبنى طلب مُطبَّع يحمل بايتات فقط للمهايئ.
  const imageBytes = req.image.data ?? (await readContained(opts.projectRoot, req.image.path));
  const maskBytes = req.mask.rasterPng.data ?? (await readContained(opts.projectRoot, req.mask.rasterPng.path));
  const normalizedReq: CleaningInpaintRequest = {
    ...req,
    image: { data: imageBytes, mimeType: req.image.mimeType ?? 'image/png' },
    mask: { ...req.mask, rasterPng: { data: maskBytes, mimeType: 'image/png' } },
  };

  // (ز) الدفتر قبل الإرسال (القانون 4): صف pending يُكتب قبل النداء — كل رفض
  //     قبل هذه النقطة (أ…و) لا صف له (لم يُرسل شيء بعد). المهلة تستقر أدناه
  //     'settled-timeout-unsettled' (قد تكون محسبة — الثقب الموثق).
  const createdAt = new Date().toISOString();
  ledger.append({
    ledgerId: b.ledgerId,
    singleFlightKey: b.singleFlightKey,
    imageHash: req.mask.imageHash,
    providerId,
    model: resolve.cfg.model,
    estimatedCostUsd: b.estimatedCostUsd,
    status: 'pending',
    settledCostUsd: null,
    usage: null,
    errorCode: null,
    createdAt,
    settledAt: null,
  });

  // (ح) المهلة والإلغاء: مؤقت واحد يُلغي إشارة النداء؛ إشارة المستدعي الخارجية
  //     تُرحَّل إلى نفس المتحكم (نمط البوابة حرفياً — سبب الإلغاء Error مسمّى).
  const timeoutMs = deps.timeoutMs ?? 180000;
  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(new Error('TIMEOUT')), timeoutMs);
  const onOuterAbort = () => timeoutCtrl.abort(new Error('CANCELLED'));
  if (opts.signal) {
    if (opts.signal.aborted) onOuterAbort();
    else opts.signal.addEventListener('abort', onOuterAbort, { once: true });
  }
  const ctx: ProviderCallContext = { signal: timeoutCtrl.signal, log };

  // (ط) النداء الواحد — محاولة واحدة أبداً (القانون 5): لا إعادة تلقائية على مهلة
  //     نداء قابل للفوترة؛ الإعادة الصريحة عمل المستخدم (FR-T5-011).
  const t0 = Date.now();
  let result: CleaningInpaintResult | null = null;
  let failure: AiError | null = null;
  let settlement: 'settled-ok' | 'settled-error' | 'settled-timeout-unsettled' = 'settled-ok';
  try {
    // إشارة ملغاة مسبقاً لا يجوز تجاوزها (مراجعة R2 للبوابة) — قبل النداء مباشرة
    if (opts.signal?.aborted) {
      throw new AiError('AI_CANCELLED', 'cancelled before call', false, providerId);
    }
    result = await adapter.inpaint(normalizedReq, ctx);
  } catch (e) {
    failure = classifyCallFailure(e, providerId);
    // المهلة تستقر غير محسومة: النداء قابل للفوترة وقد يكون نُفّذ لدى المزود
    settlement = failure.code === 'AI_TIMEOUT' ? 'settled-timeout-unsettled' : 'settled-error';
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onOuterAbort);
  }
  const latencyMs = Date.now() - t0;

  // (ي) استقرار الدفتر: صف settled بنفس ledgerId — التكلفة من الخدمة إن وُجدت،
  //     وخطأ المهلة يبقى settledCostUsd=null (غير محسومة المصير).
  ledger.append({
    ledgerId: b.ledgerId,
    singleFlightKey: b.singleFlightKey,
    imageHash: req.mask.imageHash,
    providerId,
    model: resolve.cfg.model,
    estimatedCostUsd: b.estimatedCostUsd,
    status: settlement,
    settledCostUsd: result?.usage?.cost ?? null,
    usage: result?.usage ?? null,
    errorCode: failure?.code ?? null,
    createdAt,
    settledAt: new Date().toISOString(),
  });

  // (ك) صف الاستخدام — نفس منطق البوابة: تكلفة الخادم تتفوق؛ وإلا التسعير المحلي
  //     للنجاح حصراً (لا تقديرات وهمية تحمّل الميزانية تكاليف لم تُحسب — PL3-086).
  const usageStatus: UsageRecord['status'] = settlement === 'settled-ok' ? 'ok' : 'error';
  let costUsd: number | null = null;
  const serverCost = result?.usage?.cost;
  if (typeof serverCost === 'number' && Number.isFinite(serverCost) && serverCost >= 0) {
    costUsd = serverCost;
  } else if (usageStatus === 'ok' && resolve.cfg.pricing?.['inpainting'] != null) {
    costUsd = resolve.cfg.pricing['inpainting']!;
  }
  deps.usage.record({
    id: newUsageId(),
    runId: opts.runId,
    providerId,
    capability: 'inpainting',
    status: usageStatus,
    latencyMs,
    segments: 0,
    inTokens: result?.usage?.prompt_tokens ?? null,
    outTokens: result?.usage?.completion_tokens ?? null,
    images: 1,
    costUsd,
    createdAt: new Date().toISOString(),
  });

  // (ل) الفشل يُرمى بعد الاستقرار والتسجيل — كلا المتشاركين في single-flight
  //     يتلقّيان نفس الرفض.
  if (failure) {
    log('cleaning-inpaint failed', { provider: redact(providerId), code: failure.code, settlement });
    throw failure;
  }
  if (!result) {
    // مسار مستحيل (لا نتيجة ولا فشل) — حارس صدق دفاعي لا يُختبر
    throw new AiError('AI_PROVIDER_ERROR', 'لا نتيجة ولا فشل — مسار مستحيل', false, providerId);
  }

  // (م) الوهمي: النتيجة تمر كما هي — تحذير «نتيجة وهمية» ملزم من المهايئ الوهمي
  //     ولا يُنزع أبداً (§20/صف 33)؛ الحقيقي: تمرير نظيف بلا تحذيرات مصطنعة.
  //     مطابقة width/height مع targetWidth/Height مسؤولية المستدعي (عقد النتيجة).
  if (isMock) {
    log('cleaning-inpaint mock passthrough', { provider: redact(providerId), warnings: result.warnings.length });
  } else {
    log('cleaning-inpaint ok', { provider: redact(providerId), latencyMs, costUsd });
  }
  return result;
}
