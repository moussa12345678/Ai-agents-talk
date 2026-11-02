# STAGE 04 — PHASE 03: TEXT PATH CALL GRAPH

**Source:** P03-A01 (Repository Forensics Agent) with call-site verification; branch `stage-4/arabic-rtl-typesetting @ 804f67d`.
All edges are `caller file:line → callee`. Bold edges are the **only production paths**; italic edges are orphaned/test-only.

## 1. Creation & editing path (renderer → DB)

```
EditorWorkspace.tsx:118 (toolbar "+T") ─────────┐
EditorWorkspace.tsx:127-132 (canvas dblclick) ──┴→ store.addTextLayer (store.ts:184-206)
                                                     → store.set (local state)
                                                     → persistPage (store.ts:70-74)
                                                       → api.pageUpdateState (preload.ts)
                                                         → ipc 'page:update-state' (ipc.ts:247-255)
                                                           → projectService.applyPageState (projectService.ts:387-414)
                                                             → upsertTextBlock (:324-329)  [text + style JSON → text_blocks]
                                                             → upsertLayer / delete-diff / UPDATE pages.status

PropertiesPanel.tsx:30 (textarea onChange) → store.updateTextBlock (store.ts:223-233)
                     → applyCmd('text:update') (store.ts:363-381)
                       → cmdStack.execute (commandStack.ts:54-59)   [per keystroke, no coalescing]
                       → api.historyPush → ipc 'history:push' → INSERT history row  [per keystroke]
                       → persistPage (as above)                      [full-page save per keystroke]
```

## 2. Preview path (renderer only — NO engine)

```
pageGet (ipc.ts:84-90) → PageState{textBlocks, layers, regions}
EditorWorkspace.tsx:144-171 → <div class="text-layer"> + inline CSS
  (direction, fontFamily, fontSize×zoom, lineHeight, textAlign[buggy LTR map :159], color, fontWeight)
  → Chromium shapes/wraps/reorders (UAX#9 + CSS engines)
  ⚠️ ShapingService / TextLayoutEngine / bidi.ts NEVER called on this path (S4-001)
```

## 3. Export path (main — the engine's real consumer)

```
PropertiesPanel.tsx:76 → store.runExport (store.ts:328-344) → api.exportRun (preload.ts:53)
  → ipc 'export:run' (ipc.ts:442-509)
    → ensureShaper (ipc.ts:157-160) → ShapingService.create(`${fontsDir}/NotoNaskhArabic-VF.ttf`)
    → new ExportService(shaper, fontsDir) (ipc.ts:448)
    → getTextBlocks / getRegions (ipc.ts:465-466)
    → per text layer (locked-raw filter ipc.ts:477-480; box = region.bbox ?? layer.bbox ?? {40,40,300,120} :486):
        ExportService.rasterizeTextLayer (exportService.ts:95-120)
          → new TextLayoutEngine(shaper, fontPath=HARDCODED :101)
          → engine.layout(text, box, style subset) (layout.ts:97-162)
              → measure (layout.ts:51-57) → splitRuns (bidi.ts:54-117) → ShapingService.shape (shaping.ts:88-122)  [per run]
              → layoutLine (layout.ts:60-94) → visualRuns (bidi.ts:125-128) → shape per visual run
          → layoutToSvg (layout.ts:169-197) → shaper.glyphPath per glyph (shaping.ts:128-137) [clipPath PL3-094]
          → sharp(svg).png() (exportService.ts:118-119)
    → composite via sharp, mapLimit 4 (:123-136)
    → exportPages (:138+) → format writers: PNG / JPG q92 / PDF (pdf-lib embedPng, raster) / CBZ+ZIP (fflate) / PSD (ag-psd, raster layers)
```

## 4. Pipeline path (translation → typesetting → export)

```
ipc 'pipeline:run' (ipc.ts:406) → PipelineRuntime.run (runtime.ts:48)
  → Orchestrator.run (orchestrator.ts:110-128) → executeStep (runtime.ts:170-)
    → translation step (runtime.ts:296-352) → INSERT translations (status 'draft')
    → typesetting step (runtime.ts:440-516):
        SELECT translations WHERE status='draft' (:446-448)
        → create layer + TextBlock, hardcoded default style incl. fontFamily:'Noto Naskh Arabic' (:471-485)
        → status → 'approved' (:488)
        → per block: TextLayoutEngine.layout(text, region.bbox ?? fallback, style) (:494-502)
        → ⚠️ writes back ONLY res.fontSize + renderedAt (:506-512) — res.overflow / res.heightPx DISCARDED
    → qc step (runtime.ts:517-536): proxy warning fontSize<=minFontSize (region-gated) — never reads overflow
    → export step (runtime.ts:568-601) → ExportService.exportPages (same as path 3)
```

## 5. Agent path

```
AgentDashboard.tsx:17 → api.agentCommand (preload.ts:50) → ipc 'agent:command' (ipc.ts:417-430)
  → ensureShaper + (pipelineRuntime as any).deps.shaper = shaper  [⚠️ casts ipc.ts:408, 422]
  → ZenithAgent.executeCommand (zenithAgent.ts)
      intent 'typeset'/'fix-formatting' (:210-248) → TextLayoutEngine.layout (:225) → overflow → reviewQueue (:235-237)
      intent 'bubble-fit' (:321-354) → polygon computed (:332-334) → void polygon; (:339) ⚠️
                                      → fitTextToBubble (regionOps.ts:129-143) [bbox only]
                                        → measure closure (:335-337) ⚠️ whole-candidate single-RTL-run shaping (PL3-095 regression)
      intent 'apply-font' (:194-208) → raw SQL UPDATE text_blocks.style (unvalidated family string)
      intent 'find-replace'/'batch-format' (:284-330) → engineDispatch (:52/:98) → textOps.planFindReplace/planBatchFormat
                                                          → upsertTextBlock + addHistory (one-command inverses ✓, but bypass renderer store)
      intent 'region-edit' (:341-369) → engineDispatch.applyRegionEdit (:141-189) [inline reimplementation]
```

## 6. Orphaned edges (reachable only from tests / scripts / nothing)

```
* tests/* + scripts/l2-visual-evidence.mjs → renderEffectsSvg / rasterizeEffects / compositeEffects (effects.ts)  [no production caller]
* engineDispatch.ts:278 → renderEffects re-export — 0 callers
* bidi.test.ts:3 → wrapWords (bidi.ts:131-147) — production-dead (layout.ts:104 and regionOps.ts:108 re-implement wrapping; 3rd copy zenithAgent.ts:335-337)
* nothing → MIRRORS (bidi.ts:22-29) — dead export
* nothing → textOps.transformCase — test-only
* nothing → regionOps.associateRegionsToBubbles / extractBubbleRegion / coverageRatio / planRegionEdit — test-only
* ipc 'fonts:dir' handler (ipc.ts:552) — not in preload → unreachable
* ipc 'projectRestore' handler (ipc.ts:206) — not in preload → unreachable
* ipc 'historyApply' handler (ipc.ts:375-377) — empty no-op
* nothing → font_profiles table (schema.sql:129-135), bubbles, characters — 0 r/w
* nothing (src) → NotoSansArabic-VF.ttf — dormant asset
* preload exposes textFindReplace / textBatchFormat / textExport / textImportFile / regionEdit / maskApplyStrokes /
  effectsValidate / contextEstimateTokens / pipelineRun / pipelineControl / jobsList / appInfo.fontsDir — 0 renderer callers
```

## 7. Cross-cutting observations

1. **The engine has exactly one production consumer surface: main-process rasterization** (export + pipeline + agent). The renderer — where the user edits and previews — never touches it.
2. Every production path funnels through `TextLayoutEngine.layout`, so a **single fix site** (layout/shaping) propagates to export, pipeline, and agent simultaneously; preview needs its own wiring (Phase 17 architecture decision).
3. The persistence chain round-trips the full `TextStyle` JSON, so adding engine capabilities (fontFamily resolution, effects, letterSpacing) does not require schema migration — only readers. `font_profiles` activation is the sole exception (ALTER + migration runner).
4. Two `ShapingService` instances exist per process (ipc + zenithAgent) — Phase 08 should consolidate to one.
