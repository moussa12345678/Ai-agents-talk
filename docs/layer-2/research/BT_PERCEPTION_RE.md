# PHASES 09+10 — الكشف/OCR والتلبيس/Inpainting في BallonsTranslator
**الوكيل**: Perception & Inpainting RE Agent (subagent حقيقي — glm-5.3) | **الالتزام**: `7fe9979` | **ملاحظة عامة**: كل الوحدات تُسجَّل عبر Registry وترث BaseModule بـdownload_file_list (base.py:208) — التنزيل وقت التشغيل عبر ensure_module_files() بتحقق sha256 ومرايا HF (prepare_local_files.py:77-108). **لا يوجد أي subprocess لاستدلال AI** (فحص شامل: استخدامات فقط لفتح Explorer/Photoshop/pip/updater).

## الجدول 1 — الكشف والـOCR (PHASE 09)

| # | الوظيفة | الآلية | التصنيف | الملف:السطر | نقل سحابي؟ |
|---|---|---|---|---|---|
| 1a | Text Detection (ctd) | ComicTextDetector: yolov5 + UnetHead + DBHead — torch أو ONNX عبر cv2.dnn | **نموذج محلي** | detector_ctd.py:42-53 + ctd/basemodel.py:155-249 (ONNX:239) | ❌ النموذج؛ ✅ ما بعد المعالجة |
| 1b | Detection (ysg) | YOLO/OBB عبر ultralytics | **نموذج محلي** | detector_ysg.py:115-163 (ckpt من HF dreMaz/mit_models:117,122) | ❌ |
| 1c | Detection (ctbd) | RT-DETR-V2 **ONNX عبر onnxruntime** 640×640 | **نموذج محلي onnx** | detector_ctbd.py:526-532,743-746 (HF ogkalu:528) | ❌ |
| 1d | Detection (stariver) | POST base64 لسحابة 星河云 | **API سحابي** | detector_stariver.py:140,149,223 | ✅ نمط |
| 2 | Segmentation | قناع Unet + خريطة DB → صناديق SegDetectorRepresenter (unclip pyclipper) | نموذج + **CV تقليدي** | ctd/inference.py:337-340 + db_utils.py:32-76 | جزئياً |
| 3a | Bubble Detection (نموذج) | كلاس 0 فقاعة في RT-DETR (ctbd:781-784)، كلاسات balloon/qipao في ysg (ysg:92-103) | **نموذج محلي** | كما أعلاه | ❌ |
| 3b | Bubble Detection (تقليدي) | `extract_ballon_mask`: Canny + findContours — "smallest contour covering all text mask must be the ballon" | **CV تقليدي** | textblock_mask.py:371-420 | ✅ |
| 4 | OCR — **15 محركاً** (الجدول أدناه) | متنوعة | متنوعة | modules/ocr/* | حسب المحرك |
| 5 | Orientation | هندسة متجهات + atan2 — **زاوية دوران حرة وليست تصنيف 90/180/270** + warpPerspective لكل سطر | **هندسي** | textblock.py:787-823 + 607-619 | ✅ |
| 6 | Language Detection | من كلاس نموذج CTD فقط LANG_LIST=['eng','ja','unknown'] (textblock.py:33) — لا langdetect | نموذج + إعداد | textblock.py:936 + detector_stariver.py:273 | يُستبدل بسحابي |
| 7 | Confidence | عتبات فلترة فقط: yolo conf=0.4/box_thresh=0.6 (inference.py:257,338)، ctbd/ysg 0.3، ppv6 drop_score=0.5 — **لا تُخزن في TextBlock** | عتبات | ctd/inference.py | ✅ كنمط |
| 8 | Region Association | group_output: إسناد أسطر لبلوكات بنسبة union_area>0.4 + mask_score>0.1 + merge_textlines (شروط حجم/مسافة/زاوية cos30) + sort_regions (رأسي→يمين-لليسار) + ctbd: does_rectangle_fit → bubble_xyxy | **هندسي** | textblock.py:931-1051,825-899,754-784 + detector_ctbd.py:805-847 | ✅ |
| 9 | Detection Correction | 3 مستويات: تحرير Canvas (إنشاء بالسحب canvas.py:974-1007) + إعادة جزئية runBlktransPipeline(mode, blk_ids) (module_manager.py:931-1051) + إعادة كاملة بنطاق صفحات | **كود تطبيق** | كما أعلاه | ✅ |
| 10 | TextRegion model | nested_dataclass TextBlock (كل الحقول) — يُسلسل JSON | **dataclass** | textblock.py:108-159 + proj_imgtrans.py:124 | ✅ مرجعي |

### جدول OCR التفصيلي (الدليل القاطع لكل محرك)
| المحرك | الدليل | التصنيف | نقل؟ |
|---|---|---|---|
| manga_ocr | transformers من HF kha-white/manga-ocr-base (ocr_manga.py:49-55) | torch محلي | ❌ |
| mit48px | ckpt ocr_ar_48px من HF dreMaz/mit_models/ocr48px.zip (ocr_mit.py:76-83, mit48px.py:110-133) | torch محلي | ❌ |
| mit48px_ctc | ckpt ocr-ctc.zip (ocr_mit.py:55-62) | torch محلي | ❌ |
| ppv6_onnx | inference.onnx من HF PaddlePaddle/PP-OCRv6 + onnxruntime (ocr_ppv6_onnx.py:268-376) | onnx محلي | ❌ |
| PaddleOCRVLManga | transformers من HF jzhang533 (ocr_paddleVL_manga.py:27-67) | torch محلي | ❌ |
| hayai_ocr_v2 | safetensors من HF JustANormalTinkerer + SigLIP2 (ocr_hayai.py:42-66) | torch محلي | ❌ |
| **google_vision** | `vision.googleapis.com/v1/images:annotate?key=` (ocr_google_vision.py:94) | **سحابي** | ✅ |
| google_lens_exp | protobuf إلى lensfrontend-pa.googleapis.com بمفتاح مضمّن (ocr_lens_proto.py:253-259) | سحابي (غير رسمي) | ✅ نمط |
| **stariver_ocr** (团子) | dl.ap-qz.starivercs.cn + Login capiv1 (ocr_stariver.py:98,108) | **سحابي** | ✅ نمط |
| **paddle_vl** | POST لخادم HTTP (افتراضي 127.0.0.1:8080/layout-parsing — يخدم PaddleOCR-VL) (ocr_paddle_VL.py:13-29) | API (استضافة ذاتية) | ✅ نمط |
| **LLMOCR** | بروفايلات LLM vision متوافقة (openai>=2.8.1 + encode_chat_image) (ocr_llm.py:82-91,150-155) | **سحابي** | ✅ **الأنسب لسياسة Zenith** |
| windows_ocr | winsdk Windows.Media.Ocr (ocr_windows.py:4-44) | OS API | ❌ |
| macos_ocr | Apple Vision framework (ocr_macos.py:96-97) | OS API | ❌ |
| google_screen_ai_ocr | DLL chrome_screen_ai عبر ctypes + protobuf (ocr_screen_ai.py:149-183,345-375) | native binary | ❌ |

## الجدول 2 — الإزالة والتلبيس (PHASE 10)

| # | الوظيفة | الآلية | التصنيف | الملف:السطر | نقل؟ |
|---|---|---|---|---|---|
| 11 | Text Removal | مساران: (أ) **تعبئة لونية تقليدية** إن كان جوف الفقاعة موحداً (median bg + std<7/10 → تعبئة بلا نموذج) (ب) inpaint لكل بلوك بنافذرة موسعة enlarge(ratio=1.7) | (1)+(2) | inpaint/base.py:140-205 (check_need_inpaint:143-159) + inpaint_by_block:166-205 | ✅ منطق check_need_inpaint |
| 12 | Mask Creation | 5 عائلات: من النموذج+تنقية Otsu/topk+XOR (textmask.py:158-169) + dilate 5×5؛ من bbox: cv2.rectangle+dilate+create_unified_mask (hull/rect) (ctbd:822-838,168-188)؛ من الفرشاة: alpha→ثنائي (image_edit.py:143-152)؛ من أداة المستطيل: canny_flood/connected_canny_flood/existing_mask (funcmaps.py:11 + textblock_mask.py:101,220,360)؛ Magic Wand: cv2.floodFill(FLOODFILL_MASK_ONLY|FIXED_RANGE) (imgproc_utils.py:473-538)؛ filter_mask_by_bboxes (inpaint/base.py:19-47 — مستطيل مدوّر حسب angle) | (2) أساس + **(1) توليد الأقنعة** | كما أعلاه | ✅ **كل توليد الأقنعة CV قابل للنقل** |
| 13 | Mask Editing | فرشاة (دائرة/مستطيل scalePen)، مسح عكسي بزر يمين، Rect بمعاينة قناع شفافة + تحكم dilate، Magic Wand بمعاينة hover غير متزامنة (ThreadPoolExecutor) | **(1) Qt+CV** | drawingpanel.py:37,873-950 + imgproc_utils.py:473-538 | ✅ |
| 14 | Repair Brush | إفلات→clip(mask_only)→enlarge_window(2.5, np.roots)→copyMakeBorder→استدلال في Thread→دمج داخل القناع فقط؛ **المسح العكسي يستعيد الأصل بلا استدلال إطلاقاً** (erased = inpaint_mask*inpainted + (1-m)*origin) | (1) (الاستدلال حسب المُلبِّس) | drawingpanel.py:1269-1362 + image_edit.py:143-152 + imgproc_utils.py:176-195 | ✅ كنمط |
| 15 | Inpainters (7) | **opencv-tela** cv2.INPAINT_NS (inpaint_default.py:28-37) ✅ تقليدي | **patchmatch** ctypes DLL من PyPatchMatchInpaint (:46-67) native | **aot** ckpt HF (:83-122) ❌ | **lama_mpe** ckpt HF dreMaz/mit_models (:190-224) ❌ | **lama_large_512px** ckpt HF dreMaz/AnimeMangaInpainting bf16 (:326-371) ❌ | **flux2-klein** diffusers GGUF Q4 من HF unsloth (:374-483) ❌ | **LLMInpaint** صور عبر بروفايلات LLM بحدود RPS/retry/تقليل دقة (inpaint_llm.py:65-140) | **سحابي ✅** |
| 16 | Region merging | merge_duplicate_boxes (BFS على IoU)، remove_contained_boxes، convex_hull/MABR (merger.py:13-259)، split_textblk/split_text_region (canny flood لتقسيم أسطر) | **(1) هندسي** | detector_ctbd.py:168-234 + merger.py + split_text_region.py:216+ | ✅ |
| 17 | Compositing | طبقات QGraphicsScene + render_result_img (إخفاء عناصر التحكم + مقياس 1.0) + دمج drawingLayer عند الحفظ (mainwindow.py:1671-1687) | **(1) تركيب** | canvas.py:577-603 + image_edit.py:246-316 | ✅ |
| 18 | Restoration History | على القرص: mask/ + inpainted/ + result/ (save_mask/save_inpainted بامتداد png/jxl) + JSON بكل الكتل؛ في الجلسة: InpaintUndoCommand (لقطة مصغرة+قناع) + StrokeItemUndoCommand + update_saved_undostep | **(1) حفظ** | proj_imgtrans.py:216-219,1044-1099 + canvas.py:1852-1944 | ✅ نموذج مشروع ممتاز للتقليد |

## خلاصة سياسة Cloud-Only لـ Zenith
1. **قابل للنقل مباشرة (أنماط سحابية موجودة أصلاً)**: LLMOCR + LLMInpaint (بروفايلات + RPS/retry/تقليل دقة) — **الأنقى لسياسة Zenith**؛ stariver (نمط REST base64/JSON)؛ google_vision؛ paddle_vl (نمط خادم perception).
2. **قابل للنقل ككود غير-AI (مسموح)**: كل ما بعد الكشف — تنقية الأقنعة (Otsu/topk/XOR)، DB unclip، التجميع/الدمج/الترتيب/الاتجاه الهندسي (warpPerspective/atan2)، group_output، extract_ballon_mask، magic wand، canny_flood، **check_need_inpaint** (تعبئة الفقاعات الموحدة بلا أي AI)، compositing، نموذج mask/inpainted/result + JSON TextBlock، أوامر undo البكسلية.
3. **غير قابل للنقل (نماذج/ثنائيات محلية — تُستبدل سحابياً)**: CTD (.pt/.onnx)، YSG YOLO، CTBD (detector.onnx)، mit48px×2، manga-ocr، PP-OCRv6، PaddleOCR-VL، hayai-v2، LaMa×2، AOT، **FLUX.2-klein**، ScreenAI DLL، PatchMatch DLLs، Windows/macOS OCR.
4. ملاحظات دقيقة: زوايا النص هندسية حرة وليست تصنيف 90/180/270؛ لا iopaint ولا SD-classic — diffusion الوحيد FLUX.2؛ لا subprocess لأي استدلال (ctypes فقط).
5. **ما لم يُتحقق**: أحجام النماذج بالبايت (sha256 فقط في الكود)؛ نهاية ocr_hayai.py الكاملة (الميكانيزم مؤكد حتى :120)؛ سلوك servers إنتاج Codex.
