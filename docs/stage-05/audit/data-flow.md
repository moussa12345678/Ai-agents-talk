# STAGE 05 — CLEANUP DATA FLOW (PHASE 03 FORENSICS)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Tree: `stage-5/ai-cleaning-redrawing` @ `117589c`. Current-state flow re-derived by the Main Agent from P05-C01/C04/C07/C09 evidence; target flow framed by FR-T5-005/006/009/013. Every break annotated with its registry ID.

---

## 1. CURRENT data flow (what actually happens today)

```
ORIGINAL PAGE                     REGION DATA                    POLICY
pages.original_path ──(immutable, pages.hash)   regions.bbox (px)  + polygon
   sha256/containment verified at import         (24-vertex synthetic since
   (importService.ts:210 — only writer            stage-4 P13; nulled on bbox
   of originals/; NFR-T5-001 HOLDS)               edits projectService.ts:452-465)
        │                                              │
        │                    runtime.ts:432-454  decideInpaint([{box, maskPixels=bbox-area}],
        │                                              spentUsd, $0.50/page SYNTHETIC)
        │                                              [spentUsd resets per run — S5-022]
        │                                              │ allowed
        ▼                                              ▼
   readFileSync(originalPath)  ←──── runtime.ts:455  [UNCONTAINED — S5-002]
        │ bytes
        ▼
   InpaintRequest { image:{data,mimeType}, maskPolygon }   ← contracts/ai.ts:103-107
        [NO prompt · NO maskPng · crop dead — stub contract]        [S5-001]
        │
        ▼
   gateway.call('inpainting')  →  mock.inpaint (mock.ts:59-63)
        [SOLE provider; returns SAME bytes + warning 'نتيجة وهمية';
         real kinds → AI_CAPABILITY_MISSING gateway.ts:99/107]
        │ result.image
        ▼                                              [NO dims/format/validity
   cleanBuffer (sequential region loop compounds:                    check — S5-008]
     next region's polygon is in ORIGINAL-page px)
        │
        ▼
   writeFileSync(work/clean/<pageId>.png)   runtime.ts:469-473
        [OVERWRITTEN every run — NO candidate store, NO versioning,
         NO input-hash/params/cost record — S5-005]
        + layers row `${pageId}:clean` (bbox NULL → INVISIBLE in renderer
          — TextLayerEditable.tsx:949; canvas shows original only)
        │
        ▼
   EXPORT base: clean auto-used when includeCleanLayer  ←── AUTO-ACCEPT BY
        (store.ts:501; composite exportService.ts:252-264, PSD :326-355)   CONSTRUCTION
        [NO review gate between result and export — violates FR-T5-009     — S5-014
         "no auto-accept"; NO diff view; renderer cannot even display it]
```

**Mask sub-flow (only existing mask write):** `mask:apply-strokes` (ipc.ts:363, zero renderer callers) → raster built (maskOps) → `paintedPx` counted → **raster discarded**, polygon-approx JSON persisted (`masks.polygon`, schema.sql:95-103) + history row. Each call starts from an empty base (S5-019).

**Usage sub-flow:** gateway records usage (gateway.ts:186-229) → **ad-hoc APP DB** (ipc.ts:148-152) — the project-DB `api_usage` table is DEAD (S5-017); no reconciliation with the $0.50 synthetic page cap (S5-022).

## 2. TARGET data flow (per frozen requirements — gaps marked ✗)

```
ORIGINAL (immutable, NFR-T5-001)
   → Region geometry (bbox + polygon; FR-T5-001 all 8 RegionTypes)
   → MASK DOCUMENT (FR-T5-006/007): raster + version, anchored to
     source-image pixels + image version (pages.hash — exists UNUSED),
     stable under zoom/pan/resize                     ✗ raster persistence
                                                      ✗ version anchoring
   → ADAPTER (FR-T5-004): contract WITH prompt+maskPng  ✗ contract stub
     + mask-semantics conversion (Zenith alpha=255=repaint
       INVERTED vs OpenAI alpha=0=edit — maskOps.ts:13/:295-307;
       conversion is the ADAPTER's job, exists NOWHERE — S5-004)
     + pre-upload consent (provider/endpoint/retention) ✗ absent (S5-003)
     + contained egress read (isPathInside)             ✗ absent (S5-002)
     + payload validation + decode limits               ✗ absent (S5-015/S5-008)
   → CLOUD PROVIDER (real, documented — endpoint/auth/formats/dims/
     errors/pricing/limits/retention/Windows proven or NOT AVAILABLE)
                                                      ✗ zero real providers (S5-001)
   → VALIDATED RETURN (dims==original, format, non-empty)  ✗ no checks (S5-008)
   → CANDIDATE ARTIFACT (FR-T5-005): file asset + safe reference,
     input-hash + provider + params + cost + timestamps  ✗ no store (S5-005)
     statuses PENDING→READY→RUNNING→CANDIDATE→REVIEW_REQUIRED→
     ACCEPTED/REJECTED/FAILED/CANCELLED                  ✗ 4 review statuses absent
   → REVIEW (FR-T5-014): side-by-side/overlay/diff/zoom, issue taxonomy,
     accept/reject/retry, restore-original-region       ✗ no UI (S5-006/S5-020)
   → ACCEPTED → export base (FR-T5-009 merge checklist)  ✗ auto-accept today (S5-014)
   → PERSISTENCE/RECOVERY (FR-T5-013): autosave, crash recovery,
     job reconciliation, undo/redo integration          ✗ (S5-009/S5-020)
     [migration runner EXISTS — extend PROJECT_MIGRATIONS (S5-007 RESOLVED)]
```

## 3. Storage locations (today)

| Store | Location | Written by | Stage-5 gap |
|---|---|---|---|
| originals/ | project dir, immutable | import only (importService.ts:210) | — (invariant HOLDS) |
| work/clean/ | `…/work/clean/<pageId>.png` | cleanup run (overwrite) | no versioning/candidates (S5-005) |
| masks table | project DB, polygon JSON | upsertMask | no raster/dims/version columns |
| layers table | project DB | cleanup upsert `${pageId}:clean` | bbox NULL → invisible |
| jobs/job_events | project DB | pipeline runs | no startup reconciliation |
| history | project DB | mask strokes (NOT cleanup) | cleanup not undoable (S5-009) |
| api_usage | APP DB (ad-hoc, ipc.ts:148-152) | gateway | project-DB copy dead (S5-017) |
| app settings | app DB | settingsService | budgets null default (S5-003) |

## 4. Verdict

The current flow is a **single-shot, mock-fed, auto-accepted overwrite pipeline with no review state and no candidate identity** — honest summary of what exists. Every FR-T5-005/009/013 target stage is greenfield EXCEPT the immutable-originals invariant (holds, re-verified) and the gateway/persistence/mask-primitive substrates (solid, reusable). The Adapter (prompt+maskPng+polarity conversion+consent+containment) and the Candidate store are the two load-bearing greenfield structures Phase 05+ must erect first.
