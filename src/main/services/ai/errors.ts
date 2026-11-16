// أخطاء AI موحدة + تنقيح السجلات (PHASE 19)
import type { AiErrorCode } from '@shared/contracts/ai';
import { t as _t, type Locale } from '@shared/i18n/index';

const ERROR_KEY: Partial<Record<AiErrorCode, 'error.aiTimeout' | 'error.aiRate' | 'error.aiQuota' | 'error.aiAuth' | 'error.aiBadResponse' | 'error.aiNetwork' | 'error.aiCapability' | 'error.aiBudget' | 'error.aiCancelled' | 'error.aiVault' | 'error.modeBlocked'>> = {
  AI_TIMEOUT: 'error.aiTimeout',
  AI_RATE_LIMITED: 'error.aiRate',
  AI_QUOTA: 'error.aiQuota',
  AI_AUTH: 'error.aiAuth',
  AI_BAD_RESPONSE: 'error.aiBadResponse',
  AI_NETWORK: 'error.aiNetwork',
  AI_CAPABILITY_MISSING: 'error.aiCapability',
  AI_BUDGET_EXCEEDED: 'error.aiBudget',
  AI_CANCELLED: 'error.aiCancelled',
  AI_VAULT_ERROR: 'error.aiVault',
  MODE_A_NO_AI: 'error.modeBlocked',
};

export class AiError extends Error {
  constructor(
    public readonly code: AiErrorCode,
    message: string,
    public readonly retryable: boolean = false,
    public readonly providerId: string | null = null,
    public readonly httpStatus: number | null = null,
    public readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = 'AiError';
  }
  userMessage(locale: Locale = 'ar'): string {
    const key = ERROR_KEY[this.code];
    return key ? _t(key, locale) : `${this.code}: ${this.message}`;
  }
  toJSON(): Record<string, unknown> {
    return {
      code: this.code,
      message: this.userMessage('ar'),
      messageEn: this.userMessage('en'),
      retryable: this.retryable,
      providerId: this.providerId,
    };
  }
}

/** تصنيف أخطاء HTTP — أنماط مؤكدة من المراجع (KŌMA http_retry / Koharu send_json) */
export function classifyHttpStatus(status: number, body: string): { code: AiErrorCode; retryable: boolean; retryAfterMs?: number } {
  const lower = body.toLowerCase();
  if (status === 429) return { code: 'AI_RATE_LIMITED', retryable: true };
  if (status === 401 || status === 403) return { code: 'AI_AUTH', retryable: false };
  if (status === 402 || lower.includes('quota') || lower.includes('insufficient') || lower.includes('credit balance')) {
    return { code: 'AI_QUOTA', retryable: false };
  }
  if (status === 400 && (lower.includes('not support') || lower.includes('unknown model'))) {
    return { code: 'AI_PROVIDER_ERROR', retryable: false };
  }
  if (status >= 500 && status !== 500) return { code: 'AI_PROVIDER_ERROR', retryable: true }; // 502/503/504
  if (status === 500) return { code: 'AI_PROVIDER_ERROR', retryable: false }; // درس KŌMA: لا إعادة على 500
  return { code: 'AI_PROVIDER_ERROR', retryable: false };
}

/** تنقيح: يستبدل أي سر محتمل من الأنماط المعروفة في نص السجل
 *  (STAGE 06 · PHASE 05 · W15-A/م8: أُضيف نمطا Replicate r8_ وGitHub
 *  الكلاسيكية ghp_ — بادئات مزودي التطبيق الفعليين؛ مفاتيح UUID النقية
 *  (Clipdrop) لا نمط آمن لها بلا إيجابيات كاذبة على معرفات UUID الشرعية) */
export function redact(input: string): string {
  return input
    // (W17-C/م3 + W18-C/ع3) authorization تُعالَج أولاً بقاعدة مدمجة تقبل
    // الأشكال المقتبسة: النسخ القديمة كانت (أ) تلتهم كلمة Bearer كقيمة
    // فتنجو بقية التوكن («Authorization: Bearer abc123» ⇒ «[REDACTED] abc123»)،
    // و(ب) تنكسر أمام علامات الاقتباس فتسرّب قيم JSON كاملة
    // («{"api_key": "live-secret"}» كانت تُخزَّن كما هي). القيمة الآن تتوقف
    // عند الاقتباس/القوس الختامي فيبقى الشكل صالحاً والسر منقّحاً
    .replace(/(authorization\s*["']?\s*[:=]\s*["']?\s*)(?:["']?\s*bearer\s+)?["']?\s*[^"'\s}]+/gi, '$1[REDACTED]')
    .replace(/(api[-_]?key\s*["']?\s*[:=]\s*["']?\s*)["']?\s*[^"'\s}]+/gi, '$1[REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9]{8})[A-Za-z0-9-]*\b/g, '$1[REDACTED]')
    .replace(/\b(github_pat_)[A-Za-z0-9_]+\b/g, '$1[REDACTED]')
    .replace(/\b(ghp_)[A-Za-z0-9]{20,}\b/g, '$1[REDACTED]')
    .replace(/\b(r8_[A-Za-z0-9]{8})[A-Za-z0-9-]*\b/g, '$1[REDACTED]')
    .replace(/\b(bearer\s+)\S+/gi, '$1[REDACTED]');
}
