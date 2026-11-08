# ADR-0010 — Font Metrics Authority: hExtents at Load Time + Ascent-Based Baseline

**Status:** ACCEPTED (Stage 04 · Phase 08) · **Date:** 2026-11-03 · **Closes:** S4-013 (baseline half; clipping
deferred to Phase 12), S4-008 (linguistic test net) · **Panel:** P08-A01..A10

## Context

The layout engine placed the first baseline at `(i + 0.8) * lineH` — a font-blind magic constant (defect
S4-013). At lineHeight 1.6 it implies an ascent of 1.28 em: ~0.21 em too deep for Noto Naskh
(real ascent 1.069 em) and ~0.094 em too shallow for Noto Sans Arabic (ascent 1.374 em). The bundled fonts
expose real hhea metrics through harfbuzzjs `font.hExtents()`, but nothing read them. Separately,
defect S4-008 documented the thin linguistic test net: no committed tests for lam-alef, joining forms,
hamza carriers, tanween, or shadda+haraka stacking; the harakat test asserted `length > 0` only.

Probe forensics (P08-A01, load-bearing facts):

- **`hExtents()` returns values scaled by the CURRENT `setScale`** (1069 @ upem-scale → 107 @ 100 px,
  integer-truncated). Metrics must be captured at font-load time (default scale = upem) or converted
  with a tracked scale — reading them after shaping is silently wrong.
- `nominalGlyph` takes a **number** codepoint; a string argument silently coerces to codepoint 0 → returns that font's cp-0 glyph
  instead of the `undefined` signal of a true coverage gap (a footgun for tofu detection, Phase 10).
- `face.getAxisInfos()` / `face.getTableFeatureTags()` live on **Face**, not Font (`font.getAxisInfos`
  is undefined); `setVariations` accepts only `hb.Variation[]`; hExtents does **not** respond to wght
  in the bundled VFs (Naskh has no MVAR; Sans's MVAR carries only stro/xhgt records — no hasc/vdes)
  while advances do.

## Decision

1. **`FontMetrics` is a shared-domain type** (`src/shared/typesetting/model.ts`):
   `{upem, ascender, descender, lineGap}` in font units. `ShapingService.fontMetrics(fontPath?)`
   exposes it; values are captured **once per font at load** — immediately after `new hb.Font(face)`,
   before any `setScale` — and cached in the existing fonts Map. A font without readable hhea gets a
   declared neutral fallback (0.8/−0.25 em), never a silent fake.
2. **Baseline = ascent with CSS half-leading, clamped** (`firstBaselineOffset`, pure function in
   model.ts): `ascPx + max(0, (lineH − ascPx − descPx) / 2)`. This is exactly ascent-based for every
   lineHeight ≤ (asc+desc)/em (1.703 Naskh / 2.112 Sans — all current corpus styles) and stays
   CSS-correct at large lineHeight, converging with Chromium preview semantics (S4-001 parity work,
   Phase 17). Line height math (`fits`, `heightPx`) is **unchanged** this phase (A06 containment:
   autofit outcomes must not move).
3. **`ENGINE_VERSION` bumped to `stage4-1.1.0`** — `buildCacheKey` embeds it, so persisted caches can
   never mix old/new y-geometry.
4. **harfbuzzjs pinned exact `1.6.4`** (was `^1.6.4`): shaping output is deterministic only per
   (committed font file × harfbuzzjs build); a caret admits silent re-baselining of every determinism
   digest. Mirrors the PHASE-07 bidi-js exact-pin rationale (ADR-0009 §7).
5. **Golden-value policy for shaping tests** (P08-A07, 8 rules): relational assertions first
   (joined ≠ isolated gid, mark stacking inequality, width invariance); literal numbers only for
   facts of committed binary artifacts — the two .ttf files — and then **behind a sha256 identity
   guard** that fails loudly if the font changes (`font-metrics.test.ts`). Mark placement proven in
   ink (`mark-placement.test.ts`): diff-mask bands measured **relative to the baseline** (the probe
   showed letter bands mislead: the seen's tail descends below the kasratan), plus a mutation
   self-check that re-creates the pre-PHASE-05 `y: baselineY` bug and proves the pixel net catches it.
6. **Linguistic battery landed** (S4-008 closure): four joining forms (س/م/ب), right-joining letters
   never medial, lam-alef family with U+FEFB/FEF7/FEF9/FEF5 width parity, hamza carriers, tanween,
   shadda+haraka stacking (input-order invariance + Δy inequality + linear scaling + the
   shadda⊕kasra precomposed glyph), GPOS-active vs standalone-mark offsets, tatweel. Corpus T2-13..20
   with three new structural kinds (`lamAlefLigature`, `joiningForms`, `marksZeroAdvance`).

## Consequences

- Naskh @32 px/LH1.6: baseline 40.96 → **34.208**; Sans: → **43.968**. All lines shift uniformly
  (inter-line step unchanged). Zero tests re-baselined (verified: no absolute-y pins exist; corpus
  T3 asserts self-comparative digests and width/height formulas only). Visual evidence PNGs shift —
  artifacts, not assertions.
- Descent clipping divergence (Sans extent 2.112 em > LH 1.6, ~16 px spill) is **quantified and
  deferred to Phase 12** (S4-013 remainder: line-gap/padding policy + preview `overflow:hidden`
  parity in Phase 17/19), per the registry's phase map.
- `upem()` and the old 0.8 path are retired from layout; `glyphPath` scaling semantics unchanged.
- lam-alef is **not** a single ligature glyph in Noto Naskh (decomposed rlig pair, clusters unmerged,
  width parity with the presentation form) — tests assert the font-true invariants, not the naive
  "4 chars → 1 glyph" story (P08-A02 F1). Letter dots decompose into zero-advance marks (ccmp):
  glyph-count assertions compare against the dotless twin, never against codepoint counts.
- Acceptance matrix: #1 (joining forms + lam-alef) and #5 (mark pixel checks) progress to
  evidence-backed; #6 (HarfBuzz proven by test) extended 4 → 13 its + 8 corpus entries.

## Compliance

- Pure local algorithmic processing (NFR-T4-007); no AI calls, no new dependencies (harfbuzzjs was
  already resolved at 1.6.4 — only the range narrowed).
- Panel: 10 real subagents (P08-A01..A07 analysis; A08–A10 verification post-implementation);
  verdicts recorded in `docs/stage-04/agents/phase-08-reports.md`.
- Gates: typecheck 0/0 · lint 0 err/161 warn (baseline-exact) · **38 files / 374 tests** · build 0.
