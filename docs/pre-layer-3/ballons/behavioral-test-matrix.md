# Behavioral Test Matrix — BT side (P15-10). Zenith columns TBD in phases 16-18.

| # | Behavior | BT-trigger (UI action) | BT code path (file:function) | Observable behavior | Zenith-equiv? | Zenith evidence |
|---|----------|------------------------|------------------------------|---------------------|---------------|-----------------|
| 1 | Open folder (multi-image project) | Left bar open btn / open_dir signal | mainwindow.py:OpenProj (752) → proj_imgtrans.py:load (188) | imgtrans_{dirname}.json created; mask/ inpainted/ dirs created; all images indexed | — | — |
| 2 | Auto-detect text blocks | Draw panel "auto" checkbox + run pipeline | module_manager.py:runImgtransPipeline (2074/814) → _imgtrans_pipeline (1055) | Blocks drawn as rects; progress signals | — | — |
| 3 | Per-block OCR (manual) | Text-block mode, select block(s), OCR bottom-bar action | module_manager.py:runBlktransPipeline (2146/848) → _blktrans_pipeline (931) | source text filled per block | — | — |
| 4 | LLM translate batch (page) | Translate bottom-bar btn / run dialog | module_manager.py:runTranslatePipeline (688) → _translate_page (640) | translations set; token usage / history updated | — | — |
| 5 | Manual retranslate (selection) | Select block → translate action | module_manager.py:_translate_textblocks (865) | only selected blocks re-translated | — | — |
| 6 | Mask edit + inpaint per block | Draw pen/eraser over text → auto/manual inpaint | drawingpanel.py:inpaintRect (1559); module_manager.py:inpaint (425)/_inpaint (431) | mask saved to mask/, inpainted to inpainted/ | — | — |
| 7 | Text edit + rich format (bold/italic/fill/stroke) | Textedit mode, double-click block, format toolbar | text_engine/editing/*; formatting/panel.py; effects/* | live re-render of block | — | — |
| 8 | Rotate block | Shape control rotate handle | text_engine/shape_control.py:rotateFromScene (923) | block angle changes, re-render | — | — |
| 9 | Save project (Ctrl+S) | Save btn | mainwindow.py:~1658 save flow; proj_imgtrans.py:save (1004) | JSON atomic write (.tmp→replace, .backup opt) | — | — |
| 10 | Export typeset result | Save with result / export | mainwindow.py:1658+ → canvas.render_result_img() → proj.get_result_path | PNG/JPG in result/ | — | — |
| 11 | Global search & replace | Ctrl+G | mainwindowbars.py:globalSearchChecker (110); global_search_widget.py:GlobalSearchWidget (294) | cross-page search panel w/ replace-all | — | — |
| 12 | Mask dilate (post-process) | Config slider dilate | drawingpanel.py:post_process_mask (651) → cv2.dilate | thicker mask pre-inpaint | — | — |
| 13 | Median filter (detector config) | Detector combobox 'median' | utils/shared.py:59 CONFIG_COMBOBOX_MIDEAN; detector_ysg*.py:64,85 | mask refinement mode option | — | — |
| 14 | Batch pipeline over page range | Run Pipeline dialog | run_pipeline_dialog.py:RunPipelineDialog (343) → runImgtransPipeline | detect+OCR+translate+inpaint unattended | — | — |
| 15 | Export DOCX (dump_doc) | IO thread export | proj_imgtrans.py:dump_doc (1166) ← io_thread.py:138 | .docx w/ bubble cuts + metadata | — | — |
| 16 | Export txt/md source+translation | Menu dump_txt | proj_imgtrans.py:dump_txt (1207) | *_source.txt / *_translation.md | — | — |
| 17 | RTL text rendering (Arabic target) | Set Arabic target, render | horizontal_layout.py:297,339 (QTextBlock.textDirection) | Qt internal bidi; RTL alignment/shift correct | — | — |
| 18 | Vertical text layout (JP) | Vertical fmt toggle | text_engine/vertical_layout.py | vertical glyph flow, tate-chu-yoko | — | — |
| 19 | Text transforms (bend/sine/grid/projective) | Transform toolbar | text_engine/transforms/* (registry.py) | warped glyph rendering | — | — |
| 20 | Text effects (stroke/shadow/glow/filters) | Effects panel | text_engine/effects/*; effects/filters/* | layered effect render | — | — |
| 21 | Undo/redo incl text ops | Ctrl+Z | text_engine/editing/commands.py; drawing_commands.py | state restored | — | — |
| 22 | Module install on missing dep | Dialog when module import fails | module_manager.py:installMissingPackagesAndSetModule (325) | pip install then module set | — | — |
