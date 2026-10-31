# مصفوفة تكافؤ الميزات — FEATURE PARITY MATRIX (PHASE 06)

> **القاعدة:** كل ميزة مذكورة في متطلبات Zenith (برومجت المشروع §5–§7 + إضافة Zenith Agent + الميزات
> المكتشفة فعلياً في المستودعات الثلاثة) موجودة أدناه مع مصدرها وطبقتها/مرحلتها واختبار القبول الذي
> يثبت نجاحها. **لا ميزة خارج النطاق.**
> المصادر المرجعية: **K**=KŌMA، **H**=Koharu، **B**=BallonsTranslator، **Z**=ميزة Zenith الجديدة.
> طبقة/مرحلة: **L1/Pxx** = الطبقة الأولى المرحلة xx (تُنفذ الآن)، **L2..L6** = طبقة مستقبلية (مخططة).

## جدول الميزات

| # | الميزة | المصدر | التنفيذ في المرجع (دليل) | إعادة الاستخدام | Windows | AI API؟ | الطبقة/المرحلة | اختبار القبول |
|---|---|---|---|---|---|---|---|---|
| 1 | Import Manager | K+H+B | K: `aio-stages`، H: `commands/import/`، B: `utils/io_utils.py` | نمط | ✓ | لا | L1/P15 | `import-folder-natural-order` ورفاقها |
| 2 | Chapter Manager | K+H | K: workspace.ts:46، H: schema.rs | نموذج | ✓ | لا | L1/P14 | round-trip مشروع بفصول |
| 3 | Page Ordering | H | H: `import/zip.rs:121` ترتيب طبيعي | نمط+كود | ✓ | لا | L1/P15 | `import-folder-natural-order` |
| 4 | Batch Import | K+B | K: dropped-folders، B: io_thread | نمط | ✓ | لا | L1/P15 | استيراد 5 صفحات دفعة |
| 5 | Archive Import (ZIP/CBZ) | H+B | H: `import/zip.rs`، B: py7zr | نمط (fflate) | ✓ | لا | L1/P15 | `zip-*` tests |
| 6 | Duplicate Detection | H+Z | H: hash blobs | نمط | ✓ | لا | L1/P15 | `import-detects-duplicates-by-hash` |
| 7 | Missing Page Detection | Z | — (جديد) | — | ✓ | لا | L1/P15 | `import-reports-missing-pages` |
| 8 | Smart Split | K | K: `stitch/splitWorker.ts` (Web Worker) | فكرة | ✓ | لا | L2/P6 | اختبار تقسيم صفحة مزدوجة مولّدة |
| 9 | Page Stitching | K | K: `stitch/stitchWorker.ts` | فكرة | ✓ | لا | L2/P7 | اختبار دمج صفحتين مولّدتين |
| 10 | Image Enhancement | K | K: `models/enhance/engine.py` (ONNX محلي ❌) | → سحابي | ✓ | **نعم** | L2/P8 | تكامل مزود صور + مقارنة قبل/بعد |
| 11 | Watermark Tools | K | K: aio-stages watermark | فكرة | ✓ | لا | L2/P9 | كشف علامة مائية مزروعة في اختبار |
| 12 | Text Detection | K+H+B | محلي في الجميع (❌ سياسة)؛ سحابي: B stariver | → سحابي | ✓ | **نعم** | L2/P2 | قياس دقة على عينة موسومة (لا ادعاء 100%) |
| 13 | Bubble Detection | H+B | H: speech_bubble_yolo (❌)، B: ctbd (❌) | → سحابي | ✓ | **نعم** | L2/P3 | عينة موسومة + دقة |
| 14 | Speech Bubble Segmentation | B | B: ctbd onnx (❌) | → سحابي | ✓ | **نعم** | L2/P3 | قناع فقاعة موسومة |
| 15 | Text Segmentation | B | B: textdetector (❌) | → سحابي | ✓ | **نعم** | L2/P2 | مناطق نص موسومة |
| 16 | Horizontal/Vertical Text Detection | H+B | H: WritingMode، B: vertical_layout | سلوك | ✓ | **نعم** | L2/P2 | عينة عمودية يابانية |
| 17 | Small Text / SFX Detection | H | H: comic_onomatopoeia (❌) | → سحابي | ✓ | **نعم** | L2/P4 | عينة SFX |
| 18 | OCR | K+H+B | سحابي: B `ocr_google_vision.py`, `ocr_llm.py`؛ K `cloud_ocr.py` | أنماط payload | ✓ | **نعم** | L1/P18 (عقد) / L2/P5 (تنفيذ) | عقد L1 + محول حقيقي L2 |
| 19 | Multiple OCR Providers | B+K | سجلات Registry | نمط | ✓ | **نعم** | L1/P19 Registry / L2/P5 | تبديل مزود OCR في إعداد |
| 20 | Confidence Scoring | B | B: ocr params | نمط | ✓ | **نعم** | L1/P10 حقل / L2/P5 | حقل confidence في النتائج |
| 21 | OCR Correction | B+Z | B: llm context | سلوك | ✓ | **نعم** | L2/P10 | تصحيح OCR مقصود في اختبار |
| 22 | AI Translation | K+H+B | 8+13+24 مزود سحابي | أنماط (OpenAI-compat كناقل موحد) | ✓ | **نعم** | L1/P18 عقد / L3/P2 تنفيذ | عقد + Mock الآن؛ حقيقي بمفاتيح المستخدم |
| 23 | Context-Aware Translation | B | B: `modules/context/*` | سلوك clean-room | ✓ | **نعم** | L1/P10 كيانات / L3/P4 | حقن سياق في طلب وهمي والتحقق |
| 24 | Translation Memory | B | B: history window + checkpoints | سلوك | ✓ | **نعم** | L1/P10 (تصميم الكيان) / L3/P5 (التنفيذ والجدول) | إعادة استخدام ترجمة سابقة |
| 25 | Character Memory | B+Z | B: context | سلوك | ✓ | **نعم** | L1/P10 / L3/P5 | شخصية تحفظ وتُسترجع |
| 26 | Character Relationships | Z | — (جديد) | — | ✓ | **نعم** | L3/P6 | علاقة تؤثر على الضمائر |
| 27 | Glossary | B | B: `context/glossary.py` | سلوك | ✓ | **نعم** | L1/P10 / L3/P3 | مصطلح يُفرض في الناتج |
| 28 | Story Context/Memory | B+Z | B: page summaries | سلوك | ✓ | **نعم** | L3/P4 | ملخص فصل يُمرر للطلب |
| 29 | Terminology Consistency | B+Z | B: glossary inject | سلوك | ✓ | **نعم** | L3/P7 | فحص QC يلتقط تعارضاً مزروعاً |
| 30 | Pronoun Consistency | Z | — | — | ✓ | **نعم** | L3/P7 | فحص QC |
| 31 | Honorific Handling | B | B: prompts | سلوك | ✓ | **نعم** | L3/P8 | honorific ياباني في عينة |
| 32 | Arabic Proofreading / Grammar | Z | — | — | ✓ | **نعم** | L3/P9 | خطأ مزروع يُكتشف |
| 33 | Meaning Preservation | Z | — | — | ✓ | **نعم** | L3/P9 | مقارنة معنى آلية (تقييم) |
| 34 | Dialogue Adaptation / Bubble-Length | H | H: autofit + أدلة B | خوارزمية | ✓ | **نعم** | L3/P10 + L4 autofit | نص طويل يتقلص دون قصّ |
| 35 | Alternative Phrasing | Z | — | — | ✓ | **نعم** | L3/P10 | بدائل مولدة في المراجعة |
| 36 | Translation Review | B | B: مراجعة قبل/بعد | سلوك | ✓ | **نعم** | L1/P18 حالة / L3/P11 | تدفق قبول/رفض |
| 37 | Cleaning (تنظيف) | K+B | K: cloud_cleaning (سحابي ✓) | نمط payload | ✓ | **نعم** | L2/P11 | منطقة نص تُنظف عبر API وهمي/حقيقي |
| 38 | Redrawing (ترميم) | B | B: inpaint (❌ محلي) | → سحابي | ✓ | **نعم** | L2/P12 | ترميم منطقة موسومة |
| 39 | Inpainting | K+B | K: cloud_cleaning.py + B: `inpaint_llm.py` (سحابي ✓) | أنماط | ✓ | **نعم** | L1/P19 عقد / L2/P12 | عقد الآن + تنفيذ لاحق |
| 40 | Complex Background Repair | K | K: تقطيع سحابي مُبلط | نمط التقطيع | ✓ | **نعم** | L2/P12 | خلفية معقدة مولدة |
| 41 | Mask Generation | Z+H | H: manga_text_mask (❌) | → سحابي/هندسي | ✓ | **نعم** | L2/P11 | قناع منطقة نص |
| 42 | Mask Editing | B | B: canvas mask tools | سلوك | ✓ | لا (يدوي) | L4/P5 | تعديل قناع يدوي مختبر |
| 43 | Manual Repair Brush | B | B: paintmode | سلوك | ✓ | لا | L4/P4 | فرشاة ترميم |
| 44 | Arabic RTL (فقرات ومختلط) | H | H: UAX#9 L2 (`layout.rs:2073`) | خوارزمية | ✓ | لا | **L1/P17** | `bidi-rtl-line-order` |
| 45 | Arabic Shaping (تشكيل) | H+B | H: harfrust، B: Qt | خوارزمية (harfbuzzjs) | ✓ | لا | **L1/P17** | `harfbuzz-joins-arabic` + فحص بصري |
| 46 | Diacritics (تشكيل الحركات) | H | H: grapheme-safe fallback | خوارزمية | ✓ | لا | L1/P17 أساس / L4 صقل | اختبار نص مشكول |
| 47 | Mixed RTL/LTR + أرقام | H | H: bidi runs | خوارزمية | ✓ | لا | **L1/P17** | `bidi-rtl-line-order` |
| 48 | Advanced Typesetting (Outline/Shadows/Bold/Italic) | B+H | B: text_effects، H: text_renderer stroke | سلوك+مواصفة | ✓ | لا | L1/P10 نموذج / L4/P6 تنفيذ | طبقة نص بتأثير تُصدَّر |
| 49 | Auto Fit داخل الفقاعة | H | H: `layout.rs:194-238` binary search | خوارزمية | ✓ | لا | **L1/P17** | `autofit-shrinks-to-fit` |
| 50 | Font Fallback / Profiles | H+B | H: fontique، B: font_registry | نمط | ✓ | لا | L1/P17 أساس / L4/P7 | fallback من عربي→لاتيني |
| 51 | Vertical Text | H+B | H: VerticalRl، B: vertical_layout | سلوك | ✓ | لا | L4/P8 | عينة عمودية |
| 52 | Advanced Editor (canvas كامل) | B | B: canvas.py (1959 سطر) | سلوك | ✓ | لا | L1/P16 أساس / L4/P2 | تفاعل المحرر |
| 53 | Layers | K+H+B | الجميع | نموذج | ✓ | لا | **L1/P16** | لوحة طبقات + حفظ/استرجاع |
| 54 | Masks (نموذج بيانات) | B | B: TextBlock mask | نموذج | ✓ | لا | **L1/P10** | جدول masks + round-trip |
| 55 | Brush / Eraser | B | B: paintmode | سلوك | ✓ | لا | L4/P3 | ضربة فرشاة قابلة للتراجع |
| 56 | Lasso / Selection | B | B: canvas selection | سلوك | ✓ | لا | L1/P16 أساس / L4/P3 كامل | تحديد منطقة |
| 57 | Repair/Inpainting Brush | B | B: inpaint brush | سلوك | ✓ | **نعم** | L4/P4 | استدعاء API بتحديد |
| 58 | Text Tools | B | B: textedit mode | سلوك | ✓ | لا | **L1/P16-17** | إنشاء/تحرير طبقة نص |
| 59 | Bubble Editor | B | B: textblock editor | سلوك | ✓ | لا | L4/P9 | تحرير شكل فقاعة |
| 60 | Batch Formatting | Z+B | B: batch ops | سلوك | ✓ | لا | L4/P10 | تطبيق خط على فصل |
| 61 | Find & Replace | Z | — | — | ✓ | لا | L4/P11 | استبدال عبر صفحات |
| 62 | Undo/Redo | B+H | B: QUndoStack، H: revisions | نمط CommandStack | ✓ | لا | **L1/P16** | `history-save-restore` |
| 63 | History (سجل) | H | H: change.rs (ذاكرة فقط ❌) | نموذج محسّن (يُثبَّت في DB) | ✓ | لا | **L1/P14+16** | التاريخ يبقى بعد الإغلاق |
| 64 | AI Quality Control | Z | لا مثيل مباشر (وكيل A4) | تصميم جديد | ✓ | **نعم** | L5/P4 | صفحة بعيوب مزروعة تُكتشف |
| 65 | Missing Text Detection | Z | — | — | ✓ | **نعم** | L5/P4 | فقاعة فارغة تُكتشف |
| 66 | Text Overflow / Overlap | Z | — | — | ✓ | جزئياً (هندسي) | L1/P17 أساس هندسي / L5/P4 | `autofit` + فحص تداخل |
| 67 | RTL Verification | Z | — | — | ✓ | لا (هندسي+AI) | L1/P17 أساس / L5/P4 | نص معكوس مزروع يُكتشف |
| 68 | Mask Quality / Cleanup Defects | Z | — | — | ✓ | **نعم** | L5/P5 | عيب تنظيف مزروع |
| 69 | Automatic Retry Suggestions | Z | — | — | ✓ | **نعم** | L5/P6 | اقتراح إعادة محاولة |
| 70 | Review Queue | Z | — | — | ✓ | لا | L5/P6 | عنصر يُدرج في الطابور |
| 71 | PSD Export (طبقات) | H | H: `koharu-psd/writer.rs` (MIT) | فكرة (ag-psd) | ✓ | لا | **L1/P21** | `export-psd-layered` (تحقق برمجي ag-psd)؛ فتح فوتوشوب: بانتظار التحقق على Windows |
| 72 | PNG Export | الجميع | — | — | ✓ | لا | **L1/P21** | `export-png-jpg-non-blank` |
| 73 | JPG Export | الجميع | — | — | ✓ | لا | **L1/P21** | كذلك |
| 74 | PDF Export | K | K: e2e exports | — | ✓ | لا | **L1/P21** | `export-pdf-opens` + رسترة فعلية |
| 75 | CBZ / ZIP Export | K+H | K: e2e exports | — | ✓ | لا | **L1/P21** | `export-cbz-ordered` |
| 76 | Automatic Pipeline | K+H | K: aio-stages، H: pipeline | نمط | ✓ | **اختياري** | **L1/P20** | تشغيل مسار Mode B بوهمي |
| 77 | Manual Pipeline | الجميع | — | — | ✓ | لا | **L1/P16-17** | سير يدوي كامل |
| 78 | Retry / Skip / Re-run | Z+H | H: StopToken | نمط | ✓ | لا | **L1/P20** | `pipeline-skips-optional-steps...` |
| 79 | Workflow Progress | H | H: job channels | نمط | ✓ | لا | **L1/P12+20** | أحداث تقدم مرتبة |
| 80 | Editing Only Mode | Z (مطلب) | لا مثيل مباشر — K الأقرب (AIO اختياري) | تصميم Zenith | ✓ | لا | **L1/P17** | `mode-a-makes-zero-ai-calls` |
| 81 | Translation + Editing Mode | Z (مطلب) | الجميع (لكن إجباري الترجمة في مساراتهم) | تصميم Zenith | ✓ | **نعم** | **L1/P18+20** | مسار B بخطوات كاملة (Mock) |
| 82 | استيراد PSD | H | H: import + psd crate | — | ✓ | لا | L2/P13 | قراءة PSD مولّد |
| 83 | استيراد PDF | H | H: import pdf | — | ✓ | لا | L2/P14 | رسترة صفحات PDF |
| 84 | استيراد 7z | B | B: py7zr (LGPL — بديل مطلوب) | — | ✓ | لا | L2/P15 (بتقييم بديل متساهل) | أرشيف 7z تجريبي |
| 85 | File Validation / Corrupt / Size Limits | Z | — | — | ✓ | لا | **L1/P15** | `import-rejects-corrupt` + `import-rejects-oversize` + `zip-rejects-path-traversal` |
| 86 | Path Traversal Protection | K | K: resolveSafeZipEntryTarget | مواصفة | ✓ | لا | **L1/P15** | `zip-rejects-path-traversal` |

## ميزات ZENITH AUTONOMOUS AI AGENT

| # | الميزة | الحالة في المراجع | الطبقة/المرحلة | اختبار القبول |
|---|---|---|---|---|
| 87 | Full Autonomous Control (فصل كامل) | لا مثيل (koharu-agent Codex جزئي) | أساس L1/P20 + كامل L5/P1-P3 | تشغيل فصل وهمي كاملاً |
| 88 | Universal Auto-Detection (تصنيف شامل) | لا مثيل سحابي (الكل محلي ❌) | أساس نموذج L1/P10 + محرك L2/P2-P4 | عينة موسومة بقياس دقة |
| 89 | Autonomous Mode A (20 خطوة) | لا مثيل | L5/P1 (العقد والبنية L1) | فصل Mode A ذاتي بلا ترجمة |
| 90 | Autonomous Mode B (20 خطوة) | لا مثيل | L5/P2 | فصل Mode B ذاتي عبر APIs |
| 91 | AI Direct Editing Control | لا مثيل | **أساس L1/P20** (ناقل أوامر عبر CommandStack) | وكيل ينشئ طبقة نص فعلياً |
| 92 | NL Command Control (عربي، بنطاقات) | لا مثيل | **أساس L1/P20** (قواعد) + L5/P7 (LLM) | `agent-command-router` tests |
| 93 | Autonomy Levels (Full/Assisted/Manual) | لا مثيل | **L1/P20** (النموذج) + L5 (السلوك) | تغيير المستوى يغير الموافقات |
| 94 | User Supervision (إيقاف/تخطي/قفل/استئناف) | لا مثيل | **أساس L1/P20** + L5/P8 | إيقاف ثم استئناف مهمة |
| 95 | Agent Dashboard | لا مثيل | **L1/P12+20** (لوحة) + L5 استكمال | عرض حالة حية أثناء مهمة |
| 96 | Autonomous Visual Quality Loop | لا مثيل | عقد L1 + L5/P4-P5 | حلقة إصلاح ذاتي بحد محاولات |
| 97 | Project Memory (تعلم من المستخدم) | جزئي في B | نموذج L1/P10 + L5/P9 | قرار مقبول لا يُغيَّر تلقائياً |
| 98 | Cost/Budget/Usage Guard | جزئي (K retry) | **L1/P19** | `gateway-budget-guard` |
| 99 | Non-destructive Execution (نسخ أصلية) | جزئي (H blobs) | **L1/P14** | الأصل يبقى سليماً بعد كل العمليات |
| 100 | سجل تعديلات AI + تراجعها | لا مثيل | **L1/P20** (origin في CommandStack) | `agent action` يظهر ويرجع بـ undo |

## ميزات مكتشفة إضافية من المراجع (تناسب الغرض)

| # | الميزة | المصدر | الطبقة/المرحلة |
|---|---|---|---|
| 101 | Safe-zone هندسة الفقاعات (fit profile) | K `typography_shapes.py` | L4/P9 |
| 102 | قنوات Job typed للتحديث الحي | H `protocol.ts` | L1/P20 (نمط أحداث IPC) |
| 103 | custom providers (drop-in) | B `custom_modules/` | L2/P16 |
| 104 | مراجعة وتحرير مقارن (قبل/بعد) | B | L3/P11 |
| 105 | استيراد/تصدير قواميس ومسارد | B | L3/P3 |
| 106 | كشف لغة النص تلقائياً | B/Z | L2/P2 |
| 107 | مطابقة ترجمة↔فقاعة↔صفحة (تتبع كامل) | Z (مطلب) | **L1/P10** (نموذج) + اختبار round-trip |

**إجمالي الميزات المتتبعة: 107** (كل ميزات برومجت المشروع الخمسين الأصلية + مواصفات §7 + إضافة الوكيل
+ المكتشفات). أي ميزة جديدة تُكتشف لاحقاً تُضاف إلى هذا الجدول مع طبقتها — الجدول حي ويُحدَّث.
