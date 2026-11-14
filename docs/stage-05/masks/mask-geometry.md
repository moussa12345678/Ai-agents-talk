# STAGE 05 — MASK GEOMETRY (PHASE 06 DELIVERABLE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Phase 06 · 2026-11-09 · Acceptance-matrix row 5: "Mask geometry correct — coordinate-space tests (zoom/pan/resize/crop/export alignment)".
Produced by a 10-real-subagent panel (P06-E01..E10, verbatim archive `../agents/phase-06-reports.md`) with Main-Agent central verification, integration adjudications, and sole commit authority (owner's standing real-subagent directive, ledger session-5).

---

## 1. Scope delivered this phase

| Layer | Artifact | Verification |
|---|---|---|
| Pure 7-space algebra (FR-T5-006) | `src/shared/cleaning/geometry.ts` (518 lines — transforms, snap policy, polygon ops, re-anchor, KŌMA tiler) | `tests/unit/cleaning-geometry.test.ts` (20 dense its) |
| Provider-space discipline + dims guards (FR-T5-006/S5-008) | `src/shared/cleaning/providerSpace.ts` (516 lines — frozen policies table, `deriveProviderDimsPlan`, response guards, adapter-entry door, export guard design) | `tests/unit/cleaning-provider-space.test.ts` (12 dense its) |
| Validation amendment | `src/shared/cleaning/validation.ts` (+3/−1 — 42nd issue code `PROVIDER_DIMS_MISMATCH`) | same file it 10 (42-code two-way type saturation) |
| Golden alignment probes (row 6 core) | `tests/fixtures/cleaning/geometry-golden.json` (168 cases) + `scripts/gen-geometry-golden.mjs` (two-pass tsx-eval generator) + `tests/helpers/geometryProbes.ts` (413 lines) | `tests/unit/golden-alignment-probes.test.ts` (8 dense its, 161 ms) |
| Raster & persistence cross-layer | — | `tests/integration/cleaning-geometry-raster.test.ts` (6 dense its: maskOps parity + cleanupStore anchor round-trip) |

**Battery at landing (pre-commit, over the working tree):** typecheck 0/0 (both tsconfigs) · ESLint 0 errors / 0 warnings on every new file · **111 test files / 1463 passed + 1 inherited skip (1464)** — count moved from 107/1417 by +4 files/+46 tests.

## 2. Mask geometry model (FR-T5-006 anchoring)

- **Persistent masks live in page space** (`MaskGeometry.space === 'page'` — model.ts:64; enforced `PERSISTED_MASK_NOT_PAGE_SPACE`, validation.ts:361-364). Page space = the page's source bitmap pixels; image space = a derived raster's pixels; they coincide exactly for `lineage:'original', version:0` and diverge for every derived version — where `pageToImage`/`imageToPage` REQUIRE an explicit `VersionTransform` (identity/resize/crop) or throw loudly (geometry.ts:118-122). No silent guessing.
- **Anchoring**: `ImageVersionRef {pageId, lineage, version, contentHash, width, height}` is the anchor pair for every mask/artifact (Phase-05 substrate). `assertImageSpace(spec, anchor)` (providerSpace.ts:461-482) is the adapter-entry door: wraps `validateMaskGeometry(..., {enforcePageSpace:true})` plus hash/dims equality (`HASH_INVALID` / `IMAGE_DIMS_INVALID`) — provider traffic cannot express UI coordinates without lying about dims.
- **Stability under zoom/pan/resize** (frozen wording): `isZoomInvariant(geo, vpA, vpB)` deep-compares the mask's image-space projection under two viewports (geometry.ts:399-413) — structurally true for page-space masks, provably false for display-space geometries. Resize stability = `reAnchorOnResize` proportional rescale with the area bound `|A′−A·f²| ≤ wf+hf+1` (E02, exhaustively verified); crop stability = `reAnchorOnCrop` clip-to-source-FIRST then translate `(−crop.x, −crop.y)`, `null` ⇒ fully outside, `<3` surviving vertices ⇒ `null` (geometry.ts:457-475). Both REQUIRE a fresh `ImageVersionRef` (caller bumps version+contentHash; the old ref is never mutated).
- **BBox convention — half-open `[x, x+w) × [y, y+h)`**, pixel index range `[floor(x), ceil(x+w)−1]` — matching `stampRect` (maskOps.ts:62-70) and the validation bound `x+w ≤ srcW (+BBOX_BOUNDS_EPS_PX=1)` (validation.ts:317-324). E09 case 1 proves raster and algebra agree **to the pixel** across 6 fractional bboxes (interior/edge/origin-overflow/full-page/outside).
- **Polygon discipline — even-odd, winding-agnostic**: `stampPolygon` scans even-odd at pixel centers (maskOps.ts:91-115), `polygonArea` is signed shoelace, `clipPolygonToBBox` is Sutherland–Hodgman vs 4 half-planes. E09 case 2 proves CW and CCW produce **byte-identical** rasters (1086 painted pixels) and `pointInPolygon` agrees on a 192-probe grid.

## 3. Tiling geometry (KŌMA-literal — central adjudications)

`planTileGeometry(box, segment, overlap, maxSide)` (geometry.ts:505-518) — all params required (policy passes its constants):

- **Trigger**: an axis is segmented iff its extent > `maxSide`; both sides ≤ maxSide ⇒ the box itself is the single tile.
- **Spans**: start at 0, advance by `segment − overlap` (1400−160 = 1240), each span length `min(segment, extent − start)`, stop once the last span reaches the end. Properties (pinned by tests): every tile side ≤ maxSide; union covers the box; adjacent spans overlap **exactly** `overlap`; the last span is always **wider than overlap** — **no sliver tiles** (the legacy `planInpaintTiles` stepper produces 160-px slivers; ours does not).
- **Adjudication 06-1 (uniform KŌMA segments)**: 1800×2600 → 2 tiles `[0,0,1800,1400] + [0,1240,1800,1360]` — versus the legacy stepper's 4 tiles with two 160-px slivers. Adopted from the Phase-04 KŌMA blueprint (≤1800 cap / 1400 segments / 160 overlap / ≤2 concurrent / 32 MB — reference-analysis.md:56, A5).
- **Adjudication 06-2 (effective per-family cap)**: `deriveTiledPlan` uses `tileCap = min(KOMA_MAX_TILE_DIM, policy.maxInputSide)` (providerSpace.ts:249) — otherwise the UNSEGMENTED axis smuggles a 1800-wide tile to flux-fill (cap 1440). Pre-fix probe: flux 1800×2600 emitted tiles 1800×1400 (oversize); post-fix: **4 tiles, every side ≤1440** — proven ACTIVE by direct probe + pinned in unit tests (E10 it 4) and golden case H-14. A defensive guard in `assertPolicyRequestDims` (providerSpace.ts:231-235) throws on any future policy/cap contradiction.

## 4. Raster & persistence cross-layer (E09 findings — feeds later wiring phases)

- **Geometry persists inside `mask_versions.strokes` as opaque JSON** — written `JSON.stringify(row.strokes)` at cleanupStore.ts:459 (INSERT :454-461), read back via `jsonParse` at :249. There is NO geometry/space column; `strokes: unknown[]` (model.ts:131). The store round-trips re-anchored geometry byte-equal, preserves all six anchor fields, and never mutates the old version (NFR-T5-001 style invariant green).
- **Document anchor is DERIVED** at insertMaskDocument (:374-383) from inputs (`{original, v0, contentHash=imageHash, width, height}`) into `mask_documents.image_hash/width/height` — lineage/version implicit, not columns.
- **Store-level page-space gate does not exist** (strokes are opaque): the enforcement point is the CALLER's `validateMaskGeometry({enforcePageSpace:true})`. Documented deviation (E09-1): the adapter layer (Phase 09/10) should call it before `insertMaskVersion` so the gate becomes store-enforced.
- **Crop parity measured 0 px**: symmetric difference between raster sub-rect extraction and freshly rasterized `reAnchorOnCrop` geometry = **0 pixels exactly** (788 painted both sides) for integer vertices + integer crop offsets; a ≤1px boundary-band fallback (Sutherland–Hodgman continuous clip vs center-sampling scanline) is implemented and would report the exact count if fractional inputs ever diverge.

## 5. Design rulings (Main-Agent adjudications of panel conflicts)

1. **File layout** (E05's plan over E04's): `cleaning-geometry` / `cleaning-provider-space` / `golden-alignment-probes` unit files + `cleaning-geometry-raster` integration + fixture under `tests/fixtures/cleaning/` — all consistent with the Phase-05 `cleaning-*` naming.
2. **Module split**: `geometry.ts` = pure math (viewport/crop/resize/page/polygon/tiling stepper); `providerSpace.ts` = policy (families, dims plans, guards). providerSpace imports geometry (runtime) + model/domain/validation (types + validateMaskGeometry) + contracts/cleaning (type-only) — import closure frozen by test.
3. **ViewportState minimal** `{zoom, panX, panY, dpr}` — display = image·zoom + pan (pan in CSS px), canvas = display·dpr. Renderer has NO pan state today (CSS scroll container) and NO DPR handling (0 grep hits — E01); the type is the contract the future mask UI (Phase 07/16) codes against.
4. **Snap policy**: `snapPixel = floor(v + 0.5)`, applied ONLY at persist/raster boundaries, never inside transforms. Integer-zoom round-trips are EXACT at pixel centers; fractional-zoom round-trips ≤ `ROUNDTRIP_EPS_PX = 1`.
5. **42nd validation code `PROVIDER_DIMS_MISMATCH`** (E03 D10): machine-side provider disagreement vs `IMAGE_DIMS_INVALID` (shape corruption) vs review kind `'wrong-dims'` (human taxonomy, FR-T5-014) — deliberate freeze amendment owned by Phase 06; no test pinned the 41-code count (verified by grep before amendment).
6. **Constants single-source**: KŌMA/OpenAI/flux/stability/clipdrop caps live once in providerSpace.ts; `inpaintPolicy.ts` (main) and `planInpaintTiles` defaults keep their own copies untouched this phase — aliasing is a documented later wiring step (CHANNELS/DEPS discipline).

## 6. Verification battery (full, over the committed state)

typecheck 0/0 · ESLint 0 err / 213 warnings (baseline unchanged — zero new) · build ✓ · **111 files / 1463 tests + 1 inherited skip** · ALL-GATES-OK 6/6 (all six gates blind to the new paths — E05's path-scope analysis; the only pinned hazard `exportService.ts` was NOT touched).

## 7. Limitations (explicit)

- **Substrate only — zero wiring**: the two live ad-hoc `/zoom` display→image sites (EditorWorkspace.tsx:212-213, TextLayerEditable.tsx:445/456) still use inline division — swapping them to `displayToImage` is renderer work (Phase 07/16 mask UI); the E01-confirmed `| 0` truncation drift at fractional zoom (0.6 default) is measured and pinned by golden case H-04, fixed only when the swap lands.
- **Export-side S5-008 guard designed but not wired**: `assertExportBaseDims` exists and is tested; `exportService.ts` composite (:252-257) still silently trusts cleanBuffer dims — that file is CHANNELS strict-pinned (bit-pin vs 0db1552); wiring requires a documented relock window in a later phase. The stale freeze citation "exportService.ts:124-128" is corrected to :252-257 (E01).
- **Runtime percent conversion** (runtime.ts:253-258) still inline — `imageBoxToProviderPercent`/`providerPercentToImageBox` replicate it exactly (parity-pinned) but the swap is engine-phase work (09/10/13).
- **Tiling joinery (feather compositing across the 160-px overlap band) is main-layer raster work** — designed (joinOverlapPx/maxConcurrent in the plan), implemented in a later compositing phase.
- **`zoom` space has no viewport transform by design** (it is the scalar of display↔image, not a point space — E02's ruling).
