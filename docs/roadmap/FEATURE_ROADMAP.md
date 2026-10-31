# خارطة طريق الميزات عبر الطبقات الست — FEATURE ROADMAP (PHASE 06 تكملة)

> البنية الكلية: **6 طبقات × 22 مرحلة = 132 مرحلة**. هذه الخارطة تضمن أن كل ميزة من مصفوفة
> `FEATURE_PARITY_MATRIX.md` (107 ميزة) لها موضع واحد محدد — لا ميزة تسقط من نطاق المنتج.
> التنفيذ الفعلي الآن **للطبقة الأولى فقط**؛ الطبقات 2–6 مخططة على مستوى العناوين (تفصيلها الكامل
> يُثبَّت عند بدء كل طبقة كما حدث للطبقة الأولى).

## نظرة عامة على الطبقات

| الطبقة | الاسم | التركيز | الميزات الرئيسية (أرقام المصفوفة) |
|---|---|---|---|
| **L1** (الآن) | Foundation, Repository Intelligence & Core Architecture | التحليل + المعمارية + أساس عامل مختبر | 1-7, 44-49(أساس), 52-54, 58, 62-63, 71-82, 85-86, 87-95(أساس), 98-100, 107 |
| **L2** | Cloud Perception & File Formats | كل الاكتشاف والـ OCR والتنظيف السحابي + الصيغ الثقيلة | 8-21, 37-43, 82-84, 88(محرك), 103, 106 |
| **L3** | Arabic Translation Intelligence | الترجمة والسياق والذاكرة والمراجعة | 22-36, 104-105 |
| **L4** | Advanced Editor & Typesetting Polish | أدوات التحرير المتقدمة والتأثيرات | 42-43, 48-52, 55-61, 101 |
| **L5** | Autonomous Agent & Quality Loop | الوكيل المستقل الكامل وضبط الجودة | 64-70, 87-97 |
| **L6** | Packaging, Distribution & Hardening | التغليف والتوقيع والتحديث والأداء والتوثيق النهائي | كل ما يخص التسليم |

## Layer 1 — المراحل الـ 22 (المعتمدة الآن)

| المرحلة | النطاق | أبرز المخرجات |
|---|---|---|
| 01 | تثبيت المتطلبات | MASTER_REQUIREMENTS + ACCEPTANCE_CRITERIA |
| 02 | تدقيق KŌMA | KOMA_AUDIT.md |
| 03 | تدقيق Koharu | KOHARU_AUDIT.md |
| 04 | تدقيق BallonsTranslator | BALLONS_TRANSLATOR_AUDIT.md |
| 05 | التراخيص | LICENSE_COMPATIBILITY_MATRIX.md |
| 06 | تكافؤ الميزات والخارطة | المصفوفة (107) + هذه الوثيقة |
| 07 | قدرات مزودي Cloud AI | CLOUD_AI_PROVIDER_CAPABILITY_MATRIX.md |
| 08 | تقنية سطح المكتب | WINDOWS_TECHNOLOGY_AUDIT.md + ADR-0001 |
| 09 | المعمارية الموحدة | SYSTEM_ARCHITECTURE.md |
| 10 | نموذج البيانات الموحد | DATA_MODEL.md + schema.sql |
| 11 | أساس المستودع | git/tsconfig/eslint/vitest/esbuild/.env.example/DEVELOPMENT |
| 12 | قشرة التطبيق | Electron main/preload + App Shell + قوائم + أخطاء + تقدم |
| 13 | العربية وi18n | ar/en + RTL + اختبار parity |
| 14 | التخزين | SQLite + بنية مشروع + نسخ احتياطي + round-trip |
| 15 | الاستيراد | ImportService + الأرشيف الآمن + التحقق |
| 16 | المحرر الأساسي | Canvas/Zoom/Pan/Layers/Properties/Undo/اختصارات |
| 17 | Editing Only | نص عربي + AutoFit + Shaping/Bidi + استيراد نصوص |
| 18 | عقد الترجمة | عقود OCR/Context/Translation + Review |
| 19 | بوابة AI | Registry/Capabilities/Retry/Budget/Usage/Mock/أمان مفاتيح |
| 20 | المنسق + الوكيل | مساران + تحكم كامل + أساس Zenith Agent |
| 21 | التصدير والاختبارات | 6 صيغ + suite كامل يعمل |
| 22 | المراجعة والقبول | وكلاء مراجعة (≤9) + التقرير النهائي + سجل التقدم |

## الطبقات 2–6 — العناوين المخططة (22 مرحلة لكل طبقة)

**Layer 2 — Cloud Perception & File Formats**: محولات كشف النص/الفقاعات (vision-LLM)، OCR سحابي
(عقد بـ Google Vision/Gemini/Mistral OCR)، Inpainting/تنظيف سحابي (تقطيع مُبلط على نمط KŌMA)، توليد
أقنعة، Smart Split/Stitching/Enhancement/Watermark (هندسي + API)، استيراد PSD/PDF/7z، custom
providers، قياس دقة الكشف على عينات موسومة (Precision/Recall — دون ادعاء 100%).

**Layer 3 — Arabic Translation Intelligence**: تنفيذ الترجمة بمفاتيح المستخدم، ضخ السياق والمسرد
والذاكرة (على نمط B clean-room)، شخصيات وعلاقات، إثباتات وتصحيح لغوي، تكييف طول النص مع الفقاعة،
مراجعة ترجمة (قبل/بعد)، استيراد/تصدير مسارد، Translation Memory فعلي.

**Layer 4 — Advanced Editor & Typesetting Polish**: فرشاة/ممحاة/لاصو، أدوات ترميم (تستدعي API
بتحديد)، محرر فقاعات (lobes على نمط H)، تأثيرات نص كاملة (outline/shadows على glyphs مشكَّلة)،
نص عمودي، font profiles متقدمة، Batch Formatting، Find & Replace، تدقيق RTL للمحرر الحي.

**Layer 5 — Autonomous Agent & Quality Loop**: الوكيل المستقل الكامل (Mode A/B ذاتياً على فصل)،
حلقة الجودة البصرية INSPECT→CORRECT بحد محاولات، Review Queue، أوامر LLM طبيعية، مستويات
الاستقلالية السلوكية، ذاكرة مشروع متعلمة، قياس جودة الكشف والوكيل على فصول كاملة (اختبارات
القبول العشرون للوكيل).

**Layer 6 — Packaging, Distribution & Hardening**: توقيع رقمي (قرار مالي للمستخدم)، NSIS+portable
نهائي، electron-updater موصول فعلياً، THIRD_PARTY_NOTICES كامل، تحسين أداء (صفحات ضخمة/مئات
الصفحات)، توطين كامل 100%، توثيق مستخدم نهائي، تثبيت Linux تجريبي (اختياري بقرار منفصل).

## قواعد الانتقال بين الطبقات

1. لا تبدأ طبقة قبل اكتمال معايير قبول الطبقة السابقة وتوثيقها في تقرير نهائي + تحديث سجل التقدم.
2. أي ميزة تعثر تنفيذها في طبقتها تُنقل رسمياً (تحديث المصفوفة + خارطة الطريق + ذكر السبب) — لا
   تُحذف أبداً.
3. كل طبقة تفتتح بموجة تحليل 6 وكلاء على النطاق الجديد وتغلق بموجة مراجعة (≤9) — نفس بروتوكول L1.
