# STAGE 05 — PHASE 01 AGENT REPORTS (VERBATIM ARCHIVE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Branch: `stage-5/ai-cleaning-redrawing` @ `0c229bb` (content-identical to `stage-4/arabic-rtl-typesetting` head)
Date: 2026-11-03 · 10 real independent read-only subagents (P05-A01..A10), launched in two parallel batches (A01–A05, A06–A10), each with a self-contained brief. Reports below are archived verbatim as returned (harness metadata and token counters stripped). All agents operated read-only; working tree was verified clean before and after (`git status --porcelain` empty; `core.fileMode=false` set for the session because the sandbox restored 219 tracked files with a spurious +x mode bit — zero content drift, `git diff` shows 0 insertions/0 deletions).

Main-Agent gate replay on the branch before agent launch: typecheck exit 0 (5s) · lint exit 0 (0 errors/161 warnings, 3s) · tests 242/242 in 29 files (12.39s).

Remote facts supplied to agents as verified input (GitHub API, 2026-11-03): private repo, default branch `main` @ `5f3f0e5`; PRs #1/#2/#3 all MERGED (pre-stage); NO stage-4 PR; CI at `0c229bb`: run 41518946885 (CI) + run 41518946820 (Windows Build & Smoke) both `completed → success` 2026-11-02T20:24Z.

---

## P05-A01 — Repository Forensics

## 1. Scope & Method (≤6 lines)
Read-only forensics of `/home/z/my-project/Ai-agents-talk` @ `stage-5/ai-cleaning-redrawing` = `0c229bb` (verified identical to local `stage-4/arabic-rtl-typesetting` head, same SHA; working tree clean, `git status --porcelain` = 0 lines). Methods: `git log/show/diff/rev-parse/ls-files`, full reads of progress ledger, acceptance matrix, defect registry; file-existence probes for phase-05+ deliverables. No files modified; no build/tests run.

## 2. Git/Commit Findings (FINDINGS)
- Stage-4 commit chain (newest first): `0c229bb` P04 reference research (4 files, +322); `ed02d36` P03 engine forensics (5 files, +953); `804f67d` P02 baseline freeze (4 files, +317); `b9b5bc2` layer-3 P01 spec cherry-pick; `67b5397` P01 requirements freeze. All docs-only **except** `.github/workflows/windows-build.yml` (3 lines, push-trigger adds `stage-4/**`).
- `git diff --stat 5f3f0e5..0c229bb`: 17 files, +2407/−1 — **100% `docs/` + 1 CI workflow; zero `src/`, `package.json`, `package-lock.json` changes** (name-only non-docs filter returned only the workflow).
- Last commit touching `src/` = `25aa2d5` (pre-stage layer-3 gate closure) — no stage-4 engine code exists beyond the pre-stage baseline.
- Tag `stage-4/baseline-input` exists; no `origin/stage-5` remote ref (stage-5 branch is local-only); no `docs/PROGRESS/STAGE_05_PROGRESS.md` exists yet.

## 3. STAGE-04 Phase-by-Phase Status Table
Source: `docs/PROGRESS/STAGE_04_PROGRESS.md:9-30`. Ledger statuses verified against on-disk artifacts (13 tracked files, line counts via `wc -l`).

| Phase | Ledger status | Docs artifact present | Code present |
|---|---|---|---|
| 01 Requirements freeze | PASSED W/ DOC. LIMITATIONS | ✅ requirements-freeze.md (187 ln), acceptance-matrix.md (49), prerequisites-and-dependencies.md (92), agents/phase-01-reports.md (298) | n/a (analysis) |
| 02 Baseline freeze | PASSED W/ DOC. LIMITATIONS | ✅ baseline/REPO_BASELINE.md (79), agents/phase-02-reports.md (225) | CI trigger only (windows-build.yml) |
| 03 Engine forensics | PASSED | ✅ audit/existing-engine-inventory.md (92), audit/call-graph.md (111), audit/current-defects.md (57), agents/phase-03-reports.md (678) | NONE — "zero code modified" per commit + diff |
| 04 Reference research | PASSED | ✅ references/reference-analysis.md (118), legal/font-and-library-licenses.md (89), agents/phase-04-reports.md (102) | NONE |
| 05–22 (model, bidi, shaping, fonts, layout, fitting, editor, export, corpus, testing, final validation) | **NOT STARTED** (rows 13–30, empty Evidence cells) | ❌ no `architecture/`, `bidi/`, `shaping/`, `fonts/`, `testing/` subdirs (ls: "No such file or directory" ×5) | ❌ none |

**CRITICAL CHECK:** `docs/stage-04/STAGE_04_ARABIC_RTL_FINAL_REPORT.md` — **DOES NOT EXIST** (ls: "No such file or directory").

## 4. Defect Registry Status (FINDINGS)
`docs/stage-04/audit/current-defects.md:42-43`: 27 canonical entries (17 seed + 10 new), all **OPEN** — "Status: OPEN (Phase 03 only audits; repairs belong to Phases 05–19)" (line 5); "No code was modified in Phase 03" (line 57). Counts section (line 43) declares **1 CRITICAL · 8 HIGH · 11 MEDIUM · 5 LOW · 2 INFO**. CRITICAL = S4-001 dual-engine parity (`:12`). Matches expected 27 OPEN / 1 CRITICAL / 8 HIGH as stated; see §5 for a table-vs-summary arithmetic nit.

## 5. Contradictions Found
1. **Minor (doc arithmetic):** defect table rows (`current-defects.md:12-38`) enumerate **9 HIGH** (S4-002..008, NEW-03-01, NEW-03-04) and **10 MEDIUM**, while the Counts line (`:43`) says 8 HIGH / 11 MEDIUM. Totals agree (27); severity split off by one. Does not affect stage status.
2. **No completion claims anywhere:** grep for stage-4 ACCEPTED/COMPLETE/APPROVED across `docs/` → zero matches. `acceptance-matrix.md:6` "final verdicts are issued only in Phase 22"; rows 22–24 (no open CRITICAL/HIGH, all tests) = PENDING; `:49` overall stage = "IN PROGRESS". Consistent with Main-Agent fact "no stage-4 PR exists".
3. **Structural tension (HYPOTHESIS, not a doc contradiction):** a `stage-5` branch was cut from an incomplete stage-4 head (18 of 22 phases unstarted) — the branch's existence implies stage progression that the ledger does not support.

## 6. Verdict
- **STAGE-04: INCOMPLETE** — phases 01–04 (analysis) done and well-evidenced; phases 05–22 (all implementation, repair of 27 open defects incl. CRITICAL S4-001, and Phase-22 acceptance) NOT STARTED; no final report; acceptance matrix 22/26 criteria PENDING.
- **STAGE-05 gate: DO NOT BEGIN implementation** — stage-entry prerequisite (prior stage ACCEPTED) is unmet; Stage 4 phases 05–22 must complete with Phase-22 independent validation and final report before Stage 5 (AI Cleaning & Redrawing) implementation starts.

---

## P05-A02 — Page Asset & Project Storage

## 1. Scope & Method (≤6 lines)
Read fully: `projectService.ts` (712 L), `importService.ts` (243 L), `imageService.ts` (66 L), `db/schema.ts` (209 L), `db/schema.sql` (205 L), `db/database.ts` (86 L), `shared/domain/types.ts` (353 L), `main/ipc.ts` (557 L), `main/preload.ts` (62 L), `docs/architecture/DATA_MODEL.md` (90 L). Cross-checked `pipeline/runtime.ts`, `editor/engineDispatch.ts`, `renderer/app/EditorWorkspace.tsx`, `main/main.ts` for image flow. No modifications, no builds, no tests run.

## 2. Storage Architecture Findings
- **Two-tier SQLite + files-on-disk**: app DB `<userData>/zenith.db` (`project_index`: id, name, dir_path, mode, autonomy, revision — `database.ts:7-17`); per-project DB `projects/<id>/zenith.db` (`projectService.ts:86`, `database.ts:48`).
- **Image binaries are disk files, never SQLite blobs** — zero BLOB columns in `schema.ts`. Project dir created with `originals/`, `work/`, `backups/` (`projectService.ts:78`).
- **pages table**: `id PK, chapter_id FK CASCADE, sort_order, file_name, original_path, width, height, hash, mode, status DEFAULT 'imported'` (`schema.ts:16-27`). Import validates via sharp, dedups by sha256, copies (never moves) into `originals/<chapterId>/<NNNN>-<name>` (`importService.ts:182-219`); sha256 = `hashFile` (`projectService.ts:708-710`).
- **Existing derived-artifact precedent**: cleanup pipeline step writes `work/clean/<pageId>.png` + layer row id `${pageId}:clean`, kind `'clean'`, origin `'agent'` (`runtime.ts:425-435`); export re-derives that same path by convention (`ipc.ts:467-472`, `runtime.ts:579-584`).
- **Renderer image delivery**: `<img src={`file://${page.originalPath}`}>` (`EditorWorkspace.tsx:136`); no base64/Buffer/file-read IPC channel exists (`contracts/ipc.ts` channels are metadata-only); no caching layer; sandbox+contextIsolation on (`main.ts:54-60`).
- **Backup/restore**: zip of whole project dir into `backups/` (`projectService.ts:571-593`); restore validates SQLite + `original_path` containment (`projectService.ts:649-706`).

## 3. Page Asset Contract Assessment
- **(a) Original vs derived**: FOLDER-level yes (`originals/` vs `work/`, `projectService.ts:78`); `Page.originalPath` immutable in practice — nothing writes/overwrites/deletes `originals/` post-import (only `copyFileSync` at `importService.ts:210`). Domain LayerKind already reserves `'clean'|'repair'|'mask-overlay'` (`types.ts:86`) and Mask.kind `'clean'|'repair'|'inpaint'` (`types.ts:182`). But NO derived-path field anywhere in schema — `work/clean/<pageId>.png` is an implicit string convention duplicated in 3 call sites.
- **(b) Hash/versioning**: sha256 only at import for dedup (`pages.hash`); **no versioning of derived images** — clean PNG is overwritten each pipeline run (`runtime.ts:429`), no content hash, no generations. `project_index.revision` / `history.revision` track undo log, not image versions.
- **(c) Mask/candidate/accepted homes**: `masks` table (vector polygon JSON + source ai/manual, `schema.ts:98-106`) — brush strokes are rasterized in memory then **discarded**; only polygon approximation + strokes-in-history persist (`engineDispatch.ts:220-244`). Candidates/accepted have no table and no folder today; `work/` is the natural root (`work/clean` precedent).
- **(d) Temp/cache paths**: `work/import-tmp` (created+always removed, `importService.ts:139-170`), `.restore-validate-*.db` (`projectService.ts:650`), snapshot `state-{a,b}.json` + `.tmp` A/B rotation (`projectService.ts:36-37,109-119`), `backups/*.zip` (`projectService.ts:590`). No image thumbnail/cache dir.
- **(e) Deletion risk to original**: NONE. `deletePage` deletes only the DB row (`projectService.ts:348-355`); the only `rmSync` uses are import-tmp, restore-validate tmp, secret `.bin`, and export-containment cleanup of a just-created escape dir (`containment.ts:63-66`) — no path can touch `originals/`. Orphaned files (not rows) on page delete = inverse risk only (disk leak).

## 4. Fitness for Cleanup Persistence
**Exists**: per-project isolated dir+DB (safe blast radius); immutable originals with sha256; `work/` regenerable convention already proven by cleanup step; `layers` table with origin user/agent + upsert semantics (`projectService.ts:294-305`); `masks` table with kind/source; `history` undo persistence; backup/restore incl. path containment.
**Missing**: (1) no `path`/`kind`/`hash`/`created_at` columns for derived image artifacts (layers table can't record where a raster lives); (2) no candidates/multi-version store — single overwritable file per page; (3) mask rasters unpersisted (vector-only), forcing re-rasterization; (4) no IPC to read/serve derived images to renderer (only `file://` on `originalPath` — renderer cannot even display a clean layer today); (5) path convention duplicated ×3, not centralized.

## 5. Gaps / Risks
- **FINDING**: `file://` delivery works only because app loads via `loadFile` (`main.ts:62`); any future http-served renderer breaks all image display. Also originalPath is an absolute path — restore relies on validation but portability across machines is untested territory.
- **FINDING**: `layers` upsert never updates `origin` (`projectService.ts:298-299`) — fine — but has no FK to pages, so `applyPageState` delete-diff by `origin='user'` (`projectService.ts:400`) would never purge agent cleanup layers; deleting/regenerating clean PNG leaves stale `${pageId}:clean` row pointing at missing file (export guards with `existsSync`, `ipc.ts:472` — silent degradation).
- **HYPOTHESIS**: mask raster loss (polygon approximation only, `engineDispatch.ts:224`) may be insufficient for cloud inpainting fidelity; stage design should add a raster mask asset type.
- **Doc drift (DATA_MODEL.md)**: claims `project.json` lightweight meta (code: absent — uses `state-a/b.json`), and "every table carries createdAt/updatedAt" (false: pages/layers/masks/regions have neither — `schema.ts`). Otherwise folder layout, hash, and originals-readonly principles match code.

## 6. Verdict: PARTIAL — original-image substrate is solid and non-destructive (files + hash + containment), but derived-artifact persistence (paths, versions, mask rasters, candidate/acceptance states, renderer delivery) must be designed/added before the cleanup engine can honor the Page Asset Contract.

---

## P05-A03 — Region & Bubble Contracts

## 1. Scope & Method (≤6 lines)
Read-only audit @ `stage-5/ai-cleaning-redrawing`/0c229bb. Read `regionOps.ts`, `ballon.ts`, `domain/types.ts`, pipeline `definitions/runtime/orchestrator`, agent `router/zenithAgent`, `contextEngine.ts`, `engineDispatch.ts`, `maskOps.ts`, `projectService.ts`, `ai/contracts+providers`, docs `pre-layer-3/ballons/architecture-detection-ocr.md`, tests `l2-region-ops` / `pipeline` / `p23-pipeline-regressions`. No builds, no test runs, no writes.

## 2. Region Data Model Findings (geometry, IDs, types — file:line)
- **TextRegion** `src/shared/domain/types.ts:62-77`: `id, pageId, type, bbox:BBox{x,y,w,h}, polygon:number[][]|null, direction, script, orientation, language, bubbleId|null, confidence:number|null, locked, editStatus, procStatus`.
- **RegionType** `types.ts:8-16` — 8 values: dialogue/narration/caption/thought/sfx/small-text/outside-bubble/signature; mirrored `DETECTABLE_REGION_TYPES` `src/shared/editor/ballon.ts:203-205`.
- **SpeechBubble** `types.ts:79-84`: `{id, pageId, kind:'speech'|'thought'|'box', polygon}` — **no tail points anywhere** (grep `tail` in src = 0). No rotation/angle field on regions.
- **Persistence**: SQLite `regions` (bbox/polygon JSON); `getRegions` `projectService.ts:416-435`; `upsertRegion` `:437-452` — ON CONFLICT updates only `type/bbox/confidence`, **preserves locked/editStatus/procStatus/polygon on re-detect** (`:443-445`).
- **IDs**: `${pageId}:${providerRegionId}` (`runtime.ts:221`, `zenithAgent.ts:165`); downstream joins on `region_id` in ocr_results/translations/text_blocks/qc/cleanup.
- **Mask rows** carry `regionId` (`projectService.ts:454-465`) — masks are region-linked.

## 3. Producer Reality (detection/OCR: real / agent-driven / absent)
- **Detection = REAL cloud-vision code**, two live entry points: pipeline step `runtime.ts:202-242` and Arabic-NLU agent intent `zenithAgent.ts:139-192` (router `router.ts:13`). Provider contract: bbox in **% 0-100** (`contracts/ai.ts:39-47`), converted once to pixels (`runtime.ts:214-219`, `zenithAgent.ts:158-163`).
- Providers: `openaiCompat.ts:159-205` (real vision LLM, strict JSON schema, all 8 types enumerated at `:165`, prompt-injection guard `:168`) + `mock.ts:25-35` (deterministic 3 fake regions, `production:false`). OpenRouter: no `detect` (grep = 0).
- **Both producers write `polygon: null` and `bubbleId: null`** (`runtime.ts:225,231`; `zenithAgent.ts:169,174`) — no automatic polygon/bubble writer exists.
- **OCR plumbing real** (`runtime.ts:244-278`) but only mock `recognize` exists (`mock.ts:36-47`); openaiCompat implements detection/translation/context only. **Bubbles table is schema-only: zero INSERTs in src** (`db/schema.sql:27-32`); `extractBubbleRegion` (`regionOps.ts:55-101`) and `associateRegionsToBubbles` (`:32-52`) are **orphaned** (tests only) — corroborated by `docs/pre-layer-3/phase-18/PERCEPTION_PARITY_MATRIX.md` A2/D1/D2.
- `contextEngine.ts`: zero region/geometry references (grep = 0) — text-only.

## 4. Fitness as Cleanup Input
A cleanup consumer **already exists and works**: `runtime.ts:357-429` — `getRegions` → skip `locked` (`:364`) → gate all `procStatus==='translated'` else documented warn-skip (`:367-380`) → `maskPolygon = polygon≥3 ? polygon : bboxToPolygon(bbox)` (`:417-418`, helper `:609`) → chained per-region inpaint, budget-capped (`:388-410`), output `work/clean/{pageId}.png` (`:425-429`).
- **(a) Geometry+stable IDs obtainable?** YES — `getRegions(db,pageId)` returns pixel bbox + stable string IDs; all 8 types carried through.
- **(b) Types:** all 8 RegionTypes; cleanup treats them uniformly (no per-type strategy).
- **(c) No regions:** silent early return (`runtime.ts:381`, no warn event); editing-mode page/project skips cleanup (`:360-363`). Manual fallback: IPC `mask:apply-strokes` → `applyMaskStrokes` (`engineDispatch.ts:207-217`; strokes brush/rect/ellipse/polygon/lasso/wand, `ballon.ts:77-91`) is page-scoped and region-free, **but zero renderer UI calls it** (EditorWorkspace.tsx: no region/mask code); agent `mask-op` requires an existing region (`zenithAgent.ts:313`).
- **(d) Coordinate space:** **image pixel space** of the original page (Page.width/height; % converted at ingest). Polygon, QC (`runtime.ts:556`) and typesetting boxes (`:464`) share this space.
- Tests: `l2-region-ops.test.ts` (pure unit: coverage/lock rule `:18-28`, flood-fill rect polygon `:31-59`, fit `:62-107`, undo inverses `:109-140`); `pipeline.test.ts:65-77` (mock detection → 3 regions/page → OCR/translation/typesetting; cleanup skipped `:54-55`); `p23-pipeline-regressions.test.ts:103,149` exercises cleanup gating (partial-translation fail; incomplete warn-skip) via mock inpaint.

## 5. Gaps / Risks
- **Polygon never produced** → masks are bbox rectangles (over-cover art / under-cover rotated text); BT reference uses per-pixel glyph masks + color-cluster refinement (`architecture-detection-ocr.md` §4, note at `:131`) — Zenith's cloud-LLM path fundamentally can't emit these (documented trade-off, `PERCEPTION_PARITY_REPORT.md:17`).
- **ID instability with real provider**: openaiCompat id = `${cfg.id}-det-${i}` index-based (`openaiCompat.ts:195`) — re-run with different LLM output count/order creates new region IDs (HYPOTHESIS; mock ids are fixed). Upsert mitigates only for identical ids.
- **Bubbles dead** (zero writers) → region↔bubble association, bubble-kind masks, tails unavailable to cleanup.
- **No manual-selection UI** (renderer) — T3 manual fallback exists only at IPC/agent level; agent mask-op bails without a region.
- `confidence` stored but unused downstream (no filtering); zero-region cleanup skip is undocumented to user (silent).
- Flat-fill fast path `analyzeFlatFill` (`maskOps.ts:329`) orphaned — known defect PL3-002/PERCEPTION_PARITY C1.

## 6. Verdict: **PARTIAL**
Region geometry (pixel bbox) + stable IDs for all 8 types are real, persisted, ID-joined, and already consumed by a working cleanup step — but polygons/bubbles are never produced (rect-only masks), real-provider IDs are re-run unstable, and no manual-selection UI fallback exists.

---

## P05-A04 — Existing Cleanup Pipeline

## 1. Scope & Method
Read fully: `maskOps.ts` (417L), `imageService.ts` (66L), `inpaintPolicy.ts` (61L), cleanup step in `pipeline/runtime.ts`, `exportService.ts` composite path, both L2 unit tests, golden-corpus test, `MASK_CLEANUP_REPORT.md`. Grepped all callers of mask/inpaint/cleanup symbols across `src/` (incl. renderer, IPC, agent, providers). Read-only; no tests executed.

## 2. maskOps Reality (ops inventory + model)
Model: **single-channel binary raster** `MaskBuffer {width,height,data:Uint8Array}` 0/255 (`maskOps.ts:10-15`); no polygon model at runtime (polygons are stroke *inputs* only).
- Create/clone: `createMask:17`, `cloneMask:21`
- Paint: `stampCircle:27`, `stampStroke:44` (gapless disk chain), `stampRect:62`, `stampEllipse:72`, `stampPolygon:91` (scanline even-odd), `magicWand:118` (4-conn flood, Euclidean-RGB tolerance `:132`)
- Combine: `combineMask:186` (merge/subtract/replace), `invertMask:198` (binary — kills soft values), `morphBox:204` (separable box dilate/erode; PL3-117 boundary fix verified in code `:207-211`), `countMaskPixels:244`
- Batch: `applyStrokes:252` (eraser applied subtractively after all stamps — order wart `:283-289`)
- PNG I/O: `maskToPng:295` (white RGB, alpha=mask), `pngToRgba:309`
- Analysis/planning: `analyzeFlatFill:329` (BT `check_need_inpaint` semantics, median ring color, `:334-336` PL3-167 fix), `planInpaintTiles:390` (≤1800px, overlap 160, richest-first)
**Limitations**: no feather/soft edges anywhere; no input validation (`validateMaskInput` absent from src — docs-only, `DEFECT_REGISTRY.md:142` OPEN); maskOps is perf-heavy pure-JS; **only `createMask`+`applyStrokes` have production callers** — `maskToPng/pngToRgba/analyzeFlatFill/planInpaintTiles/morphBox/invertMask/magicWand` are orphaned in `src/` (grep: zero callers outside tests).

## 3. imageService Reality (ops inventory)
Thin sharp wrapper (`imageService.ts`): `decodeMeta:10`, `toPng:15`, `toJpg:19`, `resize:23` (width-only, PNG-out), `compose:27` (overlay composite), `assertNonBlank:38`, `generateSamplePage:46` (synthetic test pages). **No crop, no alpha-channel ops, no patch/blend/blur/clone** (grep `.blur|.median|cloneStamp|patchMatch` → zero in services). Only callers: `exportService.ts:35` (toPng/toJpg).

## 4. inpaintPolicy Reality + Callers
Encodes **cost budget only** — no provider gating, no consent: `perPageUsd $0.5`, `perTileUsd $0.04`, `maxTileSide 1800`, `overlap 160`, `minMaskPixelsPerTile 64` (`inpaintPolicy.ts:19-25`); `decideInpaint:35` drops thin tiles, partial-freeze richest-first `:42-58`, hard-refuse at cap `:50`. Callers: **real** — `pipeline/runtime.ts:391` (cleanup step); **test-only wrapper** — `engineDispatch.ts:301` (`decideInpaintBudget`, called only by `tests/unit/p23-wiring-regressions.test.ts:137`).

## 5. End-to-End Cleanup Capability Today (honest)
The only execution path is pipeline step `cleanup` (`runtime.ts:357-437`, defs `definitions.ts:18,31`; enabled via `orchestrator.ts:227-228` honoring `runCleanup`). It: skips editing-mode page/project (`:360,363`), aborts on untranslated regions (`:367-379`, PL3-118 fixed), gates per-region via `decideInpaint` (`:391`), sends **FULL-page PNG + polygon mask** per region to gateway capability `inpainting` (`:412-421`), chains `cleanBuffer` region→region (`:385,411`), writes `work/clean/<pageId>.png` + `clean` layer row (`:425-435`).
**But zero real providers implement inpaint**: only `mock.ts:59-62` (identity passthrough, explicit warning "no actual cleaning"); `openaiCompat.ts` exposes translate/analyze/detect only (no inpaint method, no images/edits endpoint) → gateway throws `AI_CAPABILITY_MISSING` (`gateway.ts:74,99`). Agent intents `cleanup`/`mask-op` exist (`router.ts:14,28`; mask-op = rect-only approximation `zenithAgent.ts:314-316`).
Precise answers: **(a)** NO — text cannot be removed today (cloud: no provider; traditional: `analyzeFlatFill` computes fillColor but **no applier exists** — grep fillColor: analysis only). **(b)** NO persistent mask raster format — `maskToPng` exists but unused; masks persisted as polygon JSON only (`projectService.ts:367-376`, no raster column; PL3-129 hybrid spec unimplemented). **(c)** Composite exists only at **export**: `exportService.composite:123` (cleanBuffer ?? original + text layers); PSD includes clean/repair layers (`:208-209`) but `repairBuffers` always empty (`runtime.ts:585`). **(d)** Traditional fill/clone/blur/patch: **none exist**.

## 6. Gaps vs Stage-5 Scope
- **A (text removal)**: no removal engine at all — traditional fill applier missing; cloud path is a passthrough stub.
- **B (bubble cleanup)**: `analyzeFlatFill` decision logic ready (`maskOps.ts:329`) but unwired; no flat-fill execution.
- **C (background restoration)**: nothing; no local inpainting (BT's 7 inpainters — tela/patchmatch/lama etc. — absent).
- **D (cloud inpainting)**: `InpaintRequest` is polygon-based (`contracts/ai.ts:103-105`), no raster mask channel; no real `inpaint` provider; tiling planner (`planInpaintTiles`) built but unused — cleanup sends full page per region (N× cost, PL3-121 unfixed).
- **E (masks)**: engine breadth exceeds BT but 12/15 ops orphaned; no raster persistence, no undo of mask edits beyond history rows, no renderer mask UI (renderer grep: only `Mask` type in `store.ts:35`); IPC channel exists (`ipc.ts:284`).
- **F (manual repair)**: no tools (clone/blur/fill/patch), no repair layer writing (`repairBuffers: []`), no interactive compositing.
- **Doc drift**: `MASK_CLEANUP_REPORT.md` erode-F/PL3-117 and flat-fill PL3-167 are **fixed in code**; PL3-118/119(partial)/085 fixed; still-true claims: zero inpainters, no UI/persistence. H: agent sets `runCleanup: pipeline==='editing'` (`zenithAgent.ts:274`) while runtime skips cleanup for editing-mode projects (`runtime.ts:363`) — contradictory/likely dead path; needs confirmation by P05 siblings.

## 7. Verdict
**PARTIAL** — rich, tested mask/policy/composite *primitives* exist, but the actual cleaning execution is a mock passthrough with no provider, no traditional fill/clone/blur, no raster mask persistence, and no UI: Stage 5 must wire providers + appliers on top, not rebuild geometry.

---

## P05-A05 — Cloud Gateway & Provider Capability

## 1. Scope & Method (≤6 lines)
Read-only audit of the cloud AI stack on `stage-5/ai-cleaning-redrawing` @ 0c229bb. Files read fully (lines): gateway.ts 246 · providerRegistry.ts 246 · openaiCompat.ts 267 · openrouter.ts 79 · mock.ts 77 · mockTypes.ts 21 · errors.ts 70 · contracts/ai.ts 224 · secureStore.ts 63 · inpaintPolicy.ts 61. Enforcement call-sites (ipc.ts, pipeline/runtime.ts, editor/engineDispatch.ts, editor/maskOps.ts) and 3 prior research docs inspected. No builds/tests/network/git changes.

## 2. Gateway Architecture Findings (file:line)
- Single mandatory AI path: `AiGateway.call()` = budget assert → provider resolve → timeout/cancel → retry+backoff → usage record; all exceptions normalized to `AiError` (gateway.ts:84-164, 136-143). `inpainting` already maps to method `inpaint` (gateway.ts:69-78).
- Registry: SQLite `provider_configs` (capabilities JSON, production/enabled, key_ref, pricing); mock always seeded, production=0 (providerRegistry.ts:52-62); resolution returns **first** enabled provider declaring the capability, production-first — no fallback iteration (providerRegistry.ts:200-212).
- Only 3 factories exist: `mock`, `openai-compat`, `openrouter` (providerRegistry.ts:29-34); `images-edits`/gemini/mistral-ocr are label-only placeholders (providerRegistry.ts:36-41).
- openaiCompat implements translate/analyze/detect only, via JSON `chat/completions` (openaiCompat.ts:36-41, 93-208); vision input = sharp resize ≤1536px → base64 data-URL (openaiCompat.ts:161-163, 212-224). **No `inpaint` method, no multipart, no binary response path.**
- openrouter.ts is a thin headers/model-discovery wrapper over openaiCompat (openrouter.ts:24-33) — chat-only, no image-out.
- mock implements all 6 capabilities incl. `inpaint` = identity image + explicit fake warning (mock.ts:59-63).
- Error taxonomy mature: 12 codes, retryable flag, httpStatus, Retry-After parsing, AR/EN messages, `redact()` secret scrubbing (errors.ts:5-70; openaiCompat.ts:249-267).

## 3. Capability Model vs Inpainting Needs
- **(a) Image payloads end-to-end?** Partially. Image-in works for vision (`DetectRequest.image`, ai.ts:49-52 → base64 data-URL) and `InpaintRequest.image` carries bytes/path (ai.ts:33-37, 103-107); `InpaintResponse.image: Uint8Array` models image-out (ai.ts:109-115). But **no real provider implements inpaint** — only mock; no HTTP client can send/receive images today.
- **(b) Capability axis?** Flat enum with `'inpainting'` (ai.ts:6-15); **no Vision vs Image-Generation vs Image-Editing distinction** — the kind string carries no modality. A chat-only provider declaring `inpainting` fails honestly at gateway.ts:106-108 (`AI_CAPABILITY_MISSING`), never silently mis-routes.
- Contract gap: `InpaintRequest` has `maskPolygon` only — no `prompt`, no `maskPng` (ai.ts:103-107); Phase-14 prerequisite unimplemented.

## 4. Key Storage / Budget / Consent Controls
- **(c) Controls present.** Keys: Electron `safeStorage` (DPAPI) vault; **refuses plaintext** if encryption unavailable (ipc.ts:29-66, esp. 43-45); production fallback = session-only MemoryVault (ipc.ts:83-90); key_ref only in DB; key dropped on baseUrl/kind change (providerRegistry.ts:81-89); DevFileVault 0600 dev-only (secureStore.ts:37-63).
- Budget (2 layers): gateway `budgetUsd`/`maxRequestsPerRun` from settings, asserted before EVERY attempt (gateway.ts:59-67, 119-120; ipc.ts:135, 187); inpaintPolicy per-page $0.5 / per-tile $0.04 / minMaskPixels with partial-freeze (inpaintPolicy.ts:19-61) — enforced at pipeline call-site (runtime.ts:386-408), not inside the gateway.
- Consent/Mode-A: editing-mode projects blocked from AI pipelines (`MODE_A_NO_AI`, runtime.ts:55-57; cleanup guard runtime.ts:360-363); mock hard-labeled `production=false` + gateway logs mock usage (gateway.ts:102-104). HYPOTHESIS (unaudited UI): no per-run paid-call consent dialog exists beyond settings budget; not found in audited files.
- **(d) Auth + error taxonomy: mature** (see §2); `testConnection` is translate-only, wrong for inpaint-only providers (providerRegistry.ts:232-236).

## 5. Prior Research Summary
- Phase-07 matrix (docs/research/CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md:32-38): OpenAI Images `/images/edits` ✅ mask-editing w/ ≤1800px tiling (KŌMA pattern); Gemini image ✅; Stability/Replicate ⚠ unverified; fallback = manual L4 geometric tools.
- Phase-14 matrix (docs/pre-layer-3/phase-14/PROVIDER_CAPABILITY_MATRIX.md:8-9, 15-16, 23): OpenAI images/edits = SPEC-READY (multipart img+mask→img, ~$0.02–0.19/img, test=SO); OpenRouter 452 models but only **12 image-out** ("inpainting stays specialist — gateway ≠ image processing"); Stability/Replicate PROPOSED/UT; DeepL REJECTED (no Arabic). Zero real-API tests anywhere.
- Phase-14 report (CLOUD_PROVIDERS_REPORT.md:21, 26): inpaint priority = OpenAI images/edits first (≈5–7d, multipart sandbox-proven, zero new deps), then OpenRouter image-out, then fal/LaMa; prerequisites = `InpaintRequest{prompt, maskPng}` + mask alpha normalization (PL3-159, line 15).

## 6. Required Extensions (concrete)
1. New `images-edits` provider kind + factory in `KIND_FACTORIES` (providerRegistry.ts:29-34) implementing `inpaint()` → `POST /v1/images/edits` (Node-native FormData multipart, per PL3-160).
2. Extend `InpaintRequest` with `prompt?: string` + `maskPng?: Uint8Array` (ai.ts:103-107).
3. Mask normalization layer: `maskToPng` alpha=255=repaint (maskOps.ts:295-307) is **INVERTED vs OpenAI (alpha=0=edit)** — add per-adapter converters ALPHA0_EDITS/WHITE_EDITS/NONE (PL3-159).
4. Binary/multipart request + response parsing (b64_json/url) with image validation (non-empty, decodable, dimensions match input) — modeled on openaiCompat's AI_BAD_RESPONSE guards.
5. Per-capability timeout: gateway default 60s (gateway.ts:36) is too short for image edits; `max_tokens` (openaiCompat.ts:41) is irrelevant for images.
6. Pricing defaults for `inpainting` so budget math works (gateway.ts:203-207 estimates via `pricing[capability]`; no image-API cost parser).
7. Capability-aware `testConnection` (providerRegistry.ts:232-236).
8. Resolution robustness: iterate candidates until one exposes the method (providerRegistry.ts:200-212).
9. Settings/UI row for the new kind (model list + key; confirm PL3-158 fix covers it).
10. Optional: OpenRouter image-out adapter (12 models) as second inpaint provider per committed roadmap.

## 7. Verdict: READY | PARTIAL | NOT-PRESENT
**PARTIAL** — the gateway spine (budget/retry/cancel/usage/errors/safeStorage/consent gates) is production-mature and inpainting is contract- and policy-modeled, but no real image-editing provider exists end-to-end (mock-only; no multipart, no mask-PNG semantics, no prompt field) — the Phase-14 "images-edits kind" build is the single hard gap for Stage 5.

---

## P05-A06 — Coordinate Systems & Rendering

## 1. Scope & Method
Read-only analysis @ `0c229bb` on `stage-5/ai-cleaning-redrawing`. Fully read: EditorWorkspace.tsx, store.ts, exportService.ts, regionOps.ts, types.ts, maskOps.ts, engineDispatch.ts (mask/region paths), openaiCompat.ts (detect), runtime.ts (cleanup), ipc.ts (export/mask handlers), mock.ts, ballon.ts, ai.ts, layout.ts (clip). Grepped entire renderer for DPR/pointer/zoom/transform/mask. No tests run, no files touched.

## 2. Rendering Pipeline Findings
- **Preview = DOM/CSS, NO canvas** (confirms S4-001): `<img src={file://originalPath} width={page.width*zoom}>` — EditorWorkspace.tsx:134-141; container sized `page.width*zoom × page.height*zoom` (:126). Overlays are absolutely-positioned divs at `left/top = bbox*zoom`, `fontSize*zoom` (:151-158). Zoom is size-multiplication, not `transform: scale`.
- **Only display→image-pixel transform in the app**: double-click handler `(e.clientX - rect.left)/zoom | 0` → `addTextLayer(x,y)` — EditorWorkspace.tsx:127-132 (truncating int, no DPR term).
- **Zoom state**: `zoom` default 0.6, clamped [0.08, 4] (store.ts:108, 283-285); buttons/keys `*1.2` (EditorWorkspace.tsx:36-39, 71-72); fit = `clientWidth/page.width` capped at 1 (:73). **Pan**: no state — native `overflow:auto` scroll (styles.css:104). **Rotate/crop UI: absent**.
- **Export = HarfBuzz→SVG→sharp, 1:1 source pixels**: text rasterized at `x0=box.x, y0=box.y` with box clip (PL3-094; exportService.ts:111-118; layout.ts:169-196); page dims from `sharp(base).metadata()` where `base = cleanBuffer ?? originalBuffer` (exportService.ts:124-128); overlays composited at `left:0, top:0` no scaling (:130-135); PSD/PDF use originalBuffer metadata 1:1 (:191-192, 161-162).

## 3. Coordinate Space Inventory
| Space | Where defined | Conversions |
|---|---|---|
| Source image px (canonical) | `BBox` types.ts:22-27; regions/layers/masks/polygons all stored here (DB JSON: projectService.ts:448-449, 374); page dims from sharp at import (importService.ts:216-217) | Target of all conversions |
| Provider detect % (0-100) | openaiCompat.ts:158-168, `normalizePctBox` :236-243; mock.ts:30-32 | `Math.round((v/100)*page.width/height)` → px: runtime.ts:214-218, zenithAgent.ts:158-162 (uses DB page dims, not resized image — OK since vision resize preserves aspect, openaiCompat.ts:219-222) |
| Provider inpaint/OCR input | `InpaintRequest.maskPolygon` + image bytes (ai.ts:103-107; runtime.ts:411-421); `OcrRequest.regions.bbox` (ai.ts:62-65, runtime.ts:254) | Sent directly in source-image px (polygon or `bboxToPolygon`, runtime.ts:418, 609) |
| Display CSS px | EditorWorkspace.tsx:126, 137-138, 151-157 | px→CSS: `*zoom`; CSS→px: `/zoom` only at :129-130 |
| Mask engine px | `MaskBuffer{width,height,data}` image px (maskOps.ts:10-19); stamps :27-115; strokes contract ballon.ts:79-91; IPC takes caller width/height (ipc.ts:284-289, engineDispatch.ts:207-251) | None — same px space; `combineMask` throws on dim mismatch (maskOps.ts:187-189) |
| Export px | exportService.ts:118 (SVG pageW/H), 126-128 | None — 1:1; no zoom |

## 4. Display↔Image Transform Readiness
- **(b) Exists?** Yes, exactly ONE: EditorWorkspace.tsx:128-131 (CSS-px → image-px via `/zoom`), used solely for double-click text placement. No reusable helper module; no polygon/stroke/mask variant; no image→display helper for rendering masks. **No mask UI at all** — renderer greps for `mask|stroke|paint` hit only store state fields (store.ts:35, 106, 181); `masks` are loaded but never rendered or edited; `IPC.maskApplyStrokes` has no renderer caller.
- **(c) Zoom/pan**: zoom exists (state + controls); pan absent (native scroll, unmodeled). **(d) Rotation**: none in UI — `region-rotate` planned (regionOps.ts:205-211) but rejected as "RENDERER_SIDE" unimplemented (engineDispatch.ts:170); only typesetting SVG text-effect rotate exists (effects.ts:175-181). **Crop**: none (contract `crop?` ai.ts:106 unused; no sharp extract on pages).

## 5. Gaps / Risks for Mask Geometry
**FINDINGS**
1. No DPR handling anywhere in renderer (zero `devicePixelRatio` matches) — fine for DOM overlay, fatal if mask painting goes to `<canvas>` without DPR scaling.
2. `| 0` truncation (EditorWorkspace.tsx:129-130) — subpixel-biased floor; acceptable for text placement, insufficient for mask edges.
3. Export dims come from `cleanBuffer ?? originalBuffer` metadata (exportService.ts:124-128) while preview uses DB `page.width` — if an inpaint provider returns a resized image (chain: runtime.ts:411, 423), every overlay silently misaligns at export; **no dimension validation** between clean/original/page anywhere.
4. `maskApplyStrokes` trusts caller-supplied width/height (ipc.ts:284-286); no check vs page dims.
5. `Mask.polygon`/`BBox` carry no resolution anchor (types.ts:22-27, 177-185) — re-import at different resolution = silent misalignment of all stored geometry.
6. % → px uses `Math.round` (runtime.ts:215-218) — ≤~0.5% drift on large pages.
7. S4-001 persists: preview text metrics (DOM, `fontSize*zoom`) ≠ export glyph metrics — region/mask↔text visual alignment differs preview vs export.

**HYPOTHESES**: scroll-safe (getBoundingClientRect scrolls with content) today, but any future `transform:`-based zoom refactor breaks the single transform; multi-monitor mixed-DPR Electron may already make CSS-px stroke radii non-uniform.

## 6. Verdict
**PARTIAL** — canonical image-pixel domain, pixel-space mask engine, % → px provider conversion and one display→image transform all exist and are mutually consistent, but there is no mask-painting UI, no DPR/subpixel handling, no reusable transform helper, and no dimension guards on the clean/export chain.

---

## P05-A07 — Editor Integration Surface

## 1. Scope & Method
Read-only pass over the 8 renderer files (App, EditorWorkspace, Properties/LayersPanel, store, AgentDashboard), `src/main/ipc.ts` (557L), `preload.ts`, `contracts/ipc.ts`, `engineDispatch.ts`, `commandStack.ts`, `domain/types.ts`, `zenithAgent.ts` (mask intents), pipeline `runtime.ts` (cleanup step), `ballon.ts` mask contracts, `maskOps.ts` exports. Greps: mask/brush/lasso/selection/canvas in renderer; full IPC caller census. Branch `stage-5/ai-cleaning-redrawing` @ 0c229bb confirmed.

## 2. UI Architecture Findings
- Shell: `App.tsx:45-97` — sidebar tabs home/editor/agent/settings; topbar undo/redo/save bound to store (`App.tsx:77-83`).
- Editor = one component: `EditorWorkspace.tsx:8-184`. Toolbar `.canvas-toolbar` (70-121): zoom, import folder/archive via `window.prompt` (81,90), page prev/next, "+ text layer". No tools/modes.
- Canvas is a styled DIV: `.page-canvas` (124-172) sized `page.width*zoom`, rendering `<img src={file://page.originalPath}>` (134-141) + absolutely-positioned text overlay DIVs (142-171). **Zero `<canvas>` elements in renderer** (grep: no matches).
- Selection = click text div → `selectLayer` (163-166); double-click canvas → `addTextLayer(x,y)` with `/zoom` transform (127-132) — the only coordinate-transform precedent.
- Text editing lives 100% in side panel: `PropertiesPanel.tsx:26-31` `<textarea value={tb.text} onChange→updateTextBlock>`; style selects/inputs (34-72); export+import sections (73-95). Overlay divs in canvas are non-editable previews (EditorWorkspace.tsx:168).
- `LayersPanel.tsx:12-26`: text layers only, visibility checkbox, `origin==='agent'`→"AI" tag. `visibleBlocks` filters `kind==='text'` (EditorWorkspace.tsx:60-63) → `clean`/`repair`/`mask-overlay` layer kinds (`types.ts:86`) are **never rendered**.
- Store: `store.ts:22-65` — pages/layers/textBlocks/regions/masks/page/zoom/selectedLayerId; masks slot exists (35) but has **no mutating action**; persistPage sends `{layers,textBlocks,regions}` WITHOUT masks (70-74).

## 3. IPC/Dispatcher Surface for Cleanup
- Relevant channels registered (`ipc.ts`): `page:get` 228, `page:update-state` 247, `text:find-replace` 265, `text:batch-format` 272, `mask:apply-strokes` 284, `region:edit` 290, delete suite 299-312, `history:push` 354, `pipeline:run/control` 406-413, `agent:command/control` 417-438, `export:run` 442. Events pushed: `job:progress` (146), `agent:state` (151), `usage` (124).
- `mask:apply-strokes` → `engineDispatch.applyMaskStrokes` (207-251): rasterizes `MaskStroke[]` (maskOps.applyStrokes), upserts `Mask{kind:'inpaint',polygon,source}`, adds history w/ inverse, returns `{paintedPx}`. Supports tools brush/eraser/rect/ellipse/polygon/lasso/wand (`ballon.ts:77-91`). No PNG preview returned.
- `region:edit` → `applyRegionEdit` (141-189): move/resize/associate only; rotate/lock/group/reorder → `OP_*_RENDERER_SIDE` (169-171).
- **Caller census: ZERO renderer invocations** of maskApplyStrokes/regionEdit/textFindReplace/textBatchFormat/textExport/textImportFile/layerDelete/regionDelete/pageDelete/historyList/historyApply (grep src/renderer: none). All six engine channels are called only from main (`ipc.ts:265-296`, `zenithAgent.ts:289,297,314,365` agent intents) — dead surface from the UI.
- Cleanup today: pipeline `runtime.ts:357-428` — Mode-A guard, per-region inpaint via gateway with `decideInpaint` budget, writes `work/clean/{pageId}.png` (426-428); consumed only by export (`ipc.ts:465-472`).
- Validation patterns: settings NaN guard (`ipc.ts:178-188`), agentControl allowlist (433-437), export containment+originalPath guard (446,462-464). `mask:apply-strokes` has **no input validation** — `strokes: unknown[]` (`contracts/ipc.ts:189`), width/height trusted.

## 4. Integration Points (concrete)
- (a) **No mask/selection UI exists**: grep mask/brush/lasso/selection in src/renderer hits only `store.ts:3,35,106,181` (type import + pageGet-loaded `masks[]`, never mutated). No tool-mode state, no cursor/paint handlers.
- (b) Plugin points: toolbar buttons in `.canvas-toolbar` `EditorWorkspace.tsx:70-121`; stroke-capture overlay inside `.page-canvas` `124-172` (new `<canvas>`/SVG child, transform precedent at 127-132); review/processing panel in `side-panel` `178-181` (precedent: PropertiesPanel sections 73-95); mask persistence needs NO new channel (`mask:apply-strokes` live at `ipc.ts:284`, preload 28); undo recording via `store.applyCmd` (`store.ts:363-382`) → `CommandStack.execute` (`commandStack.ts:38-60`).
- (c) Refresh: renderer-initiated ops re-fetch (`importImages`→openProject `store.ts:311`; `importTexts`→openPage `store.ts:325`); main-side mutations (agent mask-op, cleanup PNG, mask upserts) push only job/agent events — **no page-state event**, editor goes stale; resync = manual reopenPage (clears undo, 179-181).
- (d) Review patterns: state vocabulary exists — `TextRegion.editStatus new|edited|approved` + `procStatus` + `locked` (`types.ts:75-77`), `Translation.status draft|approved|rejected` (135), `JobStatus/StepState 'awaiting-user'` (217,238), `reviewQueue` (318), `AgentDecision.accepted` (324-332) — but renderer surfaces **none**: reviewQueue display-only, no accept/reject (`AgentDashboard.tsx:97-106`); editStatus/procStatus/AgentDecision have zero renderer references. Accept/reject UX must be built.

## 5. Gaps / Risks
1. No paint canvas at all — mask stroke capture UI is the largest build item (new overlay canvas + tool state absent from store).
2. `masks[]` is a read-only ghost; persistPage omits masks (`store.ts:70-74`) → renderer mask edits must go exclusively via `mask:apply-strokes` or persistPage must change.
3. Stale editor after main mutations (no page-state event) — candidate acceptance needs explicit re-fetch or new event channel.
4. Clean layer invisible in editor (`EditorWorkspace.tsx:60-63,134-141`) — cleanup preview needs new composite rendering; `MaskOpResult.maskPng` contract (`ballon.ts:104-115`) has **no producer** in src (grep: contract only).
5. Undo asymmetry: agent/main-side history rows never enter renderer CommandStack; `history:apply` is a no-op stub (`ipc.ts:375-377`) — undo of accepted cleanup has no cross-process story.
6. S4-006 confirmed: per-keystroke undo (`PropertiesPanel.tsx:30`→`store.ts:223-233`→applyCmd + fire-and-forget historyPush IPC per character, `store.ts:363-381`); redoLen is binary 0/1 (351,359). Must coalesce before high-frequency stroke commands.
7. `mask:apply-strokes` unvalidated input (unknown strokes, trusted width/height) — needs guardrails once UI calls it.
8. Tool switching must not collide with existing canvas semantics (double-click = add text layer; Delete key deletes selected layer, `EditorWorkspace.tsx:127-132,48-49`).
9. Region selection UI absent; region ops census from renderer = zero callers.

## 6. Verdict
**PARTIAL** — backend mask/region/cleanup dispatch, IPC channels, domain QC states and undo scaffolding all exist, but the renderer has zero mask/selection/canvas/review UI, no tool-mode state, no clean-layer preview, and no page-state refresh event, so Stage 5 must build the full in-editor interaction surface atop existing `mask:apply-strokes`/pipeline plumbing.

---

## P05-A08 — Persistence, History & Undo/Redo

## 1. Scope & Method (≤6 lines)
Read-only audit at `stage-5/ai-cleaning-redrawing` @ `0c229bb`. Full reads: `src/main/db/{schema.ts,schema.sql,database.ts}`, `projectService.ts`, `ipc.ts`, `engineDispatch.ts`, `pipeline/runtime.ts`, `main.ts`, `preload.ts`, `src/shared/editor/commandStack.ts`, `renderer/state/store.ts` + targeted greps (transactions, autosave, history callers, QC/cleanup). FINDINGS below are all `file:line`-evidenced.

## 2. Schema Findings (tables, versions, FKs — file:line)
- Project DB = 20 tables (`schema.ts:3-209`, byte-mirror `schema.sql` enforced by `tests/unit/schema-mirror.test.ts`): project_state, chapters, pages, bubbles, regions, layers, text_blocks, ocr_results, translations, masks, characters, glossary, story_context, font_profiles, **history**, jobs, job_events, agent_decisions, export_jobs, api_usage. App DB: project_index, provider_configs, app_settings (`database.ts:6-34`) + api_usage created ad hoc (`ipc.ts:129`).
- **Revision/version**: only `history.revision` (`schema.ts:150`) and app-level `project_index.revision` (`database.ts:14`). **No** version/revision on masks, layers, text_blocks, regions, pages. `created_at` on ocr_results:82, translations:95, story_context:129, agent_decisions:183, api_usage:207 — **none** on pages/layers/regions/masks/text_blocks (insertion order via rowid, `projectService.ts:311,418`).
- **FK cascades**: pages→chapters (18), regions→pages (39), layers→pages (56), text_blocks→layers (68), ocr_results/translations→regions (77,87), masks→pages (100), job_events→jobs (171) — all `ON DELETE CASCADE`. **`history.page_id` has NO FK** (142 → rows survive page deletion). `masks.region_id/layer_id` are plain TEXT, no FK (101-102). No `qc` table exists.

## 3. Save/Autosave/Undo Flows (renderer + main, sync analysis)
- **No autosave**: no timer/debounce anywhere. Every store mutation does fire-and-forget `persistPage()` → `pageUpdateState` IPC (`store.ts:70-74,220,232,249,264,280`); explicit save = persistPage + `projectSave` (`store.ts:170-175`) which bumps `project_index.revision` and writes A/B snapshot (`projectService.ts:140-150`).
- **Undo = renderer CommandStack** (max 200, `commandStack.ts:18`): store mutates zustand state first, `applyCmd` records it (`store.ts:363-382`); undo/redo re-implement application in `applyInverse`/`applyForward` switch limited to 5 kinds (`store.ts:389-434`). **No coalescing** — `updateTextBlock` is wired per-keystroke (`PropertiesPanel.tsx:30,35,50,55,63,70`) → 1 undo entry + 1 full-page persist IPC per keystroke (confirms S4-006). Oldest commands silently dropped at cap (`commandStack.ts:56`).
- **Main `history` table**: written via `historyPush` IPC (`store.ts:370` → `ipc.ts:354-374`) and 5 engineDispatch sites + agent (`engineDispatch.ts:78,119,173,235,344`; `zenithAgent.ts:343`) with `revision = MAX(revision)+1` (racy pattern, `engineDispatch.ts:36-38`). **`historyApply` is a literal no-op** (`ipc.ts:375-377` — stage-4 finding CONFIRMED). `historyList` exposed (`preload.ts:36`) but **never called by renderer**; `CommandStack.restore()` never invoked → **TWO systems, one-way sync (renderer→DB)**: DB history is a write-only audit log; undo state dies on restart; conversely main-side edits (find/replace, mask strokes, bubble-fit, pipeline cleanup) write DB+history but never update renderer state — renderer never even calls those IPCs (grep: zero hits in `src/renderer`).
- **Transactions**: exactly one in codebase — `applyPageState` (`projectService.ts:392`). engineDispatch/agent mutations + their `addHistory` row are NOT atomic (crash between = applied edit with no inverse). Pipeline cleanup step writes **no history at all** (`runtime.ts:357-438`).

## 4. Crash Recovery Semantics
- WAL ON for both DBs (`database.ts:39,70`); **no `synchronous`, `busy_timeout`, or `wal_checkpoint` pragmas** (grep: zero hits). `quick_check` at open rejects corrupt DB (`database.ts:54-58`).
- A/B snapshots `state-{a,b}.json` alternate with tmp+rename (`projectService.ts:109-119`) but contain only `{revision, savedAt}` — a save marker, not document content; recovery = max revision (`loadSnapshotRevision`, 129-136). Actual content durability = SQLite WAL only.
- **No startup recovery**: `main.ts:84-99` does no scan of `jobs` (rows persist via `upsertJob`, `runtime.ts:85-93`; in-memory Map `runtime.ts:38` lost on crash) — a crashed `running`/`awaiting-user` job is never resumed nor marked abandoned.
- Cleanup artifact write `work/clean/{pageId}.png` is plain `writeFileSync` (no tmp+rename) and **overwritten every run** (`runtime.ts:425-429`). Menu accelerators Ctrl+S/Z/Y broadcast `menu:*` channels the preload `on()` never subscribes to (`main.ts:17,26-27` vs `preload.ts:54-58`) → dead; EditorWorkspace has its own keydown path (`EditorWorkspace.tsx:27-33,52`).

## 5. Fitness for Cleanup Job/Artifact/Review Persistence
| Need | Status | Evidence |
|---|---|---|
| Cleanup job record | PRESENT (jobs + job_events, cascading events) | schema.ts:153-175; runtime.ts:85-108 |
| Cleanup job resume/abandon after crash | MISSING | no recovery pass in main.ts |
| Cleaned-image artifact row (provider/cost/version) | MISSING — file + layer stub only | runtime.ts:426-435 (`{pageId}:clean`, origin='agent') |
| Artifact versioning / non-destructive re-run | MISSING — PNG overwritten | runtime.ts:428-429 |
| Mask versioning | MISSING — masks upsert overwrites polygon in place; raster buffer never persisted (only polygon approx) | schema.ts:98-106; projectService.ts:367-376; engineDispatch.ts:224-234 |
| Candidate vs accepted artifact | MISSING (pattern exists only for text: translations.status/alternatives, schema.ts:93-94) | — |
| Per-region review state | PARTIAL — regions.locked/edit_status/proc_status preserved on re-detect | schema.ts:49-51; projectService.ts:443-445 |
| Per-region QC verdict | MISSING — QC warnings go to job_events only | runtime.ts:539-546 |
| Undo/redo persistence across restart | MISSING — DB rows exist, never read back | store.ts:366-381; ipc.ts:375 |

## 6. Gaps / Risks
1. Two divergent undo systems; DB history write-only; `historyApply` no-op (`ipc.ts:375`).
2. Per-keystroke history+persist IPC storm; no coalescing; 200-cap silent truncation.
3. `revision = MAX+1` under concurrent writers (agent job + renderer) → duplicate revisions.
4. No migration runner: `openProjectDb` only `CREATE TABLE IF NOT EXISTS` (`database.ts:59,70-72`) — new columns (artifact/candidate tables) won't reach existing DBs.
5. Pipeline cleanup/QC bypass history entirely; clean PNG overwrite is destructive; mask raster discarded.
6. History rows for engineDispatch edits lack transactionality with the edit itself.
7. Redo counter reports 1 not N (`store.ts:351,359`); dead menu undo/save channels.

## 7. Verdict: **PARTIAL**
Solid WAL/jobs/events/A-B-snapshot substrate and a real renderer undo stack exist, but artifact/candidate/mask-version persistence, main-side undo application, history read-back, autosave, and crash job recovery are all missing — Stage-5's non-destructive cleanup history cannot run on this substrate without new tables + a unified history model.

---

## P05-A09 — Security & Privacy

## 1. Scope & Method (≤6 lines)
Read-only audit @ `stage-5/ai-cleaning-redrawing`/0c229bb: Electron main/preload, security services, secureStore+ipc key flow, AI gateway/providers, import/export/image services, pipeline runtime, egress & logging greps. Evidence = `path:line`. FINDINGS (verified in code) vs HYPOTHESES (inference) are marked.

## 2. Electron & IPC Hardening Findings (file:line)
- **F** Hardened window: `sandbox:true, contextIsolation:true, nodeIntegration:false` (`src/main/main.ts:54-60`); `loadFile` only (`main.ts:62`); window-open denied + `will-navigate` prevented (`main.ts:65-66`); single-instance lock (`main.ts:74`).
- **F** CSP in `src/renderer/index.html:5`: `default-src 'self'; img-src 'self' file: data:; style-src 'self' 'unsafe-inline'` → renderer network egress blocked (no `connect-src` = falls back to `self`); only `unsafe-inline` styles.
- **F** Preload surface = one `zenith` object, allowlisted channels; `on()` maps to exactly 3 event channels (`src/main/preload.ts:5-59`).
- **F** Path containment: `isPathInside` realpath-based, resolves nearest existing ancestor for not-yet-existing targets (`security/containment.ts:15-44`); `assertExportContainment` lexical+realpath 2-layer with cleanup of symlink-created dirs (`containment.ts:52-73`). Used in `exportRun` (`ipc.ts:446`) and per-page `originalPath` check (`ipc.ts:462`).
- **F** Zip defenses: pre-allocation caps filter (entry/total/count) rejecting before fflate allocates (`security/zipGuard.ts:30-45`); zip-slip name checks NUL/backslash/absolute/drive/dot-segments/hidden/reserved (`import/importService.ts:48-62`); LIMITS 100MB/image, 12000px side, 400MB/archive, 2000 entries, 2GB total (`importService.ts:16-24`). Restore validates DB in temp file + `original_path` containment before write (`projects/projectService.ts:600-693`, tmp removed `:700-704`).
- **F** IPC attack surface: ~40 channels (`ipc.ts:170-552`), **no schema validation framework (no zod in deps)**; manual checks only: settings NaN guards (`ipc.ts:180-185`), `agentControl` allowlist (`ipc.ts:434-437`), archive-extension check (`ipc.ts:538-545`), `textImport` chapter existence (`ipc.ts:315-318`). SQL is parameterized throughout. **F** `importRun` accepts arbitrary renderer-supplied `source.path` (folder read/copy into project, `ipc.ts:537-546`, `importService.ts:107-115`); `projectRestore` (`ipc.ts:206-209`) registered but not exposed in preload (dead channel). **H** `mask:apply-strokes` width/height unvalidated (`ipc.ts:284`) → `createMask(w*h)` allocation (`maskOps.ts`) = renderer-driven OOM DoS.

## 3. Egress + Key-Flow Hygiene
- **F** Exactly 2 network call sites in src/: `openaiCompat.ts:36` (`${base}/chat/completions`) and `openrouter.ts:54` (`${base}/models`). All AI inference routed through `AiGateway.call` (`gateway.ts:84-164`); renderer has no direct network (CSP). `base` derives from user-configured `baseUrl` (`providerRegistry.ts:20,113`) — **H** mildly SSRF-shaped but user's own key/config; key-drop when baseUrl/kind changes prevents key redirection (`providerRegistry.ts:81-89`).
- **F** Vault flow: dev→DevFileVault(0600), else safeStorage-encrypted, else MemoryVault + plaintext refusal `SECURE_STORAGE_UNAVAILABLE` (`ipc.ts:43-45,85-90`); `BAD_SECRET_ID` guard (`ipc.ts:35`). **F** Set-time key validation: existence/format checks only — **no key format/prefix validation, empty string accepted as a key** (`providerRegistry.ts:121-138`).
- **F** Redaction: `redact()` covers authorization/api-key/sk-/github_pat/bearer (`ai/errors.ts:63-70`); applied at backend log (`ipc.ts:168`), gateway usage log (`gateway.ts:228`), provider request log + HTTP error bodies (`openaiCompat.ts:35,56`). Console usage is only 3 sites (grep) — all routed or benign. **F** Gaps: `exportRun` failure stores raw `err.message` to DB unredacted (`ipc.ts:519`); `uncaughtException` logs full err (`main.ts:107-108`). **F** Contradiction: contract states "no keys via IPC" (`contracts/ipc.ts:2`) yet `providerSetKey` ships the raw key over IPC (`preload.ts:43`, `ipc.ts:385`) and holds it in renderer React state (`SettingsPage.tsx:190,310-318`, cleared after save `:318`).

## 4. Image Decode / Temp-File Safety
- **F** Import tier (gold standard): statSync size → sharp metadata → dimension cap → hash → copy (`importService.ts:193-219`); format allowlist png/jpg/jpeg/webp + zip/cbz (`importService.ts:13-14`).
- **F** Cloud-vision path decodes WITHOUT those checks: `normalizeImageForVision` runs sharp on `img.path`/data and resizes to 1536 only AFTER decode, no file-size or explicit pixel-limit check (`openaiCompat.ts:212-224`). **H** sharp's default `limitInputPixels` gives partial bomb protection; no explicit `limitInputPixels/failOn` anywhere in src (grep: 0 hits).
- **F** `imageService.ts:10-43` (decodeMeta/toPng/compose/assertNonBlank) and `exportService.ts:123-135,228-237` decode arbitrary buffers with zero limits — **H** a malicious/compromised provider response (inpaint `result.image`) is decoded unvalidated → decompression-bomb/OOM from the *response* side.
- **F** Temp files today: import `work/import-tmp` removed in `finally` (`importService.ts:167-174`); restore-validation tmp removed (`projectService.ts:700-704`); inpaint writes persistent `work/clean/{pageId}.png` (`pipeline/runtime.ts:426-429`) + `work/export` (`runtime.ts:596`) — **F** no retention/cleanup policy for these artifacts (masks stay only as polygon JSON in DB, `projectService.ts:367-376`; `maskToPng` defined but unused in src).

## 5. Top Gaps for Cloud Image Upload (ranked)
1. **No consent & no provider-identity display for uploads** — zero consent/privacy/retention strings anywhere in src (grep: 0 hits). Uploads already happen silently in pipeline `detection`/`cleanup` (`runtime.ts:207,412-421`); provider identity visible only in Settings (`SettingsPage.tsx:87`, `providerRegistry.ts:36-41`), never at upload time. Stage 5 must add a pre-upload consent gate naming provider, endpoint, retention.
2. **`originalPath` uncontained on AI-egress paths** — exportRun guards (`ipc.ts:462`) but pipeline detection/OCR/cleanup/vision-QC and agent read `page.originalPath` raw and upload it (`runtime.ts:207,253,411,554,583`; `agent/zenithAgent.ts:152`). **H** PoC chain: restored/poisoned DB or importRun-copied external file → arbitrary local file uploaded to cloud. Apply `isPathInside` at every egress read.
3. **No IPC input validation layer** — no zod; `importRun.source.path` = arbitrary FS read (`ipc.ts:537`); unbounded mask `width/height` (`ipc.ts:284`); trust-by-default on ~40 channels. Compromised renderer ⇒ file harvest + spend.
4. **Decode-safety asymmetry** — provider-returned images & cloud-vision inputs bypass the import-tier size/dimension caps (`openaiCompat.ts:212-224`, `exportService.ts:123-135`, `imageService.ts:10-43`); no explicit sharp limits. Unify limits before decode + validate response dims.
5. **Budget enforcement defaults OFF + no upload quota** — `budgetUsd:null, maxRequestsPerRun:null` defaults (`settingsService.ts:8-9`); only hard cap is inpaint $0.50/page (`inpaintPolicy.ts:20`); image-count accounting is 1/request (`gateway.ts:197`). Real image APIs need default-on caps + per-upload image quota.

## 6. Verdict: **PARTIAL**
Strong local hardening (sandbox/CSP/containment/zip/redaction/gateway-only egress) but cloud-upload prerequisites — consent UX, egress-path containment, input validation, decode limits, default-on budgets — are absent and MUST be closed before Stage 5 uploads real user images.

---

## P05-A10 — Independent Adversarial QA

## 1. Scope & Method (≤6 lines)
Read-only adversarial audit of branch `stage-5/ai-cleaning-redrawing` @ `0c229bb` (= stage-4 head, zero delta). Attacks: (1) repo-wide grep for stage-4 acceptance evidence; (2) code-level spot-check of 3 defects incl. S4-001; (3) `git diff --stat 5f3f0e5..0c229bb` analysis-only proof; (4) static test census via Grep (suite NOT run, per rules); (5) progress-ledger contradiction hunt; (6) DEVELOPMENT.md branch-rule review; (7) inpaint-provider verification. Typecheck (`tsc --noEmit`) and lint (`eslint .`) were re-run locally — both emit nothing and touch no files; this was the strongest offline verification of C2 available.

## 2. Attack Results per Claim

**C1 (Stage 04 incomplete → block Stage-05 implementation): SURVIVED.**
- No acceptance evidence exists anywhere: `acceptance-matrix.md:5-6` states "final verdicts are issued only in Phase 22"; 24/26 DoD rows PENDING; grep for `STAGE 04.*(COMPLETE|ACCEPTED)` → only the P04-progress line, no final report file, no `stage-4/accepted`-style tag (tags = `layer-1/baseline`, `pre-layer-3/baseline-input`, `stage-4/baseline-input` only); `main` = `5f3f0e5` (stage-4 branch `0c229bb` unmerged, no stage-4 PR; PRs #1–#3 are pre-layer-3). `STAGE_04_PROGRESS.md:13-30`: phases 05–22 = NOT STARTED. Defect counts arithmetically verified: 27 = 1 CRITICAL + 8 HIGH + 11 MED + 5 LOW + 2 INFO (`current-defects.md:42-43`), all status OPEN. The "must BLOCK" conclusion is a policy judgment, but it matches the repo's own Phase-22-verdict rule — I found no basis to overturn it.

**C2 (Baseline green at 0c229bb): SURVIVED, one sub-claim WEAKENED.**
- Typecheck: **re-ran it — exit 0** (both tsconfigs). Lint: **re-ran it — `✖ 161 problems (0 errors, 161 warnings)`, exit 0**, exact match to claim.
- Tests: 29 test files = **EXACT** (glob `tests/**/*.test.*`). Static `it(`/`test(` = 228 line-anchored / 231 loose; `agent.test.ts:29` `it.each(cases)` with **14 cases** → 231−1+14 = 244 ≈ 242 (Δ2, within noise from loop-generated/skipped cases). Consistent, not refutable offline. Per-file skews: `typography-corpus.test.ts` has 1–2 static `it` (≥200 assertions in loops — assertions≠tests), `p20-regressions` 21, `l2-context-engine` 18.
- CI at 0c229bb: **WEAKENED — undocumented for that exact SHA.** Ledger records green only at baseline (`requirements-freeze.md:44`: Linux #37 / Windows #17) and at `804f67d` (`STAGE_04_PROGRESS.md:49`: Linux #41474252268 / Windows #41474252115); it promised "CI run evidence … recorded below as runs complete" but records **nothing** for `ed02d36`/`0c229bb`. `0c229bb` *is* pushed (remote head of `origin/stage-4/arabic-rtl-typesetting` = `0c229bb`) and triggers cover it; code-identical to 804f67d (docs-only delta), so green is plausible — but unproven without network.

**C3 (stage-5 branch off unaccepted base = analysis-docs only): SURVIVED as judgment, with concrete caveats.**
- No repo rule forbids it: `docs/DEVELOPMENT.md` branch strategy only protects `main` (PR+CI, no force-push); `pre-layer-3/**` and `stage-4/**` naming precedents already exist and merged via PRs. Precedent cuts both ways: stage-4 itself started while Layer-3 was "VERIFIED INCOMPLETE… unmerged" (`requirements-freeze.md:45`) — but only did analysis, exactly what C3 permits.
- Risks I confirm: (a) a stage-5 PR would carry **2,407 lines / 17 files of stage-4 docs + 1 CI-trigger line** unless stage-4 merges first; (b) rebase burden is real but low (docs-only); (c) **Windows CI push trigger does NOT include `stage-5/**`** (`.github/workflows/windows-build.yml` push branches = `[main, 'layer-**', 'pre-layer-3/**', 'stage-4/**']` — verified by `od` byte-dump + js-yaml parse) → the P02-A04 gap recurs for stage-5 pushes; Linux CI covers `**` so only Windows goes silent; (d) "no engine code" is enforced by nothing on disk — process discipline only.

## 3. Defect Spot-Checks

| Defect | Cited location | Verdict |
|---|---|---|
| S4-001 CRITICAL dual-engine | `EditorWorkspace.tsx:147-171` (actual: `src/renderer/app/`) vs `exportService.ts:95-120` (actual: `src/main/services/export/`) | **MATCH** — preview = Chromium-styled DOM `<div>` (CSS `direction/fontFamily/fontSize/textAlign`, :155-161); export = `TextLayoutEngine`(HB) → `layoutToSvg` → `sharp().png()` (:102-119). Two genuinely different engines. |
| NEW-03-01 HIGH NaN-geometry | `layout.ts:107,130-133,161` | **MATCH** — :107 `cw <= box.w` (NaN→false; first word passes via `\|\| !current`); :130-133 `fits()` all comparisons NaN→false → autofit binary search collapses `size` to `lo` (min); :161 `overflow: heightPx > box.h \|\| l.width > box.w` NaN→false; NaN glyph-x proven via :78-80 `x=(box.w-lineWidth)/2` → :88. All four described behaviors present. |
| S4-003 HIGH fontFamily ignored | `exportService.ts:101` + `runtime.ts:442`, `ipc.ts:158`, `PropertiesPanel.tsx:5` | **MATCH** — :101 hardcodes `NotoNaskhArabic-VF.ttf`; pipeline `runtime.ts:~441` and `ipc.ts:~158` hardcode the same; `PropertiesPanel.tsx:5` lists 5 families while `resources/fonts/` ships only 2 Noto files → 3/5 unshipped; **zero** `fontFamily` references in all of `src/main/services/typesetting/` → ignored end-to-end. |

## 4. Contradictions Found
1. **CI evidence gap:** claim asserts CI green "at 0c229bb"; repo documents green only at `5f3f0e5` and `804f67d`; ledger's own promise to record later stage-4 runs was never fulfilled.
2. **Path shorthand in registry:** cited filenames resolve to slightly different real paths (`src/renderer/app/`, `src/renderer/editor/`, `src/main/services/export/`) — every line number checked was accurate; cosmetic, but weakens machine-followability of the registry.
3. **Ledger honesty caveat:** session-1 log admits a Phase-03 row was "aspirational 'in flight'" before real execution (`STAGE_04_PROGRESS.md:47-48`) — status cells without archived evidence should not be trusted blindly.
4. **Windows-CI trigger gap for stage-5/**: as above — concrete, verifiable, and unaddressed by the Main Agent's C3 framing.
5. **Meta/evidence hazard (FINDING):** plain-text views of `windows-build.yml` render `branches: ain…` because a display artifact eats the `[m` of `[main`; byte-level `od` + js-yaml prove the file is valid (`[main, 'layer-**', 'pre-layer-3/**', 'stage-4/**']`). I reproduced the artifact with `printf '[main]'` → displayed `ain]`. Other reviewers must not false-alarm on "invalid YAML" here.
6. No substantive contradictions in `STAGE_04_PROGRESS.md`: every cited deliverable file exists on disk; phase statuses match artifacts; 27-defect arithmetic checks out. **Sibling consensus (attack 7) CONFIRMED independently:** providers = {mock, mockTypes, openaiCompat, openrouter}; only network endpoints are `/chat/completions` (`openaiCompat.ts:36`) and `/models` (`openrouter.ts:54`); zero `inpaint`/`images/edits`/multipart implementations outside `mock.ts:59-62`, which returns `req.image.data` **unchanged** with the warning "نتيجة وهمية — لم يتم تنظيف فعلي" (identity passthrough); only `mock` is registered with `inpainting` capability (`providerRegistry.ts:58`), and pipeline `cleanup` requires it (`definitions.ts:18`).

## 5. Independent Gate Recommendation
I attacked every claim and could not break the core narrative: stage 4 is verifiably incomplete (4/22 phases, all analysis; no final verdict vehicle; 27 open defects incl. 1 CRITICAL; unmerged), the baseline's local gates are genuinely green (I re-ran typecheck exit 0 and lint 0/161 — exact match), and the test census is arithmetically plausible (29 files exact; static+`it.each` ≈ 242±2). I therefore **concur with granting Stage-05 entry for analysis/documentation work ONLY**, under four explicit conditions the Main Agent's narrative did not fully cover: (1) no `src/` or `package.json` changes on stage-5 until stage-4 reaches Phase-22 acceptance or is formally closed — the current constraint is process-only, nothing enforces it; (2) `windows-build.yml` must add `stage-5/**` to the push trigger (a CI-config, not engine, change) or stage-5 pushes will silently lose Windows coverage — the exact P02-A04 failure mode recurring; (3) CI run IDs for the actual stage-5 head must be recorded in the new ledger, closing the evidence gap I found at `0c229bb`; (4) a PR strategy must be decided upfront (merge stage-4 docs first, or consciously carry 2,407 lines of stage-4 analysis into the stage-5 PR) to avoid reviewer confusion and attribution blur. Stage-5 *implementation* (real inpaint/cleanup engine code — currently nonexistent, mock passthrough only) must remain blocked behind stage-4 completion; the gate narrative survives adversarial review with the weakenings noted, not refuted.
