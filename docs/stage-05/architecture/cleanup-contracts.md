# STAGE 05 — CLEANUP PROVIDER CONTRACTS (PHASE 05 DELIVERABLE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Phase 05 · 2026-11-09 · Companion to `cleanup-data-model.md` (acceptance-matrix row 4). Encodes the Phase-04 research (`../providers/provider-capability-matrix.md`, `../providers/provider-validation.md`) into compile-checked TypeScript contracts: `src/shared/contracts/cleaning.ts` (198 lines, types + one pure predicate, zero runtime deps).

---

## 1. What this fixes (the E02 gap analysis, centrally re-verified)

The legacy `InpaintRequest` (`src/shared/contracts/ai.ts:103-107`) = `{ image: ImageRef; maskPolygon: number[][]; crop?: BBox }`:
- **no prompt** (required by Stability / flux-fill / OpenAI ≤32k chars) · **no mask raster** (polygon only — no semantics carrier) · **no source/target dims** (S5-008 dims-guard impossible) · **no budget guard** (no ledger / single-flight / no-double-spend) · no intent, no regionType. `crop` exists but is dead (runtime.ts never sets it). `InpaintResponse` has **no usage envelope** (unlike Detect/Translation/Context) — server cost can never flow to `recordUsage` for inpainting today.

This phase lands the CORRECT contract as a NEW module. `ai.ts` stays frozen (types-only phase); the legacy contract remains the mock pipeline's shape until the Phase-09/10 dispatch rework migrates `runtime.ts:456-465`.

## 2. Mask semantics & the conversion contract (FR-T5-004 / S5-004)

Zenith internal polarity: `maskToPng` emits white RGB with **alpha = mask value** → opaque-inside = `alpha255-repaint` (`maskOps.ts:295-307`, buffer contract at `:13`). OpenAI/Azure images/edits use **alpha=0 = edited** — inverted. The conversion is the ADAPTER's job (frozen FR-T5-004 wording).

`MaskSemantics` (5 literals): `alpha255-repaint` (Zenith) · `alpha0-edits` (OpenAI/Azure) · `white-edits` (Stability B/W, Replicate flux-fill/LaMa, Clipdrop) · `black-edits` (Replicate SD-inpainting @ e5a34f91 — proven version flip vs 95b72231) · `undocumented` (fal.ai today — NOT AVAILABLE until the V2 probe).

`MaskConversion` (4): `identity` (mock only — never a real provider) · `invert-alpha` (ALPHA0_EDITS: alpha′ = 255 − alpha) · `alpha-to-luminance` (WHITE_EDITS) · `invert-luminance` (BLACK_EDITS).

`MaskConversionSpec` carries the edge-case policy from the capability matrix §3: `antiAlias` (threshold-resmooth | passthrough), `dimsMismatch` (reject | resize-to-image), `maxMaskBytes` (OpenAI <4 MB → KŌMA tiling beyond). `MaskConverter.convert(zenithMaskPng, spec, imageDims)` is the byte-round-trip-tested V2 probe surface.

`MaskSemanticsDeclaration` = semantics + provenance (`documented` | `measured` | `undocumented`) + `versionPin` (MANDATORY when semantics is version-dependent — refuse unpinned) + `evidenceRef` (official artifact URL or V2 probe run id). The drift lesson is structural: `gpt-image-1` was shut down 2026-10-23 (17 days after the phase-14 spec froze it "SPEC-READY") — declarations must pin versions and cite evidence, never assert stability.

## 3. The request / result

`CleaningInpaintRequest`: `image: ImageRef` (egress must be isPathInside-contained — NFR-T5-003) · `mask: MaskSpec` (raster PNG in ZENITH semantics + authoritative polygon + bbox in source pixels + sourceWidth/Height + `imageHash` anchoring to `pages.hash` + maskVersion) · `prompt` · `intent: CleanupIntent` (from `cleaning/model` — no duplicate union) · `regionType` · `method: CleanupMethod` · `targetWidth/targetHeight` (S5-008: decoded result MUST match) · `budget: CleaningBudgetGuard`.

`CleaningBudgetGuard` (per-call serialization of the provider-validation §3 discipline): `estimatedCostUsd` · `spentUsd` · `perPageUsd` · `ledgerId` (ledger-before-send, PENDING→settled) · `singleFlightKey` = `(runId, pageId, regionId)` (blocks duplicate sends) · `billableNoRetryOnTimeout` — **known conflict flagged**: `gateway.ts:139-140` currently makes raw timeouts retryable, while provider-validation.md:45 forbids auto-retry on timeout for billable image calls; enforcement belongs to the Phase-09/10 cleaning dispatcher (`gateway.call` is frozen).

`CleaningInpaintResult`: decoded `width/height` (caller asserts vs targets) · `modelVersion` (pinned — echoes versionPin) · `semanticsApplied` (what the adapter actually sent — V2/QC attestation) · `usage: CleaningUsage` — field names (`prompt_tokens`, `completion_tokens`, `cost`) byte-identical to the existing envelopes so `gateway.recordUsage` picks them up WITHOUT schema change; extras `image_tokens` (OpenAI input_tokens_details) and `remaining_credits` (Clipdrop header).

## 4. ProviderMetadata — the 10 documentation axes (honesty gate)

Each axis is an `Axis<T>`: `{status:'documented', value, evidence:{sourceUrl, artifact, dateIso}}` | `{status:'measured', value, evidence:{probe: V1..V8, runId, dateIso}}` | `{status:'not-available', reason}` — **the failing axis is named, never silent**.

| Axis | Type | Closed by |
|---|---|---|
| endpoint | method/url/transport | V1 |
| auth | scheme/headerName | V1 |
| input | formats, sizes, maskFormat, maskMustMatchImageDims, **maskSemantics declaration**, promptRequired, extraParams | V2 (polarity probe) |
| output | formats, encoding, dimsPolicy, maxOutputDims | V3 |
| errors | httpStatus → AiErrorCode + retryable + charged | V4 |
| pricing | model/unit/usd (null = UNCERTAIN until V5) | V5 |
| rateLimits | rpm/concurrency/retryAfterHonored | V6 |
| retention | windowHours/trainsOnInput/termsUrl/**consentWording** (pre-upload consent text) | V7 |
| windows | runnerRunId (real Windows runner only) | V8 |

`isProviderAvailable(meta)` = every axis documented-or-measured — the FR-T5-004 gate: a capability exists ONLY with all axes proven, otherwise NOT AVAILABLE. (9 `Axis` fields; V1 proves endpoint+auth together — mapping noted in the JSDoc.)

`ProviderValidationVerdict` records the V1–V8 run (polarity fixtures sha256s, dims parity, measured cost/rpm, retention quote, Windows run id) — the Phase-09/10 evidence artifact.

`InpaintingAdapter` = metadata + maskSemantics + converter + `inpaint(req, ctx)` throwing `AiError` with the EXISTING 12-code taxonomy only (no new codes — 413/415/422 land on today's default `AI_PROVIDER_ERROR`; the `AI_INVALID_INPUT` example in provider-validation.md:57 is a doc bug to correct at the V4 probe). Deliberately NOT `AnyAiProvider`: the legacy InpaintRequest cannot carry prompt/maskPng/dims/budget.

## 5. Error-taxonomy mapping (V4, frozen in the contract types)

400-shape → `AI_BAD_RESPONSE` · 401/403 → `AI_AUTH` · 402/quota → `AI_QUOTA` · 404 dead-model → `AI_PROVIDER_ERROR` · 413/415/422 → `AI_PROVIDER_ERROR` (default today) · 429 → `AI_RATE_LIMITED` (retryable) · 5xx → `AI_PROVIDER_ERROR`. The axis carries `charged` (Stability/fal/Replicate do not bill failed runs) instead of inventing codes. Known pre-existing gaps registered, NOT fixed here: `AI_PROVIDER_ERROR` has no i18n key (errors.ts:5-17); the doc example `AI_INVALID_INPUT` does not exist in the taxonomy.

## 6. Test evidence

`tests/unit/cleaning-contracts.test.ts` (4 tests): source-import freeze (exactly 3 imports: domain/types, ./ai, cleaning/model — none from services/gateway) · MaskSemantics 5-literal set · `isProviderAvailable` truth table over ALL 9 axes (all-documented ⇒ true; any single axis not-available ⇒ false — endpoint and windows asserted by name) · error-axis entries ⊆ the 12 AiErrorCode literals (all 12 covered).

## 7. Limitations

- **Types + predicate only** — no adapter implementation, no registry/gateway wiring, zero live calls (V1–V8 probes are Phase 09/10; fal polarity and 3 OpenAI axes remain UNCERTAIN until then — carried over from Phase-04's documented limitations).
- The budget-guard discipline (`billableNoRetryOnTimeout`, ledger-before-send) is CONTRACTUAL data this phase — enforcement lands with the dispatcher.
- `MaskSpec.rasterPng: ImageRef` permits the `data:` variant for in-memory flows; persisted artifacts remain path-only (enforced by the model validators, see data-model doc §6).
