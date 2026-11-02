# STAGE 04 — PHASE 03: EXISTING TYPOGRAPHY ENGINE INVENTORY

**Audit target:** `stage-4/arabic-rtl-typesetting @ 804f67d` (baseline `main @ 5f3f0e5` + P01/P02 docs).
**Method:** 10 independent read-only subagents (P03-A01..A10, verbatim reports in `agents/phase-03-reports.md`)
+ Main Agent first-hand read of all four engine modules. Evidence citations are `file:line` at the audited SHA.
**Gates at audit time (independently re-run by P03-A10):** typecheck 0 · lint 0 errors/161 warnings · **242/242 tests**.

---

## 1. Module inventory (per spec: path, class/function, input, output, dependencies, call graph, runtime behavior, test coverage, known defects, integration status)

### 1.1 `src/main/services/typesetting/bidi.ts` (147 L)
- **Exports:** `BidiRun` (interface), `charClass(ch)`, `splitRuns(line, base)`, `visualRuns(line, base)`, `wrapWords(text, maxWidth, measure)`, `MIRRORS`.
- **Input/Output:** logical single-line string + paragraph base dir → direction-constant runs `{text, dir, start}` (start = index in the logical line); `visualRuns` = L2-lite reordering (run-array reversal for RTL base).
- **Dependencies:** none (pure). **Callers:** layout.ts:3 (`splitRuns`, `visualRuns`), bidi.test.ts (all).
- **Runtime behavior:** code-point-safe iteration; digits (incl. Arabic-Indic + ٫٬, PL3-092) classed L; whole Arabic block 0600–06FF classed R (incl. harakat, tatweel, U+060C — P03-A03-D03); N1/N2-lite neutral resolution incl. sos fix (PL3-093); no X-rules/isolates/N0/W1/W2/L1 (P03-A04 table). Probed: **visually equivalent to UAX#9 on 20/26 vectors** (oracle: bidi-js 1.1.0).
- **Tests:** tests/unit/bidi.test.ts (11 cases) + corpus tier1Bidi 12 vectors.
- **Known defects:** A03-D01/D02 (mark cluster split), A03-D03 (U+060C), A04-D01 (N0 bracket split), A04-D02 (AN/EN collapse), A04-D03 (no X-rules).
- **Integration:** production-critical via layout; `wrapWords`+`MIRRORS` dead/test-only.

### 1.2 `src/main/services/typesetting/shaping.ts` (143 L)
- **Class:** `ShapingService` (`create(fallbackFontPath)`), methods `shape(text, {sizePx, fontPath?, direction?})`, `glyphPath(fontPath?, gid, sizePx?)`, `upem(fontPath?)`, `font(path)` (cache), `ensure()`.
- **Input/Output:** single-direction run text → `ShapedRun {glyphs: {gid, cluster, xAdvance, xOffset, yOffset}, width, direction, text}`.
- **Dependencies:** `harfbuzzjs` 1.6.4 (ESM/TLA, dynamic import, `globalThis.__zenithDynamicImport` bridge for the CJS Electron bundle); `node:fs`.
- **Callers:** layout.ts:2, effects.ts:6, exportService.ts:36, runtime.ts:11-12, zenithAgent.ts, ipc.ts:20 (ensureShaper :157-158).
- **Runtime behavior (probes P03-A05):** pooled hb.Buffer + reset (PL3-176 verified alias-free, `alloc=1 reuse=199`, 0 mismatches); `guessSegmentProperties` + explicit `setDirection` (R4 fix load-bearing); HarfBuzz WASM 15.0.0 — default features ON (kern/liga/rlig/mark/mkmk/calt/init/medi/fina), 3rd-arg `features` supported but never passed; clusters run-relative; `setScale` before each use (shared-mutable font object — latent stale-scale footgun); fonts Map never evicts; **duplicate instance** (ipc + zenithAgent).
- **Tests:** shaping.test.ts (5), corpus tier2Shaping 12.
- **Known defects:** A05-D01..D10 (yOffset dropped downstream is layout's, not shaper's; absolute cluster map absent; features/script/lang unused; tofu; VF unused).
- **Integration:** production-critical on export/pipeline/agent paths; NOT used by the renderer preview (Chromium shapes there — S4-001).

### 1.3 `src/main/services/typesetting/layout.ts` (203 L)
- **Class:** `TextLayoutEngine(shaper, fontPath)`, method `layout(text, box, style) → TextLayoutResult {lines: LineLayout[], fontSize, overflow, heightPx}`; `layoutLine` (visual runs → per-run shape → positions + logical alignment); `measure` (per-run directional, PL3-095); standalone `layoutToSvg(shaper, result, opts)` (glyph paths, clipPath PL3-094).
- **Input/Output:** text + `{w,h}` box + `LayoutStyle{fontSize, minFontSize, lineHeight, align, direction, autofit}` → positioned glyphs `{x, y, gid, cluster, advance}` + segments `{text, x, width, dir}` per line.
- **Dependencies:** shaping, bidi. **Callers:** exportService.ts:37/103-117, runtime.ts:12/495, zenithAgent.ts:225, tests, scripts.
- **Runtime behavior:** greedy wrap on `\s+` with shaped widths; width-aware autofit (PL3-094) via integer binary search `max(4, min(minFont, font))..font`; baseline `(i+0.8)*lineH` (magic — no font metrics); newlines collapse (multi-paragraph lost); no padding; overflow honest for finite inputs but **NaN-box lies** (A10-D01); empty text clobbers fontSize (A10-D02); determinism proven (byte-identical ×200).
- **Tests:** autofit.test.ts (4), corpus tier3Layout 15 + determinism.
- **Known defects:** S4-002 (yOffset dropped :88 — marks+dots misplaced 1–20px, shadda+fatha overlap), A05-D02 (run-relative clusters), A07-D01..D09, A10-D01/02/03.
- **Integration:** production-critical export/pipeline/agent; renderer preview ignores it entirely.

### 1.4 `src/main/services/typesetting/effects.ts` (232 L)
- **Exports:** `renderEffectsSvg(shaper, layout, stack, opts, fillColor)`, `rasterizeEffects`, `compositeEffects`, `validateEffectStack`.
- **Input/Output:** TextLayoutResult + `TextEffectStack` (shadow/glow/outline/hollow/gradient + rotation/scale) → layered SVG → PNG (sharp) → composite.
- **Dependencies:** shaping, layout types, ballon.ts types, sharp. **Callers:** engineDispatch.ts:25 (validate only), tests, scripts/l2-visual-evidence.mjs — **zero production render callers**.
- **Runtime behavior:** glyph-path-only layers (no `<text>` — Arabic shaping unity guaranteed); esc() SVG-injection-safe (PL3-030); gradient userSpaceOnUse fix (PL3-107); density 96 + resize-fill (inconsistent with export's density-72 1:1).
- **Tests:** l2-effects.test.ts.
- **Known defects:** A01-D04/A09-D08 (unreachable end-to-end: no TextBlock effects field, no UI caller); A09-D10 (density inconsistency).
- **Integration:** **orphaned engine** — built in L2, never wired.

### 1.5 `src/main/services/editor/textOps.ts` (274 L)
- **Exports:** `planFindReplace`, `planBatchFormat`, `transformCase`, find helpers.
- **Callers:** engineDispatch.ts:52/98 (IPC textFindReplace/textBatchFormat — live handlers, **zero renderer callers**), tests.
- **Known defects:** A03-D05/D06 (cluster-blind replace; astral case no-op). **Integration:** exposed-but-unused from UI; bypasses renderer store if called.

### 1.6 `src/main/services/editor/regionOps.ts` (249 L)
- **Exports:** `fitTextToBubble` (bbox-only, margin 8, lineHeight 1.6 hardcode), `associateRegionsToBubbles`, `extractBubbleRegion`, `coverageRatio`, `planRegionEdit` (test-only), internal wrap w/ injected MeasureFn.
- **Callers:** zenithAgent.ts:18/335 (fitTextToBubble only). **Known defects:** A07-D01/D06/D09 (bbox-only, `void polygon` upstream, PL3-095 regression on the agent measure path). **Integration:** partial (agent bubble-fit only).

### 1.7 Renderer text path (preview + editing)
- **`src/renderer/app/EditorWorkspace.tsx`** (184 L): text layer rendering = CSS div (:147-171) — direction/fontFamily/fontSize/lineHeight/textAlign/color/fontWeight; italic/letterSpacing/outline/autofit/minFontSize dropped; **textAlign LTR mapping bug** (:159 — start→center, end→left); no overflow:hidden; no canvas/fillText; zoom = multiplicative CSS.
- **`src/renderer/editor/PropertiesPanel.tsx`**: the ONLY edit surface (textarea :26-31, dir hardcoded); font dropdown = 5 families, 3 unshipped; no minFontSize/direction UI.
- **`src/renderer/state/store.ts`** + **`src/shared/editor/commandStack.ts`**: whole-string patches; per-keystroke command + historyPush + full-page pageUpdateState (S4-006, A08-D01); no coalescing (capacity 200, shift-overflow); dual undo systems (browser textarea undo vs CommandStack).
- **Integration:** preview is a parallel universe to the engine (S4-001) — the renderer never receives layout results.

### 1.8 Consumers (pipeline / agent / export / DB)
- **`src/main/services/pipeline/runtime.ts:440-516`** typesetting step: draft translations → TextBlock (hardcoded default style) → autofit vs region bbox (or fallback box) → writes back ONLY fontSize+renderedAt (**overflow/heightPx discarded**, A01-D03/A07-D02); status draft→approved.
- **`src/main/services/agent/zenithAgent.ts`**: typeset/fix-formatting (layout :225, overflow→reviewQueue :235), bubble-fit (:321-354, `void polygon` :339, measure regresses PL3-095 :335-337), apply-font (unvalidated family strings :194-208).
- **`src/main/services/export/exportService.ts:95-120`**: rasterizeTextLayer — hardcoded font (:101), consumed fields vs 6 ignored (fontFamily/bold/italic/letterSpacing/outline*), clip=box, mapLimit 4, sharp 1:1; 6 formats (PSD raster layers — no editable text; PDF raster; CBZ/ZIP). No parity harness (export.test.ts = structure-only).
- **DB (schema.sql):** `text_blocks` (style JSON roundtrip, 6/13 keys unread), `translations` (draft→approved), `font_profiles` **dormant** (0 r/w, type drift), `bubbles`/`characters` never written.

## 2. The real end-to-end path (verified)

```
User Input (PropertiesPanel textarea / pipeline translation rows)
  → Text Model (TextBlock.text + TextStyle JSON in SQLite text_blocks)   [logical text preserved ✓]
  → Bidi (splitRuns/visualRuns, main-process, export/pipeline/agent only)
  → Shaping (ShapingService.shape per run, harfbuzzjs WASM)
  → Layout (TextLayoutEngine.layout + autofit)                            [measured truth ✓]
  → Canvas/Preview: ⚠️ NONE of the above — Chromium CSS renders instead (S4-001)
  → Export (layoutToSvg → sharp → composite: PNG/JPG/PDF/CBZ/ZIP/PSD)
```

## 3. Orphan/dead code census (verified, see A01 table)

`MIRRORS` (dead), `wrapWords` (test-only), `transformCase` (test-only), `fonts:dir` IPC (unreachable), `projectRestore` (unreachable), `historyApply` (no-op), `font_profiles`+`fallbackChain` (dormant), `bubbles`/`characters` tables (never written), effects render path (unreachable), regionOps helpers (test-only), `NotoSansArabic-VF.ttf` (dormant asset), 9+ preload API methods (exposed-but-unused).

## 4. Test coverage summary (typography-relevant)

242 total. Typography core: shaping (5), bidi (11), autofit (4), typography-corpus (39 entries / 3 tiers, deterministic ×2), r4-regressions (direction fix), l2-effects, l2-text-ops, l2-region-ops, export (structure-only), p23 regressions. **Gaps:** 8/24 spec categories missing + 8 partial (A02 matrix); mark-level assertions absent; ~3/242 assertions would catch a silent Arabic glyph-order reversal (A10 mutation hunt); NaN/empty/zero inputs untested.

## 5. Engine health verdict (Main Agent synthesis)

**The main-process core is real and disciplined; the integration surface is half-built.** Strengths: correct HarfBuzz shaping w/ contextual forms + lam-alef composition, per-run directional measurement, deterministic width-aware autofit, honest overflow (finite inputs), pooled-buffer safety, logical-text source of truth in DB, 242/242 green gates. Structural weaknesses, in priority order: (1) dual layout engines (preview CSS vs export HB) — the single largest Stage-4 blocker; (2) mark y-offset dropped — every vocalized glyph mispositioned; (3) no absolute cluster map — editor integration impossible; (4) fontFamily ignored end-to-end + no fallback/coverage; (5) overflow dropped on pipeline/export; (6) bbox-only bubble fitting; (7) grapheme-blind bidi (mark splits, U+060C); (8) robustness holes on degenerate input (NaN/empty/zero). Full registry: `current-defects.md`.
