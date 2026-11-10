# STAGE 05 — PHASE 04: CLOUD-INPAINTING PROVIDER CAPABILITY MATRIX

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Executed: 2026-11-09 · Produced by the Main Agent from P05-D04 (OpenAI proof), P05-D05 (non-OpenAI landscape), P05-D06 (mask polarity), P05-D09 (cost/budget), P05-D10 (adversarial re-derivation) + **Main-Agent central re-verification of every load-bearing claim** (§6 records the adjudications). Verbatim archive: `../agents/phase-04-reports.md`.

**Proof standard (from `../requirements-freeze.md` FR-T5-004):** a provider capability exists ONLY with proven endpoint / auth / input formats + mask semantics / dims + output / errors / pricing / rate limits / retention / Windows behavior — otherwise **NOT AVAILABLE**, with the failing axes named. **No live API call was made in this phase** — every proof below is documentation-level (official machine artifacts or fetched official pages); pricing/limits/retention axes that could not be verified are marked **UNCERTAIN — live probe (Phase 09/10)**, never counted as available.

**Provenance discipline:** OpenAI's web domains are Cloudflare-hard-blocked from the research sandbox (P05-D04 §1.1) — OpenAI facts below derive from OpenAI's **official machine artifacts** (the `openai/openai-openapi` spec YAML and the `openai/openai-node` v7.53.0 SDK, master commit 2026-11-08), which are the sources the platform reference is generated from. All other providers were verified against fetched official pages (URL lists in the archive). Community pricing (LiteLLM catalog) is labeled NON-OFFICIAL wherever used.

---

## 1. THE DRIFT REPORT — the frozen phase-14 spec vs live reality (headline finding)

The stage-4/phase-14 matrix froze **"OpenAI images/edits — SPEC-READY, multipart verified feasible"** targeting model `gpt-image-1` (`docs/pre-layer-3/phase-14/PROVIDER_CAPABILITY_MATRIX.md` row 4 — central-verified verbatim). Independently derived by P05-D04, re-derived by adversarial P05-D10, and **triple-confirmed by Main-Agent central verification** (openai-node CHANGELOG line 171):

> **`gpt-image-1` was shut down on October 23, 2026** — 17 days after the phase-14 spec froze on it. Official replacement guidance: `gpt-image-2.5-sunburst` or `gpt-image-2.5-flare`; the documented default is `gpt-image-2` for Responses tools, `gpt-image-2.5-sunburst` for JSON-body edits. `dall-e-2`/`dall-e-3` were retired 2026-05-12; `/images/variations` answers 410.

| Axis | Frozen (phase-14) | Live (2026-11-08 artifacts) | Class |
|---|---|---|---|
| Model | `gpt-image-1` | **shut down 2026-10-23**; current edit-capable: `gpt-image-1-mini`, `gpt-image-1.5`, `gpt-image-2`, `gpt-image-2.5-sunburst/-flare`, `gpt-image-2.6-*` | **BREAKING** — re-base the adapter onto the 2.5 family |
| Endpoint | `POST /v1/images/edits`, multipart | path/method unchanged; **+ JSON body mode** (images/mask by URL, data-URL, file_id) | NON-BREAKING (additive) |
| Input limits | unspecified | png/webp/jpg **<50 MB ×16**; prompt ≤32k chars; **mask PNG <4 MB, same dims as first image** | NON-BREAKING (fills hole; 4 MB mask ⇒ KŌMA-style tiling ≤~1800 px remains mandatory) |
| **Mask semantics** | "INVERTED vs OpenAI" (PL3-159) | **unchanged: alpha=0 (fully transparent) = edited** — identical wording in spec YAML + both official SDKs | **NO DRIFT — S5-004 stands exactly as filed** (§3) |
| Output | unspecified (b64/url era implied) | **b64_json only** for GPT image models; `response_format` deprecated/unsupported; `output_format` png/jpeg/webp/gif | **BREAKING if the adapter sends `response_format`** — parse `data[0].b64_json` only |
| Sizes / quality | unspecified | 3 standards + `auto` retained + **arbitrary WIDTHxHEIGHT** (÷16, 1:3–3:1, ≤3840×2160); quality low/medium/high (+xhigh/max on 2.5) | NON-BREAKING (extension) |
| New capabilities | — | `markup` overlay (2.5 family; **mutually exclusive with mask**), streaming edits (`partial_images` 0–3), `safety_identifier` (replaces deprecated `user`) | NON-BREAKING (adapter must send exactly one of mask/markup) |
| Errors | none documented | 400/403 (model-access)/410/429 (+`Retry-After`)/500/503 + image-specific enum (`image_too_large`, `image_content_policy_violation`, …) | NON-BREAKING (fills hole; maps onto Zenith's 12-code AI_* taxonomy) |
| Pricing | "KB ~$0.02–0.19/img" | official page unreachable from sandbox; community catalog: **$8/1M input + $30/1M output image-tokens** (2.x family) | **UNCERTAIN — live probe** (frozen per-image range is stale for the token-billed family) |
| Rate limits / retention | "KB tiered" / "KB OpenAI terms" | tier tables + terms pages unreachable | **UNCERTAIN — live probe** |
| Windows / FormData | sandbox-proven native FormData | confirmed: global `FormData`/`Blob`, zero native deps (SDK source) | NO DRIFT (axis VERIFIED) |

**Consequence for FR-T5-004:** the OpenAI adapter spec must be **re-frozen onto `gpt-image-2.5-sunburst`** (documented default) with `response_format` dropped and b64-only parsing — a documentation change in the Phase-05 contracts, not a redesign (endpoint, auth, multipart, and mask semantics all survived verbatim).

## 2. The 10-axis capability matrix (documentation-level proofs)

### 2.1 OpenAI platform — **AVAILABLE (7/10 axes proven; 3 UNCERTAIN)** — P05-D04

Endpoint `POST /v1/images/edits` (multipart or JSON) · Bearer key (+org/project headers) · image png/webp/jpg <50 MB ×16, prompt ≤32k · **mask PNG <4 MB, same dims as first image, alpha=0=edited** · output b64_json only; sizes 3 standards + arbitrary ÷16 (≤3840×2160); quality low..max · full error taxonomy (maps to AI_* codes) · pricing/limits/retention **UNCERTAIN (live probe)** · Windows: pure HTTPS on global FormData/Blob, zero native deps — Electron-main compatible (matches Zenith's existing `openaiCompat.ts` fetch pattern). Model family re-based to 2.5 (§1). `usage.input_tokens_details.image_tokens` + `output_tokens` are returned ⇒ exact post-hoc billing is possible.

### 2.2 Stability AI — **AVAILABLE (9.5/10)** — P05-D05 §2a

`POST /v2beta/stable-image/edit/inpaint` (+ `/edit/erase` mask-based removal, `/edit/outpaint`, `/edit/search-and-replace` maskless) · Bearer key · multipart image + prompt + optional `mask` (**B/W: black=0 strength, white=max**; alpha-channel alternative: transparent=inpaint; auto-resize on dims mismatch) + `grow_mask` 0–100 (default 5) · output fixed at **4 MP**, png/jpeg/webp, raw-bytes or JSON accept · errors 400/401/402/403/413/422/429/500 with `finish-reason: CONTENT_FILTERED` · **5 credits = $0.05/call flat** (failed generations not charged) · 150 req/10 s (429 → 60 s block) · retention: async results 24 h; no explicit "never train" statement found → partially UNCERTAIN · Windows: official Node sample, plain multipart. Best documentation × price clarity of the field.

### 2.3 Replicate — **AVAILABLE (platform + 5 verified mask models)** — P05-D05 §2b + central adjudication §6.1

`POST /v1/predictions` (or `/v1/models/{owner}/{name}/predictions`, `Prefer: wait` for sync) · Bearer `r8_` token · JSON input, images as URL/local-file/base64 · **mask models verified live:** `black-forest-labs/flux-fill-dev` (**mask: white=inpaint**, image ≤1440×1440, $0.001525/s, **FLUX.1-dev non-commercial license** — commercial use needs a BFL license), `stability-ai/stable-diffusion-inpainting` (**white=inpaint** on the current `95b72231` version — **the older `e5a34f91` documented black=inpaint: a proven polarity flip between versions of the same model** — P05-D06), `lucataco/sdxl-inpainting` (mask same-size documented), `allenhooo/lama` + `twn39/lama` (LaMa — `image`+`mask` required inputs; **`allenhooo/lama` ≈ $0.00022/run on T4 — central-verified live: HTTP 200, $0.000225/s, 4545 runs/$1**; the best line-art-safe non-generative fit) · errors: 429 + prediction-level `E####` codes · billing per-second by hardware (prepaid or arrears) · **600 predictions/min** · **API prediction inputs/outputs/files auto-removed after 1 h** (privacy-friendly) · Windows: official Node ≥16 SDK, pure JS.

### 2.4 fal.ai — **AVAILABLE (3 verified endpoints; mask polarity UNDOCUMENTED)** — P05-D05 §2c + central adjudication §6.2

`https://fal.run/fal-ai/lama` (sync) / `queue.fal.run` (queue) · `Authorization: Key $FAL_KEY` · `fal-ai/lama` (`image_url` + `mask_image_url` required; "$0 per compute seconds" documented — verify with live balance probe), `fal-ai/flux-pro/v1/fill` (`prompt`+`image_url`+`mask_url` required, dims must match; **$0.05/MP**; commercial-friendly pro model), `fal-ai/flux-lora-fill` ($0.035/MP), `fal-ai/nano-banana-pro/edit` (central-verified live HTTP 200; mask-in + $0.15/image per P05-D09) · **mask polarity (white vs black) NOT documented on any schema page → axis UNCERTAIN** · errors: 422 may be charged if GPU time spent; `content_policy_violation` non-retryable · concurrency-based limits (2 → 40 with credit history) · files on CDN ≥7 days (lifecycle header available) · Windows: `@fal-ai/client`, PowerShell samples in docs. `fal-ai/flux/dev/fill` = 404 (not offered); **`fal-ai/bria/fibo-2/edit` = 404 on central re-verification → EXCLUDED from this matrix** (§6.2).

### 2.5 Azure OpenAI images — **AVAILABLE (same surface; pricing values opaque)** — P05-D05 §2e

`POST https://{resource}.openai.azure.com/openai/deployments/{id}/images/edits?api-version=2025-04-01` · `Api-Key` header or Entra ID · multipart image (<50 MB ×16) + optional **mask: "fully transparent pixels (alpha of zero) … same dimensions"** (identical semantics to OpenAI platform — P05-D06 confirmed from learn.microsoft.com) · sizes as OpenAI · per-token pricing **structure** documented (Global/Regional/Data-Zone + 50% batch) but exact $ values are JS-rendered placeholders → **price values UNCERTAIN** · rate limits per-deployment quota → UNCERTAIN · retention: Azure content-filtering defaults, not verified → UNCERTAIN · Windows: plain HTTPS multipart. Ranked below OpenAI platform (deployment + gateway friction).

### 2.6 Clipdrop Cleanup (Jasper) — **AVAILABLE (true-mask API; maintenance risk)** — P05-D05 §2f

`POST https://clipdrop-api.co/cleanup/v1` · `x-api-key` (request via contact) · multipart `image_file` (JPG/PNG ≤16 MP ≤30 MB) + **`mask_file` PNG same resolution, pure B/W: 0=keep, 255=clean up** + `mode` fast|quality · output PNG same dims · credit headers (`x-remaining-credits`) · 1 credit/call, 100 free dev credits · 60 req/min · JSON errors · curl/JS/Python samples. Caveats: "Clipdrop is part of Jasper now" banner; per-credit $ price client-rendered → **price value UNCERTAIN**; docs partially 404 (P05-D06) → maintenance risk.

### 2.7 Segmind — **REPORTED candidate (P05-D02 landscape; NOT centrally re-verified this phase)**

`magic-eraser` (LaMa as cloud API ≈ $0.0027/run), `bria-eraser` (mask, manual/auto), `flux-fill-pro`, `sdxl-inpaint` — documented API surface per P05-D02's fetched pages; DNS unreachable from the P05-D09 sandbox. Carried as a **landscape lead for Phase 09/10 verification**, not counted as proven here.

### 2.8 Honest exclusions (NOT AVAILABLE for FR-T5-004 — failing axis named)

| Provider | Verdict | Failing axis |
|---|---|---|
| Google Gemini image models (nano-banana family, gemini-3.x-image) | **NOT AVAILABLE for mask-based inpainting** | Input items are text+image only — **no mask parameter exists**; "inpainting" is conversational semantic masking (whole-image editing is a different, non-FR-T5-004 capability) — P05-D05 §2d |
| cutout.pro Image Retouch | NOT for FR-T5-004 | **rectangles only** — no free-form mask input |
| deepai | NOT AVAILABLE | no inpainting API in catalog |
| remove.bg | Not-inpainting | background segmentation only; migrates to Leonardo.Ai 2026-12-01 |
| Picsart | UNCERTAIN | bot-walled (202/520) — unverifiable from this environment |
| AOT (any cloud host) | NOT AVAILABLE | P05-D10 Attack 2: found nowhere as a documented cloud API |
| `zhiqw2002/lama` (Replicate) | STALE SLUG | 404 — central-verified; use `allenhooo/lama` / `twn39/lama` |

## 3. Mask-polarity contract (S5-004 made precise) — P05-D06

Zenith's internal convention (central-verified): `MaskBuffer` **0=outside, 255=inside=repaint** (`maskOps.ts:13`); `maskToPng` emits white RGB with **alpha = mask value** (`maskOps.ts:295-307`) — i.e. opaque-inside. `InpaintRequest` today carries only `{image, maskPolygon, crop?}` — **no prompt, no maskPng** (`ai.ts:103-107`, central-verified); no conversion layer exists anywhere.

| Target | Convention (cited) | Conversion from Zenith (255=repaint) |
|---|---|---|
| OpenAI platform + Azure images/edits | **alpha=0 (fully transparent) = edited**; PNG <4 MB, same dims as first image | **ALPHA0_EDITS — invert alpha** (`alpha = 255 − value`); the untranslated mask inpaints the *complement* of every bubble — a silent quality catastrophe that passes any "200 OK" smoke test |
| Stability edit/inpaint (+erase) | B/W grayscale: **black=0 strength, white=max**; `grow_mask` 0–100 (inpaint) / 0–20 (erase); alpha alternative (transparent=inpaint) | **WHITE_EDITS — alpha→opaque grayscale** (value as luminance) |
| Replicate flux-fill-dev | **white=inpaint**, black preserved; image ≤1440×1440 | WHITE_EDITS + **downscale guard** (page maxSide 1800 > 1440 cap) |
| Replicate stable-diffusion-inpainting | white=inpaint on current version — **black=inpaint on the older `e5a34f91`** (proven version flip) | **VERSION-PINNED WHITE_EDITS — pin the model version hash**; refuse unpinned |
| LaMa (convention, fal/Replicate pages) | mask=1.0 (white) = hole (LaMa repo code) | WHITE_EDITS |
| fal.ai (lama / flux-pro-fill / nano-banana-pro) | **UNDOCUMENTED** on schema pages | **NOT AVAILABLE until probed** — Phase-09/10 empirical polarity probe before any call |
| Clipdrop cleanup/v1 | pure B/W: **0=keep, 255=clean up** | WHITE_EDITS (direct) |

**Adapter contract (spec only — Phase 05+ implements):** `maskToProviderPng(zenithMaskPng, providerSpec, imageDims) → providerMaskPng`, living in the adapter layer per FR-T5-004; edge cases: anti-aliased/partial alpha (threshold then re-smooth), mask dims ≠ image dims (resize or reject per provider), non-PNG input, mask ≥4 MB (tile per KŌMA blueprint), version drift (pin + probe). Byte-level round-trip golden fixtures + a budgeted live polarity probe are specified in `provider-validation.md`.

## 4. Cost model per typical manga page (1800×2600, 5 text regions) — P05-D09 + central corrections

Strategy **A** = 5 per-region calls; strategy **B** = 1 whole-page call (merged mask). Arithmetic in P05-D09 §4; per-page estimates:

| Provider | A (per-region) | B (whole-page) | Notes |
|---|---|---|---|
| Stability edit/inpaint | $0.25 | $0.05 | flat $0.05/call; output fixed 4 MP ⇒ resize-back needed |
| Replicate `allenhooo/lama` | ~$0.0011 | ~$0.00022 | **central-verified $0.00022/run**; non-generative, line-art-safe |
| Replicate `lucataco/sdxl-inpainting` | $0.011–0.028 | $0.0035–0.015 | per-second estimate, runtime varies |
| Replicate flux-fill-dev | $0.20 | $0.04 | $0.04/output image, page auto-scaled ≤1440² |
| fal flux-pro/v1/fill | $0.20 | $0.04 | $0.05/MP |
| fal nano-banana-pro/edit | $0.75 | $0.15 | page-exists central-verified; price per P05-D09 |
| OpenAI gpt-image-2 (community pricing) | ≈$0.32 | ≈$0.13–0.28 | **NON-OFFICIAL + UNCERTAIN** until live probe |

In-tree cost substrate (central-verified): `inpaintPolicy.ts:20-23` caps at **$0.50/page ÷ $0.04/tile = 12 tiles max** (1800 px side / 160 px overlap) — but those prices are **synthetic** (S5-001-era) and `budgetUsd: null` / `maxRequestsPerRun: null` defaults leave caps OFF (S5-003, `settingsService.ts:8-9` central-verified). No candidate provider documents billing idempotency keys; Stability/fal/Replicate do not charge failed runs — the residual double-spend vector is timeout-then-retry.

**Budget-defaults design (recommendation for Phase 13, not a commitment):** `budgetUsd` default **$1.00** (covers ~25 pages at the cheapest verified $0.04/page path, or ~4 pages at Stability per-region) + `maxRequestsPerRun` default **60** (12 pages × 5 regions); ledger-before-send (pending → settled with response `usage`), single-flight per (runId, pageId, regionId), no auto-retry on AI_TIMEOUT for billable image calls.

## 5. Verdict — ranked real candidates for FR-T5-04 today

1. **Replicate (composite):** `allenhooo/lama` for line-art-safe dust/defect removal (~$0.00022/run — verified live) + `flux-fill-dev` for generative redraw (license caveat: FLUX1-dev non-commercial — commercial use needs BFL license; `lucataco/sdxl-inpainting` as the commercial-uncumbered SDXL alternative) + 1-h data auto-removal.
2. **Stability AI edit/inpaint + edit/erase:** cleanest single-endpoint contract, flat $0.05/call, explicit B/W mask + `grow_mask`; prompt-guided (fits "redraw", riskier for pure line-art preservation).
3. **OpenAI platform images/edits (re-based to gpt-image-2.5 family):** strongest error/usage contract, b64-only, arbitrary sizes; 3 axes UNCERTAIN until the live probe (pricing tiers, rate limits, retention).
4. **fal.ai:** price-competitive ($0.05/MP pro-fill, $0 LaMa) but **mask polarity undocumented — blocked for integration until the Phase-09/10 polarity probe**.
5. **Azure OpenAI:** same surface, deployment friction, opaque price values.
6. **Clipdrop Cleanup:** true-mask deterministic removal, but Jasper-migration + hidden credit price = maintenance/price risk.

**Landscape truth (P05-D10 Attack 2, corrected by central adjudication):** mask-based cloud inpainting EXISTS (plural providers); actual **LaMa** hosting exists on BOTH fal.ai and Replicate (`allenhooo/lama` — live); **AOT exists nowhere as a cloud API**; no provider documents manga line-art quality — diffusion inpainting remains the weaker-for-line-art mainstream, which is exactly why the traditional engine (FR-T5-008) and the review lifecycle (FR-T5-014) carry the quality story.

## 6. Central-verification adjudications (Main-Agent, by hand)

1. **Replicate LaMa conflict (P05-D05 vs P05-D09/P05-D10):** D05 reported `allenhooo/lama` + `twn39/lama` live; D09 ("LaMa on Replicate all-404") and D10 ("gone, absent from sitemap") reported dead. **Adjudicated by direct fetch: `allenhooo/lama` = HTTP 200 with `image`+`mask` required inputs, T4 hardware, $0.000225/s ≈ $0.00022/run; `twn39/lama` = 200; `zhiqw2002/lama` = 404 (stale slug — the source of the D09/D10 result). D05 WINS; the matrix above carries the corrected state.**
2. **fal.ai BRIA fibo-2/edit (P05-D09's "best cost/fidelity fit", $0.04/image):** **direct fetch = HTTP 404 → EXCLUDED from the matrix.** P05-D09's fal rows are re-scoped to `fal-ai/lama` + `flux-pro/v1/fill` + `nano-banana-pro/edit` (all central-verified live 200).
3. **gpt-image-1 shutdown (P05-D04 + P05-D10):** triple-confirmed — openai-node CHANGELOG line 171 fetched and read by the Main Agent verbatim: "gpt-image-1 was shut down on October 23, 2026; replace explicit selections with gpt-image-2.5-sunburst or gpt-image-2.5-flare."
4. **In-tree spot-checks (also independently confirmed by P05-D10):** `mock.ts` inpaint = identity passthrough with explicit fake-result warning ✓ · `maskOps.ts:295-307` alpha=mask-value (opaque inside) ✓ · `settingsService.ts:8-9` `budgetUsd: null` ✓ · **ERRATUM vs the Phase-03 registry narrative: no commented-out images-edits block exists in `openaiCompat.ts` (zero `images` references in that file) — the images-edits mention is a documentation comment at `providerRegistry.ts:40` (+ `ai.ts:20`) pre-declaring the kind.** The Phase-03 conclusion (zero real image-editing providers) is unaffected; only the citation location is corrected.
5. **25-category enumeration:** not present in-tree (21/25 pinned by matrix rows) nor in the owner's vision document (central-checked) — provisional reconstruction labeled HYPOTHESIS in `../references/reference-analysis.md` §6.

---

## 7. PHASE-09 AMENDMENT — 2026-11-10 (adapter substrate landed; zero live probes executed — no credentials)

**Executed by the Phase-09 panel (10 real subagents H01..H10 + Main-Agent central verification, adjudications 09-1..09-21). This section is a date-stamped amendment per §6 standing discipline: the frozen rows in §1–§6 above are untouched.**

### 7.1 What landed in-tree (code)

- `src/main/services/ai/providers/providerCapabilities.ts` — this matrix ENCODED as the frozen `ProviderMetadata` records (7 providers × 10 axes) + `INPAINT_MASK_SPECS` (5) + `INPAINT_VALIDATION_VERDICTS` (7) + the merged HTTP classifier (adjudication 09-7) + version pins. **Every axis marked UNCERTAIN above is encoded `not-available` with its failing reason — never `documented`.**
- `src/main/services/ai/providers/inpaintMaskConverter.ts` — the S5-004 mask-semantics converter (alpha-only read; `threshold-resmooth` := threshold ≥128 to pure binary with NO morphological smoothing — a majority filter provably deletes 1px lines and dust specks, the primary LaMa use case, adjudication 09-4 per H05-A2-1; `passthrough` for Stability's documented grayscale strength).
- `src/main/services/ai/providers/inpaintingAdapters.ts` — the 5 family adapters (openai-images re-based to `gpt-image-2.5-sunburst` with b64-json-only parsing, no `response_format`, no `markup`; stability with `grow_mask=0` — the exact user mask, FR-T5-002; replicate with pinned version hashes + `Prefer: wait` + SSRF-allowlisted output download; clipdrop pure-B/W). Tiled plans refused loudly until FR-T5-012.
- `src/main/services/ai/cleaningInpaint.ts` — the single egress orchestrator: consent gate default-closed (FR-T5-016), fail-closed budget (S5-003: null cap ⇒ refusal for real providers), synchronous single-flight (FR-T5-015), pending→settled call ledger, ONE attempt — no auto-retry on billable timeout (protocol §3), egress containment via realpath `isPathInside` (S5-002).

### 7.2 Version pins (live public-page fetches 2026-11-10, no auth)

- `allenhooo/lama` @ `cdac78a1bec5b23c07fd29692fb70baa513ea403a39e643c48ec5edadb15fe72`
- `black-forest-labs/flux-fill-dev` @ `a053f84125613d83e65328a289e14eb6639e10725c243e8fb0c24128e5573f4c`
- `lucataco/sdxl-inpainting` @ `a5b13068cc81a89a4fbeefeccc774869fcb34df4dbc92c1555e0f2771d49dde7` (metadata-only — refused)
- `twn39/lama` @ `2b91ca2340801c2a5be745612356fac36a17f698354a07f48a62d564d3b3a7a0` (landscape alternative, not encoded — `allenhooo/lama` remains the primary per §2.3)

### 7.3 Honest axis-state changes (all DOWNgrades or pins — never silent upgrades)

- **OpenAI pricing/rate-limits/retention: re-attempted 2026-11-10 from this environment → HTTP 403 (Cloudflare) — remain `not-available` (community catalog stays NON-OFFICIAL, never encoded as value).**
- **fal-ai-mask: REFUSED** — input axis `not-available` (mask polarity undocumented on every schema page; `MaskConversionSpec.to` excludes `undocumented` — the adapter is unconstructible by design until V2).
- **replicate-lucataco-sdxl: REFUSED** — input axis `not-available` (polarity undocumented on the model page, P04-D06) AND no frozen Phase-06 dims family exists for it (the frozen `PROVIDER_DIMS_POLICIES` table has exactly 6 families; amending it is a documented later-phase decision, never a local copy in an adapter).
- **Azure OpenAI: named exclusion** (pricing values JS-rendered/opaque — failing axis: pricing; re-based surface identical to openai-images-edits; ranked last by §5).
- **LaMa polarity (the §2.3/§3 tension resolved, adjudication 09-3):** encoded `white-edits` with provenance `documented` + evidenceRef = LaMa repo `saicinpainting/training/data/masks.py` (algorithm-level convention: mask=1.0=hole) + explicit `polarity-caveat` extraParam: hosting-level mask handling unverified until the V2 live probe (the P04-D06 hypothesis register stands).
- **windows axis: `not-available` for ALL 7** — the Phase-09 Windows run of the adapter test suite is recorded as **V8-partial (construction-level)** evidence in the ledger only, NEVER as a ProbeEvidence axis flip (adjudication 09-1 — the A1-1 trap: a CI run must never make a never-called provider read as available).

### 7.4 Tier separation (the honesty contract, adjudication 09-1)

- **Tier-1** (`isProviderAvailable`): all 9 axes documented/measured → **false for all 7 today** (each has ≥1 `not-available` axis — this is the intended state, not a gap).
- **Tier-2** (`INPAINT_VALIDATION_VERDICTS`): the ONLY consumer-facing availability signal → **all 7 `not-available`**: live probes V1–V7 were NOT EXECUTED (no provider credentials exist in this environment; the protocol §6 consented-budget line item was **not obtained at Phase-09 entry** — recorded). No probe, no upgrade — "Documentation drifts; only probes date-stamp the truth" (§1 of the validation protocol).

### 7.5 What remains for any AVAILABLE verdict (unchanged from the protocol)

V1 (auth) → V2 (live polarity — both variants, budgeted) → V3 (contract round-trip) → V4 (live error injection incl. the three open OpenAI questions) → V5 (billed-cost verification) → V6 (rate-limit measurement) → V7 (retention archive) → V8 (wire-level Windows parity) — all requiring owner-provided keys + explicit consented budget per §6.
