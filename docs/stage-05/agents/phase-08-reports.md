# STAGE 05 — PHASE 08: VERBATIM SUBAGENT REPORTS (P08-G01..G10)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Panel executed 2026-11-10 over fresh-clone-s5p06 @ `2f65959` (branch stage-5/ai-cleaning-redrawing, clean tree, remote ≡ local). Ten REAL independent Task-tool subagents in FOUR waves per the owner's standing directive: G01..G05 parallel read-only forensics/design → G06 shared contract ∥ G07 engine implementation → G08 unit tests ∥ G09 integration+golden tests → G10 adversarial + full battery. The Main Agent was coordinator, central verifier (both new modules read line-by-line), sole committer — and personally applied central fixes 08-11 (Porter-Duff) and 08-12 (GOLD1+UV1..UV3) with direct-probe proofs.

Infra honesty: all ten agents landed on first launch (no subagent-infra 500s this phase — unlike P07's F02/F04). Every agent operated under a strict read budget (explicit file:line ranges; large fixtures and sibling archives forbidden — the E08 lesson). Findings-vs-hypotheses discipline with UV flags held throughout; the two highest-value honesty events: G07 implemented the coordinator's own flawed Porter-Duff formula faithfully and flagged it (→ adjudication 08-11), and G10's differential fuzz found a genuine totality defect (GOLD1, fractional hue → adjudication 08-12).

---

## G01 — FR-T5-008 implementation-inventory design (read-only)

All budgeted reads completed (4 files/sections + 2 directory listings for path verification only — no node_modules, no fixtures, no archives). Findings below are separated from hypotheses; every load-bearing claim carries a `file:line` citation.

**Grounded base facts:** FR-T5-008 text = 10 verbs, "deterministic; zero network" (`requirements-freeze.md:53`); traditional local processing is allowed and NOT local AI (`requirements-freeze.md:21`); NFR-T5-002 = identical inputs+settings+engine version → identical results (`requirements-freeze.md:66`). Sharp 0.35.5/libvips 8.18.7 vendored & verified; per-verb feasibility split already centrally verified in `reference-analysis.md:76–85`.

### 1. VERB TABLE (pure: bytes+params in → bytes out)

| Verb | Function | Types (in → out) | Route | Determinism |
|---|---|---|---|---|
| solid fill | `applySolidFill` | `(pngBytes, maskPng, color{r,g,b}) → pngBytes` | sharp: solid raw canvas + mask-alpha composite (`reference-analysis.md:80`) | byte-stable empirically; pin sharp+vips |
| sampled fill | `applySampledFill` | `(pngBytes, maskPng, sample{x,y} \| fillColor) → pngBytes` | same as solid; color = point sample or `analyzeFlatFill` median (`maskOps.ts:373–381`) | byte-stable; sample coords in params |
| gradient fill | `applyGradientFill` | `(pngBytes, maskPng, {from,to,ptA,ptB}) → pngBytes` | **raw-buffer bit-exact lerp** (`reference-analysis.md:81`), re-encode via `png()` (bridge precedent `maskOps.ts:295–307`) | bit-exact math; encode pinned |
| local color correction | `applyColorCorrection` | `(pngBytes, {modulate\|linear\|tint}, maskPng?) → pngBytes` | sharp `modulate/linear/tint`; masked variant = correct-then-`maskedBlend` (`reference-analysis.md:80`) | byte-stable; pin |
| alpha compositing | `compositeRgba` | `(basePng, overPng, {left,top,opacity}) → pngBytes` | sharp `composite` blend 'over' (`reference-analysis.md:80`) | byte-stable; pin |
| edge blending | `blendEdges` | `(basePng, patchPng, maskPng, {featherRadius}) → pngBytes` | blur on mask alpha + composite (`reference-analysis.md:80`) | byte-stable; pin |
| basic clone | `cloneStamp` | `(pngBytes, {srcX,srcY,w,h,dstX,dstY,maskPng?}) → pngBytes` | sharp `extract`+`composite` (`reference-analysis.md:80`) | byte-stable; pin |
| masked blending | `maskedBlend` | `(basePng, patchPng, maskPng, {featherRadius=0}) → pngBytes` | composite dest-in + over (`reference-analysis.md:80`) | byte-stable; pin |
| region crop | `cropRegion` | `(pngBytes, BBox) → pngBytes` | sharp `extract`; BBox type exists (`maskOps.ts:7`) | byte-stable; pin |
| patching | `applyPatches` | `(basePng, orderedPatch[]) → pngBytes` | ordered sharp `composite[]` (`reference-analysis.md:80`) | array order = pinned order; byte-stable |

Pinning = exact sharp pin + `sharp.versions.vips` assertion + golden byte-hash tests (`reference-analysis.md:84`); cross-version byte-stability is **not** documented — that is why every sharp-routed verb is "needs pinning", only pure-JS math is unconditionally bit-exact.

### 2. MODULE LAYOUT

- `src/shared/cleaning/traditional.ts` — **NEW**: pure types — `TraditionalOpInput` discriminated union mirroring the P07 `MaskEditInput` shape precedent (`maskEditor.ts:33–42`), param validation (dims/ranges, house style per `maskStrokes`/`validation.ts` existence in `src/shared/cleaning/`), `TRADITIONAL_ENGINE_VERSION` constant. No sharp, no Node APIs.
- `src/main/services/cleaning/traditionalEngine.ts` — **NEW**: the 10 pure async functions + thin `runTraditionalOp(unionInput, pngBytes)` dispatcher + `assertDeterministicEngine()` (vips assertion). Reuses `maskToPng`/`pngToRgba` bridges (`maskOps.ts:295–314`). Precedent: engine code lives in `src/main/services/cleaning/` (`maskEditor.ts`, `cleanupStore.ts` confirmed by LS).
- `src/main/services/editor/maskOps.ts` — **UNTOUCHED substrate**, imported (A10: wire orphaned substrate, `reference-analysis.md:74`).

**Explicitly OUT:** UI wiring (renderer has zero mask/review UI today, `requirements-freeze.md:83`); new IPC channels; DB/file writes inside the engine — all persistence via store, per the P07 discipline "engine never opens/closes DB or writes files itself" (`maskEditor.ts:4–6`); new dependencies (sharp already vendored, `reference-analysis.md:78`); any gateway import (0-network, `maskOps.ts:5` header rule "traditional paths never call any API").

### 3. FLAT-FILL GATE (A4)

Split into **decision** vs **applier**, both in Phase 08:
- **Analyzer (exists):** `analyzeFlatFill` samples the background *ring* (outside mask, inside bbox — the P20/PL3-167 fix, `maskOps.ts:334–366`), returns `{isFlat, fillColor(median), std, coverage}` (`maskOps.ts:318–323, 373–381`) with a single uniform `maxStd=10` (`maskOps.ts:329–333`).
- **Adaptive branch (missing, `reference-analysis.md:28`):** new pure decision fn `decideFlatFill(image, mask)` wrapping the analyzer: compute per-channel stds → **thresh = 7 if std(std_rgb) > 1 else 10** (`reference-analysis.md:27`). Cleanest: extend `FlatFillAnalysis` with optional `perChannelStd` (additive, non-breaking) rather than duplicating the sampling loop. BT's Canny 70/140 contour (`reference-analysis.md:27`) is **not ported** — Zenith masks already come from stamps/region geometry (`maskOps.ts:27–115`; derivation constants were A1/P06-07, `reference-analysis.md:65`). Gate = decision layer inside the engine module; **applier** = `applySolidFill/applySampledFill` executing the analyzer's `fillColor` under the mask. Decision + applier together close the §1.3 gap ("applier missing", `reference-analysis.md:28`).

### 4. BOUNDARY vs FR-T5-009 / FR-T5-010

Phase 08 = **engine substrate only**. FR-T5-009 (`requirements-freeze.md:54`) will later orchestrate `compositeRgba`/`maskedBlend`/`cropRegion` inside its merge checklist (dims/format/mask-semantics/protected-region checks) — the checklist/acceptance flow is NOT Phase 08. FR-T5-010 (`requirements-freeze.md:55`) maps its tools onto these primitives: clone→`cloneStamp`, local fill/color sampling→`applySolidFill`/`applySampledFill`, patch replacement→`applyPatches`, region restore→`cropRegion`+compositing — but tool state machines, stroke accumulation, preview/undo wiring are later phases (A9: manual repair is greenfield, `reference-analysis.md:73`). A6 bubble fill (`reference-analysis.md:70`) will orchestrate gate+applier in the FR-T5-002 phase.

### 5. RISKS / UNVERIFIED (UV — no fabrication)

- **UV-1:** Acceptance row 9's text ("tests + architecture/non-destructive-pipeline.md") is from the orchestrator brief; acceptance matrix not read (out of budget).
- **UV-2:** Sharp op signatures taken from `reference-analysis.md:80–84` (P05-D07, centrally verified *there*); I did not open sharp docs/node_modules.
- **UV-3:** Contents of `cleanupStore.ts`, `model.ts`, `validation.ts`, `geometry.ts`, `providerSpace.ts` unknown beyond imports at `maskEditor.ts:12–17` (LS only); new filenames assumed collision-free (absent from LS listings).
- **UV-4:** Implementation-gate lifting: freeze said BLOCKED (`requirements-freeze.md:42`) yet P06/P07 wrote engine code (`maskEditor.ts:1` "STAGE 05 PHASE 07") — the lifting decision itself is outside my reads.
- **UV-5:** PNG byte-stability across platforms/zlib versions — empirically byte-identical only (`reference-analysis.md:84`); hence "needs pinning" everywhere sharp encodes.
- **Hypothesis (not finding):** image param shape `{width,height,rgba}` is the house style (`maskOps.ts:118–120, 309–314`), so the engine should accept PNG bytes and convert internally via existing bridges.

**Next actions for the implementer:** create the two new files, extend `FlatFillAnalysis` additively, write unit tests asserting 0 gateway calls (no `AiGateway` import in the engine graph) + golden byte-hash fixtures under sharp/vips pin.

---

## G02 — maskOps substrate census (read-only)

Both budgeted files read in full; caller verification done via targeted greps only (no other file reads). All claims below cite `maskOps.ts` unless noted.

### 1. CENSUS — 21 exported functions (maskOps.ts, 539 lines)

Caller status verified at HEAD 2f65959: live = engineDispatch.ts:25 (`createMask`, `applyStrokes`; called :226-227; engineDispatch itself wired via ipc.ts:26 + zenithAgent.ts:23) and runtime.ts:268 / zenithAgent.ts:198 (`deriveDetectionPolygon`). maskEditor.ts:19-26 imports 8 more functions (applyStrokes/cloneMask/combineMask/createMask/invertMask/maskToPng/morphBox/pngToRgba) **but has zero importers itself** (grep: no matches) → dead module; its calls don't count. This reconciles the binding "18 orphaned" fact. "Trans-live" = orphaned as export but reachable via applyStrokes (maskOps.ts:252-291).

| # | Function · line | Callers | Essence | Phase-08 disposition |
|---|---|---|---|---|
| 1 | createMask ·17 | engineDispatch:226 | w×h zeroed Uint8 | REUSE-AS-IS — substrate for every op |
| 2 | cloneMask ·21 | trans-live (:258) | deep copy | REUSE — non-destructive ops |
| 3 | stampCircle ·27 | trans-live (:47,57) | disc rasterizer | REUSE — brush atom |
| 4 | stampStroke ·44 | trans-live (:264) | connected discs, gapless | REUSE |
| 5 | stampRect ·62 | trans-live (:269) | rect fill | REUSE — region-crop/fill rect |
| 6 | stampEllipse ·72 | trans-live (:272) | ellipse fill | REUSE |
| 7 | stampPolygon ·91 | trans-live (:276) | scanline even-odd | REUSE — rasterize bubble polygons |
| 8 | magicWand ·118 | trans-live (:279, tol 24) | scanline flood on RGB dist² | REUSE-WITH-TESTS — sampled-fill seed selection (tested :48-63) |
| 9 | combineMask ·186 | trans-live | merge/subtract/replace | REUSE — masked blending; no `intersect` op (minor EXTEND if needed) |
| 10 | invertMask ·198 | orphan | flip 0/255 | REUSE-WITH-TESTS — protect-outside semantics |
| 11 | morphBox ·204 | orphan | separable box dilate/erode, OpenCV borders (:207-211) | REUSE-WITH-TESTS — edge-blend rings (§4) |
| 12 | countMaskPixels ·244 | orphan (used by :351) | popcount | REUSE — gating/metrics |
| 13 | applyStrokes ·252 | engineDispatch:227 | unified stroke pipeline | REUSE-AS-IS — interactive mask authoring |
| 14 | maskToPng ·295 | orphan (dead maskEditor:457) | mask→PNG alpha | REUSE-WITH-TESTS — serialization continuity (tested :169-178) |
| 15 | pngToRgba ·309 | orphan (dead maskEditor:162,206) | PNG→RGBA | REUSE — page decode; note: returns RGBA, **not** MaskBuffer |
| 16 | analyzeFlatFill ·329 | orphan | flat-cavity analyzer | **EXTEND** — adaptive branch (§2) |
| 17 | planInpaintTiles ·390 | orphan (comment-only ref inpaintPolicy.ts:42) | cloud tiling, richest-first (:415) | NOT Phase-08 (cloud path); optional chunking reuse |
| 18 | coverageRatio ·431 | orphan | bbox∩region/regionArea | REUSE-WITH-TESTS — region scoping |
| 19 | associateRegionsToBubbles ·444 | orphan | regionId→bubbleId, minCoverage 0.4, locked wins (:452-454) | REUSE-WITH-TESTS — scope ops per bubble |
| 20 | extractBubbleRegion ·467 | orphan | flood→rect polygon, ≥32 px (:506) | REUSE-WITH-TESTS — bubble-fill seed→polygon |
| 21 | deriveDetectionPolygon ·528 | runtime:268, zenithAgent:198 | 24-vertex ×0.98 ellipse | REUSE-AS-IS (consts :522-523 ride along) |

**NEW siblings required** (no current export): fill applier (`applyFlatFill`), `maskFromPng` (decode PNG alpha→MaskBuffer — round-trip is asymmetric today), gradient fill, local color correction, clone, edge-blend feather, region crop — all buildable on MaskBuffer.

### 2. analyzeFlatFill deep read (329-382)

Uniform branch: computes mask bbox (337-350); samples **background** = inside bbox, outside mask (`mask.data===0`, :359) — the P20/PL3-167 semantic fix (:334-336); rejects <16 samples (:368); per-channel **medians** mr/mg/mb (:369-375); pooled `std = sqrt(Σ((r-mr)²+(g-mg)²+(b-mb)²)/(n·3))` (:376-380); returns `{isFlat: std < maxStd, fillColor:{r,g,b}, std, coverage: n_samples/maskPixels}` (:381), maxStd default 10 (:332). Comparison is strict `<`.
**For BT A4 adaptive**: needs per-channel stds (std_r/std_g/std_b — currently only pooled), then `std(std_rgb)` over the 3; `thresh = std(std_rgb) > 1 ? 7 : 10`. Exact outer-std formula unverifiable (UV). **Applier must consume** `isFlat`, `fillColor` (median RGB), the mask, and the image — repaint mask∩image with fillColor via alpha compositing; `coverage` gates reliability.

### 3. MaskBuffer format (10-15)

`{width, height, data: Uint8Array(w·h)}` — **1 byte/pixel, single channel, row-major** (index `y*width+x` throughout, e.g. :38, :145). Writers emit only 0/255 (binary today), but the type tolerates 0-255 → soft/feathered masks are representable. Alpha semantics: 255 = repaint (shared/contracts/cleaning.ts:10 'alpha255-repaint'). maskToPng (295-307) expands to RGBA {255,255,255,maskByte} → sharp raw→PNG (:305); pngToRgba (309-314) decodes via `ensureAlpha().raw()` returning RGBA — **no inverse MaskBuffer decoder exists**.

### 4. Morphology decision

**Recommendation: keep morphBox for Phase-08.** Rationale: tested (:86-94), pure/deterministic, OpenCV-parity borders (:207-211), in-place (:240-241), zero sharp coupling (sharp only lazily imported for PNG :296, :311). Edge-blend rings = `dilate(r) − erode(r)` via morphBox+combineMask — exact and synchronous. Use sharp native dilate/erode/boolean only if profiling shows pain on ≥4K pages with radius ≥5 (C-speed wins), accepting raw-buffer round-trips and border-semantics divergence (unverified — UV). The zero-API rule (:5) is satisfied either way.

### 5. magicWand + region ops → engine paths

- **Sampled fill**: magicWand (tolerance = squared RGB distance ≤ tol²·3, :132/:181) selects the seed region.
- **Bubble fill**: extractBubbleRegion → polygon → stampPolygon rasterize → analyzeFlatFill → (new) applier.
- **Region crop / masked blending scoping**: coverageRatio + associateRegionsToBubbles bind regions→bubbles (locked user decisions respected :452-454); deriveDetectionPolygon/stampPolygon provide the geometry.

### 6. Hypotheses / UV

1. BT A4 exact `std(std_rgb)` definition (population vs sample; mean vs median centers) — BT doc outside budget.
2. Fill applier's precise BT contract (coverage gating, alpha mode) — inferred from FlatFillAnalysis (:318-323) only.
3. sharp 0.35.5 native dilate/erode border behavior & radius limits on 1-channel raw — not benchmarked (read-only).
4. runtime.ts reachability assumed from pipeline wiring — not fully traced.
5. deriveDetectionPolygon's direct tests live elsewhere (not in l2-mask-ops.test.ts imports :4-22) — unverified.
6. Design hypothesis: `combineMask` 'intersect' may be needed for edge-blend ring construction (currently expressible via erode+subtract).

---

## G03 — store/engine integration design (read-only)

All four budgeted reads are complete (cleanupStore.ts 41-130/276-360/401-533/595-660; maskEditor.ts 288-505; mask-editing.md §1-§9 header region). Here is the G03 design report.

### 1. Pure-engine boundary: decoded buffers in, bytes+metadata out — path-free

The P07 precedent is **two-layer**, and the boundary line is visible in `applyMaskEdit`:
- **Raster layer (pure-ish)**: ops like `applyStrokes`/`combineMask`/`morphBox` consume decoded `MaskBuffer`s. `applyStrokes` "returns a fresh store (works on a copy)" (maskEditor.ts:360-361); `decodeBinaryRaster` decodes the stored asset "into a **new** MaskBuffer" (maskEditor.ts:339-340). Some ops mutate that fresh copy in place (`invertMask` buf, maskEditor.ts:372) — purity holds at pipeline level, not per-function.
- **Orchestration layer (path/db-aware)**: `applyMaskEdit(db, projectDir, documentId, edit, opts)` (maskEditor.ts:321-327) loads the doc anchor (maskEditor.ts:329-332), reads the anchored original **read-only** for wand via `loadWandImage(db, projectDir, docRow.pageId)` threaded as the 4th arg to `applyStrokes` (maskEditor.ts:358-361; doc §6: read-only `pngToRgba`, fix 07-8).

**Recommendation**: Phase-08 engine functions take `(decoded source RGBA {width,height,data}, decoded mask raster at identical dims, params)` → `(result RGBA/PNG bytes + metadata {affectedPx, opId, params echo})`. No `db`, no `projectDir`, no paths. Rationale: (a) P07 already funnels paths→buffers *before* raster ops — paths never reach the math; (b) the 07-8 absolute/relative path bug (doc §6) is precisely the bug class a path-free engine eliminates; (c) determinism (NFR-T5-002) is trivially testable on bytes. Follow P07's anchor discipline (07-5): dims come from the decoded buffer; an orchestrator later enforces `IMAGE_DIMS_INVALID` against the page anchor (precedent maskEditor.ts:435-436).

### 2. Who persists: TESTS ONLY in Phase 08

Honest verdict on P07: `createMaskDocument` **does** write the store — it calls `insertMaskDocument` (maskEditor.ts:293) and `insertMaskVersion` (maskEditor.ts:302, 459-472). But the writes are 100% delegated to cleanupStore's mutators; maskEditor never runs its own INSERT/UPDATE or writes files. So "no DB writes inside engine modules" = *no direct writes; the store is the sole write path*. maskEditor.ts is a **store-calling domain orchestrator**, not a pure engine.

Phase 08 should **not** replicate that orchestrator: a cleanup artifact *requires* a `jobId` (CleanupArtifactInsert, cleanupStore.ts:113), and job lifecycle/orchestration is FR-T5-009 (later). P07 could persist in-phase because a mask version's only foreign key is its own document; a traditional-op result hangs off an orchestrated `CleanupJob`. Inventing job creation now = wiring. **Persister = integration tests**, which drive `insertCleanupJob` → `setCleanupJobStatus` → `storeCleanupArtifact` → `readCleanupState` directly, proving the store path end-to-end. Optionally land a *pure* envelope-builder (op result → `CleanupArtifactInsert` shape, no db) so Phase 09 plugs in without reshaping.

### 3. Artifact shape: `storeCleanupArtifact` → `CleanupArtifactRow` CANDIDATE

Flow (all lines cleanupStore.ts): **(1)** `insertCleanupJob` (L276; status PENDING L286/L320; `imageHash` validated against original lineage v0 L311-316; `request` JSON persisted L321, L330-331). **(2)** `setCleanupJobStatus` RUNNING (L353-360; frozen machine, `ILLEGAL_TRANSITION` L359). **(3)** pure engine op on decoded original+mask. **(4)** `storeCleanupArtifact` (L475-521): validates, `candidatePath` L485, write-once L501, row **status hardcoded 'CANDIDATE'** L504/L514, records `inputHash` L505, output `sha256` L484/L505, `maskVersionId` L506, `providerMeta` L507/L518. **(5)** verify via `listCleanupArtifacts` (L595) / `readCleanupState` round-trip reader (L627-660). Not a new MaskVersion; the job is the umbrella, the artifact is the candidate.

**No dedicated method/params column exists.** The job row carries `intent`/`method` (enum) + `request` JSON (L44-45); the artifact carries `inputHash`, `providerId`, `providerMeta` JSON (L74-75). Following adjudication 07-1 (envelope-over-column — doc §3, the no-`change`-column comment at cleanupStore.ts:416): record the **typed op envelope in `providerMeta`** (and/or `job.request`), with `inputHash` = sha256 of the source bytes (must pass `HASH_RE` hex 8-128, L128-129, validated L493), `maskVersionId` for mask provenance, output sha256 auto-computed L484. That is exactly the FR-T5-013 replay trio: input hash + params + output. Note the collision guard `CANDIDATE_EXISTS` (L499): one candidate per job+page ⇒ retries need fresh jobs.

### 4. NFR-T5-001 proof

Doc §3 (line 42): "Originals are never written: the engine's only writes flow through `insertMaskVersion` into `assets/masks/<docId>/`; the wand path READS the anchored original (read-only). NFR-T5-001 invariant green through the full session (roundtrip case 1g)." The roundtrip test file is outside my read budget, so I cite the doc §. Phase-08 tests must replicate: sha256 the anchored original before the op battery, re-hash after, assert equal; plus a source-freeze pin that the engine module imports no write path.

### 5. Deferral register (Phase-09+, per doc §9)

engineDispatch wiring + CleanupJob orchestration (FR-T5-009); IPC channels (P07 deferred mask channels to Phase 16, doc §9 L76 — same rule); renderer review UI (FR-T5-010; Phase 16 per doc §9 L75); `recordCleanupReview` acceptance flow (cleanupStore.ts:523-533 exists but driving it is later); legacy `engines.applyMaskStrokes` migration (doc §9 L77); CommandStack undo (doc §9 L80).

### HYPOTHESES / UV FLAGS

- **UV**: `maskOps.ts` internals unread (out of budget) — per-op purity inferred from maskEditor.ts:339/360 comments + doc §1; some ops mutate in place.
- **UV**: `loadWandImage` internals unread; behavior per doc §6 only.
- **UV**: whether the `CleanupMethod` union already covers traditional verbs (fill/clone/patch…) — verify before Phase 08 lands; if not, 07-1-style envelope in `providerMeta` avoids union amendment.
- **UV**: roundtrip test's exact originals-hash assertion mechanics (case 1g) — doc-cited only.

No files were written or modified (READ-ONLY respected).

---

## G04 — zero-network + determinism test architecture design (read-only)

# G04 Report — Zero-Network + Determinism Test Architecture for Phase 08 (FR-T5-008)

## Verified repo facts (foundation)

- **Single vitest config, no unit/integration split at runner level**: `vitest.config.ts:14-23` includes `tests/**/*.test.{ts,tsx}`, `environment: 'node'`, `testTimeout: 30000`, `hookTimeout: 90000`, `pool: 'threads'`, `fileParallelism: false`. `package.json:15-16` has only `test` / `test:watch` — there are **no** `test-unit`/`test-integration` scripts; the split is directory convention only.
- **Static import-proof precedents exist, but not in effects-contract.test.ts** (I read it fully, 441 lines — it is a behavioral literal-expectation contract; its "group 7" constructs a real `AiGateway` at :384-386). The static import-graph proofs live in three unit tests: `cleaning-mask-strokes.test.ts:270-286` (freeze exact import lines via `toEqual([...literals])`, extract specifiers with `/from\s+'([^']+)'/`, deny `node:`/`../main`/`validation`), `intake-contract.test.ts:23-31` (denylist: import lines must not contain `'../ai'`, `services/translation`, `gateway`), and `cleaning-provider-space.test.ts:490-512` (allowlist: exact specifier set + regex per spec + whole-text `src.includes('node:') === false`).
- **Runtime fetch stubbing is established**: `vi.stubGlobal('fetch', fetchMock)` at `tests/unit/gateway.test.ts:53,78,102,156` and `tests/unit/l2-provider-detect.test.ts:16`; manual swap-with-restore at `tests/integration/pipeline.test.ts:154-189`. **No** undici/`net.Socket`/http-level network disable exists anywhere in tests (grep verified).
- **Zero-usage assertion surface**: `gateway.test.ts:45,68-70` inspects `InMemoryUsageStore().rows` (length + status filters). Gateway injection is constructor-DI (`effects-contract.test.ts:384-386`); **no `vi.spyOn(AiGateway)` precedent exists** — a constructor spy would be a new pattern.
- **Determinism precedents**: `cleaning-mask-editor-roundtrip.test.ts:813-853` "full-determinism" (two identical sessions → identical sha arrays + paintedPx sequences; `createdAt` explicitly excluded at :847); golden-JSON pattern at `golden-alignment-probes.test.ts:42-90` (version stamps, seed, generator `scripts/gen-geometry-golden.mjs`); seeded fixtures via `generateSamplePage(600, 900, seed)` (`helpers/context.ts:39`); sha256-of-file discipline (`roundtrip:34-36,127-140`).
- **Timeout precedents**: 21× `}, 90000)` in `p23-pipeline-regressions.test.ts:74-737`; `width-at-y-engine.test.ts:451` (`90_000`); `effects-contract.test.ts:419` (`60000`). The cleaning roundtrip uses **no** per-test timeout but only 8×8 masks (`roundtrip:88`).
- **`sharp` is `"^0.35.5"`** (`package.json:31`) — caret, **not** exact-pinned; no test asserts `sharp.versions` (grep: zero matches). Dynamic sharp import is idiomatic (`effects-contract.test.ts:434`).
- **CANDIDATE status exists**: `src/shared/cleaning/model.ts:8-15`, transitions `RUNNING → CANDIDATE → REVIEW_REQUIRED` (`model.ts:22-23`).

## 1. Zero-gateway assertion design (recommended combination)

Land **three layers**, two files:

1. **STATIC (unit)** — extend the proven pattern, not a new tool (no madge/dependency-cruiser in devDeps). One `it` freezes the engine module's exact import specifiers (provider-space allowlist style, `cleaning-provider-space.test.ts:500-504`); a second `it` sweeps **every** `.ts` under `src/main/services/cleaning/` (today only `cleanupStore.ts` + `maskEditor.ts` — LS verified; add the new engine file) denying substrings `services/ai`, `gateway`, `providerRegistry`, `providers/` on import lines **and** full text (intake-contract style, `intake-contract.test.ts:27-31`; full-text catches dynamic `await import(...)` — necessary since `effects-contract.test.ts:434` shows dynamic imports are idiomatic here).
2. **RUNTIME (integration)** — `vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('NETWORK_DISABLED: traditional engine must be offline'); }))` (gateway.test.ts:53 precedent; per-file thread isolation from `vitest.config.ts:21-22` contains it, but restore in `finally` per `pipeline.test.ts:189` for hygiene).
3. **USAGE PROOF (integration)** — construct the engine/orchestrator exactly as `effects-contract.test.ts:384-386` does, inject `new InMemoryUsageStore()` next to a real gateway, run a traditional job, assert `usage.rows.length === 0` (surface proven at `gateway.test.ts:68`). Add `vi.spyOn(AiGateway.prototype, …)` only if the orchestrator signature takes a gateway — flagged as a new pattern, not repo idiom.

Placement: `tests/unit/cleaning-traditional-offline.test.ts` (static) + the runtime layers inside the integration file below.

## 2. Determinism test design

- **(a) Golden byte-hash** — new fixture `tests/fixtures/cleaning/traditional-golden.json` modeled on `geometry-golden.json` metadata (version stamps + seed): `{caseId → sha256}` plus `sharpVersion`/`vipsVersion` stamps; regenerate via a `scripts/gen-traditional-golden.mjs` (mirrors the documented `gen-geometry-golden.mjs` flow, `golden-alignment-probes.test.ts:2-5`). **Hypothesis/UV**: cross-platform PNG byte equality is NOT documented (P04) — scope golden byte-hashes to the pinned platform and consider a second, platform-tolerant raw-pixel hash layer.
- **(b) Double-run byte-equality** — copy the `full-determinism` shape (`roundtrip:813-853`): two fresh temp projects, identical op list, compare artifact sha arrays + derived DB columns, exclude timestamps explicitly (:847 discipline).
- **(c) Version pin** — new `it`: `sharp.versions.vips === '8.18.7'` and `package.json` dependency exactly `'0.35.5'` (fails loudly today until the caret pin lands — `package.json:31`); failure message must carry the upgrade note ("regenerate traditional-golden.json"). Lives in **unit** (fast, no DB); vips `8.18.7` comes from P04 context — verify at runtime before freezing.

## 3. Test file plan (cleaning-* convention)

**Unit** (pure, fast, no DB):
1. `tests/unit/cleaning-traditional-contract.test.ts` — request validator: frozen bounds tables, `{code, field}` rejections, `baseReq/rejection/acceptance` helpers (~15-20 it; mirrors `cleaning-mask-strokes.test.ts`).
2. `tests/unit/cleaning-traditional-offline.test.ts` — import-graph freeze + denylist sweep + sharp/vips version pin (~6-8 it).

**Integration** (real sqlite + sharp + files, `makeContext`/`makeProjectWithPages` bootstrap per `helpers/context.ts:20-49`):
3. `tests/integration/cleaning-traditional-engine.test.ts` — full op run, throwing fetch stub, empty `usage.rows`, CANDIDATE landing (`model.ts:22`), original-untouched sha check, rejection-writes-nothing (~12-18 it).
4. `tests/integration/cleaning-traditional-golden.test.ts` — golden byte-hash + double-run equality (~4-8 it).

## 4. Timeout policy

Sharp-heavy = files 3-4 (decode/composite of real PNGs). Keep inputs tiny (8×8–64×64 synthetic, seeded pages) so most its fit the 30s default (`vitest.config.ts:17`); give the full-pipeline it and golden/double-run its explicit **`, 90000)`** per-test timeouts on Windows CI (2-8× slower; p23 precedent `p23-pipeline-regressions.test.ts:74-737`, `width-at-y-engine.test.ts:451`), and 60s for medium ones (`effects-contract.test.ts:419`). Never lean on `hookTimeout` for test bodies.

## 5. Hypotheses / UV flags

- Exact pinning of sharp is **not yet landed** (caret at `package.json:31`) — version test red until Phase 08 pins it.
- Static proofs are regex-over-source, not a true module graph — transitive leaks only caught because the sweep covers the whole cleaning directory; anything imported from *outside* that directory escapes the sweep (acceptable: shared/ is already purity-frozen).
- No constructor-spy and no socket-level network kill switch exist in-repo — both would be new patterns; recommended design avoids needing them.
- `sharp.versions.vips` value 8.18.7 unverified in-repo; confirm before freezing the golden constant.

---

## G05 — adversarial design attack (read-only, independent)

# G05 ADVERSARIAL REVIEW — PHASE 08 (FR-T5-008) PRE-IMPLEMENTATION ATTACK

All five budgeted reads complete (freeze, reference-analysis, geometry header+exports, maskOps 295-390, contracts 1-80). No files were written or modified. Report follows.

## ATTACKS

**1. [HIGH] Mask polarity + the RGB=255 channel trap (Surface A).** `maskToPng` writes R=G=B=255 with A=mask byte (maskOps.ts:298-306) — so the emitted PNG is *provably* alpha=255=repaint, matching `'alpha255-repaint'` (contracts/cleaning.ts:9-11) and S5-004 (freeze:81). Two failure modes: (a) engine treats mask=255 as "keep" → fills everything *except* the text; (b) an implementer decodes the mask PNG via `pngToRgba` (which preserves alpha at channel 3, maskOps.ts:312) but reads channel **0** — since R is forced 255 everywhere, that reads as "whole image masked" → **full-image wipe**, not a subtle defect. Defense (cheap, mandatory): (i) a polarity property test — 64×64 synthetic image, mask with a known 5×5 block=255, run each fill/blend op, assert bytes *outside* the block are byte-identical and *inside* changed; (ii) a mask roundtrip test: `maskToPng`→`pngToRgba`, assert `rgba[i*4+3]` (not R) equals the input byte at probe pixels. Doc-note: engine must name its convention once — "mask byte 255 = region TO MODIFY."

**2. [HIGH] Silent dims mismatch — no mask/image dimension assertion exists (Surface B, S5-008 class).** `analyzeFlatFill` iterates mask coordinates but samples the image with `image.width` stride, guarded only per-pixel (`x < stride && y < image.height`, maskOps.ts:356-360). If mask dims ≠ image dims, sampling is silently wrong or skipped — no equality check anywhere in the zone I read. The traditional engine will hit the same seam. Defense: hard precondition assert `mask.width===image.width && mask.height===image.height` at every engine entry point; reject, never resize-guess. Coordinate law: engine ops accept only image-pixel-space boxes (MaskSpec.bbox: "source-image pixels — never UI coordinates," contracts/cleaning.ts:51; FR-T5-006, freeze:51), per the seven-space algebra whose header forbids viewport state inside transforms and permits snapping only at rasterization boundaries via `snapPixel`/`clipBoxToSource` (geometry.ts:1-6, 193, 350). Cheap guard: engine API types must not mention `ViewportState`/zoom/dpr — enforce by rg over the engine file set; clip via `clipBoxToSource`.

**3. [MED] GPL boundary for the adaptive flat-fill branch (Surface C).** The binding line (reference-analysis.md:49): constants and pipeline *order* are facts; source files are not. Reimplementing "std(std_rgb)>1 → 7 else 10" from the cited constant (ref §1.3, :27) is fine — exactly the pattern already used at maskOps.ts:326-327 ("behavioral spec (BT check_need_inpaint)"). CROSSING the line = opening `docs/pre-layer-3/ballons/*` GPL sources while coding, mirroring `extract_ballon_mask`'s function structure/variable flow, or transliterating comments. Defense: phase doc lists every adopted constant (Canny 70/140, 7/10, dilation 2-4px, 1.7×, binarize 127) with its reference-analysis.md citation; clean-room attestation that BT source was not read during implementation.

**4. [HIGH] Determinism overclaim (Surface D).** sharp byte-stability is *empirical only* — "cross-version/platform guarantees are NOT documented" (ref:84); vendored libvips 8.18.7 + sharp 0.35.5 (ref:78) makes same-version plausible cross-platform, still not guaranteed. Defensible claim: **per-run + per-machine, pinned to sharp 0.35.5/libvips 8.18.7** — that is all NFR-T5-002 (freeze:66) can honestly carry. Defense: golden-hash file records vips version + platform; a tripwire test asserts `sharp.versions.vips === '8.18.7'` so a lockfile upgrade fails loudly instead of silently invalidating goldens; per-run test (op twice, byte-compare) separate from the golden test; explicit `png({compressionLevel})` pins. UV-hypothesis: cross-OS hash equality — do not claim it; mint per-platform or assert only on mint platform.

**5. [MED] Zero-network definition (Surface E).** Strictest cheaply-provable: no transitive import of `services/ai/**`, no `fetch(`, no `node:http/https/net/dns/tls` strings in engine files (static rg), AND a suite-wide throwing `global.fetch` stub that stays green. Loosest: "no bytes leave during execution." Recommend the strict static+runtime combo; `recordUsage`/constructor belong to orchestration, never the engine — mirrors geometry.ts purity law ("no state, no clock, no network," :3).

**6. [HIGH] Non-destructive API shape (Surface F).** If the engine takes `originalPath` and returns a path, an `outPath` defaulting to input (or sharp `.toFile(samePath)`) silently destroys originals — violating NFR-T5-001 (freeze:65). Defense: engine signature is **bytes+params → new bytes** (pure, like geometry); no path parameters at all; originals-hash invariant test (sha256 all `originals/` fixtures before/after suite, assert equal) + assert input buffer unchanged post-op.

**7. [MED] Scope creep (Surface G).** Three temptations: (a) embedding the FR-T5-009 merge checklist (freeze:54) into fill ops — fence: engine returns bytes+meta only, checklist lives in Phase-09; (b) building the interactive clone *stamp tool* from FR-T5-008's "basic clone" — fence: one-shot srcBox/dstBox op, no strokes/undo/preview (that's FR-T5-010, greenfield per A9, ref:73); (c) exporting general mask feather/expand/shrink as engine API — that's FR-T5-007 Phase-07; internal `blur`-on-mask-alpha for edge blending is permitted (ref:80). Also forbidden: any local healing/patchmatch (A7, ref:71,83).

**8. [MED] Windows runner + threading (Surface H).** Policy upfront: tiny synthetic fixtures (≤256px), per-test timeouts (30-60s), no parallel heavy sharp on CI (NFR-T5-005, freeze:69). libvips worker count defaults to CPU count → varies across runners; **UV-hypothesis** that no op is thread-count-sensitive — don't gamble: `sharp.concurrency(1)` + `sharp.cache(false)` pinned in engine/test setup, and scope the determinism claim to those settings (ties Attack 4).

## VERDICT

**Executable safely** — the substrate is honest (half-built analyzer, orphaned applier gap, ref §1.3/:28) and every trap above has a cheap defense. Mandatory three: **(1)** the polarity property test + alpha-channel roundtrip assertion (Attack 1); **(2)** mask/image dims-equality assert at every engine entry (Attack 2); **(3)** vips-version tripwire + per-run byte-compare with concurrency(1)/cache(false), determinism claimed only per-run/per-pinned-version (Attacks 4+8). Findings above are cited; only the two UV items are hypotheses.

---

## G06 — shared traditional contract implementation

All verification green. Final report follows.

## G06 Final Report — PHASE 08 shared traditional substrate (FR-T5-008)

**Landed:** exactly one new file, `src/shared/cleaning/traditional.ts` (~330 lines), mirroring the P07 `maskStrokes.ts` pattern (Arabic house header stating the FR-T5-008 purity law, frozen-bounds section, closed unions, pure leaf validators, first-issue-wins). Repo working tree shows only `?? src/shared/cleaning/traditional.ts` from me (plus a pre-existing sibling modification to `maskOps.ts` which I did not touch; coordinator is sole committer).

**Exports (12, nothing else):** `TRADITIONAL_ENGINE_VERSION = 1`; types `Rgb`, `PixelPoint`, `RgbaImage`, `RectBox` (doc comment: image-pixel space ONLY per FR-T5-006, never UI/display coordinates), `ImagePatch`; the 10-variant `TraditionalOp` union with the frozen op tags verbatim; `TraditionalIssueCode` (all 21 frozen codes verbatim); `TraditionalIssue {code, field}`; `TraditionalBounds`; `TRADITIONAL_BOUNDS` (maxSide **imported** from `./geometry`'s exported `MAX_IMAGE_SIDE_PX=12000`, per the spec's import-if-exported branch); `validateTraditionalOp(op, dims)`. Sole import: `./geometry` — zero sharp/Node APIs/network; every export has a doc comment.

**Design decisions within spec:**
- **Validation order:** dims (DIMS_INVALID@dims) → tag membership via a `readonly TraditionalOp['op'][]` tag table (OP_UNKNOWN@op) → structural presence per variant (OP_MALFORMED = required field absent or wrong container kind) → numeric bounds → geometric containment. Where per-variant rule text listing order was ambiguous, the global spec order won: alpha-composite checks opacity (numeric) **before** placement (geometric); gradient checks degeneracy **before** point bounds (explicit rule-text order); clone-stamp dst integrality is folded into the single DST_OUT_OF_BOUNDS predicate, and left/top integrality likewise into PATCH_OUT_OF_BOUNDS — both exactly as the rule sentences define them.
- **Field naming:** `correction` for CORRECTION_ABSENT (spec gave no field); `patch.rgba` for PATCH_BYTES_INVALID; per-index paths `patches[3].patch.rgba` / `patches[3].left`; `patch` for PATCH_DIMS_INVALID, with the **equality requirement for edge-blend/masked-blend conveyed in the doc comments** of `TraditionalIssueCode` and the validator (the frozen issue shape has no message property).
- **Leaf-value literalism:** scalar/component/coordinate predicates emit their specific code even on wrong JS type (e.g. `brightness: "x"` → CORRECTION_VALUE_INVALID); only absence/wrong-container yields OP_MALFORMED.
- **Pixel semantics:** points are strict integer pixel indices `0..width-1`; boxes half-open containment `x+w ≤ width`.

**Deviations (with reasons):** (1) bytes check adds `ArrayBuffer.isView` before the `w*h*4` length comparison — guarantees the length check is well-defined and the engine receives a real buffer, not a spoofed `{length:N}` object; (2) `DIMS_MISMATCH` is in the frozen union but **never emitted here** — the spec assigns PATCH_DIMS_INVALID@patch to the full-surface equality case, so it is documented as reserved for G07's engine-side runtime mismatch; (3) no `Object.freeze` on TRADITIONAL_BOUNDS (spec's literal declaration shows a plain object; "frozen" is contractual, maskStrokes-style). Patch-op entries carry no opacity (type-faithful).

**Verification (exact commands, all run at HEAD 2f65959):**
1. `npx tsc --noEmit` → **exit 0, zero errors** (run 3×; G07's `traditionalEngine.ts` never appeared, so the wait-90s retry loop was never triggered).
2. `npx eslint src/shared/cleaning/traditional.ts` → **exit 0, 0 errors, 0 warnings** for this file (stderr shows only a pre-existing repo-wide Node warning about `eslint.config.js` module typing — not a finding on my file).
3. `npx vitest run tests/unit/cleaning-mask-strokes.test.ts` → **22/22 passed**, exit 0.
4. Extra: esbuild-bundled the module to a scratch dir **outside the repo** (since deleted, zero repo footprint) and ran ~55 behavioral assertions covering every code path and first-issue-wins determinism → all passed.

**UV flags:** none substantive; one environmental note — Node's MODULE_TYPELESS_PACKAGE_JSON warning on every eslint invocation is pre-existing and repo-wide.

---

## G07 — traditional engine implementation

All verification gates are green. Final report follows.

# G07 Final Report — Traditional Processing Engine (FR-T5-008)

## What landed

**`src/main/services/cleaning/traditionalEngine.ts` (NEW, 673 lines)** — 16 exports: `applySolidFill`, `applySampledFill`, `applyGradientFill`, `applyColorCorrection` (async/sharp), `compositeRgba`, `blendEdges`, `cloneStamp`, `maskedBlend`, `cropRegion`, `applyPatches` (all sync raw-buffer), `FlatFillDecision` (type) + `decideFlatFill`, `fillFlatIfFlat` (A4 gate), `decodeImagePng`/`encodeImagePng` (async codec), and the dispatcher `runTraditionalOp`. Imports: `maskOps` (pngToRgba, analyzeFlatFill, countMaskPixels, MaskBuffer/FlatFillAnalysis types) + G06's shared contract (validateTraditionalOp, TRADITIONAL_BOUNDS, TRADITIONAL_ENGINE_VERSION, types). Zero forbidden imports; sharp only via dynamic `await import('sharp')`.

**`src/main/services/editor/maskOps.ts` (additive, +45/−2)** — `FlatFillAnalysis` gained optional `stdR?/stdG?/stdB?` computed as population std (÷n) around per-channel medians inside the existing variance loop (pooled `variance` sum unchanged → byte-identical legacy fields); NEW `maskFromPng` reads the ALPHA channel only (`rgba[i*4+3]`), doc states the 'alpha255-repaint' polarity (255 = region TO MODIFY) and the channel-0 full-image-wipe trap.

## Frozen integer formulas

- **Lerp**: `out_c = Math.round(dst_c + (src_c − dst_c)·alpha/255)` — integer product ≤255² exact, one division, Math.round half-up; alpha 0 → byte-identical.
- **Porter-Duff over** (literal binding-spec form): `out_a = min(255, round(src_a·opacity))`, `out_c = min(255, round(src_c + (dst_c·(255−out_a))/255))`.
- **Gradient**: `t = clamp(((x−ax)·abx + (y−ay)·aby)/|ab|², 0, 1)` on integer pixel indices; `c = round(from + (to−from)·t)`; degenerate a≡b → t=0.
- **Feather kernel**: separable box [1×(2r+1)] then [(2r+1)×1], ZERO-extension at borders (fixed divisor 2r+1), `round(sum/(2r+1))`, **2 iterations**; r≤0 → verbatim copy; r clamped to contract [0,100]. Zero-extension chosen so `blendEdges` produces a real alpha ramp at patch/canvas bounds.
- **Flat-fill gate**: `stdOfChannels` = population std over [stdR,stdG,stdB]; `threshold = stdOfChannels>1 ? 7 : 10`; `isFlat = std < threshold` (strict); branch tight/uniform; early-bail paths mirror `std=∞` (no fabricated numbers).

## Verification (exact)

1. `npx tsc --noEmit` → **0 errors** (G06's file landed on wait-retry 3/3 after 2×90s absences — honest timing note).
2. `npx eslint` both files → **0 errors, 0 warnings** (baseline cannot have grown; maskOps lints clean post-edit).
3. `npx vitest run tests/unit/l2-mask-ops.test.ts` → **16/16 green**.
4. tsx smoke (32×32, 4×4 mask block, solid-fill red) → **ALL PASS**: outside-block unchanged, inside = (255,0,0,255), inputs unmutated, double-run byte-identical, meta {solid-fill, affectedPx:16, engineVersion:1}, NEW output buffer.
5. Extra (beyond spec): full unit suite **92 files / 1353 passed + 1 inherited skip**; 12/12 behavioral probe (classified throws, gate, PNG round-trips, gradient endpoints, overlap-safe clone, patch ordering, blendEdges byte-isolation).

## Deviations (with reasons)

- `assertRgbaBytes` engine invariant (`TRADITIONAL_DIMS_MISMATCH:<name>.rgba=…,expected=…`) added at public entries — additive hardening against forged buffers, mirroring G06's own patch-bytes check; same reserved DIMS_MISMATCH family.
- Unmasked ops given a **non-null** mask still get dims-asserted (loud over silent).
- `Math.round` on PixelPoint coords (identity for valid integers; deterministic for direct unvalidated calls instead of NaN-silent).
- affectedPx frozen: paste ops → patch/box areas; unmasked color-correction → w·h (documented).

## UV flags

1. The frozen Porter-Duff formula is **not textbook unpremultiplied over** (src RGB enters unconditionally; out alpha replaces dst) — implemented literally per binding adjudication with an in-code honesty note; recommend adjudicator confirmation.
2. sharp-routed ops (color-correction modulate→tint order frozen; PNG codec): per-run byte-stable only, cross-platform stability NOT claimed.
3. stdOfChannels outer-std formula is OUR documented interpretation; BT constants 7/10 clean-room from reference-analysis.md §1.3.
4. Pre-existing (not mine): `analyzeFlatFill` early-bails on full-rect masks (empty background ring) — gate needs ellipse/lasso-shaped masks.

---

## G08 — unit contract + offline tests

All verification green. Final report follows.

## G08 Final Report — Traditional Engine Unit Battery (FR-T5-008)

**Files created (exactly two, nothing else touched — `git status` confirms only my two untracked test files added):**
- `tests/unit/cleaning-traditional-contract.test.ts` — **21 it**
- `tests/unit/cleaning-traditional-offline.test.ts` — **6 it**

**Contract file coverage decisions.** Gateway got dedicated its: `DIMS_INVALID` (non-object/missing-field + 8-value numeric table incl. the `1e10`/`2**31` integer-payload trap, boundaries 1 and 12000 inclusive), `OP_UNKNOWN` (bogus/absent/non-string tag, non-object op), ten-members-valid (one valid op per union member → null, count frozen at 10), version stamp (`TRADITIONAL_ENGINE_VERSION === 1`). Per-member its: solid-fill (container vs component codes split); sampled-fill exactly-one-of separated from leaf negatives (documented fallthrough: missing point component yields the typed `SAMPLE_OUT_OF_BOUNDS`, not `OP_MALFORMED`); gradient split across containers/colors / degenerate-before-containment order proof / point bounds; color-correction split absent+all-three-numeric-ranges (incl. boundary inclusivity 0.1/8, 0/8, ±360) vs tint; alpha-composite split malformed+dims/bytes (incl. fake `{length:16}` non-ArrayBufferView and plain array) vs opacity+placement (2×2 patch on 4×4 base, `left∈0..2`); patch-list shape (empty / 64-boundary-inclusive / 65) and indexed fields (`patches[1].patch.rgba` full path form — one real fix during dev: I initially expected `patches[1].rgba`, source emits the `.patch.rgba` path, test corrected to the actual exact shape); edge-blend (feather-before-patch order, equality-semantics `PATCH_DIMS_INVALID`) and masked-blend (optional feather) grouped as one it each; clone-stamp and region-crop one it each covering `BOX_INVALID`/`BOX_OUT_OF_BOUNDS`/`DST_OUT_OF_BOUNDS`. Dedicated `first-issue-wins` it with 9 two-violation composites asserting the earlier-in-validator-order `{code, field}` exactly.

**Offline file — frozen allowlist asserted:** unique sorted specifier set (static `from '…'` + dynamic `import('…')`) === `['../../../shared/cleaning/traditional', '../editor/maskOps', 'sharp']`, with offending-specifier failure message; plus a guard that every `import(` call uses a string literal. Denylist sweep (`services/ai`, `gateway`, `providerRegistry`, `providers/`) over full text of all `.ts` under `src/main/services/cleaning/` (recursive `readdirSync`; all three current files asserted covered — **all pass, no weakening needed**). Zero-`fetch(`, purity law (`node:fs`/`node:path`/`better-sqlite3`/`require(`) — engine clean. Sharp tripwire: `sharp.versions.sharp === '0.35.5'`, `vips === '8.18.7'`, failure message instructs regenerating `tests/fixtures/cleaning/traditional-golden.json`. Bounds sanity: `maxSide === MAX_IMAGE_SIDE_PX (12000)`, `featherRadius [0,100]`, `patchCountMax 64`.

**Verification:** vitest **2 files / 27 tests, 27 passed, 0 failed**; `npx tsc --noEmit` **exit 0**; eslint on both files **0 errors, 0 warnings**.

**UV flags:** (1) Pre-existing (not mine, unmodified): `tsc -p tsconfig.node.json` / `-p tsconfig.web.json` surface 3 errors in phase sources — `traditional.ts:206` (`ArrayBufferView.length`) and `traditionalEngine.ts:135/136` (`Uint8Array<ArrayBufferLike>` vs `<ArrayBuffer>`) under TS 5.9.3; root `tsc --noEmit` is a no-op (solution-style `files: []`), so the mandated command passes trivially. Coordinator should route these to the engine/contract owner. (2) Denylist sweep asserts presence of the three known files but permits future additions (denylist applies to every file regardless). (3) `tests/fixtures/cleaning/traditional-golden.json` already exists in the tree (G09); referenced by path only, never read.

---

## G09 — integration + golden tests

# G09 Final Report — Traditional Processing Engine Integration + Golden Tests (PHASE 08 / FR-T5-008)

## Files delivered (exactly the 4 owned paths; nothing else touched)

- `tests/integration/cleaning-traditional-engine.test.ts` (NEW) — **17 its**, 7 with explicit `90000` timeouts (sharp-routed).
- `tests/integration/cleaning-traditional-golden.test.ts` (NEW) — **6 its**, 5 with `90000` timeouts.
- `scripts/gen-traditional-golden.mjs` (NEW) — two-pass tsx-eval generator, mirroring `gen-geometry-golden.mjs`.
- `tests/fixtures/cleaning/traditional-golden.json` (NEW, generated) — **28 cases, seed = 20261208**, repo mulberry32 constants `[1814248701, 2654435761, 1, 0]`.

## How the three acceptance proofs are structured

- **Polarity (row-9 core)**: one `it` drives a 64×64 LCG-synthetic image with a 5×5 mask block at (13,29); a shared `assertPolarity` walker proves every byte **outside** the block is byte-identical and all 25 inside pixels changed, for solid-fill (also exact `[200,100,50,255]` replacement bytes), sampled-fill, gradient-fill, masked-blend. The same `it` proves `maskToPng→maskFromPng` preserves mask bytes exactly (alpha channel, incl. intermediate alpha 137/1). Dispatcher its additionally re-assert polarity for solid/gradient.
- **Store path + originals untouched + zero network**: `beforeAll` stubs `globalThis.fetch` with a loud thrower for the entire battery (explicit armed-stub `it` proves it); a store-path `it` on a real `makeContext` project runs `insertCleanupJob(method:'traditional')` → PENDING → legal state machine hops → decode the real 600×900 original PNG → `runTraditionalOp` solid-fill (affectedPx 30000) → `encodeImagePng` → `storeCleanupArtifact` → disk file byte-equals the PNG, sha256 column matches, no `.tmp` residue, `readCleanupState` shows the CANDIDATE artifact + job at CANDIDATE, and the original's sha256 is unchanged before/after (row-9).
- **Determinism (NFR-T5-002)**: the generator computes every hash **over raw output RGBA bytes pre-encode** via a live `npx tsx -e` import of the engine, runs the eval **twice and refuses to write on any byte drift**; the golden test rebuilds all 28 cases with the same documented LCG and asserts every sha256, then does double-run determinism (independent rebuild × run → byte-identical) for all raw cases; sharp-routed color-correction gets double-run + range assertions only (documented EXCLUSION in fixture `note` + test comment, per reference §5); PNG codec gets encode-double-run + lossless `decode(encode(x))` roundtrip.

## Battery contents

Engine file: polarity, 10 dispatcher variants (all verbs through `runTraditionalOp` with exact `{op, affectedPx, engineVersion:1}` meta), compositeRgba 3 reference cases (opaque replace / alpha-0 preserves dst byte-for-byte / half-opacity classic blend **r=125** verified against `round((240·128+10·127)/255)`), cloneStamp overlap-safety via manual read-from-original simulation, applyPatches later-wins, cropRegion dims+content, flat gate ×3 (uniform=10 + median fill; noisy not-flat; channel-divergence → tight=7 with fillColor median 210), fillFlatIfFlat both branches (new-buffer even when unchanged), never-mutated registry walk (27 watched buffers), zero-network armed stub, store-path, classified rejections (dims mismatch incl. non-null mask on unmasked ops and image-bytes law; null-mask OP_MALFORMED for all four masked ops; 13 validator codes with exact `code@field` strings). Golden file: shape+live stamps (sharp 0.35.5 / vips 8.18.7 / engine 1, skip-less), 28-hash recompute, raw double-run, color-correction double-run+range, codec stability, gate semantics.

## Verification (exact)

1. `node scripts/gen-traditional-golden.mjs` → both tsx-eval passes byte-identical (4642 bytes each); fixture regenerates **byte-identically** (sha `926f12ba…` before/after).
2. `npx vitest run <both files>` → **2 files, 23 tests, all green** (17 + 6).
3. `npx tsc --noEmit` → **exit 0**; per-project `tsc -p tsconfig.node.json --noEmit`: **0 errors in my files**. `npx eslint <my 3 files>` → **exit 0, 0 errors 0 warnings**.

## Deviations (reasoned)

1. **PENDING→RUNNING is illegal** under the frozen `STATUS_TRANSITIONS` (model.ts:19-26); the mission sketch skipped READY. I drive PENDING→READY→RUNNING→CANDIDATE and assert the direct hop throws `ILLEGAL_TRANSITION:PENDING>RUNNING` — stronger, machine-conformant.
2. Golden superset: added **edge-blend + feathered masked-blend + flat-gate decision digests** to the mandated raw-math hash list (all pure-JS, byte-deterministic) → 28 cases.
3. Empirical: sharp `modulate` brightness is **linear-light** (10→0, 100→46, 250→119 at 0.5) — range assertions use monotone non-increase + alpha byte-exact 255 (probed), not naive halving assumptions.

## UV flags

1. `tsc -p tsconfig.node.json --noEmit` shows **3 pre-existing errors in G07-owned engine sources** (not mine, untouched per ownership): `traditionalEngine.ts:135-136` (Uint8Array<ArrayBufferLike> vs Uint8Array<ArrayBuffer>) and `traditional.ts:206` (`ArrayBufferView.length`). Root `npx tsc --noEmit` still exits 0 (solution config). G07/coordinator should fix.
2. `maskToPng/maskFromPng` are exported only from `maskOps` (not re-exported by the engine) — imports follow the mandated module; worth noting in engine docs.
3. sharp linear-light brightness semantics deserve an explicit engine doc note.

---

## G10 — adversarial + full battery

# G10 Adversarial Verification Report — Phase 08 (FR-T5-008), Traditional Processing Engine

**Workspace:** `/home/z/my-project/fresh-clone-s5p06` · **My sole artifact:** `tests/unit/cleaning-traditional-adversarial.test.ts` (1317 lines, **15 `it`s**, ~736 ms) — no other file touched (git status confirms: phase files + my one new file only).

## Attacks landed (15 its) and verdicts

**FUZZ-PROPERTY** (800 seeded iterations, LCG `s←(1664525·s+1013904223) mod 2³²`, seed `0x00C0FFEE`; 960 dispatcher invocations incl. every-5th double-runs; images 8–40 px; masks from rect/ellipse/polygon stamps + punched holes). Beyond the mandated (a)–(e) laws, I added **full differential oracles**: an independent re-implementation of every frozen formula (lerp255, gradient t-projection, Porter-Duff-over 08-11, feather box-kernel, defensive clipping) compared byte-for-byte. **Mutation-verified wiring**: flipping one `Math.round`→`Math.floor` in my reference instantly failed the suite, so the oracles are live. **Survived**: L1 (outside-mask byte identity, incl. color-correction-through-mask), L2, L3 (image+mask+patch buffers never mutated), L4 (double-run byte-identical), L7 (affectedPx/engineVersion exact), mask PNG round-trips every 4th case.

**INVALID-FUZZ** (360 one-field corruptions, seed `0x00C0FFEE⊕0x9E3779B9`; colors 256/−1/1.5/NaN, off-by-one boxes, patch rgba ±1, plain-array rgba with correct length, opacity 1.01/−0.01/NaN, featherRadius 101/−1/1.5, 65 patches, a≡b, both/neither sampled-fill fields, unknown tags…): every case threw `TRADITIONAL_OP_INVALID:<code>@<field>` with code inside the 21-code union; **zero TypeError/RangeError leaks** — L6 held.

**Other attacks survived**: L2 dims law (all 10 tags reject mismatched masks; null-mask rules exact; **bytes-law-beats-validator gate order pinned**); direct-call bypass (14 classified guard cases: `mask=`, `image.rgba=`, `patch.rgba=`, `base.rgba=`); cloneStamp partial-overhang and cropRegion negative/huge/fractional boxes stay total with exact clipped bytes (0×0 empty crops OK); determinism (key-order-swapped params, distinct-but-equal buffer instances, interleaved foreign ops, feather 0/1/100, radius clamping 250≡100 and −7≡no-feather, sharp per-run stability, PNG codec round-trip); polarity edge {0,1,137,254,255} + full frozen-feather-kernel end-to-end oracle; flat-fill full-canvas-255 early-bail (`std=Infinity`, `isFlat=false`, `fillColor=null` — no NaN leak, copy-on-write fresh buffer); meta law (popcount 29 / area sums / `engineVersion===TRADITIONAL_ENGINE_VERSION===1`); L5 (fetch strangled for the whole file: **0 calls**; static graph sweep clean); L8 GPL sweep (no `ballons`/`BallonsTranslator`/`pre-layer-3`; positive pin: engine cites `reference-analysis`).

## GOLD — real defect found (NOT fixed, per protocol)

**G10-GOLD1 — fractional `hue` breaks dispatcher totality.** The pure contract validates `hue` as a *continuous* range (`isNumberInRange`, [-360,360]) but sharp's `modulate()` only accepts **integer** hue. Reproduction:
```ts
await runTraditionalOp({ width: 4, height: 4, rgba: new Uint8Array(64).fill(128) }, null,
  { op: 'color-correction', hue: 0.5 });
// → Error: "Expected number for hue but received 0.5 of type number"  (UNCLASSIFIED)
```
My fuzz hit it 16 times before I scoped the generator to integer hue (documented in the file header). Fix belongs to the phase owner: tighten the contract (`isIntegerInRange`, mirroring `featherRadius`) or round at the engine boundary. The existing 50 phase tests never used fractional hue — this was the coverage hole.

**UV flags (raw/direct-call class, dispatcher-safe, totality-pinned only):** **G10-UV1** — `applySampledFill` with a NaN sample coordinate defeats its range guard (NaN comparisons are false) and silently zero-fills the mask region; **G10-UV2** — a `MaskBuffer` whose `data.length ≠ w·h` but with matching declared dims passes the dispatcher silently (only w/h compared): short mask ⇒ partial fill, long mask ⇒ `affectedPx=130` on an 80-px image; **G10-UV3 (minor)** — raw `cloneStamp` is O(box area), not O(clipped): a 1e9×1e9 direct-call box took **11.8 s** (no crash; dispatcher's `BOX_OUT_OF_BOUNDS` contains it).

## Full battery — exact numbers

| Gate | Result |
|---|---|
| `npm run typecheck` | **0 errors / 0 warnings** (node + web configs, silent pass) |
| `npx eslint` (scoped battery cmd) | **0 errors, 93 warnings**; my file alone: **0/0** |
| `npm run lint` (full repo) | **0 errors, 213 warnings = baseline 213, delta 0** |
| `npm run build` | **success** (exit 0, `dist/` emitted) |
| `npx vitest run` | **Test Files 120 passed (120) · Tests 1590 passed \| 1 skipped (1591)** — arithmetic exact: 119 files on disk + mine = 120; 1525 prior + 50 (phase's 4 files) + 15 (mine) = 1590; the 1 skip is the inherited one |
| Golden regen `node scripts/gen-traditional-golden.mjs` | **byte-identical**: sha256 `926f12ba…13ffe` before = after; generator's own double tsx-eval also identical (4642 B ×2) |

**Secrets/placeholder sweep:** all 8 phase files clean of `sk-`/`TODO`/`XXX`/`FIXME`/`【` (test-enforced); CI-exact pattern `\bsk-(proj-)?[A-Za-z0-9_-]{20,}` repo-wide: **0 matches**.

**Bottom line:** 8/8 laws held under 800-iteration differential fuzzing — one genuine defect (GOLD1, fractional hue) and three direct-call UV flags surfaced and reported for adjudication; all gates green with zero lint/test-count drift.

---

*End of Phase-08 verbatim archive. Coordinator post-panel actions (recorded in the ledger and evidence doc §7): central fixes 08-11 (Porter-Duff-over corrected after G07's honesty flag — probe-proven 6/6) and 08-12 (GOLD1 contract tightening + UV1 NaN guard + UV2 mask-bytes law + UV3 O(clipped) loops — all probe-proven and regression-pinned); the 3 real type errors under the genuine dual-project typecheck gate fixed; final battery 120 files/1590+1 skip, lint 213=baseline, typecheck 0/0.*
