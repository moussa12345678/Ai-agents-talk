// سجل المزودين — إضافة/حذف/تفعيل + حل المزود لكل قدرة (PHASE 19)
// كل مزود يعلن قدراته بصدق؛ حل القدرة يختار أول مزود مفعّل (الإنتاج مقدم على الوهمي).
import type BetterSqlite3 from 'better-sqlite3';
import type {
  AiCapability,
  AnyAiProvider,
  ProviderInfo,
} from '@shared/contracts/ai';
import { jsonParse, newId } from '../../db/database';
import type { SecretVault } from './secureStore';
import { createMockProvider } from './providers/mock';
import { createOpenAiCompatProvider } from './providers/openaiCompat';
import { createOpenRouterProvider, listOpenRouterModels, OPENROUTER_BASE_URL, OPENROUTER_DEFAULT_MODEL } from './providers/openrouter';
import { AiError } from './errors';

export interface ProviderRuntimeConfig {
  id: string;
  label: string;
  kind: string;
  baseUrl: string | null;
  model: string | null;
  apiKey: string | null;
  capabilities: AiCapability[];
  pricing: Record<string, number> | null;
}

export type ProviderFactoryFn = (cfg: ProviderRuntimeConfig) => AnyAiProvider;

const KIND_FACTORIES: Record<string, ProviderFactoryFn> = {
  mock: createMockProvider,
  'openai-compat': createOpenAiCompatProvider,
  // P23/PL3-003: موفر OpenRouter حقيقي (ترويسات + اكتشاف موديلات) — لا openai-compat عاماً فقط
  openrouter: createOpenRouterProvider as ProviderFactoryFn,
};

export const KIND_LABELS: Record<string, string> = {
  mock: 'وهمي — للاختبار فقط (Mock)',
  'openai-compat': 'متوافق OpenAI (OpenAI/DeepSeek/Groq/OpenRouter/Gemini-compat…)',
  openrouter: 'OpenRouter — مجمع النماذج (ترويسات إسناد + اكتشاف موديلات)',
  // L2 (موثقة في مصفوفة القدرات): gemini, google-vision, mistral-ocr, ms-translator, images-edits
};

export class ProviderRegistry {
  constructor(
    private appDb: BetterSqlite3.Database,
    private vault: SecretVault,
  ) {
    this.ensureMock();
  }

  /** المزود الوهمي موجود دائماً لكنه موسوم production=false — ولا يُستخدم إلا إذا فُعّل صراحة */
  private ensureMock(): void {
    const exists = this.appDb.prepare(`SELECT id FROM provider_configs WHERE id = 'mock'`).get();
    if (!exists) {
      this.appDb
        .prepare(
          `INSERT INTO provider_configs (id, label, kind, capabilities, production, enabled, base_url, model, key_ref, pricing)
           VALUES ('mock', 'مزود وهمي (اختبار)', 'mock', '["detection","ocr","translation","inpainting","context","vision-qc"]', 0, 0, NULL, 'mock-1', NULL, NULL)`,
        )
        .run();
    }
  }

  list(): ProviderInfo[] {
    const rows = this.appDb.prepare(`SELECT * FROM provider_configs`).all() as any[];
    return rows.map((r) => ({
      id: r.id,
      label: r.label,
      kind: r.kind,
      capabilities: jsonParse(r.capabilities, [] as AiCapability[]),
      production: !!r.production,
      enabled: !!r.enabled,
      baseUrl: r.base_url,
      model: r.model,
      hasKey: !!r.key_ref,
    }));
  }

  upsert(cfg: Omit<ProviderInfo, 'hasKey'> & { pricing?: Record<string, number> | null }): ProviderInfo {
    const existing = this.appDb.prepare(`SELECT * FROM provider_configs WHERE id = ?`).get(cfg.id) as any;
    // مراجعة R5: تغيير baseUrl/kind يسقط المفتاح المحفوظ — يمنع إعادة توجيه المفتاح لمزورد آخر
    const keepKey =
      existing &&
      existing.base_url === (cfg.baseUrl ?? null) &&
      existing.kind === cfg.kind;
    const keyRef = keepKey ? existing.key_ref : null;
    if (existing?.key_ref && !keepKey) {
      void this.vaultDeleteSafe(existing.key_ref, cfg.id);
    }
    // P23/PL3-048: التسعير كان يُكتب NULL دائماً — فرض budgetUsd على المستوى المنتجي
    // كان متعذراً. الآن: undefined=إبقاء القائمة، null=مسح، كائن=تثبيت JSON.
    const pricingJson =
      cfg.pricing === undefined
        ? (existing?.pricing ?? null)
        : cfg.pricing === null
          ? null
          : JSON.stringify(cfg.pricing);
    this.appDb
      .prepare(
        `INSERT INTO provider_configs (id, label, kind, capabilities, production, enabled, base_url, model, key_ref, pricing)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET label=excluded.label, kind=excluded.kind,
           capabilities=excluded.capabilities, production=excluded.production, enabled=excluded.enabled,
           base_url=excluded.base_url, model=excluded.model, key_ref=excluded.key_ref, pricing=excluded.pricing`,
      )
      .run(
        cfg.id,
        cfg.label,
        cfg.kind,
        JSON.stringify(cfg.capabilities),
        cfg.production ? 1 : 0,
        cfg.enabled ? 1 : 0,
        cfg.baseUrl,
        cfg.model,
        keyRef,
        pricingJson,
      );
    return this.list().find((p) => p.id === cfg.id)!;
  }

  async setKey(id: string, key: string | null): Promise<{ hasKey: boolean }> {
    const cfg = this.appDb.prepare(`SELECT * FROM provider_configs WHERE id = ?`).get(id) as any;
    if (!cfg) throw new Error(`PROVIDER_NOT_FOUND:${id}`);
    if (key === null) {
      if (cfg.key_ref) await this.vaultDeleteSafe(cfg.key_ref, id);
      this.appDb.prepare(`UPDATE provider_configs SET key_ref = NULL WHERE id = ?`).run(id);
      return { hasKey: false };
    }
    const keyRef = `provider:${id}`;
    // P23/PL3-069: كتابة مخزن تالف لا تفر خطأ خاماً غير مصنف
    try {
      await this.vault.set(keyRef, key);
    } catch (e) {
      throw this.vaultError(e, id);
    }
    this.appDb.prepare(`UPDATE provider_configs SET key_ref = ? WHERE id = ?`).run(keyRef, id);
    return { hasKey: true };
  }

  delete(id: string): void {
    if (id === 'mock') throw new Error('MOCK_CANNOT_BE_DELETED');
    const cfg = this.appDb.prepare(`SELECT key_ref FROM provider_configs WHERE id = ?`).get(id) as any;
    if (cfg?.key_ref) void this.vaultDeleteSafe(cfg.key_ref, id);
    this.appDb.prepare(`DELETE FROM provider_configs WHERE id = ?`).run(id);
  }

  /** تسجيل نوع مزود جديد (اختبارات + أنواع Layer 2 المستقبلية) */
  registerKind(kind: string, factory: ProviderFactoryFn): void {
    KIND_FACTORIES[kind] = factory;
  }

  private async runtimeConfig(id: string): Promise<ProviderRuntimeConfig | null> {
    const r = this.appDb.prepare(`SELECT * FROM provider_configs WHERE id = ? AND enabled = 1`).get(id) as any;
    if (!r) return null;
    // P23/PL3-069: ملف مخزن تالف كان يفر خطأ خاماً خارج تصنيف AiError —
    // يقتل قناة providerTest (واجهة ميتة بلا رسالة). الآن خطأ مصنف + إرشاد إعادة الإدخال.
    let apiKey: string | null = null;
    if (r.key_ref) {
      try {
        apiKey = await this.vault.get(r.key_ref);
      } catch (e) {
        throw this.vaultError(e, id);
      }
    }
    return {
      id: r.id,
      label: r.label,
      kind: r.kind,
      baseUrl: r.base_url,
      model: r.model,
      apiKey,
      capabilities: jsonParse(r.capabilities, [] as AiCapability[]),
      pricing: r.pricing ? jsonParse(r.pricing, null) : null,
    };
  }

  /** P23/PL3-069: تحويل أي خطأ مخزن إلى AiError مصنف مع إرشاد واضح */
  private vaultError(e: unknown, providerId: string): AiError {
    return new AiError(
      'AI_VAULT_ERROR',
      `مخزن المفاتيح غير قابل للقراءة (${String((e as Error)?.message ?? e).slice(0, 120)}). ` +
        `أعد إدخال المفتاح من الإعدادات بعد إصلاح المخزن.`,
      false,
      providerId,
    );
  }

  /** P23/PL3-069: حذف من مخزن تالف لا يفجر استثناء غير مصنف (أفضل جهد + سجل) */
  private async vaultDeleteSafe(ref: string, providerId: string): Promise<void> {
    try {
      await this.vault.delete(ref);
    } catch (e) {
      console.warn(
        `[zenith] vault delete failed (provider=${providerId}): ${String((e as Error)?.message ?? e).slice(0, 80)}`,
      );
    }
  }

  /** حل المزود لقدرة: الأول المفعّل صاحب القدرة (الإنتاجي مقدم على الوهمي) */
  async resolveForCapability(capability: AiCapability): Promise<{ info: ProviderInfo; provider: AnyAiProvider; cfg: ProviderRuntimeConfig } | null> {
    const infos = this.list()
      .filter((p) => p.enabled && p.capabilities.includes(capability))
      .sort((a, b) => Number(b.production) - Number(a.production));
    for (const info of infos) {
      const cfg = await this.runtimeConfig(info.id);
      if (!cfg) continue;
      const factory = KIND_FACTORIES[cfg.kind];
      if (!factory) continue;
      return { info, provider: factory(cfg), cfg };
    }
    return null;
  }

  async testConnection(id: string): Promise<{ ok: boolean; message: string }> {
    // P23/PL3-069: مخزن تالف = رد {ok:false} مفهوم — لا استثناء خام يقتل الواجهة
    let cfg: ProviderRuntimeConfig | null;
    try {
      cfg = await this.runtimeConfig(id);
    } catch (e) {
      if (e instanceof AiError) return { ok: false, message: e.userMessage('ar') };
      throw e;
    }
    if (!cfg) return { ok: false, message: 'المزود غير مفعّل أو غير موجود.' };
    if (cfg.kind === 'mock') {
      return { ok: true, message: 'المزود الوهمي يعمل — نتائجه ليست اتصالاً حقيقياً بخدمة AI.' };
    }
    if (!cfg.apiKey) return { ok: false, message: 'لا يوجد مفتاح محفوظ لهذا المزود.' };
    // اختبار حقيقي بسيط (openai-compat): طلب models أو ترجمة كلمة واحدة
    const factory = KIND_FACTORIES[cfg.kind];
    if (!factory) return { ok: false, message: `نوع غير مدعوم بعد في Layer 1: ${cfg.kind}` };
    try {
      const provider = factory(cfg) as any;
      await provider.translate(
        { segments: [{ id: 'ping', text: 'ping' }], sourceLang: 'en', targetLang: 'ar' },
        { signal: AbortSignal.timeout(15000), log: () => {} },
      );
      return { ok: true, message: 'اتصال حقيقي ناجح.' };
    } catch (e: any) {
      return { ok: false, message: `فشل الاتصال: ${e?.message ?? e}` };
    }
  }
}

export { newId };

export { listOpenRouterModels, OPENROUTER_BASE_URL, OPENROUTER_DEFAULT_MODEL };
