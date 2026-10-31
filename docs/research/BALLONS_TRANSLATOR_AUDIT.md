# تدقيق مستودع BallonsTranslator — التقرير المرجعي (PHASE 04)

| البند | القيمة |
|---|---|
| المستودع | https://github.com/dmMaze/BallonsTranslator |
| Commit المُدقَّق | `7fe9979f1233eb8edb5f431c060d2493efbc995b` (2026-10-31) |
| الترخيص (تحقق مباشر من `LICENSE` + `pyproject.toml:11`) | **GPL-3.0-or-later** ⚠️ |
| مصادر التدقيق | تقارير الوكلاء A1–A6 + تحقق الوكيل الرئيسي |

---

## 1. القرار الملزم مسبقاً: GPL = مرجع سلوكي فقط

ترخيص GPL-3.0 يجعل أي نسخ كود إلى Zenith (الذي يهدف لتوزيع مغلق) مُلزِماً بإتاحة المصدر بالكامل.
**السياسة المعتمدة:**
1. **يُمنع نسخ أي كود من BallonsTranslator** إلى مستودع Zenith.
2. الاستفادة المسموحة: قراءة السلوك والمفاهيم وإعادة تنفيذها Clean-room في TypeScript، مع تسجيل
   المصدر السلوكي في `FEATURE_PARITY_MATRIX.md`.
3. تشغيله كأداة خارجية أو "Adapter" **ليس إعفاءً تلقائياً** (كما نص برومجت المشروع) — يُرفع للمستخدم
   إن طُلب يوماً ما؛ Layer 1 لا يحتاجه إطلاقاً.
4. هذا القرار **قابل للمراجعة فقط بقرار صريح من المستخدم** مع مستشار قانوني (مسجل في مصفوفة
   التراخيص §"بنود ترفع للمستخدم").

## 2. القيمة المرجعية (ماذا نتعلم منه — دون نسخ)

| الميزة | المسار الفعلي (دليل) | أين تظهر في Zenith |
|---|---|---|
| **Context-Aware Translation** | `modules/context/{glossary,history,translation_context,token_usage}.py` — مسرد + نافذة تاريخ متدحرجة + ملخصات صفحات + محاسبة tokens | نموذج بيانات StoryContext/Glossary/TranslationMemory (L1 بنيوياً، فعلياً L3) |
| **Glossary حقن في البرومبت** | `trans_llm.py` (حقن المسرد والسياق في رسائل LLM) | عقد TranslationProvider يدعم `glossary` + `context` (مرحلة 18) |
| **مراجعة الترجمة** | واجهة مراجعة النص قبل/بعد + `tests/test_llm_translator.py` (أخطاء مزود → استثناءات مصنفة) | TranslationReview + تصنيف أخطاء البوابة (L1 بنيوياً، فعلياً L3) |
| **Character Memory / ذاكرة القصة** | نافذة سياق + نقاط حفظ ذاكرة (memory checkpoints) | كيانا Character + StoryContext في Data Model (مرحلة 10) |
| **Bubble/Mask Editing** | `ui/canvas.py` + `utils/textblock.py` (1149 سطر: هندسة المضلع، FontFormat، تأثيرات) | قائمة مرجعية لخصائص TextBlock في نموذج Zenith (L1) وBubble Editor (L4) |
| **تأثيرات نص متقدمة** | `utils/text_effects.py` (stroke داخل/خارج، ظلال 4 أنواع، تدرجات) — تُطبَّق على glyphs مشكَّلة عبر QPainterPath | مواصفات RenderStyle في نموذج البيانات (مرحلة 10) + تنفيذ L4 |
| **نص عمودي ياباني كامل** | `ui/text_engine/vertical_layout.py` + tate-chū-yoko + ruby + اختباراتها | مرجع سلوكي لـ Vertical Text في Zenith (L3/L4) |
| **سجل + lazy modules** | `utils/registry.py` + `modules/lazy_registry.py` + `custom_modules/` | نمط Provider Registry في البوابة (مرحلة 19) |
| **Undo بنمط Command** | `ui/drawing_commands.py` (RunBlkTransCommand, StrokeItemUndoCommand, InpaintUndoCommand على QUndoStack) | تأكيد نمط CommandStack المعتمد لـ Zenith (مرحلة 16) |
| **معالجة أخطاء الوحدات** | `tests/test_module_run_errors.py` + `utils/message.py` (dedup للحوارات) | عقد ErrorCatalog + عرض أخطاء موحد (مرحلة 12/19) |
| **OCR سحابي (Google Vision)** | `modules/ocr/ocr_google_vision.py:94-138` (بنية الطلب كاملة) | مرجع payload لمحول OCR سحابي (L2) |
| **Inpainting سحابي** | `modules/inpaint/inpaint_llm.py` + `modules/llm_image.py` (gpt-image `/images/edits` + Gemini) | مرجع لمحول Inpainting (L2) |

## 3. تحذيرات أمنية موثقة (يجب عدم تكرارها)

1. مفاتيح LLM في `config/config.json` بتشفير XOR بمفتاح ثابت — موثقة ذاتياً "ليست خزنة آمنة"
   (`utils/secret_store.py:14-16`)، والتصدير يكتب المفتاح **نصاً صريحاً** (`utils/llm_profiles.py:450`).
2. مفتاح Google Lens مدمج في المصدر (`modules/ocr/ocr_lens_proto.py:254`).
3. `subprocess.Popen("explorer.exe /select,"+p, shell=True)` — سطح حقن أوامر بأسماء ملفات مصطنعة
   (`ui/mainwindow.py:2425`).
4. استخراج أرشيفات بلا فحص traversal (`utils/download_util.py:480-526`).

## 4. ما لا ينطبق على Zenith أصلاً

- كل النماذج المحلية (detectors/OCR/inpainters المحلية + m2m100/Sugoi/ezTrans) — سياسة Cloud-Only.
- PyQt/Qt كإطار واجهة — قرار Electron.
- تثبيت حزم Python وقت التشغيل (`utils/py_package_manager.py`) — سطح ثقة مرفوض.
- التخزين داخل مجلد التثبيت (برنامج محمول) — مخالف لتصميم %APPDATA%.

## 5. قرار الوكيل الرئيسي (STEP B)

BallonsTranslator = **مواصفة سلوكية** لأعمق منطق تحرير/ترجمة (خصوصاً السياق والمسرد والذاكرة
والتأثيرات والنص العمودي). يُدرج في مصفوفة الميزات كمصدر مرجعي لكل ميزاته، ويُمنع نسخه نصاً؛
ويُبنى في Zenith بلغة TypeScript وبسياسة سحابية. لا حاجة لأي Adapter تشغيلي في Layer 1.
