# P15-05 — BallonsTranslator Data Model & Persistence Deep-Dive

Source: `/home/z/my-project/reference/BallonsTranslator/ballontranslator/` (READ-ONLY).
Core files: `utils/textblock.py`, `utils/fontformat.py`, `utils/text_alpha_mask.py`,
`utils/textblock_mask.py`, `utils/proj_imgtrans.py`, `utils/config.py`, `utils/structures.py`,
`modules/{textdetector,ocr,translators,inpaint}/base.py`, `ui/module_manager.py`,
`ui/mainwindow.py`, `ui/canvas.py`, `ui/io_thread.py`.
(Note: sandbox forbids /tmp writes; deliverable placed here instead of /tmp/p15.)

---

## 1. TextBlock (`utils/textblock.py`, `@nested_dataclass`) — the central structure

`nested_dataclass` (utils/structures.py) routes unknown JSON keys into a
`deprecated_attributes` dict → forward/backward compat. `to_dict()` returns `vars(self)`
(ALL fields, incl. `None`s) serialized by `TextBlkEncoder` (np→list, FontFormat→
`to_serializable_dict`, TextAlphaMask→dict).

| Field | Type | Default | Written by |
|---|---|---|---|
| `xyxy` | List[int] x4 | `[0,0,0,0]` | detector (`group_output`/`mit_merge_textlines` + `adjust_bbox`), UI shape control (`sync_xyxy_from_bounding_rect`), `set_lines_by_xywh`; int-cast in `__post_init__` |
| `lines` | List[List[[x,y]x4]] | `[]` | detector (textline polys), UI editing (`TextBlkItem`), `set_lines_by_xywh` |
| `language` | str ('eng'/'ja'/'unknown') | `'unknown'` | detector (`group_output`: `LANG_LIST[cls]`) |
| `distance` | np.float32[] | None | `examine_textblk`/`try_merge_textline` (detection sort/merge); **nulled** at end of `group_output` |
| `angle` | int | 0 | `examine_textblk` (rot. of summed textline vectors; −90 if vertical) |
| `vec` | np.float32[2] | None | `examine_textblk` (primary axis vector) |
| `norm` | float | −1 | `examine_textblk` / `try_merge_textline` |
| `merged` | bool | False | `try_merge_textline` (transient dedup flag) |
| `text` | List[str] or str | `[]` | OCR `BaseOCR._ocr_blk_list` (`blk.text = ocr_img(crop)`), `postprocess_ocr_text`, docx/txt import, UI editing |
| `translation` | str | `""` | `BaseTranslator.translate_textblk_lst` (`blk.translation = tr`), docx/txt/PS-bridge import, global search replace, UI editing |
| `rich_text` | str (Qt HTML) | `""` | UI: `editing/manager.py` (`blk_item.toHtml()`), `pipeline_formatting.to_rich_text_html`, replace-all commands; cleared on docx export |
| `_bounding_rect` | List [x,y,w,h] | None | UI textblock shape control (editable rect; keeps aspect while angle≠0) |
| `src_is_vertical` | bool | None→`vertical` | detector (`group_output` sort_pnts, ysg, `mit_merge_textlines`); defaulted in `__post_init__` |
| `_detected_font_size` | float | −1 | detector (`group_output`, `mit_merge_textlines`) — raw detected size before user edits |
| `det_model` | str | None | `TextDetectorBase.detect` stamps `self.name` ('ctd','ctbd','ysg',…) |
| `label` | str | None | ysg YOLO detector (`TextBlock(lines=…, label=item['label'])` — bubble/text class) |
| `region_mask` | np.ndarray | None | reserved for custom modules; runtime only, not persisted in practice |
| `region_inpaint_dict` | Dict{img,mask,inpaint_rect,inpainted} | None | `module_manager` per-block inpaint (selected-block mode); **cleared** by `drawing_commands` after commit — runtime cache |
| `fontformat` | FontFormat | `FontFormat()` | detector (size/frgb/stroke paint/alignment), OCR (`update_font_colors`), UI font panel / global fontformat / text-style presets |
| `text_alpha_mask` | Optional[TextAlphaMask] | None | UI alpha-brush editing (`effects/renderer.py`, `alpha_mask_edit_session.py`); coerced in `__post_init__` via `load_text_alpha_mask` |
| `_detected_font_name` | str | "" | OCR font detect (`BaseOCR._detect_fonts`, when `module.ocr_font_detect`) |
| `_detected_font_confidence` | float | 0.0 | same |
| `deprecated_attributes` | dict | `{}` | `nested_dataclass` legacy-key sink; consumed & **deleted** in `__post_init__` |
| `text_layout_version` | int | 0→1 | migration shim in `__post_init__` (v0: force vertical→Right alignment); saved |

Property aliases delegating to `fontformat`: `vertical, font_size, line_spacing,
letter_spacing, font_family, font_weight, italic, underline, stroke_width, opacity,
shadow_radius/strength/color/offset, fg_colors(→frgb), bg_colors(→srgb), alignment`.
Legacy JSON keys (`vertical, font_size, bold, fg_colors, font_family, _alignment,
opacity, bg_colors, shadow_*, gradient_*`…) are folded into `fontformat`
(`_DEPRECATED_BLOCK_FORMAT_FIELDS`, `normalize_textblock_effect_payload`).

Helpers: `get_text()` joins line list with CJK-aware spacing; `get_transformed_region()`
(homography crop per line — reads lines/angle/src_is_vertical/det_model/_detected_font_size)
feeds OCR; `adjust_pos`, `min_rect`, `sort_lines`, `line_coord_valid`.

## 2. FontFormat (`utils/fontformat.py`, nested_dataclass(Config))

| Field | Type | Default | Notes |
|---|---|---|---|
| `font_family` | str | `shared.DEFAULT_FONT_FAMILY` ('Microsoft YaHei UI') | |
| `font_size` | float | 24 | px; `size_pt`/`pt2px` convert via `shared.LDPI/72` |
| `stroke_width` | float | 0. | legacy *view* over `text_effects` primary stroke |
| `frgb` | List[int]x3 | [0,0,0] | foreground RGB |
| `srgb` | List[int]x3 | [0,0,0] | stroke/background RGB (view over stroke paint) |
| `underline` / `italic` | bool | False | |
| `alignment` | int | 0 | TextAlignment Left=0/Center=1/Right=2 |
| `vertical` | bool | False | writing mode |
| `standard_vertical_roman_alignment` | bool | True | vertical roman alignment |
| `font_weight` | FontWeight | None→400 | 100..900 (Thin..Black); legacy `bold`/`weight` folded |
| `line_spacing` | float | 1.2 | × or px depending on `line_spacing_type` |
| `letter_spacing` | float | 1.15 | |
| `ligature_common/discretionary/contextual` | str | 'default'/'enabled'/'default' | 'default'|'enabled'|'disabled' |
| `oldstyle_nums` | str | 'default' | |
| `opacity` | float | 1. | view of `text_effects.overall_opacity` |
| `shadow_radius`/`shadow_strength` | float | 0./1. | |
| `shadow_color` / `shadow_offset` | List | [0,0,0] / [0.,0.] | |
| `gradient_enabled` | bool | False | |
| `gradient_start_color`/`gradient_end_color` | List | [0,0,0]/[255,255,255] | |
| `gradient_angle` / `gradient_size` | float | 0. / 1.0 | |
| `_style_name` | str | '' | text-style preset name |
| `line_spacing_type` | int | 0 | LineSpacingType.Proportional=0 / Distance=1 |
| `text_transform` | TextTransformStack | empty | projective/bend/sine/grid transforms + `glyph_slant_angle`; serialized as list-of-dicts + flat `glyph_slant_angle` |
| `text_effects` | TextEffectStack | absent | stroke/shadow/gradient/glow/filters; serialized via `to_serializable_dict()` |
| `deprecated_attributes` | dict | {} | legacy sink (`size`,`weight`,`bold`,`family`,`glyph_slant_angle`) |

`to_serializable_dict()` emits: all fields + `font_weight` as int, `text_transform` as list,
flat `glyph_slant_angle`, `text_effects` dict, plus **flat legacy views** (`opacity`,
`stroke_width`, `srgb`, neutral shadow/gradient fields) for older readers.
Project-only raster effects (Image/Texture) are stripped from config/global payloads
(`without_project_raster_effects`) but kept in projects.

## 3. Project persistence (`utils/proj_imgtrans.py` — `ProjImgTrans`)

**JSON**: `<dir>/imgtrans_<dirname>.json`. `to_dict()`:
```json
{ "directory": str,
  "pages": { "<imgname>": [TextBlock dict, ...] },
  "current_img": str,
  "image_info": { "<imgname>": { "finish_code": int(RunStatus bits),
      "width"?, "height"?, "translation_target"?, "llm_visual_summary"? } },
  "llm_compact_memory"? }
```
RunStatus: FIN_DET=1, FIN_OCR=2, FIN_INPAINT=4, FIN_TRANSLATE=8, FIN_ALL=15.
Per page everything about a block is saved EXCEPT: `region_inpaint_dict` (runtime),
`merged`, and `deprecated_attributes` (deleted post-init); `distance/vec` usually null.
`pages` merges live pages + `not_found_pages` (JSON keys whose image file vanished).

**Atomic save**: write `.tmp` → `os.replace`; `keep_exist_as_backup=True` rotates
existing json to `imgtrans_*.json.backup` (single generation, then overwritten).

**Dirs**: `mask/` (per-page text mask, ext=`pcfg.intermediate_imgsave_ext`),
`inpainted/` (per-page inpainted), `result/` (final render, ext=`pcfg.imgsave_ext`
∈ .jpg/.png/.webp/.jxl), `assets/` (content-addressed raster store for Image/Texture
text effects: `assets/<sha256>.<png|jpg|webp|bmp|jxl>`; caps 32 MiB source / 64 Mpx /
256 MiB decoded; 16-entry decode cache; realpath guard keeps refs inside project),
`bubcuts/` (temp docx cuts), optional `imgtrans_*.docx`.

**Reopen/fuzzy**: pages rebuilt from images on disk (`find_all_imgs`, natsorted);
mask/inpainted lookup = `get_last_modified_file(prefix, ['.jxl','.png'])`;
inpainted fallback = positional fuzzy list when `shared.FUZZY_MATCH_IMAGE_NAME`;
`current_img` missing → first page. Raster assets resolve by relative ref with
path-escape guard; missing optional assets bypassed at render.

**Not saved (lost on close)**: in-memory `img_array/mask_array/inpainted_array`
(reloaded from disk), canvas text/drawing layers (re-rendered from blocks + flattened
inpainted), undo/redo stacks, `region_inpaint_dict`, module/model state, LLM chat
history (only `llm_compact_memory` + per-page `llm_visual_summary` persist in
`image_info`), drawpanel brush strokes (flattened into `inpainted/` on save).

**Docx**: `dump_doc` writes one table/page (cut jpg with full block JSON in JPEG
EXIF metadata + translation cell); `load_doc` round-trips translations;
`load_translation_from_txt` maps plain text; `merge_from_proj_dict` merges projects.
`io_thread.py`: `ImgSaveThread` (async queued image writes, `img_writed` signal),
`ExportDocThread`/`ImportDocThread`, `MergeThread` (JSON-level region merge via
`utils/merger.perform_merge`).

## 4. Runtime config (`utils/config.py`)

`pcfg = ProgramConfig()` singleton; persisted at `config/config.json`
(`shared.CONFIG_PATH`); `load_config()` merges into pcfg, `save_config()` atomic
`.tmp`+replace; strips project-only raster effects; API keys routed through
`SecretStore.prepare_for_save` (profiles in `module.llm_profiles`).

`ProgramConfig` highlights: `module` (ModuleConfig: `textdetector='ctd'`,
`ocr='mit48px'`, `inpainter='lama_large_512px'`, `translator='google'`,
`enable_detect/ocr/translate/inpaint`, `*_params` dicts, `llm_profiles`,
`translator_llm_id/ocr_llm_id/inpaint_llm_id`, `translate_source='日本語'`,
`translate_target='简体中文'`, `translate_context` ('page'|'textblock'),
`ocr_font_detect`, `keep_exist_textlines`, `finish_code=15`), `drawpanel`
(pentool/inpainter/magicwand…), `package_manager`, `mirrors`, `auto_tate_chu_yoko`,
`font_backend {'windows','macos'}`, `global_fontformat` (FontFormat default for new
blocks), `imgsave_quality=100`, `imgsave_ext='.png'`, `intermediate_imgsave_ext='.png'`,
`recent_proj_list`, `let_*` flags (which OCR-detected styles to adopt), `ocr_sublist/
pre_mt_sublist/mt_sublist` (keyword substitution lists), `text_styles_path`
(`config/textstyles/default.json`, JSON list of FontFormat presets → `text_styles`),
UI panel toggles, `excluded_fonts`, `custom_colors`, `display_lang`.
`ModuleConfig.get_saving_params()` strips `description`/`__*` keys and unwraps
UI `{'value': …}` metadata before persisting.

## 5. Data-flow trace (fields read/written per hop)

1. **Detect** (`module_manager._imgtrans_pipeline` → `TextDetectorBase.detect`):
   img → `(mask, blk_list)`; stamps `det_model`; detectors write `xyxy, lines,
   language, angle, vec, norm, distance(→None), font_size/_detected_font_size,
   src_is_vertical/vertical, fontformat(frgb, stroke paint, alignment), label(ysg)`.
   `proj.pages[img] = blk_list`; `begin_detection` clears FIN_TRANSLATE;
   `save_mask` → `mask/`. keep_exist_textlines: OR with old mask + sort_regions.
2. **OCR** (`BaseOCR.run_ocr`): reads `lines/angle/src_is_vertical/xyxy/
   _detected_font_size` via `get_transformed_region`; writes `text` (list/str),
   applies `postprocess_ocr_text` (ocr_sublist + letter case); mit48px writes
   `fontformat.frgb/srgb` via `update_font_colors` (+ stroke width heuristics);
   optional `_detected_font_name/_confidence`; `restore_ocr_empty` removes empty
   blocks and zeroes their mask.
3. **Translate** (`BaseTranslator.translate_textblk_lst`): reads `text`
   (`get_text()`), page-level concat '\n##\n' when context=page; writes
   `translation` per block after `postprocess_translation_text` (mt_sublist,
   CHS↔CHT, letter case, finalize). `mark_translation_finished` → `image_info.
   finish_code|=FIN_TRANSLATE`, `translation_target`. LLM: `llm_visual_summary`,
   `llm_compact_memory` via project setters.
4. **Mask segmentation for inpaint**: full-page pipeline uses detector mask (step 1).
   Per-block (selected mode>1): `maskseg_method = region_mask` (LLM inpainter) or
   `get_maskseg_method()` → `canny_flood`/`connected_canny_flood`
   (utils/textblock_mask.py) on enlarged crop of `inpainted_array`+page mask →
   writes `blk.region_inpaint_dict {img, mask, inpaint_rect, inpainted}`.
   NOTE: `TextAlphaMask` (utils/text_alpha_mask.py) is a *different* concept —
   per-block editable erase/restore brush strokes (`version/enabled/strokes`),
   persisted in JSON and applied at render, not for inpainting.
5. **Inpaint** (`BaseInpainter.inpaint(img, mask, blk_list)`): writes
   `inpainted/<img>` via `save_inpainted`; FIN_INPAINT. Canvas `_finish_inpaint`
   commits `region_inpaint_dict` → inpainted_array (dict cleared).
6. **Render & save** (`mainwindow.saveCurrentPage`): `st_manager.updateTextBlkList()`
   syncs scene → blocks (`translation, rich_text, fontformat edits,
   _bounding_rect, text_alpha_mask`); `proj.save()` → imgtrans_*.json (+.backup);
   `ImgSaveThread` writes `mask/` & `inpainted/` (drawingLayer composited if drawn);
   `canvas.render_result_img()` (scale-1 flatten: base=inpainted + textLayer
   [reads fontformat/text_effects/text_transform/text_alpha_mask/translation/
   rich_text] + drawingLayer; review opacity excluded) → `result/<img>` with
   `imgsave_ext/quality`; undo save-state reset.

## 6. Notable hypotheses / risks for reimplementation

- JSON is the single source of truth for blocks; masks/inpainted/results are derived
  artifacts (regenerable), EXCEPT manual drawpanel edits which live only in `inpainted/`.
- `.backup` is single-generation; `.tmp` leftover on crash is ignored on load.
- Legacy field folding (`deprecated_attributes`) is the compat backbone — any clone
  must replicate it or old projects lose styling.
- `image_info.finish_code` gates re-run stages; re-detect invalidates translation.
- np arrays in JSON (`vec`, `distance`, colors) via NumpyEncoder → nested lists.
