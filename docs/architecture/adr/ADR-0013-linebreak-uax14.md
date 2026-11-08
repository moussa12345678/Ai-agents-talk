# ADR-0013 — UAX#14 Line Breaking via @cto.af/linebreak + letterSpacing Consumption

**Status:** ACCEPTED (Stage 04 · Phase 11) · **Date:** 2026-11-03 · **Closes:** S4-011 (half:
line breaking + letterSpacing; justify/kashida → Phase 12) · **Acceptance:** #10 (line breaking
correct — evidence-backed, verified P11-A10) · **Panel:** P11-A01..A10

## Context

Until this phase line wrapping was a `/\S+/g` tokenizer (layout.ts `tryWrap`): it broke on every
JS `\s` run — including **NBSP** (violating LB12 GL), ignored **ZWSP** (the user's explicit break
tool, class ZW), treated U+2028/U+2029 as plain spaces (they shape to **gid-0 tofu**), allowed
**،؛؟!» to start lines and «( to end them** (violating LB13/LB14/LB19/LB15d kinsoku), never broke
after hyphens, and had no last-resort for words wider than the bubble. On top of that
`letterSpacing` was dead (0 consumers — S4-011) and the agent bubble-fit path measured with a
single hard-coded RTL buffer + lineHeight 1.6 (PL3-095 regression, P09-A09 D3).

Load-bearing probe facts (P11-A01/A03/A04/A05, all verified live):

- **Arabic-Indic digits are class NU, not AN** (AN is bidi-only; verified across LineBreak.txt
  5.2→18) — LB25 makes `٣٫١٤`, `١٬٢٣٤`, `٥٠٪` atomic. Latin and Arabic letters are both **AL**
  (LB28): script boundaries never create break opportunities — only spaces do.
- **HarfBuzz joins through ZWSP** (`سلام\u200Bعليكم` shapes م medial, width == `سلامعليكم`):
  a line retaining a trailing ZWSP renders its final letter in a connected form. Consuming the
  ZWSP at the break (like the break space) lets per-line re-shaping restore the unconnected form.
- **ZWJ compensation is mandatory**: `@cto.af/linebreak` 5.0.0 absorbs ZWJ into its base via LB9
  before LB8a can see it, so it breaks inside emoji-ZWJ families (`👨‍👩‍👦` → 3 segments) while
  the spec says `ZWJ ×` unconditionally. An 8-line rule via the package's own
  `addRuleBefore('LB09', …)` tailoring API restores spec behavior without forking.
- **UAX#9 itself mandates the order**: "line breaks are determined before applying rule L1 …
  on each line" — segmentation on LOGICAL text first, then bidi/shaping per line. The engine
  already shaped per line, so only the break-opportunity source changes.
- The ZWJ tailoring is invisible to official conformance: LineBreakTest 18.0.0 has **no**
  mid-string `200D ÷` vector (all 276 `200D ÷` hits are eot) — verified by full-file run.

## Decision

1. **Adopt `@cto.af/linebreak` pinned exact `5.0.0`** (MIT, Unicode 18 data, passes all 19,346
   LineBreakTest vectors, TS types bundled, ESM-only without top-level await → bundles cleanly
   into the esbuild main bundle with **zero config changes**; `fflate` dep already present).
   Precedent: ADR-0009 (bidi-js) — adopt a reference implementation, pin exact, compensate
   documented upstream defects in a thin wrapper, re-baseline the corpus with enumerated pins.
   The frozen Phase-04 decision (reference-analysis.md §2.3, P04-A06) independently re-confirmed
   by P11-A01. `linebreak` 2.0.0 (PDFKit, Unicode 15) is the named conservative fallback.

2. **New leaf module `src/main/services/typesetting/linebreak.ts`** exporting
   `computeBreaks(text)` / `breakOpportunities(text)` / `requiredBreakOffsets→requiredBreaks`.
   Convention: every break position is a UTF-16 index where a **new line may start**; mandatory
   breaks (`\n` post-sanitize, U+2028, U+2029) consume their separator (it never enters line
   text — U+2028/29 are gid-0). A trailing mandatory separator yields a trailing empty
   paragraph (old `split('\n')` parity — condition P11-A09/F1). Opportunities are
   font/size-independent → computed **once per `layout()` call** and reused across the whole
   autofit binary search (P11-A04).

3. **`tryWrap` rewritten as `wrapRange` greedy**: paragraphs split at required breaks; atoms
   are the fragments between soft opportunities; the decision accumulates memoized atom widths
   (per-call cache — **linear cost**, the adversarial 10K-ZWSP case measures ~245 ms vs the
   O(n²) 65–82 s of substring-per-extension) and each accepted line is verified with one
   **substring-exact** `measure()` (the authoritative width — kern/joining drift across
   junctions steps back bounded). Trailing SP/ZWSP are consumed at breaks. Under `ls ≠ 0` the
   greedy measures the exact substring per extension instead (correctness trivial, rare path).

4. **Emergency grapheme breaking, shrink-first** (A03+A05 converged): a single fragment wider
   than the line is broken at **grapheme boundaries** — never splitting a cluster or separating
   a mark from its base — filtered by kinsoku (no fragment starts with ،؛؟!»… nor ends with «(),
   NBSP glue (a user-glued «٥ كجم» never breaks at the NBSP), and LB25 numeric glue («٣٫١٤»
   stays whole). The autofit binary search runs **without** emergency (shrink first); only the
   floor layout may break, and `TextLayoutResult.emergencyBreaks` flags every actual split
   (honest: independent of `overflow`; a fit after sacrifice is `overflow:false` + flag).

5. **letterSpacing = em fraction of fontSize** (0 = normal, negative = tracking-in), consumed
   **at cluster boundaries only** — marks never separate from bases (they share clusters),
   lam-alef is one atom (rlig pair: grapheme + bidirectional lam-alef + «لَا» mark-in-between
   patterns suppressed — P11 test discoveries), zero-advance Cf clusters merge, **no leading or
   trailing spacing** (CSS Text 3 §7.2 "applying to the trailing edge is incorrect"), run
   junctions count one boundary and attribute to the previous glyph's advance. `measure()` and
   `layoutLine()` share `isSpacingBoundary` — autofit sees what the renderer draws (±0.01 px
   verified across 30 combinations, P11-A09). Arabic + ls ≠ 0 emits an advisory
   `LETTER_SPACING_ARABIC_JOINS` (kashida is the elongation path — Phase 12). Gate tightened to
   **[−0.25, 4] em** (LETTER_SPACING_INVALID; unbounded negative could drive degenerate widths
   past `fits()` — the NEW-03-01 honesty class).

6. **Agent bubble-fit converged onto `engine.layout`** (kills four drift paths at once: the
   single-buffer RTL measure ~7 % inflation of PL3-095, the P09-A09 D3 style blindness, the
   `direction:'rtl'` hard-code, the lineHeight 1.6 hard-code, and the multi-paragraph collapse).
   Pinned by a persisted-fontSize == direct-layout convergence test on mixed text.
   `regionOps.fitTextToBubble` becomes test-only — retirement rides Phase 12 ~~with the
   inscribed-geometry fitting (S4-007)~~. **Executed (Phase 12 · P12-C07): regionOps retired —
   file deleted, geometry helpers migrated to maskOps; the second measurement chain (lineHeight
   1.6 / margin / space-split) no longer exists in the tree.** (Inscribed-geometry fitting itself
   stays assigned to Phase 13 — B06 decision 3.) `TextLayerSpec.style` widened to
   `Partial<TypesetStyle> & {color}` (closes the P09-A09 D5 typing seam for export).

7. **ENGINE_VERSION → `stage4-1.3.0`** (wrap positions for the same key change); corpus
   re-baselined with **enumerated pins** (T2-27..30, T3-16..25; T3-09/T3-10 boxes 40→12 because
   emergency breaking now makes graphemes fit — the spill-honesty pins needed
   single-grapheme overflow).

## Consequences

- NBSP becomes glue (was a break): a **deliberate behavior change**, pinned by the N test
  (glued join intact + break never at the NBSP positions) and corpus T3-17/T3-18.
- Hyphen: break **after** it (was never) — pinned by H + corpus T3-25.
- Performance: typical bubble ~3 ms; the adversarial 10K-alternating-ZWSP case ~245 ms
  (P11-A08). No caps needed — the atom memo makes cost linear.
- Conformance: **19,346/19,346 LineBreakTest vectors (100 %)** + 40/40 hand-derived Arabic
  vectors (P11-A10). The ZWJ compensation deviates from the *raw library* only on vectors the
  official file does not contain — and there the spec sides with us.
- Deferred (registered): `measure()` shapes primary-font-only while `layoutLine` falls back
  (width-truth parity under tofu rescue — pre-existing, P11-A09 F4 → Phase 12/13);
  justify/kashida (S4-011 remainder) → Phase 12; hanging punctuation (centered bubbles have no
  justified edge — revisit with justify).
- Executed in Phase 12 (P12): justify/kashida (S4-011 remainder — A03/C01–E03/D04, ADR-0014);
  measure-fallback parity F4 (P11-A09 F4 — C06/F06: `measure()` now sees the resolved fallback
  chain, silently); the `LETTER_SPACING_ARABIC_JOINS` advisory's elongation path now exists
  (kashida landed). Still deferred (declared): hanging punctuation — reopen now that justify has
  landed (13+).
