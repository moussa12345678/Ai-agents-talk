# Stage 05 · Phase 15 — Adjudications (FR-T5-010 Manual Repair Engine)

**Frozen before implementation · 2026-11-12 · Branch `stage-5/ai-cleaning-redrawing` · D8 base `9c19ca0` (Phase-14 double-green: CI 43202064514 + Windows 43202065105; ledger session-14 tail).**
Panel: 8 read-only subagents R01..R08 (requirements, references, substrate, store/lifecycle, mask-editor/protect, test architecture, undo/history, adversarial — R08 barred from siblings' reports). Every load-bearing citation re-verified by the Main Agent by hand before this freeze. Wave-1 headline catches: R01's verb→primitive map (P08 already fixed the mapping), R02's "no reference app has a clone stamp" (greenfield confirmed at the tool level), R03's featherMaskAlpha-is-private finding, R05's "S5-019 fresh-mask-per-op is CORRECT here", R07's undo-seed-not-wiring scoping, and R08's three CRITICAL contract killers resolved below.

---

## 15-1 BASE CANVAS = THE ANCHORED ORIGINAL (single-session semantics)

`runManualRepair` decodes **`pages.original_path`** once (R-ANCHOR: isPathInside + sha256 == pages.hash — the P13/P14 family law), folds all ops left-to-right over that single canvas (`cur = runTraditionalOp(cur, …)`), and stores the CANDIDATE with `inputHash = page.hash`.

- **Rationale**: R08-1's trilemma (original vs working-image vs recorded input-set) resolved by honesty: `inputHash=page.hash` is TRUE exactly when the base is the original; the accept gates (INPUT_EVOLVED, band scope) then work verbatim with zero edits to composition.ts. Working-image-based repair (clone-from-clean-surface, multi-role accumulation) = Phases 18/19 by the P14 role doctrine.
- **Declared limitation**: a repair session cannot brush over pixels a previously ACCEPTED clean artifact already fixed (the candidate will differ from the working image in those zones). Documented, not fixed — the working-image layer P14 built is the 18/19 composition substrate.
- **Consequence**: `previewManualRepair` uses the SAME base (decode original) so preview ≡ apply byte-wise on the ops sequence.

## 15-2 HISTORY = SEED AT CANDIDATE LANDING, SCALAR-ONLY PAYLOAD, OPS IN THE REQUEST SNAPSHOT

- The full-fidelity ops list (envelopes + params, JSON-serializable scalars only) lives in `cleanup_jobs.request` (the P10 replay-snapshot precedent — textRemoval.ts:726-754). NO pixel data in ops: `patch-replacement` references a patch ASSET (bytes persisted by the engine under `assets/repair/<jobId>/patch-<i>.png` before job creation), never inline RGBA.
- History row written **inside the engine's artifact-landing transaction**: kind `'cleanup:manual-repair'` (frozen since P05, model.ts:212), payload `{ jobId, opsCount, opsDigest: sha256(canonical-JSON(ops)) }`, inverse `{ kind, jobId }`, `revision = COALESCE(MAX(revision),0)+1` computed inside the same tx (the P13 accept-tx pattern, composition.ts:207-220). R08-2's BLOB hazard eliminated by construction.
- **Undo/redo scope (R07)**: Phase 15 seeds history with the frozen union shapes only. CommandStack wiring, cross-session application, and accepted-cleanup reversal are Phase 19 (row 19) — `history:apply` stays the intentional no-op; model.ts:209 "CommandStack لا يُُمسّ هذا الطور" honored.
- **Cancel**: `CANCELLED` is reachable from PENDING/READY/RUNNING (model.ts:19-26); the engine exposes `cancelManualRepair(jobId)` mapping to `setCleanupJobStatus(CANCELLED)` with the family's classified-throw discipline.

## 15-3 MULTI-OP CHAINING LAW (single decode, fold forward)

The engine decodes the base ONCE and threads `cur` through every op. Per-op re-decode from `original_path` is FORBIDDEN (breaks inter-op visibility: op2's clone source must see op1's fill — cloneStamp reads the single input canvas, traditionalEngine.ts:278-304). All 7 tools are dims-preserving; upfront per-op validation against page dims + a single final `assertSameDims` backstop. (R08-3 → engine header law.)

## 15-4 THE SEVEN TOOLS (closed union, verb-expressible only — R01/P08 mapping law)

| Tool | Mechanism (P08 verb) | Notes |
|---|---|---|
| repair-brush | strokes → `stampStroke` mask → `solid-fill`/`sampled-fill` | sampled = eyedropper-in-brush (FR-T5-010 color sampling as fill source); pure color read for the UI preview is a separate read-only helper `sampleColorAt` |
| clone | `clone-stamp {srcBox, dstX, dstY}` | offset copy within the folded canvas; NO feather (R08-12: verb has none) — feathered clone = caller composes `masked-blend` explicitly |
| mask-eraser | `masked-blend {patch=ORIGINAL full-surface, mask=eraserStrokeMask, featherRadius?}` | restore-to-original semantics (BT eraser precedent, R02); erase-to-transparency UNREPRESENTABLE (opaque artifacts) — documented |
| color-sampling | `sampled-fill {sample}` / read-only `sampleColorAt(bytes,x,y)` | Rgb read from the folded canvas |
| local-fill | region (rect/polygon) → mask → `solid-fill`/`sampled-fill`/`gradient-fill` | never white-rect: caller supplies color or sample; engine refuses `MASK_EMPTY` |
| region-restore | `masked-blend {patch=original, mask=regionMask}` | revert region to original pixels |
| patch-replacement | `patch {patches:[{patch, left, top}]}` | patch bytes arrive as a PNG buffer; engine persists to the write-once asset path and validates dims/containment BEFORE job creation |

Bounds (frozen, mirroring MASK_* family law — R08-8): `MAX_REPAIR_OPS_PER_REQUEST=64`, strokes per op ≤ 64, points ≤ 4096, radius int [1,500], polygon verts [3,256], patches per op ≤ 16, wand tolerance [0,100], featherRadius int [0,100], dims ≤ 12000.

## 15-5 PROTECT/LOCKED POLICY (pre-op masked restore, not post-hoc subtract)

R08-7: post-hoc protect subtract is impossible for non-mask verbs. Law: after EACH op, `cur = maskedBlend(cur, preOpCanvas, protectMask)` when live `kind='protect'` documents overlap the op's dst scope (one protect load per dispatch — the P10 Law-8 pattern, textRemoval.ts:662-720). Locked regions: when `scope='region'`, the region row is re-read at dispatch (TOCTOU closure, 11-18 mirror); a locked region overlapping any op's dst scope ⇒ classified refusal `MANUAL_REPAIR_REGION_LOCKED:<regionId>` BEFORE RUNNING. Protect docs are clipped, not refused (protection is pixel-level policy, P10 precedent).

## 15-6 ARTIFACT + ROLE (repair candidates ride the P05 surface verbatim)

`storeCleanupArtifact(role='repair', kind='repair')` → CANDIDATE; acceptance = the P13 composition engine (which is role-agnostic at the artifact level — gates fire on the job's request snapshot band). **Declared limitation (R08-5)**: `buildWorkingImage` reads only `role='clean'` (workingImage.ts:226/:279) — an ACCEPTED repair does not enter the working image this phase; `ARTIFACT_ROLE_UNSUPPORTED` stays the honest gate (P14's 14-20 doctrine: the role filter precedes it). The `working-image:build` union node stays clean-only until 18/19. REVIEW_REQUIRED promotion: the ENGINE promotes CANDIDATE→REVIEW_REQUIRED right after candidate landing (R08-9 — recordCleanupReview's job push needs it; no auto-accept, ever).

## 15-7 PREVIEW PURITY = STORE-FREE ENGINE FUNCTION

`previewManualRepair(pageBytes, originalBytes, ops, dims)` lives in the ENGINE (main), decodes/uses only caller-supplied bytes, performs ZERO store/file/DB writes, returns RGBA + affectedPx. The SHARED contract stays zero-import (maskStrokes pattern — R08-10). Determinism: raw-buffer ops are bit-exact; PNG encode via the P14 pure encoder (filter 0, stored deflate — workingImage.ts:403-473) for cross-platform sha stability where the golden pins it (R08-11).

## 15-8 S5-019 DOCTRINE HONORED (stateless ops, no per-stroke documents)

Ops are stateless envelopes; each op rasterizes a fresh mask from its own params. No 'repair' MaskDocument is created by this engine (R08-14). A 'repair'-kind mask document remains available to users via the P07 maskEditor for persistent selection work — orthogonal, untouched.

## 15-9 LIFECYCLE TEMPLATE (P10 verbatim, adapted)

Validator throws BEFORE job creation (`MANUAL_REPAIR_INVALID:<code>@<field>`) → `insertCleanupJob(intent='manual-repair', method='manual', scope, imageHash=page.hash, request=snapshot)` PENDING → READY → semantic gates (TOCTOU region re-read; R-ANCHOR; dims; patch-asset existence/dims) each = `failJob` (error + FAILED, no throw) → RUNNING → single-decode fold with protect/locked policy → pure-PNG encode → `storeCleanupArtifact` CANDIDATE + history seed tx → CANDIDATE→REVIEW_REQUIRED promotion → catch-all: post-creation throws never escape (failJob). Retry = new job (frozen doctrine). Zero network by construction (no cloud call anywhere — FR-T5-016 flagship).

## 15-10 TEST ARCHITECTURE (five files, R06 map)

`cleaning-manual-repair-contract` (unit) · `cleaning-manual-repair-engine-offline` (unit) · `cleaning-manual-repair-store-path` (integration) · `cleaning-manual-repair-golden` (integration) · `cleaning-manual-repair-adversarial` (unit). Twin-oracle fuzz by gate order; two-sided refusal pinning (db-sha + full-tree fingerprint, the composition-core shape); corpus/golden generators two-pass refuse-on-drift; mutation stings; zero-network strangler; determinism re-runs.

---

**Honest limitations register (declared at freeze)**: single-session original-based base (15-1); accepted repairs invisible to working image (15-6); no feathered clone (15-4); no erase-to-transparency (15-4); no CommandStack wiring / cross-session undo (15-2 — Phase 19); no renderer/IPC (Phase 16 per S5-006); UI-less engine consumed by tests today (P07 precedent).
