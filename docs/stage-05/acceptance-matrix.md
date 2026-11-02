# STAGE 05 — ACCEPTANCE MATRIX (PHASE 01 FREEZE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Frozen: 2026-11-03. Final verdicts are issued ONLY in Phase 22 by independent reviewers — never by the Main Agent alone, never before the evidence exists. Status vocabulary: NOT STARTED / BLOCKED / ANALYSIS / IMPLEMENTATION / TESTING / NEEDS FIXES / PASSED / PASSED WITH DOCUMENTED LIMITATIONS / FAILED.

**GATE STATE: implementation criteria are BLOCKED until Stage 04 reaches Phase-22 acceptance** (`docs/stage-04/STAGE_04_ARABIC_RTL_FINAL_REPORT.md` absent today; 27 OPEN defects; no stage-4 PR).

| # | Criterion (Definition of Done) | Verification method | Evidence artifact (planned) | Status |
|---|---|---|---|---|
| 1 | Stage-04 acceptance verified | Stage-04 final report + Phase-22 verdict + merged/accepted baseline | stage-04 docs + git | **FAILED (not met — INCOMPLETE)** → blocks all below |
| 2 | Repository downloaded & baseline frozen | tag + baseline docs + gate replay | `audit/repository-baseline.md`, `audit/test-baseline.md`, tag `stage-5/baseline-input` | ANALYSIS (Phase 02, this session) |
| 3 | Existing cleanup-engine audit complete | 10-agent forensics + inventories | `audit/existing-cleanup-inventory.md`, `audit/call-graph.md`, `audit/data-flow.md`, `audit/current-defects.md` | NOT STARTED (Phase 03) |
| 4 | Cleanup data model + contracts sound | schema review + persistence round-trip tests | `architecture/cleanup-data-model.md`, `architecture/cleanup-contracts.md` | BLOCKED |
| 5 | Mask geometry correct | coordinate-space tests (zoom/pan/resize/crop/export alignment) | `masks/mask-geometry.md`, `masks/coordinate-system.md` | BLOCKED |
| 6 | Coordinate mapping sound | golden alignment probes display↔image↔provider | same + tests | BLOCKED |
| 7 | Mask create/edit works | UI + engine tests over all E-section ops | `masks/mask-editing.md` + tests | BLOCKED |
| 8 | Masks save/load | persistence round-trip incl. crash recovery | tests + `testing/` reports | BLOCKED |
| 9 | Traditional processing without API | unit tests with network disabled (0 gateway calls asserted) | tests + `architecture/non-destructive-pipeline.md` | BLOCKED |
| 10 | Text removal works | golden corpus categories 6–9, 18–19 + regression | `cleaning/text-removal.md` + visual evidence | BLOCKED |
| 11 | Bubble cleanup works | categories 1–5 + border-preservation assertions | `cleaning/bubble-cleanup.md` | BLOCKED |
| 12 | Background restoration works | categories 10–16, 20–22 | `restoration/background-restoration-and-inpainting.md` | BLOCKED |
| 13 | Cloud inpainting provider documented AND actually tested — or explicitly NOT AVAILABLE | provider capability matrix + validation evidence (endpoint/auth/formats/mask semantics/dims/errors/pricing/limits/retention/Windows) | `providers/provider-capability-matrix.md`, `providers/provider-validation.md` | BLOCKED (research may start as analysis in Phase 04/09) |
| 14 | Zero local AI models | dependency audit + repo scan | phase reports | PASS-BY-POLICY (nothing installed; re-verified each phase) |
| 15 | Image compositing sound | dimension/alpha/crop/region-mapping tests + outside-region diff guard | tests + FR-T5-009 checklist | BLOCKED |
| 16 | Originals never damaged | invariant tests (originals hash unchanged through every op incl. failures) | tests + P05-A02 substrate | BLOCKED (substrate verified in analysis) |
| 17 | Results comparable (before/after) | review UI functional tests | `ui/cleanup-workflow.md` | BLOCKED |
| 18 | Accept/reject workflow | UI tests + persistence of review states | same | BLOCKED |
| 19 | Undo/redo works | multi-step undo/redo incl. accepted-cleanup reversal | tests | BLOCKED |
| 20 | Batch processing sound | multi-region/multi-page/batch + failure recovery tests | tests | BLOCKED |
| 21 | Persistence sound | round-trip, autosave, crash recovery, history preservation | tests | BLOCKED |
| 22 | Error recovery sound | failure injection (all §FR-T5-015 cases) | tests | BLOCKED |
| 23 | API budgets respected | budget-defaults-ON tests + retry-no-double-spend | `security/privacy-and-budget.md` + tests | BLOCKED |
| 24 | Cloud upload privacy sound | consent gate + provider display + egress containment + decode limits | `security/privacy-and-budget.md`, `testing/security-test-results.md` | BLOCKED |
| 25 | Golden image tests pass | 25-category owned corpus + Pixel Diff/PSNR/SSIM auxiliary | `testing/cleanup-golden-corpus.md`, `testing/visual-regression-results.md` | BLOCKED |
| 26 | Regression tests pass | full suite green after every fix | CI + local logs | BLOCKED |
| 27 | Security tests pass | adversarial/security suite | `testing/security-test-results.md` | BLOCKED |
| 28 | Windows CI passes | real Windows runner at final head | Actions run IDs in ledger | BLOCKED (trigger fix lands Phase 02) |
| 29 | Linux CI passes | Linux runner at final head | Actions run IDs in ledger | ACTIVE from Phase 01 pushes |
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
