# ADR-0008 — Single Layout Truth: Architecture B Bridge (Engine-SVG in Preview)

**Status:** ACCEPTED (Stage 04 · Phase 05) · **Date:** 2026-11-03 · **Supersedes:** implicit dual-engine status quo (defect S4-001 CRITICAL)

## Context

The repository ships **two independent layout engines** today:

- **Preview** (screen): DOM/CSS text spans rendered by Chromium (`EditorWorkspace.tsx:134–171`) — Chromium
  performs its own shaping, wrapping, baseline and alignment. No `<canvas>`/`fillText` anywhere.
- **Export**: `TextLayoutEngine` (HarfBuzz → glyph paths → SVG → sharp) in `exportService.ts:95–120`.

Eight of nine parity axes diverge (font, shaping build, wrap, baseline, bidi, align, autofit, clip) —
WYSIWYG is structurally unattainable (defect **S4-001**, corroborated independently by P01-A01/A04/A05/A08/A09
and consolidated in `docs/stage-04/audit/current-defects.md`).

## Decision

Adopt the **B bridge** from Stage-04 Phase-04 reference research as the single-layout-truth architecture:

1. **One engine.** All text layout — preview AND export — flows through the main-process
   `TextLayoutEngine` (this stage's unified model). No second layout computation anywhere.
2. **Bridge B (now → Phase 17):** the engine emits `{ TextLayoutResult, SVG }` (via the existing
   `layoutToSvg`); the renderer displays that SVG as an image (data URL / blob URL `<img>`); zoom is a pure
   post-layout affine (`transform: scale`, origin top-left) so coordinates in model/canvas/export are never
   recomputed per zoom level.
3. **Target C (future migration, out of Stage-04 scope unless Phase 17 completes early):** worker +
   `OffscreenCanvas` rasterization in the renderer, same layout result — only the rasterization moves.
4. **Shared helper contract:** a single `layoutTextBlock(shaper, fontsDir, spec)` entry (extracted in
   Phase 17 from `exportService.rasterizeTextLayer`) is the ONLY path both the `text:layout` IPC handler and
   the export pipeline may call. Parameter drift (hardcoded fontPath, dropped lineHeight/overflow) becomes
   structurally impossible.
5. **Editing overlay (Phase 16):** caret/hit-test/selection ride a DOM overlay positioned from the
   engine's **absolute cluster map** (`PositionedGlyph.absCluster`, introduced in Phase 05) — never from
   re-measured DOM text.

## Consequences

- **Preview loses native text selection** until Phase 16 ships the overlay (accepted bridge cost; selection
  via PropertiesPanel remains).
- **IPC latency per edit**: layout requests must be debounced (~300 ms trailing) in the renderer; IME
  live-feedback is a documented limitation of bridge B (resolved by target C).
- **`ShapingService` concurrency**: shared mutable state (`setScale`) must be serialized or made
  per-call under concurrent preview+export (Phase 08, defect S4-016).
- **No silent DOM fallback**: if the engine fails, the preview renders a placeholder — falling back to
  Chromium text would resurrect the dual-engine defect.
- CSP already permits `img-src data:` (`src/renderer/index.html`) — no security posture change.

## Phase-05 deliverables landing this decision's substrate

- Unified text data model with absolute cluster map: `src/shared/typesetting/model.ts` (S4-005 model half).
- Input validation boundary: `src/shared/domain/validation.ts` (NEW-03-01/02/03).
- Stage-3 intake contract: `src/shared/contracts/intake.ts` (FR-T4-018).
- `LayoutOutcome` classified result threading through pipeline/agent/export consumers.

## Compliance

- Cloud-AI policy: unaffected — zero AI calls; local programmatic processing only (NFR-T4-007).
- FR-T4-014 (rendering integration) and FR-T4-015 (export parity) trace to Phases 17/19; this ADR is
  their architectural prerequisite, decided per the Phase-03 repair-priority guidance item 1.
