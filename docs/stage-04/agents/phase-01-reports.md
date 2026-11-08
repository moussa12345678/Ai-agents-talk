# STAGE 04 — PHASE 01 AGENT REPORTS (verbatim archive)

10 real, independently launched subagents (P01-A01..P01-A10), parallel execution on 2026-11-02, each
analyzing the fresh clone `main @ 5f3f0e5` from its own specialty. Main Agent wrote all repository
files; agents were strictly read-only (P01-A10 additionally executed the test suite). Reports below are
the agents' final messages, archived verbatim (token-usage footers removed).

---

## P01-A01 — Repository Forensics Agent — verdict: GO

**FILES EXAMINED:** docs/architecture/SYSTEM_ARCHITECTURE.md, DATA_MODEL.md, adr/ADR-0001-to-0007.md; README.md; docs/DEVELOPMENT.md; scripts/build.mjs; tsconfig{,.node,.web}.json; vitest.config.ts; package.json; src/main/{main,ipc,preload}.ts; src/shared/contracts/ipc.ts; src/shared/domain/types.ts; src/shared/editor/ballon.ts; src/main/db/schema.sql; src/main/services/editor/engineDispatch.ts; typesetting/{bidi,shaping,layout,effects}.ts; translation/contextEngine.ts; pipeline/{definitions.ts,runtime.ts}; export/exportService.ts; renderer/app/EditorWorkspace.tsx, renderer/editor/PropertiesPanel.tsx; layer-3 branch docs (via git show).

**COMMANDS RUN:** `git log/status/branch` (HEAD=5f3f0e5, clean); `git log -5 layer-3/cloud-arabic-translation` → failed: no local ref; retried as `origin/layer-3/...` (tip a2f9fe8, based on 25aa2d5, one commit before main's merge); `git ls-tree` + `git show` of TRANSLATION_REQUIREMENTS.md & LAYER_3_PROGRESS.md; `git merge-base main origin/layer-3/...` = 25aa2d5; `wc -l` typesetting seeds = 725 exactly (147+232+203+143).

**FINDINGS:**
- Single Electron app confirmed: one BrowserWindow, single-instance lock (main.ts:74), contextIsolation+sandbox+no nodeIntegration (main.ts:54-60); ADR-0001: "no sidecar, no local HTTP server, no ports". Build = 3 esbuild bundles (main.cjs/preload.cjs CJS, renderer.js IIFE), harfbuzzjs kept external with `__zenithDynamicImport` banner (build.mjs:23).
- IPC: single typed contract — channel names + `ZenithApi` in ipc.ts:21-246; renderer speaks only via `window.zenith`; 3 push events (job:progress/agent:state/usage).
- 6 engines dispatched via engineDispatch.ts: textOps, regionOps, maskOps, effects, contextEngine, inpaintPolicy — wired to IPC (ipc.ts:265-296) and agent intents.
- DB (schema.sql): `text_blocks` (text, style JSON, rendered_at), `regions` (type/bbox/polygon/direction/script/orientation/language/locked/edit_status/proc_status), `bubbles`, `layers`, `translations` (source_text, arabic_text, status, alternatives), `ocr_results`, `font_profiles`, `history`, `masks`. RenderStyle entity exists only in DATA_MODEL, not schema.
- Layer-3 P01 freeze hands typesetting: 4 translation styles (Fluent Modern default), 8 text types mapped 1:1 onto existing `RegionType` (SFX→phonetic arabization, signature→verbatim), speaker/character style inheritance (Phase 13), QA states, 1-2 alternatives/segment, honorifics/glossary/TM policy. As code today: contextEngine.ts (token budget, glossary matching, context window, proofread/alternatives prompts, StrictTranslationPayload) + Translation entity/table + mock providers — no translation execution; ledger shows phases 02-22 NOT STARTED.
- Stage-4 seams: typesetting/ seed modules; runtime.ts:440-516 'typesetting' step (hardcodes NotoNaskhArabic-VF + default style, autofit writes back fontSize/renderedAt); exportService re-instantiates TextLayoutEngine+layoutToSvg; engineDispatch renderEffects; IPC channels pipelineRun/effectsValidate/textBatchFormat/textImportFile; agent intents `typeset`/`apply-font`/`fix-formatting`/`bubble-fit`; renderer EditorWorkspace/PropertiesPanel/store; fonts: Naskh loaded lazily (ipc.ts:157), NotoSansArabic-VF.ttf never used.

**HYPOTHESES / OPEN QUESTIONS:** typecheck/lint/242-test claims not re-run by me (29 test files counted: 22 unit+6 integration+1 UI — consistent); whether Stage 4 should add an IPC channel returning glyph layout to renderer for true WYSIWYG preview.

**DEFECTS & RISKS FOR STAGE 4:**
1. HIGH — WYSIWYG divergence: canvas renders TextBlocks via CSS/Chromium (EditorWorkspace.tsx:155-168); export/pipeline use HarfBuzz glyph paths — on-screen ≠ export for complex shaping/metrics.
2. MEDIUM — pipeline typesetting step ignores `TextStyle.fontFamily`/letterSpacing/bold/italic (runtime.ts:442,471-485 hardcodes); FontProfile table unused by engine; Sans font dormant.
3. MEDIUM — fragile shaper DI: `(this.pipelineRuntime as any).deps.shaper` casts (ipc.ts:408,422).
4. MEDIUM — bidi is UAX#9-lite (run-level L2 reversal only; no isolates/embedding controls) — acceptable per ADR-0006 but edge cases may diverge from Chromium.
5. LOW — wrap is space-only; unbreakable long words handled only by autofit shrink.

**READINESS VERDICT: GO** — architecture is coherent (single process, typed IPC, real 725-line tested typesetting seeds, adequate schema); the renderer/export rendering divergence is the one significant risk and should be an explicit Stage-4 scope decision.

---

## P01-A02 — Arabic Linguistics Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** `src/main/services/typesetting/{bidi,shaping,layout,effects}.ts`; `src/main/services/editor/{textOps,engineDispatch}.ts`; `src/shared/editor/ballon.ts`; `src/main/services/translation/contextEngine.ts`; `src/renderer/app/EditorWorkspace.tsx`, `App.tsx`, `index.html`; `tests/unit/{bidi,shaping,autofit,typography-corpus,r4-regressions}.test.ts`; `tests/fixtures/typography-corpus/corpus.json`; `tests/helpers/context.ts`; `docs/pre-layer-3/phase-08/ARABIC_TYPOGRAPHY_REPORT.md`; `phase-23/GATE_CLOSURE_REPORT.md`; `DEFECT_REGISTRY.md` (rows PL3-092..095, 096..106).

**COMMANDS RUN:** git log/status (confirmed main @ 5f3f0e5); `npx vitest run` on the 4 Arabic test files → 17/17 pass (corpus 53ms); targeted greps for reversal, Presentation Forms, normalization, per-char rendering.

**FINDINGS:**
- Corpus: 39 entries — tier1Bidi=12, tier2Shaping=12 (kinds: basicArabic, latinLtrClusters, mixedMeasureEqualsRunSum×2, digitsAscendingClusters×2, spaceMonotonic, singleChar, longWordMonotonic, determinism, upperLatin, bufferPool), tier3Layout=15 (shrinkToFit×5, noShrinkNeeded, overflowFlagged, multiLineWrap, rtlSpillLeft, ltrEndSpillLeft, svgClip, svgNoClipByDefault, layoutDeterminism, lineHeightRespected, mixedSegments). Deterministic ×2, ≥200 assertions — verified live.
- Registry: PL3-092/093/094/095/105 all FIXED (P23), evidenced in code (bidi.ts:36-43, 71-78; layout.ts:51-57, 130-133, 179-184).
- Joining: fully delegated to HarfBuzz + setDirection (shaping.ts:100-107); test proof س joined≠isolated (shaping.test.ts:19-22). No manual mirroring — HB does it (bidi.ts:119-124).
- Anti-pattern hunt: clean. No string reversal (only run-array reverse, bidi.ts:127); Presentation Forms ranges used for classification only (bidi.ts:18-19); no per-char rendering (effects.ts uses whole-run paths, "no `<text>`"); `normalizeForMatch` (contextEngine.ts:47-55, strips harakat/hamza variants) is matching-key-only, never on stored/rendered text; `transformCase` skips Arabic (textOps.ts:273).
- Preview = DOM text (EditorWorkspace.tsx:155-159); export = HB glyph paths (exportService.ts:111) → WYSIWYG divergence (PL3-100, OPEN).

**HYPOTHESES / OPEN QUESTIONS:** ZWJ/ZWNJ classed 'N' (bidi.ts:46) and harakat classed 'R' via blanket block (bidi.ts:44) — run-split at a mark/ZWJ between opposing strongs would break joining across the split; untested edge. PL3-106 divergences ("10-20", phone groups) need product codification.

**DEFECTS & RISKS FOR STAGE 4:**
- HIGH — No committed tests for lam-alef (لا/لأ/لإ/لآ), hamza carriers, tanween, shadda+haraka stacking; harakat test is weak (length>0 only, shaping.test.ts:45-50). Linguistic regression net is thin.
- HIGH — PL3-097 OPEN: ، (U+060C) classed R (really CS) → "Hello ، World" order reversed; ٪ same.
- HIGH — PL3-100/101 OPEN: preview (browser shaping, +15% width) ≠ export (HB).
- MED — PL3-098 OPEN: no fallback chain — Japanese source text = tofu (manga source!).
- MED — PL3-102 OPEN: no features param; لإ font GPOS gap (orphan hamza).
- MED — PL3-104 OPEN: NBSP breakable, multi-space collapse, no kashida/justify (deferred ADR-0006), no vertical text.
- LOW — Fixture tag drift: test claims PL3-095 tagged in corpus (typography-corpus.test.ts:4) but T2-03/11 carry no `defect` field. Prompt says 161 lint warnings vs report's 160 (unverified; trivial).

**READINESS VERDICT: GO-WITH-RISKS** — The architecture is linguistically sound (HarfBuzz-first, per-run bidi/measurement, zero anti-patterns, key number/paren defects fixed), but Stage 4 must first widen the linguistic test net (lam-alef, hamza, tanween, mark clustering) and resolve OPEN PL3-097/100 to guarantee Arabic correctness end-to-end.

---

## P01-A03 — Unicode & Grapheme Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** `src/main/services/typesetting/{bidi,shaping,layout,effects}.ts`; `src/main/services/editor/{textOps,regionOps,engineDispatch}.ts`; `src/main/services/translation/contextEngine.ts`; `src/shared/editor/ballon.ts` (contracts only, no string iteration); `src/renderer/app/EditorWorkspace.tsx`; `src/renderer/editor/PropertiesPanel.tsx`; `node_modules/harfbuzzjs/dist/index.mjs`; `tests/fixtures/typography-corpus/corpus.json`; all tests via grep.

**COMMANDS RUN:** Grep sweeps over src/ + tests/ for: `Intl.Segmenter|grapheme` (0 hits), `segment`, `normalize(` (0 in src), `codePointAt|charCodeAt|surrogate|0xD800|presentation` (2 hits), `split(|Array.from`, `slice(|charAt`, `cursor|caret|backspace|selection` (no text-caret code), `clipboard|paste`; full reads of the five core modules; corpus JSON scan (Python); test dir glob.

**FINDINGS:**
- Iteration units: `splitRuns` uses `[...line]` → code points (bidi.ts:55); `charClass` uses `codePointAt(0)` (bidi.ts:32). All word-wrappers split only on `/\s+/` (bidi.ts:132, layout.ts:104, regionOps.ts:109,137) — never inside clusters. `shaping.ts:96` feeds whole run text to `buf.addText` → `hb_buffer_add_utf16` (harfbuzzjs index.mjs:1823) ⇒ HB clusters are run-relative UTF-16 code-unit offsets. `contextEngine.ts:21-22` iterates code points (`charCodeAt(0)` only as ASCII test — non-BMP safe). `textOps.ts:273` `charAt(0)+slice(1)` = UTF-16 units. No grapheme-cluster iteration exists anywhere.
- Q3 survival: (a) Width: YES for Arabic — harakat U+064B–065F fall inside RTL range 0x0600–0x06FF (bidi.ts:14) so ح+fatha, shadda+kasra, lam+alef stay in one run; HB attaches marks (zero advance) and ligates. ZWJ-joined Arabic survives via N1 absorption (bidi.ts:94). Exception: Latin combining marks (U+0300–036F → class 'N') at end-of-line after an LTR run in an RTL paragraph are split off (bidi.ts:89–92) → orphaned mark shaped baseless. (b) Line breaking: safe — whitespace-only splits. (c) Cursor: N/A — no cursor/caret code exists; editing is a native `<textarea>` (PropertiesPanel.tsx:26–30). (d) Delete/backspace: N/A — `Delete` removes whole layers (EditorWorkspace.tsx:48). (e) Copy/paste: safe — no clipboard code; txt/JSON export/import is whole-string lossless (textOps.ts:212–265).
- Q4 Normalization: none — zero `.normalize()` in src. `normalizeForMatch` (contextEngine.ts:47–55) strips harakat on copies for glossary matching only; non-destructive. `transformCase` mutates stored text but is Arabic-neutral.
- Q5 Surrogates: `[...line]`+`codePointAt` handle U+1F60D correctly (classified 'N' → base direction); no font fallback — one font per `shape()` (shaping.ts:88–108) ⇒ emoji/non-BMP render as tofu/notdef.
- Prompt mismatch: prompt claims 24 unit + 7 integration test files; actual glob = 22 unit + 6 integration (28 total).

**HYPOTHESES / OPEN QUESTIONS:** Does Stage 4 require hit-testing/selection? If yes, glyph→text mapping is a blocker (cluster values are run-relative and dropped in `layoutLine`; `BidiRun.start` is a code-point index — mixed units). Should ZWSP (U+200B) be a break opportunity? Currently invisible to `\s`.

**DEFECTS & RISKS FOR STAGE 4:**
1. HIGH — No grapheme segmentation (`Intl.Segmenter`/lib) for cursor, deletion, selection that Stage 4 must add; `PositionedGlyph.cluster` alone is insufficient (run-relative UTF-16, no line-absolute mapping).
2. HIGH — Single-font shaping: emoji/astral chars in mixed manga text → tofu.
3. MEDIUM — `splitRuns` (bidi.ts:60–66, 89–98) can split base from neutral-class combining marks (Latin diacritics, marks outside Arabic block) at run boundaries → broken rendering.
4. MEDIUM — No NFC policy: composed/decomposed variants diverge in find-replace, glossary match, and bidi classification.
5. LOW-MED — `textOps.ts:44` wholeWord lookarounds (`\p{L}\p{N}`) ignore Mn ⇒ can match a base sans its mark.
6. LOW — `transformCase` charAt(0) is code-unit-based (astral letters); zero corpus coverage for ZWJ, stacked marks, non-BMP (39 entries, only 3 with tanween).

**GAP LIST (Stage 4):** Add `Intl.Segmenter` (granularity `grapheme`) — Electron 45/Node ships it, zero deps, deterministic enough; use for cursor/delete boundaries, backed by HB cluster merging (level 0) for ligature/cluster grouping; add explicit UTF-16↔run mapping in `layoutLine`; normalize to NFC at text ingestion (non-destructive, user-visible text unchanged); treat Mn/Mc/Me + Cf (ZWJ/ZWNJ) as transparent in `charClass` to prevent cluster-splitting; add font-fallback chain in `ShapingService`.

**READINESS VERDICT: GO-WITH-RISKS** — The measure→wrap→shape pipeline is genuinely cluster-safe for Arabic (code-point bidi runs + whitespace-only breaking + HarfBuzz mark attachment), verified against corpus tests. The risks are confined to future editing features (no segmentation machinery exists yet), neutral-mark run-splitting at boundaries, and missing font fallback for non-BMP.

---

## P01-A04 — Bidirectional Text Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** `src/main/services/typesetting/bidi.ts` (147 lines), `shaping.ts`, `layout.ts`, `effects.ts`; `tests/unit/bidi.test.ts`, `tests/unit/r4-regressions.test.ts`, `tests/unit/typography-corpus.test.ts` (+ fixtures/corpus.json); `src/main/services/export/exportService.ts`, `pipeline/runtime.ts`, `agent/zenithAgent.ts`, `editor/textOps.ts`/`engineDispatch.ts` (no bidi usage — logical-text ops only); `src/renderer/app/EditorWorkspace.tsx`, `SettingsPage.tsx`, `editor/PropertiesPanel.tsx`, `styles.css`, `index.html`.

**COMMANDS RUN:** Read/Grep/Glob/LS tool invocations only (repo read-only; no builds, no network, no git ops).

**FINDINGS (verified):**
1. UAX #9 coverage — "UAX#9-lite" (ADR-0006), run-level, no per-char levels: P2/P3 NOT auto-detected; paragraph direction is an explicit style param (`bidi.ts:54`, DB `direction` column, `runtime.ts:482`). X1–X10 NOT implemented — control chars (RLE/LRE/PDF, LRI/RLI/FSI/PDI) would classify as `N` via fallback `bidi.ts:46`. W1–W7 collapsed into `charClass` (`bidi.ts:31-47`): all digits (ASCII, Arabic-Indic 0660–0669, extended 06F0–06F9, U+066B, U+066C) → `'L'` — EN/AN distinction erased; W7 moot. N0 NOT implemented. N1/N2 implemented "lite" in `splitRuns` (`bidi.ts:49-117`), incl. line-end neutrals → paragraph dir (`bidi.ts:88-93`). I1/I2: N/A. L1 NOT implemented (leading/trailing whitespace stays in runs → included in line width). L2: run-granularity only — `visualRuns` reverses run order for RTL base (`bidi.ts:125-128`); in-run order from HarfBuzz. Custom: `wrapWords` space-only logical wrap (`bidi.ts:131`); adjacent same-dir merge (`bidi.ts:110-116`); unused `MIRRORS` export with explicit "don't mirror manually with HB" warning (`bidi.ts:22-29,122-123`).
2. Gate closures present: PL3-092: `bidi.ts:34-42` — `c === 0x066b || c === 0x066c` folded into the digit branch returning `'L'` (comment cites UAX#9 AN; implementation treats them as part of the LTR number run — fix verified, semantics simplified AN→L). PL3-093: `bidi.ts:71-78` — line-initial neutrals resolved against sos=paragraph direction before first strong; regression-tested (`r4-regressions.test.ts:41-59`).
3. Consumers: only `layout.ts:3` imports bidi (`splitRuns` in `measure()` autofit; `visualRuns` in `layoutLine()`). Downstream: `exportService.ts:95-120` (SVG→sharp PNG — export path uses JS bidi ✓), `runtime.ts:495` (typeset/autofit), `zenithAgent.ts:215,336`.
4. CSS shortcuts: on-screen preview is DOM text with CSS `direction` + `textAlign` (`EditorWorkspace.tsx:155-159`) — Chromium bidi, NOT the JS engine; `dir="rtl"` on `<html>` (`index.html:2`) and PropertiesPanel textarea (`:27`), `dir="ltr"` for URL inputs (`SettingsPage.tsx`). `styles.css` has only `flex-direction`. No canvas/`ctx.direction` anywhere. Export: glyph-accurate JS pipeline ✓.

**HYPOTHESES / OPEN QUESTIONS:** Does Stage 4 mandate a WYSIWYG preview (same engine on screen), or is DOM preview an accepted approximation? Should control characters (FSI/LRI etc.) be stripped on input, or must isolates be honored?

**DEFECTS & RISKS FOR STAGE 4:**
- HIGH: Preview/export divergence — Chromium CSS bidi (full UAX#9) vs JS-lite differ on URLs, brackets, numbers; wrap also differs (DOM wraps, `wrapWords` space-only). WYSIWYG broken for mixed-direction text.
- MEDIUM: No X-rules/isolates (LRI/PDI/FSI, RLE/PDF) — pasted control chars become neutrals, silently corrupting run splits; nested foreign quotes can't be scoped.
- MEDIUM: No N0 paired brackets — bracket split across opposite-direction runs may render asymmetric (mirroring is per-run via HarfBuzz; `MIRRORS` unused).
- MEDIUM: Long URLs/words never broken (`wrapWords:132` splits on `\s+` only) → overflow relies on autofit+clip.
- LOW: EN/AN collapse (I1/I2 impossible; "123٤٥" merges one run); LOW: L1 absent — leading/trailing whitespace shifts start/center alignment by its width; LOW: NSM after non-Arabic-block neutrals (W1) edge.

**Prompt mismatches:** none material. Nuance only: PL3-092 is implemented as AN→L folding into the number run (comment vs code semantics), and "renderer app" is seed UI that currently does NOT use the JS bidi on screen.

**READINESS VERDICT: GO-WITH-RISKS** — the core RTL pipeline (bidi→per-run shaping→L2 reorder→SVG/raster export) is implemented, gate-closed, and regression/corpus-tested; Stage 4 must prioritize a shared-engine preview and explicit handling of X-rules, N0, and URL/word-breaking to reach professional mixed-direction quality.

---

## P01-A05 — HarfBuzz & OpenType Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** src/main/services/typesetting/shaping.ts (143), layout.ts (204), effects.ts (233), bidi.ts (148); src/main/services/export/exportService.ts, editor/engineDispatch.ts, pipeline/runtime.ts, agent/zenithAgent.ts, ipc.ts; src/renderer/app/EditorWorkspace.tsx, scripts/build.mjs, tests/unit/shaping.test.ts, tests/unit/typography-corpus.test.ts (L155–184), node_modules/harfbuzzjs (dist/index.mjs, harfbuzz.js, package.json).

**COMMANDS RUN:** Read (all files above); Grep: `shaping|ShapingService`, `fillText`, feature/variation keywords, `bufferStats|PL3-176`, `__zenithDynamicImport`, `caret|cursor|setVar|letterSpacing`; Bash: inspect harfbuzzjs dist (TLA wasm init, exports list), dir listings.

**FINDINGS (file:line):**
- Loading: lazy `await dynamicImport('harfbuzzjs')` at first `ShapingService.create()` (shaping.ts:63-66). harfbuzzjs 1.6.4 is ESM with TLA `init(await createHarfBuzz())`; harfbuzz.wasm instantiated once at module import (dist/index.mjs). Bundled as external (build.mjs:5,21) with `globalThis.__zenithDynamicImport = (m)=>import(m)` injected (build.mjs:24; consumed shaping.ts:24-25). Main-process only.
- PL3-176 fix VERIFIED (shaping.ts:39-52): pooled `this.buffer`; `acquireBuffer()` does `this.buffer.reset()` (fallback `clearContents?.()`), `new hb.Buffer()` only once; `bufferStats` counters; guarded by corpus test T2-12 (typography-corpus.test.ts:164-176: dAlloc=0, dReuse≥2).
- Script/lang/dir: `buf.guessSegmentProperties()` then explicit `setDirection` via `hb.Direction.RTL/LTR` with try/catch (shaping.ts:100-107; R4 fix for ٣٤→٤۳). No setScript/setLanguage, no Feature, no GSUB/GPOS queries, no Variation/setVarCoords — pure HB defaults.
- Output: `ShapedGlyph{gid,cluster,xAdvance,xOffset,yOffset}` via `getGlyphInfos/getGlyphPositions` copied to fresh JS objects (shaping.ts:109-117); `font.setScale(sizePx,sizePx)` → px advances. Cluster = HB cluster (harakat cluster with base; shaping.test.ts:45-50).
- Consumers: layout.ts:51-94 (measure/layoutLine), effects.ts:53-68 (glyph paths), exportService.ts:95-120 (`rasterizeTextLayer` → layoutToSvg → sharp PNG), pipeline/runtime.ts:442,573, zenithAgent.ts:214-215,323-336, ipc.ts:157-159, engineDispatch.ts:278.
- Preview path: NO `ctx.fillText` anywhere in src (only docs). BUT screen preview renders text as DOM/CSS divs (EditorWorkspace.tsx:142-171) — Chromium shapes it, with `fontFamily: b.style.fontFamily` (L156). Export hardcodes `NotoNaskhArabic-VF.ttf` (exportService.ts:101). Dual-path parity risk confirmed (DOM vs HB), plus font mismatch.
- `letterSpacing` exists in domain (types.ts:110; runtime.ts:481 sets 0) but is NOT consumed by shaping/layout.

**DEFECTS & RISKS FOR STAGE 4:**
1. HIGH — `yOffset` DROPPED in layout (layout.ts:88: `y: baselineY`): GPOS mark y-offsets ignored; harakat may overlap/detach vertically. Tests never verify mark placement (only count>0). Must fix + add visual/harakat placement assertions.
2. HIGH — Preview/export shaping parity: Chromium DOM preview vs HarfBuzz export; export ignores `style.fontFamily` (hardcoded Naskh).
3. MEDIUM — Cluster indices are run-relative; layout discards `BidiRun.start` (layout.ts:70), so no absolute text↔glyph map → blocks caret/cursor mapping and hit-testing.
4. MEDIUM — No OpenType feature control (init/medi/fina/rlig/kern/mark toggling), no variable-font axes for NotoNaskhArabic-VF, no letter-spacing at glyph level.
5. LOW — `shape()` without `direction` always reports 'rtl' (shaping.ts:119) even for LTR text; `font.setScale` is shared mutable state on cached Font (safe today — no await between setScale and use — fragile under future parallelism).
6. LOW — Fonts/blobs cached forever (bounded: 1 font); fine.

**HYPOTHESES / OPEN QUESTIONS:** Does NotoNaskhArabic-VF emit zero yOffset for marks (masking defect 1)? Test PNG tests/tmp/arabic-shaping-proof.png may show misplaced harakat — needs pixel check in Stage 04. Should preview migrate to HB-rendered layers (IPC PNG) for parity?

**READINESS VERDICT: GO-WITH-RISKS** — the shaping core (lazy WASM, pooled buffer, RTL direction control, cluster preservation, px-scaled advances) is solid and regression-tested, but Stage 04 must fix the dropped yOffset, unify preview/export on HarfBuzz, and add cluster→source mapping and feature/spacing control to reach professional grade.

---

## P01-A06 — Font Engineering Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** `src/main/services/typesetting/{shaping,layout,bidi,effects}.ts`; `src/main/{ipc.ts, preload.ts}`; `export/exportService.ts`; `pipeline/runtime.ts`; `agent/{zenithAgent,router}.ts`; `src/renderer/{styles.css, index.html, app/{SettingsPage,EditorWorkspace}.tsx, editor/PropertiesPanel.tsx}`; `src/shared/{domain/types.ts, editor/ballon.ts, contracts/ipc.ts}`; `src/main/db/schema.sql`; `electron-builder.yml`; `resources/fonts/*`; `scripts/l2-visual-evidence.mjs`; docs: `third-party-license-inventory.md`, `LICENSE_COMPATIBILITY_MATRIX.md`, `phase-19/LICENSE_DECISION_REPORT.md`, `DEFECT_REGISTRY.md`, `phase-01/ACQUISITION_REPORT.md`.

**COMMANDS RUN:** `git log --oneline -3`; Grep: `FontFace|fontFamily|typeface|measureText|TextMetrics|registerFont|.ttf|.otf|.woff`, `\bfont`, `@font-face|new FontFace|queryLocalFonts|systemFont`, `cmap|notdef|hasGlyph|coverage`, `NotoSansArabic`, `Abdo|Felfel|Amiri|Cairo|Tajawal|IBM Plex|Scheherazade` (docs/), `FontProfile|font_profiles|fallbackChain`; Read on all files above; `stat` + `head` on font/OFL files; LS of repo root and `resources/`.

**FINDINGS:**
1. Bundled fonts: 2 TTFs — `NotoNaskhArabic-VF.ttf` (307,592 B), `NotoSansArabic-VF.ttf` (844,676 B) — each with complete OFL-1.1 text (`OFL-Naskh.txt`/`OFL-Sans.txt`, "Copyright 2022 The Noto Project Authors"). Packaged via `electron-builder.yml:10` (`resources/fonts/**/*`). Redistribution rights verified in inventory §3 (lines 83–85) and matrix §4; phase-19 P19-08 verified OFL via fontTools name tables.
2. Font data path: file path, not blob — `ShapingService.font()` does `readFileSync(path)`→`hb.Blob`→`Face`→`Font` with path-keyed cache (`shaping.ts:69–82`). Every production call site hardcodes NotoNaskhArabic (`ipc.ts:158`, `runtime.ts:442`, `zenithAgent.ts:214,323`, `exportService.ts:101`). NotoSansArabic is loaded only by dev script `l2-visual-evidence.mjs:10`.
3. Metrics: HarfBuzz advances (`setScale` `shaping.ts:93`; run-width sum `:120`; per-directional-run measure `layout.ts:51–57`); `upem()` exists (`shaping.ts:139`). No `measureText`/`TextMetrics` anywhere.
4. Per-run selection: `shape()` accepts per-call `fontPath` (`shaping.ts:90–92`) but `TextLayoutEngine` applies ONE engine-level font to all runs (`layout.ts:45,54,70`). `style.fontFamily` (`types.ts:101,340`) is persisted but never mapped to a fontPath.
5. Renderer: DOM/CSS text (`EditorWorkspace.tsx:156` sets `fontFamily` CSS); stack `'Noto Naskh Arabic'→Segoe UI→Tahoma` (`styles.css:22`). Zero `@font-face`/`FontFace`/`queryLocalFonts` hits — bundled fonts never loaded in renderer; WYSIWYG divergence already documented (ACQUISITION_REPORT P01-05).
6. UI font list: hardcoded 5 families, 3 unbundled (`PropertiesPanel.tsx:5`: Amiri/Cairo/Tajawal) — cosmetic; selection never affects shaping/export. `bold` only affects renderer CSS weight (`EditorWorkspace.tsx:161`), not shaping.
7. Vestigial schema: `FontProfile.fallbackChain` + `font_profiles` table (`types.ts:187–194`, `schema.sql:129–135`) — no code reads/writes them. `fonts:dir` IPC registered but not in preload (dead, PL3-009); `fontsDir` only via `appInfo` (`ipc.ts:170–174`).
8. SettingsPage: autonomy + AI-provider CRUD only; no font settings, preview, or license surfacing.
9. Export: text rasterized SVG-glyph-paths→sharp PNG (`exportService.ts:111–119`); PDF embeds PNG images only (`:156–167`) — no font program, no selectable text.
10. Fallback: none — no cmap/coverage detection (0 relevant hits); missing glyphs would silently shape to .notdef; no fallback-chain logic.
11. Docs name Amiri/Cairo/Tajawal (phase-19: "all OFL", additions checklist + subsetting trap) and PL3-010; no Abdo/Felfel/IBM Plex/Scheherazade hits.
12. No prompt mismatch found. PL3-010 (LOW, OPEN) independently corroborates items 2/6; harfbuzzjs 1.6.4 consistent (`shaping.ts:30`).

**DEFECTS & RISKS FOR STAGE 4:**
- HIGH — No family→file registry; `fontFamily` ignored by typesetting/export (PL3-010 root).
- HIGH — Renderer/Chromium shaping vs HarfBuzz main-process: no bundled-font `@font-face` → WYSIWYG divergence.
- MEDIUM — No glyph coverage/fallback; silent .notdef; `fallback_chain` dead.
- MEDIUM — Single font per engine; no weight/style/VF-instance selection.
- MEDIUM — PDF/PSD exports are raster; no live text or embedded fonts.
- LOW — New fonts need per-font OFL verification (reserved names, subset=modification trap); dead `fonts:dir`; schema drift risk on unused `font_profiles`.

**HYPOTHESES / OPEN QUESTIONS:** Should Stage 4 register bundled fonts in the renderer (@font-face) for parity? Embed fonts in PDF (fontkit-style encoder) or keep raster? VF weight-axis instancing via font variations — in scope? User-imported TTFs — licensing enforcement flow?

**READINESS VERDICT: GO-WITH-RISKS** — The HarfBuzz shaping core is solid, licensed fonts are correctly bundled, but the font-management layer (registry, per-run selection, coverage/fallback, renderer parity, metrics surface) is absent and hardcoded to one font — precisely what Stage 04 must build.

---

## P01-A07 — Layout & Geometry Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** `src/main/services/typesetting/layout.ts` (203L), `src/shared/editor/ballon.ts` (207L), `src/main/services/editor/regionOps.ts` (248L), `src/main/services/editor/textOps.ts` (274L), `tests/unit/autofit.test.ts` (76L), plus `src/shared/domain/types.ts`, `src/main/services/pipeline/runtime.ts`, `src/main/services/agent/zenithAgent.ts`, `src/main/services/typesetting/bidi.ts`, `tests/unit/l2-region-ops.test.ts`.

**COMMANDS RUN:** Read/Grep/Glob tooling only; `wc -l` (line counts match prompt exactly: 203/207/248/274/76); HEAD = 5f3f0e5 ✓. One repo-wide `rg` via Bash timed out (killed); re-run with scoped Grep. No files modified.

**FINDINGS:**
- Line breaking: greedy word-split on `/\s+/` (layout.ts:104; regionOps.ts:109), width-aware via real shaped measurement (layout.ts:51-57). NOT UAX#14 — comment at layout.ts:99 cites UAX#14 but code is plain space-splitting; no break classes, no hyphenation, no kashida.
- Alignment: `start|center|end` only (layout.ts:14, types.ts:105). No justify.
- Line model: `lineHeight` multiplier; baseline fixed at `(i+0.8)*lineH` (layout.ts:158) — font-metric-independent.
- Padding: NONE in `TextLayoutEngine` (raw box); margin exists only in `fitTextToBubble` (regionOps.ts:133-134); pipeline path (runtime.ts:495) uses raw `region.bbox` with zero margin.
- Autofit: binary search on integer sizes, bounded `⌈log₂N⌉` iterations; floor `Math.max(4, min(minFontSize,fontSize))` (layout.ts:136). PL3-094 width-aware autofit verified: `maxW` tracks real widest line incl. unbreakable words (layout.ts:103,128-132) and `fits` requires `mw <= box.w+0.001` (layout.ts:130-133). RTL spill side verified (layout.ts:74-81): `x = align==='start' ? box.w - lineWidth : …` — oversized RTL line spills left (logical start), not pushed right.
- Overflow: boolean flag (layout.ts:161); zenithAgent.ts:235-237 pushes review-queue entry on overflow. QC warns only when `fontSize <= minFontSize` (runtime.ts:528-530); runtime typesetting step (runtime.ts:495-512) ignores `res.overflow` entirely.
- Bubble model: `SpeechBubble{kind:'speech'|'thought'|'box', polygon}` (types.ts:79-84); `TextRegion{bbox, polygon|null}` (types.ts:62-77). No ellipse/rounded-rect/mask geometry; `extractBubbleRegion` flood-fill returns a 4-corner rect (regionOps.ts:95-100).
- Writable area = bbox only. zenithAgent.ts:332-339 builds the region polygon then discards it (`void polygon`); fits against `box: region.bbox`. No inscribed-area/ellipse logic anywhere.

**HYPOTHESES / OPEN QUESTIONS:** Is Stage 4 intended to adopt `TextEffectStack.rotationDeg/scale` (ballon.ts:56-64) into layout? Should `bidi.ts:131 wrapWords` (unused) become the single wrap authority? Why does regionOps hardcode `lineHeight 1.6` (regionOps.ts:139, zenithAgent.ts:337) instead of `style.lineHeight`?

**DEFECTS & RISKS FOR STAGE 4:**
1. HIGH — No inscribed-area fitting: bbox overestimates writable area for elliptical/irregular bubbles; text can visually cross bubble outlines.
2. HIGH — No margin/padding in pipeline layout path (runtime.ts:495): text touches bbox edges.
3. MEDIUM — Overflow unreported in pipeline typesetting step (runtime.ts:495-512 persists fontSize, ignores `overflow`); QC misses non-autofit overflow.
4. MEDIUM — No justify/kashida, no letterSpacing application (`TextStyle.letterSpacing` dead: types.ts:110, never consumed), no first-line indent, no per-run styles, no vertical text (contract has it: ballon.ts:207), rotation/scale declared but unconsumed, no multi-paragraph (newlines collapse into word separators at layout.ts:104).
5. MEDIUM — Hardcoded 1.6 lineHeight in fitTextToBubble/agent breaks fitting when user lineHeight ≠ 1.6.
6. LOW — Duplicate wrap implementations (layout.ts `trySize` vs regionOps.ts `wrapLines`) = drift risk; dead `measure` call regionOps.ts:137-138; `coverageRatio` uses polygon-bbox not true polygon intersection (regionOps.ts:19-26).

Prompt mismatches: none — all line counts, test count references, and feature claims verified accurate.

**READINESS VERDICT: GO-WITH-RISKS** — the core engine (shaping-aware greedy wrap, bounded binary-search autofit, RTL-correct alignment/spill) is solid and tested, but professional bubble-quality output requires Stage 4 to add inscribed-area fitting, a padding model, and overflow reporting in the pipeline path before it can be trusted unattended.

---

## P01-A08 — Editor Interaction Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** All 8 assigned files (verified full-read): `EditorWorkspace.tsx`, `PropertiesPanel.tsx`, `LayersPanel.tsx`, `store.ts`, `commandStack.ts`, `textOps.ts`, `contracts/ipc.ts`, `tests/integration/editing-only-flow.test.ts`; plus `agent/zenithAgent.ts`, `pipeline/runtime.ts`, `domain/types.ts`. HEAD = 5f3f0e5 confirmed.

**COMMANDS RUN:** `git log --oneline -3`; targeted searches for `caret|selectionStart|contentEditable|composition|IME|beforeinput` (0 hits in renderer), `<canvas|measureText|hitTest|paste|clipboard` (0 hits), `bubble-fit|autofit` (mapped all sites).

**FINDINGS:**
1. Create text layer: toolbar button (EditorWorkspace.tsx:118) or canvas double-click (:127–132) → `addTextLayer` (store.ts:184–221); TextBlock gets `DEFAULT_TEXT_STYLE` (types.ts:340–353: `direction:'rtl'`, `autofit:true`, `align:'center'`).
2. Edit text: ONLY via PropertiesPanel `<textarea dir="rtl">` (PropertiesPanel.tsx:26–31), controlled, `onChange` → `updateTextBlock` (store.ts:223–233). The canvas overlay div is a read-only render (EditorWorkspace.tsx:147–169); no contentEditable/canvas/overlay input exists. Double-click on an existing layer bubbles up and creates a NEW layer — there is no in-canvas edit mode.
3. Caret/selection/copy/paste: native DOM only, inside the side panel. No IME/composition handling anywhere. Delete outside inputs deletes the whole layer (EditorWorkspace.tsx:48–50). Arrows nudge layer ±8px (:40–47), never a text caret.
4. Undo/redo: global keydown (:25–33, Ctrl+Z/Y/Shift+Z) → `CommandStack` (commandStack.ts:11–95; cap 200; cleared per page, store.ts:180). Granularity = one command per store action, i.e. per keystroke; each also does `persistPage` + `historyPush` (store.ts:363–381) → DB write per character.
5. V4 fix present: zenithAgent.ts:342–349 — `addHistory` with `kind:'agent:bubble-fit'`, `payload:{regionId, fontSize: fit.fontSize}`, `inverse:{regionId, fontSize: beforeSize}` (commit 25aa2d5).
6. RTL today: canvas preview is CSS-native bidi (`direction`, `textAlign` mapping, EditorWorkspace.tsx:155–159); panel textarea hardcodes `dir="rtl"` instead of `tb.style.direction` (PropertiesPanel.tsx:27); no direction control in UI (align only, :54–59).
7. Prompt mismatches: trivial only — store.ts is 437 lines (prompt said 436); otherwise all facts check out.

**HYPOTHESES / OPEN QUESTIONS:** Does Stage 4 keep the DOM preview on canvas (risk: preview/export divergence) or replace it with shaped-glyph rendering? Will agent-side history (`agent:bubble-fit`, DB-only) ever surface in the renderer stack — store.ts:412–433 `applyForward` cannot replay it (no case), so undo behavior differs by actor.

**DEFECTS & RISKS FOR STAGE 4:**
- HIGH: Per-keystroke undo + DB write — canvas typing would explode history (242-test baseline assumes side-panel cadence). Needs coalescing (time/debounce-based merge) + throttled persistence.
- HIGH: No in-canvas editing model: Stage 4 hit-testing must map click→logical caret over shaped glyphs (clusters, lam-alef ligatures, harakat, mixed Arabic/Latin/digits runs). Zero infrastructure exists today (clean slate, but full build).
- MEDIUM: CSS preview vs HarfBuzz output divergence (system-font fallback vs resources/fonts) — caret positions would lie.
- MEDIUM: Direction not toggleable in UI; panel textarea ignores per-block `style.direction`.
- LOW: Double-click creating a new layer over an existing one; Delete-as-layer-delete near an editing context.

**GAP LIST (priority):** P0: undo coalescing + persistence throttle; canvas hit-test→cluster-boundary caret mapping; shaped-metrics as single source of truth for preview. P1: selection model across mixed-direction runs (logical selection, visual highlight); per-block direction toggle honoring `style.direction` everywhere (incl. panel `dir` attr). P2: IME composition guards once canvas input exists; clipboard handling for styled text; modal edit state to prevent Delete/arrow conflicts.

**READINESS VERDICT: GO-WITH-RISKS** — the data model (`TextStyle.direction`, `align`, `autofit`), CommandStack substrate, and DB history are sound, and no custom caret code exists to break. However, in-canvas editing is entirely absent (side-panel textarea only), undo granularity is per-keystroke, and preview is CSS-based — all three must be addressed in Stage 4's plan before glyph-level RTL editing can be called professional.

---

## P01-A09 — Rendering & Export Agent — verdict: GO-WITH-RISKS

**FILES EXAMINED:** `src/main/services/export/exportService.ts` (249L), `src/main/services/images/imageService.ts` (66L), `src/main/services/typesetting/{shaping,layout,effects,bidi}.ts`, `src/renderer/app/EditorWorkspace.tsx` (184L), `src/renderer/editor/PropertiesPanel.tsx`, `src/renderer/styles.css`, `src/main/ipc.ts:440-494`, `src/main/services/pipeline/runtime.ts:569-601`, `tests/unit/export.test.ts`, `tests/unit/{shaping,typography-corpus,l2-effects}.test.ts`, `resources/fonts/` (NotoNaskh/SansArabic-VF.ttf only).

**COMMANDS RUN:** `git log --oneline -3` (confirms 5f3f0e5); `wc -l`; ripgrep searches for `fillText|getContext|canvas`, `parity|layoutToSvg`, `ARABIC_FONTS`, `exportPages|TextLayerSpec`; targeted Reads.

**FINDINGS (verified):**
1. Screen path is DOM/CSS, not canvas. No `<canvas>`/`ctx.fillText` exists anywhere in the renderer (grep: zero hits). Preview = `<img>` page + absolutely-positioned `.text-layer` divs (EditorWorkspace.tsx:134-171) styled by inline CSS: `direction`, `fontFamily`, `fontSize*zoom`, `lineHeight`, `textAlign`, `color`, `fontWeight` (bold→700). Arabic shaping/line-breaking on screen is done entirely by Chromium's text stack. Zoom = CSS multiplication (lines 126, 151-157); no devicePixelRatio, no rotation/DPI handling.
2. Export path: 6 formats — PSD (ag-psd), PNG/JPG (sharp), PDF (pdf-lib), CBZ/ZIP (fflate) (exportService.ts:148-224). ALL raster formats render text via ONE main-process implementation: `rasterizeTextLayer` → `TextLayoutEngine` (harfbuzzjs, font hardcoded `NotoNaskhArabic-VF.ttf`, line 101) → `layoutToSvg` (true HarfBuzz glyph paths) → sharp/librsvg → composite. PDF embeds rasterized PNGs (no vector text).
3. Parity gap = two independent layout engines: preview = Chromium; export = own HarfBuzz engine. Export ignores `style.fontFamily` (line 101 hardcode) and `bold`; preview honors both. UI offers 5 fonts (PropertiesPanel.tsx:5) but only 2 are shipped; Amiri/Cairo/Tajawal resolve to OS fallback in preview.
4. Gate PL3-094 verified: exportService.ts:115-117 `clip:{w:spec.box.w,h:spec.box.h}`; layout.ts:179-184 clipPath + unique id; plus alignment-overflow fix (layout.ts:74-81) and maxW fits fix (layout.ts:103,128-133).
5. Gate PL3-145 verified: `EXPORT_FORMATS` const (line 70); pre-work validation `INVALID_EXPORT_FORMAT` (139-142); `mapLimit` (74-86) called with 4 (line 130); zip64 guard `ZIP64_LIMIT=0xffffffff` + `EXPORT_TOO_LARGE` (175-183).
6. Effects (outline/shadow/glow/gradient/hollow, effects.ts) exist only in main via SVG; NOT wired into export (exportService never calls `renderEffectsSvg`) and NOT rendered in preview (no CSS equivalents).
7. Export clips to box (PL3-094); preview `.text-layer` has no `overflow:hidden` (styles.css:107-113) — clipping behavior diverges.

**HYPOTHESES / OPEN QUESTIONS:** Is approximate Chromium preview acceptable for Stage 04, or must preview raster through the main engine (SVG-over-IPC)? Why is baseline `(i+0.8)*lineH` (layout.ts:158) — a 0.8 magic constant vs CSS half-leading baseline model? Should unshipped fonts be removed from UI or all 5 shipped?

**DEFECTS & RISKS FOR STAGE 4:**
- CRITICAL: dual layout engines → WYSIWYG parity unattainable today (different line breaks, widths, baselines between Chromium and TextLayoutEngine).
- HIGH: font mismatch — export hardcodes Naskh VF, ignores `fontFamily`/`bold`; preview uses OS-dependent resolution for 3 unshipped fonts.
- HIGH: no render-parity test harness exists (export.test.ts checks structure/dimensions only, no glyph-position or cross-engine comparisons).
- MEDIUM: clipping divergence (export clips, preview overflows); baseline 0.8 constant vs CSS leading; effects rendered in neither preview nor export.
- MEDIUM: no DPI/scale export option; sharp density inconsistent (default 72 vs effects.ts:96 density=96).
- LOW: zoom uses fractional CSS font sizes (subpixel); no devicePixelRatio crispness handling.

**Gap list (priorities):** P0 decide parity architecture (route preview through same layout engine); P0 build parity harness (golden glyph-position snapshots per corpus + Chromium-vs-export pixel diff within tolerance, zoom=1, fixed shipped font via @font-face); P1 honor `fontFamily`+`bold` in export / restrict font list to shipped; P1 wire effect stacks into export + preview; P2 clip/baseline/DPI alignment; P3 devicePixelRatio + perf caching of autofit re-shaping.

**READINESS VERDICT: GO-WITH-RISKS** — Export itself is solid (all 6 formats real, both gate fixes present, 242/242 tests), but screen-preview and export use two different shaping/layout implementations with divergent font resolution, bold, clipping, and baseline models, so the Stage 04 mandate "screen-preview ↔ export parity" is not yet met and must be the first design decision of the stage.

---

## P01-A10 — Independent Adversarial QA Agent — verdict: GO-WITH-RISKS

**COMMANDS RUN** (all from repo root, read-only):
- `npm run typecheck` → exit 0 (both tsconfig node+web, no errors)
- `npm run lint` → exit 0, "✖ 161 problems (0 errors, 161 warnings)" — byte-identical count to main agent's lint.log
- `npm test` → exit 0, "Test Files 29 passed (29)", "Tests 242 passed (242)", Duration 12.25s (log: 12.78s)
- `node -e` corpus census; `node /tmp/bidi-probe.mjs` (Node 24 TS-stripping, real execution); ripgrep hygiene + local-AI scans

**VERIFIED CLAIMS:**
1. typecheck/lint/tests → VERIFIED. Exit codes 0/0/0; 0 errors/161 warnings; 29 files/242 tests — all counts match stage logs exactly. Only delta: duration 12.25s vs 12.78s (machine noise, not a count discrepancy). 29 test files confirmed on disk (28 .ts + 1 .tsx).
2. Golden corpus → VERIFIED. corpus.json v2: tier1Bidi=12, tier2Shaping=12, tier3Layout=15, total 39; 11 entries defect-linked (PL3-092/093/094/176, R4). typography-corpus.test.ts asserts exact tier counts, runs the battery twice and requires literal digest equality + ≥200 assertions — determinism is enforced, not assumed.
3. Editing-only zero AI → VERIFIED. Evidence: (a) runtime.ts:55–57 throws `MODE_A_NO_AI` for translation pipeline on editing projects; per-step guards skip gateway calls for editing pages (detection :205, ocr :247, translation :299, cleanup :360–363); `editing` step is a bare `return` (:194–201). (b) engineDispatch.ts's only gateway calls (`proofreadViaGateway`/`alternativesViaGateway` :394–421) are reachable solely via zenithAgent :372–393, which refuses when `meta.mode === 'editing'` (:376–378). (c) The 8 editing IPC channels (textFindReplace, textBatchFormat, textExport, textImportFile, maskApplyStrokes, regionEdit, effectsValidate, contextEstimateTokens) wire to pure-local functions. (d) Integration test spies gateway.call via Proxy and asserts 0 calls + empty `api_usage` table.
4. Hygiene → VERIFIED (good). editor/: zero violations of every category. typesetting/: 0 empty catch (multiline-checked), 0 @ts-ignore/@ts-expect-error, 0 TODO/FIXME; 3 `as any` + 5 `: any`, all in shaping.ts at the harfbuzzjs WASM boundary (package ships no .d.ts — justified interop, explains its 11 lint warnings).
5. Bidi probe → EXECUTED (module loaded directly, exit 0). All 3 strings lossless & multi-run. "مرحباً بالعالم 123" → visual `[123][مرحباً بالعالم]` ✓; "الإصدار v2.4.1 متاح الآن" → `[ متاح الآن][v2.4.1][الإصدار ]` ✓ — both match UAX#9. Third case diverges (see below). Cloud-AI-only → VERIFIED: zero hits for onnxruntime/transformers/llama/ollama/whisper/@xenova in package.json (9 deps) and src/.

**DISCREPANCIES:** None vs main agent logs. One unclaimed gap found (below).

**DEFECTS & RISKS FOR STAGE 4:**
- MEDIUM — Mixed-numeral ordering gap: "السعر ١٢٣٫٤٥ / 123.45" executes as one merged LTR run → visual "١٢٣٫٤٥ / 123.45 السعر" (Arabic-Indic number leftmost). Per UAX#9 analysis (N1 "numbers act as R on neutrals" + I2 + L2), spec-compliant renderers (ICU/browsers) produce "123.45 / ١٢٣٫٤٥ السعر" — the two numbers swap sides. In-scope for an Arabic RTL engine (price-style strings). Corpus tier1 has pure-AN (T1-03/04) and pure-EN (T1-07/10) but no mixed AN+EN entry — unpinned behavior. Recommend: add corpus entry + explicit ADR decision early in Stage 4.
- LOW — shaping.ts `any` at hb boundary (no types shipped); local interface would cut 11 warnings. LOW — 161 warnings repo-wide (all no-explicit-any, mostly tests/AI interop). INFO — vitest `fileParallelism:false` (sandbox stability), ~12s suite.

**READINESS VERDICT: GO-WITH-RISKS.** All five audited claims reproduce exactly; repo is green, deterministic, and Cloud-AI-only rule holds. Sole risk is the unpinned mixed AN/EN numeral ordering — directly in Stage 4's domain, cheap to close via one corpus entry and a documented decision.
