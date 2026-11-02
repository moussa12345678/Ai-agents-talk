# STAGE 04 — PREREQUISITES AND DEPENDENCIES (PHASE 01)

**ZENITH AI MANGA STUDIO — Arabic RTL Typesetting Engine (Stage 4 of 8)**
Baseline `main @ 5f3f0e5` · Branch `stage-4/arabic-rtl-typesetting` · Compiled 2026-11-02.

## 1. Verified prerequisites (gate items of the stage brief, section 3)

| # | Prerequisite | Status | Evidence |
|---|---|---|---|
| 1 | Remote repository state known | ✅ VERIFIED | Private repo, `main @ 5f3f0e5`, clean clone, `git fsck` clean, 203 tracked files, token zero-residue verified |
| 2 | Previous audit PR status | ✅ VERIFIED | PR #2 MERGED 2026-11-01T22:12:22Z; PR #3 (gate-closure) MERGED 2026-11-02T14:44:35Z; zero open PRs (`gh-api/prs.json`) |
| 3 | Last accepted baseline commit identified | ✅ VERIFIED | `5f3f0e5` — owner-merged, CI Linux #37 + Windows #17 green at that SHA |
| 4 | Layer-3 state & translation-engine outputs | ✅ VERIFIED (INCOMPLETE STAGE) | Only P01 docs on `layer-3/cloud-arabic-translation @ a2f9fe8`, unmerged; no translation execution code |
| 5 | Data contracts produced by translation | ⚠️ PARTIAL — planned only | Layer-3 P01 freeze: 4 styles (Fluent Modern default), 8 text types mapped 1:1 to `RegionType`, 1–2 alternatives/segment, QA states, speaker style inheritance planned in L3-Phase-13. Code today: `translations` table + `contextEngine.ts` prompt/context seed |
| 6 | Clear intake interface for translated text | ❌ GAP → Stage-4 Phase 05 | No typed intake interface exists; pipeline step hardcodes style/font (runtime.ts:442–485) |
| 7 | Editing-Only Mode works independently | ✅ VERIFIED | `MODE_A_NO_AI` (runtime.ts:55–57), per-step guards, agent refusal (zenithAgent.ts:376–378), 8 pure-local IPC channels, integration test with gateway spy: 0 calls, empty `api_usage` (P01-A10 re-derived) |
| 8 | Current Bidi engine examined | ✅ AUDITED | `bidi.ts` 147 L, UAX#9-lite; PL3-092/093 fixes present (bidi.ts:34–42, 71–78); gaps S4-009 |
| 9 | Current HarfBuzz integration examined | ✅ AUDITED | `shaping.ts` 143 L; lazy WASM, pooled buffer (PL3-176 verified), clusters run-relative; gaps S4-002/005 |
| 10 | Current Text layout examined | ✅ AUDITED | `layout.ts` 203 L; shaped-truth wrap + bounded autofit; gaps S4-007/011/013 |
| 11 | Rendering pipeline examined | ✅ AUDITED | Preview = DOM/CSS Chromium (no canvas); export = HB→SVG→sharp; S4-001 CRITICAL parity gap |
| 12 | Export pipeline examined | ✅ AUDITED | 6 formats real; PL3-094/145 fixes verified; effects unrendered (S4-010) |
| 13 | Tests & golden corpus examined | ✅ REPLAYED GREEN | 242/242 (29 files) ×2 independent runs; corpus 39 entries deterministic ×2 |

**Gate conclusion: PREREQUISITES SATISFIED WITH DOCUMENTED LIMITATIONS** — items 5/6 are contract gaps
that Stage 4 itself owns (FR-T4-018), not blockers.

## 2. Dependency posture

### 2.1 On Stage 3 (translation engine) — **NO runtime dependency**

Layer 3 is 1/22 phases complete. Per the stage brief: analysis, contract design and dependency discovery
are allowed; **claiming integration with an incomplete stage or building on unstable dependencies is
forbidden**. Concretely for Stage 4:

- Stage 4 defines a **typed intake contract** (Phase 05) for translated segments and implements it
  against fixtures — independent of Layer-3 runtime.
- The contract stays compatible with Layer-3 P01 planned output (styles/text types/alternatives/QA
  states) so Layer 3 can wire in later without Stage-4 changes.
- No Stage-4 code may import or await translation execution (it does not exist), and Mode A isolation
  must remain provable (regression test `editing-only-flow.test.ts` stays green).

### 2.2 Existing runtime dependencies (all current, no additions needed so far)

| Dependency | Version | Role in Stage 4 | Notes |
|---|---|---|---|
| harfbuzzjs | 1.6.4 | Shaping core (WASM) | ESM + TLA; bundled external via `__zenithDynamicImport` (build.mjs:21–24); main-process only |
| sharp (libvips) | 0.35.5 | Rasterization/composite of shaped SVG → PNG/JPG | LGPL-3.0 erratum on file (pre-layer-3 legal docs) |
| ag-psd / pdf-lib / fflate | 34.1 / 1.17.1 / 0.8.3 | PSD / PDF / CBZ-ZIP export | PDF text is raster today (no embedded font program) |
| better-sqlite3 | 13.0.3 | Persistence (`text_blocks`, `regions`, `bubbles`, `history`, `font_profiles`) | `font_profiles` currently unused by code |
| Electron / Node | 45 / ≥22 (sandbox: 24.22.1) | Runtime | `Intl.Segmenter` available for grapheme segmentation (zero-dep option, P01-A03 recommendation) |

**New-dependency policy (frozen):** none added without a documented decision (license + necessity).
Current candidates under study for Phase 04/05: none required — `Intl.Segmenter` covers graphemes;
HarfBuzz covers shaping. Font enumeration options to be decided in Phase 10 (Electron/Chromium APIs vs
bundled-only registry).

### 2.3 Fonts (licensing verified before any bundling)

- Bundled & licensed: `resources/fonts/NotoNaskhArabic-VF.ttf` (307,592 B) and `NotoSansArabic-VF.ttf`
  (844,676 B), both full OFL-1.1 texts on file (`OFL-Naskh.txt`, `OFL-Sans.txt`); packaged by
  electron-builder.yml; OFL verified via fontTools name tables in pre-layer-3 P19-08.
- Named in docs but **not bundled**: Amiri, Cairo, Tajawal (all recorded as OFL candidates in
  pre-layer-3 phase-19; must NOT ship until per-font verification incl. reserved-name/subset rules).
- Stage-4 brief mentions "Abdo Free"/"Felfel": **zero hits in repo/docs** — status unknown, license
  unverified → forbidden to bundle until verified (Phase 10 maintains the inventory).
- UI currently offers 3 unshipped families (PropertiesPanel.tsx:5) — cosmetic only today; Phase 10
  resolves (ship or remove from list).

### 2.4 Technical prerequisites inside the repo (verified present)

- Typed IPC contract (`src/shared/contracts/ipc.ts`, `ZenithApi`) — Stage 4 extends, never bypasses.
- 6-engine dispatch (`engineDispatch.ts`) with textOps/regionOps/effects already wired to IPC + agent
  intents (`typeset`, `apply-font`, `fix-formatting`, `bubble-fit`).
- `TextLayoutEngine` + `layoutToSvg` reused by export service — the seam where parity work happens.
- CommandStack (200-deep, per-page) + `history` table — substrate for undo coalescing.
- Test infrastructure: vitest 5, 29 files, `fileParallelism:false`, corpus fixtures, determinism
  enforcement (double-run digest equality).

## 3. Risks and assumptions (carried forward)

1. **S4-001 dual-engine parity** is the largest architectural risk — the preview/export unification
   decision is the first Phase-05 design item (options: route preview through main-process renderer
   output, or replicate HB layout in canvas with shared geometry).
2. Layer-3 contracts are *planned*; if Layer 3 changes them later, Stage-4's intake contract needs a
   compatibility check (documented in Phase 05, re-checked at Phase 22).
3. Windows-specific rendering differences (font rendering, DPI) cannot be executed in this Linux sandbox
   — Windows CI (existing workflow) is the verification channel; claims stay within CI-provable scope.
4. Performance numbers must be measured, not assumed (NFR-T4-003): pre-layer-3 stress data (hb.Buffer
   ratchet fixed; 2000–3000 layers → SIGKILL under RSS cap) is the only existing baseline and will be
   re-measured in Phase 21.
5. Assumption (verified today, re-verify at Phase 22): the 242-test baseline remains green at every
   Stage-4 commit — CI is the arbiter, and no test may be deleted to pass.
