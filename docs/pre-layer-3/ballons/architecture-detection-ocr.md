# P15-06 — Detection + OCR Subsystem Deep-Dive (BallonsTranslator reference, READ-ONLY)

Scope: `ballontranslator/modules/textdetector/**`, `ballontranslator/modules/ocr/**`, `utils/proj_imgtrans.py`, `utils/textblock_mask.py`, `utils/textblock.py` (shared), `ui/module_manager.py` (orchestrator — ProjImgTrans is project state, not the pipeline runner).

---

## 1. Detection subsystem

### Base interface (`modules/textdetector/base.py`)
- `TEXTDETECTORS = Registry('textdetectors')`; `register_textdetectors`.
- `class TextDetectorBase(BaseModule)`:
  - `detect(img: np.ndarray, proj: ProjImgTrans = None) -> Tuple[np.ndarray, List[TextBlock]]` — lazy-loads model, RGBA→RGB, runs `_detect`, stamps `blk.det_model = self.name`, wraps non-ModuleRunError exceptions in `ModuleRunError('textdetector', name, e)`.
  - `_detect(img, proj) -> (mask, blk_list)` (abstract); `setup_detector()` (abstract, legacy).

### Registry — 5 detectors
| name | file | backend | model(s) | notes |
|---|---|---|---|---|
| `ctd` | detector_ctd.py | torch / cv2.dnn | `data/models/comictextdetector.pt` (+`.pt.onnx` for CPU), HF `dreMaz/mit_models` | default detector |
| `ctbd` | detector_ctbd.py | onnxruntime | `data/models/CTBD/detector.onnx` (HF `ogkalu/comic-text-and-bubble-detector`, RT-DETR-V2) | bubble+text classes, image slicer |
| `ysgyolo` | detector_ysg.py | ultralytics torch | `ysgyolo_yolo26_2.0.pt`, `ysgyolo_yolo26OBB_2.0.pt` (+ any `*.pt` user ckpt) | labels: balloon/qipao/shuqing(抒情)/changfangtiao(长方条)/hengxie(横斜)/other |
| `ysg_ctd` | detector_ysg_ctd.py | ultralytics + CTD | YSG ckpt **and** CTD .pt/.onnx (4 downloads) | YSG blocks + CTD glyph masks |
| `stariver_ocr` | detector_stariver.py | **cloud HTTP** | none | 团子/星河云 manga endpoint; same registry name as the OCR engine |

### CTD pipeline (`ctd/inference.py` `TextDetector` == `CTDModel`, `ctd/__init__.py`)
Model weights (basemodel.py `get_base_det_models`): one `.pt` dict with **3 sub-nets** loaded from `torch.load`:
- `blk_det` — YOLOv5s checkpoint (`load_yolov5_ckpt`), truncated to out_indices [1,3,5,7,9]; used as backbone/FPN.
- `text_seg` — `UnetHead` (C3 blocks + ConvTranspose ups): outputs per-pixel text mask (sigmoid).
- `text_det` — `DBHead(64)`: differentiable-binarization head → (shrink_maps, threshold_maps).

`TextDetBaseDNN` = ONNX variant via `cv2.dnn.readNetFromONNX` (1024 fixed, CPU only; some OpenCV builds swap output order — detected & swapped at runtime).

`__call__(img, refine_mode=REFINEMASK_INPAINT, keep_undetected_mask=False) -> (mask, mask_refined, blk_list)`:
1. `det_rearrange_forward(img, det_batch_forward_ctd, tgt_size=detect_size, max_batch_size≤det_rearrange_max_batches, device)` — if `down_scale_ratio > 2.5 AND aspect_ratio > 3` (extremely tall/wide strips): transpose wide→tall, cut into overlapping patches (`einops`), batch them, un-rearrange with interleave averaging. Else returns (None, None).
2. Normal path: `preprocess_img` letterbox → detect_size (param: 896/1024/1152/1280, default **1280** GPU; ONNX fixed 1024), stride 64; `self.net(img_in)` → `blks, mask, lines_map`.
3. `postprocess_yolo(blks, conf_thresh=0.4, nms_thresh=0.35, resize_ratio)` — yolov5 `non_max_suppression`, scale boxes back.
4. `postprocess_mask(mask)` → uint8 0/255. `SegDetectorRepresenter(thresh=0.3)` (db_utils.py, DB post-proc: binarize>0.3 → findContours → box_score_fast → unclip_ratio 1.5 via pyclipper/shapely) → line quadrilaterals + scores; **box_thresh filter 0.6** kept.
5. **`group_output([], lines, im_w, im_h, mask, canvas=img)`** (utils/textblock.py:931) — NOTE: YOLO block boxes are **passed as an empty list** — the `blk_det` detection output is discarded; its lang classes (eng/ja/unknown via `lang_list`) are unused. All blocks are built purely from DB textlines:
   - per line `sort_pnts` → vertical flag; assign line to best-overlap block (score>0.4 `union_area/line_area`); unassigned lines with mask coverage > 0.1 become scattered blocks (ver/hor);
   - blocks with no lines kept if mask coverage ≥ 0.1; `examine_textblk` (angle, font_size = norm/len(lines), distance-to-origin, vertical origin=(im_w,0) → RTL);
   - scattered hor/ver merged with `merge_textlines` (font-size tol, distance tol);
   - `sort_regions` grid sort (auto right-to-left if any vertical blocks);
   - de-dup: drop block if intersection/area > 0.9 with a kept block.
6. `refine_mask(img, mask, blk_list, refine_mode)` (ctd/textmask.py) — per-block `enlarge_window` crop → candidate masks `get_topk_masklist` (gray histogram of eroded mask region, top-3 colors ±30 inRange) + `get_otsuthresh_masklist` (per-BGR-channel Otsu, min-XOR polarity via `minxor_thresh`) → `merge_mask_list`: greedy per-connected-component merge minimizing XOR vs predicted mask, skip w*h<3; **REFINEMASK_INPAINT → dilate 5×5**; hole-fill via connectedComponents of ¬mask (fill XOR-reducing holes). `REFINEMASK_ANNOTATION` skips the dilate.
7. Optional `refine_undetected_mask` (annotation mode / `model2annotations`): mask CCs (area>50) with <50% overlap to any block become extra TextBlocks and OR their refined mask.
8. `detector_ctd._detect` then applies font-size multiplier/max/min params and optional mask dilate (`mask dilate size` param, default 3, ellipse 2k+1).

Detection-related functions (signatures):
- inference.py: `det_rearrange_forward(img, dbnet_batch_forward, tgt_size=1280, max_batch_size=4, device='cuda', crop_as_square=False, verbose=False)`, `model2annotations(model_path, img_dir_list, save_dir, save_json=False)`, `preprocess_img(img, detect_size=(1024,1024), device='cpu', bgr2rgb=True, half=False, to_tensor=True)`, `postprocess_mask(img, thresh=None)`, `postprocess_yolo(det, conf_thresh, nms_thresh, resize_ratio, sort_func=None)`.
- basemodel.py: `get_base_det_models(model_path, device='cpu', half=False, act='leaky')`; `TextDetBase.forward(features)->(blks[0], mask, lines)`; `TextDetBaseDNN.__call__(im_in)`; training scaffold `TextDetector(nn.Module)` with `initialize_db/train_mask/train_db`.
- textmask.py: `get_topk_color(color_list, bins, k=3, color_var=10, bin_tol=0.001)`, `minxor_thresh(threshed, mask, dilate=False)`, `get_otsuthresh_masklist(img, pred_mask, per_channel=False)`, `get_topk_masklist(im_grey, pred_mask)`, `merge_mask_list(mask_list, pred_mask, blk=None, pred_thresh=30, text_window=None, filter_with_lines=False, refine_mode=REFINEMASK_INPAINT)`, `refine_undetected_mask(img, mask_pred, mask_refined, blk_list, refine_mode)`, `refine_mask(img, pred_mask, blk_list, refine_mode=REFINEMASK_INPAINT)`.
- db_utils.py: `SegDetectorRepresenter(thresh=0.3, box_thresh=0.7, max_candidates=1000, unclip_ratio=1.5).__call__(batch, pred, is_output_polygon=False, height=None, width=None)` (+ `binarize`, `polygons_from_bitmap`, `boxes_from_bitmap`, `box_score_fast`, `unclip`, `get_mini_boxes`), `iou_rotate(box_a, box_b, method='union')`.
- textblock.py: `group_output(blks, lines, im_w, im_h, mask=None, sort_blklist=True, canvas=None)`, `examine_textblk(blk, im_w, im_h, sort=False)`, `sort_regions(regions, right_to_left=None)`, `try_merge_textline(blk, blk2, fntsize_tol=1.7, distance_tol=2, canvas=None)`, `merge_textlines(blk_list, canvas=None, fntsize_tol=1.7)`, `split_textblk(blk)`, `mit_merge_textlines(textlines, width, height, verbose=False)`, `collect_textblock_regions(img, textblk_lst, text_height=48, maxwidth=8100, split_textblk=False, seg_func=None)`, `TextBlock.get_transformed_region(img, idx, textheight, maxwidth=None)`.
- detector_ctbd.py: `calculate_iou(rect1, rect2)`, `do_rectangles_overlap(rect1, rect2, iou_threshold=0.2)`, `does_rectangle_fit(bigger_rect, smaller_rect)`, `filter_bounding_boxes(bboxes, width_tolerance=5, height_tolerance=5)`, `adjust_text_line_coordinates(line, x_off, y_off, image_shape)`, `detect_content_in_bbox(...)`, `get_inpaint_bboxes(...)`, `create_unified_mask(input_mask, method='hull')`, `merge_duplicate_boxes(boxes, iou_thresh)`, `remove_contained_boxes(boxes, threshold)`, `ImageSlicer(logger, **kwargs)` with `should_slice/calculate_slice_params/get_slice/adjust_box_coordinates/box_contained/merge_overlapping_boxes/process_slices_for_detection`.
- detector_ysg.py: `find_model_paths(model_dir, prefixes)`, `update_ckpt_list()`.

**No SFX classification anywhere.** Bubble/text distinction exists only in `ctbd` (labels 0=bubble, 1/2=text → `text_bubble` vs `text_free` via containment/overlap; param `text_region_filter: all|text_bubble|text_free`) and as YSG bubble-type labels. CTD's cls head would have been language (eng/ja/unknown) but is unused (see step 5).

### CTBD specifics
ONNX input 640×640 (+`orig_target_sizes`); confidence_threshold 0.3; `ImageSlicer` (H/W>3.5 → slices at target ratio 3.0, overlap 0.2, min-last 0.7) with cross-seam `merge_overlapping_boxes` (IoU 0.2 / y-dist 0.1 / containment 0.85); `merge_duplicate_boxes` (IoU 0.7), `remove_contained_boxes` (0.8). Inpaint mask = per-text-box `get_inpaint_bboxes` → `detect_content_in_bbox` (Canny/contour line regions) → filled rects → dilate 4 → optional `create_unified_mask` (none/rectangle/hull). TextBlocks get `label`/`bubble_xyxy`/`text_class` attrs. Tests: tests/test_ctbd_detector.py.

### YSG specifics
`ultralytics.YOLO` or `RTDETR` (if 'rtdetr' in filename); predict with `agnostic_nms=True`; standard boxes → rect fill + `xywh2xyxypoly`, OBB → `xyxyxyxy` polys; merge via `mit_merge_textlines` (Quadrilateral clustering, from zyddnys manga-image-translator) or per-line blocks via `sort_pnts`+`examine_textblk`; `sort_regions`; font-size multiplier params; mask dilate 2. `ysg_ctd` adds `_combine_refined_mask(fine_mask, blocks, ctd_blocks)` — clips CTD refined mask to each YSG line polygon; if a CTD box covers ≥25% of the line and refined pixels exist use them, else keep full polygon box mask; CTD inference failure → warning + fallback to YSG polygon masks. Tests: tests/test_ysg_ctd_detector.py.

### Stariver cloud detector
Token via POST `capiv1.ap-sh.starivercs.cn/OCR/Admin/Login`; image scaled to short side 1536 (768 low-accuracy), JPEG base64 → POST `dl.ap-qz.starivercs.cn/v2/manga_trans/advanced/manga_ocr` with `{mask:true, refine, filtrate, disable_skip_area, detect_scale, merge_threshold, force_expand}`; response → TextBlocks (block/line coordinates, language, is_vertical, texts with `<skip>` stripped, text_size → font size w/ offset/min/max/multiplier, fg/bg colors) + base64 mask → `expand_mask` (square kernel = 1% of min dim) → resize back. No text → returns `(None, [])`.

### Panel finder (`modules/textdetector/panel_finder.py`) — NOT wired into the pipeline
Standalone CLI/script (shapely): `panel_process_image` (blur 7, thresh 200, 10px white border, invert), `calc_panel_contours` (RETR_EXTERNAL, min area 10000, convexHull, `remove_contained_contours`), `order_panels` (vertical bbox groups → `order_read_direction_scores = -y + x`, manga RTL reading order), `closest_text_to_panel_index` (shapely `nearest_points`), `reorder_boxes_indices`, `save_draw_contours`, `save_panel_text_order`, `reorder_text_block_data` (rewrites saved `imgtrans_*.json`). No runtime import from the UI pipeline.

### "Detect multiple times" = `pcfg.module.keep_exist_textlines` (config.py:93)
Re-running detection does **not** clear pages (mainwindow.py:2285); module_manager.py:1133-1138: existing blocks are prepended to new `blk_list`, re-`sort_regions`, and the saved mask is `np.bitwise_or`-ed with the fresh mask — detection results accumulate across runs.

---

## 2. OCR inventory — 14 registered names (mission said 13; `ocr_mit.py` registers two, and 2 are platform-gated)

Common API (`modules/ocr/base.py`): `OCRBase.run_ocr(img, blk_list=None, *args, **kwargs) -> List[TextBlock] | str`
- Lazy model load; RGBA→RGB; `blk_list is None` → `ocr_img(img)` returns plain str; single TextBlock accepted.
- Clears `blk.text` (except module `none_ocr`), snapshots originals; calls overridable `_ocr_blk_list(img, blk_list, ...)`; **default `_ocr_blk_list` crops `img[y1:y2, x1:x2]` per blk.xyxy and sets `blk.text = self.ocr_img(crop)`**; may return reordered list (canonical order).
- Post: `postprocess_ocr_text(text, pcfg.ocr_sublist, pcfg.module.ocr_text_postprocess)` (keyword substitution + letter-case modes); optional `pcfg.module.ocr_font_detect` → `_detect_fonts` (utils/font_detect → `_detected_font_name/confidence`, best-effort).
- On exception: restores original texts and re-raises (`ModuleRunError('ocr', ...)` wrap for generic exceptions).
- `_line_only = True` (mit48px family) signals line-region engines; regions from `collect_textblock_regions` using `TextBlock.get_transformed_region` (perspective homography; vertical lines rotated `ROTATE_90_COUNTERCLOCKWISE`; CTD horizontal boxes expanded by 10% of font size).

| # | registry name | file | engine | model / files | local? | JP vertical | notes |
|---|---|---|---|---|---|---|---|
| 1 | `mit48px` | ocr_mit.py (+mit48px.py) | torch AR transformer (ConvNeXt feat + XPOS2D, beam=5, max_seq 255) | `data/models/ocr_ar_48px.ckpt` + `data/alphabet-all-v7.txt` (HF zyddnys/manga-image-translator) | local torch | yes (line regions pre-rotated; 48px height) | `_line_only`; chunked (16) batch; predicts per-char fg/bg colors → `update_font_colors`; drops prob<0.2 |
| 2 | `mit48px_ctc` | ocr_mit.py (+mit48px_ctc.py) | torch CTC | `mit48pxctc_ocr.ckpt` + `alphabet-all-v5.txt` | local torch | yes | same MITModels base |
| 3 | `manga_ocr` | ocr_manga.py | HF VisionEncoderDecoder | `data/models/manga-ocr-base` (kha-white) | local torch | yes (manga-tuned) | post_process: strip spaces, …→..., jaconv h2z |
| 4 | `hayai_ocr_v2` | ocr_hayai.py | HF AutoModel (trust_remote_code) + SigLIP2 processor | `data/models/hayai-ocr-v2` (JustANormalTinkerer) | local torch | yes | max_num_patches 256/384/512; max 128 tokens |
| 5 | `PaddleOCRVLManga` | ocr_paddleVL_manga.py | HF AutoModelForCausalLM | `data/models/PaddleOCR-VL-For-Manga` (jzhang533) | local torch | yes (manga VL) | prompt "OCR:", max_new_tokens 512, crop ≤1024 dim |
| 6 | `ppv6_onnx` | ocr_ppv6_onnx.py | OnnxOCR TextRecognizer (utils/onnxocr.py), SVTR_LCNet | `data/models/PP-OCRv6_medium_rec_onnx/inference.onnx` (+yml→dict) | local onnxruntime | crops per line polygon (`get_rotate_crop_image`, rot90 if h/w≥1.5) | rec-only; batch=6, score≥0.3; `ocr_img` unsupported (returns '') |
| 7 | `google_screen_ai_ocr` | ocr_screen_ai.py | Chrome Screen AI native lib (ctypes + protobuf) | `data/models/screen_ai/resources/{libchromescreenai.so, chrome_screen_ai.dll}` | local native | language-agnostic | light_mode; newline_handling |
| 8 | `windows_ocr` | ocr_windows.py | WinRT `OcrEngine` (winsdk) | OS language packs | local OS (Win10+) | per packs | registered only on Windows w/ packs |
| 9 | `macos_ocr` | ocr_macos.py | Apple Vision `VNRecognizeTextRequest` (pyobjc) | OS | local OS (macOS 10.15+) | per Vision langs | confidence filter 0.1 |
| 10 | `google_vision` | ocr_google_vision.py | Google Cloud Vision `TEXT_DETECTION` | — | **cloud** (api key; httpx, proxy, delay, language hints) | yes | full-text str; newline modes |
| 11 | `google_lens_exp` | ocr_lens_proto.py | reverse-engineered Google Lens protobuf API (betterproto/owcr) | — | **cloud** | yes | delay 1.5s, target_language, proxy |
| 12 | `paddle_vl` | ocr_paddle_VL.py | user-hosted PaddleOCR-VL HTTP service | — | **local server** (127.0.0.1:8080 `/layout-parsing`) | yes | markdown→text cleanup; 3 retries |
| 13 | `stariver_ocr` | ocr_stariver.py | 团子/星河云 manga_ocr API | — | **cloud** (User/Password→token) | yes | joins block texts, strips `<skip>` |
| 14 | `LLMOCR` | ocr_llm.py | OpenAI-compatible vision LLM profile or Codex | — | **cloud** | yes (prompt-driven) | block-by-block or **page-level**: annotated page with numbered boxes, strict JSON schema {texts, order}, reading-order re-sort, per-block fallback on failure |

Edge cases: no engine special-cases single chars/SFX; MIT beam search (255 cap) & manga_ocr strongest for isolated glyphs; ppv6 drops score<0.3 crops; google_vision/lens/screen_ai return '' on failure instead of raising; pipeline-level `restore_ocr_empty` deletes blocks whose OCR came back empty.

---

## 3. Auto-flow orchestration

`ProjImgTrans` (utils/proj_imgtrans.py) is **project state only** (pages dict, mask/inpainted/result dirs, per-page `RunStatus` progress: `begin_detection`, `update_page_progress(imgname, RunStatus.FIN_DET/FIN_OCR/FIN_INPAINT)`, `mark_translation_finished`, `save_mask/load_mask_by_imgname`, `save_inpainted/load_inpainted_by_imgname`). **The pipeline is `ui/module_manager.py` `ImgtransThread._imgtrans_pipeline`** (QThread; `run()` executes `self.job`):

1. `mainwindow.on_run_imgtrans(continue_mode, render_only, pages_to_process)` gates stages via `pcfg.module.enable_detect/ocr/translate/inpaint`; continue-mode selects only unfinished pages; clears page progress; clears blocks unless `keep_exist_textlines`.
2. Per page (sequential in the ImgtransThread QThread):
   - **Detect**: `begin_detection` (invalidates old translations), `mask, blk_list = textdetector.detect(img, proj)`; `ModuleRunError` → error dialog w/ page key + `requestStop()` (pipeline breaks). `keep_exist_textlines` → prepend old blocks + `sort_regions` + mask OR. `proj.pages[imgname] = blk_list`. Mask saved immediately only if OCR disabled. Progress `FIN_DET`.
   - **OCR**: `ocr.run_ocr(img, blk_list)` — LLMOCR additionally gets `full_page=True` (historical 2-arg contract preserved for custom modules). If a list is returned it replaces blk_list (LLMOCR reading-order). `pcfg.restore_ocr_empty`: blocks with `text_is_empty(get_text())` are removed, their region cleared from the mask (`get_block_mask(xywh, mask, blk.angle)`), and previously inpainted pixels restored from source; mask re-saved. OCR failure → dialog + stop. Progress `FIN_OCR`.
   - **Translate**: three modes — (a) `parallel_trans` (translator not computational + not low_vram): `TranslateThread.runTranslatePipeline` runs a *second QThread* consuming `push_pagekey_queue(imgname)` while detection/OCR continue; (b) inline `_translate_full_page` after OCR; (c) `low_vram_trans`: after the page loop `unload_modules(['textdetector','inpainter','ocr'])` + `soft_empty_cache()`, then translate all pages.
   - **Inpaint**: mask from memory or `load_mask_by_imgname`; `inpainter.inpaint(img, mask, blk_list)` → `save_inpainted` (LLM inpainter allowed with mask None). Failure → dialog (generic exceptions don't stop the run).
3. Selected-block pipeline `_blktrans_pipeline(blk_list, mode, blk_ids)`: mode 0 OCR-only, 1 OCR+translate, 2 +inpaint; block-level inpaint uses `enlarge_window`, `get_maskseg_method()` (or `region_mask` for LLM inpainter), `post_process_mask`, storing `blk.region_inpaint_dict = {img, mask, inpaint_rect, inpainted}`.
4. Module lifecycle: `ModuleThread` subclasses (`TextDetectThread/OCRThread/TranslateThread/InpaintThread`) do dependency check → `ensure_module_files` (sha256-pinned downloads) → lazy import → `load_model()` off the UI thread; `unload_modules` + `soft_empty_cache`; per-stage counters drive progress UI; LLM setup errors routed to key/model/base-url dialogs (lock-deduped).

Failure modes: no text detected → empty mask/blk_list (stariver returns `None, []`); detection/OCR exceptions abort the run with page-tagged dialogs; empty OCR text → optional block removal + mask un-marking; translation errors per page logged + dialog, pipeline continues (TODO retry/skip).

---

## 4. Inpaint mask generation from detection (`utils/textblock_mask.py`)

Two distinct mask sources:
1. **Pipeline mask** (full-page) = detector output directly (CTD's `refine_mask` glyph mask, CTBD rect/hull mask, YSG polygons, stariver cloud mask) + per-detector dilate.
2. **Block-time / redraw mask** via `ui/funcmaps.py get_maskseg_method()` → `[canny_flood, connected_canny_flood, existing_mask][pcfg.drawpanel.rectool_method]` (`region_mask` for LLM inpaint). Signature: `(img, mask, show_process=False, inpaint_sdthresh=10, **kwargs) -> (mask, ballon_mask, bub_dict)`:
   - `canny_flood`: adaptive rescale (0.6 if >300px, 1.4 if <120px); GaussianBlur 3 → Canny(70,140); candidate contours ≥40% img area; center-seed `floodFill` (lo/upDiff 10) → balloon mask; erode+AND loop until text/outer ≥0.85; `bg_mask = text ∪ ¬balloon`; `bground_calculator` (mean + gray sd); `letter_calculator` (Otsu, polarity by bg brightness) → letter rgb + threshed text mask; **`need_inpaint = sd ≥ 10`** (flat bg → solid-color fill suffices); `bub_dict = {rgb, bground_rgb, inner_rect(+angle=-1), need_inpaint}`.
   - `connected_canny_flood`: `ccctest` picks best of R/G/B/gray channel by count of text-sized CCs (with polarity); Otsu; `find_outermask` (largest CC + border + contour candidates ≥30% + center floodFill); text = small CCs (<40% area) ∩ balloon; optional `strokewidth_check`; GaussianBlur 3 + re-threshold; same bub_dict.
   - `existing_mask(img, mask)` → passthrough; `region_mask(img, mask)` → all-255 (whole block; LLM inpaint path).
   - `extract_ballon_mask(img, mask)` → (balloon_mask, non_text_mask): Canny+dilate, smallest contour whose bbox covers the text-mask bbox and ANDs ≥ text_sum.
   - Zenith/PL3-119 note: BT's cleanup mask is a **prob-map-derived glyph mask (CTD) refined by color clustering (top-k gray/otsu, min-XOR CC merge) then dilated**, or at block level a **Canny/floodFill balloon-relative text mask** — not polygon "text bricks" — and `need_inpaint=False` with flat bg lets BT skip the inpainter and fill with `bground_rgb`.

---

## 5. Local-AI census (what Zenith's cloud-only rule gives up)

**Detection**: `comictextdetector.pt` (torch: YOLOv5s blk_det + UNet text_seg + DB text_det) + `comictextdetector.pt.onnx` (cv2.dnn CPU); `CTBD/detector.onnx` (RT-DETR-V2, onnxruntime); `ysgyolo_yolo26_2.0.pt` + `ysgyolo_yolo26OBB_2.0.pt` (ultralytics/torch); ysg_ctd loads YSG **and** both CTD files. Deps: torch, torchvision, einops, ultralytics>=8.4.14, onnxruntime, pyclipper, shapely.

**OCR (local)**: `ocr_ar_48px.ckpt`+alphabet-v7 (torch); `mit48pxctc_ocr.ckpt`+alphabet-v5 (torch); `manga-ocr-base` (transformers/torch); `hayai-ocr-v2` (transformers + SigLIP2, torch); `PaddleOCR-VL-For-Manga` (transformers CausalLM, torch); `PP-OCRv6_medium_rec_onnx/inference.onnx` (onnxruntime); `screen_ai/resources` native Chrome ScreenAI binaries (ctypes/protobuf); OS engines WinRT OCR (winsdk) & Apple Vision (pyobjc); `paddle_vl` = external local HTTP server.

**Cloud-only**: google_vision, google_lens_exp, stariver_ocr (det+ocr), LLMOCR (OpenAI-compatible profiles/Codex).

**Infra**: torch_install_helper/torch_install_dialog, CUDA DLL discovery+preload (ocr_ppv6_onnx.py, detector_ctbd.py), `soft_empty_cache` VRAM management, sha256-pinned `download_file_list` per module, low-VRAM mode unloads det/ocr/inpaint before translation.

---

## Evidence pointers
- `modules/textdetector/base.py:27-53`; `ctd/inference.py:21,253-355`; `ctd/basemodel.py:204-249`; `ctd/textmask.py:42-169`; `db_utils.py:32-120`.
- `detector_ctd.py:16-95`; `detector_ctbd.py:278-918`; `detector_ysg.py:51-246`; `detector_ysg_ctd.py:62-307`; `detector_stariver.py:14-356`; `panel_finder.py` (standalone).
- `modules/ocr/base.py:49-158`; `ocr_mit.py:21-87`; `mit48px.py:110-221`; `ocr_manga.py:40-74`; `ocr_hayai.py:19-130`; `ocr_paddleVL_manga.py:13-147`; `ocr_ppv6_onnx.py:254-512`; `ocr_screen_ai.py:330-432`; `ocr_windows.py:42-70`; `ocr_macos.py:96-143`; `ocr_google_vision.py:17-260`; `ocr_lens_proto.py:147+`; `ocr_paddle_VL.py:13-217`; `ocr_stariver.py:12-196`; `ocr_llm.py:82-479`.
- `ui/module_manager.py:741-771` (ImgtransThread), `814-827`, `1055-1311` (_imgtrans_pipeline), `685-733` (translate queue thread), `931-1053` (_blktrans_pipeline), `1-160` (LLM dialog routing).
- `utils/textblock.py:561-632` (get_transformed_region), `754-823`, `931-1051` (group_output), `1068-1097`, `1100+` (mit_merge_textlines).
- `utils/textblock_mask.py:101-368`; `ui/funcmaps.py:11-12`; `utils/config.py:93,99-100,466`.
- Tests: `tests/test_ctbd_detector.py`, `tests/test_ysg_ctd_detector.py`, `tests/test_llm_ocr.py`, `tests/test_proj_imgtrans_translation_context.py`.
