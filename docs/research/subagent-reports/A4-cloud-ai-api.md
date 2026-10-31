# Subagent Report A4 — Cloud AI API Agent

> تقرير وكيل التحليل A4. النطاق: تكاملات الذكاء الاصطناعي (محلي مقابل سحابي). للقراءة فقط.
> أُنتج أثناء تحليل Layer 1 بتاريخ 2026-11-01. النص الأصلي بالإنجليزية كما سلّمه الوكيل.
> ملاحظة الوكيل الرئيسي: هذا التقرير هو أساس تصميم AI Gateway في Zenith — القاعدة: كل ما هو LOCAL
> في المراجع يُستبدل بمكافئ سحابي عبر Provider Adapter، وما هو CLOUD يُدرس لأنماط نقله.

## 1. AI Function Inventory (per repo)

### BallonsTranslator (`ballontranslator/`) — Python/Qt
| Capability | Modules | LOCAL / CLOUD |
|---|---|---|
| Text detection | `modules/textdetector/detector_ctd.py` (comic-text-detector `.pt`/`.onnx` from `huggingface.co/dreMaz/mit_models`, lines 8–9, 42–51); `detector_ysg.py`, `detector_ysg_ctd.py`; `detector_ctbd.py` (text+bubble onnx); `detector_stariver.py` (CLOUD) | 4 LOCAL, 1 CLOUD [VERIFIED] |
| OCR | `modules/ocr/`: `ocr_manga.py`, `ocr_mit.py`/`mit48px.py`, `ocr_ppv6_onnx.py`, `ocr_paddle_VL.py`, `ocr_paddleVL_manga.py`, `ocr_hayai.py`, `ocr_macos.py`, `ocr_windows.py`, `ocr_screen_ai.py`, `ocr_lens_proto.py`; CLOUD: `ocr_google_vision.py`, `ocr_stariver.py`, `ocr_llm.py` | 10 LOCAL, 3 CLOUD [VERIFIED] |
| Translation | 24 registered translators (see §5) | MIXED |
| Inpainting | `modules/inpaint/inpaint_default.py` (PatchMatch, AOT, LaMa-MPE), `lama.py`, `aot.py`, `patch_match.py`, `ffc.py`, `flux_inpaint_pipeline.py`; CLOUD: `inpaint_llm.py` (via `modules/llm_image.py`) | 6 LOCAL, 1 CLOUD [VERIFIED] |
| LLM chat/vision/context | `modules/llm_chat.py` (OpenAI SDK), `llm_vision.py`, `llm_image.py`, `openai_responses.py` + `responses_ws.py`, `codex.py`; context: `modules/context/{glossary,history,translation_context,token_usage}.py` | CLOUD [VERIFIED] |
| Font detection | `utils/font_detect.py`, `utils/font_registry.py` | LOCAL heuristics [VERIFIED] |

### Koharu (`crates/`) — Rust/Tauri
| Capability | Modules | LOCAL / CLOUD |
|---|---|---|
| Detection (text/bubble/panel) | `koharu-ml/src/`: `koharu_layout_rfdetr_seg_2xl/`, `comic_text_detector/`, `comic_text_bubble_detector/`, `comic_layout_yolo26s/`, `speech_bubble_yolo11n/`, `speech_bubble_yolov8m/`, `manga_text_mask/` | ALL LOCAL [VERIFIED] |
| OCR | `koharu-ml/src/{manga_ocr,hayai_ocr,baberu_ocr,pp_ocr_v6,paddle_ocr_vl,paddle_ocr_vl_quantized}/` | ALL LOCAL [VERIFIED] |
| Translation | `koharu-translator/src/remote/*` (12 cloud providers) + `local/` (GGUF via llama.cpp) | MIXED [VERIFIED] |
| Inpainting | `koharu-ml/src/lama/`, `aot_inpainting/`, `flux2_klein/`, `rorem_mixed/` | ALL LOCAL [VERIFIED] |
| Onomatopoeia SFX | `koharu-ml/src/comic_onomatopoeia/{detector,recognizer}/` | LOCAL [VERIFIED] |
| Font detection | `koharu-ml/src/font_detector/` (yuzumarker) | LOCAL [VERIFIED] |
| Agent/Codex | `koharu-agent/src/codex/{auth,stream,catalog,protocol,token_store}.rs` | CLOUD [VERIFIED] |

### KŌMA Studio (`packages/mini-backend/`) — Electron/Tauri + Python FastAPI sidecar
| Capability | Modules | LOCAL / CLOUD |
|---|---|---|
| Detection | `models/detection/` — `comic_text_detector/`, `pp_doclayout_v3/`, `font/`, `font_style/` | ALL LOCAL [VERIFIED] |
| Bubble segmentation | `models/segmentation/baka_segmenter.py` | LOCAL [VERIFIED] |
| OCR | `models/ocr/{paddleocr,pororo,manga_ocr,meiki,easyocr,glm_ocr_onnx,transformers_vlm,paddleocr_vl_manga}/` LOCAL; CLOUD via `services/cloud_ocr.py` + `core/cloud_registry.py` | MIXED [VERIFIED] |
| Translation | `models/translation/providers/{openai_gpt,gemini,claude,google,microsoft,yandex,deepl,custom}.py` (CLOUD) + `local_{ctranslate2,gguf,transformers}.py` (LOCAL) | MIXED [VERIFIED] |
| Inpainting/cleanup | `models/inpainting/{lama,aot}/` LOCAL; CLOUD: `services/cloud_cleaning.py` (Gemini image + OpenAI-compatible) | MIXED [VERIFIED] |
| Enhancement/upscaling | `models/enhance/engine.py` (tiled onnxruntime) | LOCAL [VERIFIED] |

## 2. Cloud Integrations — Endpoints, Payloads, Auth, Keys

- **BT Google Vision** — `POST https://vision.googleapis.com/v1/images:annotate?key=<key>`; JSON `{requests:[{image:{content:b64}, features:[{type:"TEXT_DETECTION"}], imageContext:{languageHints}}]}`; key in module params → config.json (`modules/ocr/ocr_google_vision.py:94-138`). [VERIFIED]
- **BT Stariver** (detector+OCR) — login `POST https://capiv1.ap-sh.starivercs.cn/OCR/Admin/Login` → token; then `https://dl.ap-qz.starivercs.cn/v2/manga_trans/advanced/manga_ocr`; credentials in plain text in module params (`modules/textdetector/detector_stariver.py:98-115`). [VERIFIED]
- **BT LLM stack** — OpenAI SDK client per profile with base-URL normalization and dummy-key fallback for keyless local servers (`modules/llm_chat.py:44-300`). Providers in `utils/llm_profiles.py` `PROVIDER_DEFAULTS` (DeepSeek, OpenAI, Gemini, OpenRouter, Codex). Keys: `utils/secret_store.py` — "portable obfuscated" inside config.json; explicitly documented as *not* a secure vault. [VERIFIED]
- **BT google translate** — unofficial endpoint with a **hardcoded API key** in source (`modules/translators/trans_google.py:19-20`) — do not replicate. [VERIFIED]
- **Koharu** — one `reqwest::Client`; each provider file holds `const URL` (OpenAI `…/v1/chat/completions`; Claude `…/v1/messages`; DeepSeek; Grok `…/v1/language-models`; MiniMax; OpenRouter; DeepL `{root}/v2/translate` root auto-switched by `:fx` key suffix; Google Cloud `…/language/translate/v2`; Caiyun). Auth: `bearer_auth()` / `DeepL-Auth-Key` header (deepl.rs:79-81). Payload: chat-completions JSON with system+user messages, optional `image_url` data-URL part (JPEG q88, ≤2048px — `backend.rs:10-11, 65-95`), `response_format: json_schema` strict (`prompt::output_schema`). Shared `send_json` maps 429/`insufficient_quota`/`resource_exhausted`/`rate limit exceeded`/`credit balance is too low` → `Error::QuotaExceeded` (`remote/mod.rs:145-160`). **No automatic retry loop in translator crate** [VERIFIED]. Keys: OS keyring via `koharu-secrets`, `secrecy`-wrapped with `[REDACTED]` serialization (`crates/koharu-secrets/src/lib.rs`); non-secret settings in `~/.koharu/config.toml`. [VERIFIED]
- **KŌMA mini-backend** — `core/cloud_registry.py`: `_ProviderAccount(api_key_env, api_base_env, default_api_base)` for OpenAI, Gemini, Google Vision, Microsoft Vision, Grok, Z.AI (`https://api.z.ai/api/paas/v4`). Translation providers read env keys (`models/translation/factory.py:84-220`). Retry: `core/http_retry.py` `post_with_retry` honoring numeric `Retry-After`, clamped 1–10 s, retrying 429/502/503/504 but not 500. `services/cloud_cleaning.py`: Gemini retry {429,500,502,503,504}, image tiling (≤1800px edge, 1400px segments, 160px overlap), ≤2 concurrent segment calls, 32 MB remote cap. Tauri side stores API keys in OS keychain (`services/secret_store.rs`, service `com.komastudio.desktop`, `Zeroizing`). [VERIFIED]

## 3. Provider-Abstraction Patterns Worth Adopting

1. **Registry + lazy ModuleSpec** (BT) — `utils/registry.py` decorator; `ModuleSpec(key, import_path, class_name, params, download_file_list, dependencies, supported_src_list/tgt_list, available)` resolved on selection. Per-category registries + `custom_modules/` drop-in dir — ideal plugin shape for Zenith's gateway.
2. **Base interfaces** — BT `BaseTranslator`: `setup_translator()`, abstract `_translate(src_list)`, language guards, `translate_textblk_lst(...)`. `OCRBase.run_ocr(img, blk_list)`. Declarative `params` dict (UI-generated).
3. **Macro-generated provider enum** (Koharu) — `provider.rs` `define_providers!` produces Provider enum + tagged config + `entries()/from_entries()` validation; single dispatch in `remote/mod.rs::translate()`.
4. **Typed request + shared prompt/contract** (Koharu) — `TranslationRequest{segments, source_language, target_language, instructions, context, image}`; `prompt.rs` builds system prompt + strict JSON `{translations:[{id,text}]}` schema reused by every LLM provider. KŌMA equivalent: `BaseTranslator.translate(regions, source_language, target_language, extra_context, …)` + `_ENGINE_BUILDERS` catalog + `LruEngineCache`.
5. **Cloud model catalog** (KŌMA) — `core/cloud_registry.py` `CloudModelSpec` (key, provider, model, api_key_envs, api_base_envs, default_api_base, use_case, languages, implemented/available) with lazy env materialization.
6. **LLM profile system** (BT) — named profiles (provider, base_url, model, vision_model, image_model) resolved per task — matches Zenith's per-task provider switching.

## 4. Components UNUSABLE Under Cloud-Only Policy

- BT: all local model downloads (CTD, ysgyolo, CTBD, manga-ocr, mit48px, PP-OCRv6, Paddle-VL, LaMa/AOT/PatchMatch/FFC/Flux, m2m100/Sugoi/ezTrans; OS-local OCR engines).
- Koharu: the entire `koharu-ml` crate (20+ model families through `koharu-torch`/`koharu-llama`/`koharu-diffusion`), `koharu-translator/src/local/`.
- KŌMA: mini-backend local engines (detection, segmentation, 8 local OCR engines, LaMa/AOT, enhance upscaler, local translators) + the Electron `model-manager/` download machinery.
- Model-weight licenses live on upstream HF repos, not in-tree — [MISSING] for all three; under cloud-only policy Zenith never bundles or redistributes weights anyway.

## 5. Translation Provider Table (cloud-relevant rows)

| Provider | Repo | Protocol / Endpoint | Key handling | Context/prompt |
|---|---|---|---|---|
| OpenAI / GPT | BT, KO, KS | OpenAI SDK / `…/v1/chat/completions` | BT profile (obfuscated config), KO OS keyring, KS env | system prompt + JSON schema; BT glossary/history/page summaries; KO `instructions`+context+page image |
| Gemini | BT, KO, KS | OpenAI-compat base | same trio | same; KO vision image part |
| Claude | KO, KS | `…/v1/messages` | KO keyring; KS env | KO shared prompt contract |
| DeepSeek / Grok / MiniMax / Z.AI / OpenRouter | BT(OR), KO, KS | OpenAI-compatible REST | same trio | OpenAI-style messages |
| DeepL | BT, KO, KS | REST form `POST /v2/translate` | key | DeepL native `context` field (KO deepl.rs:56-74) |
| Google Translate | BT (unofficial key), KS (free), KO Google Cloud v2 | REST | BT hardcoded key ⚠ | none (MT) |
| Microsoft/Azure | BT, KS | `api.cognitive.microsofttranslator.com/translate?api-version=3.0` | KS env key+region | none |
| Yandex Cloud | BT, KS | `translate.api.cloud.yandex.net/translate/v2/translate` | API key (+folder_id KS) | none |
| Caiyun | BT, KO | `api.interpreter.caiyunai.com/v1/translator` | token | none |
| Baidu | BT | REST + MD5 sign | appid+secret in params | none |
| LLMTranslator profile switching | BT | OpenAI SDK, profiles per task | SecretStore | glossary (`context/glossary.py`), rolling history window, memory checkpoints, token accounting; Arabic included in language map (`base.py:27-54`, `trans_llm.py:150-172`) |

## 6. Zenith Cloud AI Gateway — Required Capability Types

| Capability | What references used → cloud equivalents to pick |
|---|---|
| Text detection | All 3 local (CTD/ysgYolo/CTBD/RF-DETR); only Stariver is a true cloud detector API → vision-LLM detection (Gemini/GPT/Qwen-VL) or a hosted detection endpoint; KŌMA's `CloudModelSpec` catalog + BT `TextDetectorBase` interface are the patterns |
| Bubble segmentation | All local → vision-LLM mask/box output or cloud segmentation service; no cloud precedent in the repos |
| OCR | Cloud precedents: Google Vision (BT), Stariver (BT), Gemini/LLM OCR (BT `ocr_llm.py`, KS `cloud_ocr.py`) |
| Context/story analysis | BT `modules/context/*` (glossary, history window, page summaries, memory compaction, token usage) on chat LLMs — fully cloud-compatible |
| Translation | Richest coverage; adopt OpenAI-compatible transport as universal adapter + DeepL/Google/Azure/Yandex as MT fallbacks, strict-JSON contract |
| Inpainting/cleanup | Cloud precedents: BT `LLMInpaint` (gpt-image via `/images/edits`, Gemini image) and KS `cloud_cleaning.py` (tiled segments, retries) — directly reusable designs |
| Vision QC | No dedicated module in any repo → Zenith must design as a vision-LLM check pass |
| Upscaling | Only local ONNX (KS enhance) → cloud image APIs needed; no reference implementation |

Cross-cutting must-haves evidenced: quota/limit error classification (KO `send_json`), Retry-After-aware retry (KS `http_retry.py`), rate limiting + delays (BT LLM params), OS-keychain secrets (KO `koharu-secrets`, KS `secret_store.rs`), env-driven provider availability (KS `cloud_registry.py`).

---

**FILES EXAMINED:** (BT=BallonsTranslator, KO=koharu, KS=koma-studio)
BT `modules/{base.py, llm_chat.py, llm_image.py(جrep)}`, `utils/{registry.py, llm_profiles.py, secret_store.py}`, `modules/translators/{base.py, trans_llm.py, trans_google.py, constants.py}`, `modules/ocr/{base.py, ocr_google_vision.py, ocr_llm.py, ocr_stariver.py}`, `modules/textdetector/{detector_stariver.py, detector_ctd.py, detector_ctbd.py, detector_ysg.py}`, `modules/inpaint/{inpaint_llm.py, inpaint_default.py}` · KO `crates/koharu-translator/src/{provider.rs, backend.rs, prompt.rs, error.rs, remote/{mod.rs, openai.rs, deepl.rs}}`, `crates/koharu-secrets/src/lib.rs`, `crates/koharu-ml/src/lib.rs`, `packages/docs/models/providers.mdx` · KS `packages/mini-backend/core/{cloud_registry.py, http_retry.py}`, `models/translation/{factory.py, base_translator.py}`, `services/cloud_cleaning.py`, `apps/tauri/src-tauri/src/services/{llm.rs, secret_store.rs}`

**UNCERTAINTIES & GAPS:**
- Koharu `gemini.rs`/`google_cloud.rs`/`caiyun.rs` auth header details unconfirmed (endpoint URLs verified via grep only).
- KŌMA provider payload shapes catalogued via factory/imports; per-file request bodies not read line-by-line.
- BT `ocr_screen_ai.py`/`ocr_lens_proto.py`/`ocr_macos.py`/`ocr_windows.py` and Codex websocket protocol not read; classified by imports/names only.
- Model-weight licenses not present in any repo (live on Hugging Face pages) — all marked [MISSING].
- No repo implements cloud bubble segmentation or a dedicated vision-QC stage; Zenith's design there has no direct reference implementation.
