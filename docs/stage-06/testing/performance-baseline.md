# PHASE 19 — CHAPTER-RUN PERFORMANCE BASELINE (STAGE 06 · Matrix Row 31)

**Law (inherited NFR-T5-006: measured, never invented — baseline first, later phases compare against it).** The harness (`testing/performance/chapter-bench-baseline.test.ts`) asserts only:

- route/verdict validity per run (determinism = measurement validity: `queueEnqueued=14`, verdict grid `6 pass / 4 review / 2 refuse(needs-cloud)` over the seeded 12-page chapter bench);
- durations are finite and positive;
- one very generous interception ceiling on the headline median (chapter run < 180 000 ms) whose declared purpose is catching gross regressions only — **it is a cutoff, not a target**.

No other timing judgments are asserted anywhere. The **median** is the recorded number; every individual run is printed under `[perf-baseline-chapter]` for full transparency and copied here.

> CPU/IPU: no timing claim survives translation between machines. CI cloud is blocked by an external billing barrier (documented since session 24), so these numbers are the local-sandbox baseline; re-run the same harness on any hardware to compare.

## Environment at the measured head

- Branch `stage-6/phase-19-performance` @ `main` = merge commit `52632e8` (PR #18).
- Linux sandbox, **node v22.23.5** (`linux/x64`), sharp 0.35.5, vitest 5.0.5, 456 dependency packages.
- Full real stack per run: `PipelineRuntime` + `AiGateway` + `ProviderRegistry` (mock provider enabled) + `ShapingService` (Naskh font) — **no vi.mock anywhere**; the chapter bench is the frozen Phase-11 12-page seeded-defect corpus (sha256-pinned).

## M1 — Full chapter run + bounded correct loop (N=3 fresh benches)

`makeContext()` + `makeChapterBench` fresh per run, then `runtime.runWithCorrectLoop` over `pageIds=null`, pipeline `editing`, `runQc: true`, `runCleanup: false`, `exportFormat: null`.

| Metric (median) | Value | All runs (ms) |
|---|---|---|
| **Chapter run wall (12 pages + loop)** | **5 236.4 ms** | 5 279.0, 5 236.4, 5 134.3 |

Validity per run (asserted): job `completed`; `loop.queueEnqueued = 14` (4 exhausted pages × 3 + 2 cloud pages × 1); verdict grid exactly `6 pass / 4 review / 2 refuse(needs-cloud:...)`; `|wall-run1 minus wall-run2| = 42.6 ms` (logged, unjudged).

### Confirmation pass (same head, same day)

A second full run of the same harness at the identical head measured: M1 median **5007.9 ms** (≈4% below the recorded baseline), M3 0.625 ms, M4 96.2 ms, M5 6.418 ms — same shape, machine/run-dependent as declared. The baseline table above stays the recording of the measuring pass; the confirmation pass demonstrates the variance band the interception ceiling must absorb.

## M2 — Bitwise determinism of the loop report (V3/P17 re-proof, free)

`loop.results` projected onto the deterministic named view (page **name**, code, outcome, occurrences, correctTasks, queueAttempts — sorted) is `JSON.stringify`-identical between run 1 and run 2 on independent fresh benches. Raw `pageId`/`jobId` are excluded by contract (randomly generated per fresh bench) — the declared determinism standard is the named projection, same criterion P17/V3 proved on pinned data. Wall delta across the two runs: 42.6 ms.

## M3 — Human queue decisions (`decideReviewItem`), N=6

The loop's queue contract (T12) is **one OPEN row per (page, code)**: the bench's `4×3 + 2×1 = 14` logical enqueues collapse onto 6 unique keys (REGION_NO_TEXT, MINFONT_FLOOR, TOFU over the exhausted pages). All 6 decided alternately `DECIDED`/`DISMISSED`, every decision `'ok'`, `decided_by='user'`, `decided_at` stamped.

| Metric (median) | Value | All runs (ms) |
|---|---|---|
| **Human queue decision** | **0.795 ms** | 2.329, 1.006, 0.795, 0.744, 0.709, 0.700 |

## M4 — Memory cycle (region-scope candidate → ACCEPTED), N=3

Full real cycle per iteration: `insertCleanupJob` → READY → RUNNING → real derived PNG inside bbox only (P13 gate) → `storeCleanupArtifact` → CANDIDATE → REVIEW_REQUIRED → `handleCleanupReview(ACCEPTED)`.

| Metric (median) | Value | All runs (ms) |
|---|---|---|
| **Memory cycle (job→artifact→review)** | **114.3 ms** | 141.2, 114.3, 100.3 |

Validity (asserted): exactly 3 `memory_decisions` rows accumulated through the live review gates.

## M5 — Page-verdict grid computation (FR-T6-023 report path), N=5

`computePageVerdictGrid` over all 12 pages on the completed run's job — read-only event replay from the row store.

| Metric (median) | Value | All runs (ms) |
|---|---|---|
| **Verdict grid (12 pages)** | **7.277 ms** | 6.528, 6.536, 10.182, 19.710, 7.277 |

## What is deliberately NOT measured (honesty)

- **Real cloud provider latency**: zero-cloud-spend law forbids network in tests; the mock provider's in-gateway latency is the only exercised path. When the owner configures a real provider, the usage ledger's `latencyMs` rows are the production measurement channel, not a test.
- **No memory/CPU profiling** and no claim of representativeness beyond this sandbox: the numbers are machine-dependent baselines; the harness is the comparison instrument (`npm run test:performance`), and any future optimization must re-run it and compare medians against this table before a target number is set.
- **No thresholds beyond the interception ceiling**: this document records measured medians only.
