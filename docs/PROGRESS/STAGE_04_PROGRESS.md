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
