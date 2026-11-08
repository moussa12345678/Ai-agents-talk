# STAGE 04 — PHASE 08: SUBAGENT REPORTS (VERBATIM ARCHIVE)

**Phase:** 08 — Arabic shaping correctness + font metrics activation (S4-008 / S4-013 baseline half)
**Executed:** 2026-11-03 (session 4, continued) · **Panel:** 10 real subagents in 2 batches —
P08-A01..A07 (analysis, parallel) + P08-A08..A10 (verification, parallel, post-implementation;
re-launched after a server shutdown interrupted the first attempt — same prompts, fresh runs);
no fabricated reports; main agent alone wrote code/docs.

---

## Main-Agent implementation summary (for the record)

- **Metrics activation (S4-013 baseline half):** `FontMetrics {upem, ascender, descender, lineGap}`
  in shared model.ts + pure `firstBaselineOffset()` (ascent + CSS half-leading, clamped);
  `ShapingService.fontMetrics()` captures hExtents **at font load, before any setScale**
  (A01's load-bearing discovery: hExtents follows the *current* scale — 1069@upem → 107@100px);
  `layout.ts` baseline switched from the font-blind magic `(i + 0.8) * lineH` to
  `firstBaselineOffset + i * lineH`. Naskh @32px/LH1.6: 40.96 → **34.208**; Sans: → **43.968**.
  `fits`/`heightPx`/autofit math untouched (A06 containment — fontSizes provably unchanged).
- **`ENGINE_VERSION` → `stage4-1.1.0`** (buildCacheKey embeds it: no old/new y-geometry mixing).
- **harfbuzzjs pinned exact `1.6.4`** (was `^1.6.4`) — determinism is per (committed font ×
  harfbuzzjs build); mirrors ADR-0009 §7 bidi-js rationale. Lockfile: specifier-only diff.
- **Linguistic battery (S4-008):** shaping.test.ts 4→13 its (four joining forms س/م/ب, right-joining
  never medial, lam-alef family with U+FEFB/FEF7/FEF9/FEF5 width parity, in-word lam-alef + mark
  survival, hamza carriers, tanween, shadda+haraka stacking with input-order invariance + Δy
  inequality + linear scaling + shadda⊕kasra precomposed, GPOS-active vs standalone, tatweel);
  NEW `font-metrics.test.ts` (7 its, sha256 font-identity guards for both .ttf files);
  NEW `mark-placement.test.ts` (3 its — pixel proof measured **relative to baseline**, mutation
  self-check reproducing the pre-PHASE-05 S4-002 bug).
- **Corpus:** T2-13..20 (8 entries, 3 new structural kinds: `lamAlefLigature`, `joiningForms`,
  `marksZeroAdvance`); gates 12→20 tier2, 45→53 total.
- Gates: typecheck 0/0 · lint 0 err/161 warn (baseline-exact) · **38 files / 374 tests** · build 0.
- ADR-0010 written (`docs/architecture/adr/ADR-0010-font-metrics-baseline.md`).

## Batch 1 — Analysis panel (P08-A01..A07, executed in parallel; probe-verified facts)

### P08-A01 — harfbuzzjs API forensics (verbatim, abridged)

**hExtents is SCALE-DEPENDENT, not fixed font units** — default scale = upem, so "font units" is a
coincidence; after setScale(100,100) Naskh returns {107, −63} (integer-truncated). Consumers must
capture at load or divide by tracked scale (no getScale API). NotoSansArabic: upem 1000, hExtents
{1374, −738, 0}. **nominalGlyph takes a NUMBER** — string arg silently coerces to 0 → cp-0 glyph,
not the undefined tofu signal; 'ا'→gid 8 both fonts; '😀'→undefined ✓. Method inventory: Face owns
getAxisInfos/collectUnicodes/getTableFeatureTags (font.getAxisInfos is **undefined** — earlier
"missing" claim was a font-vs-face mixup); setVariations accepts ONLY `hb.Variation[]` (object/array
forms throw); hExtents does NOT vary with wght in these fonts while advances DO (Naskh alef
238→284@700). Post-shape GlyphInfo = exactly {codepoint, cluster, flags}. Verdict: hExtents+upem
safe for baseline math IF captured at load; nominalGlyph(cp:number) for coverage; vExtents {0,0,0}
on both fonts — do not rely on it.

### P08-A02 — Arabic joining test matrix (verbatim, abridged)

Probed every proposed expectation against Naskh before designing it. **Reality flags:** F1 —
lam-alef is NOT a single ligature glyph (`لا`→2 glyphs, clusters unmerged; width parity with
U+FEFB = 52 proves visual equivalence; font decomposes for kashida-friendliness); F2 — dots/hamza
are separate zero-advance glyphs (ب alone = 2 glyphs); F3 — shadda+kasra PRECOMPOSES to 1 glyph
(مِّ = 2 glyphs) while shadda+fatha/damma stack as 2; F4 — yOffset literals are font-fragile, assert
context deltas instead; F5 — mark→base cluster merging works throughout. Battery of 8 families
delivered with probed values (four joining forms for س/م/ب; right-joining letters; lam-alef all 4
+ in-word; hamza carriers; tanween; shadda+haraka; mark invariants for محمد; tatweel). Corpus
candidates T2-13..18 + implementation notes (new kinds need switch cases + gate bumps).

### P08-A03 — Font metrics design (verbatim, abridged)

The ONLY magic-0.8 site is layout.ts:212 `(i + 0.8) * lineH` (audit's "layout.ts:158" predates
PHASE-05/07 refactors). Proposed additive API: FontMetrics in shared model.ts + fontMetrics() on
ShapingService captured in the font() cache-miss before any setScale (avoids S4-016 shared-mutable
scale hazard AND integer truncation at px scales). Correct formula: CSS half-leading clamped —
exactly ascent-based for LH ≤ 1.703 (Naskh) / 2.112 (Sans), CSS-correct at large LH (preview
convergence). Delta table @fs32 LH1.6: Naskh −6.75px, Sans +3.01px. Blast radius: **zero
hard-coded y goldens** (all corpus/tests self-comparative or structure-only); layout.test.ts does
not exist (vitest silently skips); recommends new font-metrics.test.ts with mutation self-check.
Recommendation: implement + switch NOW, no feature flag (a flag defaulting to 0.8 ships known-fake
typography — violates the stage rule); clipping defers to Phase 12 per registry.

### P08-A04 — Mark placement verification (verbatim, abridged)

Probed 9 mark configurations + pixel-diff rasterization replicating layout+layoutToSvg. Invariants
all confirmed: marks xAdvance===0 (17/17); GPOS active (attached marks xOff≠0 ∧ yOff≠0 vs 0/0
standalone same gid); cluster fusion (محمد→4 distinct clusters); stacked marks differ (damma −7 vs
shadda −19 @100px); RTL visual order: mark immediately BEFORE its base with identical penX. **Sign
verdict: layout.ts `y = baselineY − g.yOffset` is CORRECT** (proven by pixel bands + failure-mode
rasterization: sign flip inverts stacking, drop collapses stacked marks into one band). Lam-alef:
fatha survives rlig, cluster merges to 0, width invariant 52=52. 10-assertion battery delivered.

### P08-A05 — Corpus T2 integration (verbatim, abridged)

T2 schema reality: **no expectation fields** — assertions hardcoded per `kind` in the runTier2
switch (12 kinds). Gaps: joined≠isolated, marks zero-advance/cluster-sharing, lam-alef invariants
all inexpressible → 3 new kinds; yOffset stacking stays in unit tests (engine-render behavior).
**Font-true lam-alef expectation is decomposed (2 glyphs), NOT ligated** — width parity with
presentation forms is the right invariant. Discovery: NotoNaskh decomposes letter dots into
zero-advance marks → glyph-count assertions must compare against the dotless twin, never codepoint
counts. Proposed T2-13..18 (+stretch T2-19..21) with probed values. One unreproduced anomaly
(first probe run printed a different fatha yOff — never reproduced in 13 runs; relational
assertions immune). Recommends exact-pin harfbuzzjs (was `^1.6.4`).

### P08-A06 — Consumer blast radius (verbatim, abridged)

Every ShapingService consumer mapped: layout.ts PRIMARY (owns 0.8), effects.ts geometry-follows,
exportService visual-only drift, runtime.ts y-invariant (persists fontSize only), zenithAgent
bubble-fit has own height model, ipc pass-through, renderer NONE. **N=0 tests pin absolute y**
(verified by exhaustive grep: order-blindness self-comparative, l2/p20 hand fixtures, T3
self-comparative + formula-only). Containment verdict: baseline-only change = exactly one
production line; escalation risk only if heightPx/fits change too → land baseline-only first
(adopted). No IPC channel carries ShapedRun today; FontMetrics type home = shared model.ts.

### P08-A07 — Golden-value policy (verbatim, abridged)

8 numbered rules: (1) relational-first (gids aren't stable even across our own two fonts: س=32
Naskh vs 34 Sans); (2) literals only from committed binary artifacts AND behind a sha256 identity
guard that fails loudly; (3) never pin engine-coupled absolutes (gids/px/path strings; zero IS
allowed — structure not measurement); (4) marks = zero-advance + cluster-sharing + stacking
inequality; (5) ligature length relations not identities; (6) generous bounds ≥5× headroom;
(7) every new assertion class ships a mutation self-check (S4-008's root cause was a weak net);
(8) corpus stays digest-deterministic, golden-free; mock literals exempt (stub inputs). Pin
recommendation: harfbuzzjs `^1.6.4` → exact `1.6.4`. Current violations: none hard; two borderline
(autofit.test:40 exact 24 — passes rule-6 spirit; corpus gid arrays in determinism checks — one
refactor from becoming goldens).

## Batch 2 — Verification panel (P08-A08..A10, re-launched after server-shutdown interruption)

### P08-A08 — Code review — verdict **PASS-WITH-CONDITIONS**

Verified correct: (a) capture safety — hExtents read synchronously between `new hb.Font(face)` and
Map.set, only await (node:fs) precedes creation, setScale reachable only after font() returns,
empirically guarded by font-metrics test #3; (b) descender sign math ✓; (c) containment ✓ (only
baseline formula changed; corpus LH 1.5–1.7 ≤ extents ⇒ clamp never fires in-corpus; zero stale
stage4-1.0.0); (d) test quality ✓ — relational-only outside the sha256-guarded test (guards
byte-verified against actual files); tick() honest (~206/run, each backed by a real expect);
(e) ADR load-bearing numbers correct; (f) phase/defect labels coherent. **Binding condition 1
(applied pre-commit):** ADR-0010 misstated the Sans error magnitude — "~1.37 em too shallow" should
be **0.094 em** (1.374 is the ascent itself); mirrored in the layout.ts comment — both reworded.
Non-binding nits (registered → Phase 10/12 chore): falsy-zero conflation in the metrics fallback;
fontMetrics() returns live ref (copy would be armor); dead upem() method; MVAR wording half-wrong
in ADR (Sans HAS MVAR, only stro/xhgt records — fixed with condition 1); cp-0/notdef wording
(fixed).

### P08-A09 — Adversarial review — verdict **PASS**

Zero pre-commit-binding conditions. Attacks all survived: metrics capture isolated per-Font
(fresh Font returns font-units after mutating another's scale); firstBaselineOffset unreachable
with NaN (validateStyleFields/validateTextBox reject upstream); multi-paragraph baselines continue
`firstBaseline + i*lineH` correctly (no restart, CRLF sanitized); autofit.test.ts **unmodified and
passing** → fontSizes unchanged (fits() y-invariant by construction); corpus kinds probed — محمد =
4 advancing/0 marks (no decomposition), كتابًا = 3 zero-advance marks, widths 154≡154 exact, no
vacuous assertions; pixel-test margins: Δtop 20px vs threshold 15 (25% headroom), diffCount 342 vs
100 (3.4×), Δ is font-GPOS-intrinsic (rasterizer-independent), mutation reconstruction faithful
(for yOffset=0 glyphs baselineY−0 ≡ baselineY) with anti-vacuous pre-check; pin clean (single root
dep, zero transitive constraints). Register-for-later D1–D6: falsy-zero fallback edge; lineGap
captured-unused (Phase 12); firstBaseline can exceed lineH at LH < extent (pre-existing, Phase 12);
one-shot font() first-load race (unreachable in production); no multi-paragraph baselineY test pin
(behavior code-verified); firstBaselineOffset unguarded if ever fed IPC data directly.

### P08-A10 — Independent regression — verdict **PASS**

All gates exact: 38 files / 374 tests / 0 failed · tsc 0 · eslint 161 problems (0 errors, 161
warnings) · build 0 · corpus determinism ×2 byte-identical. All claims UPHELD by direct probe:
hExtents values exact both fonts; fbo(Naskh,32,51.2)=34.208 and fbo(Sans,32,51.2)=43.968 (clamps
fire); shape('لا') width 52 === shape('\uFEFB') width 52. Baseline moved (0.8 only in a comment;
ENGINE_VERSION stage4-1.1.0; zero stale pins). Coverage delta exact: +19 tests (font-metrics 7,
mark-placement 3, shaping 4→13) + 8 corpus entries with 3 new kinds → 355→374. "Ready to commit."

---

## Binding verdicts & condition closure

- A08: **PASS-WITH-CONDITIONS** → condition applied pre-commit (ADR-0010 magnitude rewording
  0.094 em; layout.ts comment; MVAR + cp-0 wording precision).
- A09: **PASS** (D1–D6 registered → Phases 10/12).
- A10: **PASS** (no conditions).

Post-condition gates: typecheck 0/0 · lint 0 err/161 warn (baseline-exact) · **38 files /
374 tests / 0 failed** · build 0. Defect registry updated: **S4-008 CLOSED** (full linguistic
battery + corpus kinds + pixel proof) · **S4-013 PARTIAL** (baseline half closed; clipping/
line-gap/padding → Phase 12).

## Implementation incident log (for the record)

- Two corpus JSON insertions failed on a missing trailing comma (file restored clean from git,
  re-applied atomically with JSON.parse validation).
- gidOf() initially returned glyphs[0] (visual order) — for dotted standalone letters that is the
  dot mark, not the base skeleton; fixed to return the advancing glyph (falls back to the sole
  glyph for pure marks).
- mark-placement pixel tests initially measured against the letter's ink band — the seen's tail
  descends below the kasratan, swallowing the signal; re-designed to measure the DIFF-MASK band
  relative to the BASELINE (probe-verified: damma 42..61 above, kasratan 126..143 below
  baseline@116.9). Mutation self-check initially read g.yOffset after layout (consumed field →
  NaN); re-designed to rebuild the buggy SVG from the baseline directly, faithful to the
  historical bug.
- The first verification-panel launch (A08–A10) was interrupted by a server shutdown (context
  canceled); re-launched with identical prompts after verifying the working tree survived intact
  (355→374 tests re-confirmed before re-launch).
