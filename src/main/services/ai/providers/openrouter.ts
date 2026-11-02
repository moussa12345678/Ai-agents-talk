// OpenRouter Adapter — P23/PL3-003: تكامل OpenRouter الحقيقي (كان openai-compat عاماً فقط)
// المزايا المخصصة: ترويسات التوجيه/الإسناد (HTTP-Referer, X-Title)، اكتشاف الموديلات
// عبر GET /models (كتالوج حي)، إعادة استخدام كامل لعقد openaiCompat المختبر.
// Cloud-only (ADR-0002): لا استدلال محلي إطلاقاً.
import type { AnyAiProvider } from '@shared/contracts/ai';
import { createOpenAiCompatProvider } from './openaiCompat';
import { AiError } from '../errors';

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const OPENROUTER_DEFAULT_MODEL = 'openai/gpt-4o-mini';

/** ترويسات يوصي بها OpenRouter للتوجيه والإسناد في لوحة المزود */
export const OPENROUTER_HEADERS: Record<string, string> = {
  'HTTP-Referer': 'https://github.com/moussa12345678/Ai-agents-talk',
  'X-Title': 'Zenith AI Manga Studio',
};

export function createOpenRouterProvider(cfg: {
  id: string;
  baseUrl: string | null;
  model: string | null;
  apiKey: string | null;
}): AnyAiProvider {
  const base = (cfg.baseUrl ?? OPENROUTER_BASE_URL).replace(/\/$/, '');
  const provider = createOpenAiCompatProvider(
    { ...cfg, baseUrl: base, model: cfg.model ?? OPENROUTER_DEFAULT_MODEL },
    { extraHeaders: OPENROUTER_HEADERS },
  );
  return {
    ...provider,
    // ميتاديتا الناقل — للاختبار والإسناد
    meta: { id: cfg.id, kind: 'openrouter', baseUrl: base, model: cfg.model ?? OPENROUTER_DEFAULT_MODEL },
  } as AnyAiProvider;
}

export interface OpenRouterModelInfo {
  id: string;
  name: string;
  contextLength: number | null;
  pricingPrompt: number | null; // $/1K tokens
  pricingCompletion: number | null;
}

/**
 * اكتشاف الموديلات عبر GET /models — بلا مفتاح (كتالوج عام).
 * يغذي واجهة الإعدادات وقائمة اختيار الموديل الحية.
 */
export async function listOpenRouterModels(
  baseUrl: string | null,
  signal?: AbortSignal,
): Promise<OpenRouterModelInfo[]> {
  const base = (baseUrl ?? OPENROUTER_BASE_URL).replace(/\/$/, '');
  try {
    const res = await fetch(`${base}/models`, { signal });
    if (!res.ok) {
      throw new AiError('AI_PROVIDER_ERROR', `openrouter /models ${res.status}`, false);
    }
    const json = (await res.json()) as { data?: any[] };
    return (json.data ?? [])
      .map((m) => ({
        id: String(m.id ?? ''),
        name: String(m.name ?? m.id ?? ''),
        contextLength: Number.isFinite(Number(m.context_length)) ? Number(m.context_length) : null,
        pricingPrompt: parsePrice(m?.pricing?.prompt),
        pricingCompletion: parsePrice(m?.pricing?.completion),
      }))
      .filter((m) => m.id.length > 0);
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError('AI_NETWORK', String((e as Error)?.message ?? e), true);
  }
}

function parsePrice(v: unknown): number | null {
  const n = Number(v);
  // OpenRouter يعيد دولار/توكن — نحولها إلى $/1K للمقروئية
  if (!Number.isFinite(n) || n < 0) return null;
  return Number((n * 1000).toFixed(6));
}
