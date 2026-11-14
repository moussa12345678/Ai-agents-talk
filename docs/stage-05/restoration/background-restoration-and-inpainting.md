# Background Restoration — STAGE 05 · PHASE 12 (FR-T5-003 · acceptance-matrix row 12)

> Row 12 mandate (acceptance-matrix.md:21): **«Background restoration works | categories 10–16, 20–22 | `restoration/background-restoration-and-inpainting.md`»**.
> Frozen FR (requirements-freeze.md:48): «معالجة مدرّجة (بسيط/نقش/نسيج/خط-فني/معقّد/كبير)؛ حماية الشعر/الوجوه/الملابس/الظلال/الدرجات؛ **مرشّحون فقط**».
> Frozen scope C (requirements-freeze.md:17): «استعادة الخلفيات (تدرجات، نقوش، خط-فني، ملابس/شعر/وجوه، خطوط حركة، هالفتون)».
> D08 row-12 plan (phase-04-reports.md:957-964): 10–16 = flat·gradient·pattern·texture/hatch·line-art·screentone·speed-lines (2+2+2+2+2+3+2=15) · 20–22 = clothing folds·hair/faces·large-area (2+2+2=6) — total 21 cases / 22 regions. Scope-C assertions (D08 §5(d):976): screentone pitch preserved · line-art stroke continuity · speed-line direction field intact · large-area tile-seam invisibility (overlap-160) · outside-diff exactly 0 · originals sha256 unchanged.

## 1. What landed

| Layer | Path | Lines/Files |
|---|---|---|
| Pure contract | `src/shared/cleaning/backgroundRestoration.ts` | 626 — 18 frozen bounds · `fitBackgroundPlane` (verbatim P10 two-stage outlier math) · **`detectRingPeriodicity` (12-4 — the autocorrelation screentone detector, the phase's prize)** · 12-code validator |
| Engine | `src/main/services/cleaning/backgroundRestoration.ts` | 1,744 — external-ring estimator · five refusal guards in binding order · full P11-template lifecycle (TOCTOU lock re-read · 11-18 dispatch-consistency · 11-2 polygon law · R-ANCHOR · noisy-dims · A1-1 binarize) · protection loaded BEFORE the core (Law 8 — feeds ring exclusion AND fill clipping) · cloud path: single tile (P10 mirror) + **KŌMA tiling — first production consumer of `planInpaintTiles` + `DEFAULT_INPAINT_BUDGET`** with order-independent weighted composite |
| Corpus | `tests/fixtures/corpus/background-restoration/` | 21 dirty/clean pairs + manifest — 43 files |
| Golden | `tests/fixtures/cleaning/background-restoration-golden.json` | 22 regions — flat=4 · gradient=2 · needs-cloud=16 |
| Generators | `scripts/gen-background-restoration-{corpus,golden}.mjs` + `background-restoration-evidence.mjs` | 872 + 617 + 527 |
| Twin | `tests/helpers/backgroundZones.ts` | 196 (self-contained, no engine import) |
| Tests | contract 802/38 · core 678/17 · store-path 1384/24 · golden 594/6 · adversarial 1641/18 | **103 new tests** |
| Visual evidence | `docs/stage-05/restoration/evidence/` | 21 triplets + evidence.json |
| **Store edits** | — | **ZERO** (P11 precedent upheld; `'background-restoration'` intent + CleanupTier + ProtectedAspect vocabularies existed since P05 — engine is the first consumer of the intent) |

## 2. The corpus (categories 10–16 + 20–22 — the P05-D08 §5(a) identity, 21 cases / 22 regions)

| Case | Cat | Background primitive | Expected route |
|---|---|---|---|
| BG-01 | 10 flat | flat #c8c8c8 + separate label inside same region | flat-fill |
| BG-02 | 10 flat | webtoon #dcd2c2, **two regions** (independence) | flat-fill ×2 |
| BG-03 | 11 gradient | diagonal #8fa5c0→#f0d8a8 | gradient-fill |
| BG-04 | 11 gradient | vertical + panel gutter line outside region | gradient-fill |
| BG-05 | 12 pattern | 8px vertical stripes (4/4) phase-locked | needs-cloud/**ring-insufficient** (rf=1.000) |
| BG-06 | 12 pattern | 6×6 squares on 24px grid phase-locked | needs-cloud/ring-pattern (rf=0.218) |
| BG-07 | 13 crosshatch | ±45° dual families, 28px pitch/sw3 | needs-cloud/ring-pattern (rf=0.198) |
| BG-08 | 13 hatch | single 45° family 14px/sw2 | needs-cloud/ring-pattern (rf=0.154) |
| BG-09 | 14 line-art | 12-stroke bezier bundle sw4, control points declared | needs-cloud/ring-pattern (rf=0.149) |
| BG-10 | 14 line-art | 800×2400, 10 weaving curves sw3–6 | needs-cloud/ring-pattern |
| BG-11 | 15 screentone | pitch 12/dotR 2.5 phase-locked (TR-07 heritage) | needs-cloud/ring-pattern (rf=0.164) |
| BG-12 | 15 boundary | pitch 28/dotR 4 (8×8 blobs) — familySensitive | needs-cloud/ring-pattern (rf=0.156) |
| **BG-13** | 15 **soft-coarse** | pitch 60/dotR 6, **dot dev=18 < outlierTau 48** (rf-blind) | needs-cloud/**ring-periodic** (rf=0.000, AC=0.785@60) — **the 12-4 flagship** |
| BG-14 | 16 speed-lines | 38 rays sw2.8 from (450,−150), direction field declared | needs-cloud/ring-pattern (rf=0.231) |
| BG-15 | 16 speed-lines | 800×2400, 44 rays from (400,2200) | needs-cloud/ring-pattern (rf=0.131) |
| BG-16 | 20 folds | 10 bezier fold curves sw5 concentrated at perimeter | needs-cloud/ring-pattern (rf=0.284) |
| BG-17 | 20 folds | quasi-parallel family + label | needs-cloud/ring-pattern (rf=0.133) |
| BG-18 | 21 hair | 32 fan strands sw1.5 | needs-cloud/ring-pattern (rf=0.357) |
| BG-19 | 21 face | jaw+brows+nose+mouth+eyes + hair bangs (3 strokes) | needs-cloud/ring-pattern (rf=0.399) |
| BG-20 | 22 large-trad | webtoon flat, **mask 560×1300** + 4 scattered ink spots | **flat-fill** — single-pass 728,000 px, no tiling (rf=0.000) |
| BG-21 | 22 large-cloud | fine halftone 12/2.5 + **mask 480×2000** | needs-cloud/ring-pattern (rf=0.391) + `cloudPractice` (mock tiling — consumed ONLY by store-path tests) |

Margin-gate law (generator, measured on the clean pair with transplanted contract math): refusals via rf require **rf ≥ 0.10** (2× the 0.05 threshold); BG-13 via AC requires **AC ≥ 0.75 at lag=pitch**; pass cases require **rf ≤ 0.025 AND AC < 0.5 at every lag ≥ 12**. Phase-lock law (the P10 «no lucky-miss escape» lesson): every periodic case locks the region onto the pattern grid — the same 12/2.5 grid measured rf=0.164 phase-locked vs 0.043 misaligned (the L04 catch).

## 3. The engine — route table and laws

Route union `'flat-fill' | 'gradient-fill' | 'needs-cloud' | 'cloud-dispatch'`, method `'traditional' | 'cloud-inpainting'` (absent ⇒ traditional).

- **The external ring** (12-1/12-2 — the phase's geometric inversion): `dilate(zone, ringOuterPx=3) ∖ dilate(zone, ringInnerPx=1) ∖ protectMasks` — a 2px band offset 1px outside the region edge (the AA-halo neutralization, analog of P10's A2-1 inkDilatePx=1). P10's ring was INTERNAL (`zone∖erode(zone,2)`); P12 fills the WHOLE region, so the only honest samples are the surrounding background.
- **Guard order (binding, first refusal wins)**: (أ) `ring-insufficient` [survivors<16 or rf>0.4] → (ب) `ring-pattern` [rf≥0.05] → classification [unreliable ⇒ ring-structured] → (ج) `gradient-degenerate` [a≡b] → (د) `ring-structured` [flat: survivor per-channel std ≤ 10; gradient: survivor mean-Chebyshev ≤ 8] → (هـ) **`ring-periodic`** [AC > 0.75 at a usable lag 12..64 AND (2L beyond range OR AC(2L) ≥ 0.5), behind a visibility floor maxResidual > 8]. **No NO_INK, no CCL in P12** — the fill replaces the whole region (there is no ink-subset).
- **Fill**: flat ⇒ survivor median per channel via `runTraditionalOp(solid-fill)`; gradient ⇒ `gradientFromPlane` (P10 verbatim) over the zone's painted bounds via `runTraditionalOp(gradient-fill)`. No feather, no edge-blend, ever (A3-1 law).
- **Geometry (11-2 inherited verbatim)**: region mode REQUIRES polygon ≥3 — never `stampRect`, never `deriveDetectionPolygon`. Mask-doc mode: the user's mask as-is. Detection is write-dead (S5-010) — mask-doc is the working path (documented constraint).
- **Lifecycle (P11 template verbatim)**: single reference read at dispatch feeds BOTH the FR-T5-013 snapshot and the gates; `REGION_CHANGED_AT_DISPATCH` (11-18); protection loaded BEFORE the core (the one ordered deviation — Law 8); failures are auditable FAILED jobs (no artifact, image untouched); successes are CANDIDATE artifacts under `assets/cleanup/candidates/` — **candidates only**, never auto-ACCEPTED, page pixels never touched (NFR-T5-001 verified).
- **Cloud path**: single tile (extent ≤1800) mirrors P10 exactly (honest zeros, perPageUsd:null, `PROVIDER_DIMS_MISMATCH`/`UNSUPPORTED_OUTPUT_MIME`). **Tiling (extent >1800)**: `planInpaintTiles(zone, box, 1800, 160)` — **first production consumer** (kills its dead-code status); sequential richest-first sends; per-tile anchor `{contentHash: sha256(tileCropBytes), width: tileW, height:tileH}`; per-tile keys `cj:<jobId>:t<idx>` / `<jobId>:<pageId>:t<idx>`; **order-independent weighted composite** `out = round(Σw·c/Σw)` with `w = 1 + distance to the tile box edge`, written ONLY where zone=255 (outside-diff = 0 by construction); providerMeta `{route:'cloud-dispatch', tier:'large', tiles:{planned,sent,overlapPx:160, seamPolicy:'linear-weight-order-independent'}}`; a failing tile stops the chain — no partial artifact ever.

## 4. Golden + determinism honesty

- Golden: 22 regions, **two bit-identical tsx-eval passes**, chain sealed per case (each artifact re-anchored — the next region's R-ANCHOR passes against it), refusal pins **both directions** (outSha256 == inSha256 re-read from disk ∧ affectedPx=0), **route AND reason must match the manifest contract literally** — this gate caught the polygon-convention deviation on the first run (see §6). Versions pinned from live units: engine=1 · traditional=1 · corpus=v1 · sharp=0.35.5 · vips=8.18.7.
- **Measured fills**: all 4 flat regions **residual=0 · outside=0 · maxErr=0 literally** (BG-20: 728,000 px exact); both gradients maxErr ≤ 7 (quantization) with break ≤ 0.005.
- Cloud candidates are NEVER fingerprint-pinned (page-33 discipline); `cloudPractice` is manifest metadata consumed only by store-path tests (tiling ≥2, ≤1800, overlap 160 literal, **composite ≡ input bitwise — a proof of the tiling/compositing TOOL, not of provider quality**).
- Mutation stings fired on all four attempts (disk-sha tamper · output-sha tamper · BG-11→flat-fill · BG-01→needs-cloud) — the gate refuses to write on any.

## 5. Visual evidence (row-12 artifact)

`docs/stage-05/restoration/evidence/` — 21 triplets [dirty | clean reference | engine output] (8px separators, ×0.5 nearest above 2000px — composite-then-resize, the sharp trap) + `evidence.json` (per-region route/reason/affectedPx/residualCount/outsideDiffCount/maxChannelErr/deterministicTwoRun). Asymmetric gate: expected-fill-but-refused ⇒ reject whole evidence; refused-but-changed-image ⇒ reject; expected-refusal-but-filled ⇒ recorded honestly with a loud warning.

## 6. Central adjudications 12-1..12-16 (the load-bearing ones) + the two session catches

- **12-4 (the phase prize)**: coarse-pattern discrimination moved from "cloud territory" (P11's documented 11-19 hole) into a deterministic zero-network guard — autocorrelation on ring residuals at the pitch lag. Measured separation on identical coverages where the coverage axis has NO power (dots 12.42% vs dense text 12.89% — −0.47pp in the WRONG direction): **AC 0.806 vs −0.074**. Pinned live: BG-13 (soft dev=18 < outlierTau 48, rf=0.000) refuses via `ring-periodic` at lag=60.
- **The polygon-convention catch (the golden's first run)**: the manifest polygons stamped 190×96 instead of the intended 192×96 — `stampPolygon` scans at half-integer centers `y+0.5` with half-open `[ymin,ymax)`, so a bottom vertex at `y+h−1` drops the last row. The engine's ring (polygon-stamp halo) sat 1px inside my generator's analytic band → BG-11/BG-16 measured `ring-insufficient` instead of `ring-pattern`. Fixed at the source: polygon bottoms at `y+h` — the stamp now equals the intended rect exactly and both ring semantics coincide. The golden's hard gate is what forced engine↔contract agreement (the TR-07/10-24 heritage).
- **Wave-substitution record (operational honesty)**: the corpus agent's channel died three times (backend context deadlines — two distinct failure modes); the corpus generator + twin were written **by the orchestrator's own hand** and tuned through 10 measured iterations (each margin violation refused the write). Recorded verbatim in the archive; M07b/M08/M09/M10 then ran as real agents once the backend recovered.

## 7. Limitations (explicit — the row-12 honesty register)

1. **Traditional = flat + linear gradient ONLY**: pattern/texture/line-art/complex backgrounds ⇒ honest `needs-cloud` refusals. All 7 Tier-2 providers remain NOT AVAILABLE (P09 verdict — no keys, no approved budget; upgrading any verdict requires V1–V8 probes).
2. **The lag-cap (12-13) — measured, byte-pinned, NOT endorsed**: periodic patterns with pitch > 64 (or series too short to host the lag) escape the AC detector — adversarial: coarse patterns flattened **46/60 (76.7%)**; the pitch itself is never reported (ignitions always fire at a sub-pitch harmonic ≤64). The free-phase (unlocked) soft-pattern breakthrough measured **2/90 (2.2%)**.
3. **Full-page zones refuse honestly**: a zone covering the whole canvas has an empty ring (no surroundings) ⇒ `ring-insufficient` — the inverse of P11's full-page-bubble improvement; restoring a whole page traditionally would be structure-free extrapolation, and the engine says so.
4. **Protection is pixel-locked, not semantic**: hair/faces/clothing/shadows/screentones are protected ONLY via locked regions or user-drawn protect masks (the `ProtectedAspect` vocabulary has no detector — first consumer is a later phase's call). Protect masks are additionally excluded from ring SAMPLES (Law 8) — a smooth contaminant no longer biases the plane silently (the L05 trap-5 catch).
5. **Asymmetric-classification caveats** (inherited, documented): last-accept-wins at (page, role='clean') — accepting a row-12 candidate silently supersedes a live accepted P10/P11 artifact on the same page (J8b — Phase 18/19 owns composition); storeCleanupArtifact crash window (P05, unfixed by policy); `maskFromPng` alpha-only + ≥128 binarization (A1-1); detection write-dead (S5-010) ⇒ mask-doc is the working path; PNG originals only this phase; no feather/edge-blend ever (A3-1) — the tile composite's linear weighting is the only overlap blend, re-adjudicated for the 160px seam exclusively; tiling seam invisibility with mock = tool proof only (identity echo ⇒ bitwise reconstruction), real-provider seams are per-run measurements, never fingerprinted.

## 8. Verification battery (over the final state)

- dual tsc (node + web) **0/0** · eslint **0 errors** · build ✓
- `npx vitest run`: **142 files / 2114 tests (2113 passed + 1 inherited skip)** — exactly baseline 2011 + **103 new** (38+17+24+6+18)
- corpus + golden regeneration byte-identical after the convention fix
- secrets/placeholder sweep over all changed paths and the whole repo: **zero**
- Adversarial: 320-iteration fuzz (no unhandled throw, refusals bit-untouched, fills confined to zone) · phase-lock 90/90 ignition · three-way consistency manifest ≡ golden ≡ evidence (22=22=22) · ZERO-NETWORK choke (strangleCalls=0)
