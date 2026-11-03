# ADR-0012 — Font Registry, Fallback Chain, and Variable Axes

**Status:** ACCEPTED (Stage 04 · Phase 10) · **Date:** 2026-11-03 · **Closes:** S4-003, S4-004,
NEW-03-06 · **Acceptance:** #8 (font fallback — evidence-backed), #9 (font profiles persisted —
Phase-10 half) · **Panel:** P10-A01..A10

## Context

Until this phase `fontFamily` flowed in every style object but was ignored end-to-end: five
production sites hardcoded the Naskh path (S4-003), NotoSansArabic-VF shipped dormant, no
glyph-coverage detection existed and unmapped characters silently rendered .notdef tofu (S4-004),
`font_profiles` and `fallbackChain` were dormant with a type/schema drift, and the variable-font
axes probed in P08/P09 (wght/wdth) had no activation path (NEW-03-06).

Load-bearing probe facts (P10-A01/A02/A04/A06):

- Family names come from the fonts' own name tables: `face.getName(1)` returns exactly
  **"Noto Naskh Arabic"** and **"Noto Sans Arabic"** — the UI default matches verbatim; no
  re-baselining needed.
- **Unmapped code points always shape to gid 0** in every context (probed 12 combinations);
  astral emoji produce exactly one .notdef with cluster = high-surrogate index. A cmap-based
  detector false-positives on ŭ/ĝ/U+2011 (HarfBuzz compat-decomposes them — covered in truth);
  **the shaped-gid scan is the only honest ground truth**.
- The two shipped fonts are near-identical in coverage — but **Naskh lacks U+014A (Ŋ) while Sans
  covers it (g1427)**: a genuine glyph-fallback chain exists on-disk, no synthetic font needed.
- `setVariations` is per-font-object shared state with **no readback and no per-shape scoping**;
  the interleave leak was confirmed by probe (a default-width query returned the 700-weight
  width). `setVariations([])` reliably resets. hExtents does NOT respond to wght (no MVAR);
  advances do (Naskh 'العربية' +10 font units @700, Sans 'محمد' Δ15 px @100).
- Each project is its own SQLite file → a `project_id` column in `font_profiles` would be
  redundant denormalization; the repo's own convention (listHistory/listJobs) injects projectId
  at read-time.

## Decision

1. **`FontRegistry`** (`src/main/services/typesetting/fontRegistry.ts`): family→file with disk
   discovery; **strict `resolve()`** (throws `FONT_FAMILY_UNKNOWN` with the available list — write
   boundaries: apply-font, future UI pickers) and **lenient `resolveOrDefault()`** (falls to the
   Naskh default with a machine-readable warning — render boundaries: legacy DB rows still
   typeset, every substitution declared); `listFonts()` probes name tables + `getAxisInfos` (on
   **Face**) through the shaper's existing face cache.
2. **Resolution lives inside `layout()`** (`resolveShaping`): the registry is an optional third
   constructor argument; absent → byte-identical legacy behavior (pinned by a no-regression
   test). `fontMetrics`, `buildCacheKey`, `measure`, `tryWrap`, `layoutLine` all consume the
   **resolved** path. The five hardcode sites now construct with `registry.defaultFontPath()` +
   registry (ipc/ensureShaper, zenithAgent, runtime typesetting+export, exportService — the
   `exportService.ts:101` constant deleted).
3. **Per-run fallback** (`shapeRun`): shape with the primary; scan gids; if any gid 0 → re-shape
   the whole run with each entry of `style.fallbacks` (families via registry; bare .ttf/.otf
   paths accepted for registry-less test contexts) until a zero-tofu attempt; first clean wins;
   otherwise the last attempt stands and its code points are recorded. Documented limitation:
   harfbuzzjs cannot composite-shape — a mixed-coverage run renders entirely in the fallback
   font.
4. **No silent tofu**: `TofuReport {count, codepoints, fontTried, fellBack}` aggregated across
   lines and attached to the ok-branch result whenever any gid 0 remains; the detector reads
   **shaped gids** (never cmap); code points resolve via surrogate-aware `codePointAt` on the
   run text. `coverage(fontPath?, text)` (nominalGlyph-based, 0.11 µs/cp) is the cheap
   predictive API for pre-flight roles.
5. **`ShapedRun.fontPath` + `PositionedGlyph.fontPath` (always stamped)**: `layoutToSvg` and
   effects' `collectGlyphPlacements` extract paths from the font that actually shaped each glyph
   — a fallback run renders with its own outlines (the parity-critical detail; the shadow site
   in effects.ts fixed alongside).
6. **Variable axes**: `shape({…, variations?: Record<string, number>})` marshals to
   `hb.Variation[]`, applied as **set → shape → reset inside try/finally** (the shared-mutable
   hazard closed; A-B-A′ discipline pinned by test). `TypesetStyle.variations` +
   `TypesetStyle.fontWeight`; resolution order: explicit `variations.wght` > `fontWeight` >
   `bold→700`. Values are **engine-trusted**: HarfBuzz clamps to the axis bounds exactly
   (probe: Naskh wght 10000 ≡ 700); unknown axis tags are silently ignored by HarfBuzz —
   our validation gates the tag *format* (`/^[a-z0-9]{4}$/`), not the axis's existence in
   each font (a `fontAxes` registry query exists for future per-font validation).
   hExtents invariance keeps the P08 baseline policy intact.
7. **font_profiles activated** (`ProjectService` CRUD: list/get/upsert/delete with `newId('fp')`,
   `fallback_chain` JSON at the TEXT boundary, corrupt JSON → `[]` defensively). The
   **projectId drift is resolved by read-time injection** (per-project DB convention — no column,
   no ALTER). A **user_version-gated migration runner** lands in `openProjectDb` (v2 = empty —
   the runner itself is the deliverable; future migrations chain on it; old-DB → open → v2
   stamped, seeded rows preserved — migration test pinned). The pipeline typesetting step wires
   profile `fallbackChain` into the style when the profile family matches the block's.
8. **`ENGINE_VERSION` → `stage4-1.2.0`**: fallback changes output for previously-tofu texts
   (different gids/advances → different wrap/autofit) under an unchanged (text, fontKey,
   styleHash) — the bump isolates stale cached geometry (PHASE-08 precedent).

## Consequences

- A Sans-styled block now shapes, lays out, exports, and takes effects with Sans outlines
  end-to-end (S4-003 closed at the engine level; the UI family list trimming to shipped
  families and packaging more OFL fonts is a UI/packaging task registered for Phase 16/18 —
  the 3 unshipped families in PropertiesPanel cannot resolve and now fail loudly instead of
  rendering Naskh silently).
- Validation gates added: `FALLBACKS_INVALID`, `VARIATIONS_INVALID`, `VARIATION_AXIS_INVALID`,
  `VARIATION_VALUE_INVALID`, `FONT_WEIGHT_INVALID` (classified rejection at the layout boundary).
- **Every substitution declared** (P10-A08/A09 binding conditions applied): unknown primary
  families surface as `fontWarnings` on the ok-branch result; unknown *fallback* families are
  **skipped honestly** with a declared warning (never silently substituted with the default —
  the probe-confirmed trap: a Sans primary with an 'Amiri' fallback must not try Naskh); the
  runtime typesetting step relays tofu reports and font warnings into the existing job-warning
  channel (`addJobEvent('warn', …)`).
- Phase 14's bold decision now has a real seam: VF wght 700 (both fonts cover it) vs synthetic
  bold; italic has no `ital` axis in either font (synthetic or alternate-file only — documented).
- lint: 0 errors / 162 warnings (was 158 — +4 `no-explicit-any` at new WASM interop seams, same
  class as the existing population).
- Tests: font-registry (5), fallback-coverage (8), vf-axes (5), font-profiles integration (5),
  corpus T2-24..26 with kinds `fallbackTofuReported`/`fallbackChainCovers`/
  `fallbackNoFalsePositive` (59 entries). Engine version pins updated (2).

## Compliance

- Pure local algorithmic processing (NFR-T4-007); zero new dependencies; no fonts added (the
  8-family OFL expansion stays behind the license-verification gate — packaging task).
- Panel: 10 real subagents (P10-A01..A07 analysis; A08–A10 verification); verbatim archive in
  `docs/stage-04/agents/phase-10-reports.md`.
- Gates (canonical `npm run typecheck`): 0/0 · lint 0 err/162 warn · **43 files / 411 tests** ·
  build 0.
