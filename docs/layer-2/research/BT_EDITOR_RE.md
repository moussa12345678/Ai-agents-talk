# PHASE 07 — الهندسة العكسية العميقة لمحرر BallonsTranslator
**الوكيل**: Editor Reverse Engineering Agent (subagent حقيقي — glm-5.3) | **الالتزام**: `7fe9979` | **المنهج**: قراءة كود مباشرة (لا README). الغرض: نقل الوظائف التحريرية إلى محرر Zenith الحالي (Electron/TS) — **لا PyQt ثانية**.

## الجدول الرئيسي

| # | الوظيفة | الملف:السطر | الكلاس/الدالة | تدفق البيانات | الحفظ | الثقة |
|---|---|---|---|---|---|---|
| 1 | Canvas | canvas.py:205,79 + image_edit.py:246 | Canvas(QGraphicsScene)/CustomGV/DrawingLayer | ماوس→Scene→QGraphicsItems→QPainter | updateLayers(:671) تركيب QPixmap؛ render_result_img للتصدير | عالية |
| 2 | تنقل الصفحات | mainwindow.py:92,279,979 + proj_imgtrans.py:937 | PageListView/pageListCurrentItemChanged | تغيير→حفظ القديمة→تفريغ/بناء المشهد→تحميل | conditional_save + proj.save + mask/inpainted | عالية |
| 3 | التحديد | canvas.py:1425,1541,1588 | _begin_rubber_band/_select_scene_items_in_rect | سحب يمين→QRubberBand→setSelectionArea→selected_text_items(:1278) | — | عالية |
| 4 | Text Blocks | item.py:170 + textblock.py:109 + manager.py:1081,538,1312 | TextBlkItem/TextBlock/SceneTextManager | إنشاء W+سحب→TextBlock→TextBlkItem→CreateItemCommand | updateTextBlkList يكتب html/translation/rect في blk→JSON | عالية |
| 5 | Rich Text | formatting/panel.py:863 + annotations.py:854,2288 + fontformat.py:702 | FontFormatPanel/FontFormat/apply_line_spacing/apply_letter_spacing | Panel→set_fontformat→QTextDocument formats | HTML في blk.rich_text (toHtml item.py:1483) | عالية |
| 6 | Text Effects | text_effects.py:257-815 + effects/renderer.py:157,1547,1981 + rendering/glyph.py:544,948 | TextEffectStack/TextEffectRenderer | Panel→set_text_effects→أسطح raster حول رسم Qt | fontformat.text_effects في JSON + SetTextEffectStackCommand | عالية |
| 7 | Font Controls | font_registry.py:240,393,1006 + panel.py:674 + launch.py:368 | FontRegistry/FontFamilyComboBox/collect_custom_faces | fonts/+النظام→addApplicationFont→فهرس→combobox | أسماء canonical في font_family | عالية |
| 8 | Bubble Editing | **غير موجودة ككائنات** — الأقرب: image_edit.py:22,38 + drawingpanel.py:1515 + textblock.py:128 | shape_fill_path/fill_shape/region_mask | أداة Shape Fill raster فقط | StrokeItemUndoCommand؛ الماسك في JSON | عالية (بالنفي) |
| 9 | Mask/Repair Brush | drawingpanel.py:1324,885,1486 + drawing_commands.py:43 | runInpaint/on_magic_wand_clicked/InpaintUndoCommand | فرشاة→QImage→numpy mask→وحدة inpaint→inpainted+mask_array | نسخ numpy قبل/بعد للمستطيل | عالية |
| 10 | Layers | canvas.py:329-356,708 | baseLayer/inpaintLayer/drawingLayer/textLayer/orderBadgeLayer | Z ثابت: أصل←رسم←نص←شارات | **لا طبقات حرة** — drawingLayer يُدمج في inpainted عند الحفظ (mainwindow.py:1671-1679) | عالية |
| 11 | History/Undo | canvas.py:317-318,1852-1954 + commands.py + drawing_commands.py | draw/text_undo_stack (~22 أمراً) | عمليات تفاضلية (نصوص تفوَّض لـ QTextDocument) | setClean عند الحفظ؛ isClean=غير محفوظ | عالية |
| 12 | Find/Replace | page_search_widget.py:184 + global_search_widget.py:294,177,491 + commands.py:630-810 | PageSearchWidget/GlobalSearchWidget/GlobalReplaceThead | regex/case/word→محررات الصفحة أو JSON كله | صفحة: Undo؛ مشروع: نموذج+إعادة رسم (بلا تراجع — "It can't be undone" :499) | عالية |
| 13 | Word Import/Export | proj_imgtrans.py:1166,1230,1304 + io_thread.py:108,144 | dump_doc/load_doc/gen_ballon_cuts | TextBlock→JPEG metadata+جدول docx | docx بالجذر؛ استيراد merge_from_proj_dict | عالية |
| 14 | Batch Editing | manager.py:1219,820,1114 + commands.py:365,738 + run_pipeline_dialog.py:714 + merge_dialog.py:5 | apply_fontformat/AutoLayoutCommand/MultiPasteCommand | تحديد متعدد→**أمر واحد** لـN كتل | دفعة=QUndoCommand واحد | عالية |
| 15 | اختصارات/قوائم | mainwindowbars.py:287-502,90 + mainwindow.py:1003-1078 | TitleBar/LeftBar/setupShortcuts | QShortcut→slots | — | عالية |

## تفاصيل حاسمة للنقل إلى Zenith

1. **Canvas**: ليست QPixmap معاد رسمه يدوياً — بل QGraphicsScene بطبقات: baseLayer(QGraphicsRectItem :329) → inpaintLayer(QGraphicsPixmapItem :334) → drawingLayer(DrawingLayer :246) → textLayer + orderBadgeLayer. updateLayers يرسم فوق قاعدة بمزج شفافيات pcfg (mask_transparency :692). Zoom: CANVAS_SCALE_MAX=10/MIN=0.01 (:36-38)، Ctrl+عجلة (:121-130)، pinch (:190-196). تصدير: render_result_img يعيد scale=1.0 + يخفي عناصر التحكم + self.render (:641).
2. **Text Effects على glyphs مُشكَّلة فعلياً** (أهم درس لـ Zenith): `TextEffectRenderer.paint_item` (renderer.py:1547) يحيط تمريرة Qt الأصلية بطبقات raster. Stroke بمسارين: QTextCharFormat.setTextOutline(QPen) للحدود الرقيقة (:1965-2013) + مسار raster بديل عبر **QRawFont.pathForGlyph** + dilate_alpha_disc للسماكات الكبيرة (glyph.py:544-948). Shadow/Glow عبر cv2.GaussianBlur/warpAffine على قناة ألفا (shadow.py:78-143). فلاتر سجل (filters/registry.py:338): bloom/glitch/grain/noise/gaussian/ink_brush. تحويلات كتلة: Projective/Bend/Sine/Grid + glyph_slant (geometry.py:47 surface warp + مسرّعات numba). Ruby/Furigana كخصائص على QTextCharFormat (annotations.py:2674). قناع ألفا نص قابل للتحرير بفرشاة (TextAlphaMask).
3. **لا فقاعات ككائنات** (دليل بالنفي: بحث class Bubble/bubble_tail = 0) — الفقاعة = region_mask في TextBlock تستخدم للـ inpaint فقط + أداة Shape Fill raster (مستطيل/قطع ناقص: image_edit.py:22-35). **لا ذيل فقاعة، لا لون فقاعة ككائن.**
4. **Undo مزدوج المكدسات**: نص (تفويض لآلية QTextDocument — item.py:437-449 undo_steps counting) + رسم (InpaintUndoCommand بنسخ numpy مستطيلة :43-78). ReshapeItemCommand/RotateItemCommand (commands.py:423-448). MoveByKeyCommand مع mergeTo (:352-362).
5. **Word round-trip ذكي**: كل قصاصة فقاعة تحمل كامل TextBlock JSON في ميتاداتا JPEG → الاستيراد lossless (proj_imgtrans.py:1194, 1230-1278).
6. **اختصارات**: W كتل، J فرشاة inpaint، B قلم، R مستطيل، H يد، A/D صفحات، Ctrl+D حذف، Delete حذف+استرجاع بكسلات (shortcutDelete :1156)، Ctrl+Q capitalize، G تحويل شبكي، 1-9 شفافية، Ctrl+عجلة zoom، Alt+سحب حجم فرشاة، Ctrl أثناء inpaint = تراكم ضربات (drawingpanel.py:1281-1284).
7. **البحث**: صفحة Ctrl+F (regex/case/word + نطاق مصدر/ترجمة) قابل للتراجع؛ مشروع Ctrl+G بنمطين: تعديل نموذج فقط أو استبدال+إعادة رسم كل الصفحات (غير قابل للتراجع)؛ ثلاث نوافذ استبدال كلمات مفتاحية قبل/بعد الترجمة/لـOCR (keywordsubwidget.py).
8. **ما لم يُتحقق**: لا GPU/rasterizer مخصص — كل الاعتماد على Qt Graphics View؛ سلوك PS Bridge التفصيلي.
9. **فجوات مؤكدة في BallonsTranslator نفسه** (فرص لـ Zenith): لا طبقات حرة، لا فقاعات ككائنات، لا lasso/تحديد مضلع، لا إعادة ترتيب صفحات بالسحب.
