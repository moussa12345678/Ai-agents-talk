# PHASE 05 — جرد مستودع BallonsTranslator الكامل
**الوكيل**: Repository Inventory Agent (subagent حقيقي — glm-5.3) | **الالتزام**: `7fe9979f12b3eb8edb5f431c060d2493efbc995b` (تحقق `git rev-parse HEAD`) | **الترخيص**: GPL-3.0 (LICENSE:1-3) | **الإصدار**: 1.5.20 (pyproject.toml:7) | **المنهج**: قراءة مباشرة، لا تعديل لأي ملف. كل الأعداد عبر `wc -l`/`rg --files`.

## خلاصة الجرد

| الدليل | ملفات Py | أسطر | ملفات أخرى | الغرض |
|---|---|---|---|---|
| الجذر | 0 | — | 10 + .github (6) | تشغيل/ترخيص/توثيق/تبعيات |
| ballontranslator/ (جذر) | 3 | 466 | assets/font_refresh (3) | نقاط دخول |
| modules/ | 86 | 26,157 | — | كشف/OCR/ترجمة/inpaint + سياق LLM |
| ui/ | 144 | 76,960 | — | PyQt كامل + text_engine (46,583) |
| utils/ | 38 | 17,225 | — | TextBlock + إعدادات + سجلات |
| custom_modules/ | 0 | 0 | 1 placeholder | وحدات المستخدم (فارغة) |
| data/ | 0 | — | 3 | أبجدية OCR + كاش خطوط + pkuseg |
| doc/ | 0 | — | 23 md | توثيق معماري |
| fonts/ | 0 | 0 | 1 placeholder | خطوط المستخدم (فارغة افتراضياً) |
| resources/ | 0 | — | 153 | 135 أيقونة + 15 تعريب + 3 json/css |
| scripts/ | 5 | — | 7 | تثبيت/بناء/أدوات + جسر Photoshop |
| tests/ | 99 | 59,451 | — | pytest |
| **الإجمالي** | **374** | **≈236K** (120,808 حزمة + 59,451 اختبارات) | | |

## 1. الملفات الجذرية (مثبتة بالقراءة)
- `launch.py` (460 سطراً): نقطة الدخول الحقيقية — `main()` (L254): فرض `--platform offscreen` في headless (L39)، fontengine gdi/freetype (L43-53)، عزل user-site (L61-107)، argparse (L120-149)، `restart()` عبر `os.execv` (L155)، `preload_msvc_runtime()` (L206)، `ensure_core_requirements` مع restart عند نقص تبعية (L280-284)، تحميل .qm (L350-358)، تسجيل خطوط `fonts/` (L362-373)، `build_font_registry` (L386)، `MainWindow` (L431)، `app.exec()` (L456).
- `pyproject.toml`: `requires-python = ">=3.8,<3.13"` (L10)، `license = {text = "GPL-3.0-or-later"}` (L11)، entry `ballontranslator = "ballontranslator.launch:main"` (L14)، package-data: فقط `assets/font_refresh/*` (L24).
- `requirements.txt` (38): **نواة فقط** — التعليق L1-2: "Concrete module backends are installed on demand by the in-app package manager".
- `AGENTS.md` (73): قواعد صارمة للصيانة — سجلات مستقرة (L23)، منع تبعيات جديدة بلا موافقة (L24)، استدلال/IO خارج خيط Qt الرئيسي (L26)، themes.json/stylesheet.css (L44)، قراءة `doc/ui/text_engine.md` قبل أي تعديل نصي (L13).
- `launch_win.bat` (67): يحمل بايثون مدمجاً (`ballontrans_pylibs_win` L11-13). `.github/workflows/release.yml`: بناء windows-latest Python 3.12.10 عند v*.
- `assets/font_refresh/`: خط **Abel-Regular.ttf** + **OFL.txt** (SIL OFL 1.1, Matthew Desmond 2011) + README ببصمات SHA-256 — "used only for temporary Qt registration".

## 2. modules/ (86 ملفاً — 26,157 سطراً)
- **`base.py` (550)**: `BaseModule` (L184) تحميل/إفراغ كسول عبر `_load_model_keys`؛ `torch_available()` (L334)، `require_torch()` (L373)، ZLUDA (L341-371)، `MODULE_ROOT`/`CUSTOM_MODULE_ROOT` (L493-494).
- **`lazy_registry.py` (914)**: بناء ميتاداتا السجل من **AST بدون استيراد** (L22) — `DECORATORS` (L24)، `BASE_TRANSLATOR_LANGS` 26 لغة (L36-63)، `probe_torch_package()` (L93).
- **`codex.py` (1131)**: عميل ChatGPT Codex — `API_URL='https://chatgpt.com/backend-api/codex'` (L40)، OAuth مع keyring (L48-66) + Fernet (L319,394).
- **`llm_chat.py` (469)**: `LLMChatRequester` (L190) — نقل OpenAI-compatible، SDK openai كسلياً (L240).
- **`llm_image.py` (1041)**: `LLMImageRequester` (L154) + `_SharedLLMImageThrottle` (L88) — inpaint/توليد صور عبر LLM.
- **`openai_responses.py` (199) + `responses_ws.py` (270)**: جلسات Responses عبر WebSocket (`websockets.asyncio.client` L16).
- **`exceptions.py` (202)**: شجرة LLMUserActionRequiredError (فروعها LLMApiKeyRequiredError L28، LLMAuthenticationError L43، LLMOutputLimitError L114...) + ModuleRunError (L179).
- **textdetector/ (9 + ctd 4 + yolov5 4)**: `detector_ctd.py` (102) `ComicTextDetector` (L17)، `detector_ctbd.py` (919) RT-DETRv2 (L516)، `detector_ysg.py` (246) YOLO (L52)، `detector_ysg_ctd.py` (307)، `detector_stariver.py` (379) **سحابي** (L15)، `db_utils.py` (704) SegDetectorRepresenter (L32)، `panel_finder.py` (432) ترتيب اللوحات (L89-202)، `ctd/basemodel.py` TextDetBase/TextDetBaseDNN (L239/L215)، `ctd/inference.py` det_rearrange_forward (L23)، `ctd/textmask.py` refine_mask (L158)، `yolov5/yolo.py`.
- **ocr/ (17 + utils 2 + protos 3)**: **13 محركاً مسجلاً** — `ocr_mit.py` MIT48px/CTC من HF dreMaz/mit_models (L50,70)، `ocr_manga.py` manga_ocr (L40)، `ocr_ppv6_onnx.py` (512) ONNX Paddle (L340 CoreML)، `ocr_llm.py` (479) LLMOCR (L82)، `ocr_paddle_VL.py` (217) **سحابي HTTP** (L13)، `ocr_lens_proto.py` (552) Google Lens بbetterproto (L147)، `ocr_screen_ai.py` (433) DLL عبر ctypes (L330)، `ocr_google_vision.py` (262) (L17)، `ocr_stariver.py` (195) سحابي (L12)، `ocr_macos.py` Vision framework، `ocr_windows.py` Windows.Media.Ocr، `ocr/utils/onnxocr.py` TextRecognizer (L176).
- **translators/ (19)**: **16 مُسجلاً** — `base.py` (394) BaseTranslator (L141)، `trans_llm.py` (**1452**) LLMTranslator (L105)، `llm_translation_contract.py` (495) عقد JSON (L38)، `trans_sakura.py` (909) محلي (L369)، `trans_google.py` (191)، `trans_deepl.py` (105)، `trans_yandex_foswly.py` (370) ثلاث مزودات (L75,101,127)، `trans_sugoi.py` (45) ctranslate2 محلي، `trans_m2m100.py` (186) محلي، `trans_baidu.py`/`trans_caiyun.py`/`trans_papago.py`/`trans_deeplx_api.py`/`trans_yandex.py`/`trans_eztrans.py` (Win32) + `exceptions.py`/`constants.py`.
- **inpaint/ (9)**: **7 مُسجِّلات** — `inpaint_default.py` (525): opencv-tela (L28)، patchmatch (L46)، aot (L83)، lama_mpe (L190)، lama_large_512px (L326)، flux2-klein (L378)؛ `lama.py` FFCResNetGenerator (L64)، `aot.py` AOTGenerator (L218)، `patch_match.py` ctypes (L32)، `flux_inpaint_pipeline.py` (974) diffusers (L173)، `inpaint_llm.py` (165) **سحابي LLM** (L65).
- **context/ (6)**: "Shared LLM context, glossary, and token-budget helpers" — `translation_context.py` (352) PageSummary/MemoryCheckpoint (L25/37)، `glossary.py` (358) load_glossary (L61)، `history.py` (328) HistoryWindow (L102)، `token_usage.py` (202) messages_token_count (L53)، `errors.py` (97).

## 3. ui/ (144 ملفاً — 76,960 سطراً)
- `mainwindow.py` (2722): MainWindow (L124) + PageListView (L92). `module_manager.py` (2570): ModuleManager (L1389) + ModuleThread (L172)/InpaintThread (L408)/TextDetectThread (L484)/OCRThread (L499)/TranslateThread (L514)/ImgtransThread (L741).
- `canvas.py` (1959): Canvas(QGraphicsScene) (L205) + CustomGV (L79). `configpanel.py` (1933). `llm_profile_widgets.py` (1922). `drawingpanel.py` (1637): DrawingPanel (L661)/InpaintPanel (L277)/ShapeFillPanel (L472). `run_pipeline_dialog.py` (1625). `spellcheck.py` (816): قواميس Hunspell. `ps_bridge_dialog.py` (749). `page_search_widget.py` (735). `global_search_widget.py` (577): بحث/استبدال شامل. `llm_context_editor.py` (379). `image_edit.py` (316): StrokeImgItem (L98)/DrawingLayer (L246). `drawing_commands.py` (180): StrokeItemUndoCommand (L18)/InpaintUndoCommand (L43)/RunBlkTransCommand (L81). `keywordsubwidget.py` (112). `framelesswindow/` معدل من PyQt-Frameless-Window (MIT). `custom_widget/` (12). `_generated/module_param_dialog_i18n_catalog.py` (736).
- **text_engine/ (71 ملفاً — 46,583 سطراً)** — السلسلة (doc/ui/text_engine.md:8-16): `TextBlock+FontFormat → TextBlkItem+QTextDocument → SceneTextLayout → TextEffectRenderer → TextItemGeometryController → QGraphicsScene`:
  - `annotations.py` (3008): Ruby/Furigana (AnnotationProperty L79، محللات HTML L1135/L2071).
  - `vertical_layout.py` (2823): VerticalTextDocumentLayout (L332). `horizontal_layout.py` (1398). `layout.py` (565): SceneTextLayout (L220).
  - `item.py` (2329): TextBlkItem (L170). `geometry.py` (1499): TextItemGeometryController (L47). `shape_control.py` (983): TextBlkShapeControl (L307) بمقابض 8.
  - `transforms/` (13 ملفاً 6,524): controls (816), grid_control (758), mapping (721), grid (691), grid_numba, registry (642), projective_control (620), edit_session (608), bend (390), sine (201).
  - `rendering/` (12 ملفاً 4,923): glyph.py (1513), ruby.py (1014), glyph_slant (657), native_paint (448), emphasis (365), tate_chu_yoko (161).
  - `editing/` (6 ملفات 3,706): manager (1365), widgets (1156), commands (916), move_session (191).
  - `formatting/` (6 ملفات 3,282): panel (1627), advanced (597), presets (571), commands (234).
  - `effects/` (13 ملفاً 13,535 + filters ~2,290): **renderer.py (5022)**, cards.py (3281), edit_session (1161), gradient_editor (1007), panel (959), alpha_mask (614), shadow.py, paint_numba، وfilters: registry (549), ink_brush (292), glitch (169), bloom (94), noise/grain/gaussian.

## 4. utils/ (38 ملفاً — 17,225 سطراً)
- **`textblock.py` (1148)**: `TextBlock` (L109) + sort_regions (L754) + examine_textblk (L787) + merge_textlines (L886) + group_output (L931) + mit_merge (L1100).
- **`proj_imgtrans.py` (1342)**: ProjImgTrans — حفظ/تحميل JSON + docx (يستورد docx/docx2txt/piexif L4) + EXIF (L80).
- `config.py` (743): ProgramConfig (L400)/ModuleConfig (L87)/RunStatus bitmask (L29)/TranslateContext (L37)/LLMGlossaryMode (L61).
- `text_effects.py` (1501): SolidPaint (L69), LinearGradientPaint (L134), TexturePaint (L182), StrokeEffect (L258), ShadowEffect (L321), GlowEffect (L411), HollowEffect (L483), TextFillEffect (L508), ImageEffect (L598), FilterEffect (L675), SyntheticBoldEffect (L725), TextEffectStack (L816).
- `fontformat.py` (990): FontFormat (L702) + ProjectiveTextTransform (L90)/Bend (L123)/Sine (L135)/Grid (L225)/Stack (L299).
- `font_registry.py` (1303): FontFace (L95)/build_font_registry. `llm_profiles.py` (778). `secret_store.py` (139): keyring://BallonsTranslator/llm/ (L12). `textlines_merge.py` (571): BBox (L17)/Quadrilateral (L47) بnetworkx+shapely. `merger.py` (521): convex_hull (L17)/perform_merge (L259). `textblock_mask.py` (419): canny_flood/connected_canny_flood/existing_mask. `text_alpha_mask.py` (288). `imgproc_utils.py` (562): magic_wand (L473). `download_util.py` (534): py7zr + sha256. `network_mirrors.py` (388): مرايا HF. `text_layout.py` (476): layout_text (L367). `font_detect.py` (317): FontDetector (L127) — يخدمه data/font_demo_cache.bin. `io_utils.py` (300): JXL عبر pillow_jxl (L14) + natsort. `registry.py` (408): ModuleSpec (L17)/Registry (L81). `core_requirements.py` (260): CORE_IMPORT_PROBES (L15-28). `shared.py` (241): حالة عامة FONT_REGISTRY/args/callbacks. `updater.py` (491). `py_package_manager.py` (699). `torch_install_helper.py` (607).

## 5. data/ وdoc/ وtests/ وscripts/ وresources/
- **data/**: alphabet-all-v5.txt (76KB — لـmit48px_ctc عبر ocr_mit.py:57)، font_demo_cache.bin (568KB — font_detect.py:33)، pkusegscores.json (11KB — text_processing.py:25). ملاحظة: alphabet-all-v7.txt **غير مضمّن** (يُنزّل من HF).
- **doc/ (23)**: text_engine.md (معمارية النص المحورية)، أدوات draw_panel/font_refresh/localization + 8 ترجمات README + how_to_add_new_translator + 团子OCR说明.
- **tests/ (99 ملفاً — 59,451)**: codex (8)، ترجمة LLM (14)، مح��ك نص (16)، تأثيرات (12)، كانفس/رسم (10)، بنية تحتية (15+)، كشافات (2) + tests/ui (5).
- **scripts/**: install.sh/ps1/bat، build_win_minimal.ps1، run_module.py، svgscript.py، BTjson_to_LPtxt.pyw، merge_zh_translation.py، update_translation.py، **export to photoshop/BallonTranslator_PS_Bridge.jsx (53KB — ExtendScript)**.
- **resources/**: icons/ (123 SVG + 12 PNG مؤشرات دوارة)، translate/ (15 ملفاً لـ8 لغات zh_CN/zh_TW/ko_KR/ru_RU/fr_FR/hu_HU/pt_BR/en_US)، stylesheet.css بتوكنات @placeholders، themes.json (eva-light...)، font_registry_overrides.json. **لا ملفات ترخيص داخل resources/** (بحث شامل — النتائج فقط LICENSE الجذري + OFL).

## 6. تحليل requirements.txt (كل تبعية بدليل استخدام)
النواة: PyQt6/PyQt5 (عبر qtpy في 113 ملفاً — L4-7)، qtpy (L8)، packaging (L9)، numpy>=1.22 (L10 — 87 ملفاً)، numba (L11 — grid_numba/paint_numba)، einops (L12)، opencv-python (L13 — 51 ملفاً)، pillow-jxl-plugin (L14 — io_utils.py:14)، requests (L15 — 10 ملفات)، httpx[socks,brotli] (L16 — 6 ملفات)، websockets>=15 (L17)، keyring (L18 — codex.py:31)، cryptography (L19 — Fernet)، tqdm (L20)، py7zr (L21)، shapely (L22)، pyclipper (L23)، networkx (L24)، python-docx (L25)، docx2txt (L26)، piexif (L27)، natsort (L28)، ordered-set (L29)، opencc-python-reimplemented (L30)، **colorama (L31 — لا استيراد مباشر في الكود، غرضه غير مؤكد)**، spacy-pkuseg (L32)، pywin32 (win32 — L33)، brotlicffi (win32 — L34)، pyobjc-* (darwin — L35-38).
**تبعيات اختيارية عند الطلب** (package_import_names.py:2-23): torch, torchvision, transformers, diffusers, onnxruntime(-gpu), ctranslate2+sentencepiece, ultralytics, deepl, openai, betterproto, msl-loadlib, pyspellchecker, winsdk, pyobjc-framework-vision, hf-transfer.

## 7. ما لم يُتحقق منه
1. colorama: لا استيراد مباشر — الغرض الفعلي غير مؤكد.
2. pyobjc-framework-coreml: لا استيراد مباشر لـ CoreML — دليل غير مباشر فقط (CoreMLExecutionProvider في ocr_ppv6_onnx.py:340).
3. محتوى كامل لبعض ملفات text_engine الكبيرة (effects/renderer.py 5022، annotations.py 3008): جردت الكلاسات الرئيسية والغرض دون قراءة كل سطر.
4. doc/localization.md وdoc/modules/llm_translator.md: عناوين فقط.
5. ثيمات themes.json الأخرى غير eva-light لم تُقرأ بالكامل.
6. العلاقة ps_bridge_dialog.py ↔ PS_Bridge.jsx: مستنتجة قوياً (اسم + test_photoshop_bridge.py) دون تتبع سطر الاتصال.
