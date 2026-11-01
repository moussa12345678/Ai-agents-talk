# BallonsTranslator — Feature Implementation Evidence (Phase 15 deliverable)
Every row cites file:class/function actually read in this phase. Basis for the Phase 16/17/18 parity matrices. BT pin: 7fe9979 v1.5.20.

## Editor / Canvas
| Feature | Evidence (file:function/class) |
|---|---|
| Open image folder → project | io_thread.py:ImportThread; proj_imgtrans.py:ProjImgTrans.load/openDir; mainwindow.py:leftBar.open_dir |
| Page navigation | mainwindow pageList + currentItemChanged signal → Canvas.updateCanvas → updateLayers → populateSceneTextitems |
| Selection & multi-select | canvas.py session dispatch (rubber-band session); TextBlkItem focus |
| Move/resize/rotate (8 handles + angle) | shape_control.py:TextBlkShapeControl (8 handles, rotate w/ angle label); drawing_commands transform commands |
| Rich text editing (per-selection) | text_engine/editing/** (QTextDocument HTML+CSS); annotations.py: emphasis, TCY, ruby, letter/line-spacing |
| Auto font-size / auto line-break | SceneTextManager.layout_textblk; horizontal/vertical_layout.py |
| Vertical text layout | VerticalTextDocumentLayout.layoutBlock (617 LOC); get_transformed_region rotates vertical JP |
| Transforms (projective/bend/sine/grid) | text_engine/transforms/** |
| Effects stack + filters | text_engine/effects/renderer.py (5022 LOC, TextEffectRenderer 176 methods) + filters/: noise, grain, gaussian_blur, bloom, glitch, ink_brush (FILTER_META plugin registry) |
| Undo/redo | 3 QUndoStacks + 28 QUndoCommand classes (drawing_commands.py; Stroke/Inpaint/transform commands enumerated in architecture-ui-textengine.md) |
| Find & replace | page_search_widget.py (case/word/regex toggles, replace one/all); global_search_widget.py (project-wide + jump) |
| Shortcuts | Full list in architecture-ui-textengine.md (Ctrl+F/G, P/T, F5, A/D, W, H/R/J/B…) |

## Detection / OCR
| Feature | Evidence |
|---|---|
| Auto text detection | detector_ctd.py:ComicTextDetector._detect → CTDModel.__call__ → postprocess_yolo/non_max_suppression → SegDetectorRepresenter.boxes_from_bitmap → refine_mask (top-k gray/otsu color-cluster + min-XOR CC merge + 5×5 dilate) → save_mask |
| Bubble detection | detector_ctbd.py (RT-DETR-V2 ONNX, bubble vs text_bubble/text_free classes, ImageSlicer for tall pages) — CTD itself has NO bubble/SFX classes |
| Re-detect keep-existing | keep_exist_textlines (blocks+mask OR-merge) |
| OCR per block | ocr/base.py:run_ocr→_ocr_blk_list→ocr_img(crop); 14 engines (architecture-detection-ocr.md table) |
| Empty-OCR cleanup | restore_ocr_empty (deletes empty blocks, un-marks mask) |
| Cloud OCR | google_vision, google_lens_exp, stariver_ocr, LLMOCR (page-level numbered-box JSON, reading order) |

## Translation
| Feature | Evidence |
|---|---|
| LLM batch translate (1 request/page) | trans_llm.py:assemble_translation_request → LLMChatRequester.request_chat_completion; strict json_schema; parser accepts fenced/dict/list; retry 5×7s |
| Context: rolling memory + page summaries | proj_imgtrans llm_compact_memory (≤600 words) + per-page ≤500 words, persisted in project JSON |
| Glossary | modules/context/glossary.py (json/txt/tsv, matching/all modes) |
| Token-budgeted history | translation_context.py (10k default, 50% low-water, adjacency-gated) |
| Per-block retranslate | canvas.run_blktrans → runBlktransPipeline |
| MT providers | 13 + Copy Source (architecture-translation.md table; embedded key trans_google.py:19) |
| Pre/post-MT substitution, opencc | module config + funcmaps |

## Inpainting / Cleanup
| Feature | Evidence |
|---|---|
| check_need_inpaint flat-fill fast path | inpaint/base.py + textblock_mask.py:extract_ballon_mask (Canny 70/140 flood) → median bg → thresh=7 (textured) / 10 (uniform) → solid fill, no model |
| Mask from detection | detector mask direct; per-block: canny_flood/connected_canny_flood; LLM: region_mask all-255 |
| 7 inpaint engines | inpaint_default.py registrations + inpaint_llm.py (architecture-inpaint.md table) |
| Cloud inpaint (LLMInpaint) | mask 2nd PNG (white≥128), mask-optional, routing OpenRouter/OpenAI-compat/Gemini/codex, retry 3×7s, throttle 5rpm, ≤1280px, local compositing np.where(masked) |
| Manual mask tools | drawingpanel.py: brush (circle/rect/wand, wheel-scale, Ctrl-accumulate), eraser (restore original), magic wand (floodFill MASK_ONLY, tol 32, ±range dilate/erode, 3 fill modes, async hover preview), rect tool (canny_flood + Dilate slider) |
| Per-block crop inpaint | enlarge_window(ratio=1.7); mask[xyxy]=0 |

## Persistence / Export
| Feature | Evidence |
|---|---|
| Project save (atomic) | proj_imgtrans.py:save — .tmp + os.replace + optional .backup; imgtrans_<dirname>.json |
| 4 sidecar dirs | mask/ inpainted/ result/ assets/ (sha256 store, caps) |
| Typeset image export | Canvas.render_result_img (QGraphicsScene.render scale 1.0 — WYSIWYG by construction) → io_utils.imwrite (png/jpg/webp/jxl/bmp + quality params) |
| DOCX export | proj_imgtrans.py:dump_doc (bubcuts + JPG metadata); TXT/MD; PS bridge (ps_bridge_dialog JSX round-trip) |

## Threading / Misc
Pipeline QThreads (ImgtransThread: detect→OCR→parallel-translate→inpaint), failure = page-tagged dialog + stop; numba warmups deferred QTimer(0); LLM context editor dock; Codex account sign-in; updater.
