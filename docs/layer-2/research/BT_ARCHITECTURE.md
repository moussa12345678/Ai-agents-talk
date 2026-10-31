# PHASE 06 — إعادة بناء معمارية BallonsTranslator
**الوكيل**: Architecture Reconstruction Agent (subagent حقيقي — glm-5.3) | **الالتزام**: `7fe9979` | **المنهج**: تحليل ساكن مباشر بالكود (لم يُشغَّل التطبيق — سلوك الخيوط مستنتج من الكود). درجات: 🟢 قرأت السطر مباشرة | 🟡 استنتاج من مسارات متعددة.

## 1) نقاط الدخول وسلسلة الإقلاع (🟢)
ثلاثة مداخل: `python -m ballontranslator` (`__main__.py:1-5`)، console script (pyproject [project.scripts])، و`scripts/run_module.py` (أداة مساعدة).

سلسلة `launch.py` (بعضها عند استيراد الوحدة قبل main()):
```
(1) :110 disable_bundled_windows_user_site()   (2) :112 import utils.shared
(3) :115 NUMBA_CACHE_DIR                       (4) :120-149 argparse
(5) :256-259 BALLOONTRANS_DEBUG/QT_API/HF_TRANSFER
(6) :263 os.chdir(APP_DIR)                      (7) :269 HF_HOME=data/models
(8) :272 preload_msvc_runtime()  ← "must run before any qtpy/PyQt6 import" (:212)
(9) :274-278 logging+theme+mirrors             (10) :280-284 ensure_core_requirements
     → restart() (:155-167) عبر os.execv عند نقص تبعية
(11) :289-295 qtpy+shared+load_config           (12) :305-339 QApplication (offscreen عند headless:38-39)
(13) :350-355 QTranslator .qm                  (14) :362-402 QFontDatabase+FONT_REGISTRY+خطوط fonts/
(15) :404 font family aliases                  (16) :429 setup_locks (QMutex)
(17) :431-433 from ui.mainwindow import MainWindow ← يفعّل modules/__init__.py:22 init_module_registries()
(18-20) WA_DeleteOnClose + restart_signal + show() + app.exec() (:456)
```
**فرع Headless**: `mainwindow.py:186-187` `if shared.HEADLESS: self.run_batch(**exec_args)` → run_batch (:2497) → run_next_dir (:2509) → on_run_imgtrans (:2536) — **نفس MainWindow وImgtransThread** (تقدم عبر shared.pbar).

## 2) بنية التطبيق (🟢)
- `mainwindow.py:121`: `mainwindow_cls = Widget if shared.HEADLESS else FramelessWindow`؛ `:124 class MainWindow(mainwindow_cls)`؛ `:126 imgtrans_proj: ProjImgTrans = ProjImgTrans()` — **نموذج مرجع واحد مشترك** يُمرر للـ Canvas (:323) وModuleManager (:484) وكل الخيوط.
- تركيبة setupUi (:250-395): TitleBar/LeftBar(PageListView+GlobalSearch+LLMContextEditor)/centralStack(Canvas)/DrawingPanel/TextPanel+SceneTextManager/BottomBar(مفاتيح أوضاع + محددات الوحدات الأربع :420-424)/ConfigPanel/ModuleManager.
- **نمط الإشارات العالمية**: خيوط الخلفية تستدعي GUI عبر مؤشرات دوال عالمية في `shared` تُستبدل بـ Qt Signals (`mainwindow.py:149` — `shared.create_errdialog_in_mainthread = self.create_errdialog.emit`).

## 3) نظام الوحدات — Lazy بالكامل عبر AST (🟢 — أهم نقطة معمارية)
- `utils/registry.py:81` `Registry` (معدل من mmcv/registry.py:1)؛ `ModuleSpec` (:16-52: key/import_path/class_name/module_type/params/download_file_list/dependencies) — **ميتاداتا بلا استيراد كود**.
- 4 سجلات: `modules/__init__.py:14-19` MODULETYPE_TO_REGISTRIES {textdetector/ocr/inpainter/translator}.
- أنماط الاكتشاف: `modules/base.py:495-516` — trans_*.py / detector_*.py / inpaint_*.py / ocr_*.py + `CUSTOM_MODULE_ROOT = PROGRAM_PATH/custom_modules` (:494).
- **المسح**: `lazy_registry.py:711-831` `_scan_file()` — `ast.parse` (:754) للdecorators + **SafeEval** (:192-267) لقيم params ("Unknown or unsafe expressions return UNKNOWN so the lazy scanner can keep building specs without importing the module").
- **التحميل عند الاختيار**: `ModuleSpec.resolve()` (`registry.py:54-72`) — importlib + "Import the concrete module only after the user selects it."
- **مسار UI**: `module_manager.py:215-229 _prepare_module_class()` (get_spec → ensure_module_files → resolve) ثم `_set_module()` (:239-274): إنشاء instance بالبارامترات (:257-260) → `load_model()` (:266) → `old_module.unload_model(empty_cache=True)` (:270). أخطاء الحزم الناقصة → `_handle_missing_packages` (:1940).

## 4) نماذج البيانات (🟢 — مع تصحيح مهم)
> **غير موجودة في الكود**: Region/Bubble/RegionComposer/ProjImage/MangaIO (grep شامل = 0؛ الوحيد `class Page` protobuf خاص بـGoogle Lens في lens_betterproto.py:698).
- **`TextBlock`** (`utils/textblock.py:108` nested_dataclass): xyxy/lines/language/distance/angle/vec/norm/**text (قائمة!)**/translation/rich_text/_bounding_rect/src_is_vertical/_detected_font_size/det_model (:126)/region_mask/region_inpaint_dict/fontformat (:131)/text_alpha_mask/deprecated_attributes (:138). `to_dict()` = `vars(self)` (:555-559) — التسلسل يشمل كل الحقول. خصائص proxy (:141-281) تحيل الأسماء القديمة إلى FontFormat. دوال: get_transformed_region (:561)، sort_regions (:754)، try_merge_textline (:825)، merge_textlines (:886)، group_output (:931).
- **`FontFormat`** (`fontformat.py:702` Config): font_family/font_size/stroke_width/frgb/srgb/underline/italic/alignment/vertical/font_weight/line_spacing/letter_spacing/opacity/shadow_*/gradient_*/text_transform:TextTransformStack/text_effects:TextEffectStack + طبقة توافق `__getattribute__` (:745-791) للأسماء القديمة.
- **`ProjImgTrans`** (`proj_imgtrans.py:135`): directory/proj_path (:147-159)، `pages: Dict[str, List[TextBlock]]` (:149)، _image_info (finish_code/llm_visual_summary لكل صفحة :152)، _llm_compact_memory (:153)، current_img/img_array/mask_array/inpainted_array (:161-164) — **تحميل كسول لصفحة واحدة** (set_current_img :937-957).
- مساند: `Config`+nested_dataclass (structures.py:60/19 — يجمع الحقول المهجورة في deprecated_attributes)، ProgramConfig (config.py:399)، **RunStatus bitmask** (config.py:29-34: FIN_DET=1/FIN_OCR=2/FIN_INPAINT=4/FIN_TRANSLATE=8/FIN_ALL=15)، BBox/Quadrilateral (textlines_merge.py:17/47)، TextBlkItem (ui/text_engine/item.py:170) — **الغلاف الرسومي يحمل نفس كائن TextBlock بالمرجع**.

## 5) خط المعالجة الكامل (زر RUN) (🟢)
```
MainWindow.run_imgtrans (:2185) → RunPipelineDialog → on_run_imgtrans (:2219)
  → module_manager.runImgtransPipeline (:2074) → _prepare_modules_then (:1542)
  → _startImgtransPipeline (:2124) → imgtrans_thread.runImgtransPipeline(proj, pages) (:814)
  → job = _imgtrans_pipeline (:1106-1311):
     لكل imgname:
       (أ) img = proj.read_img (:1113)
       (ب) textdetector.detect → proj.pages[imgname] = blk_list (:1122-1139) + FIN_DET
       (ج) ocr.run_ocr (LLM OCR فقط: full_page=True :1157) → OCRBase.run_ocr (crop لكل blk + postprocess substitutions)
       (د) save_mask (:1229)
       (هـ) الترجمة: parallel_trans → TranslateThread بالتوازي (:1236) وإلا متسلسل (:1238)
            → translator.translate_textblk_lst (base.py:268-326) → blk.translation (:325-326)
       (و) inpainter.inpaint (:1260) → InpainterBase.inpaint (base.py:123-205):
            filter_mask_by_bboxes → check_need_inpaint (فقاعة لون مسطح → تعبئة بلا نموذج :143-159)
            وإلا memory_safe_inpaint (OOM→CPU تراجع تلقائي :86-121) + inpaint_by_block (enlarge 1.7 :166-205)
       (ز) FIN_INPAINT → page_trans_finished → on_pagtrans_finished (mainwindow.py:1954):
            postprocess_translations (غير CJK → vertical=False+توسيط :1947-1952)
            + let_* flags (:1963-2058) + auto_tate_chu_yoko (:2060) + auto_textlayout
            + proj.save() (:2092) + saveCurrentPage → رسم النتيجة (:2095)
```
**مسار التحرير اليدوي (كتل مختارة)**: canvas.run_blktrans Signal → on_run_blktrans (:2110) → translateBlkitemList (:1899 — blk.text من e_source.toPlainText) → runBlktransPipeline(blk_list, mode, blk_ids) → _blktrans_pipeline (:931-1053): mode 0=OCR، 1=+ترجمة، 2=+inpaint لكل كتلة (maskseg_method من funcmaps.py:11 → canny_flood/connected_canny_flood/existing_mask) → blk.region_inpaint_dict (:1046) → RunBlkTransCommand إلى text_undo_stack.

## 6) حفظ/تحميل المشروع (🟢)
- **الملف**: `<dir>/imgtrans_<basename>.json` (proj_name :186) — البنية (to_dict :1020-1033): {directory, pages:{file:[TextBlock...]}, current_img, image_info:{finish_code, translation_target, llm_visual_summary}, llm_compact_memory}.
- **التسلسل**: TextBlkEncoder(NumpyEncoder) (:124-132). **الحفظ ذري**: `.tmp` + `os.replace` (:1004-1018) + نسخة `.backup` اختيارية.
- **الملفات المصاحبة**: `mask/<page>.png` (save_mask :1044)، `inpainted/<page>.png` (:1047)، `result/<page>.png` (الناتج المنضد :1111)، `assets/` (:225)، `config/config.json` (config.py:648)، `config/textstyles/*.json` (:720).
- **التدفق**: manual_save (:1618) → saveCurrentPage (:1623-1709): updateTextBlkList (:1643) → proj.save() (:1663) → كتابة mask/inpainted **غير متزامنة** في ImgSaveThread (io_thread.py:38-77) → canvas.render_result_img() → result/ (:1685-1687). conditional_save (:950-977) عند تغيير الصفحة/الإغلاق.

## 7) Undo/Redo (🟢)
- **مكدسا QUndoStack داخل Canvas** (`canvas.py:317-318`): draw_undo_stack + text_undo_stack؛ التوجيه حسب الوضع في get_active_undostack (:1852-1857).
- أوامر النص: CreateItemCommand/DeleteBlkItemsCommand/PasteBlkItemsCommand/RearrangeBlksCommand (editing/manager.py:85-351) — **تعديلات النص تُدمج وتُفوَّض لآلية undo داخلية لـ QTextDocument** (item.py:437-449).
- أوامر الرسم: StrokeItemUndoCommand (QImage بمفتاح uuid)/InpaintUndoCommand (نسخ numpy img/mask قبل/بعد)/RunBlkTransCommand (drawing_commands.py:18-180).
- **حالة "غير محفوظ"**: `text_change_unsaved() = not stack.isClean()` (:1950) — clean يُضبط بعد الحفظ (:1944-1948). المكدسات تُمسح عند تغيير الصفحة (mainwindow.py:994) وعند فتح المشروع (:803) ومسح انتقائي في updateSceneTextitems (manager.py:524-536 — "Commands retain their original QGraphicsItems").
- **لا undoLimit مضبوط** (لم يوجد) — استهلاك ذاكرة الرسم يتناسب مع عدد الأوامر.

## 8) التصدير (🟢)
| الصيغة | التنفيذ |
|---|---|
| صور نتيجة png/jpg/webp/jxl | canvas.render_result_img() (canvas.py:577-669) → imwrite (io_utils.py:202 — jxl عبر pillow_jxl) |
| **DOCX** | dump_doc (proj_imgtrans.py:1166-1207): جدول/صفحة، قصاصات فقاعات gen_ballon_cuts (:1304) + **كامل بيانات TextBlock كـ JSON في ميتاداتا JPEG** write_jpg_metadata (:79,1194)؛ استيراد load_doc (:1230-1278) بdocx2txt + regex XML + merge_from_proj_dict |
| TXT/MD | dump_txt (:1213) مصدر/ترجمة؛ استيراد load_translation_from_txt (:873) |
| JSON | فتح/دمج مباشر (openJsonProj :841) |
| أنماط نص | save_text_styles/import/export (config.py:720 + mainwindow.py:2315) |
| جسر Photoshop | ps_bridge_dialog + JSX خارجي (mainwindow.py:1251) |
| تصدير تلقائي headless | --export-translation-txt/--export-source-txt (mainwindow.py:1935) |

## 9) مخطط الاعتماديات (من الاستيرادات الفعلية) (🟢)
```
launch.py ──→ ui.mainwindow ──→ utils.shared
utils (بلا اعتماد وقت تحميل على الحزم الأخرى) ← registry/config/structures...
modules (base + 4 سجلات) ── كلها تستورد utils فقط
ui ──→ modules (السجلات) + utils؛ mainwindow→canvas→text_engine/item؛ module_manager→modules.*
```
- **لا دورة استيراد حقيقية**: الاستيراد الوحيد utils→modules هو **داخل جسم دالة** (`text_processing.py:310` — `from ballontranslator.modules.prepare_local_files import prepare_pkuseg` داخل seg_ch_pkg()). ⚠️ إضافة استيراد module-level من utils إلى modules ستكسر الإقلاع.
- نقاط هشاشة معمارية موثقة: (1) `shared` = 20+ حقلاً عالمياً قابلاً للكتابة (shared.py:148-241)؛ (2) `pcfg` حالة شبه عالمية تقرأها modules وui معاً؛ (3) كتابة متزامنة على proj.pages من خيطين في parallel_trans — سلامتها اصطلاحية ("publish complete membership at once" :1128-1131, manager.py:1329-1330) 🟡 غير مختبرة بظروف سباق؛ (4) تداخل مرجعي Model/View مباشر (TextBlkItem يحمل blk بالمرجع) — لهذا resolve_text_transform_edits_for_save قبل القراءة (mainwindow.py:1629).

## 10) ما لم يُتحقق
سلوك وقت التشغيل الفعلي (لم يُشغَّل)، اكتمال كل مترجم/OCR فردي (فُحصت القواعد فقط)، محتوى ps_bridge_dialog وcodex* التفصيلي (خارج نطاق المرحلة).
