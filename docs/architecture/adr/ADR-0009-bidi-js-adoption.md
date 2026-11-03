# ADR-0009 — Bidi Resolution Authority: bidi-js 1.1.0 as the UAX#9 Engine

**Status:** ACCEPTED (Stage 04 · Phase 07) · **Date:** 2026-11-03 · **Implements:** frozen Phase-04 research decision (P04-A05, `docs/stage-04/references/reference-analysis.md` §2.2) · **Closes:** S4-009 (MEDIUM), PL3-097

## Context

The typography engine resolved bidirectional text with a hand-rolled "UAX#9-lite" algorithm
(`splitRuns`/`visualRuns` over a three-class R/L/N model — old `bidi.ts`, 147 LOC). Phase-03 forensics
registered the gap map as defect **S4-009**: no X-rules (isolate characters RLI/LRI/FSI/PDI treated as
neutrals), no N0 (paired-bracket resolution), no L1 (trailing-whitespace reset), EN/AN collapsed into
`L` (making I1/I2 impossible), **mixed AN+EN ordering diverging from UAX#9 on the live probe
`السعر ١٢٣٫٤٥ / 123.45`** (Arabic-Indic and European numbers visually swapped), and **U+060C ARABIC
COMMA classed R** instead of CS (PL3-097, inherited from layer 3).

Phase-04 reference research froze the remedy: **adopt bidi-js 1.1.0** (MIT, UAX#9 rev 13, official
BidiTest/BidiCharacterTest conformance, 46 KB self-contained UMD build, already in the tree as a
transitive dependency of jsdom → @asamuzakjp/dom-selector, fresh 2026 maintenance). This ADR records
the integration architecture and the two upstream defects we compensate for in the wrapper.

## Decision

1. **bidi-js 1.1.0 is the sole bidi resolution authority** for `splitRuns`/`visualRuns`. The
   hand-rolled core, `charClass`, `wrapWords` and the `RTL_RANGES` table are retired. `bidi.ts`
   becomes a thin wrapper (~135 LOC) preserving the exact public surface consumers rely on:
   `BidiRun {text, dir, start}` with **absolute UTF-16 starts** (S4-005), logical order from
   `splitRuns`, visual left-to-right order from `visualRuns`.
2. **Run splitting = embedding-level parity.** `getEmbeddingLevels(text, base).levels` groups by
   `levels[i] & 1` into maximal same-direction runs. Anything finer than direction (EN vs AN, level
   0 vs 2) is merged because consumers read `dir` only.
3. **Visual order = full L2 composition** via `getReorderedIndices` (never "reverse the run array"):
   collapses to run-reversal for level ≤2 lines (the corpus-pinned behavior) and stays correct for
   deeper nesting through isolates. Windowed `getReorderSegments(start>0)` is **forbidden** —
   bidi-js 1.1.0 has an L1.4 slice-indexing bug there (writes absolute indexes into a relative
   slice; out-of-bounds writes silently dropped). We resolve each wrapped line as its own paragraph
   instead, which also makes L1.4 fire at line ends (the `getEmbeddingLevels` path applies L1
   internally and is unaffected).
4. **Mirroring stays with HarfBuzz.** `getReorderedString`/`getMirroredCharacter` are never called —
   pre-mirroring would double-mirror (S4-015-class defect).
5. **Astral pre-mask (compensates bidi-js defect #1).** bidi-js types per UTF-16 unit; lone
   surrogates default to `L`, so every astral code point (emoji) inside RTL text glues into Latin
   runs. `maskAstral()` replaces each surrogate **pair** with a length-preserving (2→2) BMP stand-in
   of the pair's *real* UAX#9 class (via `getBidiCharTypeName`, which reads full pairs) plus an NSM
   joiner (W1 inheritance) — astral characters then participate in W/N/I rules as first-class
   citizens. Type `L` pairs pass through unchanged. Run text is always sliced from the **original**
   string, so indices never drift.
6. **Deprecated embedding controls neutralized (compensates hazard #2).** U+202A–U+202E
   (RLE/LRE/RLO/LRO/PDF) are mapped to U+200B (BN): their level parity does not reflect an override
   direction under RLO/LRO, which would produce misleading runs. Isolates U+2066–U+2069 are
   **honored** (bidi-js implements X5a–X8d properly). Orphan (unpaired) surrogates map to an ON
   stand-in — deterministic neutral resolution instead of the default-L fall (defense in depth for
   direct callers; `validation.ts` sanitize remains the first boundary). Declared input contract:
   well-formed UTF-16.
7. **Version pinned exact `1.1.0`** (not `^`): the wrapper encodes version-coupled workarounds
   (per-unit typing, the reorder-window bug, mirroring semantics); a minor drift could silently
   shift a golden-corpus rendering engine's visual truth. Promoted from transitive (dev-only via
   jsdom) to a direct production dependency — license MIT, approved in
   `docs/stage-04/legal/font-and-library-licenses.md` (must be enumerated in the future
   THIRD_PARTY_NOTICES.md at distribution time).
8. **`'auto'` base direction is deferred** (bidi-js supports spec-exact P2/P3 first-strong; zero
   consumers today; `validation.ts` rejects it). Trivial widening when detection is specced.

## Consequences

- **Corpus re-baselined to UAX#9 truth** — 7 whitelisted behavior changes, each hard-pinned by new
  tests (mixed AN+EN ordering, U+060C CS between digits, N0 bracket retention in LTR base, N1
  EN-acts-as-R, phone-number group reversal, W5 percent attachment, isolate content protection).
  A dual-implementation diff harness (`tests/unit/bidi-parity.test.ts`, vendored legacy algorithm
  vs new wrapper over 47 vectors) proves the whitelist is exactly 7 and nothing else moved;
  transitional, deleted after PHASE 09 visual sign-off.
- One intentional visual change beyond the whitelist: an Arabic-dominant line under an **LTR**
  paragraph base now renders with correct reading order (all levels ≥1 → full L2 reversal) where
  the old engine emitted logical identity. This is a correctness fix, pinned by tests.
- `W1` now runs inside bidi-js; `resolveW1Classes` remains exported from
  `@shared/domain/unicode` for its direct tests (production consumers: none after this phase —
  cleanup candidate post-PHASE 09).
- Per-line paragraph resolution means sos/eos are the line's, not the full paragraph's — matches
  the previous engine's semantics and the golden corpus; documented limitation for future
  whole-paragraph refinement.
- Performance: ~1.1–1.5× the legacy engine on a 168-char mixed line (0.033 ms/call measured),
  linear scaling — negligible next to HarfBuzz shaping.
- layout.ts is **unchanged** (zero-diff): the wrapper is signature- and semantics-compatible.

## Phase-07 deliverables landing this decision

- `src/main/services/typesetting/bidi.ts` rewritten (wrapper + astral mask + L2 composition).
- `package.json` / `package-lock.json`: bidi-js promoted + pinned exact.
- Tests: `bidi.test.ts` (22 its), `bidi-parity.test.ts` (3 its), corpus T1-13..T1-18 with
  absolute `expectStarts`, graphemes/typography pins re-anchored on bidi-js truth.
- Gates: typecheck 0/0 · lint 0 err/161 warn (baseline-exact) · **36 files / 355 tests** · build 0.

## Compliance

- Cloud-AI policy unaffected — pure local algorithmic processing (NFR-T4-007).
- FR-T4-003 (UAX#9-grade bidi) satisfied; FR-T4-013 (editor caret/hit-test) consumes the preserved
  absolute cluster maps in later phases.
- Panel: 10 real subagents (P07-A01..A10); verification verdicts PASS-WITH-CONDITIONS (A08/A09)
  and PASS (A10) — all binding conditions applied pre-commit (this ADR, provenance fix, exact pin,
  orphan-surrogate ON mapping, dir-alternation guard, ٪ ET pin).
