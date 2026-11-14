# Stage 05 · Phase 15 — Manual Repair Engine (FR-T5-010 · Row 8)

**Stage 05 · Phase 15 · 2026-11-13 · Branch `stage-5/ai-cleaning-redrawing` · sessions 1-2**

FR-T5-010 verbatim: "repair brush, clone, mask eraser, color sampling, local fill, region restore, patch replacement; preview/apply/undo/redo/cancel/restore." Scope gloss: manual repair is the flagship **editing-only** (FR-T5-016) engine — zero AI calls, zero network, traditional primitives only (A7). Greenfield per A9 (no reference app ships a clone stamp — R02).

## 1. What landed

| Artifact | Path | Size | Role |
|---|---|---|---|
| Pure contract | `src/shared/cleaning/manualRepair.ts` | ~430 L | 7-tool closed `RepairOpEnvelope` union, 14 frozen bounds, 17-code issue union, `validateRepairOps` first-issue-wins, `repairOpsDigestInput` canonical FNV digest. Zero imports (renderer-safe — maskStrokes pattern). |
| Engine | `src/main/services/cleaning/manualRepair.ts` | ~640 L | `previewManualRepair` (pure, store-free) + `runManualRepair` (full P10 lifecycle through the live store). |
| Corpus | `scripts/gen-manual-repair-corpus.mjs` + `tests/fixtures/corpus/manual-repair/` | 731 L + 18 files | 8 cases MR-01..MR-08, 13 ops; analytic affectedPx triple-matched (hand counts vs literal stamp-twin vs independent column-counting). |
| Golden | `scripts/gen-manual-repair-golden.mjs` + `tests/fixtures/cleaning/manual-repair-golden.json` | ~210 L | Two-pass tsx-eval refuse-on-drift; analytic twin agreement enforced; 4 mutation stings proven at generation. |
| Evidence | `scripts/manual-repair-evidence.mjs` + `docs/stage-05/cleaning/evidence-manual-repair/` | ~130 L + 9 files | 8 triptychs (original | output | diff map) + evidence.json; integrity gate changed≤affectedPx, zero-effect = literally 0; two identical passes. |
| Tests | 5 files / 94 tests | — | contract 34 · engine-offline 21 · store-path 15 (integration) · golden 13 (integration) · adversarial 11. |
| Adjudications | `docs/stage-05/cleaning/manual-repair-adjudications.md` | 15-1..15-10 | Frozen before implementation from the 8-subagent read wave R01..R08. |

## 2. The seven tools (15-4) — frozen P08 verbs only

- **repair-brush** → strokes rasterized (`applyStrokes`) → `solid-fill`/`sampled-fill` (sampled = eyedropper-in-brush).
- **clone** → `clone-stamp {srcBox, dstX, dstY}` — byte copy within the folded canvas; no feather (verb has none — callers compose `masked-blend` explicitly).
- **mask-eraser** → `masked-blend` with the ORIGINAL as full-surface patch = restore-to-original semantics (BT eraser precedent). Erase-to-transparency unrepresentable (opaque artifacts) — documented.
- **color-sampling** → read-only; consumes `opsApplied`, zero effect.
- **local-fill** → region mask → `solid-fill`/`sampled-fill`/`gradient-fill` (never white-rect: color/sample supplied by caller; wand strokes legal here only).
- **region-restore** → `masked-blend` with original patch over the region mask.
- **patch-replacement** → `patch {patches}` — patch pixels arrive as PNG, persisted as write-once assets `assets/repair/<jobId>/patch-<i>.png` BEFORE job creation (never inline in request/history — 15-2).

## 3. The chaining law (15-3) — proven live

The engine decodes the anchored original ONCE and folds left-to-right (`cur = runTraditionalOp(cur, …)`). Op2's clone source sees op1's fill — pinned in the smoke probe, MR-07 (corpus+golden+evidence all three), the offline test, and the adversarial deep-chain determinism run. Per-op re-decode is forbidden (engine header law).

## 4. Base canvas + lifecycle (15-1, 15-9)

Base = `pages.original_path` after R-ANCHOR (`isPathInside` + `sha256 === pages.hash`) — `inputHash = page.hash` is TRUE by construction; the P13 accept gates work verbatim with zero edits to composition.ts. Lifecycle: pure-validation throws BEFORE job creation (`MANUAL_REPAIR_INVALID:<code>@<field>`) → `insertCleanupJob(intent='manual-repair', method='manual')` PENDING → READY → semantic gates each = `failJob` (no throw): TOCTOU region re-read, R-ANCHOR, dims, patch-asset existence → RUNNING → single-decode fold → `encodeImagePng` → `storeCleanupArtifact(role='repair')` CANDIDATE → history seed inside ONE tx (`revision = COALESCE(MAX)+1`) → CANDIDATE→REVIEW_REQUIRED promotion (engine NEVER accepts — no auto-accept structurally). Catch-all: post-creation throws never escape.

## 5. The engine fix caught by the store-path run (session-2 central catch)

The original locked-region guard armed the fold guard with the **scope region's own bbox whenever a region was passed** — an UNLOCKED scope region still armed it, so EVERY happy-path run inside a region was refused. Root cause: conflating SELF-lock (region state) with NEIGHBOR-lock (geometry). Fix (the P13 gate-13 mirror): self-locked scope refused by the semantic gate (row re-read at execution); ALL OTHER locked regions' bboxes loaded by `readLockedRegionBoxes` (id ASC, first intersecting neighbor wins) and checked per-op by `lockedHit` against real op masks and clone/patch dst boxes. Both directions pinned in store-path test (7).

## 6. Protect policy (15-5)

After EACH op: `cur = maskedBlend(cur, preOpCanvas, protectUnion)` when live `kind='protect'` documents exist (one load per dispatch — the 10-9 pattern; pixel-level 2-set accounting pinned in store-path test 6: protected = original bytes verbatim, free = fill color, no third state). Locked regions: self-lock = classified refusal; neighbor-lock = fold-guard refusal (see §5).

## 7. Honest limitations (declared at freeze, all verified in-code)

1. **Single-session original-based base** (15-1): a repair cannot brush over pixels a previously ACCEPTED clean already fixed; working-image-based repair = Phases 18/19.
2. **Accepted repairs invisible to the working image this phase** (15-6): `buildWorkingImage` reads `role='clean'` only (`ARTIFACT_ROLE_UNSUPPORTED` stays the honest gate — the P14 14-20 doctrine).
3. **No feathered clone** (15-4): the frozen verb is a hard byte copy.
4. **No erase-to-transparency** (15-4): artifacts are opaque.
5. **Undo/redo = history seeding only** (15-2): payload `{jobId, opsCount, opsDigest}` + inverse `{jobId}`; CommandStack wiring + cross-session application + accepted-repair reversal = Phase 19 (row 19). `history:apply` remains the intentional no-op.
6. **No renderer/IPC** (S5-006): engine consumed by tests today — Phase 16 wires the UI.
7. **PNG-only originals** (inherited family limitation).
8. **Artifact row stays CANDIDATE after the engine's job promotion** — `storeCleanupArtifact` writes artifact status CANDIDATE; the engine promotes the JOB to REVIEW_REQUIRED (recordCleanupReview accepts both). Documented, not "fixed" — the store is frozen this phase.

## 8. Gates (session-2 final state)

- Battery: **708 files / 2339 passed + 1 skipped = 2340** (baseline 2246 + 94 new: contract 34 + offline 21 + store-path 15 + golden 13 + adversarial 11).
- Dual tsc: **0/0**. ESLint on all 10 touched files: **0 errors**.
- Corpus/golden/evidence generators: all two-pass deterministic, re-run after every text change; golden mutation-stings 4/4 caught.
- Zero network by construction (fetch strangler in store-path + adversarial; static scans: no `cleaningInpaint`, no `gateway`, no `ai/*` imports).

## 9. Evidence index

`evidence-manual-repair/mr-01..08.png` — triptychs; `evidence.json` — per-case `affectedPx` vs `changedPx` with the net-vs-cumulative honesty record (MR-03: 977 applied / 751 net — the eraser restored 226 original pixels over the clone's footprint; MR-05 region-restore returns the page to original: changed=0 with affectedPx=792 — restore-to-original proven visually).
