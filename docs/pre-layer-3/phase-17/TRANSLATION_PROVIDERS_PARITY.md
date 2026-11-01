# P17-01 — Translation Providers Parity (BT 14 vs Zenith)

Base evidence: `ballons/architecture-translation.md` (P15-07, 14 translators verified in source), Phase-13/14 reports, `docs/requirements/MASTER_REQUIREMENTS.md` §3 (Cloud-Only, غير قابلة للتفاوض). Zenith @ dc552e2. BT read-only.

## 1. Classification of BT's 14 translators

| Class | Providers |
|---|---|
| Cloud-MT (official API) | DeepL, Baidu, Caiyun, Yandex |
| Cloud-MT (unofficial / embedded-key / no-auth scrape) | google, Papago, Yandex-FOSWLY |
| Cloud-MT (self-host proxy of DeepL) | DeepLX |
| Offline-MT (local models) | Sakura (llama.cpp ja→zh), Sugoi (CTranslate2 ja→en), m2m100 (CTranslate2 ~100 langs), ezTrans (Win32 DLL ja↔ko) |
| LLM (online or local via profiles) | LLMTranslator (DeepSeek/OpenAI/Gemini/OpenRouter/LM Studio/Ollama/codex) |
| Utility | Copy Source (returns source unchanged) |

### ja→ar support (declared vs real)
- **REAL**: google (`ar` in lang_map, trans_google.py:159; unofficial endpoint does translate Arabic), Yandex (trans_yandex.py:33), Yandex-FOSWLY (trans_yandex_foswly.py:198), m2m100 (trans_m2m100.py:43,182), LLMTranslator (trans_llm.py:169, free-text target).
- **DECLARED-BUT-BROKEN (BT bugs)**: DeepL declares `'Arabic':'ar'` (trans_deepl.py:83) but DeepL API has **no Arabic** (P14 sourced → BT UI offers a pair the API rejects); DeepLX same (trans_deeplx_api.py:37); Papago declares `'ar'` (trans_papago.py:24) but Naver Papago has no Arabic.
- **NO**: Baidu (zh/cht/jp/en), Caiyun (zh/cht/ja/en), Sakura (ja↔zh only, trans_sakura.py:465-466), Sugoi (ja→en, trans_sugoi.py:17-18), ezTrans (ja↔ko, trans_eztrans.py:49-50).
- Copy Source: pair-agnostic (no translation happens).

## 2. BT provider → Zenith status (14 rows)

Zenith today: 2 kinds only — `mock` + `openai-compat` (providerRegistry.ts:27-30); comment line 35 lists L2 kinds (gemini, google-vision, mistral-ocr, ms-translator, images-edits). Roadmap P14-10: fix openai-compat → OpenRouter adapter → images/edits → presets.

| # | BT provider | Class | Zenith status | Reason / evidence |
|---|---|---|---|---|
| 1 | google | cloud-MT unofficial | **REJECTED-WITH-REASON** | Embedded Google key trans_google.py:19 (ToS/revocation risk, P15-07 §5); context-free MT vs contextEngine (P14 §3); Google Cloud MT allowed only as Layer-3 budget terminal fallback (P14 matrix row 13) |
| 2 | DeepL | cloud-MT official | **REJECTED-WITH-REASON** | No Arabic at all (P14 sourced, matrix row 12); BT's ar lang_map entry is a BT-side bug |
| 3 | DeepLX | self-host proxy | **REJECTED-WITH-REASON** | Proxies DeepL → no Arabic behind it; self-hosted server outside Zenith's API-only model |
| 4 | Baidu | cloud-MT official | **REJECTED-WITH-REASON** | No Arabic (zh/cht/jp/en only); plaintext MD5-signed keys (P15-07 §5) |
| 5 | Caiyun | cloud-MT official | **REJECTED-WITH-REASON** | No Arabic; plain-HTTP endpoint (P15-07 §5 weak point) |
| 6 | Papago | cloud-MT unofficial | **REJECTED-WITH-REASON** | No-key browser-endpoint scrape; declared ar unsupported upstream; sends only `src_list[0]` (drops texts, trans_papago.py:37) |
| 7 | Yandex | cloud-MT official | **EQUIVALENT-CLASS (deferred)** | Real ja→ar, but context-free MT → same P14 §3 verdict: deferred to Layer 3 as budget terminal fallback only |
| 8 | Yandex-FOSWLY | cloud-MT unofficial | **REJECTED-WITH-REASON** | No-auth browser-endpoint port (same ToS risk class as google/Papago) |
| 9 | Sakura | offline-MT | **REJECTED-WITH-REASON** (Cloud-Only §3.1 / ADR-0002) | Local llama.cpp + weights; substitute = LLM via openai-compat → OpenRouter |
| 10 | Sugoi | offline-MT | **REJECTED-WITH-REASON** (Cloud-Only) | Local CTranslate2; substitute = cloud LLM |
| 11 | m2m100 | offline-MT | **REJECTED-WITH-REASON** (Cloud-Only) | Only BT MT with real ar besides Google/Yandex/LLM; substitute = Google/Azure MT API (Layer-3 deferred) or LLM |
| 12 | ezTrans | offline-MT | **REJECTED-WITH-REASON** (Cloud-Only; Win32-only) | ja↔ko — no ar function in scope → no substitute needed |
| 13 | LLMTranslator | LLM | **EXISTS** (openai-compat) + **ROADMAP** (OpenRouter P13-10/P14-10 #2; DeepSeek preset #4) | Same function class: LLM chat translation, `{segments, sourceLang, targetLang}`; protocol gaps PL3-151/152/154/156; UI blocks config (PL3-158). LM Studio/Ollama profiles REJECTED (local). BT context features (glossary/history/memory) = sibling Phase-17 scope |
| 14 | Copy Source | utility | **EQUIVALENT-CLASS** | Zenith Mode A 'editing' pages skip translation entirely (pipeline/runtime.ts:284; MASTER_REQ §3.4) — source stays as-is; no provider needed |

## 3. Cloud-only substitution table (offline → cloud)

| BT offline | Function lost | Cloud substitute (ja→ar path) | Coverage |
|---|---|---|---|
| Sakura (ja→zh, 1.5B, free, manga-tuned + quality loop) | free offline ja→zh | LLM via openai-compat → OpenRouter | Full for ja→ar (Sakura couldn't do ar anyway); partial for ja→zh (no manga-tuned specialist, $ per token) |
| Sugoi (ja→en, CTranslate2, free) | free offline ja→en specialist | Cloud LLM | Full function, different cost model |
| m2m100 (~100 langs incl. ar, 4.5GB) | free, account-less MT incl. ar | Google/Azure MT API (**deferred Layer 3**) or LLM | Full function; quality gain expected (1.2B MT weak on manga dialogue) |
| ezTrans (ja↔ko, Win32 DLL) | free offline ja↔ko | **n/a** | Out of ja→ar scope |

### Honest loss/gain of the Cloud-Only rule (per user instruction: replace any Local AI Inference with Cloud AI APIs)
**LOSES**: (1) 100% free translation — Sakura/Sugoi/m2m100/ezTrans cost $0 with no key, no account, no network; (2) privacy — manga pages never leave the device; (3) manga-domain specialization — Sakura is fine-tuned for manga ja→zh with degeneration detection + style escalation; Sugoi is a ja→en specialist; (4) no rate limits / no budget governance needed.
**GAINS**: (1) compliance with the non-negotiable Cloud-Only policy (ADR-0002, CI-enforced scan); (2) no GB-scale weight downloads, no local GPU/CPU inference runtime (Electron-only purity, Windows-first packaging); (3) **Arabic quality** — LLM ja→ar ≫ m2m100-1.2B; Sakura/Sugoi/ezTrans cannot target ar at all; (4) unified gateway: key vault, cost ledger, budget caps, 2-layer fallback (once PL3-151 fixed); (5) cross-platform (ezTrans was Windows-32-bit-only).
**Net for ja→ar**: the rule costs almost nothing functionally — the only free ja→ar-capable paths it removes are m2m100 (low quality) and the ToS-risky unofficial Google/Yandex endpoints. The quality-critical path (LLM with context) is cloud-native in both projects.

## 4. Verdicts
1. BT 14 → Zenith: **1 EXISTS** (LLMTranslator↔openai-compat) + **1 ROADMAP** (OpenRouter) + **2 EQUIVALENT-CLASS** (Yandex→Layer-3 MT fallback class; Copy Source→Mode A) + **10 REJECTED-WITH-REASON**. No BT provider is a must-replicate.
2. Zenith's translation gap is **protocol quality, not provider count**: PL3-151 (usage dropped), PL3-152 (empty text), PL3-154 (reasoners), PL3-156 (testConnection), and above all **PL3-158 — with one real kind, the UI cannot even configure DeepSeek which already works via IPC**.
3. For ja→ar today, Zenith's single openai-compat kind is genuinely sufficient in class terms; OpenRouter (P14-10 #2) delivers BT's multi-profile breadth (452 models vs BT's 7 LLM profiles) in one adapter.

## Evidence index
- BT: translators/{trans_google.py:19,159, trans_deepl.py:83, trans_deeplx_api.py:37, trans_baidu.py:34-37, trans_caiyun.py:14-17, trans_papago.py:24,37, trans_yandex.py:33, trans_yandex_foswly.py:198, trans_sakura.py:465, trans_sugoi.py:17-18, trans_eztrans.py:49-50, trans_m2m100.py:43,182, trans_llm.py:169, base.py:380}
- Zenith: src/main/services/ai/providerRegistry.ts:27-35; docs/requirements/MASTER_REQUIREMENTS.md §3 (L36-60); src/main/services/pipeline/runtime.ts:284; phase-13/AI_GATEWAY_OPENROUTER_REPORT.md (P13-10, PL3-151..157); phase-14/CLOUD_PROVIDERS_REPORT.md §3-4; phase-14/PROVIDER_CAPABILITY_MATRIX.md rows 2,3,12,13; ballons/architecture-translation.md §1,§5,§7.
