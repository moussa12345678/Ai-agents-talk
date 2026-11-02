# STAGE 04 — PHASE 04: REFERENCE IMPLEMENTATION & TECHNICAL RESEARCH

**Method:** 10 independent research subagents (P04-A01..A10) with live web verification (URLs cited per
finding) + local prior-art reuse (Layer-1/2 research docs). Branch `stage-4/arabic-rtl-typesetting @ ed02d36`.
This document is the consolidated decision input for Phases 05–19. Companion legal doc:
`docs/stage-04/legal/font-and-library-licenses.md`.

---

## 1. Reference projects

### 1.1 Koharu (koharu-rs/koharu, v0.83.5) — P04-A01
- Rust manga translator (23 crates; Tauri+CEF desktop; Vello/WGPU GPU composition). **License: MIT OR Apache-2.0**
  (code legally reusable; Zenith ADR-0001 decision remains: study/reimplement in TypeScript, no copying).
- Text stack: `harfrust` shaping + `unicode-bidi` (UAX#9) + ICU `LineSegmenter` (UAX#14) + jieba + bounded
  hyphenation; per-line constant-bidi-level runs shaped per direction; `reorder_visual` = L2.
- **Autofit: `largest_fitting_font_size` = 8 descending probes + bisection refinement (0.01) because balloon
  fit is explicitly NON-MONOTONIC** (layout.rs:390) — Zenith's plain bisection assumes monotonicity (Phase 13 input).
- Grapheme-safe script-based font fallback (`fontique`), symbol/emoji fallback families, pinned font catalog
  with byte-budget cache (Phase 10 input). Bubble "lobes" polygon division for joined balloons (Phase 13).
- Vertical CJK: `WritingMode::VerticalRl` + `vert`/`vrt2` + centered punctuation pass.
- Already adopted in Zenith (local `docs/research/KOHARU_AUDIT.md` + code cites): run model, per-run shaping,
  bisection autofit baseline.

### 1.2 KŌMA Studio (klaus-2/koma-studio, v1.3.1) — P04-A02
- Bun/Turborepo monorepo, **Electron 44 + React 19 + zustand 5** (v2 moving to Tauri/Rust). **License: MIT.**
  No code relation to BallonsTranslator (only CTD model compatibility; CTD itself GPL — irrelevant to Zenith, cloud-only).
- Text = **Canvas 2D fillText per same-style run**; graphemes via `Intl.Segmenter`; fonts via system list +
  `FontFace` data-URL registration. **ZERO RTL/Arabic engine support** (no ctx.direction, no bidi; vertical/circular
  drawn per code point → isolated forms; Latin-only hyphenation inserting "-").
- **Anti-patterns to avoid:** per-grapheme measurement (isolated-form width trap), per-code-point vertical
  drawing, Latin-only hyphenation applied to Arabic.
- **Worth adopting:** `fitProfile` band narrowing — per-line `widthAt(y)` from bubble geometry + safe-zone
  insets (rounded: ~5%w/16px cap, 20%h/60px cap; square: 2%/15px) (Phase 13); `inferAutoFontBounds`
  (max = min(h·0.95, w·0.88), min = 15%, clamp 1–300) as autofit bounds; **debounced snapshot history**
  (300ms `queueCommit` + `isRestoring` guard, limit 40) — corroborates the Phase-16 coalescing fix;
  `RenderTextStyleRange` (start/end + Partial<style> over grapheme indices) as the rich-text model.

### 1.3 BallonsTranslator (dmMaze, v1.5.20 @ 7fe9979) — P04-A03
- **Upstream frozen at our Layer-2 audit pin** (no commits since 2026-10-31; all recent text-relevant changes
  already inside local forensics) — parity targets are stable, no re-audit needed.
- BT has **zero custom bidi/shaping (Qt does everything)** — Zenith's own stack is the differentiator AND the risk.
- Arabic user pain upstream (GitHub issues): #592 letter dots blur at small sizes (font quality), #766 autofit
  overshoot from OCR-trusted font sizes, #407 dual-language projects. **Direct product insights:** prioritize
  hinting-quality Arabic fonts + conservative autofit clamp + OCR-size sanity bounds.
- License: GPL-3.0-or-later — clean-room rule unchanged (zero BT code in Zenith; behavioral study only).

## 2. Library decisions (Phase 06–11 inputs)

### 2.1 Shaping — **stay on harfbuzzjs 1.6.4** (P04-A04)
Latest npm release (2026-10-22; HarfBuzz 15.0.0 WASM); no upgrade exists. Only candidate meeting all four
Stage-4 needs (absolute clusters incl. `setClusterLevel`, feature control via `shape(font, buf, features[])`,
metrics via `hExtents`, coverage via `nominalGlyph`). Alternatives disqualified: fontkit (stale 2+ yrs, no
cluster levels/bidi), opentype.js (hand-rolled shaper w/ documented tashkeel/mark bugs), typr.js (delegates
to its own HarfBuzz WASM anyway). Keep the `globalThis.__zenithDynamicImport` ESM/TLA bridge (inherent to v1+).

### 2.2 Bidi — **adopt bidi-js 1.1.0 as the resolver** (P04-A05)
MIT; UAX#9 rev 13.0.0 with official BidiTest/BidiCharacterTest conformance (X-rules, isolates, N0, W1, W2 —
every class our hand-rolled resolver fails); fresh maintenance (2026-09); 5.8KB gzip; already in our tree as
transitive dep (jsdom→dom-selector→bidi-js) — promotion is license-safe. Integration pattern verified in-repo:
`getEmbeddingLevels` → parity-run splitting (`levels[i]&1`) keeps logical order + absolute UTF-16 indices
(drop-in for `BidiRun`); `getReorderSegments` per line for L2; `auto` mode = spec-exact P2/P3 first-strong.
**Re-baseline the 20/26-equivalence corpus to bidi-js truth via a dual-implementation diff harness** (expect net
gain). Keep HarfBuzz mirroring; retire the hand-rolled core, keep `bidi.ts` as thin wrapper.

### 2.3 Line breaking & graphemes (P04-A06)
- **Graphemes: `Intl.Segmenter` only** (Node 16+/Chromium 87+ floor; Electron 45 = V8 15.6/ICU 78.2; Node 22 =
  V8 12.4). No `graphemer` fallback (would downgrade data to Unicode 15 and add a second path).
- **UAX#14: `@cto.af/linebreak` 5.0.0** (MIT, 2026-10-25, Unicode 18, TS types, tailorable) — or conservative
  fallback `linebreak` 1.1.0 (PDFKit engine, Unicode 13, battle-tested). Arabic verified safe in both (AL
  class stable 13→18; LB28/LB9 = no intra-word breaks).
- Arabic wrap stopgap: `Intl.Segmenter('ar',{granularity:'word'})` ≈ UAX#14 break set for plain Arabic prose
  (fails only on digit runs LB25, hyphens/slashes, CJK).
- Chromium breaks lines with ICU (Unicode 17 + kashida tailoring) → **JS-lib vs CSS divergence is unavoidable;
  the only mitigation is the single-layout-authority decision** (§3).

## 3. Preview/rendering architecture — **decision input for Phase 05/17** (P04-A08)
Prior art: no professional editor ships two layout engines. Figma = one C++/WASM engine + WebGL (screen =
export); tldraw = browser-as-single-truth (DOM text + foreignObject export); Excalidraw = canvas
measureText/fillText pair; Photopea/Skia = one engine feeding screen and all exports.
- **A (renderer fillText):** fixes measure/draw but stays a second shaper; `ctx.direction`/`letterSpacing`
  cannot expose clusters → S4-005 caret remains unsolvable. Rejected as target.
- **B (engine SVG → renderer `<img>`):** true single truth NOW using existing `layoutToSvg`; typst-style
  streaming; cost = IPC per edit (fine debounced for bubble-scale text, weak for live IME). **Phase-05 bridge.**
- **C (harfbuzzjs + OffscreenCanvas in a renderer worker):** same npm module as export; `glyphToPath`→`Path2D`;
  no CSS-font dependency (kills preview half of S4-003). Wiring cost, not algorithmic risk. **Phase-17 target.**
- **D (replicate engine geometry in CSS):** must fake wrap/baseline/kerning/yOffset/clusters — fragile. Rejected.
- Zoom: use `transform: scale()` (tldraw pattern), NOT `fontSize*zoom` multiplication (aggravates NEW-03-04).
- Caret/IME: DOM editable overlay (tldraw/Excalidraw pattern) but **positioned from the engine's absolute
  cluster map** (Phase 16), never DOM measurement.
- Electron fonts: `file://` @font-face is CORS-opaque — use privileged custom protocol + CSP `font-src`, or
  `new FontFace(family, arrayBuffer)`, or skip webfonts entirely (HB blobs / Path2D don't need them).

## 4. Vertical text (FR-T4-012) — P04-A09
harfbuzzjs 1.6.4 exposes everything needed (`Direction.TTB`, `yAdvance/yOffset`, `vExtents`,
`glyphVAdvance/Origin`, feature arrays for `vert`/`vrt2`). Koharu model to copy: TTB shaping + Y-axis pen +
centered-punctuation pass. BT's vertical_layout.py (UAX#50/JLREQ sets) is the test-category source.
**Arabic vertical = out of scope** (no vertical Arabic tradition; if ever contractually required, rotate the
shaped horizontal run 90°, never shape TTB). Minimal implementation outline (8 steps) archived in the agent report.

## 5. Adoption decision table (research → phase)

| Decision | Source | Phase |
|---|---|---|
| Single layout truth: B bridge → C target; zoom via transform:scale | P04-A08 | 05 (ADR), 17 |
| bidi-js as resolver, thin wrapper, dual-impl diff harness, corpus re-baseline | P04-A05 | 07 |
| Intl.Segmenter graphemes everywhere; @cto.af/linebreak (or linebreak) for UAX#14 | P04-A06 | 06, 11 |
| Stay harfbuzzjs 1.6.4; use features[]/setClusterLevel/hExtents/nominalGlyph/setVariations | P04-A04 + P03-A05 | 08–10 |
| Non-monotonic autofit (descending probes + refine) + readability floor | P04-A01 Koharu | 13 |
| fitProfile `widthAt(y)` band narrowing + safe-zone insets; bubble lobes polygons | P04-A01/A02 | 13 |
| Font bundle set of 8 OFL families (Amiri/Cairo/Tajawal + Kufi/El Messiri/Lalezar + 2 Noto VFs); Felfel & Abdo Free BLOCKED | P04-A07 | 10 |
| Debounced (300ms) coalescing + restoring guard for undo/persistence | P04-A02 KŌMA | 16, 18 |
| RenderTextStyleRange model for rich text | P04-A02 | 05, 14 |
| Vertical: TTB + vert/vrt2 behind contract gate; Arabic-vertical excluded | P04-A09 | 15 |
| Hinting-quality fonts + conservative autofit clamp + OCR-size sanity bounds | P04-A03 BT issues | 13, 20 |

**Verbatim agent reports for this phase** are archived in `docs/stage-04/agents/phase-04-reports.md`
(condensed from the 10 subagent outputs; every URL citation preserved in the sections above).
