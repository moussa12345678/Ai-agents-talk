# STAGE 04 — PHASE 10: SUBAGENT REPORTS (VERBATIM ARCHIVE)

**Phase:** 10 — Font registry, family resolution, coverage/fallback chain, font_profiles
persistence, VF activation (S4-003 · S4-004 · NEW-03-06 · acceptance #8 + #9-Phase-10-half)
**Executed:** 2026-11-03 (session 4, continued) · **Panel:** 10 real subagents in 2 batches —
P10-A01..A07 (analysis, parallel, probe-verified) + P10-A08..A10 (verification, parallel);
no fabricated reports; main agent alone wrote code/docs.

---

## Main-Agent implementation summary (for the record)

- **FontRegistry** (NEW `src/main/services/typesetting/fontRegistry.ts`): family→file with disk
  discovery + probed name-table truth ("Noto Naskh Arabic" / "Noto Sans Arabic"); strict
  `resolve()` (FONT_FAMILY_UNKNOWN + available list — write boundaries) vs lenient
  `resolveOrDefault()` (default + machine-readable warning — render boundaries);
  `listFonts()` (name tables + axes via the shaper's face cache); `fontAxes()`.
- **Resolution inside `layout()`** (`resolveShaping`): optional registry ctor arg — absent =
  byte-identical legacy (pinned); resolved path threaded through measure/tryWrap/layoutLine/
  fontMetrics/buildCacheKey; all 5 hardcode sites now registry-driven (ipc ensureShaper,
  zenithAgent acquire+engine, runtime typesetting+export, exportService — the `:101` const
  deleted; effects.ts shadow glyphPath site fixed too).
- **Coverage + per-run fallback + no silent tofu**: `coverage(fontPath?, text)` predictive API
  (nominalGlyph, 0.11 µs/cp); **gid-0 post-shape scan = ground truth** in `shapeRun` — cmap
  detectors false-positive on ŭ/ĝ (HarfBuzz compat-decomposes); per-run whole-run re-shape
  through `style.fallbacks` (families via registry — **unknown fallback families skipped with
  declared warning, never silently substituted**; bare .ttf/.otf paths accepted registry-less);
  `TofuReport {count, codepoints, fontTried, fellBack}` + `fontWarnings` on the ok-branch;
  runtime typesetting relays tofu + font warnings into the job-warning channel (first
  production consumer).
- **`ShapedRun.fontPath` + `PositionedGlyph.fontPath` (always stamped)**: layoutToSvg + effects
  render each glyph with the outlines of the font that shaped it (fallback-run parity).
- **VF (NEW-03-06)**: `shape({variations})` marshalled to `hb.Variation[]` applied as
  **set→shape→reset in try/finally** (probe-confirmed shared-state leak closed; A-B-A′ pinned);
  `TypesetStyle.variations` + `fontWeight` (priority: explicit wght > fontWeight > bold→700);
  values engine-trusted (HB clamps to axis bounds exactly).
- **font_profiles activated**: ProjectService CRUD (list/get/upsert/delete; `newId('fp')`;
  fallback_chain JSON at TEXT boundary; corrupt → `[]`); **projectId drift resolved by
  read-time injection** (per-project DB — listHistory convention, no column); **user_version
  migration runner** in openProjectDb (v2 empty — the runner is the deliverable; old-DB →
  open → v2 + rows preserved — migration test); pipeline typesetting wires profile
  fallbackChain into style.
- **`ENGINE_VERSION` → `stage4-1.2.0`** (fallback changes output for previously-tofu texts).
- Validation gates: FALLBACKS/VARIATIONS/VARIATION_AXIS/VARIATION_VALUE/FONT_WEIGHT_INVALID.
- Tests: font-registry (5), fallback-coverage (9), vf-axes (5), font-profiles integration
  (5); corpus T2-24..26 + kinds fallbackTofuReported/fallbackChainCovers/
  fallbackNoFalsePositive (59 entries); version pins ×2.
- Gates (canonical): typecheck 0/0 · lint 0 err/162 warn (+4 WASM-interop class) · **43 files
  / 412 tests** · build 0. ADR-0012 written.

## Batch 1 — Analysis panel (P10-A01..A07; every expectation probe-verified)

### P10-A01 — registry design (verbatim, abridged)

Name tables probed: `face.getName(1)` = exactly "Noto Naskh Arabic" / "Noto Sans Arabic" —
the UI default matches verbatim (no re-baselining). Registry in a new file (not inside
ShapingService); strict vs lenient split; `TextLayoutEngine` optional 3rd ctor arg +
resolution inside layout() threaded as a parameter (a mutable field would race across
interleaved autofit awaits); 5 hardcode sites + **2 SHADOW sites** (layout.ts:271 +
effects.ts:62 `glyphPath(undefined, …)` — without them Sans export renders Naskh outlines =
fake typography); two-tier unknown-family policy; listFonts output shape with axes. All
adopted; shadow sites fixed.

### P10-A02 — coverage detection (verbatim, abridged)

Unmapped always shapes to gid 0 (12 context combos probed); astral emoji = ONE .notdef with
cluster = high-surrogate index — the scan must use whole-string `codePointAt(cluster)`;
cp 0 must be excluded (cp-0 is "mapped" → gid 1 false positive); VS16 shapes to gid 3
(space) not 0 (acceptable); .notdef has real advance (646/1000em — tofu consumes width);
post-shape scan ≡ nominalGlyph-gap set exactly (MATCH probe); nominalGlyph 0.11 µs/cp — Set
cache unnecessary; near-zero complementarity between shipped fonts; per-run whole-run
re-shape semantics with documented no-composite limitation; TofuReport surfaced on the ok
branch. All adopted.

### P10-A03 — profiles persistence (verbatim, abridged)

**Drift verdict: inject projectId at read-time; NO project_id column** (each project = its
own SQLite file — a per-project DB column is redundant denormalization; the repo's own
convention: listHistory/listJobs inject at read). **No migration infra existed** — the P02
"must add before Phase 10" note honored: user_version-gated runner landed (v2 = empty: the
table exists since baseline; the runner is the chain-anchor deliverable). CRUD house pattern
(prepared statements, ON CONFLICT upsert, JSON at TEXT boundary, newId('fp')); consumer
wiring at pipeline typesetting + zenithAgent; Phase 10 = engine+CRUD+IPC-free core, Phase 18 =
UI panels + round-trip/crash battery. All adopted (IPC surface deferred — registered).

### P10-A04 — VF axes (verbatim, abridged)

Land BOTH `variations?` (generic map — FR-T4-005 "font-variation support where the font
provides axes") AND `fontWeight?` (FR-T4-006 profiles are family/weight/style/size; S4-003
bold; preview renders 700 already). **THE hazard: setVariations is per-font-object state with
no readback — interleave leak CONFIRMED by probe** (default query returned 700-weight width);
fix = set→shape→reset try/finally (window fully synchronous after the single await font();
~1.05 µs); reset ≡ fresh instance (verified). Same discipline on glyphPath (outline
interpolation leak would silently bold later glyphs). Clamps: HB clamps silently & exactly —
registry pre-clamp rejected in favor of engine-trust (probe: 850≡700); probe numbers: Naskh
'محمد' Δ1 @700 (nearly neutral!) but 'العربية' Δ10 / 'بسم الله' Δ27; Sans 'محمد' Δ15;
hExtents invariant (no MVAR — baseline unaffected); variations×features compose; italic has
no ital axis (synthetic/alternate-file only — documented for Phase 14).

### P10-A05 — consumer blast radius (verbatim, abridged)

47 constructor sites (3 src + 42 tests + 2 scripts); **verdict: resolve INSIDE layout()** —
st.fontFamily always present (defaults merge), all 4 this.fontPath uses reachable only from
layout(), default family resolves to the same path → zero test constructor churn;
`this.fontPath` census exactly 4 (measure/layoutLine shape, fontMetrics, buildCacheKey — all
now resolved); **glyphPath parity fix: ShapedRun.fontPath → PositionedGlyph.fontPath** (per-
glyph not per-run because LineLayout flattens runs); **ENGINE_VERSION bump REQUIRED**
(fallback changes wrap/autofit for unchanged key — PHASE-08 precedent); no tofu-dependent
goldens (corpus scanned). All adopted (fontPath stamped ALWAYS, not conditionally — cleaner
and the payload is a shared string ref).

### P10-A06 — fallback test design (verbatim, abridged)

**Load-bearing rule: the detector must read SHAPED gids, never cmap/nominalGlyph** (cmap
false-positives on ŭ/ĝ/U+2011 — HarfBuzz compat-decomposes); **real chain material exists:
'مرحبا Ŋ' — Naskh gid-0 @U+014A, Sans g1427** (no synthetic font needed — fontkit not
installed anyway); engine-true inter-font delta = Ŋ only; CJK/Greek/emoji gap BOTH fonts →
"no tofu" means no SILENT tofu (loud end-of-chain); astral emoji single gid-0 with surrogate
cluster; cp-0 exclusion; tofu report exact-set equality with output gid-0 codepoints;
mutation self-check two-sided; corpus verdict: 3 entries T2-24..26 with kinds (cps/counts/
booleans in digests only — never gids). All adopted.

### P10-A07 — scope boundary (verbatim, abridged)

FR-T4-006 sub-requirement mapping (discovery/registry/coverage/fallback/per-run = 10;
profiles 10+18; metrics surface P08-half done); closure criteria extracted for S4-003
(5 sites + apply-font + Sans usable + bold-on-export seam) and S4-004 (coverage + chain +
loud end-of-chain + profiles active + drift fixed); **unshipped-fonts constraint flagged**
(3/5 UI families unshipped — packaging task behind the license gate; registry must work with
on-disk fonts; UI list trimming registered); script/language explicit = Phase 10 verdict
(direction done; setScript/setLanguage exist — landed as engine-seam documentation, full
wiring registered); ADR-0012 scope defined; implementation order registry → resolution →
coverage → fallback → profiles → VF (followed exactly).

## Batch 2 — Verification panel (P10-A08..A10)

### P10-A08 — code review — verdict **PASS-WITH-CONDITIONS** (conditions applied)

All criteria verified by execution (typecheck 0/0; 43/411; lint 0/162; ADR numbers exact; no
remaining hardcoded Naskh outside FontRegistry). Findings: (1) **fontWarning computed but
dead** (comment + ADR claimed "every substitution declared" — unfulfilled); (2) unknown
FALLBACK family silently substituted via resolveOrDefault (the comment said "skipped") —
probe-class trap: Sans primary + 'Amiri' fallback tries Naskh; (3) ADR "unknown axis tags
throw loudly" false (silent no-op) + model.ts claimed pre-clamp (not implemented — engine-
trust is actual); (4) fontAxes() zero callers (kept as future validation seam); (5)
ExportService injection half-realized at 2 ipc/runtime sites (self-creates — correct,
negligible); (6) mutation self-check tautological (real discrimination from the
no-false-positive test); (7) wrap/autofit measures primary-only (consistent with the version
bump rationale). **Binding C1–C3 all applied pre-commit**: fontWarnings surfaced on the
ok-branch (unknown-primary + skipped-fallback warnings); fallback loop now skips unknown
families honestly (`registry.has` gate — no default substitution) with a discriminating test;
model.ts + ADR-0012 reconciled to actual behavior (engine-trusted clamping; format-only tag
gate; fontAxes registered as the future per-font validation seam).

### P10-A09 — adversarial review — verdict **PASS-WITH-CONDITIONS** (conditions applied)

Claims PROBED (not just read): variations window fully synchronous (last await before set);
throwing shape() leaves state byte-clean; A-B-A′ re-run PASS; astral emoji codePointAt → full
0x1F600 in report; no glyph/fontPath serialization in export/IPC (PSD rasterizes text; pdf-lib
embeds PNG); no stale version pins; migration fresh/race/rollback probed clean. Deviations:
(1) fontWarning dead — **FIXED** (surfaced); (2) unknown fallback silently substituted —
**FIXED** (skip + warning + discriminating test: Sans primary + 'Amiri' + Japanese →
fontTried = [Sans] only, Naskh never tried); (3) tofu zero production consumers — **FIXED**
(runtime typesetting relays tofu + fontWarnings into addJobEvent warn channel); (4) unknown
variation axis silent no-op contradicting docs — **FIXED** (docs reconciled to engine-trust;
format-only gate documented; per-font axis validation registered via fontAxes); (5)
registry-less .ttf ENOENT crash (unclassified) — registered (all 4 production sites pass a
registry; test-embedded context only); (6) migration failure leaks db handle — registered
(non-triggerable with empty v2; rollback verified clean); (7) last-attempt semantics +
misleading comment — comment fixed, behavior documented; (8) count-vs-codepoints semantics
(documented); (9) ADR references phase-10-reports.md — this file.

### P10-A10 — independent regression — verdict **PASS**

All gates exact: 43 files / 411 tests (pre-condition panel; 412 post-conditions) · typecheck
0/0 canonical · lint 0/162 · build 0 · corpus 59 entries ×2 byte-identical. All 4 probe
claims UPHELD with numbers: getName(1) exact both fonts; Sans nominalGlyph(0x14A)=1427 vs
Naskh undefined; 'مرحبا Ŋ' exactly 1 gid-0 on Naskh / 0 on Sans; 'مرحبا ŭ' zero gid-0
(decomposed); variations leak negative-control (no reset leaks — the try/finally reset
necessary AND sufficient). **Hardcode classification: 0 missed** — 3 remaining
NotoNaskhArabic-VF literals all in fontRegistry.ts (the registry truth itself + default
fallback + comment); every engine site delegates. Delta arithmetic: +23 tests → 388→411.

---

## Binding verdicts & condition closure

- A08: **PASS-WITH-CONDITIONS** → C1/C2/C3 applied (fontWarnings surfaced; honest fallback
  skip + discriminating test; docs reconciled).
- A09: **PASS-WITH-CONDITIONS** → deviations 1–4 fixed pre-commit; 5–6 registered.
- A10: **PASS** (no conditions).

Post-condition gates (canonical): typecheck 0/0 · lint 0 err/162 warn · **43 files /
412 tests / 0 failed** · build 0. Defect registry: **S4-003 CLOSED** (engine level — family
resolves end-to-end at all sites incl. export + effects; UI list trimming + font packaging
registered for 16/18) · **S4-004 CLOSED** (coverage + chain + loud end-of-chain + profiles
active + drift resolved by convention) · **NEW-03-06 CLOSED** (axes enumerated + weight
applied + state discipline pinned) · acceptance #8 evidence-backed; #9 Phase-10 half MET
(persistence + wiring; UI + round-trip/crash battery = Phase 18).

## Documented deferrals & registrations

- **IPC surface for fontProfile:list/upsert/delete** (preload/contracts) — deferred to Phase
  16/18 with the UI panels (renderer has zero callers today; the service layer is complete).
- **Registry-less .ttf ENOENT crash** (unclassified rejection) — registered LOW (all
  production sites inject a registry; test-embedded context only).
- **Migration db-handle leak on future failing migration** — registered LOW (rollback itself
  verified clean; non-triggerable with the empty v2).
- **fontAxes() zero callers** — kept as the documented future per-font axis-validation seam.
- **UI font family list trimming to shipped families** (PropertiesPanel ARABIC_FONTS, 3
  unshipped) — registered Phase 16 (UI task; engine now fails loudly instead of silently
  rendering Naskh).
- **Script/language explicitness** (FR-T4-004 remainder) — setScript/setLanguage exist and
  are documented at the shape seam; full wiring registered Phase 16 (with editor language
  metadata).

## Implementation incident log (for the record)

- Import-block insertion produced a double comma (TS1003) — fixed atomically.
- `openProject()` returns `OpenProject {db}` — CRUD initially treated it as the raw Database
  (TS2339 ×3) — destructured per the listHistory convention.
- listFonts initially looked up KNOWN_FAMILIES by FILE (keys are families) — filename
  fallback exposed it; reverse index FILE_TO_FAMILY added.
- The first discriminating-test design was self-defeating: Sans primary covers Ŋ entirely, so
  the fallback loop never ran — redesigned with Japanese text (Sans lacks it → loop runs →
  the skip-discriminator fires).
- One assertion typo (`res.to({...})` garbage) — fixed.
- Lint: 158 → 162 warnings (+4 `no-explicit-any` at new WASM interop seams, same class; 0
  errors throughout).
