# STAGE 05 — PHASE 08: NON-DESTRUCTIVE TRADITIONAL PIPELINE (FR-T5-008)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Executed: 2026-11-10 · Produced by the Main Agent from 10 real independent Task subagents (P08-G01..G10 — verbatim archive in `../agents/phase-08-reports.md`) plus Main-Agent central re-verification of every load-bearing surface (both new modules read line-by-line), central adjudications 08-1..08-12, and four central fixes applied by the coordinator's own hand (08-11 Porter-Duff, 08-12 GOLD1+UV1..UV3). Companion evidence: `../masks/mask-geometry.md` (P06), `../masks/mask-editing.md` (P07), `../references/reference-analysis.md` (P04 — the sharp-ceiling feasibility verdict and the BT A4 constants this phase adopts clean-room).

**Acceptance row 9 (this doc's mandate):** "Traditional processing without API — unit tests with network disabled (0 gateway calls asserted) — tests + `architecture/non-destructive-pipeline.md`." Frozen scope (freeze §3.8): solid/sampled/gradient fill, local color correction, alpha compositing, edge blending, basic clone, masked blending, region crop, patching — deterministic, zero network.

---

## 1. What landed (the ten freeze verbs, all engine-level tested)

| Verb | Engine export | Route | Determinism class |
|---|---|---|---|
| solid fill | `applySolidFill(image, mask, color)` | raw-buffer lerp | bit-exact cross-platform |
| sampled fill | `applySampledFill(image, mask, {sample\|color})` | pixel read + solid fill | bit-exact cross-platform |
| gradient fill | `applyGradientFill(image, mask, {from,to,a,b})` | raw-buffer dot-product projection lerp | bit-exact cross-platform |
| local color correction | `applyColorCorrection(image, mask\|null, {brightness,saturation,hue,tint})` | sharp `modulate`→`tint` (frozen order), then masked-blend if masked | per-run byte-stable (pinned vips) |
| alpha compositing | `compositeRgba(base, patch, {left,top,opacity})` | raw-buffer textbook Porter-Duff-over (unpremultiplied) — adjudication 08-11 | bit-exact cross-platform |
| edge blending | `blendEdges(base, patch, featherRadius)` | pure-JS separable box-blur feather on a patch-bounds mask | bit-exact cross-platform |
| basic clone | `cloneStamp(image, {srcBox,dstX,dstY})` | raw copy (read-original/write-copy — overlap-safe) | bit-exact cross-platform |
| masked blending | `maskedBlend(base, patch, mask, featherRadius?)` | per-pixel alpha lerp (+optional feather) | bit-exact cross-platform |
| region crop | `cropRegion(image, box)` | raw sub-rect copy | bit-exact cross-platform |
| patching | `applyPatches(image, patches[])` | ordered raw pastes (array order = application order) | bit-exact cross-platform |
| *(gate)* flat-fill decision | `decideFlatFill(image, mask)` + `fillFlatIfFlat(image, mask)` | analyzer + adaptive 7/10 threshold + composition | bit-exact (pure JS) |

Files: `src/shared/cleaning/traditional.ts` (NEW, ~433 L — typed 10-variant op union, 21-code issue union, frozen bounds, pure validator; sole import: geometry's `MAX_IMAGE_SIDE_PX`) · `src/main/services/cleaning/traditionalEngine.ts` (NEW, ~703 L — the engine + dispatcher `runTraditionalOp`) · `src/main/services/editor/maskOps.ts` (additive +45/−2: `FlatFillAnalysis.stdR/stdG/stdB` per-channel stds computed in the existing loop — legacy fields byte-identical; NEW `maskFromPng` the polarity-safe alpha-channel decoder) · 5 test files / 65 tests (unit contract 21, offline 6, adversarial 15 incl. 800-iteration differential fuzz, integration engine 17, golden 6) + golden fixture (28 cases, seed 20261208) + two-pass generator `scripts/gen-traditional-golden.mjs`.

## 2. The engine laws (asserted by tests, not just documented)

1. **Bytes→bytes purity** — no DB, no fs, no paths, no network inside the engine; the caller persists via the store. Static import-graph freeze: the engine's import specifiers are exactly `['../../../shared/cleaning/traditional', '../editor/maskOps', 'sharp']`; a denylist sweep over every `.ts` in `src/main/services/cleaning/` denies `services/ai` / `gateway` / `providerRegistry` / `providers/` in full text (catches dynamic imports).
2. **Mask polarity** — mask byte 255 = region TO MODIFY ('alpha255-repaint', contracts §MaskSemantics). `maskFromPng` reads the ALPHA channel only (channel 3): `maskToPng` writes R=G=B=255, so reading channel 0 would be the full-image-wipe trap. Polarity property test: 64×64 image, 5×5 known block — every byte outside the block byte-identical, inside changed, for every masked op.
3. **Dims law** — any non-null mask with dims ≠ image dims ⇒ classified `TRADITIONAL_DIMS_MISMATCH` (never resize-guess), on ALL ops including unmasked ones; since adjudication 08-12 the law also covers the mask's own `data.length === w·h`; image bytes length law (`image.rgba === w·h·4`) fires before the validator.
4. **Non-mutation (NFR-T5-001)** — every public function returns a NEW buffer (copy-on-write); input buffers never mutated — fuzz-verified over 800 seeded runs + 27 watched buffers in the integration battery + originals-file sha256 unchanged through the store-path proof.
5. **Determinism (NFR-T5-002)** — `ensureDeterministicSharp()` pins `concurrency(1)` + `cache(false)` at every sharp entry (adjudication 08-6; documented throughput tradeoff).
6. **Classifier totality** — every invalid op throws `TRADITIONAL_OP_INVALID:<code>@<field>` with a code from the frozen 21-code union; the 360-case invalid-fuzz asserts zero TypeError/RangeError leaks. G10-GOLD1 (fractional hue passed the contract then exploded unclassified inside sharp) is FIXED and pinned by regression.

## 3. The non-destructive pipeline (row deliverable)

```
original page (assets/originals/, NEVER written)
        │ decodeImagePng (read-only)
        ▼
RgbaImage ──+── MaskBuffer (from mask versions store / maskFromPng)
        │   │
        ▼   ▼
   runTraditionalOp(image, mask, op)  ← validateTraditionalOp gate first
        │ pure: NEW bytes + meta {op, affectedPx, engineVersion:1}
        ▼
encodeImagePng → result PNG bytes
        │ caller (tests today; the Phase-09+ orchestrator later)
        ▼
insertCleanupJob(method:'traditional', PENDING→READY→RUNNING)
   → storeCleanupArtifact (write-once, status CANDIDATE, sha256, inputHash)
   → readCleanupState → the review surface (ACCEPTED/REJECTED is the user's call — never auto)
```

The engine performs **zero** persistence itself; the integration test proves the full path end-to-end on a real sqlite project: job lifecycle through the frozen `STATUS_TRANSITIONS` (PENDING→READY→RUNNING→CANDIDATE — the direct PENDING→RUNNING hop asserted illegal), artifact on disk byte-equal to the encoded PNG, sha256 column match, original's file hash unchanged before/after. `CleanupMethod` already contains `'traditional'` (model.ts:82) — no union amendment was needed; per-op detail rides the typed op envelope in `providerMeta`/`request` JSON (the 07-1 envelope-over-column pattern; FR-T5-013's replay trio input-hash+params+output is therefore recordable today).

## 4. The adaptive flat-fill gate (BT A4, clean-room)

`decideFlatFill` calls the analyzer (background-ring sampling, per-channel medians, pooled std — the P20/PL3-167-corrected semantics) and applies the **adaptive threshold: `stdOfChannels > 1 ? 7 : 10`**, where `stdOfChannels` is the population std over `[stdR, stdG, stdB]` (now computed inside `analyzeFlatFill`'s existing loop). `fillFlatIfFlat` composes gate→fill — the BT cost-saver pattern: a flat bubble cavity is filled locally with the median background color and never reaches a cloud call.

**GPL discipline (A8):** the constants 7/10 and the "between-channel deviation > 1" trigger are BT *facts* adopted from the P04 reference analysis citation (reference-analysis.md §1.3); no BT source was read during implementation (clean-room attestation; the adversarial GPL sweep pins that the engine cites `reference-analysis` and never BT source paths). The exact outer-std formula is **our documented interpretation** — the reference does not define it — and is disclosed as such in the engine's doc comment. BT's Canny 70/140 contour extraction is NOT ported: Zenith masks come from stamps/region geometry (P06/P07 territory).

## 5. Zero-network proof architecture (the row-9 acceptance)

Three independent layers, all landed:
1. **Static** (unit): the engine's import specifier set is frozen to the exact 3-module allowlist (offending-specifier failure message); the cleaning-services directory sweep denies any `services/ai`/`gateway`/`providerRegistry`/`providers/` text; zero `fetch(`; purity law denies `node:fs`/`node:path`/`better-sqlite3`/`require(`.
2. **Runtime** (integration + adversarial): `globalThis.fetch` is stubbed to a loud thrower for the entire battery — if any op ever egressed, the suite fails; the armed-stub its proves the strangle is active; G10's 800-run fuzz confirms **0 calls**.
3. **Version tripwire**: sharp `0.35.5` / libvips `8.18.7` asserted at test time — any dependency drift fails loudly with the instruction to regenerate the golden fixture and re-verify determinism claims.

## 6. Determinism honesty (what is and is NOT claimed)

- **Claimed**: raw-buffer ops are bit-exact everywhere (pure IEEE-754 integer/double math, no vips in the path); sharp-routed ops (color-correction modulate/tint, PNG codec) are byte-identical **per run under the pinned settings** (concurrency 1, cache false, vendored libvips 8.18.7). Golden hashes are computed **over raw output RGBA bytes pre-encode** — cross-platform safe for the raw ops (28 cases; generator two-pass byte-stable, regeneration byte-identical: sha `926f12ba…`).
- **NOT claimed**: cross-platform/cross-version byte-stability of sharp-routed outputs (upstream does not document it — reference §5). Hence color-correction and PNG encoding are **excluded from golden hashes** and covered instead by double-run equality + monotone range assertions (empirically: sharp `modulate` brightness is linear-light — 10→0, 100→46, 250→119 at 0.5 — documented in the tests).
- **Frozen formulas** (each pinned by differential oracles in the adversarial suite): lerp `round(dst + (src−dst)·α/255)` · gradient `t = clamp(((x−ax)·abx + (y−ay)·aby)/ab², 0, 1)` · Porter-Duff-over (08-11): `sa = min(255, round(src_a·opacity))`, `out_a = min(255, sa + round(dst_a·inv/255))`, `out_c = min(255, round((src_c·sa + round(dst_c·dst_a·inv/255))/out_a))`, `out_a=0 ⇒ out_c=0` · feather: separable box `[1×(2r+1)]` then `[(2r+1)×1]`, zero-extension, fixed divisor 2r+1, `round(sum/win)`, **2 iterations**.

## 7. Central adjudications register

| # | Decision | Origin |
|---|---|---|
| 08-1 | Two-module split (shared pure contract + main engine), zero wiring/IPC/UI/DB — the P06/P07 substrate pattern | G01 design, central |
| 08-2 | Engine API is path-free bytes→bytes (decoded RGBA + MaskBuffer + params → NEW bytes) — eliminates the 07-8 path-bug class by construction | G03, G05-Attack-6 |
| 08-3 | Dims-equality hard precondition at every entry (classified throw, never resize-guess) | G05-Attack-2 |
| 08-4 | Polarity law named once (255=modify; alpha channel only) + mandatory polarity property test | G05-Attack-1 |
| 08-5 | Adaptive gate via per-channel stds added to `analyzeFlatFill` (additive, non-breaking — existing tests assert field-by-field) | G01/G02 |
| 08-6 | Determinism pins: concurrency(1)+cache(false) at every sharp entry; honest per-run claim only | G05-Attacks-4/8 |
| 08-7 | Zero-network = static allowlist+denylist AND runtime strangled fetch AND version tripwire | G04/G05-Attack-5 |
| 08-8 | Golden hashes over RAW bytes (cross-platform); sharp-routed ops excluded from goldens (double-run only) — solves the dual-platform CI problem | central (G04 UV) |
| 08-9 | Timeout policy: tiny synthetic fixtures; 90s explicit ceilings on sharp-heavy its (Windows runner lesson 07-7) | G04 |
| 08-10 | GPL fence: constants-as-facts with citations; outer-std formula disclosed as interpretation; no BT source read | G05-Attack-3 |
| 08-11 | **Porter-Duff corrected by the coordinator** — G07 implemented the spec's flawed literal formula faithfully and flagged it (honesty note); fixed to textbook unpremultiplied over, proven by direct probe 6/6 | G07-UV1 |
| 08-12 | **G10's GOLD1 + UV1..UV3 fixed by the coordinator**: hue→integer contract (+regression pin) · NaN sample guard · mask-bytes law in assertSameDims · cloneStamp O(clipped) loops (1e9-box: 11800ms→6ms) — all pinned by updated tests | G10 |

## 8. Deviations & documented limitations

1. **Substrate only — zero wiring**: no engineDispatch integration, no new IPC channels, no renderer surface (S5-006 routing defers UI to Phase 16). The legacy flat-masks path is untouched (AGENT-pinned).
2. **Healing-class synthesis excluded by design** — texture-preserving content-aware fill / healing is cloud territory per FR-T5-003 tiers and the P04 feasibility verdict (no inpaint op exists in libvips). The traditional engine deliberately does not fake it.
3. **Raw-path throughput**: pure-JS per-pixel loops favor determinism over speed at the 12000px cap; the flat-fill gate + fills are the cost-saver fast path for bubble-sized regions. Optimization with measured evidence is a later phase's call (NFR-T5-006).
4. **`analyzeFlatFill` full-rect early-bail** (pre-existing, documented): a full-canvas mask has an empty background ring ⇒ `std=∞, isFlat=false` — the gate needs shaped masks (ellipse/lasso/region stamps).
5. **`linear` (per-channel multiply/add) color correction deferred** — modulate(brightness/saturation/hue)+tint cover the freeze verb; `linear` adds validator surface without a proven consumer.
6. **sharp is `^0.35.5` in package.json** (unchanged — no dependency-file churn): the lockfile pins 0.35.5 and the runtime tripwire catches any drift loudly; the pin-by-test is stronger than a range edit.

## 9. Deferral register (Phase 09+)

engineDispatch/CleanupJob orchestration + merge checklist (FR-T5-009) · IPC channels + renderer UI (Phase 16 per S5-006) · review lifecycle driving `recordCleanupReview` (FR-T5-014) · manual-repair tool state machines on these primitives (FR-T5-010, greenfield per A9) · bubble-fill orchestration of gate+applier (FR-T5-002/A6) · measured performance baselines (NFR-T5-006).

## 10. Battery over the final state (pre-commit, exact)

typecheck (REAL dual-project gate `tsc -p tsconfig.node.json && tsconfig.web.json`) **0/0** · lint **0 errors / 213 warnings = baseline, delta 0** · build ✓ · **120 test files / 1590 passed + 1 inherited skip** · golden regeneration byte-identical · secrets/placeholder sweep clean over all 10 changed paths (CI-exact pattern `\bsk-(proj-)?[A-Za-z0-9_-]{20,}`: 0 matches repo-wide).

*A prior-session finding closed here: the root `npx tsc --noEmit` is a solution-style no-op (`files: []`) — the REAL gate is the package.json `typecheck` script. Three genuine type errors surfaced by the panel under the real gate were fixed centrally before commit.*
