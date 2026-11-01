# P15-03 — BallonsTranslator Import Graph + Call Graph

Source: `/home/z/my-project/reference/BallonsTranslator` (271 `.py` modules in `ballontranslator/`).
Scripts: `/home/z/p15scripts/{imports,callgraph,dotgen,query}.py`. Raw data: `/tmp/p15/{import_graph,callgraph}.json`.

## 1. Import graph (AST, module→module)

- **271 modules, 951 internal import edges**, 242 SCCs, **6 multi-node SCCs (cycles)**.
- Layer edge counts: ui→ui 385, ui→utils 247, modules→modules 131, modules→utils 79, utils→utils 78, **ui→modules 15**, **modules→ui 0** ✓, **utils→modules 1** ✗.
- **Layering violations**: exactly one — `ballontranslator.utils.text_processing` → `ballontranslator.modules.prepare_local_files` (utils importing modules; it is also part of the modules SCC, i.e. a real cycle). modules never imports ui. ui→modules is concentrated in `ui.module_manager` (7 edges) — the intended seam — plus codex_account/configpanel/package_manager/run_pipeline_dialog/text_engine.effects (LLM image-gen), torch_install_dialog.
- **Hub modules (in-degree)**: `utils.shared` 55, `utils` (pkg init) 51, `utils.config` 43, `utils.logger` 43, `utils.fontformat` 32, `ui.misc` 29, `ui.custom_widget` 24, `utils.text_effects` 21, `utils.textblock` 20, `utils.llm_profiles` 17, `utils.proj_imgtrans` 17, `ui.text_engine.item` 16, `modules.exceptions` 15, `modules.ocr.base` 14, `modules.translators.base` 14.
- **Dynamic seams invisible to the import DAG**: `utils.registry.Registry` loads module implementations via `importlib.import_module` (utils/registry.py:61); `launch.py` defers all heavy imports into functions (only `__main__→launch` is static); module selection happens via `modules/lazy_registry.py`.

### Import cycles (multi-node SCCs)
1. **modules core (12)**: `modules` ↔ `modules.base` ↔ `modules.lazy_registry` + `{textdetector,ocr,inpaint,translators}` (+ their `.base`) + `modules.prepare_local_files` + `utils.text_processing`. Root cause: registry pattern (`modules/__init__.py` imports each family, each family's `base` imports back `modules.base`/`lazy_registry`).
2. `modules.codex` ↔ `modules.llm_chat` ↔ `modules.openai_responses` (LLM request layer mutual recursion).
3. `ui.text_engine.geometry` ↔ `ui.text_engine.item`.
4. **Biggest UI SCC (10)**: `ui.canvas` ↔ `ui.shared_widget` ↔ `text_engine.{editing.move_session, effects.alpha_mask_edit_session, effects.edit_session, effects.panel, formatting.commands, formatting.panel, formatting.size_edit_session, transforms.edit_session}`.
5. `ui.codex_account` ↔ `ui.codex_sign_in`.
6. `ui.framelesswindow` ↔ `fw_qt5/fw_qt6` ↔ `*.win_frameless_window` (platform dispatch).

## 2. Call graph (static, function-level) — honesty statement

45,794 `Call` nodes analyzed (957 `.connect()` counted separately).
- resolved to repo functions: **9,288 (20.3%)** → 7,592 unique edges / 4,562 nodes
- known-external (np, cv2, Qt, torch, PIL…): 14,820 (32.4%)
- ambiguous (name collision between candidate classes): 937 (2.0%)
- unresolved (attribute calls on untyped params/locals, dynamic dispatch): 20,749 (45.3%)

Excluding known-external calls, **resolution ≈ 30%**. The 6 flows below were verified by combining the graph with manual code reading; `→*` marks a hop confirmed by reading but missed statically (typical cause: same method name on 2 classes, e.g. `runImgtransPipeline` exists on both `ModuleManager` and `ImgtransThread`).

## 3. Six core flows

### (a) Open image → page load
```
leftBar.open_dir [signal] →* MainWindow.OpenProj (mainwindow.py:752)
 → MainWindow.openDir (793) → ProjImgTrans.load (proj_imgtrans.py:189)
   → ProjImgTrans.new_project (984) → set_current_img_byidx (964) → set_current_img (937, imread img/mask/inpainted)
 → MainWindow.updatePageList (858)
pageList.currentItemChanged [signal] (mainwindow.py:282) →* MainWindow.pageListCurrentItemChanged (979)
 → ProjImgTrans.set_current_img (937) → Canvas.updateCanvas (canvas.py:1603)
   → Canvas.updateLayers (671) → ndarray2pixmap(proj.inpainted_array) → base_pixmap / baseLayer.setRect / scaleImage
 → SceneTextManager.populateSceneTextitems (manager.py) → addTextBlock → addTextBlkItem → TextBlkItem.__init__ (item.py) → layout
```

### (b) Detection run
```
leftBar.run_imgtrans_clicked [signal] (mainwindow.py:559) →* MainWindow.run_imgtrans (2185, RunPipelineDialog.exec)
 → MainWindow.on_run_imgtrans (2219) →* ModuleManager.runImgtransPipeline (module_manager.py:814)
 → ModuleManager._prepare_modules_then → _startImgtransPipeline → ImgtransThread.runImgtransPipeline → QThread.start
 → ImgtransThread.run (1338) → _imgtrans_pipeline (1055)
 → ProjImgTrans.begin_detection →* TextDetectorBase.detect (textdetector/base.py:36) → TextDetectorBase._detect
 → ComicTextDetector._detect (detector_ctd.py:75) → CTDModel.__call__ (ctd/inference.py:TextDetector.__call__)
   → preprocess_img → forward (ctd/basemodel.py) → postprocess_yolo → non_max_suppression (yolov5/yolov5_utils.py)
   → SegDetectorRepresenter.boxes_from_bitmap (db_utils.py: box_score_fast → get_mini_boxes → unclip)
   → refine_mask (ctd/textmask.py: get_otsuthresh_masklist → get_topk_masklist → merge_mask_list)
 → ProjImgTrans.save_mask (1044) + update_page_progress; emit update_detect_progress [signal] → ModuleManager.on_update_detect_progress
```

### (c) OCR run
```
ImgtransThread._imgtrans_pipeline (module_manager.py:1151) →* OCRBase.run_ocr (ocr/base.py:61)
 → OCRBase._ocr_blk_list (130) → MITModels._ocr_blk_list (ocr_mit.py:38)
   → collect_textblock_regions (utils/textblock.py) → Model48pxOCR.__call__ (mit48px.py)
   → OCR.infer_beam_batch_tensor → decode → postprocess_ocr_text (ocr/base.py)
 → ProjImgTrans.update_page_progress (FIN_OCR); emit update_ocr_progress [signal] → on_update_ocr_progress
```

### (d) Translation run
```
canvas.run_blktrans [signal] (mainwindow.py:330) →* MainWindow.on_run_blktrans (2110) → translateBlkitemList (1899)
 →* ModuleManager.runBlktransPipeline (2146) → ImgtransThread.runBlktransPipeline (848) → _blktrans_pipeline (931)
 → ImgtransThread._translate_textblocks (865) →* BaseTranslator.translate_textblk_lst (translators/base.py:268)
 → BaseTranslator.translate (205) → LLMTranslator._translate (trans_llm.py:1238)
   → _snapshot_request_context → assemble_translation_request (llm_translation_contract.py)
   → LLMChatRequester.request_chat_completion (llm_chat.py) → parse_translation_response
 → _mark_translation_finished; emit blktrans_pipeline_finished [signal] → MainWindow.on_blktrans_finished (2114)
Full-page variant: _imgtrans_pipeline → _translate_full_page (914) OR parallel TranslateThread.runTranslatePipeline (688)
 → _run_translate_pipeline (694) → _translate_page (640); emit page_trans_finished → MainWindow.on_pagtrans_finished (1954)
```

### (e) Inpaint / cleanup run
```
Pipeline: ImgtransThread._imgtrans_pipeline (1252) →* InpainterBase.inpaint (inpaint/base.py:123)
 → InpainterBase.memory_safe_inpaint (86) →* PatchmatchInpainter._inpaint (inpaint_default.py:36)
 → patch_match.inpaint (patch_match.py)   [or LamaInpainterMPE._inpaint → lama.LamaFourier / AOTInpainter → aot]
 → ProjImgTrans.save_inpainted (1047); emit update_inpaint_progress [signal]
Canvas/draw tool: drawingPanel inpaint_btn.clicked [signal] (drawingpanel.py:600) → inpaint_btn_clicked
 →* InpaintThread.inpaint (module_manager.py:425) → _inpaint (431) → InpainterBase.inpaint → …
 emit finish_inpaint [signal] (module_manager.py:1442) → on_finish_inpaint / drawingpanel.on_inpaint_finished (849)
```

### (f) Save / export
```
leftBar.save_proj [signal] (mainwindow.py:270) →* MainWindow.manual_save (1618) → saveCurrentPage (1623)
 → SceneTextManager.updateTextBlkList → ProjImgTrans.save (proj_imgtrans.py:1004: json.dumps(to_dict(), TextBlkEncoder) → .tmp → rename)
 → Canvas.render_result_img (canvas.py:577, text-engine composite render)
 → ImgSaveThread.saveImg (io_thread.py:48, queues) → QThread.start → ThreadBase.run (29) → _save_img (54)
   → pixmap2ndarray (ui/misc.py) → cv2.imwrite; emit img_writed [signal] → global_search_widget.on_img_writed (mainwindow.py:290)
Export doc: leftBar.export_doc [signal] (271) → on_export_doc (2363) → ExportDocThread.exportAsDoc (io_thread.py:116)
 → _export_as_doc (132); emit fin_io → on_fin_export_doc (2438)
```

## 4. Qt signal/slot edges (957 connect() statements)

Top files: mainwindow.py 166, text_engine/effects/cards.py 108, effects/panel.py 90, drawingpanel.py 69, configpanel.py 61, editing/manager.py 48, llm_profile_widgets.py 41, run_pipeline_dialog.py 32, module_manager.py 25, mainwindowbars.py 19, canvas.py 11.

Event-flow backbone (signal → slot), the edges static call-graph analysis misses:
- `leftBar.open_dir → MainWindow.OpenProj`; `pageList.currentItemChanged → pageListCurrentItemChanged`; `leftBar.save_proj → manual_save`; `leftBar.run_imgtrans_clicked → run_imgtrans`
- `module_manager.imgtrans_pipeline_finished → on_imgtrans_pipeline_finished`; `page_trans_finished → on_pagtrans_finished`; `blktrans_pipeline_finished → on_blktrans_finished`
- `imgtrans_thread.update_{detect,ocr,translate,inpaint}_progress → on_update_*_progress`; `pipeline_stopped → on_imgtrans_thread_stopped`
- `canvas.{proj_savestate_changed, textstack_changed, run_blktrans, drop_open_folder} → on_{savestate_changed,textstack_changed,run_blktrans,dropOpenDir}`
- `canvas.{finish_painting, end_create_textblock, end_create_shape_fill, magic_wand_*} → drawingpanel/st_manager slots` (drawingpanel.py:704-716, manager.py:379-381)
- `inpaint_thread.{finish_inpaint, inpaint_failed} → on_finish_inpaint / on_canvas_inpaint_failed`; `check_inpaint_fin_timer.timeout → check_inpaint_th_finished`
- `imsave_thread.img_writed → global_search_widget.on_img_writed`
- config panel: `configPanel.{save_config, restart_requested, check_update, prepare_selected_modules, unload_models} → mainwindow/module_manager slots` (mainwindow.py:571-579, module_manager.py:1481-1483)

Full list: `connect_edges` array in `/tmp/p15/callgraph.json`.

## 5. Files emitted
- `/tmp/p15/callgraph.md` (this file)
- `/tmp/p15/package_dag.dot` — full 271-module DAG, colored by layer (blue=ui, orange=modules, green=utils), red edges/nodes = import-cycle members
- `/tmp/p15/package_dag_condensed.dot` — 13-subpackage condensed DAG
- `/tmp/p15/import_graph.json` — module edges, SCCs, hubs, violations, external imports per module
- `/tmp/p15/callgraph.json` — 7,592 call edges (caller `mod:Class.func` → callee) + 957 connect() edges + resolution stats
