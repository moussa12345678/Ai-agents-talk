# PHASE 20 — Master Defect Triage & Surgical Repair (COMPLETION REPORT)

> Status: **PASSED** — with this session's independent replay verification.
> Repairs executed in commits `81edd56` (24 surgical repairs + 21 regression tests) and `9a4dd97`
> (independent review round R1-R4, 6 findings). This report completes the phase documentation that
> was interrupted before the ledger/registry/report were written, and re-verifies everything from scratch.

## 1. Independent verification performed by this session (Main Agent)

Fresh clone at `9a4dd97`, then full replay — all numbers reproduced from an actual run, not from prior reports:

| Check | Result |
|---|---|
| `npm ci` | 452 packages, clean |
| `npm run typecheck` | PASS (0 errors) |
| `npm run lint` | PASS — 0 errors, 113 warnings (all `no-explicit-any`; tracked as PL3-018 residual) |
| `npm test` | **198/198 passed, 24 files** — claim in `81edd56` commit message reproduced exactly |
| `npm run build` | PASS (dist/main.cjs 2.1MB, preload, renderer) |
| `git status` | clean tree; 0 stashes |

## 2. Repairs map (defect ID → root-cause fix → regression evidence)

### 2.1 Commit `81edd56` — 24 surgical repairs

| IDs | Defect (registry summary) | Root-cause fix | Regression evidence |
|---|---|---|---|
| PL3-025 **CRITICAL** | AwaitingUserError deadlock: editing step parked forever, `run()` never returns, `stop()` lies | autonomy no longer hardcodes `'manual'`; step no longer throws unconditionally | `tests/integration/pipeline.test.ts` (cancel/fail paths, 1076ms) — dedicated unit test absent (flagged to P21) |
| PL3-026 + 081 | deletes never persist; torn multi-table writes | delete-diff (`DELETE ... NOT IN`) scoped to `origin='user'` rows + one atomic transaction | p20 test 1 (delete persists, agent layers survive) |
| PL3-027 | OR REPLACE cascade wipes child text_blocks | `ON CONFLICT ... DO UPDATE` instead of `OR REPLACE` | code diff + suite green |
| PL3-028 | exportRun `startsWith` prefix bypass | containment via `relative()+resolve` normalization | code diff + suite green |
| PL3-030 | effects `esc()` identity → SVG XML injection | real XML entity escaping in `renderEffectsSvg` (+ layout.ts color escape in R1) | p20 test 15 (`onload="` payload neutralized) |
| PL3-032 (+032b) | abort/timeout misclassification; backoff sleeps through cancel | `Error('TIMEOUT'/'CANCELLED')` mapping; backoff sleep aborts on signal | p20 tests 10-11 |
| PL3-049 + 152 | empty content / empty `items[].text` stored as success | fail-fast `AI_BAD_RESPONSE` (non-retryable) | p20 tests 7-8 |
| PL3-050 | 200-OK HTML body → `AI_NETWORK` (3 burned retries) | JSON parse failure → `AI_BAD_RESPONSE` | p20 test 9 |
| PL3-008 + 153 | 501 retried; 408 fatal | 501 non-retryable; 408 `AI_TIMEOUT` retryable | p20 test 12 |
| PL3-107 | gradient renders solid color | correct `gradientUnits` + Y-flip | p20 suite (l2-effects) green |
| PL3-109 (a,b,d) | `$&` leak; capitalize corrupts Arabic; ReDoS 5.9s freeze | `$$` escaping in literal mode; capitalization per-word first-letter; pattern/text length caps | p20 tests 4-6 (+R3: catastrophic-pattern rejection) |
| PL3-112 | export Z-order undefined (no ORDER BY) | deterministic stable ordering in export + runtime | code diff + suite green |
| PL3-117 | morphBox catastrophic (dilate→full mask; erode→4px) | OpenCV-semantics window init | p20 tests 2a-2c (16px window; full mask preserved; hole widened) |
| PL3-140 | PSD composite 100% black | `psd.imageData` actually passed | export tests green |
| PL3-142 | multi-chapter overwrite (global numbering) | global renumber across export set | code diff + suite green |
| PL3-151 | usage dropped → budget-by-USD dead at 2 layers | usage envelope returned; server cost wins over local estimate | p20 test 13 (+R1: all capabilities) |
| PL3-154 | silent truncation; open-ended cost | `finish_reason:'length'` rejected; `max_tokens:4096` sent | p20 tests 10bis, 14 |
| PL3-161 | Mode-A violation (cleanup in editing projects) | guard checks project mode, not page mode | code diff + suite green |
| PL3-166 | dual bbox units (px vs %) | contract unit = percent 0-100; single px conversion in runtime (+R1: agent path too) | p20 test 16 (+R1) |
| PL3-167 | analyzeFlatFill samples ink not background | background sampling; adaptive threshold path | p20 tests 3a-3b |
| PL3-056 | Windows CI never covers this branch/PRs | workflow triggers `pre-layer-3/**` + `pull_request` | workflow diff; CI runs #29-30 confirm |
| PL3-057 | secret scan fails open | fail-closed grep with rc check + wider extensions | workflow diff; run #30 green |
| PL3-065 | Drop-to-Navigate with full bridge | deny-all `will-navigate` (SPA never navigates) + drop preventDefault | code diff (+R1 PoC-hardened) |
| PL3-086 (partial) | budget bugs | per-attempt budget check; no phantom cost on failed attempts (R1) | gateway tests green |
| PL3-020 | .gitignore gaps | `*.db/*.sqlite/*.sqlite3/*.tsbuildinfo` ignored | .gitignore diff |

### 2.2 Commit `9a4dd97` — independent review round R1-R4 (6 findings)

1. **R2/PL3-166**: agent detect path stored percents as pixels + hardcoded rtl/arabic → same unit conversion as runtime + language-derived `direction`/`script`.
2. **R2/PL3-086**: local pricing estimate charged budget for failed/cancelled attempts (503×2 → phantom $1.20) → estimate only when `status==='ok'`.
3. **R2/PL3-151**: usage envelope extended to ALL capabilities (detect etc.), not just translation; typed in `shared/contracts/ai.ts`.
4. **R3/textOps**: length caps insufficient (6-char pattern hangs 50k text) → catastrophic-quantified-group patterns rejected in regex mode.
5. **R3/layout**: `fill="${color}"` unescaped in layout SVG paths → `escapeXml(color)`.
6. **R3/PL3-065**: `file://`-allow still exposed bridge to any dropped local HTML → `will-navigate` deny-all.
   Plus doc hygiene: BT's embedded Google key redacted from `architecture-translation.md` (was quoted verbatim from BT source).

## 3. Registry outcome (this session)

- 29 rows updated: **26 FIXED (P20+R1)** + **3 PARTIALLY FIXED** (PL3-086, PL3-109, PL3-153 — residuals kept visible in-row).
- 128 rows remain OPEN/READY/DOCUMENTED — **not repaired by P20**; they are the input for P21 stress probing and P22 acceptance triage. No status was claimed without diff+test evidence.

## 4. Known limitations (honest)

- PL3-025 fix lacks a dedicated named regression test (covered indirectly by integration pipeline tests) — P21 must probe it directly.
- PL3-109c (txt round-trip lossy), PL3-086 residuals (per-runId bypass, restart replenish, negative-lock), PL3-153 residuals (SSE frames, 403-moderation, X-RateLimit-Reset) remain open.
- All remaining HIGH defects (PL3-001/002/003, PL3-092/093/094/095, PL3-130, PL3-145, …) are untouched by P20 by design (scope was surgical repair of the 24+6 triaged set) and stay visible in the registry.
