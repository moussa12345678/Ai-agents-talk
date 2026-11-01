# PRE-LAYER-3 — PHASE 13: AI Gateway & OpenRouter Audit
**Status: PASSED (gateway 6/10; full OpenRouter integration spec ready with LIVE-verified API facts)** | Agents: P13-01 … P13-10 | Main agent fetched OpenRouter docs + live /models endpoint (452 models)

## الملخص التنفيذي
حُققت وثائق OpenRouter الحية فعلياً (chat/completions + endpoint عام /models يرجع 452 نموذجاً بتسعير وmodalities وsupported_parameters). النتيجة الصادمة للتطبيق الحالي: **Zenith لا يحتوي أي تكامل OpenRouter حقيقي** (الـ Preset الوحيد = api.openai.com!)، و**الـ usage تُرمى بالكامل** (عقد الاستجابة لا يحمل حقل usage → كل صفوف api_usage بلا tokens ولا cost — يتضاعف مع PL3-048)، و**الـ Preset الوحيد المعيب**: testConnection يتجاوز البوابة (بلا retry/budget/usage، والاستجابة الفارغة 200 = "نجاح"!). عُدّلت حقيقة PL3-049 بدقة: الثقب الصامت هو `items[].text:""` وليس `content:""`. اكتملت الآن **ثمانية مواصفات جاهزة للتنفيذ**: كشف القدرات من الـ catalog الحي (inpainting متاح في 12 نموذجاً فقط من 452!)، Streaming SSE، Failover ثنائي الطبقة + Circuit Breaker، تصنيف أخطاء مصحح، دفتر تكاليف DB، UX الميزانية، تخفيفات الخصوصية، ومحول OpenRouter كاملاً.

## 1. Live-Verified OpenRouter Facts (main agent, fetched today)
- `https://openrouter.ai/api/v1/chat/completions`, Bearer auth; optional headers HTTP-Referer, X-Title, X-OpenRouter-Metadata.
- Body: `model`|`models[]`, `provider:{allow_fallbacks, order}`, `stream`, `stream_options:{include_usage}`, `response_format`, `tools`, `max_tokens`.
- Response: `choices[].message.content`, `usage:{prompt_tokens, completion_tokens, cost, cost_details, prompt_tokens_details.cached_tokens}`.
- **GET /api/v1/models PUBLIC**: 452 models; per model: `pricing.prompt/completion` (per-token decimal strings), `architecture.input_modalities` (text|image|file), `output_modalities`, `supported_parameters` (incl. response_format, structured_outputs, tools), `context_length`.
- Capability eligibility computed live: translation-capable 407, vision/detect 282, **image-OUTPUT (inpainting-class) only 12** (Gemini-image family, gpt-image family, routers) — the user's rule "gateway ≠ image processing" is now quantified.

## 2. New Defects (all mock-verified against real code)
| ID | Sev | Defect |
|---|---|---|
| PL3-151 | HIGH | **Usage dropped entirely**: TranslationResponse contract has NO usage field → openaiCompat never returns tokens; api_usage rows: tokens NULL, cost NULL always (compounds PL3-048). Server-reported `usage.cost` never read. Budget-by-USD dead at TWO layers. |
| PL3-152 | HIGH | PL3-049 CORRECTED: silent hole = **`items[].text:""`** (validation checks IDs only, never empty text) → empty translation stored, status='draft', region marked 'translated', **empty text_block typeset**. Literal `content:""` actually burns 3 billed retries (AI_BAD_RESPONSE retryable). Registry updated. |
| PL3-153 | MED | 408 → non-retryable (should retry — worse than PL3-008 class); abort-during-backoff sleeps full Retry-After (signal-blind); SSE error frames `data:{"error":{code:429}}` discard embedded code; 403-moderation indistinguishable from auth-403; X-RateLimit-Reset ignored. |
| PL3-154 | MED | Reasoning models unusable (content:null + reasoning_content → AI_BAD_RESPONSE ×3); `finish_reason:"length"` + valid JSON = silent truncated translation accepted (no max_tokens sent). |
| PL3-155 | MED | Vision path: no `detail` param (auto = 1105–2833 tokens vs low=85 — 33× cost variance); PNG-only input inflates tokens 2–3× vs WebP; zero vision tests. |
| PL3-156 | MED | testConnection bypasses gateway (proven live): 0 usage rows, no budget check, no retry (503 = instant false-fail), empty-text 200-OK returns ok:true — broken provider passes the test. |
| PL3-157 | INFO+ | **8 implementation-ready specs delivered**: capability detection (P13-03, ~6d), SSE streaming (P13-04, ~2.5d, 6/6 experiments validated), 2-layer fallback + circuit breaker + region resume (P13-05, ~7–11d), corrected error taxonomy + envelope + i18n (P13-06, 40-scenario matrix), usage/cost ledger w/ migration (P13-07, runtime-proven), budget/rate-limit UX (P13-08, ~2.5d), privacy mitigations (P13-09), consolidated OpenRouterAdapter (P13-10 with per-component effort). |

## 3. Corrected Classifications & Refinements
- PL3-049 mechanism corrected (above). PL3-008 extended: 408/501 both wrong (opposite directions!). PL3-032 confirmed both layers + new: sleep-blind-during-backoff.
- "No OpenRouter URL in src" CONFIRMED exhaustively (1 comment + 1 UI label only; the ONLY preset = openai-compat/api.openai.com/gpt-4o-mini).

## 4. Privacy Findings (P13-09)
detect sends FULL page image (user's manga) per call; context sends WHOLE-PROJECT OCR history unscoped per page; cleanup sends full page × N regions; no consent dialogs, no per-operation provider badges, no ZDR/data-policy metadata, baseUrl zero validation (https not enforced). 6 mitigations specified (allowlist, badges+consent, data-policy fields, opt-in user-id, crop-minimization for detect, chapter-scoped context).

## 5. Gateway Verdict (P13-01): 6/10
Sound spine: unified call path, cancel/timeout wiring, key hygiene (vault, key-drop-on-change), disabled-provider filtering verified. Broken: economics (cost engine), retry taxonomy, single-provider resolution, no jitter, no total deadline, dead devMockProvider, testConnection bypass.

**GATE: PASSED — proceed to PHASE 14.**
