# STAGE 05 — COORDINATE SYSTEM (PHASE 06 DELIVERABLE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Phase 06 · 2026-11-09 · Acceptance-matrix row 6: "Coordinate mapping sound — golden alignment probes display↔image↔provider".
Companion evidence to `mask-geometry.md` (row 5). Produced by the same 10-real-subagent panel (P06-E01..E10, verbatim archive `../agents/phase-06-reports.md`) with Main-Agent central verification and sole commit authority.

---

## 1. The seven spaces (FR-T5-006 — frozen `CoordinateSpace`, model.ts:45)

| Space | Origin / units | Axis | Int/Float | Owner & evidence |
|---|---|---|---|---|
| **page** | page's ORIGINAL bitmap, source px | y-down | ints at dims, floats in geometry | domain `Page.width/height` (types.ts:49-60) ← sharp metadata (importService.ts:197,216-217); persistent-mask space (model.ts:64) |
| **image** | one `ImageVersionRef` raster's own px | y-down | as page | cleaning model (model.ts:50-57 carries own width/height); derived rasters |
| **display** | `.page-canvas` div top-left, CSS px | y-down | float always | renderer — div sized `page.width*zoom` (EditorWorkspace.tsx:209,220-221) |
| **canvas** | canvas backing store, device px = display×dpr | y-down | float math / int store | renderer canvas layer — **none exists today** (0 `getContext`/`devicePixelRatio` hits — E01); contract for Phase 07 |
| **zoom** | NOT a point space — the scalar of display↔image | — | float, clamped [0.08,4] | store.ts:46/:196/:446-447 (E02 ruling: stays in the union per frozen FR text, modeled as scalar) |
| **crop** | crop BBox top-left, rect-relative source px | y-down | float | geometry lib — `InpaintRequest.crop` dead today (ai.ts:106); tiling precedent maskOps.ts:390-417 |
| **provider** | provider wire origin — **percent 0-100** (detection) or provider-native px (inpaint) | y-down | float | adapter-transient ONLY, never persisted (D12); detection legacy converts once via `Math.round((r/100)*page.width)` (runtime.ts:251-258) |

`ViewportState {zoom, panX, panY, dpr}` (geometry.ts:22-27): **display = image·zoom + pan** (pan in CSS px), **canvas = display·dpr**. The renderer has NO pan fields today (pan = CSS scroll of `.canvas-scroll`, styles.css:105) and NO DPR handling — the type is the forward contract; `assertValidViewport` guards non-finite/≤0/>4 zoom BEFORE any clamp comparison (the `Math.min(NaN,4)=NaN` leak is test-proven caught).

## 2. Transform catalog (`src/shared/cleaning/geometry.ts`)

| Function | Lines | Space path |
|---|---|---|
| `imageToDisplay` / `displayToImage` (+Box) | 48-75 | image ↔ display |
| `displayToCanvas` / `canvasToDisplay` | 78-85 | display ↔ canvas (dpr) |
| `imageToCanvasBox` / `canvasToImageBox` | 88-105 | chained 2-hop |
| `pageToImage` / `imageToPage` + `VersionTransform` | 110-148 | page ↔ image (identity iff original/v0; explicit tf or loud throw) |
| `imageToCrop` / `cropToImage` (+Box) | 153-170 | image ↔ crop — EXACT pure translate |
| `imageBoxToProviderPercent` / `providerPercentToImageBox` | 175-188 | image ↔ provider-percent (runtime.ts:253-258 parity, snap on px side) |
| `snapPixel` / `snapPoint` / `snapBox` | 193-205 | rounding ONLY at persist/raster boundaries |
| polygon ops (`bboxFromPolygon` … `pointInPolygon`, Sutherland–Hodgman clip) | 210-334 | space-preserving |
| `clipBoxToSource`, `assertValidViewport`, `isZoomInvariant`, `assertDisplayImageConsistency` | 350-435 | guards |
| `reAnchorOnResize` / `reAnchorOnCrop` | 442-475 | FR-T5-006 stability |
| `planTileGeometry` | 505-518 | KŌMA tiler (see mask-geometry.md §3) |

Constants (value-parity, import-closure-free): `ZOOM_MIN/ZOOM_MAX/ZOOM_DEFAULT` = store literals (pinned by source-read test) · `SNAP_EPS_PX=0.5` · `ROUNDTRIP_EPS_PX=1` · `GEOMETRY_BOUNDS_EPS_PX=1` (pinned === `BBOX_BOUNDS_EPS_PX`) · `MAX_IMAGE_SIDE_PX=12000` (importService.ts:18, pinned by source-read test).

## 3. Tolerance discipline (math vs snap — E04, mechanically justified)

- **Exact (`===`)**: integer zoom + integer pan + dpr=1 — affine with integer coefficients (hand cases only). Catches accidental float rounding in what must stay exact.
- **Math ε**: doubles — ulp at 10⁴px ≈ 1.8e-12; ≤4-op affine hop ≈ 7e-12; serialization rounding (9 decimals) ≤ 5e-10 ⇒ **ε_math = 2e-9 abs + 1e-9 rel**, per chain length k: ε(k) = (k+1)·1e-9. ~280× headroom over the double bound, 5×10⁵× smaller than 1 px — cannot mask a real bug.
- **Snap ε**: post-snap only — output must be integral AND |a − expected_snapped| ≤ 1; a snap-policy change (floor vs half-up vs half-even) breaks the golden loudly and forces intentional regeneration. Snap probes never mix with math probes (verdict `tolerance.kind` separates them).
- Measured (E02, exhaustive): image→display→image worst |err| = **1 px** for any zoom ∈ [0.08,4]; **exactly 0** for integer zoom at pixel centers ((x+0.5)·k/k pattern). Area after resize within `wf+hf+1` px².

## 4. Provider-space discipline (FR-T5-006 — "provider inputs never use UI coordinates")

Three-layer enforcement (E03 design, adopted):
1. **Type-level**: `MaskSpec` forces `sourceWidth/Height + imageHash` (contracts/cleaning.ts:48-56) — a renderer cannot express UI coords without lying about dims.
2. **Adapter-entry door**: `assertImageSpace(spec, anchor)` (providerSpace.ts:461-482) — `validateMaskGeometry({enforcePageSpace:true})` + hash/dims equality; classified codes only.
3. **Probe-level**: `probeProviderNeverUi` — the plan derived from image dims is byte-identical whatever display-derived perturbation exists (golden family B); `assertDisplayImageConsistency` (geometry.ts:417-435) for the renderer→main boundary (wired Phase 07/16).

**Per-family dims policies** (frozen `PROVIDER_DIMS_POLICIES`, providerSpace.ts:84-159 — Phase-04 capability matrix §2 as code):

| Family | sizeMultiple | maxInputSide | outputDims | overflow | resizeBack |
|---|---|---|---|---|---|
| openai-images | 16 (floor snap) | — (≤3840×2160, aspect [1/3,3] asserted post-snap) | exact-input | tile | required |
| stability-edit | — | — | fixed-mp (4MP ±0.5, aspect ±1%) | downscale | required |
| replicate-flux-fill | — | 1440 | expected-after-plan | tile (effective cap 1440) | required |
| replicate-lama / fal-mask / clipdrop-clean | — | — (clipdrop ≤16MP, loud reject) | exact-input | tile | none |

`deriveProviderDimsPlan` (providerSpace.ts:378-398): universal tiling trigger = max side > 1800 (KŌMA) OR mask bytes > family cap; `tileCap = min(1800, maxInputSide)` (central adjudication 06-2 — see mask-geometry.md §3); direct path: openai ÷16 both dims (image AND mask through the same affine — D2), flux uniform rational downscale (gcd-reduced, e.g. 1600×1000 → 1440×900 = 9/10), stability as-is (provider re-normalizes).

**Response dimension validation (S5-008 — "dimension validation on every provider response")**:
- `validateProviderResultDims(resultDims, plan, policy)` (:412-435): exact-input/expected-after-plan ⇒ result === request dims; fixed-mp ⇒ aspect ±1% AND area ∈ [3.5,4.5] MP; invalid dims ⇒ `'invalid-dims'`.
- `validateResizedBackDims(resized, plan)` (:441-452): after resize-back, EXACT equality with `targetWidth/Height` — "the return must equal the target, not 'approximately honest'".
- Caller contract (documented, entity write deferred to Phase 09/10): `ok:false` ⇒ `InpaintingResultEntity.dimsMatch = false` (model.ts:169) + review issue `'wrong-dims'` (model.ts:196) + machine code `PROVIDER_DIMS_MISMATCH` (42nd validation code, this phase's freeze amendment).
- **Export-side guard (design-now, wire-later)**: `assertExportBaseDims` (:492-504) — composite base must come from `originalDims`; clean-dims mismatch ⇒ fallback-to-original + loud reason. `exportService.ts` is CHANNELS strict-pinned — wiring in a documented later phase (the freeze's "124-128" citation corrected to composite :252-257, E01).

## 5. Golden alignment probes (row 6 core — E08)

- **Fixture** `tests/fixtures/cleaning/geometry-golden.json`: **168 cases** (H-01..H-18 hand + S-0001..S-0150 seeded LCG stress, mulberry32 [1814248701, 2654435761, 1, 0], seed 20261109). Ops: zoom 23 · pan 20 · export 21 · crop 21 · percent 20 · resize 19 · identity 20 · provider-dims 21 · provider-tile 3. No committed binaries — pure numbers.
- **Generator** `scripts/gen-geometry-golden.mjs`: expected values computed by the REAL modules via one `npx tsx -e` eval (file:// imports); **two-pass byte-identical refusal** (39,400 bytes/pass) before writing; regeneration is byte-stable (sha256 `fa273ffe41391bf5…`). No `Date.now`/`Math.random` anywhere.
- **Harness** `tests/helpers/geometryProbes.ts` (413 lines): probe families A (display↔image round-trip/stability/clamp), B (provider-never-UI, dims guard, tiling, downscale), C (crop/percent/reanchor) + `assertGoldenCase` tolerance dispatch + FULL-violation-dump asserters.
- **Test** `tests/unit/golden-alignment-probes.test.ts` (8 its, 161 ms): schema/version pins (all three module versions) · key-set+order frozen · families A/B/C vs golden · **adversarial sentinels** (y-flip and right/bottom off-by-one mutations PROVEN to break the golden — positive control) · determinism double-pass (bit-identical re-derivation) · import-freeze (geometry imports exactly `../domain/types` + `./model`; providerSpace's 5 specifiers frozen).
- **Complementarity** (vs visual-regression goldens): geometry goldens lock the coordinate ALGEBRA as numbers across the row-6 triangle; visual goldens lock rendered PIXELS. Geometry-green + visual-red ⇒ the fault is rendering, not mapping — the two families bisect the failure domain. Compensating errors (both directions wrong, renders fine at zoom 1, misaligns at 2.67/dpr 2) are exactly what pixel goldens cannot isolate.

## 6. Six-gates analysis (E05 — path scope with file:line)

All six gates police typesetting/domain-pins/channel/agent paths only — **blind to every Phase-06 path** (new files under `src/shared/cleaning/`, `tests/**`, `scripts/gen-geometry-golden.mjs`, `docs/stage-05/masks/`). The single gate-relevant hazard — `exportService.ts` (CHANNELS strict bit-pin vs 0db1552) — was NOT touched. DEPS-pin constraint honored: geometry/providerSpace add zero imports into the 5 pinned domain files. `src/shared/**` compiles under BOTH tsconfigs (lib-agnostic: no `node:`, no DOM-only types).

## 7. Verification battery (full, over the committed state)

typecheck 0/0 · ESLint 0 err / 213 warnings (baseline unchanged) · build ✓ · **111 files / 1463 tests + 1 inherited skip** · ALL-GATES-OK 6/6 · fixture byte-stable across regenerations.

## 8. Limitations (explicit)

- Probes prove the algebra and the provider-side derivation contracts — **no live provider traffic exists yet** (V1-V8 live probes are Phase 09/10 per the capability matrix; mock identity passthrough is never cited as provider success — standing rule).
- `zoom` space carries no point transform by design; `provider` space is adapter-transient and never persisted (D12) — both documented, tested at the type level only.
- The renderer's two ad-hoc `/zoom` sites and the runtime percent conversion remain unwired (substrate discipline — see mask-geometry.md §7); their replacements are parity-pinned so the swap is behavior-neutral when it lands.
