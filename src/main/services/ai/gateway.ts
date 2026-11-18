// AI Gateway — المسار الوحيد لكل استدلال AI: مهلة + إعادة محاولة + ميزانية + استخدام + إلغاء (PHASE 19)
import type {
  AiCapability,
  ProviderInfo,
  UsageRecord,
  AnyAiProvider,
} from '@shared/contracts/ai';
import { AiError, redact } from './errors';
import type { ProviderRegistry } from './providerRegistry';

export interface UsageStore {
  record(u: UsageRecord): void;
  sum(runId: string): { requests: number; costUsd: number; images: number };
}

export interface GatewayOptions {
  runId: string;
  signal?: AbortSignal;
  /** STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): نطاق ميزانية الفصل — عند
   *  حضوره تُطبَّق أحكام L10 على النداء: تجميع السقف الفصلي عبر كل runIds
   *  الفصل (job:* + agent:*) مع تقديرات pending، وإعادة فحص قبل كل محاولة
   *  مدفوعة، ورفض احترازي قبل الشبكة عند سقف null بمزود حقيقي (مرآة S5-003).
   *  غيابه يُبقي سلوك runId المفرد السابق بايت-بايت (كل العقود والاختبارات
   *  القائمة تمرر {runId, signal?} حصراً). */
  budgetScope?: string;
}

export interface GatewayConfig {
  timeoutMs: number; // 60s افتراضياً
  maxAttempts: number; // 3
  budgetUsd: number | null;
  maxRequestsPerRun: number | null;
  /** STAGE 06 · PHASE 06 (FR-T6-016 · L10): سقف ميزانية الفصل بالدولار —
   *  اختياري الاتحاد لموافقة كل حروف config القائمة؛ null/غياب مع مسار
   *  سحابي حقيقي (production) وbudgetScope ⇒ رفض احترازي قبل الشبكة.
   *  عمره عمر الإعدادات (يعبر setConfig) مثل budgetUsd تماماً. */
  chapterBudgetUsd?: number | null;
}

export type GatewayLogger = (msg: string, data?: Record<string, unknown>) => void;

export class AiGateway {
  private callCounters = new Map<string, { requests: number; costUsd: number; images: number }>();

  /** STAGE 06 · PHASE 06 (FR-T6-016 · S6-O): عدادات ميزانية الفصل — تجميع حي
   *  عبر كل runIds الفصل (job:* + agent:*) في نطاق واحد، مع تقديرات pending
   *  للنداءات الطائرة (الحجز قبل الإرسال والتسوية بعد العودة — مرآة دفتر
   *  pending→settled في FR-T5-015). عمرها عمر العملية مثل callCounters
   *  القائمة (لا تُصفّر أبداً)؛ api_usage يبقى التاريخ/الواجهة كما كان. */
  private chapterCounters = new Map<
    string,
    { requests: number; costUsd: number; pendingRequests: number; pendingCostUsd: number }
  >();

  constructor(
    private registry: ProviderRegistry,
    private usage: UsageStore,
    private config: GatewayConfig = { timeoutMs: 60000, maxAttempts: 3, budgetUsd: null, maxRequestsPerRun: null },
    private log: GatewayLogger = () => {},
    private sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  setConfig(patch: Partial<GatewayConfig>): void {
    this.config = { ...this.config, ...patch };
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

  // ---- STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): قانون ميزانية الفصل ----

  private chapterEntry(scope: string): { requests: number; costUsd: number; pendingRequests: number; pendingCostUsd: number } {
    let c = this.chapterCounters.get(scope);
    if (!c) {
      c = { requests: 0, costUsd: 0, pendingRequests: 0, pendingCostUsd: 0 };
      this.chapterCounters.set(scope, c);
    }
    return c;
  }

  /** تجميع الفصل الحي (مع تقديرات pending) — للفحص المسبق من المتصلين وللشهود.
   *  قراءة نقية لا تُنشئ عدّاداً (بخلاف chapterEntry). */
  chapterUsage(scope: string): { requests: number; costUsd: number; pendingRequests: number; pendingCostUsd: number } {
    const c = this.chapterCounters.get(scope);
    return {
      requests: c?.requests ?? 0,
      costUsd: c?.costUsd ?? 0,
      pendingRequests: c?.pendingRequests ?? 0,
      pendingCostUsd: c?.pendingCostUsd ?? 0,
    };
  }

  /** L10: سقف الفصل — الفحص يشمل تقديرات pending (النداءات الطائرة) فلا يجتاز
   *  نداءان متوازيان السقفَ كلٌّ بمفرده. سقف null لا يُحسم هنا بل بعد حل
   *  المزود (فحص production — مرآة S5-003 الحرفية). رسالة الرفض تحمل
   *  البادئة المصنّفة CHAPTER_BUDGET_EXHAUSTED (عقد التمييز في المنسق/الوكيل —
   *  مقيد هناك بالصنف والكود مع البادئة فلا يُزوَّر من نص مزود).
   *  تمايز التسجيل مقصود وموثق: هذا الرفض لا يسجل صف blocked — مرآة
   *  assertBudget القائمة التي لم تسجل قط؛ التسجيل حكر على رفض fail-closed
   *  (recordChapterBlocked أدناه). سقف سالب يرفض كل نداء فصلي (اتجاه
   *  fail-closed — مرآة budgetUsd القائم). */
  private assertChapterBudget(scope: string): void {
    const cap = this.config.chapterBudgetUsd ?? null;
    if (cap === null) return;
    const u = this.chapterUsage(scope);
    const total = u.costUsd + u.pendingCostUsd;
    if (total >= cap) {
      throw new AiError(
        'AI_BUDGET_EXCEEDED',
        `CHAPTER_BUDGET_EXHAUSTED: سقف ميزانية الفصل $${total.toFixed(2)}/${cap} مستهلك (${scope}) — الشبكة متوقفة عند الرفض`,
        false,
      );
    }
  }

  /** حجز pending قبل الإرسال حصراً — كل رفض يسبق الحجز بلا أثر على العدادات */
  private reserveChapter(scope: string, est: number): void {
    const c = this.chapterEntry(scope);
    c.pendingRequests++;
    c.pendingCostUsd += est;
  }

  /** تسوية الحجز بعد عودة المحاولة — عقود التسوية الأربعة:
   *  ok: تحرير التقدير + عدّاد فعلي (serverCost أو التقدير المحلي نفسه)
   *  error عادي (503/شبكة): تحرير التقدير + طلب بلا كلفة (لم تُنفَّذ خدمياً)
   *  timeout محتمل الفوترة: التقدير يبقى ملتزماً في costUsd — حجز محافظ إلى
   *    الأبد (قد فُوترت خدمياً ولا تسوية لاحقة هنا؛ مرآة settled-timeout-
   *    unsettled في FR-T5-015) — موثق كقيد في سجل العيوب
   *  blocked (إلغاء أثناء الطيران): تحرير التقدير + طلب (المحاولة وقعت فعلاً) */
  private settleChapter(
    scope: string,
    est: number,
    outcome: 'ok' | 'error' | 'timeout' | 'blocked',
    actualCost: number | null,
  ): void {
    const c = this.chapterEntry(scope);
    c.pendingRequests = Math.max(0, c.pendingRequests - 1);
    c.pendingCostUsd = Math.max(0, c.pendingCostUsd - est);
    c.requests++;
    if (outcome === 'ok') c.costUsd += actualCost ?? est;
    else if (outcome === 'timeout') c.costUsd += est;
  }

  /** صف استخدام blocked لرفض ميزانية الفصل — يوثّق الرفض في المتجر/الواجهة
   *  بلا أي عدّاد (الرفض لم يفتح الشبكة أصلاً) — مرآة recordBlocked في S5-003
   *  (مع images: req.image ? 1 : 0 كالمرآة). إصلاح مركزي 1 (W2-J/م10ب):
   *  التسجيل أفضل-جهد — رميٌّ من متجر الاستخدام لا يستبدل الصنف المرسل أبداً */
  private recordChapterBlocked(
    runId: string,
    info: ProviderInfo,
    capability: AiCapability,
    request: any,
    message: string,
  ): void {
    try {
      this.usage.record({
        id: `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        runId,
        providerId: info.id,
        capability,
        status: 'blocked',
        latencyMs: 0,
        segments: 0,
        inTokens: null,
        outTokens: null,
        images: request?.image ? 1 : 0,
        costUsd: null,
        createdAt: new Date().toISOString(),
      });
    } catch {
      /* صف المراقبة أفضل-جهد — الرفض المصنف يرمى مهما حدث */
    }
    this.log('chapter budget blocked', { runId, provider: redact(info.id), capability, reason: message });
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
    // STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): نطاق ميزانية الفصل — عند
    // حضوره تُطبَّق أحكام L10 (تجميع عبر runIds + pending + إعادة فحص قبل كل
    // محاولة مدفوعة + fail-closed عند سقف null بمزود حقيقي)؛ غيابه = سلوك
    // runId المفرد السابق بايت-بايت
    const scope = opts.budgetScope ?? null;
    const method = AiGateway.capabilityMethod(capability) as string;
    this.log(`gateway.call ${capability}`, { runId });

    // 1) الميزانية قبل أي شيء
    this.assertBudget(runId);
    // FR-T6-016 (أ/و): سقف الفصل يُفحص قبل حل المزود — التشغيلة فوق السقف
    // تُرفض مبكراً بصفر عمل؛ السقف null يُحسم بعد الحل (فحص production)
    if (scope) this.assertChapterBudget(scope);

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

    // STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O — مرآة S5-003 حرفياً):
    // مسار سحابي حقيقي (production) + سقف فصل null ⇒ رفض قبل الشبكة وقبل أي
    // محاولة. resolveForCapability بلا شبكة أصلاً (DB+Vault فقط) فالرفض هنا
    // يسبق أي fetch قطعاً — البادئة المصنّفة CHAPTER_BUDGET_REQUIRED هي عقد
    // التمييز في المنسق/الوكيل. المزود الوهمي (production=false) معفى — كل
    // أرضيات mock الحية (الإشراف/Mode B/الاستقلالية/الأنبوب) لا تُمس.
    if (scope && (this.config.chapterBudgetUsd ?? null) === null && info.production === true) {
      const msg =
        'CHAPTER_BUDGET_REQUIRED: لا سقف ميزانية فصل مضبوط — الرفض الاحترازي قبل الشبكة (FR-T6-016 · S6-O · مرآة S5-003)';
      this.recordChapterBlocked(runId, info, capability, request, msg);
      throw new AiError('AI_BUDGET_EXCEEDED', msg, false, info.id);
    }
    // تقدير الحجز الفصلي (pending) — نفس صيغة التقدير المحلي في recordUsage
    // حرفياً (unit × max(1, segments||images))؛ لا تسعير ⇒ تقدير 0 (حجز طلبات
    // فقط — سقف الفصل بالدولار فالكلفة المجهولة لا تحجز دولاراً وهمياً)
    const segs = Array.isArray(request?.segments)
      ? request.segments.length
      : Array.isArray(request?.regions)
        ? request.regions.length
        : 0;
    const imgs = request?.image ? 1 : 0;
    const chapterEst =
      scope && cfg.pricing && cfg.pricing[capability] != null
        ? cfg.pricing[capability]! * Math.max(1, segs || imgs)
        : 0;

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
      // FR-T6-016 (ج/ب): إعادة فحص سقف الفصل قبل كل محاولة مدفوعة بما فيها
      // تقديرات pending، ثم حجز التقدير للنداء الطائر — نداءان متوازيان على
      // الفصل لا يجتاز كل منهما السقف بمفرده
      if (scope) {
        this.assertChapterBudget(scope);
        this.reserveChapter(scope, chapterEst);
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
        // إصلاح مركزي 1 (موجة 2 — W2-J/م5 + W2-A/م9): تسجيل النجاح أفضل-جهد —
        // رميٌّ من متجر الاستخدام (بث webContents على نافذة مدمرة) لا يهدر نتيجة
        // ناجحة مفوترة بإعادة محاولة عمياء (تصنيف AI_NETWORK) ولا يجمد حجز
        // الفصل؛ التسوية الفصلية إلزامية تسبق أي خروج
        let okCost: number | null = null;
        try {
          okCost = this.recordUsage(runId, info, capability, 'ok', latency, request, result, cfg.pricing);
        } catch {
          /* التاريخ أفضل-جهد — التسوية الفصلية أدناه إلزامية */
        } finally {
          if (scope) this.settleChapter(scope, chapterEst, 'ok', okCost ?? chapterEst);
        }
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
          // إصلاح مركزي 1: التسجيل أفضل-جهد + التسوية إلزامية (المحاولة وقعت فعلاً)
          try {
            this.recordUsage(runId, info, capability, 'blocked', latency, request, null, cfg.pricing);
          } catch {
            /* التاريخ أفضل-جهد */
          }
          if (scope) this.settleChapter(scope, chapterEst, 'blocked', null);
          throw aiErr;
        }
        lastErr = aiErr;
        // إصلاح مركزي 1: نفس الدرع على مسار الخطأ — رميٌّ من المتجر لا يتخطى التسوية
        try {
          this.recordUsage(runId, info, capability, 'error', latency, request, null, cfg.pricing);
        } catch {
          /* التاريخ أفضل-جهد */
        }
        if (scope) {
          // FR-T6-016 (د): لا إعادة محاولة عمياء على timeout قابل للفوترة —
          // المهلة قد تكون نُفِّذت خدمياً (فُوترت) فالإعادة التلقائية نداء
          // مدفوع أعمى؛ التقدير يبقى ملتزماً في سقف الفصل (حجز محافظ — مرآة
          // settled-timeout-unsettled في FR-T5-015 مع فرقين موثقين: الدفتر
          // يخزن صفاً صريح الحالة قابل للتدقيق بينما هنا الحجز في عدّاد ذاكرة
          // عمره العملية؛ وصف الاستخدام يعرض costUsd=null — المجهول يبقى
          // مجهولاً في التاريخ — بينما السقف يحتاط بالتقدير). حصراً على
          // النداءات الفصلية (scope) — بلا نطاق يبقى سلوك الإعادة القائم
          // كما هو (شاهده: legacy-timeout-retry-preserved-no-scope).
          if (aiErr.code === 'AI_TIMEOUT') {
            this.settleChapter(scope, chapterEst, 'timeout', null);
            throw aiErr;
          }
          this.settleChapter(scope, chapterEst, 'error', null);
        }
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

  /** تسجيل استخدام محاولة واحدة — تعيد التكلفة المحسوبة (serverCost أو التقدير
   *  المحلي للنجاح فقط) كي تُسوَّى بها ميزانية الفصل من المستدعي (FR-T6-016) */
  private recordUsage(
    runId: string,
    info: ProviderInfo,
    capability: AiCapability,
    status: UsageRecord['status'],
    latencyMs: number,
    request: any,
    result: any,
    pricing: Record<string, number> | null,
  ): number | null {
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
    return rec.costUsd;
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
