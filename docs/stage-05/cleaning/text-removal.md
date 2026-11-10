# Text Removal Engine — STAGE 05 · PHASE 10 (FR-T5-001 · acceptance-matrix row 10)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine.** Landed 2026-11-11 by the Phase-10 panel (10 real Task-tool subagents I01..I10 in four waves + Main-Agent central verification, adjudications 10-1..10-24, sole committer). Verbatim panel archive: `../agents/phase-10-reports.md`.

**Row mandate (quoted):** "Text removal works | golden corpus categories 6–9, 18–19 + regression | `cleaning/text-removal.md` + visual evidence" (`../acceptance-matrix.md:19`). **FR-T5-001 (quoted):** "consume Region geometry (bbox today; polygon when produced) + masks; support all 8 RegionTypes; undoable and re-executable; never touch locked/protected regions without explicit user action" (`../requirements-freeze.md:46`). Scope A adds: dialogue, narration, captions, SFX, vertical text, small text, multi-region, text on complex backgrounds — consuming existing Detection/OCR data when available; manual selection otherwise.

## 1. What landed

| Layer | File | Size | Role |
|---|---|---|---|
| Pure contract | `src/shared/cleaning/textRemoval.ts` | 462 L | TEXT_REMOVAL_ENGINE_VERSION=1 · 15 frozen bounds · fitBackgroundPlane (centered least-squares plane, 2-pass outlier rejection) · 10-code issue union + validateTextRemovalParams · zero imports (pure) |
| Engine | `src/main/services/cleaning/textRemoval.ts` | 1239 L | buildZoneMaskFromGeometry (clip/polygon/thought-erode) · runTextRemovalCore (the deterministic heart) · runTextRemoval (full store lifecycle) · cloud routing via runCleaningInpaint only |
| Store additive | `cleanupStore.ts` +17 L | setCleanupJobError (the single sanctioned additive edit — the store had no error writer; job error column was dead) |
| Corpus | `scripts/gen-text-removal-corpus.mjs` + `tests/fixtures/corpus/text-removal/` | 693 L + 29 files (1.01 MB) | 14 cases / 31 regions, dirty+clean reference pairs, manifest with textRects ground truth + sha256 stamps |
| Golden | `scripts/gen-text-removal-golden.mjs` + `tests/fixtures/cleaning/text-removal-golden.json` | 379 L + 394 L | two-pass byte-identical refuse-on-drift; raw-RGBA sha256; version pins (engine+traditional+corpus+sharp/vips) |
| Metrics | `tests/helpers/imageMetrics.ts` | 120 L | luma601/chebyshevPx/countResidual/countOutsideDiff/maxChannelErr (pure, zero deps) |
| Evidence | `scripts/text-removal-evidence.mjs` + `evidence/` | 366 L + 15 files | 14 triptychs (dirty|clean|engine-out) + evidence.json — row-10 "visual evidence", pixel-measured |
| Tests | 5 new files | 3474 L · 97 tests | contract 27 · engine-offline 34 · store-path 14 · golden 5 · adversarial 17 |

## 2. The corpus (categories 6–9, 18–19 — the P05-D08 §3 identity, 14 cases)

Counts follow P05-D08 §5(a) literally: 6–9 = 3+2+2+3 (dialogue · narration · caption · SFX), 18–19 = 2+2 (vertical · multi-region incl. small text). Category identity for 18–19 is the P05-D08 HYPOTHESIS-label working default (owner-autonomy directive 2026-11-09; reconcile before Phase-20 freeze).

| Case | Cat/Type | Content | Background | expectRoute |
|---|---|---|---|---|
| TR-01/02/03 | 6 dialogue | classic / 6-line overflow / webtoon-tall 800×2400 | flat | flat-fill |
| TR-04/05 | 7 narration | box / bars directly on diagonal gradient | flat / gradient | flat / gradient-fill |
| TR-06/07 | 8 caption | tinted box / bars directly on dot-pattern (pitch 12) | flat tint / pattern | flat / **needs-cloud (honest refusal)** |
| TR-08/09/10 | 9 sfx | jagged starburst / stroke-only / straddling gradient | flat / flat / gradient | flat / flat / gradient-fill |
| TR-11/12 | 18 vertical | 2-column stacks / thin 1-bar column at gutter | flat | flat-fill |
| TR-13/14 | 19 multi+small | 5 mixed regions / 12 small-text (4px bars — the max(4,…) floor is load-bearing) + 2 normal | flat | flat-fill ×5 / ×14 |

Generator laws: text = colored RECTS only (font-free — verified zero `<text>`/font strings; any font dependency = non-deterministic = forbidden); hardcoded coordinates (no RNG); clean-pair gate (dirty vs clean differ ONLY inside ∪textRects — the miter-tip stroke-coverage math was caught by this gate on the generator's first run and fixed); every page rendered twice byte-identically before write; sha256 of every file stamped in the manifest and verified on disk. Legacy corpus (`manga-flat/complex-bg/webtoon-tall` + golden.json) byte-untouched.

## 3. The engine — route table and laws

Per region, ONE pipeline (all 8 RegionTypes accepted; no type-based rejection):

```
zone (region geometry → clipBoxToSource → polygon≥3 ? stampPolygon : stampRect;
      thought ⇒ erode 4px;  OR mask-document active/specific version → maskFromPng → binarize ≥128)
  → ring-plane estimator (2px inner ring; per-channel least-squares plane c=α+βx+γy,
      centered form; 2-pass outlier rejection at Chebyshev 48; reliability: ≥16 survivors,
      ≤40% rejected)
  → classification: plane span ≤ 4 & residual ≤ 4 ⇒ flat;  span > 4 & residual ≤ 4 ⇒ gradient;
      else unreliable
  → PATTERN GUARD (10-24): ring rejectedFrac ≥ 0.05 ⇒ needs-cloud (both fill modes)
  → fill mask: ink mode = Chebyshev > 32 vs plane + dilate 1px + ∩ zone;
      zone mode = the user's mask as-is (user authority)
  → INTERIOR GUARD (10-24, ink mode): zone∧¬fillMask background must match the route shape
      (flat: per-channel population std ≤ 10; gradient: mean plane residual ≤ 8;
       <16 samples ⇒ trust ring)
  → flat: analyzeFlatFill A4-gate color (ring-median fallback) + solid-fill
    gradient: plane at bbox-corner axis endpoints + gradient-fill
    needs-cloud: honest refusal — job FAILED, image untouched
  → fills via runTraditionalOp ONLY (solid-fill/gradient-fill; NO feather;
      edge-blend FORBIDDEN — it is whole-canvas replacement by contract,
      traditional.ts:296-315 + traditionalEngine.ts:438-463)
```

**Lifecycle (runTextRemoval):** validate (classified throw, no job for garbage) → page row (PAGE_NOT_FOUND throw) → insertCleanupJob (PENDING, request = replay snapshot JSON per FR-T5-013: regionId/regionType/bbox/polygon/locked/maskVersion/bounds/engineVersion) → READY → semantic gates as AUDITABLE FAILED jobs (REGION_NOT_FOUND · MASK_REGION_LOCKED:<id> re-read at dispatch — TOCTOU closed · ANCHOR_STALE: contained read isPathInside + sha256==pages.hash · INPUT_DECODE_FAILED · MASK_DIMS_MISMATCH — never silent resize · MASK_VERSION_NOT_FOUND · MASK_EMPTY) → RUNNING → work → protect re-clip (ALL live kind='protect' docs for the page + extras; PROTECTED_FULLY/NO_INK refusals; re-apply on shrunk mask) → encodeImagePng → storeCleanupArtifact (role 'clean', write-once, inputHash, providerMeta route/fill digest) → CANDIDATE. Cloud method: MaskSpec + assertImageSpace gate + budget guard (ledgerId cj:<jobId>, singleFlightKey <jobId>:<pageId>:<regionId|->, billableNoRetryOnTimeout) → runCleaningInpaint ONLY (single egress) → dims/mime guards → candidate with providerMeta{mock, warnings verbatim (وهمي never stripped — row 33), model, usage}. AiError mapping: AI_CANCELLED → job CANCELLED; everything else → FAILED `<code>: <message>`. Never an unhandled throw after job creation.

**Undo/re-execute (frozen doctrine):** retry = NEW job (model.ts:17-26 — terminals have no exits); re-execution proven (two runs → two jobs, per-jobId candidate dirs, no CANDIDATE_EXISTS); undo of acceptance = accept-supersede (recordCleanupReview — proven in the store-path test). CommandStack/history integration remains the undo phase's (row 19) — P07 precedent.

## 4. Golden + determinism honesty

- **Pinned (deterministic):** per region route + outRgbaSha256 over RAW OUTPUT RGBA (pre-encode — the P08 law; PNG container bytes never pinned) + affectedPx + residualCount/outsideDiffCount/maxChannelErr; two-pass byte-identical generation, refuse-on-drift; regeneration byte-identical; version pins: engine 1 · traditional 1 · corpus manifest 1 · sharp 0.35.5 · vips 8.18.7 (tripwire). 31 regions: **28 flat-fill + 2 gradient-fill + 1 needs-cloud**.
- **Measured:** residualCount **0** for every fill region (flat band 0 exact — the +1px ink dilation kills the AA halo, I05's measured 53.9%-dropped-edge finding neutralized); outsideDiffCount **0 EXACT** everywhere (containment law); maxChannelErr ≤ 2 (gradient dither only); deterministic 31/31 (sha-level double-run).
- **TR-07 pinned BOTH ways:** outRgbaSha256 == sha256(dirty raw RGBA) (refusal never alters the image) AND residualCount 6424 / maxChannelErr 215 inside the zone (the ink provably remains — a real refusal, not a silent wipe).
- **Never pinned:** the cloud path (mock never fingerprint-pinned; cloud candidates are per-run records — NFR-T5-002, row 33). Mutation-verified: single-hex sha tamper, residualCount 0→1, TR-07 route flip — all caught (I10).
- **Cross-artifact consistency:** evidence.json ≡ golden ≡ manifest over all 31 regions (I10) — three generators, one truth.

## 5. Visual evidence (row-10 artifact, no renderer UI)

`evidence/TR-01..14.png` — triptychs [dirty | clean-reference | engine-out] (8px separators, ×0.5 nearest downscale above 2000px total width) + `evidence/evidence.json` (per-region route/affectedPx/residualCount/outsideDiffCount/maxChannelErr/deterministicTwoRun). The generator refuses to write if any flat region exceeds its band or any outsideDiff > 0 — the evidence is measured proof, not decoration (acceptance-matrix.md:51 "no 'it renders' as proof").

## 6. Central adjudications 10-1..10-24 (the load-bearing ones)

10-1 traditional-first honest capability matrix (pattern/texture/line-art/complex ⇒ needs-cloud FAILED — never a fabricated candidate) · 10-2 single decode law (maskFromPng + ≥128 binarize at the engine boundary) · 10-3 dims loud, never silent resize + assertImageSpace · 10-4 clipBoxToSource + MASK_EMPTY · 10-5 ink = per-channel Chebyshev vs plane > 32 + dilate 1px + per-channel residual vs clean reference (never bare luma) · 10-6 edge-blend forbidden, no feather, permitted-change zone = fill mask exactly · 10-7 ring-plane estimator + A4-gate color confirmation · 10-8 thought erode 4px (no scallop-aware masks — documented) · 10-9 dispatch-time locked re-read + ALL-live-protect re-clip (TOCTOU closure) · 10-10 anchor sha re-verification · 10-11 one region per job; re-execution = new job · 10-12 semantic refusals = auditable FAILED jobs (READY→FAILED legal) · 10-13 legacy runtime.ts untouched (CHANNELS-pinned; coexistence documented) · 10-14 mock warnings verbatim (row 33) · 10-15 store crash-window + projectId-decoration = pre-existing P05 limitations, documented not fixed · 10-16 independence via per-region jobs · 10-17 14-case corpus in a NEW directory (legacy byte-untouched) · 10-18 two-pass raw-RGBA golden · 10-19 triptych evidence with integrity gate · 10-20 API freeze · 10-21 8-type acceptance · 10-22 PSNR/SSIM = Phase-20 (no dead code) · 10-23 replay snapshot in cleanup_jobs.request · **10-24 the pattern-blindness fix: TR-07 (caption-on-dot-pattern) initially misrouted flat-fill (residual 4396px, maxErr 174 — a fabricated candidate over a pattern, violating 10-1). Root cause: the 2-pass outlier rejection REMOVED the ~14% dots so survivors looked flat, and the A4 gate was used only for color-picking. Fix (centrally applied + probe-proven): patternGuardRejectFrac 0.05 + interiorStdTau 10 / interiorResidualTau 8 structure guards. Post-fix: TR-07 needs-cloud ✓, all 30 other regions unchanged (I10 fuzz: 36/36 dotted iterations refused, both fill modes).**

## 7. Limitations (explicit — the row-10 honesty register)

1. **Traditional capability is flat + linear-gradient ONLY.** Pattern/texture/line-art/complex backgrounds route to honest FAILED (cloud territory per P04/P08 §8.2 — libvips has no inpaint op) and cloud is NOT AVAILABLE (all 7 providers Tier-2 not-available, P09; no credentials + no consented budget). No shipped artifact can cite provider success (row 33). AVAILABLE upgrades require owner keys + consented budget → V1–V8.
2. **PNG originals only** (decodeImagePng); non-PNG pages → INPUT_DECODE_FAILED (documented; other formats are a later phase).
3. **Full-canvas zones ⇒ needs-cloud** (the ring is empty — no in-canvas surrounding background exists; honest edge, I10 F-1, pinned).
4. **Low-contrast AA ramps can survive flat-fill** (sub-inkTau pixels ≥2px from detected ink, contrast ≤ ~42 — bounded by 10-5; I10 F-2, pinned as current behavior; surfaces in Phase-16 UI expectations).
5. **thought regions get a 4px erosion, not scallop-aware masks** (10-8); bubble-border preservation is row 11's territory.
6. **Store-level crash windows and projectId decoration are inherited P05 substrate limitations** (writeOnce→INSERT without a transaction; RUNNING-recovery absent) — documented (10-15), not fixed (additive-only substrate discipline); FR-T5-013/row 21 owns recovery.
7. **No renderer/IPC wiring** (Phase 16 per S5-006; P07 precedent — engine consumed by tests today) · **no batch orchestration** (FR-T5-012) · **no CommandStack/history integration** (row 19) · **corpus category 18–19 identity is the P05-D08 working default** (reconcile before Phase-20 freeze) · **PSNR/SSIM auxiliary metrics are Phase-20 machinery** (10-22).
8. **I06's report channel died** (subagent-infra context deadline) after its files landed — the coordinator read both modules line-by-line and ran the gates personally in its place; documented in the archive header.

## 8. Verification battery (over the final state)

typecheck (REAL dual gate `npm run typecheck`) **0/0** · lint **0 errors / 213 warnings** (baseline delta 0) · build ✓ · **132 files / 1917 tests (1916 passed + 1 inherited skip)** — arithmetic closure: 131/1899+1 baseline + 97 new · golden regeneration byte-identical · secrets/placeholder sweep clean over all 15 changed paths · zero-network proven (strangled fetch across offline/fuzz files + static source scans). Run IDs for the phase head: recorded in the progress ledger at commit time (D8 gate).
