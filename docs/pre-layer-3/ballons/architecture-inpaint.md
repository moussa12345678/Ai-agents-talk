# P15-08 — Inpainting / Cleanup Subsystem Deep-Dive (BallonsTranslator)

Root: `ballontranslator/` (NOT `modules/` at repo top — actual path `ballontranslator/modules/inpaint/`).
Related tests: `tests/test_llm_inpaint.py`, `test_drawing_inpainter.py`, `test_canvas_inpaint_lifecycle.py`, `test_inpaint_magic_wand.py`, `test_canvas_stroke_lifecycle.py`, `test_brush_lines.py`.

## 1. Inpainter inventory (registry `INPAINTERS`, base.py)

| # | key | class / file | model / weights | mode | mask input | quality / speed |
|---|-----|--------------|-----------------|------|-----------|-----------------|
| 1 | `opencv-tela` | `OpenCVInpainter` inpaint_default.py | none — `cv2.inpaint(img, mask, 3, cv2.INPAINT_NS)` | offline CPU | uint8 gray, any | fast, weak on texture/screentone; `is_cpu_intensive` |
| 2 | `patchmatch` | `PatchmatchInpainter` inpaint_default.py + patch_match.py | PyPatchMatchInpaint C++ lib via ctypes (patch_size=3); platform binaries auto-downloaded (win dll / macos dylib, sha256 pinned) | offline CPU | uint8 gray | fast, excellent texture propagation |
| 3 | `aot` | `AOTInpainter` (aot.py = AOT-GAN, ScaledWS convs) | `data/models/aot_inpainter.ckpt` (HF dreMaz/mit_models, sha 878d541c…) | offline torch, device selector | binarized ≥127, ≤2048 resize, pad to 128, reflect | mid quality, fast; from manga-image-translator |
| 4 | `lama_mpe` | `LamaInpainterMPE` (lama.py FFCResNetGenerator + MPE) | `lama_mpe.ckpt` (HF dreMaz/mit_models, sha d625aa1b…) | offline torch fp32 | ≥127 bin, 64-aligned square pad (reflect), rel_pos/direct MPE encodings | good, slower |
| 5 | `lama_large_512px` | `LamaLarge(LamaInpainterMPE)` | `lama_large_512px.ckpt` (HF dreMaz/AnimeMangaInpainting, sha 11d30fbb…); large arch n_blocks=18, no MPE | offline torch, bf16 autocast on cuda | same as lama_mpe; inpaint_size default 1536 (512–2048) | **default inpainter** (config.py L90/270), best balance |
| 6 | `flux2-klein` | `Flux2Klein` + flux_inpaint_pipeline.py | FLUX.2-klein-4B GGUF Q4_K_M (unsloth) + dreMaz `flux2_inpaint_prompt.safetensors` (pre-baked prompt embeds) + flux2 VAE, diffusers custom pipeline | offline torch, GPU heavy | mask>127; smart_resize /16; 8 steps, guidance 1 | slow, generative; `inpaint_by_block=False` (page-level only) |
| 7 | `LLMInpaint` | `LLMInpaint(LLMImageRequester, InpainterBase)` inpaint_llm.py | provider image model via LLM profile (gpt-image-2 / gemini image / flux endpoints / codex) | **CLOUD** | mask>127; mask OPTIONAL (`use_mask`) | quality = provider; throttled 5 rpm |

Plus implicit **8th "no-model" inpainter**: flat-fill fast path in `check_need_inpaint` (below) — median background color fill, zero cost.

### Base interface (base.py)
- `inpaint(img, mask, textblock_list=None, check_need_inpaint=False, **kwargs) -> np.ndarray` (L123). Loads model on demand; splits RGBA→RGB, recombines alpha after.
- `_inpaint(img, mask, textblock_list, **kwargs)` abstract; concrete per inpainter.
- `inpaint_by_block` class flag (default True; Flux2Klein False; LLMInpaint synced from param "inpaint by block", default True).
- `memory_safe_inpaint` (L86): CUDA OOM → `soft_empty_cache()` retry → CPU fallback (`moveToDevice('cpu')`, restore device+precision after).
- `filter_mask_by_bboxes(mask, blk_list)` (L19, off by default `pcfg.module.filter_mask_by_bboxes=False`): keep mask inside rotated block rects + 5×5 dilate.
- `inpaint_handle_alpha_channel` (L50): if median alpha of 15×15-dilated ring around mask <128, inpainted pixels get that median alpha (transparent bubble support).
- BUG (parity note): base `moveToDevice` body is `raise not NotImplementedError` → raises `True` (TypeError) — only matters for inpainters not overriding it.

## 2. LLMInpaint — BT's only cloud inpainter (inpaint_llm.py + llm_image.py)

Params (LLM_IMAGE_REQUEST_PARAMS): max requests/minute=5, delay=0.5s, retry attempts=3, retry timeout=7.0s, request timeout=180s (0=off), max resolution=1280 (0=orig), proxy; plus "inpaint by block"=True.

Flow (`_inpaint` → `_request_inpaint` → `request_image`):
1. Profile: `runtime_profile(pcfg.module.llm_profiles, pcfg.module.inpaint_llm_id)`; must have `support_image`; codex backend requires account sign-in. Per-drawpanel override profile/model/prompt (`pcfg.drawpanel.inpaint_llm_id/_model/inpaint_prompt_override`).
2. Empty-mask shortcut: `use_mask and not np.any(mask>127)` → return `img.copy()` (no API call).
3. Encode: source scaled to ≤max_resolution (INTER_AREA); PNG via PIL; mask binarized >127→255 RGB PNG sent as **second image reference**; prompt (profile.image_prompt or override) appended with: *"Image 1 is the source image. Image 2 is a mask: white marks the editable region and black marks pixels to preserve. Apply the requested cleanup only inside the white region. Return only the edited image 1, preserving its framing, aspect ratio, artwork, and positions. Do not include the mask."* (llm_image.py L810-816).
   - Default prompt = `DEFAULT_INPAINT_PROMPT` (llm_profiles.py L157): "Clean up this comic or manga image for further scanlation. Remove all visible text elements, including speech bubble lettering, captions, sound effects, signs, labels, and text-like watermarks… Return only the cleaned image."
4. Routing: codex backend → `codex.request_image` (subscription auth); reasoning model → Responses API (`image_responses_url`, `responses_image_payload`, input_references=[source,mask], streamed, ≤MAX_IMAGE_RESPONSE_BYTES); Gemini host → `:generateContent` with `responseModalities:['IMAGE']`; OpenRouter → `/images`; else OpenAI-compatible (`/images/generations` or base URL, multipart `image.png`). Aspect guard: crops padded (BORDER_REPLICATE) to ≥1:3, mask padded 0, stripped after.
5. Decode: `b64_json` / URL download / Gemini `inline_data` / Responses image tool. Channel fix-up 3↔4 (L998-1007).
6. **Local compositing enforces the mask**: `np.where(masked[...,None], result, img)` when use_mask; else whole image returned (rect replaced).
7. Retry loop (inpaint_llm.py L145-165): generic exceptions retried until `retry attempts` (3 total) with `retry timeout` wait; `LLMUserActionRequiredError` / `LLMRequestStopped` never retried (raise; UI dialog). Global throttle `_SharedLLMImageThrottle` (L88): process-wide, 60.1s window, delay spacing, stop-event aware — shared by inpaint AND image-card generation.
8. Cost: one full provider image generation per request; per-block mode ⇒ one request per textblock; 5 rpm ceiling ⇒ ~12+s minimum per >5-block page. No token accounting (image-API pricing), diagnostics redact secrets/base64.

**Closest BT analogue to Zenith's cloud-only constraint** — architecture to mirror: profile abstraction, typed error taxonomy (LLMUserActionRequiredError → dialog, no retry), global throttle, mask-as-second-image + local compositing, prompt override UI.

## 3. check_need_inpaint — flat-fill fast path (EXACT algorithm)

Two call sites in `InpainterBase.inpaint`: page-level (L143-159, only when `not inpaint_by_block` and `check_need_inpaint` arg) and per-block (L173-199, when `pcfg.module.check_need_inpaint` (default **True**, config.py L124) or arg). Both:

```python
ballon_msk, non_text_msk = extract_ballon_mask(img_rgb, mask)   # textblock_mask.py L371
if ballon_msk is not None:
    non_text_px   = img[non_text_msk > 0]
    average_bg_color = np.median(non_text_px, axis=0)           # per-channel median
    std_rgb  = np.std(non_text_px - average_bg_color, axis=0)   # per-channel std
    std_max  = np.max(std_rgb)
    inpaint_thresh = 7 if np.std(std_rgb) > 1 else 10           # <-- EXACT NUMBERS
    if std_max < inpaint_thresh:
        result[ballon_msk > 0] = average_bg_color               # flat fill, NO model
    else:
        run model inpaint
```
**BT thresholds: 7 / 10** (channel-std spread decides; uniform bg → 10, colored/varied bg → 7). Zenith P01-03 copied threshold 10 — matches BT's `std(std_rgb)≤1` branch.

`extract_ballon_mask` (textblock_mask.py L371-420): GaussianBlur(3,3) → Canny(70,140,L2) → 3×3 dilate → 1px frame; contours (RETR_CCOMP); smallest contour whose bbox fully covers the text-mask bbox AND covers all mask pixels = balloon; `non_text = balloon ∧ ¬mask`. None if no enclosing contour (→ model inpaint).

Sibling legacy logic (rect-tool methods 1/2, textblock_mask.py): `canny_flood` / `connected_canny_flood` with `inpaint_sdthresh=10` (gray mean-squared-deviation `sd < 10` → need_inpaint=False) + optional `strokewidth_check`; returns bub_dict {rgb, bground_rgb, inner_rect, need_inpaint}. Rect tool short-circuit: `use_mask and inpainter != LLM and not need_inpaint and pcfg.module.check_need_inpaint` → push flat-fill undo directly (drawingpanel.py L1565-1584), with stale-source guard (img changed → discard).

## 4. Mask semantics in BT

- **Pixel meaning: white(≥128)=repaint.** Binarization at 127 everywhere: AOT/LaMa `mask_torch>=0.5`, Flux `mask_original = mask>127`, LLM `masked = mask>127`, compositing `out = inpainted*mask_b + original*(1-mask_b)` (original pixels preserved outside mask).
- **Region mask vs text mask**: pipeline page mask = `proj.mask_array` (detector textmask, P15-06). For LLMInpaint the pipeline substitutes `region_mask` (all-255, textblock_mask.py L365) at module_manager L1021 ⇒ LLM sees the whole enlarged block crop; use_mask=False (RectPanel "Use mask" unchecked) ⇒ LLM receives NO mask, entire rectangle replaced; local inpainters get full-255 mask.
- **User strokes union**: brush stroke alpha (StrokeImgItem.clip mask_only: alpha>0→255) padded BORDER_CONSTANT-0 into `enlarge_window` crop (default ratio **2.5**); on finish `mask = bitwise_or(request.mask, proj.mask_array[rect])` then InpaintUndoCommand merges into `mask_array` (drawing_commands.py L43-79) — so manual inpaint regions persist in the page mask (subsequent erases/exports respect them).
- **1.7× crop inflation**: per-block dispatch in base.py L175 `xyxy_e = enlarge_window(xyxy, im_w, im_h, ratio=1.7)` (imgproc_utils.enlarge_window default ratio=2.5, aspect-aware quadratic); after each block `mask[xyxy] = 0` prevents double-inpaint across overlapping crops.
- **Per-block vs page-level**: default inpainters per-block (1.7× crops); Flux2Klein page-level (`inpaint_by_block=False`); LLMInpaint per-block by default (param toggles page crop). Region-inpaint during translation stage (module_manager L1008-1051) uses default 2.5× enlarge + maskseg + post_process_mask, stores `blk.region_inpaint_dict` for canvas overlay.

## 5. Manual cleanup tools (drawingpanel.py / image_edit.py / canvas.py)

- **Inpaint brush** (InpaintPanel): thickness slider+spinbox (default `inpainter_width=30`, persisted), shapes: Circle Brush / Rectangle Brush / Magic Wand (`PenShape`). Mouse-wheel scale tool multiplies width (clamped MIN/MAX_PEN_SIZE); Shift+click straight brush-lines with Ctrl axis-snap (canvas.brush_line_endpoint). **Ctrl accumulate**: stroke finished while Ctrl held → item stays parented to baseLayer, `on_finish_painting` returns early (L1280-1282); on Ctrl release `on_canvasctrl_released` → runInpaint() (deferred if mid-stroke) — only the LAST stroke item is clipped into the mask (accumulation is visual; mask = final stroke's alpha bbox, L1339).
- **runInpaint** (L1324): clip stroke → mask; `enlarge_window` default 2.5 around mask bbox, mask padded with zeros; `module_manager.canvas_inpaint(dict)` → queues `_pending_canvas_inpaint` (newer request replaces older; source-snapshot guard discards stale), prepares module, `InpaintThread.inpaint(img, mask, img_key, inpaint_rect, profile, use_mask)`; `use_mask=False` → mask=np.full(255). Result → `on_inpaint_finished` → OR into mask_array → InpaintUndoCommand.
- **Eraser (restore original)**: right-drag in inpaint tool → `on_finish_erasing` (L1286-1312): mask=¬stroke ∧ existing inpaint_mask; `erased = m*inpainted + (1-m)*original` → InpaintUndoCommand (updates mask_array). Magic-wand erase variant L919-934 (remaining_mask).
- **Magic wand** (imgproc_utils.magic_wand_mask L473): `cv2.floodFill` FLOODFILL_MASK_ONLY|FIXED_RANGE, tolerance slider (default 32), Range ±k → ellipse dilate/erode (2k+1), fill modes Selection / Selection Interior / Selection + Interior; async hover preview (ThreadPoolExecutor + debounce timer, generation counter); click → same runInpaint path.
- **Rect tool** (RectPanel): method combo = canny_flood / connected_canny_flood / Use Existing Mask (funcmaps.get_maskseg_method ↔ pcfg.drawpanel.rectool_method); **Dilate slider 0-100** → `post_process_mask` = ellipse kernel (2k+1) dilation (L651-658) — replaces older BT "median filter" postprocess; Use-mask checkbox; Auto (inpaint on release); Inpaint button (Space); per-tool inpainter selector + prompt override panel; inpaint-mask preview PixmapItem with dashed border.
- **Median-filter dialog: NOT present in current BT.** Only np.median heuristics (flat-fill color, alpha channel) + `'median'` combobox-width constant (utils/shared.py L59). Zenith's median-filter dialog descends from legacy BT postprocess UI, not this codebase.
- **Stroke items / undo** (image_edit.py): `StrokeImgItem` paints into offscreen QImage (CompositionMode_Source, ARGB32); `clip()` crops to alpha nonzero bbox → (rect, ndarray, QImage); `finishPainting()` ends painter; `startNewPoint` re-begins for accumulated segments. Undo: `InpaintUndoCommand` (before/after crops + mask_array merge/restore) and `StrokeItemUndoCommand` (pen layer) on canvas QUndoStack (tests: test_canvas_stroke_lifecycle, test_canvas_save_state).

## 6. Parity notes for Zenith (Phase 18 input)

1. Flat-fill: BT = median bg + per-channel std, thresh 7/10 (std-spread switch), balloon-gated; Zenith P01-03 = 10 → matches BT uniform-bg branch; BT's adaptive 7 branch is a quality win Zenith lacks.
2. LLMInpaint design pattern (profile + typed errors + global throttle + mask-as-2nd-image + local compositing + per-block crops + max_resolution downscale) is the blueprint for any Zenith cloud cleanup.
3. Mask binarization convention (>127), outside-mask pixel preservation, 1.7× per-block / 2.5× rect-tool crop inflation, and post-inpaint `mask[xyxy]=0` bookkeeping are the subtle behaviors worth replicating.
4. Alpha-channel inpaint heuristic (15×15 ring median) matters for transparent PNG output.
5. Test inventory above ≈ golden set for Zenith cleanup-tool regression suite.
