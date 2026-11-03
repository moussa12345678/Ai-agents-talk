# STAGE 04 — PHASE 03: CURRENT DEFECTS (CONSOLIDATED REGISTRY)

**Consolidation rule:** raw agent defects (P03-Axx-Dnn, verbatim in `agents/phase-03-reports.md`) are
deduplicated into canonical registry entries below, cross-referenced to the Phase-01 seed (S4-001..017).
Severity scale: CRITICAL / HIGH / MEDIUM / LOW / INFO. Status: OPEN (Phase 03 only audits; repairs belong
to Phases 05–19 under the Root-Cause Repair Protocol). Every entry carries file:line evidence at SHA 804f67d.

## Master registry

| ID | Sev | Title | Evidence | Sources | Feeds phase |
|---|---|---|---|---|---|
| S4-001 | **CRITICAL** | Dual layout engines: preview = Chromium CSS DOM, export = HB→SVG→sharp; 8/9 parity axes diverge (font, shaping build, wrap, baseline, bidi, align, autofit, clip) | EditorWorkspace.tsx:147-171 vs exportService.ts:95-120; A09 parity matrix | A01-D01, A09-D01, A08-D05 | 05 (architecture decision), 17, 19 |
| S4-002 | **HIGH** | Mark **yOffset dropped** at layout (`y: baselineY`, never `− g.yOffset`); 40% of vocalized glyphs misplaced 1–20px; shadda+fatha overlap; letter dots also marks (ن −16px) | layout.ts:88,189-192; probes A02/A05 (26/64 glyphs yOffset≠0) | A02-D01, A05-D01, A10 confirm | 05, 12, 20 |
| S4-003 | HIGH | `fontFamily` ignored end-to-end; export hardcodes Naskh path; 3/5 UI font families unshipped; NotoSansArabic-VF dormant | exportService.ts:101; runtime.ts:442; zenithAgent.ts:214/323; ipc.ts:158; PropertiesPanel.tsx:5 | A01-D02, A06-D01/D02, A09-D02 | 10 |
| S4-004 | HIGH | No glyph-coverage detection / fallback chain; silent tofu (gid 0) for CJK/emoji/Greek/Cyrillic; `font_profiles`+`fallbackChain` dormant w/ type drift | probes A05/A06 (gid 0 ×3 for 日本語); schema.sql:129-135; types.ts:187-194 | A05-D05, A06-D03/D04 | 10 |
| S4-005 | HIGH | No in-canvas editing; textarea-only; **run-relative clusters + discarded `BidiRun.start`** → no absolute text↔glyph map → caret/hit-test impossible; no layout-query IPC | layout.ts:68-71,88; PropertiesPanel.tsx:26-31; pageGet shape (ipc.ts:84-90) | A05-D02, A08-D04 | 05 (model), 16 |
| S4-006 | HIGH | Per-keystroke undo command + historyPush row + full-page pageUpdateState transaction; CommandStack has no coalescing; dual undo systems (browser textarea vs CommandStack) | store.ts:223-233,363-381; ipc.ts:247-255; commandStack.ts:54-59; EditorWorkspace.tsx:34 | A08-D01/D02/D03 | 16, 18 |
| S4-007 | HIGH | Bubble fitting bbox-only (no inscribed geometry); polygon computed then `void polygon;`; no padding on pipeline path; **overflow dropped** by pipeline & ignored by export; no editor review flag | regionOps.ts:129-143; zenithAgent.ts:332-339; runtime.ts:506-512; exportService.ts:103-117 | A07-D01/D02, A01-D03 | 13, 19 |
| S4-008 | HIGH | Linguistic test net thin: 8/24 spec categories missing + 8 partial; zero harakat corpus entries; no mark assertions (zero-advance/cluster/yOffset); lam-alef untested; assertion floor met via double-count (unique ≈128 < 205) | corpus.json census (A02 matrix); shaping.test.ts:45-50; typography-corpus.test.ts:47,316-331 | A02-D01..D05 | 20 |
| S4-009 | MEDIUM | Bidi gaps: EN/AN collapsed to strong L (mixed AN+EN **swap** across neutrals — «السعر ١٢٣٫٤٥ / 123.45»); no X-rules/isolates/N0/W1/W2/L1; U+060C classed R (should be CS — «٣،٥»→«٥،٣») | bidi.ts:36-43,44; probes A04 (V1/X1/M3/V10b/N0b), A03 case 8 | A03-D01..D03, A04-D01..D05 | 07 |
| S4-010 | MEDIUM | Effects engine unreachable in production (no TextBlock effects field, no IPC caller, `renderEffects` re-export dead); rendered in NEITHER preview nor export | engineDispatch.ts:278; callers census A01/A09 | A01-D04, A09-D08 | 14 |
| S4-011 | MEDIUM | `letterSpacing` dead (0 consumers); justify/kashida absent; **multi-paragraph collapse** (`\n` → space via `split(/\s+/)`); lineHeight 1.6 hardcoded at 4 call sites; `BubbleFitRequest` lacks lineHeight | types.ts:110; layout.ts:104; regionOps.ts:139,165; zenithAgent.ts:337; ballon.ts:135-143 | A07-D04/D06/D07 | 11, 12 |
| S4-012 | MEDIUM | Zero normalization policy (0 `.normalize()` calls); composed/decomposed diverge in match/bidi; no untrusted-text validation at ingestion (NFR-T4-004) | rg census A03; contextEngine.ts:300 | A03-D04 | 06 |
| S4-013 | MEDIUM | Magic 0.8 baseline (no font metrics: ascent/descent/hExtents unused); clipping divergence (export clips to box, preview has no overflow:hidden); Naskh asc 1069/desc −634 vs Sans 1374/−738 available but unread | layout.ts:158; shaping.ts:78; exportService.ts:111-117; probes A06 | A07-D05, A06-D05, A09-D05/D06 | 12 |
| S4-014 | MEDIUM | No render-parity harness; export.test.ts structure-only; no golden glyph-position comparisons; Δ≤3px unmeasured | export.test.ts census; A10 weakest-assertions | A09-D04 | 19, 20 |
| S4-015 | LOW | Dead code: `MIRRORS` (incl. wrong `<`/`>` entries), `wrapWords` test-only, 4 wrap implementations w/ drift (agent path regresses PL3-095), dead channels (`fonts:dir`, `projectRestore`, no-op `historyApply`), 9+ unused preload APIs | A01/A04/A07 census | A01-D06/D07, A04-D06, A07-D09 | cleanup rides 05+ |
| S4-016 | LOW | `as any` shaper casts (ipc.ts:408,422; root `shaper: null as any` :142); setScale shared-mutable-state (stale-scale path proven latent); duplicate ShapingService instances (ipc + zenithAgent) | A05-D06/D09, A10 probe d | 08 |
| S4-017 | INFO | Corpus lacks mixed AN+EN entry; 161 lint warnings (`no-explicit-any`) | A02/A10 | — |
| **NEW-03-01** | **HIGH** | **NaN box dims → overflow=false + NaN glyph x + fontSize collapse to min** (silent wrong answer on untrusted perception floats; `NaN<=NaN` false in both fits() and overflow check) | layout.ts:107,130-133,161; A10 probe e | A10-D01 | 05 (model validation), 12 |
| **NEW-03-02** | MEDIUM | Empty/whitespace text + autofit ⇒ fontSize forced to min and **persisted** (clearing a bubble silently rewrites style 24→8) | layout.ts:130-153; runtime.ts:508-512 | A10-D02 | 12, 18 |
| **NEW-03-03** | MEDIUM | `fontSize=0` / `lineHeight=0` degenerate "success" (overflow=false, zero advances); no input validation anywhere | A10 probe a | A10-D03 | 12 |
| **NEW-03-04** | HIGH | Preview textAlign mapping wrong for LTR: `start`→`center`, `end`→`left` (only RTL correct) | EditorWorkspace.tsx:159 | A09-D03, A10-D04 | 17 |
| **NEW-03-05** | MEDIUM | Features never passed to `hb.shape` (kern/liga/dlig/mark/mkmk uncontrollable; dlig unreachable for SFX); script/language never explicit; `getTableFeatureTags` detection never called | shaping.ts:100-108 | A05-D03/D04 | 08, 09 |
| **NEW-03-06** | MEDIUM | harfbuzzjs primitives verified-present but unused: `nominalGlyph` (coverage), `hExtents`/`glyphExtents` (metrics), `getAxisInfos` (VF registry), `setVariations` (VF bold), `UNSAFE_TO_BREAK` flags (break safety) | capability matrix A05; probes A06 | A05-D07/D10, A06 finding 5 | 08, 09, 10 |
| **NEW-03-07** | LOW | Test-net blindness: a silent Arabic glyph-order reversal breaks only ~3/242 tests (mutation hunt); assertions dominated by positivity smoke + structure counts + self-referential determinism | A10 mutation hunt | A10 | 20, 21 |
| **NEW-03-08** | LOW | Rotation absent from Layer/TextStyle; `region-rotate` agent command has no applier; effects rotation unwired | A09-D09 | 09 | 14, 17 |
| **NEW-03-09** | LOW | Box-source asymmetry preview/export (layer-only vs region→layer→default {40,40,300,120}); autofit asymmetry (pipeline persists shrunk size; export re-runs autofit; preview never fits) | EditorWorkspace.tsx:144; ipc.ts:486; exportService.ts:109 | A09-D07/D11 | 13, 17 |
| **NEW-03-10** | INFO | Perf: no measure cache — autofit re-shapes all words per binary-search step (5000 chars ≈ 256ms/layout; 0.46ms/layout warm) — batch-safe, interactive-hazard | A10 probe b | A10 | 21 |

## Counts

- Canonical entries: **27** (17 seed confirmed + 10 new). Raw agent defect lines before dedup: 84.
- Severity: 1 CRITICAL · 8 HIGH · 11 MEDIUM · 5 LOW · 2 INFO.
- Every Phase-01 seed claim spot-checked by P03-A10 was **CONFIRMED** (8/8); the register missed the
  invalid-input/honesty class (NEW-03-01..03) and the LTR preview alignment bug (NEW-03-04).

## Repair priority guidance for Phases 05+ (from agent verdicts, Main Agent synthesis)

1. **Phase 05 (data model + architecture):** decide the single-layout-truth architecture (engine-SVG-in-preview is the leading candidate — A09-H1); define the unified text data model with **absolute cluster map**, input validation (finite/positive geometry, non-empty text guards), and the Stage-3 intake contract (FR-T4-018).
2. **Phase 06–07 (Unicode/Bidi):** W1/NSM + Mn/Cf transparency, U+060C→CS, AN/EN split, N0 bracket pairs, X-rules decision; adopt the 24-vector bidi-js oracle matrix (devDep).
3. **Phase 08–09 (Shaping/OpenType):** honor yOffset (one-line fix + golden pixel test), absolute clusters via `BidiRun.start`, features passthrough + detection, script/language explicit, single ShapingService.
4. **Phase 10 (Fonts):** family→file registry, coverage via `nominalGlyph`, fallback chain (Sans as Arabic fallback), metrics-driven baseline from `hExtents`, activate `font_profiles` (ALTER + migration runner).
5. **Phase 12–13 (Layout/Fitting):** inscribed geometry, padding, overflow threading through pipeline/export, lineHeight threading, long-word strategy, multi-paragraph.
6. **Phase 16 (Editor):** layout-query IPC + cluster-aware caret + coalescing + direction toggle.
7. **Phase 20–21 (Corpus/Adversarial):** 24-category corpus v3 with mark-level + glyph-order assertions; NaN/empty/zero regression tests; parity harness.

**No code was modified in Phase 03** (analysis-only by rule; all repairs flow through the phase pipeline above).

## Phase-05 status update (2026-11-03, session 3 — repairs landed, evidence in commit)

| ID | Previous | Now | Evidence |
|---|---|---|---|
| NEW-03-01 | HIGH · OPEN | **CLOSED (engine)** | `LayoutOutcome{kind:'invalid'}` on NaN/Infinite/non-positive geometry (layout.ts:157-165); tests text-model-validation.test.ts; adversarial probe upheld |
| NEW-03-02 | MEDIUM · OPEN | **CLOSED (engine+runtime+agent)** | `'empty'` outcome keeps fontSize (no autofit shrink); runtime.ts:492-495 + zenithAgent.ts:227 skip persist; export renders explicit transparent layer (exportService.ts:105-113) |
| NEW-03-03 | MEDIUM · OPEN | **CLOSED (engine)** | fontSize=0 / lineHeight=0 → invalid (validateStyleFields); tests |
| S4-002 | HIGH · OPEN | **CLOSED (early — was Phase 08)** | `y: baselineY − g.yOffset` (layout.ts:104-106); sign proven by A10 outline-math probe |
| S4-005 | HIGH · OPEN | **HALF-CLOSED (model)** | absCluster absolute UTF-16 map end-to-end (bidi.ts u16 + layout.ts runStart); caret/hit-test IPC + overlay remain Phase 16 |
| S4-012 | MEDIUM · OPEN | **PARTIAL** | NFC-at-boundary policy + original preserved (normalizeTextSource); full grapheme policy Phase 06 |
| S4-011 | MEDIUM · OPEN | **PARTIAL** | '\n' now separates paragraphs with absolute line offsets (S4-011 collapse half); justify/kashida/letterSpacing consumption remain Phase 11/12 |
| S4-015 | LOW · OPEN | **PARTIAL** | MIRRORS dead table removed; remaining dead code rides later phases |
| — (new) | — | 2 LOW hardening notes from A10 | letterSpacing/enum validation (fixed pre-commit); layout(null) classified rejection (fixed) |

All other entries unchanged (OPEN, phases 06+ as scheduled).

## Phase-06 status update (2026-11-03, session 3)

| ID | Previous | Now | Evidence |
|---|---|---|---|
| S4-012 | MEDIUM · PARTIAL (P05) | **CLOSED** | Full non-destructive policy: boundary sanitize + per-grapheme NFC + logicalToOriginal map (unicode.ts normalizeWithMap; model.ts TextSource); zero divergence vs whole-string NFC proven on battery incl. jamo/singleton decomposables |
| S4-009 (mark-split part) | MEDIUM · OPEN | **PARTIAL→W1 closed** | W1/NSM transparency in splitRuns; D1 chain-inheritance + D2 harakat-NSM fixed with regression tests (P06-A10). Remaining S4-009 scope (U+060C→CS, AN/EN split, N0, X-rules) → PHASE 07 |
| P05-A10 INFO-1 | INFO | **CLOSED** | ZWSP/format-only text → 'empty' via hasVisibleInk policy |
| **P06-D3** | NEW · MEDIUM | OPEN → PHASE 16 | TextSource.logicalToOriginal frame = sanitized text (CRLF +1 drift vs original) — compose sanitize-offsets when editor caret mapping lands |
| P06-INFO-1 | NEW · INFO | OPEN | classifyText('\uD800') direct call → ok (sanitize is the boundary gate; engine path safe) |

## Phase-07 status update (2026-11-03, session 4)

| ID | Previous | Now | Evidence |
|---|---|---|---|
| S4-009 | MEDIUM · PARTIAL (W1 only, P06) | **CLOSED** | bidi-js 1.1.0 adopted as sole UAX#9 authority (ADR-0009): X-rules/isolates honored, W2/W4/W5/W7, N0 brackets, L1 trailing-whitespace, AN/EN split — live probe «السعر ١٢٣٫٤٥ / 123.45» now orders correctly (corpus T1-13); wrapper compensates 2 upstream defects (astral per-unit typing → pre-mask; windowed L1.4 → per-line paragraph resolution); parity harness proves whitelist = exactly 7 divergences from legacy, all spec-correct; 355/355 |
| PL3-097 | MEDIUM · OPEN | **CLOSED** | U+060C = CS per UAX#9 (bidi-js): between Arabic-Indic digits folds the number into one LTR run (corpus T1-14 «٣،٥») + `٪`=ET pin test; header wording fixed (س=AL) |

## Phase-08 status update (2026-11-03, session 4)

| ID | Previous | Now | Evidence |
|---|---|---|---|
| S4-008 | HIGH · OPEN | **CLOSED** | Full linguistic battery landed (probe-verified before writing): four joining forms (س/م/ب — 4 distinct gids each), right-joining never medial, lam-alef family (decomposed rlig pair, U+FEFB/FEF7/FEF9/FEF5 width parity — NOT a single ligature glyph in Naskh), hamza carriers zero-tofu, tanween zero-advance, shadda+haraka stacking (order-invariant, Δy≥5%, linear scaling, shadda⊕kasra precomposed), GPOS-active vs standalone, tatweel; corpus kinds lamAlefLigature/joiningForms/marksZeroAdvance (T2-13..20); pixel proof relative-to-baseline with mutation self-check; shaping.test 4→13 its, 374/374 |
| S4-013 | MEDIUM · OPEN | **PARTIAL→baseline closed** | hExtents activated: FontMetrics captured at font-load (before any setScale — hExtents follows current scale, P08-A01), firstBaselineOffset = ascent + CSS half-leading clamped; magic 0.8×lineH retired (layout.ts single site); ENGINE_VERSION stage4-1.1.0 isolates cache geometry; sha256 font-identity guards pin 1069/−634 (Naskh) & 1374/−738 (Sans); autofit outcomes provably unchanged (fits y-invariant). REMAINING → PHASE 12: descent clipping divergence (Sans extent 2.112em > LH 1.6 ≈ 16px spill), line-gap/padding policy, preview overflow:hidden parity (17/19) |
| P08-A09 D1–D6 | NEW · INFO/LOW | OPEN → 10/12 | Registered: falsy-zero metrics fallback edge; lineGap captured-unused; firstBaseline>lineH at LH<extent (pre-existing); font() first-load race (unreachable in prod); no multi-paragraph baselineY pin; firstBaselineOffset unguarded for direct IPC feed |

## Phase-09 status update (2026-11-03, session 4)

| ID | Previous | Now | Evidence |
|---|---|---|---|
| NEW-03-05 | MEDIUM · OPEN | **PARTIAL→features CLOSED** | Query: fontFeatures()/hasFeature() via face.getTableFeatureTags (deduped; Naskh GPOS = kern/mark/mkmk exactly). Apply: shape(features) marshalled to hb.Feature[] (only accepted form — plain objects throw); threaded TypesetStyle.features → tryWrap/measure/layoutLine (autofit sees final geometry); loud tag validation (harfbuzzjs silently truncates — we throw, rejects-test pinned); validation gates FEATURES_INVALID/TAG/VALUE; default path byte-identical (triple-equality test); 13-it feature-control battery incl. honest kern matrix (Sans Arabic widens, Naskh JSON-identical no-op — both pinned); corpus T2-21..23 + 3 kinds. REMAINING: script/language explicit (FR-T4-004) → with Phase 10/16 engine wiring |
| S4-016 | LOW · OPEN | **CLOSED** | Single shared ShapingService: PipelineRuntimeDeps.shaper nullable + setShaper() + explicit throws at typesetting/export steps; ipc injects ensureShaper() into ZenithAgent (optional 6th param, back-compatible); null-as-any + 2 pipelineRuntime-as-any casts removed (lint 161→158); ensureShaper promise-memoized (A09-D2 race closed). setScale latent hazard materially reduced by P08 load-time capture; future direct hExtents callers noted |
| P09-A09 D3 | NEW · MEDIUM | OPEN → 16/17 | bubble-fit measure uses defaults while typeset uses block.style.features (divergence class autofit-threading fixes) — must thread before UI wiring lands |
| P09-A09 D5 | NEW · INFO | OPEN → 17 | TextLayerSpec.style inline type lacks features (runtime flow works via spread; typing seam) |
| NEW-03-06 (VF) | MEDIUM · OPEN | OPEN → 10 | getAxisInfos/setVariations probed working; rides Phase 10 font registry/profiles (ADR-0011 §6) |

## Phase-10 status update (2026-11-03, session 4)

| ID | Previous | Now | Evidence |
|---|---|---|---|
| S4-003 | HIGH · OPEN | **CLOSED (engine level)** | FontRegistry: family→file (probed name tables: "Noto Naskh Arabic"/"Noto Sans Arabic"); resolution INSIDE layout() (registry optional ctor arg — absent = byte-identical, pinned); all 5 hardcode sites + 2 SHADOW glyphPath sites (layoutToSvg + effects) registry-driven; ShapedRun/PositionedGlyph.fontPath always stamped → fallback runs render own outlines; Sans selectable end-to-end (shapes + exports + effects); bold→wght seam landed for Phase 14; unknown families: strict at write boundaries / lenient-with-declared-fontWarnings at render. REGISTERED → 16/18: UI family-list trimming (3 unshipped UI families now fail loudly, not silently-Naskh); OFL font packaging behind license gate |
| S4-004 | HIGH · OPEN | **CLOSED** | coverage() predictive API (nominalGlyph, cp-0 excluded, surrogate-aware); gid-0 post-shape scan = ground truth (cmap detectors false-positive on ŭ/ĝ — documented); per-run fallback through style.fallbacks (unknown fallback families SKIPPED with declared warning — never silently substituted; probe-discriminated: Sans+Amiri+Japanese → fontTried=[Sans] only); TofuReport + fontWarnings on ok-branch; runtime typesetting relays both into addJobEvent warn channel (first production consumer); font_profiles CRUD active (projectId injected at read — per-project DB convention); migration runner (user_version v2) + migration test; profile fallbackChain wired at pipeline typesetting. Acceptance #8 evidence-backed |
| NEW-03-06 | MEDIUM · OPEN | **CLOSED** | Axes enumerated (listFonts/fontAxes: Naskh wght 400-700; Sans wght 100-900 + wdth 62.5-100); shape(variations) marshalled to hb.Variation[]; set→shape→reset try/finally (probe-confirmed interleave leak closed; A-B-A′ + negative-control pinned); TypesetStyle.variations + fontWeight (priority: explicit wght > fontWeight > bold→700); engine-trusted clamping (HB exact); hExtents invariant → P08 baseline unaffected |
| P10-A09 D5 | NEW · LOW | OPEN → 16 | Registry-less .ttf fallback ENOENT crash (unclassified) — test-embedded context only (all production sites inject registry) |
| P10-A09 D6 | NEW · LOW | OPEN → future migration | openProjectDb migration failure leaks db handle (rollback verified clean; non-triggerable with empty v2) |
| P10-A07 flag | NEW · INFO | OPEN → 16 | UI ARABIC_FONTS list (5 families, 3 unshipped) must become registry-driven; script/language explicit wiring rides Phase 16 |
| ADR-0011 D5 | INFO · OPEN → 17 | unchanged | TextLayerSpec.style typing seam (runtime flows work) |

## Phase-11 status update (2026-11-03, session 5)

| ID | Previous | Now | Evidence |
|---|---|---|---|
| S4-011 | MEDIUM · PARTIAL | **CLOSED (line breaking + letterSpacing; justify/kashida → 12)** | UAX#14 full adoption (@cto.af/linebreak 5.0.0 pinned — ADR-0013): kinsoku/ZWSP-consumed/NBSP-glue/LB25/hyphen/mandatory-breaks/emergency-shrink-first (19,346/19,346 LineBreakTest — P11-A10); letterSpacing consumed at cluster boundaries only (em fraction, no trailing, lam-alef/Cf/grapheme guards, [−0.25,4] gate, ARABIC_JOINS advisory); agent-path 1.6 hardcode + PL3-095 killed by engine convergence. Remainder for 12: justify/kashida + regionOps hardcodes (now test-only) + BubbleFitRequest.lineHeight (moot — agent no longer calls it) |
| S4-015 | LOW · PARTIAL | **PARTIAL+** | The wrap-drift site W3 (agent bubble-fit) converged onto the engine (PL3-095 class closed); regionOps.fitTextToBubble now test-only (retirement → 12); W4 preview convergence stays 16/17 per ADR-0008 |
| — (new) | — | P11-A08 finding | Mutation-teeth gap FIXED pre-commit: wrap-decision-under-letterSpacing test added (measure's lsEm term was unguarded); trailing-separator tofu (P11-A09 F1) FIXED (trailing empty paragraph restored, regression-pinned M2b); lam-alef+mark (F2) + junction advance attribution (F3) FIXED |
| P11-A09 F4 | NEW · LOW | OPEN → 12/13 | measure() shapes primary-font-only while layoutLine applies fallback chain → width-truth divergence under tofu rescue (~1px probed) — pre-existing since P10, registered now |
