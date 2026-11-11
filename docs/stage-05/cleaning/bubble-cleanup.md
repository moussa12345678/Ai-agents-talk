# Bubble Cleanup Engine — STAGE 05 · PHASE 11 (FR-T5-002 · acceptance-matrix row 11)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine.** Landed 2026-11-11 by the Phase-11 panel (10 real Task-tool subagents J01..J05 / K06..K10 in four waves + Main-Agent central verification, adjudications 11-1..11-19, sole committer; two report channels died on subagent context deadlines AFTER their files landed — K07's corpus/metrics and K10's adversarial suite — the recovery verification passes were performed centrally by hand, and K07's remaining two generators were completed by a dedicated follow-up launch K07b). Verbatim panel archive: `../agents/phase-11-reports.md`.

**Row mandate (quoted):** "Bubble cleanup works | categories 1–5 + border-preservation assertions | `cleaning/bubble-cleanup.md`" (`../acceptance-matrix.md:20`). **FR-T5-002 (quoted):** "per-bubble processing preserving border/tail/shading/texture; independent per-bubble review; no auto white-rectangle flattening" (`../requirements-freeze.md:47`). Scope B adds: preserve border, shape, tail, shading, halftones; never auto-flatten to white rectangles. Phase 10 handed the baton explicitly: "bubble-border preservation is row 11's territory" (`text-removal.md` §7.5).

## 1. What landed

| Layer | File | Size | Role |
|---|---|---|---|
| Pure contract | `src/shared/cleaning/bubbleCleanup.ts` | 627 L | BUBBLE_CLEANUP_ENGINE_VERSION=1 · 15 frozen bounds · fitInteriorPlane (P10's fitBackgroundPlane numerics verbatim: centered least-squares, 2-pass outlier rejection, flat/gradient/unreliable) · countSmallInkBlobs (4-connectivity scanline CCL — the texture-guard primitive) · 12-code issue union + validateBubbleCleanupParams · zero imports (pure) |
| Engine | `src/main/services/cleaning/bubbleCleanup.ts` | 1,412 L | buildBubbleZoneMask (polygon≥3 ⇒ stampPolygon + morphBox(borderGuardPx=4, erode); polygon<3 ⇒ **null** — the 11-2 anti-flattening gate) · runBubbleCleanupCore (pass-0 interior plane → Chebyshev ink → texture guard → S-refit + structured guard → solid/gradient fill via runTraditionalOp ONLY) · runBubbleCleanup (full store lifecycle, 7 header laws, snapshot-at-dispatch 11-11, REGION_CHANGED_AT_DISPATCH 11-18) |
| Store additive | — | **0 lines** | ZERO store edits (the full lifecycle rides the P05 surface incl. setCleanupJobError from P10 — adjudication 11-12) |
| Corpus | `scripts/gen-bubble-cleanup-corpus.mjs` + `tests/fixtures/corpus/bubble-cleanup/` | 1,019 L + 21 files (888 KB) | 10 cases / 11 bubbles, dirty+clean pairs, manifest with bubblePolygon/borderWidth/tailPolygon/interiorKind ground truth + measured inkClearancePx + sha256 stamps |
| Golden | `scripts/gen-bubble-cleanup-golden.mjs` + `tests/fixtures/cleaning/bubble-cleanup-golden.json` | 547 L + 227 L | two-pass byte-identical refuse-on-drift; raw-RGBA sha256; version pins (engine+traditional+corpus+sharp/vips); per-bubble residual/exterior/ring/tail metrics + the both-ways refusal pin |
| Zone math twin | `tests/helpers/bubbleZones.ts` | 196 L | computeBubbleZones (ring/interior/tail/exterior from ground truth — pixel-center convention, AA_TOL=1, priority T>R>I) — the TS twin of the generators' inline math (four-way mirror) |
| Evidence | `scripts/bubble-cleanup-evidence.mjs` + `evidence-bubble/` | 571 L + 11 files | 10 triptychs (dirty\|clean\|engine-out) + evidence.json — row-11 "visual evidence", pixel-measured |
| Tests | 5 new files | 4,423 L · 94 tests | contract 30 · engine-offline 24 · adversarial 18 (incl. the central 11-19 pin) · store-path 16 · golden 6 |

## 2. The corpus (categories 1–5 — the P05-D08 §5(a) identity, 10 cases / 11 bubbles)

Counts follow P05-D08 §5(a) literally: 2+2+2+2+2. Category identity is the P05-D08 QUOTED mapping (row 11); the per-variant labels are P05-D08's reconstruction (reconcile before Phase-20 freeze — same caveat as row 10).

| Case | Cat/Type | Content | Interior | expectRoute |
|---|---|---|---|---|
| BC-01 | 1 bordered speech · dialogue | ellipse rx200 ry130 stroke 3 | flat-white | flat-fill |
| BC-02 | 1 multi-bubble (×2) · dialogue | A rx150 ry95 + B rx170 ry105; **B's text at 3.6px from the inner stroke edge** (the border-vs-cleaning tension, asserted band 2.5–4) | flat-white | flat-fill both — per-bubble independence (chained, in(b2) ≡ out(b1)) |
| BC-03 | 2 burst · dialogue | 12-vertex jagged star (R175/r120), same-list law | flat-white | flat-fill |
| BC-04 | 2 irregular · dialogue | 24-vertex wobble, stroke 4 | flat-white | flat-fill |
| BC-05 | 3 tailed · dialogue | ellipse + tail polygon [[400,462],[445,478],[385,560]] drawn over the border (layering law 11-16) | flat-white | flat-fill |
| BC-06 | 3 tailed webtoon · dialogue | 800×2400 bg #dcd2c2 + tail | flat-white | flat-fill |
| BC-07 | 4 thought-cloud · thought | scallop ring n=12 r=43 — ONE closed path of the exact circle-union boundary (overlapping circles leave annulus holes — DD-5) | flat-white | flat-fill |
| BC-08 | 4 thought-cloud · thought | scallop n=16 r=38 stroke 4, 5 dense lines | flat-white | flat-fill |
| BC-09 | 5 shaded · dialogue | ellipse rx195 ry125, linear gradient #bdbdbd→#ffffff | linear-gradient | **gradient-fill** |
| BC-10 | 5 halftone · dialogue | **identical border+text geometry to BC-09** (paired A/B — only the interior differs), dot pattern pitch 12 dotR 2.5 | dot-pattern | **needs-cloud (honest refusal)** |

Route census: 9 flat + 1 gradient + 1 needs-cloud. Generator self-checks (all enforced, refuse ⇒ exit 1 zero partial writes): textRects ∩ (ring ∪ tail) = ∅ (11-16); measured inkClearance in the promised band; clean-interior luma ≥ 240; multi-bubble bbox non-overlap; scallop circle-intersection geometry; clean-pair gate (diff confined to ∪textRects); double-render bit-identical; post-write sha re-verification; route census 9/1/1.

## 3. The engine — route table and laws

Seven binding header laws: (1) zero-network traditional path (single static runCleaningInpaint import, cloud-only); (2) dims law — never silent resize; (3) mask-doc decode at the engine boundary (maskFromPng alpha-only + binarize ≥128); (4) no blur ever — solid-fill/gradient-fill through runTraditionalOp ONLY, edge-blend/feather forbidden (A3-1/A3-3); (5) non-destructive (originals read-only, write-once artifacts); (6) PNG originals only; (7) **geometry law 11-2 — polygon ≥3 verts REQUIRED; bbox-only ⇒ auditable FAILED `BUBBLE_GEOMETRY_INSUFFICIENT:<regionId>`; never stampRect, never deriveDetectionPolygon** (the 0.98 ellipse swallows the border — verified `maskOps.ts:565-582`).

Core pipeline (order binding): dims/bytes laws → **pass-0** fitInteriorPlane on ALL zone pixels (2-pass outlier rejection drops the text minority) → ink = per-channel Chebyshev vs pass-0 plane > inkTau(32) STRICT (10-5 law — never bare luma) → dilate 1px THEN ∩ zone (fill ⊆ zone literally) → **texture guard** (countSmallInkBlobs ≥ 12 ⇒ needs-cloud 'interior-texture', both modes, pre-dilation mask) → S = zone∖dilatedInk → refit + classify (span ≤ 4 ∧ residual ≤ 4 ⇒ flat; span > 4 ∧ residual ≤ 4 ⇒ gradient; else unreliable ⇒ needs-cloud) → **S-structured guard** (flat: population std ≤ 10; both modes) → fill (flat: per-channel MEDIAN of S — 11-9, never analyzeFlatFill whose bbox∖mask domain includes the border ring; gradient: endpoints from S-extent corners at min/max plane projection — 11-7, never ring/bbox corners).

Lifecycle (9 steps, mirrors P10): pure validate (pre-job throw) → page row → **dispatch-time authoritative read → snapshot → insert PENDING** (11-11: the snapshot is built from the dispatch read; the frozen store writes request at insert only — zero store edits) → READY → semantic gates as auditable FAILED jobs (REGION_NOT_FOUND/cross-page · MASK_REGION_LOCKED TOCTOU re-read · **BUBBLE_GEOMETRY_INSUFFICIENT 11-2** · **REGION_CHANGED_AT_DISPATCH 11-18** · ANCHOR_STALE isPathInside+sha256 · INPUT_DECODE_FAILED · MASK_DIMS_MISMATCH · MASK_VERSION_NOT_FOUND · MASK_EMPTY) → RUNNING → work (core; NO_INK keyed on inkPx both modes 11-10; protect re-clip with re-apply; artifact role 'clean' with providerMeta engine/route/version/fillColor|gradient/textureGuard/inkPx; cloud via runCleaningInpaint ONLY with assertImageSpace + budget + mock وهمي verbatim) → catch-all (AI_CANCELLED ⇒ job CANCELLED + outcome FAILED 'AI_CANCELLED: …'; never an unhandled throw after job creation).

## 4. Golden + determinism honesty

Two-pass whole-eval byte-identical or nothing written (4,703-byte stdout blobs, both runs); raw-RGBA sha256 only (PNG container bytes never pinned — P08 law); cross-run idempotency proven (all 12 output artifacts sha256-identical across independent re-runs); the consumer test re-runs the engine LIVE and recomputes every metric via the TS twin — **the four-way mirror (corpus self-checks / golden eval / evidence eval / TS twin) agrees bit-for-bit**, mutation-verified (sha tamper / route flip / residual 0→1 all caught).

Measured (golden): **every flat bubble: residualCount 0 · exteriorDiffCount 0 · ringDiffCount 0 · tailDiffCount 0 · maxChannelErr 0 — literally zero pixel error**; BC-09 gradient: residual 0, maxErr 1; BC-10: both-ways pin (affectedPx 0 AND outRgbaSha256 === inRgbaSha256 — the refusal never alters the image) with residuals > 0 recorded as the honesty witness. BC-02 chaining seal: in(b2) ≡ out(b1).

## 5. Visual evidence (row-11 artifact, no renderer UI)

`evidence-bubble/` — 10 triptychs (dirty | clean-reference | engine-out), 8px separators on #1b1b1b, ×0.5 nearest downscale when wide, composite-then-resize (the sharp pitfall), + `evidence.json` with the per-bubble metrics and the gate asymmetry (expected-fill refused ⇒ FAILURE — an all-refusing engine cannot mint green evidence; unexpected route ⇒ warning recorded honestly).

## 6. Central adjudications 11-1..11-19 (the load-bearing ones)

- **11-2 GEOMETRY LAW** (J05-J1 CRITICAL): bbox-only round bubbles = white-rectangle flattening BY CONSTRUCTION (~17.6k px corner sectors at rx200) — polygon required, classified refusal otherwise; mask-doc mode is the legitimate mask path.
- **11-3 BORDER GUARD**: borderGuardPx=4 (strokes 3–4 centered + AA ≤2), erosion on every shape uniformly (11-13 — no thought-specific erosion here, unlike P10); dilate-then-∩ order law.
- **11-4/11-6 INTERIOR SAMPLING**: pass-0 on ALL zone pixels; S-refit classification — the bubble's "clean reference" is the interior itself (no ring: the P10 ring hugs the border stroke and is contaminated by design — J02's finding, verified).
- **11-5 TEXTURE GUARD**: ≥12 ink blobs with bbox ≤8 ⇒ needs-cloud, both modes — the traditional path NEVER preserves fine texture (P10 doctrine: patterns are cloud territory). Corpus BC-10 actually fires the EARLIER pass-0 'interior-unreliable' (dense dots make the pass-1 plane bimodal: white residual > outlierTau); the texture guard fires for sparser patterns — K10 fuzzed both bands (12+12 iterations, both modes, never a fabricated fill).
- **11-12 COMPOSITION** (J05-J8b CRITICAL): the store's supersede scope is (page, role) — verified `cleanupStore.ts:570-584` — so accepting bubble B supersedes bubble A's accepted artifact on the same page: **last-accept-wins is the inherited P05 substrate semantics, pinned transparently by a store-path test, documented NOT fixed** (true composition = FR-T5-013, Phase 18/19). ZERO store edits.
- **11-15 THE GOLDEN ASSERTION** (J05's one-assertion): exterior = page ∖ ∪interior-zones; diff(out, INPUT) over exterior == 0 byte-exact 4-channel — both modes AND every refusal; named sub-checks ring zero-diff and tail zero-diff vs INPUT (11-16 comparator law: ring/tail/exterior vs INPUT, interior quality vs CLEAN pair).
- **11-18 REGION_CHANGED_AT_DISPATCH** (central, added by hand): any polygon/bbox mutation between the snapshot read and the dispatch read ⇒ auditable refusal — the snapshot always equals the executed geometry (or the job refuses). Fires only under true multi-process DB mutation (both reads are synchronous in one JS turn — single-threaded tests cannot interleave; documented + static-pinned).
- **11-19 COARSE-SCREENTONE PIN** (central, added by hand after an empirical probe): coarse patterns (features > 8px) at moderate coverage (~13%) pass BOTH guards and are flat-filled as ink — measured limitation, byte-pinned, NOT endorsed. A coverage threshold cannot separate BC-08's dense text (11.3%) from coarse screentone (13.6%) — overlapping ranges; coarse-pattern discrimination is cloud territory and a later phase's call.

## 7. Limitations (explicit — the row-11 honesty register)

1. **Traditional capability = flat + linear-gradient interiors ONLY.** Fine pattern/halftone (features ≤8px) ⇒ honest FAILED needs-cloud (two independent guards: pass-0 unreliable for dense, interior-texture for sparse — never a fabricated fill). **Coarse pattern (features >8px, moderate coverage) IS flattened as ink — 11-19, byte-pinned.** Radial/curved shading ⇒ honest refusal (linear plane only). Cloud honestly NOT AVAILABLE (all 7 providers Tier-2 not-available, P09; no keys, no consented budget; V1–V8 unexecuted; mock وهمي only — no shipped artifact citable as provider success, row 33).
2. **Geometry mode requires polygon ≥3 verts** (11-2): bbox-only ⇒ BUBBLE_GEOMETRY_INSUFFICIENT. Detection never produces polygons today (S5-010 write-dead) — mask-doc mode (user-painted) is the working bbox-less path; UI painting is Phase 16.
3. **Ink within borderGuardPx(4) of the polygon centerline survives** (the dead-band): the corpus tension case (3.6px from the inner stroke edge = 5.1px from the centerline) is fully cleanable; text closer than ~4px to the centerline would persist honestly. Low-contrast AA ramps (<inkTau) also survive — bounded, pinned (A3 lineage).
4. **The texture guard over-refuses** ≥12 tiny fragments ≤8px (dense small-text speckle) — honest but conservative; pinned behavior.
5. **gradient-degenerate is a defensive backstop** (span > 4 forces a nonzero direction — structurally unreachable); the S-structured guard's gradient branch is shadowed by the refit gate (same metric, 4 < 8) — defensive-in-depth; its FLAT branch is live and pipeline-tested (K08's ±32 construction: mean Chebyshev exactly 4.0 with population std 11.31).
6. **REGION_CHANGED_AT_DISPATCH (11-18)** fires only under multi-process DB mutation — single-threaded tests cannot exercise the divergence branch (happy path exercised by every store-path test).
7. **Acceptance composition is last-accept-wins** at (page, role 'clean') — 11-12; per-bubble REVIEW is fully independent (per-region jobs, 10-11/10-16 doctrine).
8. **Mask-doc mode**: the user mask is authoritative AS-IS (P10 zone-mode law, 11-8) — border preservation in that mode is the user's responsibility (the mask IS the boundary); the texture/classification guards still run inside it.
9. PNG originals only; 16-bit depth mislabels as dims (length guard catches); store crash-window + projectId decoration inherited P05 limitations (documented not fixed, 10-15 lineage); no renderer/IPC (Phase 16), no batch (FR-T5-012), no CommandStack (row 19); PSNR/SSIM = Phase-20 machinery; corpus category identity = the P05-D08 working default (reconcile before Phase-20 freeze).

## 8. Verification battery (over the final state)

typecheck (REAL dual gate) **0/0** · lint **0 errors / 213 warnings = the frozen baseline, delta 0** · build ✓ · **137 files / 2011 tests (2010 passed + 1 inherited skip)** — exactly baseline 1917 + 94 new (the P19 arithmetic check; the 94th is the central 11-19 pin) · golden regeneration byte-identical · corpus regeneration byte-identical · secrets/placeholder sweep clean over all changed paths. Full lifecycle proven on real corpus pages: happy paths, both honest-refusal classes, the 11-2/11-18 gates, TOCTOU lock, anchor tamper, mask-doc mode, NO_INK, cloud honesty triple (AI_CAPABILITY_MISSING / pre-job throw / mock وهمي + ledger), re-execution = new job, review supersede pin, protect re-clip, concurrency pair+triple, zero-network strangler with a zero invocation counter, originals-hash invariant throughout.
