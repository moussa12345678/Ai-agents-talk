# STAGE 04 — PHASE 09: SUBAGENT REPORTS (VERBATIM ARCHIVE)

**Phase:** 09 — OpenType feature control: per-font query + apply kern/mark/mkmk (FR-T4-005 ·
acceptance #7) + S4-016 closure
**Executed:** 2026-11-03 (session 4, continued) · **Panel:** 10 real subagents in 2 batches —
P09-A01..A07 (analysis, parallel, probe-verified) + P09-A08..A10 (verification, parallel);
no fabricated reports; main agent alone wrote code/docs.

---

## Main-Agent implementation summary (for the record)

- **Query (NEW-03-05 detection half):** `ShapingService.fontFeatures(fontPath?) → {gsub, gpos}`
  (deduped `face.getTableFeatureTags` — Face, not Font) + `hasFeature(tag, table?)`.
- **Apply (NEW-03-05 control half):** `shape(text, {…, features?: ShapeFeatureSpec})` marshalled
  to `new hb.Feature(tag, value)` (the only form harfbuzzjs 1.6.4 accepts — plain objects throw
  `writeTo is not a function`); absent/empty → undefined → byte-identical default. **Loud tag
  validation in the marshalling** (throws on >4-char/non-ASCII/empty tags that harfbuzzjs would
  silently truncate — P09-A09 D4 fix).
- **Threading:** `TypesetStyle.features?: Record<string, number>` through layout → tryWrap →
  measure → layoutLine (autofit binary search sees the same feature geometry as final render);
  validation gates `FEATURES_INVALID` / `FEATURE_TAG_INVALID` / `FEATURE_VALUE_INVALID` (P05-A08
  letterSpacing pattern); no ENGINE_VERSION bump (features ride `...core` in buildCacheKey —
  default keys byte-identical).
- **S4-016 CLOSED:** single shared ShapingService — `PipelineRuntimeDeps.shaper:
  ShapingService | null` + `setShaper()` + explicit throws at shaper-consuming steps; ipc injects
  `ensureShaper()` into ZenithAgent (optional 6th ctor param, back-compatible); `null as any` and
  both `(pipelineRuntime as any).deps` casts removed; `ensureShaper` promise-memoized (A09-D2).
  Side effect: lint 161 → 158 warnings (3 `no-explicit-any` gone).
- **Tests:** NEW `feature-control.test.ts` (13 its — detection both fonts, mark/mkmk/rlig
  application with anti-vacuous pre-checks, kern Latin both fonts + linearity, **kern Arabic:
  Sans widens AND Naskh JSON-identical no-op (both truths pinned)**, default-invariance
  triple-equality, A-B-A′ pollution, pooled-buffer, loud-tag-throw, mutation self-check);
  text-model-validation +1 (features gates); corpus T2-21..23 with `features?` field + 3 kinds
  (`featureToggleMark`/`featureToggleRlig`/`featureToggleKern`), 53→56 entries.
- Gates (canonical `npm run typecheck` both configs): 0/0 · lint 0 err/158 warn · **39 files /
  388 tests** · build 0. ADR-0011 written.

## Batch 1 — Analysis panel (P09-A01..A07; every expectation probe-verified before design)

### P09-A01 — harfbuzzjs feature API forensics (verbatim, abridged)

`hb.shape(font, buf, features?)` accepts ONLY `hb.Feature[]` (plain `{tag,value}` throws —
source-verified marshalling `features.forEach(f => f.writeTo(ptr))`); `new Feature(tag,
value=1, start, end)` + `Feature.fromString('-kern')`. Query on **Face**: Naskh GSUB 21 tags
(rlig×3, ccmp, fina, init, medi, liga, dlig, aalt, locl×7, ordn, pnum, rtlm, tnum), GPOS
[kern, mark, mkmk]; Sans same set (kern×3). getLanguageFeatureTags takes numeric indices;
arab default-langsys GPOS = [mark, mkmk] (kern is latn/grek/DFLT in Naskh but IS in Sans arab).
Defaults ON: ccmp/init/medi/fina/rlig/mark/mkmk/kern/tnum. Effects probed: mark=0 'مُ' → (0,0);
mkmk=0 'مُّ' stacked damma −64 → base slot −196; rlig=0 'لا' gids [10,71]→[9,70] width
518→465 (decomposed, joining survives); ccmp=0 un-decomposes dots; dlig=1 'الله' 4→2 glyphs;
pnum=1 proportional digits; aalt value = alternate index. Buffer has setScript/setLanguage
(locl verifiable via 'ur'). NOT available: hb.setLog (use buf.setMessageFunc /
shapeWithTrace), buffer getters, feature-name API, default-on/off query (empirical only).

### P09-A02 — integration design (verbatim, abridged)

Spec anchors: FR-T4-005 (per-font detection; apply kern/mark/mkmk/liga; yOffset honored; VF where
axes). Design: `TypesetStyle.features?: Record<string, number>` (P05 reserved-optional seam — NOT
TextStyle, the frozen 13-key row); ShapeFeatureSpec marshalling (defensive both hb.Feature and
plain forms); `fontFeatures()` + `hasFeature()`; features MUST enter cacheKey (rides `...core`);
validation gates FEATURE_TAG_INVALID/FEATURE_VALUE_INVALID (A02 codes, adopted). Consumer table:
layout.ts threading only; runtime/zenithAgent/exportService/ipc untouched (style flows; font
hardcode = S4-003 Phase 10). Boundary verdict: Phase 09 = NEW-03-05 features half; Phase 10 =
S4-003/S4-004 + font_profiles + coverage/fallback + VF activation (NEW-03-06) + `variations?`
out of shape opts this phase.

### P09-A03 — test battery design (verbatim, abridged)

14-assertion battery + mutation self-checks M1–M4 (ignored-features / state-leak / hardcoded
stub / empty-return), probe tables for every expectation (@100px Naskh/Sans). Key cautions
adopted: mark=0 on stacked marks leaves residual offsets via live mkmk — use single-mark text;
Sans kasratan y already 0 (pre-check `||`); corpus-vs-unit split 80/20 (corpus gets relational
toggles, unit gets detection/policy/mutation); kern threshold ≥ sizePx×0.05 with 4–5× measured
headroom.

### P09-A04 — kerning ground truth (verbatim, abridged)

**Kerning exists in both fonts for Latin** (Naskh AV +80 font units, AVAV +240, ATATA +280;
Sans AV +40, ATATA +280); **Sans additionally has real Arabic kerning** (ر/ز + followers: را
+25, رس −30, رمضان +40, زهرة +80 — 28 pairs); **Naskh Arabic kerning verified zero** (0/1936
pairs — the task brief's Arabic battery would have produced a FALSE "kern no-op everywhere"
conclusion). mark/mkmk big deterministic effects (offset zeroing; stack collapse Δ132/Δ200).
Toggle reaches HarfBuzz (full glyph JSON differs); partial-range scoping works. Hazards:
referenceTable returns a LIVE heap view (detaches to zeros after heap growth — copy before
parsing); getFeatureLookups takes the index in the tags array.

### P09-A05 — corpus integration (verbatim, abridged)

Decision: extend corpus (feature effects = deterministic font-truths, same class as P08 lam-alef
entries; a future engine regression hard-disabling mark must fail corpus, not only unit tests).
3 entries T2-21..23 + optional `features?` T2Entry field + 3 switch cases (exact code provided —
adopted nearly verbatim; kern fixture switched 'To'→'AVATAR' for a 5× margin). Gate arithmetic:
tier2 20→23, total 53→56, per-pass ticks 194→212 (≥200 floor becomes honest per-run).
Prerequisite noted: shape() had no features param (engine delta ≈3 lines — landed).

### P09-A06 — blast radius (verbatim, abridged)

shape() call sites all object literals (optional param safe); mocks: p23 Proxy over real shaper
(pass-through), p20/l2 structural casts ignoring args — all safe; no mock-driven layout test.
TypesetStyle flows via spreads everywhere (features round-trips from DB rows for free — no
writer yet). buildCacheKey quote-analysis: leave features in `...core` (JSON.stringify drops
undefined → default byte-identical). **ENGINE_VERSION: NO bump** (default path bit-identical;
cacheKey differentiates via styleHash; nothing persists keys). Files to touch: shaping.ts +
model.ts + layout.ts (+tests only).

### P09-A07 — acceptance mapping (verbatim, abridged)

FR-T4 mapping table: 001 shaping DONE P08; 004 script/language-explicit = PHASE 09 scope
(NEW-03-05); 005 query+apply = PHASE 09 (matrix #7), VF → Phase 10 (NEW-03-06); 006 fonts =
Phase 10; 008 letterSpacing = Phase 11/12 (NOT 09 — confirmed); 016 caches Phase 18.
letterSpacing verdict: must NOT be absorbed by 09. Flags: (a) NEW-03-08 stray "09" in Sources
(rotation → 14/17, not 09); (b) **S4-016 feeds 08 but P08 didn't close — Phase 09 must close or
re-register (CLOSED this phase)**; (c) ADR-0009's two Phase-09-gated chores (bidi-parity.test.ts
deletion "after PHASE 09 visual sign-off"; resolveW1Classes cleanup) — deferral documented below;
(d) progress-ledger table rows 07/08 stale. ADR-0011 recommended (marshalling footguns +
default-invariance policy + cacheKey decision) — written. #7→MET evidence set defined (query both
fonts + apply differentials + default-invariance + honest per-font matrix + NEW-03-05 closure).

## Batch 2 — Verification panel (P09-A08..A10)

### P09-A08 — code review — verdict **FAIL → fixed → PASS**

Found the changeset's **canonical typecheck gate RED (19–22 errors)** while ADR-0011 claimed
0/0: (1) the 3 FEATURES_* codes never added to the `ValidationIssueCode` union (TS2322 ×3 +
cascades); (2) removing `as any` exposed `PipelineRuntime.deps` **private** (TS2341 ×2 at
ipc.ts:410/424); (3) `byGid` param typed `{gid:number}` dropping xOffset/yOffset (TS2339 ×10).
MAJOR: ADR-0011's "malformed tag throws loudly" was FALSE (`new hb.Feature` never throws;
harfbuzzjs `hb_tag()` truncates >4 chars and masks non-ASCII → silent no-op). MINOR: ADR
referenced phase-09-reports.md before it existed. All behavioral criteria verified correct
(marshalling/threading/validation/S4-016/ADR numbers/test quality) — every ADR probe number
re-verified by direct measurement. **All binding conditions applied pre-commit**: union codes
added; `setShaper()` accessor (deps stays private); `byGid` retyped `ShapedRun`; **loud tag
validation added in the marshalling** (makes the ADR claim true; rejects-toThrow test added);
phase-09-reports.md written (this file); ADR-0011 gate line corrected with the process note
(bare `npx tsc --noEmit` ≠ project gate; CI runs `npm run typecheck`).

### P09-A09 — adversarial review — verdict **FAIL (D1 blocker) → fixed → PASS-WITH-CONDITIONS**

D1 = the typecheck gate (same as A08 finding 1; independently derived, 19 errors enumerated).
Pre-commit-binding, applied. Register-for-later (applied/registered): **D2** ensureShaper not
concurrency-memoized (narrow duplicate-instance race, now 3 callers) → **FIXED pre-commit**
(promise memoization — cheap); **D3** bubble-fit measure/render feature divergence (raw shape()
without block.style.features while writing fitted fontSize into that style — the exact class
layout.ts's threading fixes for autofit) → registered for Phase 16/17 (must thread before UI
wiring); **D4** silent no-op tag marshalling at HB layer (probe: 'toolongtag'→'tool', ''→0x0,
'KERN' case-sensitive; trailing space 'kern ' SAFE and effective; duplicate Array tags
later-wins) → **FIXED pre-commit** (loud tag validation + test; 'kern ' stays valid per regex);
**D5** TextLayerSpec.style inline type lacks features (typing seam; runtime flow works via
spread) → registered Phase 17. Verified sound: A-B-A′ pollution (pooled buffer safe), corpus
teeth ('AVATAR'@24 Δ=6px vs threshold 1.2 = 5× margin; anti-vacuous guards), S4-016 closure
(agent tests 4-arg compatible, 20/20), cacheKey non-bump reasoning (absent ≡ pre-phase key
byte-identical; set → different; no persistence).

### P09-A10 — independent regression — verdict **PASS**

All 7 gates + 6 probe claims upheld with exact numbers (39/387 pre-fix; Naskh GPOS exactly
{kern,mark,mkmk}; mark zeroing both fonts; AVATAR Δ28/Δ22 px @100; رمضان Sans Δ4px + Naskh
JSON-identical; rlig [10,71]→[9,70] 52→46). Delta arithmetic verified 374→387. Zero `as any`
at shaper sites (6 remaining elsewhere are DB/archive sites); exactly 1 ShapingService.create
in zenithAgent (acquireShaper fallback); ENGINE_VERSION still stage4-1.1.0. (Ran before the
A08/A09 typecheck findings surfaced; re-verified post-fix by main agent: 39/388, typecheck 0/0
canonical, lint 158, build ✓.)

---

## Binding verdicts & condition closure

- A08: **FAIL → all conditions applied → PASS** (typecheck union/accessor/retype; loud-tag
  validation making the ADR honest; reports file; ADR corrections).
- A09: **FAIL (D1) → D1+D2+D4 applied → PASS** (D3/D5 registered with phase owners).
- A10: **PASS** (pre-fix run; post-fix numbers re-confirmed).

Post-fix gates (canonical): `npm run typecheck` (node+web) 0/0 · lint 0 err/158 warn (improved
from 161) · **39 files / 388 tests / 0 failed** · build 0. Defect registry: **NEW-03-05 features
half CLOSED** (query+apply+marshalling+validation; script/language-explicit remains — see
deferred) · **S4-016 CLOSED** (casts, duplicate instance, memoized race; setScale latent hazard
materially reduced by P08's load-time capture — future direct hExtents callers registered) ·
VF (NEW-03-06) → Phase 10 · D3/D5 → Phases 16/17.

## Documented deferrals (A07 flags)

- **ADR-0009 chore 1** — delete `bidi-parity.test.ts` "after PHASE 09 visual sign-off": the
  gating event is *visual* sign-off which belongs to the preview/export parity phases (17/19);
  no visual sign-off occurs in 09. **Deferred to Phase 17** with this note as the trigger.
- **ADR-0009 chore 2** — `resolveW1Classes` cleanup "post-PHASE 09": zero production consumers,
  but it is a coherent domain-layer utility with a dedicated test net; deletion saves nothing
  and the unicode layer stays coherent with it. **Kept, re-classified as permanent domain
  utility** (not dead code — its tests are the W1 spec pins).
- **NEW-03-08** stray "09" in Sources: rotation is FR-T4-010/014 → feeds 14/17 (P03-A09-D09);
  clarified in registry, not absorbed by this phase.

## Implementation incident log (for the record)

- MultiEdit partial-application produced duplicated blocks in shaping.ts (atomicity illusion) —
  detected by rg count, deduplicated by exact-block replacement before any test run.
- Indentation substring trap: the 8-space shaper-create line is a suffix-substring of the
  10-space line (s.count counted 2) — replaced longest-first.
- **The main agent ran the WRONG typecheck command** (`npx tsc --noEmit` — default tsconfig,
  different includes) while the canonical gate is `npm run typecheck` (tsconfig.node +
  tsconfig.web, and CI runs it). The verification panel caught the 19 resulting errors BEFORE
  push. Process rule recorded in ADR-0011: bare tsc is not the gate.
