# BallonsTranslator — Architecture Map (Phase 15 deliverable)
Pin: commit `7fe9979f1233eb8edb5f431c060d2493efbc995b`, v1.5.20 (pyproject), tree `289b0cab`, 2026-10-31. Verified by P15-01 + adversarially by P15-10.

## 1. System Shape
PyQt5/6 (qtpy) desktop app, frameless MainWindow (TitleBar/LeftBar/BottomBar + QSplitter[LLMContextEditor | Canvas | DrawingPanel/TextPanel]); config in floating FramelessWindow. Threading = QThread + signals only (io_thread: ImgSave/Export/Import/Merge; module_manager: Inpaint/TextDetect/OCR/Translate threads + ImgtransThread pipeline). Plugin architecture: lazy_registry + per-module `dependencies` attrs (registry decorators @register_translator/@register_OCR/@register_inpainter).

## 2. Layering (import graph: 271 modules, 951 edges — full DAG in package-dag.dot)
- modules→ui: **0 edges** (clean seam; ui→modules = 15 intended edges via module_manager)
- utils→modules: 1 violation (utils.text_processing → modules.prepare_local_files)
- Hubs (in-degree): utils.shared 55, utils 51, utils.config/logger 43, utils.fontformat 32
- **6 SCC cycles**: modules-core registry (12 mods), codex↔llm_chat↔openai_responses, text_engine.geometry↔item, UI SCC (10 mods: canvas↔shared_widget↔effects/formatting/transforms), codex_account↔codex_sign_in, framelesswindow qt5/qt6 dispatch

## 3. AST Census (374 .py; details in architecture-ast-census.md)
1018 classes, 8383 functions (6812 methods). God classes: TextEffectRenderer 176 methods/4866 LOC, MainWindow 146/2599, TextBlkItem 135/2160, Canvas 109/1755, ModuleManager 86. Largest fn: ConfigPanel.__init__ 722 LOC; VerticalTextDocumentLayout.layoutBlock 617. Docstrings: classes 38%, methods 8.3%. Type hints: methods 61%.

## 4. Subsystem Deep-Dives (separate docs, each with file:class:function evidence)
| Subsystem | Doc | Scale | Core |
|---|---|---|---|
| UI + text_engine | architecture-ui-textengine.md | ui/ 144f/77K LOC; text_engine 71f/46.6K | QTextDocument+QAbstractTextDocumentLayout (H/V), Qt shaping (QTextLayout/QGlyphRun/QRawFont), rich text via HTML+CSS annotations (emphasis/TCY/ruby), transforms {projective,bend,sine,grid}, effects renderer 5022 LOC + plugin filters (noise/grain/blur/bloom/glitch/ink_brush), 3 undo stacks + 28 QUndoCommands, 8-handle shape control (resize+rotate), session-first mouse dispatch |
| Detection+OCR | architecture-detection-ocr.md | detector 17f/4.9K; ocr 22f/6.8K | 5 detectors registered (CTD 3-in-1 YOLOv5s+UNet+DBHead — blocks from DB textlines, YOLO boxes discarded by group_output; ctbd RT-DETR w/ bubble classes; ysg variants; stariver cloud); **14 OCR engines** (7 local-torch/onnx, 2 OS-native, 4 cloud + LLMOCR w/ numbered-box JSON); pipeline QThread parallel-translate; restore_ocr_empty; 11 local model bundles (Zenith-cloud-only forfeits) |
| Translation | architecture-translation.md | 19f/5K | **14 translators** (no bing in HEAD); LLMTranslator: 1 JSON request/page, strict json_schema, retry 5×7s, context-length recovery, prompt caching GPT≥5.6, rolling compacted memory ≤600w + page summaries ≤500w persisted in project, glossary (json/txt/tsv), token-budgeted sliding history (10k/50%), NO character profiles, no alternatives/proofread; embedded Google key trans_google.py:19 |
| Inpainting | architecture-inpaint.md | 9f/3.1K | 7 inpainters (tela/patchmatch/aot/lama_mpe/lama_large_512px-default/flux2-klein + LLMInpaint cloud); LLMInpaint: mask 2nd PNG white≥128=repaint, mask-optional, OpenRouter/OpenAI-compat/Gemini/codex routing, retry 3×7s, throttle 5rpm, ≤1280px, local compositing; check_need_inpaint: extract_ballon_mask Canny70/140 flood → median bg → **thresh = 7 if std(std_rgb)>1 else 10**; white=repaint; 1.7× window; no median-filter dialog in current BT (legacy) |

## 5. RTL/Arabic in BT (the parity-critical fact)
**NO custom bidi/shaping code — no fribidi anywhere.** Qt's engine does everything. Only 2 explicit checks: horizontal_layout.py:297,339 (`textDirection()==RightToLeft` for space-alignment/caret) + vertical_layout.py:2175 (bidi caret). Arabic IS a supported target ('ar' in lang_map of 7 MT translators + LLM + constants dir:rtl). No Arabic UI locale. **Consequence: any non-Qt reimplementation (Zenith HB+bidi-lite) must supply its own full bidi+shaping — BT's precedent justifies using a proven bidi engine, not a lite one.**

## 6. Counts CORRECTED (vs prior claims)
Translators **14** (not 16; bing absent in HEAD, +pseudo "Copy Source"); OCR **14** (not 13); inpainters **7** ✓; 374 .py ✓; tests 99 ✓. Persistence: `imgtrans_<dirname>.json` (folder-name-keyed), atomic .tmp+os.replace with optional .backup; dirs mask/ inpainted/ result/ assets/ (sha256-addressed raster store, 32MiB/64Mpx caps).
