# STAGE 05 — TEST BASELINE (PHASE 02, IMMUTABLE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Frozen: 2026-11-03 · Gates executed by the Main Agent AND independently by subagents P05-B03/B04/B05/B08 and re-verified adversarially by P05-B10 (verbatim archive `../agents/phase-02-reports.md`).

## 1. Gate matrix (every row independently executed; commands verbatim from `package.json` scripts)

| Gate | Command | Executor | Exit | Result | Duration |
|---|---|---|---|---|---|
| Typecheck | `npm run typecheck` (tsc node+web, `--noEmit`) | Main Agent | 0 | 0 diagnostics | 5s |
| Typecheck | same | P05-B03 | 0 | 0 diagnostics (node 8.14s / web 4.28s separately) | 8.54s |
| Typecheck re-run | same | P05-B10 | 0 | 0 diagnostics | 4.97s |
| Lint | `npm run lint` (eslint .) | Main Agent | 0 | 0 errors / 161 warnings | 3s |
| Lint | same | P05-B04 | 0 | **0 errors / 161 warnings — 100% `@typescript-eslint/no-explicit-any`** across 30 files (top: p23-pipeline 15, p23-wiring 14, projectService 13, p23-security 13, shaping 11) | 2.52–5.70s |
| Lint re-run | same | P05-B10 | 0 | `✖ 161 problems (0 errors, 161 warnings)` exact match | — |
| Tests | `npm test` (vitest run v5.0.5) | Main Agent | 0 | **29 files / 242 passed (242) / 0 skipped** | 12.39s |
| Tests | same | P05-B05 | 0 | **29 files / 242 passed (242) / 0 skipped / 0 failures** | 19.93s (wall 20.87s; user CPU 11.98s) |
| Tests re-run (determinism) | same | P05-B10 | 0 | **29 files / 242 passed (242) — counts IDENTICAL** | 11.20s (wall 11.60s) |
| Build | `npm run build` (esbuild ×3) | P05-B08 | 0 | 10 artifacts in `dist/` (main.cjs 2,307,904 B + maps + renderer.js 781,966 B …), unminified+sourcemaps, externals honored | 1.26s |

Determinism verdict: three independent full-suite executions (Main Agent, B05, B10) → **identical counts (29/242/0/0) and exit 0 every time**; durations 11.20–20.87s (sandbox load variance, user-CPU stable ~12s) — disclosed, not hidden. Offline safety: the suite passed in a network-blocked sandbox; B10's static hunt found zero unstubbed `fetch`/http/net usage in `tests/` and zero `process.env` references.

## 2. Test-census reconciliation (why exactly 242)

- 29 test files: 22 `tests/unit/` + 6 `tests/integration/` + 1 `tests/ui/` (P05-B06; re-confirmed by B10).
- Static decomposition (P05-B10, exact): **228 literal `it(` + 14 `it.each`-expanded cases** (`tests/integration/agent.test.ts:14-27`, 14 rows) = **242**. (B06's "229+13" and B09's "228+14" agree on the total; B10's decomposition is the precise one — the two stray `test(` regex hits are `RegExp.test()` method calls, not vitest cases.)
- Zero `.skip/.todo/.only/xit/fit` markers (B05/B10 greps).
- The `typography-corpus.test.ts` file runs a 39-entry × 3-tier corpus inside a single `it` (≥200 assertions) — loop-generated cases inside one test, correctly counted as 1.

## 3. Suite inventory relevant to Stage 5 (P05-B06 §4)

Image/cleanup-related tests that ALREADY exist and pass: `l2-mask-ops` (12 — real pixel-level assertions on synthetic MaskBuffers: exact indices, counts, flood-fill, PNG round-trip via sharp), `l2-inpaint-policy` (5 — budget/tiling arithmetic), `l2-golden-corpus` (8 — real sharp raster decode of 3 deterministic synthetic PNGs: flat/complex/webtoon), `import` (13 — traversal/dup/corruption), `export` (5 — real multi-format outputs, structural checks), `l2-region-ops` (12), `p23-pipeline-regressions` (6 — cleanup gating incl. cost cap + polygon mask path via mock inpaint).

Stage-5 coverage gaps recorded at baseline (to be closed by phases 07–21 when unblocked): no inpaint-provider HTTP contract tests beyond mock; no fill/clone/blend/feather applier tests; no mask↔image coordinate round-trips; no artifact persistence round-trips; no mask undo/redo chains; no EditorWorkspace/panel UI tests; no pixel-diff/SSIM visual regression; no residual-ink QC assertions.

## 4. Environment & strictness snapshot

- Node v24.22.2 · npm 11.19.1 · vitest 5.0.5 (threads pool, fileParallelism false, 29 workers spawned, ~152ms each; slowest files: p23-pipeline-regressions 3.7s, pipeline 2.0s, p23-security 1.4s).
- TypeScript strictness: `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `forceConsistentCasingInFileNames`, `isolatedModules` (both projects); `exactOptionalPropertyTypes` NOT set (P05-B03).
- ESLint 10 flat config: `no-explicit-any: warn` (sole warning source, by design — strictness lives in tsc), `no-unused-vars: error`, ignores dist/release/node_modules/coverage/tests/tmp (P05-B04).
- Tree cleanliness after every command run: `git status --porcelain` EMPTY; `dist/` confirmed gitignored (`.gitignore:3`); no stash; no rogue commits (audited by B01 and re-audited by B10 across all agent executions).

## 5. Remote CI corroboration (GitHub API — see repository-baseline.md §2)

Linux CI `success` on `2e355b6` (run 41536749076) and `0f9da12` (run 41536879674); **Windows Build & Smoke `success` on `0f9da12` (run 41536879654)** — the Windows job re-runs typecheck+build+tests on windows-latest plus packaging+launch-smoke, i.e. the baseline gates hold on BOTH platforms with real runners.

## 6. Phase-02 test-baseline verdict

**PASSED** — all four gates green in ≥2 independent executions each (three for tests), counts exactly reconciled (29/242/0/0), determinism proven across runs, offline-safety proven, both-OS CI green at the freeze head, tree clean throughout. Minor recorded notes: lint `--format compact` is non-functional on ESLint 10 (numbers verified via default formatter — methodology nit from B10); vitest `configLoader: 'native'` cosmetic ESM notice.
