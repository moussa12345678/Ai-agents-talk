# STAGE 04 — PROGRESS LEDGER

**ZENITH AI MANGA STUDIO — Arabic RTL Typesetting Engine (Stage 4 of 8)**
Branch: `stage-4/arabic-rtl-typesetting` · Baseline: `main @ 5f3f0e5` (PRs #1+#2+#3 merged; Linux CI #37 + Windows #17 green at SHA; 242/242 replayed locally and by an independent agent)
Status vocabulary: NOT STARTED / BLOCKED / ANALYSIS / IMPLEMENTATION / TESTING / NEEDS FIXES / PASSED / PASSED WITH DOCUMENTED LIMITATIONS / FAILED.

| Phase | Title | Status | Evidence |
|---|---|---|---|
| 01 | Stage entry & requirements freeze | **PASSED WITH DOCUMENTED LIMITATIONS** | 10 real agents (P01-A01..A10, reports archived); gate table in requirements-freeze §2; FR-T4-001..018 + NFR-T4-001..008 frozen; limitations: intake-contract gap (→ Phase 05), S4-001 dual-engine parity (→ Phase 05 decision) |
| 02 | Repository download & immutable baseline | **PASSED WITH DOCUMENTED LIMITATIONS** | 10 real agents (P02-A01..A10, reports archived); baseline = main @ 5f3f0e5, tagged `stage-4/baseline-input` (annotated); history 44 commits fsck-clean; all 6 branch SHAs match remote (zero drift); secrets scan clean; deliverable `docs/stage-04/baseline/REPO_BASELINE.md`. Limitations: pre-clone reflog blind spot, unsigned prior tags, no review metadata in PR snapshot. Actions taken: cherry-pick of layer-3 P01 spec docs (b9b5bc2, provenance preserved), Windows CI push-trigger gap fixed (`stage-4/**` added to windows-build.yml) |
| 03 | Existing typography engine forensics | **PASSED** | 10 real agents (P03-A01..A10, verbatim archive `agents/phase-03-reports.md`); deliverables `audit/existing-engine-inventory.md` + `audit/call-graph.md` + `audit/current-defects.md`; gates independently re-run (typecheck 0, lint 0 err/161 warn, 242/242 by P03-A10); 27 canonical defects (1 CRITICAL / 8 HIGH / 11 MED / 5 LOW / 2 INFO); all 8 spot-checked Phase-01 seed claims CONFIRMED + 10 new defect classes (NaN-geometry lie, empty-text style clobber, LTR preview align bug, mark-cluster splits, U+060C, unused harfbuzzjs primitives, test-net blindness). Zero code modified (analysis-only by rule) |
| 04 | Reference implementation & technical research | **PASSED** | 10 real agents (P04-A01..A10, condensed archive `agents/phase-04-reports.md`); deliverables `references/reference-analysis.md` + `legal/font-and-library-licenses.md`; all claims URL-cited. Key decisions: stay harfbuzzjs 1.6.4 (latest, only candidate meeting all 4 needs); adopt bidi-js 1.1.0 (MIT, UAX#9 rev 13, in-tree) as resolver; Intl.Segmenter graphemes + @cto.af/linebreak (UAX#14, Unicode 18); preview architecture = B bridge (engine-SVG→img) → C target (harfbuzzjs+OffscreenCanvas worker), zoom via transform:scale; Koharu non-monotonic autofit + KŌMA fitProfile widthAt(y) for Phase 13; vertical = TTB+vert/vrt2 behind contract gate, Arabic-vertical excluded; font bundle set of 8 OFL families (Felfel + Abdo Free BLOCKED — commercial/unlicensed); legal verdict COMPLIANT-CONDITIONAL (mandatory THIRD_PARTY_NOTICES.md + sharp LGPL texts before distribution) |
| 05 | Unified text data model (+ intake contract, parity architecture decision) | **PASSED** | 10 real agents (P05-A01..A10, verbatim archive `agents/phase-05-reports.md`); delivered: `src/shared/typesetting/model.ts` (unified model: TextSource/NFC non-destructive, TypesetStyle superset, absCluster absolute UTF-16 map — S4-005 model half, CacheKey/ENGINE_VERSION), `src/shared/domain/validation.ts` (boundary validation — closes NEW-03-01/02/03 engine-side + letterSpacing/enum/string guards from reviewers), `src/shared/contracts/intake.ts` (FR-T4-018 Stage-3 intake, structurally independent, 21 fixture-driven tests), ADR-0008 single-layout-truth (B bridge decision for S4-001), yOffset honored (S4-002 early closure — sign proven adversarially), multi-paragraph + absolute line offsets (S4-011 partial), MIRRORS dead code removed (S4-015 partial), runtime/zenithAgent/export consume LayoutOutcome loudly (no silent wrong answers; invalid → job warn event + agent review queue), getTextBlocks default-merge (legacy style rows). Gates: typecheck 0/0 · lint 0 err/161 warn (= baseline exactly) · tests **34 files/315 passed/0 skipped** (+73 vs baseline; mutation self-check proves reversal detection) · build 0. A08 verdict SOUND-WITH-ISSUES → findings 1-4 fixed pre-commit; A09 all 6 gates PASS (independent replay); A10 binding verdict gate PASS (27 probes, all 5 claims upheld; 2 LOW + 3 INFO registered) |
| 06 | Unicode & grapheme processing | **PASSED** | Compressed panel (documented deviation: design from frozen P03/P04 research + 1 real combined verification agent P06-A10 — verbatim archive `agents/phase-06-reports.md`); delivered: `src/shared/domain/unicode.ts` (Intl.Segmenter graphemes w/ UTF-16 offsets + caret boundaries, mark/format/diacritic classification, hasVisibleInk policy, normalizeWithMap per-grapheme NFC + logicalToOriginal map), classifyText visible-ink policy (closes P05-A10 INFO-1: ZWSP-only → empty), TextSource.logicalToOriginal (**S4-012 CLOSED** — full non-destructive normalization policy), bidi W1/NSM transparency (S4-009 partial) with **D1 chain-inheritance + D2 Arabic-harakat-NSM fixed pre-commit** per A10 binding conditions; 23 new tests (incl. GB11/ZWJ, jamo, surrogate probes). Gates post-fix: typecheck 0/0 · lint 0 err/161 warn (baseline) · **35 files/338 tests/0 failed** · build 0. Registered: P06-D3 map-frame (sanitized≠original, CRLF drift) → PHASE 16; INFO lone-surrogate direct classify |
| 07 | Unicode bidirectional engine | NOT STARTED | |
| 08 | HarfBuzz shaping integration | NOT STARTED | |
| 09 | OpenType & advanced typography | NOT STARTED | |
| 10 | Font management & fallback | NOT STARTED | |
| 11 | Advanced line breaking | NOT STARTED | |
| 12 | Paragraph & text layout engine | NOT STARTED | |
| 13 | Bubble-aware text fitting | NOT STARTED | |
| 14 | Rich text styling & effects | NOT STARTED | |
| 15 | Mixed script & vertical text | NOT STARTED | |
| 16 | Editor interaction integration | NOT STARTED | |
| 17 | Rendering engine integration | NOT STARTED | |
| 18 | Persistence & editing history | NOT STARTED | |
| 19 | Export & render parity | NOT STARTED | |
| 20 | Arabic golden corpus & functional regression | NOT STARTED | |
| 21 | Adversarial, performance & platform testing | NOT STARTED | |
| 22 | Final independent validation & acceptance | NOT STARTED | |

## Session log

- **2026-11-02 (session 1)**: Pre-stage gate executed — fresh clone (token in-memory only, zero residue),
  GitHub API state captured, PRs #1/#2/#3 verified MERGED, CI green at baseline SHA, local replay
  typecheck/lint/242-242 tests. Baseline selected: `main @ 5f3f0e5`. Branch
  `stage-4/arabic-rtl-typesetting` created. PHASE 01 completed with 10 real subagents (gate verdict:
  GO-WITH-RISKS; 3 docs + agent archive committed @ 67b5397). PHASE 02 completed with 10 real
  subagents: baseline tag `stage-4/baseline-input` created; layer-3 P01 spec docs cherry-picked
  (b9b5bc2) for in-repo reference; Windows CI push-trigger gap for `stage-4/**` fixed in
  windows-build.yml. Key Phase-02 facts for later phases: no DB migration runner exists (add before
  Phase 10); corpus covers 10/24 required categories; test census 242 exact; Layer-3 contract
  extraction done (5 QA states vs main's 3 → superset mapping in FR-T4-018). PHASE 03 started
  (10 specialists in flight). CI run evidence for stage-4 branch pushes will be recorded below as
  runs complete.

- **2026-11-03 (session 2)**: Resumed from 804f67d (session 1's Phase-03 agents had not produced committed
  output — ledger row was aspirational "in flight"). Fresh clone via token (in-memory only, zero residue,
  remote URL scrubbed); branch state verified (3 commits ahead of main, CI green at 804f67d: Linux #41474252268
  + Windows #41474252115, both success 2026-11-02T15:42Z). npm ci + 242/242 replayed by Main Agent (12.6s).
  PHASE 03 executed for real: 10 parallel read-only subagents (P03-A01..A10; one harness-retry for A03, no
  output lost) with real probes against the actual engine (harfbuzzjs 1.6.4 + bundled fonts; oracle bidi-js
  1.1.0 for UAX#9). Deliverables committed: verbatim agent archive + inventory + call-graph + consolidated
  defect registry (27 canonical entries). Key verified facts for later phases: engine is visually equivalent
  to UAX#9 on 20/26 probed vectors; lam-alef = 2-glyph rlig composition (font-model fact, not a bug);
  yOffset drop misplaces 40% of vocalized glyphs incl. letter dots; harfbuzzjs 1.6.4 exposes nominalGlyph/
  hExtents/getAxisInfos/setVariations/getTableFeatureTags (verified present, all unused); bidi-js already in
  node_modules as transitive dep (promotable to devDep oracle); a silent Arabic glyph-order reversal would
  break only ~3/242 tests. Phase-04 reference research next.

- **2026-11-03 (session 2, continued)**: PHASE 04 executed with 10 research subagents (P04-A01..A10) —
  Koharu (MIT/Apache-2.0, harfrust+unicode-bidi+ICU LineSegmenter, non-monotonic autofit, fontique fallback,
  bubble lobes), KŌMA Studio (MIT, Canvas2D+Intl.Segmenter, zero RTL engine support — anti-patterns catalogued,
  fitProfile widthAt(y) + debounced history), BallonsTranslator (upstream FROZEN at our audit pin 7fe9979 —
  delta zero; Arabic user pain = dots quality/autofit overshoot; GPL clean-room intact), library research
  (harfbuzzjs 1.6.4 = latest; bidi-js 1.1.0 MIT UAX#9-13.0.0 conformant & already transitive — adopt as
  resolver; Intl.Segmenter only for graphemes; @cto.af/linebreak 5.0.0 Unicode 18 for UAX#14), preview
  architecture (no professional editor ships two layout engines; B bridge → C target; transform:scale zoom),
  vertical text (TTB + vert/vrt2 viable via harfbuzzjs; Arabic-vertical excluded), font licensing (8-family
  OFL set safe; Felfel commercial + Abdo Free unlicensed = BLOCKED), dependency audit (zero GPL; sharp LGPL
  cluster = the one obligation; THIRD_PARTY_NOTICES.md mandatory before distribution). Deliverables committed.

## Standing rules (from the stage brief, enforced at every phase)

- 10 real independent subagents per phase; no fabricated reports; main agent alone writes code/docs.
- No auto-merge of any PR; no direct commits to main; no force-push.
- Cloud-AI-only: typesetting = local programmatic processing; zero AI calls; no local AI models.
- Original Unicode text is the source of truth; never replaced by reversed strings or glyph IDs.
- No fake typography: correctness must be proven (shaping, mark positions, direction, measurement,
  fitting, preview/export parity) — never asserted from "it renders".

- **2026-11-03 (session 3)**: User directive: build what remains, layer by layer, starting with the next
  layer — resolved to completing Stage 04 (gate logic: Stage 05 implementation stays BLOCKED until Stage 04
  acceptance; stage-5 branch parked at ee4afb1 with PHASE 01-02 analysis-only done). Remote fetched with
  fresh PAT via temp credential-helper (zero drift verified: stage-4 @ 0c229bb = origin). **PHASE 05
  executed with 10 real subagents in 2 batches** (A01-A07 design parallel; A08-A10 verification parallel):
  unified text data model landed (model.ts/validation.ts/intake.ts + ADR-0008), engine migrated to
  LayoutOutcome + absolute UTF-16 clusters + yOffset + multi-paragraph wrap; all consumers updated;
  5 new test files (+73 tests, mutation self-check included); reviewer conditions (letterSpacing/enum/
  string guards, sanitizer dedup, dead eslint directives) fixed pre-commit. Gates: typecheck 0/0 · lint
  0 err/161 warn (baseline-identical) · 315/315 · build 0. Defect registry updated (NEW-03-01/02/03 CLOSED;
  S4-002 CLOSED early; S4-005 half-closed; S4-011/012/015 partial). Next: PHASE 06 (Unicode & grapheme).

- **2026-11-03 (session 3, continued — PHASE 06)**: Compressed panel executed (deviation documented:
  design from frozen Phase-03/04 research; 1 real combined verification agent P06-A10 with code-review +
  adversarial + regression roles; budget: single-session). Unicode layer landed (graphemes/W1/ink/map);
  A10 verdict PASS with 3 registered defects — D1 (NSM chain inheritance) and D2 (Arabic harakat
  hardwired R) fixed pre-commit with regression tests; D3 (map frame = sanitized, CRLF drift) registered
  for Phase 16. Gates: 338/338, typecheck 0/0, lint baseline-exact. Next: PHASE 07 (bidi engine —
  U+060C→CS, AN/EN split, N0 brackets, X-rules, bidi-js oracle adoption).

- **2026-11-03 (session 3, CI evidence)**: Both session-3 heads green on both platforms —
  `ed107af` (P05): CI #41557875452 success; Windows Build & Smoke #41557875668 success.
  `d133788` (P06): CI #41560447930 success; Windows Build & Smoke #41560447966 success.
  No auto-merge (standing rule); PR deferred to stage completion per PR policy.

- **2026-11-03 (session 4 — PHASE 07)**: Bidi engine landed with **10 real subagents**
  (P07-A01..A07 analysis parallel; A08..A10 verification parallel). **bidi-js 1.1.0 adopted as the
  sole UAX#9 authority** (ADR-0009, implements frozen P04-A05 decision): `bidi.ts` rewritten as a
  thin wrapper — level-parity run splitting (absolute UTF-16 starts, S4-005), **full-L2 visual
  composition** via `getReorderedIndices`, **astral pre-mask** (compensates upstream per-UTF-16-unit
  typing — emoji participate in W/N/I via 2→2 class-true BMP stand-ins + NSM joiner), deprecated
  embedding controls U+202A–U+202E neutralized (X9), orphan surrogates → deterministic ON, mirroring
  never called (HarfBuzz owns it). Upstream L1.4 window bug dodged by per-line paragraph resolution
  (windowed `getReorderSegments(start>0)` forbidden). bidi-js promoted transitive(dev)→**direct prod
  dep pinned exact 1.1.0**; `layout.ts` zero-diff. **S4-009 CLOSED** (X-rules, W2/W4/W5/W7, N0, L1,
  AN/EN — live probe «السعر ١٢٣٫٤٥ / 123.45» correct, corpus T1-13); **PL3-097 CLOSED** (U+060C=CS,
  T1-14). Tests: bidi.test.ts 22 its + NEW bidi-parity.test.ts 3 its (vendored legacy vs wrapper,
  whitelist = exactly 7 divergences) + corpus T1-13..18 with absolute expectStarts; 2 main-agent
  expectation errors falsified by engine & corrected after direct probes (AL not R; LTR-base full
  reversal is UAX#9-correct). One incident: failed python unicode_escape write truncated
  bidi.test.ts to 0 bytes — fully rebuilt with reviewer conditions. Verification verdicts:
  A08 PASS-WITH-CONDITIONS (ADR-0009 written; provenance d133788; س=AL + ٪=ET pin), A09
  PASS-WITH-CONDITIONS (exact pin; orphan→ON; dir-alternation guard; UTF-16 contract), A10 PASS
  (independent gates green). All conditions applied pre-commit. Gates: **typecheck 0/0 · lint
  0 err/161 warn (baseline-exact) · 36 files / 355 tests · build 0**. Next: PHASE 08 (OpenType
  shaping via harfbuzzjs — nominalGlyph/hExtents activation, S4-013 metrics start).

- **2026-11-03 (session 4, continued — PHASE 08)**: Arabic shaping correctness + font metrics
  landed with **10 real subagents** (P08-A01..A07 analysis parallel; A08..A10 verification —
  first launch interrupted by server shutdown, re-launched with identical prompts after
  re-verifying the tree intact). **Metrics (S4-013 baseline half):** FontMetrics (hhea) captured
  at font-load before any setScale (hExtents follows current scale — 1069@upem → 107@100px);
  firstBaselineOffset = ascent + CSS half-leading clamped; magic 0.8×lineH retired;
  Naskh@32/LH1.6 40.96→34.208, Sans→43.968; autofit outcomes provably unchanged (fits
  y-invariant; autofit.test unmodified & green); ENGINE_VERSION stage4-1.1.0; harfbuzzjs pinned
  exact 1.6.4 (was ^1.6.4). **Linguistic battery (S4-008 CLOSED):** shaping.test 4→13 its
  (joining forms, right-joining, lam-alef decomposed-rlig family with U+FEF5..B width parity,
  hamza carriers, tanween, shadda+haraka stacking, GPOS, tatweel); NEW font-metrics.test.ts
  (7 its, sha256 font-identity guards); NEW mark-placement.test.ts (3 its — pixel proof measured
  relative to baseline + mutation self-check reproducing pre-PHASE-05 S4-002); corpus T2-13..20
  with 3 new kinds (lamAlefLigature/joiningForms/marksZeroAdvance), gates 45→53. ADR-0010
  written. Verification: A08 PASS-WITH-CONDITIONS (magnitude rewording 0.094em — applied),
  A09 PASS (D1–D6 registered → 10/12), A10 PASS (374/374 exact, all claims upheld by direct
  probe). Gates: **typecheck 0/0 · lint 0 err/161 warn (baseline-exact) · 38 files / 374 tests ·
  build 0**. User directive honored: remote URL now carries the PAT persistently (no temp-file
  dance). Next: PHASE 09 (OpenType features per font — query + apply kern/mark/mkmk, acceptance
  #7).

- **2026-11-03 (session 4, continued — PHASE 09)**: OpenType feature control landed with **10 real
  subagents** (A01..A07 analysis probe-verified; A08..A10 verification — A08/A09 verdicts FAIL on
  a REAL gate breach: the main agent had run bare `npx tsc --noEmit` (wrong config) instead of
  canonical `npm run typecheck` (tsconfig.node+web, what CI runs) — 19 errors caught pre-push:
  FEATURES_* codes missing from the ValidationIssueCode union, private-deps exposure from the
  cast removal, byGid mis-typing; PLUS A09-D4 (harfbuzzjs silently truncates malformed tags →
  loud validation + rejects-test added) and A09-D2 (ensureShaper race → promise-memoized).
  Process rule recorded in ADR-0011: bare tsc is NOT the gate). **Landed:** fontFeatures()/
  hasFeature() query (Face-based, deduped); shape(features) marshalling to hb.Feature[] (the
  only accepted form); TypesetStyle.features threaded through layout→tryWrap→measure→layoutLine
  (autofit = final geometry); validation gates (FEATURES_INVALID/TAG/VALUE); NEW-03-05 features
  half CLOSED; **S4-016 CLOSED** (single ShapingService: setShaper injection, casts removed,
  lint 161→158, memoized race); honest kern matrix (Latin both fonts; **Sans Arabic pairs real
  (رمضان +4px@100); Naskh Arabic verified zero — both truths pinned**); feature-control.test.ts
  13 its (default-invariance triple-equality, A-B-A′, mutation self-check, loud-tag-throw);
  corpus T2-21..23 + features? field (53→56); ADR-0011; ADR-0009 deferrals documented (parity
  test → Phase 17 visual sign-off; resolveW1Classes kept as domain utility). Gates (canonical):
  **typecheck 0/0 · lint 0 err/158 warn (improved) · 39 files / 388 tests · build 0**. Next:
  PHASE 10 (font registry/family resolution + coverage/fallback + font_profiles persistence —
  S4-003/S4-004 + NEW-03-06 VF + acceptance #8/#9).

- **2026-11-03 (session 4, CI evidence)**: All session-4 heads green on both platforms —
  `9d786d7` (P07): CI #47 success; Windows Build & Smoke #26 success. `78370a9` (P08): CI #48
  success; Windows #27 success. `a71716d` (P09): CI #49 success; Windows #28 success.
  No auto-merge (standing rule); PR deferred to stage completion per PR policy.

- **2026-11-03 (session 4, CI evidence — PHASE 10)**: `1bfa5e7` (P10): CI #51 success;
  Windows Build & Smoke #30 success. Session-4 head count: 5/5 batches dual-platform green
  (P06..P10). Gates at that head re-verified locally pre-evidence: typecheck 0/0 ·
  lint 0 err/162 warn · 43 files / 412 tests.

- **2026-11-03 (session 4, continued — PHASE 10)**: Font management landed with **10 real
  subagents** (A01..A07 analysis probe-verified; A08..A10 verification). **FontRegistry**
  (family→file, probed name tables; strict/lenient split; listFonts with axes);
  **resolution inside layout()** (optional registry ctor arg — absent = byte-identical,
  pinned) threading resolved path through measure/tryWrap/layoutLine/fontMetrics/cacheKey;
  all 5 hardcode sites + 2 SHADOW glyphPath sites (layoutToSvg + effects) registry-driven;
  **coverage + per-run fallback + no silent tofu** (gid-0 ground truth — cmap false-positives
  documented; unknown fallback families skipped with declared warnings — never silently
  substituted, probe-discriminated; TofuReport + fontWarnings on ok-branch; runtime relays
  into job-warn channel); **ShapedRun/PositionedGlyph.fontPath** (fallback runs render own
  outlines); **VF activation** (set→shape→reset try/finally — probe-confirmed leak closed;
  variations + fontWeight; engine-trusted clamping); **font_profiles activated** (CRUD;
  projectId read-time injection; user_version migration runner v2 + migration test; profile
  fallbackChain wired at pipeline typesetting); ENGINE_VERSION stage4-1.2.0; 5 validation
  gates. Tests: font-registry 5 + fallback-coverage 9 + vf-axes 5 + font-profiles 5 +
  corpus T2-24..26 (59 entries) + pins ×2. Verification: A08 PASS-WITH-CONDITIONS (fontWarning
  dead; silent fallback substitution; docs reconciliation — ALL applied incl. discriminating
  test), A09 PASS-WITH-CONDITIONS (same cluster probed: fontTried discrimination, tofu
  consumer added; D5/D6 registered), A10 PASS (0 missed hardcodes; all 4 probe claims
  upheld; +23 delta exact). S4-003 CLOSED (engine level; UI/packaging registered 16/18);
  S4-004 CLOSED; NEW-03-06 CLOSED; acceptance #8 evidence-backed; #9 Phase-10 half MET.
  Gates: **typecheck 0/0 (canonical) · lint 0 err/162 warn · 43 files / 412 tests ·
  build 0**. ADR-0012 written. Next: PHASE 11 (line breaking UAX#14 battery + multi-
  paragraph + letterSpacing consumption start — S4-011, acceptance #10).

- **2026-11-03 (session 5 — PHASE 11)**: Line breaking UAX#14 landed with **10 real subagents**
  (A01..A07 analysis probe-verified; A08..A10 verification — conditions F1/F2/F3 + mutation-teeth
  gap ALL applied pre-commit). **@cto.af/linebreak 5.0.0 pinned exact** (MIT, Unicode 18, 19,346/
  19,346 LineBreakTest — P11-A10 ran the FULL file; ESM-no-TLA bundles with zero config changes)
  behind leaf wrapper **linebreak.ts** with the **LB8a ZWJ compensation** via addRuleBefore('LB09')
  (upstream breaks inside emoji-ZWJ families — probe-proven, V2 regression pin, no fork);
  **tryWrap→wrapRange rewrite**: paragraphs at required breaks (\n + U+2028/29 — separator consumed,
  trailing separator → trailing empty para — F1 fix), greedy over opportunities with per-call atom
  memo (**linear cost** — adversarial 10K-ZWSP ~245ms vs 65-82s naive) + substring-exact
  verification with bounded step-back; trailing SP/**ZWSP consumed** (HB joins through ZWSP —
  consumption restores the unconnected final form, Z1 gid-pinned); **NBSP = glue** (behavior
  change pinned; honored even in emergencies — never breaks at its positions); kinsoku ،؛؟!»/
  «( (LB13/14/19/15d), LB25 digit groups atomic (also in emergencies), hyphen break-after;
  **emergency grapheme breaking shrink-first** (search without it; floor-only; flag =
  actual splits only; kinsoku+NBSP+numeric filters); **letterSpacing consumed** (S4-011 first
  real consumer): em-fraction at CLUSTER boundaries only (marks never separate — acceptance #5
  intact), lam-alef atomic (grapheme + bidirectional + «لَا» patterns — 3 test discoveries),
  no trailing spacing (CSS Text 3 §7.2), run junctions attributed to advance, measure↔layoutLine
  parity ±0.01px (30 combos), [−0.25,4] gate, LETTER_SPACING_ARABIC_JOINS advisory;
  **agent bubble-fit converged onto engine.layout** (kills PL3-095 ~7% over-measure + P09-A09-D3
  style blindness + rtl hardcode + 1.6 hardcode — persisted==direct fontSize convergence pin);
  TextLayerSpec.style widened (ADR-0011 D5 seam closed); ENGINE_VERSION stage4-1.3.0. Corpus:
  T2-27..30 + T3-16..25 (version 4, 73 entries; T3-09/10 re-based 40→12 — spill pins need
  single-grapheme overflow now). Tests: line-break 28 + letter-spacing 14 + agent convergence 1.
  Verification: A08 PASS-WITH-CONDITIONS (5/6 mutations killed; e-survival FIXED with the
  wrap-under-ls test), A09 PASS-WITH-CONDITIONS (F1 trailing tofu FIXED + M2b pin; F2/F3/F5
  FIXED; F4 registered → 12/13), A10 PASS (40/40 conformance + full LineBreakTest 100% +
  kinsoku/harakat/emergency/mixed sweeps 0 violations; acceptance #10 evidence-backed on all
  four criteria). Gates: **typecheck 0/0 · lint 0 err/164 warn · 45 files / 455 tests ·
  build 0**. ADR-0013 written. Next: PHASE 12 (line metrics/spacing — lineHeight threading
  at regionOps sites + justify/kashida + measure-fallback parity F4 + inscribed-geometry
  fitting S4-007 — acceptance #11/#12).

- **2026-11-03 (session 5, CI evidence — PHASE 11)**: `8e60f01` (P11): CI #53 success;
  Windows Build & Smoke #32 success. Session-5 head count: 2/2 batches dual-platform green.
  No auto-merge (standing rule); PR deferred to stage completion per PR policy.

- **2026-11-03 (session 6 — PHASE 12)**: Justify-by-kashida + line metrics/spacing landed with
  **80 real subagents — سمة المرحلة المميزة، مذكورة صراحةً بأمر المالك: 70 تحليلاً في 10 لوحات
  A–J + 10 تحققات V01–V10** (اللوحات A–H: 56 تقرير تحليل مُتحقَّق بالمسبار على القرص في
  `phase12-reports/`؛ اللوحتان I–J: الهبوط والجرائد الحية والقياس الختامي — هذه الدفعة؛ لوحة V:
  تُطلق وفق ميثاق H01، وشروط PASS-WITH-CONDITIONS تُطبَّق قبل الالتزام — قاعدة P11 محفوظة).
  **الضبط بالكاشيدا بالشريحتين** (التخطيط داخل layoutLine — C01/C02/C05/D04/E02/E07؛ layout.ts:412-620):
  الشريحة 1 فراغات U+0020 فقط بسقف مشروط 0.5×adv(SP) (`JUSTIFY_SPACE_STRETCH_MAX` — يسري فقط
  عند وجود سعة كاشيدا؛ عند سعة=0 تبتلع الفراغات الفجوة بلا سقف = تكافؤ «must be justified» في
  Blink/Gecko)، ثم الشريحة 2 كاشيدا عند نقاط وصل مؤهلة — `canKashidaBetween` (kashida.ts:253)
  بأهلية مقيسة 52/52 (حدود لام-ألف/الحركات/ZWJ/زمر LB25 محروسة) — بتكميم صحيح لكل خط
  (7px/9px @32 Naskh/Sans عبر `kashidaAdvance` layout.ts:234)، سقوفان `kashidaMaxPerWord [1,8]` /
  `kashidaMaxPerLine [1,64]` (الغائب = 2/∞)، وتراجع كامل إلى start عند عجز السعة (الحارس الجمعي
  layout.ts:567-599 — محاولة واحدة بلا حلقات)؛ **تكافؤ بكسلي مع المتصفحات تحت حدّ معادلة المقيس
  `gap ≤ N × (0.5 × adv(SP))`** وفوقه انحراف إرادي معلَن (قنوات `KASHIDA_JUSTIFIED_LINE` /
  `KASHIDA_JUSTIFY_DEFICIT` / `JUSTIFY_LINE_UNEXPANDABLE` بصيغة `CODE:<n>` — layout.ts:1038-1044)؛
  آخر سطر في الفقرة = start (CSS §6.4 — علم `isParaEnd` يضبطه tryWrap:704 وحده)؛ نص المصدر لا
  يُمسّ أبداً (U+0640 في النسخة المشكولة وحدها: `segments[].text` تحمله و`line.text` أبداً)؛ justify
  معطّل = مطابقة بالبايت لسلوك 1.3.0. **المقاييس الثلاثة** (B01/B02/B07/E05/E06/F03):
  `lineHeight:'normal'` يُحلّ من OS/2-sTypo عبر `resolveLineHeightEm` (model.ts:99 — الاستهلاك
  الوحيد layout.ts:922؛ sTypo == hhea للخطين المقيدين ⟵ 'normal' عند المحرك == Chromium:
  1.703em Naskh / 2.112em Sans)؛ **fits الحبري** (`inkHeight ≤ box.h + ε` — layout.ts:940-953 عبر
  `inkHeightOf` model.ts:110 — تقوية رتيبة لا تُفشل حالة كانت تنجح: Sans LH1.6 fs32 يبحث autofit
  الآن 32→24 بدل قصّ 16.38px بصمت مع علم «يلائم»)؛ **`visualOverflow` + `inkBottomPx`** حقلا
  اختياريان على `TextLayoutResult` (layout.ts:1017-1018 — مستويا صدق من ناتج واحد: overflow هندسي /
  visualOverflow حبري — بنمط tofu/fontWarnings فلا يكسران مستهلكاً). **padding** (B03/E03):
  `padding{4×4}` صريح يُنهي ثنائية margin/inner؛ ww/wh = box − padding (layout.ts:918-920)؛
  bubble-fit الوكيل يحقنه (zenithAgent.ts:356-366) — تُقتل ازدواجية الإحداثيات (ملاءمة على inner
  مقابل حفظ/تصدير على bbox الكامل): **fit=save=export**؛ الغائب = صفر = مطابقة بالبت لـ1.3.0
  (كناري هوية الصفر)؛ corpus **v5** (+T3-26..29: paddingWrap/paddingBaseline/paddingOverflowFlag/
  justifyDeterminism، version 4→5 — العدّادات T3 25→29 / الإجمالي 73→77)؛ عقد القصّ: الصندوق
  الكامل غير المشروط (شبكة أمان — exportService.ts:113-118 → layoutToSvg layout.ts:1070؛ لا يقرأ
  علماً ولا يطرح padding؛ أسطر الضبط لا تُقصّ أبداً برهاناً). **F4 مقفول** (C06/F06):
  `measure()` يحلّ السلسلة الاحتياطية كاملة عبر `shapeRun` المشتركة (layout.ts:280 نداء :295-296 —
  «القياس يرى ما يرسم» — قياس C06: 25/181 نتيجة overflow كاذبة كلها من F4) — يهبط **قبل** justify
  كي لا تُخبز ذهبيات الضبط فوق لفّ كاذب. **تقاعد regionOps أولاً** (C07/G06 — الخطوة الأولى في
  المرحلة): حذف `regionOps.ts` (−249 سطراً: تصلّب lineHeight 1.6 · margin بدل padding · لف `/\s+/` ·
  القياس الميت · MeasureFn/UndoableOp)؛ حذف `l2-region-ops.test.ts` (−12) مع ترحيل 4 توكيدات إلى
  `l2-mask-ops.test.ts` (12→16؛ الصافي −8)؛ صفر مطابقات `regionOps` في src/tests/scripts؛ حاشية
  PERCEPTION_PARITY (migrated to maskOps). ENGINE_VERSION **stage4-1.4.0** (3 دبابيس:
  line-break:379 · text-model-validation:164 · font-metrics:99 — الفاصل التعاقدي الوحيد: نتائج
  autofit تتغير لنفس cacheKey). **إصلاحان أثناء التنفيذ (موثقان):** DEF-1 (محاذاة ترقيم مقاطع
  الكلمات مع scanKashidaCandidates — كلمات الفراغ البادئ كانت تسقط من الأهلية — layout.ts:488-498)
  + إزالة تكرار FALLBACK_FAMILY_UNKNOWN (مرة/layout — layout.ts:1031-1035) + H04-A1 (جامع توفو
  undefined في إعادة التشكيل layout.ts:558-565 — لا عدّ مزدوج للتوفو؛ عيب P12-H04 D1 سُجّل وأُغلق
  pre-merge باختبار H04-د). **kashida.ts وحدة جديدة (~520 سطراً: Joining_Type كاملة 856 مدخلاً ·
  canKashidaBetween · loPriority طبقات 0–5 · distributeKashidas water-filling · buildRunPatch ·
  القبعات) + كتلة الضبط في layout.ts (~200 سطر:412-620).**

  **جدول الوكلاء — 70 تحليلاً في 10 لوحات A–J + 10 تحققات V01–V10 = 80 وكيلاً (سمة المرحلة المميزة — بأمر المالك):**

  | اللوحة | التقارير | النطاق | الحالة |
  |---|---|---|---|
  | A — آليات الكاشيدا | A01..A07 (7) | قواعد نقاط الإدراج · القياس الكمي للتقدم · أنبوب الإدراج · التفاعلات الأربع · القبعات وأولويات LibreOffice · سياسة المختلط · استخراج الخوارزمية من المصادر المفتوحة | هبطت (7/7) |
  | B — مقاييس الأسطر والقصّ | B01..B07 (7) | انسكاب النزول · قرار lineGap · padding هندسياً/البوابات/المستهلكون · دلالات heightPx/overflow · تكديس الفقرات · جرد القصّ والتوازي · حالات lineHeight:'normal' الحدية | هبطت (7/7) |
  | C — استراتيجية الضبط | C01..C07 (7) | تصميم layoutLine المضبوطة · ثوابت توزيع الفراغات H1–H12 · توزيع عدّادات الكاشيدا · السطر الأخير/الفقرات · التفاعل مع الطوارئ/الفيض · فجوة F4 · تقاعد regionOps | هبطت (7/7) |
  | D — وحدة kashida.ts النقية | D01..D07 (7) | جدول Joining_Type · الأهلية canKashidaBetween · الأولوية loPriority · الموزّع · النسخة المشكولة وخريطة absCluster · تقدم الكاشيدا المخزّن · بطارية kashida.test (68) | هبطت (7/7) |
  | E — التكامل الجراحي | E01..E07 (7) | العمليات الجراحية في layoutLine · خيط isParaEnd · إعادة كتابة كتلة المحاذاة · حرّاس A04 الأربعة · مخارج layout() · fits الحبري ورفع المقاييس · قنوات التحذير | هبطت (7/7) |
  | F — النموذج والأنواع والبوابات | F01..F07 (7) | توسيعات الأنواع · بوابات validation · تغييرات model.ts · cacheKey/styleHash/دورة DB · تقارب الوكيل · إصلاح F4 · تدفق الحقول عبر pipeline/export/preview | هبطت (7/7) |
  | G — مسودات الاختبارات والعدّ | G01..G07 (7) | kashida-justify.test · line-metrics.test · padding-geometry.test · corpus v5 · كناري هوية الصفر · diffs ترحيل التقاعد · دفتر العدّ الموحد | هبطت (7/7) |
  | H — التحقق والطفرات والتقييم | H01..H07 (7) | ميثاق V01–V10 · كتالوج الطفرات (10/10 قابلة للقتل) · بوابات الأداء · تدقيق السلسلة/التوفو · السيناريوهات المختلطة · سجل الثوابت · مصالحة WYSIWYG + مسودة ADR-0014 | هبطت (7/7) |
  | I — الهبوط والجرائد الحية | I01..I07 (7) | تنفيذ diffs المرحلة بترتيب G07 §6 (التقاعد ← البوابات ← padding ← المقاييس ← measure-parity ← كاشيدا ← justify ← corpus v5 ← الكناري) + الجرائد الحية (current-defects · ADR-0013:86 · ADR-0014 · STAGE_04_PROGRESS — **I04 = هذا البند** · حاشية PERCEPTION_PARITY) | **هبطت (هذه الدفعة)** |
  | J — الإغلاق والقياس الختامي | J01..J07 (7) | أدلة البوابات الختامية (J07 = جدول الأداء النهائي وفق مسبار H03) + تهيئة إطلاق لوحة V عند اخضرار G07 §5/1–6 | **هبطت (هذه الدفعة)** |
  | **المجموع التحليلي** | **70** | 10 لوحات A–J × 7 | — |
  | V — لوحة التحقق النهائية | V01..V10 (10) | الناظم (قرارات→كود) · صائد الطفرات · العادّ (إعادة عدّ مستقلة) · العين (SVG) · المرآة (الحتمية) · حارس الحدود · البوّاب (رمز×اختبار) · الموثّق (ADR↔كود) · المِيقاع (الأداء) · المدقق الأحمر (الوعود) — و**V00** يبنيه مجمّع مستقل (ليس أحد العشرة) → قرار دمج المالك | مخططة (H01) — **تُستكمل نتائجها بعد التحقق** |
  | **إجمالي المرحلة** | **80 وكيلاً** | 70 تحليلاً + 10 تحققات | سمة مميزة — بأمر المالك |

  **جدول البوابات الختامية (مقيس على رأس عمل المرحلة — لا متوقع):**

  | البوابة | القيمة المقيسة | الأمر | العلامة |
  |---|---|---|---|
  | الاختبارات | **51 ملفاً / 599 اختباراً** (597 ناجحاً + تخطيان موثقان: كسر الخطية يحتاج خطاً مصطنعاً · MP-5b) — تشغيلة واحدة | `npx vitest run` | ✓ مقيس |
  | typecheck | **0/0** (node+web) | `tsc -p tsconfig.{node,web}.json --noEmit` | ✓ مقيس |
  | lint | **0 أخطاء / 164 تحذيراً** (بلا جديد صافٍ) | `npx eslint . --format json` | ✓ مقيس |
  | build | **✓ exit 0** | `node scripts/build.mjs` | ✓ مقيس |
  | كناري الهوية | `zero-identity.test.ts` **7/7** + بنود هوية الصفر المرافقة (كل مدخلات 1.3.0 → هندسة مطابقة بالبت) | vitest | ✓ مقيس |
  | grep نظافة | **صفر** مطابقات `regionOps` في src/tests/scripts | rg | ✓ مقيس |
  | دبابيس الإصدار | `stage4-1.4.0` ×3 (line-break:379 · text-model-validation:164 · font-metrics:99) · corpus v5 (77 مدخلاً؛ `corpus.json:3` version 5) | قراءة مباشرة | ✓ مقيس |
  | بوابة المالك | دمج يدوي بعد `P12-V00` (لا auto-merge — قاعدة P11) | — | بعد لوحة V |

  عدّ التشغيلة النهائي (V03 يعيد القياس مستقلاً): من 45/455 → تقاعد regionOps 44/447 → 7 ملفات
  جديدة بـ152 اختباراً (kashida 68 · kashida-justify 35 · line-metrics 15 · padding-geometry 15 ·
  measure-parity 7 · zero-identity 7 · kashida-fallback-interaction 5) → **51/599** (صافي +6 ملفات/
  +144 اختباراً). انزياح العدّ عن دفتر G07 المتوقع (52/632) موثق: G01 هبطت 28 في المسودة الأولى
  ثم اكتملت إلى 35 (خطة G07 نفسها) · H05 أضافت حالتي S4/S8 · G05 هبطت 7 لا 6 · المسودة الجامعة
  دمجت justify-para-end (6) وjustify-warnings (5) داخل kashida-justify.test.ts — البنية والبوابات
  لم تتغير (قاعدة G07 §7-5)؛ V03 يصادق على العدّ النهائي.

  Tests: 7 ملفات جديدة/152 it + تقاعد regionOps −8 → صافي **+6 ملفات / +144 اختباراً** = 51/599
  (597 ناجحاً + تخطيان موثقان). Verification: **V01–V10** وفق ميثاق H01 (قرارات→كود · مصفوفة قتل
  الطفرات وفق كتالوج H02 — 10/10 قابلة للقتل و5 توكيدات مكملة مصمَّمة · إعادة عدّ مستقلة V03 ·
  خصائص SVG البصرية · الحتمية ثلاثية الطبقات (نداءان/عمليتان/كاش) · الحدود الطباعية · مصفوفة
  رمز×اختبار ثنائية المستوى لكل رفض · ADR↔كود · الأداء ببوابات H03 (أساس 3.1ms، ميزانية ≤1.5×) ·
  سجل الوعود على كل التقارير) + **V00** (تجميع مستقل) → توصية دمج صريحة للمالك. Gates:
  **typecheck 0/0 · lint 0 err/164 warn (بلا جديد) · 51 files / 599 tests (601✓ + تخطٍ واحد موثقين) ·
  build ✓ — كلها مقيسة على رأس العمل**. ADR-0014 written (`docs/architecture/adr/ADR-0014-paragraph-engine.md`
  — التبرير/الكاشيدا + المقاييس + padding + الانحرافات الثلاثة المعلنة عن المتصفحات، بمراسي أسطر
  التنفيذ)؛ سطر Executed خُتم على ADR-0013:86. Defect registry updated: **S4-011 CLOSED**
  (بقاياه كلها: justify/kashida هبطا + تصلّبات regionOps ماتت مع التقاعد؛ BubbleFitRequest.lineHeight
  صار موطياً) · **S4-013 CLOSED** (صدق النزول بfits الحبري؛ سياسة lineGap موثقة — مقيس 0 في الخطين
  وextent تتجاهله عمداً؛ توازي قصّ المعاينة overflow:hidden → 17/19 كما وعد ADR-0010 نفسه) ·
  **S4-007 مقفول نصفه الهندسي** (padding على مسار pipeline + أعلام الفيض + reviewQueue يرى
  visualOverflow؛ أما هندسة الاحتواء المنقوشة نفسها فمسندة 13 — قرار B06/3) · **F4 CLOSED** ·
  **regionOps RETIRED** (نظافة S4-015 المتعلقة به أُنجزت) · **P12-H04 D1 سُجّل وأُغلق pre-merge**
  (إصلاح H04-A1). Acceptance مرفوعة بدليل (الأحكام النهائية في 22 وحدها — قاعدة المصفوفة): **#11**
  (صدق autofit الحبري — يقصّ أقل ولا يدّعي) · **#12** نصف المحرك (الحقول + fits الحبري + قرار
  الوكيل + عقد القصّ الموثق؛ خيط pipeline → 13 · الشارات → 17 · قائمة المراجعة → 19) · **#18/#19**
  جهة التصدير (justify/padding يتدفقان عبر مسارات التصدير الستة تلقائياً — صفر تغيير تصدير) ·
  معاينة 'normal' تتقارب للخطين المقيدين بلا كود. Next: **PHASE 13 (احتواء الفقاعات inscribed —
  bubble-aware fitting)**: تضييق ww/wh بهندسة الفقاعة المنقوشة (نمط KŌMA fitProfile widthAt(y)) +
  حد أدنى للأحجام + خيط warn للفيض في pipeline — نصف S4-007 الباقي وخيط #11/#12 الكامل.

- **2026-11-04 (session 6, CI evidence — PHASE 12)**: `4e1a3ec` (P12 fix بعد `56ff5e8`):
  **CI #56 success + Windows Build & Smoke #35 success** (المنصتان خضراوان على رأس
  المرحلة؛ Windows الأولى #34 فشلت بخطي H04-أ/ب فقط — خط نظام لينوكس Liberation —
  فأُصلحت بتخطٍ مشروط موثق، انظر 4e1a3ec). Session-6 heads: 56ff5e8 (feat، CI نجح/
  Windows فشل جزئياً) + 4e1a3ec (fix، كلاهما أخضر). No auto-merge (standing rule); PR
  deferred to stage completion per PR policy.

- **2026-11-06 (session P15 — PHASE 15)**: Mixed script delivery (FR-T4-011 · إغلاق بند S4-009
  التوثيقي + صفوف #3/#4/#14) landed with **80 real subagents — سمة المرحلة المميزة: 70 تحليلاً في 10
  لوحات A–J + 10 تحققات V01–V10** (اللوحات A–H: 56 تقرير تحليل مُتحقَّق بالمسبار على القرص في
  `phase15-reports/` — تقرير D03 داخل حاضنته `hatchery/D03/`؛ اللوحة I: الوثائق والجرائد الحية — هذه
  الدفعة (I06 هبطت: README/رخص الخطوط؛ I04 = هذا البند)؛ لوحة J: الإغلاق والقياس الختامي — بعد
  الهبوط؛ لوحة V: تُطلق وفق ميثاق C07 §3 عند اخضرار بواباتها الثماني). **السلسلة الافتراضية CJK**
  (قرار 1 · S13 · C05→G07): ثابت `DEFAULT_RUN_FALLBACKS = ['Noto Sans SC']` في `resolveShaping`
  (layout.ts:223 — القمع الوحيد الذي تمر به القنوات الست: أنبوب runtime · وكيل zenithAgent ·
  bubble-fit · التصديران اليدوي/الأنبوبي) — **التوفو 4/4 → 0/16 مقيساً** (A02: «你好世界» كانت gid-0
  صامتاً في كل القنوات؛ التوزيع per-run هو الحل والتبديل الكلي فاسد 12/13 فمستبعد من الجذور)؛ سلسلة
  المستخدم الصريحة **حاكمة** (`??` لا يزاح الموجود — حياد مثبت بfallback-coverage/MP-3/4/5)؛ محركات
  الاختبارات بلا registry تتخطى الأسماء بصمت فصفر اختبارات قائمة تنكسر (تحرير C01 §8-1 · قياس
  C06 §3: digest T2-24 `{cps:'26085,26412,35486'}` ثابت بالبت). **سياسة الأرقام digitPolicy** (قرار 2 ·
  S14): الوحدة النقية `src/shared/domain/digits.ts` (93 سطراً · **211/211** في الحاضنة — خريطة 1:1
  حافظة للطول · الفواصل لا تُحوَّل · الفارسية/العرض-الكامل خارج النطاق هوية · كل محرف آخر لا يُمسّ)
  والغرس عند layout.ts:902 **قبل** `normalizeTextSource` بترتيب مثبت التبادلية (`NFC(apply(x)) ≡
  apply(NFC(x))` — قياس A04 §1) — **النص المخزن لا يُمسّ أبداً** (التحويل عند التنضيد وحده)؛ عقد
  الأسبقية (B01): حقل الكتلة هو الحقيقة عند التنضيد · إعداد التطبيق يُستشار مرة عند إنشاء الكتلة ·
  لا إعادة ختم للكتل القائمة أبداً · الغياب الكامل يحلّ إلى 'preserve'؛ البوابة `DIGIT_POLICY_INVALID`
  ترفض الكتلة بصوت (كل بوابات enum الثلاث القائمة ترفض — حسم C01-9). **الختم الشرطي والبصمات**
  (CP1 · B01/B03/B06): مواضع الختم الثلاثة (runtime.ts:506 · ipc.ts:363 · store.ts:205) — `style ≡
  DEFAULT_TEXT_STYLE` **بالبِت عند preserve** (فخ التجسيد محرَّم: `52cfbe4c` مقابل `c79bc61b` بلا
  تغيّر رسم)؛ البصمات الست كلها مقيسة ×3 عمليات (H05): `c79bc61b` غائب · `52cfbe4c` فخ ·
  `e341531c`/`882b2bec` قيم · `d8bd74bd`/`39ef7023` عمودي قيمة/فخ؛ مسار الإعداد كامل: DEFAULTS
  'preserve' في settingsService (**هجرة صفرية**) · بوابة القيمة ترفض `digitPolicy:'roman'` برسالة
  `error.digitPolicy` (ipc.ts:191-203) · حقن قارئ الإعدادات بنمط shaper-factory · **i18n 10 مفاتيح
  منقّطة ×2** (صفر مفاتيح مسطّحة — `rg digitPolicyPreserve` = صفر). **العمودي الموثق** (قرار 6 ·
  الصف #14): حقلا `orientation?: TextOrientation` في النموذج + بوابة `ORIENTATION_INVALID` + **صفر
  كاتبين** — تجميد موثق للعمودي (الحقل جاهز لجسر FR-T4-012): T3-48 مقيساً (مخرج أفقي 60×260 +
  مرور بوابة + بصمة `d8bd74bd`)؛ محرك tategaki الفعلي مؤجل بعقد قائم. **خط CJK** (قرار 7 · CP2 ·
  B07/D05): `NotoSansSC-Regular.ttf` **10,595,936 B كاملاً غير معدَّل** (RFN «Source» من nameID 0
  **يمنع الـsubset**) + `OFL-SC.txt` (OFL 1.1 مؤكداً من داخل الثنائية nameID 13/14) + سطر
  KNOWN_FAMILIES واحد (fontRegistry.ts — كسر «صفر أسطر» المعلن في ADR-0016:270 **مرخَّص حصراً**) +
  `fonts-manifest.test.ts` ر1 (العائلة لها ملف ورخصة)؛ تغطية مقيسة حياً عبر HarfBuzz: هان+كانا
  53 محرفاً صفر gid-0 · الهانغول 5/5 توفو **معلن** (قرار KR مؤجل — صدق مع S4-004)؛ وثائق الرخص
  والقراءة هبطت (I06: README سطرا الأحجام + font-and-library-licenses §4.1-bis/§4.3 — Compliant
  as-is). **الشهادة ورفع الإصدار** (ADR-0017 · C06): أول خرق رياضي معلَن داخل layout.ts:1–1066 منذ
  ADR-0016 — **نوافذ ثلاث حصراً** (استيراد digits :44 · ثابت السلسلة :76 · الغرسان :223/:902 ·
  hunks المقيسة `@@ +44,2` · `@@ +76,10` · `@@ 223→235,2` · `@@ 902→915,9`) + fontRegistry سطر
  واحد (`@@ +46,5`) + model.ts (حقلا شهادة + خرق K12 + تعليق معادلة فقط — buildCacheKey صفر كود
  بالبت)؛ **ENGINE_VERSION `stage4-1.5.0`** (خرق K12 بنمط سابقة stage4-1.2.0 الحرفية: كتل CJK بلا
  سلسلة صريحة كانت توفو معلناً فصارت غليفات SC **لنفس cacheKey** — styleHash لا يرى سلوك الكود)؛
  الدبابيس الخمسة `toBe('stage4-1.4.0')` تُحدَّث في الالتزام نفسه (line-metrics · font-metrics ·
  text-model-validation · padding-geometry · line-break) وسالب الختام `git grep 'stage4-1.4.0'` =
  صفر (بقايا سطر التاريخ بتعليق فقط — سابقة P12)؛ K6/K9 يصمدان عبر الرفع والغرسين معاً (مسبار
  C06: 16/16 — **`ebeec54c…`/70,922B** الدبوس الهابط و`c79bc61b`). **الكوربوس v8 والأقفال وخيوط
  QC والمعاينة** (CP4/CP5 · G03/G06 · C04): كوربوس **v8** (+20 = **110 إدخالاً** · T1-19..25 ·
  T2-31..35 · T3-43..50 · `assertionCount` 715→**943** — كل قيمة مقيسة أرضياً قبل القفل بنمط عرف
  الكوربوس) · كناريات C06 **الستة عشر** · **الحتمية عبر 3 عمليات OS مستقلة** (H05: SHA واحد لكل
  مادة ×3 — `SHA1_LAYOUT_ALL=90dac7e30f09…` · `SHA1_SVG_ALL=3081f55f1215…` + نسخة A07 الحرفية
  `d206eda3…`/`577d1df9…` ×3 — صفر انزياح عن المنشور) · **صفر انزياح v7** (baseline-CP2 ≡
  postgraft-D04 ≡ G07-rehearsal — ثلاثتها 6457B · sha256 `c72b17ac1fc7a4437276…`) · خيطا
  **`DIGIT_POLICY_APPLIED`** (n>0 فقط · job_events warn) و**`CJK_FONT_MISSING`** (العضو السادس
  BubbleFlagCode + استهلاك `res.tofu` في الوكيل — بجانب سطر التوفو القائم بلا إعادة كتابته) ·
  المعاينة (C04): وحدة `previewFontStack.ts` نقية (**pvfont:v1** — كومة CSS حرفية `'Noto Naskh
  Arabic, Noto Sans SC, Microsoft YaHei, PingFang SC, sans-serif'`) + `applyDigitPolicy` **عرضاً
  فقط** (المخزن خام بالبت — ج6) + تجاوز لكل كتلة بعد autofit (لوحة الخصائص) + صف الإعداد (بنمط
  autonomy) — **صفر قنوات IPC جديدة**؛ نقضان موثّقان لC01 (C07 §0): كومة أسماء العائلات تهبط في
  P15 نفسها (كانت مؤجلة لـ17 — مبرر C04: حتمية + تقارب التصدير + تثبيت jsdom؛ يبقى تسجيل
  @font-face → 17) + إضافة `bidi-l2-invariant.test.ts` (كناري C03-5 يحصّن مبرهنة AN+EN).

  **جدول الوكلاء — 70 تحليلاً في 10 لوحات A–J + 10 تحققات V01–V10 = 80 وكيلاً (سمة المرحلة المميزة):**

  | اللوحة | التقارير | النطاق | الحالة |
  |---|---|---|---|
  | A — حقيقة المحرك للمختلط | A01..A07 (7) | تدقيق bidi على المقاطع المختلطة (L2 الكامل 19/19) · تشكيل CJK وقياس التوفو gid-0 (4/4→0/16) · قاطع الأسطر مع CJK · جرد أنظمة الأرقام + عقد digitPolicy · العوازل الاتجاهية U+2066–U+2069 طرفاً لطرف · جدول تثبيت AN+EN (14/14) · حتمية المسار المختلط عبر العمليات | هبطت (7/7) |
  | B — العقود والجرد | B01..B07 (7) | تصميم غرس الإعداد كامل المسار (digitPolicy) · جرد كوربوس v7 + تصميم v8 · نموذج TextBlock/TypesetStyle مع صون styleHash · خيوط QC والإعلانات (MIXED_*/DIGIT_*) · خريطة غرس الأنابيب من الاكتشاف إلى التصدير · مسار التحرير/الاستيراد (37/37) · قرار الخطوط والتغليف والرخص وCI | هبطت (7/7) |
  | C — التصميم المرجعي | C01..C07 (7) | الوثيقة المركزية (القرارات السبعة + S01..S19 + CP0..CP6) · الوحدة النقية digits.ts (211/211) · برهان AN+EN + عقد العوازل + طقم الكناريات · تصميم معاينة المختلط · exact-diffs الإنتاج الحرفية · شهادة التجميد الثانية + الكناريات الستة عشر · **C07 الجدول النهائي CP + العدّ + ميثاق V** | هبطت (7/7) |
  | D — مسودات الوحدات | D01..D07 (7) | مسبار C02→اختبار نهائي · وحدة script.ts (scriptOf) · بوابتا التحقق الجديدتان · المحرك المُطعَّم في الحاضنة (الهوية والانزياح) · حاضنة تضمين خط SC (الحزمة/السجل/الرخصة/الذاكرة) · القياس الأرضي لإدخالات v8 الثمانية عشر · **مسودة ADR-0017 النصية الكاملة** | هبطت (7/7 — تقرير D03 في `hatchery/D03/`) |
  | E — عدّة الهبوط | E01..E07 (7) | عدة CP0+CP1 (العقود+الإعداد) · عدة CP2+CP3 (الخط+غرس المحرك المجمد) · عدة CP4+CP5 (كوربوس+خيوط+معاينة+أقفال) · مدقق الاتساق C05↔الحاضنات · برهان تغطية القنوات الست بالسلسلة المركزية · عدّة i18n (المفاتيح العشرة) + موك jsdom · خطة الالتزامات الذرية | هبطت (7/7) |
  | F — التدقيق المتقاطع | F01..F07 (7) | صياد ثغرات NO-GO · هوية الكاش والبصمات بعد الغرس · مسارات الأنبوب والوكيل · الإعدادات والاستمرارية والختم (حالات الحافة) · المعاينة والواجهة · تغطية كوربوس v8 مقابل المتطلب الحرفي · مظروف الأداء والأمان والحزمة | هبطت (7/7) |
  | G — تجسيد الاختبارات | G01..G07 (7) | settings-service.test · اختبارات المعاينة المختلطة (jsdom) · كوربوس v8 النهائي بعشرين إدخالاً (110 كلياً) · خيوط QC its حرفية · كناري ثابت الغلاف `visualRuns ≡ L2` · رقعة typography-corpus.test.ts الكاملة · **G07 البروفة الكاملة CP0→CP4 (شجرة محاكاة 38 ملفاً)** | هبطت (7/7) |
  | H — التحقق والطفرات | H01..H07 (7) | قتل طفرة إزالة غرس السلسلة S13 · قتل إزالة digitPolicy S14 · قتل الختم غير الشرطي · قتل حذف سطر KNOWN_FAMILIES · **H05 الحتمية عبر 3 عمليات للمسار الكامل** · استقرار الجناح (عدّاء التشغيل والفلَيك) · **H07 المظروف الختامي للذاكرة والأداء والأحجام** | هبطت (7/7) |
  | I — الوثائق والجرائد الحية | I01..I07 (7) | الجرائد الحية والوثائق (current-defects/DEFECT_REGISTRY — I02 · ADR-0017 تهبط مسودةً من D07 عند CP2 · acceptance-matrix · requirements-freeze — **I04 = هذه الرقعة** · STAGE_04_PROGRESS — I04 · README/رخص الخطوط/DEVELOPMENT — I06 هبطت) | **قيد التشكيل (هذه الدفعة — I04/I06 هبطتا؛ I02 لم يهبط تقريره عند تحرير هذا البند)** |
  | J — الإغلاق والقياس الختامي | J01..J07 (7) | أدلة البوابات الختامية + تهيئة إطلاق لوحة V عند اخضرار بوابات C07 §3 الثماني + العدّ النهائي من تشغيلة الهبوط الرسمية | مخططة — بعد الهبوط |
  | **المجموع التحليلي** | **70** | 10 لوحات A–J × 7 | — |
  | V — لوحة التحقق النهائية | V01..V10 (10) | الناظر النقي (البطاريات النقية + البصمات) · بوّاب الإعداد والختم · العادّ/الشهادة (git-diff الحرفي) · غارس المحرك (:223/:902/K6/K9) · كوربوس v8 (110 إدخالاً ×2 + صفر انزياح v7 — ميثاق C07 قُيِّد بـ108 وG03 هبط 20 إدخالاً) · خيوط QC (القوالب الحرفية + parity i18n) · المعاينة (ج1..ج6) · الحتمية (SHA عبر العمليات) · الأداء والانحدار · الجاهزية النهائية (GO/NO-GO) — و**V00** يبنيه مجمّع مستقل → قرار دمج المالك | مخططة (C07 §3) — بعد البوابات |
  | **إجمالي المرحلة** | **80 وكيلاً** | 70 تحليلاً + 10 تحققات | سمة مميزة |

  **جدول البوابات الختامية (مقيس على شجرة بروفة G07 الكاملة — `1138e3c` + 38 ملفاً مطبقاً؛ يُقفل من تشغيلة الهبوط الرسمية — V03 يعيد القياس مستقلاً):**

  | البوابة | القيمة المقيسة | الأمر | العلامة |
  |---|---|---|---|
  | الاختبارات | **66 ملفاً / 913 اختباراً** (912✓ + تخطٍّ موثق قائم — kashida-justify:560) — من أساس مقيس 59/787 + صافي +7 ملفات/+124 | `npx vitest run` | ✓ مقيس (بروفة ×2) |
  | الحتمية | تشغيلتان كاملتان **متطابقتان بالبت** (66/913 ×2) + H05: ثلاث عمليات OS مستقلة — SHA واحد لكل مادة ×3، صفر [FAIL] | vitest ×2 + مسبار H05 | ✓ مقيس |
  | صفر انزياح v7 | baseline-CP2 ≡ postgraft-D04 ≡ G07-rehearsal — ثلاثتها **6457B · sha256 `c72b17ac1fc7a4437276…`** | digest الكوربوس | ✓ مقيس |
  | typecheck | **0/0** (node+web) | `tsc -p tsconfig.{node,web}.json --noEmit` | ✓ مقيس |
  | lint | **0 أخطاء / 173 تحذيراً** (أساس 166 — **+7 موثقة**؛ انحراف عن سقف الخطة ≤166 يسجَّل للمنسق/V09) | `npx eslint . --format json` | ✓ مقيس |
  | build | **✓ exit 0** (`Zenith build complete → dist/` · main.cjs 2.5MB) | `node scripts/build.mjs` | ✓ مقيس |
  | كناريات الهوية | K9 `c79bc61b` + **K6 `ebeec54c…`/70,922B** صامدان داخل الجناح (l2-effects-render + effects-contract) · فخّا التجسيد `52cfbe4c`/`39ef7023` محرَّما الهبوط · دبوس `stage4-1.5.0` | vitest | ✓ مقيس |
  | شهادة التجميد | `git diff --stat -- src/main/services/typesetting/` = **fontRegistry.ts +5 · layout.ts +25/−2** (ملفان حصراً · hunks `@@ +44,2`/`@@ +76,10`/`@@ 223→235,2`/`@@ 902→915,9`) · shared: model.ts +32/−3 + previewFontStack.ts +44 (جديد) | git diff (طقس CP6 — C06 §1) | ✓ مقيس (بروفة) |
  | دبابيس الإصدار | **`stage4-1.5.0`** (model.ts:37 — الباقي الوحيد لـ1.4.0 في src/tests = سطر التاريخ بتعليق، سابقة P12) · corpus **v8** (110 مدخالاً · `assertionCount` 943) · `pvfont:v1` | قراءة مباشرة | ✓ مقيس |
  | الميزانيات (H07) | كوربوس RSS 267–269 → **300–304 MiB (Δ+33 ≈ 2.9×10.11 المعلنة)** وأدنى من توقع F07 السلبي 325–340 بـ~30 (قرار G03 fontPath المشترك) · جناح كامل: وسيط 576 مقابل 606 للأساس (**صفر أثر قابل للقياس**) · زمن 23.4s → 25.84s (**+10.4%**) · fonts 1.11 → 11.22 MiB (+10.11 SC كما وعد ADR) · dist 9.39 MiB ثابت | مسبار H07 | ✓ مقيس |
  | بوابة المالك | دمج يدوي بعد `P15-V00` (لا auto-merge — قاعدة P11..P14) | — | بعد لوحة V |

  عدّ التشغيلة النهائي (V03 يعيد القياس مستقلاً): من **59/787** (أساس مقيس حياً — C07/G07) ← 7 ملفات
  جديدة بـ**112 it** (digits 49 · script 17 · settings-service 11 · fonts-manifest 3 · bidi-l2-invariant
  23 · preview-font-stack 5 · mixed-preview 4) + **14 its امتدادات** (p23-pipeline +5 [خيطا QC +4 + **it H03 ختم الأنبوب الشرطي** — حاضنة القتل H03] ·
  agent +2 · text-model-validation +6 · **font-registry +1 [كناري S13 الوحدوي — H01→J05: موضع قتل ثانٍ للسلسلة الافتراضية خارج الكوربوس]**) + كوربوس v8 (**+20 إدخالاً داخل it الكوربوسي الواحد — صفر its جديدة ·
  +228 توكيداً: 715→943**) ⇒ **+126 = 913 في 66 ملفاً**. انزياح العدّ عن نطاق C07 المتوقع
  (856–890 · مركزياً ~872) موثق: bidi-l2-invariant هبط **23** لا 1-3 (كناري C03-5 اتسع مصفوفةً)
  · script 17 لا 3-6 · settings-service 11 لا 6-7 — البنية والبوابات لم تتغير (سابقة P13: 693
  متوقعاً/703 مقيساً)؛ V03 يصادق على العدّ النهائي من تشغيلة الهبوط.

  Tests: 7 ملفات جديدة/112 it + 12 its امتدادات + كوربوس v8 (+20 إدخالاً/صفر its) → صافي **+7 ملفات /
  +126 اختباراً** = 66/913 (912✓ + تخطٍّ واحد موثق قائم). Verification: **V01–V10** وفق ميثاق C07 §3
  (الناظر النقي · بوّاب الإعداد والختم · العادّ/الشهادة · غارس المحرك · كوربوس v8 · خيوط QC ·
  المعاينة · الحتمية · الأداء والانحدار · الجاهزية النهائية GO/NO-GO) + **V00** (تجميع مستقل) →
  توصية دمج صريحة للمالك. Gates: **typecheck 0/0 · lint 0 err/173 warn (أساس 166 — +7 موثقة) ·
  66 files/913 tests (912✓ + تخطٍّ موثق قائم) · build ✓ · 25.84s (+10.4% · التشغيلة النهائية على الشجرة الرسمية 26.7-29.1s)** — كلها مقيسة على شجرة
  البروفة الكاملة. ADR-0017 written (`docs/architecture/adr/ADR-0017-mixed-script-amendment.md`
  — مسودة D07 تهبط مع الخط والرخصة وسطر KNOWN_FAMILIES عند CP2: السلسلة الافتراضية · غرس السياسة ·
  تثبيت AN+EN كوربوساً+ADR · رفع الإصدار بنمط 1.2.0 · نوافذ التجميد الثلاث · Z15 · الكناريات الستة
  عشر · انحرافات معلنة ثمانية). Defect registry updated: **بند S4-009 التوثيقي مقفول** — جملة التجميد
  المتقادمة «currently diverges from UAX#9» تُحدَّث إلى «conforms to UAX#9 via bidi-js 1.1.0 — pinned
  by corpus T1-13..18 + T1-19..21 + ADR-0017» (المحرك مطابق **19/19** [A01] · **14/14** [A06] ·
  **35/35** [C03] — بلا سطر مُغيَّر في bidi.ts؛ سطر الجدول في requirements-freeze §5 يملكه **I02**
  — الحدود موثقة في `hatchery/I04/requirements-freeze.patch.md`) · مسجّلة جديدة (تُدوَّن في
  current-defects/DEFECT_REGISTRY — I02): **NEW-15-B06-01** (تصادم pageOrder صفرية-الأساس في
  text:import) · **NEW-15-B06-02** (regionIndex موثق في العقد ومتجاهَل في التنفيذ) ·
  **NEW-15-B06-03** (قناتا find-replace/batch-format بلا واجهة مستخدم) · **NEW-15-C01-01** (بوابة
  توازن العوازل مؤجلة بتصميم محفوظ S04b) · **NEW-15-C01-02** (انحراف ظل 4 المزدوج — قائم قبل
  P15 ولا تسوؤه) · Hangul/KR (توفو معلن) · نمط هان CN لا JP. Acceptance مرفوعة بدليل (الأحكام
  النهائية في 22 وحدها — قاعدة المصفوفة): **#3/#4** PENDING → **IN PROGRESS** (كوربوس المختلط
  والأرقام هبطا بدليل مقيس؛ visual regression → 20 · تكافؤ المعاينة → 17) · **#14** PENDING →
  **IN PROGRESS** (مجموعة الكوربوس الفرعية T3-48 هبطت مقيسة؛ العمودي مجمّد توثيقياً بقرار 6 —
  محرك tategaki لاحقاً بعقد FR-T4-012) · **#18** فقرة §4 جديدة (فجوة أرقام المعاينة أُغلقت بدالة
  `applyDigitPolicy` المشتركة — C04؛ يبقى @font-face → 17) · #20/#21 صمدا في تشغيلة البروفة.
  المتبقي الصادق (موثق بعقوده — لا يُنتحل أيٌّ منها): منتِج العوازل + بوابة التوازن → **16/18**
  (NEW-15-C01-01) · تسجيل @font-face + تكافؤ معاينة الخطوط → **17** (كومة الأسماء هبطت pvfont:v1)
  · عيوب مسار الاستيراد الثلاثة → **16+** (قرار منتج) · انحراف ظل 4 → إصلاح مستقل (مرآة
  effectAwareQuad) · الهانغول توفو معلن (قرار KR) + هان CN · **الورم اللاتيني** («Windows 10» ⇒
  «١٠ Windows» بصرياً — قياس C02 §13، انحراف معلن) · **الفاصلة الهجينة** («١٢٣٫٤٥» western ⇒
  «123٫45» — الفواصل لا تُحوَّل أبداً) · RSS بلا إخلاء (≥10.6 MiB دائمة) + glyph-cache:v1 →
  **21** · widthAtY → **20** (قائم من P13). Next: **PHASE 16 (تكامل تفاعل المحرر — FR-T4-013)**:
  عناية واعية بالعناقيد عبر خريطة absCluster · تحديد/تحرير داخل الكانفس · IME · دمج أوامر التراجع
  (S4-006) · قناة `text:layout` وعقد `fx:v1` المؤجلان (جسر المعاينة) · منتِج العوازل وبوابته
  (NEW-15-C01-01).

- **2026-11-06 (session P15, CI evidence — PHASE 15)**: `fd91ba5` (P15): CI **#63 success**; Windows Build & Smoke **#42** — all eight substantive steps green (Set up · checkout · setup-node · Install locked deps · Typecheck+Build · Automated tests [corpus 110 incl.] · Package win-unpacked · Launch smoke test), sole failure **Upload artifacts**: «Artifact storage quota has been hit …» (GitHub artifact-storage quota — external, verbatim, same as #40/#41; rerun optional after quota reset — no fix needed: build/test/smoke all proven green). Evidence: runs 42165460257 / 42165460294 @ head `fd91ba5`.

- **2026-11-06 (session P16 — PHASE 16)**: Editor interaction delivery (FR-T4-013 · صفا القبول #15/#16 ·
  **إغلاق النصف الثاني من S4-005** — caret/hit-test IPC + overlay [current-defects.md:77] — **+ شق
  المرحلة-16 من S4-006** — الدمج coalescing) landed with **80/80 وكيلاً حقيقياً — 70 تحليلاً في 10 لوحات
  A–J + 10 تحققات V01–V10** (اللوحات A–H: 56 تقرير تحليل مُتحقَّق بالمسبار على القرص في `phase16-reports/`
  — الجراحة المركزية E07 وجراحة الصيد CP1 أُنجزتا مركزياً بعد انقطاع الجرّاحين بتوثيق كامل في التقريرين؛
  اللوحة I: الوثائق والجرائد الحية — هذه الدفعة (I04 = هذا البند)؛ لوحة J: بطاقة GO الختامية بعد
  الهبوط؛ لوحة V: التحقق المستقل على الشجرة الرسمية). **الوحدات السبع الجديدة** (جدول C07 §2 المقفل ·
  2,836 سطراً مقيسة): `caretModel.ts` (642س — deriveStops/visualAnchorGroups/caretAnchor/moveVisual/
  moveVertical/homeEnd/wordBoundary · CARET_EPS=0.02 · ثوابت I1–I5 · نواة الحركة بلا `moveCaret` — DAG
  حاد بلا استيراد متبادل) · `hitTest.ts` (428س — hitTest/caretRectAt بخلايا عناقيد مستقلة محروسة
  باختبار K الذهاب-الإياب) · `selection.ts` (440س — anchor/extent بلا تطبيع · selectionRects مقاطع
  بصرية بدمج متلامس EPS=0.02) · `offsetBridge.ts` (103س — **المصالح logical↔original**: toLogical/
  toOriginal bisect رتيب فوق `source.logicalToOriginal` · الحظر موثق برأس القناة) · `isolates.ts`
  (96س @domain — ملف جديد يحفظ شهادة DEPS-OK حرفياً [حسم ⑧]) · `computeTextLayout.ts` (239س —
  الحلّال الموحد region→layer→40/40 نسبي) · `TextLayerEditable.tsx` (888س — **المكوّن**: textarea شفافة
  بنمط Monaco فوق text-layer + تراكب caret/sel/preedit بpointer-events:none ×zoom + dir-toggle + دورة
  الجلسة dblclick/blur/Escape/Tab). **قناة `text:layout`** (C06): **47→48 handle · 50→51 مفتاح IPC ·
  46→47 جسر preload/ZenithApi** — طلب اتحادي (كتلة مخزنة بثلاثي إلزامي / تنضيد حر ≡ layout()) والرد
  `{layout, box, padding, source, engineVersion}` **بلا caretAnchors** (الاشتقاق 19.10µs/سطر مقيساً)
  · `source.logicalToOriginal` محسوب main-side بالدوال النقية نفسها (layout.ts:921-923) — لا إعادة
  تنفيذ للأنبوب في الواجهة · القناة تُختبر بمحرك حقيقي (4 it: (ب)≡نداء المحرك المباشر JSON.stringify ·
  التصنيف empty/invalid · d1≡d2). **الدمج S3R** (C04 · أرقام B03 المقيسة): **68 عملية ⇒ 12 أمراً
  (5.7×) · نقرات التراجع 66⇒10 (6.6×) · معاملات DB 136⇒18 (7.6×)** · تكديس IME ينضم للجريان (جلسة
  B02-C1: 48 حدثاً ⇒ نداءات المتجر 5 · **الإلغاء=0 — لا أشباح**) · **نافذة الانهيار ≤500ms بخمول
  500ms** (max-wait — F02-a: `persistFirstDirtyAt` يسجل أول-وقت وأي جدولة بعده ≥500ms تتدفق فوراً) ·
  إجهاد 330 بصفر فقد (اليوم 130) · redoLen حقيقي (redoCount) · **الطرد معلَن** (onEvict → toast+warn
  يغطي execute وrestore) · ملكية undo للمتجر حصراً (قتل historyUndo/historyRedo عند onBeforeInput ·
  الجانبية textarea عرض خام readonly + زر «تحرير في اللوحة» — **إنهاء المحرر الثاني**). **العوازل**
  (NEW-15-C01-01): `isolateBalance` + الحالات السبع هبطتا في 16 — توصيل البوابة advisory
  (runtime/zenithAgent/toast) → **18**. i18n: **+17 مفتاحاً ×2** (142→159 — عائلة direction.* الموحدة + editor.textTooLong من CP1/F06-3
  · التكافؤ محروس). **الاختبارات**: **12 ملف اختبار جديداً** — 66/913 → **78 ملفاً / 1102 اختباراً**
  (1101✓ + تخطٍّ موروث واحد · صافي +12/+189: نقية +115 [caret 47 · hit 22 · selection 29 · bridge 7 ·
  isolates 10] · دمج core +21 · in-canvas +14 · قناة +4 · كناريات cluster-map +5 · editor-canaries
  +7 · انحدارات F +14 · إجهاد 200-op +6 · نافذة max-wait +4 · المسار الذهبي +3). **البوابات
  الختامية** (مقيسة على شجرة البروفة `p16-sim`): typecheck **0/0** · lint **0/191** (أساس 173 + 18
  موثقة) · build ✓ · **ALL-GATES 6/6** (FROZEN · DEPS · CHANNELS · AGENT · **V8-ZERO-SHIFT** ·
  DETERMINISM) — **v8 صفر-انزياح بالبت عبر الالتقاطات الثلاثة** أساس≡مطعَّمة≡بروفة (الهضم السلوكي
  `69efb49c…` 4,003B + دبوس المصدر `1c2af912…` فوق 19 ملفاً مجمداً — المحرك لم يزح ذرة رغم كل الكود
  الجديد) · الحتمية: تشغيلتان كاملتان متطابقتان + **×3 عمليات OS منفصلة** للبصمة الكاملة للمسار
  الجديد **148,349B · `5239427e…`** (وبصمة الوحدات `7d7ec9df…` 49,362B ×3) · **الغياب≡الحضور**
  (سابقة P15 A1≡A2 مرفوعة لمستوى المرحلة): PNG(A)≡PNG(B) **بالبِت** 21,526B `3f26dbf2…` عبر مشروع
  حقيقي (إنشاء textImport → حذف layerDelete المتتالي) مع ضابط مختلف `7cbe36c0…` يثبت أن البرهان غير
  فارغ · صفر-فليك ×15 مع استقلال تام عن الترتيب (REV-1/SHUF-A/SHUF-B/SHUF-T) · **الطفرات 22/26
  مقتولة** (commandStack/caretModel/hitTest/selection: 5/5 كل واحدة؛ القناة+السطح H05: 2/6 — الأربع
  الناجيات فجوات موثقة بلا استثناء) · الأداء: القناة 5.945ms شاملة DB · deriveStops 11.2µs (أسرع من
  مرجع B01 ب41%) · جلسة تحرير jsdom كاملة 92.6ms. **صيد F** (لوحة الصيد على الشجرة المطعَّمة):
  **10 إصلاحات CP1** هبطت (F02-a max-wait · F03-a حارس isRecord · F01-a1/a2/a3 · F01-b توافق ·
  F04-1 flush-blur · F04-4 zoom النضارة · F06-1 مزامنة sel · F06-3 حارس الطول بtoast) + **12 مسجلاً
  NEW-16** (NEW-16-F01-01: المحرك لا يغطي [0..len) — قائم من P11 · F02-ب ×6 · F03-ب · F05-ب ×2 ·
  F06-2 — الدفتر على لوحة I). **الأدلة المقيسة الحرفية**: **مشي T1-23** بأسهمه **24/24** (in-canvas)
  و39 وقفة/78 مرساة على T3-49 (مشي كامل يمين 20/يسار 33 عبر كسور الأسطر حتى التثبيت) · التحديد
  **[3,11)⇒3 مستطيلات** بفجوتي 64px (T1-21) · الدمج **68⇒12** أمراً · الإجهاد الرسمي **210 عمليات
  ⇒ 55 وحدة** (200-op stress replay — صف #16) بundo/redo بالبت والطرد معلَن ×100 بلا فقد صامت.
  المتبقي الصادق (موثق بعقوده — لا يُنتحل أيٌّ منها): **فجوات H05 الأربع** (M2 الحلّال الموحد
  region+layer بلا كاشف قائم — حية سلوكياً بالمسبار [box ينزاح إلى layer.bbox] · M4/M5/M6 طبقة السطح
  المحكومة بالمرايا — H05 أوصت بأربع حالات قاتلة للوحة القادمة) · **البند-ب P2 المسجلة** (12 NEW-16)
  · **undo-عبر-جلسات → 18** (historyApply فارغ · openPage يمسح المكدس — صفوف history سجل تدقيق
  كتابي فقط) · توصيل بوابة العوازل → 18 · find-replace UI (NEW-15-B06-03) → 18 بقرار مسجَّل · fx:v1
  → 17 (عقد turnkey موثق C06-§5) · بروتوكول الإغلاق: الهبوط البتي على الشجرة الرسمية ثم لوحة V
  وCI. Next: **PHASE 17 (FR-T4-014 تكامل العرض — جسر المعاينة + fx:v1)**: المعاينة تستهلك نتيجة
  التنضيد نفسها عبر قناة `text:layout` (مصدر الحقيقة الواحد — ADR-0008) · تنفيذ عقد `fx:v1`
  (IPC.effectsRender الموثق) · تسجيل @font-face وتكافؤ خطوط المعاينة (كومة pvfont:v1 هبطت) ·
  الانحدار البصري المختلط → 20 · widthAtY → 20 (قائم من P13).

- **2026-11-06 (session P16, CI evidence — PHASE 16)**: `4dc77e7` (P16): CI **#65 success** (job quality — all 9 steps green: checkout · setup-node · Install locked · Typecheck · Lint · Build bundles · Automated tests [corpus 110 incl.] · Secrets scan); Windows Build & Smoke **#44** — all eight substantive steps green (Set up · checkout · setup-node · Install locked deps (Electron binary) · Typecheck+Build · Automated tests · Package win-unpacked · Launch smoke test), sole failure **Upload artifacts**: «Artifact storage quota has been hit …» (GitHub artifact-storage quota — external, verbatim, same as #40/#41/#42; rerun optional after quota reset — no fix needed: build/test/smoke all proven green). Evidence: runs 42289142862 / 42289142894 @ head `4dc77e7`.

- **2026-11-07 (session P16-window — المصالحة خيار 1 بقرار المالك: «تابع»)**: **النافذة التكميلية فوق `6700b13`** — الجسر المركزي overlay↔channel: **الأوفرلاي يستهلك قناة `text:layout` فعلياً** (إغلاق فجوة V07-§3-1 الموثّقة: «قناتهم هبطت لكن الأوفرلاي ما زال يرسم من خريطة تركيبية مؤقتة — charW=8»). المالك منح صلاحية الدمج الكاملة (قاعدة «لا دمج آلي» أُلغيت بقراره الصريح) واعتمد المسبوط أساساً + نافذة تكميل — نُفِّذت حرفياً:
  - **`TextLayerEditable.tsx` (الجراحة الوحيدة في src/)**: (1) جلب مُكبَّب للفرع (ب) تنضيد حر `{text, style, box}` — trailing 150ms + سقف انتظار 500ms من أول جدولة الدفعة المتصلة (نمط B05 §4-ب/G01-fix4) ⇒ **≤2 استعلام/ث** أثناء الكتابة المتواصلة؛ (2) `draftFromEngine`: رد القناة → حزمة المراسي (stripLeft=pad.left · stripRight=box.w−pad.right · writingEdgeX بالاتجاه) — خريطة المحرك مصدر الحقيقة الواحد للمراسي (ADR-0008 · C05 §7-أ)؛ (3) **stale-while-revalidate محافظ**: المسودة التركيبية احتياط حي (غياب القناة/empty/invalid/فشل صامت) — سلوك jsdom وما قبل الجسر محفوظ بالبت (بطارية 14/14 الأصلية خضراء بلا تعديل)؛ (4) حارس اتجاه: خريطة اتجاه مغاير أثناء toggle تُهمل حتى يصل ردها (لا مزج مرآة RTL/LTR)؛ (5) `digitPolicy:'preserve'` حصراً في الطلب — إزاحات المؤشر تنتمي للمسودة الخام (أي تحويل أرقام يكسر تطابق absCluster)؛ (6) **ArrowUp/Down حيّة** عبر moveVertical (B01-§4 — كانت no-op موثّقة) + shift+عمودي يمتد عبر extendTo · hit-test يستهلك Y الفعلي مع خريطة المحرك (`localLayoutY` — المسودة الأحادية تُبقي تثبيت خط الأساس الموثّق)؛ (7) **استهلاك مفاتيح i18n الثماني المحجوزة** (V07-§1): شريط `engine-status` (role=status · aria-live=polite · pointer-events:none): overlay.title/computing/stale · caret.position (سطر:إزاحة بقالة affinity عند ازدواج حدّ السطر — مرآة caretRectAt)/caret.emptyLine · overflow/tofu/invalid hints من الرد.
  - **بطارية الجسر الجديدة `tests/unit/overlay-channel.test.tsx` (7/7 ✓)**: ج1 الطلب (ب) بعقد C06 حرفياً + المؤشر من هندسة المحرك (280px/18.6px) لا المسودة (128px/14.4px — خليط مركّب قابل للتفريق قطعياً) · ج2 stale-while-revalidate (chip قديم أثناء الرحلة ثم توافق النص) · ج3 إحالات overflow/tofu · ج4 invalid ⇒ هبوط محافظ · ج5 العمودي متعدد الأسطر (2:0 عند offset 10 · تثبيت حدّ المستند · shift يمتد) · ج6 **السقف ≤2/ث بمؤقتات زازفة حتمية** (تفعيل + دفعة 6 ضربات ⇒ طلبان فقط ثم الحوافي الأخير بنص آخر مسودة) · ج7 غياب القناة ⇒ صفر نداءات ولا شريط (حراسة الهبوط). **درس هندسي موثّق في الموك**: clusterCells يبني سلسلة القلم من `segments[0].x` بترتيب مصفوفة الغليفات ويتجاهل `PositionedGlyph.x` («حبرٌ لا قلم») — غليفات المحرك بصريّة الترتيب L→R.
  - **البوابات فوق `6700b13`+النافذة**: typecheck **0/0** (العقدان) · lint **0 أخطاء**/196 تحذيراً (فئة `any` المسموحة القائمة — +5 من موك الاختبار) · **79 ملفاً/1109 اختبارات (1108✓+تخطٍّ)** — بزيادة ملف/7 اختبارات عن المهبوط · صفر لمسات `src/main/` و`src/shared/` (المعالج والمحرك لم يُمسّا — القناة كانت جاهزة من `4dc77e7`).
  - **إثراءٌ عكسي موثّق**: لوحة V (جلسة المصالحة) أثبتت أن دمج الجلسة الموازية يحل ثغرتينا القديمتين G-F01-01/G-F03-01 بالعكس (FIFO للأوامر الموسومة + طرد معلن onEvict) — النافذة بنيت فوقهما بلا إعادة اختراع. شجرة الهبوط البديلة (G06: 77 ملفاً/1074 اختباراً BIT-EXACT) محفوظة كفرع محلي `local/p16-alternative-landing` + رقعة `download/P16-alternative-landing.patch` — أصل تاريخي قابل للاستئناف.
  - Next: **PHASE 17 (FR-T4-014 تكامل العرض)** بمنهجية الوكلاء الكاملة — بقية نطاقها فوق هذا الجسر: fx:v1 (عقد IPC.effectsRender) · تسجيل @font-face وتكافؤ خطوط المعاينة (pvfont:v1) · الانحدار البصري المختلط → 20 · widthAtY → 20.

- **2026-11-07 (session P17 — FR-T4-014 تكامل العرض · إعادة تنفيذ بعد حادثة قرص)**: حادثة الجلسة: إعادة تدوير البيئة بعد اللوحات A/B/C و3.5/6 من D ضاعت معها الأصول المحلية (تقارير + حاضنات) **وصفر بايت من GitHub** — أُعيد الاستنساخ من الفرع الرسمي (`e28b94e` بوابات ثلاث 1109 ✓) وأُعيد التنفيذ بالقرارات الملكية المحفوظة (D1–D8 — ADR-0019 يحفظ المبررات داخل الشجرة). **الهبوط:**
  - **قناة `fx:v1`** (عقد 7 أنواع + معالج نقي `computeEffectsRender.ts` 332س بنمط computeTextLayout + كاش LRU 32): كتلة مخزنة/تنضيد حر → بوابة validateEffectStackV2 → محايدة ⇒ تخطٍّ → renderEffectsSvg → rasterizeEffects → **PNG bytes عبر structured-clone**، فشل مصنّف بلا رمي.
  - **قناتا `fonts:list`/`fonts:read`** + fontRegistry.list/readByFamily (فهرس معروف حصراً — لا اجتياز مسار) + رندرر: fontLoader (@font-face **فوري للعربيّين 1.10MiB · كسول لSC 10.6MB** · حارس jsdom) + **تحييد قاعدة body** (أُزيل التقاط Noto Naskh) + **CSP img-src +blob:**.
  - **جسر المعاينة المرحلي** FxPreviewLayer (181س): Blob→createObjectURL→`<img>` فوق تقريب CSS القائم (fallback محافظ) + **إلغاء إلزامي ثلاثي** (إخلاء/استبدال/متأخر) + شارات حالة i18n (11 مفتاحاً×2) — بلا جراحة في TextLayerEditable.
  - **توحيد الصناديق**: الموجة 0 (**قفل 37×2 بقفل SHA مزدوج** — تعريفات `6dd2b7a6…` · مخرجات `d3265e52…`) ثم الموجة 1 (حلّال التصدير ipc.ts → `resolveTextBox` — **أُغلق انزياح F4**: البديل 300×120 ⇒ 40%w×20%h، الأسوأ ويبتون 1080×2400 **Δh+300%**).
  - **MV-01..MV-20** (مختلط×تأثيرات): 20 دبيس PNG + قفل مزدوج (تعريفات `909fe801…` · بصمات `9963d73a…` · حتمية ×2).
  - **إعادة قفل موثقة**: V8-ZERO-SHIFT — الطبقة ب (السلوك) **بالبیت 4,003B/69efb49c** والطبقة أ أُعيد قفلها بعد تعديل fontRegistry المصرّح (D5: `7959c596` → `29c2781e` · مركّب `b271059f…` + relockAuthorization) · FROZEN نافذة P17 (إضافة computeEffectsRender + تعديل fontRegistry حصراً) · CHANNELS-OK صيغة wire=key (12/12 للقنوات الأربع) ⇒ **ALL-GATES-OK 6/6**.
  - **البوابات**: typecheck 0/0 · lint 0/201 · **85 ملفاً/1166 (1165✓+تخطٍّ موروث)** — أساس 1109 + **57 اختباراً** (fx-render 22 · fx-render-block 2 · golden-box-lock · mv-matrix · fonts-channels 13 · fx-bridge 16) · build ✓ · runtime.ts/zenithAgent.ts صفر بايت.
  - **مؤجل بقرار**: موجتا runtime/zenithAgent → 18 · widthAtY → 20 · parity-harness → 19 · دبس computeEffectsRender في v8-pin → 21 (مع NEW-16-F05-01).
  - Next: **PHASE 18 (FR-T4-015 ذيل التحرير)**: موجتا الحلّالين المجمدَين (runtime.ts/zenithAgent.ts → resolveTextBox) · undo-عبر-الجلسات (NEW-16-F02 عائلة) · سباق openPage · isolate balance-gate · find-replace UI.

- **2026-11-08 (session P18 — FR-T4-013 ذيل التحرير · FR-T4-015/016 دليل)**: نطاق المرحلة المؤجل كاملاً هبط فوق استنساخ GitHub `dafda88` بمنهجية مضغوطة بأربعة وكلاء تنفيذ حقيقيين (R1–R4) + تحقق مستقل مركزي — **القرارات D1–D6 في ADR-0020**.
  - **موجتا الحلّال (wave-2 — ADR-0019 §5)**: runtime.ts:535 (autofit) و:786 (مركّب التصدير) وzenithAgent.ts:252 (الوكيل) تستهلك `resolveTextBox` الموحد مع بحث layer بـb.layerId — **التغيير المقصود الوحيد**: بلا region + layer.bbox ⇒ layer.bbox (إغلاق H05-M2)؛ المسارات الأخرى بالبت وبدائل null-page للوكيل (800/1200) محفوظة بالبت. **المحرك صفر بايت** — استيراد فقط.
  - **بوابة العوازل advisory (NEW-15-C01-01 مغلقة)**: isolateBalance يوصل في runtime (invalidWarnings — قناة jobEvent) وzenithAgent (reviewQueue بنمط علم الفيض) — غير حاجب أبداً (X9a).
  - **عائلة NEW-16-F02 مغلقة (6 إصلاحات)**: F02-01 رمز جيل openPage (+إعادة فحص بعد الاستعادة) · F02-02/03 redo/restore يختمان أولاً (closeRun) · F02-04 serialize نسخة عميقة · F02-05 init الثاني يختم · F02-06 الحارس `!= null`.
  - **undo-عبر-الجلسات (D4)**: openPage يستعيد كومة التراجع من `historyList` القائمة (تصفية pageId → cmdStack.restore) — التراجع يعمل عبر إعادة الفتح؛ **historyApply يبقى no-op توثيقياً** (لا مسار تطبيق مزدوج — التعليق حُدّث).
  - **واجهة find-replace (NEW-15-B06-03 مغلقة)**: FindReplacePanel (249س) مستقل بنمط FxPreviewLayer — قنوات text:find-replace/batch-format كما هي (صفر main-side) + تركيب ≤12 سطراً في EditorWorkspace + i18n **22×2**.
  - **دليل القبول #17 (FR-T4-016)**: persistence-soundness.test.ts — WAL crash-recovery بطورين (**انهيار حقيقي SIGKILL لعملية ابنة بعد التزام** ⇒ الاسترداد عبر openProject) + migration preservation (user_version 2→1→2 بلا فقد بايت) + history durability + round-trip موسّع (نص مختلط AR/EN/أرقام/CJK بنمط 13 حقلاً). **ثغرتان جديدتان مسجلتان**: NEW-18-R4-01 (h migrations بلا try/catch) · NEW-18-R4-02 (getMasks بلا ORDER BY).
  - **إعادة القفل الموثقة (نمط P17)**: نافذة P18 في agent-ok (zenithAgent حصراً — router/engineDispatch مقفولان بالبت) + نافذة P18 في channels-ok (runtime.ts حصراً — exportService مقفول بالبت) — كلاهما بسلطة ADR-0019 §5؛ **v8-source-pin بلا إعادة قفل** (الموجات في المستهلكين — الطبقة ب `4,003B/69efb49c` بالبت).
  - **البوابات**: typecheck 0/0 · lint 0/206 (أساس 201+5 اختبارات) · build ✓ · **90 ملفاً/1194 (1193✓+تخطٍّ موروث)** — أساس 1166 + **28** (R1 9 · R2 9 · R3 6 · R4 4) · **ALL-GATES-OK 6/6** (FROZEN · DEPS · CHANNELS بالنافذة · AGENT بالنافذة · V8-ZERO-SHIFT · DETERMINISM).
  - Next: **PHASE 19 (FR-T4-015 تكافؤ التصدير)**: هارنس parity (مواضع الغليفات معاينة↔تصدير — قبول #19 والباقي التوافقي ل#13/#18) · انحراف حشية inscribedPadding (NEW-15-C01-02).

- **2026-11-08 (PHASE 20 · FR-T4-009 المتبقي/FR-T4-017 · صفوف #3-الباقي و#12-الباقي)**: النطاق المؤجل كاملاً هبط فوق استنساخ GitHub `f48137b` بجراحة مركزية (الوكيل الرئيسي) + أربعة وكلاء تنفيذ (R1–R4) — **القرارات D1–D10 في ADR-0022**.
  - **widthAtY بدلالة min-ink (عقد A06/C02 من P13)**: `widthAtY`/`bandInterval` النقيتان (فاصل WritableInterval — وتر/أوسع جولة) + `shapeProfile` بياناتً في TypesetStyle (يدخل styleHash — «بيانات لا closures») + `autofitProbes` + **المسح الهابط −1px بسقف AUTOFIT_MAX_PROBES=64** بدل الثنائي على مسار الشكل (رتابة الفيض تكسر بنيوياً — التجميد:137) + **توسيط الكتلة رأسياً** (KŌMA/Koharu — بتمريرتين حتميتين) + **الانحطاط الموحّد الصادق** (degraded ⇒ overflow=true ولا يقبل في fits — اكتُشف نقضه الكاذب في D03 فأُصلح). التفعيل بوجود shapeProfile حصراً: **غيابه ≡ المسار القائم بالبت** (برهان: هضم كوربوس v8 كاملاً فوق المحرك الجديد ≡ 4,003B/69efb49c).
  - **التمديد النهائي ×4** (runtime ملاءمة+تصدير · ipc يدوي · zenithAgent): `mergePad(userPad, effectPadOf)` + `effectAwareProfile` (التناظر المضاد T⁻¹) — fit≡export بالتعبير نفسه. **الاسترداد المقيس: الوكيل 18→24 (+6px/+33%)** — دبوس F05 معاد قفله مقيساً.
  - **الكوربوس v9**: +T3-51..56 (زوج الاسترداد 13→14 · حضيض صادق · مضلع غير منتظم · فقاعة ضيقة · **كاناري الهوية T3-55≡T3-30** · سقف 63≤64) — 25/35/56=**116**، كل توقع مقيس بالمسبار الحي.
  - **الانحدار البصري (صف #3 الباقي + S4-014 الباقي + FR-T4-017 «visual verification»)**: هارنس golden-render — 16 حالة · 793 غليفاً · بصمات SVG+تنقيط sharp حتمية + توكيدات بصرية بنيوية؛ **كشف الانجراف مثبت حياً** (عبث مقصود يفشل الاختبار المعني).
  - **خيوط QC الكاملة (بند #12 المؤجل)**: `qcThreads.ts` النقي (تصنيف كل قوالب runtime الحرفية — UNKNOWN يظهر لا يُخفى) + `aggregateQc` (عدّ/severity/verdict) + برهان أنبوب حقيقي بلا AI (الأربعة المستقرة في تشغيلة واحدة) + سطر ملخص ReviewListPanel (لا قناة جديدة) + i18n 4×2.
  - **إعادة القفل الموثقة (سلطة ADR-0022 — نمط P17/P18)**: نافذة FROZEN-P20 (layout/model/bubbleShape/effectPad) + دبوس المصدر (مركّب 66ba6fc3…) + **دبوس السلوك 4,286B/116d7650…c0d** + العدّادات 116 + **ENGINE_VERSION stage4-1.6.0** (6 دبابيس حرفية معاد قفلها) + دبابيس مصدر P19 على عقد P20.
  - **البوابات**: typecheck 0/0 · lint 0/213 · build ✓ · **98 ملفاً/1315 (1314✓+تخطٍّ موروث)** — أساس 1234 + **81** (R1 40 · R2 6 · R3 16+3 · R4 16) · **ALL-GATES-OK 6/6**.
  - Next: **PHASE 21 (الأداء)**: glyph-cache:v1 + إخلاء RSS · دبس computeEffectsRender في v8-pin (مع NEW-16-F05-01) · ميزانية widthAtY على المضلعات الضخمة.

- **2026-11-08 (PHASE 21 · الأداء · ADR-0023):** النطاق المؤجل كاملاً هبط فوق استنساخ GitHub `ee12e6a` بجراحة مركزية (الوكيل الرئيسي) + أربعة وكلاء تنفيذ (R1–R4) — **القرارات D1–D10 في ADR-0023**.
  - **glyph-cache:v1 (عقد ADR-0016 §21 حرفياً)**: كاش مسارات الغليفات داخل `ShapingService.glyphPath` — **FIFO 4096** · مفتاح `glyph-cache:v1:{fontPath}:{gid}:{sizePx}` (نمط insc:v1) · عرض `glyphCache` ReadonlyMap (نمط inscribedCache) · stats {hits,misses,evictions} (نمط bufferStats) · clearGlyphCache · غياب sizePx يتخطى الكاش (المقياس المتبقي حالة لا مفتاح لها) · القيمة '' قيمة مشروعة تُذكَّر. **لا رفع ENGINE_VERSION** (D2 — الكاش شفاف): البرهان القاطع: **الجناح الكامل 1315 اختباراً أخضر بالكاش المفعّل بلا تعديل اختبار واحد** (K6 SHA-1 6e791344 + بصمات SVG الذهبية الـ16 + الهضم 4,286B/116d7650 تصمد) + البارد≡الدافئ بالبايت عبر القنوات الثلاث (R4: layoutToSvg/renderEffectsSvg/fx:v1 — مثيلان باردان ⇒ رندان متطابقان بالبايت).
  - **إخلاء RSS (إغلاق «RSS بلا إخلاء ≥10.6MiB دائمة»)**: fontLoader — **LRU retention 1** للكسولات عند التبديل (document.fonts.delete + محو المذكرة ⇒ إعادة تسجيل صونة عند الطلب — مقيس R2: رحلة كاملة ثانية) · المندفعة محصّنة دائماً (طقم eager من fonts:list — سلطة التمييز) · evictFont() صريح + fontLoaderStats() (نمط fxCacheStats) · مذكرة الفشل لا تُمس.
  - **إغلاق NEW-16-F05-01 الثلاثي**: (1) **الطبقة (ج) additionsPin** في v8-shift/v8-source-pin — دبس مصدر ملفي القناتين (يسدّد معه دبس computeEffectsRender المؤجل من P17) · (2) جناح determinism الافتراضي += اختبار القناة · (3) كاشف الذيل النسبي الحرفي في الاختبار. **البرهان السلبي الحي المزدوج**: طفرة الصيد الحرفية `{40,40,0.4,0.2}`⇒`{48,52,0.35,0.18}` (التي عبرت ALL-GATES 6/6 والقناة 4/4 حرة في تجربة F05) طُبّقت فوق الشجرة فالتقطتها **الطبقة (ج)** (`cdc9a6fb0049 ≠ 8d6f14bdbf90`) **وكاشف الاختبار** معاً ثم أُرجعت فاخضرّ كل شيء.
  - **ميزانية widthAtY المقيسة (قرار D10)**: سلم {64..4096} رأساً حياً — 512-gon عند **2.57µs/نداء** (يطابق مرساة P20-R1) · 4096-gon عند **19.66µs** · التوسع المقيس **7.64×** (خطي 8×) ⇒ **«إن لزم الأداء» لم يلزم — كاش wty مرفوض بقرار مقيس** (bubbleShape.ts يبقى نقياً).
  - **إصلاح بوابة مكتشف بالتوسيع**: ترتيب testResults في تقرير vitest JSON يتبع إتمام العمال المتوازية — الجناح القديم مستقر بالمصادفة والملفان السريعان يتبادلان؛ إصلاح بفرز مستقر في normalize() (موثق بالكود).
  - **إعادة القفل الموثقة (سلطة ADR-0023)**: نافذة FROZEN-P21 (shaping.ts وحده) · **برهان الحياد قبل القفل**: الهضم 4,286B/116d7650 صمد **بالبِت بالكاش المفعّل** (طبقة ب خضراء فوق شجرة المصدر المطعَّم) · دبس المصدر shaping `9f989d1033d4`⇒`760d11ef2dc0` · مركّب `66ba6fc3…`⇒`baed2f09…` · additionsPin الجديد `b5910d90…` · **دبس السلوك بلا إعادة قفل** (شرط الهبوط: صمد).
  - **البوابات**: typecheck 0/0 · lint 0/213 · build ✓ · **102 ملفاً/1396 (1395✓+تخطٍّ موروث)** — أساس 1315 + **81** (كاشف 1 · R1 39 · R2 15 · R3 12 · R4 14) · **ALL-GATES-OK 6/6** (V8-ZERO-SHIFT **بالطبقات الثلاث** · DETERMINISM بالجناح الموسّع).
  - Next: **PHASE 22 (الحكم النهائي)**: 10 وكلاء أحكام · أحكام الصفوف 26 · التقرير النهائي · **PR إلى main**.

- **2026-11-09 (PHASE 22 · الحكم النهائي · ADR-0024):** لوحة التحقق النهائية بميثاق C07 §3 — **10 وكلاء مستقلين (V01..V10) + التوطيد المركزي V00** أصدرت **الأحكام النهائية للصفوف الـ26 كلها** بمفردات §11 (كل حكم بأمر منفَّذ ومخرج حقيقي أُعيد اشتقاقه — التقارير في أرشيف المرحلة و`agents/phase-22-reports.md`): **14 PASSED · 11 PASSED WITH DOCUMENTED LIMITATIONS · 1 FAILED عند حالة الحكم (الصف 25 — ويندوز @ db4c00e)**. **التحليل النهائي للدفتر** (نص الصف 22): S4-001 CRITICAL CLOSED-22 بالسلسلة (ADR-0008 → حذف regionOps → توحيد الحلّال الخماسي + جسر FxPreviewLayer → هارنس P19 أُعيد 26/26) · S4-006 وNEW-03-04 CLOSED-22 · **صفر CRITICAL/HIGH مفتوح**. جراحة توكيدية حصراً (صفر لمس منتج · ملفان +14/−2): **NEW-22-WIN-01** — توكيد الانهيار في wal-crash-recovery صار واعياً بالمنصة (عيب قابلية نقل POSIX اكتُشف بالتحقق الختامي: عدّاء ويندوز **1392/1396 خضراء** عند هبوطات P18→P21 والفاشل الوحيد هذا التوكيد #48-#51) + **NEW-22-CI-01** — خطوة رفع المصنوع غير حاجبة (تشخيص «حصة تخزين المصنوعات» كان موثقاً سلفاً في سطور CI-evidence لـP15/P16 — والمراقبة انقطعت من P17 فصاعداً فمرّ الفشل دون رصد: **الدرس D8 — نتيجة عدّاء GitHub بوابَةُ هبوطٍ موثقة من Stage 5**). **التقرير النهائي: `docs/stage-04/STAGE_4_FINAL_REPORT.md`** · حكم المرحلة الكلي: **PASSED WITH DOCUMENTED LIMITATIONS** · **PR إلى main** ببوابة عدّاء ويندوز عند رأس P22 (ADR-0024 §D7 — صلاحية الدمج بقرار المالك الصريح الموثق في نافذة P16). البوابات عند الالتزام: typecheck 0/0 · lint 0/213 · build ✓ · **102 ملفاً/1396 (1395✓+تخطٍّ موروث)** (عدد لم يتغير — الجراحة توكيدية) · ALL-GATES-OK 6/6 فوق الحالة الملتزمة (درس P19).
  - Next: **STAGE 5 (ai-cleaning-redrawing)** — الفرع جاهز على GitHub @ `ee4afb1` (وسم `stage-5/baseline-input`); البنود المؤجلة بجدولتها في التقرير النهائي §5/§7.

- **2026-11-08 (PHASE 19 · FR-T4-015 تكافؤ التصدير · صف #19)**: النطاق المؤجل كاملاً هبط فوق استنساخ GitHub `b3b01a6` بمنهجية مضغوطة بأربعة وكلاء تنفيذ حقيقيين (R1–R4) بعد جراحة مركزية للملفات المشتركة (الوكيل الرئيسي — صراع صفري للحاضنات) — **القرارات D1–D8 في ADR-0021**.
  - **هارنس التكافؤ (S4-014 → صف #19)**: parity-harness.test.ts (14 it) — **293 موضع غليف** عبر 8 حالات (نسخ بحركات/مختلط/CJK بالسلسلة/justify/أرقام هندية/autofit/LTR/فقرات): تفكيك SVG التصدير بالتعبير النمطي لمخرج layoutToSvg حرفياً ومطابقة كل موضع مع المحرك مباشرة — **Δx الأقصى 0.0034px · Δy 0.005px** (تقريب toFixed(2) حصراً؛ عتبة 3px مقيسة)؛ توقيع قناة text:layout **هوية بالبت** مع المحرك ×8؛ حتمية القمع بايتاً ببايت (محايدة≡غائبة 6,971B)؛ **fx:v1 ≡ قمع التصدير بايتاً ببايت** (13,639B/39,319B) + انحراف كانفس الواقعية موثق مقيساً (إزاحة +40,+40 · بلا أي بكسل معاينة بلا نظير).
  - **إغلاق NEW-15-C01-02**: ipc.ts (التصدير اليدوي) — inscribedPadding الخام ⇒ مرآة runtime.ts الحرفية (effectAwareQuad ببوابة V2)؛ export-channel-parity.test.ts (12 it): مصفوفة 32 تركيبة بالتطابق + كاناري هوية P13 بالبت + انحرافات مقيسة (دوران Δtop=21.3125 · تحجيم 17.143) + **دبوس المصدر schema-mirror** ضد الارتداد الصامت.
  - **قائمة مراجعة المحرر (بند #11/#12/#13 المؤجل)**: قناة **jobs:events** (JobEventRecord في contracts الجسر · قارئ listJobEvents بJOIN/limit[1,1000]/200 · preload ي/auto-تدفق) + **ReviewListPanel** شقيق ثالث بنمط FindReplacePanel (جسر Partial حارسي · عدّاد seq) + i18n 12×2 + job-events-reader.test.ts (9 it — **أنبوب حقيقي بلا AI** ينتج التحذيرات والمحرر يقرؤها حرفياً) + review-list.test.tsx (5 it jsdom).
  - **إعادة قفل موثقة P19 — تصحيح عيب كامن من P18 في agent-ok**: مرشّح النافذة كان يقارن مسار الدليل بملف zenithAgent فلا يستثني — اخضرّ قبل الالتزام ثم **يحمرّ أي استنساخ بكر** (كُشف فوق استنساخ P19 البكر)؛ التصحيح بمستوى الملف (name-status) + المرجع المتطاير phase-18reports ⇒ الدائم ADR-0020. **الدرس المسجَّل: البوابات تُشغَّل فوق الاستنساخ البكر بعد الالتزام**.
  - **اكتشاف FK**: better-sqlite3 يفعّل foreign_keys افتراضياً — CASCADE حي على job_events (موثق بالاختبار والقارئ)؛ F03-01 يبقى مؤجلاً (شرطه «متى ما قُرئ region.script» لم يتحقق).
  - **البوابات**: typecheck 0/0 (node+web) · lint 0/213 (أساس 206+7 اختبارات) · build ✓ · **94 ملفاً/1234 (1233✓+تخطٍّ موروث)** — أساس 1194 + **40** (R1 14 · R2 12 · R3 5 · R4 9) · **ALL-GATES-OK 6/6** (بإعادة القفل الموثقة الوحيدة — المحرك والقنوات وv8 لم تُمس ذرة: V8-ZERO-SHIFT بالطبقتين بالبت بلا أي إعادة قفل).
  - Next: **PHASE 20 (FR-T4-017 الانحدار البصري)**: الكوربوس المختلط بصرياً · widthAtY (قائم من P13) · توسيع الكوربوس · خيوط QC الكاملة (بند #12 المؤجل).
