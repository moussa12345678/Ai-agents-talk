# STAGE 04 — ACCEPTANCE MATRIX (PHASE 01)

**ZENITH AI MANGA STUDIO — Arabic RTL Typesetting Engine (Stage 4 of 8)**
Baseline `main @ 5f3f0e5` · Frozen 2026-11-02. Status values: PENDING / IN PROGRESS / MET / NOT MET /
BLOCKED(documented). This matrix is the single acceptance tracker for the stage; final verdicts are
issued only in Phase 22 with evidence.

## Definition of Done (26 items) — verification method and status

| # | Criterion (stage brief §11) | Verification method (planned) | Status |
|---|---|---|---|
| 1 | Arabic shaping correct | Phase 08/20: shaping tests incl. all joining forms + lam-alef + golden render diff | PENDING |
| 2 | Text direction correct | Phase 07/20: bidi test matrix (UAX#9 cases) + corpus | PENDING |
| 3 | Mixed RTL/LTR correct | Phase 07/15/20: mixed-run corpus + visual regression | PENDING |
| 4 | Numbers & punctuation sound | Phase 07/15/20: EN/AN/mixed-digit corpus (incl. S4-009 pin) + ، ؛ ؟ «» cases | PENDING |
| 5 | Harakat never separate from bases | Phase 06/08/20: cluster tests + mark-placement pixel checks (S4-002 fix) | PENDING |
| 6 | HarfBuzz integration proven by test | Phase 08: shaping tests against real WASM (already 17/17 today — extend) | PENDING |
| 7 | OpenType features per font support | Phase 09: feature-detection tests (query + apply kern/mark/mkmk) | PENDING |
| 8 | Font fallback works | Phase 10: coverage/fallback tests (missing glyph → chain, no tofu) | PENDING |
| 9 | Font profiles persisted | Phase 10/18: save/load + `font_profiles` wired + migration test | PENDING |
| 10 | Line breaking correct | Phase 11: break test battery (grapheme/punctuation/long words/mixed) | **MET** (P11-A10: battery 30 its + corpus 14 entries + 19,346/19,346 LineBreakTest + kinsoku/harakat/emergency sweeps 0 violations) |
| 11 | AutoFit never unreadable | Phase 13: min-size floor + review-flag tests | PENDING |
| 12 | No silent bubble overflow | Phase 13: overflow reported on ALL paths incl. pipeline (S4-007 fix) | PENDING |
| 13 | Rich text effects work | Phase 14: effects tests + rendered in preview AND export (S4-010 fix) | PENDING |
| 14 | Vertical text works where approved | Phase 15: vertical corpus subset | PENDING |
| 15 | Cursor & selection on mixed text | Phase 16: cluster-map caret/hit-test tests | PENDING |
| 16 | Undo/Redo sound | Phase 16/18: coalescing + 200-op stress replay (existing stress data re-run) | PENDING |
| 17 | Save/Load sound | Phase 18: round-trip + crash-recovery + migration tests | PENDING |
| 18 | Rendering matches layout | Phase 17: geometry consistency tests (model↔canvas↔page) | PENDING |
| 19 | Export does not move text | Phase 19: parity harness (preview vs export glyph positions) | PENDING |
| 20 | Editing-Only never calls Translation API | Regression: `editing-only-flow.test.ts` + gateway spy stays green | MET-TODAY (must hold at every phase) |
| 21 | No local AI models | Dependency census + grep battery (P01-A10: zero hits today) | MET-TODAY (must hold) |
| 22 | No open CRITICAL defects | Phase 03 registry + per-phase updates; Phase 22 final parse | PENDING (1 known CRITICAL seed: S4-001 → must be fixed in-stage) |
| 23 | No unresolved HIGH defects | Same as above (S4-002..008 must close) | PENDING |
| 24 | All required tests pass | CI per commit + Phase 21 full battery (242 baseline + new suites) | PENDING |
| 25 | Windows CI green | `windows-build.yml` runs on the stage branch (runner-verified, never simulated) | PENDING |
| 26 | Independent review complete | Phase 22: 10 independent agents re-derive claims, re-run tests, re-compare corpus | PENDING |

## Acceptance verdicts available (stage brief §11)

`PASSED` (evidence-backed only) · `PASSED WITH DOCUMENTED LIMITATIONS` · `BLOCKED` · `FAILED`.
Percentages may only be quoted with explicit scope + the actual test list backing them.

## Interim status after PHASE 01

- **PHASE 01: PASSED WITH DOCUMENTED LIMITATIONS** — gate verified green (§2 of requirements-freeze);
  limitations = contract gaps (items 5/6 of prerequisites) owned by Stage 4 Phase 05, plus the S4-001
  dual-engine parity risk that Phase 05 must decide first.
- Overall stage status: **IN PROGRESS — Phases 02…22 pending** (see `docs/PROGRESS/STAGE_04_PROGRESS.md`).
