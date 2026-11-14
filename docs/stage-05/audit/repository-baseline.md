# STAGE 05 — REPOSITORY BASELINE (PHASE 02, IMMUTABLE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Frozen: 2026-11-03 · Produced by the Main Agent from 10 real independent subagents (P05-B01..B10; verbatim archive `../agents/phase-02-reports.md`).

## 1. Baseline identity (git-object level — P05-B01)

| Object | SHA |
|---|---|
| Branch head at freeze | `0f9da1274c5c71096e7c9ae2d48d4aaf15d0a9b2` (`stage-5/ai-cleaning-redrawing`) |
| Head tree (content identity) | `a4c172da709d93bdd81dd75a4460c475e1666812` |
| **Baseline tag** `stage-5/baseline-input` (annotated, obj `911119af`) | → commit `0c229bb9d2fe7ecb7469d2c372bffc6ac43f2da6`, tree `f49b5ad2345cac82fee9c3a683627392bc0be989` |
| Parent chain | `0f9da12` (ci trigger) → `2e355b6` (P01 docs) → `0c229bb` [TAG] → `ed02d36` → `804f67d` → `b9b5bc2` → `67b5397` → `5f3f0e5` (`main`, tag `stage-4/baseline-input`) — linear, no merges, single author `Z User <z@container>` |
| Integrity | `git status --porcelain` EMPTY · `git fsck --no-dangling` silent (P05-B01) · re-verified by P05-B10 after all agent runs |

**Baseline semantics (PROVISIONAL, recorded on the tag itself):** `0c229bb` = stage-4 head at stage-5 branch creation — Stage 04 is NOT accepted (analysis-only state). The last *accepted* baseline overall remains `main @ 5f3f0e5` (PRs #1–#3, CI #37/#17). Stage-5 code/tests/config are bit-identical to it: `git diff 5f3f0e5..HEAD -- src/ tests/ package.json package-lock.json` is EMPTY (P05-B02/B09/B10, `git diff --quiet` exit 0). Total delta vs main: 23 files +3124/−1 — 22 doc files + 1 sanctioned CI-workflow trigger line. **src/ = 0 files.**

## 2. Remote state (GitHub API, token via temp credential helper — never printed/committed/in remote URL)

- Private repo `moussa12345678/Ai-agents-talk`, default branch `main` @ `5f3f0e5`; PRs #1/#2/#3 all MERGED (pre-stage); no stage-4 PR; stage-5 branch created this session.
- **CI evidence for stage-5 heads (P05-A10 condition 3):**

| Head | Workflow | Run ID | Result | Completed |
|---|---|---|---|---|
| `2e355b6` (P01 docs) | CI (Linux) | 41536749076 | **success** | 2026-11-02T22:24:17Z |
| `2e355b6` | Windows Build & Smoke | — | **not triggered** (pre-fix trigger gap; documented, not hidden) | — |
| `0f9da12` (trigger fix) | CI (Linux) | 41536879674 | **success** | 2026-11-02T22:24:40Z |
| `0f9da12` | Windows Build & Smoke | 41536879654 | **success** | 2026-11-02T22:30:16Z |
| `0c229bb` (branch point) | CI / Windows | 41518946885 / 41518946820 | success / success | 2026-11-02T20:24Z (closes the stage-4 ledger's evidence gap for this SHA) |

The `0f9da12` Windows run is the **first-ever Windows coverage on stage-5** — empirical proof that the push-trigger fix works (commit `0f9da12`, +2/−1 in `windows-build.yml:7`): byte-level verified (`od -c`) + YAML-parsed by P05-B07, and behaviorally confirmed by the run matrix above.

## 3. Manifest & dependencies (P05-B02 — frozen-consistent)

- `package.json` / `package-lock.json` **byte-identical to main@5f3f0e5** (`git diff` empty).
- Lockfile v3 in sync with the installed tree: 22/22 top-level entries, `npm ls --depth=0` exit 0, zero extraneous/missing.
- Runtime deps (9): ag-psd, better-sqlite3, fflate, harfbuzzjs, pdf-lib, react, react-dom, sharp, zustand — licenses 8×MIT + sharp Apache-2.0 (libvips binary LGPL — binary-level obligation, tracked by stage-4's legal doc; THIRD_PARTY_NOTICES.md mandatory before distribution).
- **Local-AI policy holds at manifest level**: zero matches for onnxruntime/torch/transformers/@xenova/transformers/llama.cpp/node-llama-cpp (also enforced by CI step `ci.yml:43-48`); B10 additionally confirmed no AI SDK anywhere in the lockfile.
- Environment: Node v24.22.2, npm 11.19.1 (engines `>=22` satisfied).
- Build character: `scripts/build.mjs` = offline esbuild 3-bundle (main/preload/renderer), native modules externalized, no network, no electron binary download (P05-B02 §5, P05-B08 §1).

## 4. Change-scope classification (P05-B01/B09)

- `5f3f0e5..HEAD`: 23 files — `docs/**` 22 (stage-04 13, stage-05 6 incl. this phase, PROGRESS 2, layer-3 1) + `.github/workflows/windows-build.yml` 1. **src/ tests/ = 0.**
- `0c229bb..HEAD` (stage-5-only): 7 files — 6 docs + 1 CI trigger. **src/ tests/ = 0.**
- Allowed-paths discipline (P05-A10 condition 1) verified at both commits by the Main Agent and independently by B10 (`git log` + clean-tree audit).

## 5. Known limitations of this baseline (honest record)

1. **Provisional base**: Stage 04 unaccepted → this branch carries analysis documentation only; any stage-4 future commits will require a documented rebase or merge decision (PR strategy pre-declared in stage-entry-report §4).
2. Pre-clone reflog blind spot (inherited caveat from stage-4's baseline; nothing observable depends on it).
3. CI gaps for FUTURE stages recorded by P05-B07: no coverage threshold, no visual-regression/image-diff gate (needed for Stage-5 acceptance later), lint not run on Windows, secrets scan skips repo-root files, Windows silent on non-matching push branches (only `stage-*/**`, `layer-**`, `pre-layer-3/**`, main are covered — plus PRs to main and manual dispatch).
4. Windows evidence is CI-runner-only (no local Windows in this environment — the repo's own rule "never claim Windows without a real runner" is satisfied by runs 41536879654 / 41518946820).

## 6. Phase-02 repository-baseline verdict

**PASSED WITH DOCUMENTED LIMITATIONS** — baseline identity frozen at git-object level (commit+tree+annotated tag), integrity clean, remote sync push-verified with green CI on both OS at the freeze head, manifest byte-identical to the last accepted baseline, zero code drift, limitations recorded above.
