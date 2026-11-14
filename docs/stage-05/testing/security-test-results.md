# PHASE 21 — SECURITY TEST RESULTS (row 27 evidence doc)

**Every claim cites a green test at the landing head.** Consolidated verdict for the adversarial/security suites of Stage 05 Phase 21. Run the battery: `npx vitest run` (full suite; the files below are the Phase-21 additions).

## 1. New Phase-21 security/adversarial files (46 tests, all green)

| File | Tests | Scope (acceptance row) |
|---|---|---|
| `tests/integration/cleaning-s5-023-front-door.test.ts` | 7 | S5-023 closure: guarded accept front door for region-scope manual repair (gate 9 geometry snapshot), moved-region refusal with zero writes, legacy-snapshot honest refusal, polygon rounding law, page-scope empty-scope doctrine (13-4) + store-door path |
| `tests/integration/cleaning-batch-sequences.test.ts` | 8 | Row 20: multi-region/multi-page sweeps, failure isolation, batch-scope store round-trip, retry=new-job, frozen status machine on batch rows |
| `tests/integration/cleaning-crash-recovery.test.ts` | 7 | Row 21: reopen round-trip at every stage (incl. S5-023 geometry fields), REAL SIGKILL child crash (WAL survivor), history preservation under new ops, undo/redo continuity after reopen, artifacts-files survive, failed jobs persist honestly |
| `tests/integration/cleaning-failure-injection.test.ts` | 12 | Row 22: FR-T5-015 injection matrix end-to-end — 10 HTTP statuses classified into `cleanup_jobs.error`, timeout settled-unsettled, malformed/empty 200s, dims mismatch, budget exhaustion, cancellation (job CANCELLED), retry=new-job, provider switch, key redaction end-to-end |
| `tests/integration/cleaning-budget-privacy.test.ts` | 11 | Rows 23+24: settings defaults, gateway budget guard, engine fail-closed (S5-003), consent gate, provider identity + mock honesty label, egress anchor escape, decode bomb, retry-no-double-spend, invalid budget values |
| `tests/unit/cleaning-performance-baseline.test.ts` | 1 | NFR-T5-006: honest measurement harness (medians recorded in `performance-baseline.md`; no invented thresholds) |

## 2. Standing security laws re-verified by this phase (existing suites, cited)

- **Originals absolutely preserved (NFR-T5-001)**: every new file's final sweep asserts byte-identical originals (`sha256` before == after); plus the standing `cleaning-originals-invariant.test.ts` (30 tests) and the P20 functional-regression invariant.
- **Zero network by construction**: every cloud-reachable test stubs `fetch` and ends with the armed `ZERO-NETWORK` strangler + reconciled call counters (the repo-wide convention since Phase 09).
- **Editing-only independence (FR-T5-016)**: `editing-only-flow.test.ts` + the live getter-trap (P16) — untouched, green in the full battery.
- **The 12-code AiError closed union** over provider failures: contract table (366-423 in `cleaning-inpaint-contract`), 300-iteration totality fuzz (§A6 `cleaning-inpaint-adversarial`), and NOW the engine-level matrix (`cleaning-failure-injection`).
- **Single-flight no-duplicate-send**: orchestrator level (5-concurrent-1-fetch) + ledger/usage invariant fuzz (§A7); engine single-attempt law witnessed per failure case (exactly one fetch per run).
- **SSRF allowlist + response bombs + mask polarity traps**: `cleaning-inpaint-adversarial` §A1/§A4/§A5 (green, unchanged).
- **Vault errors classified** (`AI_VAULT_ERROR`): `p23-security-regressions` (unchanged, green).

## 3. S5-023 (HIGH) — CLOSED in this phase

Fix: region-scope manual-repair snapshots now carry `regionType/bbox/polygon(rounded)/locked` at job creation, mirroring the TR/BC/BG builders exactly (`manualRepair.ts` readRegionRow + request builder; adjudication 21-1). Gate 9 untouched; no exemptions. Regression battery: 7 tests incl. the accept that previously threw unconditionally, the moved-region refusal (teeth intact), and the legacy-snapshot honest refusal. **Discovery pinned honestly**: page-scope manual repair is refused by the guarded door under the frozen empty-scope doctrine (13-4 — composition gate 11/14) — unchanged by the fix; the store door (`recordCleanupReview`) is the documented legal path for page-scope; a scope carrier for page-scope repair is a deferred product decision (registered in the ledger as a limitation, not fixed silently).

## 4. Honest limitations register (row 27 verdict: PASSED WITH DOCUMENTED LIMITATIONS)

1. **No batch orchestrator product code exists** (FR-T5-012 substrate; `scope:'batch'` is type-level only) — row 20 is proven at the sequencing/store level; the orchestrator window is a future implementation phase per the roadmap.
2. **Translation-pipeline egress residue (S5-002)**: detection/ocr/vision-qc still forward uncontained `image.path` — outside the cleaning stage's freeze; carried in the defect ledger.
3. **Consent-dialog UI**: provider retention/consent wording exists as data; the pre-upload dialog is a pending settings-UI item (the engine-level gate is default-closed and tested).
4. **Page-scope manual repair at the guarded door**: empty-scope doctrine refusal (see §3) — store door is the legal path.
5. **Cloud latency is NOT measured** (zero-spend law); performance baseline covers the deterministic traditional cores only.

## 5. Gates at the landing head

Dual `tsc` 0/0 · eslint 0 errors (warnings unchanged at the 213 baseline; the new files add zero) · build ✓ · full vitest suite green (**173 files / 2661 passed + 1 inherited skip** — baseline 167/2615 + 6 files/+46 tests) · both GitHub runners green on the final head (run IDs in the ledger's D8 record).
