// AI Gateway — المسار الوحيد لكل استدلال AI: مهلة + إعادة محاولة + ميزانية + استخدام + إلغاء (PHASE 19)
import type {
  AiCapability,
  ProviderInfo,
  UsageRecord,
  AnyAiProvider,
} from '@shared/contracts/ai';
import { AiError, redact } from './errors';
import type { ProviderRegistry } from './providerRegistry';
import type { ChapterBudgetAuthority } from './chapterBudget';

export interface UsageStore {
  record(u: UsageRecord): void;
  sum(runId: string): { requests: number; costUsd: number; images: number };
}

export interface GatewayOptions {
  runId: string;
  signal?: AbortSignal;
}

export interface GatewayConfig {
  timeoutMs: number; // 60s افتراضياً
  maxAttempts: number; // 3
  budgetUsd: number | null;
  maxRequestsPerRun: number | null;
}

export type GatewayLogger = (msg: string, data?: Record<string, unknown>) => void;

export class AiGateway {
  private callCounters = new Map<string, { requests: number; costUsd: number; images: number }>();

  constructor(
    private registry: ProviderRegistry,
    private usage: UsageStore,
    private config: GatewayConfig = { timeoutMs: 60000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null },
    private log: GatewayLogger = () => {},
    private sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
    private budget: ChapterBudgetAuthority | null = null,
  ) {}

  setConfig(patch: Partial<GatewayConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  /** STAGE 06 · PHASE 06 (FR-T6-016): توصيل سلطة ميزانية الفصل — الاختبارات
   *  القائمة تبني البوابة بلا سلطة فتبقى على سلوكها؛ الإنتاج يوصلها (ipc.ts). */
  setBudgetAuthority(budget: ChapterBudgetAuthority): void {
    this.budget = budget;
  }

  private counters(runId: string) {
    let c = this.callCounters.get(runId);
    if (!c) {
      c = { requests: 0, costUsd: 0, images: 0 };
      this.callCounters.set(runId, c);
    }
    return c;
  }

  /** إجمالي الاستخدام للجولة الحالية — من العدّاد الحي فقط (المخزن للتاريخ/الواجهة، والعدّان مقياس الجولة) */
  runUsage(runId: string): { requests: number; costUsd: number; images: number } {
    return { ...this.counters(runId) };
  }

  private assertBudget(runId: string): void {
    const u = this.runUsage(runId);
    if (this.config.maxRequestsPerRun !== null && u.requests >= this.config.maxRequestsPerRun) {
      throw new AiError('AI_BUDGET_EXCEEDED', `requests cap ${u.requests}/${this.config.maxRequestsPerRun}`, false);
    }
    if (this.config.budgetUsd !== null && u.costUsd >= this.config.budgetUsd) {
      throw new AiError('AI_BUDGET_EXCEEDED', `budget cap $${u.costUsd.toFixed(2)}/${this.config.budgetUsd}`, false);
    }
  }

  private static capabilityMethod(capability: AiCapability): keyof AnyAiProvider {
    switch (capability) {
      case 'detection': return 'detect';
      case 'ocr': return 'recognize';
      case 'translation': return 'translate';
      case 'inpainting': return 'inpaint';
      case 'context': return 'analyze';
      case 'vision-qc': return 'inspect';
    }
  }

  /**
   * نداء موحد: budget → حل المزود → مهلة+إلغاء → إعادة محاولة (Retry-After/backoff) → استخدام.
   * كل الاستثناءات تخرج AiError موحّدة.
   */
  async call<C extends AiCapability>(
    capability: C,
    request: any,
    opts: GatewayOptions = { runId: 'adhoc' },
  ): Promise<any> {
    const runId = opts.runId;
    const method = AiGateway.capabilityMethod(capability) as string;
    this.log(`gateway.call ${capability}`, { runId });

    // 1) الميزانية قبل أي شيء
    this.assertBudget(runId);

    // 2) حل المزود
    const resolved = await this.registry.resolveForCapability(capability);
    if (!resolved) {
      throw new AiError('AI_CAPABILITY_MISSING', capability, false);
    }
    const { info, provider, cfg } = resolved;
    if (info.production === false) {
      this.log('gateway: USING MOCK PROVIDER (non-production)', { provider: info.id });
    }
    const fn = (provider as any)[method];
    if (typeof fn !== 'function') {
      throw new AiError('AI_CAPABILITY_MISSING', `${info.id} lacks ${method}`, false, info.id);
    }

    // STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): إعفاء الوهمي بقائمة أنواع
    // مغلقة (مرآة cleaningInpaint:207 — kind هو الذي يحدد المصنع أي السلوك، لا
    // علم production القابل للكذب). المزود الحقيقي بلا تسعير ⇒ تعذر تقدير
    // المحاولة ⇒ رفض مصنّف قبل الشبكة (مرآة قانون القيم (أ) في السلم نفسه).
    const isMock = resolved.cfg.kind === 'mock';
    let estimateUsd: number | null = null;
    if (this.budget && !isMock) {
      const unit = cfg.pricing?.[capability as string];
      if (typeof unit !== 'number' || !Number.isFinite(unit) || unit < 0) {
        this.recordBlocked(runId, info, capability, request);
        throw new AiError(
          'AI_BUDGET_EXCEEDED',
          `المزود ${info.id} بلا تسعير للقدرة ${capability} — تعذر تقدير المحاولة — الرفض قبل الشبكة (FR-T6-016)`,
          false,
          info.id,
        );
      }
      const segs = Array.isArray(request?.segments) ? request.segments.length : Array.isArray(request?.regions) ? request.regions.length : 0;
      const imgs = request?.image ? 1 : 0;
      estimateUsd = unit * Math.max(1, segs || imgs);
    }

    // 3) المحاولة مع المهلة/الإلغاء/الإعادة
    let attempt = 0;
    let lastErr: AiError | null = null;
    while (attempt < this.config.maxAttempts) {
      attempt++;
      // مراجعة R2: إشارة ملغاة مسبقاً (قبل الإرفاق/أثناء backoff) لا يجوز تجاوزها
      if (opts.signal?.aborted) {
        throw new AiError('AI_CANCELLED', 'cancelled before attempt', false, null);
      }
      // P20/PL3-086: فحص الميزانية قبل كل محاولة (كان قبل النداء الأول فقط — المحاولة الأخيرة تتجاوز)
      this.assertBudget(runId);
      // STAGE 06 · PHASE 06 (FR-T6-016): الحجز الذرّي المتزامن قبل كل محاولة مدفوعة —
      // فحص التجميع الفصلي (settled + pending + unsettled عبر كل runIds الفصل) ثم
      // إدراج التقدير في معاملة واحدة قبل أي await (سدّ سباق التزامن — سابقة S6-AA).
      // الرفض يوثّق صف blocked (مرآة recordBlocked في cleaningInpaint:223-240).
      let reservation: string | null = null;
      if (this.budget && !isMock && estimateUsd !== null) {
        try {
          reservation = this.budget.authorizeAndReserve(runId, capability, estimateUsd);
        } catch (e) {
          this.recordBlocked(runId, info, capability, request);
          throw e;
        }
      }
      const timeoutCtrl = new AbortController();
      const timer = setTimeout(() => timeoutCtrl.abort(new Error('TIMEOUT')), this.config.timeoutMs);
      const onOuterAbort = () => timeoutCtrl.abort(new Error('CANCELLED'));
      opts.signal?.addEventListener('abort', onOuterAbort, { once: true });
      const t0 = Date.now();
      try {
        const result = await fn.call(provider, request, {
          signal: timeoutCtrl.signal,
          log: (m: string, d?: Record<string, unknown>) => this.log(m, d),
        });
        const latency = Date.now() - t0;
        this.recordUsage(runId, info, capability, 'ok', latency, request, result, cfg.pricing);
        // STAGE 06 · PHASE 06 (FR-T6-016): نجاح ⇒ إخلاء الحجز — الكلفة الفعلية
        // استقرت في صف الاستخدام (مصدر التجميع settled) فلا ازدواج مع التقدير
        if (reservation) this.budget?.settle(reservation, 'release');
        return result;
      } catch (e: any) {
        const latency = Date.now() - t0;
        const aiErr =
          e instanceof AiError
            ? e
            : /timeout/i.test(String(e?.message))
              ? new AiError('AI_TIMEOUT', 'timeout', true, info.id)
              : e?.name === 'AbortError' || /abort|cancel/i.test(String(e?.message))
                ? new AiError('AI_CANCELLED', 'cancelled', false, info.id)
                : new AiError('AI_NETWORK', String(e?.message ?? e), true, info.id);
        if (aiErr.code === 'AI_CANCELLED') {
          this.recordUsage(runId, info, capability, 'blocked', latency, request, null, cfg.pricing);
          // STAGE 06 · PHASE 06: إلغاء المستخدم ⇒ إخلاء الحجز (مرآة cleaningInpaint —
          // الإلغاء blocked بلا كلفة؛ الثقب الموثق نفسه: قد تكون أُرسلت وفُوترت)
          if (reservation) this.budget?.settle(reservation, 'release');
          throw aiErr;
        }
        lastErr = aiErr;
        this.recordUsage(runId, info, capability, 'error', latency, request, null, cfg.pricing);
        // STAGE 06 · PHASE 06 (FR-T6-016 · FR-T5-011): مهلة نداء قابل للفوترة على
        // مزود حقيقي ⇒ محاولة واحدة لا إعادة عمياء (مرآة cleaningInpaint:309-328)؛
        // تقدير المحاولة يتحول ديناً دائماً (settled-timeout-unsettled — قد تكون
        // محسوبة لدى المزود) فأي محاولة لاحقة تعيد الفحص داخل السقف المشترك حصراً
        if (reservation) this.budget?.settle(reservation, aiErr.code === 'AI_TIMEOUT' ? 'charge-timeout' : 'release');
        if (aiErr.code === 'AI_TIMEOUT' && !isMock) throw aiErr;
        if (!aiErr.retryable || attempt >= this.config.maxAttempts) throw aiErr;
        const delay = aiErr.retryAfterMs ?? Math.min(1000 * 2 ** (attempt - 1), 8000);
        this.log(`gateway retry ${capability} after ${delay}ms (attempt ${attempt})`, {
          provider: info.id,
          code: aiErr.code,
        });
        // P20/PL3-032b: الانتظار بين المحاولات يحترم إشارة الإلغاء (كان ينام كامل Retry-After بعد إلغاء المستخدم)
        await this.sleepCancellable(delay, opts.signal);
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener('abort', onOuterAbort);
      }
    }
    throw lastErr ?? new AiError('AI_PROVIDER_ERROR', 'unreachable', false, info.id);
  }

  private sleepCancellable(ms: number, signal?: AbortSignal): Promise<void> {
    if (!signal) return this.sleep(ms);
    return new Promise<void>((resolveSleep, reject) => {
      const t = setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolveSleep();
      }, ms);
      const onAbort = () => {
        clearTimeout(t);
        reject(new AiError('AI_CANCELLED', 'cancelled during backoff', false, null));
      };
      if (signal.aborted) {
        clearTimeout(t);
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  /** صف رفض بوابة الفصل — مرآة recordBlocked في cleaningInpaint:223-240:
   *  بلا كلفة وبلا عدّاد جولة، قبل الرمي مباشرة (الرفض يوثَّق لا يصمت). */
  private recordBlocked(runId: string, info: ProviderInfo, capability: AiCapability, request: any): void {
    const segments = Array.isArray(request?.segments) ? request.segments.length : Array.isArray(request?.regions) ? request.regions.length : 0;
    const images = request?.image ? 1 : 0;
    this.usage.record({
      id: `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      runId,
      providerId: info.id,
      capability,
      status: 'blocked',
      latencyMs: 0,
      segments,
      inTokens: null,
      outTokens: null,
      images,
      costUsd: null,
      createdAt: new Date().toISOString(),
    });
    this.log('gateway: chapter-budget blocked', { runId, provider: redact(info.id), capability });
  }

  private recordUsage(
    runId: string,
    info: ProviderInfo,
    capability: AiCapability,
    status: UsageRecord['status'],
    latencyMs: number,
    request: any,
    result: any,
    pricing: Record<string, number> | null,
  ): void {
    const segments = Array.isArray(request?.segments) ? request.segments.length : Array.isArray(request?.regions) ? request.regions.length : 0;
    const images = request?.image ? 1 : 0;
    let costUsd: number | null = null;
    // P20/PL3-151: تكلفة الخادم (OpenRouter usage.cost) تتفوق على الحساب المحلي إن وُجدت
    const serverCost = result?.usage?.cost;
    if (typeof serverCost === 'number' && Number.isFinite(serverCost) && serverCost >= 0) {
      costUsd = serverCost;
    } else if (status === 'ok' && pricing && pricing[capability] != null) {
      // P20-R2/PL3-086 (مراجعة مستقلة): تقدير التسعير المحلي للمحاولات الفاشلة/الملغاة
      // كان يحمّل الميزانية تكاليف وهمية (503×2 → $1.20 لم تُحسب فعلياً!) — التقدير للنجاح فقط
      const unit = pricing[capability]!;
      costUsd = unit * Math.max(1, segments || images);
    }
    const rec: UsageRecord = {
      id: `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      runId,
      providerId: info.id,
      capability,
      status,
      latencyMs,
      segments,
      inTokens: result?.usage?.prompt_tokens ?? null,
      outTokens: result?.usage?.completion_tokens ?? null,
      images,
      costUsd,
      createdAt: new Date().toISOString(),
    };
    this.usage.record(rec);
    const c = this.counters(runId);
    c.requests++;
    c.images += images;
    if (rec.costUsd != null) c.costUsd += rec.costUsd;
    this.log('usage recorded', { runId, provider: redact(info.id), capability, status, costUsd });
  }
}

/** مخزن استخدام في الذاكرة — للاختبارات */
export class InMemoryUsageStore implements UsageStore {
  rows: UsageRecord[] = [];
  record(u: UsageRecord): void {
    this.rows.push(u);
  }
  sum(runId: string): { requests: number; costUsd: number; images: number } {
    const rs = this.rows.filter((r) => r.runId === runId);
    return {
      requests: rs.length,
      costUsd: rs.reduce((s, r) => s + (r.costUsd ?? 0), 0),
      images: rs.reduce((s, r) => s + r.images, 0),
    };
  }
}
