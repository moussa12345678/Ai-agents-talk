# STAGE 04 — PHASE 06: SUBAGENT REPORTS (VERBATIM ARCHIVE)

**Phase:** 06 — Unicode & grapheme processing
**Executed:** 2026-11-03 (session 3) · **Compressed panel (documented deviation):** design derived
directly from the frozen Phase-03 forensics + Phase-04 research (Intl.Segmenter for graphemes;
W1/NSM transparency; non-destructive NFC — decisions already made and evidenced there);
**1 real combined verification subagent (P06-A10: code review + adversarial + regression)** —
single-session context budget; no fabricated reports; main agent alone wrote code/docs.

---

## Main-Agent implementation summary (for the record)

- NEW `src/shared/domain/unicode.ts`: segmentGraphemes (Intl.Segmenter, UTF-16 offsets, code-point
  fallback documented), graphemeBoundaries (caret movement), isMark/isFormatChar/isArabicDiacritic/
  isTatweel/hasVisibleInk, normalizeWithMap (per-grapheme NFC + logicalToOriginal), resolveW1Classes.
- `validation.ts`: classifyText now uses hasVisibleInk — whitespace-only OR format-only text
  (ZWSP/ZWJ/ZWNJ/BOM) → 'empty' (closes P05-A10 INFO-1).
- `model.ts`: TextSource.logicalToOriginal + normalizeTextSource builds it (S4-012 closure).
- `bidi.ts`: splitRuns resolves W1/NSM (marks inherit preceding class; sos → paragraph direction);
  charClass returns 'N' for marks (was: Arabic harakat captured as 'R' by the 06xx block).
- NEW `tests/unit/unicode-graphemes.test.ts` — 23 tests.

## P06-A10 — Combined Verification (verbatim, abridged where restating probes)

**Claim 1 — Grapheme segmentation: UPHELD.** `'لا'+ZWJ+'لا'` → 4 graphemes (GB9 ×ZWJ backward; GB11
does NOT merge — correct UAX#29); emoji+mark = 1 grapheme [0,3]; '\r\n' = 1 grapheme (GB3); '' → []/[0].

**Claim 2 — W1/NSM: PARTIALLY UPHELD** → findings D1/D2 (both FIXED by main agent post-review, see
below). Mark-free regression: splitRuns output identical to pre-W1 reimplementation on 11 vectors ×2
bases ('عربيabc 123' → عربي|abc 123; 'قال (ok) ثم' → قال (|ok|) ثم).

**Claim 3 — Visible-ink: UPHELD.** \u061C(Cf), \u00AD(Cf), \u2007(Zs) → ink=false → 'empty' exactly per
policy; '\u061Cس'→ok; marks are ink. INFO: direct classifyText('\uD800')→ok (sanitize is the boundary).

**Claim 4 — normalizeWithMap: UPHELD** — zero divergence vs whole-string NFC on battery incl.
'яq\u0301', 'ᄀᅠᆨ'→각 map [[0,3]], jamo chains, singleton decomposables, marks-after-LF, astral+mark;
map invariants hold. **Defect D3 (registered, PHASE 16):** logicalToOriginal indexes the *sanitized*
text, not `original` — CRLF drift +1 per CRLF (Windows text), latent until editor caret mapping.

**Claim 5 — Gates: UPHELD.** 35 files/336/336; tsc node+web exit 0; eslint 0 err/161 warn baseline-exact.

**Binding verdict: PASS** — D1–D3 registered; D1/D2 fixed pre-commit by main agent:

- **D1 (FIXED):** NSM chains ≥2 didn't chain-inherit (raw vs resolved class) — `splitRuns('ab\u0301\u0301ع')`
  detached the 2nd mark. Fix: resolveW1Classes now inherits from the resolved array (chained);
  regression test added.
- **D2 (FIXED):** Arabic harakat (064B–065F) hardwired 'R' by charClass (captured by the 06xx block)
  → floated as own RTL run after a Latin base ('c\u064Fabc'). Fix: charClass returns 'N' for all
  marks (\p{M}) before the Arabic range check → W1 attaches them to their base; regression test added.
- **D3 (REGISTERED → PHASE 16):** map frame = sanitized ≠ original (CRLF drift). Latent; editor caret
  mapping must compose sanitize-offsets when it lands.

Post-fix gates: **35 files / 338 tests / 0 failed** (+2 D1/D2 regressions) · typecheck 0/0 ·
lint 0 err/161 warn (baseline-exact).
