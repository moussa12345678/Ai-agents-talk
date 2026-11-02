# STAGE 05 — REQUIREMENTS FREEZE (PHASE 01)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**

- Frozen: 2026-11-03 · Working branch: `stage-5/ai-cleaning-redrawing` @ `0c229bb` (cut from `stage-4/arabic-rtl-typesetting` head — **NOT an accepted Stage-04 baseline**; see §2 and `audit/stage-entry-report.md`)
- Produced by the Main Agent from 10 real independent subagents (P05-A01..A10 — verbatim reports in `docs/stage-05/agents/phase-01-reports.md`) plus its own gate replay (typecheck exit 0 · lint 0 errors/161 warnings · tests 242/242 in 29 files, 12.39s). Every claim below is backed by a command, a file path, or an agent citation.
- Honest-status vocabulary: PASSED / PASSED WITH DOCUMENTED LIMITATIONS / BLOCKED / FAILED.

---

## 1. Stage identity and scope lock

Stage 05 builds **one real cleanup/redraw engine inside the existing Zenith app**: remove original text from manga/manhwa pages, clean speech bubbles without damaging borders, restore backgrounds via cloud inpainting, manage masks, offer basic manual repair, and let the user review/accept/reject/retry every result — **non-destructively** (originals are never modified; every AI result is a Candidate until user acceptance).

**IN scope (locked, A–G core functions):**

A. Text Removal (dialogue, narration, captions, SFX, vertical text, small text, multi-region, text on complex backgrounds — consuming existing Detection/OCR data when available; manual selection otherwise) · B. Bubble Cleanup (preserve border, shape, tail, shading, halftones; never auto-flatten to white rectangles) · C. Background Restoration (gradients, patterns, line art, clothing/hair/faces, motion lines, screen tones) · D. Cloud Inpainting (real providers only, image+mask in → repaired image out, via the EXISTING gateway) · E. Mask Management (create/edit/preview/invert/merge/subtract/expand/shrink/feather/multi-region/save/load) · F. Manual Repair (repair brush, clone, mask eraser, color sampling, local fill, region restore, patch replacement — zero AI calls) · G. Visual Review (original-vs-cleaned, side-by-side, overlay, difference, region zoom, accept/reject/retry, restore original region).

**OUT of scope (locked):** rebuilding OCR / Text Detection / Bubble Detection · new translation engine or Story Memory · Arabic RTL engine rebuild (Stage 04) · full layer/brush system (Stage 06) · new AI-agent system or full QC (Stage 07) · Export Engine rebuild (Stage 08) · **any local AI models, weights, ONNX/TensorFlow/PyTorch inference, GPU AI**.

**Cloud-AI policy:** all AI inference through cloud APIs via the existing `AiGateway`. Traditional local processing (crop/resize/alpha-compositing/color-sampling/mask rasterization/morphology/blur/threshold/clone/blending/format conversion) is allowed and is NOT local AI.

## 2. Entry-gate verification results (all executed 2026-11-03)

| # | Gate check | Result | Evidence |
|---|---|---|---|
| 1 | Remote repo state | **VERIFIED** — private repo; `main` @ `5f3f0e5`; PRs #1/#2/#3 all merged (pre-stage); no open PRs | GitHub API (token via temp credential-helper file only, deleted after session; never printed, never in remote URL or commits) |
| 2 | **Stage 04 acceptance** | **FAILED — INCOMPLETE** — phases 01–04 (analysis-only) done; **05–22 NOT STARTED**; no `STAGE_04_ARABIC_RTL_FINAL_REPORT.md`; acceptance-matrix 22/26 criteria PENDING; 27 OPEN defects (1 CRITICAL, 8 HIGH); **no stage-4 PR** | P05-A01 (phase table + artifact inventory); P05-A10 attack C1 SURVIVED |
| 3 | Baseline gates at `0c229bb` | **VERIFIED GREEN** — typecheck exit 0 (5s); lint exit 0 (0 err/161 warn, 3s); **242/242 tests, 29 files (12.39s)**; CI Linux run 41518946885 + Windows run 41518946820 both `success` at that exact SHA (2026-11-02T20:24Z) | Main Agent replay + GitHub API runs; independently re-verified offline by P05-A10 (typecheck + lint exact match; static test census 29 files, ≈242±2) |
| 4 | Page Asset Contracts | **PARTIAL** — originals immutable (files+sha256+containment; nothing writes `originals/` post-import); derived-artifact persistence MISSING (no path/hash/version columns, no candidate store, no renderer delivery of derived images, mask rasters discarded) | P05-A02 |
| 5 | Region/Bubble Contracts | **PARTIAL** — pixel bbox + stable `${pageId}:${id}` IDs for all 8 region types, region-linked masks, working cleanup consumer; polygons/bubbles never produced (rect-only masks), no manual-selection UI | P05-A03 |
| 6 | Existing image processing | **PARTIAL** — rich tested maskOps primitives (12/15 ops orphaned), inpaintPolicy cost model, export composite; **actual cleaning = mock identity passthrough, no real provider, no traditional fill/clone/blur applier** | P05-A04 |
| 7 | Cloud AI Gateway | **PARTIAL** — mature spine (budget/retry/cancel/usage/errors/safeStorage; `inpainting` capability + `inpaint` method mapped); **no real image-editing provider**; `InpaintRequest` lacks prompt/maskPng; mask polarity inverted vs OpenAI | P05-A05 |
| 8 | Coordinate systems | **PARTIAL** — canonical image-pixel domain everywhere; ONE display→image transform exists; no mask UI, no DPR handling, no dimension guards on clean/export chain | P05-A06 |
| 9 | Editor integration surface | **PARTIAL** — `mask:apply-strokes` IPC + engine dispatch live; ZERO renderer mask/selection/canvas/review UI; stale-editor risk; persistPage omits masks | P05-A07 |
| 10 | Persistence/History/Undo | **PARTIAL** — WAL, jobs/job_events, CommandStack, history table; candidate/accepted artifact tables MISSING; `historyApply` no-op; no migration runner; no crash recovery | P05-A08 |
| 11 | Security & Privacy | **PARTIAL** — strong local hardening (sandbox/CSP/containment/zip/redaction); upload consent + egress-path containment + IPC validation + decode limits + default budgets ALL ABSENT | P05-A09 |
| 12 | Adversarial verification | **SURVIVED** — C1/C2/C3 not refuted; 4 binding conditions issued (see §6) | P05-A10 |

**Phase-01 gate verdict: PASSED WITH DOCUMENTED LIMITATIONS → Stage 05 is authorized for ANALYSIS AND BASELINE DOCUMENTATION ONLY.**

**IMPLEMENTATION GATE: BLOCKED** — per the stage brief §4.1, no engine code (`src/`, `package.json`, new dependencies) may be written on `stage-5/*` until Stage 04 reaches Phase-22 acceptance (or is formally closed by the owner). Analysis phases 01–04 of Stage 05 remain executable in the meantime. This constraint is process discipline (nothing on disk enforces it) and is re-affirmed in the progress ledger at every commit.

## 3. Frozen functional requirements (FR-T5-001..016)

1. **FR-T5-001 Text Removal Engine** — consume Region geometry (bbox today; polygon when produced) + masks; support all 8 RegionTypes; undoable and re-executable; never touch locked/protected regions without explicit user action.
2. **FR-T5-002 Bubble Cleanup Engine** — per-bubble processing preserving border/tail/shading/texture; independent per-bubble review; no auto white-rectangle flattening.
3. **FR-T5-003 Background Restoration** — tiered handling (simple/pattern/texture/line-art/complex/large); protect hair/faces/clothing/shadows/tones; candidates only.
4. **FR-T5-004 Cloud Inpainting Adapter** — real documented providers only (endpoint, auth, input/mask formats + semantics, output format/dims, errors, pricing, rate limits, retention, Windows compatibility — all proven or capability = NOT AVAILABLE); mask-semantics conversion is the Adapter's job (Zenith `maskToPng` alpha=255=repaint is INVERTED vs OpenAI alpha=0=edit).
5. **FR-T5-005 Unified Cleanup Data Model** — CleanupJob / Region / Intent / MaskDocument / MaskAsset / MaskVersion / InpaintingRequest / Result / Artifact / History / Review / ProviderMetadata; statuses PENDING→READY→RUNNING→CANDIDATE→REVIEW_REQUIRED→ACCEPTED/REJECTED/FAILED/CANCELLED; no Base64 image blobs in SQLite (file assets + safe references); schema migration (a migration runner must be built — none exists).
6. **FR-T5-006 Mask Geometry & Coordinates** — page/image/display/canvas/zoom/crop/provider spaces explicitly separated; masks anchored to source-image pixels + image version; stable under zoom/pan/resize; provider inputs never use UI coordinates; dimension validation on every provider response (clean/original/page mismatch would silently misalign all overlays today).
7. **FR-T5-007 Mask Creation & Editing** — brush/eraser/lasso/polygon/rect/region-selection; invert/merge/subtract/expand/shrink/feather/preview/save/load; protected regions (bubble borders, tails, faces, artwork); editing a mask never modifies the original image.
8. **FR-T5-008 Traditional Processing Engine** — solid/sampled/gradient fill, local color correction, alpha compositing, edge blending, basic clone, masked blending, region crop, patching; deterministic; zero network.
9. **FR-T5-009 Non-Destructive Compositing** — original/mask/candidate/accepted separated; merge checklist (dims, format, validity, target region, mask semantics, protected regions, neighbor comparison, no out-of-scope changes, differences shown, no auto-accept).
10. **FR-T5-010 Manual Repair** — repair brush, clone, mask eraser, color sampling, local fill, region restore, patch replacement; preview/apply/undo/redo/cancel/restore.
11. **FR-T5-011 Editor Integration** — 12-step in-editor workflow (open → select → mask → preview → intent → method → provider display → estimated cost → send → result → accept/reject → retry); states clearly distinguished (Traditional / Cloud AI / Running / Candidate / Review Required / Accepted / Failed); no fake success.
12. **FR-T5-012 Batch Orchestration** — region/page/multi-page/batch jobs; sequential or controlled concurrency; progress/pause/resume/cancel/retry/skip; per-region + per-page status; no silent full-chapter side effects; retries never duplicate cost without user knowledge.
13. **FR-T5-013 Persistence & Recovery** — save/load masks, candidates, accepted results; restore original; undo/redo; autosave; crash recovery; project/page restore; history never destroyed by new operations; cache rebuildable; input hash + provider + params + outputs + cost + timestamps recorded.
14. **FR-T5-014 Visual Review & QC** — side-by-side/overlay/difference/zoom/mask-overlay/before-after; issue taxonomy (incomplete removal, artifacts, damaged line art/borders, color/texture mismatch, edge artifacts, outside-region changes, wrong dims, invalid output); no auto-accept of visibly defective results; provider confidence is not visual quality proof.
15. **FR-T5-015 Provider Failure & Cost Control** — unified error mapping for 400/401/403/404/413/415/422/429/5xx/timeout/empty/malformed/unavailable/invalid output/unsupported image or mask/budget exhaustion/cancellation; retry allowed, provider switchable, budgets respected, no accidental duplicate sends, no keys in logs.
16. **FR-T5-016 Editing-Only Mode Independence** — full cleanup workflow must work with zero Translation/OCR/Detection calls; cloud inpainting only by explicit user choice and settings permission.

## 4. Frozen non-functional requirements (NFR-T5-001..008)

1. **NFR-T5-001** Originals absolutely preserved (P05-A02 verified nothing can touch `originals/` today — this invariant must remain).
2. **NFR-T5-002** Determinism: identical inputs + settings + engine version → identical traditional results (cloud results recorded per-run with provider/model/params).
3. **NFR-T5-003** Security gates before ANY real upload: pre-upload consent naming provider/endpoint/retention; `isPathInside` containment on every egress read of `originalPath`; IPC input validation on cleanup channels; sharp decode limits + response dimension validation; default-ON budgets (today `budgetUsd` defaults to null).
4. **NFR-T5-004** No local AI models/weights/inference (enforced by review; nothing to install).
5. **NFR-T5-005** Windows + Linux CI green on the stage branch (Windows push-trigger gap for `stage-5/**` fixed in Phase 02 — A10 condition 2).
6. **NFR-T5-006** Performance measured, never invented: image/mask processing, upload, API latency, download, compositing, memory/CPU, batch throughput — baseline first, improvements compared against it.
6. **NFR-T5-007** Golden corpus owned/synthetic/licensed (25 categories from the brief); Pixel Diff/PSNR/SSIM as auxiliary metrics only, never the sole judge of artistic preservation.
8. **NFR-T5-008** Every phase: 10 real independent subagents; verbatim archives; findings separated from hypotheses; no fabricated claims; main agent alone writes code/docs/commits.

## 5. Risks registered at freeze (seed for the Stage-05 defect registry)

| ID | Sev | Risk (evidence) | Feeds phase |
|---|---|---|---|
| S5-001 | HIGH | No real inpaint provider anywhere; cleanup output today = mock identity passthrough (`mock.ts:59-62`; gateway `AI_CAPABILITY_MISSING` for all real kinds) | 09, 10 |
| S5-002 | HIGH | `originalPath` uploaded uncontained on AI-egress paths (`runtime.ts:207,253,411,554,583`; `zenithAgent.ts:152`) — arbitrary-file-upload PoC chain | 09, 21 |
| S5-003 | HIGH | No pre-upload consent / provider identity display / default budgets OFF (`settingsService.ts:8-9`) | 09, 16, 21 |
| S5-004 | HIGH | Mask polarity inversion risk: Zenith PNG alpha=255=repaint vs OpenAI alpha=0=edit (`maskOps.ts:295-307`) — silent wrong-region wipe if untranslated | 10 |
| S5-005 | HIGH | Derived-artifact persistence missing: clean PNG overwritten every run, no candidate/accepted store, mask raster discarded (`runtime.ts:428-429`; `engineDispatch.ts:224-234`) | 05, 14, 18 |
| S5-006 | HIGH | Renderer has zero mask/selection/review UI; 6 engine IPC channels have zero renderer callers (`store.ts:35,70-74`) | 07, 16 |
| S5-007 | MEDIUM | No migration runner (`database.ts:59,70-72`) — any new table/column will not reach existing project DBs | 05, 18 |
| S5-008 | MEDIUM | Dimension guard absent: provider-returned resized image silently misaligns every overlay at export (`exportService.ts:124-128`) | 06, 13 |
| S5-009 | MEDIUM | Two divergent undo systems; `historyApply` no-op; cleanup writes no history (`ipc.ts:375-377`; `runtime.ts:357-438`) | 18 |
| S5-010 | MEDIUM | Region polygons never produced (bbox-rect masks only); real-provider region IDs unstable across re-runs (`openaiCompat.ts:195`) | 06, 11 |
| S5-011 | LOW | `mask:apply-strokes` unvalidated width/height → renderer-driven OOM (`ipc.ts:284-289`) | 07, 21 |
| S5-012 | INFO | Stage-04 27 OPEN defects (1 CRITICAL S4-001 dual-engine parity) remain the property of Stage 04 phases 05–19; Stage 5 must not silently re-scope them | — |

## 6. Binding conditions adopted from the adversarial reviewer (P05-A10)

1. **No `src/`, `package.json`, or dependency changes on `stage-5/*`** until Stage 04 is Phase-22-accepted or formally closed (process discipline; re-checked at every commit).
2. `windows-build.yml` push trigger gains `stage-5/**` in Phase 02 (CI-config only — the exact precedent of stage-4's 804f67d) so Windows coverage never goes silent on this branch.
3. CI run IDs for every stage-5 head are recorded in `docs/PROGRESS/STAGE_05_PROGRESS.md` (closing the evidence gap found at `0c229bb`; for the record: CI 41518946885 + Windows 41518946820, both success, recorded by the Main Agent via API on 2026-11-03).
4. PR strategy decided now: **the stage-5 PR will be opened only at stage completion**; if the stage-4 PR is still unmerged at that point, the stage-5 PR consciously carries the stage-4 analysis docs (2,407 lines/17 files, docs-only) and says so explicitly in the PR description — no auto-merge either way.

**Phase-01 gate verdict: PASSED WITH DOCUMENTED LIMITATIONS → analysis/baseline phases authorized; implementation gate BLOCKED.**
