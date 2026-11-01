# P15-02 — Python AST Census: BallonsTranslator

Repo: `/home/z/my-project/reference/BallonsTranslator` (READ-ONLY). Files scanned: **374**; parse errors: **0**.

## 1. Aggregate census

- Classes: **1018** | Functions: **8383** — methods **6812**, free **1571**
- Functions >100 LOC: **130** | Classes >30 methods: **40**

### Top-20 largest classes (LOC)

| # | Class | File | Bases | Methods | LOC |
|---|-------|------|-------|---------|-----|
| 1 | `TextEffectRenderer` | ballontranslator/ui/text_engine/effects/renderer.py:157 |  | 176 | 4866 |
| 2 | `TextEffectPanelTest` | tests/test_text_effect_panel.py:134 | TestCase | 97 | 4089 |
| 3 | `RichTextAnnotationTest` | tests/test_rich_text_annotations.py:168 | TestCase | 92 | 3749 |
| 4 | `TypedTextEffectRendererTest` | tests/test_typed_text_effect_renderer.py:263 | TestCase | 68 | 2981 |
| 5 | `MainWindow` | ballontranslator/ui/mainwindow.py:124 | mainwindow_cls | 146 | 2599 |
| 6 | `VerticalTextDocumentLayout` | ballontranslator/ui/text_engine/vertical_layout.py:332 | SceneTextLayout | 46 | 2492 |
| 7 | `TextBlkItem` | ballontranslator/ui/text_engine/item.py:170 | QGraphicsTextItem | 135 | 2160 |
| 8 | `RunPipelineDialogTests` | tests/test_run_pipeline_dialog.py:85 | TestCase | 52 | 2002 |
| 9 | `RubyFuriganaTest` | tests/test_ruby_furigana.py:79 | TestCase | 45 | 1849 |
| 10 | `Canvas` | ballontranslator/ui/canvas.py:205 | QGraphicsScene | 109 | 1755 |
| 11 | `TextTransformShapeControlTest` | tests/test_text_transform_undo.py:4707 | TextTransformTestBase | 24 | 1474 |
| 12 | `TextItemGeometryController` | ballontranslator/ui/text_engine/geometry.py:47 |  | 82 | 1453 |
| 13 | `VerticalRomanAlignmentTest` | tests/test_vertical_roman_alignment.py:72 | TestCase | 43 | 1431 |
| 14 | `LLMTranslator` | ballontranslator/modules/translators/trans_llm.py:106 | LLMChatRequester, BaseTranslator | 22 | 1347 |
| 15 | `HorizontalTextDocumentLayout` | ballontranslator/ui/text_engine/horizontal_layout.py:61 | SceneTextLayout | 31 | 1338 |
| 16 | `TextTransformRenderingTest` | tests/test_text_transform_undo.py:3059 | TextTransformTestBase | 24 | 1324 |
| 17 | `LLMTranslationHistoryTest` | tests/test_llm_translation_history.py:50 | LLMTranslationTestMixin, TestCase | 35 | 1292 |
| 18 | `RunPipelineDialog` | ballontranslator/ui/run_pipeline_dialog.py:343 | QDialog | 58 | 1283 |
| 19 | `ConfigPanel` | ballontranslator/ui/configpanel.py:684 | OutsideClickFramelessMixin, FramelessWin | 60 | 1250 |
| 20 | `ProfileCardWidget` | ballontranslator/ui/llm_profile_widgets.py:355 | QGroupBox | 63 | 1223 |

### Top-20 largest functions (LOC)

| # | Function | File | Method? | Args | LOC |
|---|----------|------|---------|------|-----|
| 1 | `__init__` | ballontranslator/ui/configpanel.py:708 | yes | 2 | 722 |
| 2 | `layoutBlock` | ballontranslator/ui/text_engine/vertical_layout.py:2207 | yes | 2 | 617 |
| 3 | `_snapshot_request_context` | ballontranslator/modules/translators/trans_llm.py:579 | yes | 14 | 394 |
| 4 | `__init__` | ballontranslator/ui/llm_profile_widgets.py:373 | yes | 5 | 346 |
| 5 | `_build_translation_settings` | ballontranslator/ui/run_pipeline_dialog.py:921 | yes | 3 | 330 |
| 6 | `_draw_tiled_effects` | ballontranslator/ui/text_engine/effects/renderer.py:4597 | yes | 6 | 286 |
| 7 | `__call__` | ballontranslator/modules/inpaint/flux_inpaint_pipeline.py:617 | yes | 21 | 270 |
| 8 | `_imgtrans_pipeline` | ballontranslator/ui/module_manager.py:1055 | yes | 1 | 257 |
| 9 | `layout_lines_aligncenter` | ballontranslator/utils/text_layout.py:64 | no | 14 | 234 |
| 10 | `updateDrawOffsets` | ballontranslator/ui/text_engine/vertical_layout.py:746 | yes | 1 | 232 |
| 11 | `__init__` | ballontranslator/ui/text_engine/formatting/panel.py:871 | yes | 4 | 226 |
| 12 | `_translate` | ballontranslator/modules/translators/trans_llm.py:1238 | yes | 9 | 215 |
| 13 | `draw` | ballontranslator/ui/text_engine/vertical_layout.py:1815 | yes | 3 | 215 |
| 14 | `layoutBlock` | ballontranslator/ui/text_engine/horizontal_layout.py:1012 | yes | 2 | 214 |
| 15 | `__init__` | ballontranslator/ui/mainwindowbars.py:293 | yes | 4 | 210 |
| 16 | `draw_slanted_line` | ballontranslator/ui/text_engine/rendering/glyph.py:1245 | no | 12 | 209 |
| 17 | `main` | ballontranslator/launch.py:254 | no | 0 | 203 |
| 18 | `__init__` | ballontranslator/ui/text_engine/transforms/controls.py:557 | yes | 4 | 199 |
| 19 | `__init__` | ballontranslator/ui/text_engine/effects/panel.py:92 | yes | 4 | 198 |
| 20 | `__init__` | ballontranslator/ui/text_engine/effects/cards.py:1128 | yes | 3 | 197 |

## 2. Per-package distribution (top 20 by LOC)

| Package | Classes | Functions | LOC |
|---------|---------|-----------|-----|
| tests | 232 | 2514 | 109813 |
| ballontranslator/ui/text_engine | 171 | 2177 | 73663 |
| ballontranslator/modules/ocr | 154 | 262 | 9339 |
| ballontranslator/modules/translators | 47 | 177 | 7683 |
| ballontranslator/modules/textdetector | 43 | 254 | 6771 |
| ballontranslator/ui/mainwindow.py | 2 | 151 | 5100 |
| ballontranslator/modules/inpaint | 36 | 139 | 4741 |
| ballontranslator/ui/module_manager.py | 7 | 149 | 4638 |
| ballontranslator/ui/framelesswindow | 37 | 177 | 4354 |
| ballontranslator/ui/custom_widget | 45 | 218 | 3925 |
| ballontranslator/ui/canvas.py | 2 | 119 | 3614 |
| ballontranslator/ui/configpanel.py | 11 | 104 | 3517 |
| ballontranslator/ui/llm_profile_widgets.py | 7 | 113 | 3448 |
| ballontranslator/ui/run_pipeline_dialog.py | 4 | 77 | 2959 |
| ballontranslator/ui/drawingpanel.py | 10 | 107 | 2942 |
| ballontranslator/utils/proj_imgtrans.py | 6 | 87 | 2366 |
| ballontranslator/modules/llm_image.py | 3 | 52 | 1923 |
| ballontranslator/utils/text_effects.py | 14 | 68 | 1803 |
| ballontranslator/modules/codex.py | 3 | 48 | 1725 |
| ballontranslator/utils/textblock.py | 1 | 71 | 1577 |

## 3. Complexity hotspots

### Functions >100 LOC

| Function | File | Args | LOC |
|----------|------|------|-----|
| `__init__` | ballontranslator/ui/configpanel.py:708 | 2 | 722 |
| `layoutBlock` | ballontranslator/ui/text_engine/vertical_layout.py:2207 | 2 | 617 |
| `_snapshot_request_context` | ballontranslator/modules/translators/trans_llm.py:579 | 14 | 394 |
| `__init__` | ballontranslator/ui/llm_profile_widgets.py:373 | 5 | 346 |
| `_build_translation_settings` | ballontranslator/ui/run_pipeline_dialog.py:921 | 3 | 330 |
| `_draw_tiled_effects` | ballontranslator/ui/text_engine/effects/renderer.py:4597 | 6 | 286 |
| `__call__` | ballontranslator/modules/inpaint/flux_inpaint_pipeline.py:617 | 21 | 270 |
| `_imgtrans_pipeline` | ballontranslator/ui/module_manager.py:1055 | 1 | 257 |
| `layout_lines_aligncenter` | ballontranslator/utils/text_layout.py:64 | 14 | 234 |
| `updateDrawOffsets` | ballontranslator/ui/text_engine/vertical_layout.py:746 | 1 | 232 |
| `__init__` | ballontranslator/ui/text_engine/formatting/panel.py:871 | 4 | 226 |
| `_translate` | ballontranslator/modules/translators/trans_llm.py:1238 | 9 | 215 |
| `draw` | ballontranslator/ui/text_engine/vertical_layout.py:1815 | 3 | 215 |
| `layoutBlock` | ballontranslator/ui/text_engine/horizontal_layout.py:1012 | 2 | 214 |
| `__init__` | ballontranslator/ui/mainwindowbars.py:293 | 4 | 210 |
| `draw_slanted_line` | ballontranslator/ui/text_engine/rendering/glyph.py:1245 | 12 | 209 |
| `main` | ballontranslator/launch.py:254 | 0 | 203 |
| `__init__` | ballontranslator/ui/text_engine/transforms/controls.py:557 | 4 | 199 |
| `__init__` | ballontranslator/ui/text_engine/effects/panel.py:92 | 4 | 198 |
| `__init__` | ballontranslator/ui/text_engine/effects/cards.py:1128 | 3 | 197 |
| `__init__` | ballontranslator/ui/text_engine/effects/cards.py:2662 | 3 | 197 |
| `__init__` | ballontranslator/ui/module_parse_widgets.py:310 | 8 | 193 |
| `__init__` | ballontranslator/ui/merge_dialog.py:10 | 2 | 187 |
| `__init__` | ballontranslator/ui/update_dialog.py:130 | 5 | 176 |
| `evaluate_image` | ballontranslator/modules/textdetector/db_utils.py:243 | 3 | 175 |
| `__init__` | ballontranslator/ui/text_engine/effects/cards.py:1825 | 4 | 172 |
| `draw` | ballontranslator/ui/text_engine/horizontal_layout.py:1227 | 3 | 172 |
| `setupConfig` | ballontranslator/ui/mainwindow.py:471 | 1 | 171 |
| `layout_textblk` | ballontranslator/ui/text_engine/editing/manager.py:877 | 6 | 169 |
| `colorize_effect_paint_rgba` | ballontranslator/ui/text_engine/effects/paint.py:69 | 5 | 167 |
| `__init__` | ballontranslator/ui/text_engine/effects/cards.py:826 | 3 | 165 |
| `test_dialog_initializes_pipeline_controls` | tests/test_run_pipeline_dialog.py:404 | 1 | 164 |
| `__init__` | ballontranslator/ui/text_engine/formatting/advanced.py:196 | 5 | 163 |
| `__init__` | ballontranslator/ui/text_engine/effects/cards.py:1511 | 3 | 161 |
| `set_text_effects` | ballontranslator/ui/text_engine/effects/renderer.py:1156 | 3 | 158 |
| `perform_merge` | ballontranslator/utils/merger.py:259 | 3 | 156 |
| `__init__` | ballontranslator/ui/canvas.py:251 | 2 | 155 |
| `test_memory_compacts_evicted_summary_before_recent_history` | tests/test_llm_translation_memory.py:112 | 1 | 154 |
| `__init__` | ballontranslator/ui/codex_settings.py:41 | 3 | 151 |
| `compile_text_transform_stack` | ballontranslator/ui/text_engine/transforms/registry.py:492 | 4 | 151 |
| `setVertical` | ballontranslator/ui/text_engine/item.py:857 | 2 | 150 |
| `infer_beam_batch_tensor` | ballontranslator/modules/ocr/mit48px.py:688 | 9 | 148 |
| `setupUi` | ballontranslator/ui/mainwindow.py:250 | 1 | 147 |
| `test_ime_completion_preserves_paired_history_and_new_edits` | tests/test_text_transform_undo.py:1994 | 1 | 147 |
| `download_and_check_files` | ballontranslator/utils/download_util.py:391 | 12 | 144 |
| `_draw_fallbacks` | ballontranslator/ui/text_engine/rendering/glyph.py:803 | 6 | 143 |
| `__init__` | ballontranslator/ui/drawingpanel.py:666 | 4 | 142 |
| `on_pagtrans_finished` | ballontranslator/ui/mainwindow.py:1954 | 2 | 142 |
| `_rebuild_effect_cards` | ballontranslator/ui/text_engine/effects/panel.py:403 | 3 | 141 |
| `coerce_text_effect` | ballontranslator/utils/text_effects.py:1010 | 1 | 141 |
| `_composite_generated_layer_batch` | ballontranslator/ui/text_engine/effects/renderer.py:3280 | 7 | 140 |
| `repaint_background` | ballontranslator/ui/text_engine/effects/renderer.py:4422 | 5 | 140 |
| `__init__` | ballontranslator/ui/text_engine/effects/gradient_editor.py:573 | 3 | 138 |
| `_set_effect_states` | ballontranslator/ui/text_engine/effects/panel.py:554 | 2 | 138 |
| `connected_canny_flood` | ballontranslator/utils/textblock_mask.py:220 | 5 | 138 |
| `eligible_history_for_request` | ballontranslator/modules/context/history.py:159 | 9 | 134 |
| `test_font_panel_tracks_the_active_inline_format` | tests/test_rich_text_annotations.py:3783 | 1 | 134 |
| `translate` | ballontranslator/modules/translators/trans_llm.py:324 | 5 | 133 |
| `test_reorder_toggle_and_ordered_stroke_dependency_prefix_cache` | tests/test_text_filter_renderer.py:666 | 1 | 133 |
| `_build_pipeline_page` | ballontranslator/ui/run_pipeline_dialog.py:580 | 1 | 132 |
| `colorize_texture_paint_rgba` | ballontranslator/ui/text_engine/effects/paint.py:238 | 7 | 132 |
| `test_effects_glyph_slant_mode_switch_and_paint_share_ruby_geometry` | tests/test_ruby_furigana.py:1761 | 1 | 131 |
| `test_image_generation_draft_fields_are_local_to_owned_popup` | tests/test_text_effect_panel.py:3036 | 1 | 131 |
| `request_chat_completion` | ballontranslator/modules/llm_chat.py:341 | 4 | 129 |
| `det_rearrange_forward` | ballontranslator/modules/textdetector/ctd/inference.py:23 | 7 | 129 |
| `_detect` | ballontranslator/modules/textdetector/detector_stariver.py:172 | 3 | 128 |
| `set_text_alpha_mask` | ballontranslator/ui/text_engine/effects/renderer.py:1315 | 3 | 127 |
| `test_render_only_applies_typesetting_flags_to_every_block` | tests/test_run_pipeline_dialog.py:1502 | 1 | 127 |
| `_setup_translator` | ballontranslator/modules/translators/trans_yandex_foswly.py:191 | 1 | 126 |
| `test_glyph_slant_effects_stay_on_transformed_source_path` | tests/test_text_transform_undo.py:3319 | 1 | 125 |
| `test_glow_add_type_reorder_eye_delete_and_multi_selection_fill` | tests/test_text_effect_panel.py:1745 | 1 | 124 |
| `_blktrans_pipeline` | ballontranslator/ui/module_manager.py:931 | 5 | 123 |
| `_with_value` | ballontranslator/ui/text_engine/effects/edit_session.py:244 | 4 | 123 |
| `_text_fill_group_pixmap` | ballontranslator/ui/text_engine/effects/renderer.py:4101 | 5 | 123 |
| `test_blend_selectors_show_primary_value_and_commit` | tests/test_text_effect_panel.py:2158 | 1 | 123 |
| `__init__` | ballontranslator/ui/text_engine/effects/cards.py:3120 | 2 | 122 |
| `_iter_emphasis_marks` | ballontranslator/ui/text_engine/rendering/emphasis.py:188 | 7 | 122 |
| `_scan_file` | ballontranslator/modules/lazy_registry.py:711 | 3 | 121 |
| `mousePressEvent` | ballontranslator/ui/canvas.py:1325 | 2 | 121 |
| `group_output` | ballontranslator/utils/textblock.py:931 | 7 | 121 |
| `test_emphasis_document_cache_derives_only_native_mark_paint` | tests/test_rich_text_annotations.py:2917 | 1 | 121 |
| `_decode_api_image_response` | ballontranslator/modules/llm_image.py:595 | 7 | 120 |
| `__init__` | ballontranslator/ui/configpanel.py:144 | 2 | 120 |
| `projective_transform_matrix` | ballontranslator/ui/text_engine/transforms/mapping.py:140 | 2 | 119 |
| `test_vertical_glyph_slant_stroke_keeps_emphasis_out_of_dilation` | tests/test_rich_text_annotations.py:3273 | 1 | 119 |
| `test_space_around_expands_latin_and_mixed_but_not_bopomofo` | tests/test_ruby_furigana.py:1031 | 1 | 119 |
| `test_command_factory_and_panel_gating_pinned_card` | tests/test_text_alpha_mask_edit_session.py:553 | 1 | 119 |
| `merge_overlapping_boxes` | ballontranslator/modules/textdetector/detector_ctbd.py:365 | 5 | 118 |
| `__init__` | ballontranslator/ui/text_engine/transforms/panel.py:49 | 4 | 117 |
| `canny_flood` | ballontranslator/utils/textblock_mask.py:101 | 4 | 117 |
| `_trailing_space_layout` | ballontranslator/ui/text_engine/horizontal_layout.py:186 | 4 | 116 |
| `download_url_to_file` | ballontranslator/utils/download_util.py:171 | 6 | 116 |
| `_vertical_line_cells` | ballontranslator/ui/text_engine/vertical_layout.py:1015 | 3 | 115 |
| `test_panel_shared_static_metadata_uses_translation_context` | tests/test_text_effect_panel.py:2549 | 1 | 115 |
| `test_forced_tiles_match_full_typed_effect_surface` | tests/test_typed_text_effect_renderer.py:3010 | 1 | 115 |
| `request_chat_completion` | ballontranslator/modules/codex.py:1018 | 7 | 114 |
| `__init__` | ballontranslator/ui/page_search_widget.py:190 | 4 | 114 |
| `load` | ballontranslator/utils/config.py:485 | 1 | 114 |
| `request_image` | ballontranslator/modules/llm_image.py:873 | 7 | 113 |
| `setupConfig` | ballontranslator/ui/configpanel.py:1821 | 1 | 113 |
| `test_stroke_fill_conversion_and_multi_selection` | tests/test_text_effect_panel.py:829 | 1 | 113 |
| `validate_photoshop_bridge_updates` | ballontranslator/ui/ps_bridge_dialog.py:87 | 2 | 112 |
| `layout_text` | ballontranslator/utils/text_layout.py:367 | 14 | 111 |
| `__post_init__` | ballontranslator/utils/textblock.py:284 | 1 | 111 |
| `request_chat` | ballontranslator/modules/openai_responses.py:90 | 4 | 110 |
| `apply_auto_text_combine_upright` | ballontranslator/ui/text_engine/annotations.py:2463 | 3 | 110 |
| `_retry_bilinear_inverse` | ballontranslator/ui/text_engine/transforms/grid.py:347 | 6 | 110 |
| `_build_ocr_settings` | ballontranslator/ui/run_pipeline_dialog.py:769 | 3 | 109 |
| `_draw_path_in_strips` | ballontranslator/ui/text_engine/rendering/native_paint.py:94 | 2 | 109 |
| `test_text_combine_cursor_blink_invalidates_mapped_rect` | tests/test_rich_text_annotations.py:2104 | 1 | 109 |
| `init_ui` | ballontranslator/ui/ps_bridge_dialog.py:328 | 1 | 108 |
| `_draw_effects` | ballontranslator/ui/text_engine/effects/renderer.py:4902 | 6 | 108 |
| `test_pair_editor_drop_preserves_sync_and_canvas_history` | tests/test_text_transform_undo.py:2142 | 1 | 107 |
| `_span_extension` | ballontranslator/ui/text_engine/annotations.py:415 | 2 | 106 |
| `test_ruby_uses_cached_native_documents_without_mutating_live_document` | tests/test_ruby_furigana.py:1563 | 1 | 106 |
| `_setup_translator` | ballontranslator/modules/translators/trans_m2m100.py:38 | 1 | 105 |
| `_run_merge` | ballontranslator/ui/io_thread.py:210 | 1 | 105 |
| `set_textblk_item` | ballontranslator/ui/text_engine/formatting/panel.py:1515 | 4 | 105 |
| `process_file` | ballontranslator/utils/merger.py:417 | 2 | 105 |
| `composite_custom_blend_rgba` | ballontranslator/ui/text_engine/effects/blend.py:15 | 3 | 104 |
| `set_fontformat` | ballontranslator/ui/text_engine/item.py:1580 | 4 | 104 |
| `test_image_add_is_disabled_for_multi_selection_and_remains_primary_only` | tests/test_text_effect_panel.py:2815 | 1 | 104 |
| `_effect_cache_key_before_bottom_filter` | ballontranslator/ui/text_engine/effects/renderer.py:604 | 2 | 103 |
| `test_grid_editing_cache_tracks_selection_and_ime` | tests/test_text_transform_undo.py:3741 | 1 | 103 |
| `__init__` | ballontranslator/ui/run_pipeline_dialog.py:362 | 4 | 102 |
| `test_geometry_edits_compile_each_transform_input_once` | tests/test_text_transform_undo.py:3216 | 1 | 102 |
| `test_projective_controller_modal_rotate_scale_and_axis_constraints` | tests/test_text_transform_undo.py:4743 | 1 | 102 |
| `test_grid_overlay_tracks_composed_stack_in_both_writing_modes` | tests/test_text_transform_undo.py:5092 | 1 | 102 |
| `test_repeatable_text_fill_order_blend_and_opacity` | tests/test_typed_text_effect_renderer.py:921 | 1 | 102 |
| `request` | ballontranslator/modules/responses_ws.py:170 | 6 | 101 |

### Classes >30 methods (god-class candidates)

| Class | File | Methods | LOC |
|-------|------|---------|-----|
| `TextEffectRenderer` | ballontranslator/ui/text_engine/effects/renderer.py:157 | 176 | 4866 |
| `MainWindow` | ballontranslator/ui/mainwindow.py:124 | 146 | 2599 |
| `TextBlkItem` | ballontranslator/ui/text_engine/item.py:170 | 135 | 2160 |
| `Canvas` | ballontranslator/ui/canvas.py:205 | 109 | 1755 |
| `TextEffectPanelTest` | tests/test_text_effect_panel.py:134 | 97 | 4089 |
| `RichTextAnnotationTest` | tests/test_rich_text_annotations.py:168 | 92 | 3749 |
| `ModuleManager` | ballontranslator/ui/module_manager.py:1389 | 86 | 1182 |
| `TextItemGeometryController` | ballontranslator/ui/text_engine/geometry.py:47 | 82 | 1453 |
| `ProjImgTrans` | ballontranslator/utils/proj_imgtrans.py:135 | 80 | 1167 |
| `TypedTextEffectRendererTest` | tests/test_typed_text_effect_renderer.py:263 | 68 | 2981 |
| `ProfileCardWidget` | ballontranslator/ui/llm_profile_widgets.py:355 | 63 | 1223 |
| `DrawingPanel` | ballontranslator/ui/drawingpanel.py:661 | 62 | 977 |
| `SceneTextManager` | ballontranslator/ui/text_engine/editing/manager.py:367 | 61 | 992 |
| `TextBlock` | ballontranslator/utils/textblock.py:109 | 61 | 643 |
| `ConfigPanel` | ballontranslator/ui/configpanel.py:684 | 60 | 1250 |
| `RunPipelineDialog` | ballontranslator/ui/run_pipeline_dialog.py:343 | 58 | 1283 |
| `RunPipelineDialogTests` | tests/test_run_pipeline_dialog.py:85 | 52 | 2002 |
| `CodexHTTPTest` | tests/test_codex.py:71 | 48 | 1197 |
| `CodexWebSocketTest` | tests/test_codex_websocket.py:75 | 48 | 839 |
| `TextEffectEditSession` | ballontranslator/ui/text_engine/effects/edit_session.py:138 | 46 | 1024 |
| `VerticalTextDocumentLayout` | ballontranslator/ui/text_engine/vertical_layout.py:332 | 46 | 2492 |
| `LLMImageRequester` | ballontranslator/modules/llm_image.py:154 | 45 | 888 |
| `TextEffectPanel` | ballontranslator/ui/text_engine/effects/panel.py:61 | 45 | 899 |
| `RubyFuriganaTest` | tests/test_ruby_furigana.py:79 | 45 | 1849 |
| `VerticalRomanAlignmentTest` | tests/test_vertical_roman_alignment.py:72 | 43 | 1431 |
| `TextAlphaMaskEditSession` | ballontranslator/ui/text_engine/effects/alpha_mask_edit_session.py:33 | 42 | 582 |
| `TextBlkShapeControl` | ballontranslator/ui/text_engine/shape_control.py:307 | 41 | 677 |
| `ScrollBar` | ballontranslator/ui/custom_widget/scrollbar.py:128 | 39 | 302 |
| `TextTransformEditSession` | ballontranslator/ui/text_engine/transforms/edit_session.py:37 | 38 | 572 |
| `LLMInpaintTest` | tests/test_llm_inpaint.py:868 | 38 | 534 |
| `FontFormatPanel` | ballontranslator/ui/text_engine/formatting/panel.py:863 | 37 | 765 |
| `PageSearchWidget` | ballontranslator/ui/page_search_widget.py:184 | 36 | 552 |
| `TextGridTransformControl` | ballontranslator/ui/text_engine/transforms/grid_control.py:94 | 35 | 665 |
| `LLMTranslationHistoryTest` | tests/test_llm_translation_history.py:50 | 35 | 1292 |
| `TextEffectPreviewTest` | tests/test_text_effect_preview.py:71 | 34 | 949 |
| `ShapeFillTests` | tests/test_shape_fill.py:28 | 33 | 592 |
| `TextAlphaMaskEditSessionTest` | tests/test_text_alpha_mask_edit_session.py:70 | 33 | 738 |
| `TextEffectDomainTest` | tests/test_text_effect_domain.py:35 | 33 | 1004 |
| `OpenAIResponsesTest` | tests/test_openai_responses.py:20 | 32 | 452 |
| `HorizontalTextDocumentLayout` | ballontranslator/ui/text_engine/horizontal_layout.py:61 | 31 | 1338 |

### Deepest in-repo inheritance chains

| Class | Depth | File |
|-------|-------|------|
| `URLInpaint` | 4 | tests/test_llm_inpaint.py |
| `LamaLarge` | 3 | ballontranslator/modules/inpaint/inpaint_default.py |
| `OCRMIT48pxCTC` | 3 | ballontranslator/modules/ocr/ocr_mit.py |
| `OCRMIT48px` | 3 | ballontranslator/modules/ocr/ocr_mit.py |
| `FakeInpaint` | 3 | tests/test_llm_inpaint.py |
| `FakeOCR` | 3 | tests/test_llm_ocr.py |
| `OpenCVInpainter` | 2 | ballontranslator/modules/inpaint/inpaint_default.py |
| `PatchmatchInpainter` | 2 | ballontranslator/modules/inpaint/inpaint_default.py |
| `AOTInpainter` | 2 | ballontranslator/modules/inpaint/inpaint_default.py |
| `LamaInpainterMPE` | 2 | ballontranslator/modules/inpaint/inpaint_default.py |
| `Flux2Klein` | 2 | ballontranslator/modules/inpaint/inpaint_default.py |
| `LLMInpaint` | 2 | ballontranslator/modules/inpaint/inpaint_llm.py |
| `OCRGoogleVisionAPI` | 2 | ballontranslator/modules/ocr/ocr_google_vision.py |
| `HayaiOCRV2` | 2 | ballontranslator/modules/ocr/ocr_hayai.py |
| `OCRLensAPI_exp` | 2 | ballontranslator/modules/ocr/ocr_lens_proto.py |

## 4. Maintainability signals

- Docstring coverage: classes **38.2%**, methods **8.3%**, free functions **32.3%** (overall **12.8%**)
- Type-annotation coverage: methods **61.3%**, free functions **72.2%** (overall **63.3%**)

## 5. Core domain classes

### `TextBlock` — `ballontranslator/utils/textblock.py`
- bases: `(none)`; LOC 643; methods: 61
- key fields (80): `xyxy`, `lines`, `language`, `distance`, `angle`, `vec`, `norm`, `merged`, `text`, `translation`, `rich_text`, `_bounding_rect`, `src_is_vertical`, `_detected_font_size`, `det_model`, `label`, `region_mask`, `region_inpaint_dict`, `fontformat`, `text_alpha_mask`, `_detected_font_name`, `_detected_font_confidence`, `deprecated_attributes`, `text_layout_version`, `da`, `version`, `polygon`, `min_rect`, `middle_pnts`, `norm_v`, `norm_h`, `angled`, `center`, `polygons`, `min_x`, `min_y`, `max_x`, `max_y`, `min_bbox`, `width_list`, `sum_width`, `blk_dict`, `line`, `x1`, `y1`
- methods (61): `vertical`, `vertical`, `font_size`, `font_size`, `line_spacing`, `line_spacing`, `letter_spacing`, `letter_spacing`, `font_family`, `font_family`, `font_weight`, `font_weight`, `italic`, `italic`, `underline`, `underline`, `stroke_width`, `stroke_width`, `opacity`, `opacity`, `shadow_radius`, `shadow_radius`, `shadow_strength`, `shadow_strength`, `shadow_color`, `shadow_color`, `shadow_offset`, `shadow_offset`, `fg_colors`, `fg_colors`, `bg_colors`, `bg_colors`, `alignment`, `alignment`, `__post_init__`, `detected_font_size`, `adjust_bbox`, `sort_lines`, `lines_array`, `set_lines_by_xywh`, `sync_xyxy_from_bounding_rect`, `aspect_ratio`, `center`, `unrotated_polygons`, `min_rect`, `normalizd_width_list`, `bounding_rect`, `__getattribute__`, `__len__`, `__getitem__`, `to_dict`, `get_transformed_region`, `get_text`, `set_font_colors`, `update_font_colors`, `get_font_colors`, `xywh`, `recalulate_alignment`, `recalulate_stroke_width`, `adjust_pos`, `line_coord_valid`

### `FontFormat` — `ballontranslator/utils/fontformat.py`
- bases: `Config`; LOC 289; methods: 11
- key fields (54): `font_family`, `font_size`, `stroke_width`, `frgb`, `srgb`, `underline`, `italic`, `alignment`, `vertical`, `standard_vertical_roman_alignment`, `font_weight`, `line_spacing`, `letter_spacing`, `ligature_common`, `ligature_discretionary`, `ligature_contextual`, `oldstyle_nums`, `opacity`, `shadow_radius`, `shadow_strength`, `shadow_color`, `shadow_offset`, `gradient_enabled`, `gradient_start_color`, `gradient_end_color`, `gradient_angle`, `gradient_size`, `_style_name`, `line_spacing_type`, `text_transform`, `text_effects`, `deprecated_attributes`, `data`, `stack`, `da`, `glyph_slant_angle`, `raw_text_effects`, `effects_present`, `unknown`, `serialized`, `stroke`, `compatible_stroke`, `fmt_copyed`, `tgt_keys`, `updated_keys`
- methods (11): `__getattribute__`, `__setattr__`, `size_pt`, `glyph_slant_angle`, `glyph_slant_angle`, `__post_init__`, `to_serializable_dict`, `deepcopy`, `merge`, `foreground_color`, `stroke_color`

### `BaseTranslator` — `ballontranslator/modules/translators/base.py`
- bases: `BaseModule`; LOC 238; methods: 16
- key fields (23): `concate_text`, `cht_require_convert`, `name`, `textblk_break`, `lang_source`, `lang_target`, `lang_map`, `valid_lang_list`, `is_list`, `text_source`, `src_is_list`, `breaker`, `text_list`, `translations`, `non_empty_ids`, `text_trans`, `commit_history_window`, `_translations`, `text`, `delay`, `pages`, `page`, `selected_blocks`
- methods (16): `__init__`, `_setup_translator`, `setup_translator`, `set_source`, `set_target`, `_translate`, `translate`, `textlist2text`, `text2textlist`, `translate_textblk_lst`, `on_page_translation_finished`, `_prepare_textblock_sources`, `supported_languages`, `supported_tgt_list`, `supported_src_list`, `delay`

### `BaseModule` — `ballontranslator/modules/base.py`
- bases: `(none)`; LOC 138; methods: 15
- key fields (12): `params`, `logger`, `download_file_list`, `download_file_on_load`, `dependencies`, `_load_model_keys`, `p`, `model_deleted`, `val_type`, `param_value`, `model`, `dtype`
- methods (15): `__init__`, `get_param_value`, `set_param_value`, `updateParam`, `low_vram_mode`, `is_cpu_intensive`, `is_gpu_intensive`, `is_computational_intensive`, `unload_model`, `load_model`, `_load_model`, `all_model_loaded`, `__del__`, `debug_mode`, `flush`

### `OCRBase` — `ballontranslator/modules/ocr/base.py`
- bases: `BaseModule`; LOC 110; methods: 5
- key fields (8): `_line_only`, `name`, `original_text`, `ordered_blk_list`, `img`, `text`, `blk_list`, `cropped_img`
- methods (5): `__init__`, `run_ocr`, `_detect_fonts`, `_ocr_blk_list`, `ocr_img`

### `InpainterBase` — `ballontranslator/modules/inpaint/base.py`
- bases: `BaseModule`; LOC 138; methods: 5
- key fields (23): `inpaint_by_block`, `name`, `original_alpha`, `img_rgb`, `mask`, `result_rgb`, `inpainted`, `original_mask`, `torch`, `result_alpha`, `xyxy`, `xyxy_e`, `im`, `msk`, `need_inpaint`, `non_text_region`, `non_text_px`, `average_bg_color`, `std_rgb`, `std_max`, `inpaint_thresh`, `original_device`, `precision`
- methods (5): `__init__`, `memory_safe_inpaint`, `inpaint`, `_inpaint`, `moveToDevice`

### `Config` — `ballontranslator/utils/structures.py`
- bases: `(none)`; LOC 31; methods: 7
- note: located elsewhere; deep-dive n/a

### `ModuleConfig` — `ballontranslator/utils/config.py`
- bases: `Config`; LOC 170; methods: 8
- key fields (47): `textdetector`, `ocr`, `inpainter`, `translator`, `enable_detect`, `keep_exist_textlines`, `filter_mask_by_bboxes`, `enable_ocr`, `enable_translate`, `enable_inpaint`, `ocr_font_detect`, `ocr_text_postprocess`, `ocr_llm_page_level`, `ocr_llm_mask_non_text`, `ocr_llm_sort_reading_order`, `textdetector_params`, `ocr_params`, `translator_params`, `llm_profiles`, `codex_models`, `translator_llm_id`, `ocr_llm_id`, `inpaint_llm_id`, `inpainter_params`, `translate_source`, `translate_target`, `translate_context`, `llm_translate_context`, `llm_prior_context_token_budget`, `llm_glossary_path`, `llm_glossary_mode`, `llm_translate_vision`, `llm_translate_summary_memory`, `llm_translate_overwrite_summary`, `check_need_inpaint`, `empty_runcache`, `finish_code`, `d`, `sd`, `params`, `profiles`, `secret_store`, `stage_attrs`, `stage_attr`, `saving_module_params`
- methods (8): `get_params`, `get_saving_params`, `get_saving_llm_profiles`, `stage_enabled`, `set_stage_enabled`, `all_stages_disabled`, `__post_init__`, `update_finish_code`

### `DrawPanelConfig` — `ballontranslator/utils/config.py`
- bases: `Config`; LOC 86; methods: 1
- key fields (25): `pentool_color`, `pentool_width`, `pentool_shape`, `inpainter`, `inpaint_llm_id`, `inpaint_llm_model`, `inpaint_prompt_override`, `inpainter_width`, `inpainter_shape`, `magicwand_tolerance`, `magicwand_range`, `magicwand_fill_mode`, `current_tool`, `rectool_auto`, `rectool_use_mask`, `rectool_method`, `recttool_dilate_ksize`, `shape_fill_shape`, `shape_fill_color`, `shape_fill_alpha`, `shape_border_enabled`, `shape_border_width`, `shape_border_color`, `value`, `raw`
- methods (1): `__post_init__`

### `ConfigPanel` — `ballontranslator/ui/configpanel.py`
- bases: `OutsideClickFramelessMixin, FramelessWindow`; LOC 1250; methods: 60
- key fields (80): `save_config`, `restart_requested`, `unload_models`, `prepare_selected_modules`, `reinstall_torch`, `check_update`, `reload_textstyle`, `font_list_changed`, `compact_vertical_punctuation_changed`, `apply_auto_tate_chu_yoko_requested`, `show_pre_MT_keyword_window`, `show_MT_keyword_window`, `show_OCR_keyword_window`, `dictionary_urls`, `window_type`, `font_exclude_dialog`, `opaque_frame`, `widget_attribute`, `configTable`, `configContent`, `moduleTableItem`, `generalTableItem`, `label_pipeline`, `label_llm_profile`, `label_application`, `label_typesetting`, `label_spellcheck`, `pipelineConfigPanel`, `llmProfileConfigPanel`, `codexConfigPanel`, `applicationConfigPanel`, `typesettingConfigPanel`, `spellcheckConfigPanel`, `pipeline_options`, `pipeline_options_layout`, `torch_status_row`, `torch_status_layout`, `torch_label`, `torch_status_label`, `reinstall_torch_btn`, `empty_runcache_checker`, `package_auto_install_checker`, `module_actions`, `module_actions_layout`, `prepare_modules_btn`
- methods (60): `__init__`, `on_runcache_changed`, `on_package_auto_install_changed`, `refreshTorchStatus`, `setTorchInstalling`, `addConfigBlock`, `showConfigDialog`, `showSection`, `on_font_backend_changed`, `on_open_onstartup_changed`, `on_check_update_onstartup_changed`, `on_spellcheck_changed`, `on_spellcheck_on_source_changed`, `on_spellcheck_distance_changed`, `open_words_manager`, `on_repo_dict_item_changed`, `save_repo_dicts_config`, `download_repo_dict_async`, `add_external_dictionary`, `remove_external_dictionary`, `update_external_dicts_config`, `setLatestVersion`, `setUpdateChecking`, `on_huggingface_mirror_changed`, `on_pypi_mirror_changed`, `on_fntsize_flag_changed`, `on_fntstroke_flag_changed`, `on_autolayout_changed`, `on_quick_insert_characters_changed`, `on_letter_case_changed`, `on_auto_tate_chu_yoko_changed`, `on_apply_auto_tate_chu_yoko_clicked`, `on_compact_vertical_punctuation_changed`, `on_auto_tate_chu_yoko_max_length_changed`, `on_auto_tate_chu_yoko_numbers_changed`, `on_auto_tate_chu_yoko_letters_changed`, `on_auto_tate_chu_yoko_additional_chars_changed`, `on_textstyle_indep_changed`, `on_rst_imgformat_changed`, `on_intermediate_imgformat_changed`, `on_edit_quality_changed`, `on_fontcolor_flag_changed`, `on_font_scolor_flag_changed`, `on_alignment_flag_changed`, `on_writing_mode_flag_changed`, `on_family_flag_changed`, `on_effect_flag_changed`, `on_show_only_custom_fonts`, `show_font_exclusion_dialog`, `_apply_pending_font_exclusions`, `_clear_font_exclude_dialog`, `_apply_font_exclusions`, `syncLLMProfile`, `focusOnLLMProfile`, `hideEvent`, `_preserve_on_outside_click`, `_activeWidgetInWhitelist`, `_widgetInWhitelist`, `_isWhitelistedWidget`, `setupConfig`

### `ConfigBlock` — `ballontranslator/ui/configpanel.py`
- bases: `Widget`; LOC 54; methods: 6
- key fields (4): `vlayout`, `le`, `sublock`, `font`
- methods (6): `__init__`, `addLineEdit`, `addSublock`, `addCombobox`, `addBlockWidget`, `addCheckBox`

### `ConfigSubBlock` — `ballontranslator/ui/configpanel.py`
- bases: `Widget`; LOC 41; methods: 1
- key fields (7): `tooltip`, `name_label`, `description_label`, `widget`, `layout`, `fnt_size`, `textlabel`
- methods (1): `__init__`

### `ConfigTable` — `ballontranslator/ui/configpanel.py`
- bases: `QTreeView`; LOC 54; methods: 6
- key fields (11): `section_pressed`, `treeModel`, `selected`, `section_items`, `rootNode`, `ti`, `item`, `sel`, `model`, `index`, `section_key`
- methods (6): `__init__`, `addHeader`, `addSection`, `selectionChanged`, `setCurrentSection`, `mousePressEvent`

### `Canvas` — `ballontranslator/ui/canvas.py`
- bases: `QGraphicsScene`; LOC 1755; methods: 109
- key fields (80): `scalefactor_changed`, `end_create_textblock`, `paste2selected_textitems`, `end_create_rect`, `end_create_shape_fill`, `finish_painting`, `finish_erasing`, `delete_textblks`, `copy_textblks`, `paste_textblks`, `copy_src_signal`, `paste_src_signal`, `format_textblks`, `layout_textblks`, `reset_angle`, `squeeze_blk`, `run_blktrans`, `begin_scale_tool`, `scale_tool`, `end_scale_tool`, `magic_wand_clicked`, `image_layers_updated`, `canvas_undostack_changed`, `imgtrans_proj`, `painting_pen`, `painting_shape`, `erasing_pen`, `image_edit_mode`, `projstate_unsaved`, `proj_savestate_changed`, `textstack_changed`, `drop_open_folder`, `context_menu_requested`, `incanvas_selection_changed`, `switch_text_item`, `path_reorder_finished`, `path_reorder_mode_changed`, `projective_scale_requested`, `scale_factor`, `textblock_mode`, `order_badges_visible`, `creating_textblock`, `_text_creation_cursor_active`, `create_block_origin`, `_shape_fill_origin`
- methods (109): `__init__`, `on_switch_item`, `img_window_size`, `dragEnterEvent`, `dropEvent`, `textEditMode`, `drawMode`, `set_canvas_cursor`, `clear_canvas_cursor`, `_restore_viewport_cursor`, `_clear_text_creation_cursor`, `scaleUp`, `scaleDown`, `scaleBy`, `refresh_text_shape_control`, `_refresh_text_shape_control_now`, `bind_text_grid_control`, `bind_text_projective_control`, `_restore_shape_after_transform_control`, `clear_text_transform_controls`, `active_text_transform_control`, `active_transform_control_item`, `_set_scene_scale`, `render_result_img`, `updateLayers`, `setMaskTransparency`, `setOriginalTransparency`, `setEditingLayerOpacityBySlider`, `adjustScrollBar`, `scaleImage`, `onViewResized`, `onScaleFactorChanged`, `on_selection_changed`, `keyPressEvent`, `handle_transform_modal_shortcut`, `start_projective_scale`, `set_active_layer_transparency`, `addStrokeImageItem`, `reset_brush_line`, `brush_line_endpoint`, `update_brush_line_preview`, `_start_brush_stroke`, `startCreateTextblock`, `endCreateTextblock`, `cancel_shape_fill`, `path_reorder_active`, `set_order_badges_visible`, `attach_text_item`, `start_path_reorder`, `cancel_path_reorder`, `_path_reorder_brush_width`, `_preview_path_reorder`, `_collect_path_reorder_hits`, `_start_path_reorder_stroke`, `_extend_path_reorder_stroke`, `_finish_path_reorder_stroke`, `mouseMoveEvent`, `scale_tool_mode`, `clearToolStates`, `selected_text_items`, `set_primary_selected_text_item`, `primary_selected_text_item`, `handle_ctrlv`, `handle_ctrlc`, `scene_cursor_pos`, `mousePressEvent`, `creating_normal_rect`, `mouseReleaseEvent`, `mouseDoubleClickEvent`, `_is_grid_rubber_origin`, `_begin_rubber_band`, `_update_rubber_band`, `_finish_rubber_band`, `_select_scene_items_in_rect`, `updateCanvas`, `setDrawingLayer`, `set_magic_wand_hover_tracking`, `setPaintMode`, `painting`, `setMaskTransparencyBySlider`, `setOriginalTransparencyBySlider`, `setTextBlockMode`, `on_create_contextmenu`, `have_selected_blkitem`, `on_paste`, `on_copy`, `hide_rubber_band`, `on_hide_canvas`, `on_activation_changed`, `clear_states`, `setProjSaveState`, `removeItem`, `get_active_undostack`, `push_undo_command`, `push_draw_command`, `push_text_command`, `_update_history_save_state`, `on_textstack_changed`, `redo_textedit`, `undo_textedit`, `redo`, `undo`, `clear_undostack`, `clear_text_stack`, `clear_draw_stack`, `update_saved_undostep`, `text_change_unsaved`, `draw_change_unsaved`, `prepareClose`

### `CustomGV` — `ballontranslator/ui/canvas.py`
- bases: `QGraphicsView`; LOC 124; methods: 9
- key fields (17): `ctrl_pressed`, `scale_up_signal`, `scale_down_signal`, `scale_with_value`, `view_resized`, `hide_canvas`, `ctrl_released`, `magic_wand_hover`, `magic_wand_hover_left`, `canvas`, `scrollbar_h`, `scrollbar_v`, `key`, `modifiers`, `etype`, `modifier`, `pos`
- methods (9): `__init__`, `viewportEvent`, `wheelEvent`, `keyReleaseEvent`, `keyPressEvent`, `resizeEvent`, `hideEvent`, `event`, `dragMoveEvent`

### `TextBlkItem` — `ballontranslator/ui/text_engine/item.py`
- bases: `QGraphicsTextItem`; LOC 2160; methods: 135
- key fields (80): `begin_edit`, `end_edit`, `hover_enter`, `move_interaction_finished`, `moving`, `rotated`, `reshaped`, `leftbutton_pressed`, `pasted`, `redo_signal`, `undo_signal`, `push_undo_stack`, `propagate_user_edited`, `visual_geometry_changed`, `inline_format_changed`, `geometry_controller`, `effect_renderer`, `pre_editing`, `_resetting_ime`, `blk`, `fontformat`, `repainting`, `reshaping`, `under_ctrl`, `draw_rect`, `_ui_guide_suppressed`, `_order_badge_visible`, `_order_number_override`, `_order_badge_item`, `old_ffmt_values`, `idx`, `stroke_qcolor`, `_old_pos`, `_old_rect`, `repaint_on_changed`, `is_formatting`, `old_undo_steps`, `in_redo_undo`, `change_from`, `change_removed`, `change_added`, `input_method_from`, `input_method_removed`, `input_method_text`, `block_change_signal`
- methods (135): `__init__`, `inputMethodEvent`, `_reset_ime`, `focusOutEvent`, `setTextCursor`, `_move_cursor_across_vertical_column`, `_move_cursor_along_vertical_flow`, `_emit_inline_format_changed`, `_update_nonlinear_editing_ui`, `on_content_changed`, `repaint_background`, `refresh_font_metrics`, `set_export_effect_render`, `export_effect_error`, `_update_effect_padding`, `docSizeChanged`, `initTextBlock`, `_effective_text_transform`, `_text_transform_is_neutral`, `itemChange`, `refresh_cache_policy`, `set_text_transform`, `set_text_effects`, `clear_text_effect_preview`, `effective_text_effects`, `set_text_alpha_mask`, `clear_text_alpha_mask_preview`, `effective_text_alpha_mask`, `_set_effective_opacity`, `clear_text_transform_preview`, `logical_unpadded_rect`, `visual_bounds_in_scene`, `rect`, `logical_position`, `_sync_block_xyxy`, `set_logical_position`, `startReshape`, `endReshape`, `setRect`, `documentSize`, `boundingRect`, `padding`, `setPadding`, `absBoundingRect`, `shape`, `contains`, `inputMethodQuery`, `setScale`, `setRotation`, `angle`, `setAngle`, `setVertical`, `setStandardVerticalRomanAlignment`, `refreshVerticalLayout`, `_on_undo_available_changed`, `updateUndoSteps`, `on_content_changing`, `keyPressEvent`, `undo`, `redo`, `on_document_enlarged`, `paint`, `order_number`, `order_badge_visible`, `set_order_badge_visible`, `set_order_badge_layer`, `refresh_order_badge`, `_sync_order_badge`, `set_order_number_override`, `_paint_ui_guide`, `set_ui_guide_suppressed`, `startEdit`, `endEdit`, `isEditing`, `isMultiFontSize`, `minFontSize`, `mouseDoubleClickEvent`, `mouseMoveEvent`, `_copy_selected_text`, `contextMenuEvent`, `show_editing_context_menu`, `mousePressEvent`, `mouseReleaseEvent`, `dragEnterEvent`, `dragLeaveEvent`, `dropEvent`, `hoverEnterEvent`, `toHtml`, `load_rich_text_html`, `insert_from_mime_data`, `insert_plain_text_at_cursor`, `get_fontformat`, `set_fontformat`, `updateBlkFormat`, `set_cursor_cfmt`, `_before_set_ffmt`, `_after_set_ffmt`, `setFontFamily`, `setFontFamilyAndWeight`, `_doc_set_font_family`, `setFontWeight`, `setFontItalic`, `setFontUnderline`, `_active_char_format`, `emphasis_values`, `letter_spacing_value`, `ligature_axis_value`, `oldstyle_nums_value`, `_active_block_format`, `line_spacing_values`, `_apply_text_format`, `setEmphasis`, `setLigatureAxis`, `setOldstyleNums`, `tate_chu_yoko_enabled`, `setTateChuYoko`, `ruby_editor_values`, `setRuby`, `removeRuby`, `_set_line_spacing_pair`, `setLineSpacing`, `setLineSpacingType`, `setLetterSpacing`, `setFontColor`, `setStrokeColor`, `setStrokeWidth`, `setRelFontSize`, `setFontSize`, `_set_alignment_state`, `setAlignment`, `get_char_fmts`, `setOpacity`, `setPlainTextAndKeepUndoStack`, `squeezeBoundingRect`, `set_size`

### `MainWindow` — `ballontranslator/ui/mainwindow.py`
- bases: `mainwindow_cls`; LOC 2599; methods: 146
- key fields (80): `imgtrans_proj`, `save_on_page_changed`, `opening_dir`, `page_changing`, `translator`, `restart_signal`, `create_errdialog`, `create_infodialog`, `show_llm_key_dialog`, `show_llm_model_dialog`, `show_llm_base_url_dialog`, `llm_profile_selection_changed`, `app`, `backup_blkstyles`, `module_param_dialog`, `_run_imgtrans_wo_textstyle_update`, `_render_only`, `_render_global_format`, `_llm_context_dirty`, `show_release_info`, `imsave_thread`, `export_doc_thread`, `import_doc_thread`, `update_thread`, `update_progress_msgbox`, `_update_progress_visible`, `auto_tate_chu_yoko_thread`, `auto_tate_chu_yoko_progress`, `theme`, `application_stylesheet`, `screen_size`, `configPanel`, `leftBar`, `pageList`, `leftStackWidget`, `global_search_widget`, `llmContextEditor`, `centralStackWidget`, `titleBar`, `bottomBar`, `mainHLayout`, `canvas`, `drawingPanel`, `textPanel`, `ocrSubWidget`
- methods (146): `__init__`, `setupThread`, `resetStyleSheet`, `setupUi`, `on_finish_settranslator`, `on_show_module`, `_set_module_tool_visibility`, `setTranslatorSelectionFromMetadata`, `on_module_selection_changed`, `validateModuleSelections`, `setupConfig`, `setupConfigUI`, `on_llm_context_project_changed`, `check_for_updates`, `apply_confirmed_update`, `on_update_progress_changed`, `on_update_finished`, `on_update_failed`, `confirm_update_release`, `set_display_lang`, `OpenProj`, `load_textstyle_from_proj_dir`, `on_fonts_refreshed`, `on_font_refresh_status`, `on_font_refresh_busy`, `on_show_only_custom_font`, `openDir`, `generate_tif_thumbnails`, `dropOpenDir`, `openJsonProj`, `updatePageList`, `_set_left_panel_content`, `_sync_llm_context_editor_visibility`, `pageLabelStateChanged`, `closeEvent`, `changeEvent`, `retranslateUI`, `save_config`, `onHideCanvas`, `conditional_save`, `pageListCurrentItemChanged`, `setupShortcuts`, `shortcutNext`, `shortcutBefore`, `shortcutTextedit`, `shortcutTextblock`, `shortcutDrawboard`, `shortcutCtrlD`, `shortcutSelectAll`, `shortcutSpace`, `shortcutBold`, `shortcutDelete`, `shortcutItalic`, `shortcutUnderline`, `on_redo`, `on_undo`, `on_page_search`, `on_global_search`, `show_pre_MT_keyword_window`, `show_MT_keyword_window`, `show_OCR_keyword_window`, `on_open_merge_tool`, `on_open_photoshop_bridge`, `prepare_photoshop_bridge_context`, `apply_photoshop_bridge_updates`, `on_path_reorder`, `run_merge_task`, `run_merge_all_async`, `on_merge_progress`, `on_merge_stop`, `on_merge_finished`, `on_req_update_pagetext`, `on_req_move_page`, `on_search_result_item_clicked`, `shortcutEscape`, `setPaintMode`, `setTextEditMode`, `setTextBlockMode`, `manual_save`, `saveCurrentPage`, `to_trans_config`, `focus_llm_profile`, `to_inpaint_config`, `to_drawing_inpaint_config`, `to_ocr_config`, `to_detect_config`, `show_module_param_dialog`, `_clear_module_param_dialog`, `_clear_destroyed_module_param_dialog`, `on_run_module_selected`, `on_run_llm_profile_selected`, `on_textdet_changed`, `on_ocr_changed`, `on_trans_changed`, `on_llm_profile_changed`, `on_ocr_llm_profile_changed`, `on_inpaint_llm_profile_changed`, `on_llm_profile_ui_updated`, `on_llm_profile_summary_changed`, `on_trans_src_changed`, `on_trans_tgt_changed`, `on_inpaint_changed`, `translateBlkitemList`, `on_imgtrans_pipeline_finished`, `postprocess_translations`, `on_pagtrans_finished`, `on_savestate_changed`, `on_textstack_changed`, `on_run_blktrans`, `on_blktrans_finished`, `apply_auto_tate_chu_yoko_to_project`, `on_auto_tate_chu_yoko_processing_finished`, `on_imgtrans_progressbox_showed`, `on_closebtn_clicked`, `on_display_lang_changed`, `run_imgtrans`, `on_run_imgtrans`, `on_transpanel_changed`, `import_tstyles`, `export_tstyles`, `fold_textarea`, `show_source_text`, `show_trans_text`, `on_export_doc`, `on_import_doc`, `on_export_txt`, `on_import_trans_txt`, `on_reveal_file`, `on_set_gsearch_widget`, `on_fin_export_doc`, `on_fin_import_doc`, `on_global_replace_finished`, `on_darkmode_triggered`, `on_copy_src`, `on_paste_src`, `run_batch`, `run_next_dir`, `on_create_errdialog`, `on_create_infodialog`, `on_show_llm_key_dialog`, `on_show_llm_model_dialog`, `on_show_llm_base_url_dialog`, `setupRegisterWidget`, `register_view_widget`, `action_set_view_visible`, `on_hide_view_widget`

### `DrawingPanel` — `ballontranslator/ui/drawingpanel.py`
- bases: `Widget`; LOC 977; methods: 62
- key fields (80): `scale_tool_pos`, `inpainter_config_requested`, `module_manager`, `canvas`, `inpaint_stroke`, `rect_inpaint_dict`, `inpaint_mask_array`, `extracted_imask_array`, `border_pen`, `inpaint_mask_item`, `scale_circle`, `magic_wand_preview_item`, `_magic_wand_hover_pos`, `_magic_wand_hover_seed`, `_magic_wand_generation`, `_magic_wand_future`, `_magic_wand_future_seed`, `_magic_wand_executor`, `_magic_wand_hover_timer`, `currentTool`, `handTool`, `inpaintTool`, `inpaintConfigPanel`, `rectTool`, `rectPanel`, `penTool`, `penConfigPanel`, `brush_tip`, `shapeTool`, `shapePanel`, `toolboxlayout`, `pentool_pen`, `erasing_pen`, `inpaint_pen`, `toolConfigStackwidget`, `maskTransperancySlider`, `masklayout`, `layout`, `proj`, `pos`, `img`, `mask`, `crop_mask`, `inpaint_rect`, `rect_enlarged`
- methods (62): `__init__`, `_inpainter_selector_rows`, `setInpainterOptions`, `refreshInpainterSelection`, `setCurrentToolByName`, `shortcutSetCurrentToolByName`, `setShortcutTip`, `initDLModule`, `setInpaintToolWidth`, `setInpaintShape`, `on_magicwand_tolerance_changed`, `on_magicwand_range_changed`, `on_magicwand_fill_mode_changed`, `on_magic_wand_clicked`, `_sync_magic_wand_hover_tracking`, `on_magic_wand_hover`, `_refresh_magic_wand_preview`, `_apply_magic_wand_hover_preview`, `clear_magic_wand_preview`, `setPenToolWidth`, `setPenToolColor`, `setPenShape`, `on_use_handtool`, `on_use_inpainttool`, `on_use_pentool`, `on_use_recttool`, `on_use_shapetool`, `on_shapechecker_changed`, `on_brushchecker_changed`, `set_config`, `get_pen_cursor`, `on_incre_pensize`, `on_decre_pensize`, `scalePen`, `showEvent`, `on_finish_painting`, `on_finish_erasing`, `runInpaint`, `on_inpaint_finished`, `on_inpaint_failed`, `_finish_inpaint`, `on_canvasctrl_released`, `on_begin_scale_tool`, `setCrossCursor`, `on_scale_tool`, `on_end_scale_tool`, `on_canvas_scalefactor_changed`, `setPenCursor`, `setInpaintCursor`, `on_handchecker_changed`, `on_end_create_rect`, `fill_shape`, `_update_rect_mask`, `inpaintRect`, `on_rect_inpaintbtn_clicked`, `on_rect_deletebtn_clicked`, `on_rectool_ksize_changed`, `_update_rect_mask_preview`, `on_rectchecker_changed`, `hideEvent`, `clearInpaintItems`, `handle_page_changed`

### `ProjImgTrans` — `ballontranslator/utils/proj_imgtrans.py`
- bases: `(none)`; LOC 1167; methods: 80
- key fields (80): `_load_identity`, `_raster_asset_cache`, `type`, `directory`, `pages`, `_pagename2idx`, `_idx2pagename`, `_image_info`, `_llm_compact_memory`, `_fuzzy_inpainted_list`, `not_found_pages`, `new_pages`, `proj_path`, `current_img`, `img_array`, `mask_array`, `inpainted_array`, `new_proj`, `assets_dir`, `project_root`, `assets_root`, `extensions`, `digest`, `total`, `rgba`, `stat`, `key`, `temporary_path`, `path`, `message`, `cached`, `effect_notices`, `memory_record`, `set_img_failed`, `fin_code`, `text`, `info`, `record`, `user_text`, `covered_pages`, `page_list`, `missing_pages`, `unmatched_pages`, `unexpected_pages`, `matched_pages`
- methods (80): `__init__`, `load_identity`, `idx2pagename`, `pagename2idx`, `proj_name`, `load`, `mask_dir`, `inpainted_dir`, `result_dir`, `assets_dir`, `_resolved_assets_root`, `_raster_extension`, `_hash_raster_asset_file`, `_decode_raster_asset_snapshot`, `_raster_asset_signature`, `_cache_raster_asset`, `_raster_asset_cache_entry_bytes`, `_trim_raster_asset_cache`, `_cached_raster_asset_pixels`, `_import_raster_asset_stream`, `import_raster_asset`, `import_raster_asset_bytes`, `_resolve_raster_asset_path`, `resolve_raster_asset`, `load_raster_asset`, `load_from_dict`, `get_page_progress`, `set_page_progress`, `clear_page_progress`, `update_page_progress`, `invalidate_translation`, `begin_detection`, `begin_full_page_translation`, `mark_translation_finished`, `_valid_llm_visual_summary`, `get_llm_visual_summary`, `set_llm_visual_summary`, `set_llm_visual_summary_text`, `clear_llm_visual_summary`, `_valid_llm_compact_memory`, `get_llm_compact_memory`, `set_llm_compact_memory`, `set_llm_compact_memory_text`, `clear_llm_compact_memory`, `load_translation_from_txt`, `load_from_json`, `set_current_img`, `current_has_alpha`, `set_current_img_byidx`, `get_blklist_byidx`, `num_pages`, `current_idx`, `new_project`, `save`, `to_dict`, `read_img`, `save_mask`, `save_inpainted`, `current_img_path`, `get_mask_path`, `load_mask_by_imgname`, `get_inpainted_path`, `load_inpainted_by_imgname`, `get_result_path`, `backup`, `is_empty`, `is_all_pages_no_text`, `img_valid`, `mask_valid`, `inpainted_valid`, `set_next_img`, `set_prev_img`, `current_block_list`, `doc_path`, `doc_exist`, `dump_doc`, `dump_txt_path`, `dump_txt`, `load_doc`, `merge_from_proj_dict`
