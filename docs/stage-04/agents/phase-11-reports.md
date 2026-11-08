# PHASE 11 — Panel Reports (Line Breaking UAX#14 · letterSpacing · Agent Convergence)

10 subagents: A01..A07 analysis (parallel) → main-agent decision & implementation → A08..A10
verification. Date: 2026-11-03 · Branch: stage-4/arabic-rtl-typesetting · ADR-0013.

---

## P11-A01 — UAX#14 algorithm & library research

**Verdict: adopt `@cto.af/linebreak` 5.0.0 pinned exact** (MIT · Unicode 18 data · passes all
19,346 LineBreakTest vectors · TS types bundled · tailoring API · ESM-no-TLA). Fallback named:
`linebreak` 2.0.0 (PDFKit lineage, Unicode 15). `unicode-linebreak` does not exist on npm.
Key facts (tr14-53/57 + LineBreak.txt fetched): pair-table origin, 48 classes / 40+ rules;
`\n`→LF mandatory; **ZWSP=ZW** (LB8 break after), **ZWNJ=CM** (no break), **ZWJ** (LB8a ×);
Arabic letters+tatweel=**AL** (LB28), harakat=**CM** (LB9 merge), **Arabic-Indic digits=NU not
AN** (LB25 atomic groups — AN is bidi-only), ،=IS, ؛؟!=EX, ٪=PO, «»=QU; UAX#9: "line breaks
determined before applying L1 … on each line". **Upstream defect found+verified**: lib absorbs
ZWJ via LB9 before LB8a → breaks inside emoji-ZWJ families; 8-line `addRuleBefore('LB09')`
compensation executed in /home/z/lbtest/tailor.mjs restores spec exactly. Confirms the frozen
P04-A06 decision. In-house rejected (~600-800 LOC + 150k-cp data moat + conformance harness;
the S4-009 forensics precedent).

## P11-A02 — wrap implementation census & convergence plan

4 sites confirmed: **W1** engine tryWrap (UAX#14 target) · **W2** regionOps fitTextToBubble
(split(/\s+/) — the S4-011 collapse site) · **W3** agent bubble-fit measure closure
(single-buffer RTL, no style/features/fallback, 1.6 hardcode — the PL3-095 regressor, zero e2e
coverage) · **W4** Chromium CSS preview (S4-001, ADR-0008 → 16/17). Export/effects/pipeline
already consume W1. PL3-095 pin quote (typography-corpus T2-18: engine line width == run-sum).
Plan: converge **W3→engine.layout** in P11 (0 test churn — only router pin exists); W2 adapter
kept test-only → retirement 12; W4 deferred 16/17. Corpus digests in-memory-only (no disk
goldens) — re-baseline safe.

## P11-A03 — Arabic line-break rule set

Decision table (40+ patterns with UAX#14 class+rule+source): ،؛؟! never start lines; «( never
end; ellipsis carries back; **marks never split from bases** (LB9); tatweel=AL never a break
point (Arabic does not hyphenate — ALREQ); ZWSP honored (LB8), ZWNJ not a break, ZWJ unbreakable;
NBSP/NNBSP/WJ glue honored — **today's engine breaks on NBSP (JS \s) — a real bug**; digit
groups LB25 atomic; digit↔letter unbreakable adjacent; Arabic↔Latin breaks only at spaces;
`\u2028/29` are BK (today treated as spaces — gap). Long-word policy: CSS break-word semantics
as last resort, grapheme-aligned, flagged, never hyphenate Arabic. Divergences: no hanging
punctuation (Phase 12 with justify); orphan-mark LB10 → grapheme-boundary alignment.

## P11-A04 — pipeline integration design

Order confirmed from code + UAX#9: logical segmentation FIRST → per-line bidi/shaping (engine
already per-line). **Load-bearing HarfBuzz probes**: space-broken re-shape is form-identical;
mid-word re-shape changes forms CORRECTLY (independent lines); **ZWSP is joining-transparent**
('سلام\u200Bعليكم' joins through it — trailing ZWSP must be consumed at breaks or the final
letter stays connected); `\u2028` shapes to **gid-0** (must not enter line text). WrapLine
{text, offset} sufficient (exact-slice invariant preserved by pure slicing). **Verdict:
substring-exact measurement** (token-sum not provable across user fonts; probe found real
cross-junction kern Δ+2). Break opportunities width-independent → compute once per layout().
Module boundary: linebreak.ts pure leaf. Failure modes mapped to existing outcome kinds.
ENGINE_VERSION bump required. measure()-no-fallback asymmetry registered (→ F4).

## P11-A05 — acceptance battery spec

23-it battery spec with **measured ground truth** (سلام=35, سلام\u200Bعليكم=74=سلامعليكم ≠
سلام عليكم=81, ٥\u00A0كجم=45=٥ كجم, ا×8=40 …) + corpus delta (T2-27..30, T3-16..25) +
affected-entries enumeration (**T3-09/T3-10 re-base required** — emergency makes graphemes
fit, killing spill pins; box 40→12) + integration needs. Decisions D1 (emergency×kinsoku) and
D2 (shrink-first) specified as test-enforceable contracts. Battery landed as 28 its after
main-agent semantic finalization (N/X1/C-EM4 adjusted to the honest-flag semantics).

## P11-A06 — letterSpacing + metrics design

**Semantics: em fraction of fontSize** (codebase consistency with lineHeight; autofit
correctness — tracking ratio size-invariant; CSS parity). **Trailing spacing NOT included —
CSS Text 3 §7.2 conformant** ("applying to the trailing edge is incorrect"). **Cluster
boundaries only** (marks share clusters → never detach; lam-alef one unit; Cf-transparency
guard). Closed form: `Σ widths + lsPx×(C−1)` — identical in measure and layoutLine. Arabic
verdict: consume as-is + advisory (SFX lettering uses spaced Arabic; auto-zero would re-kill
the field). Site census: measure/tryWrap/layoutLine must consume now; export/effects inherit;
**zenithAgent W3 = convergence target** (kills the 1.6 hardcode); regionOps post-convergence
production-dead. Gate: [−0.25, 4] named constants + fits() mw>0 belt. lineHeight census for
Phase 12 (4 sites — one killed by P11 convergence).

## P11-A07 — risk/pins/performance census

Pins table: **every space-delimited pin provably behavior-identical** under UAX#14 (probe-
verified incl. the U+066B numeric case); only guaranteed edits = 2 version literals + T3-09/10.
Corpus digest safety verified (in-memory d1==d2 only). **Perf measured**: shaper ~30µs fixed +
0.8µs/char; typical bubble 98 measures/7ms; **adversarial 10K-alternating-ZWSP would be
10-15×→minutes under substring-per-extension** — bounded by fragment-memo + single-fragment
fast path + lazy fallback (A04 optimizations alone insufficient). Lint/esbuild verdict:
ESM-no-TLA bundles cleanly, **zero config edits** (contrast harfbuzzjs TLA externalized).
Agent-path: zero persisted-fontSize pins exist (convergence is test-free → new pin required).
Security: sanitize+classify gate lone surrogates/controls before the breaker; lib probed on
hostile inputs — deterministic. Risk register R1-R8 (R1 overflow-vs-emergency → resolved by
independent flag + re-base; R2 → linear memo).

---

## Verification panel (post-implementation)

## P11-A08 — functional QA: PASS-WITH-CONDITIONS → conditions applied

4 files/61 its green; full 452 at review time. **Mutation teeth**: 5/6 killed with precise
assertions (ZWJ-compensation removal → V2; ZWSP-consumption removal → Z1; NBSP-filter removal
→ N; shrink-first violation → AF-2; version revert → VER×3). **FINDING (fixed pre-commit)**:
mutation e (measure's lsEm term) survived → wrap-decision-under-letterSpacing test added
('سلام عليكم' @90 + ls 0.1 → 2 lines, no overflow). Correctness cross-checks (i)-(iv) all
verified by trace + probes. Perf: typical 3.1ms; adversarial 7,500-char 2,455-opportunity
input **245.5ms**. A-B-A′ full-JSON determinism true.

## P11-A09 — code review: PASS-WITH-CONDITIONS → conditions applied

**F1 MEDIUM (fixed)**: trailing mandatory separator ('أ\n') leaked into line text → gid-0 tofu
(computeBreaks filtered position===len losing the trailing-BK break) — fixed by keeping the
len-position required break iff text[len−1] ∈ {\n, U+2028, U+2029} → trailing empty paragraph
( old split parity) + M2b regression pin. F2 LOW (fixed): lam-alef with intervening mark
('لَا') escaped the |Δc|===1 check → LAM_MARKS_ALEF slice pattern. F3 LOW (fixed): junction
lsPx now attributed to the previous run's last-glyph advance (Σ advance = width exactly).
F5 INFO (fixed): orphaned comment merged. F4 INFO (registered → 12/13): measure() primary-font
vs layoutLine fallback width divergence under tofu rescue (pre-existing). F6/F7/F8 INFO
accepted. (a)-(h) all verified with evidence: step-back loop provably terminates; atom cache
call-local; paragraph traces ('أ\n\nب' → [0,2,3] ✓); measure↔layoutLine parity ±0.01px across
30 combos; lam-alef walk ('سلام' 2 boundaries ✓, 'عل ا' no false suppression ✓); agent
history/notes consumers intact; compensation rule sot/eot-safe + never suppresses mandatory
breaks; TextLayerSpec widening breaks nothing (typecheck + both constructors pass full style).
Hygiene: 0 errors; +2 warnings both the accepted `as any` test-scaffolding class. Hostile
inputs: no crash/hang (worst 9.1ms).

## P11-A10 — Arabic typography & conformance QA: PASS

**Conformance 40/40** hand-derived vectors (LB2-LB31 coverage incl. LB15c/15d from official
vectors). **LineBreakTest.txt FULL file: 19,346/19,346 = 100.00%** (not a sample); zero
mismatches; ZWJ-compensation-attributable = 0 (file has no mid-string `200D ÷` — data-verified).
Typography sweeps (real engine, Naskh): kinsoku 179 lines 0 violations; harakat integrity 83
line-checks 0 violations (marks never orphaned, absCluster in-line, exact slices); ZWSP
reshaping gid-proof (72 vs 77); emergency quality — greedy maximality + orphan-unavoidability
proven width-wise; mixed-direction segments single-direction + x-monotonic + numeric glue.
**Acceptance #10 verdict: evidence-backed ✓ on all four criteria** (grapheme/punctuation/
long words/mixed). Non-blocking gaps noted: multi-line ls≠0 probe (now covered by the A08-e
fix test), kashida/justify deferred 12, no hanging punctuation (adequate for centered bubbles).
