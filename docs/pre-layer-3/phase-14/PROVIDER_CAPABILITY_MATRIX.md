# Provider Capability Matrix (Phase 14 deliverable — from P14-08)
Legend: ✅ VERIFIED (code/live/Phase-07 sourced) · KB knowledge-based (no network this phase) · ⚠ uncertain · ? UNKNOWN · ❌ not offered · Test: **MT**=mock-tested · **SO**=spec-only · **UT**=untested. Pricing = order-of-magnitude, KB unless noted. **Zero real-API tests anywhere** (no keys; user rule: no paid tests without consent+budget).

| # | Provider (ROLE) | Model | Endpoint | Auth | Text-in | Img-in | Img-OUT | OCR | Vision-detect | JP→AR quality | Structured out | Tools | Streaming | Rate limits | Pricing | Privacy | Fallback | Zenith adapter | Test |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Zenith mock (dev/test) | mock-1 family | in-process | none | ✅ | ✅ | ✅ synthetic | ✅ fake | ✅ fixed grid | fake | ✅ | ❌ | ❌ | n/a | free | local | n/a | EXISTS | MT (177/177) |
| 2 | OpenAI direct chat (primary translation+vision) | gpt-4o-mini | POST {base}/chat/completions | Bearer | ✅ | ✅ data-URL ≤1536 (PL3-155) | ❌ | ❌ (interface only) | ✅ L2 path | KB good, unmeasured | ⚠ parseJsonLoose only (PL3-152 hole) | ❌ | ❌ (SSE spec P13-04) | KB tiered | KB ~$0.1–0.6/1M in | KB ZDR available | ❌ single-provider | EXISTS openai-compat (usage dropped PL3-151; testConnection bypass PL3-156) | MT |
| 3 | OpenRouter (aggregator+fallback) | any of 452 | openrouter.ai/api/v1 | Bearer + HTTP-Referer/X-Title | ✅ 407/452 | ✅ 282/452 | ✅ **12/452** (LIVE) | ⚠ via vision KB | ✅ 282 | KB varies | ✅ response_format+structured_outputs (LIVE) | ✅ (LIVE) | ✅ SSE+include_usage (LIVE; Zenith ❌) | KB provider-dependent | LIVE per-token decimals; OR margin | KB no ZDR guarantee | ✅ provider.allow_fallbacks (LIVE) | SPEC-READY (P13-10) | SO (facts live-verified) |
| 4 | OpenAI images/edits (primary inpaint) | gpt-image-1 KB | POST /v1/images/edits | Bearer multipart | ❌ | ✅ image+mask | ✅ | ❌ | ❌ | n/a | n/a | ❌ | ❌ | KB tiered | KB ~$0.02–0.19/img | KB OpenAI terms | ❌ | SPEC-READY (P14-01) | SO |
| 5 | Anthropic (context/proofread alt) | claude-sonnet KB | POST /v1/messages | x-api-key | ✅ KB | ✅ KB | ❌ KB | ⚠ | ⚠ | KB excellent | ⚠ KB laxer | ✅ KB | KB tiered | KB ~$3/$15 per 1M | KB ZDR | ❌ | SPEC (P14-02; deferred — OR-reachable) | SO |
| 6 | Gemini direct (vision+OCR+inpaint triad) | gemini-2.x/3 KB | generativelanguage… (VERIFIED pattern) | API key (x-goog-api-key) | ✅ | ✅ | ✅ image-gen | ✅ contextual | ✅ + structured | KB good | ✅ JSON schema KB | ✅ KB | KB free+paid | ~$2/$10 per 1M (sourced) | KB paid no-training | ❌ | SPEC (P14-03; overlaps compat → deferred) | SO |
| 7 | DeepSeek (budget translation) | deepseek-chat | api.deepseek.com (compat) | Bearer | ✅ KB | ⚠ VL KB | ❌ | ⚠ | ⚠ | KB strong | ✅ json_object KB | ✅ KB | KB | KB | KB ~$0.1/1M | KB PRC jurisdiction — flag | ❌ | EXISTS via openai-compat (UI-blocked PL3-158) | UT |
| 8 | Mistral (EU/OCR) | mistral-ocr KB | api.mistral.ai/v1 | Bearer | ✅ KB | ✅ KB | ❌ | ✅ ~$4/1k pages (sourced); JP ⚠ | ⚠ | KB | ✅ KB | ✅ KB | KB | KB | KB EU/GDPR | ❌ | PROPOSED (kind reserved) | UT |
| 9 | xAI (alt) | grok KB | api.x.ai/v1 | Bearer | ✅ KB | ⚠ KB | ⚠ ? | ? | ⚠ | ? UNKNOWN | ✅ KB | ✅ KB | KB | KB varies | KB no ZDR claim | ❌ | PROPOSED (via compat) | UT |
| 10 | Stability (inpaint alt) | SDXL-inpaint KB | api.stability.ai KB | Bearer | ❌ | ✅ | ✅ | ❌ | ❌ | n/a | n/a | ❌ | ❌ | KB | KB ~$0.01–0.08/img | KB | ❌ | PROPOSED | UT |
| 11 | Replicate/fal (inpaint budget) | flux-fill, lama KB | queue+poll KB | Bearer/key | ❌ | ✅ | ✅ | ❌ | ❌ | n/a | n/a | ❌ | ⚠ async | KB per-plan | KB ~$0.01–0.1/run | KB varies | ❌ | PROPOSED (async-poll design P14-06) | UT |
| 12 | DeepL (**REJECTED — NO Arabic at all**, sourced) | MT | POST /v2/translate | DeepL-Auth-Key | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ no AR | n/a | ❌ | ❌ | KB | KB ~$25/1M chars | KB GDPR | ❌ | REJECTED-WITH-REASON | n/a |
| 13 | Google Translate MT (terminal fallback) | MT | language/translate/v2 | API key | ✅ | ❌ | ❌ | ❌ | ✅ lang-detect | KB passable no-context | n/a | ❌ | ❌ | KB | KB ~$20/1M chars | KB | ✅ terminal role | PROPOSED (Layer 3) | UT |
| 14 | Azure/Amazon (enterprise alternates) | DI/Translator; Textract KB | cognitiveservices/aws | key+region/SigV4 | ✅ | ✅ | ❌ | ✅ enterprise | ⚠ | KB Translator ar ✅; Textract JP ⚠ | ✅ Azure | ❌ | ❌ | KB per-SKU | KB ~$1–10/1k pages | KB DPA/ZDR | ✅ alternates | PROPOSED (lowest) | UT |

## Executive Summary
1. Only 2 adapters exist (mock, openai-compat); 3 spec-ready (OpenRouter, OpenAI images/edits, + deferred Anthropic/Gemini specs); 7 proposed; 1 rejected (DeepL — no Arabic).
2. Aggregator math LIVE-verified: 452 models, only 12 image-out — inpainting stays specialist — validates user's "gateway ≠ image processing" rule.
3. openai-compat quantified gaps: PL3-151/152/154/156 + no structured outputs.
4. Translation economics hinge on PL3-151 (cost ledger) before any real-API trial.
5. Zero paid API calls made — per user rule.
