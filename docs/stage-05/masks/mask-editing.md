# STAGE 05 — MASK EDITING (PHASE 07 DELIVERABLE)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Phase 07 · 2026-11-09 · Acceptance-matrix row 7: "Mask create/edit works — UI + engine tests over all E-section ops".
Produced by a 10-real-subagent panel (P07-F01..F10, verbatim archive `../agents/phase-07-reports.md`; F02/F04 first launches died on infra errors and were relaunched; F03's sandbox tools failed and it delivered a UV-flagged design honestly recovered by Main-Agent verification) with Main-Agent central verification, integration adjudications (07-1..07-8), and sole commit authority.

---

## 1. Scope delivered this phase

| Layer | Artifact | Verification |
|---|---|---|
| Versioned mask-editing engine (FR-T5-007) | `src/main/services/cleaning/maskEditor.ts` (570 L — 10 ops, protection, locked regions, wand revival, preview, history) | `tests/integration/cleaning-mask-editor-roundtrip.test.ts` (20 dense its, 9-op full session + reopen byte-equal) |
| Typed edit envelopes + S5-011 validation | `src/shared/cleaning/maskStrokes.ts` (238 L — codec + pure IPC firewall + 10 frozen bounds) | `tests/unit/cleaning-mask-strokes.test.ts` (22 its) + `tests/unit/cleaning-mask-adversarial.test.ts` (12 its, seeded fuzz) |
| IPC hardening (S5-011 CLOSED) | `src/main/ipc.ts` (+7 lines — validator before dispatch, classified `INVALID_INPUT:<code>@<field>`) | source-freeze its in cleaning-mask-editor-pure + adversarial (validator-before-dispatch pinned) |
| Pure engine-adjacent pieces | PNG binary round-trip identity + source freezes | `tests/unit/cleaning-mask-editor-pure.test.ts` (8 its) |

**Battery at landing (pre-commit, over the working tree):** typecheck 0/0 (both tsconfigs) · ESLint 0 errors / 0 new warnings on every touched file · **115 test files / 1525 passed + 1 inherited skip (1526)** — count moved from 111/1463 by +4 files/+62 tests.

## 2. The E-section verb coverage (scope E → row 7 "engine tests over all E-section ops")

| E-verb | Implementation | Test |
|---|---|---|
| create | `createMaskDocument` — doc + seeded empty v1 (envelope `create`, paintedPx 0) | roundtrip case 1 stage (1); pure census |
| edit (stroke) | `applyMaskEdit` 9-member union; raster pipeline steps (1)-(14) | roundtrip 1-2 (`op-b-sees-op-a-pixels` — the legacy fresh-every-op bug is dead) |
| preview | `getMaskPreview` — active asset bytes AS-IS (soft feather ramps pass through), pure read | roundtrip 1(f) + 15 (`preview-read-only`) |
| invert | `invertMask` on decoded active raster | roundtrip 1 + 14 (`op-after-restore-reads-restored-base`) |
| merge | `combineMask(buf, src, 'merge')` with page+dims guards | roundtrip 6 (`merge-guards`) |
| subtract | `combineMask 'subtract'` — also the protection clip mechanism | roundtrip 4 (`protect-clip-zero-px-in-stored-asset`) |
| expand / shrink | `morphBox(radius, dilate)` — op radius integer 1..100 | roundtrip 1 + 9 (radius bounds) |
| feather | adjudicated algorithm (below) — soft PNG asset + next-op threshold | roundtrip 13 (realized ramp {25,76,128,179} counts {28,20,12,4} exact) |
| multi-region | regionId-scoped documents, zero cross-doc side effects | roundtrip 19 (`multi-region-isolation`) |
| save | save IS the store — every op commits atomically (write-once) | roundtrip 1 (saveProject→close→reopen) |
| load | `listMaskVersions` decoded truthful + `getMaskDocumentState` | roundtrip 1(b)-(d) |
| restore | byte-fork of version k as new version n+1 (never rewrites history) | roundtrip 1, 3 (`restore-byte-fork-old-immutable`), 10 (noop guards) |

## 3. Version chain & persistence discipline

- **Every edit = new write-once version**: `insertMaskVersion` (n+1, `parentVersionId` = current active row, strokes = `[typed envelope]`); the store maintains `current_version_id` (cleanupStore.ts:462-464) and enforces `MASK_VERSION_EXISTS` collisions.
- **Central adjudication 07-1 (envelope-over-column)**: the P05 store has NO `change` column (its own comment at cleanupStore.ts:416 declares the neutral 'create' passage); ops persist as **typed envelopes inside `mask_versions.strokes` JSON** and `listMaskVersions` decodes them into truthful `MaskVersion.change` at the engine boundary — legacy/foreign rows decode as 'create' (never guessed). The frozen substrate was NOT reshaped.
- **Restore is a fork, not a pointer**: bytes of version k are re-committed as version n+1 (`paintedPx` forks with the metadata); old assets provably immutable (sha256-pinned).
- **Originals are never written**: the engine's only writes flow through `insertMaskVersion` into `assets/masks/<docId>/`; the wand path READS the anchored original (read-only). NFR-T5-001 invariant green through the full session (roundtrip case 1g).

## 4. Protection & locked regions (FR-T5-007 honest scope)

- **Manual protect-masks** (kind `'protect'`, dogfooded through the same engine): explicit `protectDocumentId` per op call — protection subtracted AFTER the op, BEFORE persisting (stored asset has zero painted px in the protected zone — roundtrip case 4).
- **Locked regions** (`regions.locked=1`): stroke-class ops rejected with throw-code `MASK_REGION_LOCKED:<regionId>` unless `overrideLocked:true` (the "explicit user action" the freeze demands); **invert always rejected on locked** (a bbox rule cannot contain a global flip); restore allowed (history navigation). Central adjudication 07-2: throw-code following the store's own `MASK_DOCUMENT_NOT_FOUND` precedent — NOT a 43rd validation-union code (that union is for input-shape; this is domain policy).
- **Auto-derivation deferred (documented limitation)**: the `bubbles` table is write-dead (0 INSERTs across src/ — verified) and no face/hair/artwork detection exists in-tree; `ProtectedAspect` is a label taxonomy, not an enforcement source. Phase-07 protection = manual masks + locked-region hook only.

## 5. S5-011 CLOSED (the renderer-driven OOM vector)

`ipc.ts:363-366` passed renderer-supplied `width/height` unvalidated into `createMask` — `100000×100000` = **10 GB allocation**. The hardening: `validateMaskStrokesRequest` (pure, shared) runs FIRST in the handler; rejects with classified `INVALID_INPUT:<code>@<field>`. **Load-bearing check**: `Number.isInteger(w) && w > 0 && w ≤ 12000` — the cap matters because `Number.isInteger(1e10) === true` (F05's correction to the panel's initial guess; pinned by an adversarial test). Stroke-shape firewall: 8-tool whitelist, per-tool required fields, radius 1..500, polygon 3..256 verts, points ≤4096, strokes ≤1000, tolerance 0..100 — legacy-compat shapes (brush without box/polygon, wand with seed) explicitly accepted. Zero renderer callers exist today (verified), so the hardening breaks nobody.

## 6. Wand revival + central fix 07-8

`applyStrokes` silently DROPS wand strokes without a decoded image (maskOps.ts:278-279) — the wand was dead on every existing path (F01). The engine threads the anchored original (read-only `pngToRgba`) as the 4th argument, converting the silent skip into a loud `MASK_ORIGINAL_NOT_FOUND` when missing. **Central fix 07-8** (Main-Agent, caught from F09's honest finding): real imports store `original_path` ABSOLUTE (importService.ts:215) — the engine's `join(projectDir, …)` double-prefixed and broke wand on every REAL imported page. Fixed with `isAbsolute` resolution (absolute ⇒ as-is; relative ⇒ join, backward-compatible) and **proven active by direct probe** (wand on absolute-path page paintedPx=64; relative still 64; tsc/eslint/20 integration tests re-verified post-fix). Source-pinned by an adversarial test so a regression breaks loudly.

## 7. Central adjudications register (07-1..07-8)

1. **07-1** typed envelope in strokes JSON — no schema change; frozen P05 substrate preserved; truthful decode at the engine boundary.
2. **07-2** `MASK_REGION_LOCKED:<regionId>` throw-code (store precedent), not a union amendment.
3. **07-3** feather = soft PNG asset (α ramp 25..230 within ±r of the binary edge via successive radius-1 morphBox erosion/dilation → signed depth → `α = 25 + round(205·(s+r)/(2r))`); subsequent ops consume binary at threshold **α≥128 inclusive** — at r=1 the realized values are exactly {25,128,230} (127 unreachable — the boundary is proven, not lucky).
4. **07-4** wand revival via decoded anchored original (read-only).
5. **07-5** engine uses anchor dims ONLY (MaskEditInput carries no width/height — compile-time); dims mismatch ⇒ `IMAGE_DIMS_INVALID`.
6. **07-6** IPC guard throws `INVALID_INPUT:<code>@<field>` (store's requireValid convention).
7. **07-7** p23 Windows timeout accommodation (commit `92bb871`): measured runner degradation (#59: 196s → #60: 366-391s across two attempts, different tests failing each time, all `Test timed out in 30000ms`, the SAME test passing attempt-1 in 2377ms and timing out attempt-2) — 21 declared per-test deadlines normalized 30s/60s→90s, zero assertion changes; **Windows #61 on `92bb871` GREEN** (CI #82 green too) — the D8 breach on a608c4b remediated and its diagnosis confirmed.
8. **07-8** wand absolute-path fix (above).

## 8. Verification battery (full, over the committed state)

typecheck 0/0 · ESLint 0 errors / 213-warning baseline unchanged (ipc.ts's 7 pre-existing `no-explicit-any` warnings verified line-shifted only) · build ✓ · **115 files / 1525 tests + 1 inherited skip** · ALL-GATES-OK 6/6 (channels gate SEES the ipc.ts edit but only activates the already-satisfied text:layout registration check — F05's live-proven legality verdict; DEPS/AGENT/CHANNEL pins untouched; `ballon.ts` consumed type-only, never modified).

## 9. Limitations (explicit)

- **Engine substrate only — zero renderer UI** (S5-006 routing): no brush cursor, no mask canvas, no review panels — Phase 16 wires the UI against this engine's API (`createMaskDocument`/`applyMaskEdit`/`getMaskPreview`/`listMaskVersions`/`getMaskDocumentState`). Row 7's "UI + engine tests" reaches its full verdict at Phase 22 as always.
- **No new IPC channels for the engine** (mask:create/mask:edit/mask:preview deferred to Phase 16's bridge registration) — only the EXISTING `mask:apply-strokes` channel was hardened (gate-legal: no registration change).
- **The legacy path stays as-is**: `engines.applyMaskStrokes` (engineDispatch.ts, AGENT-pinned) still writes the flat legacy `masks` table for its zero renderer callers + the zenithAgent internal caller; the versioned engine is the forward path. Migration/dual-write strategy is a later phase's decision.
- **Engine performs no stroke-shape validation of its own** (the IPC firewall is the gate — F09's honest finding #2); internal callers are trusted, documented.
- **Protection auto-derivation impossible today** (bubbles write-dead; no detection) — §4.
- **CommandStack undo not integrated** — restore is the history mechanism until the undo phase.
