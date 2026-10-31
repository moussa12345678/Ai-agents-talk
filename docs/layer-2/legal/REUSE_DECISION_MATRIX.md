# REUSE DECISION MATRIX — قرار إعادة استخدام BallonsTranslator في Zenith
**PHASE 13 — GPL REUSE vs CLEAN ROOM DECISION GATE** | القرار الهندسي: **Main Agent**، بناءً على أدلة 6 وكلاء تحليل حقيقيين (P05–P10 + التراخيص) | التاريخ: 2026-11-01

## 1. مقارنة الخيارين (كما طلب البروتوكول)

| المعيار | OPTION A — Direct GPL Reuse | OPTION B — Clean-Room Reimplementation | الحكم |
|---|---|---|---|
| **سرعة الإنجاز** | أعلى نظرياً (الكود جاهز) لكن فعلياً **منخفضة**: Python/PyQt لا يُضمَّم داخل Electron/TS إلا كعملية فرعية — كتابة جسر IPC + توزيع Python runtime + تحديثات مزدوجة | أبطأ لكل وحدة، لكن الوحدات الحرجة (نص/ترجمة سياقية/أقنعة) محدودة ومعمارية Zenith جاهزة لاستقبالها | تعادل عملي — A يخدع بالوهم |
| **جودة التكامل** | سيئة: مكدس ثانٍ (PyQt+Python) داخل منتج Electron؛ واجهتان (ممنوع بقرار المستخدم الصريح)؛ RTL عربي BT غير موجود أصلاً | ممتازة: يُبنى داخل بنية Zenith (نموذج موحد، SQLite، CommandStack، بوابة AI، وكيل) | **B** |
| **سهولة الصيانة** | فريق مضاعف (Python+TS) + تتبع upstream GPL + صراعات ترقيات | كود واحد TS، اختبارات واحدة، CI واحد | **B** |
| **التوافق مع Electron/TS** | لا يوجد مباشرة — جسر عملية فقط | أصلي | **B** |
| **التبعيات** | PyQt (GPL/تجاري) + torch/onnxruntime/ultralytics(AGPL!) + نماذج أوزان | تبعيات Zenith الحالية فقط (sharp/harfbuzzjs/ag-psd/better-sqlite3…) | **B** |
| **الترخيص** | يفرض GPL-3.0 على كامل Zenith المدمج + التزامات §5/§6 + نقل إشعارات — **يتنافر مع UNLICENSED** | لا التزام GPL إطلاقاً (المواصفات سلوكية، بلا نسخ تعبيرية) | **B** |
| **إمكانية التوزيع مستقبلاً** | مقيّدة بـGPL كاملة أو فتح المصدر أو فصل process هش قضائياً | حرة تماماً | **B** |
| **مخاطر إعادة الاستخدام** | عالية: انتهاك محتمل (تراخيص نماذج 🔴 غير محسومة حتى التنزيل غير مطلوب)، AGPL ultralytics، PyQt التجاري | منخفضة إن التُزم إجراءات الفصل (انظر §3) | **B** |
| **تكلفة إعادة البناء** | صفر كود، أقصى تكلفة تشغيل | تكلفة تنفيذ حقيقية (مدفوعة داخل Layer 2) | **A نظرياً** — لكن لكل وحدة تحتاجها Zenith أصلاً سياسة Cloud-Only **تحظر** نقل 90% من كود AI في BT (كل النماذج محلية)، فينكشف A كخيار بلا محتوى فعلياً |

**القرار: OPTION B — Clean-Room Behavioral Reimplementation، مع استراتيجية هجينة على مستوى الوحدات** (المسموح صراحة): وحدات تُعاد كتابتها سلوكياً، ووظائف AI تُستبدل بمزودات سحابية عبر بوابة Zenith، و��ا ينقص Zenith يُبنى جديداً، ولا شيء يُنسخ.

## 2. إجراءات الفصل الفعلية (Clean-Room Procedures — موثقة وقائمة فعلاً)
1. **فريق استخراج المتطلبات ≠ فريق التنفيذ**: 6 وكلاء تحليل (glm-5.3) قرأوا GPL source وأنتجوا مواصفات سلوكية بأدلة ملف:سطر (docs/layer-2/research/*) — **التنفيذ (Main Agent) يعمل من هذه المواصفات السلوكية فقط**، ولا يُنسخ كود/تعليقات/أسماء متغيرات مميزة/بنية تعبيرية/برومبتات حرفية.
2. **المواصفات مستقلة عن نصوص المصدر**: كل تقرير يصف "ماذا يفعل وكيف يتدفق" لا "ماذا يقول السطر" — الاقتباسات الحرفية محصورة في وثائق الأدلة البحثية (fair documentation) **وممنوعة من دخول الكود**.
3. **حظر صريح**: لا نقل أجزاء مصدر، لا إعادة تسمية/إعادة تنسيق كبديل، لا نسخ برومبتات حرفية (تُكتب برومبتات Zenith مستقلة تحقق نفس الوظائف: عقد JSON + IDs + سياق + حماية prompt-injection — الوظائف قابلة للحماية كأفكار، الصياغة ملك أصحابها).
4. **التكافؤ يختبر سلوكياً لا نصياً**: Golden/Differential tests تقارن مخرجات Zenith بمتوقعات محددة سلفاً (لا بمخرجات BT).

## 3. مصفوفة قرار الوحدات (Decision Matrix لكل ميزة/وحدة)
> الأعمدة: **القرار** ∈ {CLEAN-ROOM REBUILD، CLOUD-REPLACE، EXISTS-IN-ZENITH، NEW (فجوة)، DROP} | **الترخيص**: GPL-3.0 (لا نسخ) | الحالة: خطة Layer 2 الفعلية.

| وحدة/ميزة من BT (الدليل) | القرار | المصير في Zenith |
|---|---|---|
| TextBlock dataclass + group_output/sort/merge (textblock.py:108-1147) | CLEAN-ROOM REBUILD | نموذج Zenith موجود (regions/text_blocks منذ L1) + امتداد L2: حقول geometry/angle/vertical/segments + دوال تجميع/فرز هندسية سلوكية |
| **محرك تأثيرات نص على glyphs مشكَّلة** (renderer.py:5022 + glyph.py) | CLEAN-ROOM REBUILD | P15: stroke/outline/shadow/glow/hollow/fill/rotation/transform فوق محرك HarfBuzz الراسخ في Zenith (glyph paths متاحة أصلاً من shaping service) |
| Rich text + annotations (Ruby) + تباعدات (annotations.py) | CLEAN-ROOM (جزئي) | P15: تباعد أسطر/أحرف + محاذاة + عربي RTL أولاً (Ruby مؤجل — ياباني، Layer لاحقة) |
| **Undo مزدوج (نص/رسم) بأوامر تفاضلية** (canvas.py:317 + commands.py) | EXISTS-IN-ZENITH + REBUILD | CommandStack موجود (L1) — يوسَّع بأوامر بكسلية تفاضلية للأقنعة (P16) وتنسيق جماعي (P15) |
| **مشروع: mask/ + inpainted/ + result/ + JSON ذري + docx round-trip بميتاداتا** (proj_imgtrans.py) | EXISTS-IN-ZENITH + REBUILD | SQLite مشروع Zenith أقوى (A/B snapshots) — يوسَّع بأقنعة مستمرة (P16) + استيراد/تصدير نص/JSON (P15) |
| الفرشاة/القلم/الممحاة/أشكال (image_edit.py + drawingpanel.py) | CLEAN-ROOM REBUILD | P16: فرشاة قناع + محو + مستطيل + magic wand (floodFill سلوكي) + معاينة قناع |
| Magic Wand + canny_flood + lasso تقليدي (imgproc_utils/textblock_mask) | CLEAN-ROOM REBUILD | P16 (sharp/numpy-level ops) |
| **check_need_inpaint (تعبئة فقاعات موحدة بلا AI)** (inpaint/base.py:143) | CLEAN-ROOM REBUILD | P16: مسار non-AI صريح — الفرشاة التقليدية لا تستدعي API إطلاقاً (شرط المستخدم) |
| Inpainting (LaMa/AOT/FLUX/PatchMatch/opencv) | **CLOUD-REPLACE** | P16/P20: تُستبدل بجهد إصلاح سحابي (image-edit providers عبر البوابة) + سقف تكلفة + تقطيع KŌMA (≤1800px) |
| Detection/OCR (CTD/YSG/CTBD/mit48px/manga-ocr/ppv6/…) | **CLOUD-REPLACE** | P18/P20: كشف+OCR عبر رؤية سحابية (structured outputs) — النموذج الحرفي محظور بسياسة Cloud-Only أصلاً |
| LLMOCR/LLMInpaint/Stariver/Google Vision (cloud patterns) | CLEAN-ROOM (نمط) | مرجع سلوكي لعدادات RPS/retry/تقليل دقة — يدمج في بوابة Zenith (timeout/retry/budget/usage موجودة) |
| **BaseTranslator + Registry + lazy specs** (translators/base.py:141, registry.py) | EXISTS-IN-ZENITH | providerRegistry + capability kinds + openaiCompat موجودة منذ L1 — لا تكرار (قاعدة §5) |
| المزودات السحابية الرسمية (DeepL/Yandex-Cloud/Baidu/Caiyun) | CLEAN-ROOM (لا كود) | غير مطلوبة للعربية (DeepL لا يدعمها — قرار L1)؛ OpenAI-compatible يغطي |
| المزودات غير الرسمية (google embedded-key، papago web، yandex browser/MSEdge) | **DROP** | تخالف نموذج مفاتيح المستخدم الآمنة (ADR-0005) |
| Sugoi/m2m100/Sakura/ezTrans/LM Studio/Ollama | **DROP (محلي)** | محظورة بسياسة Cloud-Only (ADR-0002) |
| **LLMTranslator + llm_translation_contract + modules/context/** | CLEAN-ROOM REBUILD | **P18 — أهم استثمار في Layer 2**: عقد JSON بمخطط صارم + سياق صفحة (ملخصات) + ذاكرة مضغوطة + نافذة تاريخ ثنائية + مسرد + ميزانية توكنات + استرداد سياق + حماية injection — ببرومبتات Zenith مستقلة |
| **Glossary (json/tsv + matching/all)** (glossary.py) | CLEAN-ROOM REBUILD | P18: كيان glossary موجود في SQLite منذ L1 — تفعيله بمنطق سلوكي |
| Character Memory | **NEW (فجوة BT!)** | P18: كيان characters موجود في نموذج Zenith منذ L1 — يفعَّل كسياق شخصيات (BT لا يملكه) |
| Proofreading pass | **NEW (فجوة BT!)** | P18: تدقيق سحابي اختياري |
| Spellcheck قاموسي (Hunspell ar) | CLEAN-ROOM (فكرة) | مؤجل لطبقة أحدث (غير حرج للعربية المشكولة) |
| Word docx round-trip | CLEAN-ROOM REBUILD | P15: استيراد/تصدير نصوص (txt/json/md أولاً؛ docx لاحقاً بعد قرار حزمة npm) |
| Find/Replace (صفحة+مشروع) | CLEAN-ROOM REBUILD | P15: بنطاق page/project/chapter عبر عمليات EditorOperation قابلة للتراجع |
| Batch formatting + أنماط نص (presets) | CLEAN-ROOM REBUILD | P15: تطبيق جماعي بأمر واحد قابل للتراجع + FontProfile |
| Bubble association/fit/lock/group | CLEAN-ROOM REBUILD (مواصفة سلوكية من BT الجزئية + امتداد) | P17 |
| طبقات عرض/شفافيات (layers ثابتة) | EXISTS-IN-ZENITH | layers في نموذج Zenith منذ L1 |
| Frameless window/ثيمات/قوائم PyQt | **DROP** | لا PyQt — واجهة Zenith RTL موجودة (L1) |
| Codex WebSocket backend | DROP (للآن) | هش/غير موثق — OpenAI-compatible يكفي |
| جسر Photoshop JSX | مؤجل | Layer لاحقة (أولوية منخفضة لسير العمل العربي) |

## 4. ماذا يعني هذا لتنفيذ Layer 2
- **يُمنع نسخ أي سطر من BT إلى المستودع النهائي** — هذا الالتزام مُثبَّت في CI (مسح + مراجعة).
- الوثائق البحثية في docs/layer-2/research/ تُبقى (تحليل lawfully-derived لتقنية منافسة موثقة علناً — استخدام تحليلي/توثيقي، والكود مستقل).
- البرومبتات الحرفية تبقى في وثيقة الأدلة فقط كتوثيق؛ كود Zenith يكتب نصوصه الخاصة.
- أي مسار مستقبلي لتوزيع تجاري: يُرفع للمستخدم ببنود قائمة "يتطلب تحقق خارجي" في `BALLONSTRANSLATOR_LICENSE_ANALYSIS.md` §7.

**بوابة القرار: مفتوحة للتنفيذ** — لا كود يُنقل قبل هذا التوثيق، وهذا التوثيق الآن مكتمل ✓
