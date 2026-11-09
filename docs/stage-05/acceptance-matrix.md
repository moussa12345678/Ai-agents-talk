# STAGE 05 — ACCEPTANCE MATRIX (PHASE 01 FREEZE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Frozen: 2026-11-03. Final verdicts are issued ONLY in Phase 22 by independent reviewers — never by the Main Agent alone, never before the evidence exists. Status vocabulary: NOT STARTED / BLOCKED / ANALYSIS / IMPLEMENTATION / TESTING / NEEDS FIXES / PASSED / PASSED WITH DOCUMENTED LIMITATIONS / FAILED.

**GATE STATE: implementation criteria are BLOCKED until Stage 04 reaches Phase-22 acceptance** (`docs/stage-04/STAGE_04_ARABIC_RTL_FINAL_REPORT.md` absent today; 27 OPEN defects; no stage-4 PR). **RE-VERIFIED 2026-11-09 (Phase 03): Stage-04 ACCEPTED — PR#4 merged:true → `main` @ `1d89667` (`docs/stage-04/STAGE_4_FINAL_REPORT.md` + 26-row final verdicts in-tree; runners green on the merge commit) → gate CLEARED; rows 4–27 move BLOCKED→NOT STARTED; the accepted baseline was integrated forward-only (merge `117589c`).**

| # | Criterion (Definition of Done) | Verification method | Evidence artifact (planned) | Status |
|---|---|---|---|---|
| 1 | Stage-04 acceptance verified | Stage-04 final report + Phase-22 verdict + merged/accepted baseline | stage-04 docs + git | **PASSED (re-verified Phase 03 2026-11-09: PR#4 merged:true → main@`1d89667`; final report + 26-row verdicts in-tree; integrated via merge `117589c`)** |
| 2 | Repository downloaded & baseline frozen | tag + baseline docs + gate replay | `audit/repository-baseline.md`, `audit/test-baseline.md`, tag `stage-5/baseline-input` | **PASSED WITH DOCUMENTED LIMITATIONS (Phase 02; provisional-base limitation resolved Phase 03 via merge `117589c`; ee4afb1 runners: CI 41539055142 + Windows 41539055284 success — recorded Phase 03)** |
| 3 | Existing cleanup-engine audit complete | 10-agent forensics + inventories | `audit/existing-cleanup-inventory.md`, `audit/call-graph.md`, `audit/data-flow.md`, `audit/current-defects.md` | **PASSED WITH DOCUMENTED LIMITATIONS (Phase 03: 10 agents P05-C01..C10 + central re-verification on merge `117589c`; registry S5-001..022 with S5-007 refuted / S5-010 corrected; static forensics, mock-labeled)** |
| 4 | Cleanup data model + contracts sound | schema review + persistence round-trip tests | `architecture/cleanup-data-model.md`, `architecture/cleanup-contracts.md` | **IMPLEMENTATION (Phase 05 2026-11-09: 10 real subagents E01..E10 + central verification — model/validation/contracts/schema-v3/store landed; schema review via exact column-freeze test + zero-BLOB + FK-check; persistence round-trip green incl. originals-hash invariant and no-base64 raw scan; migration v2→v3 + future-version preservation proven; 107 files/1417 tests; final verdict only at Phase 22)** |
| 5 | Mask geometry correct | coordinate-space tests (zoom/pan/resize/crop/export alignment) | `masks/mask-geometry.md`, `masks/coordinate-system.md` | **IMPLEMENTATION (Phase 06 2026-11-09: 10 real subagents E01..E10 + central verification — pure 7-space algebra `geometry.ts` + KŌMA no-sliver tiler landed; raster↔algebra parity proven to the pixel (stampRect half-open formula, winding invariance byte-identical, crop parity 0px measured); re-anchor rules with fresh ImageVersionRef + zoom/pan stability tested across 20 unit its + 6 integration its; final verdict only at Phase 22)** |
| 6 | Coordinate mapping sound | golden alignment probes display↔image↔provider | same + tests | **IMPLEMENTATION (Phase 06 2026-11-09: golden fixture 168 cases (18 hand + 150 seeded-LCG) with a two-pass tsx-eval generator computing expecteds from the live modules; provider-never-UI probes byte-identical across display perturbations; S5-008 dims guards + PROVIDER_DIMS_MISMATCH (42nd code) + validateResizedBackDims exact-target; adversarial y-flip/off-by-one sentinels prove the golden bites; final verdict only at Phase 22)** |
| 7 | Mask create/edit works | UI + engine tests over all E-section ops | `masks/mask-editing.md` + tests | **IMPLEMENTATION (Phase 07 2026-11-09: 10 real subagents F01..F10 + central verification — the versioned mask-editing engine landed: all 12 E-verbs have engine-level tests (E-verb coverage table in mask-editing.md §2); 9-op full-session round-trip with byte-equal assets across reopen + originals-hash invariant; protection clip + locked-region policy + S5-011 IPC hardening closed; the UI half of the row is Phase-16 wiring per S5-006 routing — final verdict only at Phase 22)** |
| 8 | Masks save/load | persistence round-trip incl. crash recovery | tests + `testing/` reports | NOT STARTED (gate cleared Phase 03) |
| 9 | Traditional processing without API | unit tests with network disabled (0 gateway calls asserted) | tests + `architecture/non-destructive-pipeline.md` | NOT STARTED (gate cleared Phase 03) |
| 10 | Text removal works | golden corpus categories 6–9, 18–19 + regression | `cleaning/text-removal.md` + visual evidence | NOT STARTED (gate cleared Phase 03) |
| 11 | Bubble cleanup works | categories 1–5 + border-preservation assertions | `cleaning/bubble-cleanup.md` | NOT STARTED (gate cleared Phase 03) |
| 12 | Background restoration works | categories 10–16, 20–22 | `restoration/background-restoration-and-inpainting.md` | NOT STARTED (gate cleared Phase 03) |
| 13 | Cloud inpainting provider documented AND actually tested — or explicitly NOT AVAILABLE | provider capability matrix + validation evidence (endpoint/auth/formats/mask semantics/dims/errors/pricing/limits/retention/Windows) | `providers/provider-capability-matrix.md`, `providers/provider-validation.md` | **ANALYSIS (Phase 04 2026-11-09: documentation-level 10-axis matrix + BREAKING drift report + mask-polarity contract + V1–V8 live-validation protocol in-tree; live testing lands in Phase 09/10; final verdict only at Phase 22)** | 
| 14 | Zero local AI models | dependency audit + repo scan | phase reports | PASS-BY-POLICY (nothing installed; re-verified each phase) |
| 15 | Image compositing sound | dimension/alpha/crop/region-mapping tests + outside-region diff guard | tests + FR-T5-009 checklist | NOT STARTED (gate cleared Phase 03) |
| 16 | Originals never damaged | invariant tests (originals hash unchanged through every op incl. failures) | tests + P05-A02 substrate | BLOCKED (substrate verified in analysis) |
| 17 | Results comparable (before/after) | review UI functional tests | `ui/cleanup-workflow.md` | NOT STARTED (gate cleared Phase 03) |
| 18 | Accept/reject workflow | UI tests + persistence of review states | same | NOT STARTED (gate cleared Phase 03) |
| 19 | Undo/redo works | multi-step undo/redo incl. accepted-cleanup reversal | tests | NOT STARTED (gate cleared Phase 03) |
| 20 | Batch processing sound | multi-region/multi-page/batch + failure recovery tests | tests | NOT STARTED (gate cleared Phase 03) |
| 21 | Persistence sound | round-trip, autosave, crash recovery, history preservation | tests | NOT STARTED (gate cleared Phase 03) |
| 22 | Error recovery sound | failure injection (all §FR-T5-015 cases) | tests | NOT STARTED (gate cleared Phase 03) |
| 23 | API budgets respected | budget-defaults-ON tests + retry-no-double-spend | `security/privacy-and-budget.md` + tests | NOT STARTED (gate cleared Phase 03) |
| 24 | Cloud upload privacy sound | consent gate + provider display + egress containment + decode limits | `security/privacy-and-budget.md`, `testing/security-test-results.md` | NOT STARTED (gate cleared Phase 03) |
| 25 | Golden image tests pass | 25-category owned corpus + Pixel Diff/PSNR/SSIM auxiliary | `testing/cleanup-golden-corpus.md`, `testing/visual-regression-results.md` | NOT STARTED (gate cleared Phase 03) |
| 26 | Regression tests pass | full suite green after every fix | CI + local logs | NOT STARTED (gate cleared Phase 03) |
| 27 | Security tests pass | adversarial/security suite | `testing/security-test-results.md` | NOT STARTED (gate cleared Phase 03) |
| 28 | Windows CI passes | real Windows runner at final head | Actions run IDs in ledger | ACTIVE from Phase 02 (trigger fixed `0f9da12`; Windows green on 0f9da12 / ee4afb1 / merge 117589c — runs 41536879654 / 41539055284 / 42516711235) |
| 29 | Linux CI passes | Linux runner at final head | Actions run IDs in ledger | ACTIVE from Phase 01 pushes (green on every stage-5 head incl. merge 117589c — CI 42516711259 #76) |
| 30 | Independent review complete | 10 independent reviewers in Phase 22 | `STAGE_05_AI_CLEANING_FINAL_REPORT.md` | NOT STARTED |
| 31 | Zero open CRITICAL defects | defect registry | `defects/DEFECT_REGISTRY.md` | NOT STARTED (S5-001..005 seeds registered at freeze) |
| 32 | Zero unresolved HIGH defects | defect registry | same | NOT STARTED |
| 33 | Mock ≠ real provider claim discipline | every mock-backed path labeled; no mock success cited as provider success | all reports | **ACTIVE RULE from Phase 01** (P05-A04/A10: today's cleanup = mock identity passthrough — must never be cited as working inpainting) |

## Acceptance states (final, Phase 22 only)

- **PASSED** — every criterion green with evidence.
- **PASSED WITH DOCUMENTED LIMITATIONS** — green core + explicitly listed, evidenced limitations (e.g. "no cloud provider offers documented inpainting API within constraints → capability recorded NOT AVAILABLE, traditional engine carries the stage").
- **BLOCKED** — prerequisite unmet (current state: Stage-04 acceptance).
- **FAILED** — criteria unmet without acceptable documented limitations.

**No percentage claims without scope. No mock-success citation. No "it renders" as proof.**
