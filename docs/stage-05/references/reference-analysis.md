# STAGE 05 — PHASE 04: REFERENCE-IMPLEMENTATION ANALYSIS

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Executed: 2026-11-09 · Produced by the Main Agent from 10 real independent subagents (P05-D01..D10 — verbatim archive in `../agents/phase-04-reports.md`) plus Main-Agent central re-verification of every load-bearing citation. Scope: how reference implementations (BallonsTranslator, manga-image-translator, ImageTrans, KŌMA, Koharu) actually remove text, clean bubbles, derive masks, and repair backgrounds — and what of that is adoptable under Zenith's cloud-AI-only policy. Companion docs: `../providers/provider-capability-matrix.md` (cloud-provider proofs) and `../providers/provider-validation.md` (the Phase-09/10 live-validation protocol).

**Policy framing (non-negotiable, from `../requirements-freeze.md` §1):** local AI models/weights/inference are FORBIDDEN. Everything the references do with local LaMa/AOT/FLUX binaries is reference-only. What Zenith may adopt is (a) traditional image processing (allowed, not AI) and (b) cloud-hosted equivalents through documented APIs (candidates proven in the provider matrix). Mock success is never cited as provider success.

---

## 1. BallonsTranslator — the cleaning architecture that matters

All findings from P05-D01 (re-derived from `docs/pre-layer-3/ballons/*` audit docs, `docs/pre-layer-3/phase-10/MASK_CLEANUP_REPORT.md`, `docs/pre-layer-3/phase-15/BT_FORENSICS_REPORT.md`).

### 1.1 Mask derivation (the highest-value import)

- Masks derive from the detector's probability map: CTD prob-map → top-k/Otsu color-cluster refinement → **5×5 binary dilation**; per-detector dilation defaults **2–4 px**; binarization threshold **127** (white ≥ 128 = repaint).
- Per-text-block **1.7× crop inflation** around the block bbox, with `mask[xyxy]=0` deduplication of overlapping regions.
- **No feathering anywhere in BT** — only hard ellipse dilation (P05-D01 §2a). Zenith's FR-T5-007 feather requirement is therefore stricter than the reference, not a port of it.

### 1.2 Inpaint engines

- 7 engines registered: 6 local-AI (AOT, LaMa-MPE, LaMa-large default, FLUX.2-klein, plus classical opencv Navier-Stokes / patchmatch) + **exactly one cloud engine: LLMInpaint** (P05-D01 §2b). All 6 local engines are FORBIDDEN for Zenith (reference-only).
- **LLMInpaint cloud blueprint (top adopt candidate — P05-D01 §2e):** mask sent as a **second PNG** with explicit in-prompt mask semantics, and **local compositing re-enforces the mask on the returned image** (the provider never has to interpret a mask correctly — this sidesteps the S5-004 polarity-inversion class of bugs by construction); **5 req/min global throttle**; retry 3× with 7 s backoff and typed no-retry errors; **≤1280 px downscale** before upload; zero cost model.

### 1.3 The flat-fill gate (exact constants — P05-D01 §2c)

- `extract_ballon_mask` (Canny 70/140 balloon contour) → median background → **thresh = 7 if std(std_rgb) > 1 else 10** — a cost-saving traditional fast path that decides "this bubble is flat enough to fill locally, no inpaint call needed."
- Zenith already has half of this: `maskOps.analyzeFlatFill` (uniform branch, threshold 10) is one of the 18 orphaned functions. The adaptive 7-vs-10 branch and the applier are missing (P05-D01 §2g).

### 1.4 Bubble fill & review UX

- Bubble fill = **median-background fill inside a contour-verified balloon interior** (border-preserving by construction; never a white rectangle); alpha-ring heuristic for transparent bubbles (P05-D01 §2d) — directly serves FR-T5-002's "no auto white-rectangle flattening."
- **BT's review UX ≈ none** (auto-save + undo + an opacity slider) and **no clone/patch tool** — Zenith's FR-T5-014 (visual review lifecycle) and FR-T5-010 (manual repair) are greenfield, not ports (P05-D01 §2f).

### 1.5 Zenith cross-check at `6fa3652`

- `maskOps.ts` = 21 functions, **18 orphaned** (only `createMask`/`applyStrokes`/`deriveDetectionPolygon` production-called — re-confirmed by central verification).
- `inpaintPolicy.ts` ($0.5/page · $0.04/tile · 1800/160 tiling, lines 20-23 — central-verified) **already exceeds BT's cost control (BT has none)**.
- Still missing vs BT: the fill applier, feathering, the adaptive flat-fill gate, an rpm throttle, pre-upload downscale (P05-D01 §2g).

## 2. OSS / commercial landscape

All findings from P05-D02 (fetched-URL-cited; archive §2-§3 has the links).

- **manga-image-translator** (GPL-3.0, active 2026-10): inpainting is 100% local models (AOT default, LaMa-large recommended). Its reusable, license-safe part is **mask logic**: connected-component → textline assignment, DenseCRF, **adaptive dilation `(text_size + offset) × 0.3`**, `mask_dilation_offset` 10–30 px, rect-fill fallback for failed masks (P05-D02 §2).
- **ImageTrans** ($10.99/$299, closed-source): text removal via binarization / PatchMatch / LaMa / **Gemini Nano Banana** — commercial validation that cloud-Gemini-style cleaning is viable; its API-server mode is local inference → not-applicable (P05-D02 §3).
- **cotrans** (VoileLabs hosted) — dead since ~2024. **Starriver/Tuanzi** — manga-specific cloud *detection* returning base64 glyph masks (CN-restricted, no inpaint API).
- **Adoptable-via-cloud documented mask-inpaint APIs found by the landscape sweep** (full 10-axis proofs in the provider matrix): Stability `/v2beta/stable-image/edit/inpaint|erase`, Segmind `magic-eraser`/`bria-eraser`/`flux-fill-pro`/`sdxl-inpaint`, Replicate mask models, Clipdrop `cleanup/v1` + maskless `remove-text/v1` (P05-D02 §3).
- **GPL discipline (binding):** BT and manga-image-translator are GPL-3.0 — Zenith **reimplements practices, never copies code**; mask geometry constants and pipeline order are facts, source files are not (P05-D02 §6).
- **Landscape gap (honest):** no manga-specialized cloud *inpainting* API exists. Zenith must pair generic cloud inpaint with strong mask derivation (glyph masks + dilation ~0.3×font + 10–30 px, flat-fill skip for plain bubbles, client-side mask enforcement — the BT LLMInpaint pattern) (P05-D02 §6).

## 3. KŌMA & Koharu — the cleaning-relevant surface

All findings from P05-D03 (from `docs/research/KOMA_AUDIT.md`, `KOHARU_AUDIT.md`, `docs/roadmap/FEATURE_PARITY_MATRIX.md`, `docs/research/subagent-reports/A1/A4`).

- **KŌMA** records **no mask/selection/manual-repair canvas tools** (no clone stamp / healing / fill) — its repair surface is pipeline-level: local LaMa/AOT (policy-excluded) + **cloud tiled cleaning** `cloud_cleaning.py`: **≤1800 px cap, 1400 px segments, 160 px overlap, ≤2 concurrent, 32 MB cap, 429/5xx retry** (P05-D03 §2a). This tiling blueprint feeds the large-page strategy of the cloud adapter (interacts with the mask ≤4 MB / same-dims constraints proven in the provider matrix).
- **Koharu**: zero mask/repair rows in its value table; relevant rows are `manga_text_mask` (local ❌ → cloud path planned L2/P11) and the non-destructive patterns (ECS revisions, alternating snapshots + BLAKE3 blobs) — largely already adopted by Zenith (#62/#63/#71/#99) (P05-D03 §2b).
- **Parity sources for Stage-5 scopes E/F/G are BallonsTranslator** (parity rows #42/#43/#54-57/#36/#104), not KŌMA/Koharu — and Zenith's own `maskOps.ts` was spec'd from BT (P05-D03 §3).
- **Current Zenith UI at `6fa3652` — Phase-03's "expected ZERO" CONFIRMED** by P05-D03 with line citations (`store.ts:41/:308/:53-77`, `LayersPanel.tsx:6-27`, `EditorWorkspace.tsx:217-224`, `ipc.ts:363-368` with the agent as the sole caller of `mask:apply-strokes`, masks table polygon-only `schema.sql:95-103`, clean layer invisible `TextLayerEditable.tsx:949-952`).

## 4. Cross-cutting adopt / avoid decisions

| # | Decision | Source | Feeds |
|---|---|---|---|
| A1 | Adopt BT's mask-derivation constants (dilation 2–4 px default, binarize 127, 1.7× crop inflation, block dedupe) as the Phase-06/07 baseline, tuned on the Phase-20 corpus | P05-D01 §2a | FR-T5-001/007 |
| A2 | Adopt manga-image-translator's adaptive dilation `(text_size+offset)×0.3` + offset 10–30 px + rect fallback as the quality-tuning knob set | P05-D02 §2 | FR-T5-001 |
| A3 | Adopt the BT LLMInpaint cloud pattern: mask-as-second-image OR converted mask + **local compositing enforces the mask** + 5 rpm throttle + retry 3×7 s typed + ≤1280 px downscale | P05-D01 §2e | FR-T5-004/015 |
| A4 | Adopt the BT flat-fill gate constants (Canny 70/140, thresh 7/10 adaptive branch) into the traditional engine — cost saver before any cloud call | P05-D01 §2c | FR-T5-008 |
| A5 | Adopt KŌMA's cloud tiling blueprint (≤1800 px / 1400 px segments / 160 px overlap / ≤2 concurrent / 32 MB / 429-5xx retry) for large pages | P05-D03 §2a | FR-T5-004/012 |
| A6 | Bubble fill = median-background inside contour-verified interior (border-preserving by construction) — never white-rect flattening | P05-D01 §2d | FR-T5-002 |
| A7 | AVOID: all 6 local AI engines (AOT/LaMa*/FLUX.2-klein/opencv-NS/patchmatch as shipped local binaries) — forbidden by policy | P05-D01 §2b | policy |
| A8 | AVOID: copying any GPL-3.0 source — practices only, clean-room | P05-D02 §6 | legal |
| A9 | Review lifecycle (FR-T5-014) and manual repair (FR-T5-010) are greenfield: BT/KŌMA offer no port-worthy review-accept UX or clone tool | P05-D01 §2f, P05-D03 §2a | FR-T5-010/014 |
| A10 | Wire E→F→G on the existing orphaned substrate (maskOps 18 fns) using the stage-4 sibling-component wiring pattern; mask raster persistence + CommandStack undo before UI polish | P05-D03 §5 | FR-T5-007..014 |

## 5. Traditional-engine feasibility (FR-T5-008) — sharp ceiling

From P05-D07 (sharp 0.35.5 / vendored libvips 8.18.7 — central-verified in `package-lock.json`), adversarially confirmed by P05-D10 Attack 3:

- **Cleanly implementable with sharp primitives** (cited to fetched sharp docs): solid fill, alpha compositing, clone stamp (`extract`+`composite`), region crop, masked blending + feathering (`composite` dest-in + `blur` on mask alpha — byte-identical reruns observed), local color correction (`modulate`/`linear`/`tint`), patching (ordered `composite[]`).
- **Raw-buffer math:** gradient fill (bit-exact lerp). **Half-built already:** solid/sampled fill (analyzer exists — `analyzeFlatFill` — applier missing).
- **Morphology:** sharp ≥0.34 has native `dilate(w)`/`erode(w)` + `boolean` + `threshold`; pure-JS `morphBox` stays fine for binary masks.
- **NOT cleanly feasible (honest):** texture-preserving content-aware fill and healing-style synthesis — **cloud-inpaint territory per the FR-T5-003 tiers**. P05-D10's binary probe of libvips 8.18.7 confirms no inpaint/heal op exists in the library.
- **Determinism (NFR-T5-002):** byte-identical across reruns/concurrency/cache(false) observed empirically; cross-version/platform guarantees are NOT documented → exact-version pinning + `sharp.versions.vips` assertion + golden byte-hash tests recommended (P05-D07 §5).
- **Verdict: FEASIBLE — GO, with documented limitations** (healing-quality synthesis excluded by design, routed to cloud).

## 6. Golden-corpus research basis (Phase-20 input)

From P05-D08: the 25-category enumeration is **21/25 pinned in-tree** by acceptance-matrix rows (categories 1–5 bubble cleanup; 6–9 + 18–19 text removal; 10–16 + 20–22 background restoration — `../acceptance-matrix.md:19-21`); categories 17/23/24/25 are referenced by no row and were reconstructed as HYPOTHESIS (webtoon-tall / manhwa-color / degraded-scan / compound edge cases) — central verification confirmed the vision document does not contain the literal 25-item list either. **The provisional table must be reconciled with the owner's brief before Phase 20 freezes** (owner autonomy directive 2026-11-09 makes the provisional table the working default until then). Full corpus plan skeleton (category table, metric policy: human-review-first with pure-JS auxiliary PSNR/SSIM/pixel-diff, stage-4-mirrored fingerprint regression, border-preservation ring checks, outside-region-diff guard): P05-D08 §5.

## 7. Limitations & open questions

1. **Static/documentation research only** — no live API calls were made; every provider claim is documentation-level (see provider-validation.md for the Phase-09/10 protocol).
2. KŌMA's editor interface and Koharu's editor internals were never read file-by-file (pre-existing audit gap, flagged P05-D03 H-1/H-2) — hypotheses, not findings.
3. BT behavior cited is from the in-tree audit docs of the vendored snapshot, not the upstream 2026-10 HEAD (P05-D02 fetched upstream README for the landscape rows; the audit docs remain the deep source).
4. Mask-quality constants (dilation, thresholds) are reference baselines, not Zenith-tuned values — tuning happens on the Phase-20 corpus.
