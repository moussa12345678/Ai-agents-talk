# STAGE 05 — PHASE 03 AGENT REPORTS (VERBATIM ARCHIVE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Branch: `stage-5/ai-cleaning-redrawing` @ `117589c` — **the accepted Stage-04 baseline integrated** (forward-only merge of main@`1d89667` into stage-5@`ee4afb1`; `git diff 1d89667..117589c -- src/ tests/ package.json package-lock.json` is EMPTY — stage-5 authored zero code; total delta = 10 files +1239/−1: nine stage-5 docs + the windows-build.yml `stage-5/**` trigger).
Date: 2026-11-09 · 10 real independent read-only subagents (P05-C01..C10), launched in two parallel batches (C01–C05, C06–C10), each with a self-contained brief. C10 (adversarial) was barred from reading its siblings' reports — independence by construction. Reports below are archived verbatim as returned (harness metadata and token counters stripped). All agents operated read-only; working tree verified clean before and after.

Main-Agent gate replay on the merged tree BEFORE agent launch (2026-11-09): typecheck exit 0 · lint 0 errors / 213 warnings · build exit 0 · **102 test files / 1396 tests (1395 passed + 1 inherited skip)** — bit-identical to the Stage-04 acceptance landing · ALL-GATES-OK 6/6 (frozen · deps-ok · channels-ok · agent-ok · v8-shift V8-ZERO-SHIFT-OK · determinism — cross-process digests and directed-suite fingerprints byte-identical).

Remote facts supplied to agents as verified input (GitHub API + ls-remote, 2026-11-09): private repo; `main` = `1d89667` (PR#4 **merged: true**, merge_commit `1d89667`, head stage-4@`ca82010`); runners on main head: CI 42511952905 + Windows 42511953041 both success; runners on the merge head `117589c`: CI 42516711259 (#76) + Windows 42516711235 (#55) both success; retroactively recorded for `ee4afb1`: CI 41539055142 (#43) + Windows 41539055284 (#22) both success (closes the Phase-02 ledger gap — A10 condition 3).

Main-Agent central verification (no trust in reports — every load-bearing claim re-read): mock.ts:59-63 · gateway.ts:90-110 · contracts/ai.ts:103-107 · settingsService.ts:8-9 · runtime.ts:430-479 · maskOps.ts:10-20/295-308 · database.ts:70-102 (S5-007 refutation seen with own eyes) · schema.sql (20 tables, masks polygon-only, zero candidate tables) · ipc.ts:363-368 · engineDispatch.ts:213-257 · renderer grep (zero callers for mask:apply-strokes / pipeline:run / region:edit / jobs:list) · zenithAgent.ts:306/322 (runCleanup) · merge delta `git diff --stat 1d89667 117589c` (10 files) + EMPTY on src/tests/package. All matched.

---

# P05-C01 — Cleanup Pipeline Execution Forensics

## 1. Scope & Method (≤6 lines)
Static audit of `src/main/services/pipeline/{runtime,orchestrator,definitions}.ts` + everything they call for cleanup (gateway, providers, projectService, engineDispatch, ipc), on post-merge tree `117589c` (stage-5/ai-cleaning-redrawing). Phase-01 claims re-derived from current lines; git `log/show/diff ee4afb1..117589c` used to isolate Stage-04 merge impact. Repo untouched (read-only). No builds/tests run.

## 2. Findings (file:line)

### 2.1 End-to-end cleanup call chain (ordered hops)
1. **Entry A (IPC):** `ipc.ts:499-501` — `IPC.pipelineRun` handler → `pipelineRuntime.setShaper(...)` → `runtime.run(req)`. Runtime wired at `ipc.ts:158-171`.
2. **Entry B (agent — the only live renderer bridge):** `renderer/app/AgentDashboard.tsx:17` → `zenith.agentCommand` → `zenithAgent.ts:301-307` (`retry-page`, runCleanup:false) / `zenithAgent.ts:317-323` (`run-pipeline`, `runCleanup: pipeline === 'editing'`). No renderer caller of `pipeline:run` exists (grep src/renderer: 0 matches).
3. `runtime.ts:86-167` `run()`: mode guard :93-95 · page selection :98-113 · `createJobRecord` :116-122 (status `queued`, `orchestrator.ts:250`) · persist/onEvent :123-146 · Orchestrator wired :148-154 · `pipelineFor` :160-164.
4. `definitions.ts:15-35`: cleanup is step 3/6 (editing) or 6/9 (translation), `optional:true, capability:'inpainting'` (:18/:31); page-scoped (:42-51).
5. `orchestrator.ts:99-225`: optional skip if `!options.runCleanup` (:127-131, gate :227-231) → per-page loop :142-163 → `runStep` :150-158 → `runtime.executeStep`.
6. `runtime.ts:401-483` `case 'cleanup'`: guards :404 (page.mode) :407 (project.mode) · untranslated gate :411-424 (warn `cleanup-skipped-incomplete`) · per-region loop :433-468: `decideInpaint` :434-439 (budget `inpaintPolicy.ts:19-25`, cap warn + break :440-453) → **`gateway.call('inpainting', {image data, maskPolygon})` :456-465** → `ctx.setProvider` :466 → `cleanBuffer` chained :467 (input = prior output or `readFileSync(page.originalPath)` :455).
7. `gateway.ts:69-78` capabilityMethod `inpainting→inpaint` · :97-99 resolve or `AI_CAPABILITY_MISSING` · :102-104 mock flagged non-production · :105-108 method-missing check.
8. `providerRegistry.ts:52-62` mock always seeded with `inpainting`, `production=0, enabled=0`; resolve :199-212 (production-first). Only provider implementing `inpaint`: **`mock.ts:59-63`**.
9. **Artifact write:** `runtime.ts:469-480` (detail §2.3). Export later re-reads it: `runtime.ts:801,806`.

### 2.2 Phase-01 claim "mock identity passthrough, no real provider, no traditional applier" — **CONFIRMED (current tree)**
- `mock.ts:59-63`: `inpaint()` returns `req.image.data` unchanged + warning `'نتيجة وهمية — لم يتم تنظيف فعلي'`. **Identity is decided exactly here.**
- Byte-identity: `runtime.ts:455` first input = full original PNG bytes → mock returns same → `Buffer.from(result.image)` :467 → `writeFileSync` :473 ⇒ `work/clean/<pageId>.png` is a **byte-identical copy of the original** (mock path).
- No real provider: `openaiCompat.ts` implements only `translate`(:94)/`analyze`(:140)/`detect`(:159) — no `inpaint`; `openrouter.ts` none. A user-registered non-mock provider declaring `inpainting` fails loudly at `gateway.ts:105-108` (`"<id> lacks inpaint"`); registry validates nothing (`providerRegistry.ts:79-118`).
- No traditional fill/clone/blur applier: cleanup's only maskOps import is `deriveDetectionPolygon` (`runtime.ts:25`); the 20+ maskOps primitives (`maskOps.ts:17-528`, incl. `maskToPng:295`, `analyzeFlatFill:329`, `morphBox:204`) have zero cleanup call sites.

### 2.3 Artifact catalog per cleanup run (S5-005 re-verified)
| Artifact | Where | Semantics |
|---|---|---|
| `<projectDir>/work/clean/<pageId>.png` | `runtime.ts:470-473` (path via `importService.ts:185,209-215`) | **Overwritten every run** (`writeFileSync`, fixed name, no version/hash/candidate). Old cite `runtime.ts:428-429` → now **470-473** (+44 shift). |
| layers row `<pageId>:clean` (kind `'clean'`) | `runtime.ts:474-479` | Upsert `ON CONFLICT DO UPDATE visible=1,opacity=1` — one row, no versioning. |
| `job_events` warn rows | `runtime.ts:415-419` (skip), `:443-448` (budget cap); insert `projectService.ts:623-629` | Append-only events. |
| jobs row + usage record | `runtime.ts:123-131` (`upsertJob`); `gateway.ts:132,186-213` | Cost only if pricing set (mock pricing NULL ⇒ $0). |
- **Mask raster discarded — CONFIRMED, new lines:** `engineDispatch.ts:213-257` `applyMaskStrokes`: raster built :226-227, `paintedPx` counted :229, only `strokesToPolygonApprox` :230 persisted via `upsertMask` :240 — masks table has **no raster column** (`projectService.ts:374-383`). Old cite `engineDispatch.ts:224-234` → now **213-257**.
- **No candidate store** (grep CANDIDATE etc.: 0 in src), no per-region artifacts, no sidecar metadata.

### 2.4 Job lifecycle (FR-T5-005)
- Type `JobStatus` `types.ts:222-230`: `queued|running|paused|awaiting-user|completed|failed|cancelled|stopped`.
- **Actually fire:** queued `orchestrator.ts:250`; running :109/:112/:86/:176; paused :80; completed :205; failed :195; cancelled :185/:214.
- **Dead:** `awaiting-user` :170 (needs `AwaitingUserError` `runtime.ts:40-42`, never thrown since P20/PL3-025 fix — editing step now just returns, `runtime.ts:233-240`); `stopped` — zero assignments in src.
- **Absent vs FR-T5-005:** PENDING(≈`queued`)/READY/CANDIDATE/REVIEW_REQUIRED/ACCEPTED/REJECTED — the last five have **zero occurrences** anywhere in `src/`. StepState :247 mirrors this. Bonus: `JobEvent` kind `'page-done'` (`types.ts:281`) is never emitted.

### 2.5 History/undo (S5-009 re-verified)
`runtime.ts` contains **zero** history/undo references (grep: 0 matches); cleanup case `runtime.ts:401-483` writes no history record. Old cite `runtime.ts:357-438` → now **401-483**. Contrast: manual editor ops do write history (`engineDispatch.ts:241-252` mask-strokes, region edits :166-190), and `ipc.ts:464-470` `historyApply` is a documented intentional no-op (P18-R2 D4). **Pipeline cleanup is neither undoable nor recorded.**

### 2.6 Stage-04 merge impact on these files
- `git log`: runtime.ts last touched by `ee12e6a` (stage-4/P20); orchestrator.ts & definitions.ts last touched by `1b7e64e` (layer-1) — **unchanged by stage-4/merge**.
- `git diff ee4afb1..117589c --stat -- src/main/services/pipeline/` ⇒ **only runtime.ts (+278/−33)**; `src/main/services/ai/` (gateway/mock/providers/inpaintPolicy) ⇒ **0 changes**.
- Diff inspection: all runtime.ts changes are imports/deps (shaper nullable, fontRegistry, settings), detection, typesetting, export. **The cleanup case body is byte-identical pre/post merge** (verified via `git show ee4afb1:...`).
- **One indirect cleanup-input change did arrive:** detection now writes `polygon: deriveDetectionPolygon(bbox)` (`runtime.ts:268`, maskOps.ts:522-528: 24-vertex, 0.98-shrink rect) where pre-merge wrote `polygon: null` ⇒ cleanup's `maskPolygon` (`runtime.ts:461-462`) changed from 4-vertex bbox rect to 24-vertex synthetic rect for newly detected regions. Still not a true bubble polygon.
- engineDispatch.ts merge changes (+19) are effects/batch-format only; `applyMaskStrokes` untouched.

## 3. Contradictions & Anomalies
1. **Cleanup body is effectively unreachable from shipped UI:** the only renderer bridge is `agentCommand` (`AgentDashboard.tsx:17`); agent `run-pipeline` sets `runCleanup: pipeline === 'editing'` (`zenithAgent.ts:322`) — for translation-mode projects (the only mode passing guards `runtime.ts:404/:407`) the *translation* pipeline runs with `runCleanup:false` ⇒ always skipped; editing-mode projects pass `runCleanup:true` but hit the early returns. Direct `pipeline:run` IPC has no renderer caller. HYPOTHESIS: only the narrow combo "editing pipeline on a translation-mode project with all regions translated" executes cleanup via the agent; otherwise tests/devtools only.
2. Mask subsystem fully disconnected from cleanup: masks table (`upsertMask` path) is read only by `ipc.ts:280` (persistPage); cleanup derives its mask from `r.polygon`/bbox, never from stored masks ⇒ FR-T5-001 "consume masks" unmet.
3. `InpaintRequest` (`ai.ts:103-107`) still lacks `prompt` and `maskPng` — and `crop` is never set (`runtime.ts:458-463`), so a real provider would receive full-page PNG × N regions while `decideInpaint` budgets per-region tiles.
4. No dimension/format validation on `result.image` (`runtime.ts:467`) — S5-008 risk now sits inside cleanup too.
5. Cleanup never advances region `proc_status` and no region-level status exists; "clean" success is only a job step + one PNG.

## 4. Verdict for Phase 05+
- **Phase-01 gate-row-6 claim CONFIRMED on the post-merge tree:** actual cleaning = mock identity passthrough (`mock.ts:59-63`), no real inpaint provider (openaiCompat/openrouter lack `inpaint`), no traditional applier in the cleanup path. Mock success ≠ provider success — with defaults (mock disabled, `providerRegistry.ts:58` `enabled=0`) cleanup outright fails `AI_CAPABILITY_MISSING` (`gateway.ts:97-99`).
- **S5-005 CONFIRMED** (clean PNG overwritten every run `runtime.ts:470-473`; no candidate store; mask raster discarded `engineDispatch.ts:213-257` + `projectService.ts:374-383`). **S5-009 CONFIRMED for cleanup** (zero history writes in runtime.ts).
- Stage-04 merge changed cleanup *line numbers only* (+44), not behavior — except the indirect polygon-masking input change (§2.6); orchestrator/definitions/AI stack untouched since layer-1.
- Phase 05 must build: real cloud inpaint adapter (incl. `InpaintRequest` prompt/maskPng + polarity conversion S5-004), candidate/accepted artifact store + statuses (CANDIDATE/REVIEW_REQUIRED/ACCEPTED/REJECTED all absent), mask raster persistence and its consumption by cleanup, history/undo integration, a renderer cleanup trigger (none exists), and dimension guards on provider responses.


---

# P05-C02 — Mask Operations Census

## 1. Scope & Method (≤6 lines)
Audited `src/main/services/editor/maskOps.ts` @ stage-5/ai-cleaning-redrawing 117589c (post-merge of main@1d89667). Static only: Read/Grep/Glob + `git show/diff/log` (0c229bb, ee4afb1, 117589c). Cross-checked every export against src/ (production) and tests/ (4 test files reference maskOps). Phase-01 seeds re-derived from current lines; repo untouched.

## 2. Findings (file:line)
**Export inventory — 21 functions + 2 consts + 2 interfaces (`MaskBuffer` maskOps.ts:10, `FlatFillAnalysis` :318):**

| # | Op | Line | Category | Production caller | Test caller |
|---|---|---|---|---|---|
| 1 | createMask(w,h) | 17 | creation | engineDispatch.ts:226 | l2-mask-ops, l2-golden-corpus, p20-regressions |
| 2 | cloneMask(m) | 21 | creation | internal only (:258) | **none** |
| 3 | stampCircle(m,cx,cy,r,on) | 27 | editing | internal only (:47,57) | **none** |
| 4 | stampStroke(m,pts,r,on) | 44 | editing | internal (:264,286) | l2-mask-ops:28, l2-golden-corpus |
| 5 | stampRect(m,box,on) | 62 | editing | internal (:269) | l2-mask-ops |
| 6 | stampEllipse(m,box,on) | 72 | editing | internal (:272) | l2-mask-ops |
| 7 | stampPolygon(m,poly,on) | 91 | editing | internal (:276) | l2-mask-ops |
| 8 | magicWand(img,seed,tol,into) | 118 | editing | internal (:279) | l2-mask-ops, l2-golden-corpus |
| 9 | combineMask(t,src,op) | 186 | boolean (merge/subtract/replace) | internal (:287,290) | l2-mask-ops |
| 10 | invertMask(m) | 198 | boolean | **orphan** | l2-mask-ops |
| 11 | morphBox(m,r,dilate) | 204 | morphology (dilate/erode; **no feather**) | **orphan** | l2-mask-ops, p20-regressions:9 |
| 12 | countMaskPixels(m) | 244 | misc/stats | internal (:351, via orphan) | l2-mask-ops |
| 13 | applyStrokes(base,strokes,combine,img?) | 252 | editing (batch) | engineDispatch.ts:227 | l2-mask-ops:100 |
| 14 | maskToPng(m) | 295 | serialization | **orphan** | l2-mask-ops:172 |
| 15 | pngToRgba(png) | 309 | serialization | **orphan** | **none — zero external refs** |
| 16 | analyzeFlatFill(img,mask,maxStd) | 329 | misc (flat-fill detect) | **orphan** | l2-mask-ops, l2-golden-corpus, p20-regressions |
| 17 | planInpaintTiles(mask,box,maxSide,overlap) | 390 | misc (tiling) | **orphan** (comment-only inpaintPolicy.ts:42) | l2-mask-ops, l2-golden-corpus |
| 18 | coverageRatio(region,poly) | 431 | misc (geometry) | internal (:458, via orphan) | l2-mask-ops:184-185 |
| 19 | associateRegionsToBubbles(r,b,minCov) | 444 | misc (geometry) | **orphan** | l2-mask-ops:193, l2-golden-corpus:171 |
| 20 | extractBubbleRegion(img,seed,tol) | 467 | misc (bubble geometry) | **orphan** | l2-mask-ops:212+, l2-golden-corpus:89+ |
| 21 | deriveDetectionPolygon(bbox) | 528 | misc (detection polygon) | runtime.ts:268, zenithAgent.ts:198 | p23-pipeline-regressions:238,269 |
| +2 | DETECTION_POLYGON_VERTICES=24 / _SHRINK=0.98 | 522/523 | consts | internal (:531-532,534-535) | comments only |

**Census verdict (current tree):** production-consumed minority = **3/21 functions** (`createMask`, `applyStrokes` — both via `applyMaskStrokes` engineDispatch.ts:213, called from ipc.ts:364 + zenithAgent.ts:362; plus `deriveDetectionPolygon`). **18/21 orphaned in production** (direct sense; 20/23 symbols incl. consts). Transitively (via applyStrokes/deriveDetectionPolygon internals) 11 functions stay live; **10 are dead even transitively** (rows 10,11,12,14,15,16,17,18,19,20). Three exports have zero external references at all: `pngToRgba`, `cloneMask`, `stampCircle`.

**Polarity (seed S5-004 — CONFIRMED, lines unchanged):** MaskBuffer contract `maskOps.ts:13` ("0 = outside mask, 255 = inside"); `maskToPng` :295-307 writes white RGB (:300-302) with **alpha = mask value** (:303 `rgba[i*4+3] = m.data[i]`). Zenith PNG: alpha=255 ⟺ in-mask ⟺ **repaint**; OpenAI images/edits: alpha=0 (transparent) = **edit**. Exact inversion — an untranslated mask wipes the complement region silently (FR-T5-004's #1 risk; PL3-159 still OPEN in docs/pre-layer-3/DEFECT_REGISTRY.md:174). No polarity assertion exists in tests (l2-mask-ops.test.ts:169-178 checks only PNG validity + dims).

**apply-strokes path (seed S5-011 — CONFIRMED, shifted ipc.ts:284-289 → :363-368):** handler `mask:apply-strokes` (ipc.ts:363-368) passes renderer `req.width/req.height/strokes` straight to `engines.applyMaskStrokes` → `createMask` :17-19 → `new Uint8Array(width*height)`. Validation today = **NONE**: TS annotations are compile-time only; shared contract types strokes as `unknown[]` (contracts/ipc.ts:358); no zod anywhere (rg 'zod' package.json → 0 hits); no clamping/NaN/finite checks. Preload exposes it (preload.ts:58); **zero renderer callers** (grep src/renderer → 0; masks state in store.ts:41,192,308 is read-only ghost). Agent path zenithAgent.ts:362-366 uses DB page dims (page?.width ?? 1000) — the only currently live caller.

**Persistence (seed S5-005 — CONFIRMED):** the mask raster is built (engineDispatch.ts:226-227), used **only** to count `paintedPx` (:229), then discarded; what is persisted is `strokesToPolygonApprox` (:230, def :260-276) → `upsertMask` (projectService.ts:374-383) → `masks` table (db/schema.ts:98-106: `polygon TEXT` JSON, kind, source — **no raster/blob column**). `maskToPng` has zero production callers → **no mask PNG is ever written to disk or DB**. Renderer `persistPage` (store.ts:97-98) omits `masks` entirely.

**Stage-4 merge impact:** `git diff ee4afb1..117589c --stat -- src/main/services/editor/` → maskOps.ts **+123/−1**, regionOps.ts **deleted (−248)**, engineDispatch.ts ±19, textOps.ts ±24. The merge migrated 3 regionOps ops into maskOps (P12-C07 comment :419-420) and added `deriveDetectionPolygon`+consts (P13) — growing the file 417→539 lines. Last commits touching maskOps.ts: **1378e2a (stage-4/P13, 2026-11-05), 56ff5e8 (stage-4/P12, 2026-11-04), 81edd56 (pre-layer-3/P20, 2026-11-01)**. Net orphan-calculus change: production-consumed ops went 2→3 (deriveDetectionPolygon newly live in runtime.ts:268 + zenithAgent.ts:198).

## 3. Contradictions & Anomalies
1. **Phase-01 "12/15 ops orphaned" (freeze §2 row 6) is not reconcilable.** At the Phase-01 baseline 0c229bb I count via `git show` exactly **17 exported functions**, with only engineDispatch.ts:24 importing maskOps (createMask+applyStrokes) → honest figure was **15/17** direct-orphaned (or 14/15 excluding constructors). No counting rule yields 12/15. The underlying P05-A04 report (phase-01-reports.md:139) itself says "only createMask+applyStrokes have production callers" — consistent with 15/17, not 12/15.
2. **InpaintTilePlan is dead but its ordering is relied on by comment only** — inpaintPolicy.ts:42 claims "ordering from planInpaintTiles" yet never calls it (HYPOTHESIS: ordering convention must be re-stated when Phase 10 wires tiling).
3. **No feather anywhere**: morphBox emits binary 0/255 (:220,:233); maskToPng alpha likewise binary. FR-T5-007's feather/expand/shrink triad is only ⅓ present (expand=dilate, shrink=erode via the `dilate` flag), and even that is test-only.
4. maskToPng test (l2-mask-ops.test.ts:169-178) does not pin alpha semantics — the S5-004 inversion is completely unguarded by tests.

## 4. Verdict for Phase 05+
maskOps is a **well-tested primitive library, not a wired engine**: 21 exported functions, only 3 production-consumed, 10 dead even transitively, and the serialization pair that Stage 5's cloud-inpainting adapter depends on (`maskToPng`/`pngToRgba`/`planInpaintTiles`) is entirely test-only. The three HIGH seeds all re-verify on the post-merge tree: S5-004 polarity inversion (maskOps.ts:295-307, esp. :303), S5-005 raster-discard (engineDispatch.ts:226-240; schema.ts:98-106), S5-011 unvalidated width/height (ipc.ts:363-368; contracts/ipc.ts:358). Phase 05+ must: (a) add a polarity normalization layer before ANY provider upload; (b) add IPC validation (schema/zod or manual clamps) on `mask:apply-strokes` before the renderer UI lands; (c) add a mask-raster persistence format (MaskAsset/version per FR-T5-005) — today only polygon JSON survives; (d) implement feather; (e) treat the 10 transitively-dead ops as adoption targets, not new code.


---

# P05-C03 — Inpaint Policy & Cost Model

## 1. Scope & Method (≤6 lines)
Static read-only audit of `src/main/services/ai/inpaintPolicy.ts` (61 lines) plus every caller, its tests, and Stage-04 merge impact, on `stage-5/ai-cleaning-redrawing` @ `117589c` (post-merge tree). Files read fully or in relevant part: `inpaintPolicy.ts`; cleanup step of `pipeline/runtime.ts` (:401-483); `editor/engineDispatch.ts` (:295-312); `editor/maskOps.ts` (:384-417); `ai/gateway.ts` (:50-129, 160-233); `settings/settingsService.ts` (:1-30); `ai/providers/mock.ts` (:40-74); `ai/providerRegistry.ts`; `shared/editor/ballon.ts` (:115-126); tests `l2-inpaint-policy`, `p23-wiring-regressions`, `p23-pipeline-regressions`. Cross-checked against freeze doc §2 row 6 / §5 and phase-01-reports (P05-A04/A05). No builds/tests/network; git log/diff only.

## 2. Findings (file:line)

### 2.1 Decision logic (inputs → outputs)
Single pure function `decideInpaint(tiles: InpaintTilePlan[], spentUsd: number, cfg: InpaintBudgetConfig): InpaintDecision` (`inpaintPolicy.ts:35`; decision shape `:27-32` = `{ allowed, tiles, estimatedCostUsd, reason }`).
Inputs actually read by the body: `t.maskPixels` (`:36`), `cfg.minMaskPixelsPerTile` (`:36`), `cfg.perTileUsd` (`:37,46,47`), `cfg.perPageUsd` (`:41,46,51`). It **never reads** `cfg.maxTileSide` / `cfg.tileOverlapPx` (dead config fields, `:12-14,22-23`) and **never inspects `tile.box`** — there is no dimension logic in the policy at all.

Decision table (evaluated in order):
| # | Condition | Output | Evidence |
|---|---|---|---|
| 1 | No tile has `maskPixels ≥ minMaskPixelsPerTile` (default 64) | `allowed:false`, `tiles:[]`, cost $0, reason "لا بكسلات قناع كافية في أي قسمة" | `inpaintPolicy.ts:36-40` |
| 2 | `perPageUsd !== null && spentUsd + cost > perPageUsd`, greedy subset fits | `allowed:true`, **partial freeze** — takes tiles in caller order (richest-first assumed), cost = subset × perTileUsd, reason "تجميد جزئي…" | `:41-49,53-58` |
| 3 | Same over-cap, zero tiles fit | `allowed:false`, reason "سقف الصفحة $X مستهلك" | `:50-52` |
| 4 | Within budget, or `perPageUsd === null` | `allowed:true`, all useful tiles, cost = `Number((n × perTileUsd).toFixed(4))`, reason "ضمن الميزانية" | `:59-60,37` |

### 2.2 Cost model — what, unit, provenance
- **What/unit**: estimated **USD** spend for one inpaint operation — flat `perTileUsd = $0.04` per surviving tile, capped by `perPageUsd = $0.50` per page (`inpaintPolicy.ts:19-25`). Not tokens, not pixels.
- **Pricing is synthetic**: the `perTileUsd` doc-comment says "يُضبط حسب تسعيرة المزود المعتمد" (to be set per approved provider pricing) — a declared placeholder (`:9-10`), not data from any real provider; and no real inpaint provider exists (mock returns the input image unchanged with a fake-result warning, `providers/mock.ts:59-63`), so it cannot be real pricing. Tiling constants 1800/160 trace to the documented KŌMA pattern, not a provider (`docs/pre-layer-3/phase-19/LICENSE_DECISION_REPORT.md:19`).
- **Three parallel, unreconciled cost models coexist**: (a) this policy's flat $0.04 estimate; (b) gateway `recordUsage` — server `usage.cost` overrides, else `pricing[capability] × max(1, segments||images)` from the per-provider `provider_configs.pricing` JSON, where the mock is seeded with pricing NULL (`gateway.ts:186-208`; `providerRegistry.ts:24,57-58`); (c) `BallonAnalysis.estimatedCostUsd` in the bubble-analysis contract, unused in production (`shared/editor/ballon.ts:118-126`).

### 2.3 Integration points (who calls it today)
- **Production caller: exactly one** — the pipeline `cleanup` step: import at `runtime.ts:9`; per-region call at `runtime.ts:435-439`, always passing `DEFAULT_INPAINT_BUDGET` (never user settings) and a **single synthetic tile** `[{ box: r.bbox, maskPixels: Math.max(1, round(w·h)) }]` (`:434`); refusal → `inpaint-budget-capped` warn job-event + `break` (`:440-453`); `spentUsd += decision.estimatedCostUsd` (`:454`); then full-page PNG + polygon mask to `gateway.call('inpainting', …)` (`:455-465`).
- **The gateway does NOT consult the policy** — it enforces its own run-level `assertBudget` (requests/USD counters) before resolution and before every retry attempt (`gateway.ts:59-67,94,119-120`), fed from settings that default to null/OFF (`settings/settingsService.ts:8-9`; pushed to gateway at `ipc.ts:154`).
- **`engineDispatch.decideInpaintBudget`** (`engineDispatch.ts:308-312`) is a pass-through wrapper with **zero production callers** — no IPC channel, no agent intent, no renderer reference (grep over `src/main/ipc.ts`, `agents/**`, `renderer/**`, `preload/**`: no matches); only `tests/unit/p23-wiring-regressions.test.ts:139` calls it.
- **`planInpaintTiles`** (`maskOps.ts:390-417`; defaults 1800/160 at `:393-394`; richest-first sort `:415`) — the planner the policy's comment relies on for ordering (`inpaintPolicy.ts:42`) — is **orphaned in src/**: only test callers (`tests/unit/l2-mask-ops.test.ts:157`; `tests/integration/l2-golden-corpus.test.ts:155`).

### 2.4 What it GATEs vs does NOT gate (vs FR-T5-015)
Gated (in policy or its single call-site): estimated per-page USD cap with partial freeze (`inpaintPolicy.ts:41-58`); minimum mask pixels per tile (`:36`); locked-region exclusion — in the caller, not the policy (`runtime.ts:408` `!r.locked`); skip on incomplete translation — caller (`runtime.ts:411-424`).
NOT gated anywhere in policy: image dimensions (dead `maxTileSide`; `tile.box` ignored); mask-area upper bounds; protected regions (borders/tails/faces — no concept exists); **actual** cost (estimate never reconciled with gateway-recorded usage); retry/duplicate-send cost — job re-run resets `spentUsd = 0` (`runtime.ts:432`) and `api_usage` carries run_id but no page attribution (`ipc.ts:120,148`), so re-running cleanup re-sends and re-bills every region; `perPageUsd: null` unlimited mode is type-permitted (`inpaintPolicy.ts:8`).
FR-T5-015 scorecard: **budgets respected = PARTIAL** (policy cap is real at the call-site, but gateway-level `budgetUsd`/`maxRequestsPerRun` default OFF, `settingsService.ts:8-9`); **unified error mapping = absent from policy** (reason strings only; the AiError taxonomy lives in gateway/errors.ts); **no accidental duplicate sends = NOT implemented** (per-run cap only, no lifetime spend memory); provider-switch & keys-not-in-logs = out of policy scope, gateway-side concerns.

### 2.5 Test coverage — proven vs untested
**7 test cases total touch the policy.**
- `tests/unit/l2-inpaint-policy.test.ts` — 5 `it()` (`:8-13`, `:14-17`, `:18-24`, `:25-29`, `:30-34`) PROVE: within-budget arithmetic (3 tiles → $0.12); thin-tile pre-drop before costing; partial freeze richest-first under reduced cap; full-cap refusal with no send; no-useful-tiles refusal.
- `tests/unit/p23-wiring-regressions.test.ts:138-142` — 1 case PROVES the engineDispatch wrapper is reachable and refuses at $0.48+$0.04 > $0.50.
- `tests/unit/p23-pipeline-regressions.test.ts:287-347` — 1 end-to-end case PROVES wiring: 18 regions → exactly 12 inpaint gateway calls + `inpaint-budget-capped` warn event, via a counting Proxy around the gateway with the **mock provider enabled** (:292-307) — proves call-count capping, not provider behavior.
UNTESTED: `perPageUsd: null` unlimited path; exact boundary `spent + cost === cap`; tiling integration (`planInpaintTiles` → `decideInpaint`) in any production-shaped path; estimate-vs-actual-usage reconciliation; cross-run spend persistence; dead `maxTileSide`/`tileOverlapPx` semantics.

### 2.6 Stage-4 merge impact
`git log --oneline -5 -- src/main/services/ai/inpaintPolicy.ts` → one commit only: `7ea1e8c` (feat(layer-2/P14-P21)) — the file predates Stage-4/5 entirely. `git diff ee4afb1..117589c --stat -- src/main/services/ai/` → **empty** (merge changed zero files under ai/). The merge did change the callers' files — `runtime.ts` (+311 lines) and `engineDispatch.ts` (19 lines) — but **zero changed lines** mention decideInpaint/spentUsd/cleanup/inpaint (rg over `^[+-]` diff lines: 0 matches): the Stage-4 additions are typesetting/overflow work elsewhere in the file. `tests/unit/l2-inpaint-policy.test.ts` is likewise untouched since `7ea1e8c`. Net: Phase-01's cited call-site `runtime.ts:391` is now `runtime.ts:435` (file grew); semantics identical.

## 3. Contradictions & Anomalies
1. **Config vs function mismatch**: `InpaintBudgetConfig` declares 5 knobs; `decideInpaint` reads 3 — `maxTileSide`/`tileOverlapPx` are dead fields, and the only planner that would use them is orphaned (`inpaintPolicy.ts:12-14` vs `:35-61`; `maskOps.ts:390-417`).
2. **"Tiles" are fake in production**: the sole caller synthesizes one tile per region with `maskPixels = bbox area` (`runtime.ts:434`) — not mask-raster pixels — so `minMaskPixelsPerTile` degenerates into a ≥64 px² bbox-area check and every region costs exactly $0.04 regardless of true mask content or full-page upload size.
3. **Garbled refusal string**: `الم spending=` — broken Arabic/English mix (`inpaintPolicy.ts:51`) — flows verbatim into `job_events` via `runtime.ts:446`.
4. **Estimate ≠ actual**: policy accrues $0.04/region while the gateway independently records server/pricing-table cost into `api_usage` (`gateway.ts:186-208`; `ipc.ts:120`); neither feeds the other — "budget respected" is only as true as the synthetic rate.
5. **Cost-duplication gap vs FR-T5-015**: no page/project-lifetime spend memory; re-run restarts at $0 (`runtime.ts:432`) — the proven 12-call cap is per-run, not per-page.
6. (HYPOTHESIS) The header claim "no image provider is called before budget approval" (`inpaintPolicy.ts:3`) holds only for the pipeline cleanup path; any ad-hoc/agent `gateway.call('inpainting')` path bypasses the policy entirely.

## 4. Verdict for Phase 05+
`inpaintPolicy` is a **real, wired, unit-tested micro-policy** — no longer the dead code of PL3-085, and the Stage-04 merge did not touch it — but it is a **flat-rate USD estimator, not a cost controller**: synthetic $0.04/tile pricing; fake single-tile inputs in production; dead tiling config; no dimension, protected-region, actual-cost, or retry-duplication gating; a hardcoded budget users cannot change; and a second, default-OFF cost model in the gateway that never reconciles with it. For Stage-5 core function D (cloud inpainting) it must be upgraded before real-provider money is at stake: real per-provider pricing (or provider-reported cost) as the source of truth; real mask-pixel tiles via `planInpaintTiles`; persisted per-page/per-project spend feeding `spentUsd`; rejection of `null` caps in production; reconciliation with `api_usage`; and user-facing estimated-cost display (FR-T5-011 step 8 — currently absent from the renderer). The 18→12 integration proof is mock-based, so provider-facing behavior remains unproven (risk S5-001 stands).


---

# P05-C04 — Cloud Gateway & Inpaint Contract

## 1. Scope & Method (≤6 lines)
- Tree audited: `stage-5/ai-cleaning-redrawing` @ `117589c` (post Stage-04 forward merge of main@1d89667).
- In-scope files read in full: `src/main/services/ai/{gateway,errors,secureStore,providerRegistry,inpaintPolicy}.ts`, `src/shared/contracts/ai.ts`, `providers/{mock,openaiCompat,openrouter}.ts`, `tests/unit/gateway.test.ts`.
- Cross-checked every gateway call-site (`runtime.ts`, `zenithAgent.ts`, `ipc.ts`, `engineDispatch.ts`) and `maskOps.ts` mask polarity; freeze doc §2 row 7 + §3 FR-T5-004/015 + §5 seeds S5-001..004 read first.
- Method: Read/Grep/git only — no npm/test/build; repo never modified (git status clean). Every claim below carries current-tree file:line evidence.

## 2. Findings (file:line)

### 2.1 Spine verification (Phase-01 row 7) — all six features CONFIRMED live
- **Budget**: `assertBudget` `gateway.ts:59-67` (requests cap + $ cap → `AI_BUDGET_EXCEEDED`); checked pre-call `gateway.ts:94` and before EVERY attempt `gateway.ts:119-120`; wired from settings at `ipc.ts:154,228`. Defaults OFF: `gateway.ts:36` + `settingsService.ts:8-9` (`budgetUsd`/`maxRequestsPerRun` = null) — NFR-T5-003 default-ON still unmet.
- **Retry**: `gateway.ts:113-162` — maxAttempts 3; backoff `min(1000·2^(n-1), 8000)` `gateway.ts:151`; Retry-After honored via `retryAfterMs` (`gateway.ts:151`, parsed `openaiCompat.ts:249-256`); non-retryables thrown immediately `gateway.ts:150`.
- **Cancellation**: pre-attempt abort check `gateway.ts:116-118`; timeoutCtrl + outer-abort bridge `gateway.ts:121-124`; `AI_CANCELLED` non-retryable `gateway.ts:144-147`; cancellable backoff sleep `gateway.ts:157,166-184`.
- **Usage accounting**: `recordUsage` `gateway.ts:186-229` (per-attempt ok/error/blocked; server-cost precedence `:199-208`; cost estimated on success only `:203-208`); live per-runId counters `gateway.ts:31,45-57`; persisted to `api_usage` table `ipc.ts:113-152`; contract `ai.ts:211-224`.
- **Error taxonomy**: 12 codes `ai.ts:197-209`; `AiError` + i18n userMessage `errors.ts:19-44`; `redact()` `errors.ts:63-70` applied at `gateway.ts:228` and `ipc.ts:199-200` (no keys in logs).
- **Secure key storage**: `SecretVault` `secureStore.ts:7-14`; MemoryVault `:17-34`; DevFileVault 0600 `:37-63`; `SafeStorageVault` (safeStorage/DPAPI, refuses plaintext) `ipc.ts:49-84` selected at `ipc.ts:104-109`; DB holds `key_ref` only `providerRegistry.ts:129-137`; baseUrl/kind change drops the key `providerRegistry.ts:82-89`.

### 2.2 Inpaint contract (Phase-01 claims re-verified)
- **(a) Type definitions, field by field** — `src/shared/contracts/ai.ts:103-107`:
  `InpaintRequest { image: ImageRef; maskPolygon: number[][]; crop?: BBox }` with `ImageRef` `ai.ts:33-37` = `{ path?: string; data?: Uint8Array; mimeType?: string }`.
  **NO `prompt`, NO `maskPng`, NO mask field of any kind** — Phase-01 claim CONFIRMED verbatim.
  `InpaintResponse` `ai.ts:109-115` = `{ image: Uint8Array; mimeType: string; providerId: string; model: string|null; warnings: string[] }` — no dimensions, no `usage?` envelope (unlike `ai.ts:59,100,129`).
- **(b) Capability + method mapping**: `'inpainting'` in `AiCapability` `ai.ts:6,12`; `capabilityMethod` maps 'inpainting'→`'inpaint'` `gateway.ts:69-78`; `InpaintingProvider` interface `ai.ts:170-172`. Implementations: mock `mock.ts:59-63` = identity passthrough of `req.image.data` + warning `'نتيجة وهمية'` (S5-001 CONFIRMED); `openaiCompat.ts:93-208` implements only translate/analyze/detect — **no `inpaint`**; `openrouter.ts:25-33` wraps openaiCompat — no `inpaint`. Missing-method guard `gateway.ts:105-108` → `AI_CAPABILITY_MISSING` for every real provider.
- **(c) Mask polarity (seed S5-004)**: `maskOps.ts:295-307` `maskToPng` writes RGB=255,255,255 with **alpha = mask value ⇒ alpha=255 (opaque) = repaint** — INVERTED vs OpenAI images/edits alpha=0=edit; CONFIRMED at identical line numbers. `maskToPng` has ZERO production callers (grep: only the definition + `tests/unit/l2-mask-ops.test.ts:169-172`); `invertMask` `maskOps.ts:198` is a user editing op, not provider conversion. **No mask-semantics conversion exists anywhere today.** Per FR-T5-004 it must live inside the future real adapter in `src/main/services/ai/providers/` — the 'images-edits' L2 kind is pre-declared at `ai.ts:20` and `providerRegistry.ts:40` (registerable via `registerKind` `providerRegistry.ts:148-150`).

### 2.3 Error taxonomy vs FR-T5-015
- Codes that exist (`ai.ts:197-209`): AI_TIMEOUT, AI_RATE_LIMITED, AI_QUOTA, AI_AUTH, AI_BAD_RESPONSE, AI_NETWORK, AI_CAPABILITY_MISSING, AI_BUDGET_EXCEEDED, AI_CANCELLED, AI_PROVIDER_ERROR, AI_VAULT_ERROR, MODE_A_NO_AI.
- Covered: 401/403→AI_AUTH `openaiCompat.ts:263`; 429→AI_RATE_LIMITED (retryable) `openaiCompat.ts:260`; 5xx→AI_PROVIDER_ERROR `openaiCompat.ts:265` (retryable except 500/501); timeout `gateway.ts:139-140` + `openaiCompat.ts:46` + 408→`openaiCompat.ts:262`; empty/malformed→AI_BAD_RESPONSE `openaiCompat.ts:58-71,82-91,125-131` (chat-text only); budget exhaustion `gateway.ts:62-65`; cancellation `gateway.ts:117,142,175`.
- **Missing distinct mappings**: 404, 413, 415, 422 (all collapse into generic AI_PROVIDER_ERROR non-retryable, `openaiCompat.ts:266`); 'unavailable' (no dedicated code); 'invalid output' for IMAGES — no dims/format validation anywhere; 'unsupported image or mask' — no code and no input-validation path at all.

### 2.4 Request plumbing & egress reads
- `gateway.call(capability, request: any, opts)` — `gateway.ts:84-88` — the parameter is typed **`any`**: ZERO runtime validation of request payloads (no zod/schema anywhere in `src/`, grep clean); the only runtime check is `typeof fn` `gateway.ts:105-108`.
- Sole live inpaint caller = pipeline cleanup step `runtime.ts:456-465`: `image.data` bytes + `maskPolygon` (region polygon or `bboxToPolygon` `runtime.ts:461-462`/`:854-861`), sequential `cleanBuffer` chaining `runtime.ts:428-429,467`; page-level cost gate via `decideInpaint` `runtime.ts:430-454` (`inpaintPolicy.ts:19-25,35-61`).
- Egress reads (seed S5-002 — line numbers SHIFTED by the merge): `runtime.ts:246` (detection, `image.path`), `:297` (ocr, path), `:455` (inpainting, `readFileSync`→data), `:773` (vision-qc, `readFile`→data), `:805` (pipeline export, `readFileSync`) and `zenithAgent.ts:179` (agent detection, path). The gateway itself reads nothing and forwards the request untouched (`gateway.ts:127-130`); the actual file read is provider-side `openaiCompat.ts:218` (`img.path!` → sharp, uncontained ⇒ arbitrary-file-upload chain intact).
- Containment exists ONLY at `ipc.ts:561` (exportRun, P23/PL3-067) and `projectService.ts:809` — `runtime.ts`/`zenithAgent.ts` have zero `isPathInside` (grep: 3 hits total in src/main).

### 2.5 Stage-4 merge impact
- `git diff ee4afb1..117589c --stat -- src/main/services/ai/ src/shared/contracts/ai.ts` = **EMPTY (exit 0)** — the AI surface is byte-identical pre/post merge.
- The merge DID change 205 files (+51,079/−1,010): `runtime.ts` (+311), `zenithAgent.ts` (+201), `maskOps.ts` (+124), `ipc.ts` (+174), 92 test files — but NOT `gateway.ts`, `ai.ts`, `errors.ts`, `secureStore.ts`, `providers/*`, `providerRegistry.ts`, nor `tests/unit/gateway.test.ts`/`l2-inpaint-policy.test.ts`/`l2-provider-detect.test.ts`. Only the gateway's callers moved (source of the S5-002 line drift).

## 3. Contradictions & Anomalies
- **Forked HTTP classifiers**: exported `classifyHttpStatus` (`errors.ts:47-60`) has ZERO callers (dead code); the live one is the private `classify()` `openaiCompat.ts:258-267` — and they disagree (408 mapped only in openaiCompat; 501 non-retryable only in openaiCompat; Retry-After parsed only in openaiCompat). FR-T5-015's "unified" mapping is already bifurcated on disk.
- `InpaintResponse` lacks the `usage?` envelope other capabilities carry (`ai.ts:59,100,129`) — image calls record NULL cost unless `pricing[capability]` is configured (`gateway.ts:203-208`); the built-in mock row has pricing NULL (`providerRegistry.ts:58`).
- `MaskOpResult` (`maskPng`/`tiles`/`estimatedCostUsd`, `ballon.ts:110-121`) has no producer or consumer anywhere; the real `mask:apply-strokes` handler returns only `{paintedPx}` (`ipc.ts:363-368`) and the mask raster is discarded (`engineDispatch.ts:213-257`) — S5-005 CONFIRMED; masks never reach the gateway by design today.
- Two unlinked budget systems: gateway-level `budgetUsd` defaults null (`settingsService.ts:8-9`) vs page-level `DEFAULT_INPAINT_BUDGET` $0.50/page (`inpaintPolicy.ts:19-25`) enforced only in the clean step (`runtime.ts:430-454`).
- `ipc.ts:363` passes `req.width/req.height` unvalidated (S5-011 live). `gateway.test.ts` (7 tests: retry/backoff, timeout normalization, budget guard, capability-missing, mock labeling, 401 auth, user messages) has ZERO inpaint-path coverage (grep 'inpaint' = no matches).
- Cleanup step has no try/catch around `gateway.call('inpainting',…)` (`runtime.ts:456`): with no inpaint provider enabled the job fails `AI_CAPABILITY_MISSING`; with mock enabled it "succeeds" as identity — mock success ≠ provider success, though correctly labeled (`production:false` `ai.ts:23-24`; gateway log `gateway.ts:102-104`; test `gateway.test.ts:126-149`).

## 4. Verdict for Phase 05+
- Phase-01 row 7 CONFIRMED on the post-merge tree, with one refinement: the spine is mature AND tested, but the inpaint contract is a stub — no real provider (S5-001), no prompt/maskPng (`ai.ts:103-107`), no mask-polarity conversion (S5-004), no image-output/dimension validation, no payload validation at the only sanctioned ingress (`gateway.ts:86` typed `any`), uncontained egress reads (S5-002, new line numbers above).
- Phase 05 must: (a) extend `InpaintRequest` (prompt, maskPng/mask ImageRef, dims) — breaking change to `ai.ts:103-107` with zero renderer impact today (renderer has zero inpaint references, grep clean); (b) build the real 'images-edits' adapter + polarity conversion in `src/main/services/ai/providers/` per FR-T5-004; (c) close the FR-T5-015 gaps (404/413/415/422/unavailable/invalid-output/unsupported-input as distinct codes) and unify the two classifiers; (d) add gateway-side payload validation + `isPathInside` on every egress read (`runtime.ts:246,297,455,773,805`; `zenithAgent.ts:179`) BEFORE any real provider lands; (e) default budgets ON (NFR-T5-003); (f) add inpaint-path gateway tests.


---

# P05-C05 — Provider Surface (Real-vs-Mock Gap)

## 1. Scope & Method (≤6 lines)
Static audit (Read/Grep/git only, no npm/test/build) of `src/main/services/ai/providerRegistry.ts`, `providers/{mock,mockTypes,openaiCompat,openrouter}.ts`, `gateway.ts`, `@shared/contracts/ai.ts`, callers (`pipeline/runtime.ts`, `editor/maskOps.ts`, `renderer/app/SettingsPage.tsx`) and provider tests, on the post-merge tree `stage-5/ai-cleaning-redrawing@117589c` (verified `git rev-parse HEAD`). Merge impact checked via `git diff ee4afb1..117589c`. Prior Phase-01 seeds S5-001/S5-010 re-derived from current lines; mock evidence always labeled "mock".

## 2. Findings (file:line)

**S5-001 RE-CONFIRMED (exact lines hold on current tree).**
- Mock inpaint identity passthrough — `mock.ts:59-62` (verbatim: `async inpaint(req)` → `const data = req.image.data ?? new Uint8Array([0])` → `return { image: data, mimeType: req.image.mimeType ?? 'image/png', providerId: pid, model: 'mock-inpaint-1', warnings: ['نتيجة وهمية — لم يتم تنظيف فعلي'] }`). The returned image is the **same Uint8Array reference as the input** — byte-identical, NOT synthesized. Only a path-only `ImageRef` (no `data`) yields a synthesized 1-byte `[0]` stub, and `req.image.path` is never read (`mock.ts:61`); the cleanup caller always sends bytes (`runtime.ts:455-459`), so today's "cleaned" PNG (`runtime.ts:469-473`) is byte-identical to the original, yet a `clean` layer row is still created (`runtime.ts:474-479`).
- `AI_CAPABILITY_MISSING` emission — two paths: `gateway.ts:97-100` (no enabled provider declares the capability) and `gateway.ts:105-108` (provider lacks the method). For all **real** kinds the second fires: gateway maps `inpainting`→`inpaint` (`gateway.ts:74`) but the openaiCompat/openrouter object exposes only `translate`/`analyze`/`detect` (`openaiCompat.ts:93-208`; openrouter wraps it, `openrouter.ts:25-33`) — no `inpaint` method exists → `AI_CAPABILITY_MISSING` "`<id> lacks inpaint`". Test: `gateway.test.ts:117-124`.

**Provider inventory (kind / capabilities / endpoint / auth / formats / discovery / pricing / registration):**
- **mock** — all 6 capabilities, `production:false` (`mock.ts:24`); deterministic fake data; no network, no endpoint, no key. Only provider **seeded by default** (`providerRegistry.ts:52-62`, `enabled=0`, `capabilities` JSON includes `"inpainting"`, `production=0`); undeletable (`providerRegistry.ts:141`); user-configurable enable + capability checkboxes.
- **openai-compat** — translate/analyze/detect only (**no image-edit capability**). Endpoint `POST ${base}/chat/completions` (`openaiCompat.ts:36`), default base `https://api.openai.com/v1` (`:30`), default model `gpt-4o-mini` (`:31`); auth `Bearer` key from SecretVault/safeStorage (`openaiCompat.ts:34-39`; `providerRegistry.ts:121-138`; `secureStore.ts:1-14`); JSON body `temperature:0.3, max_tokens:4096` (`:41`); vision-detect sends base64 PNG data-URL ≤1536px via sharp (`:161-162`, `:212-224`); usage incl. server `cost` (`:72-79`). **No model discovery, no inpainting.**
- **openrouter** — same surface via openaiCompat + `OPENROUTER_BASE_URL`/default model `openai/gpt-4o-mini` + `HTTP-Referer`/`X-Title` headers (`openrouter.ts:9-16`); model discovery `GET /models` keyless with `pricingPrompt/Completion` $/1K (`openrouter.ts:36-79`) — exported (`providerRegistry.ts:246`) but **no IPC channel** (only 5 provider channels, `ipc.ts:473-479` / `contracts/ipc.ts:90-94`) and zero renderer callers → dead surface.
- Registration: `KIND_FACTORIES` = mock, openai-compat, openrouter only (`providerRegistry.ts:29-34`). The real-inpaint kind `images-edits` appears **only as a comment** (`providerRegistry.ts:40`). openai-compat/openrouter are user-added via Settings (`SettingsPage.tsx:12-15`); all fields user-configurable incl. capabilities and a raw pricing JSON (`SettingsPage.tsx:260-325`; `providerRegistry.ts:79-119`).

**openaiCompat deep-dive — text/chat only.** Zero image-edit surface: repo-wide grep for `FormData|multipart|images/edits|images/generations|images/variations|b64_json` matches nothing in `src/` except the chat `image_url` vision content part (`openaiCompat.ts:184`). **S5-010 RE-CONFIRMED at current line `openaiCompat.ts:195`**: `id: `${cfg.id}-det-${i}``` — a positional-index ID over the model's returned array; unstable across re-runs (model output order/content varies; no content hash). Mock IDs are stable (`mock-r1..r3`, `mock.ts:30-32`).

**FR-T5-004 GAP TABLE (required proofs for a real cloud inpaint provider):**

| Proof | Status | Evidence |
|---|---|---|
| Endpoint | **MISSING** | No image-edit endpoint in any provider; docs-only plan `docs/research/CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md:35` (OpenAI `/images/edits`); `images-edits` kind is a comment (`providerRegistry.ts:40`) |
| Auth | EXISTS (chat) / UNPROVEN (images) | Bearer via vault (`openaiCompat.ts:34-39`; `secureStore.ts:1-14` DPAPI safeStorage); never exercised against a multipart images endpoint |
| Input image formats | PARTIAL | `ImageRef{path?,data?,mimeType?}` (`ai.ts:33-37`); caller sends PNG bytes (`runtime.ts:459`); sharp normalization exists only for detect ≤1536 (`openaiCompat.ts:212-224`); no inpaint format contract |
| MASK format + semantics (alpha polarity!) | **MISSING / HAZARD** | `InpaintRequest` has `maskPolygon:number[][]` — no mask `ImageRef`/PNG, no prompt (`ai.ts:103-107`); `maskToPng` emits alpha=255=repaint (`maskOps.ts:295-307`), INVERTED vs OpenAI alpha=0=edit; no conversion layer anywhere (S5-004 stands) |
| Output format + dimensions | PARTIAL / MISSING dims | `InpaintResponse{image,mimeType}` (`ai.ts:109-115`) — no width/height, no usage envelope (cf. `DetectResponse.usage` `ai.ts:58-59`); no dimension validation (S5-008) |
| Error contract | PARTIAL | Unified `AiError` codes (`ai.ts:197-209`); classify handles 429/408/401/403/402/5xx for **chat** (`openaiCompat.ts:258-267`; `errors.ts:47-60`); 400/404/413/415/422 collapse to generic `AI_PROVIDER_ERROR`; no image/mask-specific errors (FR-T5-015 gap) |
| Pricing | PARTIAL (user-entered/hardcoded) | User JSON per capability (`providerRegistry.ts:90-97`; `SettingsPage.tsx:283-290`); `perTileUsd:$0.04` hardcoded "set per approved provider" (`inpaintPolicy.ts:9,19-25`); no provider-documented image pricing; `InpaintResponse` cannot carry server cost |
| Rate limits | PARTIAL | Gateway retry×3 + Retry-After/backoff (`gateway.ts:113-157`; `openaiCompat.ts:249-256`) — chat-proven only |
| Retention | **MISSING** | No retention/privacy metadata in `ProviderInfo` (`ai.ts:17-29`) or anywhere in the provider surface |
| Windows compatibility | MISSING PROOF | fetch(undici)+sharp are cross-platform by design; no Windows-specific provider verification exists (HYPOTHESIS: would work) |

**Attribution/consent surface (NFR-T5-003):** `ProviderInfo` exposes id/label/kind/capabilities/production/enabled/baseUrl/model/hasKey only (`ai.ts:17-29`) — no retention/ToS/pricing fields. Renderer card shows label + `حقيقي`/`وهمي` badge + capability/baseUrl/model chips (`SettingsPage.tsx:229-258`); honest mock text in `testConnection` (`providerRegistry.ts:224-226`) and gateway log `USING MOCK PROVIDER` (`gateway.ts:102-104`). OpenRouter sends attribution headers but `HTTP-Referer` is hardcoded to a personal repo (`openrouter.ts:14`); provider `meta` (`openrouter.ts:32`) is not surfaced by `list()` (`providerRegistry.ts:64-77`). **No pre-upload consent gate exists**; budgets default OFF (`settingsService.ts:8-9`).

**Stage-4 merge impact: ZERO.** `git diff ee4afb1..117589c --stat -- src/main/services/ai/providers/` → empty (exit 0, no files). No file under `src/main/services/ai/` nor `src/shared/contracts/ai.ts` changed; no AI/provider test changed. The merge (parents ee4afb1+1d89667) brought 205 files/+51,079 lines — none in this surface; `mock.ts:59-62` at ee4afb1 is byte-identical to current.

## 3. Contradictions & Anomalies
- **Mock's honesty is discarded**: `mock.ts:62` returns `warnings:['نتيجة وهمية…']` but the cleanup consumer reads only `providerId` and `image` (`runtime.ts:456-467`) — the "fake result" warning never reaches the user, while a `clean` layer row is still written (`runtime.ts:474-479`).
- **Capability declarations are user-asserted, never validated**: Settings lets users tick `inpainting` on openai-compat/openrouter (`SettingsPage.tsx:276-278`, `ALL_CAPABILITIES`) — resolution then succeeds but the method is absent → runtime `AI_CAPABILITY_MISSING` (`gateway.ts:106-107`). Declared capability ≠ implemented surface.
- **`testConnection` always pings via `translate`** (`providerRegistry.ts:228-240`) — wrong probe for any future images-only/inpainting-only provider.
- **Dead code / dead flag**: `mockTypes.ts` re-exports types + `ProviderRuntimeConfigLike` used nowhere (0 references in src); `devMockProvider:true` (`settingsService.ts:11`) is read by nothing in main — mock must be enabled manually.
- **Path-only mock stub**: mock inpaint never reads `req.image.path` and would return 1 zero byte for path-only requests (`mock.ts:61`) — latent corruption if a future caller sends path-only.
- Mock detect bbox units are now percent (`mock.ts:26-33`), consistent with openaiCompat's percent contract (`openaiCompat.ts:168,236-243`) — P20/PL3-166 fixed; no unit contradiction remains on this surface.

## 4. Verdict for Phase 05+
**S5-001 CONFIRMED on the post-merge tree, merge-impact zero: no real inpaint provider exists anywhere; the only `inpaint` implementation in the codebase is the mock identity passthrough (`mock.ts:59-62`), and every real kind fails `AI_CAPABILITY_MISSING` (`gateway.ts:99,107`) because openaiCompat/openrouter implement text/chat/vision-detect only.** Gap-table verdict for FR-T5-004: endpoint, mask format+alpha-polarity conversion, dimension validation, provider-documented pricing, retention metadata, Windows proof, image-specific error mapping, and an inpaint usage/cost envelope are ALL MISSING; only auth plumbing, generic retry, and a byte-oriented ImageRef exist to build on. Phase 05+ must add a real `images-edits`-class provider (multipart image+mask), extend `InpaintRequest` (prompt + mask PNG) and `InpaintResponse` (dims + usage), implement Adapter-side polarity conversion from `maskOps.ts:295-307` (alpha=255=repaint → provider semantics), validate output dimensions, and surface provider identity/retention for pre-upload consent (NFR-T5-003). All current cleanup "successes" are mock successes — explicitly mock, never real-provider evidence.


---

# P05-C06 — Editor Integration & IPC Surface

## 1. Scope & Method (≤6 lines)
Static audit post-merge @117589c of: src/main/ipc.ts (696L), src/main/services/editor/engineDispatch.ts (430L), src/renderer/state/store.ts (602L), src/shared/contracts/ipc.ts (418L), src/main/preload.ts (96L), all 15 renderer files (3,347L component code). Method: full file reads + exhaustive `rg` census of every `window.zenith.*` / bridge invocation in src/renderer (production code only; tests excluded). No repo files modified; no npm/test/build run.

## 2. Findings (file:line)

**Channel census — cleaning/mask/pipeline/image/review-relevant (handler → renderer callers):**

| Channel | Handler (ipc.ts) | Renderer callers |
|---|---|---|
| mask:apply-strokes | :363-368 | **0** |
| region:edit | :369-371 | **0** |
| context:estimate-tokens | :381 | **0** |
| text:export / text:import-file | :319 / :322 | **0** / **0** |
| text:find-replace / text:batch-format | :306 / :313 | 1 each — FindReplacePanel.tsx:83,113 |
| text:layout | :333 | 1 — TextLayerEditable.tsx:310,365 |
| effects:validate | :378 | 1 — PropertiesPanel.tsx:117 |
| fx:v1 (PNG over IPC) | :345 | 1 — FxPreviewLayer.tsx:99→:71 |
| fonts:list / fonts:read | :355 / :359 | 1 each — fontLoader.ts:132,168 |
| page:get / page:update-state | :269 / :288 | 1 each — store.ts:287 / :106 |
| pipeline:run / pipeline:control / jobs:list | :499 / :503 / :506 | **0** / **0** / **0** (cleanup only reachable via agent:command ipc.ts:517) |
| jobs:events | :510-514 | 1 — ReviewListPanel.tsx:80,90 |
| history:push / history:list / history:apply(no-op) | :443 / :442 / :464 | 1 / 1 / **0** |
| import:run / export:run | :669 / :541 | 1 each — store.ts:464,495 |
| providers:list…provider:delete, usage:list | :473-496 | SettingsPage.tsx:31,32,152,240,303,342,360,373 |
| agent:command / agent:control / agent:state | :517 / :531 / :538 | 1 / 3 / **0** (state via event, store.ts:235) |
| layer/region/page/chapter:delete | :384,:388,:392,:395 | **0** (renderer deletes via pageUpdateState diff) |

All 51 declared IPC keys (contracts/ipc.ts:52-119) have registered handlers — no dead channel names; 21 channels have zero renderer callers.

**S5-006 re-verification (current tree):** stage-4 DID wire editor channels — text:find-replace, text:batch-format (FindReplacePanel P18-R3), text:layout (TextLayerEditable P16-E03), effects:validate (PropertiesPanel P14-E05), fx:v1 + fonts:list/read (P17), jobs:events (ReviewListPanel P19), history:push/list (store.ts:146,298). Still zero: **5** engineDispatch-wired engine channels — mask:apply-strokes, region:edit, context:estimate-tokens, text:export, text:import-file — plus pipeline:run/control, jobs:list, history:apply. Seed's "6" count is stale in both directions (it predated FindReplacePanel/PropertiesPanel wiring).

**mask:apply-strokes trace:** preload.ts:58 pass-through → ipc.ts:363-368 (TS annotation ONLY; no zod — zod absent from package.json; no manual width/height/strokes check; combine defaults 'merge') → engineDispatch.ts:213-257 applyMaskStrokes → maskOps.ts:17-19 `createMask(width,height)` = `new Uint8Array(width*height)` with **no finiteness/upper-bound check** → applyStrokes maskOps.ts:252-291 (stamps clamp to bounds :30-33; 'wand' silently no-ops — image param never passed, maskOps.ts:279). **S5-011 CONFIRMED**: renderer-controlled 65536×65536 ⇒ 4.29GB allocation in main process. Validation at every hop: NONE (contrast: effects:validate gates via validateEffectStackV2 ipc.ts:378-380).

**persistPage & mask persistence:** renderer persistPage (store.ts:97-107) sends only `{layers,textBlocks,regions}` — masks held in state (store.ts:41,192) and loaded (store.ts:308) but NEVER written back; main-side applyPageState (projectService.ts:394-421) has no masks field. Only mask write path: engineDispatch.ts:240 upsertMask (projectService.ts:374-383) → masks table stores id/page_id/layer_id/region_id/kind/**polygon JSON**/source — NO raster, NO dims (Mask type, domain/types.ts:186-194). Raster `result.data` used solely to count paintedPx (engineDispatch.ts:228-229) then discarded — S5-005 CONFIRMED at current lines. Mask row is unlinked (layerId/regionId hardcoded null, engineDispatch.ts:234-235); each call starts from an EMPTY mask (engineDispatch.ts:226) and the polygon is overwritten whole (ON CONFLICT DO UPDATE, projectService.ts:378). HYPOTHESIS: iterative accumulating mask editing is impossible without replaying all strokes each call.

**Renderer cleaning-relevant inventory (file → maturity):** EditorWorkspace.tsx (267L) — zoom/fit/page-nav/original-image canvas/text overlays; solid text shell, zero image/mask tooling; REUSABLE: zoom canvas sizing :209, dblclick display→image transform :210-215, overlay stack. TextLayerEditable.tsx (1128L) — mature in-canvas text editing; REUSABLE bridge-guard :310 + localLayoutX/hitY transforms :431-445. FxPreviewLayer.tsx (181L) — engine-PNG overlay w/ in-flight dedup :68-79, blob lifecycle, cancellation, fallback; MATURE — the key reusable precedent for Stage-5 candidate/mask overlays (proves PNG bytes cross IPC). LayersPanel.tsx (29L) — minimal list/visibility/AI tag. PropertiesPanel.tsx (378L) — mature text-style/effects editor w/ live channel gate :116-127. FindReplacePanel/ReviewListPanel (227/236L) — mature guarded panel patterns; ReviewListPanel = pipeline WARNINGS + QC aggregate :124-177, NOT visual cleanup review. SettingsPage.tsx (387L) — provider cards (caps/key/test, :213-260), budget fields :21-22, usage table :177-208; GAP: add-form hardcodes kinds openrouter/openai-compat (:12-15) + capabilities ['translation','context'] (:156) — no inpainting provider addable via UI. AgentDashboard.tsx (109L) — NL command/state/review-queue; the ONLY path triggering cleanup today (:17).

**FR-T5-011 12-step map:** 1 Open — EXISTS (EditorWorkspace.tsx:176-196, store.ts:279-309). 2 Select — MISSING (regions never referenced by any component; only text-layer selection LayersPanel.tsx:15). 3 Mask — MISSING (mask:apply-strokes 0 callers). 4 Preview — MISSING (no mask overlay render anywhere). 5 Intent — MISSING ('cleanup' intent exists only in agent NL parse, contracts/ipc.ts:394). 6 Method — MISSING (decideInpaintBudget orphaned, engineDispatch.ts:310-312). 7 Provider display — PARTIAL (SettingsPage ProviderCard :250-258; AgentDashboard :68; no in-editor per-op display). 8 Estimated cost — MISSING in-editor (budget/usage tables only; no pre-send estimate). 9 Send — MISSING in-editor (agent NL only). 10 Result — MISSING (canvas renders original `file://` only, EditorWorkspace.tsx:217-224; clean PNG at work/clean/{pageId}.png runtime.ts:470-473 never delivered via IPC). 11 Accept/reject — MISSING (no candidate model/UI). 12 Retry — MISSING (pipelineControl 'retry-step'/'re-run' contracts/ipc.ts:216 has 0 callers). **Score: 1 EXISTS, 1 PARTIAL, 10 MISSING.**

## 3. Contradictions & Anomalies
- Half-built mask bridge: masks flow TO renderer via pageGet (ipc.ts:280 → store.ts:308) but nothing displays them and nothing sends them back — dead-weight state.
- Stale-editor hazards: job:progress only `set({job})` (store.ts:234) — no pageGet refresh, so pipeline's `${pageId}:clean` layer (runtime.ts:474-479) never appears in the open editor; clean output invisible even after refetch (NULL bbox layers have no canvas rendering, TextLayerEditable.tsx:949 comment).
- Two undo systems diverge: 'user:mask-strokes' history rows restored into CommandStack (store.ts:302-305) but applyInverse (store.ts:543-564) handles only layer/text kinds ⇒ mask undo = silent no-op (S5-009 confirmed at current lines).
- Comment drift: PropertiesPanel.tsx:114 and engineDispatch.ts:282 cite stale line numbers (ipc.ts:311/305, engineDispatch.ts:275) — documentation only.
- historyApply no-op is a documented decision (ipc.ts:464-470), not a defect.
- Region stale-clobber largely guarded by design (upsertRegion ON CONFLICT preserves locked/edit_status/proc_status, projectService.ts:450-466).

## 4. Verdict for Phase 05+
Editor-integration surface = **PARTIAL, same as Phase-01 but materially improved substrate**: handler layer complete (51/51), stage-4 delivered reusable canvas/zoom/transform/overlay/panel/bridge patterns, yet the cleaning-critical channels (mask/region/pipeline/context) remain renderer-orphaned and the FR-T5-011 workflow is 1/12 present. Phase-05+ must: (a) add runtime validation to mask:apply-strokes (finite, ≤ page dims) before createMask — S5-011 live; (b) redesign mask persistence (raster asset + dims + version; polygon-overwrite + per-call-empty-base breaks FR-T5-007 editing); (c) add selection/mask-painting/candidate-review UI reusing FxPreviewLayer overlay + EditorWorkspace transforms + FindReplacePanel panel patterns; (d) add an IPC channel delivering clean/candidate image bytes (fx:v1 PNG + fonts:read prove byte transfer works); (e) close the stale-editor loop (refresh on job completion); (f) expose inpainting capability in SettingsPage provider form; (g) unify undo across renderer CommandStack and main-side history rows.


---

# P05-C07 — Persistence & Artifact Store

## 1. Scope & Method (≤6 lines)
Static audit on stage-5/ai-cleaning-redrawing @ 117589c (post Stage-04 merge) of schema.sql/schema.ts/database.ts, projectService.ts, importService.ts, exportService.ts, runtime.ts (artifact writes), ipc.ts (history/export channels), commandStack.ts, orchestrator.ts, main.ts, plus `git diff ee4afb1..117589c --stat` for merge impact and tests/integration/persistence-soundness.test.ts for crash-recovery claims. Requirements-freeze §2 row 10 + seeds S5-005/S5-007/S5-009 re-derived line-by-line. No repo files modified; no npm/test/build run.

## 2. Findings (file:line)

### 2.1 Schema census (20 tables; schema.sql ≡ schema.ts enforced by tests/unit/schema-mirror.test.ts:8-22; schema.sql is a doc mirror — runtime uses the PROJECT_SCHEMA string, projectService.ts:35,39)

| Table (schema.sql) | Purpose | Stage-5 relevance |
|---|---|---|
| project_state :1-4 | KV project meta | — |
| chapters :6-11 | chapter list | — |
| pages :13-24 | page rows: original_path, width, height, hash, mode, status | NO clean/derived path, NO artifact hash, NO version col; hash = original sha256 (importService.ts:203), dedup-only, never re-verified |
| bubbles :27-32 | bubble polygons | input geometry |
| regions :34-49 | bbox+polygon, locked, edit_status, proc_status | mask/protect anchors; still bbox-first |
| layers :51-61 | layer registry incl. kind='clean' row (runtime.ts:476-479), bbox NULL | phantom clean pointer, no artifact ref |
| text_blocks :63-70 | typeset text | — |
| ocr_results :72-80, translations :82-93 | OCR/translate results | Stage-4/3 data |
| **masks :95-103** (schema.ts:98-106) | id, page_id, layer_id, region_id, kind, polygon TEXT NOT NULL, source | **polygon JSON only — NO raster/PNG bytes column** (upsertMask projectService.ts:374-383, `polygon: JSON.stringify` :381) |
| characters :105-112, glossary :114-119, story_context :121-127, font_profiles :129-135 | story/font data | — |
| history :137-148 | payload/inverse/actor/provider_id/ts/revision | undo substrate (main side) |
| jobs :150-164, job_events :166-172 | pipeline jobs + events | cleanup-run state lives here |
| agent_decisions :174-181 | agent log | — |
| export_jobs :183-190 | export records | — |
| api_usage :192-205 | usage | **dead in project DBs** — real usage written/read in APP db (ipc.ts:118-152, 482); not in APP_SCHEMA (database.ts:6-34), created ad-hoc |

(a) **NO candidate/accepted-artifact table exists.** (b) pages/regions have **no derived-artifact path/hash/version columns** (pages :13-24). (c) masks persist **polygon JSON only, no raster** (schema.ts:98-106; projectService.ts:374-383).

### 2.2 Migration runner — S5-007 now PARTIALLY OBSOLETE
A forward-only runner EXISTS (added by the Stage-4 merge): `runProjectMigrations` called at database.ts:73, machinery database.ts:83-100 (each `{to, sql[]}` in a transaction with user_version stamp; no downgrade, :71-72/:79-81). Current entries: single **empty** migration `{to:2, sql:[]}` (database.ts:87) — today it only bumps user_version 1→2. Schema reaches a NEW project DB via `openProjectDb(file, SCHEMA)` → `db.exec(schemaSql)` database.ts:59 (all `CREATE TABLE IF NOT EXISTS`). For an EXISTING project DB: a **new TABLE** in schema **does** get created (IF NOT EXISTS no-ops only for existing tables) — but a **new COLUMN** on an existing table is silently NOT added (no-op DDL); only a migration entry can, and none carries SQL yet. Corruption gate quick_check at database.ts:53-58. So S5-007's "any new table/column will not reach existing project DBs" is now half-true (tables yes, columns no).

### 2.3 WAL & crash recovery
WAL: journal_mode=WAL at database.ts:39 (app db) and :70 (project db); no wal_autocheckpoint/synchronous tuning. `foreign_keys=ON` is set explicitly only for the app db (:40) — project DBs rely on better-sqlite3's compile-time default (documented in tests/unit/job-events-reader.test.ts:133). SQLite-level crash recovery EXISTS and is tested: SIGKILL crash-writer + WAL-frame recovery at tests/integration/persistence-soundness.test.ts:115-… (CRASH_WRITER :40-81). P01's "no crash recovery" holds only at the APP/PIPELINE level: on crash mid-cleanup-run the `jobs` row stays `status='running'` (orchestrator.ts:109-139 persists), main.ts:84-99 boots with **no stale-job reconciliation** (grep recover/stale/reconcil in src/main → only projectService.ts:133-139 snapshot code), and orphaned `work/clean/<pageId>.png` + `${pageId}:clean` layers row persist with no GC; the only "recovery" is the user re-running the pipeline (which overwrites the PNG, runtime.ts:469-473). A/B snapshot alternation (projectService.ts:113-140) covers save-revision torn writes only. Awaiting-user/paused jobs survive in the in-memory `PipelineRuntime.jobs` map (runtime.ts:69,157) — lost on crash.

### 2.4 Artifact lifecycle today — S5-005 re-verified
- Clean PNG **overwritten every run**: runtime.ts:469-473 (`work/clean/${pageId}.png`, plain `writeFileSync`); predicted "~470-479" confirmed exactly — the companion layers upsert `${pageId}:clean` is at runtime.ts:474-479 (kind 'clean', origin 'agent', bbox NULL — the ONLY DB trace; no path/hash/version recorded). No candidate store, single-slot artifact.
- Mask raster **discarded**: engineDispatch.ts:213-257 `applyMaskStrokes` rasterizes (createMask/applyStrokes :226-227, paintedPx count :228-229) then persists only the polygon approximation (strokesToPolygonApprox :260-276 → upsertMask :240). (Previously :224-234.)
- EXPORT reads: pipeline export runtime.ts:801-806 (`cleanBuffer = existsSync(work/clean/<id>.png) ? read : null`); manual exportRun ipc.ts:566-571 (only if `req.includeCleanLayer`); composite base = `cleanBuffer ?? originalBuffer` (exportService.ts:252-254); PSD layers 'original'/'clean' :348-349. File-existence probing, no DB record.
- RENDERER reads: EditorWorkspace.tsx:217-224 `file://${page.originalPath}` — **originals only**; the 'clean' layer is deliberately not rendered (bbox NULL guard: TextLayerEditable.tsx:949 comment, store.ts:374). The Candidate delivery path must plug into BOTH this file:// img and PageExportSpec.cleanBuffer (exportService.ts:68).

### 2.5 History/undo — S5-009 re-verified
`historyApply` is a **documented intentional no-op** at ipc.ts:464-470 (previously :375-377; P18-R2 decision D4 — cross-session undo is renderer-side). TWO undo systems: (1) renderer CommandStack (commandStack.ts:31-204; undo/redo :137-158; restore :161-174; serialize :176-181) instantiated in store.ts:80,130, bridged to main via historyPush (store.ts:146 → ipc.ts:443-463) and re-seeded at openPage (store.ts:292-306 via historyList); (2) main `history` table (schema.sql:137-148; addHistory projectService.ts:490-508, listHistory :510-533). **Cleanup participates in neither**: zero `addHistory` calls in runtime.ts (grep: no matches) — the cleanup step writes only PNG+layers row (runtime.ts:469-479). Mask strokes DO write history (engineDispatch.ts:241-252) but their inverse `{maskId, cleared:true}` has no cross-session applier (historyApply no-op).

### 2.6 Non-destructiveness substrate (NFR-T5-001) — invariant still holds
Only writer into `originals/` is import: importService.ts:185 (destDir) + :210 (copyFileSync); the only other mention is mkdir at create (projectService.ts:82). sha256: hashFile projectService.ts:828-830, computed at importService.ts:203, stored in pages.hash — dedup only, never re-verified post-import. Containment checks: ipc.ts:561 (`isPathInside(projDir, page.originalPath)` at export), projectService.ts:809 (restore validation). Cleanup only READS originals (runtime.ts:455) and writes under `work/`. Backup zips the whole project dir except `backups/` (projectService.ts:691-713); restore validates DB integrity + required tables + original_path containment (validateRestoredProjectDb :769-826; RESTORE_REQUIRED_TABLES :753-762).

### 2.7 Stage-4 merge impact (`git diff ee4afb1..117589c --stat`)
`src/main/db/`: schema.sql and schema.ts **unchanged (0 lines)**; database.ts **+26** (migration runner only). `projectService.ts` **+126/−3**: font_profiles CRUD (:539-601), listJobEvents (:665-687), style-defaults merge on read (:323-327), 4-branch polygon CASE in upsertRegion (:444-473), delete interfaces (:343-371). importService.ts unchanged. (Out-of-scope but stat-verified: exportService.ts +245, runtime.ts +311, commandStack.ts +123 — Stage-4 typesetting work.) Net: the Stage-5 persistence substrate is unchanged by the merge except the migration runner; S5-005/S5-009 remain fully valid, S5-007 only partially.

## 3. Contradictions & Anomalies
1. **S5-007 is stale**: a migration runner now exists (database.ts:83-100) with an empty v2 entry — but new TABLES always reached existing DBs anyway via CREATE IF NOT EXISTS (:59); the true residual gap is COLUMNS, which no migration yet addresses.
2. **api_usage duality**: defined in the PROJECT schema (schema.sql:192-205) with zero project-DB readers/writers, while the live table is created ad-hoc in the APP db (ipc.ts:148-152) and is absent from APP_SCHEMA (database.ts:6-34) — a third schema source outside both mirrors.
3. **historyApply no-op reclassified**: it is now a documented design decision (ipc.ts:465-469), not an unfinished feature — Phase 05 should treat it as architecture to build ON (single renderer applier), not a bug to "fix" by adding a second main-side applier.
4. **Phantom clean layer**: the agent writes `layers` row `${pageId}:clean` (runtime.ts:474-479) that the renderer structurally refuses to render (bbox NULL) and that references no artifact — misleading DB state.
5. **FK enforcement asymmetry**: openAppDb sets `foreign_keys=ON` (database.ts:40) but openProjectDb does not; project-DB cascades depend on better-sqlite3's compile default (tests/unit/job-events-reader.test.ts:133).
6. HYPOTHESIS: cleanup's `readFileSync(page.originalPath)` at runtime.ts:455 has no isPathInside check (only export paths do) — consistent with S5-002's egress finding, but a DB-poisoned original_path could also steer cleanup READS outside the project.

## 4. Verdict for Phase 05+
**PASSED WITH DOCUMENTED LIMITATIONS** as the persistence substrate for FR-T5-005/FR-T5-013. Solid: WAL + tested SQLite-level crash recovery, import containment + sha256, backups with validated restore, forward-only migration runner, history durability. Missing for Stage 5: (1) zero candidate/accepted artifact tables and zero derived-artifact columns — every cleanup run is a single overwritten PNG + a bbox-NULL layers row; (2) mask rasters discarded (polygon JSON only) so MaskAsset/versions have nowhere to live; (3) no app-level crash reconciliation (stale 'running' jobs, orphaned work/clean files); (4) renderer sees originals only (EditorWorkspace.tsx:217-224) — the Candidate review/accept path must be built from scratch on both the file:// img and PageExportSpec.cleanBuffer; (5) pipeline writes no history, so undo of cleanup is impossible in either system. Phase-05 build order should be: candidate/artifact tables + pages.version columns via a real migration {to:3, sql:[...]}, artifact-path registry replacing file-existence probes (runtime.ts:801-806, ipc.ts:566-571), mask raster assets, then job reconciliation on open.


---

# P05-C08 — Security & Egress Containment

## 1. Scope & Method (≤6 lines)
Static audit on stage-5/ai-cleaning-redrawing @117589c (post-merge, tree clean; repo untouched).
Read in full: containment.ts, zipGuard.ts, runtime.ts, zenithAgent.ts, settingsService.ts, gateway.ts, ipc.ts, main.ts, errors.ts, inpaintPolicy.ts, providerRegistry.ts, secureStore.ts, openaiCompat/openrouter/mock, importService.ts, projectService restore, preload.ts, SettingsPage.tsx, index.html CSP. Grepped isPathInside/zod/sharp-limits/original_path writers; `git diff 0c229bb..HEAD` to isolate stage-4 drift. No code executed, no exploit attempted, no files modified.

## 2. Findings (file:line)

### 2.1 Egress-read map (AI-upload disk reads) — NONE contained at read time

| # | Site | What is read | Contained? | Sink |
|---|------|--------------|-----------|------|
| E1 | runtime.ts:246 | `page.originalPath` (path form) | NO isPathInside | gateway 'detection' |
| E2 | runtime.ts:297 | `page.originalPath` (path form) | NO | gateway 'ocr' |
| E3 | runtime.ts:455 | `readFileSync(page.originalPath)` | NO | gateway 'inpainting' as image.data (456-465) |
| E4 | runtime.ts:773 | `promises.readFile(page.originalPath)` | NO | gateway 'vision-qc' (770-778) |
| E5 | zenithAgent.ts:179 | `page.originalPath` (path form) | NO | gateway 'detection' (agent path) |
| L1 | runtime.ts:805 | `readFileSync(page.originalPath)` | NO | local export composite — NOT an upload |

Sink proof: openaiCompat.ts:218 `const input = img.data ? Buffer.from(img.data) : img.path!` — the provider itself opens the arbitrary path from disk via sharp, then uploads it as base64 (openaiCompat.ts:162,184).
**isPathInside call-site map (complete):** ipc.ts:561 (exportRun) and projectService.ts:809 (restore-validate) ONLY; assertExportContainment ipc.ts:545.
NFR-T5-003 "containment on every egress read": **not implemented — 0/5 egress reads checked**; even the pipeline 'export' step (runtime.ts:801-806) lacks the check that manual exportRun has (ipc.ts:561) — inconsistent twin paths.

**S5-002 PoC chain (renderer→IPC→runtime→read arbitrary path→upload):** last link verifiably present in code (uncontained read→upload), but the renderer cannot *inject* an arbitrary `originalPath` today: sole writers are import (path constructed inside projectDir, importService.ts:209-215) and restore (validated at projectService.ts:741-742→803-813, incl. symlink-aware realpath check containment.ts:15-44); no IPC channel writes `pages.original_path` (grep: schema+insert only; applyPageState touches layers/textBlocks/regions only, projectService.ts:394-419). **Verdict: chain OPEN structurally (no read-side defense; one write-side accident away), not directly exploitable from the renderer as-is.**

### 2.2 Pre-upload consent (S5-003)
ABSENT. No consent/retention/privacy UI anywhere in renderer (grep over src/renderer: only font-retention comments, fontLoader.ts:26-50).
SettingsPage.tsx:213-387 ProviderCard shows label, real-vs-mock badge (233), baseUrl/model chips (256-257), key entry (332-353) — provider-identity *display*, not a gate: nothing names endpoint/retention, nothing confirms before `pipelineRun` uploads pages. Mock warning banner exists (SettingsPage.tsx:110).

### 2.3 Budgets
settingsService.ts:8-9 `budgetUsd: null, maxRequestsPerRun: null` (lines unchanged from Phase-01; default = OFF ⇒ gateway.ts:59-67 assertBudget always passes ⇒ unlimited). Wired at ipc.ts:153-154; re-synced on settingsSet ipc.ts:227-228; NaN silently nulled ipc.ts:212-217. Budget is **per-runId** (gateway.ts:31, 45-52) — even when set, each job/agent run gets a fresh counter; no aggregate/global cap.
inpaintPolicy.ts:19-25 `perPageUsd $0.50 / perTileUsd $0.04` IS enforced at runtime.ts:432-454 (decideInpaint + spentUsd + break + 'inpaint-budget-capped' job event at 443-451) but on **synthetic estimates only** (1 region ≈ 1 tile, runtime.ts:434-439), never reconciled with gateway.recordUsage actual costs (gateway.ts:186-229) or provider pricing — policy money, not real money.

### 2.4 IPC input validation on cleanup channels
Zero zod/schema validation in src/main (grep: no zod/ajv; only JSON.parse of trusted strings).
pipelineRun ipc.ts:499-502 raw `req` (type-only; bogus pageIds → `page!` TypeError at runtime.ts:290,403). mask:apply-strokes ipc.ts:363-368 → engineDispatch.ts:213-227 → maskOps.ts:17-19 `new Uint8Array(width*height)` unclamped ⇒ **S5-011 renderer-driven OOM still OPEN**.
regionEdit ipc.ts:369-371 (structured switch, engineDispatch.ts:159+). agentCommand ipc.ts:517-530 (grammar router router.ts:35-53, safe); agentControl explicit allowlist ✓ ipc.ts:531-537; effectsValidate real validator ✓ ipc.ts:378-380.
settingsSet partial value-guards only (ipc.ts:212-226). importRun archive-ext allowlist ✓ ipc.ts:676-683, but arbitrary `source.path` = local-read primitive; projectRestore arbitrary zip-path read (ipc.ts:247-250).

### 2.5 Decode limits
Import-time only: importService.ts:16-24 (100MB / 12000px / 400MB archive / 2000 entries / 2GB declared) enforced at 193-202 via sharp metadata; zip bombs rejected pre-allocation zipGuard.ts:30-45 (importService.ts:127-133, projectService.ts:722-728). **No decode limit at egress read time**: openaiCompat.ts:219 sharp with no limitInputPixels/failOn (implicit sharp default 268MP); resize≤1536 (openaiCompat.ts:220) bounds only the uploaded payload. **No dimension validation on provider-returned images**: runtime.ts:467-473 writes `result.image` straight to work/clean PNG — S5-008 gap persists.

### 2.6 Local hardening baseline (P01 re-verified on current tree)
sandbox:true / contextIsolation:true / nodeIntegration:false — main.ts:56-59; navigation + window-open denied — main.ts:65-66. CSP meta index.html:6 `default-src 'self'; img-src 'self' file: data: blob:; style-src 'self' 'unsafe-inline'` (no connect-src ⇒ falls to 'self' ⇒ renderer network egress impossible; unsafe-inline styles = minor). Preload: allowlisted per-channel invokes, no wildcard (preload.ts:26-91). Zip-slip safeEntryName importService.ts:48-62 + restore entry check projectService.ts:734-738. redact() errors.ts:63-70 applied to gateway logs (ipc.ts:199-200, gateway.ts:228) and provider bodies (openaiCompat.ts:35,56); anti-injection system prompt openaiCompat.ts:168.
**Stage-4 merge added NOTHING to this security surface** — `git diff 0c229bb..HEAD` over security/ai/settings/main.ts = empty; runtime/ipc/zenithAgent/projectService diffs contain zero egress/containment changes, only line drift (207→246, 253→297, 411→455, 554→773, 583→805, zenithAgent 152→179; ipc mask handler 284-289→363; ipc.ts:561 & projectService.ts:809 unchanged).

### 2.7 Keys / secrets
key_ref-only in DB (providerRegistry.ts:57-58,129,136). SafeStorageVault: safeStorage encryption, 0600, refuses plaintext (ipc.ts:49-85, esp. 62-64); MemoryVault fallback (ipc.ts:104-109); DevFileVault plaintext 0600 only under ZENITH_DEV=1 (secureStore.ts:37-63).
api_usage schema has no key column (ipc.ts:148-152); job_events payloads carry only pageId/regionIds/costs/warnings (runtime.ts:415-419, 443-451, 728, 761).
baseUrl/kind change drops the stored key — anti-key-redirect (providerRegistry.ts:81-89).
HYPOTHESIS (minor): main.ts:106-108 uncaughtException prints raw stack unredacted; providerRegistry.ts:214-241 testConnection makes a real billed call bypassing gateway budget/usage accounting.

## 3. Contradictions & Anomalies
1. Sibling agent's "runtime.ts:805 = AI-egress" is a **local export read**, not an upload — corrected to L1; genuine egress reads are 246/297/455/773 (+ zenithAgent 179).
2. Freeze §2 row 11 "containment ABSENT" is now nuanced: write-side containment (restore projectService.ts:809; import by construction) blocks the classic PoC, but read-side NFR-T5-003 remains 0/5 — S5-002's literal wording ("uploaded uncontained") is still true at the read sites.
3. Twin export paths diverge: ipc.ts:561 checks containment, pipeline export runtime.ts:801-806 does not — same invariant, two enforcement levels.
4. Budget story is split-brain: gateway (real money, default null, per-run) vs inpaintPolicy (page cap enforced, but synthetic $0.04 estimates never reconciled with actual usage).
5. importRun/projectRestore accept arbitrary renderer-supplied *source* paths (read primitives) — contained on write, undocumented as an attack surface.

## 4. Verdict for Phase 05+
**Local hardening: SOLID and untouched by stage-4** (sandbox/CSP/zip/redaction/key_ref all re-verified with file:line).
**All four NFR-T5-003 egress gates are STILL ABSENT on the post-merge tree:**
(a) no isPathInside on any of the 5 AI-egress reads — S5-002 open as a defense-in-depth failure (renderer injection currently blocked only by write-side controls; any future channel that writes originalPath — e.g. Stage-5 candidate/mask persistence — reopens the full chain);
(b) no pre-upload consent / provider-endpoint / retention gate — S5-003 open;
(c) cleanup IPC channels unvalidated — S5-011 mask OOM and raw pipeline:run payload open;
(d) decode limits import-only (none at egress, none on provider responses); budgets default-OFF and per-run scoped.
Required before ANY real cloud upload in Stage 5: read-side isPathInside at E1-E5 (+ pipeline export L1); consent dialog naming provider/baseUrl/retention with explicit send confirmation; zod schemas + width/height clamps on mask/pipeline/agent channels; sharp limitInputPixels/failOn + response dimension validation; default-ON global (not per-run) budget.


---

# P05-C09 — Coordinate Systems & Compositing

## 1. Scope & Method (≤6 lines)
Static audit of the post-merge tree @117589c (stage-4 geometry merged in): imageService, exportService, offsetBridge, hitTest, bubbleShape, effectPad, pipeline/runtime, renderer canvas/zoom, schema + projectService/engineDispatch/maskOps/ai-contract cross-checks. Read/Grep/Git only; every claim below was read at the cited line. Line numbers are CURRENT-tree (drift vs Phase-01 noted where relevant).

## 2. Findings (file:line)

### 2.1 Coordinate-space inventory (live spaces)
| Space | Definition | Evidence |
|---|---|---|
| image/page-pixel | page.width×height from DB; regions.bbox, regions.polygon, layers.bbox, text box | schema.ts:22-23; runtime.ts:253-258; computeTextLayout.ts:73-82 |
| provider-detection % (0-100) | gateway DetectedRegion bbox; converted to px ONCE | runtime.ts:250-258 (P20/PL3-166 unification) |
| display/canvas (CSS px) | page-canvas sized page.width×zoom; `<img>` CSS-scaled | EditorWorkspace.tsx:209,217-224 |
| zoom scalar | default 0.6, clamp [0.08,4]; pure CSS multiply/divide | store.ts:196,446-447 |
| text-layout pen space | box-relative glyph/pen coords for hitTest/caret | hitTest.ts:64-66,289-357; effectPad.ts:194-199 (−bbox.x/−bbox.y shift) |
| text-offset spaces | stored vs logical/NFC offsets (digit policy + clusters) | offsetBridge.ts:35-52,60-84 |
| mask raster space | width×height grid, 0/255 single channel, image px | maskOps.ts:10-19,27-80 |
| provider space | InpaintRequest {image, maskPolygon(page px), crop?} | ai.ts:103-107; runtime.ts:456-464 |
| crop space | **DEAD** — `crop?: BBox` declared, zero producers/readers | ai.ts:106 (grep `.crop|crop:` = 0 hits) |

**Canonical domain in main = image-pixels everywhere: VERIFIED.** Region bbox px (runtime.ts:253-258), region/mask polygon px (maskOps.ts:528-539; engineDispatch.ts:260-276 persists stroke px), export text boxes px (ipc.ts:592-596; runtime.ts:815). Cleanup sends the FULL image + polygon (no crop math exists — runtime.ts:455-464).

### 2.2 Display↔image transforms & DPR
- Page-space inverse: `((e.clientX-rect.left)/zoom)|0` — EditorWorkspace.tsx:212-213 (P01's "ONE transform"; still page-level).
- Box-local inverse: `(clientX-left)/z`, `(clientY-top)/z` — TextLayerEditable.tsx:431-446,448-457 (zoom read at event time, :438,449).
- Forward multiply: bbox×zoom positioning — TextLayerEditable.tsx:959-965,988-990,1004-1007,1052; FxPreviewLayer.tsx:169-172. So P01's "ONE" is now **2 consistent inverse sites + many forward sites** (same /zoom semantics; no drift found).
- **DPR: still NONE** — grep `devicePixelRatio|getContext|drawImage|canvas.width` over src/renderer = 0 hits; image shown via CSS-scaled `<img src={file://originalPath}>` (EditorWorkspace.tsx:217-224). No canvas exists; P01's "no DPR handling" CONFIRMED post-merge.

### 2.3 Dimension guards (seed S5-008 re-verified — line drift)
- S5-008 cited exportService.ts:124-128; those lines are now the `fxWarnings` param of rasterizeTextLayer (stage-4 drift). The unguarded composite is **exportService.ts:252-264**: `base = spec.cleanBuffer ?? spec.originalBuffer` (:253), meta/w/h from base (:255-257), text layers rasterized at base dims and composited at {left:0,top:0} (:259-264). **No check that cleanBuffer dims == originalBuffer dims.**
- Provider-return path: runtime.ts:456-467 — `cleanBuffer = Buffer.from(result.image)` (:467) with **no dims/format/validity check**. Mock echoes input bytes (mock.ts:59-62) so today is latent-only; mock is the SOLE provider implementing `inpaint` (grep over providers/: only mock.ts:59).
- Every dims-mismatch corruption site: (1) runtime.ts:467 provider return; (2) runtime.ts:455+461-462 — sequential loop feeds resized cleanBuffer to the NEXT region whose maskPolygon is in ORIGINAL page px (compounding per region); (3) runtime.ts:469-473 clean PNG write; (4) exportService.ts:252-264 composite (spec.box from region.bbox in original px, ipc.ts:592-596); (5) **PSD exportService.ts:326-327,353-355** psd.width/height from ORIGINAL while flattened imageData (:332-346) and `clean` layer (:349) carry clean's dims → canvas/layer mismatch; (6) ipc.ts:566-571 clean read; (7) imageService.compose:27-35 (left/top, no validation).
- Only guards in src/main: combineMask throws on raster dims mismatch (maskOps.ts:187-189 — internal to mask buffers) and import decode limits (importService.ts:200). **decodeMeta/assertNonBlank/resize (imageService.ts:10,23,38) are ORPHANED** — only toPng/toJpg are imported (exportService.ts:35); the ready-made dims-check helper is never called on the clean/export chain.

### 2.4 Compositing chain (FR-T5-009 gap map)
Chain: exportPages:267 → composite:252-264 (base=clean??original; mapLimit 4; sharp `composite` default 'over' alpha blend; PNG) → png/jpg:283-290 · pdf (embedPng, page sized to image):291-302 · cbz/zip:303-322 · PSD:323-379 (layers original→clean→repairs→texts :347-371; fx separability :399-407; ensureAlpha :338-341,409-419). Checklist status: **dims ✗ · format ✗ (no mimeType check; toPng normalizes silently) · validity ~ (rasterizeTextLayer outcome.kind guard :134-155 covers text layers only) · target region ✗ · mask semantics ✗ (S5-004 polarity inversion still open per freeze) · protected regions ~ (locked-region export filter ipc.ts:576-579; cleanup skips locked runtime.ts:408) · neighbor comparison ✗ · out-of-scope check ✗ · difference view ✗ · no auto-accept ✗** — the pipeline auto-writes `work/clean/{pageId}.png` (runtime.ts:469-473) and export silently uses it as base (ipc.ts:571, runtime.ts:806): clean is auto-accepted by construction; no candidate/review semantics exist. Renderer never shows clean: EditorWorkspace.tsx:225-227 renders only blocks with layer.bbox, and the clean layer row has bbox NULL (runtime.ts:476-478).

### 2.5 Stage-4 geometry inventory (reusable for masks)
- **offsetBridge.ts:47-52** buildOffsetBridge; bridges *stored-text offsets ↔ logical/NFC offsets* (digit policy, grapheme clusters); toOriginal :60-65, toLogical :73-84, storedClusterStarts :87-98. 1-line: pure dual-text-space bridge (layout.ts:921-923 semantics). Mask reuse: not directly (1-D text-index geometry), but its pattern (pure @shared bridge, clamp-never-throw, one authoritative map) is the template for a mask display↔image bridge.
- **hitTest.ts:66-71** hitTest (layout x,y → logical offset) + :157-162 caretRectAt (offset→caret rect in layout coords). 1-line: point-in-TEXT-LINE (pen-space cluster cells :289-357, edge-snap :362-384). Mask reuse: no (not point-in-polygon); the reusable even-odd `pip()` lives in bubbleShape.ts:151-158.
- **bubbleShape.ts**: WritableShape :30-33; **classifyRegionShape :111-125** (region{bbox,polygon}→rect/ellipse/polygon; null/invalid⇒null); **validatePolygon :81-97** (≥3 finite verts, shoelace≠0, ≤512); **widthAtY :361-407** (box-relative writable interval at y — rect/ellipse-chord/polygon-scanline widest pair); bandInterval :413-439; inscribedPadding :446-464 (+raster :197-296, cache :299-316). 1-line: bubble-lobe writable-geometry from region polygons. Mask reuse: HIGH — polygon validation, scanline rasterization, even-odd tests, polygon↔bbox interplay are exactly Stage-5 mask primitives (units: page px per :38).
- **effectPad.ts**: effectPadOf :51-89 (effect-ink spread→per-side pad); mergePad :96-102; **counterTransform :115-144** (inverse rotate/scale about bbox center, T⁻¹); effectAwareQuad :155-173; effectAwareProfile :186-229 (box-relative shape + T⁻¹). 1-line: keeps geometry valid under rotation/scale by transforming the SHAPE, not the coordinates. Mask reuse: HIGH — the anchoring pattern (shape shifted relative to a stable bbox origin; transform inverted analytically) is precisely FR-T5-006 "stable under zoom/pan/resize" machinery.

### 2.6 Region/mask geometry today (Phase-01→now CHANGE confirmed)
- Schema: regions.polygon TEXT nullable (schema.ts:42); masks.polygon TEXT NOT NULL (schema.ts:104) — masks table has **no width/height, no image-version/hash anchor**; pages.hash exists (schema.ts:24) but nothing reads it for masks/candidates (grep imageVersion|page.hash = 0 hits).
- Producers: detection writes polygon = deriveDetectionPolygon(bbox) — **24-vertex ellipse, 0.98 shrink, page px** (runtime.ts:264-268; zenithAgent.ts:198; maskOps.ts:522-539) — landed in stage-4 P13 (commit 1378e2a "inscribed geometry + polygon storage"). Manual masks: applyMaskStrokes stores a polygon approximation; **raster is computed then discarded** (engineDispatch.ts:226-240, S5-005; strokes arrive via IPC in image px, width/height unvalidated — ipc.ts:363-368, S5-011).
- Consumers: classifyRegionShape at typesetting (runtime.ts:561,821; ipc.ts:605), cleanup maskPolygon prefers polygon over bbox (runtime.ts:461-462 with bboxToPolygon fallback :854-861).
- Lifecycle: upsertRegion CASE — locked⇒keep; new polygon⇒overwrite; **bbox edited without new polygon⇒polygon NULLed** ("absolute-px polygon rots out of place", projectService.ts:452-465). So polygons are real but SYNTHETIC (derived from bbox, not detection contours — maskOps.ts:515-521 documents the deferred upgrade).

## 3. Contradictions & Anomalies
1. P01 §2-row-8 "ONE display→image transform" — now two consistent inverse sites (EditorWorkspace.tsx:212-213; TextLayerEditable.tsx:445,456); same /zoom semantics, no conflict, but the singular claim is stale. "No DPR" remains true.
2. P01/S5-010 "polygons never produced (rect-only masks)" — **OBSOLETE**: polygons produced + consumed since stage-4 P13 (runtime.ts:268). However they are synthetic ellipses around bbox, so "real contour masks" remain future work.
3. S5-008 citation exportService.ts:124-128 — line drift; actual unguarded composite at :252-264 and an ADDITIONAL unguarded PSD path (:326-355) the seed didn't name.
4. FR-T5-009 "no auto-accept" vs current behavior: cleanup output is auto-persisted and auto-composited at export with zero review gate or candidate status — the non-destructive invariant holds only for the original FILE.
5. `InpaintRequest.crop?: BBox` (ai.ts:106) is dead — the freeze's "crop" space has no code behind it; region sends are full-image.
6. Doc drift: effectPad.ts:110 cites "bubbleShape.ts:341" for rect→polygon creation; no such code at that line (rect polygon is built in effectPad itself :129-132). Cosmetic only.
7. Mask raster guard exists (maskOps.ts:187-189 throws) yet the image compositing chain has none — the codebase knows the pattern but doesn't apply it where S5-008 bites.

## 4. Verdict for Phase 05+
Canonical image-pixel domain in main: **VERIFIED** (region bbox, polygons, mask strokes, export boxes all px; provider % converted once at runtime.ts:253-258). Renderer zoom is a clean scalar inverse; anchoring masks to image px is safe today, but Stage-5 MUST add: (a) dims+format validation at every provider return and composite site (runtime.ts:467; exportService.ts:252-264,326-355; ipc.ts:571) — reuse the orphaned decodeMeta (imageService.ts:10) rather than writing a new one; (b) mask anchoring to image version/hash — pages.hash exists unused; masks table lacks dims/version columns (schema.ts:98-106); (c) candidate store + review gate before clean enters the export base (kills the auto-accept anomaly); (d) mask raster persistence (engineDispatch discards it); (e) a DPR decision the moment any canvas-based mask UI is built (today CSS-only, zero DPR surface). Reuse directly: bubbleShape (validatePolygon/widthAtY/pip/scanline) and effectPad (counterTransform + bbox-relative anchoring) for mask geometry; offsetBridge only as an architectural pattern. Priority for the defect registry: S5-008 re-anchored at current lines + the unnamed PSD dims mismatch (new), mask-version anchoring gap (FR-T5-006), auto-accept violation (FR-T5-009).


---

# P05-C10 — Adversarial Re-Verification

## 1. Scope & Method (≤6 lines)
Independent static re-derivation of 11 claims for stage-5/ai-cleaning-redrawing @ 117589c (fresh clone, read-only). Tools: Read/Grep/rg over src/, tests/, docs/, package.json(+lock), and git (show/diff vs 1d89667, 0c229bb). No siblings' reports read; no npm/test/build executed; nothing modified. Line cites are CURRENT-tree lines; drift vs the freeze (authored at 0c229bb, pre-merge) is flagged explicitly.

## 2. Re-derivation verdicts

### 2.1 S5-001 core (mock identity passthrough; AI_CAPABILITY_MISSING)
mock.ts:59-63 `inpaint()`: `const data = req.image.data ?? new Uint8Array([0]); return { image: data, mimeType: req.image.mimeType ?? 'image/png', … warnings:['نتيجة وهمية — لم يتم تنظيف فعلي'] }` — returns the **SAME Uint8Array reference/bytes** as input (no copy; path-only refs yield a 1-byte placeholder, file never read). Gateway: no enabled provider ⇒ `AI_CAPABILITY_MISSING` (gateway.ts:99); real provider lacking the method ⇒ same throw (gateway.ts:106-107). openaiCompat implements only translate/analyze/detect (openaiCompat.ts:93-208); openrouter merely wraps it (openrouter.ts:25-33); mock is the sole inpaint impl, inserted `enabled=0, production=0` (providerRegistry.ts:52-61) and nothing auto-enables it (`devMockProvider` setting is dead config — no consumer in src/main). Cleanup consumer: runtime.ts:455-467. **CONFIRMED** — evidence mock.ts:59-63, gateway.ts:99/107, openaiCompat.ts:93-208, providerRegistry.ts:52-61.

### 2.2 Orphan census (maskOps)
Current truth: **21 exported functions / 3 with direct production callers / 18 orphaned**. Production-consumed: `createMask` (engineDispatch.ts:226), `applyStrokes` (engineDispatch.ts:227, reachable via IPC mask:apply-strokes ipc.ts:363-368), `deriveDetectionPolygon` (runtime.ts:268; zenithAgent.ts:198). Of the 18 orphans, 8 are internal helpers of applyStrokes (cloneMask, stampCircle/Stroke/Rect/Ellipse/Polygon, magicWand, combineMask — production-reachable transitively); **10 fully unreachable**: invertMask, morphBox, countMaskPixels, maskToPng, pngToRgba, analyzeFlatFill, planInpaintTiles (comment-only mention, inpaintPolicy.ts:42), coverageRatio, associateRegionsToBubbles, extractBubbleRegion. Phase-01's "12/15" matched the pre-merge file (17 exported fns at 0c229bb — `git show 0c229bb:…maskOps.ts`); the stage-4 merge added deriveDetectionPolygon + 3 migrated regionOps fns (maskOps.ts:419-421). **CORRECTED** — 21/3/18 today; "3 consumed" was right, the denominator and the unreachable-set were not.

### 2.3 Mask polarity (S5-004)
Contract comment: maskOps.ts:13 `/** 0 = خارج القناع، 255 = داخل — قناة واحدة */` (MaskBuffer.data). Encoder maskOps.ts:295-307: RGB=255(white), **alpha = m.data[i]** ⇒ inside-mask pixels are alpha=255 (opaque) = repaint region. OpenAI images/edits semantics: alpha=0 (transparent) = edit area. Same PNG fed untranslated ⇒ OpenAI inpaints the **complement**. **CONFIRMED** — maskOps.ts:13 + 295-307 (line cite in freeze still exact).

### 2.4 S5-002 egress containment
Every AI-upload read of originalPath, none contained: runtime.ts:246 (detection, `image:{path}`), :297 (ocr, path), :455→:459 (inpainting, `readFileSync(page.originalPath)`→data), :773 (vision-qc, `promises.readFile(originalPath)`→data); zenithAgent.ts:179 (detection, path). `isPathInside` appears ONLY at ipc.ts:561 (manual export:run) and projectService.ts:802-815 (restore-time `UNSAFE_BACKUP_DB:PATH_ESCAPE`) — zero on AI paths (rg over src/). Chain still open: poisoned `pages.original_path` + real vision provider ⇒ openaiCompat.ts:218 `sharp(img.path)` → base64 upload. Lines drifted from freeze (207/253/411/554/583; agent 152→179). **CONFIRMED** (still open; adjacent: pipeline export step reads originalPath at runtime.ts:801-806 with no check either, though output stays in-project).

### 2.5 S5-003 budgets
settingsService.ts:8-9 `budgetUsd: null, maxRequestsPerRun: null` (defaults). Enforced: gateway.ts:59-67 `assertBudget` (both caps only `!== null`), invoked before resolve (gateway.ts:94) and per attempt (:120). Wired at ipc.ts:154 (startup) and :228 (settings:set). **null ⇒ both caps skipped = unlimited** per runId (in-memory counters, gateway.ts:31/45-52; usage persisted to api_usage). Nuance: cleanup has a separate hard-coded page cap (inpaintPolicy.ts:19-25 `perPageUsd:0.5/perTileUsd:0.04`, enforced runtime.ts:432-454); global gateway budget still default-OFF; no pre-upload consent anywhere (rg 'consent|موافقة' → only an i18n autonomy label, i18n/index.ts:162). **CONFIRMED**.

### 2.6 S5-005 artifacts
Cleanup writes `join(dirname(originalPath),'..','..','work','clean', pageId+'.png')` — runtime.ts:470-473 `writeFileSync(out, cleanBuffer)` **overwritten every run**, plus layer-row upsert `${pageId}:clean` (:474-479). schema.sql = **20 tables**: project_state, chapters, pages, bubbles, regions, layers, text_blocks, ocr_results, translations, masks, characters, glossary, story_context, font_profiles, history, jobs, job_events, agent_decisions, export_jobs, api_usage — **no candidate/artifact/cleanup store**; masks stores polygon only (schema.sql:95-103); mask raster built then discarded (engineDispatch.ts:226-231, persists polygon approx only); renderer never displays the clean image (only `includeCleanLayer:true` export flag, store.ts:501; clean layers have bbox=NULL → not rendered, TextLayerEditable.tsx:949). **CONFIRMED** (freeze cite runtime.ts:428-429 → now 469-473).

### 2.7 S5-006 renderer channels
rg census over src/renderer of every `api.<method>` call: **6 cleaning-relevant channels with ZERO renderer callers**: maskApplyStrokes('mask:apply-strokes'), regionEdit, pipelineRun, pipelineControl, jobsList, historyApply; additionally zero: layerDelete, regionDelete, pageDelete, chapterDelete, textExport, textImportFile, contextEstimateTokens, agentState. Store holds `masks: Mask[]` (store.ts:41, set at :308 from pageGet) but no mask/selection/cleanup/review UI; `pageUpdateState` persists {layers,textBlocks,regions} — **masks omitted** (store.ts:106). Pipelines reachable only indirectly via agentCommand (1 caller, AgentDashboard). **CONFIRMED** — freeze's "6 channels" count exactly reproduced; cite store.ts:35/70-74 now maps to the interface block (state fields/methods w/o mask ops).

### 2.8 S5-007 migrations
**A migration runner EXISTS now**: database.ts:83-88 `PROJECT_MIGRATIONS` (ascending `user_version`, transactional, no-downgrade — delivered by stage-4 PHASE 10) + runProjectMigrations (:90-100), invoked from openProjectDb (:73) after `db.exec(schemaSql)` (:59, CREATE TABLE IF NOT EXISTS ⇒ new tables reach existing DBs at open). Chain currently holds one empty migration `{to:2,sql:[]}`. Freeze's "no migration runner (database.ts:59,70-72)" was true at 0c229bb (`git show 0c229bb:…database.ts` — no matches) but is **REFUTED** on this tree; FR-T5-005 "a migration runner must be built — none exists" and gate row 10's "no migration runner" are stale — extend the existing chain instead.

### 2.9 NFR-T5-004 dependency audit
package.json runtime deps (11): @cto.af/linebreak (UAX#14 line breaking), ag-psd (PSD export), better-sqlite3 (storage), bidi-js (BiDi/RTL), fflate (zip import/backup), harfbuzzjs (WASM shaping), pdf-lib (PDF export), react+react-dom (UI), sharp (libvips raster — traditional image processing, not AI), zustand (state). Dev (13): @types/*, electron, electron-builder, esbuild, eslint, jsdom, prettier, typescript, typescript-eslint, vitest. Lock scan (529 entries; 321 root names): **zero** onnx/tensorflow/torch/transformers/xenova/opencv/llama/whisper/safetensors (only false-positive name matches html-encoding-sniffer, xml-name-validator — jsdom). No postinstall/preinstall/prepare; scripts/*.mjs contain no URLs (only SVG xmlns strings) ⇒ no model-weight downloads. **CONFIRMED — "zero local AI" policy holds.**

### 2.10 Merge integrity (117589c)
`git show --stat 117589c` tail: "205 files changed, 51079 insertions(+), 1010 deletions(-)" (the full stage-4 tree arriving). Parents: ee4afb1 + 1d89667 (true 2-parent merge). **`git diff --stat 1d89667 117589c -- src/ tests/ package.json package-lock.json` = EMPTY** (exit 0, zero output) ⇒ src/tests/package files byte-identical to main@1d89667. Full `git diff --stat 1d89667 117589c` = **10 files, +1239/−1**: `.github/workflows/windows-build.yml` (+2/−1 — adds `'stage-5/**'` push trigger, satisfying binding condition 2) + 9 docs-only files (docs/stage-05/** incl. requirements-freeze, acceptance-matrix, prerequisites, audit/*, agents/phase-01+02 reports; docs/PROGRESS/STAGE_05_PROGRESS.md). **CONFIRMED** — merge integrated stage-4's tree exactly; stage-5 side is docs + one CI trigger line; no code authored on stage-5 in this commit.

### 2.11 Claim-hunt (freeze §2/§5 vs current tree)
Stale/shifted (beyond line drift): (a) **S5-007 + FR-T5-005 + gate rows 2/10** — refuted above; stage-04 acceptance now EXISTS in-tree (STAGE_4_FINAL_REPORT.md, PR#4 merged at 1d89667), so §2 row 2 "FAILED-INCOMPLETE", row 3 "242/242 tests" (now 102 test files), S5-012 "27 OPEN defects", and "no crash recovery" (WAL crash-recovery tests now in tests/integration/persistence-soundness.test.ts:6-13) are all superseded by the accepted baseline the merge deliberately integrated. (b) **S5-010 first half CORRECTED**: region polygons ARE now produced — synthetic 24-vertex ellipses at detection (runtime.ts:268, zenithAgent.ts:198; DETECTION_POLYGON_VERTICES/SHRINK maskOps.ts:522-523); bubbles still NEVER produced (no INSERT INTO bubbles anywhere in src/); second half CONFIRMED (openaiCompat.ts:195 `` id: `${cfg.id}-det-${i}` `` — index-based, unstable). (c) Gate row 5 "rect-only masks": cleanup actually sends `maskPolygon` (runtime.ts:461-462, region polygon if ≥3 pts else bboxToPolygon) — but no raster mask is ever transmitted (InpaintRequest = image+maskPolygon+crop only, ai.ts:103-107 — row 7's "lacks prompt/maskPng" CONFIRMED). Everything else re-verified unchanged: rows 4/6/7/8/9/11 and S5-001..006, S5-008 (dimension guard absent — exportService.ts:253-264 takes dims from `cleanBuffer ?? originalBuffer` with no cross-check), S5-009 (historyApply no-op ipc.ts:464-470 — comment-only handler; cleanup case runtime.ts:401-483 calls no addHistory), S5-011 (ipc.ts:363-368 passes unvalidated width/height → `createMask(w,h)` = `new Uint8Array(w*h)`). Row 1 (remote repo state) is not re-derivable offline — out of static scope, not disputed.

## 3. Binding conditions (claims that fail)
1. **Rewrite S5-007/FR-T5-005 and gate row 10** before implementation planning: the migration runner exists (database.ts:83-100); new tables/columns must ride `PROJECT_MIGRATIONS` + schema.sql, not a new runner.
2. **Re-scope S5-010**: "polygons never produced" is false today (synthetic detection polygons); the live defects are: no raster-mask transmission, bubbles never produced, provider region-IDs unstable.
3. **Re-baseline the orphan census** (21 exported / 3 production-called / 18 orphaned; 10 transitively unreachable) and the freeze's line cites (runtime 207/253/411/554/583→246/297/455/773(+801-806); zenithAgent 152→179; runtime 428-429→469-473; ipc 284-289→363-368, 375-377→464-470).
4. Freeze §2 row 2 / §2 "IMPLEMENTATION GATE: BLOCKED" is superseded by the in-tree accepted Stage-04 baseline — stage-5 docs should record the unblocking (the merge commit does; requirements-freeze.md text does not).

## 4. Overall verdict
8 of 11 items CONFIRMED (1,3,4,5,6,7,9,10), 1 CORRECTED (2 — census 21/3/18), 1 REFUTED (8 — migration runner exists), and claim-hunt (11) mixed: the S5 seed register is substantively accurate for the merged tree except S5-007 (refuted), half of S5-010 (corrected), and the stage-04-status premises (superseded by the accepted baseline). The merge is provably docs-only vs main (empty src/tests/package diff); the "zero local AI" policy is airtight; the highest-value open risks for Stage-5 phases remain S5-001 (mock passthrough/no real inpaint provider), S5-002 (uncontained AI egress), S5-005 (no candidate store, clean PNG overwrite), and S5-006 (zero renderer callers on all cleaning channels).

## 5. Key commands actually run (reproducibility)
- `git show --stat 117589c | tail -6`; `git diff --stat 1d89667 117589c -- src/ tests/ package.json package-lock.json` (EMPTY); `git diff --stat 1d89667 117589c | tail -4` (10 files, +1239/−1).
- `git show 0c229bb:src/main/services/editor/maskOps.ts | rg "^export …"` (17 fns then vs 21 now); `git show 0c229bb:src/main/db/database.ts | rg runProjectMigrations` (no match ⇒ runner absent at freeze).
- Per-function census: `rg -n "\b<fn>\b" src/ --glob '!…maskOps.ts'` for all 21 exports; renderer census: `rg -n "\.<method>\b" src/renderer/` for all 29 ZenithApi methods.
- Lock audit: node one-liner over package-lock.json `packages` keys (529 entries) with AI-package regex; `rg -n -i "https?://" scripts/` (no network fetches); `rg "postinstall|preinstall|prepare" package.json` (none).
- Repo untouched: `git status` clean at 117589c throughout; no file under fresh-clone-s5 modified.


---

