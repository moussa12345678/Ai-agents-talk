// OpenAI-compatible Adapter — ناقل موحد يغطي OpenAI/DeepSeek/Groq/OpenRouter/Gemini-compat (PHASE 18/19)
// القدرات المنفذة في Layer 1: translation + context. (detection/ocr/vision-qc عبر نفس الناقل: Layer 2)
// لا يُفعَّل إلا بمفتاح يوفره المستخدم — لا مفاتيح في الكود (ADR-0005).
import type {
  AnyAiProvider,
  ContextRequest,
  ContextResponse,
  TranslationRequest,
  TranslationResponse,
} from '@shared/contracts/ai';
import { AiError, redact } from '../errors';

interface RuntimeCfg {
  id: string;
  baseUrl: string | null;
  model: string | null;
  apiKey: string | null;
}

export function createOpenAiCompatProvider(cfg: RuntimeCfg): AnyAiProvider {
  const base = (cfg.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = cfg.model ?? 'gpt-4o-mini';

  async function chat(messages: { role: string; content: string }[], ctx: { signal: AbortSignal; log: (m: string, d?: Record<string, unknown>) => void }): Promise<{ content: string; inTokens: number | null; outTokens: number | null }> {
    if (!cfg.apiKey) throw new AiError('AI_AUTH', 'missing key', false, cfg.id);
    ctx.log('openai-compat request', { base: redact(base), model });
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({ model, messages, temperature: 0.3 }),
      signal: ctx.signal,
    }).catch((e: any) => {
      if (e?.name === 'AbortError' || /abort/i.test(String(e?.message))) {
        // مهلة البوابة تحمل علامة TIMEOUT — قابلة لإعادة المحاولة؛ إلغاء المستخدم غير قابل
        if (/timeout/i.test(String(e?.message))) throw new AiError('AI_TIMEOUT', 'timeout', true, cfg.id);
        throw new AiError('AI_CANCELLED', 'aborted', false, cfg.id);
      }
      throw new AiError('AI_NETWORK', String(e?.message ?? e), true, cfg.id);
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      const retryAfter = parseRetryAfter(res.headers.get('retry-after'));
      const cls = classify(res.status, body);
      throw new AiError(cls.code, redact(body.slice(0, 300)), cls.retryable, cfg.id, res.status, retryAfter);
    }
    const json: any = await res.json();
    const content: string = json?.choices?.[0]?.message?.content ?? '';
    return { content, inTokens: json?.usage?.prompt_tokens ?? null, outTokens: json?.usage?.completion_tokens ?? null };
  }

  function parseJsonLoose(s: string): any {
    const cleaned = s.replace(/```json|```/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const m = cleaned.match(/[{][\s\S]*[}]/);
      if (m) return JSON.parse(m[0]!);
      throw new AiError('AI_BAD_RESPONSE', 'no json', true, cfg.id);
    }
  }

  return {
    async translate(req: TranslationRequest, ctx): Promise<TranslationResponse> {
      const glossary = (req.glossary ?? []).map((g) => `- ${g.source} → ${g.targetAr}`).join('\n');
      const system =
        'أنت مترجم مانغا/مانهوا محترف إلى العربية الفصحى المبسطة. أعد ترجمة دقيقة المعنى، ' +
        'طبيعية الحوار، ملائمة الطول للفقاعة. أعد حصراً JSON بالشكل: ' +
        '{"items":[{"id":"<id>","text":"<الترجمة>","alternatives":["<بديل>"]}]}';
      const user = [
        glossary ? `المسرد الملزم:\n${glossary}` : '',
        req.context ? `سياق القصة:\n${req.context}` : '',
        req.characterHints?.length
          ? `أسلوب الشخصيات: ${req.characterHints.map((c) => `${c.name} (${c.style})`).join('; ')}`
          : '',
        req.maxCharsPerSegment ? `اقتص على ${req.maxCharsPerSegment} حرفاً كحد أقصى لكل مقطع.` : '',
        'النصوص:',
        ...req.segments.map((s) => `${s.id}. ${s.text}`),
      ]
        .filter(Boolean)
        .join('\n\n');
      const r = await chat(
        [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        ctx,
      );
      const parsed = parseJsonLoose(r.content);
      const items = (parsed?.items ?? []).map((it: any) => ({
        id: String(it.id),
        text: String(it.text ?? ''),
        alternatives: Array.isArray(it.alternatives) ? it.alternatives.map(String) : [],
      }));
      const missing = req.segments.filter((s) => !items.some((i: { id: string }) => i.id === s.id));
      if (missing.length > 0) throw new AiError('AI_BAD_RESPONSE', `missing ids: ${missing.map((m) => m.id).join(',')}`, true, cfg.id);
      return { items, providerId: cfg.id, model };
    },

    async analyze(req: ContextRequest, ctx): Promise<ContextResponse> {
      const r = await chat(
        [
          { role: 'system', content: 'لخص أحداث الفصل وأسلوب الشخصيات. أعد JSON: {"summary":"","characters":[{"name":"","style":""}],"keywords":[]}' },
          { role: 'user', content: req.chapterTexts.map((c) => `- ${c.text}`).join('\n') },
        ],
        ctx,
      );
      const parsed = parseJsonLoose(r.content);
      return {
        summary: String(parsed?.summary ?? ''),
        characters: (parsed?.characters ?? []).map((c: any) => ({ name: String(c.name ?? ''), style: String(c.style ?? '') })),
        keywords: (parsed?.keywords ?? []).map(String),
        providerId: cfg.id,
      };
    },
  };
}

function parseRetryAfter(v: string | null): number | null {
  if (!v) return null;
  const s = Number(v);
  if (!Number.isNaN(s)) return Math.min(s * 1000, 10000);
  const d = Date.parse(v);
  if (!Number.isNaN(d)) return Math.min(Math.max(0, d - Date.now()), 10000);
  return null;
}

function classify(status: number, body: string): { code: any; retryable: boolean } {
  const lower = body.toLowerCase();
  if (status === 429) return { code: 'AI_RATE_LIMITED', retryable: true };
  if (status === 401 || status === 403) return { code: 'AI_AUTH', retryable: false };
  if (status === 402 || lower.includes('quota') || lower.includes('insufficient_quota')) return { code: 'AI_QUOTA', retryable: false };
  if (status >= 500) return { code: 'AI_PROVIDER_ERROR', retryable: status !== 500 };
  return { code: 'AI_PROVIDER_ERROR', retryable: false };
}
