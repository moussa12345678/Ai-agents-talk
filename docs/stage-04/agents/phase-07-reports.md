# STAGE 04 — PHASE 07: SUBAGENT REPORTS (VERBATIM ARCHIVE)

**Phase:** 07 — Bidi engine: bidi-js 1.1.0 as the UAX#9 resolution authority
**Executed:** 2026-11-03 (session 4) · **Panel:** 10 real subagents in 2 batches —
P07-A01..A07 (analysis, parallel) + P07-A08..A10 (verification, parallel, post-implementation);
no fabricated reports; main agent alone wrote code/docs.
**Decision input:** frozen Phase-04 research (P04-A05, `docs/stage-04/references/reference-analysis.md`
§2.2 — "adopt bidi-js 1.1.0 as UAX#9 resolver"). Recorded as **ADR-0009**.

---

## Main-Agent implementation summary (for the record)

- `src/main/services/typesetting/bidi.ts` rewritten (147→139 LOC): thin wrapper over bidi-js —
  `splitRuns` = embedding-level parity grouping (absolute UTF-16 starts, S4-005); `visualRuns` =
  **full L2 composition** via `getReorderedIndices` (never windowed `getReorderSegments(start>0)` —
  upstream L1.4 slice bug); **astral pre-mask** (2→2 BMP stand-ins of the pair's real UAX#9 class +
  NSM joiner for W1 inheritance); deprecated embedding controls U+202A–U+202E neutralized to BN;
  orphan surrogates → deterministic ON; `charTypeName` exported for test pins; mirroring never
  called (HarfBuzz owns it — S4-0008-class double-mirror hazard).
- `package.json`: bidi-js promoted transitive(dev-only via jsdom)→**direct production dependency,
  pinned exact `1.1.0`** (version-coupled workarounds; MIT approved in
  `docs/stage-04/legal/font-and-library-licenses.md`).
- `layout.ts`: **zero-diff** (wrapper is signature- and semantics-compatible — A01 prediction held).
- Tests: `bidi.test.ts` rewritten (22 its — U+060C CS, AN/EN split, N0, W2/W5, L1, astral mask,
  isolates, parity-merge guard, orphan surrogates, deprecated controls); NEW
  `bidi-parity.test.ts` (3 its — vendored legacy algorithm vs new wrapper over 47 vectors, whitelist
  = exactly 7); corpus T1-13..T1-18 with absolute `expectStarts`; graphemes/typography pins
  re-anchored on bidi-js truth.
- Gates: typecheck 0/0 · lint 0 err/161 warn (baseline-exact) · **36 files / 355 tests** · build 0.

## Batch 1 — Analysis panel (P07-A01..A07, executed in parallel)

### P07-A01 — Consumer & contract audit (verbatim, abridged)

Read every `splitRuns`/`visualRuns` call site (layout.ts wrap loop, tests, corpus harness). Findings:
(1) callers always pass **single wrapped lines with no `\n`** (clipped from one paragraph) —
per-line paragraph resolution in the wrapper is semantically identical to the legacy engine;
(2) consumers read `dir` only — run splitting at direction granularity (level parity) is the correct
contract; anything finer (EN vs AN, level 0 vs 2) must be merged; (3) `BidiRun.start` must stay
**absolute UTF-16** (`offset + s`) — S4-005 cluster maps feed on it; (4) `visualRuns` output order
must be strictly left-to-right visual. Prediction: layout.ts needs **zero diffs** if the wrapper
preserves the public surface. (Held exactly — main agent verified zero-diff.)

### P07-A02 — bidi-js upstream defect forensics (verbatim, abridged)

Probed bidi-js 1.1.0 directly (installed as transitive dep of jsdom → @asamuzakjp/dom-selector).
Two upstream defects, both load-bearing for us:
- **Defect 1 (astral typing):** bidi-js types **per UTF-16 unit**; a lone surrogate defaults to
  class L, so every astral code point (emoji 😀) inside RTL text glues into the adjacent Latin run.
  Probe: `'😀abc'` base rtl → levels [0,0,0,0,1,1,1] — emoji classified L, wrong (real class ON).
- **Defect 2 (L1.4 window bug):** `getReorderedString`/`getReorderSegments` with `start>0` writes
  **absolute** indexes into a **relative** slice; out-of-bounds writes silently dropped — trailing
  whitespace at line ends mis-resets in windowed mode. `getEmbeddingLevels` applies L1 internally
  and is unaffected. Remedy: resolve each wrapped line as its own paragraph; forbid windowed calls.
Also verified conformance claims (BidiTest/BidiCharacterTest suites upstream, UAX#9 rev 13) and the
46 KB self-contained UMD build shape. Mirroring API (`getMirroredCharacter`) exists — must NOT be
used pre-shaping (double-mirror).

### P07-A03 — Legacy algorithm trace & whitelist composition (verbatim, abridged)

Traced the old hand-rolled `splitRuns`/`visualRuns` (3-class R/L/N) unit-by-unit across the corpus
to predict exactly where the new engine may legitimately diverge. Old-engine artifacts confirmed:
`!` is neutral in the old algorithm → `!!!` **leaks into the Arabic run** (old behavior, kept in
whitelist); spaces under old-LTR base join the adjacent number/Latin run; EN/AN collapse into L
(the S4-009 swap); U+060C classed R (PL3-097). Composed the candidate **whitelist of 7 behavior
changes** (below) and flagged one extra intentional change: an Arabic-dominant line under an **LTR**
paragraph base — old engine emitted logical identity, UAX#9 L2 correctly reverses it (all levels ≥1).
During implementation the parity probe falsified two of the main agent's manual traces (both in the
main agent's trace, not in A03's): `!!!` leakage and LTR-space attachment — A03's traces were correct.

### P07-A04 — Corpus re-baseline plan (verbatim, abridged)

Plan: keep the 12 existing T1 vectors green where UAX#9 agrees with legacy; re-baseline the
divergent ones to spec truth; add 6 new vectors **T1-13..T1-18** pinning the newly-closed rules,
all with absolute `expectStarts` (S4-005): T1-13 mixed AN+EN («السعر ١٢٣٫٤٥ / 123.45» — the live
S4-009 probe), T1-14 U+060C CS (PL3-097 «٣،٥» stays one LTR run), T1-15 N0 brackets (LTR base),
T1-16 X-isolates (⁦hi!!!⁩ content protected), T1-17 astral mask (😀 in RTL context), T1-18
W2+W5 percent («خصم 100%»). All landed verbatim in `corpus.json`.

### P07-A05 — Dependency & licensing promotion (verbatim, abridged)

bidi-js is currently **transitive via jsdom (dev-only)** — production import would break the
prod/dev boundary. Promotion path: add as direct dependency, **pinned exact `1.1.0`** (not `^`) —
the wrapper encodes version-coupled workarounds (per-unit typing, reorder-window bug, mirroring
semantics); a minor drift could silently shift a golden-corpus engine's visual truth. License MIT —
approved in `docs/stage-04/legal/font-and-library-licenses.md`; obligation: enumerate in the future
THIRD_PARTY_NOTICES.md at distribution time. Lockfile verified prod-marked (/tree entry ✓).

### P07-A06 — Test plan (verbatim, abridged)

(1) Rewrite `bidi.test.ts` around the wrapper: keep the surviving legacy-passing pins (mixed line,
visual reversal, digits-inside-Arabic, pure-Arabic single run, no-infinite-loop, structural
invariants union/ascending-starts/coverage, offset absoluteness); add rule pins per closed gap
(U+060C, AN/EN, N0, ET/W2-before-W5, L1, isolates, astral, orphan surrogate, deprecated controls,
parity-merge guard M2). (2) Re-anchor `unicode-graphemes.test.ts` + `typography-corpus.test.ts` on
bidi-js truth (AL not R for Arabic letters; LTR-base full reversal). (3) New `bidi-parity.test.ts`
dual-implementation harness. Landed: 22 + 3 its, 355 total suite.

### P07-A07 — Dual-implementation equivalence probe design (verbatim, abridged)

Design: vendor the **verbatim legacy algorithm** (charClass + splitRuns + visualRuns, pre-PHASE-06
shape) inside the test file; diff legacy vs wrapper over **47 vectors** (corpus T1 ×2 bases +
adversarial battery incl. astral, isolates, deprecated controls, brackets, numbers). Divergences
must match the **whitelist exactly (7)**: (1) mixed AN+EN ordering; (2) U+060C CS between digits;
(3) N0 bracket retention in LTR base; (4) N1 EN-acts-as-R; (5) phone-number group reversal;
(6) W5 percent attachment; (7) isolate content protection. Plus the documented Arabic-dominant-
LTR-base full-reversal. Any divergence outside the whitelist = engine regression (test fails).
Transitional harness — delete after PHASE 09 visual sign-off. Landed as
`tests/unit/bidi-parity.test.ts`.

## Batch 2 — Verification panel (P07-A08..A10, executed in parallel post-implementation)

### P07-A08 — Code review (verbatim, abridged) — verdict **PASS-WITH-CONDITIONS**

Reviewed wrapper, mask, tests, corpus. Upheld: L2 composition correctness; per-line paragraph
semantics; mirroring exclusion; absolute starts. Binding conditions (all applied pre-commit):
(1) **ADR-0009 referenced 5× in code/comments but not yet written — write it** (landed:
`docs/architecture/adr/ADR-0009-bidi-js-adoption.md`); (2) provenance fix — old-version reference
`0c229bb` must read `d133788` (session-3 head at phase start); (3) test header comment says «س=R» —
Arabic letters are **AL** (W2 context) — fix wording + add `٪`=ET pin (PL3-097 gap).

### P07-A09 — Adversarial review (verbatim, abridged) — verdict **PASS-WITH-CONDITIONS**

Attacked: version drift (`^` ranges — rejected: exact pin required), orphan surrogates (mask let
lone surrogates fall through to bidi-js default-L — **deviation found**: map to deterministic ON
stand-in; landed with regression test), direction-alternation (visual runs must alternate
ltr/rtl — guard assertion added to structural invariants), input contract (declared: well-formed
UTF-16; `validation.ts` sanitize remains the first boundary). All binding conditions applied
pre-commit.

### P07-A10 — Independent regression run (verbatim, abridged) — verdict **PASS**

Re-ran all gates from a clean tree state: **36 files / 355 tests / 0 failed** · typecheck 0/0 ·
lint 0 err/161 warn (baseline-exact, zero new warnings) · build ✓ (bidi-js confirmed bundled in
dist). Verified corpus determinism (double-run summary identical) and that `layout.ts` is
zero-diff vs `d133788`.

---

## Binding verdicts & condition closure

- A08: **PASS-WITH-CONDITIONS** → conditions 1–3 applied (ADR-0009 written; provenance `d133788`;
  header AL + ٪ ET pin test added).
- A09: **PASS-WITH-CONDITIONS** → conditions applied (exact pin `1.1.0`; orphan→ON with test;
  dir-alternation assertion; UTF-16 contract documented in ADR-0009).
- A10: **PASS** (no conditions).

Post-condition gates: typecheck 0/0 · lint 0 err/161 warn (baseline-exact) · **36 files /
355 tests / 0 failed** · build 0. Defect registry updated: **S4-009 CLOSED** (all scope: X-rules,
W2/W4/W5/W7, N0, L1, AN/EN, U+060C) · **PL3-097 CLOSED** (U+060C=CS pinned by T1-14 + ET pin test).

## Implementation incident log (for the record)

- Two corpus expectation errors in the main agent's initial re-baseline were falsified by the
  engine and corrected after direct probes: (a) Arabic letters are **AL** (not R) and a line with
  all levels ≥1 fully reverses even under an LTR base — new behavior is UAX#9-correct, pinned;
  (b) T1-08 W7: `$5` after Latin `e` → L, so `: ` joins the Latin run — old expectation kept.
- One file-loss incident: a failed python `unicode_escape` write truncated `bidi.test.ts` to
  0 bytes mid-edit; file fully rebuilt from in-context content including all reviewer conditions
  (verified by the 22-it count and green gates above).
