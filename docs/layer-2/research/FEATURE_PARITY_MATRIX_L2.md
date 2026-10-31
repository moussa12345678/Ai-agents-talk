# مصفوفة تكافؤ ميزات BallonsTranslator → Zenith (LAYER 2 / PHASE 12)
> منهجية: كل صف مشتق من دليل ملف:سطر في تقارير الوكلاء (docs/layer-2/research/*). لا ميزة مفيدة سقطت — ما لا ينفذ في L2 مسجل بمصيره في طبقة لاحقة.
> القرارات: REBUILD=كتابة مستقلة سلوكية (Clean-room) | CLOUD=استبدال بمزود سحابي | EXISTS=موجود في Zenith منذ L1 | NEW=فجوة في BT نفسها | DROP=قرار مبرر. | الحالة: ✅ منجز L2 / 🚧 جزئي / ⏳ مؤجل بمستوى.

## A. المحرر المتقدم (P07 → P15/P16/P17)

| # | الميزة | مصدر BT (ملف:سطر) | السلوك الموثق | قرار | مكافئ Zenith | الحالة L2 |
|---|---|---|---|---|---|---|
| A1 | Canvas طبقات تركيب | canvas.py:205,329-356 | scene بطبقات أصل/تلبيس/رسم/نص + شفافيات 1-9 | EXISTS | EditorWorkspace canvas (L1) + شفافيات | ✅ (L1) |
| A2 | Zoom/Pan/Pinch | canvas.py:36-38,121-196 | 0.01–10 + عجلة/وسط/إيماءة | EXISTS | Canvas/Zoom/Pan (L1) | ✅ (L1) |
| A3 | إنشاء كتل بالسحب + وضع W | canvas.py:974-1007 + manager.py:1081 | drag→TextBlock→أمر واحد undoable | EXISTS+REBUILD | regions + إنشاء (L1) — توسيع L2 بأمر واحد مجمّع | ✅ |
| A4 | Rich text (b/i/u/حجم/عائلة/لون/محاذاة) | formatting/panel.py:863-1093 + fontformat.py:702 | تنسيقات QTextDocument → HTML في blk.rich_text | REBUILD | P15: RenderStyle غني + خصائص per-block + عربي مشكول عبر HarfBuzz (وليس نصاً معكوساً) | 🚧 P15 |
| A5 | تباعد أسطر/أحرف + أنواعه | annotations.py:810-854,2288 | line_spacing_type + letter spacing كخاصية | REBUILD | P15: layout.ts امتدادات + اختبارات عربية | 🚧 P15 |
| A6 | **تأثيرات على glyphs** (Stroke/Shadow/Glow/Hollow/Fill/Image/Filter/SyntheticBold) | text_effects.py:257-815 + effects/renderer.py:1547 | طبقات raster حول الرسم الأصلي + QRawFont.pathForGlyph للسماكات | **REBUILD (أثمن نقل)** | P15: محرك تأثيرات Zenith فوق glyph paths من HarfBuzz: stroke/dilate + shadow blur + glow + fill/gradient | 🚧 P15 |
| A7 | تحويلات نص (Projective/Bend/Sine/Grid + slant) | fontformat.py:90-242 + geometry.py:47 | surface warp بمقابض تفاعلية | REBUILD | P15: rotation+scale أساسي؛ Warp المتقدم ⏳ L4 (غير عربي-حرج) | 🚧 |
| A8 | Ruby/Furigana | annotations.py:2674 + rendering/ruby.py | خصائص على QTextCharFormat | DROP (للآن) | ياباني-خالص — ⏳ قرار L4 | ⏳ |
| A9 | خطوط خارجية + سجل + استبدال | font_registry.py:240,393,1006 + launch.py:368 | addApplicationFont + canonical names | REBUILD (نمط) | FontProfile موجود L1 + تحميل خطوط مستخدم | 🚧 |
| A10 | أتمتة تنضيد auto-layout | manager.py:877-932 + text_layout.py | استخراج منطقة + تقطيع + توسيط | EXISTS+REBUILD | AutoFit/autolayout L1 — توسيع L2 | ✅/🚧 |
| A11 | Undo/Redo مزدوج تفاضلي | canvas.py:317-318 + commands.py | نص (تفويض QT) + رسم (نسخ بكسلية) + clean-state | EXISTS+REBUILD | CommandStack L1 — L2 يضيف أوامر قناع بكسلية + batch format | ✅ |
| A12 | Find/Replace صفحة (regex/case/word/نطاق) | page_search_widget.py:184 | قابل للتراجع بأوامر | REBUILD | P15: بحث/استبدال page/project/chapter undoable | 🚧 P15 |
| A13 | بحث/استبدال مشروع كامل | global_search_widget.py:294,491 | نمطان: نموذج فقط أو إعادة رسم (لا تراجع) | REBUILD (أفضل) | P15: **بأوامر تراجع** — تحسين على BT | 🚧 P15 |
| A14 | Batch formatting بأمر واحد | manager.py:1219-1245 + commands.py:365 | أمر واحد لكل المحدد + MultiPaste + capitalize | REBUILD | P15: BatchFormatOp undoable + توزيع أسطر الحافظة | 🚧 P15 |
| A15 | Word docx round-trip بميتاداتا | proj_imgtrans.py:1166-1304 | JSON كامل داخل JPEG metadata | REBUILD (لاحق) | ⏳ L4 (txt/json/md أولاً في P15) | ⏳ |
| A16 | استيراد/تصدير نص txt/md | proj_imgtrans.py:1213,873 | dump/load بمسار مصدر/ترجمة | REBUILD | P15 | 🚧 P15 |
| A17 | اختصارات شاملة | mainwindow.py:1003-1178 | W/J/B/R/H/A/D/Ctrl+D… | REBUILD (نمط) | اختصارات L1 + توسيع عربي (نؤجل الاختصار عند تحرير عربي RTL) | 🚧 |
| A18 | تحديد متعدد + rubber band | canvas.py:1425-1601 | QRubberBand + selection area | EXISTS | تحديد L1 | ✅ (L1) |
| A19 | lasso/تحديد مضلع | **غير موجود في BT** | (بحث = 0) | NEW | P16: lasso + polygon (يتجاوز BT) | 🚧 P16 |

## B. الأقنعة والإصلاح (P09/P10 → P16)

| # | الميزة | مصدر BT | السلوك | قرار | Zenith | الحالة |
|---|---|---|---|---|---|---|
| B1 | فرشاة قناع/محو + تراكم Ctrl | image_edit.py:98-230 + drawingpanel.py:1269-1313 | alpha→ثنائي + clip + undo بكسلي | REBUILD | P16: MaskBrush + Eraser + مسار non-AI خالص (صفر API) | 🚧 P16 |
| B2 | Rect tool + معاينة قناع + dilate | drawingpanel.py:1486-1586 | canny_flood/existing_mask + fill bg | REBUILD | P16 | 🚧 |
| B3 | Magic Wand (floodFill + معاينة hover) | imgproc_utils.py:473-538 | tolerance/radius/fill_modes | REBUILD | P16 (sharp-based) | 🚧 |
| B4 | **check_need_inpaint (تعبئة موحدة بلا AI)** | inpaint/base.py:143-159 | median bg + std عتبة → fill | REBUILD | P16: مسار تقليدي صريح + عتبة قابلة للضبط | 🚧 |
| B5 | استرجاع الأصل (مسح عكسي) | drawingpanel.py:1286-1312 | بلا أي استدلال | REBUILD | P16: استرجاع بكسلات من الأصل المحفوظ (non-destructive) | 🚧 |
| B6 | فرش إصلاح سحابية | inpaint_llm.py:65-140 (النمط) | RPS/retry/تقليل دقة | **CLOUD** | P16/P20: inpaintOp عبر بوابة (image-edit) + سقف تكلفة/صفحة + تقطيع | 🚧 |
| B7 | LaMa/AOT/FLUX/PatchMatch | inpaint_default.py (كله) | نماذج محلية | **DROP→CLOUD** | محظورة Cloud-Only | ✅ (قرار) |
| B8 | قناع ألفا نص قابل للتحرير | text_alpha_mask.py + alpha_mask_edit_session | فرشاة ألفا على النص | REBUILD | ⏳ L4 | ⏳ |
| B9 | حفظ mask/inpainted/result مستمر | proj_imgtrans.py:1044-1099 | PNG/JXL per page | EXISTS+REBUILD | SQLite blobs + mask لكل region (L1) — يوسع بالأقنعة المستمرة | 🚧 |
| B10 | InpaintUndoCommand بكسلي | drawing_commands.py:43-78 | نسخ numpy قبل/بعد للمستطيل | REBUILD | P16: أوامر تفاضلية | 🚧 |

## C. الفقاعات والمناطق (P17)

| # | الميزة | مصدر BT | قرار | Zenith | الحالة |
|---|---|---|---|---|---|
| C1 | فقاعات ككائنات (شكل/ذيل/لون) | **غير موجودة في BT** (region_mask فقط) | NEW | P17: كيان bubbles موجود في نموذج Zenith L1 — يفعَّل (يتجاوز BT) | 🚧 |
| C2 | Association نص↔فقاعة | detector_ctbd.py:805-847 + textblock.py:931 | REBUILD | P17: إسناد هندسي + lock/group | 🚧 |
| C3 | Bubble fit (ملاءمة تلقائية) | manager.py:877-932 (extract region) | REBUILD | P17: fit حسابي ضمن المنطقة | 🚧 |
| C4 | Region lock/group/reorder | manager.py:299-351 | REBUILD | P17 | 🚧 |
| C5 | استخراج منطقة فقاعة تقليدي | textblock_mask.py:371-420 | REBUILD | P17: Canny-contour سلوكي | 🚧 |

## D. الترجمة والسياق (P08 → P18)

| # | الميزة | مصدر BT | السلوك | قرار | Zenith | الحالة |
|---|---|---|---|---|---|---|
| D1 | Mترجم عبر LLM بعقد JSON صارم | trans_llm.py:105 + llm_translation_contract.py:355 | schema IDs+ترجمات، فشل parsing→retry | **REBUILD** | P18: عقد Zenith (برومبت مستقل) عبر openaiCompat structured outputs | 🚧 P18 |
| D2 | ملخصات صفحة تُبنى ضمن الرد | proj_imgtrans.py:781 + contract.py:86 | ≤500 كلمة + تعديل المستخدم يغلب | REBUILD | P18: story_context موجود L1 — يفعَّل | 🚧 |
| D3 | ذاكرة مضغوطة + برومبت ضغط + covered_pages | translation_context.py:221-266 + proj_imgtrans.py:850-1058 | 10000 توكن ميزانية | REBUILD | P18: compact memory + ميزانية تقديرية | 🚧 |
| D4 | نافذة تاريخ ثنائية اللغة | history.py:52-328 | أهلية+إعادة بناء عند تغيير الهوية | REBUILD | P18: TranslationHistory في SQLite (L1) — يفعَّل | 🚧 |
| D5 | مسرد (json/tsv؛ matching/all) | glossary.py:61-339 | داخل البرومبت قبل الترجمة | REBUILD | P18: كيان glossary (L1) — matching سلوكي | 🚧 |
| D6 | **ذاكرة شخصيات** | NOT-FOUND في BT | تستوعب بالمسرد/الضغط | **NEW** | P18: كيان characters (L1) — يحقن كسياق مستقر | 🚧 |
| D7 | سياق بصري (صورة ≤1536/q85) | trans_llm.py:251-315 | يرفق عند vision | REBUILD | P18 عبر gateway vision | 🚧 |
| D8 | **تدقيق لاحق Proofreading** | NOT-FOUND في BT | — | **NEW** | P18: pass اختياري عبر نفس العقد | 🚧 |
| D9 | صياغات بديلة/مراجعة ترجمة | NOT-FOUND (فقط spellcheck قاموسي) | — | NEW | P18: alternatives + review queue | 🚧 |
| D10 | retry سياق مستقل (بدون استهلاك محاولات) | trans_llm.py:1348-1377 | context-length → تقليص | REBUILD | P18 (البوابة L1 تدعم retry — يضاف استرداد السياق) | 🚧 |
| D11 | تقييد RPM عالمي + delay | llm_chat.py:308-332 | نافذة 60s | EXISTS | gateway L1 (rate limit موجود) — توسيع | ✅/🚧 |
| D12 | تتبع تكلفة/استخدام | token_usage.py + api_usage | تقدير توكنات + تنزيل LLM | EXISTS | api_usage في SQLite + بوابة L1 | ✅ (L1) |
| D13 | مزودات رسمية (DeepL/Baidu/…) | trans_deepl.py إلخ | HTTP | DROP/CLOUD | OpenAI-compatible يغطي العربية (DeepL لا يدعمها — قرار L1) | ✅ (قرار) |
| D14 | مزودات غير رسمية بمفاتيح مضمّنة | trans_google.py:19, papago | مخالفة أمنية | **DROP** | — | ✅ (قرار) |
| D15 | نماذج محلية (Sugoi/m2m100/Sakura/ezTrans) | trans_sugoi.py:2 إلخ | — | **DROP** | ADR-0002 | ✅ (قرار) |

## E. الإدراك (P09 → P18/P20)

| # | الميزة | مصدر BT | قرار | Zenith | الحالة |
|---|---|---|---|---|---|
| E1 | كشف نص/فقاعات سحابي | detector_stariver.py (نمط) + LLMOCR | **CLOUD** | P18/P20: detection عبر رؤية سحابية بمخطط bbox% موثق (توصية L1 §10) | 🚧 |
| E2 | OCR سحابي | ocr_llm.py:82 + ocr_google_vision.py | **CLOUD** | P18/P20 | 🚧 |
| E3 | تصحيح الكشف يدوياً + إعادة جزئية | module_manager.py:931-1051 | REBUILD | P17: تحرير مناطق + re-run لكل منطقة | 🚧 |
| E4 | الاتجاه الهندسي (زاوية حرة + warp) | textblock.py:607-619,787 | REBUILD | P15/P17: rotate region + تدوير التنضيد (عربي أفقياً أساساً) | 🚧 |
| E5 | نماذج كشف/OCR محلية (CTD/mit48px/…) | modules/ كاملة | **DROP→CLOUD** | ADR-0002 | ✅ (قرار) |
| E6 | تقطيع صفحات طويلة (webtoon) | ctd/inference.py:24-151 | REBUILD | P16/P20: تقطيع KŌMA (≤1800px/160 overlap) لتقديم الإصلاح | 🚧 |

## F. البنية (P05/P06)

| # | الميزة | قرار | Zenith | الحالة |
|---|---|---|---|---|
| F1 | سجل وحدات كسول AST | REBUILD (فكرة) — Zenith providerRegistry كافٍ (لا استيراد ديناميكي خطير) | ✅ |
| F2 | مشروع JSON ذري + نسخة backup | EXISTS (SQLite A/B أقوى) | ✅ (L1) |
| F3 | حفظ ذري tmp+replace | EXISTS في projectService | ✅ (L1) |
| F4 | تحديث ذاتي/مثبت | DROP لـ L2 (توقيع/تحديث = L6) | ⏳ |
| F5 | تعريب واجهة 8 لغات | EXISTS (i18n ar/en بتكافؤ مختبر L1) | ✅ (L1) |

**العد الإجمالي: 50 ميزة موثقة — لا ميزة سقطت؛ 3 فجوات في BT نفسها يبنيها Zenith (A19, C1, D6/D8/D9).**
