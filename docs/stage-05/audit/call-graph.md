# STAGE 05 — CLEANUP-SURFACE CALL GRAPH (PHASE 03 FORENSICS)

**ZENITH AI MANGA STUDIO — AI Cleaning & Redrawing Engine (Stage 5 of 8)**
Tree: `stage-5/ai-cleaning-redrawing` @ `117589c` (accepted Stage-04 merged). All lines current-tree. Compiled by the Main Agent from P05-C01/C02/C04/C06/C08 evidence, each load-bearing hop re-read centrally.

---

## 1. Cleanup execution chain (the pipeline's cleanup step)

```
[ENTRY A] ipc.ts:499  IPC "pipeline:run"          ← ZERO renderer callers (C06/C10 census)
[ENTRY B] zenithAgent.ts:306/322 agent flow       ← runCleanup:false (translation) / pipeline==='editing' only
        │
        ▼
runtime.ts:86-167   PipelineRuntime.run()
        │  definitions.ts:18/31   step "cleanup" (optional, capability 'inpainting')
        ▼
orchestrator.ts:99-225  step loop
        ▼
runtime.ts:430-479   cleanup case  ─────────────────────────────────────────────┐
        │                                                                        │
        ├─ inpaintPolicy.ts:35 decideInpaint([{box, maskPixels=bbox-area}],     │
        │      spentUsd, DEFAULT_INPAINT_BUDGET)     [FAKE single tile :434;    │
        │      spentUsd resets each run :432]                                     │
        │      └─ not allowed → job_events 'warn' inpaint-budget-capped (:437-449)
        │
        ├─ runtime.ts:455  readFileSync(page.originalPath)   ← EGRESS READ #3   │
        │      UNCONTAINED (S5-002; siblings #1 :246 detection, #2 :297 ocr,    │
        │      #4 :773 vision-qc, #5 zenithAgent.ts:179; isPathInside only at   │
        │      ipc.ts:561 + projectService.ts:802-815)
        │
        ├─ gateway.ts:84-88  call('inpainting', {image:{data,mimeType},        │
        │      maskPolygon: r.polygon≥3 ? r.polygon : bboxToPolygon(r.bbox)})
        │      ├─ gateway.ts:74   capability→method: 'inpainting'→'inpaint'
        │      ├─ gateway.ts:94   assertBudget (null default ⇒ skipped)
        │      ├─ gateway.ts:97-99  no provider → AiError AI_CAPABILITY_MISSING
        │      └─ gateway.ts:106-107 method absent → same throw
        │             └─ mock.ts:59-63  inpaint(req)  ← SOLE implementation
        │                   returns req.image.data (SAME reference) + warning
        │                   ['نتيجة وهمية — لم يتم تنظيف فعلي']
        │
        ├─ runtime.ts:467  result.image ← NO dims/format/validity check (S5-008)
        │
        └─ runtime.ts:469-479  writeFileSync(work/clean/<pageId>.png)  ← OVERWRITES
               every run (S5-005) + layers upsert `${pageId}:clean` (bbox NULL)
```

**Reachability verdict (S5-013):** the chain is unreachable from shipped UI — Entry A has zero renderer callers; Entry B forces `runCleanup:false` except `pipeline==='editing'`; editing-mode agent pipelines are the only live path (tests/devtools aside).

## 2. Mask-stroke chain (the only mask write path today)

```
renderer (ZERO callers today — C06/C10 census)
        │
ipc.ts:363-368  IPC "mask:apply-strokes"   ← req {projectId, pageId, maskId,
        │                                       strokes: MaskStroke[], width, height,
        │                                       combine?}  — NO validation at any hop
        │                                       (S5-011: width/height unclamped)
        ▼
engineDispatch.ts:213-257  applyMaskStrokes()
        ├─ maskOps.ts:17-19   createMask(w,h) → new Uint8Array(w*h)   ← OOM surface
        ├─ maskOps.ts         applyStrokes(base, strokes, combine)    [production-called]
        ├─ engineDispatch.ts:228-229  paintedPx count ← raster's ONLY use
        ├─ strokesToPolygonApprox(strokes) → polygon approximation
        ├─ projectService.ts:374-383  upsertMask({…, polygon, source})  ← POLYGON ONLY;
        │       masks table (schema.sql:95-103) has NO raster column  → raster DISCARDED (S5-005)
        └─ projects.addHistory(...)  ← history row written (mask strokes ARE undoable in
                main-process history; renderer undo silently no-ops — store.ts:543-564, S5-020)
```

Note: each call starts from an EMPTY mask base (`createMask` fresh) — iterative mask editing impossible today (S5-019).

## 3. Renderer delivery chain (how page images reach the user)

```
projectService.pageGet → store.ts:308 (masks arrive read-only) 
EditorWorkspace.tsx:217-224   canvas <img src={file:// originalPath}>   ← ORIGINALS ONLY
TextLayerEditable.tsx:949     clean layers skipped (bbox NULL → not rendered)
FxPreviewLayer (stage-4)      engine-PNG overlay pattern  ← REUSABLE for candidates
job:progress → store.ts:234   does NOT refresh pageGet  → ${pageId}:clean invisible (S5-020)
```

## 4. Export/compositing chain

```
ipc.ts:561  export:run (isPathInside-contained)  /  pipeline export step runtime.ts:801-806 (UNcontained read, in-project output)
        ▼
exportService.ts:252-264  composite  ← NO dimension guard (S5-008; provider-returned
                                     resized image would silently misalign overlays)
exportService.ts:326-355  PSD path   ← dims mismatch: canvas from original,
                                     flattened/clean layers from clean PNG
runtime.ts:467            provider return ← no dims/format/validity check
imageService.decodeMeta   ORPHANED (never called — only toPng/toJpg imported)
```

## 5. Zero-renderer-caller channel census (cleaning-relevant; C06/C10 agree)

| Channel | Handler | Renderer callers |
|---|---|---|
| `mask:apply-strokes` | ipc.ts:363 | 0 |
| `region:edit` | ipc.ts:369 | 0 |
| `pipeline:run` | ipc.ts:499 | 0 (agent-only indirect via agentCommand) |
| `pipeline:control` | ipc.ts:503 | 0 |
| `jobs:list` | ipc.ts:506 | 0 |
| `history:apply` | ipc.ts:464 (intentional no-op) | 0 |
| also zero: `context:estimate-tokens`, `text:export`, `text:import-file`, `layerDelete/regionDelete/pageDelete/chapterDelete`, `agentState` | — | 0 |

Total: 51 channels with handlers; 21 with zero renderer callers (stage-4 wired the editor/text/effects family; the cleaning family remains unwired).

## 6. Egress-read map (S5-002 — every fs read that feeds AI upload)

| # | Site | Path form | Contained? |
|---|---|---|---|
| 1 | runtime.ts:246 (detection) | `image:{path}` → provider `sharp(img.path)` openaiCompat.ts:218 | NO |
| 2 | runtime.ts:297 (ocr) | path | NO |
| 3 | runtime.ts:455-459 (inpainting) | `readFileSync(page.originalPath)` → bytes | NO |
| 4 | runtime.ts:773 (vision-qc) | `promises.readFile(originalPath)` | NO |
| 5 | zenithAgent.ts:179 (detection) | path | NO |
| — | ipc.ts:561 (export) | — | YES (isPathInside) |
| — | projectService.ts:802-815 (restore validate) | — | YES |

Write-side note (C08): no IPC channel writes `pages.original_path` today (import constructs contained paths; restore validates) — the arbitrary-file-upload chain is open STRUCTURALLY (zero read-side defense) but not directly renderer-exploitable at current write-surface.
