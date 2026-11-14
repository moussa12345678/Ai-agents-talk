# PHASE 21 — PRIVACY & BUDGET (NFR-T5-003 evidence doc)

**Rows 23 + 24 · FR-T5-015 (budgets) / NFR-T5-003 (privacy gates)** — every claim below cites a green test at the landing head.

## 1. Budget laws (row 23)

| Law | Witness (test title, green) |
|---|---|
| Settings defaults = absence, never an invented number (`budgetUsd: null`, `maxRequestsPerRun: null`) | `settings-defaults-null-cap` (cleaning-budget-privacy) |
| Gateway budget guard stops the next call BEFORE the network (requests cap + USD cap, re-checked before every attempt) | `gateway-budget-guard-cleaning-context` (cleaning-budget-privacy) |
| Cleaning path is fail-closed (S5-003): real provider + NO `perPageUsd` ⇒ `AI_BUDGET_EXCEEDED: لا سقف ميزانية مضبوط — الرفض الاحترازي` + `blocked` usage row + ZERO fetch | `engine-fail-closed-no-cap` (cleaning-budget-privacy) · `budget-exhaustion-engine-level` variant 2 (cleaning-failure-injection) |
| Spent+estimate > cap ⇒ refusal BEFORE any send (zero fetch — counter witness) | `budget-exhaustion-engine-level` variant 1 (cleaning-failure-injection) |
| Retry never double-spends: the retry carries the ledger's committed estimate as `spentUsd` and the refusal fires with the fetch counter unmoved | `retry-no-double-spend` (cleaning-budget-privacy) |
| Invalid budget values (NaN/negative/zero-cap) refused by the PURE validator before any job row or network (`TEXT_REMOVAL_INVALID:CLOUD_PARAMS_INVALID@cloudBudget.*` — stricter than the orchestrator's message, which stays pinned at orchestrator level) | `budget-invalid-values-engine-refusal` (cleaning-budget-privacy) |
| Timeout settles honestly: `settled-timeout-unsettled` + `errorCode AI_TIMEOUT` + exactly ONE fetch (no auto-retry — single-attempt law) | `timeout-settled-unsettled` (cleaning-failure-injection) |

Budget param path: `params.cloudBudget { estimatedCostUsd, spentUsd, perPageUsd }` — `src/shared/cleaning/textRemoval.ts:367`, validated `:382-398`, consumed `src/main/services/cleaning/textRemoval.ts:1123-1130`.

## 2. Consent gate (row 24 — NFR-T5-003 gate 1)

- Default CLOSED: `cloudInpaintAllowed?.() ?? false` (`cleaningInpaint.ts:259-262`) — engine witness `engine-consent-gate-closed` (cleaning-budget-privacy): `AI_CAPABILITY_MISSING` + `blocked` usage row + zero fetch + zero ledger rows.
- Opened ONLY by explicit user choice: the IPC layer force-opens exclusively for `method === 'cloud-inpainting'` (`cleanupIpc.ts:222-224`, adjudication 16-4); engine-level positive witness `engine-consent-open-with-cap`.
- Mock path exempt (no network/no cost): `mock-path-gates-exempt` (existing orchestrator battery).

## 3. Provider identity & honesty (row 24 — gate 2)

- Job/artifact rows carry the REAL provider id (`providerId`) and `providerMeta` (model, warnings, semanticsApplied) — asserted live in `engine-consent-open-with-cap` and `provider-switch`.
- Mock results are ALWAYS labeled: artifact `providerMeta.warnings` contains «نتيجة وهمية — مزود وهمي لا ينظف فعلياً (قاعدة المشروع §20/صف 33)» verbatim — `provider-identity-mock-honesty`. No fake success, ever.
- Retention/consent wording exists as data (`ProviderRetentionAxis` incl. `consentWording`) for the future settings-UI dialog — surfaced display is a documented pending item (not claimed done).

## 4. Egress containment (row 24 — gate 3)

- Every cleaning egress read is anchored: R-ANCHOR (`isPathInside` + `sha256 == pages.hash`) at every engine (`textRemoval.ts:908-921`, siblings), then the orchestrator's `readContained` (`cleaningInpaint.ts:134-146`) receives in-memory BYTES only — the adapter is structurally network-only-after-containment.
- Escape witness: a byte-identical copy of the original planted OUTSIDE the project root (same sha — containment is the ONLY operative gate) ⇒ `ANCHOR_STALE` before any fetch, original untouched — `egress-anchor-escape` (cloud AND traditional runs).
- Orchestrator-level containment (`EGRESS_CONTAINMENT`, `FILE_READ_FAILED`, `BYTES_OR_PATH_REQUIRED`) pinned by the existing battery: `containment-outside-root/-missing-file/real-file-inside-root` (cleaning-inpaint-orchestrator).
- HONEST RESIDUE (registered, NOT claimed fixed): the TRANSLATION pipeline still forwards uncontained `image.path` on detection/ocr/vision-qc (`runtime.ts:249,300,740`; `zenithAgent.ts:179`; the read primitive `openaiCompat.ts:218`) — S5-002 residue. It belongs to the translation runtime, outside this stage's code-freeze discipline; carried in the defect ledger.

## 5. Decode limits & response validation (row 24 — gate 4)

- Engine-level end-to-end bomb: b64 response with a forged `100000×100000` IHDR ⇒ `AI_BAD_RESPONSE:RESULT_DECODE_FAILED:Input image exceeds pixel limit`, zero artifacts — `decode-limit-bomb`.
- Adapter-level caps (existing battery, cited): 64MB response cap, 90M b64-char cap, per-family `limitInputPixels`, `PROVIDER_DIMS_MISMATCH` + resize-back validation — `cleaning-inpaint-adversarial` §A2/§A5; engine-level wrong-dims path documented in `cleaning-failure-injection` test 5 (the adapter catches it first — the engine's check is a defensive backstop).
- SSRF allowlist (Replicate download): 10 forms pinned in `cleaning-inpaint-adversarial` §A4.

## 6. Keys never leak (rows 22-24 shared law)

- A 429 body carrying `api_key=sk-secret…` reaches `cleanup_jobs.error` as `api_key=[REDACTED]` — end-to-end witness `key-redaction-end-to-end` (cleaning-failure-injection). `redact()` (`errors.ts:63-70`) covers Authorization/api-key headers, `sk-` and `github_pat_` literals, bearer tokens; every adapter error body and endpoint log passes through it.
- Keys live in the vault (safeStorage/MemoryVault in tests) and go ONLY into request headers — never into logs, job rows, or usage records (asserted by the same witnesses).

## 7. What is honestly NOT here

- No real cloud spend anywhere in this battery: every network-touching test runs under stubbed fetch + the ZERO-NETWORK strangler (final sweeps assert the counters).
- b64-90M / content-length bombs are covered at adapter level by the existing adversarial battery (cited), not duplicated end-to-end (building 90MB strings in CI is waste).
- The translation-pipeline containment residue (§4) and the consent-dialog UI (§3) are registered limitations, not silently claimed.
